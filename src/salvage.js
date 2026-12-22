// HUSH: THE SALVAGE MAZE (build 88). A portal in the hub leads to a rusty
// maze where ALL the monsters roam, each with its own ability. Smash junk
// (real arm swings) for parts, carry them in your bag, and find the SALVAGE
// STATION (a lit, safe room in the middle; yellow arrows on the floor point
// the way). There you bank parts for XP (levels: progress.js), upgrade gear
// and grab supplies (flares). Smashing is loud: monsters come to the noise.
// If one catches you, you drop half your bag and wake up at the entrance.
//
// The layout and the loot are plain functions (tested in Node); the rest
// needs three.js and is driven by main.js through a small host object.
import * as THREE from '../lib/three/three.module.js';
import { Grid, gridFromDef } from './ai.js';
import { MonsterAI } from './ai.js';
import { buildMap } from './map.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { schoolDef, buildSchoolDecor } from './school.js';
import { MONSTER_SKINS } from './monsters.js';
import { progress, RARITIES, GEAR, MAX_TIER, tierCost, hasPerk, levelFromXp, PERKS } from './progress.js';

// ---- Layout ------------------------------------------------------------------
export const ROOMS = 24;                 // build 94: the yard is ROOMS * 2 + 1 = 49 cells (98 m) across (was 31)
export const CELL = 2.0;
const BOX_SPOTS = 44;                    // loose boxes for the backpack (build 92)
const HEAPS = 150;                        // wrecks and piles in the yard
const TREES = 320;                       // trees in the yard (the edge is forest too)
const JUNK_SPOTS = 100;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Returns { layout, monsterLayout, junk: [{x, y, dir, far, type}], room, spawn, exit, arrows: [{x, y, dir}] }.
export function salvageLayout(seed = 11) {
  const R = rng(seed);
  const W = ROOMS * 2 + 1;
  // Build 91: a junkyard in a forest. Wrecks (buses, cars, trucks, piles of
  // barrels and tyres) never touching each other, then lots of trees; any
  // that would cut off part of the yard is skipped. The edge is the forest.
  const g = Array.from({ length: W }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === W - 1 ? '#' : '.')));
  const cc0 = (W - 1) / 2;
  const keepClear = (x, y) => (x <= 5 && y <= 5) || (Math.abs(x - cc0) <= 4 && Math.abs(y - cc0) <= 4);
  const openCount = () => g.reduce((a, r) => a + r.filter((c) => c !== '#').length, 0);
  const heaps = [], trees = [];
  const tryPlace = (x0, y0, w, h, gap) => {
    for (let y = y0 - gap; y < y0 + h + gap; y++) for (let x = x0 - gap; x < x0 + w + gap; x++) if (g[y]?.[x] !== '.' || keepClear(x, y)) return false;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) g[y][x] = '#';
    if (reachable(g, [2, 2]).size !== openCount()) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) g[y][x] = '.'; return false; }
    return true;
  };
  for (let tries = 0; tries < 3000 && heaps.length < HEAPS; tries++) {
    const r = R(), long = R() < 0.5;
    const kind = r < 0.2 ? 'bus' : r < 0.55 ? 'car' : r < 0.65 ? 'truck' : 'pile';
    const [w, h] = kind === 'bus' ? (long ? [3, 1] : [1, 3]) : kind === 'car' ? (long ? [2, 1] : [1, 2]) : kind === 'truck' ? [2, 2] : [1, 1];
    const x0 = 2 + Math.floor(R() * (W - 3 - w)), y0 = 2 + Math.floor(R() * (W - 3 - h));
    if (tryPlace(x0, y0, w, h, 1)) heaps.push({ x0, y0, w, h, kind, seed: Math.floor(R() * 1e6) });
  }
  for (let tries = 0; tries < 3000 && trees.length < TREES; tries++) {
    const x = 1 + Math.floor(R() * (W - 2)), y = 1 + Math.floor(R() * (W - 2));
    if (tryPlace(x, y, 1, 1, 0)) trees.push([x, y]);
  }
  // The entrance: an open 3 x 3 area in the top-left corner.
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) g[y][x] = '.';
  // The salvage station: a 5 x 5 room in the middle, a doorway on each side.
  const cc = (W - 1) / 2, r0 = cc - 3, r1 = cc + 3;
  for (let y = r0; y <= r1; y++) for (let x = r0; x <= r1; x++) {
    const ring = x === r0 || x === r1 || y === r0 || y === r1;
    g[y][x] = ring && !((x === cc && (y === r0 || y === r1)) || (y === cc && (x === r0 || x === r1))) ? '#' : '.';
  }
  // Re-join anything the room cut off (knock through walls, never the room's).
  const inRing = (x, y) => x >= r0 && x <= r1 && y >= r0 && y <= r1;
  for (;;) {
    const reach = reachable(g, [2, 2]);
    let joined = false;
    for (let y = 1; y < W - 1 && !joined; y++) for (let x = 1; x < W - 1 && !joined; x++) {
      if (g[y][x] !== '.' || reach.has(`${x},${y}`)) continue;
      for (const [dx, dy] of N4) {
        const wx = x + dx, wy = y + dy, ox = x + dx * 2, oy = y + dy * 2;
        if (g[wy]?.[wx] === '#' && reach.has(`${ox},${oy}`) && !inRing(wx, wy) && wx > 0 && wy > 0 && wx < W - 1 && wy < W - 1) { g[wy][wx] = '.'; joined = true; break; }
      }
    }
    if (!joined) break;
  }
  // Spawns (survivors) at the entrance; a doorway in the outer wall to the
  // mine elevator (build 89); a monster marker far away.
  for (const [x, y] of [[3, 3], [2, 3], [3, 2], [1, 3], [3, 1]]) g[y][x] = 'P';
  g[2][0] = '.';
  const spawn = [3, 3], exit = [0, 2];
  g[W - 2][W - 2] = 'S';
  // Yellow arrows on the floor from the entrance to the station (every 3rd step).
  const path = pathBetween(g, spawn, [cc, r0 - 1]) || [];
  const arrows = [];
  for (let i = 2; i < path.length - 1; i += 3) {
    const [x, y] = path[i], [nx, ny] = path[i + 1];
    arrows.push({ x, y, dir: [nx - x, ny - y] });
  }
  // Junk spots: dead ends first, then other maze rooms against a wall.
  const blockedNear = (x, y) => (x <= 4 && y <= 4) || (x >= r0 - 1 && x <= r1 + 1 && y >= r0 - 1 && y <= r1 + 1);
  const cand = [];
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] !== '.' || blockedNear(x, y)) continue;
    const walls = N4.filter(([dx, dy]) => g[y + dy][x + dx] === '#');
    if (!walls.length) continue;
    cand.push({ x, y, dir: walls[Math.floor(R() * walls.length)], dead: walls.length === 3 });
  }
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  cand.sort((a, b) => b.dead - a.dead);
  const junk = cand.slice(0, JUNK_SPOTS).map((c) => {
    const far = Math.hypot(c.x - spawn[0], c.y - spawn[1]) > 50;   // the back corner of the yard
    const r = R();
    const near = Math.hypot(c.x - spawn[0], c.y - spawn[1]) < 14;   // easy stuff near the elevator
    const type = near ? (r < 0.5 ? 'crate' : r < 0.85 ? 'locker' : 'tv') : r < 0.3 ? 'crate' : r < 0.55 ? 'locker' : r < 0.75 ? 'tv' : r < 0.88 ? 'vending' : 'safe';
    return { x: c.x, y: c.y, dir: c.dir, far, type };
  });
  const layout = g.map((row) => row.join('')).join('\n');
  // Monsters can't go into the station: its whole box is wall for them.
  const mg = g.map((row) => [...row]);
  for (let y = r0; y <= r1; y++) for (let x = r0; x <= r1; x++) mg[y][x] = '#';
  mg[exit[1]][exit[0]] = '#';   // nor the elevator
  const monsterLayout = mg.map((row) => row.join('')).join('\n');
  // Build 92: loose boxes to carry in your backpack (or smash), on open cells
  // away from the station, the entrance, junk spots and each other.
  const BR = rng(seed + 5), boxes = [], taken = new Set(junk.map((j) => `${j.x},${j.y}`));
  for (let tries = 0; tries < 2000 && boxes.length < BOX_SPOTS; tries++) {
    const x = 1 + Math.floor(BR() * (W - 2)), y = 1 + Math.floor(BR() * (W - 2));
    if (g[y][x] !== '.' || keepClear(x, y) || [...taken].some((k) => { const [a, b] = k.split(',').map(Number); return Math.abs(a - x) + Math.abs(b - y) < 2; })) continue;
    taken.add(`${x},${y}`);
    const far = Math.hypot(x - spawn[0], y - spawn[1]) > 50;
    boxes.push({ x, y, type: oreType(BR(), far), far });   // build 95: ores
  }
  return { layout, monsterLayout, junk, heaps, trees, boxes, room: { x0: r0, y0: r0, x1: r1, y1: r1, cx: cc, cy: cc, doors: [[cc, r0], [cc, r1], [r0, cc], [r1, cc]] }, spawn, exit, exitDir: [-1, 0], arrows };
}
const open = (c) => c !== undefined && c !== '#';
export function reachable(g, [sx, sy]) {
  const reach = new Set([`${sx},${sy}`]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`; if (open(g[ny]?.[nx]) && !reach.has(k)) { reach.add(k); q.push([nx, ny]); } }
  }
  return reach;
}
export function pathBetween(g, [sx, sy], [tx, ty]) {
  const prev = new Map([[`${sx},${sy}`, null]]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`; if (open(g[ny]?.[nx]) && !prev.has(k)) { prev.set(k, [x, y]); q.push([nx, ny]); } }
  }
  if (!prev.has(`${tx},${ty}`)) return null;
  const out = [];
  for (let c = [tx, ty]; c; c = prev.get(`${c[0]},${c[1]}`)) out.unshift(c);
  return out;
}

