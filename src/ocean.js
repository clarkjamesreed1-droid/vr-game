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
export const AREA = { x0: -58, x1: 58, z0: -148, z1: 8 };
export const TIERS = [
  { id: 'copper', name: 'COPPER', col: 0xc87533, value: 2, items: ['SODA CAN', 'COPPER PIPE', 'OLD WIRE'] },
  { id: 'silver', name: 'SILVER', col: 0xd8dde2, value: 5, items: ['SILVER FORK', 'OLD PHONE', 'SILVER CUP'] },
  { id: 'gold', name: 'GOLD', col: 0xffc42a, value: 12, items: ['GOLD WATCH', 'GOLD GOBLET', 'GOLD CHAIN'] },
  { id: 'diamond', name: 'DIAMOND', col: 0x8af4ff, value: 30, items: ['DIAMOND RING', 'JEWEL BOX'] },
];
export const PACK_SIZE = 10;
const DROP = new THREE.Vector3(0, 14, -8);           // where you fall in from
const RAFT = new THREE.Vector3(3.2, 0, -5);           // the raft with the backpack and the rope up
const ITEM_COUNT = 70;

// How deep the sea floor is here (negative y, local).
export function floorY(x, z) {
  const t = THREE.MathUtils.clamp(-z / 140, 0, 1);
  const bumps = Math.sin(x * 0.21) * Math.cos(z * 0.17) * 1.2 + Math.sin(x * 0.05 + z * 0.08) * 2.0;
  const trench = -6 * Math.exp(-((x - 18) ** 2) / 90) * t;   // a deep groove running out to sea
  return -5 - 45 * t ** 1.25 + bumps * (0.4 + t) + trench;
}
// Which tier of trash turns up at this depth (deeper = better).
export function tierAt(depth, r = Math.random()) {
  const bands = depth < 12 ? [0.8, 1, 1, 1] : depth < 24 ? [0.3, 0.8, 1, 1] : depth < 36 ? [0.05, 0.35, 0.88, 1] : [0, 0.1, 0.55, 1];
  return bands.findIndex((b) => r < b);
}
export const packValue = (pack) => pack.reduce((s, t) => s + (TIERS.find((x) => x.id === t)?.value || 0), 0);

