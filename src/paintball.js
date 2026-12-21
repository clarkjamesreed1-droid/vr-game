// HUSH: PAINTBALL WARS (build 68; build 80: CAPTURE THE FLAG on a green
// village map: a stone castle for each team at the ends, wooden huts, hay,
// market stalls and trees in the middle, a cliff with a waterfall down one side).
// Grab the other team's flag from their castle and bring it to yours (your own
// flag must be at home). Get splatted while carrying it and you drop it; touch
// your own dropped flag to send it home (it goes home by itself after 20 s).
// First to 3 captures, or most captures after 5 minutes, wins.
//
// The original (build 68) notes: RED vs BLUE in a junkyard: wrecked cars,
// shipping containers, tyre stacks and crates in the middle, a wooden fort at
// each end. Everyone has a paintball gun in their RIGHT hand (TRIGGER shoots,
// hold it for rapid fire). On top of the gun is a REAL SCOPE: bring it up to
// your eye and the lens shows a zoomed-in picture (like a real rifle scope).
//
// A hit = 1 point for the shooter's team; whoever got hit goes back to their
// fort (2 s of safety). 3 minute rounds, most points wins. AI fills every
// empty spot (3 a team at least).
//
// Flow: WARMUP (10 s) -> PLAY (3 min) -> END (8 s) -> warmup again.
// Multiplayer: the player with the smallest id LEADS (runs the AI, the clock
// and the score) and sends it 10 times a second. Every shot is sent to
// everyone so all games fly the same paintballs. Who decides a hit: you decide
// when YOU are hit, the leader decides when an AI player is hit.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { buildNav, nextPoint, stepToward, NAV } from './mvm.js';

export const PB_ORIGIN = new THREE.Vector3(800, 0, 0);
export const X0 = NAV.x0, X1 = NAV.x0 + NAV.nx, Z0 = NAV.z0, Z1 = NAV.z0 + NAV.nz;   // -15..15, -30..30 (same as the MvM arena, so the AI can share its walking code)
export const FENCE_H = 3.6;
export const WARM_TIME = 10, PLAY_TIME = 300, END_TIME = 8;
export const CAPS_TO_WIN = 3, FLAG_R = 1.0, CAP_R = 1.6, FLAG_RETURN = 20;
export const TEAM_MIN = 3;                 // AI fills each team up to this
export const SAFE_TIME = 2;                // after a hit: back at the fort, can't be hit
export const BALL_SPEED = 34, BALL_GRAV = 5, BALL_LIFE = 2.2;
export const FIRE_GAP = 0.22;              // seconds between shots (hold the trigger)
export const HEAD_R = 0.26, BODY_R = 0.3;
export const BOT_SPEED = 2.8, BOT_SIGHT = 30, BOT_AIM_ERR = 0.045;
export const WIN_COINS = 10, PLAY_COINS = 3;
export const TEAMS = ['r', 'b'];
export const TEAM_NAME = { r: 'RED', b: 'BLUE' };
export const TEAM_COLOR = { r: 0xff2a2a, b: 0x2a6aff };
export const TEAM_CSS = { r: '#ff4848', b: '#5a8aff' };
export const SURV_COLOR = { r: 1, b: 2 };
export const SCOPE = { fov: 9, px: 320, eye: 0.42 };   // zoom, picture size, how near your eye must be

export const baseSign = (tm) => (tm === 'r' ? 1 : -1);
export const other = (tm) => (tm === 'r' ? 'b' : 'r');
// Spawn spots inside the fort (behind its front wall).
// (the deck and its steps are on the right, x > 0, in the red fort; mirrored for blue)
export const spawnFor = (tm, k = 0) => new THREE.Vector3(baseSign(tm) * (k >= 6 ? -7 + (k % 6) * 1.3 : -5.5 + (k % 6) * 1.6), 0, baseSign(tm) * (k >= 6 ? 26.2 : 24.8));
// Where each team's flag lives (inside its castle, at the back).
export const flagHome = (tm) => [baseSign(tm) * -2.5, baseSign(tm) * 28.5];
export const exitDoor = (tm) => new THREE.Vector3(-baseSign(tm) * (X1 - 0.25), 0, baseSign(tm) * 24.5);
export const EXIT_R = 1.1;

// The village, for the red half (z > 0). The blue half is the same turned around
// (x, z) -> (-x, -z), so it's fair.   [x0, z0, x1, z1, height, kind]
// (JUNK / FORTS keep their old names: the AI cover spots and tests use them.)
const HALF = [
  [-12, 6, -8.5, 9.5, 2.4, 'hut'], [8.5, 9, 12.5, 12.5, 2.4, 'hut'], [-4.5, 13.5, -1.5, 16.5, 2.4, 'hut'], [5, 3, 8, 6, 2.4, 'hut'],
  [-7, 2.5, -4.5, 3.7, 1.1, 'stall'], [1.5, 9.5, 4, 10.7, 1.1, 'stall'],
  [-2.9, 5, -1.9, 6, 1.0, 'hay'], [10.5, 16, 11.7, 17.2, 1.0, 'hay'], [-11.7, 14, -10.5, 15.2, 1.0, 'hay'], [3.5, 15.5, 4.7, 16.7, 1.0, 'hay'], [12.4, 3, 13.6, 4.2, 1.0, 'hay'],
  [-8.5, 11.8, -6.5, 13, 1.05, 'cart'],
  [-11, 18.8, -6.5, 19.1, 1.0, 'fence'], [6.5, 18.8, 11, 19.1, 1.0, 'fence'],
  [-13.8, 2.4, -13.2, 3.0, 3.2, 'tree'], [13.2, 20, 13.8, 20.6, 3.2, 'tree'], [-13.8, 19.6, -13.2, 20.2, 3.2, 'tree'], [7.7, 15.5, 8.3, 16.1, 3.2, 'tree'], [-5.3, 8.2, -4.7, 8.8, 3.2, 'tree'],
];
export const JUNK = [...HALF, ...HALF.map(([x0, z0, x1, z1, h, k]) => [-x1, -z1, -x0, -z0, h, k]), [-1, -1, 1, 1, 1.2, 'well']];
// Dirt paths on the grass (red half; mirrored): [xa, za, xb, zb, width]
const PATH_HALF = [[0, 21.6, 0, 2.2, 2.2], [0, 8, 9.5, 7.6, 1.5], [0, 10.6, -9.5, 10.4, 1.5], [0, 18, 9, 20.4, 1.3], [0, 18, -9, 20.4, 1.3]];
export const PATHS = [...PATH_HALF, ...PATH_HALF.map(([a, b, c, d, w]) => [-a, -b, -c, -d, w])];
// The castles (red one; blue is turned around). The front wall is chest high
// (you shoot over it) with a gate in the middle; tall stone side walls, towers
// on the corners, a raised rampart in one corner with steps.
// (Monkeys are small: your eyes are only about 0.7 m up, so the front wall is 0.55 m.)
const FORT_HALF = [
  [-8, 21.8, -1.3, 22.1, 0.55], [1.3, 21.8, 8, 22.1, 0.55],          // front wall (gate in the middle)
  [-8.3, 21.8, -8, 29.6, 1.8], [8, 21.8, 8.3, 29.6, 1.8],            // side walls (stone, tall)
  [3.4, 24.4, 8, 29.6, 1.5],                                       // the rampart
  [3.4, 24.1, 8, 24.4, 2.0],                                       // its parapet (above the rampart)
  [0.4, 26.4, 1.4, 29.6, 0.5], [1.4, 26.4, 2.4, 29.6, 1.0], [2.4, 26.4, 3.4, 29.6, 1.5],   // steps up
  [-9.1, 21.2, -7.3, 23.0, 3.6], [7.3, 21.2, 9.1, 23.0, 3.6],        // front towers
  [-9.1, 28.4, -7.3, 30, 3.6], [7.3, 28.4, 9.1, 30, 3.6],            // back towers
  [-1.9, 21.7, -1.3, 22.2, 2.8], [1.3, 21.7, 1.9, 22.2, 2.8],        // gate posts
];
export const FORTS = [...FORT_HALF, ...FORT_HALF.map(([x0, z0, x1, z1, h]) => [-x1, -z1, -x0, -z0, h])];