// ---- Junk and loot -----------------------------------------------------------
// lvl: level you need to break it. hp: hits (1 each, more with the crowbar /
// gloves). noise: how far away monsters hear a hit (m). drops: parts per break.
// w: rarity weights (common, uncommon, rare, core). size: [along the wall, height, depth].
export const JUNK = {
  crate: { name: 'CRATE', lvl: 1, hp: 2, noise: 7, drops: [1, 2], w: [90, 10, 0, 0], size: [0.8, 0.8, 0.8] },
  locker: { name: 'LOCKER', lvl: 1, hp: 3, noise: 9, drops: [2, 3], w: [75, 22, 3, 0], size: [0.6, 1.8, 0.5] },
  tv: { name: 'OLD TV', lvl: 5, hp: 4, noise: 10, drops: [2, 4], w: [50, 40, 10, 0], size: [0.7, 0.55, 0.5] },
  vending: { name: 'VENDING MACHINE', lvl: 5, hp: 6, noise: 12, drops: [3, 5], w: [40, 40, 18, 2], size: [0.9, 1.9, 0.8] },
  safe: { name: 'SAFE', lvl: 15, hp: 10, noise: 18, drops: [3, 5], w: [0, 30, 55, 15], size: [0.7, 0.7, 0.7] },
};
// Build 95 (was boxes, build 92): ores you pick up (grip) and put in the
// backpack you're wearing (let go over your shoulder), then crush at the
// station's ORE CRUSHER for parts and coins - or smash them where they lie.
export const ORES = {
  copper: { name: 'COPPER ORE', drops: [1, 2], w: [80, 20, 0, 0], r: 0.15, color: 0xd0743a, coins: 2 },
  iron: { name: 'IRON ORE', drops: [1, 2], w: [60, 35, 5, 0], r: 0.16, color: 0xb0aaa4, coins: 3 },
  silver: { name: 'SILVER ORE', drops: [2, 3], w: [40, 45, 15, 0], r: 0.16, color: 0xe8f0f8, coins: 5 },
  gold: { name: 'GOLD ORE', drops: [2, 3], w: [20, 45, 30, 5], r: 0.17, color: 0xffc830, coins: 10 },
  crystal: { name: 'CRYSTAL', drops: [3, 4], w: [0, 30, 50, 20], r: 0.18, color: 0x60e0ff, coins: 20, glow: true },
};
for (const o of Object.values(ORES)) o.size = [o.r * 2, o.r * 1.5, o.r * 2];
export const BOXES = ORES;   // (old name)
// Build 95: the coin shop in the salvage room (coins from rounds, dailies and the crusher).
export const SHOP = [
  { id: 'pack', name: 'BACKPACK +1', text: 'Holds one more ore' },
  { id: 'immunity', name: 'IMMUNITY', text: 'A monster grabs you and nothing happens (up to 3)', cost: 60 },
  { id: 'flares', name: '3 FLARES', text: 'Light with B: monsters run from them', cost: 15 },
  { id: 'magnet', name: 'MAGNET', text: 'Parts fly to you from much further away', cost: 150 },
];
export const packCost = (tier) => 40 * (tier + 1);
// Which ore goes on a spot: better ones in the far parts.
export const oreType = (r, far) => (far ? (r < 0.35 ? 'silver' : r < 0.75 ? 'gold' : 'crystal') : r < 0.45 ? 'copper' : r < 0.8 ? 'iron' : r < 0.95 ? 'silver' : 'gold');
// A lumpy rock with bits of metal (or crystal) sticking out.
const oreRockMat = new THREE.MeshLambertMaterial({ color: 0x4e4944, flatShading: true });
const oreMats = {};
function oreMesh(O, seed, parent) {
  const R = rng(seed), geo = new THREE.DodecahedronGeometry(O.r, 0);
  const pa = geo.attributes.position, seen = new Map();
  for (let i = 0; i < pa.count; i++) {
    const key = `${pa.getX(i).toFixed(3)},${pa.getY(i).toFixed(3)},${pa.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, 0.75 + R() * 0.45);
    const k = seen.get(key); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k * 0.75, pa.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, oreRockMat); rock.position.y = O.r * 0.7; parent.add(rock);
  const mat = oreMats[O.name] ||= new THREE.MeshLambertMaterial({ color: O.color, emissive: O.glow ? 0x1880a0 : O.color, emissiveIntensity: O.glow ? 1 : 0.12, flatShading: true });
  const bit = O.glow ? new THREE.ConeGeometry(O.r * 0.22, O.r * 0.9, 5) : new THREE.OctahedronGeometry(O.r * 0.3);
  for (let k = 0; k < (O.glow ? 6 : 5); k++) {
    const d = new THREE.Vector3(R() - 0.5, R() * 0.8, R() - 0.5).normalize();
    const m = new THREE.Mesh(bit, mat);
    m.position.copy(d).multiplyScalar(O.r * 0.75); m.position.y = m.position.y * 0.75 + O.r * 0.7;
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); parent.add(m);
  }
  return rock;
}
export const BACK_LOT_LEVEL = 8;   // junk at the back of the maze (far from the entrance)
export const needLevel = (spot) => Math.max(JUNK[spot.type].lvl, spot.far ? BACK_LOT_LEVEL : 1);
// What a broken piece of junk drops: { common: n, uncommon: n, rare: n, core: n }.
export function rollDrops(spot, random = Math.random) {
  const j = JUNK[spot.type] || BOXES[spot.type];
  const w = j.w.map((v, i) => (spot.far && i >= 2 ? v * 2 + (i === 3 ? 1 : 0) : v));
  const total = w.reduce((a, b) => a + b, 0);
  const n = j.drops[0] + Math.floor(random() * (j.drops[1] - j.drops[0] + 1));
  const out = Object.fromEntries(RARITIES.map((r) => [r, 0]));
  for (let k = 0; k < n; k++) {
    let r = random() * total, i = 0;
    while (i < 3 && r >= w[i]) { r -= w[i]; i++; }
    out[RARITIES[i]]++;
  }
  return out;
}
export const bagCount = (bag) => RARITIES.reduce((a, r) => a + (bag[r] || 0), 0);
// Caught: you keep half (rounded down) of each kind.
export const halveBag = (bag) => Object.fromEntries(RARITIES.map((r) => [r, Math.floor((bag[r] || 0) / 2)]));

// The maze's map definition (built with map.js like the round maps).
export function salvageDef(seed = 11) {
  const L = salvageLayout(seed);
  return {
    name: 'The Junkyard',
    style: 'scrap',
    origin: { x: 2400, z: -2400 },
    cellSize: CELL,
    wallHeight: 2.8,   // heaps, not walls
    ledgeHeight: 1.2,
    crateHeight: 0.9,
    fog: [3, 24],   // build 94: dark and close
    flicker: { every: [1e9, 1e9], len: [0, 0], dip: 1 },   // no flickering lights in a forest
    wallMesh: (x, y) => x >= L.room.x0 && x <= L.room.x1 && y >= L.room.y0 && y <= L.room.y1,   // only the station shack's walls are drawn
    layout: L.layout,
    salvage: L,
  };
}

// ---- Building it -------------------------------------------------------------
const PART_COLOR = { common: 0xb8b8b0, uncommon: 0x40e060, rare: 0x40a0ff, core: 0xff40ff };
const PART_NAME = { common: 'SCRAP', uncommon: 'WIRES', rare: 'CIRCUIT', core: 'CORE' };

// kind: 'yard' (the Junkyard, down the mineshaft) or 'school' (build 93: the
// abandoned school off the hub, with the elevator down to the Junkyard).
export function buildSalvage(scene, lighting, kind = 'yard') {
  const school = kind === 'school';
  const def = school ? schoolDef() : salvageDef();
  const map = buildMap(scene, def, lighting);
  map.root.visible = false;
  const grid = new Grid(gridFromDef(def));
  const mgrid = new Grid(gridFromDef(school ? { ...def, floors: def.salvage.monsterFloors.map((f) => f.join('\n')) } : { ...def, layout: def.salvage.monsterLayout }));
  const L = def.salvage, root = map.root;
  const FH = def.wallHeight;
  const C = (x, y, l = 0) => grid.center(x, y, 0).setY(l * FH);
  const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const boxMesh = (w, h, d, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };

  // Junk.
  const mats = {
    wood: lam(0x8a5a30), rust: lam(0x7a4a2a), grey: lam(0x6a7078), dark: lam(0x2a2c30), red: lam(0xa02020),
    screen: new THREE.MeshBasicMaterial({ color: 0x1a2a2a }), glowFront: new THREE.MeshBasicMaterial({ color: 0xd0e8ff }),
    lock: new THREE.MeshBasicMaterial({ color: 0xffc020 }), crack: new THREE.MeshBasicMaterial({ color: 0x000000 }),
  };
  const junk = L.junk.map((spot, i) => {
    const j = JUNK[spot.type];
    const c = C(spot.x, spot.y, spot.l || 0);
    const [dx, dy] = spot.dir;
    const along = dx !== 0 ? 'z' : 'x';     // the wall runs along this axis
    const [sw, sh, sd] = j.size;
    const g = new THREE.Group();
    // Model in local space: +z faces out of the wall.
    if (spot.type === 'crate') { boxMesh(sw, sh, sd, mats.wood, 0, sh / 2, 0, g); for (const y of [0.15, sh - 0.15]) boxMesh(sw + 0.02, 0.08, sd + 0.02, mats.rust, 0, y, 0, g); }
    if (spot.type === 'locker') { boxMesh(sw, sh, sd, mats.grey, 0, sh / 2, 0, g); for (let k = 0; k < 3; k++) boxMesh(0.3, 0.02, 0.01, mats.dark, 0, sh - 0.25 - k * 0.06, sd / 2 + 0.005, g); boxMesh(0.04, 0.12, 0.03, mats.dark, sw / 2 - 0.08, sh / 2, sd / 2 + 0.01, g); }
    if (spot.type === 'tv') { boxMesh(sw, sh, sd, mats.dark, 0, sh / 2, 0, g); boxMesh(sw * 0.75, sh * 0.7, 0.01, mats.screen, 0, sh / 2, sd / 2 + 0.006, g); }
    if (spot.type === 'vending') { boxMesh(sw, sh, sd, mats.red, 0, sh / 2, 0, g); boxMesh(sw * 0.6, sh * 0.6, 0.01, mats.glowFront, -0.1, sh * 0.6, sd / 2 + 0.006, g); }
    if (spot.type === 'safe') { boxMesh(sw, sh, sd, mats.dark, 0, sh / 2, 0, g); const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16), mats.grey); dial.rotation.x = Math.PI / 2; dial.position.set(0, sh / 2, sd / 2 + 0.015); g.add(dial); }
    // Cracks that show as it takes damage.
    const cracks = [0, 1, 2].map((k) => { const m = boxMesh(0.02, sh * 0.5, 0.01, mats.crack, -sw * 0.3 + k * sw * 0.3, sh * 0.45, sd / 2 + 0.012, g); m.rotation.z = (k - 1) * 0.5; m.visible = false; return m; });
    // Padlock: shown while your level is too low.
    const lock = new THREE.Group();
    boxMesh(0.16, 0.14, 0.05, mats.lock, 0, 0, 0, lock);
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 12, Math.PI), mats.lock); shackle.position.y = 0.07; lock.add(shackle);
    lock.position.set(0, Math.min(sh * 0.6, 1.2), sd / 2 + 0.04);
    g.add(lock);
    { const sh = blobShadow(Math.max(sw, sd) * 0.75); sh.position.y = 0.014; g.add(sh); }
    // Push it against the wall and face it out.
    const off = CELL / 2 - sd / 2 - 0.05;
    g.position.set(c.x + dx * off, c.y, c.z + dy * off);
    g.rotation.y = Math.atan2(-dx, -dy);
    root.add(g);
    const hw = along === 'x' ? sw / 2 : sd / 2, hd = along === 'x' ? sd / 2 : sw / 2;
    const box = { min: new THREE.Vector3(g.position.x - hw, c.y, g.position.z - hd), max: new THREE.Vector3(g.position.x + hw, c.y + sh, g.position.z + hd) };
    return { i, spot, j, group: g, cracks, lock, box, hp: j.hp, broken: false, respawnIn: 0, need: needLevel(spot) };
  });

  const extraBoxes = school ? buildSchoolDecor(root, def, C) : buildForestJunk(root, def, C);
  // The Junkyard (build 95): the grid's full-cell walls stood in for wrecks and
  // trees (invisible walls). Keep only the floor/roof and the station's walls;
  // the scenery brings its own solid shapes.
  const mapSolids = school ? map.colliders : map.colliders.filter((b) => b.max.y <= 0.01 || b.min.y >= def.wallHeight - 0.01);
  if (!school) {
    const rows = def.layout.trim().split('\n'), r = L.room;
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (rows[y][x] === '#') { const c = C(x, y); mapSolids.push({ min: new THREE.Vector3(c.x - CELL / 2, 0, c.z - CELL / 2), max: new THREE.Vector3(c.x + CELL / 2, def.wallHeight, c.z + CELL / 2) }); }
  }

  // Yellow arrows on the floor: entrance -> station.
  const arrowShape = new THREE.Shape([new THREE.Vector2(0, 0.35), new THREE.Vector2(0.25, 0), new THREE.Vector2(0.09, 0), new THREE.Vector2(0.09, -0.3), new THREE.Vector2(-0.09, -0.3), new THREE.Vector2(-0.09, 0), new THREE.Vector2(-0.25, 0)]);
  const arrowGeo = new THREE.ShapeGeometry(arrowShape), arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd020 });
  for (const a of L.arrows) {
    const m = new THREE.Mesh(arrowGeo, arrowMat);
    const c = C(a.x, a.y);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(-a.dir[0], -a.dir[1]);
    m.position.set(c.x, c.y + 0.015, c.z);
    root.add(m);
  }

  // The salvage station.
  const R = L.room, rc = C(R.cx, R.cy);
  const inner = { x0: C(R.x0 + 1, R.y0 + 1).x - CELL / 2, x1: C(R.x1 - 1, R.y1 - 1).x + CELL / 2, z0: C(R.x0 + 1, R.y0 + 1).z - CELL / 2, z1: C(R.x1 - 1, R.y1 - 1).z + CELL / 2 };
  const light = new THREE.PointLight(0xffe0a0, 6, 14); light.position.set(rc.x, rc.y + 2.6, rc.z); root.add(light);
  // A floor of bright safety stripes, so you know you're safe.
  const stripe = document.createElement('canvas'); stripe.width = stripe.height = 64;
  { const s = stripe.getContext('2d'); s.fillStyle = '#3a3a3a'; s.fillRect(0, 0, 64, 64); s.fillStyle = '#e0b020'; for (let k = -64; k < 64; k += 16) { s.beginPath(); s.moveTo(k, 64); s.lineTo(k + 8, 64); s.lineTo(k + 72, 0); s.lineTo(k + 64, 0); s.fill(); } }
  const stripeTex = new THREE.CanvasTexture(stripe); stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping; stripeTex.repeat.set(1, 1); stripeTex.colorSpace = THREE.SRGBColorSpace;
  for (const [x, y] of R.doors) { const c = C(x, y); const m = new THREE.Mesh(new THREE.PlaneGeometry(CELL, CELL), new THREE.MeshBasicMaterial({ map: stripeTex })); m.rotation.x = -Math.PI / 2; m.position.set(c.x, c.y + 0.012, c.z); root.add(m); }
  // The panel on the north wall (left of the door) and its 4 upgrade buttons on a bench below.
  const panelC = document.createElement('canvas'); panelC.width = 1024; panelC.height = 640;
  const panelTex = new THREE.CanvasTexture(panelC); panelTex.colorSpace = THREE.SRGBColorSpace;
  const wallZ = C(R.cx, R.y0).z + CELL / 2;
  const px = C(R.x0 + 1, R.y0).x + 0.5;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: panelTex }));
  panel.position.set(px, 1.95, wallZ + 0.03); root.add(panel);
  const benchBox = { min: new THREE.Vector3(px - 1.2, 0, wallZ), max: new THREE.Vector3(px + 1.2, 0.9, wallZ + 0.55) };
  boxMesh(2.4, 0.9, 0.55, lam(0x5a4a3a), px, 0.45, wallZ + 0.275);
  const buttons = GEAR.filter((g) => !g.shop).map((gear, k) => {
    const mat = lam(0x404040, { emissive: 0x000000 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.05, 16), mat);
    b.position.set(px - 0.85 + k * 0.565, 0.93, wallZ + 0.3); root.add(b);
    return { gear, mesh: b, mat, pos: b.position.clone(), cool: 0 };
  });
  // The supply crate (flares), in the south-east corner.
  const sc = C(R.x1 - 1, R.y1 - 1);
  const supply = new THREE.Group();
  boxMesh(0.8, 0.6, 0.6, lam(0x3a6a30), 0, 0.3, 0, supply);
  for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 })); f.rotation.z = Math.PI / 2; f.position.set(0, 0.63, -0.15 + k * 0.15); supply.add(f); }
  supply.position.set(sc.x + 0.3, sc.y, sc.z + 0.3); root.add(supply);
  const supplySign = signPlane('SUPPLIES: TOUCH FOR FLARES', '#80ff60'); supplySign.position.set(sc.x + 0.3, 1.2, sc.z + 0.3); supplySign.rotation.y = Math.PI * 0.75; root.add(supplySign);
  const supplyBox = { min: new THREE.Vector3(supply.position.x - 0.4, 0, supply.position.z - 0.3), max: new THREE.Vector3(supply.position.x + 0.4, 0.6, supply.position.z + 0.3) };
  // Build 95: the COIN SHOP (north wall, right of the door) and the backpack
  // hanging on a hook (east wall).
  const shx = C(R.x1 - 1, R.y0).x - 0.4;
  const shopC = document.createElement('canvas'); shopC.width = 768; shopC.height = 512;
  const shopTex = new THREE.CanvasTexture(shopC); shopTex.colorSpace = THREE.SRGBColorSpace;
  const shopPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), new THREE.MeshBasicMaterial({ map: shopTex }));
  shopPanel.position.set(shx, 1.85, wallZ + 0.03); root.add(shopPanel);
  boxMesh(1.8, 0.9, 0.55, lam(0x2a3a4a), shx, 0.45, wallZ + 0.275);
  boxMesh(1.84, 0.05, 0.59, lam(0xe0b020), shx, 0.92, wallZ + 0.275);
  const shopBench = { min: new THREE.Vector3(shx - 0.9, 0, wallZ), max: new THREE.Vector3(shx + 0.9, 0.9, wallZ + 0.55) };
  const shopButtons = SHOP.map((item, k) => {
    const mat = lam(0x404040, { emissive: 0x000000 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.05, 16), mat);
    b.position.set(shx - 0.66 + k * 0.44, 0.97, wallZ + 0.3); root.add(b);
    return { item, mesh: b, mat, pos: b.position.clone(), cool: 0 };
  });
  const hookAt = new THREE.Vector3(inner.x1 - 0.1, 1.45, C(R.x1 - 1, R.y0 + 1).z);
  boxMesh(0.04, 0.04, 0.16, lam(0x2a2a2a), hookAt.x + 0.04, hookAt.y + 0.12, hookAt.z);
  const packMesh = new THREE.Group();
  boxMesh(0.36, 0.48, 0.2, lam(0x3a5a2a), 0, 0, 0, packMesh);           // the bag
  boxMesh(0.3, 0.2, 0.06, lam(0x2e4a22), 0, -0.08, -0.13, packMesh);    // front pocket
  boxMesh(0.37, 0.06, 0.21, lam(0x2a3a1e), 0, 0.21, 0, packMesh);       // the flap
  for (const sx of [-0.1, 0.1]) boxMesh(0.04, 0.44, 0.03, lam(0x1a1a1a), sx, 0, 0.11, packMesh);   // straps
  packMesh.position.copy(hookAt).add(new THREE.Vector3(-0.12, -0.12, 0)); packMesh.rotation.y = -Math.PI / 2; root.add(packMesh);
  const packSign = signPlane('BACKPACK: GRIP IT, PUT IT ON YOUR BACK', '#80ff60', 1.9);
  packSign.position.set(inner.x1 - 0.03, 2.2, hookAt.z); packSign.rotation.y = -Math.PI / 2; root.add(packSign);
  const shopInfo = { c: shopC, tex: shopTex, buttons: shopButtons, packMesh, packHome: packMesh.position.clone(), packRot: packMesh.rotation.y };
  // Station sign over each doorway (outside), so you know you found it.
  const SIDES = { n: [Math.PI, 0, -1], s: [0, 0, 1], w: [-Math.PI / 2, -1, 0], e: [Math.PI / 2, 1, 0] };
  for (const [x, y, ry, ox, oz] of R.doors.map(([x, y]) => [x, y, ...SIDES[y === R.y0 ? 'n' : y === R.y1 ? 's' : x === R.x0 ? 'w' : 'e']])) {
    const s = signPlane('SALVAGE STATION', '#ffd020'); const c = C(x, y);
    s.position.set(c.x + ox * (CELL / 2 + 0.02), 2.75, c.z + oz * (CELL / 2 + 0.02)); s.rotation.y = ry; root.add(s);
  }
  // The mine elevators (build 89; build 93: any number, any way round).
  // dir points out of the map, from the doorway cell to the cage.
  const liftDefs = school ? [
    { id: 'hub', exit: L.door, dir: [1, 0], awayY: LIFT_UP, inText: 'ELEVATOR: STAND INSIDE TO GO UP', outText: 'ELEVATOR \u25b2 HUB', alcove: FH },
    { id: 'yard', exit: L.exit, dir: L.exitDir, awayY: -SHAFT_DOWN, inText: 'ELEVATOR: STAND INSIDE TO GO DOWN', outText: 'MINE ELEVATOR \u25bc JUNKYARD', alcove: FH },
  ] : [
    { id: 'school', exit: L.exit, dir: L.exitDir, awayY: SHAFT_TOP, inText: 'ELEVATOR: STAND INSIDE TO GO UP', outText: 'MINE ELEVATOR \u25b2 SCHOOL', alcove: 0, shaftFrom: def.wallHeight },
  ];
  const elevators = liftDefs.map((o) => {
    const dc = C(o.exit[0], o.exit[1]);
    const E = buildLift(root, { x: dc.x + o.dir[0] * CELL, z: dc.z + o.dir[1] * CELL, dir: o.dir, awayY: o.awayY, inText: o.inText, alcove: o.alcove, shaftFrom: o.shaftFrom ?? o.alcove });
    E.id = o.id;
    const sg = signPlane(o.outText, '#60ff90');
    sg.position.set(dc.x - o.dir[0] * (CELL / 2 + 0.02), 2.75, dc.z - o.dir[1] * (CELL / 2 + 0.02)); sg.rotation.y = Math.atan2(-o.dir[0], -o.dir[1]); root.add(sg);
    return E;
  });
  if (!school) { const entrySign = signPlane('FOLLOW THE ARROWS TO THE SALVAGE STATION', '#ffd020', 3.2); const ent = C(2, 2); entrySign.position.set(ent.x, 2.7, ent.z - CELL * 1.5 + 0.03 - 0.0); root.add(entrySign); }
  else {   // just inside the front door: which way to go
    const d = C(26, 9), sg = signPlane('SALVAGE ROOM: RIGHT, THEN LEFT', '#ffd020', 1.9);
    sg.position.set(d.x, 2.7, d.z); sg.rotation.y = Math.PI / 2; root.add(sg);
  }

  // Loose boxes (build 92).
  const boxes = L.boxes.map((spot) => {
    const B = ORES[spot.type], [sx, , sz] = B.size, c = C(spot.x, spot.y, spot.l || 0);
    const group = new THREE.Group();
    oreMesh(B, spot.x * 131 + spot.y * 17 + (spot.l || 0) * 7 + 1, group);
    { const sh = blobShadow(Math.max(sx, sz) * 0.9); sh.position.y = 0.014; group.add(sh); }
    if (B.glow) { const gl = new THREE.PointLight(0x60e0ff, 0.8, 3); gl.position.y = 0.3; group.add(gl); }
    const home = new THREE.Vector3(c.x + 0.35, c.y, c.z - 0.3);
    group.position.copy(home); group.rotation.y = (spot.x * 7 + spot.y * 3) % 6;
    root.add(group);
    return { spot, B, group, home, state: 'home', respawnIn: 0 };
  });
  // The BOX OPENER (build 92): south-west corner of the station. Drop a box in
  // the hopper, or touch the big button to open everything in your backpack.
  const oc = C(R.x0 + 1, R.y1 - 1), ox = oc.x - 0.25, oz = oc.z + 0.25;
  const opener = new THREE.Group();
  boxMesh(0.9, 1.0, 0.8, lam(0x3a5a7a), 0, 0.5, 0, opener);
  boxMesh(0.95, 0.08, 0.85, lam(0xe0b020), 0, 1.0, 0, opener);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.35, 4, 1, true), new THREE.MeshLambertMaterial({ color: 0x6a6a6a, side: THREE.DoubleSide }));
  hopper.rotation.y = Math.PI / 4; hopper.position.set(0, 1.22, 0); opener.add(hopper);
  const chute = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0x050505 })); chute.rotation.x = -Math.PI / 2; chute.position.set(0, 1.05, 0); opener.add(chute);
  const openMat = lam(0xd02020, { emissive: 0x400000 });
  const openBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 16), openMat); openBtn.rotation.x = Math.PI / 2;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.25), lam(0x2a2a2a));
  opener.position.set(ox, 0, oz); opener.rotation.y = Math.PI * 0.75; root.add(opener);
  // The button and the tray face into the room (towards the middle).
  const toMid = new THREE.Vector3(rc.x - ox, 0, rc.z - oz).normalize();
  openBtn.position.set(ox + toMid.x * 0.5, 0.8, oz + toMid.z * 0.5); openBtn.lookAt(openBtn.position.clone().add(toMid)); openBtn.rotateX(Math.PI / 2); root.add(openBtn);
  tray.position.set(ox + toMid.x * 0.55, 0.35, oz + toMid.z * 0.55); root.add(tray);
  for (const [txt, w, y] of [['ORE CRUSHER', 1.3, 2.05], ['DROP AN ORE IN, OR PRESS RED: PARTS + COINS', 2.1, 1.7]]) {
    const sg = signPlane(txt, '#60c0ff', w); sg.position.set(ox + toMid.x * 0.1, y, oz + toMid.z * 0.1); sg.lookAt(ox + toMid.x, y, oz + toMid.z); root.add(sg);
  }
  const openerBox = { min: new THREE.Vector3(ox - 0.55, 0, oz - 0.55), max: new THREE.Vector3(ox + 0.55, 1.05, oz + 0.55) };
  const openerInfo = { button: openBtn.position.clone(), mat: openMat, hopper: new THREE.Vector3(ox, 1.25, oz), out: tray.position.clone() };

  const colliders = () => [...mapSolids, ...extraBoxes, benchBox, shopBench, supplyBox, openerBox, ...elevators.flatMap((E) => E.boxes()), ...junk.filter((k) => !k.broken).map((k) => k.box)];
  return { kind, def, map, grid, mgrid, root, junk, panel: { c: panelC, tex: panelTex }, buttons, shop: shopInfo, supplyBox, boxes, opener: openerInfo, inner, spawn: C(...L.spawn), elevators, colliders };
}
// ---- The forest junkyard look (build 91) ------------------------------------
// Rusting buses and cars, trucks, piles of barrels and tyres, trees, a forest
// edge and debris on the ground. Everything is merged into 4 meshes (paint,
// rust, plain, glass) so it's cheap to draw on a headset.
const PAINT = [0x6a9a90, 0x8ab8a8, 0xc8b890, 0xa04a34, 0x4a6a8a, 0xb89a48, 0x5a7a4a, 0xd0d0c0, 0x8a5a7a];
class Merger {
  // Build 94: one mesh per kind per 20 m chunk, so what's behind you (or far
  // away) isn't drawn at all.
  constructor() { this.lists = {}; this.col = new THREE.Color(); this.v = new THREE.Vector3(); }
  add(kind, geo, m, color) {
    this.v.setFromMatrixPosition(m);
    kind = `${kind}|${Math.floor(this.v.x / 20)},${Math.floor(this.v.z / 20)}`;
    (this.lists[kind] ||= []);
    let g = geo.clone().applyMatrix4(m);
    if (g.index) g = g.toNonIndexed();   // some shapes come without an index: make them all the same
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    this.col.setHex(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = this.col.r; arr[i * 3 + 1] = this.col.g; arr[i * 3 + 2] = this.col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.lists[kind].push(g);
  }
  build(root, mats) {
    for (const [key, list] of Object.entries(this.lists)) if (list.length) root.add(new THREE.Mesh(mergeGeometries(list), mats[key.split('|')[0]]));
  }
}
function paintTexture() {   // faded paint, flaking to rust (tinted by the vertex colour)
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e0e0dc'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 120; k++) { const v = Math.random(); g.fillStyle = v < 0.5 ? `rgba(150,80,40,${0.3 + Math.random() * 0.5})` : v < 0.8 ? `rgba(100,50,25,${0.3 + Math.random() * 0.5})` : `rgba(90,110,60,${0.3 + Math.random() * 0.3})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 9, 1 + Math.random() * 6, Math.random() * 3, 0, 7); g.fill(); }
  for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(120,60,25,0.4)'; g.fillRect(Math.random() * 128, Math.random() * 64, 2, 20 + Math.random() * 50); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function buildForestJunk(root, def, C) {
  const L = def.salvage, R = rng(91), M = new Merger();
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 7), cone = new THREE.ConeGeometry(1, 1, 6, 1, true), tor = new THREE.TorusGeometry(0.33, 0.13, 5, 9), ball = new THREE.IcosahedronGeometry(1, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sv = new THREE.Vector3();
  const local = (x, y, z, rx, ry, rz, sx, sy, sz) => m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sv.set(sx, sy, sz));
  // A piece at local (x, y, z) of a thing placed by `P` (a Matrix4).
  const piece = (P, kind, geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => M.add(kind, geo, new THREE.Matrix4().multiplyMatrices(P, local(x, y, z, rx, ry, rz, sx, sy, sz)), color);
  const place = (x, z, yaw, tilt = 0, roll = 0, y = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const DARK = 0x16181a, TYRE = 0x1a1816, MOSS = 0x4a6a2a;

  const wheels = (P, r, Lh, W, n) => {   // n per side; some missing
    for (let i = 0; i < n; i++) for (const sd of [-1, 1]) if (r() > 0.2) piece(P, 'plain', cyl, TYRE, -Lh + (i / Math.max(1, n - 1)) * 2 * Lh, 0.32, sd * W / 2, 0.32, 0.22, 0.32, Math.PI / 2);
  };
  const car = (P, r) => {
    const col = pick(r, PAINT), Lc = 3.6, W = 1.7;
    piece(P, 'paint', box, col, 0, 0.6, 0, Lc, 0.55, W);
    piece(P, 'paint', box, col, -0.25, 0.97, 0, Lc * 0.5, 0.2, W * 0.92);
    piece(P, 'glass', box, DARK, -0.25, 1.17, 0, Lc * 0.46, 0.22, W * 0.88);
    piece(P, 'paint', box, col, -0.25, 1.31, 0, Lc * 0.5, 0.07, W * 0.92);
    piece(P, 'rust', box, 0x8a5030, Lc / 2 + 0.05, 0.5, 0, 0.1, 0.18, W);           // bumpers
    piece(P, 'rust', box, 0x8a5030, -Lc / 2 - 0.05, 0.5, 0, 0.1, 0.18, W);
    if (r() < 0.7) piece(P, 'plain', box, MOSS, -0.25 + (r() - 0.5) * 0.4, 1.36, 0, Lc * 0.4 * (0.5 + r() * 0.5), 0.04, W * 0.7);
    if (r() < 0.5) piece(P, 'plain', box, MOSS, 1.2, 0.89, (r() - 0.5) * 0.5, 0.8, 0.04, 1.0);
    wheels(P, r, 1.15, W + 0.05, 2);
  };
  const bus = (P, r) => {
    const col = pick(r, PAINT), Lb = 5.6, W = 2.1;
    piece(P, 'paint', box, col, 0, 0.85, 0, Lb, 1.1, W);
    piece(P, 'glass', box, DARK, 0, 1.75, 0, Lb * 0.96, 0.7, W * 0.98);
    for (let k = 0; k <= 7; k++) for (const sd of [-1, 1]) piece(P, 'paint', box, col, -Lb / 2 + 0.1 + k * (Lb - 0.2) / 7, 1.75, sd * W / 2, 0.12, 0.7, 0.04);
    piece(P, 'paint', box, col, 0, 2.2, 0, Lb, 0.22, W);
    piece(P, 'plain', box, MOSS, (r() - 0.5) * 0.6, 2.33, 0, Lb * (0.6 + r() * 0.3), 0.06, W * 0.85);
    piece(P, 'rust', box, 0x7a4528, Lb / 2 + 0.04, 0.7, 0, 0.08, 0.5, W * 0.9);      // grille
    piece(P, 'rust', box, 0x8a5030, 0, 0.35, 0, Lb * 0.98, 0.12, W * 1.01);           // rusty skirt
    wheels(P, r, 1.9, W + 0.05, 2);
  };
  const truck = (P, r) => {
    const col = pick(r, PAINT);
    piece(P, 'paint', box, col, 1.2, 1.0, 0, 1.4, 1.5, 1.9);
    piece(P, 'glass', box, DARK, 1.55, 1.45, 0, 0.72, 0.45, 1.92);
    piece(P, 'rust', box, 0x6a4a30, -0.6, 0.75, 0, 2.4, 0.18, 1.9);
    for (const sd of [-1, 1]) piece(P, 'rust', box, 0x6a4a30, -0.6, 1.0, sd * 0.93, 2.4, 0.4, 0.06);
    piece(P, 'plain', box, MOSS, 1.2, 1.77, 0, 1.1, 0.05, 1.4);
    wheels(P, r, 1.3, 1.95, 2);
    if (r() < 0.6) piece(P, 'rust', cyl, 0x7a4a2a, -0.8, 1.27, 0.3, 0.3, 0.9, 0.3);   // a drum in the back
  };
  const barrel = (P, r, x, z) => {
    const lying = r() < 0.35, col = pick(r, [0x7a4a2a, 0x3a5a7a, 0x8a7a3a, 0x4a6a4a, 0x6a3a2a]);
    if (lying) piece(P, 'rust', cyl, col, x, 0.3, z, 0.3, 0.9, 0.3, Math.PI / 2, 0, r() * 3);
    else piece(P, 'rust', cyl, col, x, 0.45, z, 0.3, 0.9, 0.3);
  };
  const pile = (P, r) => {
    const t = r();
    if (t < 0.35) { const n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) barrel(P, r, (r() - 0.5) * 1.1, (r() - 0.5) * 1.1); }
    else if (t < 0.6) { const n = 2 + Math.floor(r() * 4); for (let k = 0; k < n; k++) piece(P, 'plain', tor, TYRE, (r() - 0.5) * 0.1, 0.13 + k * 0.25, 0, 1, 1, 1, Math.PI / 2); piece(P, 'plain', tor, TYRE, 0.55, 0.36, 0.3, 1, 1, 1, 0.2, 0, 0.3); }
    else if (t < 0.8) { piece(P, 'paint', box, pick(r, [0xd8d0b8, 0xc0c8c0, 0xb8a888]), 0, 0.8, 0, 0.75, 1.6, 0.7, 0, 0, (r() - 0.5) * 0.4); barrel(P, r, 0.6, 0.5); }   // old fridge
    else { piece(P, 'rust', box, 0x8a4a2a, 0, 0.6, 0, 1.4, 1.2, 0.05, -0.25, 0, 0); piece(P, 'rust', box, 0x6a5a4a, 0.1, 0.5, 0.3, 1.2, 1.0, 0.05, -0.4, 0.3, 0); barrel(P, r, -0.5, -0.4); }   // sheets of metal leaning together
  };
  const tree = (x, z, r, big = false) => {
    const h = (big ? 9 : 6.5) + r() * 5, P = place(x, z, r() * 6.28, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06);
    if (r() < 0.75) {   // pine
      piece(P, 'plain', cyl, 0x4a3424, 0, h / 2, 0, 0.2, h, 0.2);
      for (let k = 0; k < 4; k++) { const y = h * (0.35 + k * 0.17), rr = (1.9 - k * 0.38) * (0.8 + r() * 0.3); piece(P, 'plain', cone, pick(r, [0x1e3a20, 0x243e22, 0x2a4626, 0x1a3220]), 0, y, 0, rr, h * 0.3, rr); }
    } else {            // birch-ish
      piece(P, 'plain', cyl, 0xb0aa9a, 0, h / 2, 0, 0.14, h, 0.14);
      for (let k = 0; k < 3; k++) piece(P, 'plain', ball, pick(r, [0x3a5a2a, 0x4a6a30, 0x5a6a34]), (r() - 0.5) * 1.2, h * (0.75 + k * 0.08), (r() - 0.5) * 1.2, 1.3 + r() * 0.6, 1.1 + r() * 0.4, 1.3 + r() * 0.6);
    }
  };
  // Wrecks and piles, each filling its footprint (with a little jitter).
  // Build 95: solid shapes that match what you see (no invisible walls).
  const solids = [];
  const solid = (cx, cz, hx, hz, h) => solids.push({ min: new THREE.Vector3(cx - hx, 0, cz - hz), max: new THREE.Vector3(cx + hx, h, cz + hz) });
  const SIZE = { bus: [5.7, 2.15, 2.4], car: [3.8, 1.8, 1.45], truck: [3.4, 2.0, 1.8], pile: [1.3, 1.3, 1.3] };
  for (const hp of L.heaps) {
    const r = rng(hp.seed), a = C(hp.x0, hp.y0);
    const cx = a.x + (hp.w - 1) * CELL / 2, cz = a.z + (hp.h - 1) * CELL / 2;
    const along = hp.w >= hp.h ? 0 : Math.PI / 2, flip = r() < 0.5 ? Math.PI : 0, j = (r() - 0.5) * 0.25;
    const yaw = along + flip + j;
    const P = place(cx, cz, yaw, (r() - 0.5) * 0.06, (r() - 0.5) * 0.08, -0.06);
    ({ bus, car, truck, pile })[hp.kind](P, r);
    const [Ln, Wd, H] = SIZE[hp.kind], co = Math.abs(Math.cos(yaw)), si = Math.abs(Math.sin(yaw));
    solid(cx, cz, co * Ln / 2 + si * Wd / 2, si * Ln / 2 + co * Wd / 2, H);
  }
  for (const [x, y] of L.trees) { const c = C(x, y), tx = c.x + (R() - 0.5) * 0.4, tz = c.z + (R() - 0.5) * 0.4; tree(tx, tz, R); solid(tx, tz, 0.22, 0.22, 6); }
  // The forest edge: the border and three rings of trees outside it (not over the elevator).
  const Wn = def.layout.split('\n')[0].length;
  for (let y = -7; y < Wn + 7; y++) for (let x = -7; x < Wn + 7; x++) {
    const edge = x <= 0 || y <= 0 || x >= Wn - 1 || y >= Wn - 1;
    if (!edge || (x <= 0 && y >= -1 && y <= 5)) continue;
    if (R() < (x < 0 || y < 0 || x >= Wn || y >= Wn ? 0.45 : 0.9)) { const c = C(x, y); tree(c.x + (R() - 0.5) * 1.2, c.z + (R() - 0.5) * 1.2, R, true); }
  }
  // Debris on the ground: tyres, logs, sheets of metal, branches, fallen barrels.
  const rows = def.layout.split('\n');
  const nearStation = (x, y) => Math.abs(x - L.room.cx) <= 4 && Math.abs(y - L.room.cy) <= 4;
  for (let y = 1; y < rows.length - 1; y++) for (let x = 1; x < rows[0].length - 1; x++) {
    if (rows[y][x] === '#' || nearStation(x, y) || (x <= 3 && y <= 3) || R() > 0.45) continue;
    const c = C(x, y), px = c.x + (R() - 0.5) * 1.4, pz = c.z + (R() - 0.5) * 1.4, P = place(px, pz, R() * 6.28), t = R();
    if (t < 0.3) piece(P, 'plain', tor, TYRE, 0, 0.12, 0, 1, 1, 1, Math.PI / 2 + (R() - 0.5) * 0.3);
    else if (t < 0.5) piece(P, 'plain', cyl, 0x4a3a2a, 0, 0.13, 0, 0.13, 1.2 + R() * 1.8, 0.13, 0, 0, Math.PI / 2);
    else if (t < 0.68) piece(P, 'rust', box, pick(R, [0x8a4a2a, 0x9a3a2a, 0x6a6a5a, 0x5a7a8a]), 0, 0.04, 0, 0.6 + R() * 0.8, 0.03, 0.4 + R() * 0.5, (R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.2);
    else if (t < 0.88) for (let k = 0; k < 3; k++) piece(P, 'plain', cyl, 0x3a2a1a, (R() - 0.5) * 0.6, 0.05, (R() - 0.5) * 0.6, 0.035, 0.8 + R() * 1.2, 0.035, 0, R() * 3, Math.PI / 2);
    else piece(P, 'rust', cyl, pick(R, [0x7a4a2a, 0x3a5a7a]), 0, 0.3, 0, 0.3, 0.9, 0.3, Math.PI / 2, 0, 0);
  }
  // A rusty chain-link fence all round the yard (with a gap to the elevator).
  {
    const rowsL = def.layout.split('\n'), Wn2 = rowsL[0].length, Hn = rowsL.length;
    const c0 = C(0, 0), ox = c0.x - CELL / 2, oz = c0.z - CELL / 2;
    const X0 = ox + CELL, X1 = ox + (Wn2 - 1) * CELL, Z0 = oz + CELL, Z1 = oz + (Hn - 1) * CELL, FH2 = 2.6, T2 = 0.06;
    const gz0 = oz + L.exit[1] * CELL, gz1 = gz0 + CELL;
    const runs = [[X0, Z0, X1, Z0], [X0, Z1, X1, Z1], [X1, Z0, X1, Z1], [X0, Z0, X0, gz0], [X0, gz1, X0, Z1], [ox, gz0, X0, gz0], [ox, gz1, X0, gz1]];
    const link = document.createElement('canvas'); link.width = link.height = 64;
    { const g = link.getContext('2d'); g.strokeStyle = '#8a7a6a'; g.lineWidth = 2; for (let k = -64; k < 128; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); } g.fillStyle = 'rgba(150,70,30,0.5)'; for (let k = 0; k < 30; k++) g.fillRect(Math.random() * 64, Math.random() * 64, 3, 3); }
    const linkTex = new THREE.CanvasTexture(link); linkTex.wrapS = linkTex.wrapT = THREE.RepeatWrapping; linkTex.colorSpace = THREE.SRGBColorSpace;
    const meshMat = new THREE.MeshLambertMaterial({ map: linkTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
    const postMat = new THREE.MeshLambertMaterial({ map: rustTexture(true) });
    for (const [ax, az, bx, bz] of runs) {
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.1) continue;
      const tex = linkTex.clone(); tex.repeat.set(len / 0.6, FH2 / 0.6); tex.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, FH2), meshMat.clone()); m.material.map = tex;
      m.position.set((ax + bx) / 2, FH2 / 2, (az + bz) / 2); m.rotation.y = ax === bx ? Math.PI / 2 : 0; root.add(m);
      for (let k = 0; k <= Math.ceil(len / 2.5); k++) { const t = Math.min(1, k * 2.5 / len); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, FH2 + 0.2, 6), postMat); post.position.set(ax + (bx - ax) * t, (FH2 + 0.2) / 2, az + (bz - az) * t); root.add(post); }
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6), postMat); top.rotation.set(ax === bx ? Math.PI / 2 : 0, 0, ax === bx ? 0 : Math.PI / 2); top.position.set((ax + bx) / 2, FH2, (az + bz) / 2); root.add(top);
      solids.push({ min: new THREE.Vector3(Math.min(ax, bx) - T2, 0, Math.min(az, bz) - T2), max: new THREE.Vector3(Math.max(ax, bx) + T2, FH2 + 1, Math.max(az, bz) + T2) });
    }
  }
  M.build(root, {
    paint: new THREE.MeshLambertMaterial({ map: paintTexture(), vertexColors: true }),
    rust: new THREE.MeshLambertMaterial({ map: rustTexture(), vertexColors: true }),
    plain: new THREE.MeshLambertMaterial({ vertexColors: true }),
    glass: new THREE.MeshLambertMaterial({ vertexColors: true }),
  });
  return solids;
}