// ---- The backpack's contents are kept on the headset (so a reload doesn't lose your haul) ----
const KEY = 'hush-ocean-pack';
export const oceanSave = {
  load() { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { pack: Array.isArray(v.pack) ? v.pack.slice(0, PACK_SIZE) : [], worn: !!v.worn }; } catch { return { pack: [], worn: false }; } },
  save(s) { try { localStorage.setItem(KEY, JSON.stringify({ pack: s.pack, worn: s.worn })); } catch {} },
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
  const fg = new THREE.PlaneGeometry(W, D, 72, 96); fg.rotateX(-Math.PI / 2); fg.translate((AREA.x0 + AREA.x1) / 2, 0, (AREA.z0 + AREA.z1) / 2);
  const P = fg.attributes.position, cols = [];
  const sandA = new THREE.Color(0xe8d8a8), sandB = new THREE.Color(0x3a5a6a), tmp = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = floorY(x, z); P.setY(i, y);
    tmp.copy(sandA).lerp(sandB, THREE.MathUtils.clamp(-y / 50, 0, 1)).multiplyScalar(0.9 + R() * 0.2); cols.push(tmp.r, tmp.g, tmp.b);
  }
  fg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); fg.computeVertexNormals();
  const sandTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 3; for (let y = 10; y < h; y += 22) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.05) * 5); g.stroke(); } });
  sandTex.repeat.set(30, 40);
  root.add(new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: sandTex, vertexColors: true })));

  // ---- Rocky cliffs all round the edge (so the edge is something you can see, not an invisible wall) ----
  const rockM = L(0x4a5660);
  const cliff = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 6); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, s = 5 + R() * 4;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockM); m.scale.set(s, 30 + R() * 20, s); m.position.set(x, floorY(x, z) + 5, z); m.rotation.y = R() * 6; root.add(m); } };
  cliff(AREA.x0 - 4, AREA.z1 + 4, AREA.x0 - 4, AREA.z0 - 4); cliff(AREA.x1 + 4, AREA.z1 + 4, AREA.x1 + 4, AREA.z0 - 4);
  cliff(AREA.x0 - 4, AREA.z0 - 4, AREA.x1 + 4, AREA.z0 - 4); cliff(AREA.x0 - 4, AREA.z1 + 4, AREA.x1 + 4, AREA.z1 + 4);

  // ---- The water's surface (seen from below it shimmers; from above it's a blue sea) ----
  const waveTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3aa8e0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.ellipse(x, y, 8 + Math.random() * 20, 3 + Math.random() * 6, 0, 0, 7); g.stroke(); } });
  waveTex.repeat.set(24, 24);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(W + 400, D + 400), new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, fog: true }));
  surf.rotation.x = -Math.PI / 2; surf.position.set(0, 0, (AREA.z0 + AREA.z1) / 2); root.add(surf);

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
    { geo: branchy, n: 520, s: [0.7, 1.8] },
    { geo: brain, n: 260, s: [0.6, 1.6] },
    { geo: tubes, n: 340, s: [0.6, 1.5], side: THREE.DoubleSide },
    { geo: fan, n: 240, s: [0.6, 1.4], side: THREE.DoubleSide, upright: true },
    { geo: anemone, n: 260, s: [0.8, 1.8] },
  ];
  // Reef patches: thick clumps on the shallow reef, fewer and smaller out in the deep.
  const patches = [];
  for (let i = 0; i < 70; i++) { const deep = i > 52; const x = AREA.x0 + 4 + R() * (AREA.x1 - AREA.x0 - 8), z = deep ? -60 - R() * 80 : 2 - Math.pow(R(), 1.3) * 60; if (Math.hypot(x - RAFT.x, z - RAFT.z) > 5) patches.push({ x, z, r: deep ? 2 + R() * 2 : 3 + R() * 4 }); }
  const dummy = new THREE.Object3D(), icol = new THREE.Color();
  for (const k of kinds) {
    const im = new THREE.InstancedMesh(k.geo, L(0xffffff, { side: k.side || THREE.FrontSide }), k.n);
    for (let i = 0; i < k.n; i++) {
      const pt = patches[Math.floor(R() * patches.length)], a = R() * 6.28, d = Math.sqrt(R()) * pt.r;
      const x = pt.x + Math.cos(a) * d, z = pt.z + Math.sin(a) * d, s = k.s[0] + R() * (k.s[1] - k.s[0]);
      dummy.position.set(x, floorY(x, z) - 0.05, z); dummy.rotation.set(k.upright ? 0 : (R() - 0.5) * 0.3, R() * 6.28, k.upright ? (R() - 0.5) * 0.3 : (R() - 0.5) * 0.3);
      dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, icol.setHex(coralCols[Math.floor(R() * coralCols.length)]).multiplyScalar(0.6 + 0.4 * THREE.MathUtils.clamp(1 + floorY(x, z) / 40, 0, 1)));
    }
    root.add(im);
  }
  // Rocks and seaweed.
  { const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.8, 0), L(0x6a7278), 180);
    for (let i = 0; i < 180; i++) { const x = AREA.x0 + R() * (AREA.x1 - AREA.x0), z = AREA.z0 + R() * (AREA.z1 - AREA.z0), s = 0.4 + R() * 1.6; dummy.position.set(x, floorY(x, z) + s * 0.3, z); dummy.rotation.set(R() * 3, R() * 3, R() * 3); dummy.scale.set(s, s * 0.7, s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }
    root.add(im); }
  const weeds = [];
  { const wm = L(0x2a8a3a, { side: THREE.DoubleSide }), wg = new THREE.PlaneGeometry(0.25, 2.4, 1, 6); wg.translate(0, 1.2, 0);
    for (let i = 0; i < 90; i++) { const x = AREA.x0 + R() * (AREA.x1 - AREA.x0), z = AREA.z1 - Math.pow(R(), 1.4) * (AREA.z1 - AREA.z0); const m = new THREE.Mesh(wg, wm); m.position.set(x, floorY(x, z), z); m.rotation.y = R() * 6; m.scale.y = 0.7 + R() * 1.2; root.add(m); weeds.push(m); } }

  // ---- Fish: little schools circling over the reef ----
  const fishGeo = new THREE.ConeGeometry(0.09, 0.32, 5); fishGeo.rotateX(Math.PI / 2);
  const schools = [];
  for (let k = 0; k < 7; k++) {
    const im = new THREE.InstancedMesh(fishGeo, L([0xffd020, 0x30a0ff, 0xff7030, 0xf0f0f0, 0xff4080, 0x40e0a0, 0xa0a0ff][k]), 14);
    const cz = -8 - R() * 100, cx = AREA.x0 + 10 + R() * (AREA.x1 - AREA.x0 - 20);
    schools.push({ im, c: new THREE.Vector3(cx, floorY(cx, cz) + 2 + R() * 4, cz), r: 3 + R() * 5, sp: 0.3 + R() * 0.4, off: [...Array(14)].map(() => [R() * 6, (R() - 0.5) * 1.5, (R() - 0.5) * 1.2]) });
    root.add(im);
  }

  // ---- The raft, the backpack on it, and the rope up into the sky (the way home) ----
  const wood = L(0x8a6438);
  const raft = new THREE.Group(); raft.position.copy(RAFT); root.add(raft);
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 8), wood); m.rotation.z = Math.PI / 2; m.position.set(0, 0.05, -0.8 + i * 0.32); raft.add(m); }
  const pack = new THREE.Group(); pack.position.set(0.4, 0.42, 0); raft.add(pack);
  { const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.26), L(0x2a6a3a)); pack.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.28), L(0x1e4a2a)); flap.position.y = 0.22; pack.add(flap);
    for (const x of [-0.13, 0.13]) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12, Math.PI), L(0x1a1a1a)); s.position.set(x, 0.05, -0.15); s.rotation.y = Math.PI / 2; pack.add(s); } }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 80, 8), L(0xd8c090)); rope.position.set(-0.6, 40, 0); raft.add(rope);
  for (let y = 0.6; y < 6; y += 0.7) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), L(0xc0a070)); k.position.set(-0.6, y, 0); raft.add(k); }
  const signTex = canvasTex(512, 200, (g, w, h) => { g.fillStyle = '#10202a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd040'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#ffd040'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('GRAB THE ROPE', w / 2, 75); g.fillStyle = '#e0f0ff'; g.font = '30px sans-serif'; g.fillText('to climb back up to the hub', w / 2, 125); g.fillText('(sell trash at the RECYCLER)', w / 2, 165); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), new THREE.MeshBasicMaterial({ map: signTex })); sign.position.set(-0.6, 1.6, 0.35); raft.add(sign);
  const packSign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.35), new THREE.MeshBasicMaterial({ map: canvasTex(512, 150, (g, w, h) => { g.fillStyle = '#102a18'; g.fillRect(0, 0, w, h); g.fillStyle = '#80ff90'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.fillText('BACKPACK: GRAB IT', w / 2, 95); }) }));
  packSign.position.set(0.4, 0.95, 0.2); raft.add(packSign);

  // ---- Trash on the sea floor ----
  const itemMats = TIERS.map((t) => new THREE.MeshStandardMaterial({ color: t.col, metalness: 0.75, roughness: 0.3, emissive: t.col, emissiveIntensity: 0.28 }));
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
    x = AREA.x0 + 3 + R() * (AREA.x1 - AREA.x0 - 6); z = AREA.z1 - 6 - R() * (AREA.z1 - AREA.z0 - 10); y = floorY(x, z);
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
  const glowMats = TIERS.map((t) => new THREE.SpriteMaterial({ map: glowTex, color: t.col, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (let i = 0; i < ITEM_COUNT; i++) { const g = new THREE.Group(); root.add(g); const glow = new THREE.Sprite(glowMats[0]); glow.scale.setScalar(1.5); g.add(glow); const it = { g, glow }; placeItem(it); items.push(it); }

  const W2 = (v) => v.clone().add(OCEAN_ORIGIN);
  return {
    root, items, raft, pack, rope, surfaceY: OCEAN_ORIGIN.y,
    dropPoint: W2(DROP), raftWorld: W2(RAFT), colliders: [new THREE.Box3(W2(RAFT).add(new THREE.Vector3(-1.3, -0.15, -1)), W2(RAFT).add(new THREE.Vector3(1.3, 0.2, 1)))],
    placeItem,
    tick(t) {
      waveTex.offset.set(t * 0.01, t * 0.007);
      for (const w of weeds) w.rotation.z = Math.sin(t * 0.8 + w.position.x) * 0.15;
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
    const s = oceanSave.load(); this.pack = s.pack; this.worn = s.worn;
  }
  save() { oceanSave.save({ pack: this.pack, worn: this.worn }); }
  enter() {
    this.active = true; this.w.root.visible = true; this.under = false; this.climb = 0;
    this.w.pack.visible = !this.worn;
    this.h.teleport(this.w.dropPoint);
    this.h.loco.velocity.set(0, -6, 0);
    this.fresh = 2;   // (the frame you fell in on can still move you: put you at the drop point again next frame)
  }
  leave() { this.active = false; this.w.root.visible = false; this.under = false; }
  // hands: [{ pos, gripDown, grip }]. Returns 'home' when you climb the rope.
  update(dt, t, head, hands) {
    if (!this.active) return null;
    const w = this.w, loco = this.h.loco, O = OCEAN_ORIGIN;
    if (this.fresh > 0) { this.fresh--; this.h.teleport(w.dropPoint); loco.velocity.set(0, -6, 0); return null; }
    w.tick(t);
    const lx = head.x - O.x, lz = head.z - O.z;
    // The sea floor: you can't sink through it.
    const body = loco.cfg.bodyLength ?? 0.75, fy = O.y + floorY(lx, lz);
    if (head.y - body < fy + 0.05) { loco.rig.y += fy + 0.05 - (head.y - body); if (loco.velocity.y < 0) loco.velocity.y = 0; }
    // The cliffs round the edge.
    const cx = THREE.MathUtils.clamp(lx, AREA.x0, AREA.x1), cz = THREE.MathUtils.clamp(lz, AREA.z0, AREA.z1);
    if (cx !== lx || cz !== lz) { loco.rig.x += cx - lx; loco.rig.z += cz - lz; loco.velocity.x *= 0.3; loco.velocity.z *= 0.3; }
    // In and out of the water.
    const under = head.y < O.y - 0.1;
    if (under && !this.under) { this.h.splash(loco.velocity.y); loco.velocity.multiplyScalar(0.35); }
    this.under = under;
    if (!under && head.y < O.y + 0.6 && loco.velocity.y < 0) loco.velocity.y *= 0.5;   // bobbing at the surface
    // Hands: grab the backpack, the rope, or trash.
    for (let i = 0; i < 2; i++) {
      const hd = hands[i]; if (!hd || !hd.gripDown) continue;
      const p = hd.pos;
      if (!this.worn && p.distanceTo(w.pack.getWorldPosition(_v)) < 0.55) {
        this.worn = true; w.pack.visible = false; this.save();
        this.h.sound.chime(); this.h.pulse(i, 0.5, 80);
        this.h.hud.announce(['BACKPACK ON', `Holds ${PACK_SIZE} things. Pick up trash: the deeper, the better.`], 4, '#80ff90');
        continue;
      }
      const rx = w.raftWorld.x - 0.6, rz = w.raftWorld.z;
      if (Math.hypot(p.x - rx, p.z - rz) < 0.35 && p.y > O.y - 0.5 && p.y < O.y + 7) { this.h.sound.chime(); return 'home'; }
      let best = null, bd = 0.55;
      for (const it of w.items) { if (it.taken) continue; const d = p.distanceTo(it.g.position.clone().add(O)); if (d < bd) { bd = d; best = it; } }
      if (best) {
        if (!this.worn) { this.h.sound.beep(180, 0.15, 0.15); this.h.hud.announce(['PUT ON THE BACKPACK FIRST', 'It floats on the raft where you fell in'], 3, '#ffb060'); continue; }
        if (this.pack.length >= PACK_SIZE) { this.h.sound.beep(160, 0.2, 0.15); this.h.hud.announce(['BACKPACK FULL', 'Climb the rope on the raft and sell it at the RECYCLER'], 3, '#ffb060'); continue; }
        const T = TIERS[best.tier];
        this.pack.push(T.id); this.save();
        best.taken = true; best.g.visible = false; best.back = 45;
        this.h.sound.beep(400 + best.tier * 180, 0.1, 0.18, 'triangle'); this.h.pulse(i, 0.4, 60);
        this.h.hud.toast(`+ ${T.name}: ${best.name}   (${this.pack.length}/${PACK_SIZE}, worth ${packValue(this.pack)})`, 2.5, '#' + new THREE.Color(T.col).getHexString());
      }
    }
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
const _v = new THREE.Vector3();
