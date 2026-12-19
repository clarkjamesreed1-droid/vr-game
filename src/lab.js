// HUSH: ESCAPE THE LAB (build 57). An abandoned lab with 3 rooms; solve the
// puzzles to open the vault and get out. Solo or with friends (everyone in
// the lab shares the same puzzles and progress).
//  1. OFFICE: 4 glowing numbers are painted around the room, each next to a
//     symbol. The keypad by the door shows the symbols in order: type the
//     numbers in that order and press OK.
//  2. LAB: a poster shows 4 coloured dots in order. Pull the levers with
//     those colours in that order (touch a lever's knob). A wrong one and
//     they all spring back up.
//  3. VAULT: the key to the vault door is broken in 3 pieces, one hidden in
//     each room. Grab them (trigger), touch the key bench with each, then
//     take the finished key and put it in the vault door's lock.
// A monster sleeps in a cage in the lab. After 8 minutes it wakes up and
// hunts you; if it catches you, you're thrown back to the office.
// Escaping pays coins; the best time is saved (and goes on the board).
// The green door behind you at the start goes back to the hub.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

export const LAB_ORIGIN = new THREE.Vector3(600, 0, -600);
export const WAKE_TIME = 480, WARN_TIME = 420;
export const LAB_COINS = 15, LAB_FAST_COINS = 10, LAB_FAST = 300;
export const MON_SPEED = 2.6, CATCH = 0.9;
const H = 3.2, T = 0.3, DOOR_W = 0.75, DOOR_H = 2.4;
export const ROOMS = [
  { name: 'OFFICE', x0: -5, x1: 5, z0: -8, z1: 0 },
  { name: 'LAB', x0: -6, x1: 6, z0: -20, z1: -8 },
  { name: 'VAULT', x0: -5, x1: 5, z0: -30, z1: -20 },
];
export const DOOR_Z = [-8, -20];          // door 1 (office | lab), door 2 (lab | vault)
export const VAULT_Z = -30;
export const START = new THREE.Vector3(0, 0, -1.6);
export const SYMBOLS = ['\u25CF', '\u25B2', '\u25A0', '\u2605'];        // circle, triangle, square, star
export const LEVER_COLORS = [['RED', 0xe02020], ['BLUE', 0x2060e0], ['GREEN', 0x20b040], ['YELLOW', 0xe0c020]];
export const BENCH = new THREE.Vector3(0, 0.65, -24);
export const KEYHOLE = new THREE.Vector3(0, 0.9, VAULT_Z + 0.32);
export const CAGE = { x0: 3.4, x1: 5.9, z0: -19.9, z1: -16.6 };

// Small seeded random (everyone in the lab gets the same puzzles).
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Spots for the painted numbers (office walls), and the key pieces.
const CLUE_SPOTS = [
  { p: [-4.98, 1.9, -2.5], ry: Math.PI / 2 }, { p: [-4.98, 0.5, -6.2], ry: Math.PI / 2 },
  { p: [4.98, 2.3, -3.6], ry: -Math.PI / 2 }, { p: [4.98, 0.6, -1.2], ry: -Math.PI / 2 },
  { p: [-2.8, 2.6, -7.83], ry: 0 }, { p: [3.4, 2.5, -7.83], ry: 0 }, { p: [-3.5, 2.6, -0.02], ry: Math.PI },
];
const PIECE_SPOTS = [
  [[-3.9, 1.07, -7.3], [3.6, 0.12, -6.9], [-4.3, 0.12, -0.8]],            // office: shelf top, under the desk, corner
  [[-3, 0.77, -13.2], [5.2, 1.22, -9.0], [1.5, 0.77, -16.5]],             // lab: table, shelf top, the dissection table
  [[-4.3, 0.12, -29.2], [4.2, 1.07, -21], [3.8, 0.12, -28.8]],            // vault: corner, crate top, behind the barrels
];

// Puzzles for a seed.
export function makePuzzles(seed) {
  const r = rng(seed);
  const digits = [0, 1, 2, 3].map(() => Math.floor(r() * 10));
  const clueSpots = shuffle(CLUE_SPOTS.map((_, i) => i), r).slice(0, 4);
  const leverColors = shuffle([0, 1, 2, 3], r);       // which colour each lever (left to right) has
  const leverOrder = shuffle([0, 1, 2, 3], r);        // the colours in the order to pull
  const pieceSpots = [0, 1, 2].map((room) => PIECE_SPOTS[room][Math.floor(r() * 3)]);
  return { digits, code: digits.join(''), clueSpots, leverColors, leverOrder, pieceSpots };
}