export const SHAFT_TOP = 60;
export const SHAFT_DOWN = 14;
export const LIFT_UP = 30;      // build 93: the school's entrance shaft (from the hub)   // build 93: the school's elevator goes this far down before it switches to the Junkyard
// Rusty metal: brown-orange with flaky patches and drips (bars: finer, darker).
function rustTexture(bars = false) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bars ? '#4a2a18' : '#5a3a26'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < (bars ? 260 : 180); k++) {
    const v = Math.random();
    g.fillStyle = v < 0.4 ? `rgba(160,80,30,${0.3 + Math.random() * 0.5})` : v < 0.7 ? `rgba(110,50,20,${0.4 + Math.random() * 0.4})` : v < 0.85 ? `rgba(70,64,58,${0.4 + Math.random() * 0.4})` : `rgba(200,110,40,${0.3 + Math.random() * 0.4})`;
    g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 1 + Math.random() * (bars ? 3 : 7), 1 + Math.random() * (bars ? 3 : 5), Math.random() * 3, 0, 7); g.fill();
  }
  for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(120,55,20,0.45)'; g.fillRect(Math.random() * 128, Math.random() * 60, 2, 20 + Math.random() * 60); }   // drips
  if (!bars) for (let x = 8; x < 128; x += 30) for (let y = 8; y < 128; y += 30) { g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }   // bolts
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}     // how far up the hub is (m)
function rockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#4a4038'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 400; k++) { const v = 40 + Math.random() * 50; g.fillStyle = `rgba(${v + 20},${v + 10},${v},${0.3 + Math.random() * 0.5})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 9, 1 + Math.random() * 5, Math.random() * 3, 0, 7); g.fill(); }
  for (let y = 0; y < 128; y += 32) { g.fillStyle = 'rgba(20,16,12,0.6)'; g.fillRect(0, y, 128, 3); }   // timber rings
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Build 94: a soft round shadow to put under things (monsters, junk, boxes).
let blobTex = null;
export function blobShadow(r) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.65)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1;
  return m;
}

