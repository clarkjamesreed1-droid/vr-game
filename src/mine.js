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
import { mergeGeometries, mergeVertices } from '../lib/three/BufferGeometryUtils.js';
import { buildMap, mineRock, mineFloor } from './map.js';
import { buildLift, Lift, blobShadow, rng, N4 } from './salvage.js';
import { progress, levelFromXp } from './progress.js';
import { makeEel, Eel, EEL } from './eel.js';


// The mines, deepest last. Only the Starter Mine is built so far.
export const MINES = [
  { id: 'starter', name: 'STARTER MINE', level: 1, open: true },
  { id: 'water', name: 'THE FLOODED CAVES', level: 20, open: true },   // build 125: through the water hole
  { id: 'lava', name: 'LAVA MINES', level: 50 },
  { id: 'deep', name: 'THE DEEP', level: 100 },
];

// What you can dig out. hp: hits with the starter pickaxe.
export const ORES = {
  copper: { name: 'COPPER', color: 0xd8783c, hp: 3, coins: 2, xp: 15, r: 0.13 },
  iron: { name: 'IRON', color: 0xc8c0b8, hp: 5, coins: 4, xp: 30, r: 0.14 },
  crystal: { name: 'CRYSTAL', color: 0x3aa0ff, hp: 7, coins: 9, xp: 70, r: 0.14, glow: true },
  // Build 125: only in the Flooded Caves (level 20+).
  pearl: { name: 'PEARL', color: 0xf4eee0, hp: 6, coins: 12, xp: 90, r: 0.12, glow: true, glowColor: 0xc8d8ff, shape: 'ball', wet: true },
  aqua: { name: 'AQUAMARINE', color: 0x30f0d8, hp: 8, coins: 18, xp: 130, r: 0.14, glow: true, glowColor: 0x10c0b0, wet: true },
  gold: { name: 'SUNKEN GOLD', color: 0xffc830, hp: 10, coins: 28, xp: 200, r: 0.14, wet: true },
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

// ---- The cave (build 98) ---------------------------------------------------
// The Starter Mine is a real cave now: a 1 m grid of open/solid cells carved
// into winding tunnels and big round chambers, five times the size it was.
// Build 125: three times bigger again, and a second cave the same size under
// it, THE FLOODED CAVES (full of water: you swim), through the water hole.
// The camp (by the elevator) and the tunnel out of it were dug by miners:
// straight walls, flat ceilings and timber. The rest is natural.
export const FW = 340, FH = 246;            // cells (1 m): 340 m x 246 m (3x the floor of build 98's 196 x 142)
const MID = 123;                            // the row the camp, doorway and tunnel sit on
export const MINE_ORIGIN = { x: 3600, z: 3600 };
export const WATER_ORIGIN = { x: 3600, z: 4400 };   // the Flooded Caves (a separate place: you're moved there)
export const OX = MINE_ORIGIN.x - FW / 2, OZ = MINE_ORIGIN.z - FH / 2;   // world x/z of cell (0, 0)'s corner
export const CAMP = { i0: 4, j0: MID - 10, i1: 24, j1: MID + 10 };   // camp cells (21 m x 21 m)
export const DOOR = { i0: 0, i1: 3, j0: MID - 1, j1: MID };     // the doorway to the elevator (2 m wide)
export const DUG = { i0: 25, i1: 52, j0: MID - 2, j1: MID + 2 };    // the timbered tunnel out of the camp
export const WATER_ENTRY = { x: 22, z: MID + 0.5 };   // Flooded Caves: the chamber under the water hole (cells)
export const WATER_LEVEL = 20;
export const REG = { natural: 0, camp: 1, dug: 2 };

// Value noise (smooth, repeatable).
function hash3(x, y, z) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t), u = s(xf), v = s(yf), w = s(zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const noise2 = (x, z) => noise3(x, 7.3, z);

export function caveField(seed = 7, wet = false) {
  const R = rng(seed), N = FW * FH;
  const org = wet ? WATER_ORIGIN : MINE_ORIGIN, ox = org.x - FW / 2, oz = org.z - FH / 2;
  const open = new Uint8Array(N), region = new Uint8Array(N);
  const id = (i, j) => j * FW + i, inb = (i, j) => i >= 1 && j >= 1 && i < FW - 1 && j < FH - 1;
  const stamp = (cx, cz, r) => {
    for (let j = Math.floor(cz - r - 1); j <= cz + r + 1; j++) for (let i = Math.floor(cx - r - 1); i <= cx + r + 1; i++) {
      if (inb(i, j) && region[id(i, j)] === REG.natural && (i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2 < r * r) open[id(i, j)] = 1;
    }
  };
  const rect = (a, v, o, pad = 0) => { for (let j = a.j0 - pad; j <= a.j1 + pad; j++) for (let i = a.i0 - pad; i <= a.i1 + pad; i++) if (i >= 0 && j >= 0 && i < FW && j < FH) { if (v != null) region[id(i, j)] = v; if (o && !pad) open[id(i, j)] = 1; } };
  // Dug parts first (their region keeps the natural carving out).
  if (!wet) { rect(DUG, REG.dug, false, 1); rect(DOOR, REG.dug, false, 1); rect(CAMP, REG.camp, false, 1);
    rect(CAMP, null, true); rect(DOOR, null, true); rect(DUG, null, true); }
  // Chambers: the first one where the dug tunnel comes out (Flooded Caves: under the water hole).
  const chambers = [wet ? { x: WATER_ENTRY.x, z: WATER_ENTRY.z, r: 11 } : { x: 63, z: MID + 0.5, r: 11 }];
  const x0 = wet ? 38 : 55;
  for (let tries = 0; tries < 12000 && chambers.length < 63; tries++) {
    const r = 7 + R() * 10, x = x0 + R() * (FW - x0 - 11), z = 9 + R() * (FH - 18);
    if (chambers.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 6)) continue;
    chambers.push({ x, z, r });
  }
  for (const c of chambers) {
    const k = R() * 100;
    for (let j = Math.floor(c.z - c.r * 1.5); j <= c.z + c.r * 1.5; j++) for (let i = Math.floor(c.x - c.r * 1.5); i <= c.x + c.r * 1.5; i++) {
      if (!inb(i, j) || region[id(i, j)] !== REG.natural) continue;
      const d = Math.hypot(i + 0.5 - c.x, j + 0.5 - c.z), a = Math.atan2(j - c.z, i - c.x);
      if (d < c.r * (0.72 + 0.55 * noise2(Math.cos(a) * 1.6 + k, Math.sin(a) * 1.6 + k))) open[id(i, j)] = 1;
    }
  }
  // Tunnels: a tree joining every chamber (nearest first), plus a few loops.
  const tunnel = (a, b) => {
    const L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
    const amp = 2 + R() * 6, ph = R() * 6, waves = 1 + Math.floor(R() * 2), k = R() * 100;
    for (let s = 0; s <= L; s += 0.7) {
      const t = s / L, off = Math.sin(t * Math.PI * waves + ph) * amp * Math.sin(t * Math.PI);
      stamp(a.x + (b.x - a.x) * t + nx * off, a.z + (b.z - a.z) * t + nz * off, 1.9 + noise2(s * 0.15 + k, k) * 1.8);
    }
  };
  const inTree = [chambers[0]], out = chambers.slice(1), links = [];
  while (out.length) {
    let best = null;
    for (const a of inTree) for (const b of out) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best.d) best = { a, b, d }; }
    links.push([best.a, best.b]); inTree.push(best.b); out.splice(out.indexOf(best.b), 1);
  }
  for (let k = 0; k < 15; k++) { const a = chambers[1 + Math.floor(R() * (chambers.length - 1))], b = chambers[1 + Math.floor(R() * (chambers.length - 1))]; if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 70) links.push([a, b]); }
  for (const [a, b] of links) tunnel(a, b);
  // The minecart line: from the end of the dug tunnel, through chambers, to the far station.
  const far = [...chambers].sort((a, b) => b.x - a.x)[0];
  const route = [chambers[0]];
  { let cur = chambers[0]; const seen = new Set([cur]);
    while (cur !== far) {   // walk the tree towards the far chamber
      const nb = links.filter(([a, b]) => a === cur || b === cur).map(([a, b]) => (a === cur ? b : a)).filter((c) => !seen.has(c));
      if (!nb.length) break;
      cur = nb.reduce((p, c) => (Math.hypot(c.x - far.x, c.z - far.z) < Math.hypot(p.x - far.x, p.z - far.z) ? c : p)); seen.add(cur); route.push(cur);
    } }
  const railPts = wet ? [] : [{ x: CAMP.i1 - 3 + 0.5, z: MID + 0.5 }, { x: DUG.i1 + 0.5, z: MID + 0.5 }, ...route.map((c) => ({ x: c.x, z: c.z }))];
  // Smooth it (Catmull-Rom) and carve a clear path along it.
  const rail = [];
  for (let k = 0; k < railPts.length - 1; k++) {
    const p0 = railPts[Math.max(0, k - 1)], p1 = railPts[k], p2 = railPts[k + 1], p3 = railPts[Math.min(railPts.length - 1, k + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / 0.5));
    for (let s = 0; s < n; s++) {
      const t = s / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      rail.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  if (railPts.length) rail.push(railPts[railPts.length - 1]);
  for (const p of rail) stamp(p.x, p.z, 2.4);
  // Smooth the natural walls (cellular automaton), then keep only what you can reach.
  for (let pass = 0; pass < 2; pass++) {
    const nx = open.slice();
    for (let j = 1; j < FH - 1; j++) for (let i = 1; i < FW - 1; i++) {
      if (region[id(i, j)] !== REG.natural) continue;
      let n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && open[id(i + di, j + dj)]) n++;
      if (open[id(i, j)] && n < 3) nx[id(i, j)] = 0; else if (!open[id(i, j)] && n >= 5) nx[id(i, j)] = 1;
    }
    open.set(nx);
  }
  for (const p of rail) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const i = Math.floor(p.x) + di, j = Math.floor(p.z) + dj; if (inb(i, j)) open[id(i, j)] = 1; }
  const pathDist = new Float32Array(N).fill(-1);   // walking distance from the camp
  { const q = [wet ? id(Math.floor(WATER_ENTRY.x), Math.floor(WATER_ENTRY.z)) : id(CAMP.i0 + 10, MID)]; pathDist[q[0]] = 0;
    for (let h = 0; h < q.length; h++) { const c = q[h], i = c % FW, j = (c - i) / FW;
      for (const [di, dj] of N4) { const n = id(i + di, j + dj); if (i + di >= 0 && j + dj >= 0 && i + di < FW && j + dj < FH && open[n] && pathDist[n] < 0) { pathDist[n] = pathDist[c] + 1; q.push(n); } } } }
  for (let k = 0; k < N; k++) if (open[k] && pathDist[k] < 0) open[k] = 0;
  // Signed distance to the rock (+ in the open, - in the rock), in metres (chamfer).
  const sd = new Float32Array(N);
  for (const inside of [1, 0]) {
    const d = new Float32Array(N).fill(1e9);
    for (let k = 0; k < N; k++) if ((open[k] === 1) !== (inside === 1)) d[k] = 0;
    const relax = (i, j, di, dj, w) => { const a = id(i, j), i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= FW || j2 >= FH) return; const b = id(i2, j2); if (d[b] + w < d[a]) d[a] = d[b] + w; };
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { relax(i, j, -1, 0, 1); relax(i, j, 0, -1, 1); relax(i, j, -1, -1, 1.414); relax(i, j, 1, -1, 1.414); }
    for (let j = FH - 1; j >= 0; j--) for (let i = FW - 1; i >= 0; i--) { relax(i, j, 1, 0, 1); relax(i, j, 0, 1, 1); relax(i, j, 1, 1, 1.414); relax(i, j, -1, 1, 1.414); }
    for (let k = 0; k < N; k++) if ((open[k] === 1) === (inside === 1)) sd[k] = inside ? d[k] - 0.5 : -(d[k] - 0.5);
  }
  // Build 125: the water hole (Starter Mine only), in the middle of a big chamber partway in.
  let pool = null;
  if (!wet) {
    const cands = chambers.slice(1).filter((c) => c.r >= 9).map((c) => ({ c, d: pathDist[id(Math.floor(c.x), Math.floor(c.z))] }))
      .filter((q) => q.d > 0 && sd[id(Math.floor(q.c.x), Math.floor(q.c.z))] >= 4.5 && !rail.some((p) => Math.hypot(p.x - q.c.x, p.z - q.c.z) < 6));
    cands.sort((a, b) => Math.abs(a.d - 110) - Math.abs(b.d - 110));
    if (cands.length) pool = { x: Math.floor(cands[0].c.x) + 0.5, z: Math.floor(cands[0].c.z) + 0.5, d: cands[0].d };
  }
  // Ore veins: on the natural rock, spread out; better ore the further in.
  const spots = [];
  for (let j = 1; j < FH - 1; j++) for (let i = 1; i < FW - 1; i++) {
    const k = id(i, j);
    if (!open[k] || region[k] !== REG.natural) continue;
    for (const [di, dj] of N4) if (!open[id(i + di, j + dj)]) spots.push({ i, j, dir: [di, dj] });
  }
  for (let k = spots.length - 1; k > 0; k--) { const m = Math.floor(R() * (k + 1)); [spots[k], spots[m]] = [spots[m], spots[k]]; }
  const veins = [];
  for (const s of spots) {
    if (veins.length >= (wet ? 600 : 690)) break;
    if (veins.some((v) => Math.abs(v.i - s.i) + Math.abs(v.j - s.j) < 5)) continue;
    if (rail.some((p) => Math.hypot(p.x - s.i - 0.5, p.z - s.j - 0.5) < 2.2)) continue;   // not over the rails
    const d = pathDist[id(s.i, s.j)], r = R();
    const type = wet ? (d < 80 ? (r < 0.75 ? 'pearl' : 'aqua') : d < 200 ? (r < 0.35 ? 'pearl' : r < 0.85 ? 'aqua' : 'gold') : (r < 0.15 ? 'pearl' : r < 0.6 ? 'aqua' : 'gold'))
      : d < 60 ? (r < 0.8 ? 'copper' : 'iron') : d < 140 ? (r < 0.3 ? 'copper' : r < 0.85 ? 'iron' : 'crystal') : (r < 0.1 ? 'copper' : r < 0.55 ? 'iron' : 'crystal');
    veins.push({ ...s, type, h: 0.6 + R() * (wet ? 2.4 : 1.2), d });   // underwater they're higher up the walls too: swim to them
  }
  return { open, region, sd, pathDist, chambers, rail, veins, id, pool, wet, ox, oz, fw: FW };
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
const oreMat = (O) => (oreMats[O.name] ||= new THREE.MeshLambertMaterial({ color: O.color, emissive: O.glowColor ?? (O.glow ? 0x1878ff : O.color), emissiveIntensity: O.glow ? 1.0 : 0.7, flatShading: true }));
export const oreGlowMats = {};   // the glow round each vein (pulses)
const chunkRock = new THREE.MeshLambertMaterial({ color: 0x5a3c28, flatShading: true });
// A loose piece of ore (what falls out of a vein): rock with metal or crystal in it.
export function oreChunk(type, seed = 1) {
  const O = ORES[type], R = rng(seed), g = new THREE.Group();
  const rock = new THREE.Mesh(lumpGeo(R, O.r), chunkRock); rock.scale.y = 0.8; rock.position.y = O.r * 0.8; g.add(rock);
  const bit = O.shape === 'ball' ? new THREE.SphereGeometry(O.r * 0.4, 10, 8) : O.glow ? new THREE.ConeGeometry(O.r * 0.28, O.r * 1.1, 5) : new THREE.OctahedronGeometry(O.r * 0.36);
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
const WALL_ROWS = 5;
// Wall height where the rock meets the ceiling, and the ceiling's height.
function regionAt(F, x, z) { const i = Math.min(FW - 1, Math.max(0, Math.floor(x - F.ox))), j = Math.min(FH - 1, Math.max(0, Math.floor(z - F.oz))); return F.region[F.id(i, j)]; }
const wallTop = (F, x, z) => { const r = regionAt(F, x, z); return r === REG.camp ? 6 : r === REG.dug ? 4.2 : 2.4 + noise3(x * 0.13, 3.1, z * 0.13) * 1.4; };
// Bumps in the rock (the same for the same spot, so walls and ceiling meet).
function bump(F, v) {
  const r = regionAt(F, v.x, v.z), A = r === REG.natural ? 0.32 : 0.05;
  const s = 0.35;
  v.x += (noise3(v.x * s, v.y * s, v.z * s) - 0.5) * 2 * A;
  v.z += (noise3(v.x * s + 41, v.y * s, v.z * s) - 0.5) * 2 * A;
  if (v.y > 0.01) v.y += (noise3(v.x * s, v.y * s + 17, v.z * s) - 0.5) * 2 * A * 1.6;
  return v;
}

// wet: build THE FLOODED CAVES (build 125) instead of the Starter Mine.
// The Starter Mine's camp (elevator, refinery, shop, backpack), the dug tunnel and the minecart.
function buildCamp({ root, F, put, box, R, light, bulb, bulbMat }) {
  // ---- The camp and the dug tunnel: timber, lamps ----
  const camp = { x0: OX + CAMP.i0, x1: OX + CAMP.i1 + 1, z0: OZ + CAMP.j0, z1: OZ + CAMP.j1 + 1 };
  const ccx = (camp.x0 + camp.x1) / 2, ccz = (camp.z0 + camp.z1) / 2;
  const beamGeo = new THREE.BoxGeometry(1, 1, 1);
  const lamps = [];
  for (let x = camp.x0 + 2; x < camp.x1 - 1; x += 4) {   // ceiling beams and posts along the north and south walls
    put('wood', beamGeo, 0x5a3e22, x, 5.75, ccz, 0, 0, 0, 0.3, 0.3, camp.z1 - camp.z0);
    for (const z of [camp.z0 + 0.15, camp.z1 - 0.15]) put('wood', beamGeo, 0x6a4a2a, x, 2.9, z, 0, 0, 0, 0.28, 5.8, 0.28);
  }
  const dx0 = OX + DUG.i0, dx1 = OX + DUG.i1 + 1, dz0 = OZ + DUG.j0, dz1 = OZ + DUG.j1 + 1;
  for (let x = dx0 + 1.5; x < dx1; x += 4) {
    for (const z of [dz0 + 0.14, dz1 - 0.14]) { put('wood', beamGeo, 0x6a4a2a, x, 2.05, z, 0, 0, 0, 0.24, 4.1, 0.24); box(x - 0.12, 0, z - 0.12, x + 0.12, 4.1, z + 0.12); }
    put('wood', beamGeo, 0x5a3e22, x, 4.05, (dz0 + dz1) / 2, 0, 0, 0, 0.26, 0.28, dz1 - dz0);
    lamps.push(new THREE.Vector3(x, 3.6, (dz0 + dz1) / 2));
  }
  for (const v of lamps) bulb(v);
  for (const [x, z] of [[camp.x0 + 3, camp.z0 + 3], [camp.x1 - 3, camp.z0 + 3], [camp.x0 + 3, camp.z1 - 3], [camp.x1 - 3, camp.z1 - 3]]) bulb(new THREE.Vector3(x, 5.2, z));
  light(new THREE.Vector3(ccx - 4, 5, ccz), 0xffb070, 9, 18); light(new THREE.Vector3(ccx + 5, 5, ccz), 0xffb070, 8, 18);

  // ---- The elevator (west), with pale light down the shaft ----
  const doorZ = OZ + (DOOR.j0 + DOOR.j1 + 1) / 2;
  const E = buildLift(root, { x: OX - 1, z: doorZ, dir: [-1, 0], awayY: 30, inText: 'ELEVATOR: STAND INSIDE TO GO UP', alcove: 0, shaftFrom: 4.2 });
  E.id = 'hub';
  {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.2, 4.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xc8d8e0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(OX + 1.5, 2.1, doorZ); root.add(beam);
    light(new THREE.Vector3(OX + 2, 3.8, doorZ), 0xc8e0ff, 3, 9);
  }
  // The board by the doorway: the mines and when they open.
  const boardC = document.createElement('canvas'); boardC.width = 512; boardC.height = 384;
  const boardTex = new THREE.CanvasTexture(boardC); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(camp.x0 + 0.04, 2.2, ccz - 4.5); board.rotation.y = Math.PI / 2; root.add(board);
  const campSign = signPlane('STARTER MINE  \u00b7  CAMP', '#ffb060', 3);
  campSign.position.set(camp.x0 + 0.04, 4.6, doorZ); campSign.rotation.y = Math.PI / 2; root.add(campSign);
  const tunnelSign = signPlane('THE CAVES \u25b6   (MINECART \u25b6)', '#ffb060', 2.4);
  tunnelSign.position.set(camp.x1 - 0.04, 4.9, OZ + MID + 0.5); tunnelSign.rotation.y = -Math.PI / 2; root.add(tunnelSign);

  // THE REFINERY (north wall).
  const rx = ccx, rz = camp.z0 + 0.9;
  const refinery = new THREE.Group();
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x3a3430, flatShading: true });
  const rustMat = new THREE.MeshLambertMaterial({ color: 0x6a3a22, flatShading: true });
  const add = (geo, mat, x, y, z, par = refinery) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  add(new THREE.BoxGeometry(3.2, 2.6, 1.6), ironMat, 0, 1.3, 0);
  add(new THREE.BoxGeometry(3.3, 0.15, 1.7), rustMat, 0, 2.65, 0);
  add(new THREE.BoxGeometry(3.3, 0.15, 1.7), rustMat, 0, 0.1, 0);
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff7020 });
  add(new THREE.PlaneGeometry(1.0, 0.5), fireMat, 0.8, 0.6, 0.81);
  for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.05, 0.5, 0.04), ironMat, 0.4 + k * 0.2, 0.6, 0.83);
  add(new THREE.CylinderGeometry(0.25, 0.3, 3.2, 10), rustMat, -1.1, 4.2, -0.3);
  const chute = add(new THREE.CylinderGeometry(0.42, 0.2, 0.45, 4, 1, true), new THREE.MeshLambertMaterial({ color: 0x8a7a6a, side: THREE.DoubleSide }), -0.6, 1.55, 0.95);
  chute.rotation.y = Math.PI / 4;
  add(new THREE.BoxGeometry(0.3, 0.6, 0.3), ironMat, -0.6, 1.1, 0.9);
  const hole = add(new THREE.CircleGeometry(0.2, 4), new THREE.MeshBasicMaterial({ color: 0x050302 }), -0.6, 1.36, 0.95); hole.rotation.x = -Math.PI / 2; hole.rotation.z = Math.PI / 4;
  const gears = [];
  for (const [x, y, r] of [[1.62, 1.8, 0.4], [1.62, 1.1, 0.28]]) { const gm = add(new THREE.CylinderGeometry(r, r, 0.08, 10), rustMat, x, y, 0.2); gm.rotation.z = Math.PI / 2; gears.push(gm); }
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

  // THE SHOP (south wall).
  const sx = ccx + 3, sz = camp.z1 - 0.3;
  const shopC = document.createElement('canvas'); shopC.width = 1024; shopC.height = 600;
  const shopTex = new THREE.CanvasTexture(shopC); shopTex.colorSpace = THREE.SRGBColorSpace;
  const shopPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.52), new THREE.MeshBasicMaterial({ map: shopTex }));
  shopPanel.position.set(sx, 2.05, camp.z1 - 0.04); shopPanel.rotation.y = Math.PI; root.add(shopPanel);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.6), new THREE.MeshLambertMaterial({ color: 0x5a3e26, flatShading: true }));
  counter.position.set(sx, 0.475, sz); root.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.05, 0.66), new THREE.MeshLambertMaterial({ color: 0xd0a040 })); counterTop.position.set(sx, 0.97, sz); root.add(counterTop);
  box(sx - 1.3, 0, sz - 0.3, sx + 1.3, 0.95, camp.z1);
  const shopButtons = UPGRADES.map((up, k) => {
    const mat = new THREE.MeshLambertMaterial({ color: 0x505050, emissive: 0x000000 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.05, 16), mat);
    b.position.set(sx + 0.975 - k * 0.65, 1.01, sz - 0.05); root.add(b);
    return { up, mesh: b, mat, pos: b.position.clone(), cool: 0 };
  });

  // The backpack on its hook (west wall, south of the doorway).
  const hook = new THREE.Vector3(camp.x0 + 0.12, 1.5, ccz + 4);
  { const h = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), new THREE.MeshLambertMaterial({ color: 0x2a2a2a })); h.position.set(hook.x - 0.04, hook.y + 0.14, hook.z); root.add(h); }
  const pack = new THREE.Group();
  { const m = (w, h, d, c, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); b.position.set(x, y, z); pack.add(b); };
    m(0.38, 0.5, 0.22, 0x6a4a2a, 0, 0, 0); m(0.32, 0.22, 0.06, 0x5a3c20, 0, -0.08, -0.14); m(0.39, 0.07, 0.23, 0x4a3018, 0, 0.22, 0);
    for (const x of [-0.11, 0.11]) m(0.045, 0.46, 0.03, 0x1a1410, x, 0, 0.12); }
  pack.rotation.y = Math.PI / 2; const packHome = hook.clone().add(new THREE.Vector3(0.14, -0.14, 0)); pack.position.copy(packHome); root.add(pack);
  const packSign = signPlane('BACKPACK: GRIP IT, PUT IT ON YOUR BACK', '#80ff60', 1.9);
  packSign.position.set(camp.x0 + 0.04, 2.2, hook.z); packSign.rotation.y = Math.PI / 2; root.add(packSign);
  const barrelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.9, 12), crateGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
  const clutter = (x, z) => {
    if (R() < 0.5) { put('wood', barrelGeo, R() < 0.5 ? 0x6a3a1a : 0x4a3a2a, x, 0.45, z); box(x - 0.32, 0, z - 0.32, x + 0.32, 0.9, z + 0.32); }
    else { put('wood', crateGeo, 0x8a6038, x, 0.4, z, 0, R(), 0); box(x - 0.5, 0, z - 0.5, x + 0.5, 0.8, z + 0.5); }
  };
  for (const [x, z] of [[camp.x0 + 1, camp.z0 + 1], [camp.x1 - 1, camp.z0 + 1], [camp.x1 - 1, camp.z1 - 1], [camp.x0 + 1, camp.z1 - 1], [camp.x0 + 2, camp.z0 + 1]]) clutter(x, z);

  // ---- The minecart line: rails from the camp, through the dug tunnel and the caves ----
  const railW = F.rail.map((pt) => new THREE.Vector3(OX + pt.x, 0, OZ + pt.z));
  const railLen = [0];
  for (let k = 1; k < railW.length; k++) railLen.push(railLen[k - 1] + railW[k].distanceTo(railW[k - 1]));
  for (let k = 0; k < railW.length - 1; k++) {
    const a = railW[k], b = railW[k + 1], L = a.distanceTo(b), yaw = Math.atan2(b.x - a.x, b.z - a.z), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const nx = Math.cos(yaw), nz = -Math.sin(yaw);
    for (const s of [-0.45, 0.45]) put('iron', beamGeo, 0x6a4a3a, mx + nx * s, 0.06, mz + nz * s, 0, yaw, 0, 0.06, 0.06, L + 0.02);
    if (k % 2 === 0) put('wood', beamGeo, 0x3a281a, mx, 0.025, mz, 0, yaw, 0, 1.25, 0.05, 0.18);
  }
  // A station at each end: a buffer, a lamp and a sign.
  const ends = [railW[0], railW[railW.length - 1]];
  ends.forEach((v, k) => {
    const nb = k ? railW[railW.length - 2] : railW[1], dir = new THREE.Vector3().subVectors(v, nb).normalize();
    const bp = v.clone().addScaledVector(dir, 0.9);
    put('wood', beamGeo, 0x8a2a1a, bp.x, 0.45, bp.z, 0, Math.atan2(dir.x, dir.z), 0, 1.3, 0.5, 0.3);
    box(bp.x - 0.45, 0, bp.z - 0.45, bp.x + 0.45, 0.7, bp.z + 0.45);
    if (k) { bulb(new THREE.Vector3(v.x, 3.2, v.z)); light(new THREE.Vector3(v.x, 3.2, v.z), 0xffb070, 4, 10);
      const sg = signPlane('FAR STATION: STAND IN THE CART TO GO BACK', '#ffb060', 2.4); sg.position.set(v.x, 2.6, v.z); sg.lookAt(nb.x, 2.6, nb.z); root.add(sg); }
  });
  // The cart itself.
  const cart = new THREE.Group();
  { const cm = new THREE.MeshLambertMaterial({ color: 0x5a3020, flatShading: true }), trim = new THREE.MeshLambertMaterial({ color: 0x2a2420 });
    for (const [w, h, d, x, y, z, m] of [[1.1, 0.08, 1.6, 0, 0.3, 0, cm], [0.06, 0.75, 1.6, 0.55, 0.68, 0, cm], [0.06, 0.75, 1.6, -0.55, 0.68, 0, cm], [1.1, 0.75, 0.06, 0, 0.68, 0.8, cm], [1.1, 0.75, 0.06, 0, 0.68, -0.8, cm], [1.16, 0.06, 1.66, 0, 1.06, 0, trim]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); cart.add(b); }
    for (const [x, z] of [[-0.45, -0.55], [0.45, -0.55], [-0.45, 0.55], [0.45, 0.55]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), trim); wh.rotation.z = Math.PI / 2; wh.position.set(x, 0.18, z); cart.add(wh); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), bulbMat); lamp.position.set(0, 1.0, 0.82); cart.add(lamp); }
  root.add(cart);
  const cartLight = light(new THREE.Vector3(), 0xffc080, 5, 12);
  let cartBoxes = [];
  return {
    camp, campSpawn: new THREE.Vector3(camp.x0 + 3, 0, doorZ), E,
    refinery: { chute: new THREE.Vector3(rx - 0.6, 1.5, rz + 0.95), lever: new THREE.Vector3(rx + 0.1, 1.68, rz + 0.95), leverArm, knobMat, fireMat, gears, sign: { c: refC, tex: refTex } },
    shop: { c: shopC, tex: shopTex, buttons: shopButtons }, pack: { mesh: pack, home: packHome, rot: pack.rotation.y },
    board: { c: boardC, tex: boardTex }, elevator: E,
    cart: { mesh: cart, light: cartLight, rail: railW, len: railLen, setBoxes: (b) => { cartBoxes = b; } },
    cartBoxes: () => cartBoxes,
  };

}