// The monster's walk: rooms joined by the doors in the middle of their walls.
export const roomOf = (x, z) => (z > DOOR_Z[0] ? 0 : z > DOOR_Z[1] ? 1 : 2);
export function labStep(pos, target, dt, doorsOpen, speed = MON_SPEED) {
  const ra = roomOf(pos.x, pos.z), rb = roomOf(target.x, target.z);
  let goal = target;
  if (ra !== rb) {
    const d = ra < rb ? ra : ra - 1;              // the door between this room and the next one toward the target
    if (!doorsOpen[d]) return pos.clone();
    const dz = DOOR_Z[d];
    goal = Math.abs(pos.x) > 0.3 || Math.abs(pos.z - dz) > 1.2 ? new THREE.Vector3(0, 0, dz + (ra < rb ? 0.6 : -0.6)) : new THREE.Vector3(0, 0, dz + (ra < rb ? -1 : 1));
  }
  const v = new THREE.Vector3(goal.x - pos.x, 0, goal.z - pos.z);
  const len = v.length();
  if (len < 1e-3) return pos.clone();
  const next = pos.clone().addScaledVector(v, Math.min(len, speed * dt) / len);
  const R = ROOMS[roomOf(next.x, next.z)];
  const nearDoor = DOOR_Z.some((dz) => Math.abs(next.z - dz) < 0.8) && Math.abs(next.x) < DOOR_W;
  if (!nearDoor) { next.x = THREE.MathUtils.clamp(next.x, R.x0 + 0.4, R.x1 - 0.4); next.z = THREE.MathUtils.clamp(next.z, R.z0 + 0.4, R.z1 - 0.4); }
  return next;
}

// Merge another player's lab state into ours (doors only open; newer piece info wins).
export function mergeState(a, b) {
  const out = { ...a, doors: a.doors.map((d, i) => d || !!b.doors?.[i]), vault: a.vault || !!b.vault, woke: a.woke || !!b.woke };
  out.pieces = a.pieces.map((p, i) => { const q = b.pieces?.[i]; return q && (q.v > p.v || (q.v === p.v && q.st > p.st)) ? { ...q } : p; });
  const kb = b.key; out.key = kb && (kb.v > a.key.v || (kb.v === a.key.v && kb.st > a.key.st)) ? { ...kb } : a.key;
  return out;
}
export const freshState = (start) => ({ start, doors: [false, false], vault: false, woke: false, pieces: [0, 1, 2].map(() => ({ st: 0, v: 0, by: '', p: null })), key: { st: 0, v: 0, by: '' } });
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.ctx = c.getContext('2d'); m.c = c; m.tex = tex;
  return m;
}

