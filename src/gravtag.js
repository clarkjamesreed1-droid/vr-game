// HUSH: GRAVITY TAG (build 65). A giant broken space station hall with NO
// gravity. Lots of wreckage floats in the air (crates, beams, hull plates,
// barrels, desks) and never moves: push off it with your hands and you drift
// that way, slowly slowing down (but never to a dead stop). Grab something to
// stop.
//
// It is always infection: one player starts as the MONSTER; anyone it touches
// becomes a monster too. 3 minute rounds. If anyone is still a survivor when
// the time runs out, the survivors win; if everyone is tagged, the monsters
// win. AI players fill the room up to 6.
//
// Flow: WARM (10 s, everyone floats by the EXIT hatch) -> PLAY (3 min; the
// monster starts on the far side) -> END (8 s) -> WARM again.
//
// Multiplayer: like Monster vs Monster. The player with the smallest id LEADS
// (runs the AI, the clock and who is what) and sends it all 10 times a
// second. Everyone else asks the leader: join, "I was tagged".
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

export const GRAV_ORIGIN = new THREE.Vector3(600, 0, 0);
export const RX = 20, RH = 28, RZ = 20;           // room: x -20..20, y 0..28, z -20..20
export const WARM_TIME = 10, PLAY_TIME = 180, END_TIME = 8;
export const MIN_PLAYERS = 6;                     // AI fills up to this many
export const TAG_R = 1.2;                         // a monster's head this close tags you
export const BOT_TAG_R = 1.1;
export const BOT_SPEED = { s: 3.6, m: 4.2, lunge: 5.2 };
export const DRIFT = { drag: 0.35, min: 0.8 };    // zero-g drift: slows down, never below 0.8 m/s
export const WIN_COINS = 10, PLAY_COINS = 3;
export const HATCH = new THREE.Vector3(-RX + 0.05, 3, 0);  // the EXIT hatch (local)
export const HATCH_R = 1.4;
export const SAFE_START = 3;                     // no tagging for the first seconds (everyone is still flying to their side)

// ---- Pure helpers (unit-tested) ---------------------------------------------------
// Same numbers on every headset: the wreckage is in the same place for everyone.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const overlap = (a, b, m = 0) => a.min[0] - m < b.max[0] && a.max[0] + m > b.min[0] && a.min[1] - m < b.max[1] && a.max[1] + m > b.min[1] && a.min[2] - m < b.max[2] && a.max[2] + m > b.min[2];

// The floating wreckage: [{ kind, min: [x,y,z], max: [x,y,z], axis }] in room coords.
export function layout(seed = 65) {
  const r = rng(seed), out = [];
  const add = (kind, cx, cy, cz, sx, sy, sz, axis = 1) => {
    const b = { kind, axis, min: [cx - sx / 2, cy - sy / 2, cz - sz / 2], max: [cx + sx / 2, cy + sy / 2, cz + sz / 2] };
    if (b.min[0] < -RX + 3.2 || b.max[0] > RX - 3.2 || b.min[1] < 1.2 || b.max[1] > RH - 1.2 || b.min[2] < -RZ + 1 || b.max[2] > RZ - 1) return false;
    if (out.some((o) => overlap(o, b, 0.9))) return false;
    out.push(b); return true;
  };
  // a few big chunks of hull first
  const big = [[-6, 9, -8], [7, 17, 6], [-2, 21, 11], [9, 6, -11]];
  for (const [x, y, z] of big) add('hull', x, y, z, 3 + r() * 3, 1.4 + r(), 2.5 + r() * 2);
  for (let x = -15; x <= 15; x += 5) for (let y = 3; y <= 25; y += 5.5) for (let z = -15; z <= 15; z += 5) {
    if (r() > 0.42) continue;
    const cx = x + (r() - 0.5) * 2.4, cy = y + (r() - 0.5) * 2.4, cz = z + (r() - 0.5) * 2.4;
    const k = r();
    if (k < 0.32) { const s = 0.9 + r() * 0.9; add('crate', cx, cy, cz, s, s, s); }
    else if (k < 0.52) { const L = 4 + r() * 3, a = Math.floor(r() * 3), t = 0.35; add('beam', cx, cy, cz, a === 0 ? L : t, a === 1 ? L : t, a === 2 ? L : t, a); }
    else if (k < 0.68) { const a = Math.floor(r() * 3), s = 2.2 + r() * 1.2, t = 0.22; add('plate', cx, cy, cz, a === 0 ? t : s, a === 1 ? t : s, a === 2 ? t : s * 0.8, a); }
    else if (k < 0.82) add('barrel', cx, cy, cz, 0.8, 1.15, 0.8);
    else if (k < 0.93) add('desk', cx, cy, cz, 1.6, 0.85, 0.9);
    else add('locker', cx, cy, cz, 0.7, 1.9, 0.6);
  }
  return out;
}

