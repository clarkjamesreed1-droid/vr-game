// HUSH Hotel: a bright, sunny seaside hotel for HIDE & SEEK (not creepy!).
// Lobby with reception, a hallway of guest rooms, a restaurant, a lounge,
// and through the glass wall a pool deck with palm trees and an ocean view.
//
// Text layout (2 m cells), the AI walks it with the usual Grid:
//   '#' wall   'b' glass wall   'h' the pool (blocked for the AI)
//   'T' palm tree   '.' floor
import * as THREE from '../../lib/three/three.module.js';
import { buildExtras, EXTRA_CELLS, BASE_Y } from './hotelextras.js';
import { mergeGeometries } from '../../lib/three/BufferGeometryUtils.js';
import { Grid } from '../ai.js';

export const HOTEL_ORIGIN = new THREE.Vector3(-600, 0, -600);
export const CS = 2;          // cell size (m)
export const W = 30, H = 24;  // cells
const WALL_H = 4;             // indoor ceiling height
export const INDOOR_ROWS = 16; // rows 0..15 are inside (row 15 is the glass wall)
export const SKY = 0xa8d8ff;

// The floor plan.
export function hotelLayout() {
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const wall = (x0, y0, x1, y1, ch = '#') => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; };
  const open = (x0, y0, x1, y1) => wall(x0, y0, x1, y1, '.');
  // Outside walls of the building.
  wall(0, 0, W - 1, 0); wall(0, 0, 0, 15); wall(W - 1, 0, W - 1, 15);
  // Guest rooms along the top: front wall with a door each, walls between.
  wall(0, 5, W - 1, 5);
  for (const x of [7, 14, 21]) wall(x, 1, x, 4);
  for (const x of [3, 10, 17, 25]) open(x, 5, x, 5);
  // Hallway rows 6-7. Then the wall to the lobby level, wide open in the middle.
  wall(0, 8, W - 1, 8); open(10, 8, 19, 8); open(4, 8, 4, 8); open(25, 8, 25, 8);
  // Restaurant (left) | lobby | lounge (right).
  wall(9, 9, 9, 14); open(9, 11, 9, 12);
  wall(20, 9, 20, 14); open(20, 11, 20, 12);
  // Glass wall to the pool deck, with three doorways.
  wall(0, 15, W - 1, 15, 'b'); wall(0, 15, 0, 15); wall(W - 1, 15, W - 1, 15);
  open(4, 15, 5, 15); open(14, 15, 15, 15); open(24, 15, 25, 15);
  // The pool and palm trees on the deck; the railing at the cliff edge.
  wall(9, 17, 20, 20, 'h');
  for (const [x, y] of [[2, 17], [27, 17], [2, 21], [27, 21], [7, 22], [22, 22]]) g[y][x] = 'T';
  wall(0, 23, W - 1, 23);
  // The water slide tower, the diving board and the restaurant stage.
  for (const [x, y] of EXTRA_CELLS) g[y][x] = '%';
  return g.map((r) => r.join(''));
}

export function hotelGrid(rows) {
  return new Grid({ levels: [rows], w: W, h: H, cs: CS, ox: HOTEL_ORIGIN.x - (W * CS) / 2, oz: HOTEL_ORIGIN.z - (H * CS) / 2, fh: WALL_H });
}