// ---- The world --------------------------------------------------------------------
export function buildLab(scene, { makeMonster, makeOrgan }) {
  const O = LAB_ORIGIN;
  const group = new THREE.Group(); group.position.copy(O); group.visible = false; scene.add(group);
  const colliders = [];
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const pending = new Map();
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const solid = (x0, y0, z0, x1, y1, z1) => { const c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; colliders.push(c); return c; };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => { const c = isSolid ? solid(x0, y0, z0, x1, y1, z1) : null; if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return c; };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const tile = L(0x9aa29a), wallM = L(0x6e7a70), dark = L(0x2a302c), metal = L(0x5a6266), rust = L(0x6a3a1c), wood = L(0x5a4026), white = L(0xd8dcd4);
  const glass = new THREE.MeshPhongMaterial({ color: 0x80c0b0, transparent: true, opacity: 0.35, shininess: 90, depthWrite: false });
  const goo = new THREE.MeshBasicMaterial({ color: 0x40ff80 });

  // Rooms: floor, ceiling, walls (with door gaps in the shared walls).
  for (const R of ROOMS) {
    box(R.x0, -1, R.z0, R.x1, 0, R.z1, tile);
    box(R.x0, H, R.z0, R.x1, H + 0.3, R.z1, dark);
    box(R.x0 - T, 0, R.z0, R.x0, H, R.z1, wallM);
    box(R.x1, 0, R.z0, R.x1 + T, H, R.z1, wallM);
    // dirty stripes and stains
    place(new THREE.BoxGeometry(R.x1 - R.x0, 0.12, 0.01), rust, (R.x0 + R.x1) / 2, 0.06, R.z0 + 0.01);
  }
  // Back wall of the office, with the green way out to the hub.
  box(-5, 0, 0, -0.8, H, T, wallM); box(0.8, 0, 0, 5, H, T, wallM); box(-0.8, 2.3, 0, 0.8, H, T, wallM);
  const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.3), new THREE.MeshBasicMaterial({ color: 0x20a040, transparent: true, opacity: 0.7 }));
  exitGlow.position.set(0, 1.15, 0.2); exitGlow.rotation.y = Math.PI; group.add(exitGlow);
  box(-0.8, 0, 0.3, 0.8, H, 0.6, null);
  // Shared walls with doors (the lab is wider: fill the gaps at its sides).
  const doors = [];
  DOOR_Z.forEach((z, i) => {
    box(-6, 0, z - T / 2, -DOOR_W, H, z + T / 2, wallM);
    box(DOOR_W, 0, z - T / 2, 6, H, z + T / 2, wallM);
    box(-DOOR_W, DOOR_H, z - T / 2, DOOR_W, H, z + T / 2, wallM);
    const col = solid(-DOOR_W, 0, z - 0.1, DOOR_W, DOOR_H, z + 0.1);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W * 2, DOOR_H, 0.12), L(0x4a5a6a));
    mesh.position.set(0, DOOR_H / 2, z); group.add(mesh);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W * 2, 0.15, 0.13), L(0xc0a020)); stripe.position.y = 0.3; mesh.add(stripe);
    doors.push({ col, mesh, home: col.min.y, open: 0, want: false, z });
  });
  // The vault's far wall and its round door.
  box(-5, 0, VAULT_Z - T, -1.3, H, VAULT_Z, wallM); box(1.3, 0, VAULT_Z - T, 5, H, VAULT_Z, wallM); box(-1.3, 2.6, VAULT_Z - T, 1.3, H, VAULT_Z, wallM);
  const vaultCol = solid(-1.3, 0, VAULT_Z - 0.2, 1.3, 2.6, VAULT_Z + 0.2);
  const vaultDoor = new THREE.Group(); vaultDoor.position.set(-1.25, 1.3, VAULT_Z + 0.1); group.add(vaultDoor);
  const vd = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.35, 32), new THREE.MeshPhongMaterial({ color: 0x8a9096, specular: 0xaaaaaa, shininess: 50 }));
  vd.rotation.x = Math.PI / 2; vd.position.x = 1.25; vaultDoor.add(vd);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), metal); const a = (i / 6) * Math.PI * 2; b.position.set(1.25 + Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.2); b.rotation.z = a; vaultDoor.add(b); }
  const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16), L(0xc0a020)); lock.rotation.x = Math.PI / 2; lock.position.set(1.25, -0.4, 0.2); vaultDoor.add(lock);
  const keyholeGlow = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.16, 20), new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.5 }));
  keyholeGlow.position.set(1.25, -0.4, 0.24); vaultDoor.add(keyholeGlow);
  // Daylight past the vault (the way out).
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }));
  outside.position.set(0, 1.5, VAULT_Z - 2.5); group.add(outside);
  box(-2, -1, VAULT_Z - 3, 2, 0, VAULT_Z, tile);
  box(-2.3, 0, VAULT_Z - 3, -2, H, VAULT_Z, wallM); box(2, 0, VAULT_Z - 3, 2.3, H, VAULT_Z, wallM); box(-2, H, VAULT_Z - 3, 2, H + 0.3, VAULT_Z, dark);

  // ---- Office props ----
  box(2.4, 0, -7.6, 4.8, 0.75, -6.3, wood);                        // desk (the piece can be under it: legs only collide)
  colliders.pop(); box(2.4, 0.7, -7.6, 4.8, 0.78, -6.3, null);
  for (const [x, z] of [[2.5, -7.5], [4.7, -7.5], [2.5, -6.4], [4.7, -6.4]]) box(x - 0.05, 0, z - 0.05, x + 0.05, 0.7, z + 0.05, wood);
  box(-4.7, 0, -7.7, -3.1, 0.95, -7.2, metal);                        // shelf
  for (const y of [0.45]) place(new THREE.BoxGeometry(1.5, 0.03, 0.5), wood, -3.9, y, -7.45);
  for (let i = 0; i < 6; i++) place(new THREE.BoxGeometry(0.08, 0.28, 0.22), L([0x7a2020, 0x204a7a, 0x6a6a20][i % 3]), -4.5 + i * 0.13, 0.15 + Math.floor(i / 3) * 0.45, -7.45);
  box(4.0, 0, -1.5, 4.8, 1.3, -0.4, metal);                          // filing cabinet
  box(-2.0, 0, -4.4, -1.4, 0.45, -3.8, wood);                        // chair
  box(-2.0, 0.45, -3.85, -1.4, 1.0, -3.8, wood);
  // papers on the floor
  for (let i = 0; i < 12; i++) place(new THREE.PlaneGeometry(0.21, 0.29), white, -4 + ((i * 2.7) % 8), 0.005, -1 - ((i * 1.9) % 6), -Math.PI / 2, 0, i);

  // ---- Lab props ----
  box(-4.2, 0, -14, -1.8, 0.65, -12.6, metal);                       // lab table
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 10), glass); b.position.set(-4 + i * 0.45, 0.75, -13.6); group.add(b); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 10), goo); l.position.set(-4 + i * 0.45, 0.7, -13.6); group.add(l); }
  box(4.6, 0, -10.2, 5.8, 1.1, -8.4, metal);                        // tall shelf
  box(0.4, 0, -17.2, 2.6, 0.65, -15.8, L(0x8a9090));                 // dissection table
  if (makeOrgan) for (const [k, x, z] of [['heart', 1.0, -16.6], ['stomach', 1.6, -16.4], ['liver', 2.1, -16.7], ['lung', 0.8, -16.2]]) { const o = makeOrgan(k, 1); o.position.set(x, 0.7, z); group.add(o); }
  place(new THREE.CylinderGeometry(0.9, 0.9, 0.01, 24), new THREE.MeshLambertMaterial({ color: 0x5a0606 }), 1.5, 0.005, -15.2);
  // big glass tank with something in it
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 24, 1, true), glass); tank.position.set(-4.6, 1.3, -18.4); group.add(tank);
  const tankGoo = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 2.0, 24), new THREE.MeshBasicMaterial({ color: 0x30a060, transparent: true, opacity: 0.45 })); tankGoo.position.set(-4.6, 1.0, -18.4); group.add(tankGoo);
  solid(-5.3, 0, -19.1, -3.9, 2.6, -17.7);
  // Levers on the west wall (left to right as you face them).
  const levers = [0, 1, 2, 3].map((i) => {
    const z = -10.8 - i * 1.3;
    place(new THREE.BoxGeometry(0.06, 0.5, 0.3), metal, -5.97, 0.75, z);
    const pivot = new THREE.Group(); pivot.position.set(-5.85, 0.75, z); group.add(pivot);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), metal); arm.position.y = 0.175; pivot.add(arm);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), L(0xffffff)); knob.position.y = 0.36; pivot.add(knob);
    return { pivot, knob, z, down: false, angle: -0.5 };
  });
  const poster = canvasPlane(1.4, 0.9); poster.position.set(5.84, 1.6, -13); poster.rotation.y = -Math.PI / 2; group.add(poster);
  // The cage.
  for (let x = CAGE.x0; x <= CAGE.x1 + 0.01; x += 0.25) place(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 5), rust, x, 1.3, CAGE.z1);
  for (let z = CAGE.z0; z <= CAGE.z1; z += 0.25) place(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 5), rust, CAGE.x0, 1.3, z);
  box(CAGE.x0, 2.6, CAGE.z0, CAGE.x1, 2.7, CAGE.z1, rust, false);
  const cageCols = [solid(CAGE.x0 - 0.05, 0, CAGE.z1 - 0.05, CAGE.x1, 2.6, CAGE.z1 + 0.05), solid(CAGE.x0 - 0.05, 0, CAGE.z0, CAGE.x0 + 0.05, 2.6, CAGE.z1)];
  const cageDoor = new THREE.Group(); group.add(cageDoor);
  for (let x = CAGE.x0 + 0.25; x < CAGE.x1; x += 0.25) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.5, 5), rust); b.position.set(x, 1.3, CAGE.z1 + 0.02); cageDoor.add(b); }
  // Warning sign.
  const warn = canvasPlane(1.2, 0.5); warn.position.set(4.65, 2.75, CAGE.z1 + 0.06); group.add(warn);
  { const g = warn.ctx; g.fillStyle = '#d8b018'; g.fillRect(0, 0, 512, 213); g.fillStyle = '#111'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.fillText('DO NOT WAKE', 256, 90); g.font = 'bold 40px sans-serif'; g.fillText('SPECIMEN 13', 256, 160); warn.tex.needsUpdate = true; }

  // ---- Vault props ----
  const bench = new THREE.Group(); bench.position.set(BENCH.x, 0, BENCH.z); group.add(bench);
  box(BENCH.x - 0.6, 0, BENCH.z - 0.35, BENCH.x + 0.6, 0.6, BENCH.z + 0.35, metal);
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x806020 });
  const slots = [-0.3, 0, 0.3].map((x) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.01, 0.12), slotMat.clone()); s.position.set(x, 0.61, 0); bench.add(s); return s; });
  const benchSign = canvasPlane(1.2, 0.3); benchSign.position.set(0, 1.0, 0.36); bench.add(benchSign);
  { const g = benchSign.ctx; g.fillStyle = '#111'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#ffd040'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('KEY BENCH: 3 PIECES', 256, 78); benchSign.tex.needsUpdate = true; }
  box(3.6, 0, -21.6, 4.8, 0.95, -20.4, wood);                           // crate
  for (const [x, z] of [[3.2, -28.3], [4.2, -28.0], [3.6, -27.4]]) place(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), rust, x, 0.45, z);
  solid(2.8, 0, -28.7, 4.6, 0.9, -27.0);
  for (let i = 0; i < 6; i++) place(new THREE.BoxGeometry(0.3, 0.15, 0.15), L(0xc0a020), -4.4 + (i % 3) * 0.32, 0.075 + Math.floor(i / 3) * 0.15, -22);   // gold bars

  // ---- Office keypad + clue paint ----
  const pad = canvasPlane(0.42, 0.62, 256); pad.position.set(1.35, 0.95, -7.84); group.add(pad);
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'OK'];
  const keyPos = KEYS.map((_, i) => new THREE.Vector3(1.35 + ((i % 3) - 1) * 0.11, 0.95 + 0.06 - Math.floor(i / 3) * 0.1, -7.82));
  const clueMeshes = [0, 1, 2, 3].map(() => { const m = canvasPlane(0.7, 0.4, 256); m.material.color = new THREE.Color(0xffffff); group.add(m); return m; });

  // ---- Lights (flickering) ----
  const lights = [[0, -4], [0, -14], [0, -25]].map(([x, z]) => { const l = new THREE.PointLight(0xd8ffe0, 2.2, 14, 1.2); l.position.set(x, H - 0.4, z); group.add(l); place(new THREE.BoxGeometry(1.2, 0.06, 0.2), new THREE.MeshBasicMaterial({ color: 0xe0fff0 }), x, H - 0.05, z); return l; });
  const alarm = new THREE.PointLight(0xff2010, 0, 20, 1.2); alarm.position.set(0, H - 0.5, -14); group.add(alarm);

  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  // Key pieces and the whole key.
  const pieceMat = new THREE.MeshPhongMaterial({ color: 0xd8b030, emissive: 0x302000, shininess: 80 });
  const pieces = [0, 1, 2].map((i) => {
    const g = new THREE.Group();
    if (i === 0) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 16), pieceMat); g.add(ring); }
    else { const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.025), pieceMat); g.add(shaft); if (i === 2) for (const x of [0.02, 0.05]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), pieceMat); t.position.set(x, -0.03, 0); g.add(t); } }
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.18, depthWrite: false })); g.add(glow);
    scene.add(g); g.visible = false;
    return g;
  });
  const key = new THREE.Group();
  { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 16), pieceMat); ring.position.x = -0.15; key.add(ring); const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.025), pieceMat); key.add(shaft); for (const x of [0.06, 0.1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), pieceMat); t.position.set(x, -0.03, 0); key.add(t); } }
  scene.add(key); key.visible = false;
  const monster = makeMonster ? makeMonster() : null;

  return { O, W, group, colliders, doors, vaultCol, vaultDoor, keyholeGlow, levers, poster, pad, keyPos, KEYS, clueMeshes, slots, pieces, key, monster, lights, alarm, cageCols, cageDoor, exitGlow };
}