// ---- Pure helpers (unit-tested) --------------------------------------------------
// Segment a->b against a box {min,max} (arrays or Vector3). Returns { t, n } (0..1, face normal) or null.
export function segBox(a, b, box, pad = 0) {
  const mn = box.min, mx = box.max;
  const lo = [mn.x ?? mn[0], mn.y ?? mn[1], mn.z ?? mn[2]], hi = [mx.x ?? mx[0], mx.y ?? mx[1], mx.z ?? mx[2]];
  const A = [a.x ?? a[0], a.y ?? a[1], a.z ?? a[2]], B = [b.x ?? b[0], b.y ?? b[1], b.z ?? b[2]];
  let t0 = 0, t1 = 1, ax = -1, sg = 0;
  for (let i = 0; i < 3; i++) {
    const d = B[i] - A[i], l = lo[i] - pad, h = hi[i] + pad;
    if (Math.abs(d) < 1e-9) { if (A[i] < l || A[i] > h) return null; continue; }
    let ta = (l - A[i]) / d, tb = (h - A[i]) / d, s = -1;
    if (ta > tb) { [ta, tb] = [tb, ta]; s = 1; }
    if (ta > t0) { t0 = ta; ax = i; sg = s; }
    t1 = Math.min(t1, tb);
    if (t0 > t1) return null;
  }
  if (ax < 0) return { t: 0, n: [0, 1, 0] };   // starts inside
  const n = [0, 0, 0]; n[ax] = sg; return { t: t0, n };
}
// First box hit along a->b: { t, n, box } or null.
export function firstHit(a, b, boxes, pad = 0) {
  let best = null;
  for (const bx of boxes) { const h = segBox(a, b, bx, pad); if (h && (!best || h.t < best.t)) best = { ...h, box: bx }; }
  return best;
}
export const lineClear = (a, b, boxes) => !boxes.some((bx) => { const h = segBox(a, b, bx); return h && h.t > 0.001 && h.t < 0.999; });
// Distance from point p to segment a-b (Vector3s).
export function segPointDist(a, b, p) {
  const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq())));
  return a.clone().addScaledVector(ab, t).distanceTo(p);
}
// Who's on which team. Humans keep their team; new ones join the smaller
// team; AI fills both teams up to max(TEAM_MIN, the bigger team's humans).
export function fillRoster(old, players) {
  const ro = {}, humans = { r: [], b: [] };
  for (const id of players) { const o = old[id]; if (o && !o.bot) { ro[id] = { ...o }; humans[o.tm].push(id); } }
  for (const id of players) {
    if (ro[id]) continue;
    const tm = humans.r.length <= humans.b.length ? 'r' : 'b';
    ro[id] = { tm, k: 0, dn: 0, bot: false }; humans[tm].push(id);
  }
  const size = Math.max(TEAM_MIN, humans.r.length, humans.b.length);
  for (const tm of TEAMS) {
    let want = size - humans[tm].length;
    for (const [id, o] of Object.entries(old)) if (o.bot && o.tm === tm && want > 0) { ro[id] = { ...o }; want--; }
    for (let n = 0; want > 0; n++) { const id = `ai-${tm}${n}`; if (!ro[id]) { ro[id] = { tm, k: 0, dn: 0, bot: true }; want--; } }
  }
  return ro;
}
// ---- Capture the flag (pure; the leader runs it) ----
// fl: { r: { s: 'h'|'c'|'d', x, z, by, t }, b: ... } (s: home / carried / dropped)
export const freshFlags = () => Object.fromEntries(TEAMS.map((tm) => { const [x, z] = flagHome(tm); return [tm, { s: 'h', x, z, by: '', t: 0 }]; }));
// people: [{ id, tm, dn, x, z }] (map coords). Changes fl and sc; returns events
// [{ e: 'take'|'drop'|'back'|'cap', tm (the flag's team), by }].
export function stepFlags(fl, sc, people, dt) {
  const ev = [];
  const home = (tm) => { const [x, z] = flagHome(tm); Object.assign(fl[tm], { s: 'h', x, z, by: '', t: 0 }); };
  for (const tm of TEAMS) {
    const F = fl[tm];
    if (F.s === 'c') {
      const p = people.find((q) => q.id === F.by);
      if (!p || p.dn > 0) { F.s = 'd'; F.t = FLAG_RETURN; ev.push({ e: 'drop', tm, by: F.by }); F.by = ''; continue; }
      F.x = p.x; F.z = p.z;
      const [hx, hz] = flagHome(p.tm);
      if (fl[p.tm].s === 'h' && Math.hypot(p.x - hx, p.z - hz) < CAP_R) {
        sc[p.tm === 'r' ? 0 : 1]++; ev.push({ e: 'cap', tm, by: p.id }); home(tm);
      }
      continue;
    }
    if (F.s === 'd') { F.t -= dt; if (F.t <= 0) { home(tm); ev.push({ e: 'back', tm, by: '' }); continue; } }
    for (const p of people) {
      if (p.dn > 0 || Math.hypot(p.x - F.x, p.z - F.z) > FLAG_R) continue;
      if (p.tm !== tm && !TEAMS.some((o) => fl[o].s === 'c' && fl[o].by === p.id)) { F.s = 'c'; F.by = p.id; F.t = 0; ev.push({ e: 'take', tm, by: p.id }); break; }
      if (p.tm === tm && F.s === 'd') { home(tm); ev.push({ e: 'back', tm, by: p.id }); break; }
    }
  }
  return ev;
}
export const winner = (sc) => (sc[0] > sc[1] ? 'r' : sc[1] > sc[0] ? 'b' : '');
// Where the AI likes to stand: beside the junk, a step out from each side.
export function coverSpots(boxes = [...JUNK, ...FORTS.map((f) => [...f.slice(0, 4), f[4], 'fort'])]) {
  const out = [];
  const inside = (x, z) => boxes.some(([x0, z0, x1, z1]) => x > x0 - 0.45 && x < x1 + 0.45 && z > z0 - 0.45 && z < z1 + 0.45);
  for (const [x0, z0, x1, z1, h, k] of JUNK) {
    if (h < 0.85) continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const [x, z] of [[cx, z0 - 0.8], [cx, z1 + 0.8], [x0 - 0.8, cz], [x1 + 0.8, cz]]) {
      if (x < X0 + 0.8 || x > X1 - 0.8 || Math.abs(z) > 21 || inside(x, z)) continue;
      out.push([+x.toFixed(2), +z.toFixed(2), k]);
    }
  }
  return out;
}

// ---- Textures ------------------------------------------------------------------
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  return t;
}
const corrugated = (base, streak) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x + 4, 0, 2, h); }
  for (let k = 0; k < 14; k++) { g.fillStyle = streak; g.globalAlpha = 0.25 + Math.random() * 0.3; g.fillRect(Math.random() * w, Math.random() * h * 0.5, 2 + Math.random() * 4, 20 + Math.random() * 60); }
  g.globalAlpha = 1;
});
function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { m, c, tex, ctx: c.getContext('2d') };
}