export function buildMine(scene, lighting, wet = false) {
  const F = caveField(wet ? 21 : 7, wet);
  const OX = F.ox, OZ = F.oz;
  // (A tiny grid map only for the lights and fog of the 'mine' style.)
  let tiny = null;
  if (!wet) { tiny = buildMap(scene, { name: 'mine-lights', style: 'mine', origin: { x: OX - 400, z: OZ }, cellSize: 1, wallHeight: 1, ledgeHeight: 0.5, crateHeight: 0.5, flicker: { every: [1e9, 1e9], len: [0, 0], dip: 1 }, layout: '###\n#.#\n###' }, lighting);
    tiny.root.visible = false; }
  const def = wet ? { name: 'The Flooded Caves', fog: [1, 16], fogColor: 0x0c3c4a } : { name: 'The Starter Mine', fog: [3, 22] };
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const isOpen = (i, j) => (i >= 0 && j >= 0 && i < FW && j < FH ? F.open[F.id(i, j)] === 1 : !wet && i < 0 && j >= DOOR.j0 && j <= DOOR.j1 && i >= -2);
  const sdAt = (i, j) => (i >= 0 && j >= 0 && i < FW && j < FH ? F.sd[F.id(i, j)] : isOpen(i, j) ? 0.5 : -1);
  const ceilAt = (i, j) => {   // ceiling height over a cell centre
    const x = OX + i + 0.5, z = OZ + j + 0.5, r = regionAt(F, x, z);
    if (r !== REG.natural) return wallTop(F, x, z);
    return wallTop(F, x, z) + Math.min(Math.max(0, sdAt(i, j)), 12) * 0.95 + noise3(x * 0.2, 9, z * 0.2) * 0.8;
  };
  // ---- Rock: walls and ceiling, by marching squares over the cell centres ----
  const chunks = {};
  const chunk = (x, z) => (chunks[`${Math.floor((x - OX) / 24)},${Math.floor((z - OZ) / 24)}`] ||= { pos: [], col: [] });
  const V = (x, y, z) => bump(F, new THREE.Vector3(x, y, z));
  const tri = (c, a, b, d, shadeA = 1, shadeB = 1, shadeD = 1) => {
    c.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
    for (const sh of [shadeA, shadeB, shadeD]) c.col.push(sh, sh, sh);
  };
  const tint = (x, z) => 0.75 + noise3(x * 0.07, 5, z * 0.07) * 0.5;
  for (let j = -1; j < FH; j++) for (let i = -2; i < FW; i++) {
    const cs = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    const v = cs.map(([a, b]) => sdAt(a, b));
    if (v.every((q) => q <= 0)) continue;
    const P = cs.map(([a, b]) => ({ x: OX + a + 0.5, z: OZ + b + 0.5 }));
    const poly = [], cross = [];
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      if (v[k] > 0) poly.push({ x: P[k].x, z: P[k].z, y: ceilAt(...cs[k]) });
      if ((v[k] > 0) !== (v[k2] > 0)) {
        const t = v[k] / (v[k] - v[k2]), x = P[k].x + (P[k2].x - P[k].x) * t, z = P[k].z + (P[k2].z - P[k].z) * t;
        const p = { x, z, y: wallTop(F, x, z) }; poly.push(p); cross.push(p);
      }
    }
    const cx = (P[0].x + P[2].x) / 2, cz = (P[0].z + P[2].z) / 2;
    const ch = chunk(cx, cz);
    // Ceiling (skip over the elevator's shaft).
    if (!(i < 0)) {   // (and over the water hole's chamber in the Flooded Caves: see the hole below)
      const vs = poly.map((p) => V(p.x, p.y, p.z));
      for (let k = 1; k < vs.length - 1; k++) {
        let a = vs[0], b = vs[k], d = vs[k + 1];
        const nY = (b.x - a.x) * (d.z - a.z) - (b.z - a.z) * (d.x - a.x);   // facing down?
        if (nY < 0) [b, d] = [d, b];
        const s = 0.55 * tint(cx, cz);
        tri(ch, a, b, d, s, s, s);
      }
    }
    // Walls.
    const pairs = cross.length === 2 ? [[0, 1]] : cross.length === 4 ? (v[0] > 0 ? [[0, 1], [2, 3]] : [[1, 2], [3, 0]]) : [];
    // Which way is open: towards the open corners.
    const inside = cs.map((c, k) => (v[k] > 0 ? P[k] : null)).filter(Boolean);
    const ix = inside.reduce((s, p) => s + p.x, 0) / inside.length, iz = inside.reduce((s, p) => s + p.z, 0) / inside.length;
    for (const [m, n] of pairs) {
      let p = cross[m], q = cross[n];
      const ax = q.x - p.x, az = q.z - p.z, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
      if (-az * (ix - mx) + ax * (iz - mz) < 0) [p, q] = [q, p];
      for (let r = 0; r < WALL_ROWS; r++) {
        const y0p = p.y * r / WALL_ROWS, y1p = p.y * (r + 1) / WALL_ROWS, y0q = q.y * r / WALL_ROWS, y1q = q.y * (r + 1) / WALL_ROWS;
        const a = V(p.x, y0p, p.z), b = V(q.x, y0q, q.z), c = V(q.x, y1q, q.z), d = V(p.x, y1p, p.z);
        const t = tint(mx, mz), s0 = t * (0.45 + 0.55 * Math.min(1, r / 1.5)), s1 = t * (0.45 + 0.55 * Math.min(1, (r + 1) / 1.5));
        tri(ch, a, b, c, s0, s0, s1); tri(ch, a, c, d, s0, s1, s1);
      }
    }
  }
  const rockTex = mineRock(); rockTex.repeat.set(1, 1);
  const rockMat = new THREE.MeshLambertMaterial({ map: rockTex, vertexColors: true, color: wet ? 0xb0d8e0 : 0xffffff });
  for (const c of Object.values(chunks)) {
    if (!c.pos.length) continue;
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
    g = mergeVertices(g, 0.02);
    g.computeVertexNormals();
    // Texture by world position (no stretching): walls by x+z and height, ceiling by x/z.
    const pa = g.attributes.position, nm = g.attributes.normal, uv = new Float32Array(pa.count * 2);
    for (let k = 0; k < pa.count; k++) { const up = Math.abs(nm.getY(k)) > 0.6; uv[k * 2] = (up ? pa.getX(k) : pa.getX(k) + pa.getZ(k)) * 0.3; uv[k * 2 + 1] = (up ? pa.getZ(k) : pa.getY(k)) * 0.3; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    root.add(new THREE.Mesh(g, rockMat));
  }
  // The floor.
  const floorTex = mineFloor(); floorTex.repeat.set(FW / 3, FH / 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW + 4, FH), new THREE.MeshLambertMaterial({ map: floorTex, color: wet ? 0x9ab8a8 : 0xffffff }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(OX + FW / 2 - 2, 0, OZ + FH / 2); root.add(floor);

  // ---- Collisions: rock next to open cells (tall boxes), the ceiling, the floor ----
  const boxes = [];
  const B = (x0, y0, z0, x1, y1, z1) => { const b = { min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) }; boxes.push(b); return b; };
  for (let j = 0; j < FH; j++) {
    let run = -1;
    for (let i = 0; i <= FW; i++) {
      let edge = false;
      if (i < FW && !isOpen(i, j)) for (let dj = -1; dj <= 1 && !edge; dj++) for (let di = -1; di <= 1; di++) if (isOpen(i + di, j + dj)) { edge = true; break; }
      if (edge && run < 0) run = i;
      if (!edge && run >= 0) { B(OX + run, -1, OZ + j, OX + i, 40, OZ + j + 1); run = -1; }
    }
  }
  for (let j = 0; j < FH; j++) {
    let run = -1, h0 = 0;
    for (let i = 0; i <= FW; i++) {
      const h = i < FW && isOpen(i, j) ? Math.floor((ceilAt(i, j) - 0.3) * 2) / 2 : null;
      if (run >= 0 && h !== h0) { B(OX + run, h0, OZ + j, OX + i, 40, OZ + j + 1); run = -1; }
      if (h != null && run < 0) { run = i; h0 = h; }
    }
  }
  B(OX - 3, -1, OZ, OX + FW, 0, OZ + FH);   // the floor
  const extra = [];   // furniture etc.
  const box = (x0, y0, z0, x1, y1, z1) => { const b = { min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) }; extra.push(b); return b; };

  // ---- Natural decoration: stalactites, stalagmites, boulders, rubble, crystals ----
  const R = rng(98), M = new Merger();
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const put = (kind, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { M.add(kind, geo, mat4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.set(sx, sy, sz)), color); };
  const ROCK = [0x6a4a34, 0x5a3e2a, 0x7a5a40, 0x4a3424, 0x86664a];
  const rc = () => ROCK[Math.floor(R() * ROCK.length)];
  const lumps = [0.5, 0.8, 1.2].map((r) => lumpGeo(R, r));
  const cone = new THREE.ConeGeometry(1, 1, 7);
  const nearRail = (x, z, r) => F.rail.some((pt) => Math.hypot(OX + pt.x - x, OZ + pt.z - z) < r) || (F.pool && Math.hypot(OX + F.pool.x - x, OZ + F.pool.z - z) < r + 3);
  const shardGeo = new THREE.ConeGeometry(0.06, 0.4, 5);
  const dustGlow = new THREE.MeshLambertMaterial({ color: 0x3a90ff, emissive: 0x1050ff, emissiveIntensity: 0.8, flatShading: true });
  const shards = [];
  const kelpGeo = (() => { const g = new THREE.PlaneGeometry(0.22, 1, 1, 6), pa = g.attributes.position; for (let k = 0; k < pa.count; k++) { const y = pa.getY(k); pa.setX(k, pa.getX(k) * (1 - (y + 0.5) * 0.6) + Math.sin(y * 7) * 0.12); pa.setZ(k, Math.cos(y * 5) * 0.08); } g.computeVertexNormals(); return g; })();
  const coralGeo = new THREE.ConeGeometry(0.5, 1, 6, 1, true), CORAL = [0xd04a60, 0xe08a40, 0x9a50c0, 0x40a0a0];
  for (let j = 1; j < FH - 1; j++) for (let i = 1; i < FW - 1; i++) {
    const k = F.id(i, j);
    if (!F.open[k] || F.region[k] !== REG.natural) continue;
    const x = OX + i + 0.5, z = OZ + j + 0.5, d = F.sd[k], H = ceilAt(i, j);
    // Stalactites hang from the ceiling (high enough not to hit your head).
    if (R() < 0.05 && H > 3.5) { const len = Math.min(H - 2.6, 0.5 + R() * 2.5), r = 0.1 + R() * 0.25; put('rock', cone, rc(), x + R() - 0.5, H - len / 2 + 0.2, z + R() - 0.5, Math.PI, R() * 3, 0, r, len, r); }
    // Stalagmites and boulders out in the chambers (solid).
    if (d > 3 && R() < 0.012 && !nearRail(x, z, 3)) {
      if (R() < 0.6) { const h = 0.6 + R() * 2.2, r = 0.2 + R() * 0.35; put('rock', cone, rc(), x, h / 2, z, 0, R() * 3, 0, r, h, r); box(x - r * 0.7, 0, z - r * 0.7, x + r * 0.7, h, z + r * 0.7); }
      else { const s = 0.6 + R() * 0.9; put('rock', lumps[2], rc(), x, s * 0.45, z, R(), R() * 3, 0, s, s * 0.75, s); box(x - s * 0.9, 0, z - s * 0.9, x + s * 0.9, s * 1.2, z + s * 0.9); }
    }
    // Rubble along the bottom of the walls.
    if (d < 1.2 && R() < 0.35 && !(F.pool && Math.hypot(OX + F.pool.x - x, OZ + F.pool.z - z) < 4)) put('rock', lumps[0], rc(), x + (R() - 0.5) * 0.8, 0.05, z + (R() - 0.5) * 0.8, R() * 3, R() * 3, 0, 0.2 + R() * 0.35, 0.18 + R() * 0.2, 0.2 + R() * 0.35);
    // Tiny glowing crystals deep in the cave (just pretty: you can't mine these).
    if (!wet && d < 1.2 && F.pathDist[k] > 90 && R() < 0.06) shards.push([x, z]);
    // Flooded Caves: kelp, coral and shells on the bottom.
    if (wet && d > 1 && R() < 0.03 && Math.hypot(i + 0.5 - WATER_ENTRY.x, j + 0.5 - WATER_ENTRY.z) > 3) {
      const n = 2 + Math.floor(R() * 4), hgt = Math.min(H - 0.8, 1.2 + R() * 3.2);
      for (let q = 0; q < n; q++) put('kelp', kelpGeo, R() < 0.5 ? 0x2a6a30 : 0x3a7a28, x + (R() - 0.5) * 0.8, hgt / 2, z + (R() - 0.5) * 0.8, (R() - 0.5) * 0.25, R() * 3, (R() - 0.5) * 0.25, 0.6 + R() * 0.6, hgt * (0.6 + R() * 0.4), 1);
    }
    if (wet && d < 2 && R() < 0.04) { const cc = CORAL[Math.floor(R() * CORAL.length)]; put('coral', coralGeo, cc, x + (R() - 0.5) * 0.6, 0.1, z + (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, R() * 3, (R() - 0.5) * 0.6, 0.3 + R() * 0.4, 0.4 + R() * 0.6, 0.3 + R() * 0.4); }
  }
  for (const [x, z] of shards) for (let n = 0; n < 4; n++) { const m = new THREE.Mesh(shardGeo, dustGlow); m.position.set(x + (R() - 0.5) * 0.5, 0.15, z + (R() - 0.5) * 0.5); m.rotation.set((R() - 0.5) * 0.9, R() * 3, (R() - 0.5) * 0.9); m.scale.setScalar(0.6 + R()); m.matrixAutoUpdate = false; m.updateMatrix(); M.add('glow', shardGeo, m.matrix, 0xffffff); }
  // Puddles.
  if (!wet) {
  const puddleMat = new THREE.MeshPhongMaterial({ color: 0x140c08, specular: 0xa07050, shininess: 90, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -1 });
  for (let k = 0; k < 90; k++) {
    const i = Math.floor(R() * FW), j = Math.floor(R() * FH);
    if (!isOpen(i, j) || F.sd[F.id(i, j)] < 1.5) continue;
    const pd = new THREE.Mesh(new THREE.CircleGeometry(0.4 + R() * 0.9, 14), puddleMat);
    pd.rotation.x = -Math.PI / 2; pd.scale.set(1, 0.5 + R() * 0.8, 1); pd.position.set(OX + i + 0.5, 0.008, OZ + j + 0.5); root.add(pd);
  }
  }

  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc070 });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,110,0.9)'); gr.addColorStop(0.35, 'rgba(255,150,60,0.35)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const bulb = (v) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulbMat); b.position.copy(v); root.add(b);
    const s = new THREE.Sprite(glowMat); s.scale.setScalar(0.9); s.position.copy(v); root.add(s);
  };
  const realLights = [];
  const light = (v, color, power, dist) => { const l = new THREE.PointLight(color, power, dist, 1.6); l.position.copy(v); root.add(l); realLights.push(l); return l; };
  const dry = wet ? null : buildCamp({ root, F, put, box, R, light, bulb, bulbMat });

  // ---- Ore veins ----
  const veinRock = new THREE.MeshLambertMaterial({ color: 0x4a2c1a, flatShading: true });
  const whiteGlow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const veins = F.veins.map((v, i) => {
    const O = ORES[v.type], Rv = rng(500 + i);
    const out = new THREE.Vector3(-v.dir[0], 0, -v.dir[1]);
    const fx = OX + v.i + 0.5 + v.dir[0] * 0.5, fz = OZ + v.j + 0.5 + v.dir[1] * 0.5;
    const face = new THREE.Vector3(fx, Math.min(v.h, wallTop(F, fx, fz) - 0.35), fz);
    // The rock lump is part of the wall (merged); the ore bits and the glow come and go.
    const look = new THREE.Matrix4().lookAt(face, face.clone().sub(out), new THREE.Vector3(0, 1, 0));   // (local +z points out of the rock: build 125 fix, the ore used to point into the wall)
    const rq = new THREE.Quaternion().setFromRotationMatrix(look);
    M.add('vein', lumpGeo(Rv, 0.5), mat4.compose(face.clone().addScaledVector(out, -0.05), rq, sc.set(1, 1.1, 0.5)), 0xffffff);
    const g = new THREE.Group();
    const bitGeo = O.shape === 'ball' ? new THREE.SphereGeometry(0.07, 10, 8) : O.glow ? new THREE.ConeGeometry(0.06, 0.32, 5) : new THREE.OctahedronGeometry(0.08);
    const parts = [];
    for (let k = 0; k < (O.glow ? 7 : 9); k++) {
      const d = new THREE.Vector3((Rv() - 0.5) * 1.6, (Rv() - 0.5) * 1.6, 0.8 + Rv() * 0.3).normalize();
      const m = new THREE.Object3D(); m.position.set(d.x * 0.42, d.y * 0.46, d.z * 0.26);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); m.scale.setScalar(O.shape === 'ball' ? 0.7 + Rv() * 0.8 : O.glow ? 1.3 : 1.0 + Rv() * 0.7); m.updateMatrix();
      const bg = bitGeo.clone().applyMatrix4(m.matrix); parts.push(bg.index ? bg.toNonIndexed() : bg);
    }
    g.add(new THREE.Mesh(mergeGeometries(parts), oreMat(O)));
    const gm = oreGlowMats[v.type] ||= new THREE.SpriteMaterial({ map: whiteGlow, color: O.glowColor ?? (O.glow ? 0x50b8ff : O.color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: O.glow ? 1 : 0.55 });
    const s = new THREE.Sprite(gm); s.scale.setScalar(O.glow ? 2.2 : 1.1); s.position.z = 0.25; g.add(s);
    g.position.copy(face).addScaledVector(out, -0.05); g.quaternion.copy(rq);
    root.add(g);
    return { i, type: v.type, O, group: g, center: face.clone().addScaledVector(out, 0.2), out, hp: O.hp, broken: false, respawnIn: 0, shake: 0, d: v.d };
  });
  { const lit = [];   // a few crystal veins light up the rock round them
    for (const v of veins) if (v.O.glow && lit.length < (wet ? 9 : 5) && lit.every((q) => q.distanceTo(v.center) > 20)) { lit.push(v.center); v.light = light(v.center.clone().addScaledVector(v.out, 0.6), v.O.glowColor ?? 0x40a8ff, 3, 9); } }

  // ---- Build 125: the water hole (Starter Mine) / the way back up (Flooded Caves) ----
  let pool = null, entry = null;
  const waterBlue = new THREE.MeshPhongMaterial({ color: 0x0a4a5a, emissive: 0x06303e, specular: 0x90d0ff, shininess: 120, polygonOffset: true, polygonOffsetFactor: -2 });
  const sign2 = (text, color, w, x, y, z, ry) => { for (const k of [0, Math.PI]) { const sg = signPlane(text, color, w); sg.position.set(x, y, z); sg.rotation.y = ry + k; sg.translateZ(0.01); root.add(sg); } };
  if (F.pool) {
    const px = OX + F.pool.x, pz = OZ + F.pool.z, PR = 2.1;
    const water = new THREE.Mesh(new THREE.CircleGeometry(PR, 40), waterBlue); water.rotation.x = -Math.PI / 2; water.position.set(px, 0.012, pz); root.add(water);
    const deep = new THREE.Mesh(new THREE.CircleGeometry(PR * 0.62, 32), new THREE.MeshBasicMaterial({ color: 0x01161c, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    deep.rotation.x = -Math.PI / 2; deep.position.set(px, 0.014, pz); root.add(deep);
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2 + R() * 0.2, rr = PR + 0.15 + R() * 0.25, s2 = 0.25 + R() * 0.3; put('rock', lumps[0], rc(), px + Math.cos(a) * rr, s2 * 0.25, pz + Math.sin(a) * rr, R() * 3, R() * 3, 0, s2, s2 * 0.6, s2); }
    // The grate (shut until you're level 20).
    const grate = new THREE.Group(), ironM = new THREE.MeshLambertMaterial({ color: 0x8a6a4a, emissive: 0x1a1008, flatShading: true });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.07, 6, 32), ironM); ring.rotation.x = Math.PI / 2; grate.add(ring);
    for (let k = -4; k <= 4; k++) { const off = k * PR / 4.6, L = 2 * Math.sqrt(Math.max(0, PR * PR - off * off));
      for (const ax of [0, 1]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(ax ? 0.07 : L, 0.07, ax ? L : 0.07), ironM); bar.position.set(ax ? off : 0, ax ? 0.04 : 0, ax ? 0 : off); grate.add(bar); } }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.14), new THREE.MeshLambertMaterial({ color: 0x8a6a20 })); lock.position.set(0, 0.17, PR); grate.add(lock);
    grate.position.set(px, 0.06, pz); root.add(grate);
    const pl = light(new THREE.Vector3(px, 1.2, pz), 0x40c8ff, 4, 10);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.4, 8), new THREE.MeshLambertMaterial({ color: 0x5a3e22 })); post.position.set(px - PR - 1, 1.2, pz); root.add(post);
    sign2(`THE FLOODED CAVES  \u00b7  LEVEL ${WATER_LEVEL}+`, '#60e0ff', 2.2, px - PR - 1, 2.25, pz, Math.PI / 2);
    sign2('JUMP IN TO DIVE DOWN', '#60e0ff', 1.6, px - PR - 1, 1.85, pz, Math.PI / 2);
    pool = { pos: new THREE.Vector3(px, 0, pz), r: PR, grate, water, waterMat: waterBlue, light: pl };
  }
  if (wet) {
    const ex = OX + WATER_ENTRY.x, ez = OZ + WATER_ENTRY.z, top = ceilAt(Math.floor(WATER_ENTRY.x), Math.floor(WATER_ENTRY.z));
    const holeMat = new THREE.MeshBasicMaterial({ color: 0xc8f0ff, fog: false });
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), holeMat); hole.rotation.x = Math.PI / 2; hole.position.set(ex, top - 0.25, ez); root.add(hole);
    const fade = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
    for (let k = 0; k < 5; k++) {   // soft shafts of light coming down through the hole
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.1 + k * 0.25, top), new THREE.MeshBasicMaterial({ color: 0x9ae0ff, alphaMap: fade, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      sh.position.set(ex + Math.cos(k * 1.3) * 0.5, top / 2, ez + Math.sin(k * 1.3) * 0.5); sh.rotation.y = k * Math.PI / 5; sh.rotation.z = (k - 2) * 0.05; root.add(sh);
    }
    root.add(new THREE.HemisphereLight(0x6ab8c8, 0x183840, 2.4), new THREE.AmbientLight(0x3a7080, 1.2));   // dim blue-green light everywhere (only down here)
    light(new THREE.Vector3(ex, top - 1.5, ez), 0x9ad8ff, 8, 24); light(new THREE.Vector3(ex, 2, ez), 0x60b0d0, 3, 12);
    const ropeM = new THREE.MeshLambertMaterial({ color: 0x8a6a3a });
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, top, 6), ropeM); rope.position.set(ex + 0.6, top / 2, ez); root.add(rope);
    for (let y = 1; y < top - 0.5; y += 1.2) { const kn = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), ropeM); kn.position.set(ex + 0.6, y, ez); root.add(kn); }
    sign2('SWIM UP INTO THE LIGHT TO CLIMB OUT', '#9ae0ff', 2.2, ex + 0.6, 1.6, ez + 0.08, 0);
    // The old miners' things, flooded long ago.
    const crateG = new THREE.BoxGeometry(0.8, 0.8, 0.8), barrelG = new THREE.CylinderGeometry(0.32, 0.32, 0.9, 12);
    for (const [dx, dz, b] of [[-5, 3, 0], [-4.2, 3.6, 1], [4, -5, 0], [6, 4, 1], [-3, -6, 1]]) { const x = ex + dx, z = ez + dz; if (b) { put('wood', barrelG, 0x3a3a2a, x, 0.3, z, Math.PI / 2 - 0.2, R() * 3, 0); box(x - 0.45, 0, z - 0.45, x + 0.45, 0.6, z + 0.45); } else { put('wood', crateG, 0x4a4a32, x, 0.38, z, 0.1, R(), 0.08); box(x - 0.45, 0, z - 0.45, x + 0.45, 0.8, z + 0.45); } }
    entry = { pos: new THREE.Vector3(ex, 0, ez), top, holeMat };
  }

  M.build(root, {
    rock: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    vein: veinRock,
    wood: new THREE.MeshLambertMaterial({ vertexColors: true }),
    iron: new THREE.MeshLambertMaterial({ vertexColors: true }),
    glow: dustGlow,
    kelp: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    coral: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x200a10 }),
  });

  // Collisions near a point (a grid of 8 m buckets), so the player only checks what's close.
  const BK = 8, buckets = new Map();
  for (const b of [...boxes, ...extra]) {
    for (let bz = Math.floor((b.min.z - OZ) / BK); bz <= Math.floor((b.max.z - OZ) / BK); bz++) for (let bx = Math.floor((b.min.x - OX) / BK); bx <= Math.floor((b.max.x - OX) / BK); bx++) {
      const k = `${bx},${bz}`; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(b);
    }
  }
  const near = new Map();
  const nearBoxes = (pos) => {
    const bx = Math.floor((pos.x - OX) / BK), bz = Math.floor((pos.z - OZ) / BK), key = `${bx},${bz}`;
    if (!near.has(key)) { const s = new Set(); for (let z = bz - 1; z <= bz + 1; z++) for (let x = bx - 1; x <= bx + 1; x++) for (const b of buckets.get(`${x},${z}`) || []) s.add(b); near.set(key, [...s]); }
    return near.get(key);
  };
  // Pieces of cave you can't see (past the fog) aren't drawn: the Quest has less to do.
  const cullables = [];
  for (const m of root.children) if (m.isMesh && m.geometry.attributes.position.count > 60) { m.geometry.computeBoundingSphere(); const bs = m.geometry.boundingSphere; if (bs.radius < 60) cullables.push({ m, c: bs.center.clone().applyMatrix4(m.matrixWorld), r: bs.radius }); }
  const home = dry ? dry.campSpawn : entry.pos;
  const colliders = (pos = home) => (dry ? [...nearBoxes(pos), ...dry.E.boxes(), ...dry.cartBoxes()] : nearBoxes(pos));
  return { ...(dry || {}), def, map: tiny, root, F, veins, realLights, ceilAt, isOpen, colliders, pool, entry, wet, cullables };
}

