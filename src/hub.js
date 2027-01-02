// HUSH: main hub, a huge abandoned factory. Players spawn in the hall, can
// climb the machinery, crates and the catwalk, use the computer (friends,
// name, colour), and walk down the tunnel at the back to the GAME MODES room,
// where each door leads to a mode's lobby. Built at x = -200 m in the scene.
//
// Layout (local metres, origin = HUB_ORIGIN, -Z is "back"):
//   hall        x -30..30, z -14..34, 12 m tall (build 126: see hall.js)
//   tunnel      x -2..2,   z -30..-14, 4 m tall
//   modes room  x -9..9,   z -46..-30, 11 m tall, doors on the back wall,
//               giant blast door (Extreme Survival) in the middle of the back wall
import * as THREE from '../lib/three/three.module.js';
import { makeArch } from './portalarch.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { buildTerminal } from './terminal.js';
import { cutWall, addView } from './hangout.js';
import { placeProps } from './map.js';
import { buildFloorHole } from './floorhole.js';
import { HALL, moveX, moveZ } from './hall.js';
import { decorator, signTex as vsignRaw } from './valentine.js';
import { mergeByMaterial } from './map.js';
// Build 164: the lobby is plain now: a white floor, black walls with paintings, black-on-white signs.
const vsign = (text, o = {}) => vsignRaw(text, { bg: '#ffffff', fg: '#111111', border: '#111111', hearts: false, ...o });
const whiteFloor = () => new THREE.MeshLambertMaterial({ color: 0xf2f2f0 });
const blackWall = () => new THREE.MeshLambertMaterial({ color: 0x151515 });
export { HALL };

