// HUSH: NO VACANCY (build 100). A creepy old inn. Go through the numbered
// doors from the lobby to ROOM 100 and check out. Rooms are made as you go
// (bedrooms, hallways, studies, dark rooms), so every run is different.
//
// THE HOWL: when the lights flicker and you hear a rising roar, something
//   tears through the rooms. Hide in a WARDROBE or UNDER A BED before it
//   reaches you, or it takes you. Late in the inn it sometimes comes back.
// THE LANDLORD: doesn't like guests hiding in its furniture. Stay hidden too
//   long and it knocks... then it opens the door.
// Some beds are already taken. Something lives under them.
// Locked doors: find the key in the room.
//
// Hide: get close and press A/X (or reach in and pull the trigger). Again to get out.
// Caught: you see how far you got, earn coins, and start again from the lobby.
// Multiplayer: everyone who comes in together gets the same inn (the first
// player's seed); each player has their own monsters for now.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { makeArch } from './portalarch.js';

export const NV_ORIGIN = new THREE.Vector3(-3000, 0, 3000);
export const LAST_ROOM = 100;
export const ROOM_H = 3.2, WALL_T = 0.15, DOOR_W = 1.4, DOOR_H = 2.3;
export const HIDE_REACH = 1.5;          // how near you must be to hide
export const KNOCK_AT = 14, LANDLORD_AT = 18;
export const WIN_COINS = 60;

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- The plan of a run (no three.js: unit-tested) ---------------------------------
// Room n: { n, kind, w, d, cx, z0, z1, entryX, exitX, locked (its EXIT door), dark, beds, closets, howl }
export function planRun(seed) {
  const R = rng(seed), rooms = [];
  let z = 0, x = 0, gap = 0, lastLock = -9;
  for (let n = 0; n <= LAST_ROOM; n++) {
    let kind = n === 0 ? 'lobby' : n === LAST_ROOM ? 'checkout' : n % 10 === 0 ? 'hall' : R() < 0.22 ? 'corridor' : R() < 0.3 ? 'study' : 'bedroom';
    const w = kind === 'lobby' ? 12 : kind === 'checkout' ? 10 : kind === 'hall' ? 14 : kind === 'corridor' ? 4.2 : 7.5 + Math.floor(R() * 5);
    const d = kind === 'lobby' ? 12 : kind === 'checkout' ? 10 : kind === 'hall' ? 16 : kind === 'corridor' ? 14 + Math.floor(R() * 6) : 7.5 + Math.floor(R() * 5);
    const off = (w / 2 - 1.3) * (R() * 2 - 1);
    const cx = x - off;
    const exitX = n === LAST_ROOM ? cx : cx + (w / 2 - 1.3) * (R() * 2 - 1);
    const locked = n >= 4 && n < LAST_ROOM - 1 && n - lastLock > 2 && kind !== 'corridor' && R() < 0.22;
    if (locked) lastLock = n;
    const dark = n >= 10 && n < LAST_ROOM && R() < 0.15;
    // The Howl comes when you open the door INTO room n.
    let howl = 0;
    if (n >= 7 && n < LAST_ROOM) {
      gap++;
      if (gap >= 5 && (gap >= 13 || R() < 0.14 + n * 0.0025)) { howl = n >= 60 && R() < 0.35 ? 2 : 1; gap = 0; }
    }
    rooms.push({ n, kind, w, d, cx, z0: z, z1: z - d, entryX: x, exitX, locked, dark, howl, seed: Math.floor(R() * 1e9) });
    z -= d; x = exitX;
  }
  return rooms;
}
// Where the furniture goes in a room (also plain data, unit-tested): hiding spots never block a door.
export function furnish(room) {
  const R = rng(room.seed), F = { beds: [], closets: [], desks: [], shelves: [], key: null };
  const { w, d, cx, z0, z1, kind } = room;
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const clearOfDoors = (x, z, r) => Math.hypot(x - room.entryX, z - z0) > r + 1.6 && Math.hypot(x - room.exitX, z - z1) > r + 1.6;
  const tryPut = (list, make, tries = 30) => { for (let t = 0; t < tries; t++) { const it = make(); if (clearOfDoors(it.x, it.z, it.r) && [...F.beds, ...F.closets, ...F.desks, ...F.shelves].every((o) => Math.hypot(o.x - it.x, o.z - it.z) > o.r + it.r + 0.3)) { list.push(it); return it; } } return null; };
  // A wardrobe against a side wall (side -1 = west, 1 = east) or the far wall.
  const closet = () => { const side = R() < 0.5 ? -1 : 1, z = z1 + 1 + R() * (d - 2); return { x: side < 0 ? x0 + 0.45 : x1 - 0.45, z, r: 0.8, face: side < 0 ? 1 : -1, axis: 'x' }; };
  const bed = () => { const side = R() < 0.5 ? -1 : 1, z = z1 + 1.5 + R() * (d - 3); return { x: side < 0 ? x0 + 1.1 : x1 - 1.1, z, r: 1.25, side, taken: room.n >= 10 && R() < 0.08 }; };
  const desk = () => ({ x: x0 + 1 + R() * (w - 2), z: z1 + 1 + R() * (d - 2), r: 0.8 });
  const shelf = () => { const side = R() < 0.5 ? -1 : 1; return { x: side < 0 ? x0 + 0.25 : x1 - 0.25, z: z1 + 1 + R() * (d - 2), r: 1.1, side }; };
  if (kind === 'bedroom') { for (let k = 0; k < 1 + (R() < 0.5); k++) tryPut(F.beds, bed); for (let k = 0; k < 1 + (R() < 0.6); k++) tryPut(F.closets, closet); tryPut(F.desks, desk); }
  else if (kind === 'corridor') { for (let k = 0; k < 2 + Math.floor(R() * 2); k++) tryPut(F.closets, closet); }
  else if (kind === 'study') { tryPut(F.closets, closet, 200); if (R() < 0.5) tryPut(F.beds, bed); for (let k = 0; k < 3; k++) tryPut(F.shelves, shelf); tryPut(F.desks, desk); tryPut(F.desks, desk); }
  else if (kind === 'hall') { for (let k = 0; k < 5; k++) tryPut(F.closets, closet); for (let k = 0; k < 2; k++) tryPut(F.beds, bed); tryPut(F.desks, desk); }
  // Every room (but the lobby and the end) has somewhere to hide.
  if (kind !== 'lobby' && kind !== 'checkout' && !F.closets.length && !F.beds.length) { tryPut(F.closets, closet, 200) || tryPut(F.beds, bed, 200); }
  if (room.locked) {
    const on = F.desks[0] || F.shelves[0];
    F.key = on ? { x: on.x, z: on.z, y: F.desks[0] ? 0.82 : 1.2 } : { x: cx + (R() - 0.5) * (w - 2), z: z1 + 1 + R() * (d - 2), y: 0.05 };
  }
  return F;
}