// ---- The game --------------------------------------------------------------------
// h: { hud, sound, pulse(i, s, ms), earn(n, why), teleport(worldPoint), goHub(), send(msg), scene,
//      myId(), labPlayers() -> [{ id, head }], onEscape(seconds), onEvent(kind), jumpScare() }
export class Lab {
  constructor(world, h) {
    this.w = world; this.h = h;
    this.active = false;
    this.state = freshState(Date.now());
    this.puz = null;
    this.typed = '';
    this.leverStep = 0; this.leverWrongT = 0;
    this.held = [-1, -1];      // what each hand holds: -1 nothing, 0..2 a piece, 3 the key
    this.lastTrig = [false, false];
    this.padArmed = [true, true];
    this.mon = { pos: new THREE.Vector3(4.6, 0, -18.2), yaw: Math.PI, moving: false, pause: 0, shown: new THREE.Vector3() };
    this.monAt = 0; this.sendT = 0; this.catchCool = 0;
    this.escaped = false; this.escT = 0;
    this.warned = false;
    this.syncT = 0;
    this.drawnKey = '';
  }

  get elapsed() { return (Date.now() - this.state.start) / 1000; }
  get myId() { return this.h.myId?.() || 'me'; }

  enter() {
    this.active = true; this.w.group.visible = true;
    this.escaped = false; this.typed = ''; this.leverStep = 0; this.held = [-1, -1]; this.warned = false;
    const others = this.h.labPlayers?.() || [];
    this.adopt(freshState(Date.now()));
    if (others.length) this.h.send?.({ t: 'lab', ask: 1 });
    this.h.teleport(this.w.W(START.x, 0, START.z));
    this.h.hud.announce(['ESCAPE THE LAB', 'Find the code · pull the levers · fix the key', 'Something sleeps in the lab. Be quick.'], 6, '#60ff90');
  }
  leave() {
    this.active = false; this.w.group.visible = false;
    for (const p of this.w.pieces) p.visible = false;
    this.w.key.visible = false;
    if (this.w.monster) this.w.monster.removeFrom(this.h.scene);
    this.monAdded = false;
    this.h.sound.stopSiren?.();
  }

