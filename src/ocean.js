// HUSH: THE OCEAN (build 155). Jump into the dark opening high in the game modes room and you
// fall out of the sky into the sea: a coral reef that slopes away into the deep. Swim with your
// arms (the same stroke as the Flooded Caves), pick up the trash lying on the sea floor and put
// it in your backpack, then climb the rope back up and sell it at the RECYCLER in the hub.
//
// Trash is worth more the rarer its metal: COPPER < SILVER < GOLD < DIAMOND, and the deeper the
// water, the better the trash. The shallow reef is mostly copper; the deep end has the gold and
// diamonds.
//
// Local coordinates: the water's surface is y 0, the reef starts at z 0 (about 5 m deep) and the
// sea floor slopes down to about 50 m deep at z -140. Placed high up in the world (y 100) so
// locomotion's "fell out of the world" respawn (below y -20) never fires down there.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

export const OCEAN_ORIGIN = new THREE.Vector3(-4000, 100, -4000);
export const AREA = { x0: -260, x1: 260, z0: -660, z1: 8 };   // (build 158: about 20 times bigger than before)
const DZ = AREA.z0 + 148;                                      // the deep cave moved out to the new far end
const ZD = -AREA.z0 - 20;                                     // how far out the floor keeps getting deeper
export const TIERS = [
  { id: 'copper', name: 'COPPER', col: 0xc87533, value: 2, items: ['SODA CAN', 'COPPER PIPE', 'OLD WIRE'] },
  { id: 'silver', name: 'SILVER', col: 0xd8dde2, value: 5, items: ['SILVER FORK', 'OLD PHONE', 'SILVER CUP'] },
  { id: 'gold', name: 'GOLD', col: 0xffc42a, value: 12, items: ['GOLD WATCH', 'GOLD GOBLET', 'GOLD CHAIN'] },
  { id: 'diamond', name: 'DIAMOND', col: 0x8af4ff, value: 30, items: ['DIAMOND RING', 'JEWEL BOX'] },
];
export const PACK_SIZE = 10;
const DROP = new THREE.Vector3(0, 14, -8);           // where you fall in from
const RAFT = new THREE.Vector3(6, 0, -7);             // the raft with the backpack, the goggles, the RECYCLER and the rope up (build 160: much bigger)
const RAFT_W = 7, RAFT_D = 7;
const ROPE = new THREE.Vector3(-2.6, 0, -2.6), RECY = new THREE.Vector3(1.6, 0, -1.6);   // (raft-local)
const ITEM_COUNT = 360;
const DEEP_Z = -250;   // build 161: past here (about 20 m deep and more) is the shark's water

// ---- Build 156: THE DEEP CAVE. In the far (deep) end, a cave mouth in the mountain; the tunnel winds
// down through the rock into a big cavern about 85 m deep, where the best trash is (mostly diamonds).
export const CAVE = {
  R: 3.6,                                                   // tunnel radius
  pts: null,                                                // the tunnel's centre line (set below: needs floorY)
  hall: { c: new THREE.Vector3(0, -82, -216 + DZ), r: new THREE.Vector3(19, 10, 19), floor: -89 },
};
// How deep the sea floor is here (negative y, local).
export function floorY(x, z) {
  const t = THREE.MathUtils.clamp(-z / ZD, 0, 1);
  const bumps = Math.sin(x * 0.21) * Math.cos(z * 0.17) * 1.2 + Math.sin(x * 0.05 + z * 0.08) * 2.0;
  const hills = Math.sin(x * 0.017 + 1) * Math.cos(z * 0.012) * 5 + Math.sin(x * 0.006 - z * 0.004) * 4;   // big rolling hills and valleys
  const trench = -8 * (Math.exp(-((x - 18 - Math.sin(z * 0.01) * 30) ** 2) / 200) + Math.exp(-((x + 150) ** 2) / 400)) * t;   // deep grooves running out to sea
  return Math.min(-3, -5 - 45 * t ** 1.25 + bumps * (0.4 + t) + hills * Math.min(1, t * 3) + trench);
}
{ const f = floorY(0, -143 + DZ);
  CAVE.curve = new THREE.CatmullRomCurve3([[0, f + 3.2, -139], [0, f + 2.4, -147], [2.5, f - 6, -158], [5, -66, -170], [-1, -74, -182], [-4, -80, -193], [0, -84, -204]].map((a) => new THREE.Vector3(a[0], a[1], a[2] + DZ)));
  CAVE.samples = CAVE.curve.getSpacedPoints(160); }
// Where you are: 'tunnel', 'hall' or null (the open sea).
export function caveAt(p) {
  const H = CAVE.hall, q = _c.copy(p).sub(H.c).divide(H.r);
  if (q.lengthSq() < 1 && p.y > H.floor - 0.5) return 'hall';
  let best = Infinity; for (const s of CAVE.samples) best = Math.min(best, s.distanceToSquared(p));
  return best < CAVE.R * CAVE.R ? 'tunnel' : null;
}
export function nearestTunnel(p) { let b = null, bd = Infinity; for (const s of CAVE.samples) { const d = s.distanceToSquared(p); if (d < bd) { bd = d; b = s; } } return b; }
const _c = new THREE.Vector3();
// Which tier of trash turns up at this depth (deeper = better).
export function tierAt(depth, r = Math.random()) {
  const bands = depth > 60 ? [0, 0, 0.35, 1] : depth < 12 ? [0.8, 1, 1, 1] : depth < 24 ? [0.3, 0.8, 1, 1] : depth < 36 ? [0.05, 0.35, 0.88, 1] : [0, 0.1, 0.55, 1];
  return bands.findIndex((b) => r < b);
}
export const packValue = (pack) => pack.reduce((s, t) => s + (TIERS.find((x) => x.id === t)?.value || 0), 0);

