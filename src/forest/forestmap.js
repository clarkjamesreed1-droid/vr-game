// HUSH Forest: the map. A dark pine forest at night, 176 x 176 m.
//   - The CAMP (bottom-left): campfire, tents, where the campers start, and
//     the trail back to the factory.
//   - The JAIL HUT (top-right): a log hut with an iron cage inside; the AI
//     prisoner is locked in it. The padlock needs 3 keys.
//   - 16 LANDMARKS around the forest (cabins, wrecks, rocks, wells, towers...)
//     to find your way by. The 3 keys are hidden on random spots anywhere in
//     the forest (new spots every hunt), with no beams: just a faint glow.
//   - The EXIT GATE (bottom-right, "FOREST ROAD"): opens when the cell does.
//     Bring the prisoner through it to win.
// The layout is a text grid (same characters as the other maps: # wall,
// T tree, b blocked prop, . open) generated from a fixed seed, so every
// player gets the same forest; the AI walks it with the usual Grid.
import * as THREE from '../../lib/three/three.module.js';
import { mergeGeometries } from '../../lib/three/BufferGeometryUtils.js';
import { Grid } from '../ai.js';

export const FOREST_ORIGIN = new THREE.Vector3(600, 0, 600);
export const N = 88;          // cells per side
export const CS = 2;          // metres per cell
const TREE_DENSITY = 0.24;

export const CAMP = [12, 74];
export const HUT = { x0: 66, y0: 4, x1: 74, y1: 10, door: [70, 10], cage: [70, 6] };
export const EXIT = [76, 86];                 // inside the gate in the bottom border
export const HUB_DOOR = [4, 82];
export const LANDMARKS = [
  { name: 'THE OLD CABIN', at: [38, 12], kind: 'cabin' },
  { name: 'THE CAR WRECK', at: [14, 26], kind: 'car' },
  { name: 'THE ROCK CIRCLE', at: [54, 36], kind: 'rocks' },
  { name: 'THE WELL', at: [30, 48], kind: 'well' },
  { name: 'THE LOG PILE', at: [74, 48], kind: 'logs' },
  { name: 'THE SHED', at: [44, 66], kind: 'shed' },
  { name: 'THE GIANT STUMP', at: [60, 74], kind: 'stump' },
  { name: 'THE TORN TENT', at: [12, 54], kind: 'tent' },
  { name: 'THE WATCHTOWER', at: [80, 30], kind: 'tower' },
  { name: 'THE HUNTING LODGE', at: [80, 64], kind: 'cabin' },
  { name: 'THE OLD TRUCK', at: [52, 8], kind: 'car' },
  { name: 'THE BOULDERS', at: [8, 40], kind: 'rocks' },
  { name: 'THE FIRE TOWER', at: [28, 30], kind: 'tower' },
  { name: 'THE PUMP HOUSE', at: [60, 56], kind: 'shed' },
  { name: 'THE LOST CAMP', at: [64, 24], kind: 'tent' },
  { name: 'THE DEAD OAK', at: [36, 84], kind: 'stump' },
];
// Trails (2 cells wide, no trees) joining the places, so there's a way through.
const TRAILS = [
  [CAMP, [30, 48], [44, 28], [70, 12]],
  [[70, 12], [76, 48], [76, 84]],
  [CAMP, [44, 66], [60, 74], [76, 84]],
  [[30, 48], [14, 26], [38, 12], [52, 8]],
  [[44, 28], [54, 36], [80, 30]],
  [[30, 48], [60, 56], [76, 48], [80, 64]],
  [[12, 54], [8, 40], [14, 26]],
  [[28, 30], [44, 28], [64, 24]],
  [CAMP, [36, 84], [60, 74]],
];
// Every trail cell (as "x,y").
export function trailCells() {
  const out = new Set();
  for (const trail of TRAILS) {
    for (let i = 0; i < trail.length - 1; i++) {
      const [ax, ay] = trail[i], [bx, by] = trail[i + 1];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
      for (let k = 0; k <= n; k++) {
        const x = Math.round(ax + (bx - ax) * k / n), y = Math.round(ay + (by - ay) * k / n);
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) out.add(`${x + dx},${y + dy}`);
      }
    }
  }
  return out;
}