// ---- Textures ------------------------------------------------------------------------
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t;
}
const wallpaper = (base, stripe) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.fillStyle = stripe; for (let x = 0; x < w; x += 32) g.fillRect(x + 12, 0, 8, h);
  g.globalAlpha = 0.35; for (let y = 16; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.beginPath(); g.ellipse(x + 16, y, 5, 9, 0, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 0.18; g.fillStyle = '#000'; for (let k = 0; k < 40; k++) g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 1 + Math.random() * 18);   // stains
});
const carpet = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#4a1414'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#7a5a20'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#2a0a0a'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(w / 2, 20 + k * 2); g.lineTo(w - 20 - k * 2, h / 2); g.lineTo(w / 2, h - 20 - k * 2); g.lineTo(20 + k * 2, h / 2); g.closePath(); g.stroke(); }
  g.globalAlpha = 0.2; g.fillStyle = '#000'; for (let k = 0; k < 60; k++) g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
}, [1, 1]);
const woodTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#3a2416'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { g.fillStyle = y % 32 ? '#41291a' : '#33200f'; g.fillRect(0, y, w, 15); }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; for (let k = 0; k < 30; k++) { g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 4, w * 2 / 3, y - 4, w, y + 2); g.stroke(); }
});
// Wardrobe doors: wooden slats you can see out through.
const slatTex = () => { const t = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#4a2e1a'; g.fillRect(0, 0, w, h); g.clearRect(0, 0, 0, 0); for (let y = 14; y < h - 14; y += 9) g.clearRect(6, y, w - 12, 3); }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
function textPlane(lines, w, h, { color = '#e8c070', bg = '#1a0e08', font = 'bold 60px serif' } = {}) {
  const t = canvasTex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
    lines.forEach((l, i) => g.fillText(l, W / 2, H * (i + 1) / (lines.length + 1)));
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

// ---- Shared materials and pieces -----------------------------------------------------
let S = null;
function shared() {
  if (S) return S;
  const L = (o) => new THREE.MeshLambertMaterial(o);
  S = {
    papers: [wallpaper('#2e3a2a', '#24301f'), wallpaper('#3a2224', '#2e1a1c'), wallpaper('#2c2a3a', '#22202e'), wallpaper('#3a3226', '#2e281c')].map((t) => L({ map: t })),
    carpet: L({ map: carpet() }), wood: L({ map: woodTex() }), ceil: L({ color: 0x3a3430 }),
    dark: L({ color: 0x2a1a10 }), frame: L({ color: 0x1e120a }), brass: L({ color: 0xb08a40, emissive: 0x201400 }),
    sheet: L({ color: 0xb8b0a0 }), blanket: [L({ color: 0x5a1a1a }), L({ color: 0x1a3a4a }), L({ color: 0x3a4a1a })],
    slats: L({ map: slatTex(), alphaTest: 0.5, side: THREE.DoubleSide }),
    lampOn: new THREE.MeshBasicMaterial({ color: 0xffd8a0 }), lampOff: new THREE.MeshBasicMaterial({ color: 0x302820 }),
    book: [L({ color: 0x5a2020 }), L({ color: 0x20304a }), L({ color: 0x3a4a20 }), L({ color: 0x4a3a20 })],
    key: new THREE.MeshLambertMaterial({ color: 0xffc040, emissive: 0x805000 }),
    box: new THREE.BoxGeometry(1, 1, 1),
  };
  return S;
}
// A box of size (sx, sy, sz) whose UVs repeat every 1.5 m (no stretched wallpaper).
function boxGeo(sx, sy, sz, at) {
  const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [u, v] = ax > 0.5 ? [sz, sy] : ay > 0.5 ? [sx, sz] : [sx, sy];
    uv.setXY(i, uv.getX(i) * u / 1.5, uv.getY(i) * v / 1.5);
  }
  g.translate(at.x, at.y, at.z);
  return g;
}

// ---- One room, built ------------------------------------------------------------------
function buildRoom(parent, room, F) {
  const M = shared(), g = new THREE.Group(); parent.add(g);
  const boxes = [], hides = [], walls = [];
  const O = NV_ORIGIN;
  const { w, d, cx, z0, z1 } = room;
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const B = (ax, ay, az, bx, by, bz) => { const b = { min: new THREE.Vector3(O.x + ax, ay, O.z + az), max: new THREE.Vector3(O.x + bx, by, O.z + bz) }; boxes.push(b); return b; };
  const wallBox = (ax, ay, az, bx, by, bz) => { walls.push(boxGeo(bx - ax, by - ay, bz - az, new THREE.Vector3(O.x + (ax + bx) / 2, (ay + by) / 2, O.z + (az + bz) / 2))); B(ax, ay, az, bx, by, bz); };
  const mesh = (geo, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(O.x + x, y, O.z + z); m.rotation.y = ry; m.scale.set(sx, sy, sz); g.add(m); return m; };
  const solid = (x, y, z, sx, sy, sz, mat) => { mesh(M.box, mat, x, y, z, 0, sx, sy, sz); B(x - sx / 2, y - sy / 2, z - sz / 2, x + sx / 2, y + sy / 2, z + sz / 2); };
  // Walls: entry (with the door gap), exit (with its gap), the sides; floor, ceiling.
  const zWall = (z, zb, doorX) => {
    const a = doorX - DOOR_W / 2, b = doorX + DOOR_W / 2;
    if (a > x0) wallBox(x0 - WALL_T, 0, Math.min(z, zb), a, ROOM_H, Math.max(z, zb));
    if (b < x1) wallBox(b, 0, Math.min(z, zb), x1 + WALL_T, ROOM_H, Math.max(z, zb));
    wallBox(a, DOOR_H, Math.min(z, zb), b, ROOM_H, Math.max(z, zb));
  };
  if (room.n > 0) zWall(z0, z0 - WALL_T, room.entryX); else wallBox(x0 - WALL_T, 0, z0 - WALL_T, x1 + WALL_T, ROOM_H, z0);
  zWall(z1 + WALL_T, z1, room.exitX);
  wallBox(x0 - WALL_T, 0, z1, x0, ROOM_H, z0); wallBox(x1, 0, z1, x1 + WALL_T, ROOM_H, z0);
  const paper = M.papers[room.n % M.papers.length];
  g.add(new THREE.Mesh(mergeGeometries(walls), paper));
  const floorTex = room.kind === 'corridor' || room.kind === 'hall' ? M.wood : M.carpet;
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorTex); f.rotation.x = -Math.PI / 2; f.position.set(O.x + cx, 0.002, O.z + (z0 + z1) / 2); g.add(f);
    const uv = f.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.5, uv.getY(i) * d / 2.5);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.ceil); c.rotation.x = Math.PI / 2; c.position.set(O.x + cx, ROOM_H, O.z + (z0 + z1) / 2); g.add(c); }
  B(x0 - 1, -1, z1 - 0.2, x1 + 1, 0, z0 + 0.2); B(x0 - 1, ROOM_H, z1 - 0.2, x1 + 1, ROOM_H + 1, z0 + 0.2);
  // Skirting boards (dark wood strips).
  for (const [ax, az, bx, bz] of [[x0, z1, x0 + 0.03, z0], [x1 - 0.03, z1, x1, z0]]) mesh(M.box, M.frame, (ax + bx) / 2, 0.08, (az + bz) / 2, 0, bx - ax, 0.16, bz - az);
  // The ceiling lamp, and the room's light.
  const lampMesh = mesh(new THREE.SphereGeometry(0.18, 10, 6), room.dark ? M.lampOff : M.lampOn, cx, ROOM_H - 0.35, (z0 + z1) / 2);
  mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 4), M.frame, cx, ROOM_H - 0.15, (z0 + z1) / 2);
  const light = new THREE.PointLight(0xffc890, room.dark ? 0 : 5.5, Math.max(w, d) + 4, 1.6);
  light.position.set(O.x + cx, ROOM_H - 0.5, O.z + (z0 + z1) / 2); g.add(light);
  const lampMat = room.dark ? M.lampOff : M.lampOn;

  // ---- Furniture ----
  const R = rng(room.seed ^ 0x5bd1e995);
  for (const c of F.closets) {
    // A wardrobe: back and sides solid, slatted doors facing the room.
    const fx = c.face, bw = 1.3, depth = 0.85, H = 2.3;
    const cg = new THREE.Group(); cg.position.set(O.x + c.x, 0, O.z + c.z); cg.rotation.y = fx > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(cg);
    const part = (sx, sy, sz, x, y, z, mat = M.dark) => { const m = new THREE.Mesh(M.box, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); cg.add(m); return m; };
    part(bw, H, 0.05, 0, H / 2, -depth / 2); part(0.05, H, depth, -bw / 2, H / 2, 0); part(0.05, H, depth, bw / 2, H / 2, 0);
    part(bw + 0.1, 0.08, depth + 0.1, 0, H + 0.04, 0, M.frame); part(bw, 0.06, depth, 0, 0.03, 0, M.frame);
    const doors = [-1, 1].map((s) => {
      const hinge = new THREE.Group(); hinge.position.set(s * bw / 2, 0, depth / 2); cg.add(hinge);
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(bw / 2, H - 0.12), M.slats); dm.position.set(-s * bw / 4, H / 2, 0); hinge.add(dm);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), M.brass); knob.position.set(-s * (bw / 2 - 0.06), 1.1, 0.03); hinge.add(knob);
      return { hinge, s };
    });
    // Colliders: the wardrobe is solid from outside (you get in by pressing A/X).
    const hx = fx !== 0 ? depth / 2 : bw / 2, hz = fx !== 0 ? bw / 2 : depth / 2;
    const cbox = B(c.x - hx, 0, c.z - hz, c.x + hx, H, c.z + hz);
    const front = new THREE.Vector3(O.x + c.x + fx * (depth / 2 + 0.6), 0, O.z + c.z);
    hides.push({ box: cbox, kind: 'closet', at: new THREE.Vector3(O.x + c.x - fx * 0.05, 0, O.z + c.z), front, doors, open: 0, want: 0, faceYaw: fx > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  for (const b of F.beds) {
    // A bed along a side wall: frame on legs, a gap underneath to hide in.
    const L = 2.1, W = 1.5, top = 0.62, under = 0.36;
    const bg = new THREE.Group(); bg.position.set(O.x + b.x, 0, O.z + b.z); g.add(bg);
    const part = (sx, sy, sz, x, y, z, mat) => { const m = new THREE.Mesh(M.box, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); bg.add(m); return m; };
    part(L, 0.1, W, 0, under + 0.05, 0, M.frame);                       // the frame (bed runs along x)
    part(L - 0.05, 0.16, W - 0.08, 0, under + 0.18, 0, M.sheet);         // mattress
    part(L * 0.7, 0.04, W - 0.04, L * 0.12, top - 0.02 + 0.03, 0, M.blanket[Math.floor(R() * 3)]);
    part(0.35, 0.1, W * 0.7, -L / 2 + 0.25, top + 0.02, 0, M.sheet);     // pillow
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(0.07, under, 0.07, sx * (L / 2 - 0.06), under / 2, sz * (W / 2 - 0.06), M.frame);
    part(0.08, 1.2, W, -L / 2 - 0.04, 0.6, 0, M.frame);                  // headboard
    // A dark sheet hanging down the sides (so you can't see under from far away).
    for (const sz of [-1, 1]) part(L * 0.9, 0.22, 0.01, 0, under - 0.05, sz * (W / 2 + 0.01), M.blanket[0]).visible = R() < 0.5;
    bg.rotation.y = 0; // along x; the headboard end is toward the wall
    if (b.side > 0) bg.rotation.y = Math.PI;
    const bbox = B(b.x - L / 2 - 0.1, under, b.z - W / 2, b.x + L / 2 + 0.1, top + 0.05, b.z + W / 2);
    const front = new THREE.Vector3(O.x + b.x - b.side * 0.1, 0, O.z + b.z + (b.z > (z0 + z1) / 2 ? -1.3 : 1.3));
    hides.push({ box: bbox, kind: 'bed', at: new THREE.Vector3(O.x + b.x, 0, O.z + b.z), front, taken: b.taken, under });
  }
  for (const k of F.desks) {
    solid(k.x, 0.4, k.z, 1.2, 0.04, 0.6, M.dark);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(M.box, M.frame, k.x + sx * 0.55, 0.2, k.z + sz * 0.25, 0, 0.05, 0.4, 0.05);
    mesh(M.box, M.dark, k.x, 0.8, k.z, 0, 1.2, 0.04, 0.6); B(k.x - 0.6, 0, k.z - 0.3, k.x + 0.6, 0.82, k.z + 0.3);
    // A little lamp on it.
    mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.2, 8), lampMat, k.x + 0.4, 0.92, k.z);
  }
  for (const s of F.shelves) {
    const sx = 0.35, sz = 2.0;
    solid(s.x, 1.1, s.z, sx, 2.2, sz, M.dark);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) if (R() < 0.85) mesh(M.box, M.book[Math.floor(R() * 4)], s.x - s.side * 0.2, 0.35 + r * 0.5, s.z - 0.85 + k * 0.21, 0, 0.06, 0.3 + R() * 0.1, 0.17);
  }
  // Pictures on the walls (faces you can't quite make out), a clock now and then.
  const pic = new THREE.MeshLambertMaterial({ color: 0x2a2018 });
  for (let k = 0; k < Math.floor(d / 4); k++) {
    const side = R() < 0.5 ? -1 : 1, z = z1 + 1 + R() * (d - 2);
    const m = mesh(M.box, M.frame, side < 0 ? x0 + 0.03 : x1 - 0.03, 1.7, z, 0, 0.05, 0.6 + R() * 0.3, 0.5 + R() * 0.3);
    mesh(M.box, pic, m.position.x - O.x - side * 0.01, 1.7, z, 0, 0.05, m.scale.y - 0.1, m.scale.z - 0.1);
  }
  // The exit door (numbered), and its frame.
  const doorG = new THREE.Group(); g.add(doorG);
  const hinge = new THREE.Group(); hinge.position.set(O.x + room.exitX - DOOR_W / 2 + 0.05, 0, O.z + z1 + WALL_T / 2); doorG.add(hinge);
  let doorMesh = null, plaque = null, lock = null;
  if (room.n < LAST_ROOM) {
    doorMesh = new THREE.Mesh(boxGeo(DOOR_W - 0.1, DOOR_H - 0.05, 0.07, new THREE.Vector3((DOOR_W - 0.1) / 2, (DOOR_H - 0.05) / 2, 0)), M.wood); hinge.add(doorMesh);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M.brass); knob.position.set(DOOR_W - 0.25, 1.0, 0.06); hinge.add(knob);
    plaque = textPlane([String(room.n + 1).padStart(3, '0')], 0.5, 0.22, { font: 'bold 90px serif' }); plaque.position.set(O.x + room.exitX, DOOR_H + 0.25, O.z + z1 + WALL_T + 0.01); g.add(plaque);
    if (room.locked) {
      lock = new THREE.Group(); lock.position.set(DOOR_W - 0.25, 0.85, 0.07); hinge.add(lock);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), M.brass); lock.add(body);
      const sh = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI), M.brass); sh.position.y = 0.06; lock.add(sh);
    }
  }
  const doorBox = room.n < LAST_ROOM ? B(room.exitX - DOOR_W / 2, 0, z1 - 0.02, room.exitX + DOOR_W / 2, DOOR_H, z1 + WALL_T + 0.02) : null;
  // The key, if this room's door is locked.
  let key = null;
  if (F.key) {
    key = new THREE.Group(); key.position.set(O.x + F.key.x, F.key.y + 0.03, O.z + F.key.z); g.add(key);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14), M.key); ring.rotation.x = Math.PI / 2; key.add(ring);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.015, 0.02), M.key); stem.position.x = 0.1; key.add(stem);
    const bit = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.04), M.key); bit.position.set(0.16, 0, 0.02); key.add(bit);
    const glow = new THREE.PointLight(0xffc040, 0.8, 2.2); glow.position.y = 0.1; key.add(glow);
  }
  return { room, group: g, boxes, hides, light, lampMesh, baseLight: light.intensity, door: { hinge, mesh: doorMesh, box: doorBox, open: 0, opening: false, locked: room.locked, lock }, key };
}