export const HUB_ORIGIN = new THREE.Vector3(-200, 0, 0);
export const MONSTER_DOOR_Z = 7.5; // doorway in the right wall of the hall
export const MONSTER_ROOM = { at: new THREE.Vector3(30.4, 0, MONSTER_DOOR_Z), rotY: Math.PI / 2, open: true };   // build 163: an open area in the lobby
export const PLAY_DOOR_Z = -9;     // doorway in the right wall (the play warehouse)
export const SHOP_DOOR_X = -5.5;   // doorway in the front wall of the hall
export const DEV_DOOR_X = 9;       // the SECRET door in the front wall (build 66, devroom.js): a 1.6 m gap the door panel fills
// Build 162: the new octagon lobby (see "THE NEW LOBBY" below). HALL (hall.js) is its bounding box.
export const OCT_CHAMFER = 26;                                   // how much the 4 corners are cut off
export const HOLE = { x: 0, z: 8, rx: 4.2, rz: 3.6 };              // the hole in the floor: down to the ocean
export const HALLWAY = { half: 6, len: 24, h: 9 };                 // the spawn hallway, off the front wall
export const SHOP_Z = 4;                                           // the item shop's door, in the left wall
export const DEV_FRAME = { x: -34, z: -54 };                       // the developer room's frame (devroom.js coords + this)
export const CANNON_FRAME = { x: -14.2, z: 40 };                   // the free cannon's frame: in the hallway, on the left
export const FUN_FRAME = { x: -4, z: 21 };                         // the bouncy-ball bin's frame
export const SHOP_ROOM = { at: new THREE.Vector3(-30.4, 0, SHOP_Z), rotY: -Math.PI / 2, open: true };   // build 163: an open area in the lobby
const HW = HALL.x1, HD = -HALL.z0, HZ1 = HALL.z1, HH = HALL.h;   // hall half-width, back wall (z = -HD), front wall (z = HZ1), height
const TW = 2, TH = 4, TZ = -30;          // tunnel half-width, height, far end
const RW = 9, RH = 58, RZ = -46;   // (build 161: much taller: the floors are twice as high)          // (build 151: tall, for the trampoline and the portal ledges; build 152: 23 m for level 5)          // modes room half-width, height, back wall
// Build 79: the modes room has a FLOOR 2 on top (half the portals moved up there).
export const F2 = 5.2, H2 = 5.8, STAIR_Z = -42.5;   // (build 150 balcony; build 151 replaced it with ledges, see LEDGES)
// Build 151: THE GIANT TRAMPOLINE. The game modes room's floor is one huge trampoline; the portals
// sit on ledges up the side walls at three heights. Bounce higher and higher to reach the high ones.
export const TRAMP = { x0: -6, x1: 6, z0: -43, z1: -33 };   // the springy mat (local); a solid floor rim goes round it
export const LEDGE_Y = [8, 16, 24, 32];   // (build 161: twice as high, for longer bounces)
// Build 154: THE DARK OPENING, high above Be The Monster: not a portal, a hole in the wall (about
// the size of the blast door) into a black shaft. Jump in and you fall into the caves (the Mines).
export const PIT = { y: 44, z0: -41, z1: -35, h: 9, deep: -60 };   // (build 161: up at 44 m)   // build 152: level 5 (18 m) is BE THE MONSTER, the highest
const T = 0.4;                           // wall thickness
// Build 93: the long hallway out of the hall's left wall to the abandoned school.
export const SCHOOL_HALL = { z: 10, half: 2, len: 46, h: 4.5 };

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
  for (let i = 0; i < 0; i++) {   // build 148: no oil stains (the spawn floor looked blotchy)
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

// Build 164: the lobby's paintings, drawn here (all made up for HUSH).
const sky = (g, w, h, a, b) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
const PAINTINGS = [
  (g, w, h) => {
    sky(g, w, h * 0.58, '#ff8a3a', '#ffd27a'); g.fillStyle = '#fff0a0'; g.beginPath(); g.arc(w / 2, h * 0.56, 46, 0, 7); g.fill(); g.fillStyle = '#1e4f8e'; g.fillRect(0, h * 0.58, w, h); g.strokeStyle = '#ffd27a'; g.lineWidth = 3; for (let y = h * 0.62; y < h; y += 14) { g.beginPath(); g.moveTo(w / 2 - 60 + (y % 30), y); g.lineTo(w / 2 + 60 - (y % 30), y); g.stroke(); } },   // sunset over the sea
  (g, w, h) => { sky(g, w, h, '#0a0f2a', '#2a3a6a'); g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) g.fillRect((i * 97) % w, (i * 53) % (h * 0.6), 2, 2); g.fillStyle = '#3a4a6a'; g.beginPath(); g.moveTo(0, h); g.lineTo(70, 150); g.lineTo(130, 230); g.lineTo(190, 120); g.lineTo(w, 220); g.lineTo(w, h); g.fill(); g.fillStyle = '#f0f4ff'; g.beginPath(); g.moveTo(70, 150); g.lineTo(55, 175); g.lineTo(88, 172); g.fill(); g.beginPath(); g.moveTo(190, 120); g.lineTo(170, 150); g.lineTo(212, 148); g.fill(); },   // mountains under the stars
  (g, w, h) => { g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, w, h); const c = ['#d42a2a', '#2a5ad4', '#f4c82a', '#111']; [[20, 20, 120, 140], [150, 20, 86, 80], [150, 110, 86, 190], [20, 170, 120, 130]].forEach(([x, y, ww, hh], i) => { g.fillStyle = c[i]; g.fillRect(x, y, ww, hh); }); g.fillStyle = '#111'; g.fillRect(140, 0, 10, h); g.fillRect(0, 160, w, 10); },   // blocks of colour
  (g, w, h) => { sky(g, w, h * 0.7, '#8ad0ff', '#d8f0ff'); g.fillStyle = '#5aa040'; g.fillRect(0, h * 0.7, w, h); g.fillStyle = '#5a3a1a'; g.fillRect(w / 2 - 12, 140, 24, 110); g.fillStyle = '#2e7a2e'; for (const [x, y, r] of [[128, 110, 60], [85, 135, 42], [170, 135, 42], [128, 70, 40]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } },   // a big tree in a field
  (g, w, h) => { g.fillStyle = '#2a2230'; g.fillRect(0, 0, w, h); g.fillStyle = '#8ab0c8'; g.beginPath(); g.moveTo(95, 300); g.lineTo(80, 200); g.lineTo(176, 200); g.lineTo(161, 300); g.fill(); g.strokeStyle = '#3a7a3a'; g.lineWidth = 4; const fl = [[90, 110, '#e84a6a'], [128, 80, '#f4d04a'], [166, 105, '#f08a3a'], [110, 140, '#c060e0'], [150, 140, '#f4f4f4']]; for (const [x, y] of fl) { g.beginPath(); g.moveTo(128, 200); g.lineTo(x, y); g.stroke(); } for (const [x, y, c] of fl) { g.fillStyle = c; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + Math.cos(k) * 11, y + Math.sin(k) * 11, 9, 0, 7); g.fill(); } g.fillStyle = '#f4c020'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } },   // flowers in a vase
  (g, w, h) => { g.fillStyle = '#c8b090'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a3a22'; g.beginPath(); g.ellipse(128, 150, 80, 90, 0, 0, 7); g.fill(); g.beginPath(); g.arc(52, 120, 26, 0, 7); g.arc(204, 120, 26, 0, 7); g.fill(); g.fillStyle = '#e8c8a0'; g.beginPath(); g.ellipse(128, 175, 52, 50, 0, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(104, 140, 9, 0, 7); g.arc(152, 140, 9, 0, 7); g.fill(); g.strokeStyle = '#3a2010'; g.lineWidth = 4; g.beginPath(); g.arc(128, 190, 20, 0.2, Math.PI - 0.2); g.stroke(); g.fillStyle = '#3a2a1a'; g.fillRect(0, 270, w, 50); },   // a monkey's portrait
  (g, w, h) => { sky(g, w, h, '#2a7ab0', '#0a2a4a'); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3; for (let y = 40; y < h; y += 26) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 20 + y) * 5); g.stroke(); } g.fillStyle = '#4a5a68'; g.beginPath(); g.moveTo(110, 170); g.lineTo(150, 170); g.lineTo(138, 110); g.fill(); },   // a shark fin in the sea
  (g, w, h) => { sky(g, w, h, '#1a1030', '#3a2a50'); g.fillStyle = '#f0f0d0'; g.beginPath(); g.arc(196, 60, 30, 0, 7); g.fill(); g.fillStyle = '#0a0810'; g.fillRect(50, 160, 150, 160); g.beginPath(); g.moveTo(40, 160); g.lineTo(125, 90); g.lineTo(210, 160); g.fill(); g.fillRect(160, 100, 18, 40); g.fillStyle = '#f0c040'; for (const [x, y] of [[80, 190], [150, 190], [80, 250]]) g.fillRect(x, y, 22, 28); },   // a house at night
  (g, w, h) => { sky(g, w, h, '#0a1a4a', '#1a3a8a'); g.strokeStyle = '#f4d860'; g.lineWidth = 5; for (let k = 0; k < 7; k++) { g.beginPath(); for (let a = 0; a < 12; a += 0.2) { const r = 6 + a * 4; g.lineTo(40 + k * 30 + Math.cos(a + k) * r * 0.4, 60 + (k % 3) * 60 + Math.sin(a + k) * r * 0.4); } g.stroke(); } g.fillStyle = '#0a0a18'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 260); g.lineTo(w, 230); g.lineTo(w, h); g.fill(); },   // swirly night sky
  (g, w, h) => { g.fillStyle = '#5ab0e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const [x, y] of [[50, 60], [190, 100], [90, 240]]) { g.beginPath(); g.arc(x, y, 22, 0, 7); g.arc(x + 22, y + 4, 18, 0, 7); g.arc(x - 20, y + 6, 16, 0, 7); g.fill(); } g.fillStyle = '#e02a2a'; g.beginPath(); g.ellipse(140, 150, 40, 50, 0, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.moveTo(140, 200); g.quadraticCurveTo(120, 250, 145, 310); g.stroke(); },   // a red balloon in the sky
];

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
  const floorMat = whiteFloor(), wallMat = blackWall();   // (build 164: plain white floor, black walls)
  const decoG = new THREE.Group();                          // small decorations, merged into a few meshes at the end (build 164: much faster)
  const VD = decorator(decoG, O, colliders);
  const tunnelMat = new THREE.MeshLambertMaterial({ map: concrete([2, 8]) });
  const steel = L(0x3a3c3d), darkSteel = L(0x1c1d1e), rust = L(0x6b3a1c), yellow = L(0x9a8020);
  const wood = L(0x5a4020), green = L(0x2a4a2a), red = L(0x5a1a14), rubber = L(0x151515);

  // ---- The school hallway (build 93): long, dim, lockers both sides, the
  // school's front doors at the end. Walk through them: you're in the school.
  const SHx0 = -HW - T, SHx1 = -HW - T - SCHOOL_HALL.len, SHf = SHx1;
  if (false) {   // build 154: the hallway to the Mines is gone (you get to the caves down the dark shaft in the game modes room)
    const SH = SCHOOL_HALL, z0 = SH.z - SH.half, z1 = SH.z + SH.half, H = SH.h;
    const tile = new THREE.MeshLambertMaterial({ map: concrete([2, 20]) }), paint = L(0x9a9480), ceil = L(0x5a5a54);
    box(SHf, -1, z0 - 0.3, SHx0, 0, z1 + 0.3, tile);
    box(SHf, H, z0, SHx0, H + 0.3, z1, ceil);
    box(SHf, 0, z0 - 0.3, SHx0, H, z0, paint);
    box(SHf, 0, z1, SHx0, H, z1 + 0.3, paint);
    const lockerCols = [L(0x3a5a7a), L(0x36567a), L(0x7a3a32)], dark = L(0x101010);
    for (let x = SHx0 - 2; x > SHf + 2; x -= 0.55) for (const side of [-1, 1]) {
      const z = side < 0 ? z0 + 0.22 : z1 - 0.22, k = Math.abs(Math.round(x * 7)) % 11;
      if (k === 4) continue;                                                   // a missing one
      box(x - 0.26, 0, z - 0.2, x + 0.26, 1.9, z + 0.2, lockerCols[k % 3], false);
      if (k === 7) box(x - 0.2, 0.1, z - side * 0.21, x + 0.2, 1.8, z - side * 0.2, dark, false);   // one hanging open
    }
    // Light panels down the middle (a few dead), and green stripes.
    const lampOn = new THREE.MeshBasicMaterial({ color: 0xe8f0e0 }), lampOff = L(0x2a2a28);
    for (let x = SHx0 - 3, k = 0; x > SHf + 2; x -= 5, k++) box(x - 0.6, H - 0.05, SH.z - 0.3, x + 0.6, H, SH.z + 0.3, k % 4 === 2 ? lampOff : lampOn, false);
    box(SHf, 2.2, z0, SHx0, 2.35, z0 + 0.02, green, false); box(SHf, 2.2, z1 - 0.02, SHx0, 2.35, z1, green, false);
    // The end: the rusty elevator (built by main.js with salvage.js buildLift)
    // in a rock-walled bay; its shaft goes down to the school.
    const rock = L(0x3a3630), cz0 = SH.z - 1.25, cz1 = SH.z + 1.25, bx = SHf - 2.25;
    box(bx - 0.3, 0, z0, bx, H, z1, rock);
    box(bx, 0, z0, SHf, H, cz0, rock);
    box(bx, 0, cz1, SHf, H, z1, rock);
    box(bx, 3.3, cz0, SHf, H, cz1, rock);
    // Signs.
    plane(2.4, 0.6, signTex('MINE ELEVATOR \u25bc THE MINES', { bg: '#2a1a10', fg: '#ffd020', border: '#ffd020' }), SHf + 0.02, 3.9, SH.z, Math.PI / 2);
    plane(3.0, 0.55, signTex('THE MINES', { bg: '#102010', fg: '#80ff60', border: '#80ff60' }), -HW + 0.03, 4.9, SH.z, Math.PI / 2);
    plane(2.4, 0.5, signTex('TO THE MINES', { bg: '#2a1a10', fg: '#ffd020', border: '#ffd020' }), SHx0 - 12, 3, SCHOOL_HALL.z - SCHOOL_HALL.half + 0.02, 0);
  }

  // ---- Build 162: THE NEW LOBBY (the player's drawing). The warehouse is gone: a big pink
  // Valentine's Day OCTAGON. You spawn at the end of a hallway (the cannon on its left), walk
  // in past the computer, and the trampoline tower to the portals stands in the middle. The
  // hole in the floor drops you into the ocean; the item shop and the developer room are on
  // the left, head basketball (the play warehouse) and monster select on the right, and the
  // GAUNTLET obstacle course through the door at the back.
  // Build 163: everything is IN the lobby now (no separate rooms but the developer room): the octagon
  // grew to hold the gauntlet (behind the tower), head basketball and the monkey cannon (right), the
  // monster select and the item shop as open areas.
  const X0 = HALL.x0, X1 = HALL.x1, ON = HALL.z0, OS = HALL.z1, OC = OCT_CHAMFER, OW = X1;
  const V = (c) => new THREE.MeshLambertMaterial({ color: c });
  const tileMat = () => floorMat;
  const OUT = [[X0 + OC, ON], [X1 - OC, ON], [X1, ON + OC], [X1, OS - OC], [X1 - OC, OS], [X0 + OC, OS], [X0, OS - OC], [X0, ON + OC]];
  const inOct = (x, z) => { let c = false; for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) { const [xi, zi] = OUT[i], [xj, zj] = OUT[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  // floor: the hole's own floor at the front; the rest one big tiled shape, with gaps where the areas
  // have floors of their own (the tower, the gauntlet's goo trench, the play area, the monster select, the shop, the dev room)
  const HOLE_R = [-12, -20, 12, OS - 0.05];
  const hole = buildFloorHole(group, colliders, O, { x0: HOLE_R[0], x1: HOLE_R[2], z0: HOLE_R[1], z1: HOLE_R[3], mat: floorMat }, HOLE, 30);
  const GAPS = [HOLE_R, [-RW - T, RZ - T, RW + T, TZ + T], [-9.3, -137.6, 9.3, -62.4], [30.1, -36.3, 64.6, -2.3], [30.1, -66.3, 54.3, -36.3], [30.4, 2.25, 37.1, 12.75], [-43.0, -1.7, -30.4, 9.7], [-30.2, -40, -19.8, -31]];
  { const V2 = (x, z) => new THREE.Vector2(x, -z);
    const shape = new THREE.Shape(OUT.map(([x, z]) => V2(x, z)));
    const rectPath = ([x0, z0, x1, z1]) => new THREE.Path([V2(x0, z0), V2(x0, z1), V2(x1, z1), V2(x1, z0)]);
    for (const g of GAPS) if (g[0] !== 30.1) shape.holes.push(rectPath(g));
    shape.holes.push(new THREE.Path([[30.1, -2.3], [30.1, -66.3], [54.3, -66.3], [54.3, -36.3], [64.6, -36.3], [64.6, -2.3]].map(([x, z]) => V2(x, z))));
    const fl = new THREE.Mesh(new THREE.ShapeGeometry(shape), floorMat);
    fl.rotation.x = -Math.PI / 2; group.add(fl);
    // collision: a grid cut at every edge (over the whole box; outside the octagon is behind its walls), cells outside every gap, joined into runs
    const xs = [...new Set([X0, X1, ...GAPS.flatMap((g) => [g[0], g[2]]), X0 + OC, X1 - OC])].sort((a, b) => a - b);
    const zs = [...new Set([ON, OS, ...GAPS.flatMap((g) => [g[1], g[3]]), ON + OC, OS - OC])].sort((a, b) => a - b);
    const keep = (x, z) => !GAPS.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
    for (let j = 0; j < zs.length - 1; j++) { let run = -1; const zc = (zs[j] + zs[j + 1]) / 2;
      for (let i = 0; i <= xs.length - 1; i++) { const ok = i < xs.length - 1 && keep((xs[i] + xs[i + 1]) / 2, zc);
        if (ok && run < 0) run = i; if (!ok && run >= 0) { solid(xs[run], -1, zs[j], xs[i], 0, zs[j + 1]); run = -1; } } }
  }
  // roof, with the tower going up through it
  const roofM = V(0xdedede);
  for (const [x0, z0, x1, z1] of [[X0, ON, X1, RZ - T], [X0, TZ + T, X1, OS], [X0, RZ - T, -RW - T, TZ + T], [RW + T, RZ - T, X1, TZ + T]]) box(x0, HH, z0, x1, HH + 0.3, z1, roofM);
  // the 4 straight walls (only the front one has a doorway: the hallway)
  box(X0 - T, 0, ON + OC, X0, HH, OS - OC, wallMat); box(X1, 0, ON + OC, X1 + T, HH, OS - OC, wallMat);
  box(X0 + OC, 0, ON - T, X1 - OC, HH, ON, wallMat);
  box(X0 + OC, 0, OS, -HALLWAY.half, HH, OS + T, wallMat); box(HALLWAY.half, 0, OS, X1 - OC, HH, OS + T, wallMat); box(-HALLWAY.half, HALLWAY.h, OS, HALLWAY.half, HH, OS + T, wallMat);
  // the 4 diagonal walls: a turned slab to look at, and small steps of collision along its inside face
  const CX = (X0 + X1) / 2, CZ = (ON + OS) / 2, diags = [];
  for (const [ax, az, bx, bz] of [[X0, ON + OC, X0 + OC, ON], [X1 - OC, ON, X1, ON + OC], [X1, OS - OC, X1 - OC, OS], [X0 + OC, OS, X0, OS - OC]]) {
    const len = Math.hypot(bx - ax, bz - az), mx0 = (ax + bx) / 2, mz0 = (az + bz) / 2, nx = Math.sign(mx0 - CX) * Math.SQRT1_2, nz = Math.sign(mz0 - CZ) * Math.SQRT1_2;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, HH, 0.5), wallMat);
    diags.push({ ax, az, bx, bz, len, nx, nz });
    slab.position.set(mx0 + nx * 0.25, HH / 2, mz0 + nz * 0.25); slab.rotation.y = -Math.atan2(bz - az, bx - ax); group.add(slab);
    for (let k = 0; k <= len; k += 0.4) { const px = ax + (bx - ax) * k / len + nx * 0.42, pz = az + (bz - az) * k / len + nz * 0.42; solid(px - 0.3, 0, pz - 0.3, px + 0.3, HH, pz + 0.3); }
  }
  // ---- the spawn hallway ----
  { const { half, len, h } = HALLWAY, z1 = OS + len;
    box(-half, -1, OS, half, 0, z1, floorMat);
    box(-half, h, OS, half, h + 0.3, z1, roofM);
    box(-half - T, 0, OS, -half, h, z1, wallMat); box(half, 0, OS, half + T, h, z1, wallMat);
    box(-half - T, 0, z1, half + T, h, z1 + T, wallMat);
    plane(6, 1.5, vsign('WELCOME TO HUSH', { w: 1024, h: 256 }), 0, 4.2, z1 - 0.03, Math.PI);
    for (const z of [OS + 3, z1 - 2]) { VD.plant(-half + 0.6, z); VD.plant(half - 0.6, z); }
  }
  // the lore boards (build 150) hang in the hallway now
  const LORE_AT = [[-HALLWAY.half + 0.03, OS + 6, Math.PI / 2], [-HALLWAY.half + 0.03, OS + 17, Math.PI / 2], [HALLWAY.half - 0.03, OS + 6, -Math.PI / 2], [HALLWAY.half - 0.03, OS + 12, -Math.PI / 2], [HALLWAY.half - 0.03, OS + 18, -Math.PI / 2], [-HALLWAY.half + 0.03, OS + 22, Math.PI / 2]];
  plane(12, 3, vsign('H U S H', { w: 1024, h: 256, fg: '#ffffff', bg: '#151515', border: null }), 0, 11, OS - 0.05, Math.PI);
  // ---- standing signs for the areas ----
  const post = (text, x, z, ry, w = 3.4) => { cyl(0.06, 3.4, x, 1.7, z, V(0xffffff), 8); plane(w, 0.75, vsign(text), x + Math.sin(ry) * 0.08, 3.5, z + Math.cos(ry) * 0.08, ry); plane(w, 0.75, vsign(text), x - Math.sin(ry) * 0.08, 3.5, z - Math.cos(ry) * 0.08, ry + Math.PI); };
  post('ITEM SHOP', -28.5, -3, Math.PI / 2);
  post('HEAD BASKETBALL', 27.5, -8, -Math.PI / 2, 3.8);
  post('MONSTER SELECT', 27.5, 1, -Math.PI / 2);
  post('MONKEY CANNON', 27.5, -40, -Math.PI / 2);
  // ---- the developer room: a little building by the left wall (devroom.js builds its inside) ----
  { const x0 = DEV_FRAME.x + 4 - 0.2, x1 = DEV_FRAME.x + 14 + 0.2, z0 = DEV_FRAME.z + 14.0, z1 = DEV_FRAME.z + 14.4, dx = DEV_FRAME.x + DEV_DOOR_X, top = 4.4;
    box(x0, 0, z0, dx - 0.8, top, z1, wallMat); box(dx + 0.8, 0, z0, x1, top, z1, wallMat); box(dx - 0.8, 2.5, z0, dx + 0.8, top, z1, wallMat);
    box(x0, top - 0.2, z0 - 0.15, x1, top + 0.25, DEV_FRAME.z + 23.2, V(0x2a2a2a), false);                  // a dark roof trim
    plane(3.4, 0.62, vsign('DEVELOPER ROOM', { fg: '#ffd040', bg: '#2a1030', border: '#ffd040' }), dx, 3.45, z0 - 0.02, Math.PI);
    // pink wallpaper on its outside (the back and the open side face the lobby), and a sign round the back
    const zb = DEV_FRAME.z + 23.2, skin = V(0xf2f2f0);   // (build 164: a white building on the white floor... with black trim)
    box(x0, 0, zb, x1, top, zb + 0.05, skin, false); box(x1, 0, z0, x1 + 0.05, top, zb + 0.05, skin, false);
    plane(3.6, 0.62, vsign('DEVELOPER ROOM (door round the back)', { fg: '#ffd040', bg: '#2a1030', border: '#ffd040' }), (x0 + x1) / 2, 3.2, zb + 0.07, 0);
  }
  // ---- the computer (friends, name, colour) on the right as you come in ----
  const terminal = buildTerminal(group, new THREE.Vector3(9.5, 0, OS), Math.PI);
  colliders.push(terminal.deskCollider());
  plane(2.6, 0.8, vsign('COMPUTER\nFRIENDS · NAME · COLOR', { fg: '#2a1020' }), 9.5, 2.5, OS - 0.03, Math.PI);
  // ---- Build 155: THE RECYCLER, now by the hole (the way to the ocean) ----
  const RECYCLER = { x: 8.5, z: HOLE.z + 4.5 };
  { const { x, z } = RECYCLER, gM = L(0x2a7a3a), dM = L(0x1a3a22);
    box(x - 1.3, 0, z - 0.7, x + 1.3, 2.2, z + 0.9, gM);
    box(x - 1.0, 2.2, z - 0.5, x + 1.0, 2.5, z + 0.6, dM, false);
    box(x - 0.9, 1.0, z - 0.72, x + 0.9, 1.9, z - 0.7, L(0x0a1a10), false);
    for (const dx of [-0.8, 0, 0.8]) box(x + dx - 0.25, 0.1, z - 0.75, x + dx + 0.25, 0.5, z - 0.7, [L(0xc87533), L(0xd8dde2), L(0xffc42a)][Math.round(dx / 0.8) + 1], false);
    plane(2.4, 0.7, signTex('RECYCLER', { bg: '#0c2a14', fg: '#80ff90', border: '#80ff90' }), x, 2.95, z - 0.55, Math.PI);
    plane(1.75, 0.85, signTex('BRING OCEAN TRASH\nGET COINS', { bg: '#0a1a10', fg: '#c0ffc8', border: '#2a6a3a' }), x, 1.45, z - 0.74, Math.PI);
  }
  // the hole: a heart-post fence round most of it and a sign
  { const n = 14;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; if (Math.abs(Math.sin(a) + 1) < 0.5) continue;   // open on the near (spawn) side
      const x = HOLE.x + Math.cos(a) * (HOLE.rx + 1.4), z = HOLE.z + Math.sin(a) * (HOLE.rz + 1.4);
      cyl(0.05, 0.9, x, 0.45, z, V(0x222222), 6); }
    const s = plane(2.4, 0.9, vsign('THE OCEAN\nJUMP IN!', { fg: '#1a60c0', border: '#40a0ff' }), HOLE.x, 1.6, HOLE.z + HOLE.rz + 1.6, Math.PI);
    cyl(0.05, 1.2, HOLE.x, 0.6, HOLE.z + HOLE.rz + 1.62, V(0xffffff), 6);
  }
  // ---- lounges and plants (build 164: plain, no Valentine's things) ----
  VD.couch(19, 17.2, 0, 0x3a3a40, 3); VD.couch(15.2, 21.5, Math.PI / 2, 0x5a5a62, 2.4); VD.couch(22.8, 21.5, -Math.PI / 2, 0x5a5a62, 2.4); VD.table(19, 21.3);
  VD.couch(-19, 16.5, 0, 0x3a3a40, 3); VD.couch(-19, 24, Math.PI, 0x5a5a62, 3); VD.table(-19, 20.3);
  const plants = [[-HALLWAY.half - 2, OS - 0.8], [HALLWAY.half + 0.8, OS - 0.8], [-14, -28], [14, -28], [-14, 8], [14, -4], [-7.5, TZ + T + 1.2], [7.5, TZ + T + 1.2]];
  for (let z = ON + OC + 4; z < OS - OC; z += 12) { plants.push([X0 + 0.8, z]); if (z > 14 || z < -70) plants.push([X1 - 0.8, z]); }
  for (let x = X0 + OC + 4; x < X1 - OC; x += 12) if (Math.abs(x) > 12) plants.push([x, ON + 0.8]);
  for (const [x, z] of plants) VD.plant(x, z, 1.4 + ((x * 7 + z) % 5 + 5) % 5 * 0.15);
  // ---- PAINTINGS on the black walls (made up here: landscapes, a shark, a monkey, modern art...) ----
  const arts = PAINTINGS.map((draw) => { const c = document.createElement('canvas'); c.width = 256; c.height = 320; draw(c.getContext('2d'), 256, 320); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t }); });
  const frameM = V(0xb8902a); let artK = 0;
  const painting = (x, z, ry, s = 1) => {   // (x, z) on a wall face, ry = the way it faces
    const w = 2.4 * s, h = 3.0 * s, y = 4.2, dx = Math.sin(ry), dz = Math.cos(ry);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.08), frameM); fr.position.set(x + dx * 0.04, y, z + dz * 0.04); fr.rotation.y = ry; decoG.add(fr);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), arts[artK++ % arts.length]); pic.position.set(x + dx * 0.09, y, z + dz * 0.09); pic.rotation.y = ry; group.add(pic);
    const lbl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.02), V(0xe8e0c8)); lbl.position.set(x + dx * 0.06, y - h / 2 - 0.45, z + dz * 0.06); lbl.rotation.y = ry; decoG.add(lbl);
  };
  for (let z = ON + OC + 8; z < OS - OC - 4; z += 14) painting(X0, z, Math.PI / 2, 1.2);
  for (let z = ON + OC + 8; z < OS - OC - 4; z += 14) painting(X1, z, -Math.PI / 2, 1.2);
  for (let x = X0 + OC + 6; x < X1 - OC - 4; x += 13) painting(x, ON, 0, 1.2);
  for (const x of [-17, 20, 32]) painting(x, OS, Math.PI, 1);
  for (const d of diags) for (const k of [0.3, 0.7]) painting(d.ax + (d.bx - d.ax) * k, d.az + (d.bz - d.az) * k, Math.atan2(-d.nx, -d.nz), 1.2);
  mergeByMaterial(decoG, group);
  // ---- Build 150: LORE WALLS. Cork boards with notes pinned up round the spawn hall: what
  // happened to the night shift at this warehouse. (Original story, made up for HUSH.)
  const LORE = [
    ['SHIFT 3 LOG', 'Night crew clocked in at 11:00 PM.\n\nNobody clocked out.\n\nAt 6 AM the machines were still running. Lunches still warm. Every locker still locked.', 'log'],
    ['MISSING', 'HAVE YOU SEEN OUR NIGHT CREW?\n\n14 workers. Last seen near the loading bay, Warehouse 9.\n\nIf you hear them calling your name, DO NOT ANSWER.', 'missing'],
    ['RULES FOR NEW HIRES', '1. Never go down the tunnel alone.\n2. If the lights flicker, stop talking.\n3. Stay quiet. They hunt by SOUND.\n4. Never open the blast door.\n5. Count your arms.', 'rules'],
    ['THE HOLE', 'The floor split open on Tuesday.\n\nSomething down there is breathing. Slow. Big.\n\nForeman says ignore it. Foreman has not been seen since Wednesday.', 'note'],
    ['LAB REPORT #7', 'The ones they catch are not bleeding.\n\nInside there is only warm yellow CHEESE. Stringy. Still moving.\n\nThey are not people any more. - Dr. M', 'lab'],
    ['TORN PAGE', 'They were here first.\n\nEvery door we built opens into one of THEIR places. We only made the way in.\n\nKeep your voice down.\n\n            H U S H', 'torn'],
  ];
  const loreTex = ([title, body, kind]) => tex(512, 640, (g, w, h) => {
    g.fillStyle = '#8a6238'; g.fillRect(0, 0, w, h);                        // cork
    speckle(g, w, h, 2500, ['#6e4a26', '#a47a48', '#5a3a1c']);
    g.strokeStyle = '#4a3018'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);   // frame
    const paper = kind === 'missing' ? '#e8e0c8' : kind === 'lab' ? '#dfe8e4' : kind === 'torn' ? '#d8cca8' : '#ece4cc';
    g.save(); g.translate(w / 2, h / 2); g.rotate((Math.random() - 0.5) * 0.06);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-196, -262, 400, 540);      // shadow
    g.fillStyle = paper; g.beginPath();
    if (kind === 'torn') { g.moveTo(-200, -270); g.lineTo(200, -270); g.lineTo(200, 200); for (let x = 200; x >= -200; x -= 20) g.lineTo(x, 236 + (Math.random() - 0.5) * 30); g.closePath(); }
    else g.rect(-200, -270, 400, 540);
    g.fill();
    if (kind === 'log' || kind === 'rules') { g.strokeStyle = 'rgba(80,110,160,0.35)'; g.lineWidth = 1.5; for (let y = -190; y < 260; y += 30) { g.beginPath(); g.moveTo(-190, y); g.lineTo(190, y); g.stroke(); } }
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(90,60,20,${0.05 + Math.random() * 0.08})`; g.beginPath(); g.arc((Math.random() - 0.5) * 360, (Math.random() - 0.5) * 480, 20 + Math.random() * 40, 0, 7); g.fill(); }   // stains
    g.fillStyle = kind === 'missing' ? '#8a1010' : '#1c1a18'; g.textAlign = 'center';
    g.font = `bold ${kind === 'missing' ? 64 : 40}px sans-serif`; g.fillText(title, 0, -205);
    g.fillStyle = '#2a2420'; g.textAlign = 'left'; g.font = '25px sans-serif';
    let y = -150;
    for (const para of body.split('\n')) {
      if (!para) { y += 16; continue; }
      let line = '';
      for (const word of para.split(' ')) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > 360) { g.fillText(line, -180, y); y += 31; line = word; } else line = t; }
      g.fillText(line, -180, y); y += 31;
    }
    if (kind === 'missing') { g.strokeStyle = '#2a2420'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.strokeRect(-170 + i * 88, 150, 72, 86); g.beginPath(); g.arc(-134 + i * 88, 180, 16, 0, 7); g.stroke(); g.beginPath(); g.arc(-134 + i * 88, 226, 26, Math.PI, 0); g.stroke(); } }
    if (kind === 'lab') { g.fillStyle = '#e8b820'; g.beginPath(); g.ellipse(120, 190, 46, 26, 0.3, 0, 7); g.fill(); g.strokeStyle = '#e8b820'; g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(90 + i * 18, 205); g.quadraticCurveTo(95 + i * 18, 235, 85 + i * 20, 255); g.stroke(); } }
    g.restore();
    g.fillStyle = '#c02020'; g.beginPath(); g.arc(w / 2, 52, 11, 0, 7); g.fill(); g.fillStyle = '#ff8080'; g.beginPath(); g.arc(w / 2 - 3, 49, 4, 0, 7); g.fill();   // pin
  }, [1, 1]);
  // where they hang: [x, z, turn], on the left, right and front walls at eye level
  LORE_AT.forEach(([x, z, ry], i) => plane(1.5, 1.875, loreTex(LORE[i]), x, 2.0, z, ry));

  // ---- Game modes room ------------------------------------------------------
  const roomWall = blackWall();   // (build 164)
  box(-RW, -1, RZ, RW, 0, TZ, floorMat);
  box(-RW, RH, RZ, RW, RH + 0.3, TZ, L(0x8a8880));   // (build 150: a light grey roof, like the hall)
  box(-RW - T, 0, RZ - T, RW + T, RH, RZ, roomWall);                   // back (doors)
  box(-RW - T, 0, RZ, -RW, RH, TZ, roomWall);   // (build 162: the dark opening is gone: the hole in the lobby floor goes to the ocean)
  box(RW, 0, RZ, RW + T, RH, TZ, roomWall);
  const EW = 3, EH = 6.5;   // build 162: a big doorway straight in from the lobby (no tunnel)
  box(-RW - T, 0, TZ, -EW, RH, TZ + T, roomWall);
  box(EW, 0, TZ, RW + T, RH, TZ + T, roomWall);
  box(-EW, EH, TZ, EW, RH, TZ + T, roomWall);
  plane(6.5, 1.3, vsign('TRAMPOLINE TO PORTALS', { w: 1024, h: 205 }), 0, EH + 1.2, TZ + T + 0.03, 0);
  plane(4.6, 0.85, signTex('CHOOSE A GAME MODE', { fg: '#f0e0b0' }), 0, 10.2, RZ + 0.03);   // (build 150: above the blast door, over the balcony)
  const roomLight = new THREE.PointLight(0xffd8a0, 2.4, 26);
  roomLight.position.set(-2, RH - 1.5, (RZ + TZ) / 2);
  group.add(roomLight);

  // ---- Build 151: THE GIANT TRAMPOLINE and the portal ledges ----
  const trampMat = new THREE.MeshLambertMaterial({ map: tex(256, 256, (g, w, h) => {
    g.fillStyle = '#141416'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,70,80,0.5)'; g.lineWidth = 1;
    for (let i = 0; i < w; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  }, [8, 7]) });
  const T0 = TRAMP, TW2 = T0.x1 - T0.x0, TD = T0.z1 - T0.z0;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(TW2, TD, 24, 20), trampMat);
  mat.rotation.x = -Math.PI / 2; mat.position.set((T0.x0 + T0.x1) / 2, 0.06, (T0.z0 + T0.z1) / 2); group.add(mat);
  const matBase = mat.geometry.attributes.position.array.slice();
  // the padded frame round the mat: blue pads with a red stripe, and springs
  const padBlue = L(0x2060c0), padRed = L(0xd03030), springM = L(0x5a5e62);
  for (const [x0, z0, x1, z1] of [[T0.x0 - 0.7, T0.z0 - 0.7, T0.x1 + 0.7, T0.z0], [T0.x0 - 0.7, T0.z1, T0.x1 + 0.7, T0.z1 + 0.7], [T0.x0 - 0.7, T0.z0, T0.x0, T0.z1], [T0.x1, T0.z0, T0.x1 + 0.7, T0.z1]]) {
    box(x0, 0, z0, x1, 0.2, z1, padBlue, false);
    box(x0 + 0.05, 0.2, z0 + 0.05, x1 - 0.05, 0.23, z1 - 0.05, padRed, false);
  }
  for (let x = T0.x0 + 0.3; x < T0.x1; x += 0.6) for (const z of [T0.z0 - 0.35, T0.z1 + 0.35]) cyl(0.018, 0.5, x, 0.1, z, springM, 5, Math.PI / 2);
  for (let z = T0.z0 + 0.3; z < T0.z1; z += 0.6) for (const x of [T0.x0 - 0.35, T0.x1 + 0.35]) cyl(0.018, 0.5, x, 0.1, z, springM, 5, 0, Math.PI / 2);
  plane(5.5, 1.0, signTex('BOUNCE! HIGHER PORTALS \u25b2', { fg: '#60c0ff', border: '#2060c0' }), 0, 2.6, T0.z1 + 2.9, Math.PI);
  let trampSquash = 0, trampWas = false; const trampAt = new THREE.Vector2();
  // LEDGES: one for each portal up the side walls, sticking out over the trampoline's edge so you
  // can grab them as you fly up. A coloured edge strip and a big level number make them easy to see.
  const ledgeCols = [0x40c060, 0xe0a020, 0xe04040, 0x9a10c0];
  const ledges = [];
  const addLedge = (side, z, y, lvl, hw = 2.2) => {   // hw: half its width along the wall
    const x0 = side < 0 ? -RW : RW - 3.4, x1 = side < 0 ? -RW + 3.4 : RW;
    box(x0, y - 0.35, z - hw, x1, y, z + hw, L(0x4a4844));
    box(x0, y - 0.6, z - hw, x1, y - 0.35, z + hw, darkSteel, false);
    const ex = side < 0 ? x1 : x0;   // the open edge
    box(ex - 0.06, y - 0.36, z - hw, ex + 0.06, y + 0.05, z + hw, L(ledgeCols[lvl - 1]), false);
    // a low lip to grab (not a wall: you can climb straight over it)
    box(ex - 0.05, y, z - hw, ex + 0.05, y + 0.18, z + hw, yellow, false);
    // brace under it, down the wall
    for (const dz of [-1.8, 1.8]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.6), darkSteel); m.position.set((x0 + x1) / 2 + side * 0.9, y - 1.6, z + dz); m.rotation.set(0, Math.PI / 2, side * -0.75); group.add(m); }
    plane(1.6, 0.9, signTex('LEVEL ' + (lvl + 1), { fg: '#fff', bg: '#' + new THREE.Color(ledgeCols[lvl - 1]).multiplyScalar(0.45).getHexString(), border: '#' + new THREE.Color(ledgeCols[lvl - 1]).getHexString() }),
      ex + side * -0.08, y - 0.9, z, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    ledges.push({ side, z, y });
  };
  const roomLight2 = new THREE.PointLight(0xffd8a0, 3.2, 30);
  roomLight2.position.set(0, 12, (RZ + TZ) / 2);
  group.add(roomLight2);
  const stairDoor = () => {};   // (build 151: no stairs any more: the trampoline takes you up)
  // Doors: real portals for the modes we have, boarded up "coming soon" ones.
  const doorXs = [-6.2, 6.2]; // the blast door is in the middle
  const back = portalDefs.filter((d) => d.wall !== 'left' && d.wall !== 'right' && d.wall !== 'front');
  const fy = (def) => def.y ?? (def.floor === 2 ? F2 : 0);   // build 79: which floor the door is on (build 151: or its ledge's height)
  // A stone portal arch (rippling surface, glowing runes) at (x, z), turned ry.
  const arches = [];
  const arch = (def, x, z, ry) => {
    const a = makeArch(def.color ?? 0xb01010);
    a.group.position.set(x, fy(def), z); a.group.rotation.y = ry;
    if (def.scale) a.group.scale.setScalar(def.scale);   // build 152: BE THE MONSTER is a giant portal
    group.add(a.group); arches.push(a);
    return a;
  };
  // Doors on the room's left wall (x = -RW), facing into the room.
  const sidePortals = portalDefs.filter((d) => d.wall === 'left').map((def) => {
    const z = def.z ?? -38, x = -RW;
    if (def.y) addLedge(-1, z, def.y, LEDGE_Y.indexOf(def.y) + 1, def.scale ? 1.36 * def.scale : 2.2);
    arch(def, x + 0.02, z, Math.PI / 2);
    const k = def.scale || 1;
    plane(2.6 * k, 0.75 * k, signTex(def.label), x + 0.05, fy(def) + 3.95 * k, z, Math.PI / 2);
    return { ...def, x, z, side: true, world: new THREE.Vector3(O.x + x, O.y + fy(def), O.z + z) };
  });
  const portals = back.map((def, i) => {
    const x = doorXs[i] ?? 0;
    arch(def, x, RZ + 0.02, 0);
    plane(2.4, 0.75, signTex(def.label), x, 3.95, RZ + 0.05);
    return { ...def, x, world: new THREE.Vector3(O.x + x, 0, O.z + RZ) };
  });
  // Doors on the room's right wall (x = +RW), facing into the room ('bare': no arch, e.g. the elevator).
  const rightPortals = portalDefs.filter((d) => d.wall === 'right').map((def) => {
    const z = def.z ?? -38, x = RW;
    if (def.y) addLedge(1, z, def.y, LEDGE_Y.indexOf(def.y) + 1);
    if (def.bare) {
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), new THREE.MeshBasicMaterial({ color: def.color ?? 0xb01010 }));
      glow.position.set(x - 0.02, fy(def) + 1.5, z); glow.rotation.y = -Math.PI / 2;
      group.add(glow);
    } else arch(def, x - 0.02, z, -Math.PI / 2);
    plane(2.6, 0.75, signTex(def.label), x - 0.05, fy(def) + (def.bare ? 3.8 : 3.95), z, -Math.PI / 2);
    return { ...def, x, z, side: true, right: true, world: new THREE.Vector3(O.x + x, O.y + fy(def), O.z + z) };
  });
  // Doors on the room's front wall (z = TZ, either side of the tunnel), facing back into the room (build 69).
  const frontPortals = portalDefs.filter((d) => d.wall === 'front').map((def) => {
    const x = def.x ?? -5.5, z = TZ;
    arch(def, x, z - 0.02, Math.PI);
    plane(2.6, 0.75, signTex(def.label), x, 3.95, z - 0.05, Math.PI);
    return { ...def, x, z, front: true, world: new THREE.Vector3(O.x + x, 0, O.z + z) };
  });
  portals.push(...sidePortals, ...rightPortals, ...frontPortals);
  for (const x of doorXs.slice(back.length)) {
    box(x - 1.3, 0, RZ, x - 1.0, 3.0, RZ + 0.3, steel, false);
    box(x + 1.0, 0, RZ, x + 1.3, 3.0, RZ + 0.3, steel, false);
    box(x - 1.3, 3.0, RZ, x + 1.3, 3.3, RZ + 0.3, steel, false);
    plane(2.0, 3.0, null, x, 1.5, RZ + 0.02, 0, { color: 0x080808 });
    for (const [y, a] of [[0.7, 0.25], [1.5, -0.2], [2.3, 0.15]]) place(new THREE.BoxGeometry(2.3, 0.22, 0.06), wood, x, y, RZ + 0.12, 0, 0, a); // planks
    plane(2.4, 0.75, signTex('COMING SOON', { fg: '#808080', border: '#444' }), x, 3.8, RZ + 0.05);
  }

  // Straight ahead as you come out of the tunnel.
  const blast = buildBlastDoor(group, 0, RZ, 0);
  box(-3.3, 0, RZ, 3.3, 9.6, RZ + 1.0, null); // the closed door is solid
  blast.collider = colliders[colliders.length - 1];
  blast.colliderHome = { min: blast.collider.min.clone(), max: blast.collider.max.clone() };

  // Merge everything static.
  for (const [mat, geos] of pending) {
    const merged = mergeGeometries(geos);
    group.add(new THREE.Mesh(merged, mat));
  }

  let flickerUntil = 0, next = 3;
  return {
    group, wallMat,
    colliders,
    terminal,
    spawn: new THREE.Vector3(O.x, 0, O.z + HALL.z1 + HALLWAY.len - 4),   // build 162: at the end of the hallway
    hole,
    // Build 93: where the elevator to the school goes (local to the group: cage middle).
    schoolLift: { x: SHf - 1, z: SCHOOL_HALL.z },
    portals,
    blastDoor: blast,
    tick(t) {
      blast.tick(t);
      if (trampSquash > 0 || trampWas) {   // build 151: the mat dips where you landed, then wobbles back
        trampSquash = Math.max(0, trampSquash - 0.03); trampWas = trampSquash > 0;
        const P = mat.geometry.attributes.position, A = P.array, cx = mat.position.x, cz = mat.position.z;
        for (let i = 0; i < P.count; i++) { const x = matBase[i * 3] + cx, z = -matBase[i * 3 + 1] + cz, d = Math.hypot(x - trampAt.x, z - trampAt.y); A[i * 3 + 2] = -trampSquash * 0.45 * Math.exp(-d * d / 6) * Math.cos(Math.min(d, 6) * 0.3); }
        P.needsUpdate = true;
      }
      arches.forEach((a, i) => a.tick(t, i * 1.7));
      if (t > next) { flickerUntil = t + 0.8; next = t + 3 + Math.random() * 6; }
      // (build 148: the spawn's lamps stay on, no flicker)

      VD.tick(t);   // build 162: the balloons bob
    },
    // Blast door: opens when you come close; walk into the open doorway to go.
    nearBlastDoor(headWorld) { return headWorld.z < O.z + TZ - 0.5 && headWorld.z > O.z + RZ - 1 && Math.abs(headWorld.x - O.x) < RW + 0.5 && Math.hypot(headWorld.x - O.x, headWorld.z - (O.z + RZ)) < 17; },
    inBlastDoorway(headWorld) {
      return blast.passable && headWorld.z < O.z + RZ + 0.6 && Math.abs(headWorld.x - O.x) < 2.8 && headWorld.y < O.y + 8;
    },
    // Which portal (if any) is the player's head inside?
    portalAt(headWorld) {
      for (const p of portals) {
        const py = O.y + fy(p);   // build 151: you have to be up at the portal's height
        if (headWorld.y < py - 0.2 || headWorld.y > py + 3.2 * (p.scale || 1)) continue;
        if (p.front) { if (Math.abs(headWorld.x - p.world.x) < 1.0 && headWorld.z > p.world.z - 0.6 && headWorld.z < p.world.z + 0.6) return p; continue; }
        if (p.side) { if (Math.abs(headWorld.z - p.world.z) < 1.0 * (p.scale || 1) && (p.right ? headWorld.x > p.world.x - 0.6 && headWorld.x < p.world.x + 1.5 : headWorld.x < p.world.x + 0.6 && headWorld.x > p.world.x - 1.5)) return p; continue; }   // (build 154: not from behind the wall, e.g. the dark shaft)
        if (Math.abs(headWorld.x - p.world.x) < 1.0 * (p.scale || 1) && headWorld.z < p.world.z + 0.6 && headWorld.z > p.world.z - 1.5) return p;   // (build 164: it had no far end, so walking anywhere behind it at that height sent you in)
      }
      return null;
    },
    // Build 79: walking into the stairs doorway -> 'up' (floor 1) or 'down' (floor 2), else null.
    stairAt() { return null; },   // (build 151: no stairs)
    // Build 154: fallen far enough down the dark shaft to land in the caves.
    recycler: new THREE.Vector3(O.x + RECYCLER.x, O.y, O.z + RECYCLER.z),   // build 155
    fellInPit() { return false; },   // (build 162: the dark opening is gone)   // (above locomotion's respawnBelowY of -20)
    onFloor2(headWorld) { return headWorld.y > O.y + 3; },   // up off the floor (on a ledge or in the air)
    // Build 151: the trampoline. onTramp: is this spot over the mat? bounceFx: make the mat dip.
    onTramp(p) { return p.x > O.x + TRAMP.x0 && p.x < O.x + TRAMP.x1 && p.z > O.z + TRAMP.z0 && p.z < O.z + TRAMP.z1; },
    bounceFx(p, k = 1) { trampSquash = Math.min(1, k); trampAt.set(p.x - O.x, p.z - O.z); },
    ledges,
    stairLanding(floor) { return new THREE.Vector3(O.x - RW + 2.6, O.y + (floor === 2 ? F2 : 0), O.z + STAIR_Z); },
  };
}

// ---- Blast door ----------------------------------------------------------------
// A giant bomb-shelter blast door (3x a normal mode door) set into the right
// wall at local (x, ., z), facing into the room. Extreme Survival goes here.
// Closed for now ("COMING SOON"); open() rolls it aside for when the mode exists.
function hazardTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#d8a810'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#111';
  for (let i = -256; i < 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 - 256, 256); g.lineTo(i - 256, 256); g.fill(); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,40,20,${Math.random() * 0.35})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 2 + Math.random() * 4); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function doorTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = '#4a5048'; g.fillRect(0, 0, 512, 768);
  for (let i = 0; i < 2500; i++) { // grime and rust
    const r = Math.random();
    g.fillStyle = r < 0.5 ? `rgba(20,20,18,${Math.random() * 0.25})` : `rgba(110,55,20,${Math.random() * 0.3})`;
    g.fillRect(Math.random() * 512, Math.random() * 768, 1 + Math.random() * 10, 1 + Math.random() * 6);
  }
  for (let i = 0; i < 40; i++) { // rust streaks running down
    const x = Math.random() * 512, y = Math.random() * 600;
    const grd = g.createLinearGradient(0, y, 0, y + 160);
    grd.addColorStop(0, 'rgba(120,50,15,0.45)'); grd.addColorStop(1, 'rgba(120,50,15,0)');
    g.fillStyle = grd; g.fillRect(x, y, 3 + Math.random() * 5, 160);
  }
  g.font = 'bold 54px Impact, Arial Black, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(200,190,160,0.75)';
  g.fillText('BLAST DOOR', 256, 150);
  g.font = 'bold 30px Arial, sans-serif';
  g.fillText('SHELTER 06  ·  DO NOT OPEN', 256, 195);
  g.fillStyle = 'rgba(160,20,10,0.8)';
  g.font = 'bold 46px Impact, Arial Black, sans-serif';
  g.fillText('☢', 256, 690);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildBlastDoor(parent, x, z, rotY = -Math.PI / 2) {
  const W = 6, H = 9;                       // opening: 3x a normal door (2 x 3 m)
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotY;                   // local +z faces into the room
  parent.add(root);
  const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0, to = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz); m.rotation.set(rx, ry, rz); to.add(m); return m;
  };
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const concrete = L(0x6a6862), steel = L(0x3d423e), dark = L(0x1a1c1b), bolt = L(0x8a8a80);
  const hazard = new THREE.MeshLambertMaterial({ map: hazardTex() });

  // Thick concrete surround with hazard-striped jambs and lintel.
  add(new THREE.BoxGeometry(W + 2.4, 1.2, 1.0), concrete, 0, H + 0.6, 0.3);
  add(new THREE.BoxGeometry(1.2, H, 1.0), concrete, -W / 2 - 0.6, H / 2, 0.3);
  add(new THREE.BoxGeometry(1.2, H, 1.0), concrete, W / 2 + 0.6, H / 2, 0.3);
  add(new THREE.BoxGeometry(0.5, H, 0.06), hazard, -W / 2 - 0.35, H / 2, 0.83);
  add(new THREE.BoxGeometry(0.5, H, 0.06), hazard, W / 2 + 0.35, H / 2, 0.83);
  add(new THREE.BoxGeometry(W + 1.2, 0.5, 0.06), hazard, 0, H + 0.35, 0.83);
  add(new THREE.BoxGeometry(W + 2.4, 0.15, 1.6), hazard, 0, 0.075, 1.0); // sill

  // The door leaf (in its own group so it can roll aside later).
  const leaf = new THREE.Group();
  root.add(leaf);
  add(new THREE.BoxGeometry(W, H, 0.7), new THREE.MeshLambertMaterial({ map: doorTex() }), 0, H / 2, 0.35, 0, 0, 0, leaf);
  // Reinforcing ribs, rivets.
  for (const y of [1.2, 3.4, 5.6, 7.8]) {
    add(new THREE.BoxGeometry(W - 0.3, 0.35, 0.18), steel, 0, y, 0.78, 0, 0, 0, leaf);
    for (let bx = -W / 2 + 0.4; bx <= W / 2 - 0.3; bx += 0.55) add(new THREE.SphereGeometry(0.06, 6, 4), bolt, bx, y, 0.88, 0, 0, 0, leaf);
  }
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.3, H - 0.4, 0.16), steel, sx * (W / 2 - 0.25), H / 2, 0.78, 0, 0, 0, leaf);
  // Locking bolts sticking out into the frame.
  for (const y of [1.5, 4.5, 7.5]) for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 10), bolt, sx * (W / 2 + 0.05), y, 0.45, 0, 0, Math.PI / 2, leaf);
  // Big locking wheel.
  const wheel = new THREE.Group();
  wheel.position.set(0, 4.5, 1.05);
  leaf.add(wheel);
  add(new THREE.TorusGeometry(1.05, 0.1, 8, 28), L(0x7a1a12), 0, 0, 0, 0, 0, 0, wheel);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(2.1, 0.12, 0.1), L(0x7a1a12), 0, 0, 0, 0, 0, (i * Math.PI) / 4, wheel);
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.35, 16), dark, 0, 0, -0.1, Math.PI / 2, 0, 0, wheel);
  // Huge hinges and hydraulic rams on the left.
  for (const y of [1.6, 7.4]) {
    add(new THREE.CylinderGeometry(0.32, 0.32, 1.4, 14), steel, -W / 2 - 0.15, y, 0.95, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 10), bolt, -W / 2 - 0.75, y + (y < 4 ? 1.6 : -1.6), 0.95);
  }

  // Red rotating warning beacon and signs above.
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2010 });
  add(new THREE.CylinderGeometry(0.22, 0.25, 0.35, 12), beaconMat, 0, H + 1.45, 0.75);
  add(new THREE.BoxGeometry(0.6, 0.12, 0.4), dark, 0, H + 1.22, 0.75);
  const beacon = new THREE.SpotLight(0xff2010, 30, 22, 0.5, 0.5, 1.2);
  beacon.position.set(0, H + 1.45, 0.75);
  root.add(beacon); root.add(beacon.target);
  const sign = (text, w, h, y, fg, bg) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(text, { fg, bg, border: '#d8a810', w: 1024, h: 200 }) }));
    m.position.set(0, y, 0.84); root.add(m); return m;
  };
  sign('EXTREME SURVIVAL', 5.2, 1.0, -1, '#ff4030', '#140808').position.set(0, H + 0.4, 1.12);
  const soon = sign('SURVIVORS ONLY', 3.2, 0.62, 0, '#c0b080', '#111');
  soon.position.set(0, 2.6, 1.13);
  soon.rotation.z = -0.06;
  leaf.add(soon); // rolls away with the door
  // Behind the door: a dark passage with a faint red glow (you teleport in it).
  const passage = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0x120404 }));
  passage.position.set(0, H / 2, 0.02);
  root.add(passage);

  let openT = -1, lastT = -1;
  return {
    z, root, leaf, wheel,
    isOpen: false,
    passable: false,
    collider: null, colliderHome: null,
    open() { if (openT < 0) { openT = 0; this.isOpen = true; this.onOpen?.(); } },
    close() {
      openT = -1; this.isOpen = false; this.passable = false;
      wheel.rotation.z = 0; leaf.position.x = 0;
      if (this.collider) { this.collider.min.copy(this.colliderHome.min); this.collider.max.copy(this.colliderHome.max); }
    },
    tick(t) {
      const dt = Math.min(0.1, lastT >= 0 ? t - lastT : 0); lastT = t;
      // Beacon sweeps round.
      const a = t * 3;
      beacon.target.position.set(Math.sin(a) * 6, 2, 0.75 + Math.cos(a) * 6);
      beaconMat.color.setHex(Math.sin(a) > 0 ? 0xff2010 : 0x701008);
      if (openT >= 0 && openT < 6) { // wheel spins, then the leaf rolls aside
        openT += dt;
        wheel.rotation.z = Math.min(openT, 2) * Math.PI * 1.5;
        leaf.position.x = openT > 2 ? Math.min(1, (openT - 2) / 3.5) ** 2 * W : 0;
        if (!this.passable && leaf.position.x > W * 0.6) {
          this.passable = true;
          this.collider?.min.set(1e6, 1e6, 1e6); this.collider?.max.set(1e6 + 1, 1e6 + 1, 1e6 + 1);
        }
      }
    },
  };
}