// Does the segment a->b pass through box (min/max arrays) grown by pad?
export function segHits(a, b, box, pad = 0) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i], lo = box.min[i] - pad, hi = box.max[i] + pad;
    if (Math.abs(d) < 1e-9) { if (a[i] < lo || a[i] > hi) return false; continue; }
    let u = (lo - a[i]) / d, v = (hi - a[i]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 > t1) return false;
  }
  return true;
}
export function pathClear(a, b, boxes, skip = null, pad = 0.25) {
  for (const bx of boxes) if (bx !== skip && segHits(a, b, bx, pad)) return false;
  return true;
}
// The point on box (grown by g) nearest p.
export const nearPoint = (p, box, g = 0.55) => [0, 1, 2].map((i) => Math.min(Math.max(p[i], box.min[i] - g), box.max[i] + g));

// Who's playing: humans keep their role; AI fills up to MIN_PLAYERS.
export function fillRoster(old, humans, ph = 'warm') {
  const ro = {};
  for (const id of humans) ro[id] = old[id] && !old[id].bot ? { ...old[id] } : { rl: ph === 'play' ? 's' : 's', bot: false };
  const bots = Object.keys(old).filter((id) => old[id].bot);
  let need = Math.max(0, MIN_PLAYERS - humans.length);
  for (const id of bots) { if (need <= 0) break; ro[id] = { ...old[id] }; need--; }
  let n = 0;
  while (need > 0) { const id = `ai-${n++}`; if (!ro[id]) { ro[id] = { rl: 's', bot: true }; need--; } }
  return ro;
}
export const count = (ro, rl) => Object.values(ro).filter((o) => o.rl === rl).length;
// Pick the first monster (r: 0..1 random).
export function pickMonster(ro, r) {
  const ids = Object.keys(ro).sort();
  return ids[Math.min(ids.length - 1, Math.floor(r * ids.length))];
}
// Starting spots: survivors on the -x side by the hatch, monsters on the far +x side.
export function spawnSpot(rl, k) {
  const zs = [-6, 6, -10, 10, -14, 14, -3.5, 3.5];
  const ys = [3.2, 8, 13, 5.5, 10.5, 15];
  const z = zs[k % zs.length], y = ys[Math.floor(k / 2) % ys.length];
  return new THREE.Vector3(rl === 'm' ? RX - 1.0 : -RX + 1.0, y, rl === 'm' ? -z * 0.7 : z);
}

// ---- Textures ----------------------------------------------------------------------
function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) t.repeat.set(...rep);
  return t;
}
const panelTex = (base, line, rep) => tex(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 2 + Math.random() * 5); }
  g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  g.fillStyle = line; for (const x of [14, w / 2 - 12, w / 2 + 12, w - 14]) for (const y of [14, h - 14]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  // rust streaks
  for (let i = 0; i < 5; i++) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(110,50,20,0.35)'); gr.addColorStop(1, 'rgba(110,50,20,0)'); g.fillStyle = gr; g.fillRect(Math.random() * w, Math.random() * h * 0.5, 3 + Math.random() * 6, h * 0.5); }
}, rep);
const stripeTex = () => tex(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#111' : '#e0b020'; g.beginPath(); g.moveTo(i * 16 - 32, 64); g.lineTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 - 16, 64); g.fill(); } });
const starTex = () => tex(1024, 512, (g, w, h) => {
  g.fillStyle = '#01020a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const b = Math.random(); g.fillStyle = `rgba(${200 + b * 55},${200 + b * 55},255,${0.3 + b * 0.7})`; const s = b > 0.97 ? 2.5 : 1.2; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
  // a big dead planet
  const gr = g.createRadialGradient(780, 380, 20, 760, 400, 260); gr.addColorStop(0, '#6a3a2a'); gr.addColorStop(0.7, '#2a1410'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(760, 400, 250, 0, 7); g.fill();
  const neb = g.createRadialGradient(250, 150, 10, 250, 150, 260); neb.addColorStop(0, 'rgba(90,40,140,0.35)'); neb.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = neb; g.fillRect(0, 0, w, h);
});

function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, fog: false }));
  return { m, c, tex: t, ctx: c.getContext('2d') };
}

