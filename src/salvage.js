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
import { MONSTER_SKINS } from './monsters.js';
import { progress, RARITIES, GEAR, MAX_TIER, tierCost, hasPerk, levelFromXp, PERKS } from './progress.js';

// ---- Layout ------------------------------------------------------------------
export const ROOMS = 15;                 // the yard is ROOMS * 2 + 1 = 31 cells (62 m) across
export const CELL = 2.0;
const HEAPS = 70;                        // junk heaps in the yard
const JUNK_SPOTS = 46;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Returns { layout, monsterLayout, junk: [{x, y, dir, far, type}], room, spawn, exit, arrows: [{x, y, dir}] }.
export function salvageLayout(seed = 11) {
  const R = rng(seed);
  const W = ROOMS * 2 + 1;
  // Build 90: an open yard (not a maze): a fence of junk round the edge and
  // heaps of junk scattered about (1-3 cells each, never touching), always
  // leaving every open spot reachable. You sneak from heap to heap.
  const g = Array.from({ length: W }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === W - 1 ? '#' : '.')));
  const cc0 = (W - 1) / 2;
  const keepClear = (x, y) => (x <= 5 && y <= 5) || (Math.abs(x - cc0) <= 5 && Math.abs(y - cc0) <= 5);
  const openCount = () => g.reduce((a, r) => a + r.filter((c) => c !== '#').length, 0);
  let placed = 0;
  for (let tries = 0; tries < 600 && placed < HEAPS; tries++) {
    const w = 1 + Math.floor(R() * 3), h = w === 3 ? 1 + Math.floor(R() * 2) : 1 + Math.floor(R() * 3);
    const x0 = 2 + Math.floor(R() * (W - 4 - w)), y0 = 2 + Math.floor(R() * (W - 4 - h));
    let ok = true;
    for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) if (g[y][x] !== '.' || keepClear(x, y)) ok = false;
    if (!ok) continue;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) g[y][x] = '#';
    if (reachable(g, [2, 2]).size !== openCount()) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) g[y][x] = '.'; continue; }
    placed++;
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
    const far = Math.hypot(c.x - spawn[0], c.y - spawn[1]) > 25;   // the back corner of the yard
    const r = R();
    const type = r < 0.33 ? 'crate' : r < 0.62 ? 'locker' : r < 0.78 ? 'tv' : r < 0.9 ? 'vending' : 'safe';
    return { x: c.x, y: c.y, dir: c.dir, far, type };
  });
  const layout = g.map((row) => row.join('')).join('\n');
  // Monsters can't go into the station: its whole box is wall for them.
  const mg = g.map((row) => [...row]);
  for (let y = r0; y <= r1; y++) for (let x = r0; x <= r1; x++) mg[y][x] = '#';
  mg[exit[1]][exit[0]] = '#';   // nor the elevator
  const monsterLayout = mg.map((row) => row.join('')).join('\n');
  return { layout, monsterLayout, junk, room: { x0: r0, y0: r0, x1: r1, y1: r1, cx: cc, cy: cc }, spawn, exit, arrows };
}
const open = (c) => c !== undefined && c !== '#';
function reachable(g, [sx, sy]) {
  const reach = new Set([`${sx},${sy}`]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`; if (open(g[ny]?.[nx]) && !reach.has(k)) { reach.add(k); q.push([nx, ny]); } }
  }
  return reach;
}
function pathBetween(g, [sx, sy], [tx, ty]) {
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
export const BACK_LOT_LEVEL = 8;   // junk at the back of the maze (far from the entrance)
export const needLevel = (spot) => Math.max(JUNK[spot.type].lvl, spot.far ? BACK_LOT_LEVEL : 1);
// What a broken piece of junk drops: { common: n, uncommon: n, rare: n, core: n }.
export function rollDrops(spot, random = Math.random) {
  const j = JUNK[spot.type];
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
    fog: [6, 32],
    layout: L.layout,
    salvage: L,
  };
}

// ---- Building it -------------------------------------------------------------
const PART_COLOR = { common: 0xb8b8b0, uncommon: 0x40e060, rare: 0x40a0ff, core: 0xff40ff };
const PART_NAME = { common: 'SCRAP', uncommon: 'WIRES', rare: 'CIRCUIT', core: 'CORE' };

export function buildSalvage(scene, lighting) {
  const def = salvageDef();
  const map = buildMap(scene, def, lighting);
  map.root.visible = false;
  const grid = new Grid(gridFromDef(def));
  const mgrid = new Grid(gridFromDef({ ...def, layout: def.salvage.monsterLayout }));
  const L = def.salvage, root = map.root;
  const C = (x, y) => grid.center(x, y, 0);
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
    const c = C(spot.x, spot.y);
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
    // Push it against the wall and face it out.
    const off = CELL / 2 - sd / 2 - 0.05;
    g.position.set(c.x + dx * off, c.y, c.z + dy * off);
    g.rotation.y = Math.atan2(-dx, -dy);
    root.add(g);
    const hw = along === 'x' ? sw / 2 : sd / 2, hd = along === 'x' ? sd / 2 : sw / 2;
    const box = { min: new THREE.Vector3(g.position.x - hw, c.y, g.position.z - hd), max: new THREE.Vector3(g.position.x + hw, c.y + sh, g.position.z + hd) };
    return { i, spot, j, group: g, cracks, lock, box, hp: j.hp, broken: false, respawnIn: 0, need: needLevel(spot) };
  });

  // The junkyard look (build 89): heaps of junk on top of the walls (crushed
  // cars, tyre stacks, barrels) so they read as piles, and floodlight poles.
  {
    const JR = rng(77), TOPY = def.wallHeight;
    const cars = [], tyres = [], barrels = [], poles = [];
    const rows = def.layout.split('\n');
    const openAt = (x, y) => rows[y]?.[x] && rows[y][x] !== '#';
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0].length; x++) {
      if (rows[y][x] !== '#' || !N4.some(([dx, dy]) => openAt(x + dx, y + dy))) continue;
      if (x === L.exit[0] && Math.abs(y - L.exit[1]) <= 1) continue;   // keep the elevator doorway clear
      const c = C(x, y), n = 1 + Math.floor(JR() * 2);
      for (let k = 0; k < n; k++) {
        const r = JR(), px = c.x + (JR() - 0.5) * 1.1, pz = c.z + (JR() - 0.5) * 1.1;
        if (r < 0.4) cars.push({ x: px, z: pz, y: TOPY + 0.35 + (JR() < 0.3 ? 0.7 : 0), ry: JR() * Math.PI, tilt: (JR() - 0.5) * 0.3, col: CAR_COLORS[Math.floor(JR() * CAR_COLORS.length)] });
        else if (r < 0.7) { const h = 1 + Math.floor(JR() * 4); for (let q = 0; q < h; q++) tyres.push({ x: px + (JR() - 0.5) * 0.08, z: pz + (JR() - 0.5) * 0.08, y: TOPY + 0.12 + q * 0.25 }); }
        else barrels.push({ x: px, z: pz, y: TOPY + 0.45, tip: JR() < 0.3, ry: JR() * 6.28, col: BARREL_COLORS[Math.floor(JR() * BARREL_COLORS.length)] });
      }
      if (JR() < 0.045) poles.push(c);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    const inst = (geo, mat, list, place) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => { place(it); im.setMatrixAt(i, m4.compose(new THREE.Vector3(it.x, it.y, it.z), q.setFromEuler(e), sc)); if (it.col != null) im.setColorAt(i, col.setHex(it.col)); });
      root.add(im); return im;
    };
    inst(new THREE.BoxGeometry(1.7, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0xffffff }), cars, (it) => e.set(it.tilt, it.ry, it.tilt * 0.5));
    inst(new THREE.TorusGeometry(0.33, 0.13, 6, 14), new THREE.MeshLambertMaterial({ color: 0x1a1816 }), tyres, () => e.set(Math.PI / 2, 0, 0));
    inst(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), new THREE.MeshLambertMaterial({ color: 0xffffff }), barrels, (it) => { e.set(it.tip ? Math.PI / 2 : 0, it.ry, 0); if (it.tip) it.y = TOPY + 0.3; });
    // Floodlights: a pole on the junk, a lamp head and a faint beam (no real lights: too slow on a headset).
    const poleMat = lam(0x3a3a3a), headMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (const c of poles) {
      boxMesh(0.12, 6, 0.12, poleMat, c.x, TOPY + 3, c.z);
      boxMesh(0.6, 0.2, 0.35, headMat, c.x, TOPY + 6.05, c.z);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(3.2, TOPY + 6, 18, 1, true), beamMat);
      beam.position.set(c.x, (TOPY + 6) / 2, c.z); root.add(beam);
    }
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
  for (const [x, y] of [[R.cx, R.y0], [R.cx, R.y1], [R.x0, R.cy], [R.x1, R.cy]]) { const c = C(x, y); const m = new THREE.Mesh(new THREE.PlaneGeometry(CELL, CELL), new THREE.MeshBasicMaterial({ map: stripeTex })); m.rotation.x = -Math.PI / 2; m.position.set(c.x, c.y + 0.012, c.z); root.add(m); }
  // The panel on the north wall (left of the door) and its 4 upgrade buttons on a bench below.
  const panelC = document.createElement('canvas'); panelC.width = 1024; panelC.height = 640;
  const panelTex = new THREE.CanvasTexture(panelC); panelTex.colorSpace = THREE.SRGBColorSpace;
  const wallZ = C(R.cx, R.y0).z + CELL / 2;
  const px = C(R.x0 + 1, R.y0).x + 0.5;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: panelTex }));
  panel.position.set(px, 1.95, wallZ + 0.03); root.add(panel);
  const benchBox = { min: new THREE.Vector3(px - 1.2, 0, wallZ), max: new THREE.Vector3(px + 1.2, 0.9, wallZ + 0.55) };
  boxMesh(2.4, 0.9, 0.55, lam(0x5a4a3a), px, 0.45, wallZ + 0.275);
  const buttons = GEAR.map((gear, k) => {
    const mat = lam(0x404040, { emissive: 0x000000 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.05, 16), mat);
    b.position.set(px - 0.9 + k * 0.6, 0.93, wallZ + 0.3); root.add(b);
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
  // Station sign over each doorway (outside), so you know you found it.
  for (const [x, y, ry, ox, oz] of [[R.cx, R.y0, Math.PI, 0, -1], [R.cx, R.y1, 0, 0, 1], [R.x0, R.cy, -Math.PI / 2, -1, 0], [R.x1, R.cy, Math.PI / 2, 1, 0]]) {
    const s = signPlane('SALVAGE STATION', '#ffd020'); const c = C(x, y);
    s.position.set(c.x + ox * (CELL / 2 + 0.02), 2.75, c.z + oz * (CELL / 2 + 0.02)); s.rotation.y = ry; root.add(s);
  }
  // The mine elevator (build 89): a cage that rides a 60 m shaft down from
  // the hub to the doorway in the maze's outer wall, and back up.
  const dc = C(L.exit[0], L.exit[1]);
  const ex = dc.x - CELL, ez = dc.z;          // the cage's middle (one cell outside the maze)
  const shaftMat = new THREE.MeshLambertMaterial({ map: rockTexture(), side: THREE.BackSide });
  shaftMat.map.repeat.set(1, SHAFT_TOP / 4);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(CELL + 0.5, SHAFT_TOP + 6, CELL + 0.5), shaftMat);
  shaft.position.set(ex, (SHAFT_TOP + 6) / 2 + def.wallHeight, ez); root.add(shaft);   // starts above the maze's doorway
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc060 });
  for (let y = 6; y < SHAFT_TOP + 4; y += 6) for (const side of [-1, 1]) boxMesh(0.12, 0.25, 0.12, lampMat, ex + side * (CELL / 2 + 0.18), y, ez + (side > 0 ? 0.6 : -0.6));
  const cage = new THREE.Group();
  // Build 90: old and rusty: rust-streaked plates and bars, a dented roof, cables up the shaft.
  const rustTex = rustTexture(), rustBars = rustTexture(true);
  const iron = new THREE.MeshLambertMaterial({ map: rustBars }), plate = new THREE.MeshLambertMaterial({ map: rustTex });
  boxMesh(CELL, 0.12, CELL, plate, 0, -0.06, 0, cage);
  boxMesh(CELL, 0.1, CELL, iron, 0, 2.9, 0, cage);
  const bar = new THREE.CylinderGeometry(0.025, 0.025, 2.9, 6).translate(0, 1.45, 0);
  for (let k = 0; k <= 8; k++) {
    const u = -CELL / 2 + (k / 8) * CELL;
    for (const [x, z] of [[-CELL / 2, u], [u, -CELL / 2], [u, CELL / 2]]) { const m = new THREE.Mesh(bar, iron); m.position.set(x, 0, z); cage.add(m); }
  }
  const door = new THREE.Group();   // a sliding grate on the maze side
  const doorIron = new THREE.MeshLambertMaterial({ map: rustBars, color: 0xc08060 });
  for (let k = 0; k <= 8; k++) { const m = new THREE.Mesh(bar, doorIron); m.position.set(0, 0, -CELL / 2 + (k / 8) * CELL); door.add(m); }
  for (const y of [0.15, 1.45, 2.75]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, CELL), doorIron); r.position.set(0, y, 0); door.add(r); }
  door.position.x = CELL / 2; cage.add(door);
  // Cross rails round the cage, rust plates bolted on the back, cables up into the dark.
  for (const y of [0.15, 1.45, 2.75]) {
    boxMesh(0.06, 0.06, CELL, iron, -CELL / 2, y, 0, cage);
    for (const z of [-CELL / 2, CELL / 2]) boxMesh(CELL, 0.06, 0.06, iron, 0, y, z, cage);
  }
  boxMesh(0.04, 1.2, CELL * 0.9, plate, -CELL / 2 - 0.03, 0.7, 0, cage);
  const cable = new THREE.MeshLambertMaterial({ color: 0x2a2420 });
  for (const z of [-0.3, 0.3]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, SHAFT_TOP + 10, 5), cable); c.position.set(0, 2.95 + (SHAFT_TOP + 10) / 2, z); cage.add(c); }
  boxMesh(0.5, 0.3, 0.9, plate, 0, 3.1, 0, cage);   // the winch block on the roof
  const cageLight = new THREE.PointLight(0xffb070, 2.6, 7); cageLight.position.set(0, 2.6, 0); cage.add(cageLight);
  const upSign = signPlane('ELEVATOR: STAND INSIDE TO GO UP', '#60ff90', 1.9); upSign.position.set(-CELL / 2 + 0.05, 2.5, 0); upSign.rotation.y = Math.PI / 2; cage.add(upSign);
  cage.position.set(ex, 0, ez); root.add(cage);
  const outSign = signPlane('MINE ELEVATOR \u25b2 HUB', '#60ff90'); outSign.position.set(dc.x + CELL / 2 + 0.02, 2.75, dc.z); outSign.rotation.y = Math.PI / 2; root.add(outSign);
  const elevator = { cage, door, x: ex, z: ez, doorOpen: 1 };
  elevator.boxes = () => {
    const y = cage.position.y, h = CELL / 2, X = ex, Z = ez;
    const b = (x0, y0, z0, x1, y1, z1) => ({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
    const out = [b(X - h, y - 0.4, Z - h, X + h, y, Z + h), b(X - h - 0.1, y, Z - h, X - h, y + 3, Z + h), b(X - h, y, Z - h - 0.1, X + h, y + 3, Z - h), b(X - h, y, Z + h, X + h, y + 3, Z + h + 0.1), b(X - h, y + 2.9, Z - h, X + h, y + 3.1, Z + h)];
    if (elevator.doorOpen < 0.6) out.push(b(X + h, y, Z - h, X + h + 0.1, y + 3, Z + h));
    return out;
  };
  const entrySign = signPlane('FOLLOW THE ARROWS TO THE SALVAGE STATION', '#ffd020', 3.2); const ent = C(2, 2); entrySign.position.set(ent.x, 2.7, ent.z - CELL * 1.5 + 0.03 - 0.0); root.add(entrySign);

  const colliders = () => [...map.colliders, benchBox, supplyBox, ...elevator.boxes(), ...junk.filter((k) => !k.broken).map((k) => k.box)];
  return { def, map, grid, mgrid, root, junk, panel: { c: panelC, tex: panelTex }, buttons, supplyBox, inner, spawn: C(...L.spawn), elevator, colliders };
}
const CAR_COLORS = [0x7a2a1e, 0x2a4a6a, 0x3a5a2a, 0x8a7a50, 0x5a5a5a, 0x8a4a20, 0x4a2a4a, 0xb0a080];
const BARREL_COLORS = [0x8a3a1a, 0x2a4a8a, 0xb09020, 0x3a6a3a, 0x5a4a3a];
export const SHAFT_TOP = 60;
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
//         blur(), teleport(pos), moveBy(dy), goHub(), caughtFx(), onLevelUp(ups) }
const SIGHT = 10, WATCHER_SIGHT = 16, CATCH = 1.0, MAZE_SPEED = 0.85, WANDER_SPEED = 0.5;
const HIT_SPEED = 2.0;   // m/s: how fast a hand must swing to count as a hit
export class Salvage {
  constructor(world, host) {
    this.w = world; this.h = host;
    this.active = false;
    this.bag = Object.fromEntries(RARITIES.map((r) => [r, 0]));
    this.flares = 0;
    this.parts = [];
    this.prevHands = [null, null];
    this.handCool = [0, 0];
    this.monsters = MONSTER_SKINS.map((skin, i) => ({ skin, model: host.makeMonster(skin.id), ai: null, mode: 'wander', target: null, wt: 0, cd: 6 + i * 2, invis: 0, stun: 0, lost: 0, last: null }));
    for (const m of this.monsters) { m.model.addTo(world.map.root); }
    this.partGeo = new THREE.OctahedronGeometry(0.07);
    this.partMats = Object.fromEntries(RARITIES.map((r) => [r, new THREE.MeshBasicMaterial({ color: PART_COLOR[r] })]));
    this.partMatsXray = Object.fromEntries(RARITIES.map((r) => [r, new THREE.MeshBasicMaterial({ color: PART_COLOR[r], depthTest: false, transparent: true, opacity: 0.8 })]));
    this.flare = null;
    this.heartT = 0; this.grace = 0; this.second = false; this.panelKey = ''; this.lockLevel = -1; this.fullMsg = 0; this.lockMsg = 0;
  }
  get bagCount() { return bagCount(this.bag); }
  inStation(p) { const r = this.w.inner; return p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1; }

  enter() {
    this.active = true;
    this.w.root.visible = true;
    this.bag = Object.fromEntries(RARITIES.map((r) => [r, 0]));
    this.second = false; this.grace = 3;
    for (const p of this.parts) this.w.root.remove(p.mesh);
    this.parts = [];
    for (const k of this.w.junk) this.restore(k);
    // Monsters start spread out, away from the entrance.
    const far = this.farCells(16);
    this.monsters.forEach((m, i) => {
      const [x, y] = far[Math.floor((i + 0.5) / this.monsters.length * far.length)];
      m.ai = new MonsterAI(this.w.mgrid, this.w.mgrid.center(x, y, 0));
      m.mode = 'wander'; m.target = null; m.stun = 0; m.invis = 0; m.model.root.visible = true;
    });
    // Ride the elevator down the mineshaft.
    const E = this.w.elevator;
    E.cage.position.y = SHAFT_TOP; E.doorOpen = 0; E.door.position.z = 0;
    this.h.teleport(new THREE.Vector3(E.x, SHAFT_TOP, E.z));
    this.ride = { from: SHAFT_TOP, to: 0, t: 0, dur: 12, up: false };
    this.inCage = 0; this.rumble = 0; this.armed = false;
    this.grace = 99;
    this.drawPanel(true);
    this.h.hud.announce(['GOING DOWN THE MINESHAFT...', 'The Junkyard is at the bottom'], 5, '#ffd020');
  }
  leave() {
    this.active = false;
    this.ride = null; this.closing = false;
    this.w.root.visible = false;
    this.dropFlare();
  }
  farCells(min) {
    const g = this.w.mgrid, out = [], s = this.w.def.salvage.spawn;
    for (let y = 1; y < g.h - 1; y += 2) for (let x = 1; x < g.w - 1; x += 2) if (g.walkable(x, y, 0) && Math.hypot(x - s[0], y - s[1]) >= min) out.push([x, y]);
    return out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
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
    for (let k = 1; k < n; k++) { p.lerpVectors(a, b, k / n); const c = g.cellOf(p.clone().setY(0)); if (!g.walkable(c[0], c[1], 0)) return false; }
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
      if (speed > HIT_SPEED && this.handCool[i] <= 0) {
        const k = this.w.junk.find((q) => !q.broken && hd.pos.x > q.box.min.x - 0.12 && hd.pos.x < q.box.max.x + 0.12 && hd.pos.z > q.box.min.z - 0.12 && hd.pos.z < q.box.max.z + 0.12 && hd.pos.y > q.box.min.y - 0.1 && hd.pos.y < q.box.max.y + 0.12);
        if (k) { this.handCool[i] = 0.3; this.hit(k, i, t); }
      }
      this.collect(hd.pos, 0.3);
      if (safe) this.pressButtons(hd.pos, t);
      const sb = this.w.supplyBox;
      if (safe && hd.pos.x > sb.min.x - 0.1 && hd.pos.x < sb.max.x + 0.1 && hd.pos.z > sb.min.z - 0.1 && hd.pos.z < sb.max.z + 0.1 && hd.pos.y < sb.max.y + 0.25 && this.flares < 3) {
        this.flares = 3; this.h.sound.chime(); this.h.pulseBoth(0.4, 80);
        this.h.hud.announce(['SUPPLIES: 3 FLARES', 'Press B to light one: monsters run from it'], 4, '#80ff60');
      }
      if (hd.by && this.flares > 0 && !this.flare) this.lightFlare(hd.pos);
    });
    this.collect(head, 0.55);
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
    this.drawPanel();
    const P = levelFromXp(progress.xp);
    return [`BAG ${this.bagCount}/${progress.bagSize()}  ·  FLARES ${this.flares}`, `LEVEL ${P.level}  ·  ${P.need ? `${P.into}/${P.need} XP` : 'MAX'}`, safe ? '#80ff60' : '#ffd020'];
  }

  // The mine elevator: riding (moves you with the cage), the door, and going
  // back up when you stand inside it. Returns true once you're back at the hub.
  updateElevator(dt, head) {
    const E = this.w.elevator, R = this.ride;
    if (R) {
      R.t += dt;
      const k = Math.min(1, R.t / R.dur), e = k * k * (3 - 2 * k);
      const y = R.from + (R.to - R.from) * e, dy = y - E.cage.position.y;
      E.cage.position.y = y;
      this.h.moveBy(dy);
      if ((this.rumble -= dt) <= 0) { this.rumble = 0.35 + Math.random() * 0.3; this.h.pulseBoth(0.15 + Math.random() * 0.2, 60); }
      if (k >= 1) {
        this.ride = null;
        if (R.up) { this.h.goHub(); return true; }
        this.h.sound.chime(); this.grace = 4;
        this.h.hud.announce(['THE JUNKYARD', 'Smash junk for parts. Follow the arrows to the SALVAGE STATION.', 'Smashing is loud: ALL the monsters are in here.'], 7, '#ffd020');
      }
    }
    // The door slides open at the bottom (and shut before a ride).
    const want = !this.ride && E.cage.position.y < 0.01 && !this.closing ? 1 : 0;
    E.doorOpen += Math.sign(want - E.doorOpen) * Math.min(Math.abs(want - E.doorOpen), dt * 1.2);
    E.door.position.z = E.doorOpen * (CELL - 0.1);
    // Stand in the cage for 1.5 s at the bottom: the door shuts and up you go.
    const inside = Math.abs(head.x - E.x) < CELL / 2 - 0.1 && Math.abs(head.z - E.z) < CELL / 2 - 0.1 && head.y < E.cage.position.y + 3;
    if (!this.ride && E.cage.position.y < 0.01) {
      if (Math.abs(head.x - E.x) > CELL / 2 + 0.4 || Math.abs(head.z - E.z) > CELL / 2 + 0.4) this.armed = true;   // step out once before it takes you back up
      this.inCage = inside && this.armed ? this.inCage + dt : 0;
      if (this.closing) {
        if (E.doorOpen <= 0) { this.closing = false; this.ride = { from: 0, to: SHAFT_TOP, t: 0, dur: 7, up: true }; this.grace = 99; this.h.hud.announce(['GOING UP...', 'Back to the hub'], 4, '#60ff90'); }
      } else if (this.inCage > 1.5) { this.closing = true; this.h.sound.beep(520, 0.2, 0.15); }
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
    const drops = rollDrops(k.spot);
    let n = 0;
    for (const r of RARITIES) for (let q = 0; q < drops[r]; q++) {
      const mesh = new THREE.Mesh(this.partGeo, this.partMats[r]);
      const base = k.group.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0, (Math.random() - 0.5) * 0.7));
      const toward = this.w.grid.center(k.spot.x, k.spot.y, 0);
      base.lerp(new THREE.Vector3(toward.x, base.y, toward.z), 0.5);
      mesh.position.copy(base); mesh.renderOrder = 3;
      this.w.root.add(mesh);
      this.parts.push({ mesh, base, r, age: n++ * -0.05 });
    }
  }
  collect(pos, r) {
    for (const p of [...this.parts]) {
      if (p.mesh.position.distanceTo(pos) > r) continue;
      if (this.bagCount >= progress.bagSize()) {
        const now = performance.now();
        if (now > this.fullMsg) { this.fullMsg = now + 3000; this.h.hud.announce(['BAG FULL', 'Bring it to the SALVAGE STATION'], 2.5, '#ff9040'); }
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
    const floor = this.w.grid.heightAt(at.x, at.z, 0);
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
            if (g.walkable(x, y, 0)) { m.target = g.center(x, y, 0); break; }
          }
          m.wt = 0;
        }
        if (m.target) ai.moveTo(m.target, dt, WANDER_SPEED);
      }
      m.model.update(dt, ai.pos, ai.heading, ai.moving);
    }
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
        const c = g.walkable(x, y, 0) && g.center(x, y, 0);
        if (c && Math.hypot(c.x - head.x, c.z - head.z) > 4) { m.ai = new MonsterAI(g, c); m.cd = 25; this.h.sound.whoosh?.(); break; }
      }
    } else if (sk.web && d < 10 && sees) {
      m.cd = 25; this.h.sound.whoosh?.();
      this.h.freeze(3, sk.junk ? ['PINNED UNDER SCRAP!', 'THE SCRAPPER threw junk at you'] : ['WEBBED!', "You're stuck to the spot!"]);
    }
  }
  caught(m) {
    if (!this.second && hasPerk(progress.level, 'second')) {
      this.second = true; m.stun = 3; this.grace = 2;
      this.h.sound.scream?.(); this.h.pulseBoth(1, 300);
      this.h.hud.announce(['SECOND CHANCE!', `You broke free from ${m.skin.name}. RUN!`], 3, '#60ff80');
      return;
    }
    const lost = this.bagCount - bagCount(halveBag(this.bag));
    this.bag = halveBag(this.bag);
    this.h.caughtFx();
    this.h.hud.announce([`CAUGHT BY ${m.skin.name}`, lost ? `You dropped ${lost} part${lost === 1 ? '' : 's'}` : 'Your bag was empty'], 4, '#ff3030');
    for (const o of this.monsters) { o.mode = 'wander'; o.target = null; }
    const far = this.farCells(16);
    const [x, y] = far[Math.floor(Math.random() * far.length)];
    m.ai = new MonsterAI(this.w.mgrid, this.w.mgrid.center(x, y, 0)); m.stun = 2;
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
    GEAR.forEach((gear, i) => {
      const x = 36 + i * 240, w = 222, tier = progress.tier(gear.id), can = progress.canUpgrade(gear.id);
      g.fillStyle = can ? '#1c3018' : '#221c14'; g.fillRect(x, 258, w, 350);
      g.strokeStyle = can ? '#60ff60' : '#5a4a30'; g.lineWidth = 4; g.strokeRect(x, 258, w, 350);
      g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 40px sans-serif'; g.fillText(gear.name, x + w / 2, 296);
      g.fillStyle = '#ffd020'; g.font = '36px sans-serif'; g.fillText('\u2605'.repeat(tier) + '\u2606'.repeat(MAX_TIER - tier), x + w / 2, 342);
      g.fillStyle = '#c0b090'; g.font = '22px sans-serif';
      wrap(g, gear.text, w - 20).forEach((l, k) => g.fillText(l, x + w / 2, 386 + k * 26));
      if (tier < MAX_TIER) {
        const cost = tierCost(tier + 1);
        RARITIES.filter((r) => cost[r]).forEach((r, k) => { g.fillStyle = parts[r] >= cost[r] ? '#a0ffa0' : '#ff8070'; g.font = 'bold 24px sans-serif'; g.fillText(`${cost[r]} ${PART_NAME[r]}`, x + w / 2, 470 + k * 30); });
        g.fillStyle = can ? '#60ff60' : '#806a50'; g.font = 'bold 24px sans-serif'; g.fillText('\u25bc PRESS BUTTON', x + w / 2, 588);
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