// ---- The junkyard ----------------------------------------------------------------
export function buildPaintball(scene) {
  const O = PB_ORIGIN;
  const group = new THREE.Group(); group.position.copy(O); group.visible = false; scene.add(group);
  const colliders = [];
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const pending = new Map();
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz)), one));
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const solid = (x0, y0, z0, x1, y1, z1) => { const c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; colliders.push(c); return c; };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => { if (isSolid) solid(x0, y0, z0, x1, y1, z1); if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

  // ground: bright green grass (build 80), with dirt paths on it
  const grassTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3f9a32'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k++) { g.fillStyle = ['#358a2a', '#4cad3a', '#2f7d26', '#58b844', '#44a236'][k % 5]; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 2 + Math.random() * 4); }
    for (let k = 0; k < 40; k++) { g.fillStyle = ['#f0f0f0', '#f8e040', '#e070c0'][k % 3]; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }   // little flowers
  }, [10, 20]);
  box(X0 - 1, -1, Z0 - 1, X1 + 1, 0, Z1 + 1, L(0xffffff, { map: grassTex }));
  // the grass outside the walls (looks only)
  place(new THREE.PlaneGeometry(160, 200), L(0xffffff, { map: (() => { const t = grassTex.clone(); t.repeat.set(40, 50); t.needsUpdate = true; return t; })() }), 0, -0.02, 0, -Math.PI / 2);
  const dirtTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 500; k++) { g.fillStyle = ['#7a5c3a', '#9a7a52', '#6e5234', '#a5865c'][k % 4]; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  }, [1, 1]);
  const pathM = L(0xffffff, { map: dirtTex });
  for (const [xa, za, xb, zb, wd] of PATHS) {
    const dx = xb - xa, dz = zb - za, len = Math.hypot(dx, dz);
    place(new THREE.PlaneGeometry(len, wd), pathM, (xa + xb) / 2, 0.012, (za + zb) / 2, -Math.PI / 2, 0, Math.atan2(-dz, dx));
    for (const [x, z] of [[xa, za], [xb, zb]]) place(new THREE.CircleGeometry(wd / 2, 14), pathM, x, 0.013, z, -Math.PI / 2);
  }
  place(new THREE.CircleGeometry(3.2, 24), pathM, 0, 0.011, 0, -Math.PI / 2);   // the plaza round the well

  // the edges: a cliff with a waterfall down the left side (x = X0), a log wall on the other three
  const cliffTex = canvasTex(128, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 16) { g.fillStyle = ['#6a4a2c', '#5a3e24', '#7a5634', '#655a50'][(y / 16 + (Math.random() * 2 | 0)) % 4]; g.fillRect(0, y, w, 16); }
    for (let k = 0; k < 300; k++) { g.fillStyle = Math.random() < 0.5 ? '#4a3018' : '#8a8076'; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 2 + Math.random() * 4); }
    g.fillStyle = '#3f9a32'; g.fillRect(0, 0, w, 18);
    for (let x = 0; x < w; x += 4) g.fillRect(x, 18, 4, 4 + Math.random() * 14);   // grass hanging over the top
  }, [12, 1]);
  const cliffM = L(0xffffff, { map: cliffTex });
  box(X0 - 4, 0, Z0 - 1, X0, 7, Z1 + 1, cliffM);
  place(new THREE.BoxGeometry(4, 0.2, Z1 - Z0 + 2), L(0x3f9a32), X0 - 2, 7.1, 0);
  // steps in the cliff face (looks: it isn't a flat wall)
  for (let z = Z0 + 2; z < Z1 - 2; z += 7) if (Math.abs(z) > 4) place(new THREE.BoxGeometry(0.8, 2 + (z * 7 % 3), 3 + (z % 2)), cliffM, X0 + 0.2, 1 + (z * 7 % 3) / 2, z);
  // the waterfall + its pool (you can walk in the pool)
  const fallTex = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#4a9ad8'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 120; k++) { g.fillStyle = Math.random() < 0.5 ? '#c8e8ff' : '#2a70b0'; g.fillRect(Math.random() * w, Math.random() * h, 2, 10 + Math.random() * 30); }
  }, [1, 2]);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(3, 7.1), new THREE.MeshBasicMaterial({ map: fallTex }));
  fall.position.set(X0 + 0.25, 3.55, 0); fall.rotation.y = Math.PI / 2; group.add(fall);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshLambertMaterial({ color: 0x2a7ac8, emissive: 0x0a2a48, transparent: true, opacity: 0.85 }));
  pool.rotation.x = -Math.PI / 2; pool.scale.set(1, 1.3, 1); pool.position.set(X0 + 0.4, 0.02, 0); group.add(pool);
  const foam = new THREE.Mesh(new THREE.CircleGeometry(1.2, 16), new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.6 }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(X0 + 0.5, 0.03, 0); group.add(foam);
  for (const [z, r] of [[-3.4, 0.5], [3.2, 0.6], [-2.6, 0.35], [2.4, 0.3]]) place(new THREE.DodecahedronGeometry(r, 0), L(0x7a7470), X0 + 1.4 + r, r * 0.4, z);
  // log walls
  const logTex = canvasTex(128, 64, (g, w, h) => {
    for (let x = 0; x < w; x += 16) { g.fillStyle = ['#6a4826', '#5c3e20', '#76502c'][(x / 16) % 3]; g.fillRect(x, 0, 15, h); g.fillStyle = '#2a1a0c'; g.fillRect(x + 15, 0, 1, h); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 3, 0, 3, h); }
  }, [16, 1]);
  const logM = L(0xffffff, { map: logTex }), logEnd = L(0x6a4826);
  box(X1, 0, Z0, X1 + 0.4, FENCE_H, Z1, logM);
  box(X0 - 0.3, 0, Z0 - 0.4, X1 + 0.4, FENCE_H, Z0, logM); box(X0 - 0.3, 0, Z1, X1 + 0.4, FENCE_H, Z1 + 0.4, logM);
  for (let z = Z0; z <= Z1; z += 0.8) place(new THREE.ConeGeometry(0.22, 0.5, 6), logEnd, X1 + 0.2, FENCE_H + 0.25, z);
  for (let x = X0; x <= X1; x += 0.8) for (const z of [Z0 - 0.2, Z1 + 0.2]) place(new THREE.ConeGeometry(0.22, 0.5, 6), logEnd, x, FENCE_H + 0.25, z);
  const post = L(0x3a3632);

  // the village
  const plank = canvasTex(128, 128, (g, w, h) => {
    for (let y = 0; y < h; y += 16) { g.fillStyle = ['#8a6436', '#7a562e', '#966e40'][(y / 16) % 3]; g.fillRect(0, y, w, 15); g.fillStyle = '#2a1a0c'; g.fillRect(0, y + 15, w, 1); }
    for (let k = 0; k < 10; k++) { g.fillStyle = '#3a2614'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  });
  const wood = L(0xffffff, { map: plank }), woodD = L(0x4a3018);
  // a triangle (the end of a pitched roof): base `w` wide along x, `rise` tall
  const gable = (w, rise) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, rise, 0], 3)); g.computeVertexNormals(); return g; };
  const plasterDS = L(0xe8dcc0, { side: THREE.DoubleSide });
  const plaster = L(0xe8dcc0), roofM = [L(0x8a3a24), L(0x5a5a62), L(0x6a4426)], darkM = L(0x1a120c), winM = L(0xffd880, { emissive: 0x6a4a10 });
  const strawTex = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#d8b850'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 220; k++) { g.fillStyle = ['#c8a038', '#e8cc68', '#b08a30'][k % 3]; g.fillRect(Math.random() * w, Math.random() * h, 1, 4 + Math.random() * 8); }
  });
  const strawM = L(0xffffff, { map: strawTex });
  const awning = canvasTex(64, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = '#f0ece0'; g.fillRect(x, 0, 8, h); g.fillStyle = '#c8a020'; g.fillRect(x + 8, 0, 8, h); } }, [3, 1]);
  const awnM = L(0xffffff, { map: awning, side: THREE.DoubleSide });
  const leafM = [L(0x2e7a26, { flatShading: true }), L(0x3c8f2e, { flatShading: true }), L(0x24661e, { flatShading: true })], barkM = L(0x5a3e24);
  const stoneTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#6a6a6a'; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 16, row++) for (let x = (row % 2) * -16; x < w; x += 32) { const c = 120 + Math.random() * 50 | 0; g.fillStyle = `rgb(${c},${c},${c - 4})`; g.fillRect(x + 1, y + 1, 30, 14); }
    for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(60,90,40,0.35)'; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 2); }   // moss
  });
  const stoneM = L(0xffffff, { map: stoneTex });
  const tree = (x, z, sc = 1, solidTrunk = false) => {
    if (solidTrunk) solid(x - 0.3, 0, z - 0.3, x + 0.3, 3.2, z + 0.3);
    place(new THREE.CylinderGeometry(0.18 * sc, 0.28 * sc, 2.4 * sc, 7), barkM, x, 1.2 * sc, z);
    for (const [dx, dy, dz, r, k] of [[0, 2.9, 0, 1.4, 0], [0.7, 2.4, 0.3, 1.0, 1], [-0.6, 2.5, -0.4, 1.0, 2], [0.1, 3.6, -0.1, 0.9, 1]]) place(new THREE.IcosahedronGeometry(r * sc, 0), leafM[k], x + dx * sc, dy * sc, z + dz * sc);
  };
  JUNK.forEach(([x0, z0, x1, z1, h, k], i) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0;
    const front = cz > 0 ? z0 : z1, fs = cz > 0 ? -1 : 1;   // the side facing the middle of the map
    if (k === 'hut') {
      box(x0, 0, z0, x1, h, z1, plaster);
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) place(new THREE.BoxGeometry(0.2, h, 0.2), woodD, x, h / 2, z);   // corner beams
      for (const y of [0.05, h - 0.1]) box(x0 - 0.04, y, z0 - 0.04, x1 + 0.04, y + 0.12, z1 + 0.04, woodD, false);
      place(new THREE.BoxGeometry(0.9, 1.6, 0.06), darkM, cx, 0.8, front + fs * 0.02);                                     // door
      for (const sx of [-1, 1]) place(new THREE.BoxGeometry(0.5, 0.45, 0.06), winM, cx + sx * wx * 0.3, 1.5, front + fs * 0.02);   // windows
      // a pitched roof (two tilted slabs + gable ends)
      const rm = roofM[i % 3], rise = 1.0;
      if (wx >= wz) {
        const hs = wz / 2 + 0.3, sw = Math.hypot(hs, rise), a = Math.atan2(rise, hs);
        for (const sz of [-1, 1]) place(new THREE.BoxGeometry(wx + 0.5, 0.12, sw), rm, cx, h + rise / 2, cz + sz * hs / 2, sz * a);
        for (const xx of [x0, x1]) place(gable(wz, rise), plasterDS, xx, h, cz, 0, Math.PI / 2);
      } else {
        const hs = wx / 2 + 0.3, sw = Math.hypot(hs, rise), a = Math.atan2(rise, hs);
        for (const sx of [-1, 1]) place(new THREE.BoxGeometry(sw, 0.12, wz + 0.5), rm, cx + sx * hs / 2, h + rise / 2, cz, 0, 0, -sx * a);
        for (const zz of [z0, z1]) place(gable(wx, rise), plasterDS, cx, h, zz);
      }
      place(new THREE.BoxGeometry(0.5, 0.9, 0.5), stoneM, cx + wx * 0.25, h + 0.8, cz);   // chimney
    } else if (k === 'stall') {
      box(x0, 0, z0, x1, h, z1, wood);
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) place(new THREE.BoxGeometry(0.1, 2.3, 0.1), woodD, x, 1.15, z);
      place(new THREE.BoxGeometry(wx + 0.5, 0.05, wz + 0.7), awnM, cx, 2.3, cz, fs * 0.18);
      for (let n = 0; n < 4; n++) place(new THREE.SphereGeometry(0.12, 6, 5), [L(0xd03020), L(0x60b030), L(0xf0a020)][n % 3], x0 + 0.4 + n * (wx - 0.8) / 3, h + 0.1, cz);   // fruit
    } else if (k === 'hay') {
      box(x0, 0, z0, x1, h, z1, strawM);
      for (const f of [0.3, 0.7]) place(new THREE.BoxGeometry(wx + 0.02, h + 0.02, 0.05), L(0x8a6a30), cx, h / 2, z0 + wz * f);
    } else if (k === 'cart') {
      solid(x0, 0, z0, x1, h, z1);
      box(x0, 0.35, z0, x1, h, z1, wood, false);
      place(new THREE.BoxGeometry(wx - 0.1, 0.25, wz - 0.1), strawM, cx, h + 0.05, cz);
      for (const sx of [-1, 1]) place(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 12), woodD, cx + sx * 0.4, 0.4, sx > 0 ? z1 + 0.05 : z0 - 0.05, Math.PI / 2);
      place(new THREE.BoxGeometry(0.08, 0.08, 1.4), woodD, x1 + 0.6, 0.6, cz, 0, Math.PI / 2);
    } else if (k === 'fence') {
      solid(x0, 0, z0, x1, h, z1);
      for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 4) place(new THREE.BoxGeometry(0.12, h + 0.1, 0.12), woodD, x, (h + 0.1) / 2, cz);
      for (const y of [0.4, 0.85]) place(new THREE.BoxGeometry(wx, 0.1, 0.06), wood, cx, y, cz);
    } else if (k === 'tree') {
      tree(cx, cz, 1.15, true);
    } else if (k === 'well') {
      solid(x0, 0, z0, x1, h, z1);
      place(new THREE.CylinderGeometry(0.95, 1.0, 0.85, 14), stoneM, cx, 0.425, cz);
      place(new THREE.CircleGeometry(0.75, 14), L(0x14324a), cx, 0.7, cz, -Math.PI / 2);
      for (const sx of [-1, 1]) place(new THREE.BoxGeometry(0.12, 2.2, 0.12), woodD, cx + sx * 0.85, 1.1, cz);
      for (const sx of [-1, 1]) place(new THREE.BoxGeometry(0.9, 0.08, 1.7), roofM[0], cx + sx * 0.4, 2.35, cz, 0, 0, -sx * 0.6);
      place(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), woodD, cx, 1.8, cz, 0, 0, Math.PI / 2);
      place(new THREE.CylinderGeometry(0.15, 0.12, 0.25, 8), wood, cx, 1.3, cz);   // bucket
    }
  });
  // big trees outside the walls (looks only)
  for (let k = 0; k < 34; k++) {
    const a = (k * 2.39996) % (Math.PI * 2), side = k % 3;
    const x = side === 0 ? X1 + 3 + (k * 7 % 9) : side === 1 ? (k * 13 % 30) - 15 : X0 - 8 - (k * 5 % 8);
    const z = side === 0 ? (k * 17 % 64) - 32 : side === 1 ? (k % 2 ? Z1 + 3 + (k * 3 % 6) : Z0 - 3 - (k * 3 % 6)) : (k * 11 % 64) - 32;
    tree(x, z, 1.3 + (a % 0.6));
  }

  // the castles (stone; team roofs and banners)
  const teamM = { r: L(TEAM_COLOR.r, { emissive: 0x400000 }), b: L(TEAM_COLOR.b, { emissive: 0x000a40 }) };
  for (const [x0, z0, x1, z1, h] of FORTS) {
    if (h === 2.0) { box(x0, 1.5, z0, x1, h, z1, stoneM); continue; }          // the rampart's parapet
    if (h === 2.8) { box(x0, 0, z0, x1, h, z1, stoneM); continue; }           // gate posts
    box(x0, 0, z0, x1, h, z1, stoneM);
    // battlements along the top of the walls and towers (solid: they're cover)
    const wx = x1 - x0, wz = z1 - z0, along = wx > wz;
    if (h === 0.55 || h === 1.8) {
      const len = along ? wx : wz;
      for (let u = 0.15; u + 0.4 <= len; u += 0.8) {
        if (along) box(x0 + u, h, z0, x0 + u + 0.4, h + 0.3, z1, stoneM); else box(x0, h, z0 + u, x1, h + 0.3, z0 + u + 0.4, stoneM);
      }
    }
  }
  for (const tm of TEAMS) {
    const s = baseSign(tm);
    place(new THREE.PlaneGeometry(16, 7.5), stoneM, 0, 0.01, s * 25.85, -Math.PI / 2);   // courtyard
    // towers: battlements + a pointed team-coloured roof
    for (const [tx, tz] of [[-8.2, 22.1], [8.2, 22.1], [-8.2, 29.2]].concat([[8.2, 29.2]])) {
      const x = s * tx, z = s * tz;
      for (const [dx, dz] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75], [0, -0.75], [0, 0.75], [-0.75, 0], [0.75, 0]]) place(new THREE.BoxGeometry(0.34, 0.35, 0.34), stoneM, x + dx, 3.78, z + dz);
      place(new THREE.ConeGeometry(1.15, 1.8, 4), teamM[tm], x, 4.75, z, 0, Math.PI / 4);
      place(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), post, x, 6.0, z);
      place(new THREE.BoxGeometry(0.5, 0.3, 0.03), teamM[tm], x + 0.25, 6.25, z);   // pennant
    }
    // banners on the front towers and over the gate
    for (const tx of [-8.2, 8.2]) place(new THREE.BoxGeometry(0.9, 1.6, 0.04), teamM[tm], s * tx, 2.3, s * (21.2 - 0.03));
    box(-1.9, 2.8, s > 0 ? 21.7 : -22.2, 1.9, 3.4, s > 0 ? 22.2 : -21.7, stoneM);   // the arch over the gate
    for (const x of [-1.6, 1.6]) place(new THREE.BoxGeometry(0.4, 1.7, 0.4), stoneM, x, 4.25, s * 21.95);   // sign posts
    place(new THREE.BoxGeometry(2.6, 0.18, 0.02), teamM[tm], 0, 3.1, s * (21.7 - 0.01));
    place(new THREE.BoxGeometry(2.6, 0.18, 0.02), teamM[tm], 0, 3.1, s * (22.2 + 0.01));
  }
  // the flags + their bases (moved every frame by the game)
  const flags = {};
  for (const tm of TEAMS) {
    const [hx, hz] = flagHome(tm);
    place(new THREE.CylinderGeometry(0.7, 0.75, 0.06, 16), stoneM, hx, 0.03, hz);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 24), new THREE.MeshBasicMaterial({ color: TEAM_COLOR[tm], transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(hx, 0.05, hz); group.add(ring);
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), new THREE.MeshLambertMaterial({ color: 0xd8d0c0 })); pole.position.y = 0.95; g.add(pole);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffd040, emissive: 0x403000 })); knob.position.y = 1.92; g.add(knob);
    const ft = canvasTex(128, 80, (c, w, h) => {
      c.fillStyle = TEAM_CSS[tm]; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w * 0.45, h / 2, 22, 0, 7); c.fill();
      c.fillStyle = TEAM_CSS[tm]; c.beginPath(); c.arc(w * 0.45, h / 2, 12, 0, 7); c.fill();   // a target (reads the same from both sides)
    });
    const clothGeo = new THREE.PlaneGeometry(0.95, 0.6, 10, 1); clothGeo.translate(0.475, 0, 0);
    const cloth = new THREE.Mesh(clothGeo, new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide, emissive: TEAM_COLOR[tm], emissiveIntensity: 0.25 }));
    cloth.position.set(0.03, 1.55, 0); g.add(cloth);
    const base = clothGeo.attributes.position.array.slice();
    g.position.set(hx, 0, hz); group.add(g);
    flags[tm] = { g, cloth, base };
  }
  // EXIT doors (one by each fort, on the side fence)
  const exitM = new THREE.MeshBasicMaterial({ color: 0x40ff70, transparent: true, opacity: 0.75 });
  for (const tm of TEAMS) {
    const p = exitDoor(tm);
    place(new THREE.BoxGeometry(0.06, 2.2, 1.4), exitM, p.x, 1.1, p.z);
  }
  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  // signs: one over each fort (facing the middle) + EXIT signs
  const signs = [];
  for (const tm of TEAMS) {
    const s = baseSign(tm), sg = canvasPlane(4.4, 1.5, 512);
    sg.m.position.set(0, 4.3, s * 21.7); sg.m.rotation.y = s > 0 ? Math.PI : 0;
    group.add(sg.m); signs.push(sg);
    // facing into the fort too
    const sg2 = canvasPlane(4.4, 1.5, 512); sg2.m.position.set(0, 4.3, s * 22.2); sg2.m.rotation.y = s > 0 ? 0 : Math.PI;
    group.add(sg2.m); signs.push(sg2);
    const ex = canvasPlane(1.4, 0.45, 256);
    ex.ctx.fillStyle = '#062a10'; ex.ctx.fillRect(0, 0, 256, 82); ex.ctx.fillStyle = '#60ff80'; ex.ctx.font = 'bold 54px sans-serif'; ex.ctx.textAlign = 'center'; ex.ctx.fillText('EXIT', 128, 62); ex.tex.needsUpdate = true;
    const p = exitDoor(tm); ex.m.position.set(p.x + baseSign(tm) * 0.06, 2.55, p.z);
    ex.m.rotation.y = p.x < 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(ex.m);
  }
  // Light: a sunny afternoon (build 80).
  group.add(new THREE.HemisphereLight(0xdcefff, 0x4a7a3a, 1.6));
  const sun = new THREE.DirectionalLight(0xfff4dc, 1.6); sun.position.set(10, 30, 6); group.add(sun);

  // Paint splats (on walls, junk, the floor): one instanced mesh, the oldest gets reused.
  const SPLATS = 500;
  const splatTex = canvasTex(64, 64, (g) => {
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(32, 32, 16, 0, 7); g.fill();
    for (let k = 0; k < 9; k++) { const a = Math.random() * 7, r = 14 + Math.random() * 14; g.beginPath(); g.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 2 + Math.random() * 5, 0, 7); g.fill(); }
  });
  splatTex.wrapS = splatTex.wrapT = THREE.ClampToEdgeWrapping;
  const splats = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: splatTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SPLATS);
  splats.count = 0; splats.frustumCulled = false; group.add(splats);
  let splatNext = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _c = new THREE.Color();
  const addSplat = (worldP, n, color, size = 0.4) => {
    const p = worldP.clone().sub(O).addScaledVector(n, 0.012);
    _q.setFromUnitVectors(_z, n); _q.multiply(new THREE.Quaternion().setFromAxisAngle(_z, Math.random() * 6.28));
    _s.setScalar(size * (0.7 + Math.random() * 0.6));
    splats.setMatrixAt(splatNext, _m.compose(p, _q, _s));
    splats.setColorAt(splatNext, _c.setHex(color));
    splatNext = (splatNext + 1) % SPLATS; splats.count = Math.max(splats.count, splatNext === 0 ? SPLATS : splatNext);
    splats.instanceMatrix.needsUpdate = true; if (splats.instanceColor) splats.instanceColor.needsUpdate = true;
  };
  const clearSplats = () => { splats.count = 0; splatNext = 0; };

  // The flying paintballs (instanced too).
  const BALLS = 160;
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), BALLS);
  balls.count = 0; balls.frustumCulled = false; scene.add(balls); balls.visible = false;
  // waving flags + the waterfall running
  const tick = (t) => {
    fallTex.offset.y = (t * 1.6) % 1;
    for (const tm of TEAMS) {
      const f = flags[tm], pos = f.cloth.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = f.base[i * 3]; pos.array[i * 3 + 2] = Math.sin(x * 6 - t * 5 + (tm === 'r' ? 0 : 2)) * 0.08 * x; }
      pos.needsUpdate = true;
    }
  };
  return { O, W, group, colliders, signs, addSplat, clearSplats, balls, BALLS, splats, flags, tick };
}