// ---- The room ----------------------------------------------------------------------------
export function buildGravTag(scene) {
  const O = GRAV_ORIGIN;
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
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: W(x0, y0, z0), max: W(x1, y1, z1) });
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const wallM = L(0xffffff, { map: panelTex('#3c4046', '#25282c', [10, 7]) });
  const floorM = L(0xffffff, { map: panelTex('#2c2f33', '#1a1c1f', [10, 10]) });
  const hullM = L(0xffffff, { map: panelTex('#5a5e62', '#33363a', [1, 1]) });
  const crateM = L(0xffffff, { map: panelTex('#6a5a3a', '#3a3020', [1, 1]) });
  const beamM = L(0x6a3c22), plateM = L(0x4a5058), deskM = L(0x5a5e62), lockerM = L(0x3a5a6a), dark = L(0x15171a);
  const barrelM = L(0xffffff, { map: stripeTex() });
  const glowW = new THREE.MeshBasicMaterial({ color: 0xcfe8ff }), glowR = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  const glowG = new THREE.MeshBasicMaterial({ color: 0x30ff70, transparent: true, opacity: 0.85 });

  // The shell: floor, ceiling, 4 walls (all grippable).
  const T = 1;
  solid(-RX - T, -T, -RZ - T, RX + T, 0, RZ + T);
  solid(-RX - T, RH, -RZ - T, RX + T, RH + T, RZ + T);
  solid(-RX - T, 0, -RZ - T, -RX, RH, RZ + T);
  solid(RX, 0, -RZ - T, RX + T, RH, RZ + T);
  solid(-RX, 0, -RZ - T, RX, RH, -RZ);
  solid(-RX, 0, RZ, RX, RH, RZ + T);
  const plane = (w, h, mat, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); group.add(m); return m; };
  plane(2 * RX, 2 * RZ, floorM, 0, 0, 0, -Math.PI / 2, 0);
  plane(2 * RX, 2 * RZ, floorM, 0, RH, 0, Math.PI / 2, 0);
  plane(2 * RZ, RH, wallM, -RX, RH / 2, 0, 0, Math.PI / 2);
  plane(2 * RZ, RH, wallM, RX, RH / 2, 0, 0, -Math.PI / 2);
  plane(2 * RX, RH, wallM, 0, RH / 2, -RZ, 0, 0);
  plane(2 * RX, RH, wallM, 0, RH / 2, RZ, 0, Math.PI);
  // A huge window in the +z wall: space outside (a dead planet, stars).
  const stars = new THREE.MeshBasicMaterial({ map: starTex(), fog: false });
  plane(26, 13, stars, 0, 15, RZ - 0.03, 0, Math.PI);
  for (const [x0, y0, x1, y1] of [[-13.5, 8, 13.5, 8.6], [-13.5, 21.4, 13.5, 22], [-13.5, 8, -12.9, 22], [12.9, 8, 13.5, 22], [-0.3, 8, 0.3, 22], [-13.5, 14.7, 13.5, 15.3]]) {
    place(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.4), dark, (x0 + x1) / 2, (y0 + y1) / 2, RZ - 0.2);
  }
  // Ribs on the walls and ceiling: girders to grab.
  for (let x = -16; x <= 16; x += 8) {
    for (const z of [-RZ + 0.3, RZ - 0.3]) { if (z > 0 && Math.abs(x) < 14) continue; place(new THREE.BoxGeometry(0.6, RH, 0.6), dark, x, RH / 2, z); solid(x - 0.3, 0, z - 0.3, x + 0.3, RH, z + 0.3); }
    place(new THREE.BoxGeometry(0.6, 0.6, 2 * RZ), dark, x, RH - 0.3, 0); solid(x - 0.3, RH - 0.6, -RZ, x + 0.3, RH, RZ);
  }
  // Light strips (some of them flicker).
  const strips = [];
  for (const z of [-12, -4, 4, 12]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(14, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: 0xcfe8ff }));
    m.position.set(0, RH - 0.65, z); group.add(m); strips.push(m);
  }
  for (const x of [-RX + 0.04, RX - 0.04]) for (const y of [6, 14, 22]) place(new THREE.BoxGeometry(0.05, 0.25, 6), glowW, x, y, x < 0 ? 12 : -12);
  // Grab rails along the side walls (where you start).
  for (const x of [-RX + 0.45, RX - 0.45]) for (const y of [2.2, 6.6, 11.5, 16]) {
    place(new THREE.BoxGeometry(0.12, 0.12, 30), L(0xb09020), x, y, 0);
    solid(x - 0.06, y - 0.06, -15, x + 0.06, y + 0.06, 15);
  }

  // The floating wreckage.
  const floaters = layout();
  const beacons = [];
  floaters.forEach((b, i) => {
    const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    solid(x0, y0, z0, x1, y1, z1);
    if (b.kind === 'crate') { place(new THREE.BoxGeometry(sx, sy, sz), crateM, cx, cy, cz); }
    else if (b.kind === 'hull') {
      place(new THREE.BoxGeometry(sx, sy, sz), hullM, cx, cy, cz);
      place(new THREE.BoxGeometry(sx + 0.1, 0.15, 0.15), beamM, cx, y1, z0 + 0.3);
      place(new THREE.BoxGeometry(0.6, 0.6, 0.06), glowR, cx, cy, z1 + 0.03); beacons.push(i);
    } else if (b.kind === 'beam') {
      place(new THREE.BoxGeometry(sx, sy, sz), beamM, cx, cy, cz);
      // holes punched along it
      const n = Math.floor(Math.max(sx, sy, sz) / 0.9);
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n - 0.5; place(new THREE.BoxGeometry(b.axis === 0 ? 0.2 : sx + 0.02, b.axis === 1 ? 0.2 : sy + 0.02, b.axis === 2 ? 0.2 : sz + 0.02), dark, cx + (b.axis === 0 ? t * sx : 0), cy + (b.axis === 1 ? t * sy : 0), cz + (b.axis === 2 ? t * sz : 0)); }
    } else if (b.kind === 'plate') { place(new THREE.BoxGeometry(sx, sy, sz), plateM, cx, cy, cz); }
    else if (b.kind === 'barrel') { place(new THREE.CylinderGeometry(0.4, 0.4, sy, 14), barrelM, cx, cy, cz); place(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 14), dark, cx, y1 - 0.1, cz); }
    else if (b.kind === 'desk') {
      place(new THREE.BoxGeometry(sx, 0.08, sz), deskM, cx, y1 - 0.04, cz);
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) place(new THREE.BoxGeometry(0.07, sy - 0.08, 0.07), dark, cx + dx * (sx / 2 - 0.08), cy - 0.04, cz + dz * (sz / 2 - 0.08));
      place(new THREE.BoxGeometry(0.5, 0.35, 0.04), dark, cx, y1 + 0.18, cz);   // an old monitor (not solid)
    } else { place(new THREE.BoxGeometry(sx, sy, sz), lockerM, cx, cy, cz); for (const k of [-1, 1]) place(new THREE.BoxGeometry(0.02, sy * 0.9, 0.03), dark, cx + k * 0.12, cy, z1 + 0.01); }
  });
  // a few loose papers and bolts drifting (tiny, not solid)
  const bits = rng(7);
  for (let i = 0; i < 70; i++) place(new THREE.BoxGeometry(0.2 + bits() * 0.2, 0.01, 0.3), L(0xd8d0b8), -RX + 3 + bits() * (2 * RX - 6), 2 + bits() * (RH - 4), -RZ + 2 + bits() * (2 * RZ - 4), bits() * 6, bits() * 6, bits() * 6);

  // The EXIT hatch (on the -x wall, by where you start).
  const hatch = new THREE.Group(); hatch.position.copy(HATCH); hatch.rotation.y = Math.PI / 2; group.add(hatch);
  hatch.add(new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshBasicMaterial({ color: 0x041a0a })));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.1, 8, 32), glowG); hatch.add(ring);
  const ex = canvasPlane(1.4, 0.4, 256);
  ex.ctx.fillStyle = '#0a1a0e'; ex.ctx.fillRect(0, 0, 256, 73); ex.ctx.fillStyle = '#40ff80'; ex.ctx.font = 'bold 54px sans-serif'; ex.ctx.textAlign = 'center'; ex.ctx.fillText('EXIT', 128, 56); ex.tex.needsUpdate = true;
  ex.m.position.set(0, 1.55, 0.02); hatch.add(ex.m);

  // Score signs on both side walls.
  const signs = [];
  for (const s of [-1, 1]) {
    const sg = canvasPlane(6, 2, 768);
    sg.m.position.set(s * (RX - 0.06), 19, 0); sg.m.rotation.y = -s * Math.PI / 2; group.add(sg.m);
    signs.push(sg);
  }

  // Lights: cold and dim, a red emergency light on each side.
  group.add(new THREE.HemisphereLight(0x5070a0, 0x100c10, 0.75));
  const lights = [];
  for (const [x, c, k] of [[-10, 0xbfd8ff, 30], [10, 0xbfd8ff, 30], [0, 0xff2a1a, 18]]) { const l = new THREE.PointLight(c, k, 40, 1.4); l.position.set(x, RH - 4, x === 0 ? 0 : 3); group.add(l); lights.push(l); }

  for (const [mat, geos] of pending) { const m = new THREE.Mesh(mergeGeometries(geos), mat); group.add(m); }
  const beaconMats = glowR;

  return {
    O, group, colliders, W, floaters, signs, hatch,
    tick(t) {
      // flickering strips, a pulsing red light, a breathing hatch ring
      strips.forEach((m, i) => { const f = Math.sin(t * 13 + i * 7) > 0.96 || (i === 2 && Math.sin(t * 2.3) > 0.7 && Math.random() < 0.4); m.material.color.setHex(f ? 0x203040 : 0xcfe8ff); });
      lights[2].intensity = 10 + 10 * (0.5 + 0.5 * Math.sin(t * 2));
      beaconMats.color.setHex(Math.sin(t * 4) > 0 ? 0xff2020 : 0x400404);
      glowG.opacity = 0.6 + 0.3 * Math.sin(t * 3);
      ring.rotation.z = t * 0.5;
    },
  };
}