// Where the 3 keys go this hunt: random open cells anywhere, not near the
// camp, the jail or the gate, and far apart from each other.
export function pickKeyCells(rows, random = Math.random, count = 3) {
  const open = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch !== '.') return;
    if (Math.hypot(x - CAMP[0], y - CAMP[1]) < 12) return;
    if (x >= HUT.x0 - 2 && x <= HUT.x1 + 2 && y >= HUT.y0 - 2 && y <= HUT.y1 + 3) return;
    if (Math.hypot(x - EXIT[0], y - EXIT[1]) < 6) return;
    open.push([x, y]);
  }));
  for (let minGap = 26; minGap >= 0; minGap -= 4) {
    const out = [];
    for (let tries = 0; tries < 400 && out.length < count; tries++) {
      const c = open[Math.floor(random() * open.length)];
      if (out.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) >= minGap)) out.push(c);
    }
    if (out.length === count) return out;
  }
  return open.slice(0, count);
}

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

// The text layout: rows of characters, N x N.
export function forestLayout(seed = 1337) {
  const R = rng(seed);
  const g = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (x === 0 || y === 0 || x === N - 1 || y === N - 1 ? '#' : '.')));
  const clear = new Set();
  const keep = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1) clear.add(`${x + dx},${y + dy}`); };
  keep(CAMP[0], CAMP[1], 5);
  for (const l of LANDMARKS) keep(l.at[0], l.at[1], 2);
  keep(EXIT[0], EXIT[1] - 1, 2);
  for (let y = HUT.y0 - 1; y <= HUT.y1 + 2; y++) for (let x = HUT.x0 - 1; x <= HUT.x1 + 1; x++) clear.add(`${x},${y}`);
  for (const k of trailCells()) clear.add(k);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    if (!clear.has(`${x},${y}`) && R() < TREE_DENSITY) g[y][x] = 'T';
  }
  // Jail hut: log walls with a doorway.
  for (let y = HUT.y0; y <= HUT.y1; y++) for (let x = HUT.x0; x <= HUT.x1; x++) {
    const edge = x === HUT.x0 || x === HUT.x1 || y === HUT.y0 || y === HUT.y1;
    g[y][x] = edge ? '#' : '.';
  }
  g[HUT.door[1]][HUT.door[0]] = '.';
  g[HUT.door[1]][HUT.door[0] - 1] = '.';
  // (The cage cell stays open on the grid so the prisoner can walk out; its
  // bars are solid for players.)
  // Landmark props take up their middle cell (the key sits next to it).
  for (const l of LANDMARKS) g[l.at[1]][l.at[0]] = 'b';
  g[CAMP[1]][CAMP[0]] = 'b';                 // the campfire
  // The gate in the bottom border.
  g[EXIT[1] + 1][EXIT[0]] = '#';
  // Fill any pocket the trees closed off (so nothing open is unreachable).
  const seen = new Set([`${CAMP[0] + 1},${CAMP[1]}`]);
  const q = [[CAMP[0] + 1, CAMP[1]]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (seen.has(k) || g[ny]?.[nx] !== '.') continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (g[y][x] === '.' && !seen.has(`${x},${y}`)) g[y][x] = 'T';
  return g.map((r) => r.join(''));
}

export function forestGrid(rows) {
  const ox = FOREST_ORIGIN.x - (N * CS) / 2, oz = FOREST_ORIGIN.z - (N * CS) / 2;
  return new Grid({ levels: [rows], w: N, h: N, cs: CS, ox, oz, fh: 3 });
}

