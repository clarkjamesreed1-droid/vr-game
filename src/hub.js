// HUSH: main hub, a huge abandoned factory. Players spawn in the hall, can
// climb the machinery, crates and the catwalk, use the computer (friends,
// name, colour), and walk down the tunnel at the back to the GAME MODES room,
// where each door leads to a mode's lobby. Built at x = -200 m in the scene.
//
// Layout (local metres, origin = HUB_ORIGIN, -Z is "back"):
//   hall        x -16..16, z -14..14, 9 m tall
//   tunnel      x -2..2,   z -30..-14, 4 m tall
//   modes room  x -7..7,   z -40..-30, 6 m tall, doors on the back wall
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { buildTerminal } from './terminal.js';

export const HUB_ORIGIN = new THREE.Vector3(-200, 0, 0);
const HW = 16, HD = 14, HH = 9;          // hall half-width, half-depth, height
const TW = 2, TH = 4, TZ = -30;          // tunnel half-width, height, far end
const RW = 7, RH = 6, RZ = -40;          // modes room half-width, height, back wall
const T = 0.4;                           // wall thickness

function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  return t;
}

const speckle = (g, w, h, n, colors) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    g.globalAlpha = 0.1 + Math.random() * 0.25;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 4);
  }
  g.globalAlpha = 1;
};

// Grimy concrete with cracks and oil stains.
const concrete = (repeat) => tex(256, 256, (g, w, h) => {
  g.fillStyle = '#5a5852'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 1500, ['#3d3b36', '#6e6b62', '#2a2824']);
  g.strokeStyle = 'rgba(20,18,15,0.6)'; g.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    let x = Math.random() * w, y = Math.random() * h;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const gr = g.createRadialGradient(0, 0, 2, 0, 0, 35);
    gr.addColorStop(0, 'rgba(10,10,8,0.5)'); gr.addColorStop(1, 'rgba(10,10,8,0)');
    g.save(); g.translate(Math.random() * w, Math.random() * h); g.fillStyle = gr; g.fillRect(-35, -35, 70, 70); g.restore();
  }
}, repeat);

// Rusty corrugated metal.
const corrugated = (repeat) => tex(256, 256, (g, w, h) => {
  for (let x = 0; x < w; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, '#4a4f50'); grd.addColorStop(0.5, '#6b7070'); grd.addColorStop(1, '#3e4243');
    g.fillStyle = grd; g.fillRect(x, 0, 16, h);
  }
  for (let i = 0; i < 25; i++) {
    const x = Math.random() * w, y = Math.random() * h * 0.6;
    const grd = g.createLinearGradient(0, y, 0, y + 120);
    grd.addColorStop(0, 'rgba(120,55,20,0.6)'); grd.addColorStop(1, 'rgba(120,55,20,0)');
    g.fillStyle = grd; g.fillRect(x, y, 4 + Math.random() * 10, 120);
  }
  speckle(g, w, h, 600, ['#6a3a18', '#2a2a28']);
}, repeat);

// Old brick for the furnace.
const brick = () => tex(128, 128, (g, w, h) => {
  g.fillStyle = '#3a2a22'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) {
    g.fillStyle = `rgb(${90 + Math.random() * 40},${40 + Math.random() * 20},${30 + Math.random() * 15})`;
    g.fillRect(x + 1, y + 1, 30, 14);
  }
  speckle(g, w, h, 300, ['#111', '#222']);
}, [2, 3]);

// Big stencilled sign.
function signTex(text, { bg = '#111', fg = '#f0e0b0', border = '#9a8020', w = 512, h = 160 } = {}) {
  return tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n');
    let s = 90; do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (Math.max(...lines.map((l) => g.measureText(l).width)) > w - 40 || s * lines.length > h * 0.8);
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * s * 1.1));
  });
}