// ---- The game ------------------------------------------------------------------------------
export class GravTag {
  constructor(world, h) {
    this.w = world; this.h = h;
    this.active = false;
    this.st = this.freshState();
    this.bots = new Map();     // id -> { pos, dest, fly, wait, yaw, speed, model, shown, look }
    this.markers = new Map();
    this.sendT = 0; this.lastPhase = ''; this.signKey = ''; this.paid = false; this.myRole = '';
    this.anchors = world.floaters;
  }
  get myId() { return this.h.myId?.() || 'me'; }
  get me() { return this.st.ro[this.myId]; }
  get leader() { return [this.myId, ...(this.h.players?.() || []).map((p) => p.id)].sort()[0]; }
  get isLeader() { return this.leader === this.myId; }
  freshState() { return { ph: 'warm', tl: WARM_TIME, ro: {}, bp: {}, wn: '', g: Date.now() }; }

  enter() {
    this.active = true; this.w.group.visible = true;
    this.st = this.freshState();
    this.lastPhase = ''; this.paid = false; this.myRole = '';
    this.setLook('survivor');
    const others = this.h.players?.() || [];
    this.enterAt = performance.now();
    this.joining = others.length > 0;
    if (others.length) this.ask({ q: 'join' });
    if (this.isLeader && !this.joining) this.st.ro = fillRoster({}, [this.myId, ...others.map((p) => p.id)]);
    this.goSpawn('s');
    this.h.hud.announce(['GRAVITY TAG', 'NO GRAVITY: push off the floating junk to fly', 'Grab something to stop · the monster infects'], 6, '#a0c8ff');
  }
  leave() {
    this.active = false; this.w.group.visible = false;
    for (const b of this.bots.values()) b.model?.removeFrom(this.h.scene);
    this.bots.clear();
    for (const m of this.markers.values()) this.h.scene.remove(m);
    this.markers.clear();
    this.setLook('survivor');
  }
  setLook(l) { if (this.look !== l) { this.look = l; this.h.setLook?.(l); } }
  goSpawn(rl) {
    const humans = Object.keys(this.st.ro).filter((id) => !this.st.ro[id].bot).sort();
    const k = Math.max(0, humans.indexOf(this.myId));
    const p = spawnSpot(rl, k);
    this.h.teleport(this.w.W(p.x, p.y, p.z));
  }