  // Take a whole state (fresh, or from a friend who is already in here).
  adopt(s) {
    this.state = JSON.parse(JSON.stringify(s));
    this.puz = makePuzzles(this.state.start);
    this.drawPuzzles();
    this.applyState(true);
  }
  broadcast() { this.h.send?.({ t: 'lab', s: this.state }); }
  onMessage(m) {
    if (!this.active) return;
    if (m.ask) { this.broadcast(); return; }
    if (m.m && Array.isArray(m.m)) { this.mon.pos.set(+m.m[0], 0, +m.m[1]); this.mon.yaw = +m.m[2] || 0; this.mon.moving = !!m.m[3]; this.monAt = performance.now(); return; }
    if (m.s) {
      if (m.s.start < this.state.start) { this.adopt(m.s); return; }   // they started first: join their run
      if (m.s.start !== this.state.start) return;
      this.state = mergeState(this.state, m.s);
      this.applyState();
    }
  }

  drawPuzzles() {
    const w = this.w, p = this.puz;
    // clue paint
    p.clueSpots.forEach((si, k) => {
      const spot = CLUE_SPOTS[si], m = w.clueMeshes[k];
      m.position.set(...spot.p); m.rotation.set(0, spot.ry, (k - 1.5) * 0.12);
      const g = m.ctx; g.clearRect(0, 0, 256, 146);
      g.fillStyle = 'rgba(120,255,150,0.92)'; g.font = 'bold 96px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`${SYMBOLS[k]} ${p.digits[k]}`, 128, 76);
      m.material.blending = THREE.AdditiveBlending; m.tex.needsUpdate = true;
    });
    // lever knobs and the poster
    w.levers.forEach((l, i) => l.knob.material.color.setHex(LEVER_COLORS[p.leverColors[i]][1]));
    const g = w.poster.ctx; g.fillStyle = '#e8e0c8'; g.fillRect(0, 0, 512, 329);
    g.fillStyle = '#222'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText('EMERGENCY POWER: ORDER', 256, 50);
    p.leverOrder.forEach((c, k) => { g.fillStyle = '#' + LEVER_COLORS[c][1].toString(16).padStart(6, '0'); g.beginPath(); g.arc(80 + k * 117, 180, 44, 0, Math.PI * 2); g.fill(); g.fillStyle = '#222'; g.font = 'bold 40px sans-serif'; g.fillText(String(k + 1), 80 + k * 117, 270); });
    w.poster.tex.needsUpdate = true;
    this.drawPad();
  }
  drawPad(msg = null, color = '#60ff90') {
    const g = this.w.pad.ctx, c = this.w.pad.c;
    g.fillStyle = '#1a1e1c'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#0a2a14'; g.fillRect(12, 10, c.width - 24, 70);
    g.fillStyle = color; g.font = 'bold 44px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(msg || (this.typed.padEnd(4, '_')), c.width / 2, 46);
    g.fillStyle = '#b0b0b0'; g.font = 'bold 26px sans-serif'; g.fillText(SYMBOLS.join('  '), c.width / 2, 98);
    this.w.KEYS.forEach((k, i) => {
      const x = c.width / 2 + ((i % 3) - 1) * 67, y = 150 + Math.floor(i / 3) * 61;
      g.fillStyle = k === 'OK' ? '#2a6a3a' : k === 'CLR' ? '#6a2a2a' : '#3a4040'; g.fillRect(x - 28, y - 25, 56, 50);
      g.fillStyle = '#fff'; g.font = `bold ${k.length > 1 ? 20 : 30}px sans-serif`; g.fillText(k, x, y);
    });
    this.w.pad.tex.needsUpdate = true;
  }