// ---- The rusty mine elevator (build 89/90; build 93: shared) ---------------
// A cage at (x, z) whose door faces back along -dir. awayY > 0: the shaft goes
// up from shaftFrom; awayY < 0: it goes down below the floor. alcove: walls
// (that high) round the cage, open on the door side. offset: added to the
// colliders and E.x/E.z (when parent isn't at the world origin).
export function buildLift(parent, { x, z, dir, awayY, inText, alcove = 0, shaftFrom = 0, offset = null }) {
  const o = offset || new THREE.Vector3();
  const [edx, edz] = dir;
  const boxMesh = (w, h, d, mat, px, py, pz, par = parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(px, py, pz); par.add(m); return m; };
  const shaftMat = new THREE.MeshLambertMaterial({ map: rockTexture(), side: THREE.BackSide });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc060 });
  if (awayY > 0) {
    const h = awayY + 6 - shaftFrom;
    shaftMat.map.repeat.set(1, h / 4);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(CELL + 0.5, h, CELL + 0.5), shaftMat);
    shaft.position.set(x, shaftFrom + h / 2, z); parent.add(shaft);
    for (let y = shaftFrom + 3; y < awayY + 4; y += 6) for (const side of [-1, 1]) boxMesh(0.12, 0.25, 0.12, lampMat, x + side * (CELL / 2 + 0.18), y, z + side * 0.6);
  } else {
    const h = -awayY + 4;
    shaftMat.map.repeat.set(1, h / 4);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(CELL + 0.5, h, CELL + 0.5), shaftMat);
    shaft.position.set(x, -h / 2 - 0.02, z); parent.add(shaft);
    for (let y = -3; y > awayY - 2; y -= 4) for (const side of [-1, 1]) boxMesh(0.12, 0.25, 0.12, lampMat, x + side * (CELL / 2 + 0.18), y, z + side * 0.6);
  }
  if (alcove) {
    const alc = new THREE.MeshLambertMaterial({ color: 0x4a4844, side: THREE.DoubleSide }), H = alcove, w = CELL + 0.5;
    const pl = (pw, ph, px, py, pz, ry, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), alc); m.position.set(px, py, pz); m.rotation.set(rx, ry, 0); parent.add(m); };
    pl(w, H, x + edx * w / 2, H / 2, z + edz * w / 2, edx ? Math.PI / 2 : 0);   // back
    pl(w, H, x + edz * w / 2, H / 2, z + edx * w / 2, edx ? 0 : Math.PI / 2);   // sides
    pl(w, H, x - edz * w / 2, H / 2, z - edx * w / 2, edx ? 0 : Math.PI / 2);
    if (awayY < 0) pl(w, w, x, H, z, 0, Math.PI / 2);                            // roof (not under a shaft going up)
  }
  const cage = new THREE.Group();
  // Build 90: old and rusty: rust-streaked plates and bars, a dented roof, cables up the shaft.
  const rustTex = rustTexture(), rustBars = rustTexture(true);
  const iron = new THREE.MeshLambertMaterial({ map: rustBars }), plate = new THREE.MeshLambertMaterial({ map: rustTex });
  boxMesh(CELL, 0.12, CELL, plate, 0, -0.06, 0, cage);
  boxMesh(CELL, 0.1, CELL, iron, 0, 2.9, 0, cage);
  const bar = new THREE.CylinderGeometry(0.025, 0.025, 2.9, 6).translate(0, 1.45, 0);
  for (let k = 0; k <= 8; k++) {
    const u = -CELL / 2 + (k / 8) * CELL;
    for (const [bx, bz] of [[-CELL / 2, u], [u, -CELL / 2], [u, CELL / 2]]) { const m = new THREE.Mesh(bar, iron); m.position.set(bx, 0, bz); cage.add(m); }
  }
  const door = new THREE.Group();   // a sliding grate on the open side
  const doorIron = new THREE.MeshLambertMaterial({ map: rustBars, color: 0xc08060 });
  for (let k = 0; k <= 8; k++) { const m = new THREE.Mesh(bar, doorIron); m.position.set(0, 0, -CELL / 2 + (k / 8) * CELL); door.add(m); }
  for (const y of [0.15, 1.45, 2.75]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, CELL), doorIron); r.position.set(0, y, 0); door.add(r); }
  door.position.x = CELL / 2; cage.add(door);
  for (const y of [0.15, 1.45, 2.75]) {
    boxMesh(0.06, 0.06, CELL, iron, -CELL / 2, y, 0, cage);
    for (const bz of [-CELL / 2, CELL / 2]) boxMesh(CELL, 0.06, 0.06, iron, 0, y, bz, cage);
  }
  boxMesh(0.04, 1.2, CELL * 0.9, plate, -CELL / 2 - 0.03, 0.7, 0, cage);
  const cable = new THREE.MeshLambertMaterial({ color: 0x2a2420 }), cl = Math.max(8, awayY + 10);
  for (const cz of [-0.3, 0.3]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, cl, 5), cable); c.position.set(0, 2.95 + cl / 2, cz); cage.add(c); }
  boxMesh(0.5, 0.3, 0.9, plate, 0, 3.1, 0, cage);   // the winch block on the roof
  const cageLight = new THREE.PointLight(0xffb070, 2.6, 7); cageLight.position.set(0, 2.6, 0); cage.add(cageLight);
  const sign = signPlane(inText, '#60ff90', 1.9); sign.position.set(-CELL / 2 + 0.05, 2.5, 0); sign.rotation.y = Math.PI / 2; cage.add(sign);
  cage.position.set(x, 0, z); cage.rotation.y = Math.atan2(edz, -edx); parent.add(cage);
  // Build 94: a gate on the landing (stays put) that shuts over the shaft while the cage is away.
  const landing = new THREE.Group(), gate = new THREE.Group();
  for (let k = 0; k <= 8; k++) { const m = new THREE.Mesh(bar, doorIron); m.position.set(0, 0, -CELL / 2 + (k / 8) * CELL); gate.add(m); }
  for (const y of [0.15, 1.45, 2.75]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, CELL), doorIron); r.position.set(0, y, 0); gate.add(r); }
  gate.position.x = CELL / 2 + 0.14; landing.add(gate);
  landing.position.set(x, 0, z); landing.rotation.y = cage.rotation.y; parent.add(landing);
  const E = { cage, door, gate, x: x + o.x, z: z + o.z, doorOpen: 1, gateOpen: 1, restY: 0, awayY, down: awayY < 0 };
  // Boxes in the cage's own frame (door on +x), turned to face the way it faces.
  const ca = Math.cos(cage.rotation.y), sa = Math.sin(cage.rotation.y);
  E.boxes = () => {
    const y = cage.position.y + o.y, h = CELL / 2;
    const b = (x0, y0, z0, x1, y1, z1) => {
      const xs = [], zs = [];
      for (const [lx, lz] of [[x0, z0], [x1, z1]]) { xs.push(E.x + lx * ca + lz * sa); zs.push(E.z - lx * sa + lz * ca); }
      return { min: new THREE.Vector3(Math.min(...xs), y0, Math.min(...zs)), max: new THREE.Vector3(Math.max(...xs), y1, Math.max(...zs)) };
    };
    const out = [b(-h, y - 0.4, -h, h, y, h), b(-h - 0.1, y, -h, -h, y + 3, h), b(-h, y, -h - 0.1, h, y + 3, -h), b(-h, y, h, h, y + 3, h + 0.1), b(-h, y + 2.9, -h, h, y + 3.1, h)];
    if (E.doorOpen < 0.6) out.push(b(h, y, -h, h + 0.1, y + 3, h));
    if (E.gateOpen < 0.6) out.push(b(h + 0.08, o.y, -h, h + 0.22, o.y + 3, h));   // the landing gate
    return out;
  };
  return E;
}
// Running one. Stand inside for 1.5 s (after stepping out once): the door
// shuts and it takes you to awayY. Build 94: once everyone is off and has
// walked away, it goes straight back (empty) and waits at awayY; walk up to
// the doorway and it comes back for you.
// host: { sound, pulseBoth(s, ms), moveBy(dy) }.
// update() -> 'away' (got you to the other end) | 'leaving' | 'arrived' | null.
const CALL_R = 3.0, LEAVE_R = 4.0;
export class Lift {
  constructor(E, host) { this.E = E; this.h = host; this.reset(); }
  // parked: the cage starts away (it comes when you walk up).
  reset(parked = true) {
    const E = this.E; this.ride = null; this.closing = null; this.inCage = 0; this.armed = false; this.rumble = 0; this.awayT = 0;
    this.parked = parked;
    E.cage.position.y = parked ? E.awayY : E.restY;
    E.doorOpen = E.gateOpen = parked ? 0 : 1;
    E.door.position.z = E.gate.position.z = parked ? 0 : CELL - 0.1;
  }
  get busy() { return (!!this.ride && this.ride.carry) || this.closing === 'board'; }
  arrive(dur) { const E = this.E; this.reset(true); this.parked = false; this.ride = { from: E.awayY, to: E.restY, t: 0, dur, carry: true }; }
  update(dt, head, awayDur = 6) {
    const E = this.E, R = this.ride;
    let out = null;
    const flat = Math.hypot(head.x - E.x, head.z - E.z), sameFloor = Math.abs(head.y - E.restY - 1.5) < 2.5;
    if (R) {
      R.t += dt;
      const k = Math.min(1, R.t / R.dur), e = k * k * (3 - 2 * k);
      const y = R.from + (R.to - R.from) * e, dy = y - E.cage.position.y;
      E.cage.position.y = y;
      if (R.carry) {
        this.h.moveBy(dy);
        if ((this.rumble -= dt) <= 0) { this.rumble = 0.35 + Math.random() * 0.3; this.h.pulseBoth(0.15 + Math.random() * 0.2, 60); }
      }
      if (k >= 1) {
        this.ride = null;
        if (R.to === E.awayY) { if (R.carry) return 'away'; this.parked = true; }
        else { this.h.sound.chime(); if (R.carry) out = 'arrived'; }
      }
    }
    // Parked away: come back when someone walks up to the doorway.
    if (this.parked && !this.ride && flat < CALL_R && sameFloor) {
      this.parked = false; this.ride = { from: E.awayY, to: E.restY, t: 0, dur: Math.min(6, Math.abs(E.awayY) / 6), carry: false };
      this.h.sound.beep(400, 0.15, 0.12);
    }
    const atRest = !this.ride && Math.abs(E.cage.position.y - E.restY) < 0.01;
    const want = atRest && !this.closing ? 1 : 0;
    E.doorOpen += Math.sign(want - E.doorOpen) * Math.min(Math.abs(want - E.doorOpen), dt * 1.2);
    E.gateOpen += Math.sign(want - E.gateOpen) * Math.min(Math.abs(want - E.gateOpen), dt * 1.2);
    E.door.position.z = E.doorOpen * (CELL - 0.1);
    E.gate.position.z = E.gateOpen * (CELL - 0.1);
    const inside = Math.abs(head.x - E.x) < CELL / 2 - 0.1 && Math.abs(head.z - E.z) < CELL / 2 - 0.1 && head.y < E.cage.position.y + 3 && head.y > E.cage.position.y - 0.5;
    if (atRest) {
      if (Math.abs(head.x - E.x) > CELL / 2 + 0.4 || Math.abs(head.z - E.z) > CELL / 2 + 0.4) this.armed = true;   // step out once before it takes you
      this.inCage = inside && this.armed ? this.inCage + dt : 0;
      this.awayT = !inside && (flat > LEAVE_R || !sameFloor) ? this.awayT + dt : 0;
      if (this.closing) {
        if (E.doorOpen <= 0 && E.gateOpen <= 0) {
          const carry = this.closing === 'board' || inside;   // (jumped in as it shut: it takes you)
          this.closing = null;
          this.ride = { from: E.restY, to: E.awayY, t: 0, dur: carry ? awayDur : Math.min(6, Math.abs(E.awayY) / 6), carry };
          if (carry) out = 'leaving';
        }
      } else if (this.inCage > 1.5) { this.closing = 'board'; this.h.sound.beep(520, 0.2, 0.15); }
      else if (this.awayT > 1) this.closing = 'empty';   // everyone's off: back it goes
    }
    return out;
  }
}
function signPlane(text, color, w = 2.0) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,8,6,0.85)'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(4, 4, 504, 88);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  let f = 54; do { g.font = `bold ${f}px sans-serif`; f -= 2; } while (g.measureText(text).width > 480);
  g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 96 / 512), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}

