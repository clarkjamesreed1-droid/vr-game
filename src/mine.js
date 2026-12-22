// HUSH: the Mines (build 95). Ride the rusty elevator at the end of the hub's
// long hallway down into the Starter Mine. Swing your pickaxe at ore veins in
// the rock, put the ore that falls out in the backpack you're wearing, and
// sell it at THE REFINERY in the camp for coins and XP. Spend coins at the
// shop on a bigger backpack, better pickaxes, faster mining and gloves.
// Deeper mines open at levels 20, 50 and 100 (coming in later builds).
//
// Multiplayer: the mine is one place, so everyone down here sees each other
// (gameState 'mine'). When someone breaks a vein, it breaks for everybody.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { buildMap } from './map.js';
import { buildLift, Lift, blobShadow, rng, N4 } from './salvage.js';
import { progress, levelFromXp } from './progress.js';

export const MINE_CELL = 3.0;
export const MINE_WALL = 6.0;
const W = 29, H = 21;                 // cells (87 m x 63 m)
export const CAMP = { x0: 1, y0: 7, x1: 7, y1: 13 };   // the camp's floor cells
const EXIT = [0, 10];                 // the elevator's doorway (west wall)

// The mines, deepest last. Only the Starter Mine is built so far.
export const MINES = [
  { id: 'starter', name: 'STARTER MINE', level: 1, open: true },
  { id: 'crystal', name: 'CRYSTAL CAVERNS', level: 20 },
  { id: 'lava', name: 'LAVA MINES', level: 50 },
  { id: 'deep', name: 'THE DEEP', level: 100 },
];

// What you can dig out. hp: hits with the starter pickaxe.
export const ORES = {
  copper: { name: 'COPPER', color: 0xd8783c, hp: 3, coins: 2, xp: 15, r: 0.13 },
  iron: { name: 'IRON', color: 0xc8c0b8, hp: 5, coins: 4, xp: 30, r: 0.14 },
  crystal: { name: 'CRYSTAL', color: 0x3aa0ff, hp: 7, coins: 9, xp: 70, r: 0.14, glow: true },
};

// Upgrades from the shop (coins). Each goes to tier 5.
export const UPGRADES = [
  { id: 'pack', name: 'BACKPACK', costs: [40, 90, 160, 260, 400], text: (t) => `Holds ${packSize(t)} ores` },
  { id: 'pick', name: 'PICKAXE', costs: [50, 120, 220, 360, 550], text: (t) => `${PICKS[t].name}: ${pickDamage(t).toFixed(1)} per hit` },
  { id: 'speed', name: 'FASTER MINING', costs: [40, 100, 180, 300, 450], text: (t) => (t ? `Swing ${t * 12}% faster` : 'Swing faster') },
  { id: 'gloves', name: 'MINING GLOVES', costs: [60, 140, 250, 400, 600], text: (t) => (t ? `${t * 15}% chance of extra ore` : 'Chance of extra ore') },
];
export const MAX_UP = 5;
export const packSize = (t) => 4 + t * 2;
export const pickDamage = (t) => 1 + t * 0.6;
export const PICKS = [
  { name: 'STONE PICK', head: 0x8a8580 }, { name: 'IRON PICK', head: 0xc8c8cc }, { name: 'GOLD PICK', head: 0xffc830 },
  { name: 'DIAMOND PICK', head: 0x80f0ff }, { name: 'CRYSTAL PICK', head: 0xb070ff }, { name: 'MAGMA PICK', head: 0xff5010 },
];

// Saved on the headset: upgrade tiers and what you've mined (for the leaderboard later).
const KEY = 'hush.mine';
const store = typeof localStorage !== 'undefined' ? localStorage : new Map();
const sget = (k) => (store.getItem ? store.getItem(k) : store.get(k));
const sset = (k, v) => (store.setItem ? store.setItem(k, v) : store.set(k, v));
function loadSave() {
  let d = {};
  try { d = JSON.parse(sget(KEY) || '{}'); } catch { d = {}; }
  const ups = Object.fromEntries(UPGRADES.map((u) => [u.id, Math.min(MAX_UP, Math.max(0, d.ups?.[u.id] | 0))]));
  const mined = Object.fromEntries(Object.keys(ORES).map((k) => [k, Math.max(0, d.mined?.[k] | 0)]));
  return { ups, mined };
}
export const mineSave = {
  d: loadSave(),
  tier(id) { return this.d.ups[id] || 0; },
  raise(id) { if (this.tier(id) >= MAX_UP) return false; this.d.ups[id]++; this.save(); return true; },
  addMined(type, n = 1) { this.d.mined[type] = (this.d.mined[type] || 0) + n; this.save(); },
  save() { sset(KEY, JSON.stringify(this.d)); },
  reset() { this.d = { ups: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])), mined: Object.fromEntries(Object.keys(ORES).map((k) => [k, 0])) }; this.save(); },
};

// ---- The layout -------------------------------------------------------------
// A camp by the elevator, then chambers joined by tunnels. '#' rock, '.' floor.
export function mineLayout(seed = 7) {
  const R = rng(seed);
  const g = Array.from({ length: H }, () => Array(W).fill('#'));
  const rooms = [{ ...CAMP, cx: 4, cy: 10, camp: true }];
  const carve = (r) => { for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) g[y][x] = '.'; };
  carve(CAMP);
  g[EXIT[1]][EXIT[0]] = '.';
  // Chambers: random rooms that don't touch each other (or the camp).
  for (let tries = 0; tries < 600 && rooms.length < 11; tries++) {
    const w = 3 + Math.floor(R() * 3), h = 3 + Math.floor(R() * 2);
    const x0 = 9 + Math.floor(R() * (W - 10 - w)), y0 = 1 + Math.floor(R() * (H - 2 - h));
    const r = { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
    if (rooms.some((q) => r.x0 <= q.x1 + 2 && r.x1 >= q.x0 - 2 && r.y0 <= q.y1 + 2 && r.y1 >= q.y0 - 2)) continue;
    r.cx = Math.floor((r.x0 + r.x1) / 2); r.cy = Math.floor((r.y0 + r.y1) / 2);
    rooms.push(r); carve(r);
  }
  // Tunnels: join each chamber to the nearest one already joined (an L shape),
  // then a few extra loops so it isn't all dead ends.
  const tunnel = (a, b) => {
    let x = a.cx, y = a.cy; const hFirst = R() < 0.5;
    const stepX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); g[y][x] = '.'; } };
    const stepY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); g[y][x] = '.'; } };
    if (hFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
  };
  const joined = [rooms[0]], rest = rooms.slice(1).sort((a, b) => a.cx - b.cx);
  // The main tunnel: straight east out of the camp to the first chamber.
  const first = rest.shift();
  for (let x = CAMP.x1 + 1; x <= first.cx; x++) g[10][x] = '.';
  tunnel({ cx: first.cx, cy: 10 }, first);
  joined.push(first);
  for (const r of rest) {
    const near = joined.slice(1).reduce((b, q) => (Math.hypot(q.cx - r.cx, q.cy - r.cy) < Math.hypot(b.cx - r.cx, b.cy - r.cy) ? q : b), joined[1]);   // (not the camp)
    tunnel(near, r); joined.push(r);
  }
  for (let k = 0; k < 3; k++) { const a = joined[1 + Math.floor(R() * (joined.length - 1))], b = joined[1 + Math.floor(R() * (joined.length - 1))]; if (a !== b) tunnel(a, b); }
  // Keep the camp's walls whole except the main tunnel and the elevator.
  for (let y = CAMP.y0 - 1; y <= CAMP.y1 + 1; y++) for (let x = CAMP.x0 - 1; x <= CAMP.x1 + 1; x++) {
    const edge = x === CAMP.x0 - 1 || x === CAMP.x1 + 1 || y === CAMP.y0 - 1 || y === CAMP.y1 + 1;
    if (edge && !(x === CAMP.x1 + 1 && y === 10) && !(x === EXIT[0] && y === EXIT[1])) g[y][x] = '#';
  }
  // Ore veins: on the rock next to floor cells outside the camp, spread out.
  const spots = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] !== '.' || (x <= CAMP.x1 + 1 && y >= CAMP.y0 - 1 && y <= CAMP.y1 + 1)) continue;
    for (const [dx, dy] of N4) if (g[y + dy][x + dx] === '#') spots.push({ x, y, dir: [dx, dy] });
  }
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  const veins = [], used = new Set();
  for (const s of spots) {
    if (veins.length >= 80) break;
    const k = `${s.x},${s.y},${s.dir}`;
    if (used.has(k) || veins.some((v) => v.dir[0] === s.dir[0] && v.dir[1] === s.dir[1] && Math.abs(v.x - s.x) + Math.abs(v.y - s.y) < 2)) continue;
    used.add(k);
    const d = Math.hypot(s.x - 4, s.y - 10), r = R();
    // Copper near the camp, iron further in, crystals deep.
    const type = d < 12 ? (r < 0.75 ? 'copper' : 'iron') : d < 19 ? (r < 0.35 ? 'copper' : r < 0.85 ? 'iron' : 'crystal') : (r < 0.15 ? 'copper' : r < 0.6 ? 'iron' : 'crystal');
    veins.push({ ...s, type, h: 0.7 + R() * 1.1, along: (R() - 0.5) * 1.4 });
  }
  return { rows: g.map((r) => r.join('')), rooms, veins };
}