// ---- The backpack's contents are kept on the headset (so a reload doesn't lose your haul) ----
const KEY = 'hush-ocean-pack';
export const oceanSave = {
  load() { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { pack: Array.isArray(v.pack) ? v.pack.slice(0, PACK_SIZE) : [], worn: !!v.worn, goggles: !!v.goggles }; } catch { return { pack: [], worn: false, goggles: false }; } },
  save(s) { try { localStorage.setItem(KEY, JSON.stringify({ pack: s.pack, worn: s.worn, goggles: s.goggles })); } catch {} },
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function buildOcean(scene) {
  const root = new THREE.Group(); root.position.copy(OCEAN_ORIGIN); root.visible = false; scene.add(root);
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  let seed = 12345; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- Sea floor: sand, getting darker and bluer the deeper it goes ----
  const W = AREA.x1 - AREA.x0 + 24, D = AREA.z1 - AREA.z0 + 24;
  const fg = new THREE.PlaneGeometry(W, D, 150, 190); fg.rotateX(-Math.PI / 2); fg.translate((AREA.x0 + AREA.x1) / 2, 0, (AREA.z0 + AREA.z1) / 2);
  const P = fg.attributes.position, cols = [];
  const sandA = new THREE.Color(0xe8d8a8), sandB = new THREE.Color(0x3a5a6a), tmp = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = floorY(x, z); P.setY(i, y);
    tmp.copy(sandA).lerp(sandB, THREE.MathUtils.clamp(-y / 50, 0, 1)).multiplyScalar(0.9 + R() * 0.2); cols.push(tmp.r, tmp.g, tmp.b);
  }
  fg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); fg.computeVertexNormals();
  const sandTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 3; for (let y = 10; y < h; y += 22) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.05) * 5); g.stroke(); } });
  sandTex.repeat.set(130, 170);
  root.add(new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: sandTex, vertexColors: true })));

  // ---- Rocky cliffs all round the edge (so the edge is something you can see, not an invisible wall) ----
  const rockM = L(0x4a5660);
  const cliffPts = [];
  const cliff = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 6); for (let i = 0; i <= n; i++) cliffPts.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); };
  cliff(AREA.x0 - 4, AREA.z1 + 4, AREA.x0 - 4, AREA.z0 - 4); cliff(AREA.x1 + 4, AREA.z1 + 4, AREA.x1 + 4, AREA.z0 - 4);
  cliff(AREA.x0 - 4, AREA.z0 - 4, -8, AREA.z0 - 4); cliff(8, AREA.z0 - 4, AREA.x1 + 4, AREA.z0 - 4);   // (a gap for the cave mouth)
  cliff(AREA.x0 - 4, AREA.z1 + 4, AREA.x1 + 4, AREA.z1 + 4);
  { const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockM, cliffPts.length), d = new THREE.Object3D();
    cliffPts.forEach(([x, z], i) => { const sc = 5 + R() * 4; d.position.set(x, floorY(x, z) + 5, z); d.rotation.set(0, R() * 6, 0); d.scale.set(sc, 30 + R() * 20, sc); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    root.add(im); }

  // ---- Build 156: MOUNTAINS all the way round, rising out of the sea (craggy, grassy low down, snow on top) ----
  const mountain = (x, z, r, h, col = 0x5a6258) => {
    const g = new THREE.ConeGeometry(r, h, 11, 6); const P2 = g.attributes.position;
    for (let i = 0; i < P2.count; i++) { const y = P2.getY(i); if (y > h / 2 - 0.01) continue; const k = 1 + (R() - 0.5) * 0.35; P2.setXYZ(i, P2.getX(i) * k, y + (R() - 0.5) * h * 0.06, P2.getZ(i) * k); }
    g.computeVertexNormals();
    const cl = []; const lo = new THREE.Color(col), mid = new THREE.Color(0x6e6a62), snow = new THREE.Color(0xf4f6fa);
    for (let i = 0; i < P2.count; i++) { const f = (P2.getY(i) + h / 2) / h; const c = f > 0.78 ? snow : lo.clone().lerp(mid, Math.min(1, f * 1.6)); cl.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: true })); m.position.set(x, -55 + h / 2, z); m.rotation.y = R() * 6; root.add(m); return m;
  };
  const ring = [];
  for (let z = AREA.z1 + 20; z > AREA.z0 - 40; z -= 55) { ring.push([AREA.x0 - 60 - R() * 20, z]); ring.push([AREA.x1 + 60 + R() * 20, z]); }
  for (let x = AREA.x0 - 40; x < AREA.x1 + 50; x += 60) { ring.push([x, AREA.z1 + 60 + R() * 20]); if (Math.abs(x) > 60) ring.push([x, AREA.z0 - 62 - R() * 20]); }
  for (const [x, z] of ring) mountain(x, z, 55 + R() * 25, 160 + R() * 120, R() < 0.5 ? 0x4e6a48 : 0x5a6258);
  // The big mountain over the cave (the tunnel and cavern are inside it).
  mountain(0, -232 + DZ, 80, 240, 0x505650);
  // Far peaks behind, hazy.
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, d = 620 + R() * 120; mountain(Math.cos(a) * d * 0.8, (AREA.z0 + AREA.z1) / 2 + Math.sin(a) * d, 120 + R() * 60, 300 + R() * 200); }

  // ---- THE DEEP CAVE: the mouth, the winding tunnel and the cavern at the bottom ----
  const caveRock = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5a5650'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const v = 60 + Math.random() * 60; g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.88})`; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 10, 2 + Math.random() * 6); } });
  caveRock.repeat.set(30, 3);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(CAVE.curve, 140, CAVE.R + 0.4, 14, false), new THREE.MeshLambertMaterial({ map: caveRock, side: THREE.DoubleSide }));
  root.add(tube);
  { const hr = CAVE.hall.r, hallMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshLambertMaterial({ map: caveRock.clone(), side: THREE.BackSide }));
    hallMesh.material.map.repeat.set(8, 4); hallMesh.scale.set(hr.x + 0.5, hr.y + 0.5, hr.z + 0.5); hallMesh.position.copy(CAVE.hall.c); root.add(hallMesh);
    const fr = hr.x * Math.sqrt(1 - ((CAVE.hall.c.y - CAVE.hall.floor) / hr.y) ** 2) + 0.6;
    const hf = new THREE.Mesh(new THREE.CircleGeometry(fr, 40), new THREE.MeshLambertMaterial({ map: sandTex, color: 0x8a8a90 })); hf.rotation.x = -Math.PI / 2; hf.position.set(CAVE.hall.c.x, CAVE.hall.floor, CAVE.hall.c.z); root.add(hf);
    CAVE.hall.floorR = fr - 1.2; }
  // Boulders heaped round the mouth, with old mine timbers holding it open and a sign.
  { const mg = new THREE.Group(); mg.position.z = DZ; root.add(mg); const f = floorY(0, -143 + DZ), mouth = new THREE.Vector3(0, f + 3.2, -143);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 1.15 - 0.07, rr = CAVE.R + 2.6 + R() * 2.2, s = 1.4 + R() * 1.4;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockM); m.scale.set(s, s * (0.8 + R() * 0.5), s * 1.6); m.position.set(Math.cos(a) * rr, mouth.y - 2.2 + Math.sin(a) * rr, -145 - R() * 4); m.rotation.set(R(), R(), R()); mg.add(m); }
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockM); const s = 6 + R() * 3; m.scale.set(s * 0.8, s * 1.2, s * 0.8); m.position.set((i < 3 ? -1 : 1) * (12 + (i % 3) * 8), f + 5 + R() * 5, -151 - R() * 4); mg.add(m); }
    const beam = L(0x5a3e22);
    for (const x of [-2.4, 2.4]) { const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 0.35), beam); p2.position.set(x, mouth.y - 1.0, -140); p2.rotation.z = x > 0 ? -0.08 : 0.08; mg.add(p2); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 0.4), beam); top.position.set(0, mouth.y + 1.6, -140); mg.add(top);
    const caveSign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), new THREE.MeshBasicMaterial({ map: canvasTex(512, 166, (g, w, h) => { g.fillStyle = '#1a120a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffb040'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#ffd070'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.fillText('THE DEEP CAVE', w / 2, 72); g.fillStyle = '#ffe8c0'; g.font = '30px sans-serif'; g.fillText('deeper = better trash', w / 2, 128); }) }));
    caveSign.position.set(0, mouth.y + 2.6, -139.6); mg.add(caveSign); }
  // Glowing crystals along the tunnel and all over the cavern (the only light down there).
  const crystals = [];
  { const cg = new THREE.OctahedronGeometry(0.35, 0); cg.scale(0.6, 1.8, 0.6);
    const cm = [0x60f0ff, 0xb070ff, 0x60ffb0].map((c) => new THREE.MeshBasicMaterial({ color: c }));
    const put = (p, n) => { const m = new THREE.Mesh(cg, cm[Math.floor(R() * 3)]); m.position.copy(p); m.lookAt(n); m.rotateX(Math.PI / 2); m.scale.setScalar(0.6 + R() * 1.1); root.add(m); crystals.push(m); };
    for (let i = 14; i < CAVE.samples.length; i += 5) { const c = CAVE.samples[i], a = R() * 6.28, d = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.9 - 0.2, (R() - 0.5) * 0.3).normalize(); put(c.clone().addScaledVector(d, CAVE.R + 0.3), c); }
    const H = CAVE.hall; for (let i = 0; i < 60; i++) { const a = R() * 6.28, el = -0.5 + R() * 1.5, d = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)); const p2 = H.c.clone().add(d.multiply(H.r)); if (p2.y < H.floor) p2.y = H.floor; put(p2, H.c); }
    for (let i = 0; i < 18; i++) { const a = R() * 6.28, d = R() * H.floorR; const m = new THREE.Mesh(cg, cm[Math.floor(R() * 3)]); m.position.set(H.c.x + Math.cos(a) * d, H.floor + 0.3, H.c.z + Math.sin(a) * d); m.scale.setScalar(1 + R() * 1.6); m.rotation.set((R() - 0.5) * 0.6, R() * 6, (R() - 0.5) * 0.6); root.add(m); } }

  // ---- The water's surface (seen from below it shimmers; from above it's a blue sea) ----
  const waveTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3aa8e0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.ellipse(x, y, 8 + Math.random() * 20, 3 + Math.random() * 6, 0, 0, 7); g.stroke(); } });
  waveTex.repeat.set(24, 24);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(W + 400, D + 400), new THREE.MeshBasicMaterial({ map: waveTex, color: 0x2a3a5a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: true }));   // (build 157: night: a dark sea)
  surf.rotation.x = -Math.PI / 2; surf.position.set(0, 0, (AREA.z0 + AREA.z1) / 2); root.add(surf);

  // ---- Build 157: NIGHT. Stars and a moon over the dark sea (they don't fade in the fog, so you see them from the surface) ----
  { const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, el = 0.08 + Math.pow(Math.random(), 0.7) * 1.45, r = 1400; pos.set([Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r, -330 + Math.sin(a) * Math.cos(el) * r], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    root.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })));
    const moon = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({ color: 0xe8f0ff, fog: false })); moon.position.set(-400, 750, -1300); moon.lookAt(0, 0, -330); root.add(moon);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: 0x6080b0, transparent: true, opacity: 0.18, fog: false, depthWrite: false })); halo.position.copy(moon.position).multiplyScalar(1.01); halo.lookAt(0, 0, -330); root.add(halo); }

  // ---- Coral reef (instanced: lots of it, cheap to draw). Thick on the shallow reef, thinner deep down ----
  const coralCols = [0xff6a8a, 0xff8a30, 0xa050e0, 0xffd040, 0xe83040, 0x30c8b0, 0xff50c0, 0x60a0ff];
  // Coral shapes, each made of several pieces merged into one (so a whole clump is one instance).
  const M4 = (x, y, z, rx, rz, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));
  const part = (g, m) => { const c = g.clone(); c.applyMatrix4(m); return c; };
  const branchy = (() => { const out = [], cone = new THREE.CylinderGeometry(0.03, 0.08, 0.9, 6); cone.translate(0, 0.45, 0);
    out.push(part(cone, M4(0, 0, 0, 0, 0)));
    for (let k = 0; k < 6; k++) { const a = k * 1.05; out.push(part(cone, M4(Math.cos(a) * 0.05, 0.15 + (k % 3) * 0.15, Math.sin(a) * 0.05, Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0.8, 0.8, 0.8))); }
    const tip = new THREE.SphereGeometry(0.05, 6, 4); for (let k = 0; k < 6; k++) { const a = k * 1.05; out.push(part(tip, M4(Math.cos(a) * 0.45, 0.78, Math.sin(a) * 0.45, 0, 0))); }
    return mergeGeometries(out.map((g) => g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g)); })();
  const tubes = (() => { const out = []; for (let k = 0; k < 5; k++) { const h = 0.5 + (k % 3) * 0.35, g = new THREE.CylinderGeometry(0.09, 0.12, h, 8, 1, true); g.translate(0, h / 2, 0); out.push(part(g, M4(Math.cos(k * 1.3) * 0.16, 0, Math.sin(k * 1.3) * 0.16, Math.sin(k) * 0.15, Math.cos(k) * 0.15))); }
    return mergeGeometries(out.map((g) => (g.index ? g.toNonIndexed() : g))); })();
  const fan = (() => { const g = new THREE.CircleGeometry(0.8, 14, 0, Math.PI); g.translate(0, 0.1, 0); const stem = new THREE.CylinderGeometry(0.03, 0.04, 0.3, 5); stem.translate(0, 0.05, 0);
    return mergeGeometries([g.toNonIndexed(), stem.toNonIndexed()]); })();
  const brain = (() => { const g = new THREE.SphereGeometry(0.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2); const P2 = g.attributes.position;
    for (let i = 0; i < P2.count; i++) { const x = P2.getX(i), y = P2.getY(i), z = P2.getZ(i), r = 1 + 0.06 * Math.sin(x * 22) * Math.sin(z * 22); P2.setXYZ(i, x * r, y * r * 0.75, z * r); } g.computeVertexNormals(); return g; })();
  const anemone = (() => { const out = [new THREE.CylinderGeometry(0.16, 0.2, 0.22, 10).toNonIndexed()]; const t = new THREE.CylinderGeometry(0.012, 0.025, 0.35, 4);
    for (let k = 0; k < 14; k++) { const a = k * 0.45, r = 0.05 + (k % 3) * 0.04; out.push(part(t.toNonIndexed(), M4(Math.cos(a) * r, 0.25, Math.sin(a) * r, Math.sin(a) * 0.5, Math.cos(a) * 0.5))); } return mergeGeometries(out); })();
  const kinds = [
    { geo: branchy, n: 5200, s: [0.7, 1.8] },
    { geo: brain, n: 2600, s: [0.6, 1.6] },
    { geo: tubes, n: 3400, s: [0.6, 1.5], side: THREE.DoubleSide },
    { geo: fan, n: 2400, s: [0.6, 1.4], side: THREE.DoubleSide, upright: true },
    { geo: anemone, n: 2600, s: [0.8, 1.8] },
    { geo: new THREE.DodecahedronGeometry(0.8, 0), n: 2000, s: [0.4, 2.0], scatter: true, col: 0x6a7278, rock: true },
    { geo: (() => { const g = new THREE.PlaneGeometry(0.25, 2.4, 1, 4); g.translate(0, 1.2, 0); return g; })(), n: 1800, s: [0.7, 1.9], scatter: true, col: 0x2a8a3a, side: THREE.DoubleSide, upright: true },
  ];
  // Reef patches: thick clumps on the shallow reef, fewer and smaller out in the deep.
  const patches = [];
  for (let i = 0; i < 780; i++) { const deep = i > 560; const x = AREA.x0 + 4 + R() * (AREA.x1 - AREA.x0 - 8), z = deep ? -300 - R() * (-AREA.z0 - 310) : 2 - Math.pow(R(), 1.2) * 300; if (Math.hypot(x - RAFT.x, z - RAFT.z) > 5) patches.push({ x, z, r: deep ? 2 + R() * 3 : 3 + R() * 5 }); }
  // Build 158: the reef is cut into 80 m squares, and only the squares near you are drawn (the ocean is huge now).
  const CH = 80, chunks = new Map(), dummy = new THREE.Object3D(), icol = new THREE.Color();
  const chunkOf = (x, z) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let c = chunks.get(k); if (!c) { c = { x: (Math.floor(x / CH) + 0.5) * CH, z: (Math.floor(z / CH) + 0.5) * CH, lists: kinds.map(() => []), meshes: [] }; chunks.set(k, c); } return c; };
  kinds.forEach((k, ki) => {
    for (let i = 0; i < k.n; i++) {
      let x, z;
      if (k.scatter) { x = AREA.x0 + R() * (AREA.x1 - AREA.x0); z = AREA.z1 - Math.pow(R(), k.rock ? 1 : 1.6) * (AREA.z1 - AREA.z0); }
      else { const pt = patches[Math.floor(R() * patches.length)], a = R() * 6.28, d = Math.sqrt(R()) * pt.r; x = pt.x + Math.cos(a) * d; z = pt.z + Math.sin(a) * d; }
      const sc = k.s[0] + R() * (k.s[1] - k.s[0]);
      dummy.position.set(x, floorY(x, z) + (k.rock ? sc * 0.25 : -0.05), z);
      if (k.rock) dummy.rotation.set(R() * 3, R() * 3, R() * 3); else dummy.rotation.set(k.upright ? 0 : (R() - 0.5) * 0.3, R() * 6.28, (R() - 0.5) * 0.3);
      dummy.scale.set(sc, k.rock ? sc * 0.7 : sc, sc); dummy.updateMatrix();
      const col = k.col ? icol.setHex(k.col).multiplyScalar(0.8 + R() * 0.4) : icol.setHex(coralCols[Math.floor(R() * coralCols.length)]).multiplyScalar(0.6 + 0.4 * THREE.MathUtils.clamp(1 + floorY(x, z) / 40, 0, 1));
      chunkOf(x, z).lists[ki].push([dummy.matrix.clone(), col.clone()]);
    }
  });
  const kindMats = kinds.map((k) => L(0xffffff, { side: k.side || THREE.FrontSide }));
  for (const c of chunks.values()) {
    c.g = new THREE.Group(); root.add(c.g);
    c.lists.forEach((list, ki) => { if (!list.length) return; const im = new THREE.InstancedMesh(kinds[ki].geo, kindMats[ki], list.length); list.forEach(([m, col], i) => { im.setMatrixAt(i, m); im.setColorAt(i, col); }); im.computeBoundingSphere(); c.g.add(im); });
    delete c.lists;
  }

  // ---- Fish: little schools circling over the reef ----
  const fishGeo = new THREE.ConeGeometry(0.09, 0.32, 5); fishGeo.rotateX(Math.PI / 2);
  const schools = [];
  for (let k = 0; k < 28; k++) {
    const im = new THREE.InstancedMesh(fishGeo, L([0xffd020, 0x30a0ff, 0xff7030, 0xf0f0f0, 0xff4080, 0x40e0a0, 0xa0a0ff][k % 7]), 14);
    const cz = -8 - Math.pow(R(), 1.5) * (-AREA.z0 - 30), cx = AREA.x0 + 10 + R() * (AREA.x1 - AREA.x0 - 20);
    schools.push({ im, c: new THREE.Vector3(cx, floorY(cx, cz) + 2 + R() * 4, cz), r: 3 + R() * 5, sp: 0.3 + R() * 0.4, off: [...Array(14)].map(() => [R() * 6, (R() - 0.5) * 1.5, (R() - 0.5) * 1.2]) });
    root.add(im);
  }

  // ---- The raft, the backpack on it, and the rope up into the sky (the way home) ----
  const wood = L(0x8a6438);
  const raft = new THREE.Group(); raft.position.copy(RAFT); root.add(raft);
  // Build 160: a big raft (7 x 7 m): logs lashed across two beams, barrels at the corners.
  { const logG = new THREE.CylinderGeometry(0.16, 0.16, RAFT_W, 8); logG.rotateZ(Math.PI / 2);
    const n = Math.round(RAFT_D / 0.32), logs = new THREE.InstancedMesh(logG, wood, n), d = new THREE.Object3D();
    for (let i = 0; i < n; i++) { d.position.set((i % 2) * 0.1 - 0.05, 0.05, -RAFT_D / 2 + 0.16 + i * 0.32); d.rotation.set(0, 0, 0); d.updateMatrix(); logs.setMatrixAt(i, d.matrix); }
    raft.add(logs);
    for (const x of [-RAFT_W / 2 + 0.6, RAFT_W / 2 - 0.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, RAFT_D), L(0x6a4a28)); b.position.set(x, 0.24, 0); raft.add(b); }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 12), L(0x7a5030)); br.position.set(x * (RAFT_W / 2 - 0.45), 0.55, z * (RAFT_D / 2 - 0.45)); raft.add(br); } }
  const pack = new THREE.Group(); pack.position.set(-1.2, 0.42, 1.6); raft.add(pack);
  { const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.26), L(0x2a6a3a)); pack.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.28), L(0x1e4a2a)); flap.position.y = 0.22; pack.add(flap);
    for (const x of [-0.13, 0.13]) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12, Math.PI), L(0x1a1a1a)); s.position.set(x, 0.05, -0.15); s.rotation.y = Math.PI / 2; pack.add(s); } }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 80, 8), L(0xd8c090)); rope.position.set(ROPE.x, 40, ROPE.z); raft.add(rope);
  for (let y = 0.6; y < 6; y += 0.7) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), L(0xc0a070)); k.position.set(ROPE.x, y, ROPE.z); raft.add(k); }
  const signTex = canvasTex(512, 200, (g, w, h) => { g.fillStyle = '#10202a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd040'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#ffd040'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('GRAB THE ROPE', w / 2, 75); g.fillStyle = '#e0f0ff'; g.font = '30px sans-serif'; g.fillText('to climb back up to the hub', w / 2, 125); g.fillText('(sell trash at the RECYCLER first!)', w / 2, 165); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), new THREE.MeshBasicMaterial({ map: signTex })); sign.position.set(ROPE.x, 1.6, ROPE.z + 0.35); raft.add(sign);
  const packSign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.35), new THREE.MeshBasicMaterial({ map: canvasTex(512, 150, (g, w, h) => { g.fillStyle = '#102a18'; g.fillRect(0, 0, w, h); g.fillStyle = '#80ff90'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.fillText('BACKPACK: GRAB IT', w / 2, 95); }) }));
  packSign.position.set(-1.2, 0.95, 1.8); raft.add(packSign);
  // Build 157: the X-RAY GOGGLES, on the raft next to the backpack.
  const goggles = new THREE.Group(); goggles.position.set(0.4, 0.3, 2.0); raft.add(goggles);
  { const lensM = new THREE.MeshBasicMaterial({ color: 0x40ff70 }), frameM = L(0x1a1a1a);
    for (const x of [-0.08, 0.08]) { const f = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 8, 16), frameM); f.position.x = x; goggles.add(f); const l = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), lensM); l.position.set(x, 0, 0.005); goggles.add(l); }
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 20, Math.PI), L(0x303a30)); strap.rotation.x = Math.PI / 2; strap.position.z = -0.01; goggles.add(strap);
    goggles.rotation.x = -1.2;
    const gs = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), new THREE.MeshBasicMaterial({ map: canvasTex(512, 150, (g, w, h) => { g.fillStyle = '#0a2a10'; g.fillRect(0, 0, w, h); g.fillStyle = '#60ff80'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('X-RAY GOGGLES', w / 2, 70); g.font = '30px sans-serif'; g.fillText('they beep near trash (A / X)', w / 2, 120); }) }));
    gs.position.set(0.4, 0.75, 2.2); raft.add(gs); }
  // Build 160: THE RECYCLER, right here on the raft (swim up to it, or stand next to it, to sell your trash).
  const recycler = new THREE.Group(); recycler.position.copy(RECY); raft.add(recycler);
  { const gM = L(0x2a7a3a), dM = L(0x1a3a22);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.9, 1.1), gM); body.position.y = 0.2 + 0.95; recycler.add(body);
    const hop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.9), dM); hop.position.y = 2.25; recycler.add(hop);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.55), new THREE.MeshBasicMaterial({ map: canvasTex(512, 220, (g, w, h) => { g.fillStyle = '#081a0c'; g.fillRect(0, 0, w, h); g.fillStyle = '#80ff90'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.fillText('RECYCLER', w / 2, 80); g.font = '34px sans-serif'; g.fillText('come close to sell', w / 2, 140); g.fillText('your backpack', w / 2, 185); }) }));
    scr.position.set(0, 1.55, 0.56); recycler.add(scr);
    [0xc87533, 0xd8dde2, 0xffc42a].forEach((c, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.05), L(c)); b.position.set(-0.55 + i * 0.55, 0.55, 0.57); recycler.add(b); });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0x60ff70 })); lamp.position.set(0.7, 2.55, 0); recycler.add(lamp); }

  // ---- Trash on the sea floor ----
  const itemMats = TIERS.map((t) => new THREE.MeshStandardMaterial({ color: t.col, metalness: 0.75, roughness: 0.3, emissive: t.col, emissiveIntensity: 0.06 }));   // (dull in the dark: the X-ray goggles beep when you're near)
  const shapes = [
    () => new THREE.CylinderGeometry(0.07, 0.07, 0.24, 12),           // can / cup
    () => new THREE.TorusGeometry(0.12, 0.035, 8, 16),                 // watch / chain / ring
    () => new THREE.BoxGeometry(0.2, 0.05, 0.32),                      // phone / box
    () => new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8),              // pipe / fork
  ];
  const gem = new THREE.OctahedronGeometry(0.07);
  const items = [];
  function placeItem(it) {
    let x, z, y, tier;
    if (it.cave) {   // build 156: in the deep cave, on the cavern floor or along the bottom of the tunnel
      const H = CAVE.hall;
      if (R() < 0.65) { const a = R() * 6.28, d = Math.sqrt(R()) * H.floorR; x = H.c.x + Math.cos(a) * d; z = H.c.z + Math.sin(a) * d; y = H.floor; }
      else { const c = CAVE.samples[30 + Math.floor(R() * (CAVE.samples.length - 32))]; x = c.x + (R() - 0.5) * 2; z = c.z; y = c.y - CAVE.R + 0.9; }
    } else { x = AREA.x0 + 3 + R() * (AREA.x1 - AREA.x0 - 6); z = AREA.z1 - 6 - R() * (AREA.z1 - AREA.z0 - 10); y = floorY(x, z); }
    tier = tierAt(-y, R());
    if (it.mesh) it.g.remove(it.mesh);
    const geo = shapes[Math.floor(R() * shapes.length)]();
    it.mesh = new THREE.Mesh(geo, itemMats[tier]); it.mesh.rotation.set(R() * 3, R() * 3, R() * 3);
    if (tier === 3) { const gm = new THREE.Mesh(gem, itemMats[3]); gm.position.y = 0.12; it.mesh.add(gm); }
    it.mesh.scale.setScalar(1.6); it.g.add(it.mesh); it.g.position.set(x, y + 0.2, z); it.g.visible = true;
    Object.assign(it, { tier, name: TIERS[tier].items[Math.floor(R() * TIERS[tier].items.length)], taken: false, back: 0 });
    it.glow.material = glowMats[tier];
  }
  const glowTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const glowMats = TIERS.map((t) => new THREE.SpriteMaterial({ map: glowTex, color: t.col, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (let i = 0; i < ITEM_COUNT; i++) { const g = new THREE.Group(); root.add(g); const glow = new THREE.Sprite(glowMats[0]); glow.scale.setScalar(1.5); g.add(glow);  const it = { g, glow }; placeItem(it); items.push(it); }
  for (let i = 0; i < 22; i++) { const g = new THREE.Group(); root.add(g); const glow = new THREE.Sprite(glowMats[0]); glow.scale.setScalar(1.5); g.add(glow);  const it = { g, glow, cave: true }; placeItem(it); items.push(it); }

  // ---- Build 161: THE SHARK. It lives in the deep water (far from the raft) and hunts anyone who swims out there.
  const shark = new THREE.Group(); root.add(shark);
  { const top = L(0x5a6470), belly = L(0xe4e6e2), dark = new THREE.MeshBasicMaterial({ color: 0x050505 }), gum = L(0x5a1818), tooth = L(0xf4f0e0);
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), top); body.scale.set(0.62, 0.7, 2.1); shark.add(body);
    const bel = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), belly); bel.scale.set(0.6, 0.66, 2.05); bel.position.y = -0.02; shark.add(bel);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), top); snout.scale.set(0.45, 0.42, 0.9); snout.position.set(0, 0.08, 1.6); shark.add(snout);
    // the mouth: open a little, rows of teeth
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.2), gum); mouth.scale.set(0.42, 0.5, 0.6); mouth.position.set(0, -0.12, 1.55); shark.add(mouth);
    const tg = new THREE.ConeGeometry(0.035, 0.11, 4);
    for (let k = 0; k < 14; k++) { const a = -1.2 + k * (2.4 / 13); const t1 = new THREE.Mesh(tg, tooth); t1.position.set(Math.sin(a) * 0.36, -0.13, 1.55 + Math.cos(a) * 0.5); t1.rotation.x = Math.PI; shark.add(t1); const t2 = new THREE.Mesh(tg, tooth); t2.position.set(Math.sin(a) * 0.33, -0.28, 1.5 + Math.cos(a) * 0.45); shark.add(t2); }
    for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dark); e.position.set(x * 0.36, 0.14, 1.45); shark.add(e);
      for (let g = 0; g < 4; g++) { const gill = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, 0.03), dark); gill.position.set(x * 0.6, 0.0, 0.85 - g * 0.13); gill.rotation.z = x * 0.15; shark.add(gill); } }
    const fin = (w, h, d) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(d, 0); sh.lineTo(-w * 0.35, h); sh.lineTo(0, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }); g.translate(0, 0, -0.03); g.rotateY(-Math.PI / 2); return g; };
    const dorsal = new THREE.Mesh(fin(0.9, 0.9, 0.9), top); dorsal.position.set(0, 0.55, 0.2); shark.add(dorsal);
    for (const x of [-1, 1]) { const pf = new THREE.Mesh(fin(0.7, 0.75, 0.6), top); pf.position.set(x * 0.45, -0.3, 0.7); pf.rotation.z = x * 1.9; pf.rotation.y = x * 0.4; shark.add(pf); }
    const tail = new THREE.Group(); tail.position.set(0, 0, -1.9); shark.add(tail); shark.userData.tail = tail;
    const stalk = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), top); stalk.scale.set(0.22, 0.28, 0.7); stalk.position.z = -0.3; tail.add(stalk);
    const up = new THREE.Mesh(fin(0.9, 1.1, 0.5), top); up.position.set(0, 0.05, -0.75); up.rotation.x = -0.5; tail.add(up);
    const lo = new THREE.Mesh(fin(0.6, 0.7, 0.4), top); lo.position.set(0, -0.05, -0.75); lo.rotation.x = Math.PI + 0.6; tail.add(lo); }
  shark.scale.setScalar(1.3);

  const W2 = (v) => v.clone().add(OCEAN_ORIGIN);
  return {
    root, items, raft, pack, goggles, rope, shark, surfaceY: OCEAN_ORIGIN.y,
    // Build 158: only the reef squares near you are drawn.
    cull(headLocal) { const r = headLocal.y > -0.5 ? 60 : 35; for (const c of chunks.values()) c.g.visible = Math.hypot(Math.max(0, Math.abs(c.x - headLocal.x) - CH / 2), Math.max(0, Math.abs(c.z - headLocal.z) - CH / 2)) < r; },
    dropPoint: W2(DROP), raftWorld: W2(RAFT), ropeWorld: W2(RAFT.clone().add(ROPE)), recyclerWorld: W2(RAFT.clone().add(RECY)),
    colliders: [new THREE.Box3(W2(RAFT).add(new THREE.Vector3(-RAFT_W / 2, -0.15, -RAFT_D / 2)), W2(RAFT).add(new THREE.Vector3(RAFT_W / 2, 0.22, RAFT_D / 2))),
      new THREE.Box3(W2(RAFT.clone().add(RECY)).add(new THREE.Vector3(-0.9, 0.2, -0.55)), W2(RAFT.clone().add(RECY)).add(new THREE.Vector3(0.9, 2.45, 0.55)))],
    placeItem,
    tick(t) {
      waveTex.offset.set(t * 0.01, t * 0.007);
      for (const s of schools) {
        for (let i = 0; i < 14; i++) { const [o, dy, dr] = s.off[i], a = t * s.sp + o * 0.15;
          dummy.position.set(s.c.x + Math.cos(a) * (s.r + dr), s.c.y + dy + Math.sin(t * 1.3 + o) * 0.2, s.c.z + Math.sin(a) * (s.r + dr));
          dummy.rotation.set(0, -a, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); s.im.setMatrixAt(i, dummy.matrix); }
        s.im.instanceMatrix.needsUpdate = true;
      }
      for (const it of items) if (!it.taken) it.mesh.rotation.y += 0.01;
    },
  };
}