  // ---- Messages ----
  ask(req) {
    req.w = this.myId;
    if (this.isLeader) this.handle(req);
    else this.h.send?.({ t: 'gv', ...req, to: this.leader });
  }
  onMessage(m) {
    if (!this.active) return;
    if (m.s) { if (m.w === this.myId || (this.isLeader && m.w > this.myId)) return; this.applySnap(m.s); return; }
    if (m.q && this.isLeader) this.handle(m);
  }
  handle(m) {
    const st = this.st, id = String(m.w || '');
    if (!id) return;
    if (m.q === 'join') { if (!st.ro[id]) st.ro = fillRoster(st.ro, [...Object.keys(st.ro).filter((k) => !st.ro[k].bot), id], st.ph); return; }
    const r = st.ro[id];
    if (!r) return;
    if (m.q === 'tag') {
      const by = st.ro[m.by];
      if (st.ph !== 'play' || st.tl > PLAY_TIME - SAFE_START || r.rl !== 's' || !by || by.rl !== 'm') return;
      r.rl = 'm';
      this.h.onEvent?.('tagged', id);
    }
    this.sendT = 0;
  }
  snap() {
    const bp = {};
    for (const [id, b] of this.bots) bp[id] = [+b.pos.x.toFixed(2), +b.pos.y.toFixed(2), +b.pos.z.toFixed(2), +b.yaw.toFixed(2), b.fly ? 1 : 0];
    const st = this.st;
    return { ph: st.ph, tl: +st.tl.toFixed(1), ro: st.ro, bp, wn: st.wn, g: st.g };
  }
  applySnap(s) {
    const st = this.st;
    st.ph = s.ph; st.tl = +s.tl || 0; st.ro = s.ro || {}; st.bp = s.bp || {}; st.wn = s.wn || ''; st.g = s.g;
    this.joining = false;
  }