  // Make the world match the state.
  applyState(snap = false) {
    const s = this.state, w = this.w;
    w.doors.forEach((d, i) => { d.want = s.doors[i]; if (snap) d.open = d.want ? 1 : 0; });
    s.pieces.forEach((p, i) => {
      const g = w.pieces[i];
      g.visible = this.active && p.st !== 2;
      if (p.st === 0) g.position.copy(w.W(...this.puz.pieceSpots[i]));
      else if (p.st === 3 && p.p) g.position.fromArray(p.p);
      // held by someone else: hide it (their hand carries it)
      if (p.st === 1 && p.by !== this.myId) g.visible = false;
      w.slots[i].material.color.setHex(p.st === 2 ? 0xffd040 : 0x806020);
    });
    // our hands lose what someone else took
    for (let k = 0; k < 2; k++) { const id = this.held[k]; if (id >= 0 && id < 3 && !(s.pieces[id].st === 1 && s.pieces[id].by === this.myId)) this.held[k] = -1; if (id === 3 && !(s.key.st === 2 && s.key.by === this.myId)) this.held[k] = -1; }
    const allOn = s.pieces.every((p) => p.st === 2);
    w.key.visible = this.active && allOn && !s.vault && (s.key.st === 0 || (s.key.st === 2 && s.key.by === this.myId));
    if (allOn && s.key.st === 0) w.key.position.copy(w.W(BENCH.x, BENCH.y + 0.03, BENCH.z));
    w.vaultCol.min.y = s.vault ? -50 : 0; w.vaultCol.max.y = s.vault ? -49 : 2.6;
    if (snap) w.vaultDoor.rotation.y = s.vault ? -1.6 : 0;
    w.cageDoor.visible = !s.woke;
    w.cageCols[0].min.y = s.woke ? -50 : 0; w.cageCols[0].max.y = s.woke ? -49 : 2.6;
    if (s.doors[0] && this.typed !== 'OPEN') { this.typed = 'OPEN'; this.drawPad('OPEN'); }
  }

  change(fn) { fn(this.state); this.applyState(); this.broadcast(); }