// ---- The paintball gun (with its scope) --------------------------------------------
// Barrel along -Z (like the controller's pointing ray). The scope sits on top;
// its eyepiece (the back lens) shows what the front of the scope sees, zoomed.
export function makeMarkerModel(teamHex = 0xd0d0d0) {
  const g = new THREE.Group();
  const black = new THREE.MeshLambertMaterial({ color: 0x1c1d20 }), grey = new THREE.MeshLambertMaterial({ color: 0x55585e });
  const teamM = new THREE.MeshLambertMaterial({ color: teamHex, emissive: new THREE.Color(teamHex).multiplyScalar(0.25) });
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  add(new THREE.BoxGeometry(0.045, 0.075, 0.24), teamM, 0, 0.02, -0.04);                       // body
  add(new THREE.CylinderGeometry(0.014, 0.016, 0.34, 10), black, 0, 0.03, -0.32, Math.PI / 2);  // barrel
  add(new THREE.BoxGeometry(0.032, 0.11, 0.045), black, 0, -0.05, 0.03, -0.3);                 // grip
  add(new THREE.TorusGeometry(0.022, 0.005, 4, 10, Math.PI), grey, 0, -0.022, -0.02, 0);       // trigger guard
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), grey, 0, -0.005, 0.16, Math.PI / 2);    // air tank (stock)
  const hopper = add(new THREE.SphereGeometry(0.05, 10, 8), teamM, -0.045, 0.085, -0.03);      // ball hopper (to the side)
  hopper.scale.set(0.8, 1, 1.2);
  // the scope: a tube on two rings, a front lens and the eyepiece (back lens)
  const tube = add(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 14), black, 0, 0.095, -0.06, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.027, 0.02, 0.05, 14), black, 0, 0.095, -0.17, Math.PI / 2);  // front bell
  add(new THREE.CylinderGeometry(0.02, 0.026, 0.04, 14), black, 0, 0.095, 0.05, Math.PI / 2);   // eyepiece bell
  for (const z of [-0.1, 0]) add(new THREE.BoxGeometry(0.014, 0.035, 0.016), grey, 0, 0.065, z);
  const front = add(new THREE.CircleGeometry(0.024, 16), new THREE.MeshBasicMaterial({ color: 0x3a6a8a }), 0, 0.095, -0.196);
  front.rotation.y = Math.PI;
  const lens = add(new THREE.CircleGeometry(0.0235, 24), new THREE.MeshBasicMaterial({ color: 0x0c1418 }), 0, 0.095, 0.0705);
  // crosshair over the eyepiece picture
  const ch = document.createElement('canvas'); ch.width = ch.height = 128;
  const cg = ch.getContext('2d');
  cg.strokeStyle = '#000'; cg.lineWidth = 3; cg.beginPath(); cg.moveTo(64, 4); cg.lineTo(64, 124); cg.moveTo(4, 64); cg.lineTo(124, 64); cg.stroke();
  cg.lineWidth = 7; cg.beginPath(); cg.moveTo(64, 4); cg.lineTo(64, 44); cg.moveTo(64, 84); cg.lineTo(64, 124); cg.moveTo(4, 64); cg.lineTo(44, 64); cg.moveTo(84, 64); cg.lineTo(124, 64); cg.stroke();
  cg.fillStyle = '#ff2020'; cg.beginPath(); cg.arc(64, 64, 3.5, 0, 7); cg.fill();
  const chTex = new THREE.CanvasTexture(ch); chTex.colorSpace = THREE.SRGBColorSpace;
  const cross = add(new THREE.CircleGeometry(0.0235, 24), new THREE.MeshBasicMaterial({ map: chTex, transparent: true, depthWrite: false }), 0, 0.095, 0.071);
  const flash = add(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: teamHex, transparent: true, opacity: 0.8 }), 0, 0.03, -0.5);
  flash.visible = false;
  g.userData = { lens, cross, tube, flash, teamM, hopper,
    muzzle: new THREE.Vector3(0, 0.03, -0.5),     // where balls come out (gun space)
    scopeFront: new THREE.Vector3(0, 0.095, -0.2), // where the scope camera sits
    eyepiece: new THREE.Vector3(0, 0.095, 0.07) };
  return g;
}