  // ---- Every frame ----
  // s: { dt, t, head (world), hands: [{ pos } | null] } -> wrist lines
  update(s) {
    if (!this.active) return null;
    const st = this.st, w = this.w;
    const lh = s.head.clone().sub(w.O);
    this.lastHead = lh;
    const others = this.h.players?.() || [];
    if (this.joining && performance.now() - this.enterAt > 2000) this.joining = false;
    if (this.isLeader && !this.joining) this.lead(s, others);
    w.tick(s.t);

    const me = this.me;
    if (!me) { this.joinT = (this.joinT || 0) - s.dt; if (this.joinT <= 0) { this.joinT = 1; this.ask({ q: 'join' }); } }
    this.setLook(me?.rl === 'm' ? 'monster' : 'survivor');
    this.h.setMonsterMove?.(me?.rl === 'm');

    // Phase changes: where you go, what you hear.
    if (st.ph !== this.lastPhase) {
      const was = this.lastPhase; this.lastPhase = st.ph;
      if (st.ph === 'warm' && was) { this.paid = false; this.goSpawn('s'); this.h.hud.announce(['NEXT ROUND IN 10 s', 'One of you will be the monster...'], 4, '#a0c8ff'); }
      if (st.ph === 'play') {
        this.paid = false;
        this.goSpawn(me?.rl || 's');
        this.h.sound.gong?.(0.5);
        this.h.hud.announce(me?.rl === 'm' ? ['YOU ARE THE MONSTER', 'Touch the survivors to infect them', 'Push off the junk to fly at them'] : ['SURVIVE 3 MINUTES!', 'The monster is on the far side', 'If it touches you, you are one of them'], 4, me?.rl === 'm' ? '#ff4040' : '#60ff90');
      }
      if (st.ph === 'end' && was === 'play') {
        const survived = me?.rl === 's';
        this.h.hud.announce(st.wn === 's' ? ['SURVIVORS WIN!', `${count(st.ro, 's')} made it`, survived ? 'You survived!' : 'Infected...'] : ['THE MONSTERS WIN!', 'Everyone was infected', me?.rl === 'm' ? 'Nobody escapes you' : ''], 6, st.wn === 's' ? '#60ff90' : '#ff4040');
        if (!this.paid && me) {
          this.paid = true;
          const win = (st.wn === 's' && survived) || (st.wn === 'm' && me.rl === 'm');
          this.h.earn?.(win ? WIN_COINS + PLAY_COINS : PLAY_COINS, win ? (survived ? 'You survived Gravity Tag' : 'The monsters won') : 'Played Gravity Tag');
          if (win) this.h.onEvent?.('win');
        }
      }
    }
    // Did I just turn into a monster?
    if (me && me.rl !== this.myRole) {
      const was = this.myRole; this.myRole = me.rl;
      if (was === 's' && me.rl === 'm' && st.ph === 'play') { this.h.caughtFx?.(); this.h.hud.announce(['YOU WERE TAGGED!', 'You are a MONSTER now', 'Go infect the others'], 3, '#ff3030'); }
    }

    this.syncBots(s.dt);
    this.drawMarkers(s, others);
    this.drawSigns();

    // The EXIT hatch (any time).
    if (lh.distanceTo(HATCH) < HATCH_R) { this.h.goHub(); return null; }

    // Tagged by a monster?
    if (me && st.ph === 'play' && st.tl < PLAY_TIME - SAFE_START && me.rl === 's' && performance.now() - (this.tagAskAt || 0) > 600) {
      for (const mon of this.players(others).filter((p) => p.rl === 'm')) {
        if (mon.p.distanceTo(lh) < (mon.bot ? BOT_TAG_R + 0.15 : TAG_R)) { this.tagAskAt = performance.now(); this.ask({ q: 'tag', by: mon.id }); break; }
      }
    }

    // Wrist.
    const tl = Math.max(0, Math.ceil(st.tl));
    const clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
    const line1 = st.ph === 'warm' ? `GRAVITY TAG · starts in ${clock}` : st.ph === 'play' ? `SURVIVORS ${count(st.ro, 's')} · ${clock}` : st.wn === 's' ? 'SURVIVORS WIN' : 'MONSTERS WIN';
    const line2 = !me ? 'Joining...' : me.rl === 'm' ? 'MONSTER: touch them!' : st.ph === 'play' ? 'SURVIVOR: don\'t get touched' : 'Push off things to fly';
    return [line1, line2, me?.rl === 'm' ? '#ff5050' : '#80d0ff'];
  }