  // s: { dt, t, head (world), hands: [{ pos, trigger } | null] }
  update(s) {
    if (!this.active) return null;
    const w = this.w, st = this.state, sound = this.h.sound;
    const L = (p) => p.clone().sub(w.O);
    const lh = L(s.head);
    // Doors slide.
    for (const d of w.doors) {
      const was = d.open;
      d.open = THREE.MathUtils.clamp(d.open + (d.want ? s.dt : -s.dt) * 0.8, 0, 1);
      if (d.want && was === 0 && d.open > 0) sound.beep(140, 0.6, 0.12, 'sawtooth');
      d.mesh.position.x = d.open * DOOR_W * 2;
      const open = d.open > 0.9;
      d.col.min.y = open ? -50 : d.home; d.col.max.y = open ? -49 : DOOR_H;
    }
    if (st.vault) w.vaultDoor.rotation.y = Math.max(-1.6, w.vaultDoor.rotation.y - s.dt * 0.8);
    w.keyholeGlow.material.opacity = 0.3 + 0.3 * Math.sin(s.t * 4);
    // Flicker.
    w.lights.forEach((l, i) => { l.intensity = Math.random() < 0.015 ? 0.2 : 2.2 - (i === 1 && st.woke ? 1.2 : 0); });
    w.alarm.intensity = st.woke ? (Math.sin(s.t * 8) > 0 ? 6 : 0) : 0;

    // Hands.
    for (let i = 0; i < 2; i++) {
      const hd = s.hands[i];
      if (!hd) { this.drop(i); this.lastTrig[i] = false; continue; }
      const hp = hd.pos, lp = L(hp);
      const down = hd.trigger && !this.lastTrig[i], up = !hd.trigger && this.lastTrig[i];
      this.lastTrig[i] = hd.trigger;
      // keypad
      if (!st.doors[0]) {
        // a key counts when the hand is on it (across) and at the wall (the hand can't go into the wall)
        let near = -1, nd = 1;
        w.keyPos.forEach((k, j) => { const d = Math.hypot(k.x - lp.x, k.y - lp.y); if (d < nd) { nd = d; near = j; } });
        const atWall = lp.z - w.keyPos[0].z < 0.13;
        if (nd > 0.06 || lp.z - w.keyPos[0].z > 0.2) this.padArmed[i] = true;
        if (nd < 0.045 && atWall && this.padArmed[i]) { this.padArmed[i] = false; this.press(w.KEYS[near], i); }
      }
      // levers
      if (st.doors[0] && !st.doors[1] && this.leverWrongT <= 0) w.levers.forEach((l, j) => {
        if (l.down) return;
        const knob = new THREE.Vector3(-5.85 + Math.sin(-l.angle) * 0.36, 0.75 + Math.cos(l.angle) * 0.36, l.z);
        if (knob.distanceTo(lp) < 0.11) this.pull(j, i);
      });
      // grab pieces / the key
      if (down && this.held[i] < 0) {
        let best = -1, bd = 0.25;
        st.pieces.forEach((p, j) => { if ((p.st === 0 || p.st === 3) && w.pieces[j].visible) { const d = w.pieces[j].position.distanceTo(hp); if (d < bd) { bd = d; best = j; } } });
        if (w.key.visible && st.key.st === 0 && w.key.position.distanceTo(hp) < 0.3) best = 3;
        if (best >= 0 && best < 3) { this.held[i] = best; this.change((x) => { const p = x.pieces[best]; p.st = 1; p.by = this.myId; p.v++; }); sound.beep(880, 0.08, 0.1, 'triangle'); this.h.pulse(i, 0.4, 40); }
        else if (best === 3) { this.held[i] = 3; this.change((x) => { x.key.st = 2; x.key.by = this.myId; x.key.v++; }); sound.chime(); this.h.pulse(i, 0.5, 60); }
      }
      const held = this.held[i];
      if (held >= 0 && held < 3) {
        const g = w.pieces[held]; g.visible = true; g.position.copy(hp); g.rotation.y += s.dt * 2;
        // on the bench?
        const bl = L(hp);
        if (Math.abs(bl.x - BENCH.x) < 0.85 && Math.abs(bl.z - BENCH.z) < 0.6 && bl.y > 0.3 && bl.y < 1.5) {   // touching the bench anywhere
          this.held[i] = -1; this.change((x) => { const p = x.pieces[held]; p.st = 2; p.v++; });
          sound.beep(660, 0.12, 0.12, 'triangle'); this.h.pulse(i, 0.6, 60);
          if (st.pieces.every((p) => p.st === 2)) { sound.chime(); this.h.hud.announce(['THE KEY IS FIXED!', 'Take it from the bench to the vault door'], 4, '#ffd040'); this.h.onEvent?.('key'); }
          else this.h.hud.announce([`KEY PIECE ${st.pieces.filter((p) => p.st === 2).length} OF 3`], 2, '#ffd040');
        } else if (up) this.drop(i);
      }
      if (held === 3) {
        w.key.visible = true; w.key.position.copy(hp); w.key.rotation.set(0, Math.PI / 2, 0);
        if (L(hp).distanceTo(KEYHOLE) < 0.3 && !st.vault) {
          this.held[i] = -1; w.key.visible = false;
          this.change((x) => { x.vault = true; x.key.st = 3; x.key.v++; });
          sound.growl(); sound.chime(); this.h.pulse(i, 1, 400);
          this.h.hud.announce(['THE VAULT IS OPEN!', 'Get out, quick!'], 3, '#60ff90');
        } else if (up) { this.held[i] = -1; this.change((x) => { x.key.st = 0; x.key.by = ''; x.key.v++; }); }
      }
    }
    if (this.leverWrongT > 0) { this.leverWrongT -= s.dt; if (this.leverWrongT <= 0) for (const l of w.levers) l.down = false; }
    for (const l of w.levers) { l.angle += ((l.down || st.doors[1] ? -2.4 : -0.5) - l.angle) * Math.min(1, s.dt * 12); l.pivot.rotation.set(0, 0, l.angle); }   // up: -0.5, pulled down: -2.4

    // The monster.
    const t = this.elapsed;
    if (!st.woke && t > WARN_TIME && !this.warned) { this.warned = true; sound.growl(); this.h.hud.announce(['YOU HEAR SOMETHING STIR...', `It wakes up in ${Math.ceil(WAKE_TIME - t)} seconds`], 4, '#ff6040'); }
    if (!st.woke && t > WAKE_TIME) { this.change((x) => { x.woke = true; }); sound.scream?.(); this.h.hud.announce(['IT\'S AWAKE!', 'RUN!'], 3, '#ff3030'); this.h.onEvent?.('wake'); }
    this.updateMonster(s, lh);

    // Escape / give up.
    if (st.vault && lh.z < VAULT_Z - 0.8 && !this.escaped) {
      this.escaped = true; this.escT = 3.5;
      const secs = Math.round(t);
      const fast = secs <= LAB_FAST;
      this.h.earn(LAB_COINS + (fast ? LAB_FAST_COINS : 0), fast ? `escaped the lab in ${fmtTime(secs)}!` : 'escaped the lab');
      this.h.onEscape?.(secs);
      sound.sting(false);
      this.h.hud.announce(['YOU ESCAPED!', `Time: ${fmtTime(secs)}`, fast ? 'Under 5 minutes: bonus coins!' : ''], 4, '#60ff90');
    }
    if (this.escaped) { this.escT -= s.dt; if (this.escT <= 0) { this.h.goHub(); return null; } }
    if (lh.z > 0.15 && Math.abs(lh.x) < 0.8) { this.h.goHub(); return null; }
    if (lh.y < -4) { for (let k = 0; k < 2; k++) this.drop(k); this.h.teleport(w.W(START.x, 0, START.z)); }   // fell out somehow: back to the office

    // Wrist: time and what to do.
    const left = WAKE_TIME - t;
    const what = !st.doors[0] ? 'Find the 4 numbers. Keypad by the door' : !st.doors[1] ? 'Pull the levers in the poster\'s order' : !st.pieces.every((p) => p.st === 2) ? `Key pieces on the bench: ${st.pieces.filter((p) => p.st === 2).length}/3` : !st.vault ? 'Put the key in the vault door' : 'GET OUT!';
    return [`LAB ${fmtTime(t)}  ·  ${st.woke ? 'IT\'S AWAKE!' : `wakes in ${fmtTime(Math.max(0, left))}`}`, what, st.woke ? '#ff5040' : '#60ff90'];
  }