// ---- THE CRAWLER (build 98): the monster that lives in the caves -------------
// It's blind. It hears you: pickaxe hits carry far, running carries a bit,
// and it feels you when you're close. It never comes into the camp.
// Caught: you drop half the ore in your backpack and wake up in the camp.
const CRAWL = { wander: 1.3, search: 2.1, hunt: 3.1, feel: 7, hearRun: 15, hearHit: 24, catch: 1.0 };
export function makeCrawler() {
  const root = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: 0x8a8270, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3a3428, flatShading: true });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xc8ff60 });
  const body = new THREE.Group(); body.position.y = 0.9; root.add(body);
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), skin); torso.scale.set(0.75, 0.6, 1.5); body.add(torso);
  for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 5), dark); sp.position.set(0, 0.3, -0.5 + k * 0.2); sp.rotation.x = -0.4; body.add(sp); }   // spine ridges
  const neck = new THREE.Group(); neck.position.set(0, 0.1, 0.7); body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), skin); head.scale.set(0.9, 0.75, 1.3); head.position.set(0, -0.05, 0.3); neck.add(head);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.35), dark); jaw.position.set(0, -0.22, 0.38); neck.add(jaw);
  for (let k = 0; k < 6; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 4), new THREE.MeshLambertMaterial({ color: 0xe0dcc8 })); t.position.set(-0.12 + k * 0.048, -0.17, 0.52); t.rotation.x = Math.PI; neck.add(t); }
  // Six tiny glowing eyes (useless: it's blind, but you'll see them in the dark).
  for (const [x, y] of [[-0.09, 0.05], [0.09, 0.05], [-0.15, 0], [0.15, 0], [-0.05, 0.1], [0.05, 0.1]]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), eyeMat); e.position.set(x, y, 0.62); neck.add(e); }
  const eyeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xa0ff40, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
  eyeGlow.scale.setScalar(0.35); eyeGlow.position.set(0, 0.05, 0.62); neck.add(eyeGlow);
  // Four long legs (two joints each).
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.3, 0, sz * 0.45); body.add(hip);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.8, 6), skin); up.position.y = 0.4; hip.add(up);
    const knee = new THREE.Group(); knee.position.y = 0.8; hip.add(knee);
    const low = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 1.1, 6), skin); low.position.y = -0.55; knee.add(low);
    for (let c = -1; c <= 1; c++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.18, 4), dark); cl.position.set(c * 0.04, -1.12, 0.04); cl.rotation.x = Math.PI * 0.85; knee.add(cl); }
    hip.rotation.z = sx * 0.9; knee.rotation.z = -sx * 2.1;
    legs.push({ hip, knee, sx, sz });
  }
  return { root, body, neck, jaw, legs, eyeGlow };
}
class Crawler {
  constructor(F, model) {
    this.F = F; this.m = model;
    this.pos = new THREE.Vector3(); this.heading = 0;
    this.mode = 'wander'; this.target = null; this.path = []; this.repath = 0; this.stun = 0; this.walk = 0; this.growl = 3; this.click = 1;
    this.prev = new Int32Array(FW * FH); this.queue = new Int32Array(FW * FH);
  }
  // Where it may go: open cells outside the camp (and not in the doorway).
  ok(i, j) { if (i < 0 || j < 0 || i >= FW || j >= FH) return false; const k = this.F.id(i, j); return this.F.open[k] === 1 && this.F.region[k] !== REG.camp && !(i <= DOOR.i1 + 1 && j >= DOOR.j0 - 1 && j <= DOOR.j1 + 1); }
  cell(p) { return [Math.floor(p.x - OX), Math.floor(p.z - OZ)]; }
  spawnFar(from) {
    const F = this.F;
    for (let t = 0; t < 400; t++) {
      const i = Math.floor(Math.random() * FW), j = Math.floor(Math.random() * FH);
      if (!this.ok(i, j) || F.sd[F.id(i, j)] < 1.5) continue;
      const x = OX + i + 0.5, z = OZ + j + 0.5;
      if (from && Math.hypot(x - from.x, z - from.z) < 45) continue;
      this.pos.set(x, 0, z); this.path = []; this.mode = 'wander'; this.target = null; return;
    }
  }
  // Breadth-first path on the 1 m grid (cut off after `cap` cells).
  findPath(to, cap = 20000) {
    const [si, sj] = this.cell(this.pos), [ti, tj] = this.cell(to);
    if (!this.ok(ti, tj) || !this.ok(si, sj)) return [];
    const prev = this.prev, q = this.queue; prev.fill(-1);
    const s = this.F.id(si, sj), goal = this.F.id(ti, tj);
    let h = 0, n = 0; q[n++] = s; prev[s] = s;
    while (h < n && n < cap) {
      const c = q[h++]; if (c === goal) break;
      const i = c % FW, j = (c - i) / FW;
      for (const [di, dj] of N4) { const i2 = i + di, j2 = j + dj; if (!this.ok(i2, j2)) continue; const k = this.F.id(i2, j2); if (prev[k] < 0) { prev[k] = c; q[n++] = k; } }
    }
    if (prev[goal] < 0) return [];
    const out = []; for (let c = goal; c !== s; c = prev[c]) { const i = c % FW; out.push(new THREE.Vector3(OX + i + 0.5, 0, OZ + (c - i) / FW + 0.5)); }
    out.reverse();
    // Skip straight stretches (smoother walking).
    return out.filter((_, k) => k % 2 === 1 || k === out.length - 1);
  }
  hear(p, radius, loud) {
    if (this.stun > 0 || this.mode === 'hunt') return;
    if (this.pos.distanceTo(p) > radius) return;
    this.mode = 'search'; this.target = p.clone(); this.path = this.findPath(p); this.searchT = loud ? 12 : 7;
  }
  update(dt, head, playerSpeed, safe) {
    if (this.stun > 0) { this.stun -= dt; this.animate(dt, 0); return null; }
    const feet = new THREE.Vector3(head.x, 0, head.z), d = this.pos.distanceTo(feet);
    // It feels you when you're close (unless you're in the camp), and hears you run.
    if (!safe && (d < CRAWL.feel || (playerSpeed > 2.2 && d < CRAWL.hearRun))) { if (this.mode !== 'hunt') { this.mode = 'hunt'; this.repath = 0; this.growl = 0; } }
    if (this.mode === 'hunt' && (safe || d > CRAWL.hearRun + 6)) { this.mode = 'search'; this.target = feet.clone(); this.searchT = 6; this.path = this.findPath(feet); }
    let speed = CRAWL.wander;
    if (this.mode === 'hunt') {
      speed = CRAWL.hunt;
      if ((this.repath -= dt) <= 0) { this.repath = 0.5; this.path = this.findPath(feet); }
      if (d < CRAWL.catch && head.y < 2.6) return 'caught';
    } else if (this.mode === 'search') {
      speed = CRAWL.search;
      if ((this.searchT -= dt) <= 0 || !this.path.length) { this.mode = 'wander'; this.path = []; }
    } else if (!this.path.length) {
      // Wander: somewhere 15-40 m away.
      for (let t = 0; t < 20 && !this.path.length; t++) {
        const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 25, p = this.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
        const [i, j] = this.cell(p); if (this.ok(i, j)) this.path = this.findPath(p, 6000);
      }
    }
    // Walk the path.
    let moved = 0;
    if (this.path.length) {
      const goal = this.path[0], dx = goal.x - this.pos.x, dz = goal.z - this.pos.z, L = Math.hypot(dx, dz);
      if (L < 0.3) this.path.shift();
      else {
        const step = Math.min(L, speed * dt);
        this.pos.x += dx / L * step; this.pos.z += dz / L * step; moved = step / dt;
        let dh = Math.atan2(dx, dz) - this.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        this.heading += dh * Math.min(1, dt * 6);
      }
    } else if (this.mode === 'hunt' && d > CRAWL.catch * 0.8) {   // right next to you (off the grid path)
      const dx = feet.x - this.pos.x, dz = feet.z - this.pos.z, L = Math.hypot(dx, dz);
      this.pos.x += dx / L * speed * dt; this.pos.z += dz / L * speed * dt; moved = speed; this.heading = Math.atan2(dx, dz);
    }
    this.animate(dt, moved);
    return d;
  }
  animate(dt, speed) {
    const M = this.m;
    this.walk += dt * (1.5 + speed * 2.2);
    M.root.position.copy(this.pos); M.root.rotation.y = this.heading;
    M.body.position.y = 0.85 + Math.sin(this.walk * 2) * 0.04 * Math.min(1, speed);
    M.legs.forEach((L, k) => { const ph = this.walk + (k === 0 || k === 3 ? 0 : Math.PI); L.hip.rotation.x = Math.sin(ph) * 0.5 * Math.min(1, speed); L.knee.rotation.x = Math.max(0, Math.cos(ph)) * 0.4 * Math.min(1, speed); });
    M.neck.rotation.y = Math.sin(this.walk * 0.7) * 0.4;   // it sniffs side to side
    M.jaw.rotation.x = this.mode === 'hunt' ? 0.4 + Math.sin(this.walk * 3) * 0.2 : 0.05;
    M.eyeGlow.material.opacity = this.mode === 'hunt' ? 0.9 : 0.45;
  }
}