// ---- Playing it --------------------------------------------------------------
// host: { scene, sound, hud, pulseBoth(s, ms), makeMonster(id), freeze(sec, lines),
//         blur(), teleport(pos), moveBy(dy), onAway(carry), caughtFx(), onLevelUp(ups) }
//   onAway(carry, id): elevator `id` got to the other end ('hub', 'yard' or 'school').
const SIGHT = 10, WATCHER_SIGHT = 16, CATCH = 1.0, MAZE_SPEED = 0.85, WANDER_SPEED = 0.5;
const HIT_SPEED = 2.0;   // m/s: how fast a hand must swing to count as a hit
export class Salvage {
  constructor(world, host) {
    this.w = world; this.h = host;
    this.active = false;
    this.bag = Object.fromEntries(RARITIES.map((r) => [r, 0]));
    this.flares = 0;
    this.pack = [];                 // build 92: what's in the backpack (ore spots)
    this.worn = false;              // build 95: you have to put the backpack on first
    this.shopKey = '';
    this.held = [null, null];       // a box in each hand
    this.prevGrip = [false, false];
    this.opening = []; this.openT = 0; this.btnCool = 0;
    this.parts = [];
    this.prevHands = [null, null];
    this.handCool = [0, 0];
    this.monsters = MONSTER_SKINS.map((skin, i) => ({ skin, model: host.makeMonster(skin.id), ai: null, mode: 'wander', target: null, wt: 0, cd: 6 + i * 2, invis: 0, stun: 0, lost: 0, last: null }));
    for (const m of this.monsters) { m.model.addTo(world.map.root); m.shadow = blobShadow(0.6); world.map.root.add(m.shadow); }
    this.partGeo = new THREE.OctahedronGeometry(0.07);
    this.partMats = Object.fromEntries(RARITIES.map((r) => [r, new THREE.MeshBasicMaterial({ color: PART_COLOR[r] })]));
    this.partMatsXray = Object.fromEntries(RARITIES.map((r) => [r, new THREE.MeshBasicMaterial({ color: PART_COLOR[r], depthTest: false, transparent: true, opacity: 0.8 })]));
    this.flare = null;
    this.lifts = world.elevators.map((E) => new Lift(E, { sound: host.sound, pulseBoth: (a, b) => host.pulseBoth(a, b), moveBy: (dy) => host.moveBy(dy) }));
    this.heartT = 0; this.grace = 0; this.second = false; this.panelKey = ''; this.lockLevel = -1; this.fullMsg = 0; this.lockMsg = 0;
  }
  get bagCount() { return bagCount(this.bag); }
  inStation(p) { const r = this.w.inner; return p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1; }