// The lobby's extras (desk, sign, way back to the hub) and the last room's exit.
function decorateLobby(r, best) {
  const M = shared(), O = NV_ORIGIN, { cx, z0 } = r.room;
  const desk = new THREE.Mesh(M.box, M.dark); desk.scale.set(4, 1.1, 0.8); desk.position.set(O.x + cx + 2.5, 0.55, O.z + z0 - 5); r.group.add(desk);
  r.boxes.push({ min: new THREE.Vector3(O.x + cx + 0.5, 0, O.z + z0 - 5.4), max: new THREE.Vector3(O.x + cx + 4.5, 1.1, O.z + z0 - 4.6) });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.brass); bell.position.set(O.x + cx + 2, 1.1, O.z + z0 - 5); r.group.add(bell);
  // The big sign on the wall you face, beside the first door.
  const sign = textPlane(['NO VACANCY', 'Check out at ROOM 100', 'Hide from what comes'], 3.4, 1.4, { color: '#ff4030', font: 'bold 54px serif' });
  sign.position.set(O.x + cx + (r.room.exitX > cx ? -3.2 : 3.2), 1.9, O.z + r.room.z1 + WALL_T + 0.01); r.group.add(sign);
  const help = textPlane(['HIDE: get close to a wardrobe or bed, press A/X', 'Press A/X again to get out', 'Locked door? Find the key in the room'], 3.6, 1.1, { color: '#e8c070', font: 'bold 30px sans-serif' });
  help.position.set(O.x + cx - r.room.w / 2 + 0.02, 1.7, O.z + z0 - 6); help.rotation.y = Math.PI / 2; r.group.add(help);
  const bestSign = textPlane([best ? `BEST: ROOM ${best}` : 'BEST: -'], 1.6, 0.45, { font: 'bold 64px serif' });
  bestSign.position.set(O.x + cx + r.room.w / 2 - 0.02, 1.9, O.z + z0 - 6); bestSign.rotation.y = -Math.PI / 2; r.group.add(bestSign);
  const arch = makeArch(0x4080ff); arch.group.position.set(O.x + cx - 3.5, 0, O.z + z0 - WALL_T - 0.06); arch.group.rotation.y = Math.PI; r.group.add(arch.group);
  const hubSign = textPlane(['BACK TO HUB'], 1.6, 0.4, { color: '#80c0ff', font: 'bold 60px sans-serif' }); hubSign.position.set(O.x + cx - 3.5, 3.0, O.z + z0 - WALL_T - 0.02); hubSign.rotation.y = Math.PI; r.group.add(hubSign);
  r.arch = { tick: arch.tick, x: O.x + cx - 3.5, z: O.z + z0 };
}
function decorateCheckout(r) {
  const O = NV_ORIGIN, { cx, z1 } = r.room;
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), new THREE.MeshBasicMaterial({ color: 0xfff2d0 }));
  exit.position.set(O.x + cx, 1.4, O.z + z1 + WALL_T + 0.02); r.group.add(exit);
  const sign = textPlane(['CHECK OUT'], 2.4, 0.6, { color: '#60ff80', bg: '#06200a', font: 'bold 80px sans-serif' }); sign.position.set(O.x + cx, 3.0, O.z + z1 + WALL_T + 0.02); r.group.add(sign);
  const glow = new THREE.PointLight(0xfff0c0, 6, 12); glow.position.set(O.x + cx, 2, O.z + z1 + 1.5); r.group.add(glow);
  r.exitAt = new THREE.Vector3(O.x + cx, 0, O.z + z1);
}