// ---- Playing it ----------------------------------------------------------------
// host: { sound, hud, pulseBoth(s, ms), teleport(pos), moveBy(dy), onAway(),
//         coins(), spendCoins(n), earnCoins(n, why), onLevelUp(ups), send(msg) }
const SWING = 2.2;   // m/s: how fast the pickaxe head must move to hit
export class Mine {
  // wet: the Flooded Caves (build 125), reached through the water hole.
  constructor(world, host, wet = null) {
    this.w = world; this.h = host; this.wet = wet; this.inWater = false; this.poolT = 0; this.poolMsg = 0; this.wGrace = 0;
    this.bubbles = [];
    if (wet) {
      const em = makeEel(); wet.root.add(em.root);
      this.eel = new Eel(wet.F, em, wet.ceilAt, wet.entry.pos);
      // Bits floating in the water all round you.
      const n = 500, pos = new Float32Array(n * 3);
      for (let k = 0; k < n * 3; k++) pos[k] = (Math.random() - 0.5) * 16;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9ac8c0, size: 0.03, transparent: true, opacity: 0.7, depthWrite: false }));
      this.snow.frustumCulled = false; wet.root.add(this.snow);
      this.bubbleGeo = new THREE.SphereGeometry(1, 8, 6);
      this.bubbleMat = new THREE.MeshPhongMaterial({ color: 0xc8f0ff, emissive: 0x204050, specular: 0xffffff, shininess: 100, transparent: true, opacity: 0.45, depthWrite: false });
    }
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
    // Build 98: the cave's monster, and the minecart.
    const cm = makeCrawler(); world.root.add(cm.root);
    this.crawler = new Crawler(world.F, cm); this.grace = 0; this.lastHead = null; this.pSpeed = 0;
    this.cart = { s: 1.2, moving: false, inT: 0, armed: true, v: 0, to: 1.2, rider: false };
    this.placeCart();
    this.drawBoard(); this.drawRefinery();
  }
  get cap() { return packSize(mineSave.tier('pack')); }
  get W() { return this.inWater ? this.wet : this.w; }   // the cave you're in
  colliders(head) { return this.W.colliders(head); }
  inCamp(p) { const c = this.w.camp; return p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1; }
  enter(fall = false) {   // build 154: fall = you dropped down the dark shaft from the hub (you land in the camp)
    this.active = true;
    if (this.inWater) this.h.setWater?.(false);
    this.inWater = false;
    this.w.root.visible = true;
    if (this.wet) { this.wet.root.visible = false; for (const v of this.wet.veins) this.restore(v); this.eel.spawnFar(this.wet.entry.pos); }
    this.pack = []; this.worn = false; this.held = [null, null]; this.selling = [];
    this.hangPack();
    for (const c of this.chunks) this.w.root.remove(c.mesh);
    this.chunks = [];
    for (const v of this.w.veins) this.restore(v);
    this.crawler.spawnFar(this.w.campSpawn); this.crawler.stun = 0; this.grace = 0;
    Object.assign(this.cart, { s: 1.2, moving: false, inT: 0, armed: true, v: 0, rider: false }); this.placeCart();
    this.lift.reset(true);
    const E = this.w.elevator;
    if (fall) { this.lift.reset(true); this.h.teleport(this.w.campSpawn.clone().add(new THREE.Vector3(0, 2.5, 0))); }
    else { this.lift.arrive(8); this.h.teleport(new THREE.Vector3(E.x, E.awayY, E.z)); }
    this.drawShop(true); this.drawBoard(true);
    this.h.hud.announce(['THE STARTER MINE', 'Put on the backpack, swing your pickaxe at the ore, sell it at THE REFINERY', 'Something lives in the caves. It hears your pickaxe.'], 8, '#ffb060');
  }
  leave() {
    if (this.inWater) this.h.setWater?.(false);
    this.inWater = false;
    this.active = false; this.w.root.visible = false;
    if (this.wet) this.wet.root.visible = false;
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
    if (this.inWater) this.eel.hear(v.center, EEL.hearHit);   // the Eel hears it too
    else this.crawler.hear(v.center, CRAWL.hearHit, true);   // the Crawler hears every hit
    this.h.sound.beep(180 + Math.random() * 120, 0.06, 0.18, 'square'); this.h.pulseBoth(0.5, 50);
    this.spray(v.center, v.O.color, 5);
    if (v.hp > 0) return;
    this.breakVein(v, true);
    this.h.send?.({ t: 'mn', i: v.i, w: this.inWater ? 1 : undefined });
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
  onNet(m) {
    const W = m.w ? this.wet : this.w, v = W?.veins[m.i];
    if (!v || v.broken) return;
    if (W === this.W) this.breakVein(v, false);
    else { v.broken = true; v.group.visible = false; v.respawnIn = 45 + Math.random() * 30; if (v.light) v.light.visible = false; }   // (in the other cave)
  }
  dropChunk(type, at) {
    const mesh = oreChunk(type, Math.floor(Math.random() * 1e6));
    const sh = blobShadow(0.2); sh.position.y = 0.012; mesh.add(sh);
    mesh.position.copy(at); this.W.root.add(mesh);
    this.chunks.push({ type, mesh, vy: 1.2, age: 0, held: false });
  }
  spray(at, color, n) {
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.03 + Math.random() * 0.03), new THREE.MeshLambertMaterial({ color: Math.random() < 0.5 ? color : 0x6a4028 }));
      m.position.copy(at); this.W.root.add(m);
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
    const camp = !this.inWater && this.inCamp(head);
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
          const v = this.W.veins.find((q) => !q.broken && q.center.distanceTo(tip) < 0.5);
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
    for (const v of this.W.veins) {
      if (v.shake > 0) { v.shake -= dt; const k = v.shake > 0 ? 1 + Math.sin(v.shake * 80) * 0.06 : 1; v.group.scale.setScalar(k); }
      if (v.broken && (v.respawnIn -= dt) <= 0 && v.center.distanceTo(head) > 8) this.restore(v);
    }
    // Far-away veins aren't drawn (the dark hides them anyway; the Quest has fewer things to draw).
    if ((this.cullT = (this.cullT || 0) - dt) <= 0) {
      this.cullT = 0.4;
      const far = this.inWater ? 22 : 0;   // (under the water the murk hides everything past 16 m)
      const see = this.W.def.fog[1] + 6;
      for (const q of this.W.cullables) q.m.visible = q.c.distanceTo(head) - q.r < see;
      for (const v of this.W.veins) if (!v.broken) v.group.visible = Math.abs(v.center.x - head.x) + Math.abs(v.center.z - head.z) < (far || (v.O.glow ? 45 : 30));
    }
    // Loose ore: falls to the floor, bobs a little, goes away after 3 minutes.
    for (const c of [...this.chunks]) {
      if (c.held) continue;
      c.age += dt;
      if (c.mesh.position.y > 0) { c.vy = this.inWater ? Math.max(-0.7, c.vy - 2 * dt) : c.vy - 9.8 * dt; c.mesh.position.y = Math.max(0, c.mesh.position.y + c.vy * dt); }   // ore sinks slowly in water
      if (c.age > 180) this.gone(c);
    }
    for (const b of [...this.bits]) { b.t += dt; if (this.inWater) b.v.multiplyScalar(Math.exp(-4 * dt)); else b.v.y -= 9.8 * dt; b.m.position.addScaledVector(b.v, dt); if (b.t > (this.inWater ? 1.6 : 0.8) || b.m.position.y < 0) { b.m.parent?.remove(b.m); this.bits.splice(this.bits.indexOf(b), 1); } }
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
    // How fast you're moving (running is loud).
    if (this.lastHead) { const sp = Math.hypot(head.x - this.lastHead.x, this.inWater ? head.y - this.lastHead.y : 0, head.z - this.lastHead.z) / Math.max(dt, 1e-4); this.pSpeed += (Math.min(sp, 10) - this.pSpeed) * Math.min(1, dt * 4); }
    this.lastHead = head.clone();
    if (this.inWater) {
      const out = this.updateWater(dt, t, head, hands);
      if (out) return out;
      const P = progress.level;
      return [`PACK ${this.worn ? `${this.pack.length}/${this.cap}` : 'OFF'}  \u00b7  FLOODED CAVES`, `LEVEL ${P}  \u00b7  ${levelFrom()}`, '#60e0ff'];
    }
    this.updatePool(dt, t, head);
    if (this.inWater) return null;
    this.updateCart(dt, head);
    this.updateCrawler(dt, head, camp);
    const r = this.lift.update(dt, head, 8);
    if (r === 'leaving') this.h.hud.announce(['GOING UP...', 'Back to the hub'], 4, '#ffb060');
    if (r === 'arrived') this.h.spawnAt?.(this.w.campSpawn);   // falling or respawning puts you in the camp now
    if (r === 'away') { this.h.onAway(); return null; }
    const P = progress.level, xp = levelFrom();
    return [`PACK ${this.worn ? `${this.pack.length}/${this.cap}` : 'OFF'}  \u00b7  ${PICKS[mineSave.tier('pick')].name}`, `LEVEL ${P}  \u00b7  ${xp}`, camp ? '#80ff60' : '#ffb060'];
  }

  // ---- The minecart (build 98) ----
  placeCart() {
    const C = this.w.cart, s = Math.max(0, Math.min(C.len[C.len.length - 1], this.cart.s));
    let k = 1; while (k < C.len.length - 1 && C.len[k] < s) k++;
    const a = C.rail[k - 1], b = C.rail[k], t = (s - C.len[k - 1]) / Math.max(1e-4, C.len[k] - C.len[k - 1]);
    const pos = a.clone().lerp(b, t);
    C.mesh.position.copy(pos); C.mesh.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    C.light.position.copy(pos).setY(1.6);
    return pos;
  }
  updateCart(dt, head) {
    const st = this.cart, C = this.w.cart, end = C.len[C.len.length - 1] - 1.2;
    const m = C.mesh, lx = (head.x - m.position.x) * Math.cos(m.rotation.y) - (head.z - m.position.z) * Math.sin(m.rotation.y), lz = (head.x - m.position.x) * Math.sin(m.rotation.y) + (head.z - m.position.z) * Math.cos(m.rotation.y);
    const inside = Math.abs(lx) < 0.6 && Math.abs(lz) < 0.85 && head.y < 3;
    if (!st.moving) {
      if (!inside && Math.hypot(lx, lz) > 1.6) st.armed = true;
      st.inT = inside && st.armed ? st.inT + dt : 0;
      if (st.inT > 1.2) {
        st.moving = true; st.rider = true; st.inT = 0; st.v = 0; st.to = st.s < end / 2 ? end : 1.2;
        this.h.sound.beep(300, 0.3, 0.15, 'sawtooth'); this.h.pulseBoth(0.5, 200);
        this.h.hud.announce([st.to > 2 ? 'HOLD ON! TO THE FAR STATION' : 'HOLD ON! BACK TO THE CAMP', 'Stay in the cart'], 3, '#ffb060');
      }
      return;
    }
    // Speed up to 7 m/s, slow down near the end.
    const left = Math.abs(st.to - st.s), dir = Math.sign(st.to - st.s);
    st.v = Math.min(7, st.v + dt * 2.5, Math.max(1, left * 1.2));
    const before = m.position.clone();
    st.s += dir * Math.min(left, st.v * dt);
    const after = this.placeCart();
    if (st.rider && inside) this.h.shift?.(after.x - before.x, 0, after.z - before.z);
    else if (st.rider) st.rider = false;   // you got out
    if ((this.rumble = (this.rumble || 0) - dt) <= 0) { this.rumble = 0.15; this.h.sound.beep(60 + Math.random() * 30, 0.08, 0.08, 'square'); if (st.rider) this.h.pulseBoth(0.15 + st.v * 0.03, 50); }
    if (Math.abs(st.to - st.s) < 0.01) {
      st.moving = false; st.armed = false; st.v = 0;
      this.h.sound.chime();
      this.h.hud.announce([st.to > 2 ? 'THE FAR STATION' : 'THE CAMP', st.to > 2 ? 'Crystals are common out here. Stand in the cart to go back.' : 'Sell your ore at THE REFINERY'], 4, '#ffb060');
    }
  }
  // ---- The Crawler (build 98) ----
  updateCrawler(dt, head, safe) {
    const cr = this.crawler;
    this.grace = Math.max(0, this.grace - dt);
    const r = cr.update(dt, head, this.pSpeed, safe || this.grace > 0 || this.cart.moving);
    if (r === 'caught') { this.caught(); return; }
    const d = typeof r === 'number' ? r : 99;
    // Clicks (it finds its way by sound), louder the closer it is; a growl when it hunts.
    if ((cr.click -= dt) <= 0) { cr.click = 0.6 + Math.random() * 1.4; if (d < 30) this.h.sound.beep(1800 + Math.random() * 600, 0.02, 0.12 * (1 - d / 30), 'square'); }
    if (cr.mode === 'hunt' && (cr.growl -= dt) <= 0) { cr.growl = 2.5 + Math.random() * 2; this.h.sound.growl?.(); }
    if (d < 10 && Math.random() < dt * 2) this.h.pulseBoth(0.25 * (1 - d / 10), 60);   // your hands shake when it's close
  }
  // ---- Build 125: the water hole and the Flooded Caves ----
  updatePool(dt, t, head) {
    const P = this.w.pool; if (!P || !this.wet) return;
    const can = progress.level >= WATER_LEVEL;
    P.grate.visible = !can;
    P.waterMat.emissive.setHSL(0.54, 0.8, 0.07 + Math.sin(t * 1.7) * 0.025 + (can ? 0.03 : 0));
    this.poolMsg = Math.max(0, this.poolMsg - dt);
    const d = Math.hypot(head.x - P.pos.x, head.z - P.pos.z);
    if (d < P.r - 0.35 && head.y < 2.6) {
      if (can) { if ((this.poolT += dt) > 0.2) this.dive(); }
      else if (!this.poolMsg) {
        this.poolMsg = 6; this.h.sound.beep(140, 0.25, 0.18, 'square'); this.h.pulseBoth(0.4, 120);
        this.h.hud.announce(['THE GRATE IS LOCKED', `Reach LEVEL ${WATER_LEVEL} to dive into the Flooded Caves (you're level ${progress.level})`], 4, '#60e0ff');
      }
    } else this.poolT = 0;
  }
  // Move to the other cave: ore in your hands comes with you; loose ore stays behind.
  swapCave(toWater) {
    const from = this.W;
    this.inWater = toWater;
    from.root.visible = false; this.W.root.visible = true;
    for (const c of [...this.chunks]) { if (c.held) this.W.root.add(c.mesh); else this.gone(c); }
    for (const b of this.bits) b.m.parent?.remove(b.m);
    for (const b of this.bubbles) b.m.parent?.remove(b.m);
    this.bits = []; this.bubbles = []; this.lastHead = null; this.pSpeed = 0;
    this.h.setWater?.(toWater);
  }
  dive() {
    this.poolT = 0;
    this.swapCave(true);
    this.eel.spawnFar(this.wet.entry.pos); this.eel.stun = 4; this.wGrace = 4;
    const e = this.wet.entry;
    this.h.teleport(new THREE.Vector3(e.pos.x - 1.2, e.top - 3.5, e.pos.z));
    for (let k = 0; k < 6; k++) setTimeout(() => this.h.sound.beep(200 + Math.random() * 500, 0.12, 0.1, 'sine'), k * 60);
    this.h.pulseBoth(0.8, 300);
    this.h.hud.announce(['THE FLOODED CAVES', 'Pull the water with your arms to swim. Mine the walls with your pickaxe.', 'Swim up into the light to get out. Something long lives down here.'], 9, '#60e0ff');
  }
  surface() {
    this.swapCave(false);
    const P = this.w.pool;
    this.h.teleport(P.pos.clone().add(new THREE.Vector3(-P.r - 0.6, 0, 1.4)));
    this.h.sound.chime(); this.h.pulseBoth(0.5, 150);
    this.h.hud.announce(['BACK IN THE STARTER MINE', 'Sell what you found at THE REFINERY in the camp'], 4, '#60e0ff');
  }
  updateWater(dt, t, head, hands) {
    const e = this.wet.entry;
    if (Math.hypot(head.x - e.pos.x, head.z - e.pos.z) < 2.2 && head.y > e.top - 2.5) { this.surface(); return null; }
    e.holeMat.color.setHSL(0.55, 0.6, 0.82 + Math.sin(t * 2.3) * 0.05);
    // The Eel.
    this.wGrace = Math.max(0, this.wGrace - dt);
    const eel = this.eel, r = eel.update(dt, head, this.pSpeed, this.wGrace > 0);
    if (r === 'caught') { this.eelCaught(); return null; }
    const d = typeof r === 'number' ? r : 99;
    if ((eel.hum -= dt) <= 0) { eel.hum = eel.mode === 'hunt' ? 1.1 : 3 + Math.random() * 3; if (d < 35) this.h.sound.beep(eel.mode === 'hunt' ? 70 : 48, eel.mode === 'hunt' ? 0.6 : 1.2, 0.2 * (1 - d / 35), 'sawtooth'); }
    if (d < 10 && Math.random() < dt * 2.5) this.h.pulseBoth(0.3 * (1 - d / 10), 60);
    // Floating bits round you.
    const sp = this.snow.geometry.attributes.position, a = sp.array;
    for (let k = 0; k < a.length; k += 3) {
      a[k + 1] -= dt * 0.05;
      for (let c = 0; c < 3; c++) { const hc = c === 0 ? head.x : c === 1 ? head.y : head.z; let v = a[k + c]; if (v - hc > 8) v -= 16; else if (v - hc < -8) v += 16; a[k + c] = v; }
    }
    sp.needsUpdate = true;
    // Bubbles: you breathe out every few seconds, and your hands make some when you swim hard.
    if ((this.breath = (this.breath ?? 2) - dt) <= 0) { this.breath = 3 + Math.random() * 2; for (let k = 0; k < 5; k++) this.bubble(head.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.1, -0.12, 0.1)), 0.015 + Math.random() * 0.02); }
    hands.forEach((hd, i) => {
      if (!hd) return;
      const lp = (this.lastHand ||= [null, null])[i];
      if (lp && lp.distanceTo(hd.pos) / Math.max(dt, 1e-4) > 2.4 && Math.random() < 0.5) this.bubble(hd.pos.clone(), 0.01 + Math.random() * 0.015);
      this.lastHand[i] = hd.pos.clone();
    });
    for (const b of [...this.bubbles]) {
      b.t += dt; b.m.position.y += dt * (0.5 + b.s * 20); b.m.position.x += Math.sin(b.t * 9 + b.s * 100) * dt * 0.08;
      if (b.t > 5) { b.m.parent?.remove(b.m); this.bubbles.splice(this.bubbles.indexOf(b), 1); }
    }
    return null;
  }
  bubble(at, s) {
    if (this.bubbles.length > 60) return;
    const m = new THREE.Mesh(this.bubbleGeo, this.bubbleMat); m.scale.setScalar(s); m.position.copy(at); this.wet.root.add(m);
    this.bubbles.push({ m, s, t: 0 });
  }
  // Caught: half the ore in your backpack is gone.
  loseHalf() {
    const lost = this.pack.length - Math.floor(this.pack.length / 2);
    this.pack = this.pack.slice(0, Math.floor(this.pack.length / 2));
    for (let i = 0; i < 2; i++) if (this.held[i]) { if (this.held[i].isPack) this.hangPack(); else this.held[i].held = false; this.held[i] = null; }
    return lost;
  }
  eelCaught() {
    const lost = this.loseHalf();
    this.h.caughtFx?.();
    for (let k = 0; k < 8; k++) setTimeout(() => this.h.sound.beep(90 + Math.random() * 60, 0.08, 0.2, 'sawtooth'), k * 40);
    this.h.hud.announce(['THE EEL GOT YOU', lost ? `It dragged you off. You dropped ${lost} ore.` : 'It dragged you off. Your backpack was empty.'], 4, '#ff3030');
    this.swapCave(false);
    this.eel.spawnFar(this.wet.entry.pos); this.eel.stun = 5;
    this.grace = 3;
    this.h.teleport(this.w.campSpawn);
  }
  caught() {
    const lost = this.loseHalf();
    this.h.caughtFx?.();
    this.h.hud.announce(['THE CRAWLER GOT YOU', lost ? `You dropped ${lost} ore` : 'Your backpack was empty'], 4, '#ff3030');
    this.crawler.spawnFar(this.w.campSpawn); this.crawler.stun = 4;
    this.grace = 3;
    if (this.cart.moving) this.cart.rider = false;
    this.h.teleport(this.w.campSpawn);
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
      const y = 112 + k * 70, here = m.id === 'starter', can = lvl >= m.level, open = m.open && can;
      g.fillStyle = here ? '#80ff60' : open ? '#60e0ff' : can ? '#ffd020' : '#806a50'; g.font = 'bold 30px sans-serif'; g.fillText(`${here ? '\u25b6' : can ? '\u2713' : '\u{1F512}'} ${m.name}`, 28, y);
      g.textAlign = 'right'; g.font = '22px sans-serif'; g.fillText(here ? 'YOU ARE HERE' : open ? 'THE WATER HOLE' : can ? 'COMING SOON' : `LEVEL ${m.level}`, 484, y + 26); g.textAlign = 'left';
    });
    B.tex.needsUpdate = true;
  }
  drawRefinery() {
    const S = this.w.refinery.sign, g = S.c.getContext('2d');
    g.clearRect(0, 0, 640, 160);
    g.fillStyle = 'rgba(20,10,4,0.9)'; g.fillRect(0, 0, 640, 160);
    g.strokeStyle = '#ff9030'; g.lineWidth = 8; g.strokeRect(4, 4, 632, 152);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff9030'; g.font = 'bold 64px sans-serif'; g.fillText('THE REFINERY', 320, 50);
    const line = (list, y, col) => { g.fillStyle = col; let f = 24; do { g.font = `${f}px sans-serif`; f--; } while (g.measureText(list).width > 600); g.fillText(list, 320, y); };
    line(Object.values(ORES).filter((o) => !o.wet).map((o) => `${o.name} ${o.coins}c`).join('   \u00b7   '), 104, '#ffd8a0');
    line(Object.values(ORES).filter((o) => o.wet).map((o) => `${o.name} ${o.coins}c`).join('   \u00b7   '), 136, '#80e8ff');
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