  drop(i) {
    const held = this.held[i];
    if (held < 0) return;
    this.held[i] = -1;
    if (held === 3) { this.change((x) => { x.key.st = 0; x.key.by = ''; x.key.v++; }); return; }
    const g = this.w.pieces[held];
    // fall straight down onto whatever is below
    const p = g.position.clone();
    let top = this.w.O.y;
    for (const c of this.w.colliders) if (p.x >= c.min.x && p.x <= c.max.x && p.z >= c.min.z && p.z <= c.max.z && c.max.y <= p.y + 0.05) top = Math.max(top, c.max.y);
    p.y = top + 0.06;
    this.change((x) => { const q = x.pieces[held]; q.st = 3; q.by = ''; q.p = p.toArray(); q.v++; });
  }

  press(k, hand) {
    const sound = this.h.sound;
    this.h.pulse(hand, 0.3, 30);
    if (k === 'CLR') { this.typed = ''; sound.beep(400, 0.06, 0.08); }
    else if (k === 'OK') {
      if (this.typed === this.puz.code) { this.change((x) => { x.doors[0] = true; }); sound.chime(); this.h.hud.announce(['CODE ACCEPTED', 'The door to the lab opens'], 3, '#60ff90'); this.h.onEvent?.('code'); return; }
      sound.beep(150, 0.4, 0.12, 'sawtooth'); this.drawPad('WRONG', '#ff5040'); this.typed = ''; setTimeout(() => { if (!this.state.doors[0]) this.drawPad(); }, 900); return;
    } else if (this.typed.length < 4) { this.typed += k; sound.beep(900, 0.05, 0.08); }
    this.drawPad();
  }

  pull(j, hand) {
    const w = this.w, sound = this.h.sound, color = this.puz.leverColors[j];
    w.levers[j].down = true;
    sound.beep(220, 0.1, 0.12, 'square'); this.h.pulse(hand, 0.6, 60);
    if (color === this.puz.leverOrder[this.leverStep]) {
      this.leverStep++;
      if (this.leverStep === 4) { this.change((x) => { x.doors[1] = true; }); sound.chime(); this.h.hud.announce(['POWER RESTORED', 'The vault room is open'], 3, '#60ff90'); this.h.onEvent?.('levers'); }
    } else { this.leverStep = 0; this.leverWrongT = 1; sound.beep(120, 0.5, 0.12, 'sawtooth'); this.h.hud.announce(['WRONG ORDER', 'The levers spring back'], 1.5, '#ff5040'); }
  }

  updateMonster(s, lh) {
    const w = this.w, st = this.state, m = this.mon;
    if (!w.monster) return;
    if (!this.monAdded) { w.monster.addTo(this.h.scene); this.monAdded = true; m.shown.copy(w.W(m.pos.x, 0, m.pos.z)); }
    const players = [{ id: this.myId, head: s.head }, ...(this.h.labPlayers?.() || [])];
    const leader = players.map((p) => p.id).sort()[0] === this.myId;
    if (st.woke && (leader || performance.now() - this.monAt > 2000)) {
      m.pause = Math.max(0, m.pause - s.dt);
      let best = null, bd = 1e9;
      for (const p of players) { const l = p.head.clone().sub(w.O); const d = Math.hypot(l.x - m.pos.x, l.z - m.pos.z); if (d < bd) { bd = d; best = l; } }
      m.moving = false;
      if (best && m.pause <= 0 && bd > CATCH * 0.7) {
        const next = labStep(m.pos, best, s.dt, st.doors);
        if (next.distanceToSquared(m.pos) > 1e-8) { m.yaw = Math.atan2(next.x - m.pos.x, next.z - m.pos.z); m.moving = true; }
        m.pos.copy(next);
      }
      this.sendT -= s.dt;
      if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: 'lab', m: [+m.pos.x.toFixed(2), +m.pos.z.toFixed(2), +m.yaw.toFixed(2), m.moving ? 1 : 0] }); }
    }
    m.shown.lerp(w.W(m.pos.x, 0, m.pos.z), 1 - Math.exp(-s.dt * 10));
    w.monster.update(s.dt, m.shown, new THREE.Vector3(Math.sin(m.yaw), 0, Math.cos(m.yaw)), st.woke && m.moving ? MON_SPEED : 0);
    // asleep: lying low in the cage
    w.monster.root.scale.y = st.woke ? 1 : 0.55;
    // Caught?
    this.catchCool = Math.max(0, this.catchCool - s.dt);
    if (st.woke && this.catchCool <= 0 && Math.hypot(lh.x - m.pos.x, lh.z - m.pos.z) < CATCH) {
      this.catchCool = 4; m.pause = 3;
      for (let k = 0; k < 2; k++) this.drop(k);
      this.h.jumpScare?.();
      this.h.hud.announce(['IT GOT YOU!', 'Back to the office...'], 3, '#ff3030');
      setTimeout(() => { if (this.active) this.h.teleport(w.W(START.x, 0, START.z)); }, 900);
      this.h.onEvent?.('caught');
    }
  }
}
