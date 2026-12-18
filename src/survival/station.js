// HUSH Extreme Survival: the abandoned subway station where you arrive after
// the blast door. An island platform between two old subway trains (one on
// each side, doors open). Step into either train and it leaves in 10 seconds;
// step back out to change your mind. Both go to the same game.
//
// Layout (local metres, origin = STATION_ORIGIN):
//   platform  x -4..4,  z -20..20 (floor y = 0)
//   trains    x ±4.1..±6.9, z -14..14, floor y = 0, roof 2.7
//   tracks    x ±4..±8 (pit, y = -1.1), walls x = ±8.4, ceiling y = 6
//   exit      stairs back up to the hub at the z = +20 end
import * as THREE from '../../lib/three/three.module.js';
import { mergeGeometries } from '../../lib/three/BufferGeometryUtils.js';

export const STATION_ORIGIN = new THREE.Vector3(0, 0, -300);
const PW = 4, TX0 = 4.1, TX1 = 6.9, TZ = 14, TH = 2.7, WX = 8.4, END = 20, CEIL = 6;
const DOOR_Z = [-10.5, -3.5, 3.5, 10.5], DOOR_W = 1.3, DOOR_H = 2.1;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.userData.canvas = c;
  return t;
}
const grime = (g, w, h, n, a = 0.25) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(20,18,10,${Math.random() * a})` : `rgba(90,50,20,${Math.random() * a})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 8, 1 + Math.random() * 8);
  }
};
const wallTiles = (rep) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c8c4b4'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2a5a48'; g.fillRect(0, 150, w, 34);          // green band
  g.fillStyle = '#8a8676';
  for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1);
  for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 32) g.fillRect(x, y, 1, 16);
  grime(g, w, h, 900, 0.3);
  const grd = g.createLinearGradient(0, h, 0, h - 90);
  grd.addColorStop(0, 'rgba(20,15,5,0.6)'); grd.addColorStop(1, 'rgba(20,15,5,0)');
  g.fillStyle = grd; g.fillRect(0, h - 90, w, 90);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,25,15,0.8)'; const x = Math.random() * w, y = Math.random() * 140; g.fillRect(x, y, 14 + Math.random() * 20, 8 + Math.random() * 10); } // missing tiles
}, rep);
const concrete = (rep, base = '#5c5a54') => canvasTex(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); grime(g, w, h, 700, 0.35); }, rep);
const trainSkin = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#9ea4a4'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 12) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 2, h); } // ribbed steel
  g.fillStyle = '#7a1a14'; g.fillRect(0, 86, w, 12);                                       // red stripe
  grime(g, w, h, 600, 0.35);
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(110,50,15,0.5)'; g.fillRect(Math.random() * w, 60 + Math.random() * 60, 2, 20 + Math.random() * 30); } // rust runs
  g.font = 'bold 26px Impact, sans-serif'; g.fillStyle = 'rgba(40,140,60,0.6)'; g.fillText('RUN', 20 + Math.random() * 150, 60); // graffiti
}, [6, 1]);

function signTex(lines, { fg = '#f0ead0', bg = '#1c3a30', w = 512, h = 128 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c8c0a0'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = `bold ${i ? 30 : 52}px Arial, sans-serif`; g.fillText(l, w / 2, (h / (lines.length + (lines.length > 1 ? 0.3 : 0))) * (i + 0.6)); });
    grime(g, w, h, 200, 0.4);
  });
}