// The gun you hold + its scope picture.
export class Marker {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.model = makeMarkerModel(); this.model.visible = false; scene.add(this.model);
    this.cam = new THREE.PerspectiveCamera(SCOPE.fov, 1, 0.15, 160);
    this.rt = renderer ? new THREE.WebGLRenderTarget(SCOPE.px, SCOPE.px, { samples: 0 }) : null;
    if (this.rt) this.rt.texture.colorSpace = THREE.SRGBColorSpace;
    this.cool = 0; this.flashT = 0; this.kick = 0; this.lookingT = 0; this.scoped = false;
    this.team = '';
  }
  setTeam(tm) {
    if (this.team === tm) return; this.team = tm;
    const c = TEAM_COLOR[tm] || 0xd0d0d0, u = this.model.userData;
    u.teamM.color.setHex(c); u.teamM.emissive.setHex(c).multiplyScalar(0.25); u.flash.material.color.setHex(c);
  }
  // hand: { pos, quat, trigger } | null; head: world eye position.
  // Returns a shot { o: Vector3, d: Vector3 } on the frame it fires.
  update(dt, hand, head, canFire) {
    const u = this.model.userData;
    this.cool -= dt; this.flashT = Math.max(0, this.flashT - dt); this.kick = Math.max(0, this.kick - dt * 10);
    u.flash.visible = this.flashT > 0;
    if (!hand) { this.model.visible = false; this.scoped = false; return null; }
    this.model.visible = true;
    this.model.position.copy(hand.pos); this.model.quaternion.copy(hand.quat);
    this.model.rotateX(this.kick * 0.08);
    this.model.updateMatrixWorld();
    // The scope: only drawn when your eye is right behind it (it costs a second picture).
    const eye = u.eyepiece.clone().applyMatrix4(this.model.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.model.quaternion);
    const toEye = head.clone().sub(eye);
    // Sticky: easy to get into, and it only lets go when you clearly lower the gun
    // (a tiny wobble of your head or hand used to flip the lens back to black).
    const dist = toEye.length(), dot = toEye.normalize().dot(fwd);
    const inNow = dist < SCOPE.eye && dot < -0.55, stillIn = dist < SCOPE.eye + 0.2 && dot < -0.25;
    if (inNow) this.lookingT = 0.4; else if (!stillIn) this.lookingT -= dt;
    this.scoped = !!this.rt && this.lookingT > 0;
    // Held near your face: keep the picture fresh (a cheap refresh) so it's never stale or black.
    this.frameN = (this.frameN || 0) + 1;
    if (this.scoped) this.renderScope();
    else if (this.rt && dist < 1.0 && this.frameN % 6 === 0) this.renderScope();
    if (!hand.trigger || !canFire || this.cool > 0) return null;
    this.cool = FIRE_GAP; this.flashT = 0.05; this.kick = 1;
    const o = u.muzzle.clone().applyMatrix4(this.model.matrixWorld);
    const d = fwd.clone().normalize();
    return { o, d };
  }
  renderScope() {
    const r = this.renderer, u = this.model.userData;
    this.cam.position.copy(u.scopeFront).applyMatrix4(this.model.matrixWorld);
    this.cam.quaternion.copy(this.model.quaternion);
    this.cam.updateMatrixWorld();
    const xr = r.xr.enabled, prevRT = r.getRenderTarget();
    const vis = this.model.visible; this.model.visible = false;   // don't see your own gun in the scope
    r.xr.enabled = false;
    r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    r.setRenderTarget(prevRT); r.xr.enabled = xr;
    this.model.visible = vis;
    if (!this.lensWasOn) { u.lens.material.map = this.rt.texture; u.lens.material.color.setHex(0xffffff); u.lens.material.needsUpdate = true; this.lensWasOn = true; }
  }
  hide() { this.model.visible = false; this.scoped = false; }
}

// ---- The game ----------------------------------------------------------------------
// h: { hud, sound, scene, renderer, pulse(i,s,ms), earn(n,why), teleport(worldFloorPoint), goHub(),
//      send(msg), myId(), players() -> [{ id, head }], makeSurvivor(ci), splatFx(hex), onEvent(ev) }
export class Paintball {
  constructor(world, h) {
    this.w = world; this.h = h;
    this.active = false; this.nav = null;
    this.st = this.freshState();
    this.bots = new Map();      // id -> { pos, yaw, goal, think, shootT, model, gun, shown, look, aimAt }
    this.markers = new Map();
    this.flying = [];           // paintballs in the air: { p, v, t, tm, by }
    this.gun = new Marker(h.scene, h.renderer);
    this.sendT = 0; this.lastPhase = ''; this.signKey = ''; this.paid = false;
    this.cover = coverSpots();
    this.hitAskAt = 0; this.mySafeT = 0;
  }
  get myId() { return this.h.myId?.() || 'me'; }
  get me() { return this.st.ro[this.myId]; }
  get leader() { return [this.myId, ...(this.h.players?.() || []).map((p) => p.id)].sort()[0]; }
  get isLeader() { return this.leader === this.myId; }
  freshState() { return { ph: 'warm', tl: WARM_TIME, sc: [0, 0], ro: {}, bp: {}, wn: '', g: Date.now(), fl: freshFlags() }; }

  enter() {
    this.active = true; this.w.group.visible = true; this.w.balls.visible = true;
    if (!this.nav) this.nav = buildNav(this.w.colliders, this.w.O);
    this.st = this.freshState();
    this.lastPhase = ''; this.paid = false; this.flying = []; this.w.clearSplats(); this.myTeam = '';
    const others = this.h.players?.() || [];
    this.enterAt = performance.now();
    this.joining = others.length > 0;
    if (others.length) this.ask({ q: 'join' });
    if (this.isLeader && !this.joining) this.st.ro = fillRoster({}, [this.myId, ...others.map((p) => p.id)]);
    this.goHome();
    this.h.hud.announce(['PAINTBALL · CAPTURE THE FLAG', "Grab the other team's flag from their castle", 'and bring it to your flag · first to 3 wins', 'TRIGGER shoots · SCOPE up to your eye to zoom'], 7, '#ffe070');
  }
  leave() {
    this.active = false; this.w.group.visible = false; this.w.balls.visible = false;
    this.gun.hide();
    for (const b of this.bots.values()) b.model?.removeFrom(this.h.scene);
    this.bots.clear();
    for (const m of this.markers.values()) this.h.scene.remove(m);
    this.markers.clear();
    this.flying = [];
  }
  goHome() {
    const tm = this.me?.tm || 'r';
    const k = Object.keys(this.st.ro).filter((id) => this.st.ro[id].tm === tm && !this.st.ro[id].bot).sort().indexOf(this.myId);
    const p = spawnFor(tm, Math.max(0, k));
    this.h.teleport(this.w.W(p.x, 0, p.z));
  }