// ---- The game logic: swimming in and out of the water, picking things up, the backpack ----
export class Ocean {
  constructor(world, host) {
    this.w = world; this.h = host; this.active = false; this.under = false;
    const s = oceanSave.load(); this.pack = s.pack; this.worn = s.worn; this.hasGoggles = s.goggles; this.xray = false; this.axPrev = [false, false]; this.beepT = 0; this.swim = false;
  }
  save() { oceanSave.save({ pack: this.pack, worn: this.worn, goggles: this.hasGoggles }); }
  enter() {
    this.active = true; this.w.root.visible = true; this.under = false; this.climb = 0;
    this.w.pack.visible = !this.worn; this.w.goggles.visible = !this.hasGoggles; this.xray = this.hasGoggles;
    this.h.teleport(this.w.dropPoint);
    this.h.loco.velocity.set(0, -6, 0);
    this.resetShark();
    this.fresh = 2;   // (the frame you fell in on can still move you: put you at the drop point again next frame)
  }
  // ---- Build 161: the shark ----
  resetShark() { const sh = this.w.shark; sh.position.set(0, -25, -420); this.sk = { mode: 'patrol', goal: new THREE.Vector3(), t: 0, bite: 0, tailT: 0, lunge: 0 }; this.newGoal(); }
  newGoal() { const x = AREA.x0 + 20 + Math.random() * (AREA.x1 - AREA.x0 - 40), z = DEEP_Z - 20 - Math.random() * (-AREA.z0 + DEEP_Z - 40); this.sk.goal.set(x, floorY(x, z) + 3 + Math.random() * 10, z); }
  updateShark(dt, t, head) {
    const sh = this.w.shark, sk = this.sk, O = OCEAN_ORIGIN, hl = _s1.set(head.x - O.x, head.y - O.y, head.z - O.z);
    const depth = -hl.y, inDeep = this.under && hl.z < DEEP_Z + 30 && depth > 10 && !this.inCave;
    const dist = sh.position.distanceTo(hl);
    sk.bite = Math.max(0, sk.bite - dt);
    if (sk.mode === 'patrol' && inDeep && dist < 40 && sk.bite <= 0) { sk.mode = 'chase'; this.h.sound.growl?.(); this.h.pulse(0, 0.8, 300); this.h.pulse(1, 0.8, 300); this.h.hud.announce(['SHARK!', 'Swim back to shallow water!'], 3, '#ff4040'); }
    if (sk.mode === 'chase' && (!inDeep || dist > 70)) { sk.mode = 'patrol'; this.newGoal(); }
    let target = sk.goal, speed = 3;
    if (sk.mode === 'chase') { target = hl; speed = 4.4; if (dist < 7 && sk.lunge <= 0) sk.lunge = 0.7; }
    if (sk.lunge > 0) { sk.lunge -= dt; speed = 8; }
    const dir = _s2.copy(target).sub(sh.position); const dl = dir.length();
    if (sk.mode === 'patrol' && dl < 4) this.newGoal();
    if (dl > 0.01) {
      dir.divideScalar(dl);
      _look.position.copy(sh.position); _look.lookAt(target);   // turn toward the target at a fixed rate, then swim forward
      sh.quaternion.rotateTowards(_look.quaternion, dt * (sk.mode === 'chase' ? 2.2 : 0.9));
      sh.position.addScaledVector(_s4.set(0, 0, 1).applyQuaternion(sh.quaternion), speed * dt);
    }
    // stay in the water: above the sea floor, below the surface, inside the cliffs
    const fy = floorY(sh.position.x, sh.position.z) + 1.5; if (sh.position.y < fy) sh.position.y = fy; if (sh.position.y > -1.5) sh.position.y = -1.5;
    sh.position.x = THREE.MathUtils.clamp(sh.position.x, AREA.x0 + 4, AREA.x1 - 4); sh.position.z = THREE.MathUtils.clamp(sh.position.z, AREA.z0 + 4, AREA.z1 - 20);
    sk.tailT += dt * (speed * 1.6); sh.userData.tail.rotation.y = Math.sin(sk.tailT) * 0.45;
    // THE BITE: you lose half your backpack and wake up back at the raft.
    if (sk.mode === 'chase' && dist < 2.4 && sk.bite <= 0) {
      const lost = Math.ceil(this.pack.length / 2); this.pack.splice(this.pack.length - lost, lost); this.save();
      this.h.bite(); sk.bite = 6; sk.mode = 'patrol'; sk.lunge = 0; this.newGoal();
      this.h.hud.announce(['THE SHARK GOT YOU!', lost ? `You lost ${lost} thing${lost > 1 ? 's' : ''} from your backpack` : 'Stay out of the deep water...'], 4, '#ff3030');
      this.h.teleport(this.w.dropPoint); this.h.loco.velocity.set(0, -6, 0);
      return true;
    }
    return false;
  }
  leave() { this.xray = false; this.active = false; this.w.root.visible = false; this.under = false; }
  // hands: [{ pos, gripDown, grip }]. Returns 'home' when you climb the rope.
  update(dt, t, head, hands) {
    if (!this.active) return null;
    const w = this.w, loco = this.h.loco, O = OCEAN_ORIGIN;
    if (this.fresh > 0) { this.fresh--; this.h.teleport(w.dropPoint); loco.velocity.set(0, -6, 0); return null; }
    if (this.updateShark(dt, t, head)) return null;
    w.tick(t); w.cull(_v.set(head.x - O.x, head.y - O.y, head.z - O.z));
    const lx = head.x - O.x, lz = head.z - O.z;
    const body = loco.cfg.bodyLength ?? 0.75;
    const mid = _m.set(lx, head.y - O.y - body * 0.5, lz);   // the middle of your body (local)
    const where = caveAt(mid); this.inCave = where;
    const push = (dx, dy, dz) => { loco.rig.x += dx; loco.rig.y += dy; loco.rig.z += dz; const n = _n.set(dx, dy, dz); const l = n.length(); if (l > 1e-5) { n.divideScalar(l); const vn = loco.velocity.dot(n); if (vn < 0) loco.velocity.addScaledVector(n, -vn); } };
    if (where === 'hall') {   // the cavern: a flat floor, the rock dome all round
      const H = CAVE.hall;
      if (head.y - O.y - body < H.floor + 0.05) push(0, H.floor + 0.05 - (head.y - O.y - body), 0);
      const q = _c2.copy(mid).sub(H.c).divide(_r.copy(H.r).subScalar(0.6)); const L2 = q.length();
      if (L2 > 1) { const tgt = q.divideScalar(L2).multiply(_r).add(H.c); push(tgt.x - mid.x, tgt.y - mid.y, tgt.z - mid.z); }
    } else if (where === 'tunnel' && (lz < AREA.z0 + 2 || mid.y < floorY(lx, lz))) {   // in the tunnel: keep inside the rock tube
      const c = nearestTunnel(mid), d = _c2.copy(mid).sub(c), L2 = d.length(), lim = CAVE.R - 0.7;
      if (L2 > lim) { d.multiplyScalar(lim / L2 - 1); push(d.x, d.y, d.z); }
    } else {
      // The sea floor: you can't sink through it.
      const fy = O.y + floorY(lx, lz);
      if (head.y - body < fy + 0.05) { loco.rig.y += fy + 0.05 - (head.y - body); if (loco.velocity.y < 0) loco.velocity.y = 0; }
      // The cliffs round the edge (the cave mouth is a gap in them: swim into it and you're in the tunnel).
      const cx = THREE.MathUtils.clamp(lx, AREA.x0, AREA.x1), cz = THREE.MathUtils.clamp(lz, AREA.z0, AREA.z1);
      if (cx !== lx || cz !== lz) { loco.rig.x += cx - lx; loco.rig.z += cz - lz; loco.velocity.x *= 0.3; loco.velocity.z *= 0.3; }
    }
    // In and out of the water.
    const under = head.y < O.y - 0.1;
    this.swim = head.y < O.y + 0.35;   // (build 158: you can swim along at the surface too, not only under it)
    if (under && !this.under) { this.h.splash(loco.velocity.y); loco.velocity.multiplyScalar(0.35); }
    this.under = under;
    if (!under && head.y < O.y + 0.6 && loco.velocity.y < 0) loco.velocity.y *= 0.5;   // bobbing at the surface
    // Hands: grab the backpack, the rope, or trash.
    // X-ray goggles: A / X turns them on and off.
    for (let i = 0; i < 2; i++) { const a = !!hands[i]?.ax; if (a && !this.axPrev[i] && this.hasGoggles) { this.xray = !this.xray; this.h.sound.beep(this.xray ? 880 : 440, 0.08, 0.15, 'square'); this.h.hud.toast(this.xray ? 'GOGGLES ON' : 'GOGGLES OFF', 1.5, '#60ff80'); } this.axPrev[i] = a; }
    // Build 158: the goggles don't show where trash is: they BEEP, faster and higher the closer you get (hot and cold).
    if (this.xray && this.hasGoggles) {
      let nd = Infinity; const hl = _v.set(head.x - O.x, head.y - O.y, head.z - O.z);
      for (const it of w.items) if (!it.taken) { const d = it.g.position.distanceTo(hl); if (d < nd) nd = d; }
      this.near = nd;
      if (nd < 25 && (this.beepT -= dt) <= 0) {
        this.beepT = 0.1 + (nd / 25) * 1.3;
        this.h.sound.beep(1300 - nd * 28, 0.05, 0.13, 'sine');
        if (nd < 4) { this.h.pulse(0, 0.15, 25); this.h.pulse(1, 0.15, 25); }
      }
    }
    for (let i = 0; i < 2; i++) {
      const hd = hands[i]; if (!hd || !hd.gripDown) continue;
      if (!this.hasGoggles && hd.pos.distanceTo(w.goggles.getWorldPosition(_v)) < 0.5) {
        this.hasGoggles = true; this.xray = true; w.goggles.visible = false; this.save();
        this.h.sound.chime(); this.h.pulse(i, 0.5, 80);
        this.h.hud.announce(['X-RAY GOGGLES ON', 'They beep faster the closer you get to trash. A / X: on-off'], 4, '#60ff80');
        continue;
      }
      const p = hd.pos;
      if (!this.worn && p.distanceTo(w.pack.getWorldPosition(_v)) < 0.55) {
        this.worn = true; w.pack.visible = false; this.save();
        this.h.sound.chime(); this.h.pulse(i, 0.5, 80);
        this.h.hud.announce(['BACKPACK ON', `Holds ${PACK_SIZE} things. Pick up trash: the deeper, the better.`], 4, '#80ff90');
        continue;
      }
      const rx = w.ropeWorld.x, rz = w.ropeWorld.z;
      if (Math.hypot(p.x - rx, p.z - rz) < 0.35 && p.y > O.y - 0.5 && p.y < O.y + 7) { this.h.sound.chime(); return 'home'; }
      let best = null, bd = 0.55;
      for (const it of w.items) { if (it.taken) continue; const d = p.distanceTo(_c2.copy(it.g.position).add(O)); if (d < bd) { bd = d; best = it; } }
      if (best) {
        if (!this.worn) { this.h.sound.beep(180, 0.15, 0.15); this.h.hud.announce(['PUT ON THE BACKPACK FIRST', 'It is on the raft, next to the RECYCLER'], 3, '#ffb060'); continue; }
        if (this.pack.length >= PACK_SIZE) { this.h.sound.beep(160, 0.2, 0.15); this.h.hud.announce(['BACKPACK FULL', 'Swim back to the raft and sell it at the RECYCLER'], 3, '#ffb060'); continue; }
        const T = TIERS[best.tier];
        this.pack.push(T.id); this.save();
        best.taken = true; best.g.visible = false; best.back = 45;
        this.h.sound.beep(400 + best.tier * 180, 0.1, 0.18, 'triangle'); this.h.pulse(i, 0.4, 60);
        this.h.hud.toast(`+ ${T.name}: ${best.name}   (${this.pack.length}/${PACK_SIZE}, worth ${packValue(this.pack)})`, 2.5, '#' + new THREE.Color(T.col).getHexString());
      }
    }
    // Build 160: the RECYCLER on the raft: come close with trash in your backpack and it pays you.
    const rw = w.recyclerWorld, nearR = Math.hypot(head.x - rw.x, head.z - rw.z) < 2.3 && head.y > O.y - 1.5 && head.y < O.y + 4;
    if (nearR && !this.nearR && this.pack.length) { const r = this.sell(); this.h.sound.chime(); this.h.pulse(0, 0.6, 200); this.h.pulse(1, 0.6, 200); this.h.earn(r.coins, 'OCEAN TRASH'); this.h.hud.announce(['RECYCLED!', `${r.n} things for ${r.coins} coins`], 4, '#80ff90'); }
    this.nearR = nearR;
    // Picked-up trash comes back after a while (somewhere else).
    for (const it of w.items) if (it.taken && (it.back -= dt) <= 0) w.placeItem(it);
    return null;
  }
  // At the RECYCLER in the hub: turn the backpack's trash into coins.
  sell() {
    if (!this.pack.length) return 0;
    const v = packValue(this.pack), n = this.pack.length; this.pack = []; this.save();
    return { coins: v, n };
  }
}
const _look = new THREE.Object3D(), _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _s3 = new THREE.Vector3(), _s4 = new THREE.Vector3();
const _v = new THREE.Vector3(), _m = new THREE.Vector3(), _n = new THREE.Vector3(), _c2 = new THREE.Vector3(), _r = new THREE.Vector3();