// ---- THE HOWL: a roaring black mass with a white grin --------------------------------
function makeHowl() {
  const g = new THREE.Group();
  const black = new THREE.MeshBasicMaterial({ color: 0x050303 });
  const blobs = [];
  for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.5 + Math.random() * 0.5, 10, 8), black); m.position.set((Math.random() - 0.5) * 1.4, 1.5 + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2); g.add(m); blobs.push({ m, b: m.position.clone(), p: Math.random() * 6 }); }
  const face = canvasTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#fff'; for (const ex of [80, 176]) { c.beginPath(); c.ellipse(ex, 90, 22, 30, 0, 0, Math.PI * 2); c.fill(); }
    c.beginPath(); c.moveTo(40, 150); c.quadraticCurveTo(128, 250, 216, 150); c.quadraticCurveTo(128, 200, 40, 150); c.fill();
    c.fillStyle = '#000'; for (let k = 0; k < 12; k++) { const x = 52 + k * 13.5; c.beginPath(); c.moveTo(x, 160 + Math.abs(k - 5.5) * -2); c.lineTo(x + 6, 182); c.lineTo(x + 12, 160); c.fill(); }
  });
  const faceM = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: face, transparent: true, depthWrite: false }));
  faceM.position.set(0, 1.6, -0.95); faceM.rotation.y = Math.PI; g.add(faceM);
  const faceB = faceM.clone(); faceB.position.z = 0.95; faceB.rotation.y = 0; g.add(faceB);
  const light = new THREE.PointLight(0xff2010, 0, 10, 1.5); light.position.y = 1.5; g.add(light);
  g.visible = false;
  return { g, blobs, light, faces: [faceM, faceB] };
}