  // ---- Messages ----
  ask(req) {
    req.w = this.myId;
    if (this.isLeader) this.handle(req);
    else this.h.send?.({ t: 'pb', ...req, to: this.leader });
  }
  onMessage(m) {
    if (!this.active) return;
    if (m.sh) { this.launch(m.sh, m.tm, m.by, false); return; }  // a shot (someone else's, or the leader's AI). (Not 'f': the network puts the sender in f.)
    // (a new leader still joining takes over the round that's already going)
    if (m.s) {
      if (m.w < this.myId) this.handoffT = 0;   // the new leader has taken over
      if (m.w === this.myId || (this.isLeader && !this.joining && m.w > this.myId)) return;
      this.applySnap(m.s); return;
    }
    if (m.q && this.isLeader) this.handle(m);
  }
  handle(m) {
    const st = this.st, id = String(m.w || '');
    if (!id) return;
    if (m.q === 'join') { if (!st.ro[id]) st.ro = fillRoster(st.ro, [...Object.keys(st.ro).filter((k) => !st.ro[k].bot), id]); return; }
    if (m.q === 'hit') {
      const v = st.ro[m.v], by = st.ro[m.by];
      if (st.ph !== 'play' || !v || !by || v.tm === by.tm || v.dn > 0) return;
      // only the victim (or the leader, for AI) may say "I was hit"
      if (!(m.v === id || (v.bot && id === this.myId))) return;
      v.dn = SAFE_TIME; by.k = (by.k || 0) + 1;   // (build 80: hits don't score; captures do. A hit carrier drops the flag.)
      if (v.bot) { const b = this.bots.get(m.v); if (b) this.botHome(m.v, b); }
      this.h.onEvent?.('hit', m.by, m.v);
      this.sendT = 0;
    }
  }
  snap() {
    const bp = {};
    for (const [id, b] of this.bots) bp[id] = [+b.pos.x.toFixed(2), +b.pos.z.toFixed(2), +b.yaw.toFixed(2), b.mv ? 1 : 0];
    const st = this.st;
    const fl = {}; for (const tm of TEAMS) { const F = st.fl[tm]; fl[tm] = { s: F.s, x: +F.x.toFixed(2), z: +F.z.toFixed(2), by: F.by, t: +F.t.toFixed(1) }; }
    return { ph: st.ph, tl: +st.tl.toFixed(1), sc: st.sc, ro: st.ro, bp, wn: st.wn, g: st.g, fl };
  }
  applySnap(s) {
    const st = this.st;
    st.ph = s.ph; st.tl = +s.tl || 0; st.sc = s.sc || [0, 0]; st.ro = s.ro || {}; st.bp = s.bp || {}; st.wn = s.wn || ''; st.g = s.g;
    if (s.fl?.r && s.fl?.b) st.fl = s.fl;
    this.joining = false;
  }