  // opts: { via: 'walk' | 'elevator', carry: { bag, pack, flares } }
  // 'walk': you walked in (the school's front door); 'elevator': you arrive in
  // the cage and ride it to this place (and keep what you were carrying).
  enter(opts = { via: 'elevator' }) {
    this.active = true;
    this.w.root.visible = true;
    this.bag = { ...Object.fromEntries(RARITIES.map((r) => [r, 0])), ...(opts.carry?.bag || {}) };
    this.pack = [...(opts.carry?.pack || [])]; this.held = [null, null]; this.opening = [];
    this.flares = opts.carry?.flares ?? 0;
    this.worn = !!opts.carry?.worn; this.hangPack();
    for (const b of this.w.boxes) this.restoreBox(b);
    this.second = false; this.grace = 3;
    for (const p of this.parts) this.w.root.remove(p.mesh);
    this.parts = [];
    for (const k of this.w.junk) this.restore(k);
    // Monsters start spread out, away from the entrance.
    const far = this.farCells(16);
    this.monsters.forEach((m, i) => {
      const [x, y, l] = far[Math.floor((i + 0.5) / this.monsters.length * far.length)];
      m.ai = new MonsterAI(this.w.mgrid, this.w.mgrid.center(x, y, l));
      m.mode = 'wander'; m.target = null; m.stun = 0; m.invis = 0; m.model.root.visible = true;
    });
    // opts.lift: the id of the elevator you arrive in (it rides you here).
    for (const lf of this.lifts) lf.reset(true);
    const lf = this.lifts.find((q) => q.E.id === opts.lift) || this.lifts[0];
    if (opts.via === 'walk') {
      this.grace = 3; this.drawPanel(true);
      this.h.hud.announce(this.arriveLines(), 7, '#ffd020');
      return;
    }
    const E = lf.E;
    lf.arrive(E.awayY > 20 ? 10 : 6);
    this.h.teleport(new THREE.Vector3(E.x, E.awayY, E.z));
    this.grace = 99;
    this.drawPanel(true);
    this.h.hud.announce(E.awayY > 0 ? ['GOING DOWN THE MINESHAFT...', this.w.kind === 'school' ? 'The abandoned school is at the bottom' : 'The Junkyard is at the bottom'] : ['GOING UP...', 'Back to the school'], 5, '#ffd020');
  }
  arriveLines() {
    return this.w.kind === 'school'
      ? ['THE ABANDONED SCHOOL', 'Salvage room: go RIGHT, then LEFT out of the elevator.', 'Two floors. ALL the monsters are in here.']
      : ['THE JUNKYARD', 'Smash junk for parts. Follow the arrows to the SALVAGE STATION.', 'Smashing is loud: ALL the monsters are in here.'];
  }
  // What you take with you in the elevator.
  carry() { const held = this.held.filter((b) => b && !b.isPack).map((b) => b.spot); return { bag: { ...this.bag }, pack: this.worn ? [...this.pack, ...held].slice(0, progress.packSize()) : [], flares: this.flares, worn: this.worn || this.held.some((b) => b?.isPack) }; }
  // The backpack on its hook (when you're not wearing it).
  hangPack() { const S = this.w.shop; S.packMesh.visible = !this.worn; S.packMesh.position.copy(S.packHome); S.packMesh.rotation.set(0, S.packRot, 0); }
  leave() {
    this.active = false;
    for (const lf of this.lifts) lf.reset();
    this.w.root.visible = false;
    this.dropFlare();
  }
  farCells(min) {
    const g = this.w.mgrid, out = [], s = this.w.def.salvage.spawn;
    for (let l = 0; l < g.levels.length; l++) for (let y = 1; y < g.h - 1; y += 2) for (let x = 1; x < g.w - 1; x += 2) if (g.walkable(x, y, l) && !g.stairOf(x, y, l) && (l > 0 || Math.hypot(x - s[0], y - s[1]) >= min)) out.push([x, y, l]);
    return out.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  }
  // ---- Boxes and the backpack (build 92) ----
  restoreBox(b) { b.state = 'home'; b.group.visible = true; b.group.position.copy(b.home); }
  grabBox(i, pos) {
    const S = this.w.shop;
    if (!this.worn && !this.held.some((b) => b?.isPack) && S.packMesh.position.distanceTo(pos) < 0.4) {
      this.held[i] = { isPack: true, group: S.packMesh, B: { size: [0.36, 0.1, 0.2] } };
      this.h.sound.beep(440, 0.05, 0.1); this.h.pulseBoth(0.3, 50);
      this.h.hud.announce(['THE BACKPACK', 'Put it over your shoulder and let go to wear it'], 3, '#80ff60');
      return;
    }
    const b = this.w.boxes.find((q) => q.state === 'home' && q.group.position.distanceTo(pos.clone().setY(pos.y - 0.15)) < 0.4);
    if (!b) return;
    b.state = 'held'; this.held[i] = b;
    this.h.sound.beep(440, 0.05, 0.1); this.h.pulseBoth(0.2, 40);
  }
  releaseBox(i, pos, head, t) {
    const b = this.held[i]; this.held[i] = null;
    const op = this.w.opener;
    const overShoulder = Math.hypot(pos.x - head.x, pos.z - head.z) < 0.4 && pos.y > head.y - 0.3;
    if (b.isPack) {
      if (overShoulder) {
        this.worn = true; this.hangPack();
        this.h.sound.chime(); this.h.pulseBoth(0.6, 150);
        this.h.hud.announce(['BACKPACK ON', `Ores over your shoulder go in it (holds ${progress.packSize()})`], 3.5, '#80ff60');
      } else this.hangPack();   // back on its hook
      return;
    }
    // Into the opener's hopper: it opens right away.
    if (pos.distanceTo(op.hopper) < 0.45) { this.gone(b); this.opening.push(b.spot); this.openT = Math.min(this.openT, 0.2); return; }
    // Over your shoulder (next to your head, at shoulder height or higher): into the backpack.
    if (overShoulder) {
      if (!this.worn) {
        this.h.sound.beep(160, 0.2, 0.2);
        this.h.hud.announce(["YOU'RE NOT WEARING A BACKPACK", 'It hangs on the wall in the salvage room: put it on first'], 3, '#ff9040');
      } else if (this.pack.length >= progress.packSize()) {
        this.h.sound.beep(160, 0.2, 0.2);
        this.h.hud.announce(['BACKPACK FULL', `It holds ${progress.packSize()} ores. Buy a bigger one at the COIN SHOP.`], 2.5, '#ff9040');
      } else {
        this.gone(b); this.pack.push(b.spot);
        this.h.sound.beep(660, 0.08, 0.15); this.h.pulseBoth(0.4, 80);
        this.h.hud.announce([`${b.B.name} IN THE BACKPACK (${this.pack.length}/${progress.packSize()})`, 'Crush it at the ORE CRUSHER in the salvage room'], 2.5, '#60c0ff');
        return;
      }
    }
    // Otherwise it drops to the ground where you let go.
    const floor = this.w.grid.heightAt(pos.x, pos.z, this.w.grid.cellOf(new THREE.Vector3(pos.x, Math.max(0, pos.y - 0.8), pos.z))[2]);
    b.state = 'home'; b.group.position.set(pos.x, floor, pos.z);
  }
  gone(b) { b.state = 'gone'; b.group.visible = false; b.respawnIn = 90; }
  smashBox(b) {
    this.gone(b);
    this.h.sound.clatter?.(); this.h.pulseBoth(0.8, 100);
    this.noise(b.group.position, 6 * progress.noiseMul());
    this.dropParts(rollDrops(b.spot), b.group.position.clone());
  }
  pressOpener() {
    this.btnCool = 1;
    if (!this.pack.length) { this.h.sound.beep(200, 0.15, 0.15); this.h.hud.announce([this.worn ? 'YOUR BACKPACK IS EMPTY' : 'PUT THE BACKPACK ON FIRST', this.worn ? 'Grip an ore, then let go of it over your shoulder' : 'It hangs on the wall: grip it, let go over your shoulder'], 3, '#60c0ff'); return; }
    this.opening.push(...this.pack); this.pack = []; this.openT = 0.3;
    this.h.sound.beep(300, 0.2, 0.2); this.h.pulseBoth(0.5, 120);
  }
  openNext() {
    const spot = this.opening.shift(); this.openT = 0.7;
    const drops = rollDrops(spot), n = bagCount(drops);
    const res = progress.bank(drops), O = ORES[spot.type];
    this.h.sound.clatter?.(); this.h.pulseBoth(0.5, 90);
    this.h.earnCoins?.(O.coins, `crushed ${O.name.toLowerCase()}`);
    this.h.hud.announce([`CRUSHED ${O.name}`, `${n} part${n === 1 ? '' : 's'} banked  ·  +${O.coins} coins  ·  +${res.xp} XP${this.opening.length ? `  ·  ${this.opening.length} to go` : ''}`], 2.5, '#60c0ff');
    this.drawShop(true);
    if (res.ups.length) this.h.onLevelUp(res.ups);
    this.drawPanel(true);
  }
  dropParts(drops, at, toward = null) {
    let n = 0;
    for (const r of RARITIES) for (let q = 0; q < drops[r]; q++) {
      const mesh = new THREE.Mesh(this.partGeo, this.partMats[r]);
      const base = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0, (Math.random() - 0.5) * 0.7));
      if (toward) base.lerp(new THREE.Vector3(toward.x, base.y, toward.z), 0.5);
      mesh.position.copy(base); mesh.renderOrder = 3;
      this.w.root.add(mesh);
      this.parts.push({ mesh, base, r, age: n++ * -0.05 });
    }
  }
  restore(k) {
    k.broken = false; k.hp = k.j.hp; k.group.visible = true;
    for (const c of k.cracks) c.visible = false;
  }
  noise(pos, radius) {
    for (const m of this.monsters) {
      if (m.mode === 'hunt' || m.stun > 0) continue;
      if (m.ai.pos.distanceTo(pos) < radius) { m.mode = 'search'; m.target = pos.clone(); m.wt = 0; }
    }
  }
  canSee(a, b) {
    const n = Math.ceil(a.distanceTo(b) / 0.5), p = new THREE.Vector3(), g = this.w.grid;
    if (Math.abs(a.y - b.y) > 2.2) return false;   // another floor
    const l = g.cellOf(new THREE.Vector3(a.x, Math.max(0, a.y - 1.5), a.z))[2];
    for (let k = 1; k < n; k++) { p.lerpVectors(a, b, k / n); const c = g.cellOf(p); if (!g.walkable(c[0], c[1], l) && !g.stairOf(c[0], c[1], l)) return false; }
    return true;
  }

  // input: { dt, t, head, hands: [{ pos, by } | null] } -> wrist lines [a, b, color]
  update({ dt, t, head, hands }) {
    if (!this.active) return null;
    const lvl = progress.level;
    if (lvl !== this.lockLevel) { this.lockLevel = lvl; for (const k of this.w.junk) k.lock.visible = lvl < k.need; }
    this.grace = Math.max(0, this.grace - dt);
    const safe = this.inStation(head);
    // Hands: smash junk, pick up parts, press buttons, take flares.
    hands.forEach((hd, i) => {
      this.handCool[i] = Math.max(0, this.handCool[i] - dt);
      if (!hd) { this.prevHands[i] = null; return; }
      const prev = this.prevHands[i];
      const speed = prev ? prev.distanceTo(hd.pos) / Math.max(dt, 1e-4) : 0;
      this.prevHands[i] = hd.pos.clone();
      // Boxes: grip to pick one up; let go over your shoulder to put it in the backpack.
      const grip = !!hd.grip, gripDown = grip && !this.prevGrip[i], gripUp = !grip && this.prevGrip[i];
      this.prevGrip[i] = grip;
      if (gripDown && !this.held[i]) this.grabBox(i, hd.pos);
      if (this.held[i]) {
        const b = this.held[i]; b.group.position.copy(hd.pos).add(new THREE.Vector3(0, b.isPack ? -0.2 : -b.B.r * 0.7, 0));
        if (gripUp) this.releaseBox(i, hd.pos, head, t);
      }
      if (speed > HIT_SPEED && this.handCool[i] <= 0 && !this.held[i] && !grip) {
        const bx = this.w.boxes.find((b) => b.state === 'home' && hd.pos.distanceTo(b.group.position) < 0.35 && hd.pos.y < b.group.position.y + b.B.size[1] + 0.1);
        if (bx) { this.handCool[i] = 0.3; this.smashBox(bx); }
      }
      if (speed > HIT_SPEED && this.handCool[i] <= 0) {
        const k = this.w.junk.find((q) => !q.broken && hd.pos.x > q.box.min.x - 0.12 && hd.pos.x < q.box.max.x + 0.12 && hd.pos.z > q.box.min.z - 0.12 && hd.pos.z < q.box.max.z + 0.12 && hd.pos.y > q.box.min.y - 0.1 && hd.pos.y < q.box.max.y + 0.12);
        if (k) { this.handCool[i] = 0.3; this.hit(k, i, t); }
      }
      this.collect(hd.pos, progress.magnet ? 1.2 : 0.3);
      if (safe) { this.pressButtons(hd.pos, t); this.pressShop(hd.pos); }
      if (safe && this.btnCool <= 0 && hd.pos.distanceTo(this.w.opener.button) < 0.14) this.pressOpener();
      const sb = this.w.supplyBox;
      if (safe && hd.pos.x > sb.min.x - 0.1 && hd.pos.x < sb.max.x + 0.1 && hd.pos.z > sb.min.z - 0.1 && hd.pos.z < sb.max.z + 0.1 && hd.pos.y < sb.max.y + 0.25 && this.flares < 3) {
        this.flares = 3; this.h.sound.chime(); this.h.pulseBoth(0.4, 80);
        this.h.hud.announce(['SUPPLIES: 3 FLARES', 'Press B to light one: monsters run from it'], 4, '#80ff60');
      }
      if (hd.by && this.flares > 0 && !this.flare) this.lightFlare(hd.pos);
    });
    this.collect(head, progress.magnet ? 2.5 : 0.55);
    // The opener: one box every 0.7 s, its parts go straight in the bank.
    this.btnCool = Math.max(0, this.btnCool - dt);
    if (this.opening.length && (this.openT -= dt) <= 0) this.openNext();
    this.w.opener.mat.emissive.setHex(this.pack.length && safe ? (Math.sin(t * 6) > 0 ? 0xa01010 : 0x400000) : 0x200000);
    for (const b of this.w.boxes) if (b.state === 'gone' && (b.respawnIn -= dt) <= 0 && b.home.distanceTo(head) > 10) this.restoreBox(b);
    // Bank the bag as soon as you walk into the station.
    if (safe && this.bagCount > 0) this.bankBag();
    // Parts bob and spin; old ones fade away.
    const sight = hasPerk(lvl, 'sight');
    for (const p of [...this.parts]) {
      p.age += dt;
      p.mesh.rotation.y += dt * 2;
      p.mesh.position.y = p.base.y + 0.15 + Math.sin(p.age * 3) * 0.04;
      p.mesh.material = sight && p.mesh.position.distanceTo(head) < 8 ? this.partMatsXray[p.r] : this.partMats[p.r];
      if (p.age > 120) { this.w.root.remove(p.mesh); this.parts.splice(this.parts.indexOf(p), 1); }
    }
    // Broken junk comes back after a while (when you're not right there).
    for (const k of this.w.junk) if (k.broken && (k.respawnIn -= dt) <= 0 && k.group.position.distanceTo(head) > 10) this.restore(k);
    this.updateFlare(dt);
    this.updateMonsters(dt, t, head, safe);
    if (this.updateElevator(dt, head)) return null;
    this.drawPanel(); this.drawShop();
    const P = levelFromXp(progress.xp);
    return [`PARTS ${this.bagCount}/${progress.bagSize()}  ·  PACK ${this.worn ? `${this.pack.length}/${progress.packSize()}` : 'OFF'}  ·  FLARES ${this.flares}`, `LEVEL ${P.level}  ·  ${P.need ? `${P.into}/${P.need} XP` : 'MAX'}`, safe ? '#80ff60' : '#ffd020'];
  }

  // The mine elevator: riding (moves you with the cage), the door, and going
  // back up when you stand inside it. Returns true once you're back at the hub.
  // The elevators: ride them, and go when one gets to the other end.
  updateElevator(dt, head) {
    for (const lf of this.lifts) {
      const r = lf.update(dt, head, lf.E.awayY > 20 ? 8 : 5);
      if (r === 'away') { this.h.onAway(this.carry(), lf.E.id); return true; }
      if (r === 'arrived') { this.grace = 4; this.h.hud.announce(this.arriveLines(), 7, '#ffd020'); }
      if (r === 'leaving') {
        this.grace = 99;
        const to = { hub: ['GOING UP...', 'Back to the hub'], yard: ['GOING DOWN THE MINESHAFT...', 'To the Junkyard'], school: ['GOING UP...', 'Back to the school'] }[lf.E.id];
        this.h.hud.announce(to, 4, '#60ff90');
      }
    }
    return false;
  }
  hit(k, hand, t) {
    const lvl = progress.level;
    if (lvl < k.need) {
      this.h.sound.beep(180, 0.15, 0.2); this.h.pulseBoth(0.3, 60);
      if (t > this.lockMsg) { this.lockMsg = t + 2; this.h.hud.announce([`LOCKED: ${k.j.name}`, k.spot.far && lvl < BACK_LOT_LEVEL ? `The back of the maze opens at LEVEL ${BACK_LOT_LEVEL}` : `You need LEVEL ${k.need}`], 2.5, '#ff6040'); }
      return;
    }
    k.hp -= progress.hitPower();
    this.h.sound.bang?.(); this.h.pulseBoth(0.7, 70);
    const loud = k.j.noise * (k.spot.far ? 1.3 : 1) * progress.noiseMul();
    const shown = Math.ceil((1 - Math.max(0, k.hp) / k.j.hp) * 3);
    k.cracks.forEach((c, i) => { c.visible = i < shown; });
    if (k.hp > 0) { this.noise(k.group.position, loud); return; }
    // Broken!
    k.broken = true; k.group.visible = false; k.respawnIn = 75;
    this.h.sound.clatter?.(); this.h.pulseBoth(1, 150);
    this.noise(k.group.position, loud * 1.5);
    this.dropParts(rollDrops(k.spot), k.group.position.clone(), this.w.grid.center(k.spot.x, k.spot.y, 0));
  }
  collect(pos, r) {
    for (const p of [...this.parts]) {
      if (p.mesh.position.distanceTo(pos) > r) continue;
      if (this.bagCount >= progress.bagSize()) {
        const now = performance.now();
        if (now > this.fullMsg) { this.fullMsg = now + 3000; this.h.hud.announce(['POCKETS FULL', 'Bring your parts to the SALVAGE STATION'], 2.5, '#ff9040'); }
        return;
      }
      this.bag[p.r]++;
      this.w.root.remove(p.mesh); this.parts.splice(this.parts.indexOf(p), 1);
      this.h.sound.beep(p.r === 'common' ? 880 : p.r === 'uncommon' ? 990 : 1320, 0.06, 0.12); this.h.pulseBoth(0.25, 40);
      if (p.r === 'core') this.h.hud.announce(['A CORE!', 'Super rare. Get it to the station!'], 3, '#ff60ff');
    }
  }
  bankBag() {
    const bag = this.bag, n = this.bagCount;
    const res = progress.bank(bag);
    this.bag = Object.fromEntries(RARITIES.map((r) => [r, 0]));
    this.h.sound.chime(); this.h.pulseBoth(0.6, 200);
    this.h.hud.announce(['BANKED!', `${n} part${n === 1 ? '' : 's'}  ·  +${res.xp} XP`], 3.5, '#80ff60');
    if (res.ups.length) this.h.onLevelUp(res.ups);
    this.drawPanel(true);
  }
  // Build 95: the coin shop.
  shopPrice(item) { return item.id === 'pack' ? (progress.tier('pack') >= MAX_TIER ? null : packCost(progress.tier('pack'))) : item.id === 'immunity' ? (progress.immunity >= 3 ? null : item.cost) : item.id === 'flares' ? (this.flares >= 9 ? null : item.cost) : (progress.magnet ? null : item.cost); }
  pressShop(pos) {
    for (const b of this.w.shop.buttons) {
      b.cool = Math.max(0, b.cool - 1 / 60);
      if (b.cool > 0 || pos.distanceTo(b.pos) > 0.1) continue;
      b.cool = 1;
      const it = b.item, price = this.shopPrice(it);
      if (price == null) { this.h.sound.beep(160, 0.2, 0.2); this.h.hud.announce([`${it.name}: YOU HAVE THE MOST YOU CAN`], 2.5, '#ff9040'); continue; }
      if (!this.h.spendCoins?.(price)) { this.h.sound.beep(160, 0.2, 0.2); this.h.hud.announce([`NOT ENOUGH COINS FOR ${it.name}`, `It costs ${price}. You have ${this.h.coins?.() ?? 0}. Crush ores, win rounds.`], 3, '#ff6040'); continue; }
      if (it.id === 'pack') progress.raiseTier('pack');
      if (it.id === 'immunity') progress.addImmunity(1);
      if (it.id === 'flares') this.flares = Math.min(9, this.flares + 3);
      if (it.id === 'magnet') progress.setMagnet();
      this.h.sound.chime(); this.h.pulseBoth(0.8, 200);
      this.h.hud.announce([`BOUGHT ${it.name}`, it.id === 'pack' ? `Your backpack holds ${progress.packSize()} ores now` : it.text], 3, '#80ff60');
      this.drawShop(true);
    }
  }
  drawShop(force = false) {
    const S = this.w.shop, cn = this.h.coins?.() ?? 0;
    const key = `${cn}|${progress.tier('pack')}|${progress.immunity}|${progress.magnet}|${this.flares}`;
    if (!force && key === this.shopKey) return;
    this.shopKey = key;
    const g = S.c.getContext('2d'), W = S.c.width;
    g.fillStyle = '#0e1218'; g.fillRect(0, 0, W, S.c.height);
    g.strokeStyle = '#60c0ff'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, S.c.height - 8);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#60c0ff'; g.font = 'bold 48px sans-serif'; g.fillText('COIN SHOP', 28, 46);
    g.textAlign = 'right'; g.fillStyle = '#ffd020'; g.fillText(`${cn} \u25cf`, W - 28, 46);
    SHOP.forEach((it, i) => {
      const x = 16 + i * 186, w = 176, price = this.shopPrice(it), can = price != null && cn >= price;
      g.fillStyle = can ? '#12301e' : '#1a1a20'; g.fillRect(x, 90, w, 400);
      g.strokeStyle = can ? '#60ff90' : '#3a4050'; g.lineWidth = 4; g.strokeRect(x, 90, w, 400);
      g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 26px sans-serif'; g.fillText(it.name, x + w / 2, 126);
      g.fillStyle = '#b0c0d0'; g.font = '20px sans-serif'; wrap(g, it.text, w - 14).forEach((l, k) => g.fillText(l, x + w / 2, 176 + k * 26));
      const have = it.id === 'pack' ? `HOLDS ${progress.packSize()}` : it.id === 'immunity' ? `YOU HAVE ${progress.immunity}` : it.id === 'flares' ? `YOU HAVE ${this.flares}` : progress.magnet ? 'OWNED' : '';
      g.fillStyle = '#80ff90'; g.font = 'bold 22px sans-serif'; g.fillText(have, x + w / 2, 300);
      g.fillStyle = price == null ? '#ffd020' : can ? '#ffd020' : '#ff8070'; g.font = 'bold 36px sans-serif'; g.fillText(price == null ? 'MAX' : `${price} \u25cf`, x + w / 2, 370);
      g.fillStyle = can ? '#60ff90' : '#6a7080'; g.font = 'bold 20px sans-serif'; g.fillText('\u25bc PRESS BUTTON', x + w / 2, 460);
    });
    S.tex.needsUpdate = true;
    for (const b of S.buttons) { const p = this.shopPrice(b.item), can = p != null && cn >= p; b.mat.color.setHex(can ? 0x2080ff : 0x505050); b.mat.emissive.setHex(can ? 0x0a2050 : 0x000000); }
  }
  pressButtons(pos, t) {
    for (const b of this.w.buttons) {
      b.cool = Math.max(0, b.cool - 1 / 60);
      if (b.cool > 0 || pos.distanceTo(b.pos) > 0.1) continue;
      b.cool = 1;
      const id = b.gear.id, before = progress.tier(id);
      if (progress.upgrade(id)) {
        this.h.sound.chime(); this.h.pulseBoth(0.8, 200);
        this.h.hud.announce([`${b.gear.name} UPGRADED`, `TIER ${before + 1}: ${b.gear.text}`], 3.5, '#80ff60');
      } else {
        this.h.sound.beep(160, 0.2, 0.2);
        this.h.hud.announce(before >= MAX_TIER ? [`${b.gear.name} IS MAXED`] : [`NOT ENOUGH PARTS FOR ${b.gear.name}`, costText(tierCost(before + 1))], 3, '#ff6040');
      }
      this.drawPanel(true);
    }
  }
  lightFlare(at) {
    this.flares--;
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
    stick.rotation.z = Math.PI / 2; g.add(stick);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff6040, transparent: true, opacity: 0.8 }));
    g.add(glow);
    const light = new THREE.PointLight(0xff4020, 5, 9); g.add(light);
    const floor = this.w.grid.heightAt(at.x, at.z, this.w.grid.cellOf(new THREE.Vector3(at.x, Math.max(0, at.y - 0.8), at.z))[2]);
    g.position.set(at.x, floor + 0.1, at.z);
    this.w.root.add(g);
    this.flare = { g, glow, light, t: 10, pos: g.position };
    this.h.sound.whoosh?.(); this.h.pulseBoth(0.6, 120);
    this.h.hud.announce(['FLARE!', 'Monsters run from the light for 10 seconds'], 2.5, '#ff6040');
  }
  updateFlare(dt) {
    const f = this.flare;
    if (!f) return;
    f.t -= dt;
    const k = 0.7 + Math.random() * 0.3;
    f.light.intensity = 5 * k * Math.min(1, f.t); f.glow.scale.setScalar(k);
    if (f.t <= 0) this.dropFlare();
  }
  dropFlare() { if (this.flare) { this.w.root.remove(this.flare.g); this.flare = null; } }

  updateMonsters(dt, t, head, safe) {
    const lvl = progress.level;
    let nearest = 1e9;
    for (const m of this.monsters) {
      const ai = m.ai, sk = m.skin;
      m.cd = Math.max(0, m.cd - dt);
      if (m.invis > 0) { m.invis -= dt; m.model.root.visible = m.invis <= 0; }
      if (m.stun > 0) { m.stun -= dt; m.model.update(dt, ai.pos, ai.heading, 0); continue; }
      const d = Math.hypot(ai.pos.x - head.x, ai.pos.z - head.z), dy = Math.abs(head.y - ai.pos.y - 1.2);
      const fast = MAZE_SPEED * (sk.speed || 1);
      if (this.flare && this.flare.pos.distanceTo(ai.pos) < 9) { ai.fleeFrom(this.flare.pos, dt, 1.1); m.mode = 'wander'; m.target = null; m.model.update(dt, ai.pos, ai.heading, ai.moving); continue; }
      const sight = sk.seeDark ? WATCHER_SIGHT : SIGHT;
      const eye = ai.pos.clone().setY(ai.pos.y + 1);
      const sees = !safe && this.grace <= 0 && d < sight && this.canSee(eye, head);
      if (sees) { m.mode = 'hunt'; m.last = head.clone(); m.lost = 0; }
      else if (m.mode === 'hunt') { m.lost += dt; if (safe || m.lost > 4) { m.mode = safe ? 'wander' : 'search'; m.target = safe ? null : m.last; m.wt = 0; } }
      if (m.mode === 'hunt') {
        ai.moveTo(head, dt, fast);
        nearest = Math.min(nearest, d);
        this.useAbility(m, d, head, sees);
        if (d < CATCH && dy < 1.6) { this.caught(m); continue; }
      } else if (m.mode === 'search') {
        m.wt += dt;
        if (ai.moveTo(m.target, dt, fast * 0.8) < 1.2 || m.wt > 15) { m.mode = 'wander'; m.target = null; }
      } else {
        m.wt += dt;
        if (!m.target || m.wt > 14 || ai.pos.distanceTo(m.target) < 1) {
          const g = this.w.mgrid, here = g.cellOf(ai.pos);
          for (let k = 0; k < 20; k++) {
            const x = here[0] + Math.round((Math.random() - 0.5) * 14), y = here[1] + Math.round((Math.random() - 0.5) * 14);
            const l = Math.random() < 0.25 ? Math.floor(Math.random() * g.levels.length) : here[2];   // sometimes another floor
            if (g.walkable(x, y, l) && !g.stairOf(x, y, l)) { m.target = g.center(x, y, l); break; }
          }
          m.wt = 0;
        }
        if (m.target) ai.moveTo(m.target, dt, WANDER_SPEED);
      }
      m.model.update(dt, ai.pos, ai.heading, ai.moving);
    }
    for (const m of this.monsters) if (m.ai) { m.shadow.visible = m.model.root.visible; m.shadow.position.set(m.ai.pos.x, m.ai.pos.y + 0.016, m.ai.pos.z); }
    // HEARTBEAT perk: feel it in the controllers when something hunts you.
    if (hasPerk(lvl, 'heart') && nearest < 10) {
      this.heartT -= dt;
      if (this.heartT <= 0) { this.heartT = Math.max(0.35, nearest / 10); this.h.pulseBoth(0.5, 60); setTimeout(() => this.h.pulseBoth(0.35, 50), 160); }
    }
  }
  useAbility(m, d, head, sees) {
    const sk = m.skin;
    if (m.cd > 0) return;
    if (sk.scream && d < 7) { m.cd = 20; this.h.sound.scream?.(); this.h.freeze(2, ['THE HOLLOW SCREAMED', "You can't move!"]); }
    else if (sk.shadow && d < 12) { m.cd = 16; m.invis = 5; m.model.root.visible = false; this.h.sound.shadowFade?.(); }
    else if (sk.screech && d < 10 && sees) { m.cd = 22; this.h.sound.screech?.(); this.h.blur(); }
    else if (sk.teleport && d > 6) {
      const g = this.w.mgrid, here = g.cellOf(head);
      for (let k = 0; k < 30; k++) {
        const x = here[0] + Math.round((Math.random() - 0.5) * 8), y = here[1] + Math.round((Math.random() - 0.5) * 8);
        const c = g.walkable(x, y, here[2]) && !g.stairOf(x, y, here[2]) && g.center(x, y, here[2]);
        if (c && Math.hypot(c.x - head.x, c.z - head.z) > 4) { m.ai = new MonsterAI(g, c); m.cd = 25; this.h.sound.whoosh?.(); break; }
      }
    } else if (sk.web && d < 10 && sees) {
      m.cd = 25; this.h.sound.whoosh?.();
      this.h.freeze(3, sk.junk ? ['PINNED UNDER SCRAP!', 'THE SCRAPPER threw junk at you'] : ['WEBBED!', "You're stuck to the spot!"]);
    }
  }
  caught(m) {
    if (progress.useImmunity()) {
      m.stun = 3; this.grace = 2;
      this.h.sound.chime(); this.h.pulseBoth(1, 300);
      this.h.hud.announce(['IMMUNITY!', `${m.skin.name} couldn't take you  ·  ${progress.immunity} left. RUN!`], 3, '#60ffff');
      this.drawShop(true);
      return;
    }
    if (!this.second && hasPerk(progress.level, 'second')) {
      this.second = true; m.stun = 3; this.grace = 2;
      this.h.sound.scream?.(); this.h.pulseBoth(1, 300);
      this.h.hud.announce(['SECOND CHANCE!', `You broke free from ${m.skin.name}. RUN!`], 3, '#60ff80');
      return;
    }
    const lost = this.bagCount - bagCount(halveBag(this.bag));
    this.bag = halveBag(this.bag);
    const lostBoxes = this.pack.length - Math.floor(this.pack.length / 2);
    this.pack = this.pack.slice(0, Math.floor(this.pack.length / 2));
    for (let i = 0; i < 2; i++) if (this.held[i]) { if (this.held[i].isPack) this.hangPack(); else this.restoreBox(this.held[i]); this.held[i] = null; }
    this.h.caughtFx();
    this.h.hud.announce([`CAUGHT BY ${m.skin.name}`, lost || lostBoxes ? `You dropped ${lost} part${lost === 1 ? '' : 's'}${lostBoxes ? ` and ${lostBoxes} ore${lostBoxes === 1 ? '' : 's'}` : ''}` : 'Your pockets were empty'], 4, '#ff3030');
    for (const o of this.monsters) { o.mode = 'wander'; o.target = null; }
    const far = this.farCells(16);
    const [x, y, l] = far[Math.floor(Math.random() * far.length)];
    m.ai = new MonsterAI(this.w.mgrid, this.w.mgrid.center(x, y, l)); m.stun = 2;
    this.grace = 3;
    this.h.teleport(this.w.spawn);
  }

  // The station's panel: level, XP, parts, the next perk and the 4 upgrades.
  drawPanel(force = false) {
    const P = levelFromXp(progress.xp), parts = progress.parts;
    const key = `${progress.xp}|${RARITIES.map((r) => parts[r]).join()}|${GEAR.map((g) => progress.tier(g.id)).join()}`;
    if (!force && key === this.panelKey) return;
    this.panelKey = key;
    const { c, tex } = this.w.panel, g = c.getContext('2d'), W = c.width;
    g.fillStyle = '#14110c'; g.fillRect(0, 0, W, c.height);
    g.strokeStyle = '#ffd020'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, c.height - 10);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#ffd020'; g.font = 'bold 54px sans-serif'; g.fillText(`SALVAGE STATION`, 36, 52);
    g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.font = 'bold 60px sans-serif'; g.fillText(`LEVEL ${P.level}`, W - 36, 52);
    // XP bar.
    g.fillStyle = '#302818'; g.fillRect(36, 100, W - 72, 34);
    g.fillStyle = '#ffd020'; g.fillRect(36, 100, (W - 72) * (P.need ? P.into / P.need : 1), 34);
    g.textAlign = 'center'; g.fillStyle = '#14110c'; g.font = 'bold 26px sans-serif'; g.fillText(P.need ? `${P.into} / ${P.need} XP` : 'MAX LEVEL', W / 2, 118);
    // Parts.
    g.textAlign = 'left'; g.font = 'bold 32px sans-serif';
    RARITIES.forEach((r, i) => {
      const x = 36 + i * 245;
      g.fillStyle = '#' + PART_COLOR[r].toString(16).padStart(6, '0'); g.beginPath(); g.arc(x + 16, 172, 14, 0, 7); g.fill();
      g.fillStyle = '#f0e8d0'; g.fillText(`${PART_NAME[r]} ${parts[r]}`, x + 40, 172);
    });
    // Next perk.
    const next = PERKS.find((p) => p.level > P.level);
    g.fillStyle = '#c0b090'; g.font = '28px sans-serif';
    g.fillText(next ? `NEXT: LEVEL ${next.level} ${next.name} - ${next.text}` : 'You have every perk!', 36, 222);
    // Upgrades, one column per button below.
    GEAR.filter((g) => !g.shop).forEach((gear, i) => {
      const x = 36 + i * 240, w = 226, tier = progress.tier(gear.id), can = progress.canUpgrade(gear.id);
      g.fillStyle = can ? '#1c3018' : '#221c14'; g.fillRect(x, 258, w, 350);
      g.strokeStyle = can ? '#60ff60' : '#5a4a30'; g.lineWidth = 4; g.strokeRect(x, 258, w, 350);
      g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 30px sans-serif'; g.fillText(gear.name, x + w / 2, 296);
      g.fillStyle = '#ffd020'; g.font = '30px sans-serif'; g.fillText('\u2605'.repeat(tier) + '\u2606'.repeat(MAX_TIER - tier), x + w / 2, 342);
      g.fillStyle = '#c0b090'; g.font = '20px sans-serif';
      wrap(g, gear.text, w - 16).forEach((l, k) => g.fillText(l, x + w / 2, 386 + k * 26));
      if (tier < MAX_TIER) {
        const cost = tierCost(tier + 1);
        RARITIES.filter((r) => cost[r]).forEach((r, k) => { g.fillStyle = parts[r] >= cost[r] ? '#a0ffa0' : '#ff8070'; g.font = 'bold 24px sans-serif'; g.fillText(`${cost[r]} ${PART_NAME[r]}`, x + w / 2, 470 + k * 30); });
        g.fillStyle = can ? '#60ff60' : '#806a50'; g.font = 'bold 20px sans-serif'; g.fillText('\u25bc PRESS BUTTON', x + w / 2, 588);
      } else { g.fillStyle = '#ffd020'; g.font = 'bold 30px sans-serif'; g.fillText('MAXED', x + w / 2, 500); }
    });
    tex.needsUpdate = true;
    for (const b of this.w.buttons) { const can = progress.canUpgrade(b.gear.id); b.mat.color.setHex(can ? 0x20c040 : 0x505050); b.mat.emissive.setHex(can ? 0x0a4010 : 0x000000); }
  }
}
const costText = (c) => RARITIES.filter((r) => c[r]).map((r) => `${c[r]} ${PART_NAME[r]}`).join(', ');
function wrap(g, text, w) {
  const words = text.split(' '), out = [];
  let line = '';
  for (const wd of words) { const tr = line ? `${line} ${wd}` : wd; if (g.measureText(tr).width > w && line) { out.push(line); line = wd; } else line = tr; }
  if (line) out.push(line);
  return out.slice(0, 3);
}