  // Everyone with where they are (room coords).
  players(others) {
    const out = [];
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (r.bot) { const b = this.bots.get(id); if (b) out.push({ id, rl: r.rl, p: b.pos, bot: true }); continue; }
      if (id === this.myId) { if (this.lastHead) out.push({ id, rl: r.rl, p: this.lastHead, bot: false }); continue; }
      const o = others.find((q) => q.id === id);
      if (o) out.push({ id, rl: r.rl, p: o.head.clone().sub(this.w.O), bot: false });
    }
    return out;
  }

  // ---- The leader runs the game ----
  lead(s, others) {
    const st = this.st;
    const ids = [this.myId, ...others.map((p) => p.id)];
    const humansNow = Object.keys(st.ro).filter((k) => !st.ro[k].bot);
    if (ids.some((id) => !st.ro[id]) || humansNow.some((id) => !ids.includes(id))) st.ro = fillRoster(Object.fromEntries(Object.entries(st.ro).filter(([k, o]) => o.bot || ids.includes(k))), ids, st.ph);
    st.tl -= s.dt;
    if (st.ph === 'play') {
      if (count(st.ro, 's') === 0) { st.ph = 'end'; st.tl = END_TIME; st.wn = 'm'; }
      else if (count(st.ro, 'm') === 0) { const id = pickMonster(Object.fromEntries(Object.entries(st.ro).filter(([, o]) => o.rl === 's')), Math.random()); st.ro[id].rl = 'm'; }
    }
    if (st.tl <= 0) {
      if (st.ph === 'warm') {
        st.ph = 'play'; st.tl = PLAY_TIME; st.wn = '';
        for (const r of Object.values(st.ro)) r.rl = 's';
        st.ro[pickMonster(st.ro, Math.random())].rl = 'm';
        this.placeBots();
      } else if (st.ph === 'play') { st.ph = 'end'; st.tl = END_TIME; st.wn = 's'; }
      else { st.ph = 'warm'; st.tl = WARM_TIME; for (const r of Object.values(st.ro)) r.rl = 's'; this.placeBots(); }
    }
    this.brains(s.dt, others);
    this.sendT -= s.dt;
    if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: 'gv', s: this.snap(), w: this.myId }); }
  }
  placeBots() {
    const k = { s: 0, m: 0 };
    const nHum = Object.values(this.st.ro).filter((o) => !o.bot).length;
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (!r.bot) continue;
      const b = this.bots.get(id) || this.addBot(id);
      const rl = this.st.ph === 'play' ? r.rl : 's';
      b.pos.copy(spawnSpot(rl, (rl === 's' ? nHum : 0) + k[rl]++)); b.fly = false; b.wait = 0.5 + Math.random(); b.dest = null;
    }
  }
  addBot(id) {
    const b = { pos: spawnSpot('s', 6 + this.bots.size), dest: null, fly: false, wait: 1, yaw: 0, speed: 0, model: null, shown: new THREE.Vector3(), look: '' };
    this.bots.set(id, b);
    return b;
  }
  // AI: hop from one floating thing to the next (in straight lines, never
  // through anything). Survivors hop away from the nearest monster; monsters
  // hop toward the nearest survivor and lunge when they have a clear shot.
  brains(dt, others) {
    const st = this.st, all = this.players(others);
    for (const [id, r] of Object.entries(st.ro)) {
      if (!r.bot) continue;
      const b = this.bots.get(id) || this.addBot(id);
      if (b.fly) {
        const d = b.dest.clone().sub(b.pos), len = d.length(), step = b.speed * dt;
        if (len <= step) { b.pos.copy(b.dest); b.fly = false; b.wait = r.rl === 'm' ? 0.2 + Math.random() * 0.3 : 0.3 + Math.random() * 0.6; }
        else b.pos.addScaledVector(d, step / len);
        b.yaw = Math.atan2(d.x, d.z);
      } else if (st.ph === 'play') {
        b.wait -= dt;
        // a survivor with a monster right next to it lets go at once
        const threat = r.rl === 's' && st.ph === 'play' ? this.nearest(b.pos, all, 'm') : null;
        if (b.wait <= 0 || (threat && threat.d < 3.5 && b.wait > 0.1)) this.hop(b, r.rl, all);
      }
      // Tagging (bots tag bots and get tagged by humans; humans report their own tags).
      if (st.ph === 'play') {
        if (r.rl === 'm') {
          for (const v of all) if (v.bot && v.rl === 's' && v.p.distanceTo(b.pos) < BOT_TAG_R) this.handle({ q: 'tag', by: id, w: v.id });
        } else {
          for (const v of all) if (!v.bot && v.rl === 'm' && v.p.distanceTo(b.pos) < TAG_R) { this.handle({ q: 'tag', by: v.id, w: id }); break; }
        }
      }
    }
  }
  nearest(p, all, rl) {
    let best = null, bd = 1e9;
    for (const v of all) { if (v.rl !== rl) continue; const d = v.p.distanceTo(p); if (d < bd) { bd = d; best = v; } }
    return best ? { v: best, d: bd } : null;
  }
  hop(b, rl, all) {
    const boxes = this.anchors, p = [b.pos.x, b.pos.y, b.pos.z];
    const play = this.st.ph === 'play';
    const prey = rl === 'm' && play ? this.nearest(b.pos, all.filter((v) => v.p !== b.pos), 's') : null;
    // Lunge: a clear shot at a survivor.
    if (prey && prey.d < 9 && pathClear(p, [prey.v.p.x, prey.v.p.y, prey.v.p.z], boxes, null, 0.2)) {
      b.dest = prey.v.p.clone(); b.speed = BOT_SPEED.lunge; b.fly = true; return;
    }
    const threat = rl === 's' && play ? this.nearest(b.pos, all, 'm') : null;
    let best = null, bs = -1e9;
    for (let k = 0; k < 36; k++) {
      let q;
      if (k < 30) { const bx = boxes[Math.floor(Math.random() * boxes.length)]; q = nearPoint(p, bx); if (!pathClear(p, q, boxes, bx)) continue; }
      else {
        // a spot on a wall
        q = [(Math.random() - 0.5) * 2 * (RX - 2), 1.5 + Math.random() * (RH - 3), (Math.random() - 0.5) * 2 * (RZ - 2)];
        const a = Math.floor(Math.random() * 3), sgn = Math.random() < 0.5 ? -1 : 1;
        q[a] = a === 1 ? (sgn < 0 ? 0.7 : RH - 0.7) : sgn * ((a === 0 ? RX : RZ) - 0.7);
        if (!pathClear(p, q, boxes)) continue;
      }
      const v = new THREE.Vector3(...q), len = v.distanceTo(b.pos);
      if (len < 1.5 || len > 16) continue;
      let sc = Math.random() * 3;
      if (threat) sc += v.distanceTo(threat.v.p) * 1.2 - (v.distanceTo(threat.v.p) < 3 ? 20 : 0) - len * 0.1;
      else if (prey) sc += -v.distanceTo(prey.v.p) * 1.4 - len * 0.1;
      else sc += len * 0.2;
      if (sc > bs) { bs = sc; best = v; }
    }
    if (!best) { b.wait = 0.4; return; }
    b.dest = best; b.speed = rl === 'm' ? BOT_SPEED.m : BOT_SPEED.s; b.fly = true;
  }

  // Bots: the leader moves them; everyone else follows the snapshot.
  syncBots(dt) {
    const st = this.st;
    if (!this.isLeader) {
      for (const [id, p] of Object.entries(st.bp || {})) {
        if (!st.ro[id]) continue;
        const b = this.bots.get(id) || this.addBot(id);
        b.pos.set(+p[0], +p[1], +p[2]); b.yaw = +p[3] || 0; b.fly = !!p[4];
      }
    }
    for (const [id, b] of this.bots) {
      const r = st.ro[id];
      if (!r || !r.bot || (!this.isLeader && !st.bp?.[id])) { b.model?.removeFrom(this.h.scene); this.bots.delete(id); continue; }
      const look = r.rl;
      if (b.look !== look) {
        b.model?.removeFrom(this.h.scene);
        b.model = r.rl === 'm' ? this.h.makeMonster?.() : this.h.makeSurvivor?.(Math.abs([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 8);
        b.model?.addTo(this.h.scene); b.look = look;
        b.shown.copy(this.w.W(b.pos.x, b.pos.y, b.pos.z));
      }
      if (!b.model) continue;
      const target = this.w.W(b.pos.x, b.pos.y, b.pos.z);
      if (b.shown.distanceTo(target) > 5) b.shown.copy(target);
      b.shown.lerp(target, 1 - Math.exp(-dt * 12));
      // pos is the head: the body hangs below it
      const root = b.shown.clone(); root.y -= r.rl === 'm' ? 2.0 : 1.0;
      b.model.update(dt, root, new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)), b.fly ? 1.5 : 0);
    }
  }

  // A glowing diamond over everyone: red = monster, green = survivor (easy to find in the dark).
  drawMarkers(s, others) {
    const seen = new Set();
    for (const [id, r] of Object.entries(this.st.ro)) {
      let p = null;
      if (r.bot) { const b = this.bots.get(id); if (b?.model) p = b.shown.clone().setY(b.shown.y + (r.rl === 'm' ? 1.0 : 0.5)); }
      else if (id !== this.myId) { const o = others.find((q) => q.id === id); if (o) p = o.head.clone().setY(o.head.y + (r.rl === 'm' ? 1.1 : 0.6)); }
      if (!p) continue;
      seen.add(id);
      let m = this.markers.get(id);
      if (!m || m.key !== r.rl) {
        if (m) this.h.scene.remove(m);
        m = new THREE.Mesh(new THREE.OctahedronGeometry(r.rl === 'm' ? 0.2 : 0.12), new THREE.MeshBasicMaterial({ color: r.rl === 'm' ? 0xff2020 : 0x30ff70, fog: false }));
        m.scale.y = 1.5; m.key = r.rl; this.h.scene.add(m); this.markers.set(id, m);
      }
      m.position.copy(p); m.rotation.y = s.t * 2;
    }
    for (const [id, m] of this.markers) if (!seen.has(id)) { this.h.scene.remove(m); this.markers.delete(id); }
  }

  drawSigns() {
    const st = this.st, tl = Math.max(0, Math.ceil(st.tl));
    const key = `${st.ph}|${tl}|${count(st.ro, 's')}|${count(st.ro, 'm')}|${st.wn}`;
    if (key === this.signKey) return;
    this.signKey = key;
    const clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
    for (const sg of this.w.signs) {
      const g = sg.ctx, Wd = sg.c.width, Hd = sg.c.height;
      g.fillStyle = 'rgba(6,8,14,0.95)'; g.fillRect(0, 0, Wd, Hd);
      g.strokeStyle = '#4070c0'; g.lineWidth = 8; g.strokeRect(4, 4, Wd - 8, Hd - 8);
      g.textAlign = 'center';
      g.font = 'bold 46px sans-serif'; g.fillStyle = '#a0c8ff'; g.fillText('GRAVITY TAG', Wd / 2, 58);
      g.font = 'bold 80px sans-serif';
      if (st.ph === 'play') {
        g.fillStyle = '#60ff90'; g.fillText(`${count(st.ro, 's')}`, Wd * 0.22, 160);
        g.fillStyle = '#ffffff'; g.fillText(clock, Wd / 2, 160);
        g.fillStyle = '#ff4040'; g.fillText(`${count(st.ro, 'm')}`, Wd * 0.78, 160);
        g.font = 'bold 28px sans-serif'; g.fillStyle = '#60ff90'; g.fillText('SURVIVORS', Wd * 0.22, 205); g.fillStyle = '#ff4040'; g.fillText('MONSTERS', Wd * 0.78, 205);
      } else if (st.ph === 'warm') { g.fillStyle = '#ffe080'; g.fillText(`STARTS IN ${clock}`, Wd / 2, 170); }
      else { g.fillStyle = st.wn === 's' ? '#60ff90' : '#ff4040'; g.fillText(st.wn === 's' ? 'SURVIVORS WIN!' : 'MONSTERS WIN!', Wd / 2, 170); }
      sg.tex.needsUpdate = true;
    }
  }
}