export function buildHub(scene, portalDefs) {
  const O = HUB_ORIGIN;
  const colliders = [];
  const group = new THREE.Group();
  group.position.copy(O);
  scene.add(group);

  // Static geometry is merged per material at the end (few draw calls on Quest).
  const pending = new Map(); // material -> [geometry]
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  const cyl = (r, h, x, y, z, mat, seg = 12, rx = 0, rz = 0) => place(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z, rx, 0, rz);
  const plane = (w, h, map, x, y, z, ry = 0, extra = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, ...extra }));
    m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m;
  };

  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const floorMat = new THREE.MeshLambertMaterial({ map: concrete([12, 10]) });
  const wallMat = new THREE.MeshLambertMaterial({ map: corrugated([10, 3]) });
  const tunnelMat = new THREE.MeshLambertMaterial({ map: concrete([2, 8]) });
  const steel = L(0x3a3c3d), darkSteel = L(0x1c1d1e), rust = L(0x6b3a1c), yellow = L(0x9a8020);
  const wood = L(0x5a4020), green = L(0x2a4a2a), red = L(0x5a1a14), rubber = L(0x151515);

  // ---- Hall shell -----------------------------------------------------------
  box(-HW, -1, -HD, HW, 0, HD, floorMat);
  box(-HW, HH, -HD, HW, HH + 0.3, HD, darkSteel);
  box(-HW - T, 0, HD, HW + T, HH, HD + T, wallMat);              // front
  box(-HW - T, 0, -HD, -HW, HH, HD, wallMat);                   // left
  box(HW, 0, -HD, HW + T, HH, HD, wallMat);                     // right
  box(-HW - T, 0, -HD - T, -TW, HH, -HD, wallMat);              // back, left of tunnel
  box(TW, 0, -HD - T, HW + T, HH, -HD, wallMat);                // back, right of tunnel
  box(-TW, TH, -HD - T, TW, HH, -HD, wallMat);                  // above tunnel

  // Columns, roof trusses, purlins.
  for (const x of [-8, 8]) for (const z of [-8, 0, 8]) box(x - 0.25, 0, z - 0.25, x + 0.25, HH, z + 0.25, steel);
  for (const z of [-8, 0, 8]) box(-HW, HH - 0.7, z - 0.15, HW, HH - 0.3, z + 0.15, steel, false);
  for (const x of [-8, 0, 8]) box(x - 0.1, HH - 0.5, -HD, x + 0.1, HH - 0.3, HD, steel, false);

  // Big hydraulic press (climbable).
  box(-15.5, 0, 3, -11, 1.4, 9, steel);
  box(-15, 1.4, 4, -12, 4.5, 8, rust);
  box(-14.2, 4.5, 5.2, -12.8, 8.7, 6.8, steel, false);           // piston to the roof
  box(-11.2, 1.4, 4.5, -10.7, 2.2, 7.5, yellow);                 // control step

  // Two long conveyor belts with rollers.
  for (const [z0, x0, x1] of [[10.5, -7, 6], [-4.5, -6, 3]]) {
    box(x0, 0, z0, x1, 0.95, z0 + 1.3, yellow);
    place(new THREE.BoxGeometry(x1 - x0, 0.04, 1.2), rubber, (x0 + x1) / 2, 0.97, z0 + 0.65);
    for (let x = x0 + 0.3; x < x1; x += 0.6) cyl(0.05, 1.3, x, 0.92, z0 + 0.65, steel, 6, Math.PI / 2);
    for (let x = x0 + 1; x < x1; x += 3) box(x, 0.99, z0 + 0.3, x + 0.6, 1.5, z0 + 1, wood); // boxes left on the belt
  }

  // Crate stacks (climb them!).
  const crates = [
    [10, 9, 0], [11.3, 9, 0], [10, 10.3, 0], [10.6, 9.6, 1.2], [11.4, 10.6, 0], [10.6, 9.6, 2.4],
    [-5, -11, 0], [-3.8, -11, 0], [-4.4, -11, 1.2], [-12, -12, 0], [-12, -10.8, 0], [-10.8, -12, 0],
  ];
  for (const [x, z, y] of crates) box(x - 0.6, y, z - 0.6, x + 0.6, y + 1.2, z + 0.6, wood);

  // Catwalk along the right wall, reached by a staircase of crates.
  const CW_Y = 3.6;
  box(12.5, CW_Y - 0.15, -12, HW, CW_Y, 4, steel);
  for (let z = -12; z <= 4; z += 2) box(12.45, 0, z - 0.08, 12.6, CW_Y - 0.15, z + 0.08, steel); // legs
  box(12.4, CW_Y, -12, 12.5, CW_Y + 1, 4, yellow);                 // railing
  box(12.4, CW_Y + 1, -12, 12.5, CW_Y + 1.06, 4, yellow, false);
  [[13.5, 5, 0.9], [13.5, 6.2, 1.8], [14.7, 6.2, 2.7]].forEach(([x, z, y]) => box(x - 0.6, 0, z - 0.6, x + 0.6, y, z + 0.6, wood));
  box(14.1, 0, 4.4, HW, CW_Y - 0.15, 5.6, wood);                   // top step under the catwalk end

  // Furnace with a glowing mouth and a chimney.
  const brickMat = new THREE.MeshLambertMaterial({ map: brick() });
  box(-HW, 0, -8.5, -12.5, 4, -3.5, brickMat);
  box(-15, 4, -7, -13.5, HH, -5, brickMat);
  const fire = new THREE.MeshBasicMaterial({ color: 0xff6a10 });
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), fire);
  mouth.position.set(-12.48, 1.0, -6); mouth.rotation.y = Math.PI / 2;
  group.add(mouth);
  const fireLight = new THREE.PointLight(0xff6a20, 1.5, 9);
  fireLight.position.set(-11.5, 1.2, -6);
  group.add(fireLight);

  // Barrels.
  for (const [x, z, c] of [[-10, 11, green], [-9.2, 11.6, red], [-10.4, 12.3, green], [6, -11, red], [6.8, -11.4, green], [6.2, -12.3, rust]]) {
    cyl(0.38, 1.1, x, 0.55, z, c, 12);
    solid(x - 0.38, 0, z - 0.38, x + 0.38, 1.1, z + 0.38);
  }

  // Forklift.
  box(1.5, 0, -10, 3.3, 1.3, -8.4, yellow);
  box(1.6, 1.3, -9.9, 3.2, 2.4, -9.0, darkSteel, false);
  box(1.4, 0, -10.9, 1.6, 2.8, -10.0, darkSteel);
  box(1.5, 0.1, -11.8, 3.3, 0.16, -10.9, steel);
  for (const [x, z] of [[1.5, -8.7], [3.3, -8.7], [1.5, -9.8], [3.3, -9.8]]) cyl(0.3, 0.25, x, 0.3, z, rubber, 10, 0, Math.PI / 2);

  // Pipes along the walls.
  const pipe = L(0x5a4a3a);
  for (const [y, z] of [[6.5, -HD + 0.3], [7.0, -HD + 0.3], [5.2, HD - 0.3]]) cyl(0.15, 2 * HW, 0, y, z, pipe, 10, 0, Math.PI / 2);
  for (const [y, x] of [[6.0, -HW + 0.3], [6.0, HW - 0.3]]) cyl(0.15, 2 * HD, x, y, 0, pipe, 10, Math.PI / 2);

  // Chains with hooks hanging from the trusses.
  for (const [x, z, len] of [[-4, -8, 4], [4, 0, 5], [-2, 8, 3.5], [10, -8, 4.5], [-10, 0, 3]]) {
    cyl(0.03, len, x, HH - 0.7 - len / 2, z, darkSteel, 5);
    place(new THREE.TorusGeometry(0.15, 0.04, 6, 12, Math.PI * 1.4), darkSteel, x, HH - 0.85 - len, z);
  }

  // Oil puddles.
  const puddle = new THREE.MeshBasicMaterial({ color: 0x0c0c0a, transparent: true, opacity: 0.65, depthWrite: false });
  for (const [x, z, r] of [[-3, 3, 1.4], [6, 4, 0.9], [-7, -6, 1.1], [0, -12, 0.8]]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(r, 16), puddle);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.01, z); p.scale.y = 0.7;
    group.add(p);
  }

  // Hanging lamps (glowing, no real light = cheap).
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd890 });
  for (const x of [-11, 0, 11]) for (const z of [-9, 0, 9]) {
    place(new THREE.ConeGeometry(0.45, 0.35, 12, 1, true), steel, x, HH - 2.4, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lampMat);
    bulb.position.set(x, HH - 2.55, z);
    group.add(bulb);
    cyl(0.012, 2.1, x, HH - 1.3, z, darkSteel, 4);
  }
  // Dusty light shafts from broken skylights.
  const shaft = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (const [x, z] of [[-4, 2], [6, -3], [-1, -9]]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, HH, 10, 1, true), shaft);
    s.position.set(x, HH / 2, z); s.rotation.z = 0.15;
    group.add(s);
  }

  // Signs.
  plane(7, 1.75, signTex('H U S H', { bg: 'rgba(0,0,0,0)', fg: '#c03020', border: null, w: 1024, h: 256 }), 0, 6.5, HD - 0.05, Math.PI, { transparent: true });
  plane(4.5, 1.2, signTex('GAME MODES  >>>', { fg: '#ffd040' }), 0, TH + 0.9, -HD + 0.02);
  plane(2.2, 0.9, signTex('DANGER\nHIGH VOLTAGE', { bg: '#d8b018', fg: '#111', border: '#111' }), HW - 0.02, 2.2, -2, -Math.PI / 2);
  plane(2.2, 0.9, signTex('SHIFT 3\nNEVER ENDED', { bg: '#2a2a2a', fg: '#c0b090' }), -HW + 0.02, 3, 6, Math.PI / 2);
  plane(2.6, 0.8, signTex('COMPUTER: FRIENDS · NAME · COLOR', { fg: '#60ff80', border: '#204020' }), 3, 2.4, HD - 0.03, Math.PI);

  // Computer near the spawn, against the front wall.
  const terminal = buildTerminal(group, new THREE.Vector3(3, 0, HD), Math.PI);
  colliders.push(terminal.deskCollider());

  // ---- Tunnel ------------------------------------------------------------------
  box(-TW, -1, TZ, TW, 0, -HD, tunnelMat);
  box(-TW, TH, TZ, TW, TH + 0.3, -HD, tunnelMat);
  box(-TW - T, 0, TZ, -TW, TH, -HD, tunnelMat);
  box(TW, 0, TZ, TW + T, TH, -HD, tunnelMat);
  const tLamp = new THREE.MeshBasicMaterial({ color: 0xffc070 });
  for (let z = -HD - 1.5; z > TZ; z -= 3) {
    box(-TW, 0, z - 0.15, -TW + 0.2, TH, z + 0.15, steel, false);        // ribs
    box(TW - 0.2, 0, z - 0.15, TW, TH, z + 0.15, steel, false);
    box(-TW, TH - 0.2, z - 0.15, TW, TH, z + 0.15, steel, false);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.2), tLamp);
    l.position.set(0, TH - 0.25, z + 1.5);
    group.add(l);
  }
  for (const x of [-0.7, 0.7]) box(x - 0.04, 0, TZ, x + 0.04, 0.06, -HD, steel, false); // rails
  for (let z = -HD - 0.5; z > TZ; z -= 0.8) box(-1, 0, z - 0.1, 1, 0.03, z + 0.1, wood, false); // sleepers

  // ---- Game modes room ------------------------------------------------------
  const roomWall = new THREE.MeshLambertMaterial({ map: corrugated([4, 2]) });
  box(-RW, -1, RZ, RW, 0, TZ, floorMat);
  box(-RW, RH, RZ, RW, RH + 0.3, TZ, darkSteel);
  box(-RW - T, 0, RZ - T, RW + T, RH, RZ, roomWall);                   // back (doors)
  box(-RW - T, 0, RZ, -RW, RH, TZ, roomWall);
  box(RW, 0, RZ, RW + T, RH, TZ, roomWall);
  box(-RW - T, 0, TZ, -TW, RH, TZ + T, roomWall);                      // front, left of tunnel
  box(TW, 0, TZ, RW + T, RH, TZ + T, roomWall);
  box(-TW, TH, TZ, TW, RH, TZ + T, roomWall);
  plane(6, 1.1, signTex('CHOOSE A GAME MODE', { fg: '#f0e0b0' }), 0, RH - 0.8, RZ + 0.03);
  const roomLight = new THREE.PointLight(0xffd8a0, 2, 14);
  roomLight.position.set(0, RH - 1, (RZ + TZ) / 2);
  group.add(roomLight);

  // Doors: real portals for the modes we have, boarded up "coming soon" ones.
  const doorXs = [0, -4.5, 4.5];
  const portals = portalDefs.map((def, i) => {
    const x = doorXs[i] ?? 0;
    box(x - 1.3, 0, RZ, x - 1.0, 3.0, RZ + 0.3, yellow, false);
    box(x + 1.0, 0, RZ, x + 1.3, 3.0, RZ + 0.3, yellow, false);
    box(x - 1.3, 3.0, RZ, x + 1.3, 3.3, RZ + 0.3, yellow, false);
    const glowMat = new THREE.MeshBasicMaterial({ color: def.color ?? 0xb01010, transparent: true, opacity: 0.85 });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), glowMat);
    glow.position.set(x, 1.5, RZ + 0.02);
    group.add(glow);
    plane(2.4, 0.75, signTex(def.label), x, 3.8, RZ + 0.05);
    return { ...def, x, glowMat, world: new THREE.Vector3(O.x + x, 0, O.z + RZ) };
  });
  for (const x of doorXs.slice(portalDefs.length)) {
    box(x - 1.3, 0, RZ, x - 1.0, 3.0, RZ + 0.3, steel, false);
    box(x + 1.0, 0, RZ, x + 1.3, 3.0, RZ + 0.3, steel, false);
    box(x - 1.3, 3.0, RZ, x + 1.3, 3.3, RZ + 0.3, steel, false);
    plane(2.0, 3.0, null, x, 1.5, RZ + 0.02, 0, { color: 0x080808 });
    for (const [y, a] of [[0.7, 0.25], [1.5, -0.2], [2.3, 0.15]]) place(new THREE.BoxGeometry(2.3, 0.22, 0.06), wood, x, y, RZ + 0.12, 0, 0, a); // planks
    plane(2.4, 0.75, signTex('COMING SOON', { fg: '#808080', border: '#444' }), x, 3.8, RZ + 0.05);
  }

  // Merge everything static.
  for (const [mat, geos] of pending) {
    const merged = mergeGeometries(geos);
    group.add(new THREE.Mesh(merged, mat));
  }

  let flickerUntil = 0, next = 3;
  return {
    colliders,
    terminal,
    spawn: new THREE.Vector3(O.x, 0, O.z + 8),
    portals,
    tick(t) {
      for (const p of portals) p.glowMat.opacity = 0.6 + 0.25 * Math.sin(t * 2 + p.x);
      if (t > next) { flickerUntil = t + 0.8; next = t + 3 + Math.random() * 6; }
      lampMat.color.setHex(t < flickerUntil && Math.random() > 0.5 ? 0x504030 : 0xffd890);
      tLamp.color.setHex(Math.sin(t * 13) > 0.97 ? 0x302010 : 0xffc070);
      const f = 0.8 + 0.2 * Math.sin(t * 9) * Math.sin(t * 5.3);
      fire.color.setRGB(1, 0.42 * f, 0.06 * f);
      fireLight.intensity = 1.2 + 0.5 * f;
    },
    // Which portal (if any) is the player's head inside?
    portalAt(headWorld) {
      for (const p of portals) {
        if (Math.abs(headWorld.x - p.world.x) < 1.0 && headWorld.z < p.world.z + 0.6) return p;
      }
      return null;
    },
  };
}