// ---- The game ------------------------------------------------------------------------
export class NoVacancy {
  constructor(scene, host) {
    this.scene = scene; this.h = host;
    this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root);
    this.root.add(new THREE.HemisphereLight(0x3a3040, 0x140a06, 0.35));
    this.howl = makeHowl(); this.root.add(this.howl.g);
    this.active = false; this.built = new Map();
    this.best = +(localStorage.getItem('hush.nv.best') || 0);
    this.noise = null;
    this.newRun(Math.floor(Math.random() * 1e9));
  }
  newRun(seed) {
    for (const r of this.built.values()) this.dropRoom(r);
    this.built.clear();
    this.seed = seed; this.plan = planRun(seed);
    this.cur = 0; this.maxRoom = 0; this.hasKey = false; this.hidden = null; this.hideT = 0; this.knocked = false;
    this.ev = null; this.dead = false; this.won = false; this.deadT = 0; this.latch = { ax: false, trig: [false, false] };
    this.ensureRooms();
  }
  dropRoom(r) {
    this.root.remove(r.group);
    r.group.traverse((o) => { if (o.geometry && o.geometry !== shared().box) o.geometry.dispose(); });
  }
  ensureRooms() {
    const lo = Math.max(0, this.cur - 1), hi = Math.min(LAST_ROOM, this.cur + 3);
    for (const [n, r] of this.built) if (n < lo || n > hi) { this.dropRoom(r); this.built.delete(n); }
    for (let n = lo; n <= hi; n++) if (!this.built.has(n)) {
      const room = this.plan[n], r = buildRoom(this.root, room, furnish(room));
      if (n === 0) decorateLobby(r, this.best);
      if (n === LAST_ROOM) decorateCheckout(r);
      // Doors we already went through stay open.
      if (n < this.maxRoom && r.door.mesh) { r.door.open = 1; r.door.locked = false; r.door.hinge.rotation.y = -1.7; if (r.door.lock) r.door.lock.visible = false; if (r.key) r.key.visible = false; }
      this.built.set(n, r);
    }
  }
  get spawn() { const r = this.plan[0]; return new THREE.Vector3(NV_ORIGIN.x + r.cx, 0, NV_ORIGIN.z + r.z0 - 3); }
  roomAt(p) { const z = p.z - NV_ORIGIN.z; for (let n = Math.max(0, this.cur - 2); n <= Math.min(LAST_ROOM, this.cur + 3); n++) { const r = this.plan[n]; if (z <= r.z0 + 0.1 && z > r.z1 - 0.1) return n; } return this.cur; }
  colliders() {
    const out = [];
    const skip = this.hidden?.box;   // you're inside it: your hands mustn't be pushed out
    for (const r of this.built.values()) { for (const b of r.boxes) if (b !== skip && (b !== r.door.box || r.door.open < 0.5)) out.push(b); }
    return out;
  }
  enter(seed) {
    this.active = true; this.root.visible = true;
    if (seed != null && seed !== this.seed) this.newRun(seed);
    else if (this.cur > 0 || this.dead || this.won) this.newRun(Math.floor(Math.random() * 1e9));
    this.h.teleport(this.spawn);
    this.h.send?.({ t: 'nv', k: 'seed', s: this.seed });
    this.h.hud.announce(['NO VACANCY', 'Get to ROOM 100 and check out', 'When the lights flicker: HIDE (A/X by a wardrobe or bed)'], 7, '#ff6040');
  }
  leave() {
    if (!this.active) return;
    if (this.hidden) this.unhide(false);
    this.stopNoise();
    this.active = false; this.root.visible = false;
  }
  // A friend came in with another seed: the smallest id's inn wins (only while still in the lobby).
  onNet(m) {
    if (!this.active || m.k !== 'seed' || this.cur > 0 || !m.f) return;
    if (String(m.f) < String(this.h.myId()) && m.s !== this.seed) { this.newRun(m.s); this.h.teleport(this.spawn); }
  }
  // ---- Hiding ----
  nearestHide(head, hands) {
    const r = this.built.get(this.cur); if (!r) return null;
    let best = null, bd = HIDE_REACH;
    for (const h of r.hides) {
      let d = Math.hypot(h.front.x - head.x, h.front.z - head.z) - 0.3;
      for (const hd of hands) if (hd) d = Math.min(d, Math.hypot(h.at.x - hd.pos.x, h.at.z - hd.pos.z) - (h.kind === 'bed' ? 1.0 : 0.7));
      if (d < bd) { bd = d; best = h; }
    }
    return best;
  }
  hide(h) {
    this.hidden = h; this.hideT = 0; this.knocked = false; this.takenT = h.taken ? 1.3 : -1;
    const hh = this.h.headHeight();
    if (h.kind === 'closet') { h.want = 1; this.h.freeze(h.at.clone()); this.h.sound.beep(140, 0.12, 0.2, 'triangle'); }
    else { this.h.freeze(new THREE.Vector3(h.at.x, 0.22 - hh, h.at.z)); this.h.sound.beep(90, 0.15, 0.25, 'triangle'); }
    this.h.pulseBoth(0.4, 80);
    this.h.hud.announce([h.kind === 'closet' ? 'IN THE WARDROBE' : 'UNDER THE BED', 'A/X: get out'], 1.5, '#e8c070');
  }
  unhide(say = true) {
    const h = this.hidden; if (!h) return;
    this.hidden = null; this.h.freeze(null);
    if (h.kind === 'closet') { h.want = 0; h.open = 1; }
    this.h.teleport(h.front);
    if (say) this.h.sound.beep(160, 0.1, 0.15, 'triangle');
  }
  // ---- The Howl's sound: a roar that gets louder as it gets near ----
  startNoise() {
    if (this.noise) return;
    const ctx = this.h.sound.ctx, out = this.h.sound.listener.getInput();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = 0.8;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 48;
    const og = ctx.createGain(); og.gain.value = 0.25;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(bp); bp.connect(g); osc.connect(og); og.connect(g); g.connect(out);
    src.start(); osc.start();
    this.noise = { src, osc, g, bp };
  }
  setNoise(v, pitch) { if (!this.noise) return; const t = this.h.sound.ctx.currentTime; this.noise.g.gain.setTargetAtTime(Math.max(0.0001, v), t, 0.08); this.noise.bp.frequency.setTargetAtTime(200 + pitch * 900, t, 0.1); this.noise.osc.frequency.setTargetAtTime(40 + pitch * 40, t, 0.1); }
  stopNoise() { if (!this.noise) return; try { this.noise.src.stop(); this.noise.osc.stop(); } catch { /* already stopped */ } this.noise.g.disconnect(); this.noise = null; }
  // The Howl: warn (lights flicker, a far roar), then it rushes through every room we have.
  startHowl(passes, fromBehind = true) {
    const lo = Math.max(0, this.cur - 2), hi = Math.min(LAST_ROOM, this.cur + 3);
    const zBack = NV_ORIGIN.z + this.plan[lo].z0 + 12, zFront = NV_ORIGIN.z + this.plan[hi].z1 - 12;
    const late = this.cur / LAST_ROOM;
    this.ev = { kind: 'howl', ph: 'warn', t: 4.5 - late * 1.5, passes, from: fromBehind ? zBack : zFront, to: fromBehind ? zFront : zBack, z: fromBehind ? zBack : zFront, speed: 30 + late * 10 };
    this.startNoise();
    this.h.hud.announce(['THE LIGHTS FLICKER...', 'HIDE!'], 2, '#ff4030');
  }
  howlX(z) {   // follow the doorways (the Howl goes through the doors)
    const zz = z - NV_ORIGIN.z;
    for (const r of this.plan) if (zz <= r.z0 && zz > r.z1) { const t = (r.z0 - zz) / r.d; return NV_ORIGIN.x + r.entryX + (r.exitX - r.entryX) * t; }
    return NV_ORIGIN.x + this.plan[this.cur].cx;
  }
  caught(by) {
    if (this.dead || this.won) return;
    this.dead = true; this.deadT = 4;
    if (this.hidden) { this.hidden.want = 1; this.hidden = null; }
    this.h.freeze(null);
    this.ev = null; this.howl.g.visible = false; this.howl.light.intensity = 0; this.stopNoise();
    const n = this.maxRoom;
    if (n > this.best) { this.best = n; try { localStorage.setItem('hush.nv.best', String(n)); } catch { /* private mode */ } }
    this.h.caughtFx();
    this.h.sound.screech?.();
    const coins = Math.floor(n / 5);
    this.h.hud.announce([by === 'landlord' ? 'THE LANDLORD FOUND YOU' : 'THE HOWL GOT YOU', `You reached ROOM ${n}${n >= this.best && n > 0 ? '  (BEST!)' : ''}`, coins ? `+${coins} coins` : 'Back to the lobby...'], 4, '#ff3030');
    if (coins) this.h.earnCoins(coins, `ROOM ${n}`);
    if (n > 0) this.h.addXp(n * 6);
  }
  win() {
    if (this.won) return;
    this.won = true; this.deadT = 6; this.ev = null; this.stopNoise();
    this.best = LAST_ROOM; try { localStorage.setItem('hush.nv.best', String(LAST_ROOM)); } catch { /* private mode */ }
    this.h.sound.chime();
    this.h.hud.announce(['YOU CHECKED OUT!', 'You made it through all 100 rooms', `+${WIN_COINS} coins`], 6, '#60ff80');
    this.h.earnCoins(WIN_COINS, 'NO VACANCY'); this.h.addXp(1500);
  }
  // ---- Every frame ----
  update({ dt, t, head, hands, btnAx }) {
    if (!this.active) return null;
    // After being caught (or winning): a few seconds, then a new inn.
    if (this.dead || this.won) {
      if ((this.deadT -= dt) <= 0) { this.newRun(Math.floor(Math.random() * 1e9)); this.h.teleport(this.spawn); this.h.send?.({ t: 'nv', k: 'seed', s: this.seed }); }
      return [this.won ? 'CHECKED OUT!' : 'CAUGHT', `BEST: ROOM ${this.best}`];
    }
    // Which room am I in? (Hidden: the room of the hiding spot.)
    const n = this.hidden ? this.cur : this.roomAt(head);
    if (n !== this.cur) {
      this.cur = n; if (n > this.maxRoom) this.maxRoom = n;
      this.ensureRooms();
      const p = this.plan[n]; this.h.setSpawn(new THREE.Vector3(NV_ORIGIN.x + p.entryX, 0, NV_ORIGIN.z + p.z0 - 1.2));
    }
    const lobby = this.built.get(0);
    if (lobby?.arch) { lobby.arch.tick(t); if (this.cur === 0 && Math.abs(head.x - lobby.arch.x) < 0.9 && head.z > lobby.arch.z - WALL_T - 0.5) { this.h.goHub(); return null; } }
    const end = this.built.get(LAST_ROOM);
    if (end?.exitAt && this.cur === LAST_ROOM && Math.hypot(head.x - end.exitAt.x, head.z - end.exitAt.z) < 1.6) this.win();

    // Buttons: A/X hides / unhides; a trigger with your hand on it does too.
    const axNow = !!btnAx, axDown = axNow && !this.latch.ax; this.latch.ax = axNow;
    const trigDown = hands.map((hd, i) => { const v = !!hd?.trigger; const d = v && !this.latch.trig[i]; this.latch.trig[i] = v; return d; });
    const near = this.hidden ? null : this.nearestHide(head, hands);
    if (this.hidden && (axDown || trigDown.some(Boolean))) this.unhide();
    else if (near && (axDown || trigDown.some((d, i) => d && hands[i] && Math.hypot(near.at.x - hands[i].pos.x, near.at.z - hands[i].pos.z) < (near.kind === 'bed' ? 1.3 : 0.9)))) this.hide(near);

    // Doors: touch the door (or walk up to it) to open it. Locked: you need the key.
    const room = this.built.get(this.cur);
    for (const r of this.built.values()) {
      const D = r.door; if (!D.mesh) continue;
      if (D.opening) { D.open = Math.min(1, D.open + dt * 2.5); D.hinge.rotation.y = -1.7 * (1 - Math.pow(1 - D.open, 3)); if (D.open >= 1) D.opening = false; }
    }
    if (room && room.door.mesh && room.door.open === 0 && !room.door.opening && !this.hidden) {
      const ex = NV_ORIGIN.x + room.room.exitX, ez = NV_ORIGIN.z + room.room.z1 + WALL_T;
      const touch = Math.hypot(head.x - ex, head.z - ez) < 1.1 || hands.some((hd) => hd && Math.abs(hd.pos.x - ex) < DOOR_W / 2 + 0.1 && Math.abs(hd.pos.z - ez) < 0.3 && hd.pos.y < DOOR_H);
      if (touch) {
        if (room.door.locked && !this.hasKey) { if (!this.lockedSaid || t - this.lockedSaid > 3) { this.lockedSaid = t; this.h.hud.announce(['LOCKED', 'The key is somewhere in this room'], 2, '#e8c070'); this.h.sound.beep(220, 0.08, 0.15, 'square'); } }
        else {
          if (room.door.locked) { room.door.locked = false; this.hasKey = false; if (room.door.lock) room.door.lock.visible = false; this.h.sound.beep(900, 0.06, 0.15); }
          room.door.opening = true; this.h.sound.bang?.(null, 0.25);
          const next = this.plan[this.cur + 1];
          if (next?.howl && !this.ev) setTimeout(() => { if (this.active && !this.dead && !this.ev) this.startHowl(next.howl); }, 600 + Math.random() * 1500);
        }
      }
    }
    // The key: touch it to pick it up.
    if (room?.key?.visible) {
      room.key.rotation.y += dt * 1.5;
      if (hands.some((hd) => hd && hd.pos.distanceTo(room.key.position) < 0.3) || head.distanceTo(room.key.position) < 0.6) { room.key.visible = false; this.hasKey = true; this.h.sound.chime(); this.h.pulseBoth(0.5, 100); this.h.hud.announce(['GOT THE KEY'], 1.5, '#ffc040'); }
    }
    // Wardrobe doors swing.
    for (const r of this.built.values()) for (const hd of r.hides) if (hd.kind === 'closet') {
      if (hd !== this.hidden && hd.open > 0) hd.open = Math.max(0, hd.open - dt * 2);
      for (const d of hd.doors) d.hinge.rotation.y = d.s * (this.hidden === hd ? 0 : hd.open * 1.2);
    }
    // Hiding: something already under the bed / the Landlord knocks.
    if (this.hidden) {
      this.hideT += dt;
      if (this.takenT > 0 && (this.takenT -= dt) <= 0) {
        const h = this.hidden; this.unhide(false); h.taken = false;
        this.h.sound.screech?.(); this.h.pulseBoth(1, 300); this.h.caughtFx?.(true);
        this.h.hud.announce(['SOMETHING ELSE IS UNDER THERE!', 'It shoved you out'], 2.5, '#ff3030');
      }
      if (!this.ev && this.hideT > KNOCK_AT && !this.knocked) { this.knocked = true; for (let k = 0; k < 3; k++) setTimeout(() => this.h.sound.bang?.(null, 0.6), k * 380); this.h.hud.announce(['KNOCK. KNOCK. KNOCK.', 'Something wants you OUT'], 2.5, '#ff6040'); }
      if (!this.ev && this.hideT > LANDLORD_AT) { this.caught('landlord'); return null; }
    }
    // The Howl.
    this.updateHowl(dt, t, head);
    if (this.dead) return null;
    // Wrist.
    const prompt = this.hidden ? 'HIDDEN · A/X: OUT' : near ? `A/X: HIDE (${near.kind === 'bed' ? 'BED' : 'WARDROBE'})` : this.hasKey ? 'YOU HAVE THE KEY' : '';
    return [`ROOM ${this.cur}${this.cur < LAST_ROOM ? '' : ' · CHECK OUT!'}`, prompt || `BEST ${this.best}`];
  }
  updateHowl(dt, t, head) {
    const E = this.ev, H = this.howl;
    // Lights: steady, flickering in the warning, out where the Howl has been.
    for (const r of this.built.values()) {
      let k = 1;
      if (E?.kind === 'howl' && E.ph === 'warn') k = Math.random() < 0.35 ? 0.05 : 0.6 + Math.random() * 0.4;
      if (E?.kind === 'howl' && E.ph === 'rush') { const dz = Math.abs(E.z - (NV_ORIGIN.z + (r.room.z0 + r.room.z1) / 2)); k = dz < r.room.d / 2 + 6 ? (Math.random() < 0.5 ? 0 : 0.2) : 0.8; }
      if (r.out > 0) { r.out -= dt; k = 0; }
      r.light.intensity = r.baseLight * k;
      r.lampMesh.material = r.baseLight > 0 && k > 0.3 ? shared().lampOn : shared().lampOff;
    }
    if (!E) return;
    if (E.ph === 'warn') {
      E.t -= dt;
      this.setNoise(0.05 + (1 - Math.max(0, E.t) / 4) * 0.25, 0.2);
      if (E.t <= 0) { E.ph = 'rush'; H.g.visible = true; this.h.pulseBoth(0.6, 300); }
      return;
    }
    // Rushing through.
    const dir = Math.sign(E.to - E.z);
    E.z += dir * E.speed * dt;
    H.g.position.set(this.howlX(E.z), 0, E.z);
    H.g.rotation.y = dir < 0 ? 0 : Math.PI;
    for (const b of H.blobs) b.m.position.set(b.b.x + Math.sin(t * 13 + b.p) * 0.25, b.b.y + Math.cos(t * 11 + b.p) * 0.25, b.b.z + Math.sin(t * 9 + b.p) * 0.25);
    H.light.intensity = 6;
    const dz = Math.abs(E.z - head.z);
    this.setNoise(Math.min(1.2, 0.15 + 12 / (dz + 4)), Math.min(1, 6 / (dz + 2)));
    if (dz < 12) this.h.pulseBoth(Math.min(1, 3 / (dz + 1)), 50);
    for (const r of this.built.values()) if (Math.abs(E.z - (NV_ORIGIN.z + (r.room.z0 + r.room.z1) / 2)) < r.room.d / 2) r.out = 1.2;
    // It reaches you.
    if (dz < 1.8 && !this.hidden) { this.caught('howl'); return; }
    if (dir * (E.to - E.z) <= 0) {
      H.g.visible = false; H.light.intensity = 0;
      if (E.passes > 1) { this.ev = null; this.h.hud.announce(['IT IS COMING BACK!'], 2, '#ff3030'); this.startHowl(E.passes - 1, false); this.ev.t = 2; }
      else { this.ev = null; this.stopNoise(); this.h.hud.announce(['IT PASSED...'], 1.5, '#e8c070'); }
    }
  }
}