export function mineDef(seed = 7) {
  const L = mineLayout(seed);
  return {
    name: 'The Starter Mine', style: 'mine',
    origin: { x: 3600, z: 3600 },
    cellSize: MINE_CELL, wallHeight: MINE_WALL, ledgeHeight: 1.2, crateHeight: 0.9,
    fog: [3, 22],   // build 96: darker
    flicker: { every: [1e9, 1e9], len: [0, 0], dip: 1 },
    layout: L.rows.join('\n'),
    mine: L,
  };
}

// ---- Shared pieces -------------------------------------------------------------
function signPlane(text, color, w = 2.0, h = 96) {
  const c = document.createElement('canvas'); c.width = 512; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(12,8,5,0.88)'; g.fillRect(0, 0, 512, h);
  g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(4, 4, 504, h - 8);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  let f = 54; do { g.font = `bold ${f}px sans-serif`; f -= 2; } while (g.measureText(text).width > 480);
  g.fillText(text, 256, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * h / 512), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}
// Many shapes -> one mesh per material per 20 m chunk (fast on the Quest).
class Merger {
  constructor() { this.lists = {}; this.col = new THREE.Color(); this.v = new THREE.Vector3(); }
  add(kind, geo, m, color) {
    this.v.setFromMatrixPosition(m);
    const key = `${kind}|${Math.floor(this.v.x / 20)},${Math.floor(this.v.z / 20)}`;
    let g = geo.clone().applyMatrix4(m);
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    this.col.setHex(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = this.col.r; arr[i * 3 + 1] = this.col.g; arr[i * 3 + 2] = this.col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    (this.lists[key] ||= []).push(g);
  }
  build(root, mats) { for (const [key, list] of Object.entries(this.lists)) root.add(new THREE.Mesh(mergeGeometries(list), mats[key.split('|')[0]])); }
}
// A lumpy rock shape (each one different).
function lumpGeo(R, r) {
  const geo = new THREE.DodecahedronGeometry(r, 1), pa = geo.attributes.position, seen = new Map();
  for (let i = 0; i < pa.count; i++) {
    const key = `${pa.getX(i).toFixed(3)},${pa.getY(i).toFixed(3)},${pa.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, 0.78 + R() * 0.4);
    const k = seen.get(key); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k, pa.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}
const oreMats = {};
// Build 96: every ore glows a little in the dark (crystals a lot), so you can spot it.
const oreMat = (O) => (oreMats[O.name] ||= new THREE.MeshLambertMaterial({ color: O.color, emissive: O.glow ? 0x1878ff : O.color, emissiveIntensity: O.glow ? 1.0 : 0.7, flatShading: true }));
export const oreGlowMats = {};   // the glow round each vein (pulses)
const chunkRock = new THREE.MeshLambertMaterial({ color: 0x5a3c28, flatShading: true });
// A loose piece of ore (what falls out of a vein): rock with metal or crystal in it.
export function oreChunk(type, seed = 1) {
  const O = ORES[type], R = rng(seed), g = new THREE.Group();
  const rock = new THREE.Mesh(lumpGeo(R, O.r), chunkRock); rock.scale.y = 0.8; rock.position.y = O.r * 0.8; g.add(rock);
  const bit = O.glow ? new THREE.ConeGeometry(O.r * 0.28, O.r * 1.1, 5) : new THREE.OctahedronGeometry(O.r * 0.36);
  for (let k = 0; k < 5; k++) {
    const d = new THREE.Vector3(R() - 0.5, R() * 0.9, R() - 0.5).normalize();
    const m = new THREE.Mesh(bit, oreMat(O)); m.position.copy(d).multiplyScalar(O.r * 0.75); m.position.y += O.r * 0.8;
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); g.add(m);
  }
  return g;
}
// The pickaxe you hold. Local -Z runs up the handle to the head.
export const PICK_LEN = 0.62;
export function makePickaxe(tier) {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0x7a5432 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, PICK_LEN + 0.1, 8), wood);
  handle.rotation.x = Math.PI / 2; handle.position.z = -PICK_LEN / 2 + 0.05; g.add(handle);
  const headMat = new THREE.MeshLambertMaterial({ color: PICKS[tier].head, emissive: tier >= 3 ? PICKS[tier].head : 0x000000, emissiveIntensity: tier >= 3 ? 0.35 : 0, flatShading: true });
  const head = new THREE.Group(); head.position.z = -PICK_LEN;
  for (const s of [-1, 1]) {   // two curved points
    const arm = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24, 6), headMat);
    arm.rotation.z = s * (Math.PI / 2 + 0.25); arm.position.x = s * 0.12; arm.position.y = 0.02; head.add(arm);
  }
  head.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), headMat));
  head.rotation.z = Math.PI / 2;   // the points stick up and down
  g.add(head);
  g.userData.headMat = headMat;
  return g;
}

// ---- Building it -----------------------------------------------------------------
export function buildMine(scene, lighting) {
  const def = mineDef(), L = def.mine;
  const map = buildMap(scene, def, lighting);
  const root = map.root;
  root.visible = false;
  const cs = MINE_CELL, rows = L.rows;
  const ox = def.origin.x - (W * cs) / 2, oz = def.origin.z - (H * cs) / 2;
  const C = (x, y) => new THREE.Vector3(ox + (x + 0.5) * cs, 0, oz + (y + 0.5) * cs);
  const open = (x, y) => rows[y]?.[x] === '.';
  const R = rng(95), M = new Merger();
  const extra = [];   // more colliders
  const box = (x0, y0, z0, x1, y1, z1) => extra.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const put = (kind, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { M.add(kind, geo, mat4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.set(sx, sy, sz)), color); };
  const ROCK = [0x6a4a34, 0x5a3e2a, 0x7a5a40, 0x4a3424, 0x86664a];
  const lumps = [0.5, 0.7, 0.95].map((r) => lumpGeo(R, r));

  // Rocky walls: lumps of rock all along every wall face (so it doesn't look
  // like boxes). They stick out a little, and you bump into the wall behind.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!open(x, y)) continue;
    const c = C(x, y);
    for (const [dx, dy] of N4) {
      if (open(x + dx, y + dy) || (x + dx === -1)) continue;
      const fx = c.x + dx * cs / 2, fz = c.z + dy * cs / 2;
      for (let k = 0; k < 4; k++) {
        const along = (R() - 0.5) * cs, hy = R() * MINE_WALL, gi = Math.floor(R() * 3), s = 0.8 + R() * 0.6;
        put('rock', lumps[gi], ROCK[Math.floor(R() * ROCK.length)], fx + (dy ? along : 0) + dx * 0.55, hy, fz + (dx ? along : 0) + dy * 0.55, R() * 3, R() * 3, 0, s, s * 1.3, s * 0.5);   // (sticks out 0.3 m at most)
      }
      // A big one at the bottom (makes the floor meet the wall).
      put('rock', lumps[2], ROCK[Math.floor(R() * ROCK.length)], fx + (dy ? (R() - 0.5) * cs : 0) + dx * 0.55, 0.1, fz + (dx ? (R() - 0.5) * cs : 0) + dy * 0.55, R(), R() * 3, 0, 1, 0.55, 0.7);
    }
    // Stalactites, and rubble on the floor.
    if (R() < 0.35) { const cone = new THREE.ConeGeometry(0.15 + R() * 0.2, 0.6 + R() * 1.2, 6); put('rock', cone, ROCK[3], c.x + (R() - 0.5) * 2, MINE_WALL - 0.4, c.z + (R() - 0.5) * 2, Math.PI, 0, 0); }
    if (R() < 0.6) for (let k = 0; k < 3; k++) put('rock', lumps[0], ROCK[Math.floor(R() * ROCK.length)], c.x + (R() - 0.5) * 2.6, 0, c.z + (R() - 0.5) * 2.6, R() * 3, R() * 3, 0, 0.12 + R() * 0.15, 0.1, 0.12 + R() * 0.15);
  }

  // Timber supports in the tunnels (posts against the rock and a beam across),
  // with a lamp hanging from every other one.
  const lamps = [];
  const beamGeo = new THREE.BoxGeometry(1, 1, 1);
  let nth = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!open(x, y) || (x >= CAMP.x0 && x <= CAMP.x1 && y >= CAMP.y0 && y <= CAMP.y1)) continue;
    const ew = open(x - 1, y) && open(x + 1, y) && !open(x, y - 1) && !open(x, y + 1);
    const ns = open(x, y - 1) && open(x, y + 1) && !open(x - 1, y) && !open(x + 1, y);
    if (!ew && !ns || (x + y) % 2) continue;
    const c = C(x, y), wood = 0x6a4a2a;
    for (const s of [-1, 1]) {
      const px = c.x + (ns ? s * (cs / 2 - 0.14) : 0), pz = c.z + (ew ? s * (cs / 2 - 0.14) : 0);
      put('wood', beamGeo, wood, px, 2.3, pz, 0, 0, 0, 0.24, 4.6, 0.24);
      box(px - 0.12, 0, pz - 0.12, px + 0.12, 4.6, pz + 0.12);
    }
    put('wood', beamGeo, 0x5a3e22, c.x, 4.6, c.z, 0, 0, 0, ns ? cs : 0.26, 0.28, ew ? cs : 0.26);
    if (nth++ % 2 === 0) lamps.push(new THREE.Vector3(c.x, 4.05, c.z));
  }

  // Rails: from the elevator, through the camp and along the main tunnel.
  const railGeo = new THREE.BoxGeometry(1, 1, 1);
  const railCells = [];
  for (let x = 0; x <= W - 1 && open(x, 10); x++) railCells.push([x, 10]);
  for (const [x, y] of railCells) {
    const c = C(x, y);
    for (const s of [-0.42, 0.42]) put('iron', railGeo, 0x6a4a3a, c.x, 0.06, c.z + s, 0, 0, 0, cs, 0.06, 0.06);
    for (let k = 0; k < 4; k++) put('wood', railGeo, 0x3a281a, c.x - cs / 2 + (k + 0.5) * cs / 4, 0.025, c.z, 0, 0, 0, 0.18, 0.05, 1.2);
  }
  // A minecart on the rails at the edge of the camp.
  {
    const c = C(CAMP.x1, 10), g = new THREE.Group();
    const cart = new THREE.MeshLambertMaterial({ color: 0x5a3020, flatShading: true });
    for (const [w, h, d, x, y, z] of [[1.3, 0.08, 0.9, 0, 0.35, 0], [1.3, 0.6, 0.06, 0, 0.65, 0.42], [1.3, 0.6, 0.06, 0, 0.65, -0.42], [0.06, 0.6, 0.9, 0.62, 0.65, 0], [0.06, 0.6, 0.9, -0.62, 0.65, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cart); m.position.set(x, y, z); g.add(m); }
    for (const [x, z] of [[-0.45, -0.42], [0.45, -0.42], [-0.45, 0.42], [0.45, 0.42]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12), new THREE.MeshLambertMaterial({ color: 0x2a2a2a })); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.18, z); g.add(wh); }
    for (let k = 0; k < 6; k++) { const o = oreChunk(k % 2 ? 'iron' : 'copper', 40 + k); o.scale.setScalar(1.4); o.position.set(-0.4 + (k % 3) * 0.4, 0.42, k < 3 ? -0.18 : 0.18); g.add(o); }
    g.position.set(c.x, 0, c.z); root.add(g);
    box(c.x - 0.68, 0, c.z - 0.48, c.x + 0.68, 0.95, c.z + 0.48);
  }
  // Barrels and crates here and there (in the camp and in chamber corners).
  const barrelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.9, 12);
  const crateGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
  const clutter = (x, z) => {
    if (R() < 0.5) { put('wood', barrelGeo, R() < 0.5 ? 0x6a3a1a : 0x4a3a2a, x, 0.45, z); box(x - 0.32, 0, z - 0.32, x + 0.32, 0.9, z + 0.32); }
    else { const ry = R(); put('wood', crateGeo, 0x8a6038, x, 0.4, z, 0, ry, 0); box(x - 0.5, 0, z - 0.5, x + 0.5, 0.8, z + 0.5); }
  };
  for (const r of L.rooms.slice(1)) if (R() < 0.6) { const c = C(r.x0, r.y0); clutter(c.x - 0.6, c.z - 0.6); }

  // Puddles (shiny, they catch the lamplight).
  const puddleMat = new THREE.MeshPhongMaterial({ color: 0x140c08, specular: 0xa07050, shininess: 90, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -1 });
  for (let k = 0; k < 40; k++) {
    const x = Math.floor(R() * W), y = Math.floor(R() * H);
    if (!open(x, y)) continue;
    const c = C(x, y), pd = new THREE.Mesh(new THREE.CircleGeometry(0.4 + R() * 0.7, 14), puddleMat);
    pd.rotation.x = -Math.PI / 2; pd.scale.set(1, 0.5 + R() * 0.8, 1); pd.position.set(c.x + (R() - 0.5) * 1.5, 0.008, c.z + (R() - 0.5) * 1.5); root.add(pd);
  }

  // Lamps: glowing bulbs everywhere, and a few real lights (they're costly).
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc070 });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,110,0.9)'); gr.addColorStop(0.35, 'rgba(255,150,60,0.35)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const bulb = (v) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulbMat); b.position.copy(v); root.add(b);
    const s = new THREE.Sprite(glowMat); s.scale.setScalar(0.9); s.position.copy(v); root.add(s);
    put('iron', railGeo, 0x2a2a2a, v.x, v.y + 0.28, v.z, 0, 0, 0, 0.01, 0.5, 0.01);   // the wire
  };
  for (const v of lamps) bulb(v);
  const realLights = [];
  const light = (v, color = 0xffa860, power = 9, dist = 16) => { const l = new THREE.PointLight(color, power, dist, 1.6); l.position.copy(v); root.add(l); realLights.push(l); };
  // In the camp, and in the 4 biggest chambers.
  const cc = C(4, 10);
  light(new THREE.Vector3(cc.x - 3, 4.2, cc.z), 0xffb070, 8, 16); light(new THREE.Vector3(cc.x + 4, 4.2, cc.z), 0xffb070, 7, 16);
  // (Build 96: no lamps lighting the chambers any more: the crystals light them.)
  for (const [x, y] of [[2, 8], [6, 8], [2, 12], [6, 12]]) { const c = C(x, y); bulb(new THREE.Vector3(c.x, 4.4, c.z)); }

  // The elevator (on the west wall), with daylight falling down the shaft.
  const ex = C(EXIT[0], EXIT[1]);
  const cageX = ex.x - cs / 2 - 1.0;
  const E = buildLift(root, { x: cageX, z: ex.z, dir: [-1, 0], awayY: 30, inText: 'ELEVATOR: STAND INSIDE TO GO UP', alcove: 0, shaftFrom: MINE_WALL });
  E.id = 'hub';
  // Rock either side of the cage door (the doorway is wider than the cage).
  for (const s of [-1, 1]) {
    const z0 = ex.z + s * 1.0, z1 = ex.z + s * cs / 2;
    box(ex.x - cs / 2 - 0.4, 0, Math.min(z0, z1), ex.x - cs / 2, MINE_WALL, Math.max(z0, z1));
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, MINE_WALL, 0.5), new THREE.MeshLambertMaterial({ color: 0x4a2a16 })); m.position.set(ex.x - cs / 2 - 0.2, MINE_WALL / 2, ex.z + s * 1.25); root.add(m);
  }
  // A shaft of pale light coming down from far above.
  {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.2, MINE_WALL, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xc8d8e0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(ex.x + 1.6, MINE_WALL / 2, ex.z); root.add(beam);
    light(new THREE.Vector3(ex.x + 1.5, MINE_WALL - 0.5, ex.z), 0xc8e0ff, 4, 10);
  }
  // The board by the elevator: the mines and when they open.
  const boardC = document.createElement('canvas'); boardC.width = 512; boardC.height = 384;
  const boardTex = new THREE.CanvasTexture(boardC); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: boardTex }));
  const bc = C(1, 8); board.position.set(bc.x - cs / 2 + 0.03, 2.2, bc.z + 0.3); board.rotation.y = Math.PI / 2; root.add(board);

  // ---- The camp -------------------------------------------------------------
  const campTop = C(4, CAMP.y0).z - cs / 2;   // the north wall's face
  const campBottom = C(4, CAMP.y1).z + cs / 2;
  const campEast = C(CAMP.x1, 10).x + cs / 2;
  const campSign = signPlane('STARTER MINE  \u00b7  CAMP', '#ffb060', 3);
  campSign.position.set(C(CAMP.x1, 10).x + cs / 2 + 0.03, 5.1, C(CAMP.x1, 10).z); campSign.rotation.y = Math.PI / 2; root.add(campSign);
  const tunnelSign = signPlane('ORE THIS WAY \u25b6', '#ffb060', 1.8);
  tunnelSign.position.set(campEast - 0.05, 5.1, C(CAMP.x1, 10).z); tunnelSign.rotation.y = -Math.PI / 2; root.add(tunnelSign);

  // THE REFINERY (north wall): drop ore in the chute, or pull the lever to sell
  // everything in your backpack. Coins and XP come out.
  const rx = C(4, CAMP.y0).x, rz = campTop + 0.9;
  const refinery = new THREE.Group();
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x3a3430, flatShading: true });
  const rustMat = new THREE.MeshLambertMaterial({ color: 0x6a3a22, flatShading: true });
  const add = (geo, mat, x, y, z, par = refinery) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  add(new THREE.BoxGeometry(3.2, 2.6, 1.6), ironMat, 0, 1.3, 0);
  add(new THREE.BoxGeometry(3.3, 0.15, 1.7), rustMat, 0, 2.65, 0);
  add(new THREE.BoxGeometry(3.3, 0.15, 1.7), rustMat, 0, 0.1, 0);
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff7020 });
  const fire = add(new THREE.PlaneGeometry(1.0, 0.5), fireMat, 0.8, 0.6, 0.81);
  for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.05, 0.5, 0.04), ironMat, 0.4 + k * 0.2, 0.6, 0.83);
  const chimney = add(new THREE.CylinderGeometry(0.25, 0.3, MINE_WALL - 2.6, 10), rustMat, -1.1, 2.6 + (MINE_WALL - 2.6) / 2, -0.3);
  chimney.userData.chimney = true;
  // The chute: a funnel at the front you drop ore into.
  const chute = add(new THREE.CylinderGeometry(0.42, 0.2, 0.45, 4, 1, true), new THREE.MeshLambertMaterial({ color: 0x8a7a6a, side: THREE.DoubleSide }), -0.6, 1.55, 0.95);
  chute.rotation.y = Math.PI / 4;
  add(new THREE.BoxGeometry(0.3, 0.6, 0.3), ironMat, -0.6, 1.1, 0.9);
  const hole = add(new THREE.CircleGeometry(0.2, 4), new THREE.MeshBasicMaterial({ color: 0x050302 }), -0.6, 1.36, 0.95); hole.rotation.x = -Math.PI / 2; hole.rotation.z = Math.PI / 4;
  // Gears on the side that turn while it works.
  const gears = [];
  for (const [x, y, r] of [[1.62, 1.8, 0.4], [1.62, 1.1, 0.28]]) { const gm = add(new THREE.CylinderGeometry(r, r, 0.08, 10), rustMat, x, y, 0.2); gm.rotation.z = Math.PI / 2; gears.push(gm); }
  // The lever (pull it down to sell everything).
  const lever = new THREE.Group(); lever.position.set(0.1, 1.25, 0.86); refinery.add(lever);
  add(new THREE.BoxGeometry(0.16, 0.16, 0.08), ironMat, 0, 0, 0, lever);
  const leverArm = new THREE.Group(); lever.add(leverArm);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8), new THREE.MeshLambertMaterial({ color: 0x9a9a9a }), 0, 0.22, 0.04, leverArm);
  const knobMat = new THREE.MeshLambertMaterial({ color: 0xd02020, emissive: 0x400000 });
  add(new THREE.SphereGeometry(0.06, 12, 8), knobMat, 0, 0.46, 0.04, leverArm);
  leverArm.rotation.x = -0.4;
  refinery.position.set(rx, 0, rz); root.add(refinery);
  box(rx - 1.65, 0, rz - 0.85, rx + 1.65, 2.7, rz + 0.82);
  const refC = document.createElement('canvas'); refC.width = 640; refC.height = 160;
  const refTex = new THREE.CanvasTexture(refC); refTex.colorSpace = THREE.SRGBColorSpace;
  const refSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: refTex, transparent: true }));
  refSign.position.set(rx, 3.2, rz + 0.85); root.add(refSign);
  const helpSign = signPlane('DROP ORE IN THE CHUTE, OR PULL THE LEVER: SELL ALL', '#ffd020', 2.6);
  helpSign.position.set(rx, 2.85, rz + 0.86); root.add(helpSign);

  // THE SHOP (east part of the south wall): upgrades for coins.
  const sx = C(5, CAMP.y1).x, sz = campBottom - 0.3;
  const shopC = document.createElement('canvas'); shopC.width = 1024; shopC.height = 600;
  const shopTex = new THREE.CanvasTexture(shopC); shopTex.colorSpace = THREE.SRGBColorSpace;
  const shopPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.52), new THREE.MeshBasicMaterial({ map: shopTex }));
  shopPanel.position.set(sx, 2.05, campBottom - 0.04); shopPanel.rotation.y = Math.PI; root.add(shopPanel);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.6), new THREE.MeshLambertMaterial({ color: 0x5a3e26, flatShading: true }));
  counter.position.set(sx, 0.475, sz); root.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.05, 0.66), new THREE.MeshLambertMaterial({ color: 0xd0a040 })); counterTop.position.set(sx, 0.97, sz); root.add(counterTop);
  box(sx - 1.3, 0, sz - 0.3, sx + 1.3, 0.95, campBottom);
  const shopButtons = UPGRADES.map((up, k) => {
    const mat = new THREE.MeshLambertMaterial({ color: 0x505050, emissive: 0x000000 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.05, 16), mat);
    // Columns on the board run left to right as you face it (looking south).
    b.position.set(sx + 0.975 - k * 0.65, 1.01, sz - 0.05); root.add(b);
    return { up, mesh: b, mat, pos: b.position.clone(), cool: 0 };
  });

  // The backpack on its hook (west wall, south of the elevator): put it on.
  const hook = new THREE.Vector3(C(CAMP.x0, 12).x - cs / 2 + 0.12, 1.5, C(CAMP.x0, 12).z);
  { const h = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), new THREE.MeshLambertMaterial({ color: 0x2a2a2a })); h.position.set(hook.x - 0.04, hook.y + 0.14, hook.z); root.add(h); }
  const pack = new THREE.Group();
  { const m = (w, h, d, c, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); b.position.set(x, y, z); pack.add(b); };
    m(0.38, 0.5, 0.22, 0x6a4a2a, 0, 0, 0); m(0.32, 0.22, 0.06, 0x5a3c20, 0, -0.08, -0.14); m(0.39, 0.07, 0.23, 0x4a3018, 0, 0.22, 0);
    for (const x of [-0.11, 0.11]) m(0.045, 0.46, 0.03, 0x1a1410, x, 0, 0.12);
    const pick = makePickaxe(0); pick.scale.setScalar(0.5); pick.rotation.set(0, 0, 0.3); pick.position.set(0.2, 0.1, 0.1); pack.add(pick); }
  pack.rotation.y = Math.PI / 2; const packHome = hook.clone().add(new THREE.Vector3(0.14, -0.14, 0)); pack.position.copy(packHome); root.add(pack);
  const packSign = signPlane('BACKPACK: GRIP IT, PUT IT ON YOUR BACK', '#80ff60', 1.9);
  packSign.position.set(hook.x - 0.09, 2.2, hook.z); packSign.rotation.y = Math.PI / 2; root.add(packSign);
  // A few barrels and crates round the camp.
  for (const [x, y, dx, dz] of [[1, 7, -0.6, -0.6], [7, 7, 0.6, -0.6], [7, 13, 0.6, 0.6], [1, 13, -0.6, 0.6]]) { const c = C(x, y); clutter(c.x + dx, c.z + dz); }

  // Ore veins.
  const veinRock = new THREE.MeshLambertMaterial({ color: 0x4a2c1a, flatShading: true });
  const whiteGlow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const veins = L.veins.map((v, i) => {
    const O = ORES[v.type], c = C(v.x, v.y), Rv = rng(500 + i);
    const g = new THREE.Group();
    const face = new THREE.Vector3(c.x + v.dir[0] * cs / 2, v.h, c.z + v.dir[1] * cs / 2);
    face.x += v.dir[1] ? v.along : 0; face.z += v.dir[0] ? v.along : 0;
    const out = new THREE.Vector3(-v.dir[0], 0, -v.dir[1]);
    const rock = new THREE.Mesh(lumpGeo(Rv, 0.5), veinRock); rock.scale.set(1, 1.1, 0.5); g.add(rock);
    const bits = O.glow ? new THREE.ConeGeometry(0.06, 0.32, 5) : new THREE.OctahedronGeometry(0.08);
    for (let k = 0; k < (O.glow ? 7 : 9); k++) {
      const d = new THREE.Vector3((Rv() - 0.5) * 1.6, (Rv() - 0.5) * 1.6, 0.8 + Rv() * 0.3).normalize();
      const m = new THREE.Mesh(bits, oreMat(O)); m.position.set(d.x * 0.42, d.y * 0.46, d.z * 0.26);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); m.scale.setScalar(O.glow ? 1.3 : 1.0 + Rv() * 0.7); g.add(m);
    }
    { const gm = oreGlowMats[v.type] ||= new THREE.SpriteMaterial({ map: whiteGlow, color: O.glow ? 0x50b8ff : O.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: O.glow ? 1 : 0.55 });
      const s = new THREE.Sprite(gm); s.scale.setScalar(O.glow ? 2.2 : 1.1); s.position.z = 0.25; g.add(s); }
    g.position.copy(face).addScaledVector(out, 0.05);
    g.lookAt(face.clone().add(out));
    root.add(g);
    return { i, type: v.type, O, group: g, center: face.clone().addScaledVector(out, 0.25), out, hp: O.hp, broken: false, respawnIn: 0, shake: 0 };
  });

  // Build all the merged rock, timber and iron.
  M.build(root, {
    rock: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    wood: new THREE.MeshLambertMaterial({ vertexColors: true }),
    iron: new THREE.MeshLambertMaterial({ vertexColors: true }),
  });
  // Build 96: a few crystal veins really light up the rock round them (blue).
  { const lit = [];
    for (const v of veins) if (v.O.glow && lit.length < 4 && lit.every((q) => q.distanceTo(v.center) > 12)) { lit.push(v.center); const l = new THREE.PointLight(0x40a8ff, 3, 9, 1.6); l.position.copy(v.center).addScaledVector(v.out, 0.6); root.add(l); realLights.push(l); v.light = l; } }
  const colliders = () => [...map.colliders, ...extra, ...E.boxes()];
  return {
    def, map, root, C, veins, refinery: { chute: new THREE.Vector3(rx - 0.6, 1.5, rz + 0.95), lever: new THREE.Vector3(rx + 0.1, 1.68, rz + 0.95), leverArm, knobMat, fireMat, gears, sign: { c: refC, tex: refTex } },
    shop: { c: shopC, tex: shopTex, buttons: shopButtons }, pack: { mesh: pack, home: packHome, rot: pack.rotation.y },
    board: { c: boardC, tex: boardTex }, elevator: E, realLights,
    camp: { x0: C(CAMP.x0, CAMP.y0).x - cs / 2, x1: campEast, z0: campTop, z1: campBottom },
    colliders,
  };
}

// ---- Playing it ----------------------------------------------------------------
// host: { sound, hud, pulseBoth(s, ms), teleport(pos), moveBy(dy), onAway(),
//         coins(), spendCoins(n), earnCoins(n, why), onLevelUp(ups), send(msg) }
const SWING = 2.2;   // m/s: how fast the pickaxe head must move to hit
export class Mine {
  constructor(world, host) {
    this.w = world; this.h = host;
    this.active = false;
    this.lift = new Lift(world.elevator, { sound: host.sound, pulseBoth: (a, b) => host.pulseBoth(a, b), moveBy: (dy) => host.moveBy(dy) });
    this.pack = []; this.worn = false;
    this.held = [null, null]; this.prevGrip = [false, false]; this.prevTip = [null, null]; this.cool = [0, 0];
    this.pickHand = 1;            // the pickaxe is in your right hand (A/X moves it)
    this.prevAx = [false, false];
    this.chunks = [];             // loose ore on the ground
    this.selling = []; this.sellT = 0; this.sold = { n: 0, coins: 0, xp: 0 };
    this.bits = [];               // flying rock bits
    this.pick = null; this.pickTier = -1;
    this.shopKey = ''; this.boardKey = ''; this.refKey = ''; this.leverT = 0;
    this.drawBoard(); this.drawRefinery();
  }
  get cap() { return packSize(mineSave.tier('pack')); }
  inCamp(p) { const c = this.w.camp; return p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1; }
  enter() {
    this.active = true;
    this.w.root.visible = true;
    this.pack = []; this.worn = false; this.held = [null, null]; this.selling = [];
    this.hangPack();
    for (const c of this.chunks) this.w.root.remove(c.mesh);
    this.chunks = [];
    for (const v of this.w.veins) this.restore(v);
    this.lift.reset(true);
    const E = this.w.elevator;
    this.lift.arrive(8);
    this.h.teleport(new THREE.Vector3(E.x, E.awayY, E.z));
    this.drawShop(true); this.drawBoard(true);
    this.h.hud.announce(['THE STARTER MINE', 'Put on the backpack, swing your pickaxe at the ore, sell it at THE REFINERY'], 7, '#ffb060');
  }
  leave() {
    this.active = false; this.w.root.visible = false;
    if (this.pick) this.pick.visible = false;
  }
  hangPack() { const P = this.w.pack; P.mesh.visible = !this.worn; P.mesh.position.copy(P.home); P.mesh.rotation.set(0, P.rot, 0); }
  restore(v) { v.broken = false; v.hp = v.O.hp; v.group.visible = true; v.group.scale.setScalar(1); if (v.light) v.light.visible = true; }

  // The pickaxe in your hand: made when your pickaxe tier changes.
  ensurePick(scene) {
    const t = mineSave.tier('pick');
    if (t === this.pickTier && this.pick) return;
    if (this.pick) this.pick.parent?.remove(this.pick);
    this.pick = makePickaxe(t); this.pickTier = t;
    scene.add(this.pick);
  }

  // A swing hit a vein.
  hitVein(v, i) {
    const dmg = pickDamage(mineSave.tier('pick'));
    v.hp -= dmg; v.shake = 0.15;
    this.h.sound.beep(180 + Math.random() * 120, 0.06, 0.18, 'square'); this.h.pulseBoth(0.5, 50);
    this.spray(v.center, v.O.color, 5);
    if (v.hp > 0) return;
    this.breakVein(v, true);
    this.h.send?.({ t: 'mn', i: v.i });
  }
  breakVein(v, mine) {
    v.broken = true; v.group.visible = false; v.respawnIn = 45 + Math.random() * 30;
    if (v.light) v.light.visible = false;
    this.spray(v.center, v.O.color, 12);
    this.h.sound.clatter?.();
    if (!mine) return;
    this.h.pulseBoth(0.9, 120);
    const extra = Math.random() < mineSave.tier('gloves') * 0.15 ? 1 : 0;
    for (let k = 0; k < 1 + extra; k++) this.dropChunk(v.type, v.center.clone().addScaledVector(v.out, 0.3 + k * 0.25));
    mineSave.addMined(v.type);
    if (extra) this.h.hud.announce([`EXTRA ${v.O.name}!`, 'Your mining gloves found more'], 2, '#80ff60');
  }
  // Someone else broke a vein (multiplayer).
  onNet(m) { const v = this.w.veins[m.i]; if (v && !v.broken) this.breakVein(v, false); }
  dropChunk(type, at) {
    const mesh = oreChunk(type, Math.floor(Math.random() * 1e6));
    const sh = blobShadow(0.2); sh.position.y = 0.012; mesh.add(sh);
    mesh.position.copy(at); this.w.root.add(mesh);
    this.chunks.push({ type, mesh, vy: 1.2, age: 0, held: false });
  }
  spray(at, color, n) {
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.03 + Math.random() * 0.03), new THREE.MeshLambertMaterial({ color: Math.random() < 0.5 ? color : 0x6a4028 }));
      m.position.copy(at); this.w.root.add(m);
      this.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3), t: 0 });
    }
  }
  // Grab: ore off the ground, or the backpack off its hook.
  grab(i, pos) {
    const P = this.w.pack;
    if (!this.worn && !this.held.some((b) => b?.isPack) && P.mesh.position.distanceTo(pos) < 0.45) {
      this.held[i] = { isPack: true, mesh: P.mesh };
      this.h.sound.beep(440, 0.05, 0.1); this.h.pulseBoth(0.3, 50);
      this.h.hud.announce(['THE BACKPACK', 'Put it over your shoulder and let go to wear it'], 3, '#80ff60');
      return;
    }
    const c = this.chunks.find((q) => !q.held && q.mesh.position.distanceTo(pos.clone().setY(pos.y - 0.12)) < 0.35);
    if (!c) return;
    c.held = true; this.held[i] = c;
    this.h.sound.beep(520, 0.05, 0.1); this.h.pulseBoth(0.2, 40);
  }
  release(i, pos, head) {
    const b = this.held[i]; this.held[i] = null;
    const overShoulder = Math.hypot(pos.x - head.x, pos.z - head.z) < 0.42 && pos.y > head.y - 0.32;
    if (b.isPack) {
      if (overShoulder) {
        this.worn = true; this.hangPack();
        this.h.sound.chime(); this.h.pulseBoth(0.6, 150);
        this.h.hud.announce(['BACKPACK ON', `Let go of ore over your shoulder to put it in (holds ${this.cap})`], 3.5, '#80ff60');
      } else this.hangPack();
      return;
    }
    // Into the refinery's chute: sold right away.
    if (pos.distanceTo(this.w.refinery.chute) < 0.45) { this.gone(b); this.selling.push(b.type); this.sellT = Math.min(this.sellT, 0.15); return; }
    if (overShoulder) {
      if (!this.worn) { this.h.sound.beep(160, 0.2, 0.2); this.h.hud.announce(["YOU'RE NOT WEARING A BACKPACK", 'It hangs on the wall in the camp, by the elevator'], 3, '#ff9040'); }
      else if (this.pack.length >= this.cap) { this.h.sound.beep(160, 0.2, 0.2); this.h.hud.announce(['BACKPACK FULL', `It holds ${this.cap}. Sell at THE REFINERY, or buy a bigger one at the shop.`], 3, '#ff9040'); }
      else {
        this.gone(b); this.pack.push(b.type);
        this.h.sound.beep(660, 0.08, 0.15); this.h.pulseBoth(0.4, 80);
        this.h.hud.announce([`${ORES[b.type].name} IN THE BACKPACK  (${this.pack.length}/${this.cap})`], 2, '#ffb060');
        return;
      }
    }
    b.held = false; b.vy = 0;   // dropped: it falls to the ground
  }
  gone(c) { c.mesh.parent?.remove(c.mesh); this.chunks.splice(this.chunks.indexOf(c), 1); }
  pullLever() {
    this.leverT = 0.6;
    if (!this.pack.length) { this.h.sound.beep(200, 0.15, 0.15); this.h.hud.announce([this.worn ? 'YOUR BACKPACK IS EMPTY' : 'PUT THE BACKPACK ON FIRST', this.worn ? 'Mine some ore first' : 'It hangs on the wall by the elevator'], 3, '#ffb060'); return; }
    this.selling.push(...this.pack); this.pack = []; this.sellT = 0.3;
    this.h.sound.beep(300, 0.2, 0.2); this.h.pulseBoth(0.5, 120);
  }
  sellNext() {
    const type = this.selling.shift(), O = ORES[type];
    this.sellT = 0.35;
    this.sold.n++; this.sold.coins += O.coins; this.sold.xp += O.xp;
    this.h.sound.beep(700 + this.sold.n * 30, 0.06, 0.12); this.h.pulseBoth(0.3, 40);
    this.spray(this.w.refinery.chute.clone().setY(0.6), 0xffa020, 3);
    if (this.selling.length) return;
    const s = this.sold; this.sold = { n: 0, coins: 0, xp: 0 };
    this.h.earnCoins?.(s.coins, `sold ${s.n} ore`);
    const ups = progress.addXp(s.xp);
    this.h.hud.announce([`SOLD ${s.n} ORE`, `+${s.coins} coins  \u00b7  +${s.xp} XP`], 3, '#ffd020');
    if (ups.length) this.h.onLevelUp?.(ups);
    this.drawShop(true); this.drawBoard(true);
  }
  pressShop(pos) {
    for (const b of this.w.shop.buttons) {
      if (b.cool > 0 || pos.distanceTo(b.pos) > 0.1) continue;
      b.cool = 1;
      const t = mineSave.tier(b.up.id);
      if (t >= MAX_UP) { this.h.sound.beep(160, 0.2, 0.2); this.h.hud.announce([`${b.up.name} IS MAXED`], 2.5, '#ff9040'); continue; }
      const cost = b.up.costs[t];
      if (!this.h.spendCoins?.(cost)) { this.h.sound.beep(160, 0.2, 0.2); this.h.hud.announce([`NOT ENOUGH COINS FOR ${b.up.name}`, `It costs ${cost}. You have ${this.h.coins?.() ?? 0}.`], 3, '#ff6040'); continue; }
      mineSave.raise(b.up.id);
      this.h.sound.chime(); this.h.pulseBoth(0.8, 200);
      this.h.hud.announce([`${b.up.name} UPGRADED`, b.up.text(t + 1)], 3.5, '#80ff60');
      this.drawShop(true);
    }
  }

  // input: { dt, t, head, hands: [{ pos, quat, grip, ax } | null], scene }
  update({ dt, t, head, hands, scene }) {
    if (!this.active) return null;
    const camp = this.inCamp(head);
    this.ensurePick(scene);
    // A/X: move the pickaxe to that hand.
    hands.forEach((hd, i) => { const ax = !!hd?.ax; if (ax && !this.prevAx[i] && i !== this.pickHand) { this.pickHand = i; this.prevTip = [null, null]; this.h.sound.beep(500, 0.04, 0.08); } this.prevAx[i] = ax; });
    const speedMul = 1 + mineSave.tier('speed') * 0.12;
    hands.forEach((hd, i) => {
      this.cool[i] = Math.max(0, this.cool[i] - dt * speedMul);
      if (!hd) { this.prevTip[i] = null; return; }
      // Grip: grab ore / the backpack (either hand; the pick hand too).
      const grip = !!hd.grip, down = grip && !this.prevGrip[i], up = !grip && this.prevGrip[i];
      this.prevGrip[i] = grip;
      if (down && !this.held[i]) this.grab(i, hd.pos);
      if (this.held[i]) {
        const b = this.held[i]; b.mesh.position.copy(hd.pos).add(new THREE.Vector3(0, b.isPack ? -0.22 : -0.12, 0));
        if (up) this.release(i, hd.pos, head);
      }
      // The pickaxe.
      if (i === this.pickHand && this.pick && !this.held[i]) {
        this.pick.visible = true;
        this.pick.position.copy(hd.pos); this.pick.quaternion.copy(hd.quat);
        const tip = new THREE.Vector3(0, 0, -PICK_LEN).applyQuaternion(hd.quat).add(hd.pos);
        const prev = this.prevTip[i], speed = prev ? prev.distanceTo(tip) / Math.max(dt, 1e-4) : 0;
        this.prevTip[i] = tip;
        if (speed > SWING / speedMul && this.cool[i] <= 0) {
          const v = this.w.veins.find((q) => !q.broken && q.center.distanceTo(tip) < 0.5);
          if (v) { this.cool[i] = 0.3; this.hitVein(v, i); }
        }
      } else if (i === this.pickHand && this.pick) this.pick.visible = false;
      // The lever and the shop buttons.
      if (camp) {
        if (this.leverT <= 0 && hd.pos.distanceTo(this.w.refinery.lever) < 0.16) this.pullLever();
        this.pressShop(hd.pos);
      }
    });
    if (!hands[this.pickHand] && this.pick) this.pick.visible = false;
    for (const b of this.w.shop.buttons) b.cool = Math.max(0, b.cool - dt);
    // The glow breathes.
    for (const [k, gm] of Object.entries(oreGlowMats)) gm.opacity = (ORES[k].glow ? 0.8 : 0.4) + Math.sin(t * (ORES[k].glow ? 2.2 : 1.5) + k.length) * (ORES[k].glow ? 0.2 : 0.12);
    // Veins shake when hit, and come back after a while (when you're not right there).
    for (const v of this.w.veins) {
      if (v.shake > 0) { v.shake -= dt; const k = v.shake > 0 ? 1 + Math.sin(v.shake * 80) * 0.06 : 1; v.group.scale.setScalar(k); }
      if (v.broken && (v.respawnIn -= dt) <= 0 && v.center.distanceTo(head) > 8) this.restore(v);
    }
    // Loose ore: falls to the floor, bobs a little, goes away after 3 minutes.
    for (const c of [...this.chunks]) {
      if (c.held) continue;
      c.age += dt;
      if (c.mesh.position.y > 0) { c.vy -= 9.8 * dt; c.mesh.position.y = Math.max(0, c.mesh.position.y + c.vy * dt); }
      if (c.age > 180) this.gone(c);
    }
    for (const b of [...this.bits]) { b.t += dt; b.v.y -= 9.8 * dt; b.m.position.addScaledVector(b.v, dt); if (b.t > 0.8 || b.m.position.y < 0) { this.w.root.remove(b.m); this.bits.splice(this.bits.indexOf(b), 1); } }
    // The refinery: the lever springs back, the gears turn and the fire roars while it sells.
    const R = this.w.refinery;
    this.leverT = Math.max(0, this.leverT - dt);
    R.leverArm.rotation.x = this.leverT > 0 ? 0.9 : -0.4;
    R.knobMat.emissive.setHex(this.pack.length && camp ? (Math.sin(t * 6) > 0 ? 0xa01010 : 0x400000) : 0x300000);
    const busy = this.selling.length > 0;
    for (const g of R.gears) g.rotation.x += dt * (busy ? 6 : 0.4);
    R.fireMat.color.setHSL(0.06, 1, busy ? 0.5 + Math.random() * 0.15 : 0.4 + Math.sin(t * 3) * 0.04);
    if (busy && (this.sellT -= dt) <= 0) this.sellNext();
    this.drawShop();
    // The elevator back up.
    const r = this.lift.update(dt, head, 8);
    if (r === 'leaving') this.h.hud.announce(['GOING UP...', 'Back to the hub'], 4, '#ffb060');
    if (r === 'arrived') this.h.spawnAt?.(this.w.C(2, 10));   // falling or respawning puts you in the camp now
    if (r === 'away') { this.h.onAway(); return null; }
    const P = progress.level, xp = levelFrom();
    return [`PACK ${this.worn ? `${this.pack.length}/${this.cap}` : 'OFF'}  \u00b7  ${PICKS[mineSave.tier('pick')].name}`, `LEVEL ${P}  \u00b7  ${xp}`, camp ? '#80ff60' : '#ffb060'];
  }

  drawShop(force = false) {
    const cn = this.h.coins?.() ?? 0, key = `${cn}|${UPGRADES.map((u) => mineSave.tier(u.id)).join()}`;
    if (!force && key === this.shopKey) return;
    this.shopKey = key;
    const S = this.w.shop, g = S.c.getContext('2d'), Wd = S.c.width;
    g.fillStyle = '#16100a'; g.fillRect(0, 0, Wd, S.c.height);
    g.strokeStyle = '#ffb060'; g.lineWidth = 10; g.strokeRect(5, 5, Wd - 10, S.c.height - 10);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffb060'; g.font = 'bold 56px sans-serif'; g.fillText('MINER\u2019S SHOP', 36, 56);
    g.textAlign = 'right'; g.fillStyle = '#ffd020'; g.fillText(`${cn} COINS`, Wd - 36, 56);
    UPGRADES.forEach((u, i) => {
      const x = 24 + i * 246, w = 232, t = mineSave.tier(u.id), cost = t < MAX_UP ? u.costs[t] : null, can = cost != null && cn >= cost;
      g.fillStyle = can ? '#1c3018' : '#221a12'; g.fillRect(x, 110, w, 460);
      g.strokeStyle = can ? '#60ff60' : '#5a4630'; g.lineWidth = 4; g.strokeRect(x, 110, w, 460);
      g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 30px sans-serif'; g.fillText(u.name, x + w / 2, 150);
      g.fillStyle = '#ffd020'; g.font = '34px sans-serif'; g.fillText('\u2605'.repeat(t) + '\u2606'.repeat(MAX_UP - t), x + w / 2, 200);
      g.fillStyle = '#c0b090'; g.font = '22px sans-serif'; g.fillText('NOW:', x + w / 2, 250);
      wrapText(g, u.text(t), w - 18).forEach((l, k) => g.fillText(l, x + w / 2, 280 + k * 28));
      if (cost != null) {
        g.fillStyle = '#80c080'; g.fillText('NEXT:', x + w / 2, 360);
        wrapText(g, u.text(t + 1), w - 18).forEach((l, k) => g.fillText(l, x + w / 2, 390 + k * 28));
        g.fillStyle = can ? '#ffd020' : '#ff8070'; g.font = 'bold 40px sans-serif'; g.fillText(`${cost} COINS`, x + w / 2, 480);
        g.fillStyle = can ? '#60ff60' : '#806a50'; g.font = 'bold 22px sans-serif'; g.fillText('\u25bc PRESS BUTTON', x + w / 2, 540);
      } else { g.fillStyle = '#ffd020'; g.font = 'bold 40px sans-serif'; g.fillText('MAXED', x + w / 2, 460); }
    });
    S.tex.needsUpdate = true;
    for (const b of S.buttons) { const t = mineSave.tier(b.up.id), can = t < MAX_UP && cn >= b.up.costs[t]; b.mat.color.setHex(can ? 0x20c040 : 0x505050); b.mat.emissive.setHex(can ? 0x0a4010 : 0x000000); }
  }
  drawBoard(force = false) {
    const lvl = progress.level, key = `${lvl}`;
    if (!force && key === this.boardKey) return;
    this.boardKey = key;
    const B = this.w.board, g = B.c.getContext('2d');
    g.fillStyle = '#120c08'; g.fillRect(0, 0, 512, 384);
    g.strokeStyle = '#ffb060'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 376);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffb060'; g.font = 'bold 40px sans-serif'; g.fillText('THE MINES', 256, 44);
    g.textAlign = 'left';
    MINES.forEach((m, k) => {
      const y = 112 + k * 70, here = m.open, can = lvl >= m.level;
      g.fillStyle = here ? '#80ff60' : can ? '#ffd020' : '#806a50'; g.font = 'bold 32px sans-serif'; g.fillText(`${here ? '\u25b6' : can ? '\u2713' : '\u{1F512}'} ${m.name}`, 28, y);
      g.textAlign = 'right'; g.font = '24px sans-serif'; g.fillText(here ? 'YOU ARE HERE' : can ? 'COMING SOON' : `LEVEL ${m.level}`, 484, y); g.textAlign = 'left';
    });
    B.tex.needsUpdate = true;
  }
  drawRefinery() {
    const S = this.w.refinery.sign, g = S.c.getContext('2d');
    g.clearRect(0, 0, 640, 160);
    g.fillStyle = 'rgba(20,10,4,0.9)'; g.fillRect(0, 0, 640, 160);
    g.strokeStyle = '#ff9030'; g.lineWidth = 8; g.strokeRect(4, 4, 632, 152);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff9030'; g.font = 'bold 72px sans-serif'; g.fillText('THE REFINERY', 320, 64);
    g.fillStyle = '#ffd8a0'; g.font = '26px sans-serif'; g.fillText(Object.values(ORES).map((o) => `${o.name} ${o.coins}c`).join('   \u00b7   '), 320, 126);
    S.tex.needsUpdate = true;
  }
}
function levelFrom() { const P = levelFromXp(progress.xp); return P.need ? `${P.into}/${P.need} XP` : 'MAX'; }
function wrapText(g, text, w) {
  const words = text.split(' '), out = []; let line = '';
  for (const wd of words) { const tr = line ? `${line} ${wd}` : wd; if (g.measureText(tr).width > w && line) { out.push(line); line = wd; } else line = tr; }
  if (line) out.push(line);
  return out.slice(0, 3);
}
