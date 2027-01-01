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
export { HALL };

export const HUB_ORIGIN = new THREE.Vector3(-200, 0, 0);
export const MONSTER_DOOR_Z = 7.5; // doorway in the right wall of the hall
export const MONSTER_ROOM = { at: new THREE.Vector3(HALL.x1 + 0.4, 0, MONSTER_DOOR_Z), rotY: Math.PI / 2 };
export const PLAY_DOOR_Z = -9;     // doorway in the right wall (the play warehouse)
export const SHOP_DOOR_X = -5.5;   // doorway in the front wall of the hall
export const DEV_DOOR_X = 9;       // the SECRET door in the front wall (build 66, devroom.js): a 1.6 m gap the door panel fills
export const SHOP_ROOM = { at: new THREE.Vector3(SHOP_DOOR_X, 0, HALL.z1 + 0.4), rotY: 0 };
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

  // ---- Hall shell -----------------------------------------------------------
  // Build 126: way bigger (hall.js). Things from the old, smaller hall that were
  // against a side or the front wall moved out with it: mbox/mx/mz below.
  const mbox = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => { const dx = moveX((x0 + x1) / 2) - (x0 + x1) / 2, dz = moveZ((z0 + z1) / 2) - (z0 + z1) / 2; box(x0 + dx, y0, z0 + dz, x1 + dx, y1, z1 + dz, mat, isSolid); };
  const mx = moveX, mz = moveZ;
  // Build 116: a huge jagged hole in the hall floor (where it goes: not decided yet).
  const hole = buildFloorHole(group, colliders, O, { x0: -HW, x1: HW, z0: -HD, z1: HZ1, mat: new THREE.MeshLambertMaterial({ map: concrete([12 / 32, 10 / 28]) }) },
    { x: 3.9, z: 0.4, rx: 3.3, rz: 2.7 });   // clear of the pillar at x 8
  box(-HW, HH, -HD, HW, HH + 0.3, HZ1, new THREE.MeshStandardMaterial({ color: 0x8a8880, roughness: 0.9 }));   // build 148: a light grey roof, not pitch black
  // Front wall, with a doorway to the ITEM SHOP (see shop.js) and the secret door.
  box(-HW - T, 0, HZ1, SHOP_DOOR_X - 1.8, HH, HZ1 + T, wallMat);
  box(SHOP_DOOR_X + 1.8, 0, HZ1, DEV_DOOR_X - 0.8, HH, HZ1 + T, wallMat);
  box(DEV_DOOR_X + 0.8, 0, HZ1, HW + T, HH, HZ1 + T, wallMat);
  box(DEV_DOOR_X - 0.8, 2.5, HZ1, DEV_DOOR_X + 0.8, HH, HZ1 + T, wallMat);
  box(SHOP_DOOR_X - 1.8, 3.0, HZ1, SHOP_DOOR_X + 1.8, HH, HZ1 + T, wallMat);
  // Left wall, with the doorway to the SCHOOL HALLWAY (build 93).
  const SH = SCHOOL_HALL, shZ0 = SH.z - SH.half, shZ1 = SH.z + SH.half;
  box(-HW - T, 0, -HD, -HW, HH, shZ0, wallMat);
  box(-HW - T, 0, shZ1, -HW, HH, HZ1, wallMat);
  box(-HW - T, 0, shZ0, -HW, SH.h, shZ1, wallMat);   // build 154: the hallway doorway is walled up
  box(-HW - T, SH.h, shZ0, -HW, HH, shZ1, wallMat);
  // Right wall, with a doorway to the MONSTER SELECT room (see monsterroom.js).
  // (with a doorway to the PLAY WAREHOUSE under the catwalk, see playground.js)
  box(HW, 0, -HD, HW + T, HH, PLAY_DOOR_Z - 1.6, wallMat);
  box(HW, 0, PLAY_DOOR_Z + 1.6, HW + T, HH, MONSTER_DOOR_Z - 1.8, wallMat);
  box(HW, 3.0, PLAY_DOOR_Z - 1.6, HW + T, HH, PLAY_DOOR_Z + 1.6, wallMat);
  box(HW, 0, MONSTER_DOOR_Z + 1.8, HW + T, HH, HZ1, wallMat);
  box(HW, 3.3, MONSTER_DOOR_Z - 1.8, HW + T, HH, MONSTER_DOOR_Z + 1.8, wallMat);
  // Back wall, left and right of the tunnel, with tall factory windows up high (build 102).
  for (const [a0, a1, cs] of [[-HW - T, -TW, [-26, -19, -12, -6]], [TW, HW + T, [6, 12, 19, 26]]]) {
    cutWall(group, (x0, y0, z0, x1, y1, z1) => box(x0, y0, z0, x1, y1, z1, wallMat), solid,
      { axis: 'x', a0, a1, t0: -HD - T, t1: -HD, h: HH, holes: cs.map((c) => ({ c, w: 3.2, y0: 5.4, y1: 9.8 })) });
  }
  addView(group, { x: 0, z: -75, ry: 0, len: 220, y: -3, h: 50 });
  box(-TW, TH, -HD - T, TW, HH, -HD, wallMat);                  // above tunnel

  // Columns, roof trusses, purlins. (The old hall's six columns are still where they were.)
  const COLS_X = [-20, -8, 8, 20], COLS_Z = [-8, 0, 8, 19, 28];
  for (const x of COLS_X) for (const z of COLS_Z) box(x - 0.3, 0, z - 0.3, x + 0.3, HH, z + 0.3, steel);
  for (const z of COLS_Z) box(-HW, HH - 0.8, z - 0.15, HW, HH - 0.3, z + 0.15, steel, false);
  for (const x of [-20, -8, 0, 8, 20]) box(x - 0.1, HH - 0.6, -HD, x + 0.1, HH - 0.3, HZ1, steel, false);

  // Big hydraulic press (against the left wall): the bed (climbable), four columns, the crosshead
  // and the cylinder to the roof. The moving ram is in hazards.js.
  mbox(-15.5, 0, 3, -11, 1.4, 9, steel);
  for (const x of [-15.45, -11.55]) for (const z of [3.05, 8.55]) mbox(x, 1.4, z, x + 0.4, 6.2, z + 0.4, darkSteel);
  mbox(-15.5, 6.2, 3, -11.1, 6.9, 9, steel);                       // crosshead
  cyl(0.75, HH - 6.9, mx(-13.5), (6.9 + HH) / 2, 6, rust, 16);      // hydraulic cylinder to the roof
  mbox(-11.2, 1.4, 4.5, -10.7, 2.2, 7.5, yellow);                 // control step (the red button is on it)

  // Long conveyor belts with rollers.
  for (const [z0, x0, x1] of [[-4.5, -6, 3], [14, -22, -10], [24, 10, 24]]) {
    box(x0, 0, z0, x1, 0.95, z0 + 1.3, yellow);
    place(new THREE.BoxGeometry(x1 - x0, 0.04, 1.2), rubber, (x0 + x1) / 2, 0.97, z0 + 0.65);
    for (let x = x0 + 0.3; x < x1; x += 0.6) cyl(0.05, 1.3, x, 0.92, z0 + 0.65, steel, 6, Math.PI / 2);
    for (let x = x0 + 1; x < x1; x += 3) box(x, 0.99, z0 + 0.3, x + 0.6, 1.5, z0 + 1, wood); // boxes left on the belt
  }

  // Crate stacks (climb them!). The first two are the old hall's; the rest fill the new space.
  const crates = [
    [10, 9, 0], [11.3, 9, 0], [10, 10.3, 0], [10.6, 9.6, 1.2], [11.4, 10.6, 0], [10.6, 9.6, 2.4],
    [-5, -11, 0], [-3.8, -11, 0], [-4.4, -11, 1.2], [-12, -12, 0], [-12, -10.8, 0], [-10.8, -12, 0],
    // build 126: a big crate mountain front-left, a stack by the back right, and a few strays
    [-16, 26, 0], [-14.8, 26, 0], [-16, 27.2, 0], [-14.8, 27.2, 0], [-13.6, 26.6, 0], [-15.4, 26.6, 1.2], [-14.2, 26.6, 1.2], [-15.4, 27.4, 1.2], [-14.8, 26.9, 2.4], [-14.8, 26.9, 3.6],
    [16, -11, 0], [17.2, -11, 0], [16.6, -11.6, 1.2], [14, 30, 0], [15.2, 30.4, 0], [14.6, 30.2, 1.2], [-2, 22, 0], [5, 17, 0],
  ];
  for (const [x, z, y] of crates) { const X = Math.abs(x) > 13 || z > 13 ? x : mx(x), Z = Math.abs(x) > 13 || z > 13 ? z : mz(z); box(X - 0.6, y, Z - 0.6, X + 0.6, y + 1.2, Z + 0.6, wood); }

  // Catwalk along the right wall, reached by a staircase of crates.
  const CW_Y = 3.6, CX = mx(12.5);
  box(CX, CW_Y - 0.15, -12, HW, CW_Y, 4, steel);
  for (let z = -12; z <= 4; z += 2) box(CX - 0.05, 0, z - 0.08, CX + 0.1, CW_Y - 0.15, z + 0.08, steel); // legs
  box(CX - 0.1, CW_Y, -12, CX, CW_Y + 1, 4, yellow);                 // railing
  box(CX - 0.1, CW_Y + 1, -12, CX, CW_Y + 1.06, 4, yellow, false);
  [[13.5, 5, 0.9], [13.5, 6.2, 1.8], [14.7, 6.2, 2.7]].forEach(([x, z, y]) => mbox(x - 0.6, 0, z - 0.6, x + 0.6, y, z + 0.6, wood));
  box(mx(14.1), 0, 4.4, HW, CW_Y - 0.15, 5.6, wood);                   // top step under the catwalk end

  // Furnace with a glowing mouth and a chimney (against the left wall).
  const brickMat = new THREE.MeshLambertMaterial({ map: brick() });
  // Brick firebox with a big open mouth you can walk into (hazards.js burns you).
  mbox(-16, 0, -8.5, -12.5, 4, -7.2, brickMat);
  mbox(-16, 0, -4.8, -12.5, 4, -3.5, brickMat);
  mbox(-16, 2.3, -7.2, -12.5, 4, -4.8, brickMat);
  mbox(-16, 0, -7.2, -15.2, 2.3, -4.8, brickMat);
  mbox(-15, 4, -7, -13.5, HH, -5, brickMat);
  const fire = new THREE.MeshBasicMaterial({ color: 0xff6a10 });
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.3), fire);   // the fire at the back of the firebox
  mouth.position.set(mx(-15.19), 1.15, -6); mouth.rotation.y = Math.PI / 2;
  group.add(mouth);
  const fireLight = new THREE.PointLight(0xff6a20, 1.5, 9);
  fireLight.position.set(mx(-11.5), 1.2, -6);
  group.add(fireLight);

  // Barrels.
  for (const [x0, z0, c] of [[-10, 11, green], [-9.2, 11.6, red], [-10.4, 12.3, green], [6, -11, red], [6.8, -11.4, green], [6.2, -12.3, rust],
    [24, 14, red], [24.8, 14.6, green], [24.2, 15.5, rust], [-25, 20, green], [-24.2, 20.4, red], [-6, 30, rust], [-5.2, 30.6, green]]) {
    const x = x0, z = z0;
    cyl(0.38, 1.1, x, 0.55, z, c, 12);
    solid(x - 0.38, 0, z - 0.38, x + 0.38, 1.1, z + 0.38);
  }

  // Forklifts (the old one, and one parked in the new front half).
  for (const [fx, fz] of [[0, 0], [16, 34]]) {
    box(fx + 1.5, 0, fz - 10, fx + 3.3, 1.3, fz - 8.4, yellow);
    box(fx + 1.6, 1.3, fz - 9.9, fx + 3.2, 2.4, fz - 9.0, darkSteel, false);
    box(fx + 1.4, 0, fz - 10.9, fx + 1.6, 2.8, fz - 10.0, darkSteel);
    box(fx + 1.5, 0.1, fz - 11.8, fx + 3.3, 0.16, fz - 10.9, steel);
    for (const [x, z] of [[1.5, -8.7], [3.3, -8.7], [1.5, -9.8], [3.3, -9.8]]) cyl(0.3, 0.25, fx + x, 0.3, fz + z, rubber, 10, 0, Math.PI / 2);
  }

  // Pipes along the walls.
  const pipe = L(0x5a4a3a);
  for (const [y, z] of [[6.5, -HD + 0.3], [7.0, -HD + 0.3], [5.2, HZ1 - 0.3], [9.0, HZ1 - 0.3]]) cyl(0.15, 2 * HW, 0, y, z, pipe, 10, 0, Math.PI / 2);
  for (const [y, x] of [[6.0, -HW + 0.3], [6.0, HW - 0.3], [8.8, -HW + 0.3], [8.8, HW - 0.3]]) cyl(0.15, HZ1 + HD, x, y, (HZ1 - HD) / 2, pipe, 10, Math.PI / 2);

  // Chains with hooks hanging from the trusses.
  for (const [x, z, len] of [[-4, -8, 6], [4, 0, 7], [-2, 8, 5.5], [10, -8, 6.5], [-10, 0, 5], [-20, 14, 6], [20, 22, 7.5], [0, 19, 6], [-12, 28, 5], [12, 28, 6.5]]) {
    cyl(0.03, len, x, HH - 0.8 - len / 2, z, darkSteel, 5);
    place(new THREE.TorusGeometry(0.15, 0.04, 6, 12, Math.PI * 1.4), darkSteel, x, HH - 0.95 - len, z);
  }

  // Oil puddles.
  const puddle = new THREE.MeshBasicMaterial({ color: 0x0c0c0a, transparent: true, opacity: 0.65, depthWrite: false });
  for (const [x, z, r] of [[-3, 3, 1.4], [6, 4, 0.9], [-7, -6, 1.1], [0, -12, 0.8], [-18, 10, 1.6], [14, 20, 1.2], [-8, 26, 1.0], [22, -4, 1.3], [3, 29, 0.9]]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(r, 16), puddle);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.01, z); p.scale.y = 0.7;
    group.add(p);
  }

  // Hanging lamps (glowing, no real light = cheap).
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff4dc });
  for (const x of [-24, -12, 0, 12, 24]) for (const z of [-9, 1, 13, 24, 31]) {
    place(new THREE.ConeGeometry(0.45, 0.35, 12, 1, true), steel, x, HH - 2.4, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lampMat);
    bulb.position.set(x, HH - 2.55, z);
    group.add(bulb);
    cyl(0.012, 2.1, x, HH - 1.3, z, darkSteel, 4);
  }
  // Dusty light shafts from broken skylights.
  const shaft = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (const [x, z] of []) {   // build 148: no fake light beams in the spawn
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, HH, 10, 1, true), shaft);
    s.position.set(x, HH / 2, z); s.rotation.z = 0.15;
    group.add(s);
  }

  // Signs.
  plane(10, 2.5, signTex('H U S H', { bg: 'rgba(0,0,0,0)', fg: '#c03020', border: null, w: 1024, h: 256 }), 0, 8.5, HZ1 - 0.05, Math.PI, { transparent: true });
  plane(4.5, 1.2, signTex('GAME MODES  >>>', { fg: '#ffd040' }), 0, TH + 0.9, -HD + 0.02);
  plane(2.6, 0.38, signTex('PLAY WAREHOUSE', { bg: '#102a40', fg: '#ffe070', border: '#ffe070' }), HW - 0.02, 3.2, PLAY_DOOR_Z, -Math.PI / 2);
  plane(2.2, 0.9, signTex('DANGER\nHIGH VOLTAGE', { bg: '#d8b018', fg: '#111', border: '#111' }), HW - 0.02, 2.2, -2, -Math.PI / 2);
  plane(2.2, 0.9, signTex('SHIFT 3\nNEVER ENDED', { bg: '#2a2a2a', fg: '#c0b090' }), -HW + 0.02, 3, 16, Math.PI / 2);
  plane(2.6, 0.8, signTex('COMPUTER: FRIENDS · NAME · COLOR', { fg: '#60ff80', border: '#204020' }), 3, 2.4, HZ1 - 0.03, Math.PI);
  plane(3.0, 0.7, signTex('ITEM SHOP \u25bc', { fg: '#ffd040' }), SHOP_DOOR_X, 3.6, HZ1 - 0.04, Math.PI);
  plane(3.4, 0.7, signTex('MONSTER SELECT \u25b6', { bg: '#2a0a0a', fg: '#ff5040', border: '#ff5040' }), HW - 0.03, 3.9, MONSTER_DOOR_Z, -Math.PI / 2);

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
  [[-HW + 0.03, 22, Math.PI / 2], [-HW + 0.03, 28.5, Math.PI / 2], [HW - 0.03, 18, -Math.PI / 2], [HW - 0.03, 26, -Math.PI / 2], [-16, HZ1 - 0.03, Math.PI], [18, HZ1 - 0.03, Math.PI]]
    .forEach(([x, z, ry], i) => plane(1.5, 1.875, loreTex(LORE[i]), x, 2.0, z, ry));

  // ---- Build 155: THE RECYCLER (front wall, left of the item shop door): bring your backpack of
  // ocean trash here and it's turned into coins. A big green machine with a hopper and a screen.
  const RECYCLER = { x: -11.5, z: HZ1 - 1.0 };
  { const { x, z } = RECYCLER, gM = L(0x2a7a3a), dM = L(0x1a3a22);
    box(x - 1.3, 0, z - 0.7, x + 1.3, 2.2, z + 0.9, gM);
    box(x - 1.0, 2.2, z - 0.5, x + 1.0, 2.5, z + 0.6, dM, false);
    box(x - 0.9, 1.0, z - 0.72, x + 0.9, 1.9, z - 0.7, L(0x0a1a10), false);                   // the screen
    for (const dx of [-0.8, 0, 0.8]) box(x + dx - 0.25, 0.1, z - 0.75, x + dx + 0.25, 0.5, z - 0.7, [L(0xc87533), L(0xd8dde2), L(0xffc42a)][Math.round(dx / 0.8) + 1], false);   // copper / silver / gold bins
    plane(2.4, 0.7, signTex('RECYCLER', { bg: '#0c2a14', fg: '#80ff90', border: '#80ff90' }), x, 2.95, z - 0.55, Math.PI);
    plane(1.75, 0.85, signTex('BRING OCEAN TRASH\nGET COINS', { bg: '#0a1a10', fg: '#c0ffc8', border: '#2a6a3a' }), x, 1.45, z - 0.74, Math.PI);
  }

  // Computer near the front wall.
  const terminal = buildTerminal(group, new THREE.Vector3(3, 0, HZ1), Math.PI);
  colliders.push(terminal.deskCollider());

  // A break-room corner, an arcade row and plants (build 102).
  placeProps(group, colliders, O, [
    { ch: 'o', x: mx(-15.2), z: 0.6, dir: [-1, 0] },
    { ch: 'a', x: 8.6, z: -13.6, dir: [0, -1], cs: 0.8 }, { ch: 'a', x: 9.4, z: -13.6, dir: [0, -1], cs: 0.8 }, { ch: 'a', x: 10.2, z: -13.6, dir: [0, -1], cs: 0.8 },
    { ch: 'p', x: mx(-15.4), z: -1.1, cs: 1 }, { ch: 'p', x: mx(-15.4), z: 2.3, cs: 1 }, { ch: 'p', x: 3, z: -13.4, cs: 1 }, { ch: 'p', x: -3, z: -13.4, cs: 1 },
    // build 126: more round the bigger hall
    { ch: 'o', x: -HW + 0.8, z: 26, dir: [-1, 0] }, { ch: 'p', x: -HW + 0.6, z: 24.4, cs: 1 }, { ch: 'p', x: -HW + 0.6, z: 27.6, cs: 1 },
    { ch: 'a', x: 20.6, z: -13.6, dir: [0, -1], cs: 0.8 }, { ch: 'a', x: 21.4, z: -13.6, dir: [0, -1], cs: 0.8 },
    { ch: 'p', x: -9, z: HZ1 - 0.6, cs: 1 }, { ch: 'p', x: 12, z: HZ1 - 0.6, cs: 1 }, { ch: 'p', x: HW - 0.6, z: 30, cs: 1 },
  ]);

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
  box(-RW, RH, RZ, RW, RH + 0.3, TZ, L(0x8a8880));   // (build 150: a light grey roof, like the hall)
  box(-RW - T, 0, RZ - T, RW + T, RH, RZ, roomWall);                   // back (doors)
  // (build 154: the left wall has THE DARK OPENING cut in it, high above Be The Monster)
  box(-RW - T, 0, RZ, -RW, PIT.y, TZ, roomWall);
  box(-RW - T, PIT.y + PIT.h, RZ, -RW, RH, TZ, roomWall);
  box(-RW - T, PIT.y, RZ, -RW, PIT.y + PIT.h, PIT.z0, roomWall);
  box(-RW - T, PIT.y, PIT.z1, -RW, PIT.y + PIT.h, TZ, roomWall);
  { // the black shaft behind it: a lip to step onto, then nothing but dark, all the way down
    const black = new THREE.MeshBasicMaterial({ color: 0x000000 }), SX0 = -RW - T - 7, SX1 = -RW - T, { z0, z1 } = PIT;
    box(SX0 - 0.3, PIT.deep, z0 - 0.3, SX1, PIT.y + PIT.h + 0.3, z0, black);
    box(SX0 - 0.3, PIT.deep, z1, SX1, PIT.y + PIT.h + 0.3, z1 + 0.3, black);
    box(SX0 - 0.3, PIT.deep, z0, SX0, PIT.y + PIT.h, z1, black);
    box(SX0, PIT.y + PIT.h, z0, SX1, PIT.y + PIT.h + 0.3, z1, black);
    box(SX0, PIT.deep - 0.3, z0, SX1, PIT.deep, z1, black);
    box(SX1 - 1.2, PIT.y - 0.3, z0, SX1, PIT.y, z1, L(0x2a2826));            // the lip, just inside
    box(SX1 - 1.25, PIT.y - 0.3, z0, SX1 - 1.15, PIT.y + 0.04, z1, L(0x6a1010), false);   // a dark red edge: the drop
    // a ledge outside so you can get up to it from the trampoline (like the portal ledges)
    box(-RW, PIT.y - 0.35, z0, -RW + 3.4, PIT.y, z1, L(0x4a4844));
    box(-RW, PIT.y - 0.6, z0, -RW + 3.4, PIT.y - 0.35, z1, darkSteel, false);
    box(-RW + 3.35, PIT.y, z0, -RW + 3.45, PIT.y + 0.18, z1, yellow, false);
    box(-RW + 3.34, PIT.y - 0.36, z0, -RW + 3.46, PIT.y + 0.05, z1, L(0x2a2a2a), false);
    plane(2.6, 0.75, signTex('? ? ?', { bg: '#000', fg: '#8a1a1a', border: '#3a0a0a' }), -RW + 0.05, PIT.y + PIT.h + 0.8, (z0 + z1) / 2, Math.PI / 2);
  }
  box(RW, 0, RZ, RW + T, RH, TZ, roomWall);
  box(-RW - T, 0, TZ, -TW, RH, TZ + T, roomWall);                      // front, left of tunnel
  box(TW, 0, TZ, RW + T, RH, TZ + T, roomWall);
  box(-TW, TH, TZ, TW, RH, TZ + T, roomWall);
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
    spawn: new THREE.Vector3(O.x, 0, O.z + 8),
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

      const f = 0.8 + 0.2 * Math.sin(t * 9) * Math.sin(t * 5.3);
      fire.color.setRGB(1, 0.42 * f, 0.06 * f);
      fireLight.intensity = 1.2 + 0.5 * f;
    },
    // Blast door: opens when you come close; walk into the open doorway to go.
    nearBlastDoor(headWorld) { return headWorld.z < O.z + TZ - 0.5 && Math.hypot(headWorld.x - O.x, headWorld.z - (O.z + RZ)) < 17; },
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
        if (Math.abs(headWorld.x - p.world.x) < 1.0 && headWorld.z < p.world.z + 0.6) return p;
      }
      return null;
    },
    // Build 79: walking into the stairs doorway -> 'up' (floor 1) or 'down' (floor 2), else null.
    stairAt() { return null; },   // (build 151: no stairs)
    // Build 154: fallen far enough down the dark shaft to land in the caves.
    recycler: new THREE.Vector3(O.x + RECYCLER.x, O.y, O.z + RECYCLER.z),   // build 155
    fellInPit(p) { return p.x < O.x - RW - T - 0.5 && p.z > O.z + PIT.z0 && p.z < O.z + PIT.z1 && p.y < O.y - 8; },   // (above locomotion's respawnBelowY of -20)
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