// ---- Textures ------------------------------------------------------------------------------
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
const marble = () => canvasTex(256, (g, S) => {
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#e8e2d6' : '#f7f3ea'; g.fillRect(x * S / 2, y * S / 2, S / 2, S / 2); }
  g.strokeStyle = 'rgba(150,140,120,0.25)'; g.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * S, y = Math.random() * S; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 60; y += Math.random() * 40; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = '#c8bca0'; g.lineWidth = 2; g.strokeRect(0, 0, S / 2, S / 2); g.strokeRect(S / 2, S / 2, S / 2, S / 2);
});
const carpet = (base, dot) => canvasTex(128, (g, S) => {
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  g.fillStyle = dot;
  for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) { g.beginPath(); g.moveTo(x + 16, y + 4); g.lineTo(x + 28, y + 16); g.lineTo(x + 16, y + 28); g.lineTo(x + 4, y + 16); g.fill(); }
});
const wood = () => canvasTex(128, (g, S) => {
  g.fillStyle = '#b98a5a'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 16) { g.fillStyle = `rgba(90,55,25,${0.15 + Math.random() * 0.15})`; g.fillRect(0, y, S, 16); g.fillStyle = 'rgba(60,35,15,0.5)'; g.fillRect(0, y, S, 1.5); }
});
const deckTiles = () => canvasTex(128, (g, S) => {
  g.fillStyle = '#efe4cc'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#d2c3a2'; g.lineWidth = 3;
  for (let k = 0; k <= S; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
});
const wallpaper = () => canvasTex(128, (g, S) => {
  g.fillStyle = '#f5ecd6'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#e7d8b4'; for (let x = 0; x < S; x += 32) g.fillRect(x, 0, 12, S);
});
const water = () => canvasTex(256, (g, S) => {
  g.fillStyle = '#39b8e0'; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) { const x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.ellipse(x, y, 10 + Math.random() * 20, 3 + Math.random() * 5, Math.random(), 0, Math.PI * 2); g.stroke(); }
});
const ocean = () => canvasTex(512, (g, S) => {
  g.fillStyle = '#1f7fbf'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.3})`; g.fillRect(Math.random() * S, Math.random() * S, 6 + Math.random() * 18, 1.5); }
  for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(10,60,120,0.25)'; g.fillRect(Math.random() * S, Math.random() * S, 20 + Math.random() * 30, 3); }
});
const sand = () => canvasTex(128, (g, S) => { g.fillStyle = '#f0d9a0'; g.fillRect(0, 0, S, S); for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() < 0.5 ? '#e2c886' : '#fbe9bd'; g.fillRect(Math.random() * S, Math.random() * S, 2, 2); } });

function signTex(lines, { bg = '#1a4f7a', fg = '#ffffff', w = 512, h = 160 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffd56a'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ls = lines.split('\n');
  ls.forEach((l, i) => { g.font = `bold ${Math.floor(h / (ls.length + 0.8))}px sans-serif`; g.fillText(l, w / 2, (h / (ls.length + 1)) * (i + 1)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---- Build -----------------------------------------------------------------------------------
export function buildHotel(scene) {
  const rows = hotelLayout();
  const grid = hotelGrid(rows);
  const O = HOTEL_ORIGIN;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const colliders = [];
  const cx = (x) => grid.ox + (x + 0.5) * CS, cz = (y) => grid.oz + (y + 0.5) * CS;
  const X0 = grid.ox, Z0 = grid.oz, X1 = grid.ox + W * CS, ZIN = grid.oz + INDOOR_ROWS * CS, ZDECK = grid.oz + 23 * CS;
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
  const pending = new Map();
  const place = (geo, mat, x, y, z, ry = 0) => {
    geo.rotateY(ry); geo.translate(x, y, z);
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  // A box centred on (x, z) in world space, w x d footprint.
  const boxAt = (x, z, w, d, y0, y1, mat, isSolid = true) => box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, mat, isSolid);

  const L = (o) => new THREE.MeshLambertMaterial(o);
  const M = {
    marble: L({ map: marble() }),
    carpetRed: L({ map: carpet('#a4343a', '#c25a4c') }),
    carpetTeal: L({ map: carpet('#2f7a7a', '#3f9a92') }),
    wood: L({ map: wood() }),
    deck: L({ map: deckTiles() }),
    wall: L({ map: wallpaper() }),
    white: L({ color: 0xfbf8f0 }),
    ceiling: L({ color: 0xfffcf4 }),
    trim: L({ color: 0xc9a14a }),
    darkWood: L({ color: 0x6a4428 }),
    sheet: L({ color: 0xffffff }),
    blanket: L({ color: 0x3a78b8 }),
    sofa: L({ color: 0x2f6aa0 }),
    cushion: L({ color: 0xf0c060 }),
    cloth: L({ color: 0xfdfbf5 }),
    green: L({ color: 0x3c9a46 }),
    trunk: L({ color: 0x9a7a52 }),
    frond: L({ color: 0x2f9a3a, side: THREE.DoubleSide }),
    tile: L({ color: 0x8fd8ef }),
    lounger: L({ color: 0xffffff }),
    stripe: L({ color: 0xf06a5a, side: THREE.DoubleSide }),
    stripe2: L({ color: 0xffe070, side: THREE.DoubleSide }),
    sand: L({ map: sand() }),
    rock: L({ color: 0xb8a68a }),
    glow: new THREE.MeshBasicMaterial({ color: 0xfff4d0 }),
  };
  M.deck.map.repeat.set(8, 8);
  M.sand.map.repeat.set(30, 6);

  // Floors (one slab per area) and the ceiling.
  const floor = (x0, z0, x1, z1, mat) => box(x0, -0.2, z0, x1, 0, z1, mat);
  floor(X0, Z0, X1, cz(5) + CS / 2, M.carpetRed);                         // rooms
  floor(X0, cz(6) - CS / 2, X1, cz(8) + CS / 2, M.carpetRed);             // hallway
  floor(X0, cz(9) - CS / 2, cx(9) + CS / 2, ZIN, M.wood);                 // restaurant
  floor(cx(10) - CS / 2, cz(9) - CS / 2, cx(19) + CS / 2, ZIN, M.marble); // lobby
  floor(cx(20) - CS / 2, cz(9) - CS / 2, X1, ZIN, M.carpetTeal);          // lounge
  M.marble.map.repeat.set(5, 3.5);
  // Deck around the pool (the pool itself is a hole you can drop into).
  const px0 = cx(9) - CS / 2, px1 = cx(20) + CS / 2, pz0 = cz(17) - CS / 2, pz1 = cz(20) + CS / 2;
  floor(X0, ZIN, X1, pz0, M.deck);
  floor(X0, pz1, X1, ZDECK + CS, M.deck);
  floor(X0, pz0, px0, pz1, M.deck);
  floor(px1, pz0, X1, pz1, M.deck);
  box(X0, WALL_H, Z0, X1, WALL_H + 0.25, ZIN - CS / 2, M.ceiling);

  // Walls, glass, palms, railing.
  const glassMat = new THREE.MeshPhongMaterial({ color: 0xcdeeff, transparent: true, opacity: 0.22, shininess: 90, depthWrite: false });
  const palms = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const x0 = cx(x) - CS / 2, z0 = cz(y) - CS / 2;
    if (x === 7 && y === 2) return;   // the closet behind the painting (hotelextras.js)
    if (ch === '#' && y < INDOOR_ROWS) box(x0, 0, z0, x0 + CS, WALL_H, z0 + CS, M.wall);
    else if (ch === '#') { // railing at the cliff edge: low white rail, tall invisible fence
      box(x0, 0.97, z0 + 0.82, x0 + CS, 1.05, z0 + 0.98, M.white, false);   // top bar
      box(x0, 0.5, z0 + 0.87, x0 + CS, 0.54, z0 + 0.93, M.white, false);    // middle bar
      solid(x0, 0, z0, x0 + CS, 3, z0 + CS);
      place(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6), M.white, x0 + 0.1, 0.52, z0 + 0.9);
    } else if (ch === 'b') {
      solid(x0, 0, z0, x0 + CS, WALL_H, z0 + CS);
      place(new THREE.BoxGeometry(CS, WALL_H, 0.06), glassMat, x0 + CS / 2, WALL_H / 2, z0 + CS / 2);
      place(new THREE.BoxGeometry(0.1, WALL_H, 0.12), M.white, x0 + 0.05, WALL_H / 2, z0 + CS / 2);
    } else if (ch === 'T') palms.push([cx(x), cz(y)]);
  }));
  // Gold trim under the ceiling and skirting along the hall (cheap stripes).
  box(X0, WALL_H - 0.25, cz(5) + CS / 2, X1, WALL_H - 0.15, cz(5) + CS / 2 + 0.03, M.trim, false);

  // Palm trees: a curved trunk and a crown of fronds.
  for (const [x, z] of palms) {
    solid(x - 0.35, 0, z - 0.35, x + 0.35, 6, z + 0.35);
    for (let k = 0; k < 8; k++) place(new THREE.CylinderGeometry(0.17 - k * 0.01, 0.2 - k * 0.01, 0.75, 8), M.trunk, x + Math.sin(k * 0.25) * 0.25, 0.37 + k * 0.72, z);
    const top = new THREE.Vector3(x + Math.sin(1.75) * 0.25, 5.9, z);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const f = new THREE.PlaneGeometry(2.6, 0.55, 4, 1);
      const pos = f.attributes.position;
      for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) + 1.3; pos.setZ(i, -0.22 * u * u); }
      f.rotateX(-Math.PI / 2); f.rotateZ(-0.25); f.translate(1.3, 0, 0);
      place(f, M.frond, top.x, top.y, top.z, a);
    }
    place(new THREE.SphereGeometry(0.28, 8, 6), M.trunk, top.x, top.y - 0.1, top.z);
  }

  // ---- Lobby -----------------------------------------------------------------------------
  const lx = (cx(10) + cx(19)) / 2;
  // Reception desk with a marble top.
  const deskZ = cz(9) + 0.2;
  boxAt(lx, deskZ, 6, 1.0, 0, 1.05, M.darkWood);
  boxAt(lx, deskZ, 6.2, 1.15, 1.05, 1.12, M.marble, false);
  // Bell and a little sign on the desk.
  place(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.trim, lx - 2.4, 1.12, deskZ + 0.2);
  // Columns.
  for (const [x, z] of [[cx(11), cz(10.5)], [cx(18), cz(10.5)], [cx(11), cz(13.5)], [cx(18), cz(13.5)]]) {
    solid(x - 0.3, 0, z - 0.3, x + 0.3, WALL_H, z + 0.3);
    place(new THREE.CylinderGeometry(0.3, 0.3, WALL_H, 14), M.white, x, WALL_H / 2, z);
    place(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14), M.trim, x, WALL_H - 0.1, z);
    place(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14), M.trim, x, 0.1, z);
  }
  // Sofas around a coffee table and a round rug.
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), L({ color: 0xd8b06a }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(lx, 0.01, cz(12.5)); group.add(rug);
  const sofa = (x, z, ry) => {
    const w = 2.2;
    const g = (geo, mat, ox, oy, oz) => { geo.translate(ox, oy, oz); place(geo, mat, x, 0, z, ry); };
    g(new THREE.BoxGeometry(w, 0.45, 0.9), M.sofa, 0, 0.22, 0);
    g(new THREE.BoxGeometry(w, 0.55, 0.25), M.sofa, 0, 0.72, -0.35);
    g(new THREE.BoxGeometry(0.25, 0.3, 0.9), M.sofa, -w / 2 + 0.12, 0.6, 0);
    g(new THREE.BoxGeometry(0.25, 0.3, 0.9), M.sofa, w / 2 - 0.12, 0.6, 0);
    g(new THREE.BoxGeometry(0.5, 0.35, 0.15), M.cushion, -0.5, 0.65, -0.2);
    g(new THREE.BoxGeometry(0.5, 0.35, 0.15), M.cushion, 0.5, 0.65, -0.2);
    solid(x - 1.1, 0, z - 1.1, x + 1.1, 0.5, z + 1.1);
  };
  sofa(lx, cz(11.4), 0);
  sofa(lx, cz(13.6), Math.PI);
  boxAt(lx, cz(12.5), 1.4, 0.7, 0, 0.42, M.darkWood);
  // Chandeliers: glowing balls in a gold ring.
  for (const x of [lx - 4, lx + 4]) {
    const z = cz(12);
    place(new THREE.TorusGeometry(0.6, 0.04, 6, 24).rotateX(Math.PI / 2), M.trim, x, WALL_H - 0.9, z);
    place(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4), M.trim, x, WALL_H - 0.45, z);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; place(new THREE.SphereGeometry(0.09, 8, 6), M.glow, x + Math.cos(a) * 0.6, WALL_H - 0.8, z + Math.sin(a) * 0.6); }
    place(new THREE.SphereGeometry(0.16, 10, 8), M.glow, x, WALL_H - 1.05, z);
  }

  // ---- Guest rooms ---------------------------------------------------------------------------
  for (const [a, b] of [[1, 6], [8, 13], [15, 20], [22, 28]]) {
    const mx = (cx(a) + cx(b)) / 2, z = cz(2);
    // Bed against the back wall.
    boxAt(mx, z, 2.0, 2.4, 0, 0.45, M.darkWood);
    boxAt(mx, z + 0.1, 1.9, 2.2, 0.45, 0.62, M.sheet, false);
    boxAt(mx, z + 0.5, 1.92, 1.3, 0.62, 0.68, M.blanket, false);
    boxAt(mx - 0.45, z - 0.8, 0.7, 0.35, 0.62, 0.8, M.sheet, false);
    boxAt(mx + 0.45, z - 0.8, 0.7, 0.35, 0.62, 0.8, M.sheet, false);
    boxAt(mx, cz(1) - 0.85, 2.2, 0.15, 0, 1.3, M.darkWood, false); // headboard
    // Nightstands with a lamp, a wardrobe, a window to the sky.
    for (const s of [-1, 1]) {
      boxAt(mx + s * 1.5, cz(1) - 0.3, 0.5, 0.45, 0, 0.55, M.wood);
      place(new THREE.SphereGeometry(0.12, 10, 8), M.glow, mx + s * 1.5, 0.75, cz(1) - 0.3);
    }
    boxAt(cx(b) + 0.3, cz(3), 0.7, 1.6, 0, 2.1, M.wood);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshBasicMaterial({ color: 0x9ad6ff, fog: false }));
    win.position.set(mx, 2.2, Z0 + CS + 0.01); group.add(win);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({ map: signTex(String(100 + a + 1), { bg: '#c9a14a', fg: '#3a2410', w: 256, h: 150 }) }));
    sign.position.set(mx, 2.4, cz(5) + CS / 2 + 0.02); group.add(sign);
  }

  // ---- Restaurant ------------------------------------------------------------------------------
  for (const [x, z] of [[cx(2.5), cz(10)], [cx(6), cz(10)], [cx(2.5), cz(13.2)], [cx(6), cz(13.2)]]) {
    place(new THREE.CylinderGeometry(0.75, 0.75, 0.05, 20), M.cloth, x, 0.75, z);
    place(new THREE.CylinderGeometry(0.78, 0.7, 0.35, 20, 1, true), M.cloth, x, 0.58, z);
    place(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6), M.darkWood, x, 0.37, z);
    solid(x - 0.75, 0, z - 0.75, x + 0.75, 0.78, z + 0.75);
    place(new THREE.CylinderGeometry(0.04, 0.05, 0.25, 8), M.green, x, 0.9, z); // little vase
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4, sx = x + Math.cos(a) * 1.05, sz = z + Math.sin(a) * 1.05;
      place(new THREE.BoxGeometry(0.42, 0.06, 0.42), M.darkWood, sx, 0.45, sz, -a);
      place(new THREE.BoxGeometry(0.42, 0.5, 0.06), M.darkWood, sx + Math.cos(a) * 0.2, 0.7, sz + Math.sin(a) * 0.2, -a + Math.PI / 2);
      for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) place(new THREE.BoxGeometry(0.04, 0.45, 0.04), M.darkWood, sx + dx, 0.22, sz + dz);
    }
  }

  // ---- Lounge: a bar and a piano ----------------------------------------------------------------
  boxAt(cx(27.3), cz(12), 1.0, 5.0, 0, 1.1, M.darkWood);
  boxAt(cx(27.3), cz(12), 1.15, 5.1, 1.1, 1.17, M.marble, false);
  for (let k = 0; k < 4; k++) {
    const z = cz(10.3) + k * 1.2, x = cx(26.4);
    place(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), M.sofa, x, 0.75, z);
    place(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6), M.trim, x, 0.37, z);
  }
  const pianoX = cx(22.5), pianoZ = cz(10.2);
  boxAt(pianoX, pianoZ, 1.6, 0.7, 0, 1.3, L({ color: 0x111111 }));
  boxAt(pianoX, pianoZ + 0.45, 1.5, 0.25, 0.75, 0.8, M.white, false);

  // ---- Pool deck -------------------------------------------------------------------------------
  // The pool: tiled basin (1.2 m deep) with water a bit below the edge.
  const depth = 1.2;
  box(px0, -depth - 0.2, pz0, px1, -depth, pz1, M.tile);
  box(px0 - 0.01, -depth, pz0 - 0.2, px1 + 0.01, 0, pz0, M.tile);
  box(px0 - 0.01, -depth, pz1, px1 + 0.01, 0, pz1 + 0.2, M.tile);
  box(px0 - 0.2, -depth, pz0, px0, 0, pz1, M.tile);
  box(px1, -depth, pz0, px1 + 0.2, 0, pz1, M.tile);
  const waterTex = water(); waterTex.repeat.set(4, 2);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0, pz1 - pz0), new THREE.MeshPhongMaterial({ map: waterTex, color: 0xbff0ff, transparent: true, opacity: 0.78, shininess: 120, specular: 0xffffff }));
  pool.rotation.x = -Math.PI / 2; pool.position.set((px0 + px1) / 2, -0.15, (pz0 + pz1) / 2); group.add(pool);
  // A ladder.
  for (const s of [-0.25, 0.25]) place(new THREE.TorusGeometry(0.35, 0.03, 6, 12, Math.PI), M.white, px0 + 1.2 + s, 0.1, pz0 + 0.05);
  // Sun loungers and umbrellas along the pool.
  const lounger = (x, z, ry) => {
    const g = (geo, mat, ox, oy, oz, rx = 0) => { geo.rotateX(rx); geo.translate(ox, oy, oz); place(geo, mat, x, 0, z, ry); };
    g(new THREE.BoxGeometry(0.7, 0.08, 1.4), M.lounger, 0, 0.35, 0.2);
    g(new THREE.BoxGeometry(0.7, 0.08, 0.7), M.lounger, 0, 0.55, -0.7, -0.6);
    g(new THREE.BoxGeometry(0.66, 0.05, 1.3), M.stripe, 0, 0.41, 0.2);
    for (const [dx, dz] of [[-0.3, 0.8], [0.3, 0.8], [-0.3, -0.4], [0.3, -0.4]]) g(new THREE.BoxGeometry(0.05, 0.35, 0.05), M.lounger, dx, 0.17, dz);
    solid(x - 0.45, 0, z - 0.9, x + 0.45, 0.4, z + 0.9);
  };
  const umbrella = (x, z, mat) => {
    place(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), M.white, x, 1.2, z);
    place(new THREE.ConeGeometry(1.4, 0.55, 12, 1, true), mat, x, 2.45, z);
    solid(x - 0.08, 0, z - 0.08, x + 0.08, 2.4, z + 0.08);
  };
  for (let k = 0; k < 5; k++) {
    const x = px0 + 1.2 + k * 4.6;
    lounger(x, pz1 + 2.0, Math.PI);
    if (k % 2 === 0) umbrella(x + 1.1, pz1 + 2.2, k % 4 ? M.stripe : M.stripe2);
  }
  for (const z of [pz0 + 1, pz1 - 1]) { lounger(X0 + 5.5, z, Math.PI / 2); lounger(X1 - 5.5, z, -Math.PI / 2); }
  umbrella(X0 + 5.5, (pz0 + pz1) / 2, M.stripe2); umbrella(X1 - 5.5, (pz0 + pz1) / 2, M.stripe);

  // ---- Outside: sand, cliffs, the ocean, islands, a sun --------------------------------------------
  const cliffTop = ZDECK + CS;
  box(X0 - 40, -30, cliffTop, X1 + 40, 0, cliffTop + 6, M.rock, false);        // cliff face
  const sandM = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 400, 40), M.sand);
  sandM.rotation.x = -Math.PI / 2; sandM.position.set(O.x, -14, cliffTop + 26); group.add(sandM);
  const oceanTex = ocean(); oceanTex.repeat.set(60, 30);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 1500), new THREE.MeshPhongMaterial({ map: oceanTex, color: 0x9fdcff, shininess: 80, specular: 0x88ccff }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(O.x, -14.2, cliffTop + 46 + 750); group.add(sea);
  for (const [x, z, r, h] of [[-180, 380, 50, 22], [140, 520, 70, 30], [320, 300, 30, 14]]) {
    const isle = new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), L({ color: 0x4a9a5a }));
    isle.position.set(O.x + x, -14 + h / 2 - 2, cliffTop + z); group.add(isle);
  }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(30, 32), new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }));
  sun.position.set(O.x + 150, 160, cliffTop + 900); sun.lookAt(O.x, 0, O.z); group.add(sun);
  // Puffy clouds.
  const cloudM = L({ color: 0xffffff, emissive: 0x666666 });
  for (let k = 0; k < 9; k++) {
    const x = O.x - 400 + k * 110, y = 110 + (k % 3) * 25, z = cliffTop + 500 + (k % 4) * 120;
    for (let j = 0; j < 4; j++) place(new THREE.SphereGeometry(18 + j * 4, 10, 8).scale(1.6, 0.6, 1), cloudM, x + j * 22, y + (j % 2) * 6, z);
  }
  // Wall (outside of the building, seen from the deck).
  box(X0, WALL_H, ZIN - CS / 2, X1, WALL_H + 1.2, ZIN - CS / 2 + 0.3, M.white, false);
  const hotelSign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.1), new THREE.MeshBasicMaterial({ map: signTex('HOTEL SEASHELL', { bg: '#ffffff', fg: '#1a6fae', w: 1024, h: 140 }) }));
  hotelSign.position.set(O.x, WALL_H + 0.6, ZIN - CS / 2 + 0.32); group.add(hotelSign);

  // ---- The way back to the factory (a glowing door in the lobby) -----------------------------------
  const exitPos = new THREE.Vector3(cx(9) + CS / 2 + 0.05, 0, cz(14));
  box(exitPos.x, 0, exitPos.z - 1.2, exitPos.x + 0.2, 2.8, exitPos.z - 1.0, M.trim, false);
  box(exitPos.x, 0, exitPos.z + 1.0, exitPos.x + 0.2, 2.8, exitPos.z + 1.2, M.trim, false);
  box(exitPos.x, 2.6, exitPos.z - 1.2, exitPos.x + 0.2, 2.8, exitPos.z + 1.2, M.trim, false);
  const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.6), new THREE.MeshBasicMaterial({ color: 0xb01010, transparent: true, opacity: 0.8 }));
  exitGlow.position.set(exitPos.x + 0.03, 1.3, exitPos.z); exitGlow.rotation.y = Math.PI / 2; group.add(exitGlow);
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshBasicMaterial({ map: signTex('BACK TO THE FACTORY', { bg: '#7a1010', w: 512, h: 128 }) }));
  exitSign.position.set(exitPos.x + 0.05, 3.1, exitPos.z); exitSign.rotation.y = Math.PI / 2; group.add(exitSign);

  // ---- The game board and mode buttons (on the reception desk) ---------------------------------------
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 1024; boardCanvas.height = 420;
  const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.72), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(lx, 2.75, deskZ - 0.45); group.add(board);
  box(lx - 2.2, 1.85, deskZ - 0.55, lx + 2.2, 3.65, deskZ - 0.48, M.trim, false);
  const buttons = [['normal', 'NORMAL', 0x2f7ae0, lx - 1.2], ['infection', 'INFECTION', 0x3cbf3c, lx + 1.2]].map(([id, label, color, x]) => {
    const z = deskZ + 0.35;
    place(new THREE.CylinderGeometry(0.17, 0.19, 0.06, 18), M.darkWood, x, 1.15, z);
    const mat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.2 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 18), mat);
    cap.position.set(x, 1.21, z); group.add(cap);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.17), new THREE.MeshBasicMaterial({ map: signTex(label, { bg: '#ffffff', fg: '#222', w: 384, h: 100 }) }));
    tag.position.set(x, 1.06, deskZ + 0.58); group.add(tag);
    return { id, mat, cap, pos: new THREE.Vector3(x, 1.24, z) };
  });

  const extras = buildExtras({ group, colliders, place, box, boxAt, solid, M, cx, cz, CS, px0, px1, pz0, pz1, signTex });

  for (const [mat, geos] of pending) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    if (mat === glassMat) mesh.renderOrder = 2;
    group.add(mesh);
  }

  // Sunshine.
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe8d8b8, 1.6);
  const sunLight = new THREE.DirectionalLight(0xfff2d6, 1.4);
  sunLight.position.set(O.x + 60, 120, O.z + 160); sunLight.target.position.copy(O);
  const lobbyLight = new THREE.PointLight(0xfff0d0, 2.5, 30);
  lobbyLight.position.set(lx, WALL_H - 1.2, cz(12));
  group.add(hemi, sunLight, sunLight.target, lobbyLight);

  // Waiting spots in the lobby (and where the seeker counts: behind the desk).
  const spawns = [];
  for (let y = 11; y <= 13; y++) for (const x of [12, 14, 15, 17]) spawns.push(new THREE.Vector3(cx(x), 0, cz(y)));
  const seekerSpot = new THREE.Vector3(lx, 0, cz(9) - 0.55);

  const drawBoard = (lines) => {
    const g = boardCanvas.getContext('2d'), Wd = boardCanvas.width, Hd = boardCanvas.height;
    g.fillStyle = '#123a5c'; g.fillRect(0, 0, Wd, Hd);
    g.strokeStyle = '#ffd56a'; g.lineWidth = 10; g.strokeRect(8, 8, Wd - 16, Hd - 16);
    g.textAlign = 'center';
    lines.forEach((l, i) => {
      g.fillStyle = i === 0 ? '#ffd56a' : '#ffffff';
      g.font = `bold ${i === 0 ? 64 : 44}px sans-serif`;
      g.fillText(l, Wd / 2, 80 + i * 82);
    });
    boardTex.needsUpdate = true;
  };

  let t0 = 0;
  return {
    group, colliders, grid, rows, spawns, seekerSpot, exitPos, buttons, extras,
    drawBoard,
    // Floor height under a point (the pool is lower).
    floorAt(p) {
      if (extras.basement.contains(p)) return BASE_Y;
      if (p.x > px0 && p.x < px1 && p.z > pz0 && p.z < pz1) return -depth;
      return 0;
    },
    inPool(p) { return p.x > px0 && p.x < px1 && p.z > pz0 && p.z < pz1; },
    atExit(head) { return Math.abs(head.z - exitPos.z) < 1.0 && head.x < exitPos.x + 0.55 && head.x > exitPos.x - 1; },
    setMode(id) { for (const b of buttons) { const on = b.id === id; b.mat.emissiveIntensity = on ? 0.9 : 0.15; b.cap.position.y = on ? 1.19 : 1.21; } },
    tick(t, dt) {
      t0 += dt;
      waterTex.offset.set(Math.sin(t * 0.3) * 0.05, t * 0.02);
      oceanTex.offset.set(t * 0.004, t * 0.01);
      exitGlow.material.opacity = 0.65 + 0.15 * Math.sin(t * 2);
      extras.tick(dt);
    },
  };
}

// Plain walkable floor cells (for hiding props and the AI): not the pool, not walls.
export function floorCells(rows) {
  const out = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') out.push([x, y]); }));
  return out;
}