  // ---- Paintballs ----
  // f: [ox, oy, oz, dx, dy, dz] (world)
  launch(f, tm, by, mine) {
    if (!f || f.length < 6 || this.flying.length > this.w.BALLS - 2) return;
    const p = new THREE.Vector3(+f[0], +f[1], +f[2]), v = new THREE.Vector3(+f[3], +f[4], +f[5]).normalize().multiplyScalar(BALL_SPEED);
    this.flying.push({ p, v, t: 0, tm, by: String(by || ''), mine });
    if (!mine) this.h.sound.beep?.(260 + Math.random() * 40, 0.04, 0.03, 'square');
  }
  fire(o, d, tm, by) {
    const f = [+o.x.toFixed(3), +o.y.toFixed(3), +o.z.toFixed(3), +d.x.toFixed(4), +d.y.toFixed(4), +d.z.toFixed(4)];
    this.launch(f, tm, by, true);
    this.h.send?.({ t: 'pb', sh: f, tm, by });
  }
  // Where everyone is (world): heads.
  people(others) {
    const out = [];
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (r.bot) { const b = this.bots.get(id); if (b) out.push({ id, r, head: this.w.W(b.pos.x, 1.08, b.pos.z), bot: true }); continue; }
      if (id === this.myId) { if (this.lastHead) out.push({ id, r, head: this.lastHead.clone(), bot: false, me: true }); continue; }
      const o = others.find((q) => q.id === id);
      if (o) out.push({ id, r, head: o.head.clone(), bot: false });
    }
    return out;
  }
  flyBalls(dt, others) {
    const { colliders, balls, addSplat } = this.w;
    const people = this.people(others);
    const keep = [];
    const prev = new THREE.Vector3(), feet = new THREE.Vector3();
    for (const b of this.flying) {
      prev.copy(b.p);
      b.v.y -= BALL_GRAV * dt; b.p.addScaledVector(b.v, dt); b.t += dt;
      // a person?
      let hitP = null;
      for (const pp of people) {
        if (pp.r.tm === b.tm || pp.id === b.by) continue;
        feet.copy(pp.head); feet.y -= 0.95;
        const neck = pp.head.clone(); neck.y -= 0.22;
        if (segPointDist(prev, b.p, pp.head) < HEAD_R || (() => { // body: closest approach of the ball's path to the body line
          for (let k = 0; k <= 4; k++) { const q = neck.clone().lerp(feet, k / 4); if (segPointDist(prev, b.p, q) < BODY_R) return true; }
          return false;
        })()) { hitP = pp; break; }
      }
      if (hitP) {
        this.burst(b.p, b.tm);
        const meHit = hitP.me, botHit = hitP.bot && this.isLeader;
        if (meHit && this.me && this.me.dn <= 0 && this.mySafeT <= 0 && this.st.ph === 'play' && performance.now() - this.hitAskAt > 400) { this.hitAskAt = performance.now(); this.mySafeT = 0.6; this.ask({ q: 'hit', v: this.myId, by: b.by }); }
        if (botHit) this.handle({ q: 'hit', v: hitP.id, by: b.by, w: this.myId });
        if (b.mine && !hitP.me) { this.h.sound.beep?.(1400, 0.06, 0.1); this.h.pulse?.(1, 0.4, 60); }
        continue;
      }
      const hit = firstHit(prev, b.p, colliders);
      if (hit) {
        const at = prev.clone().lerp(b.p, hit.t);
        addSplat(at, new THREE.Vector3(...hit.n), TEAM_COLOR[b.tm]);
        if (b.mine || at.distanceTo(this.lastHead || at) < 12) this.h.sound.beep?.(120 + Math.random() * 60, 0.05, 0.05, 'triangle');
        continue;
      }
      if (b.t < BALL_LIFE) keep.push(b);
    }
    this.flying = keep;
    // draw them
    const m = new THREE.Matrix4(), c = new THREE.Color();
    balls.count = keep.length;
    keep.forEach((b, i) => { balls.setMatrixAt(i, m.makeTranslation(b.p.x, b.p.y, b.p.z)); balls.setColorAt(i, c.setHex(TEAM_COLOR[b.tm])); });
    balls.instanceMatrix.needsUpdate = true; if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
  }
  // A paint burst where someone got hit: splats on the ground around them.
  burst(p, tm) {
    const floor = this.w.O.y + 0.001;
    for (let k = 0; k < 3; k++) this.w.addSplat(new THREE.Vector3(p.x + (Math.random() - 0.5) * 0.9, floor, p.z + (Math.random() - 0.5) * 0.9), new THREE.Vector3(0, 1, 0), TEAM_COLOR[tm], 0.5);
  }

  // ---- Every frame ----
  // s: { dt, t, head (world), hands: [{ pos, quat, trigger } | null] } -> wrist lines
  update(s) {
    if (!this.active) return null;
    const st = this.st, w = this.w;
    this.lastHead = s.head.clone();
    const lh = s.head.clone().sub(w.O);
    const others = this.h.players?.() || [];
    if (this.joining && performance.now() - this.enterAt > 2000) this.joining = false;
    const leading = this.isLeader;
    if (leading && !this.joining) this.lead(s, others);
    // Someone with a smaller id just came in: they lead now. Keep sending the
    // round to them for a moment so they carry on with it (not a new round).
    if (this.wasLeading && !leading) this.handoffT = 2;
    this.wasLeading = leading && !this.joining;
    if (!leading && this.handoffT > 0) { this.handoffT -= s.dt; this.sendT -= s.dt; if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: 'pb', s: this.snap(), w: this.myId }); } }
    this.mySafeT -= s.dt;

    const me = this.me;
    if (!me) { this.joinT = (this.joinT || 0) - s.dt; if (this.joinT <= 0) { this.joinT = 1; this.ask({ q: 'join' }); } }
    if (me && me.tm !== this.myTeam) { const first = !this.myTeam; this.myTeam = me.tm; this.gun.setTeam(me.tm); if (!first || st.ph === 'warm') this.goHome(); this.h.hud.announce([`YOU ARE ${TEAM_NAME[me.tm]}`, 'Your fort has the ' + TEAM_NAME[me.tm] + ' flags'], 3, TEAM_CSS[me.tm]); }
    // Hit (the leader said so)? Back to the fort.
    const down = me && me.dn > 0;
    if (down && !this.wasDown) {
      this.goHome(); this.h.splatFx?.(TEAM_COLOR[other(me.tm)]);
      this.h.hud.announce(['SPLAT! YOU GOT HIT', 'Back to your fort · 2 seconds safe'], 2, TEAM_CSS[other(me.tm)]);
    }
    this.wasDown = down;

    // Phases.
    if (st.ph !== this.lastPhase) {
      const was = this.lastPhase; this.lastPhase = st.ph; this.prevFl = null;
      if (st.ph === 'warm' && was) { this.paid = false; this.goHome(); this.w.clearSplats(); this.h.hud.announce(['NEXT ROUND IN 10 s'], 3, '#ffe070'); }
      if (st.ph === 'play') {
        this.paid = false; this.goHome(); this.w.clearSplats();
        this.h.sound.gong?.(0.5);
        this.h.hud.announce(['GO! CAPTURE THE FLAG', `You are ${TEAM_NAME[me?.tm || 'r']} · 5 minutes · first to ${CAPS_TO_WIN}`, "Splat a flag carrier to make them drop it"], 4, TEAM_CSS[me?.tm || 'r']);
      }
      if (st.ph === 'end' && was === 'play') {
        const win = st.wn && me && st.wn === me.tm;
        this.h.hud.announce([st.wn ? `${TEAM_NAME[st.wn]} WINS!` : 'A DRAW!', `RED ${st.sc[0]} - ${st.sc[1]} BLUE`, me ? `You hit ${me.k || 0}` : ''], 6, st.wn ? TEAM_CSS[st.wn] : '#ffffff');
        if (!this.paid && me) {
          this.paid = true;
          this.h.earn?.(win ? WIN_COINS + PLAY_COINS : PLAY_COINS, win ? 'Your team won Paintball' : 'Played Paintball');
          if (win) this.h.onEvent?.('win');
        }
      }
    }

    // The gun (right hand; the left hand if there's no right).
    const hand = s.hands[1] || s.hands[0];
    const canFire = !!me && st.ph !== 'end' && !down;
    const shot = this.gun.update(s.dt, hand, s.head, canFire);
    if (shot && me) { this.fire(shot.o, shot.d, me.tm, this.myId); this.h.sound.beep?.(300, 0.05, 0.06, 'square'); this.h.pulse?.(s.hands[1] ? 1 : 0, 0.25, 30); }

    this.flagNews(me);
    this.syncBots(s.dt);
    this.drawFlags(s, others);
    w.tick?.(s.t);
    this.flyBalls(s.dt, others);
    this.drawMarkers(s, others);
    this.drawSigns();

    // EXIT doors.
    for (const tm of TEAMS) { const e = exitDoor(tm); if (Math.hypot(lh.x - e.x, lh.z - e.z) < EXIT_R) { this.h.goHub(); return null; } }

    const tl = Math.max(0, Math.ceil(st.tl)), clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
    const line1 = st.ph === 'warm' ? `CAPTURE THE FLAG · starts in ${clock}` : st.ph === 'play' ? `FLAGS RED ${st.sc[0]} - ${st.sc[1]} BLUE · ${clock}` : st.wn ? `${TEAM_NAME[st.wn]} WINS` : 'DRAW';
    const carrying = TEAMS.some((tm) => st.fl[tm].s === 'c' && st.fl[tm].by === this.myId);
    const line2 = !me ? 'Joining...' : carrying ? 'YOU HAVE THE FLAG! Take it home' : `${TEAM_NAME[me.tm]} · your hits: ${me.k || 0}${this.gun.scoped ? ' · SCOPE' : ''}`;
    return [line1, line2, me ? TEAM_CSS[me.tm] : '#ffffff'];
  }

  // Tell everyone what just happened to the flags (works the same for the leader and the others).
  flagNews(me) {
    const st = this.st, prev = this.prevFl, myTm = me?.tm;
    this.prevFl = { sc: [...st.sc], r: { ...st.fl.r }, b: { ...st.fl.b } };
    if (!prev || st.ph !== 'play') return;
    const nm = (id) => (id === this.myId ? 'YOU' : this.st.ro[id]?.bot ? `${TEAM_NAME[this.st.ro[id].tm]} AI` : `A ${TEAM_NAME[this.st.ro[id]?.tm] || ''} PLAYER`);
    for (const tm of TEAMS) {
      const a = prev[tm], b = st.fl[tm], flag = `${TEAM_NAME[tm]} FLAG`, col = TEAM_CSS[other(tm)];
      const capped = st.sc[0] + st.sc[1] > prev.sc[0] + prev.sc[1] && a.s === 'c' && b.s === 'h';
      if (capped) {
        const mine = myTm === other(tm);
        this.h.hud.announce([`${TEAM_NAME[other(tm)]} CAPTURED THE ${flag}!`, `RED ${st.sc[0]} - ${st.sc[1]} BLUE`, a.by === this.myId ? '+2 coins' : ''], 4, col);
        this.h.sound.gong?.(0.4); if (mine) this.h.pulse?.(1, 0.6, 200);
        if (a.by === this.myId) this.h.earn?.(2, 'Captured a flag');
        continue;
      }
      if (a.s !== 'c' && b.s === 'c') {
        if (b.by === this.myId) { this.h.hud.announce([`YOU HAVE THE ${flag}!`, 'Run it back to YOUR flag', '(your flag must be at home)'], 3, col); this.h.sound.chime?.(); this.h.pulse?.(1, 0.6, 150); }
        else if (myTm === tm) this.h.hud.announce(['THEY TOOK YOUR FLAG!', 'Splat the carrier to drop it'], 3, col);
        else this.h.hud.announce([`${nm(b.by)} GRABBED THE ${flag}`, 'Cover them!'], 2.5, col);
      } else if (a.s === 'c' && b.s === 'd') this.h.hud.announce([`${flag} DROPPED`, myTm === tm ? 'Touch it to send it home!' : 'Grab it again!'], 2.5, TEAM_CSS[tm]);
      else if (a.s === 'd' && b.s === 'h') this.h.hud.announce([`${flag} RETURNED`], 2, TEAM_CSS[tm]);
    }
  }
  // Put each flag where it is: on its stand, on the ground, or carried over someone's head.
  drawFlags(s, others) {
    const O = this.w.O;
    for (const tm of TEAMS) {
      const F = this.st.fl[tm], f = this.w.flags?.[tm];
      if (!f) continue;
      let x = F.x, z = F.z, y = 0, sc = 1;
      if (F.s === 'c') {
        sc = 0.55;
        const b = this.bots.get(F.by);
        if (F.by === this.myId && this.lastHead) { x = this.lastHead.x - O.x; z = this.lastHead.z - O.z; y = this.lastHead.y - O.y + 0.15; }
        else if (b) { x = b.shown.x - O.x; z = b.shown.z - O.z; y = 1.2; }
        else { const o = others.find((q) => q.id === F.by); if (o) { x = o.head.x - O.x; z = o.head.z - O.z; y = o.head.y - O.y + 0.15; } }
      }
      f.g.position.set(x, y, z); f.g.scale.setScalar(sc);
      f.g.rotation.y = F.s === 'h' ? (tm === 'r' ? Math.PI / 2 : -Math.PI / 2) : s.t * 0.7;
    }
  }

  // ---- The leader ----
  lead(s, others) {
    const st = this.st;
    const ids = [this.myId, ...others.map((p) => p.id)];
    const humansNow = Object.keys(st.ro).filter((k) => !st.ro[k].bot);
    if (ids.some((id) => !st.ro[id]) || humansNow.some((id) => !ids.includes(id))) st.ro = fillRoster(Object.fromEntries(Object.entries(st.ro).filter(([k, o]) => o.bot || ids.includes(k))), ids);
    for (const r of Object.values(st.ro)) if (r.dn > 0) r.dn = Math.max(0, r.dn - s.dt);
    st.tl -= s.dt;
    if (st.tl <= 0) {
      if (st.ph === 'warm') { st.ph = 'play'; st.tl = PLAY_TIME; st.sc = [0, 0]; st.wn = ''; st.fl = freshFlags(); for (const r of Object.values(st.ro)) { r.k = 0; r.dn = 0; } this.placeBots(); }
      else if (st.ph === 'play') { st.ph = 'end'; st.tl = END_TIME; st.wn = winner(st.sc); }
      else { st.ph = 'warm'; st.tl = WARM_TIME; st.fl = freshFlags(); this.placeBots(); }
    }
    // Capture the flag (build 80): who's touching which flag; first to CAPS_TO_WIN ends it.
    if (st.ph === 'play') {
      const O = this.w.O;
      const ppl = this.people(others).map((p) => ({ id: p.id, tm: p.r.tm, dn: p.r.dn, x: p.head.x - O.x, z: p.head.z - O.z }));
      stepFlags(st.fl, st.sc, ppl, s.dt);
      if (st.sc[0] >= CAPS_TO_WIN || st.sc[1] >= CAPS_TO_WIN) { st.ph = 'end'; st.tl = END_TIME; st.wn = winner(st.sc); }
    }
    this.brains(s.dt, others);
    this.sendT -= s.dt;
    if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: 'pb', s: this.snap(), w: this.myId }); }
  }
  placeBots() {
    const k = { r: 0, b: 0 };
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (!r.bot) continue;
      const b = this.bots.get(id) || this.addBot(id, r);
      b.pos.copy(spawnFor(r.tm, 6 + k[r.tm]++)); b.goal = null; b.think = 0.5 + Math.random();
    }
  }
  botHome(id, b) { const r = this.st.ro[id]; b.pos.copy(spawnFor(r.tm, 6 + Math.floor(Math.random() * 6))); b.goal = null; b.think = SAFE_TIME; b.shootT = SAFE_TIME + 0.5; }
  addBot(id, r) {
    const b = { pos: spawnFor(r?.tm || 'r', 6), yaw: 0, goal: null, think: 1, shootT: 1.5, mv: false, model: null, gun: null, shown: new THREE.Vector3(), look: '', aimAt: null, see: 0 };
    this.bots.set(id, b);
    return b;
  }
  // AI: move between bits of cover in the middle; when an enemy is in sight, stop and shoot.
  brains(dt, others) {
    const st = this.st, people = this.people(others), boxes = this.w.colliders;
    for (const [id, r] of Object.entries(st.ro)) {
      if (!r.bot) continue;
      const b = this.bots.get(id) || this.addBot(id, r);
      b.think -= dt; b.shootT -= dt; b.see -= dt;
      const head = this.w.W(b.pos.x, 1.08, b.pos.z);
      // look for someone to shoot (a few times a second)
      if (b.see <= 0) {
        b.see = 0.25; b.aimAt = null;
        if (st.ph === 'play' && r.dn <= 0) {
          let best = null, bd = BOT_SIGHT;
          for (const pp of people) {
            if (pp.r.tm === r.tm || pp.r.dn > 0) continue;
            const d = pp.head.distanceTo(head);
            if (d < bd && lineClear(head, pp.head.clone().setY(pp.head.y - 0.15), boxes)) { bd = d; best = pp; }
          }
          b.aimAt = best?.id || null;
        }
      }
      const target = b.aimAt ? people.find((p) => p.id === b.aimAt) : null;
      // Capture the flag (build 80): where does this bot want to be?
      const fg = st.ph === 'play' ? this.flagGoal(id, r) : null;
      b.runGun = !!fg?.run;
      if (fg) { b.goal = fg.p; b.think = Math.max(b.think, 0.3); }
      if (target) {
        const to = target.head.clone().sub(head);
        b.yaw = Math.atan2(to.x, to.z);
        if (b.shootT <= 0) {
          b.shootT = 0.7 + Math.random() * 0.8;
          // aim at the chest, a little off; lead a little for the drop
          const aim = target.head.clone(); aim.y -= target.bot ? 0.3 : 0.1;
          const dist = aim.distanceTo(head);
          aim.y += 0.5 * BALL_GRAV * (dist / BALL_SPEED) ** 2;
          const d = aim.sub(head).normalize();
          d.x += (Math.random() - 0.5) * 2 * BOT_AIM_ERR; d.y += (Math.random() - 0.5) * 2 * BOT_AIM_ERR * 0.6; d.z += (Math.random() - 0.5) * 2 * BOT_AIM_ERR;
          d.normalize();
          const o = head.clone().addScaledVector(d, 0.6); o.y -= 0.2;
          this.fire(o, d, r.tm, id);
        }
        if (!b.runGun) {
          b.mv = false;
          if (Math.random() < 0.5 * dt) b.think = 0;   // sometimes move on even while shooting
          if (b.think > 0) continue;
        }
      }
      // walking
      if (!fg && (!b.goal || b.think <= 0 || Math.hypot(b.goal.x - b.pos.x, b.goal.z - b.pos.z) < 0.4)) {
        if (st.ph === 'play' && (b.think <= 0 || !b.goal)) b.goal = this.pickCover(r.tm);
        else if (st.ph !== 'play') b.goal = null;
        b.think = 4 + Math.random() * 6;
        if (b.goal && Math.hypot(b.goal.x - b.pos.x, b.goal.z - b.pos.z) < 0.4) b.goal = null;
      }
      if (b.goal && st.ph === 'play') {
        const np = Math.hypot(b.goal.x - b.pos.x, b.goal.z - b.pos.z) < 1.5 ? b.goal.clone().setY(0) : nextPoint(this.nav, b.pos, b.goal);
        const nx = stepToward(b.pos, np, BOT_SPEED, dt);
        if (!target) b.yaw = Math.atan2(nx.x - b.pos.x, nx.z - b.pos.z) || b.yaw;
        b.mv = nx.distanceTo(b.pos) > 1e-3; b.pos.copy(nx);
      } else b.mv = false;
    }
  }
  // A bot's flag job: carry it home, chase the thief, return a dropped flag, or go
  // for the enemy flag (the first bot of each team mostly guards instead).
  flagGoal(id, r) {
    const st = this.st, mine = st.fl[r.tm], theirs = st.fl[other(r.tm)];
    const P = (x, z, run = true) => ({ p: new THREE.Vector3(x, 0, z), run });
    if (theirs.s === 'c' && theirs.by === id) { const [hx, hz] = flagHome(r.tm); return P(hx, hz); }
    if (mine.s === 'c' || mine.s === 'd') return P(mine.x, mine.z);
    const team = Object.keys(st.ro).filter((k) => st.ro[k].bot && st.ro[k].tm === r.tm).sort();
    if (team.length > 1 && team[0] === id) return null;   // the guard: normal cover-to-cover play on our half
    if (theirs.s === 'c') return null;                    // a team-mate has it: fight in the middle
    return P(theirs.x, theirs.z);
  }
  pickCover(tm) {
    const s = baseSign(tm);
    // mostly your own half and the middle, sometimes push forward
    const push = Math.random() < 0.3;
    const ok = this.cover.filter(([, z]) => (push ? z * s > -14 && z * s < 6 : z * s > -3 && z * s < 18));
    const c = ok[Math.floor(Math.random() * ok.length)] || this.cover[0];
    return new THREE.Vector3(c[0], 0, c[1]);
  }

  // Bots: the leader moves them; everyone else follows the snapshot.
  syncBots(dt) {
    const st = this.st;
    if (!this.isLeader) {
      for (const [id, p] of Object.entries(st.bp || {})) {
        if (!st.ro[id]) continue;
        const b = this.bots.get(id) || this.addBot(id, st.ro[id]);
        b.pos.set(+p[0], 0, +p[1]); b.yaw = +p[2] || 0; b.mv = !!p[3];
      }
    }
    for (const [id, b] of this.bots) {
      const r = st.ro[id];
      if (!r || !r.bot || (!this.isLeader && !st.bp?.[id])) { b.model?.removeFrom(this.h.scene); this.bots.delete(id); continue; }
      if (b.look !== r.tm) {
        b.model?.removeFrom(this.h.scene);
        b.model = this.h.makeSurvivor?.(SURV_COLOR[r.tm]);
        if (b.model) {
          b.model.addTo(this.h.scene);
          b.gun = makeMarkerModel(TEAM_COLOR[r.tm]); b.gun.scale.setScalar(1.6);
          b.gun.rotation.y = Math.PI; b.gun.position.set(0.18, 0.62, 0.3);
          b.model.root?.add(b.gun);
        }
        b.look = r.tm; b.shown.copy(this.w.W(b.pos.x, 0, b.pos.z));
      }
      if (!b.model) continue;
      const target = this.w.W(b.pos.x, 0, b.pos.z);
      if (b.shown.distanceTo(target) > 4) b.shown.copy(target);
      b.shown.lerp(target, 1 - Math.exp(-dt * 12));
      b.model.update(dt, b.shown, new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)), b.mv ? BOT_SPEED : 0);
      // blink while safe after a hit
      const safe = r.dn > 0;
      if (b.model.root) b.model.root.visible = !safe || Math.floor(performance.now() / 120) % 2 === 0;
    }
  }

  // A team-coloured diamond over everyone else.
  drawMarkers(s, others) {
    const seen = new Set();
    for (const [id, r] of Object.entries(this.st.ro)) {
      let p = null;
      if (r.bot) { const b = this.bots.get(id); if (b?.model) p = b.shown.clone().setY(b.shown.y + 1.55); }
      else if (id !== this.myId) { const o = others.find((q) => q.id === id); if (o) p = o.head.clone().setY(o.head.y + 0.55); }
      if (!p) continue;
      seen.add(id);
      let m = this.markers.get(id);
      if (!m || m.key !== r.tm) {
        if (m) this.h.scene.remove(m);
        m = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), new THREE.MeshBasicMaterial({ color: TEAM_COLOR[r.tm], fog: false }));
        m.scale.y = 1.5; m.key = r.tm; this.h.scene.add(m); this.markers.set(id, m);
      }
      m.position.copy(p); m.rotation.y = s.t * 2;
    }
    for (const [id, m] of this.markers) if (!seen.has(id)) { this.h.scene.remove(m); this.markers.delete(id); }
  }
  drawSigns() {
    const st = this.st, tl = Math.max(0, Math.ceil(st.tl));
    const key = `${st.ph}|${tl}|${st.sc}|${st.wn}`;
    if (key === this.signKey) return;
    this.signKey = key;
    const clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
    for (const sg of this.w.signs) {
      const g = sg.ctx, Wd = sg.c.width, Hd = sg.c.height;
      g.fillStyle = '#14110c'; g.fillRect(0, 0, Wd, Hd);
      g.strokeStyle = '#c8a040'; g.lineWidth = 8; g.strokeRect(4, 4, Wd - 8, Hd - 8);
      g.textAlign = 'center';
      g.font = 'bold 34px sans-serif'; g.fillStyle = '#ffe070'; g.fillText(`CAPTURE THE FLAG · FIRST TO ${CAPS_TO_WIN}`, Wd / 2, 42);
      g.font = 'bold 70px sans-serif';
      if (st.ph === 'warm') { g.fillStyle = '#ffffff'; g.fillText(`STARTS IN ${clock}`, Wd / 2, 125); }
      else {
        g.fillStyle = TEAM_CSS.r; g.fillText(String(st.sc[0]), Wd * 0.17, 128);
        g.fillStyle = TEAM_CSS.b; g.fillText(String(st.sc[1]), Wd * 0.83, 128);
        g.fillStyle = '#ffffff'; g.font = 'bold 50px sans-serif';
        g.fillText(st.ph === 'play' ? clock : st.wn ? `${TEAM_NAME[st.wn]} WINS` : 'DRAW', Wd / 2, 122);
        g.font = 'bold 22px sans-serif'; g.fillStyle = TEAM_CSS.r; g.fillText('RED', Wd * 0.17, 160); g.fillStyle = TEAM_CSS.b; g.fillText('BLUE', Wd * 0.83, 160);
      }
      sg.tex.needsUpdate = true;
    }
  }
}