export function buildStation(scene) {
  const O = STATION_ORIGIN;
  const group = new THREE.Group();
  group.position.copy(O);
  scene.add(group);
  const colliders = [];
  const pending = new Map();
  const place = (geo, mat, x, y, z, ry = 0) => {
    geo.rotateY(ry); geo.translate(x, y, z);
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const tileMat = new THREE.MeshLambertMaterial({ map: wallTiles([8, 1]) });
  const endTileMat = new THREE.MeshLambertMaterial({ map: wallTiles([3, 1]) });
  const floorMat = new THREE.MeshLambertMaterial({ map: concrete([10, 40], '#6a675e') });
  const pitMat = new THREE.MeshLambertMaterial({ map: concrete([4, 40], '#2a2824') });
  const ceilMat = new THREE.MeshLambertMaterial({ map: concrete([8, 20], '#3a3934') });
  const trainMat = new THREE.MeshLambertMaterial({ map: trainSkin });
  const steel = L(0x4a4e4c), dark = L(0x141414), rail = L(0x6a5a4a), yellow = L(0xb89a20), seat = L(0x4a2a5a), wood = L(0x3a2a1a);
  const glass = new THREE.MeshLambertMaterial({ color: 0x223028, transparent: true, opacity: 0.55 });

  // Platform, pits, walls, ceiling.
  box(-PW, -1.1, -END, PW, 0, END, floorMat);
  box(-PW, 0, -END, -PW + 0.35, 0.01, END, yellow, false);       // yellow edge lines
  box(PW - 0.35, 0, -END, PW, 0.01, END, yellow, false);
  for (const s of [-1, 1]) {
    box(s > 0 ? PW : -WX, -2.1, -END, s > 0 ? WX : -PW, -1.1, END, pitMat);     // track bed
    for (const x of [5.0, 6.0]) box(s * x - 0.05, -1.1, -END, s * x + 0.05, -0.95, END, rail, false); // rails
    for (let z = -END + 0.5; z < END; z += 0.9) box(s > 0 ? 4.4 : -7.6, -1.1, z - 0.12, s > 0 ? 7.6 : -4.4, -1.04, z + 0.12, wood, false); // sleepers
    box(s > 0 ? WX : -WX - 0.4, -2.1, -END, s > 0 ? WX + 0.4 : -WX, CEIL, END, tileMat); // side walls
  }
  box(-WX, -2.1, -END - 0.4, WX, CEIL, -END, endTileMat);                  // far end wall
  box(-WX, -2.1, END, -1.4, CEIL, END + 0.4, endTileMat);                  // near end wall, both sides of the exit
  box(1.4, -2.1, END, WX, CEIL, END + 0.4, endTileMat);
  box(-1.4, 2.6, END, 1.4, CEIL, END + 0.4, endTileMat);
  box(-WX, CEIL, -END, WX, CEIL + 0.4, END, ceilMat);
  // Exit stairs going up (just the first steps, then dark).
  for (let i = 0; i < 6; i++) box(-1.4, 0, END + 0.4 + i * 0.35, 1.4, 0.18 * (i + 1), END + 0.75 + i * 0.35, steel);
  box(-1.4, 0, END + 2.5, 1.4, 2.6, END + 2.9, dark);
  box(-1.8, 0, END - 0.05, -1.4, 2.8, END + 2.5, steel); box(1.4, 0, END - 0.05, 1.8, 2.8, END + 2.5, steel);

  // Pillars and benches on the platform.
  for (const z of [-16, -7, 0, 7, 16]) for (const x of [-2.2, 2.2]) box(x - 0.25, 0, z - 0.25, x + 0.25, CEIL, z + 0.25, steel);
  for (const z of [-12, 12]) { box(-0.9, 0.4, z - 0.25, 0.9, 0.48, z + 0.25, wood); box(-0.8, 0, z - 0.2, -0.7, 0.4, z + 0.2, steel, false); box(0.7, 0, z - 0.2, 0.8, 0.4, z + 0.2, steel, false); }
  // Rubble, a fallen sign, puddles.
  const rubble = L(0x55524a);
  for (let i = 0; i < 26; i++) {
    const k = 0.08 + Math.random() * 0.22;
    const x = (Math.random() - 0.5) * 6, z = (Math.random() - 0.5) * 36;
    place(new THREE.DodecahedronGeometry(k, 0), rubble, x, k * 0.4, z, Math.random() * 3);
  }
  const puddle = new THREE.MeshLambertMaterial({ color: 0x0c0e0e, transparent: true, opacity: 0.8 });
  for (const [x, z, r] of [[-1, -4, 0.9], [1.5, 9, 0.6], [0.3, -14, 1.1]]) { const p = new THREE.Mesh(new THREE.CircleGeometry(r, 16), puddle); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.012, z); group.add(p); }

  // Station name signs on the walls.
  const sign = (tex, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; };
  for (const s of [-1, 1]) for (const z of [-8, 8]) sign(signTex(['SHELTER LINE', 'ST. ASH HOSPITAL ▸']), 3.2, 0.8, s * (WX - 0.02), 4.0, z, -s * Math.PI / 2);
  sign(signTex(['EXIT ▲', 'BACK TO THE FACTORY'], { bg: '#3a1a14' }), 2.6, 0.65, 0, 3.0, END - 0.03, Math.PI);
  sign(signTex(['STEP INTO A TRAIN', 'It leaves 10 s later. Step out to stay.'], { bg: '#202020', w: 640 }), 3.4, 0.68, 0, 3.4, -END + 0.03, 0);

  // ---- Trains ------------------------------------------------------------------
  const trains = [-1, 1].map((s) => {
    const xi = s * TX0, xo = s * TX1, xa = Math.min(xi, xo), xb = Math.max(xi, xo);
    box(xa, -1.1, -TZ, xb, 0, TZ, floorMat);                              // car floor (level with platform)
    box(s > 0 ? PW : -TX0, -0.3, -TZ, s > 0 ? TX0 : -PW, 0, TZ, steel);   // fill the gap
    box(xa, TH, -TZ, xb, TH + 0.25, TZ, trainMat);                        // roof
    box(s > 0 ? TX1 - 0.12 : -TX1, 0, -TZ, s > 0 ? TX1 : -TX1 + 0.12, TH, TZ, trainMat); // outer side
    box(xa, 0, -TZ - 0.12, xb, TH, -TZ, trainMat); box(xa, 0, TZ, xb, TH, TZ + 0.12, trainMat); // ends
    // Platform side: wall panels between the doors.
    const xw0 = s > 0 ? TX0 : -TX0 - 0.12, xw1 = xw0 + 0.12;
    let z = -TZ;
    for (const dz of [...DOOR_Z, TZ + DOOR_W / 2]) {
      const z1 = dz - DOOR_W / 2;
      if (z1 > z) box(xw0, 0, z, xw1, TH, Math.min(TZ, z1), trainMat);
      if (dz < TZ) box(xw0, DOOR_H, z1, xw1, TH, dz + DOOR_W / 2, trainMat); // over the door
      z = dz + DOOR_W / 2;
    }
    // Windows (dark glass) and seats inside, along the outer wall.
    for (let wz = -12; wz <= 12; wz += 3.5) {
      if (DOOR_Z.some((d) => Math.abs(d - wz) < 1.2)) continue;
      const g = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), glass);
      g.position.set(xi - s * 0.08, 1.6, wz); g.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(g);
    }
    box(s > 0 ? TX1 - 0.65 : -TX1 + 0.12, 0, -12, s > 0 ? TX1 - 0.12 : -TX1 + 0.65, 0.48, 12, seat);
    for (const pz of [-7, 0, 7]) box(s * 5.5 - 0.03, 0, pz - 0.03, s * 5.5 + 0.03, TH, pz + 0.03, steel, false); // poles
    // Flickering ceiling lights inside.
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xd8f0e0 });
    for (const lz of [-10, -3, 4, 11]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.04, 1.6), lampMat); l.position.set(s * 5.5, TH - 0.03, lz); group.add(l); }
    const light = new THREE.PointLight(0xc8f0d8, 1.6, 12);
    light.position.set(s * 5.5, TH - 0.4, 0);
    group.add(light);
    // Sliding doors (open now; they slam shut when the train leaves).
    const leaves = [];
    for (const dz of DOOR_Z) for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, DOOR_H, DOOR_W / 2), trainMat);
      leaf.userData.open = dz + side * (DOOR_W * 0.75 + 0.02);
      leaf.userData.shut = dz + side * DOOR_W / 4;
      leaf.position.set(s * (TX0 - 0.1), DOOR_H / 2, leaf.userData.open);
      group.add(leaf);
      leaves.push(leaf);
    }
    // Destination sign + a countdown board over the middle door, inside.
    const dest = sign(signTex(['06  ST. ASH HOSPITAL'], { bg: '#111', fg: '#ff9a30', h: 96 }), 2.2, 0.42, s * (TX0 - 0.15), DOOR_H + 0.3, 0, -s * Math.PI / 2);
    dest.position.x = s * (TX0 - 0.16);
    const boardTex = canvasTex(512, 160, () => {});
    const board = sign(boardTex, 1.6, 0.5, s * (TX0 + 0.15), 2.25, -0.0, s * Math.PI / 2);
    board.visible = false;
    return { side: s, leaves, light, lampMat, board, boardTex, last: '' };
  });

  // Station lights: dying fluorescent tubes + two cold lights.
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe8f4e0 });
  for (const z of [-17, -11, -5, 1, 7, 13]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 2), tubeMat); t.position.set(0, CEIL - 0.6, z); group.add(t); }
  const lights = [[0, 4.5, -8], [0, 4.5, 9]].map(([x, y, z]) => { const l = new THREE.PointLight(0xd8e8e0, 3, 26); l.position.set(x, y, z); group.add(l); return l; });

  // High-score board: an old departures board on two posts, facing the way in.
  const scoreTex = canvasTex(1024, 704, () => {});
  const BZ = 9.6;
  box(-1.45, 0, BZ - 0.05, -1.35, 3.1, BZ + 0.05, steel, false); box(1.35, 0, BZ - 0.05, 1.45, 3.1, BZ + 0.05, steel, false);
  box(-1.5, 1.0, BZ - 0.08, 1.5, 3.1, BZ - 0.03, dark, false);
  sign(scoreTex, 2.9, 2.0, 0, 2.05, BZ + 0.01, 0);

  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  let flick = 0, nextFlick = 2;
  const local = new THREE.Vector3();
  return {
    group,
    colliders,
    spawn: new THREE.Vector3(O.x, 0, O.z + 16),
    // Which train is the player's head inside? -1 = neither, else 0/1.
    trainAt(head) {
      local.copy(head).sub(O);
      const ax = Math.abs(local.x);
      if (ax > TX0 + 0.25 && ax < TX1 && Math.abs(local.z) < TZ && local.y < TH + 0.3) return local.x < 0 ? 0 : 1;
      return -1;
    },
    atExit(head) { local.copy(head).sub(O); return Math.abs(local.x) < 1.4 && local.z > END + 0.3; },
    // 0 = doors open .. 1 = shut. Countdown text on the boards (null = hide).
    setDoors(i, k) { for (const l of trains[i].leaves) l.position.z = l.userData.open + (l.userData.shut - l.userData.open) * k; },
    setBoard(i, text) {
      const tr = trains[i];
      tr.board.visible = !!text;
      if (!text || text === tr.last) return;
      tr.last = text;
      const c = tr.boardTex.userData.canvas, g = c.getContext('2d');
      g.fillStyle = '#080808'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#ff7a20'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 44px monospace'; g.fillText('DEPARTING', 256, 50);
      g.font = 'bold 72px monospace'; g.fillText(text, 256, 115);
      tr.boardTex.needsUpdate = true;
    },
    // The high-score list (best first); `mark` = index of the run just played.
    setScores(list, mark = -1) {
      const c = scoreTex.userData.canvas, g = c.getContext('2d');
      const W = c.width, H = c.height;
      g.fillStyle = '#0a0a08'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#ff9a30'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
      g.fillStyle = '#ffb040'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 60px monospace'; g.fillText('EXTREME SURVIVAL', W / 2, 62);
      g.font = 'bold 34px monospace'; g.fillStyle = '#c08030'; g.fillText('HIGH SCORES', W / 2, 112);
      g.textAlign = 'left'; g.font = 'bold 30px monospace'; g.fillStyle = '#806040';
      const cols = [40, 110, 300, 460, 610, 860];
      ['#', 'TIME', 'KILLS', 'FLOOR', 'TEAM', 'DATE'].forEach((h, i) => g.fillText(h, cols[i], 162));
      if (!list.length) { g.textAlign = 'center'; g.fillStyle = '#c08030'; g.fillText('No runs yet. Step into a train!', W / 2, 380); }
      list.slice(0, 10).forEach((r, i) => {
        const y = 212 + i * 48;
        if (i === mark) { g.fillStyle = '#3a2a08'; g.fillRect(24, y - 24, W - 48, 46); }
        g.fillStyle = i === mark ? '#ffe080' : i === 0 ? '#ffd040' : '#ff9a30';
        const m = Math.floor(r.t / 60), sec = String(Math.floor(r.t % 60)).padStart(2, '0');
        const d = new Date(r.d || 0);
        [String(i + 1), `${m}:${sec}`, String(r.k ?? 0), String(r.f ?? 1), r.n > 1 ? `${r.n} players` : 'solo', r.d ? `${d.getMonth() + 1}/${d.getDate()}` : '']
          .forEach((txt, k) => g.fillText(txt, cols[k], y));
      });
      scoreTex.needsUpdate = true;
    },
    tick(t) {
      if (t > nextFlick) { flick = t + 0.1 + Math.random() * 0.5; nextFlick = t + 2 + Math.random() * 6; }
      const on = t > flick || Math.random() > 0.6;
      tubeMat.color.setHex(on ? 0xe8f4e0 : 0x30342e);
      lights[0].intensity = on ? 3 : 0.4;
      for (const tr of trains) {
        const f = Math.sin(t * 17 + tr.side * 3) > 0.96 ? 0.3 : 1;
        tr.light.intensity = 1.6 * f;
        tr.lampMat.color.setHex(f < 1 ? 0x404840 : 0xd8f0e0);
      }
    },
  };
}