// ---- Textures -------------------------------------------------------------------
function canvasTex(size, draw, rep = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  return t;
}
const speckle = (g, S, n, cols, r0, r1) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(Math.random() * S, Math.random() * S, r0 + Math.random() * (r1 - r0), 0, 6.3); g.fill(); } };
function signTex(lines, fg = '#e8d8a8', bg = '#3a2614') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); const y = Math.random() * 160; g.moveTo(0, y); g.lineTo(512, y + (Math.random() - 0.5) * 6); g.stroke(); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { g.font = `bold ${i ? 34 : 52}px serif`; g.fillText(l, 256, lines.length === 1 ? 80 : 52 + i * 62); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- The key ----------------------------------------------------------------------
export function makeKey() {
  const gold = new THREE.MeshPhongMaterial({ color: 0xffc830, emissive: 0x806010, specular: 0xffffff, shininess: 100 });
  const g = new THREE.Group();
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 16), gold);
  bow.position.y = 0.1;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), gold);
  shaft.position.y = -0.03;
  const bit1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.012), gold); bit1.position.set(0.03, -0.1, 0);
  const bit2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.012), gold); bit2.position.set(0.024, -0.06, 0);
  g.add(bow, shaft, bit1, bit2);
  // A soft glow so you can spot it in the dark.
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd060, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(0.9, 0.9, 1);
  g.add(glow);
  return g;
}
let _glow = null;
function glowTex() {
  if (_glow) return _glow;
  _glow = canvasTex(64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  return _glow;
}

// ---- Build ------------------------------------------------------------------------
export function buildForest(scene, seed = 1337) {
  const rows = forestLayout(seed);
  const grid = forestGrid(rows);
  const R = rng(seed + 7);
  const group = new THREE.Group();
  scene.add(group);
  group.visible = false;
  const colliders = [];
  const cellX = (x) => grid.ox + (x + 0.5) * CS, cellZ = (y) => grid.oz + (y + 0.5) * CS;
  const cellPos = ([x, y]) => new THREE.Vector3(cellX(x), 0, cellZ(y));
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
  const pending = new Map();
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.rotateX(rx); geo.rotateZ(rz); geo.rotateY(ry); geo.translate(x, y, z);
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };

  // Materials.
  const trails = trailCells();
  const grass = canvasTex(256, (g, S) => { g.fillStyle = '#1e2a16'; g.fillRect(0, 0, S, S); speckle(g, S, 900, ['#2a3a1c', '#162010', '#3a3220', '#24301a'], 1, 4); for (let i = 0; i < 300; i++) { g.strokeStyle = 'rgba(80,100,50,0.4)'; g.beginPath(); const x = Math.random() * S, y = Math.random() * S; g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y - 6); g.stroke(); } }, 44);
  const dirtT = canvasTex(128, (g, S) => { g.fillStyle = '#3a2e20'; g.fillRect(0, 0, S, S); speckle(g, S, 300, ['#4a3a28', '#2a2016', '#55483a'], 1, 3); });
  const barkT = canvasTex(128, (g, S) => { g.fillStyle = '#2e241c'; g.fillRect(0, 0, S, S); for (let i = 0; i < 50; i++) { g.strokeStyle = `rgba(10,6,4,${0.4 + Math.random() * 0.4})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = Math.random() * S; g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 8, S); g.stroke(); } });
  const woodT = canvasTex(128, (g, S) => { g.fillStyle = '#4a3420'; g.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 16) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, S, 2); } speckle(g, S, 100, ['rgba(20,10,0,0.3)', 'rgba(110,80,50,0.25)'], 1, 3); }, 2);
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const groundMat = L({ map: grass });
  const dirtMat = L({ map: dirtT });
  const barkMat = L({ map: barkT });
  const pineMat = L({ color: 0x14261a });
  const pineMat2 = L({ color: 0x1a301e });
  const woodMat = L({ map: woodT });
  const rockMat = L({ color: 0x4a4a46 });
  const rustMat = L({ color: 0x5a2a18 });
  const ironMat = new THREE.MeshPhongMaterial({ color: 0x2a2a2c, specular: 0x555555, shininess: 40 });
  const canvasMat = L({ color: 0x5a6a3a, side: THREE.DoubleSide });
  const bushMat = L({ color: 0x18281a });

  // Ground and trails.
  const W = N * CS;
  box(FOREST_ORIGIN.x - W / 2 - 4, -1, FOREST_ORIGIN.z - W / 2 - 4, FOREST_ORIGIN.x + W / 2 + 4, 0, FOREST_ORIGIN.z + W / 2 + 4, groundMat);
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    // trails: cells with no tree on a straight run between places get a dirt patch
    if (ch === '.' && trails.has(`${x},${y}`)) {
      const p = new THREE.CircleGeometry(1.25 + R() * 0.3, 8);
      place(p, dirtMat, cellX(x) + (R() - 0.5) * 0.4, 0.01 + R() * 0.004, cellZ(y) + (R() - 0.5) * 0.4, -Math.PI / 2);
    }
  }));

  // Trees: instanced trunks and pine cones (cheap even with hundreds).
  const trees = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === 'T' || (ch === '#' && R() < 0.8 && !(y === EXIT[1] + 1 && Math.abs(x - EXIT[0]) <= 1))) {
      trees.push({ x: cellX(x) + (R() - 0.5) * 1.1, z: cellZ(y) + (R() - 0.5) * 1.1, h: 7 + R() * 6, r: 0.18 + R() * 0.16, dead: R() < 0.25, rot: R() * 6 });
    }
  }));
  // Extra trees just outside the border (a wall of forest).
  for (let i = 0; i < 320; i++) {
    const side = i % 4, k = R() * W - W / 2, out = W / 2 + 1 + R() * 6;
    const [x, z] = side === 0 ? [k, -out] : side === 1 ? [k, out] : side === 2 ? [-out, k] : [out, k];
    if (side === 1 && Math.abs(FOREST_ORIGIN.x + x - cellX(EXIT[0])) < 3) continue; // keep the road clear
    trees.push({ x: FOREST_ORIGIN.x + x, z: FOREST_ORIGIN.z + z, h: 8 + R() * 6, r: 0.2 + R() * 0.15, dead: R() < 0.2, rot: R() * 6, out: true });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pV = new THREE.Vector3();
  const trunkI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 1, 1, 7).translate(0, 0.5, 0), barkMat, trees.length);
  const pines = trees.filter((t) => !t.dead);
  const coneI = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0), pineMat, pines.length * 3);
  const deadTrees = trees.filter((t) => t.dead);
  const branchI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 1, 1, 5).translate(0, 0.5, 0), barkMat, deadTrees.length * 5);
  trees.forEach((t, i) => {
    m4.compose(pV.set(t.x, 0, t.z), q.identity(), s.set(t.r, t.h, t.r));
    trunkI.setMatrixAt(i, m4);
    if (!t.out) solid(t.x - t.r * 0.8, 0, t.z - t.r * 0.8, t.x + t.r * 0.8, t.h * 0.8, t.z + t.r * 0.8);
  });
  pines.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const base = t.h * (0.3 + k * 0.2), rad = (1.9 - k * 0.5) * (0.8 + t.r);
      m4.compose(pV.set(t.x, base, t.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot + k), s.set(rad, t.h * (0.45 - k * 0.07), rad));
      coneI.setMatrixAt(i * 3 + k, m4);
    }
  });
  deadTrees.forEach((t, i) => {
    for (let k = 0; k < 5; k++) {
      const a = t.rot + k * 1.3, y = t.h * (0.45 + k * 0.1);
      const dir = new THREE.Vector3(Math.cos(a), 0.6 + R() * 0.6, Math.sin(a)).normalize();
      m4.compose(pV.set(t.x, y, t.z), q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), s.set(0.07, 1.2 + R() * 1.5, 0.07));
      branchI.setMatrixAt(i * 5 + k, m4);
    }
  });
  group.add(trunkI, coneI, branchI);
  // Undergrowth: dark bushes (not solid) and fallen branches.
  const bushes = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.' && R() < 0.12) bushes.push([cellX(x) + (R() - 0.5) * 1.6, cellZ(y) + (R() - 0.5) * 1.6, 0.3 + R() * 0.4]); }));
  const bushI = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), bushMat, bushes.length);
  bushes.forEach(([x, z, r], i) => { m4.compose(pV.set(x, r * 0.5, z), q.identity(), s.set(r * 1.3, r, r * 1.2)); bushI.setMatrixAt(i, m4); });
  group.add(bushI);
  // Invisible walls just inside the tree line at the border.
  const lo = (k) => (k === 0 ? grid.ox : grid.oz), hi = (k) => lo(k) + W;
  solid(lo(0), 0, lo(1) - 1, hi(0), 12, lo(1) + CS);
  const gateX = lo(0) + (EXIT[0] + 0.5) * CS;     // gap in the bottom wall for the gate
  solid(lo(0), 0, hi(1) - CS, gateX - 1.8, 12, hi(1) + 1);
  solid(gateX + 1.8, 0, hi(1) - CS, hi(0), 12, hi(1) + 1);
  solid(gateX - 2.2, 0, hi(1) + 6, gateX + 2.2, 12, hi(1) + 7);   // end of the road
  solid(lo(0) - 1, 0, lo(1), lo(0) + CS, 12, hi(1));
  solid(hi(0) - CS, 0, lo(1), hi(0) + 1, 12, hi(1));

  // ---- Camp -----------------------------------------------------------------------
  const campC = cellPos(CAMP);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; place(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 6), woodMat, campC.x + Math.cos(a) * 0.3, 0.12, campC.z + Math.sin(a) * 0.3, Math.PI / 2, a, 0); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; place(new THREE.DodecahedronGeometry(0.16, 0), rockMat, campC.x + Math.cos(a) * 0.65, 0.08, campC.z + Math.sin(a) * 0.65); }
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8020, transparent: true, opacity: 0.9 });
  const flames = [0, 1, 2].map((k) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.22 - k * 0.05, 0.7 - k * 0.15, 7), flameMat); f.position.set(campC.x + (k - 1) * 0.08, 0.45, campC.z + (k % 2) * 0.06); group.add(f); return f; });
  const fireLight = new THREE.PointLight(0xff7a30, 6, 16, 1.6);
  fireLight.position.set(campC.x, 1.0, campC.z);
  group.add(fireLight);
  solid(campC.x - 0.7, 0, campC.z - 0.7, campC.x + 0.7, 0.25, campC.z + 0.7);
  // Tents and log benches around the fire.
  for (const [dx, dz, ry] of [[-3.5, -2, 0.6], [3, -3, -0.5], [-1, 4, 2.8]]) {
    const tent = new THREE.ConeGeometry(1.2, 1.6, 4, 1, true);
    place(tent, canvasMat, campC.x + dx, 0.8, campC.z + dz, 0, ry + Math.PI / 4, 0);
    solid(campC.x + dx - 0.8, 0, campC.z + dz - 0.8, campC.x + dx + 0.8, 1.4, campC.z + dz + 0.8);
  }
  for (const [dx, dz, ry] of [[2.2, 1.5, 0.4], [-2.4, 1.2, -0.5]]) place(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 8), woodMat, campC.x + dx, 0.22, campC.z + dz, 0, ry, Math.PI / 2);
  const spawns = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; spawns.push(new THREE.Vector3(campC.x + Math.cos(a) * 2.2, 0, campC.z + Math.sin(a) * 2.2)); }
  // Trail back to the factory: a glowing doorway at the edge of the camp.
  const hubDoor = cellPos(HUB_DOOR);
  box(hubDoor.x - 1.1, 0, hubDoor.z - 0.15, hubDoor.x - 0.9, 2.6, hubDoor.z + 0.15, woodMat, false);
  box(hubDoor.x + 0.9, 0, hubDoor.z - 0.15, hubDoor.x + 1.1, 2.6, hubDoor.z + 0.15, woodMat, false);
  box(hubDoor.x - 1.1, 2.6, hubDoor.z - 0.15, hubDoor.x + 1.1, 2.8, hubDoor.z + 0.15, woodMat, false);
  const hubGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.6), new THREE.MeshBasicMaterial({ color: 0xb01010, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  hubGlow.position.set(hubDoor.x, 1.3, hubDoor.z); group.add(hubGlow);
  const hubSign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), new THREE.MeshBasicMaterial({ map: signTex(['BACK TO THE FACTORY']), side: THREE.DoubleSide }));
  hubSign.position.set(hubDoor.x, 3.2, hubDoor.z); group.add(hubSign);
  // Camp sign: how to play.
  const how = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.9), new THREE.MeshBasicMaterial({ map: signTex(['CAMP WILLOWMERE', 'Find 3 keys · free the prisoner · reach the road']) }));
  const howAt = cellPos([CAMP[0] + 3, CAMP[1] - 3]);
  how.position.set(howAt.x, 1.8, howAt.z); how.rotation.y = -Math.PI * 0.75;
  box(howAt.x - 0.06, 0, howAt.z - 0.06, howAt.x + 0.06, 1.4, howAt.z + 0.06, woodMat, false);
  group.add(how);

  // ---- Jail hut ---------------------------------------------------------------------
  const hx0 = cellX(HUT.x0) - CS / 2, hx1 = cellX(HUT.x1) + CS / 2, hz0 = cellZ(HUT.y0) - CS / 2, hz1 = cellZ(HUT.y1) + CS / 2;
  const WH = 3.2, T = 0.35;
  const doorX0 = cellX(HUT.door[0] - 1) - CS / 2, doorX1 = cellX(HUT.door[0]) + CS / 2;
  box(hx0, 0, hz0, hx1, WH, hz0 + T, woodMat);                 // back
  box(hx0, 0, hz0, hx0 + T, WH, hz1, woodMat);                 // sides
  box(hx1 - T, 0, hz0, hx1, WH, hz1, woodMat);
  box(hx0, 0, hz1 - T, doorX0, WH, hz1, woodMat);              // front, both sides of the doorway
  box(doorX1, 0, hz1 - T, hx1, WH, hz1, woodMat);
  box(doorX0, 2.6, hz1 - T, doorX1, WH, hz1, woodMat);
  box(hx0 - 0.3, WH, hz0 - 0.3, hx1 + 0.3, WH + 0.25, hz1 + 0.3, woodMat);   // roof
  place(new THREE.ConeGeometry(1, 1, 4).scale((hx1 - hx0) * 0.75, 1.4, (hz1 - hz0) * 0.75), L({ color: 0x2a1e14 }), (hx0 + hx1) / 2, WH + 0.95, (hz0 + hz1) / 2, 0, Math.PI / 4, 0);
  const jailSign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshBasicMaterial({ map: signTex(['RANGER JAIL'], '#ffd8a0', '#2a1a0c') }));
  jailSign.position.set((doorX0 + doorX1) / 2, 2.95, hz1 + 0.02); group.add(jailSign);
  const lantern = new THREE.PointLight(0xffc070, 3.5, 12, 1.5);
  lantern.position.set((hx0 + hx1) / 2, 2.6, (hz0 + hz1) / 2 + 1);
  group.add(lantern);
  const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd080 }));
  lanternBulb.position.copy(lantern.position); group.add(lanternBulb);
  // The cage: iron bars around one cell, with a door that swings open.
  const cc = cellPos(HUT.cage), cr = CS / 2 - 0.05, CH = 2.4;
  const bar = (x, z, h = CH) => place(new THREE.CylinderGeometry(0.025, 0.025, h, 6), ironMat, x, h / 2, z);
  for (let i = 0; i <= 8; i++) {
    const k = -cr + (i / 8) * cr * 2;
    bar(cc.x + k, cc.z - cr); bar(cc.x - cr, cc.z + k); bar(cc.x + cr, cc.z + k);
  }
  box(cc.x - cr, CH, cc.z - cr, cc.x + cr, CH + 0.08, cc.z + cr, ironMat, false);
  solid(cc.x - cr - 0.05, 0, cc.z - cr - 0.05, cc.x - cr + 0.05, CH, cc.z + cr);
  solid(cc.x + cr - 0.05, 0, cc.z - cr - 0.05, cc.x + cr + 0.05, CH, cc.z + cr);
  solid(cc.x - cr, 0, cc.z - cr - 0.05, cc.x + cr, CH, cc.z - cr + 0.05);
  const door = new THREE.Group();                 // hinged on the left front corner
  door.position.set(cc.x - cr, 0, cc.z + cr);
  for (let i = 0; i <= 8; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, CH, 6), ironMat); b.position.set((i / 8) * cr * 2, CH / 2, 0); door.add(b); }
  for (const y of [0.15, 1.2, CH - 0.1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(cr * 2, 0.05, 0.05), ironMat); rail.position.set(cr, y, 0); door.add(rail); }
  // The padlock with three keyholes (they light up as keys are found).
  const lock = new THREE.Group();
  lock.position.set(cr * 1.6, 1.15, 0.06);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.08), new THREE.MeshPhongMaterial({ color: 0x8a6a20, specular: 0xffffff, shininess: 80 }));
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), ironMat); shackle.position.y = 0.1;
  lock.add(body, shackle);
  const holes = [-0.07, 0, 0.07].map((x) => { const h = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), new THREE.MeshBasicMaterial({ color: 0x100800 })); h.position.set(x, -0.02, 0.041); lock.add(h); return h; });
  door.add(lock);
  group.add(door);
  const doorCollider = { min: new THREE.Vector3(cc.x - cr, 0, cc.z + cr - 0.05), max: new THREE.Vector3(cc.x + cr, CH, cc.z + cr + 0.05) };
  colliders.push(doorCollider);
  let doorOpen = 0, doorTarget = 0;

  // ---- Exit gate -----------------------------------------------------------------
  const ex = cellPos(EXIT), gz = cellZ(EXIT[1]) + CS / 2;
  box(ex.x - 2.2, 0, gz - 0.25, ex.x - 1.8, 3.6, gz + 0.25, woodMat);
  box(ex.x + 1.8, 0, gz - 0.25, ex.x + 2.2, 3.6, gz + 0.25, woodMat);
  box(ex.x - 2.4, 3.6, gz - 0.25, ex.x + 2.4, 3.9, gz + 0.25, woodMat, false);
  const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), new THREE.MeshBasicMaterial({ map: signTex(['FOREST ROAD', 'EXIT'], '#f0e0a0'), side: THREE.DoubleSide }));
  gateSign.position.set(ex.x, 4.4, gz); gateSign.rotation.y = Math.PI; group.add(gateSign); // readable from the forest side
  const leaves = [-1, 1].map((sd) => {
    const g = new THREE.Group();
    g.position.set(ex.x + sd * 1.8, 0, gz);
    for (const y of [0.4, 1.1, 1.8]) { const plank = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.08), woodMat); plank.position.set(-sd * 0.9, y, 0); g.add(plank); }
    const diag = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.08), woodMat); diag.position.set(-sd * 0.9, 1.1, 0.02); diag.rotation.z = sd * 0.65; g.add(diag);
    group.add(g);
    return { sd, g };
  });
  const gateCollider = { min: new THREE.Vector3(ex.x - 1.8, 0, gz - 0.2), max: new THREE.Vector3(ex.x + 1.8, 2.2, gz + 0.2) };
  colliders.push(gateCollider);
  // The road beyond, fading into the dark.
  box(ex.x - 2, -0.98, gz, ex.x + 2, 0.005, gz + 14, L({ color: 0x2a2826 }), false);
  solid(ex.x - 2.4, 0, gz, ex.x - 2, 12, gz + 7); solid(ex.x + 2, 0, gz, ex.x + 2.4, 12, gz + 7);
  let gateOpen = 0, gateTarget = 0;

  // ---- Landmarks --------------------------------------------------------------------
  // (Landmarks are just for finding your way, and places it wanders to.)
  const spots = LANDMARKS.map((l) => {
    const c = cellPos(l.at);
    landmark(l.kind, c, R() * 6);
    return { name: l.name, pos: grid.center(...grid.nearestWalkable(c.clone().add(new THREE.Vector3(0, 0, CS)))) };
  });
  function landmark(kind, c, k) {
    const X = c.x, Z = c.z;
    if (kind === 'cabin') {
      box(X - 1, 0, Z - 1, X + 1, 2.2, Z - 0.8, woodMat); box(X - 1, 0, Z - 1, X - 0.8, 1.6, Z + 1, woodMat); box(X + 0.8, 0, Z - 1, X + 1, 2.0, Z + 0.2, woodMat);
      place(new THREE.BoxGeometry(2.3, 0.1, 1.4), woodMat, X, 2.0, Z - 0.3, 0.3, 0, 0.1);
    } else if (kind === 'car') {
      box(X - 0.9, 0.2, Z - 0.5, X + 0.9, 1.0, Z + 0.5, rustMat);
      box(X - 0.5, 1.0, Z - 0.45, X + 0.4, 1.5, Z + 0.45, rustMat);
      for (const [dx, dz] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) place(new THREE.CylinderGeometry(0.25, 0.25, 0.15, 10), L({ color: 0x111111 }), X + dx, 0.25, Z + dz, Math.PI / 2, 0, 0);
    } else if (kind === 'rocks') {
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = 0.35 + (i % 3) * 0.12; place(new THREE.DodecahedronGeometry(r, 0), rockMat, X + Math.cos(a) * 0.9, r * 0.8, Z + Math.sin(a) * 0.9, i, i * 2, 0); }
      solid(X - 1.2, 0, Z - 1.2, X + 1.2, 0.9, Z + 1.2);
    } else if (kind === 'well') {
      place(new THREE.CylinderGeometry(0.8, 0.85, 0.9, 12, 1, true), rockMat, X, 0.45, Z);
      place(new THREE.CircleGeometry(0.75, 12), L({ color: 0x050505 }), X, 0.6, Z, -Math.PI / 2);
      box(X - 0.8, 0, Z - 0.05, X - 0.7, 2.0, Z + 0.05, woodMat, false); box(X + 0.7, 0, Z - 0.05, X + 0.8, 2.0, Z + 0.05, woodMat, false);
      place(new THREE.ConeGeometry(1.1, 0.6, 4), woodMat, X, 2.2, Z, 0, Math.PI / 4, 0);
      solid(X - 0.85, 0, Z - 0.85, X + 0.85, 0.9, Z + 0.85);
    } else if (kind === 'logs') {
      for (let i = 0; i < 6; i++) place(new THREE.CylinderGeometry(0.2, 0.2, 2.2, 8), woodMat, X - 0.5 + (i % 3) * 0.42 + (i > 2 ? 0.2 : 0), 0.2 + (i > 2 ? 0.36 : 0), Z, Math.PI / 2, k, 0);
      solid(X - 1.1, 0, Z - 1.1, X + 1.1, 0.75, Z + 1.1);
    } else if (kind === 'shed') {
      box(X - 1, 0, Z - 1, X + 1, 2.2, Z - 0.85, woodMat); box(X - 1, 0, Z - 1, X - 0.85, 2.2, Z + 1, woodMat); box(X + 0.85, 0, Z - 1, X + 1, 2.2, Z + 1, woodMat);
      box(X - 1.1, 2.2, Z - 1.1, X + 1.1, 2.35, Z + 1.1, L({ color: 0x3a3a38 }), false);
    } else if (kind === 'stump') {
      place(new THREE.CylinderGeometry(0.9, 1.1, 1.0, 12), barkMat, X, 0.5, Z);
      place(new THREE.CircleGeometry(0.9, 12), woodMat, X, 1.01, Z, -Math.PI / 2);
      solid(X - 0.9, 0, Z - 0.9, X + 0.9, 1.0, Z + 0.9);
    } else if (kind === 'tent') {
      place(new THREE.ConeGeometry(1.2, 1.3, 4, 1, true, 0, Math.PI * 1.4), canvasMat, X, 0.65, Z, 0.2, k, 0.15);
      solid(X - 0.8, 0, Z - 0.8, X + 0.8, 1.0, Z + 0.8);
    } else if (kind === 'tower') {
      for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) box(X + dx - 0.08, 0, Z + dz - 0.08, X + dx + 0.08, 6, Z + dz + 0.08, woodMat);
      box(X - 1.2, 6, Z - 1.2, X + 1.2, 6.15, Z + 1.2, woodMat);
      box(X - 1.2, 6.15, Z - 1.2, X + 1.2, 7.0, Z - 1.1, woodMat, false);
      for (let y = 0.5; y < 6; y += 0.5) place(new THREE.BoxGeometry(0.06, 0.06, 1.6), woodMat, X + 0.8, y, Z, 0, 0, 0); // ladder rungs
    }
  }

  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  // Moonlight.
  const moon = new THREE.DirectionalLight(0x8ea0d0, 0.9);
  moon.position.set(FOREST_ORIGIN.x + 30, 60, FOREST_ORIGIN.z - 40);
  moon.target.position.copy(FOREST_ORIGIN);
  group.add(moon, moon.target);

  const _lp = new THREE.Vector3();
  return {
    group, colliders, grid, rows,
    spawns,
    monsterSpawn: grid.center(...grid.nearestWalkable(cellPos([58, 28]))),
    spots,
    // A key's spot: the middle of its cell, just off the ground.
    keyPos: ([x, y]) => new THREE.Vector3(cellX(x), 0.55, cellZ(y)),
    hubDoor,
    exitPos: ex,
    cage: { pos: cc, prisonerPos: cc.clone(), outside: cellPos([HUT.door[0], HUT.door[1] + 1]) },
    lockWorld(out = _lp) { lock.updateWorldMatrix(true, false); return lock.getWorldPosition(out); },
    setKeysIn(n) { holes.forEach((h, i) => h.material.color.setHex(i < n ? 0xffc830 : 0x100800)); },
    openCage(on = true) { doorTarget = on ? 1 : 0; doorCollider.max.y = on ? -10 : CH; },
    openGate(on = true) { gateTarget = on ? 1 : 0; gateCollider.max.y = on ? -10 : 2.2; },
    atHubDoor(head) { return Math.hypot(head.x - hubDoor.x, head.z - hubDoor.z) < 0.9; },
    atExit(p) { return p.z > gz - 1.4 && Math.abs(p.x - ex.x) < 2; },
    tick(t, dt) {
      const f = 0.75 + 0.25 * Math.sin(t * 11) * Math.sin(t * 6.3);
      fireLight.intensity = 5 + 2 * f;
      flames.forEach((fl, i) => { fl.scale.set(1, 0.8 + 0.35 * Math.sin(t * (9 + i * 3) + i), 1); });
      lantern.intensity = Math.sin(t * 17) > 0.95 ? 1 : 3.5;
      hubGlow.material.opacity = 0.5 + 0.2 * Math.sin(t * 2);
      doorOpen += Math.sign(doorTarget - doorOpen) * Math.min(Math.abs(doorTarget - doorOpen), dt * 1.2);
      door.rotation.y = doorOpen * 1.9;
      gateOpen += Math.sign(gateTarget - gateOpen) * Math.min(Math.abs(gateTarget - gateOpen), dt * 0.8);
      for (const l of leaves) l.g.rotation.y = l.sd * gateOpen * 1.6;
    },
  };
}
