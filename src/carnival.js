// HUSH: ESCAPE THE CARNIVAL (build 69). An abandoned carnival at night:
// striped tents, game stalls, a creaky carousel, a ferris wheel turning
// slowly behind the fence. You're locked in. Find the golden TICKETS lying
// around (8 open the EXIT gate), then get out through the gate.
//
// THE CLOWN lives in the big top. It's an AI clown, unless a player steps on
// the purple CLOWN pad by the start before the round begins. If the clown
// touches you, you're LOCKED IN A CAGE. A friend pulls the lever next to the
// cage to let everyone in it out.
//
// Survivors win if anyone escapes through the gate. The clown wins if
// everyone gets caged (or time runs out before anyone escapes).
//
// Flow: WARMUP (15 s, step on the pad to be the clown) -> PLAY (4 min) ->
// END (8 s) -> warmup again. AI fills up to 4 survivors.
//
// Multiplayer: the player with the smallest id LEADS (runs the AI, the
// tickets, the cages, the clock) and sends it 10 times a second. Everyone
// else asks: join, be the clown, pick up a ticket, I was caught, pull a
// lever, I got out.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { buildNav, nextPoint, stepToward } from './mvm.js';
import { makeSurvivor } from './creatures.js';
import { makeArch } from './portalarch.js';

export const CARN_ORIGIN = new THREE.Vector3(-800, 0, 0);
export const X0 = -30, X1 = 30, Z0 = -60, Z1 = 60;   // 60 x 120 m (build 70: twice as big)
export const CARN_NAV = { x0: X0, z0: Z0, nx: X1 - X0, nz: Z1 - Z0 };   // the AI's 1 m walking grid
export const FENCE_H = 3.4;
export const WARM_TIME = 15, PLAY_TIME = 360, END_TIME = 8;
export const MIN_SURV = 4;
export const NEED = 10;                        // tickets to open the gate
export const GATE_TIME = 60;                   // once it opens, the round ends in a minute
export const PICK_R = 0.65, CATCH_R = 1.0, LEVER_R = 0.45;
export const BOT_SPEED = { s: 2.7, c: 3.3, lunge: 4.3 };
export const WIN_COINS = 10, PLAY_COINS = 3;
export const GATE = { x0: -2, x1: 2, z: Z0 };  // the exit gate in the near fence
export const OUT_AREA = { x0: -6, x1: 6, z0: Z0 - 8, z1: Z0 };
export const START = new THREE.Vector3(0, 0, -54);
export const CLOWN_HOME = new THREE.Vector3(0, 0, 53);
export const PAD = new THREE.Vector3(9, 0, -55), PAD_R = 0.9;
// Build 71: the carnival is an ESCAPE THE MONSTERS mode, so the clown is always the AI
// (the pad is hidden). Set true to let a player stand on the pad and be the clown again.
export const HUMAN_CLOWN = false;
// Build 74: a BACK TO HUB portal inside the fence, left of the gate (works any time).
export const HUB_ARCH = { x: -8, z: Z0 };
export const BIGTOP = { x0: -8, x1: 8, z0: 46, z1: Z1, door: 1.8 };
// Cages along the left side; each lever is just outside, toward the middle.
export const CAGES = [-14, -9, -4].map((z) => ({ x: -12, z, lever: new THREE.Vector3(-10.2, 1.0, z + 0.7) }));
export const CAGE_HALF = 1.1, CAGE_H = 2.3;
const D2 = ([x, z]) => [x * 2, z * 2];
// Stalls and stuff: [x0, z0, x1, z1, height, kind]. The first lot is the old map, spread twice as far apart.
const spread = ([x0, z0, x1, z1, h, k]) => { const cx = x0 + x1, cz = z0 + z1, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2; return [cx - hx, cz - hz, cx + hx, cz + hz, h, k]; };
const tent = (x, z) => [x - 2, z - 2, x + 2, z + 2, 2.6, 'tent'];
export const STUFF = [
  ...[
    [9, -15, 12, -13, 2.4, 'stall'], [9, 1, 12, 3, 2.4, 'stall'], [-9.5, 11, -6.5, 13, 2.4, 'stall'], [6.5, 11, 9.5, 13, 2.4, 'stall'],
    [-6, -21, -4.4, -19.4, 2.4, 'booth'], [4.6, -8.4, 5.8, -7.6, 1.3, 'cart'],
    [-3, -14, -1.8, -13.4, 0.6, 'hay'], [2, -11, 3.2, -10.4, 0.6, 'hay'], [-8, -3, -7.4, -1.8, 0.6, 'hay'], [8, -4, 9.2, -3.4, 0.6, 'hay'], [-2, 9, -0.8, 9.6, 0.6, 'hay'], [3, 17, 4.2, 17.6, 0.6, 'hay'],
    [11, 23.6, 11.8, 24.4, 5, 'tower'], [-13.6, -20, -12.8, -19.2, 0.9, 'bin'], [13, -20, 13.8, -19.2, 0.9, 'bin'], [-13.6, 20, -12.8, 20.8, 0.9, 'bin'],
  ].map(spread),
  tent(-18, -32), tent(20, -40), tent(-22, 22), tent(22, 12), tent(-10, 34), tent(14, 38), tent(-20, -50), tent(6, -42),
  [-16, -24, -13, -22, 2.4, 'stall'], [14, -24, 17, -22, 2.4, 'stall'], [-4, 22, -1, 24, 2.4, 'stall'], [22, 4, 25, 6, 2.4, 'stall'],
  [-26, 8, -24.8, 8.6, 0.6, 'hay'], [10, -30, 11.2, -29.4, 0.6, 'hay'], [-6, -46, -4.8, -45.4, 0.6, 'hay'], [18, 22, 19.2, 22.6, 0.6, 'hay'],
];
// Dead trees (a solid trunk): [x, z, height]
export const TREES = [[-27, -54], [27, -52], [-27, -20], [28, -24], [-28, 12], [27, 2], [-26, 34], [27, 40], [-14, 46], [14, 54], [-8, -36], [12, -6], [-20, -6], [18, -14], [-14, 10], [9, 22], [24, 56], [-24, 56], [2, -20], [-2, 32]].map(([x, z], i) => [x, z, 4.5 + (i % 4) * 0.8]);
export const TREE_R = 0.35;
// Bodies on the ground (just scenery, the clown's earlier victims): [x, z, yaw, head off?]
export const BODIES = [[-6, -24, 0.4, 0], [16, -50, 2.1, 1], [-24, -12, 4.0, 0], [8, 4, 1.2, 1], [-12, 18, 5.3, 0], [22, 26, 0.9, 1], [-18, 40, 3.3, 0], [4, 36, 2.6, 0], [-2, -38, 5.8, 1], [20, -4, 3.9, 0]];
// Build 75: pine groves, like a forest growing through the carnival. Seeded, so every
// player gets the same trees. [x, z, height]
export const PINE_R = 0.3;
const avoidPine = (x, z) =>
  (Math.abs(x) < 9 && z < Z0 + 12)                        // the start, the gate and the hub portal
  || (Math.abs(x - PAD.x) < 2.5 && Math.abs(z - PAD.z) < 2.5)
  || (Math.abs(x) < 5 && z > BIGTOP.z0 - 6 && z < BIGTOP.z0 + 1)   // in front of the big top door
  || (z > BIGTOP.z0 - 2 && Math.abs(x) < BIGTOP.x1 + 2)          // the big top itself
  || (x > -16 && x < -8 && z > -18 && z < 0)               // the cages and their levers
  || Math.hypot(x, z) < 6;                                 // the carousel
export const PINES = (() => {
  let seed = 75;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const out = [];
  const free = (x, z) => x > X0 + 1.5 && x < X1 - 1.5 && z > Z0 + 1.5 && z < Z1 - 1.5 && !avoidPine(x, z)
    && !STUFF.some(([x0, z0, x1, z1]) => x > x0 - 2 && x < x1 + 2 && z > z0 - 2 && z < z1 + 2)
    && !TREES.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 2.6)
    && !BODIES.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2)
    && !out.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2.6);
  const groves = [[-22, -42], [22, -32], [-22, -10], [24, -4], [-20, 28], [22, 28], [-4, -28], [10, 16], [-12, 44], [20, 50], [-26, 50], [4, -50]];
  for (const [gx, gz] of groves) for (let k = 0, n = 0; k < 60 && n < 9; k++) {
    const a = rnd() * 6.283, r = 1 + rnd() * 6, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
    if (free(x, z)) { out.push([+x.toFixed(2), +z.toFixed(2), +(5 + rnd() * 4).toFixed(2)]); n++; }
  }
  for (let k = 0; k < 400 && out.length < 140; k++) {   // single trees dotted about, thicker near the fence
    const edge = rnd() < 0.6, x = edge ? (rnd() < 0.5 ? X0 + 2 + rnd() * 5 : X1 - 2 - rnd() * 5) : X0 + 2 + rnd() * (X1 - X0 - 4), z = Z0 + 2 + rnd() * (Z1 - Z0 - 4);
    if (free(x, z)) out.push([+x.toFixed(2), +z.toFixed(2), +(5 + rnd() * 4).toFixed(2)]);
  }
  return out;
})();
// Anything solid on the ground (for placing things and for the tests).
export const blocked = (x, z, pad = 0.4) => STUFF.some(([x0, z0, x1, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad)
  || Math.hypot(x, z) < 3.0 + pad
  || CAGES.some((c) => Math.abs(x - c.x) < CAGE_HALF + pad && Math.abs(z - c.z) < CAGE_HALF + pad)
  || TREES.some(([tx, tz]) => Math.abs(x - tx) < TREE_R + pad && Math.abs(z - tz) < TREE_R + pad)
  || PINES.some(([tx, tz]) => Math.abs(x - tx) < PINE_R + pad && Math.abs(z - tz) < PINE_R + pad)
  || (x > BIGTOP.x0 - pad && x < BIGTOP.x1 + pad && z > BIGTOP.z0 - pad && Math.abs(x) > BIGTOP.door - pad && z < BIGTOP.z0 + 0.3 + pad);
// Build 75: tickets are HIDDEN. Every stall, tent, hay bale, bin, dead tree and pine gives a
// tucked-away spot on the ground behind it; each round only TICKET_SHOW of them get a ticket,
// picked at random. [x, z, y]
export const TICKET_SHOW = 20;
export const HIDE_SPOTS = (() => {
  const out = [], near = (x, z) => out.some(([a, b]) => Math.hypot(a - x, b - z) < 2.5);
  const tryAt = (x, z, y = 0.08) => {
    if (x < X0 + 1 || x > X1 - 1 || z < Z0 + 1 || z > Z1 - 1 || blocked(x, z, 0.5) || near(x, z)) return false;
    if (Math.abs(x) < 6 && z < Z0 + 8) return false;       // not right at the start
    // the AI walks a 1 m grid (a cell is open if nothing is within 0.8 m): keep spots next to an open cell
    let ok = false;
    for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) for (let j = Math.floor(z) - 1; j <= Math.floor(z) + 1; j++) if (Math.hypot(i + 0.5 - x, j + 0.5 - z) < 1.1 && !blocked(i + 0.5, j + 0.5, 0.8)) ok = true;
    if (!ok) return false;
    out.push([+x.toFixed(2), +z.toFixed(2), y]); return true;
  };
  STUFF.forEach(([x0, z0, x1, z1], i) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = 0.9;
    const sides = [[cx, z1 + g], [cx, z0 - g], [x1 + g, cz], [x0 - g, cz], [x1 + g, z1 + g], [x0 - g, z0 - g]];
    for (let k = 0; k < sides.length; k++) { const [x, z] = sides[(k + i) % sides.length]; if (tryAt(x, z)) break; }
  });
  [...TREES, ...PINES.filter((_, i) => i % 3 === 0)].forEach(([x, z], i) => {
    for (let k = 0; k < 4; k++) { const a = i + k * 1.57; if (tryAt(x + Math.cos(a) * 1.0, z + Math.sin(a) * 1.0)) break; }
  });
  BODIES.forEach(([x, z, yaw]) => tryAt(x - Math.cos(yaw) * 1.1, z - Math.sin(yaw) * 1.1));
  return out;
})();
// Which spots get a ticket this round: `show` of them, at random. 1 = there's a ticket.
export const TICKET_SPOTS = HIDE_SPOTS;
export function pickHidden(n, show, rnd = Math.random) {
  const idx = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const on = new Array(n).fill(0); for (const i of idx.slice(0, Math.min(show, n))) on[i] = 1;
  return on;
}


// ---- Pure helpers (unit-tested) --------------------------------------------------
// Who's who. Humans keep their role; at most one human clown (else an AI one);
// AI survivors fill up to MIN_SURV survivors.
export function fillRoster(old, players) {
  const ro = {};
  for (const id of players) { const o = old[id]; ro[id] = o && !o.bot ? { ...o } : { rl: 's', st: 'free', cg: -1, t: 0, bot: false }; }
  const humanClowns = players.filter((id) => ro[id].rl === 'c');
  for (const id of humanClowns.slice(1)) ro[id].rl = 's';
  if (!humanClowns.length) {
    const oldBot = Object.entries(old).find(([, o]) => o.bot && o.rl === 'c');
    if (oldBot) ro[oldBot[0]] = { ...oldBot[1] }; else ro['ai-clown'] = { rl: 'c', st: 'free', cg: -1, t: 0, bot: true };
  }
  let want = Math.max(0, MIN_SURV - players.filter((id) => ro[id].rl === 's').length);
  for (const [id, o] of Object.entries(old)) if (o.bot && o.rl === 's' && want > 0) { ro[id] = { ...o }; want--; }
  for (let n = 0; want > 0; n++) { const id = `ai-s${n}`; if (!ro[id]) { ro[id] = { rl: 's', st: 'free', cg: -1, t: 0, bot: true }; want--; } }
  return ro;
}
export const survivors = (ro) => Object.values(ro).filter((o) => o.rl === 's');
export const freeCount = (ro) => survivors(ro).filter((o) => o.st === 'free').length;
export const outCount = (ro) => survivors(ro).filter((o) => o.st === 'out').length;
// The cage with the fewest people in it.
export function pickCage(ro, count = CAGES.length) {
  const n = new Array(count).fill(0);
  for (const o of Object.values(ro)) if (o.st === 'cage' && o.cg >= 0) n[o.cg]++;
  return n.indexOf(Math.min(...n));
}
export const inCage = (p, i, cages = CAGES) => Math.abs(p.x - cages[i].x) < CAGE_HALF && Math.abs(p.z - cages[i].z) < CAGE_HALF;
export const throughGate = (p, gate = GATE) => p.z < gate.z - 0.3 && p.x > gate.x0 - 0.5 && p.x < gate.x1 + 0.5;
// Spawn spots at the start (survivors) — a little row.
export const startSpot = (k, start = START) => new THREE.Vector3(start.x - 3 + (k % 5) * 1.5, 0, start.z - Math.floor(k / 5) * 1.4);
export const outSpot = (k, z0 = Z0) => new THREE.Vector3(-4 + (k % 6) * 1.6, 0, z0 - 4 - Math.floor(k / 6) * 1.5);

// ---- Textures ------------------------------------------------------------------
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  return t;
}
const stripes = (a, b, n = 8, dirty = true) => canvasTex(128, 128, (g, w, h) => {
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * w / n, 0, w / n + 1, h); }
  if (dirty) for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(30,20,10,${0.1 + Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 2 + Math.random() * 18); }
});
function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  return { m, c, tex, ctx: c.getContext('2d') };
}

// A big kitchen knife (blade along +y from the handle). Bloody near the tip.
export function makeKnife() {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xe8ecf0, emissive: 0x30363c });
  const blood = new THREE.MeshLambertMaterial({ color: 0x6a0000 });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.13, 0.025), new THREE.MeshLambertMaterial({ color: 0x2a1810 })); handle.position.y = 0.0; g.add(handle);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.03), steel); guard.position.y = 0.07; g.add(guard);
  const shape = new THREE.Shape(); shape.moveTo(-0.022, 0); shape.lineTo(0.026, 0); shape.lineTo(0.026, 0.22); shape.quadraticCurveTo(0.02, 0.3, -0.022, 0.34); shape.lineTo(-0.022, 0);
  const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false }); bladeGeo.translate(0, 0.077, -0.003);
  g.add(new THREE.Mesh(bladeGeo, steel));
  const smear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.008), blood); smear.position.set(0.004, 0.33, 0); smear.rotation.z = 0.2; g.add(smear);
  const smear2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.008), blood); smear2.position.set(0.012, 0.22, 0); g.add(smear2);
  return g;
}

// ---- The clown (an original creepy carnival clown) ---------------------------------
// About 2.3 m tall. update(dt, feet (world), heading, speed) like the other monsters.
export function makeClown(size = 1) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const suitTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#6a1a2a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#c8a020' : '#3a1a5a'; g.beginPath(); g.moveTo(x * 32 + 16, y * 32); g.lineTo(x * 32 + 32, y * 32 + 16); g.lineTo(x * 32 + 16, y * 32 + 32); g.lineTo(x * 32, y * 32 + 16); g.fill(); }
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(20,10,5,${0.2 + Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 6 + Math.random() * 10); }
  }, [2, 2]);
  const suit = L(0xffffff, { map: suitTex }), white = L(0xe8e4dc), red = L(0xb01818), green = L(0x2a8a3a), purple = L(0x3a1a5a), glove = L(0xf0f0f0);
  const add = (geo, mat, x, y, z, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  // legs + shoes
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.17, 0.95, 0); body.add(g);
    add(new THREE.CylinderGeometry(0.13, 0.17, 0.9, 10), suit, 0, -0.45, 0, g);
    const shoe = add(new THREE.SphereGeometry(0.16, 12, 8), red, 0, -0.9, 0.12, g); shoe.scale.set(0.9, 0.55, 1.9);
    return g;
  });
  // belly, collar, head
  const belly = add(new THREE.SphereGeometry(0.36, 16, 12), suit, 0, 1.3, 0); belly.scale.set(1, 1.25, 0.85);
  for (const y of [1.15, 1.35, 1.55]) add(new THREE.SphereGeometry(0.045, 8, 6), red, 0, y, 0.3);   // pompom buttons
  const collar = add(new THREE.TorusGeometry(0.24, 0.09, 8, 16), white, 0, 1.73, 0); collar.rotation.x = Math.PI / 2; collar.scale.set(1.2, 1.2, 0.6);
  const head = new THREE.Group(); head.position.set(0, 1.98, 0); body.add(head);
  add(new THREE.SphereGeometry(0.24, 18, 14), white, 0, 0, 0, head).scale.set(1, 1.12, 1);
  // the face: painted on (dark eyes, blue diamonds, a huge red grin full of teeth)
  const faceTex = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    for (const x of [86, 170]) {
      g.fillStyle = '#2a50c0'; g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 16, 92); g.lineTo(x, 150); g.lineTo(x - 16, 92); g.fill();
      g.fillStyle = '#080404'; g.beginPath(); g.ellipse(x, 96, 26, 30, 0, 0, 7); g.fill();
    }
    g.fillStyle = '#9a0a0a'; g.beginPath(); g.moveTo(40, 160); g.quadraticCurveTo(128, 250, 216, 160); g.quadraticCurveTo(128, 205, 40, 160); g.fill();
    g.fillStyle = '#1a0404'; g.beginPath(); g.moveTo(60, 168); g.quadraticCurveTo(128, 232, 196, 168); g.quadraticCurveTo(128, 196, 60, 168); g.fill();
    g.fillStyle = '#e8e0c0';
    for (let k = 0; k < 9; k++) { const x = 70 + k * 14, y = 176 + Math.sin(k / 8 * Math.PI) * 12; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.lineTo(x, y + 12); g.fill(); }
  });
  faceTex.wrapS = faceTex.wrapT = THREE.ClampToEdgeWrapping;
  const face = add(new THREE.SphereGeometry(0.245, 18, 14, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.18, Math.PI * 0.64), new THREE.MeshLambertMaterial({ map: faceTex, transparent: true }), 0, 0, 0, head);
  face.scale.set(1, 1.12, 1);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffe040 });
  const eyes = [-0.075, 0.075].map((x) => add(new THREE.SphereGeometry(0.02, 8, 6), eyeM, x, 0.06, 0.225, head));
  add(new THREE.SphereGeometry(0.06, 12, 10), red, 0, -0.01, 0.25, head);                          // the nose
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) add(new THREE.SphereGeometry(0.09, 8, 6), green, s * (0.24 + k * 0.03), 0.06 - k * 0.07, -0.02 - k * 0.04, head);   // tufts of hair
  const hat = add(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 12), purple, 0.05, 0.3, -0.02, head); hat.rotation.z = -0.3;
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 14), purple, 0.03, 0.22, -0.02, head).rotation.z = -0.3;
  // long arms with white gloves
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.36, 1.62, 0); body.add(g);
    add(new THREE.CylinderGeometry(0.07, 0.08, 0.95, 8), suit, 0, -0.45, 0, g);
    add(new THREE.SphereGeometry(0.1, 10, 8), glove, 0, -0.95, 0, g).scale.set(1, 1.2, 0.8);
    add(new THREE.SphereGeometry(0.1, 10, 8), white, 0, 0, 0, g);   // puffy shoulder
    return { g, s };
  });
  // THE KNIFE, in the right hand (arms[0]; the clown faces +z so its right is -x).
  const knife = makeKnife(); knife.scale.setScalar(1.7); knife.position.set(0, -1.0, 0.03); knife.rotation.x = Math.PI; arms[0].g.add(knife);
  // THE TRICYCLE: much too small for him. He rides it when he's chasing you.
  const trike = new THREE.Group(); root.add(trike); trike.visible = false;
  const trikeRed = L(0xc01818), chrome = L(0xc8c8d0), tyre = L(0x141414);
  const wheel = (r) => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.22, 6, 18), tyre); tr.rotation.y = Math.PI / 2; g.add(tr); for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, r * 2, 0.02), chrome); sp.rotation.x = k * Math.PI / 3; g.add(sp); } return g; };
  const front = wheel(0.32); front.position.set(0, 0.32, 0.62); trike.add(front);
  const rears = [-1, 1].map((s) => { const w = wheel(0.18); w.position.set(s * 0.34, 0.18, -0.3); trike.add(w); return w; });
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), chrome, 0, 0.18, -0.3, trike).rotation.z = Math.PI / 2;     // rear axle
  const bar = add(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 8), trikeRed, 0, 0.42, 0.16, trike); bar.rotation.x = Math.PI / 2 - 0.15;
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8), trikeRed, 0, 0.72, 0.6, trike).rotation.x = -0.2;            // the fork
  const hb = add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), chrome, 0, 1.08, 0.53, trike); hb.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6), L(0xffffff), s * 0.3, 1.08, 0.53, trike).rotation.z = Math.PI / 2;
  const tassels = [-1, 1].map((s) => add(new THREE.ConeGeometry(0.04, 0.22, 5), L(0xff60c0), s * 0.37, 1.02, 0.53, trike));
  add(new THREE.BoxGeometry(0.3, 0.06, 0.34), L(0x2a1a10), 0, 0.6, -0.1, trike);                                     // the seat
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), chrome, 0, 0.5, -0.1, trike);
  const bell = add(new THREE.SphereGeometry(0.05, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), L(0xd0b030), -0.18, 1.12, 0.53, trike);
  root.scale.setScalar(size);
  let t = 0, riding = false, slashT = 0, spin = 0;
  return {
    root, head, knife,
    get riding() { return riding; },
    slash() { slashT = 0.55; },
    update(dt, pos, heading, speed) {
      t += dt * (1.4 + speed * 2.2);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      riding = riding ? speed > 2.4 : speed > 3.0;
      trike.visible = riding;
      slashT = Math.max(0, slashT - dt);
      const mv = Math.min(1, speed / 1.2);
      if (riding) {
        // pedalling: hunched over, knees up, wheels spinning, tassels flapping
        spin += speed * dt;
        front.rotation.x = spin / 0.32; for (const w of rears) w.rotation.x = spin / 0.18;
        body.position.y = -0.38 + Math.abs(Math.sin(t * 2)) * 0.03;
        body.rotation.x = 0.25;
        legs[0].rotation.x = -1.0 + Math.sin(spin * 6) * 0.6; legs[1].rotation.x = -1.0 - Math.sin(spin * 6) * 0.6;
        arms[1].g.rotation.x = -1.15; arms[1].g.rotation.z = 0.12;                    // left hand on the handlebar
        arms[0].g.rotation.x = -2.5 + Math.sin(t * 3) * 0.35; arms[0].g.rotation.z = -0.15;   // knife held high, waving
        for (const tz of tassels) tz.rotation.x = Math.PI + Math.sin(t * 9) * 0.4;
        bell.rotation.y = t;
      } else {
        body.rotation.x = 0;
        legs[0].rotation.x = Math.sin(t * 2) * 0.55 * mv; legs[1].rotation.x = -Math.sin(t * 2) * 0.55 * mv;
        body.position.y = Math.abs(Math.sin(t * 2)) * 0.08 * mv;
        // arms reach forward when running (grabby), dangle and sway when still
        for (const a of arms) { a.g.rotation.x = -mv * (1.1 + Math.sin(t * 2 + a.s) * 0.2) + (1 - mv) * Math.sin(t * 0.7 + a.s) * 0.1; a.g.rotation.z = a.s * (0.1 + (1 - mv) * 0.05); }
        arms[0].g.rotation.x -= 0.4;   // the knife stays a little raised
      }
      // the slash: up high, then down hard
      if (slashT > 0) { const k = 1 - slashT / 0.55; arms[0].g.rotation.x = k < 0.35 ? -2.9 : -2.9 + (k - 0.35) / 0.65 * 2.6; arms[0].g.rotation.z = -0.3; }
      head.rotation.z = Math.sin(t * 0.5) * 0.25 + (Math.random() < 0.01 ? 0.5 : 0);   // a slow creepy head tilt, and a twitch
      head.rotation.y = Math.sin(t * 0.33) * 0.3 * (1 - mv);
      eyeM.color.setHex(Math.sin(t * 0.9) > 0.97 ? 0xff2020 : 0xffe040);
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// ---- The carnival -----------------------------------------------------------------
export function buildCarnival(scene) {
  const O = CARN_ORIGIN;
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

  // ground: trampled dirt with straw and popcorn
  const dirt = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a2e22'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 700; k++) { g.fillStyle = ['#2e241a', '#4a3a2a', '#56462e'][k % 3]; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    for (let k = 0; k < 160; k++) { g.strokeStyle = '#a08a40'; g.lineWidth = 1; g.beginPath(); const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); g.stroke(); }
    for (let k = 0; k < 40; k++) { g.fillStyle = '#e8e0c0'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1.5, 0, 7); g.fill(); }
  }, [6, 14]);
  box(X0 - 1, -1, OUT_AREA.z0 - 1, X1 + 1, 0, Z1 + 1, L(0xffffff, { map: dirt }));
  // the fence: tall striped boards; a gap for the gate
  const fenceTex = stripes('#5a1a1a', '#c8b898', 10); fenceTex.repeat.set(10, 1);
  const fence = L(0xffffff, { map: fenceTex });
  box(X0 - 0.3, 0, Z0, X0, FENCE_H, Z1, fence); box(X1, 0, Z0, X1 + 0.3, FENCE_H, Z1, fence);
  box(X0 - 0.3, 0, Z1, X1 + 0.3, FENCE_H, Z1 + 0.3, fence);
  box(X0 - 0.3, 0, Z0 - 0.3, GATE.x0, FENCE_H, Z0, fence); box(GATE.x1, 0, Z0 - 0.3, X1 + 0.3, FENCE_H, Z0, fence);
  // the gate arch with a sign
  const ironM = L(0x2a2a30);
  box(GATE.x0 - 0.35, 0, Z0 - 0.35, GATE.x0, 4.6, Z0 + 0.05, ironM); box(GATE.x1, 0, Z0 - 0.35, GATE.x1 + 0.35, 4.6, Z0 + 0.05, ironM);
  box(GATE.x0 - 0.35, 4.6, Z0 - 0.35, GATE.x1 + 0.35, 5.0, Z0 + 0.05, ironM, false);
  // the outside (where you go when you escape): a small fenced bit of road
  const outFence = L(0x3a3530);
  box(OUT_AREA.x0 - 0.3, 0, OUT_AREA.z0, OUT_AREA.x0, 1.6, Z0 - 0.3, outFence); box(OUT_AREA.x1, 0, OUT_AREA.z0, OUT_AREA.x1 + 0.3, 1.6, Z0 - 0.3, outFence);
  box(OUT_AREA.x0 - 0.3, 0, OUT_AREA.z0 - 0.3, OUT_AREA.x1 + 0.3, 1.6, OUT_AREA.z0, outFence);
  place(new THREE.BoxGeometry(OUT_AREA.x1 - OUT_AREA.x0, 0.02, OUT_AREA.z1 - OUT_AREA.z0), L(0x1e1e22), 0, 0.01, (OUT_AREA.z0 + OUT_AREA.z1) / 2);

  // the big top (the clown's home): striped walls, a door at the front, a cone roof
  const canvasA = L(0xffffff, { map: stripes('#a01818', '#e8dcc0', 12) }), canvasB = L(0xffffff, { map: stripes('#a01818', '#e8dcc0', 6), side: THREE.DoubleSide });
  const bt = BIGTOP;
  box(bt.x0, 0, bt.z0, bt.x0 + 0.3, 4, bt.z1, canvasA); box(bt.x1 - 0.3, 0, bt.z0, bt.x1, 4, bt.z1, canvasA);
  box(bt.x0, 0, bt.z0, -bt.door, 4, bt.z0 + 0.3, canvasA); box(bt.door, 0, bt.z0, bt.x1, 4, bt.z0 + 0.3, canvasA);
  box(-bt.door, 3, bt.z0, bt.door, 4, bt.z0 + 0.3, canvasA);
  place(new THREE.ConeGeometry(11.5, 5, 16, 1, true), canvasB, 0, 6.5, (bt.z0 + bt.z1) / 2);
  place(new THREE.CylinderGeometry(0.08, 0.08, 3, 6), ironM, 0, 10, (bt.z0 + bt.z1) / 2);
  // inside the big top: a ring, benches
  const btz = (bt.z0 + bt.z1) / 2;
  place(new THREE.TorusGeometry(3, 0.15, 6, 24), L(0x8a1a1a), 0, 0.15, btz, Math.PI / 2);
  for (const x of [-6.2, 6.2]) box(x - 0.6, 0, btz - 4, x + 0.6, 0.5, btz + 4, L(0x5a3a20));

  // the carousel in the middle (you can climb on it)
  const carM = L(0xd8b040), carRed = L(0xa82020), carWhite = L(0xe8e0d0);
  solid(-2.6, 0, -2.6, 2.6, 0.45, 2.6); solid(-0.5, 0, -0.5, 0.5, 3.3, 0.5);
  place(new THREE.CylinderGeometry(3, 3, 0.45, 24), carRed, 0, 0.225, 0);
  place(new THREE.CylinderGeometry(0.45, 0.45, 3.3, 12), carM, 0, 1.65, 0);
  place(new THREE.ConeGeometry(3.4, 1.4, 24, 1, true), new THREE.MeshLambertMaterial({ map: stripes('#c8a020', '#a01818', 12, false).clone(), side: THREE.DoubleSide }), 0, 3.9, 0);
  const carousel = new THREE.Group(); carousel.position.set(0, 0, 0); group.add(carousel);
  const horseM = L(0xe8e0d0), maneM = L(0x6a2a1a);
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2, x = Math.cos(a) * 2.2, z = Math.sin(a) * 2.2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 6), carM); pole.position.set(x, 1.85, z); carousel.add(pole);
    const horse = new THREE.Group(); horse.position.set(x, 1.0 + (k % 2) * 0.2, z); horse.rotation.y = -a; carousel.add(horse);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.25, 0.7), horseM); horse.add(hb);
    const hh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.22), horseM); hh.position.set(0, 0.22, 0.38); hh.rotation.x = -0.4; horse.add(hh);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.12), maneM); mane.position.set(0, 0.25, 0.28); horse.add(mane);
    for (const [lx, lz] of [[-0.08, 0.28], [0.08, 0.28], [-0.08, -0.28], [0.08, -0.28]]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.05), horseM); lg.position.set(lx, -0.28, lz); horse.add(lg); }
  }

  // stalls, booth, cart, hay, bins, the strongman tower
  const stallCols = [['#2a5aa0', '#e8dcc0'], ['#2a8a3a', '#e8dcc0'], ['#a01818', '#c8a020'], ['#6a2a8a', '#e8dcc0']].map(([a, b]) => L(0xffffff, { map: stripes(a, b, 8) }));
  const woodM = L(0x5a3a20), woodD = L(0x3a2414), hayM = L(0xb89a40), binM = L(0x3a4a3a), counterM = L(0x7a5030);
  STUFF.forEach(([x0, z0, x1, z1, h, k], i) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0;
    if (k === 'stall') {
      // back and sides solid, a counter at the front (facing the middle, x toward 0), striped awning
      box(x0, 0, z0, x1, 1.0, z1, counterM);
      box(x0, 1.0, z0, x1, h, z1, null);   // the whole stall is solid (simple for walking)
      for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) place(new THREE.BoxGeometry(0.1, h, 0.1), woodD, px, h / 2, pz);
      place(new THREE.BoxGeometry(wx + 0.6, 0.08, wz + 0.6), stallCols[i % stallCols.length], cx, h + 0.04, cz, 0, 0, 0);
      place(new THREE.BoxGeometry(wx, h - 1.0, wz), stallCols[i % stallCols.length], cx, 1.0 + (h - 1.0) / 2, cz);
      // prizes on the counter: little stuffed bears
      for (let p = 0; p < 3; p++) place(new THREE.SphereGeometry(0.12, 8, 6), L([0x8a5a2a, 0xd0a0c0, 0x60a0d0][p]), cx + (p - 1) * 0.6 * (wx > wz ? 1 : 0), 1.12, cz + (p - 1) * 0.6 * (wz >= wx ? 1 : 0));
    } else if (k === 'booth') {
      box(x0, 0, z0, x1, h, z1, stallCols[2]);
      place(new THREE.ConeGeometry(1.25, 0.8, 4), stallCols[0], cx, h + 0.4, cz, 0, Math.PI / 4, 0);
    } else if (k === 'cart') {
      box(x0, 0.3, z0, x1, h, z1, L(0xc02020)); solid(x0, 0, z0, x1, 0.3, z1);
      place(new THREE.BoxGeometry(wx * 0.9, 0.5, wz * 0.9), new THREE.MeshLambertMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.6 }), cx, h + 0.25, cz);
      for (const s of [-1, 1]) place(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 10), woodD, cx + s * wx / 2, 0.15, cz, 0, 0, Math.PI / 2);
    } else if (k === 'hay') {
      box(x0, 0, z0, x1, h, z1, hayM);
    } else if (k === 'bin') {
      solid(x0, 0, z0, x1, h, z1); place(new THREE.CylinderGeometry(wx / 2, wx / 2.2, h, 10), binM, cx, h / 2, cz);
    } else if (k === 'tent') {
      box(x0, 0, z0, x1, h, z1, stallCols[(i + 1) % stallCols.length]);
      place(new THREE.ConeGeometry(wx * 0.8, 2.2, 8), stallCols[i % stallCols.length], cx, h + 1.1, cz, 0, Math.PI / 8, 0);
      place(new THREE.BoxGeometry(1.0, 1.9, 0.05), new THREE.MeshBasicMaterial({ color: 0x050205 }), cx, 0.95, z0 - 0.03);   // a dark doorway
    } else if (k === 'tower') {
      box(x0, 0, z0, x1, h, z1, carWhite);
      place(new THREE.SphereGeometry(0.3, 10, 8), L(0xd0a020, { emissive: 0x302000 }), cx, h + 0.25, cz);
      for (let y = 0.5; y < h; y += 0.5) place(new THREE.BoxGeometry(wx + 0.02, 0.04, wz + 0.02), carRed, cx, y, cz);
    }
  });

  // dead trees: a bent black trunk with bare branches
  const barkM = L(0x1e1814);
  TREES.forEach(([x, z, h], i) => {
    solid(x - TREE_R, 0, z - TREE_R, x + TREE_R, h, z + TREE_R);
    const lean = ((i * 37) % 10 - 5) * 0.02;
    place(new THREE.CylinderGeometry(0.12, 0.3, h, 7), barkM, x, h / 2, z, lean, 0, -lean);
    for (let b = 0; b < 5; b++) {
      const a = b * 2.4 + i, y = h * (0.45 + b * 0.11), len = 1.6 - b * 0.2;
      place(new THREE.CylinderGeometry(0.03, 0.08, len, 5), barkM, x + Math.cos(a) * len * 0.4, y + len * 0.3, z + Math.sin(a) * len * 0.4, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    }
  });
  // build 75: pine groves (a trunk and three dark cones each)
  const pineTrunk = L(0x2a1e14), pineA = L(0x13261a), pineB = L(0x1a301f);
  PINES.forEach(([x, z, h], i) => {
    solid(x - PINE_R, 0, z - PINE_R, x + PINE_R, h, z + PINE_R);
    place(new THREE.CylinderGeometry(0.14, 0.26, h * 0.5, 6), pineTrunk, x, h * 0.25, z);
    for (let k = 0; k < 3; k++) {
      const r = (1.7 - k * 0.45) * (h / 7), ch = h * (0.42 - k * 0.06);
      place(new THREE.ConeGeometry(r, ch, 7), k % 2 ? pineB : pineA, x, h * (0.3 + k * 0.2) + ch / 2, z, 0, i + k, 0);
    }
  });
  // the clown's earlier victims, lying in their own blood
  const poolM = new THREE.MeshLambertMaterial({ color: 0x4a0000, transparent: true, opacity: 0.92, depthWrite: false });
  const bodies = new THREE.Group(); group.add(bodies);
  BODIES.forEach(([x, z, yaw, headOff], i) => {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.7 + (i % 3) * 0.2, 14), poolM);
    pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.012 + i * 0.0006, z); pool.scale.set(1, 1.4, 1); pool.rotation.z = yaw; bodies.add(pool);
    try {
      const m = makeSurvivor(i % 8, 0.95);
      m.update(0.016, new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 0);
      const holder = new THREE.Group(); holder.position.set(x, 0.18, z); holder.rotation.y = yaw; bodies.add(holder);
      const lie = new THREE.Group(); lie.rotation.x = -Math.PI / 2; holder.add(lie);
      m.root.rotation.y = 0; lie.add(m.root);
      if (headOff && m.detach) { holder.updateMatrixWorld(true); const hd = m.detach('head', bodies); if (hd) { hd.position.set(x + Math.cos(yaw) * 0.9, 0.15, z + Math.sin(yaw) * 0.9); hd.rotation.set(0.3, yaw, 1.4); } }
    } catch (e) { /* scenery only */ }
  });

  // the cages (steel bars), and a lever by each one
  const barM = L(0x4a4a50), leverBase = L(0x3a3a3a);
  const levers = [];
  for (const c of CAGES) {
    const x0 = c.x - CAGE_HALF, x1 = c.x + CAGE_HALF, z0 = c.z - CAGE_HALF, z1 = c.z + CAGE_HALF;
    box(x0, -0.05, z0, x1, 0.05, z1, barM, false);
    solid(x0 - 0.05, 0, z0, x0 + 0.05, CAGE_H, z1); solid(x1 - 0.05, 0, z0, x1 + 0.05, CAGE_H, z1);
    solid(x0, 0, z0 - 0.05, x1, CAGE_H, z0 + 0.05); solid(x0, 0, z1 - 0.05, x1, CAGE_H, z1 + 0.05);
    box(x0 - 0.05, CAGE_H, z0 - 0.05, x1 + 0.05, CAGE_H + 0.1, z1 + 0.05, barM);
    for (let k = 0; k <= 8; k++) {
      const f = k / 8;
      for (const [px, pz] of [[x0, z0 + f * (z1 - z0)], [x1, z0 + f * (z1 - z0)], [x0 + f * (x1 - x0), z0], [x0 + f * (x1 - x0), z1]]) place(new THREE.CylinderGeometry(0.02, 0.02, CAGE_H, 5), barM, px, CAGE_H / 2, pz);
    }
    // lever
    const lv = c.lever;
    place(new THREE.BoxGeometry(0.3, 0.8, 0.2), leverBase, lv.x, 0.4, lv.z);
    solid(lv.x - 0.15, 0, lv.z - 0.1, lv.x + 0.15, 0.8, lv.z + 0.1);
    const arm = new THREE.Group(); arm.position.set(lv.x, 0.8, lv.z); group.add(arm);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6), barM); stick.position.y = 0.2; arm.add(stick);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 })); knob.position.y = 0.42; arm.add(knob);
    arm.rotation.z = 0.5;
    levers.push({ arm, knob });
  }
  // the gate doors (they slide open into the fence when you have the tickets)
  const gateM = L(0x2a2a30);
  const doors = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s, 0, Z0 - 0.1); group.add(g);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.08), gateM); frame.position.y = 2.9; g.add(frame);
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.08), gateM); bottom.position.y = 0.1; g.add(bottom);
    for (let k = 0; k < 9; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.9, 5), gateM); bar.position.set(-0.9 + k * 0.225, 1.5, 0); g.add(bar); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 5), gateM); tip.position.set(-0.9 + k * 0.225, 3.0, 0); g.add(tip); }
    return g;
  });
  const gateBox = { min: W(GATE.x0, 0, Z0 - 0.3), max: W(GATE.x1, 3.2, Z0 + 0.1) };

  // pads: the CLOWN pad at the start
  const padM = new THREE.MeshBasicMaterial({ color: 0x9a30ff, transparent: true, opacity: 0.8 });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(PAD_R, PAD_R, 0.05, 24), padM); pad.position.set(PAD.x, 0.03, PAD.z); group.add(pad);

  // lamp posts with lights + strings of bulbs between them
  const postM = L(0x1e1e22);
  const lampSpots = [[-28, -45], [28, -45], [-28, -15], [28, -15], [-28, 15], [28, 15], [-28, 42], [28, 42]];
  const lights = [];
  lampSpots.forEach(([x, z], i) => {
    place(new THREE.CylinderGeometry(0.07, 0.09, 4.5, 8), postM, x, 2.25, z);
    const l = new THREE.PointLight([0xffb060, 0xff6080, 0x80c0ff][i % 3], 9, 14, 1.5); l.position.set(x, 4.3, z); group.add(l); lights.push(l);
  });
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.06, 6, 4);
  const bulbCols = [0xffd040, 0xff4060, 0x40c0ff, 0x60ff80];
  const strand = (a, b) => { for (let k = 1; k < 30; k++) { const f = k / 30; bulbs.push([a[0] + (b[0] - a[0]) * f, 4.4 - Math.sin(f * Math.PI) * 0.9, a[1] + (b[1] - a[1]) * f]); } };
  for (let k = 0; k + 3 < lampSpots.length; k += 2) { strand(lampSpots[k], lampSpots[k + 3]); strand(lampSpots[k + 1], lampSpots[k + 2]); }
  strand(lampSpots[0], lampSpots[1]);
  const bulbMesh = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs.length);
  const bm = new THREE.Matrix4(), bc = new THREE.Color();
  bulbs.forEach((b, i) => { bulbMesh.setMatrixAt(i, bm.makeTranslation(b[0], b[1], b[2])); bulbMesh.setColorAt(i, bc.setHex(bulbCols[i % 4])); });
  group.add(bulbMesh);
  group.add(new THREE.HemisphereLight(0x504070, 0x201810, 1.1));

  // the ferris wheel, turning slowly behind the fence
  const wheel = new THREE.Group(); wheel.position.set(-6, 12.5, Z1 + 9); group.add(wheel);
  const wheelM = new THREE.MeshBasicMaterial({ color: 0x2a2030 });
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(10, 0.15, 6, 48), wheelM));
  const wheelLights = new THREE.Mesh(new THREE.TorusGeometry(10, 0.2, 4, 48), new THREE.MeshBasicMaterial({ color: 0xffa040, wireframe: true })); wheel.add(wheelLights);
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 10, 4), wheelM); sp.position.set(Math.cos(a) * 5, Math.sin(a) * 5, 0); sp.rotation.z = a + Math.PI / 2; wheel.add(sp);
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), new THREE.MeshBasicMaterial({ color: [0x501010, 0x152a50, 0x605010][k % 3] })); car.position.set(Math.cos(a) * 10, Math.sin(a) * 10 - 0.6, 0); car.userData.a = a; wheel.add(car);
  }
  for (const s of [-1, 1]) place(new THREE.CylinderGeometry(0.2, 0.3, 13, 6), wheelM, -6 + s * 3, 6.2, Z1 + 9, 0, 0, s * 0.25);

  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  // the tickets: build 75 hides them - dull gold, lying in the dirt behind things, no beam
  const tTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#e8b830'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7a4a10'; g.lineWidth = 6; g.setLineDash([10, 6]); g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#5a2a08'; g.font = 'bold 38px serif'; g.textAlign = 'center'; g.fillText('ADMIT ONE', w / 2, 62);
    g.font = 'bold 22px serif'; g.fillText('★ EXIT ★', w / 2, 98);
  });
  tTex.wrapS = tTex.wrapT = THREE.ClampToEdgeWrapping;
  const tMat = new THREE.MeshLambertMaterial({ map: tTex, side: THREE.DoubleSide, color: 0xb0a080, emissive: 0x181000 });
  const tickets = HIDE_SPOTS.map(([x, z, y], i) => {
    const g = new THREE.Group(); g.position.set(x, y, z); group.add(g);
    const tk = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), tMat);
    tk.rotation.set(-Math.PI / 2 + 0.25, (i * 1.7) % 6.28, 0, 'YXZ'); g.add(tk);   // flat on the ground, a little crumpled up
    return g;
  });

  // signs: over the gate (inside) and over the big top door
  const signs = [];
  for (const [x, y, z, ry] of [[0, 5.6, Z0 + 0.1, 0], [0, 4.6, bt.z0 - 0.05, Math.PI]]) {
    const sg = canvasPlane(4.6, 1.3, 512); sg.m.position.set(x, y, z); sg.m.rotation.y = ry; group.add(sg.m); signs.push(sg);
  }
  const padSign = canvasPlane(2, 0.5, 256);
  padSign.ctx.fillStyle = '#1a0a2a'; padSign.ctx.fillRect(0, 0, 256, 64); padSign.ctx.fillStyle = '#d090ff'; padSign.ctx.font = 'bold 30px sans-serif'; padSign.ctx.textAlign = 'center'; padSign.ctx.fillText('STAND HERE = CLOWN', 128, 42); padSign.tex.needsUpdate = true;
  padSign.m.position.set(PAD.x, 1.6, PAD.z + 1.2); padSign.m.rotation.y = Math.PI; group.add(padSign.m);

  // BACK TO HUB: a portal arch against the fence, facing in
  const hubArch = makeArch(0x4080ff); hubArch.group.position.set(HUB_ARCH.x, 0, HUB_ARCH.z + 0.05); group.add(hubArch.group);
  const hubSign = canvasPlane(2.4, 0.6, 256);
  hubSign.ctx.fillStyle = '#0a1020'; hubSign.ctx.fillRect(0, 0, 256, 64); hubSign.ctx.fillStyle = '#a0c8ff'; hubSign.ctx.font = 'bold 34px sans-serif'; hubSign.ctx.textAlign = 'center'; hubSign.ctx.fillText('BACK TO HUB', 128, 44); hubSign.tex.needsUpdate = true;
  hubSign.m.position.set(HUB_ARCH.x, 3.6, HUB_ARCH.z + 0.1); group.add(hubSign.m);

  let gateOpen = 0;
  return {
    O, W, group, colliders, gateBox, tickets, signs, levers, pad, padSign, lights,
    atHub(lh) { return Math.abs(lh.x - HUB_ARCH.x) < 1.0 && lh.z < HUB_ARCH.z + 0.6; },
    setGate(open) { this.gateTarget = open ? 1 : 0; },
    tick(t, dt) {
      carousel.rotation.y = t * 0.25;
      carousel.children.forEach((c, i) => { if (c.type === 'Group') c.position.y = 1.0 + Math.sin(t * 1.5 + i) * 0.18; });
      wheel.rotation.z = t * 0.05;
      for (const c of wheel.children) if (c.userData.a !== undefined) c.rotation.z = -wheel.rotation.z;
      gateOpen += ((this.gateTarget || 0) - gateOpen) * Math.min(1, dt * 1.5);
      doors[0].position.x = -1 - gateOpen * 2; doors[1].position.x = 1 + gateOpen * 2;
      lights.forEach((l, i) => { l.intensity = 9 * (Math.random() < 0.015 ? 0.2 : 1); });
      pad.material.opacity = 0.55 + Math.sin(t * 3) * 0.25;
      hubArch.tick(t);
    },
  };
}

// ---- The level (build 72): everything that makes this THE CARNIVAL. Grandma's
// house (grandma.js) runs the same game with its own level.
function carnSign(sg, si, st, clock, L) {
  const g = sg.ctx, Wd = sg.c.width, Hd = sg.c.height;
  g.fillStyle = '#1a0a10'; g.fillRect(0, 0, Wd, Hd);
  g.strokeStyle = '#d0a030'; g.lineWidth = 8; g.strokeRect(4, 4, Wd - 8, Hd - 8);
  for (let k = 0; k < 22; k++) { g.fillStyle = ['#ffd040', '#ff4060', '#40c0ff'][k % 3]; g.beginPath(); g.arc(14 + k * (Wd - 28) / 21, 14, 4, 0, 7); g.fill(); g.beginPath(); g.arc(14 + k * (Wd - 28) / 21, Hd - 14, 4, 0, 7); g.fill(); }
  g.textAlign = 'center';
  g.font = 'bold 34px serif'; g.fillStyle = '#ffd040'; g.fillText(si ? '★ THE BIG TOP ★' : st.open ? '★ THE GATE IS OPEN ★' : '★ EXIT ★', Wd / 2, 56);
  g.font = 'bold 46px sans-serif'; g.fillStyle = '#ffffff';
  g.fillText(st.ph === 'warm' ? `STARTS IN ${clock}` : st.ph === 'play' ? `TICKETS ${Math.min(st.tk, L.need)}/${L.need}  ·  ${clock}` : st.wn === 's' ? 'SOMEONE ESCAPED!' : 'THE CLOWN WINS', Wd / 2, 112);
}
export const CARN_LEVEL = {
  id: 'carn', net: 'cv',
  b: { x0: X0, x1: X1, z0: Z0, z1: Z1 }, nav: CARN_NAV,
  spots: HIDE_SPOTS, hide: TICKET_SHOW, need: NEED, playTime: PLAY_TIME, gateTime: GATE_TIME,
  gate: GATE, outArea: OUT_AREA, start: START, home: CLOWN_HOME, cages: CAGES,
  speed: BOT_SPEED, chase: 22, human: HUMAN_CLOWN, pad: PAD, padR: PAD_R,
  makeMonster: () => makeClown(1), bells: true,
  text: {
    title: 'ESCAPE THE CARNIVAL', short: 'CARNIVAL', place: 'the carnival', items: 'golden tickets', door: 'the EXIT gate',
    monster: 'THE CLOWN', lair: 'The clown lives in the big top...', hint: 'Tickets are hidden behind things',
    caught: ['THE CLOWN CUT YOU UP!', 'You wake up locked in a cage...', 'A friend can pull the lever to free you'],
  },
  laugh: (snd) => [0, 160, 320, 480].forEach((d, k) => setTimeout(() => snd.beep?.(420 - k * 40, 0.12, 0.12, 'sawtooth'), d)),
  // A slow, out-of-tune music box now and then. Returns seconds until the next one.
  music: (snd) => {
    const notes = [659, 587, 523, 587, 659, 659, 659, 0, 587, 587, 587, 0, 659, 784, 784];
    notes.forEach((f, k) => { if (f) setTimeout(() => snd.beep?.(f * (0.985 + Math.random() * 0.02), 0.22, 0.035, 'triangle'), k * 260); });
    return 14 + Math.random() * 10;
  },
  drawSign: carnSign,
};

// ---- The game ----------------------------------------------------------------------
// h: { hud, sound, scene, pulse(i,s,ms), earn(n,why), teleport(worldFloorPoint), goHub(), send(msg), myId(),
//      players() -> [{ id, head, yaw }], setLook(l), setBoxes(boxes), makeSurvivor(ci), caughtFx(), onEvent(ev) }
export class Carnival {
  constructor(world, h, level = CARN_LEVEL) {
    this.w = world; this.h = h; this.L = level;
    this.active = false; this.nav = null;
    this.st = this.freshState();
    this.bots = new Map();        // id -> { pos, yaw, goal, think, mv, model, shown, look }
    this.clowns = new Map();      // human clown id -> model (what the others see)
    this.markers = new Map();
    this.sendT = 0; this.lastPhase = ''; this.signKey = ''; this.paid = false; this.boxKey = '';
    this.myRole = ''; this.mySt = ''; this.askAt = {};
  }
  get myId() { return this.h.myId?.() || 'me'; }
  get me() { return this.st.ro[this.myId]; }
  get leader() { return [this.myId, ...(this.h.players?.() || []).map((p) => p.id)].sort()[0]; }
  get isLeader() { return this.leader === this.myId; }
  freshState() { return { ph: 'warm', tl: WARM_TIME, ro: {}, it: (this.L.hide ? pickHidden(this.L.spots.length, this.L.hide) : this.L.spots.map(() => 1)), tk: 0, open: 0, bp: {}, wn: '', g: Date.now() }; }
  // Is this (remote) player the clown? (main.js hides their normal body; we draw a clown instead)
  isClown(id) { return this.active && this.st.ro[id]?.rl === 'c' && !this.st.ro[id]?.bot; }

  enter() {
    this.active = true; this.w.group.visible = true;
    if (!this.nav) this.nav = buildNav(this.w.colliders, this.w.O, this.L.nav);
    this.st = this.freshState();
    this.lastPhase = ''; this.paid = false; this.myRole = ''; this.mySt = ''; this.boxKey = ''; this.look = '';
    const others = this.h.players?.() || [];
    this.enterAt = performance.now();
    this.joining = others.length > 0;
    if (others.length) this.ask({ q: 'join' });
    if (this.isLeader && !this.joining) this.st.ro = fillRoster({}, [this.myId, ...others.map((p) => p.id)]);
    this.goStart();
    const T = this.L.text;
    this.h.hud.announce([T.title, `Find ${this.L.need} ${T.items} to open ${T.door}`, this.L.human ? 'Stand on the purple pad to be THE CLOWN' : `Watch out for ${T.monster}`], 6, '#ffb040');
    this.musicT = 3;
  }
  leave() {
    this.active = false; this.w.group.visible = false;
    for (const b of this.bots.values()) b.model?.removeFrom(this.h.scene);
    this.bots.clear();
    for (const m of this.clowns.values()) m.removeFrom(this.h.scene);
    this.clowns.clear();
    for (const m of this.markers.values()) this.h.scene.remove(m);
    this.markers.clear();
    this.h.setLook?.('survivor');
    if (this.myKnife) this.myKnife.visible = false;
    this.prevSt = {};
    this.h.clearGore?.();
  }
  myIndex() { return Math.max(0, Object.keys(this.st.ro).filter((id) => !this.st.ro[id].bot).sort().indexOf(this.myId)); }
  goStart() { const p = startSpot(this.myIndex(), this.L.start); this.h.teleport(this.w.W(p.x, 0, p.z)); }
  goTo(p) { this.h.teleport(this.w.W(p.x, 0, p.z)); }

  // ---- Messages ----
  ask(req) {
    req.w = this.myId;
    if (this.isLeader) this.handle(req);
    else this.h.send?.({ t: this.L.net, ...req, to: this.leader });
  }
  onMessage(m) {
    if (!this.active) return;
    if (m.s) {
      if (m.w < this.myId) this.handoffT = 0;
      if (m.w === this.myId || (this.isLeader && !this.joining && m.w > this.myId)) return;
      this.applySnap(m.s); return;
    }
    if (m.q && this.isLeader) this.handle(m);
  }
  handle(m) {
    const st = this.st, id = String(m.w || '');
    if (!id) return;
    if (m.q === 'join') { if (!st.ro[id]) st.ro = fillRoster(st.ro, [...Object.keys(st.ro).filter((k) => !st.ro[k].bot), id]); return; }
    const r = st.ro[id];
    if (!r) return;
    if (m.q === 'clown' && this.L.human) {
      if (st.ph !== 'warm' || Object.entries(st.ro).some(([k, o]) => !o.bot && o.rl === 'c' && k !== id)) return;
      for (const [k, o] of Object.entries(st.ro)) if (o.bot && o.rl === 'c') delete st.ro[k];
      r.rl = 'c';
      st.ro = fillRoster(st.ro, Object.keys(st.ro).filter((k) => !st.ro[k].bot));
    } else if (m.q === 'pick') {
      const i = +m.i;
      if (st.ph !== 'play' || !st.it[i] || r.rl !== 's' || r.st !== 'free') return;
      st.it[i] = 0; r.t = (r.t || 0) + 1; st.tk++;
      if (st.tk >= this.L.need && !st.open) { st.open = 1; st.tl = Math.min(st.tl, this.L.gateTime); this.h.onEvent?.('open'); }
    } else if (m.q === 'caught') {
      const by = st.ro[m.by];
      if (st.ph !== 'play' || r.rl !== 's' || r.st !== 'free' || !by || by.rl !== 'c') return;
      const kp = r.bot ? this.bots.get(id)?.pos : null;
      r.kx = +(kp ? kp.x : +m.x || 0).toFixed(2); r.kz = +(kp ? kp.z : +m.z || 0).toFixed(2); r.kb = String(m.by); r.kn = (r.kn || 0) + 1;
      r.st = 'cage'; r.cg = pickCage(st.ro, this.L.cages.length);
      if (r.bot) { const b = this.bots.get(id); if (b) { b.pos.set(this.L.cages[r.cg].x + (Math.random() - 0.5) * 0.8, 0, this.L.cages[r.cg].z + (Math.random() - 0.5) * 0.8); b.goal = null; } }
      this.h.onEvent?.('caught', id);
    } else if (m.q === 'lever') {
      const i = +m.i;
      if (st.ph !== 'play' || r.rl !== 's' || r.st !== 'free' || !this.L.cages[i]) return;
      let n = 0;
      for (const [k, o] of Object.entries(st.ro)) if (o.st === 'cage' && o.cg === i) {
        o.st = 'free'; o.cg = -1; n++;
        if (o.bot) { const b = this.bots.get(k); if (b) { b.pos.set(this.L.cages[i].lever.x + 0.8, 0, this.L.cages[i].z + (Math.random() - 0.5)); b.think = 0; } }
      }
      if (n) this.h.onEvent?.('freed', id);
    } else if (m.q === 'out') {
      if (st.ph !== 'play' || !st.open || r.rl !== 's' || r.st !== 'free') return;
      r.st = 'out';
      if (r.bot) { const b = this.bots.get(id); if (b) { b.pos.copy(outSpot(outCount(st.ro), this.L.b.z0)); b.goal = null; } }
    }
    this.sendT = 0;
  }
  snap() {
    const bp = {};
    for (const [id, b] of this.bots) bp[id] = [+b.pos.x.toFixed(2), +b.pos.z.toFixed(2), +b.yaw.toFixed(2), b.mv ? 1 : 0];
    const st = this.st;
    return { ph: st.ph, tl: +st.tl.toFixed(1), ro: st.ro, it: st.it, tk: st.tk, open: st.open, bp, wn: st.wn, g: st.g };
  }
  applySnap(s) {
    const st = this.st;
    st.ph = s.ph; st.tl = +s.tl || 0; st.ro = s.ro || {}; st.it = s.it || st.it; st.tk = +s.tk || 0; st.open = s.open ? 1 : 0; st.bp = s.bp || {}; st.wn = s.wn || ''; st.g = s.g;
    this.joining = false;
  }

  // Everyone (carnival coords, flat): { id, r, p (feet), head (world), bot }
  people(others) {
    const out = [];
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (r.bot) { const b = this.bots.get(id); if (b) out.push({ id, r, p: b.pos.clone(), bot: true }); continue; }
      if (id === this.myId) { if (this.lastLocal) out.push({ id, r, p: this.lastLocal.clone().setY(0), bot: false, me: true }); continue; }
      const o = others.find((q) => q.id === id);
      if (o) out.push({ id, r, p: o.head.clone().sub(this.w.O).setY(0), head: o.head, yaw: o.yaw, bot: false });
    }
    return out;
  }

  // ---- Every frame ----
  // s: { dt, t, head (world), hands: [{ pos } | null] } -> wrist lines
  update(s) {
    if (!this.active) return null;
    const st = this.st, w = this.w, T = this.L.text;
    const lh = s.head.clone().sub(w.O);
    this.lastLocal = lh;
    const others = this.h.players?.() || [];
    if (this.joining && performance.now() - this.enterAt > 2000) this.joining = false;
    const leading = this.isLeader;
    if (leading && !this.joining) this.lead(s, others);
    if (this.wasLeading && !leading) this.handoffT = 2;
    this.wasLeading = leading && !this.joining;
    if (!leading && this.handoffT > 0) { this.handoffT -= s.dt; this.sendT -= s.dt; if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: this.L.net, s: this.snap(), w: this.myId }); } }
    w.tick(s.t, s.dt);
    w.setGate(!!st.open);
    st.it.forEach((on, i) => { w.tickets[i].visible = !!on && st.ph === 'play'; });
    w.pad.visible = w.padSign.m.visible = this.L.human && st.ph === 'warm';

    const me = this.me;
    if (!me) { this.joinT = (this.joinT || 0) - s.dt; if (this.joinT <= 0) { this.joinT = 1; this.ask({ q: 'join' }); } }
    const iAmClown = me?.rl === 'c';
    const look = iAmClown ? 'monster' : 'survivor';
    if (look !== this.look) { this.look = look; this.h.setLook?.(look); }
    // walls: the gate is shut until it opens; it never opens for the clown
    const boxKey = `${st.open && !iAmClown ? 1 : 0}`;
    if (boxKey !== this.boxKey) { this.boxKey = boxKey; this.h.setBoxes?.(boxKey === '1' ? w.colliders : [...w.colliders, w.gateBox]); }

    // Phases.
    if (st.ph !== this.lastPhase) {
      const was = this.lastPhase; this.lastPhase = st.ph;
      if (st.ph === 'warm' && was) { this.paid = false; this.goStart(); this.h.clearGore?.(); this.h.hud.announce(['NEXT ROUND IN 15 s', this.L.human ? 'Stand on the purple pad to be THE CLOWN' : 'Get ready to run'], 4, '#ffb040'); }
      if (st.ph === 'play') {
        this.paid = false;
        if (iAmClown) { this.goTo(this.L.home); this.h.hud.announce([`YOU ARE ${T.monster}`, 'Catch them all before they escape', 'Caught ones get locked up'], 4, '#ff4040'); }
        else { this.goStart(); this.h.hud.announce([`FIND THE ${T.items.toUpperCase()}`, `${this.L.need} open ${T.door}`, T.lair], 5, '#ffd040'); }
        this.laugh();
      }
      if (st.ph === 'end' && was === 'play') {
        const esc = outCount(st.ro);
        this.h.hud.announce(st.wn === 's' ? ['ESCAPED!', `${esc} got out of ${T.place}`, me?.st === 'out' ? 'You made it!' : ''] : [`${T.monster} WINS`, 'Nobody got out...', ''], 6, st.wn === 's' ? '#60ff90' : '#ff4040');
        if (!this.paid && me) {
          this.paid = true;
          const win = (st.wn === 's' && me.st === 'out') || (st.wn === 'c' && me.rl === 'c');
          this.h.earn?.(win ? WIN_COINS + PLAY_COINS : PLAY_COINS, win ? (me.rl === 'c' ? 'The monster won' : `Escaped ${T.place}`) : `Played ${T.title.toLowerCase()}`);
          if (win) this.h.onEvent?.('win');
        }
      }
    }
    if (st.open && !this.sawOpen) { this.sawOpen = true; if (st.ph === 'play') { this.h.hud.announce([`${T.door.replace(/^the /, 'THE ').toUpperCase()} IS OPEN!`, 'Run for the EXIT: 1 minute until it shuts', ''], 4, '#60ff90'); this.h.sound.chime?.(); } }
    if (!st.open) this.sawOpen = false;
    // My state changed (the leader said so): caged, freed, out.
    if (me && me.st !== this.mySt) {
      const was = this.mySt; this.mySt = me.st;
      if (me.st === 'cage' && was) { this.h.caughtFx?.(); this.stabSounds(); this.goTo(new THREE.Vector3(this.L.cages[me.cg].x, 0, this.L.cages[me.cg].z)); this.h.hud.announce(T.caught, 4, '#ff3030'); }
      if (me.st === 'free' && was === 'cage') { const c = this.L.cages.find((q) => Math.abs(q.z - lh.z) < 1.6) || this.L.cages[0]; this.goTo(new THREE.Vector3(c.lever.x + 0.9, 0, c.z)); this.h.sound.chime?.(); this.h.hud.announce(['FREE!', 'Someone pulled the lever'], 2, '#60ff90'); }
      if (me.st === 'out') { this.goTo(outSpot(Math.max(0, outCount(st.ro) - 1), this.L.b.z0)); this.h.sound.chime?.(); this.h.hud.announce(['YOU ESCAPED!', 'Wait here for the others'], 4, '#60ff90'); }
    }
    // Still in a cage? (stay in it)
    if (me?.st === 'cage' && me.cg >= 0 && !inCage(lh, me.cg, this.L.cages)) this.goTo(new THREE.Vector3(this.L.cages[me.cg].x, 0, this.L.cages[me.cg].z));

    this.watchKills();
    this.syncBots(s.dt);
    this.bells(s.dt, lh);
    this.holdKnife(iAmClown && st.ph !== 'end' ? s.hands[1] : null);
    this.drawClowns(s.dt, others);
    this.drawMarkers(s, others);
    this.drawSigns();
    this.music(s.dt);

    const now = performance.now(), ok = (k, ms = 500) => { if (now - (this.askAt[k] || 0) < ms) return false; this.askAt[k] = now; return true; };
    const handsL = s.hands.filter(Boolean).map((hd) => hd.pos.clone().sub(w.O));
    if (this.L.human && me && st.ph === 'warm' && me.rl !== 'c' && Math.hypot(lh.x - this.L.pad.x, lh.z - this.L.pad.z) < this.L.padR && ok('pad', 1000)) this.ask({ q: 'clown' });
    if (me && st.ph === 'play' && me.rl === 's' && me.st === 'free') {
      // tickets
      st.it.forEach((on, i) => {
        if (!on) return;
        const tp = new THREE.Vector3(this.L.spots[i][0], this.L.spots[i][2] ?? 1.0, this.L.spots[i][1]);
        if ((Math.hypot(lh.x - tp.x, lh.z - tp.z) < PICK_R || handsL.some((hp) => hp.distanceTo(tp) < 0.35)) && ok('t' + i)) { this.ask({ q: 'pick', i }); this.h.sound.beep?.(1320, 0.08, 0.1); setTimeout(() => this.h.sound.beep?.(1760, 0.12, 0.1), 90); this.h.pulse?.(1, 0.5, 80); }
      });
      // levers
      this.L.cages.forEach((c, i) => {
        const caged = Object.values(st.ro).some((o) => o.st === 'cage' && o.cg === i);
        if (!caged) return;
        const knob = c.lever.clone().setY(1.2);
        if ((handsL.some((hp) => hp.distanceTo(knob) < LEVER_R) || Math.hypot(lh.x - c.lever.x, lh.z - c.lever.z) < 0.7) && ok('l' + i, 800)) { this.ask({ q: 'lever', i }); this.h.sound.beep?.(200, 0.15, 0.12, 'square'); }
      });
      // the gate
      if (st.open && throughGate(lh, this.L.gate) && ok('out', 800)) this.ask({ q: 'out' });
      // the clown touching me
      for (const pp of this.people(others)) {
        if (pp.r.rl !== 'c') continue;
        if (Math.hypot(pp.p.x - lh.x, pp.p.z - lh.z) < CATCH_R && ok('caught', 800)) { this.ask({ q: 'caught', by: pp.id, x: +lh.x.toFixed(2), z: +lh.z.toFixed(2) }); break; }
      }
    }
    // levers wobble when someone's caged (so you notice)
    this.L.cages.forEach((c, i) => { const caged = Object.values(st.ro).some((o) => o.st === 'cage' && o.cg === i); w.levers[i].arm.rotation.z = caged ? 0.5 + Math.sin(s.t * 6) * 0.08 : -0.5; w.levers[i].knob.material.color.setHex(caged ? 0xff3020 : 0x30ff60); });

    // build 78: stairs (levels with more than one floor). Walk onto the steps to change floors.
    if (this.L.stairs) {
      const sl = this.L.stairs.find((q) => lh.x > q.box.x0 && lh.x < q.box.x1 && lh.z > q.box.z0 && lh.z < q.box.z1);
      if (sl && ok('stair', 1200)) {
        this.goTo(new THREE.Vector3(sl.land[0], 0, sl.land[1]));
        for (let k = 0; k < 4; k++) setTimeout(() => this.h.sound.beep?.(70 + k * 6, 0.12, 0.08, 'triangle'), k * 140);   // creaky steps
        this.h.hud.announce([sl.name], 1.5, '#d8b070');
      }
      w.setFloor?.(this.floorOf(lh.x));
    }
    // BACK TO HUB portal (any time)
    if (w.atHub?.(lh)) { this.h.goHub(); return null; }
    // EXIT back to the hub: from the outside area, walk to its far end
    if (lh.z < this.L.outArea.z0 + 1.2 && Math.abs(lh.x) < this.L.outArea.x1) { this.h.goHub(); return null; }

    const tl = Math.max(0, Math.ceil(st.tl)), clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
    const line1 = st.ph === 'warm' ? `${T.short} · starts in ${clock}` : st.ph === 'play' ? `${T.items.toUpperCase()} ${Math.min(st.tk, this.L.need)}/${this.L.need} · ${clock}` : st.wn === 's' ? 'SURVIVORS ESCAPED' : `${T.monster} WINS`;
    const line2 = !me ? 'Joining...' : me.rl === 'c' ? `MONSTER · ${freeCount(st.ro)} still free` : me.st === 'cage' ? 'LOCKED UP: wait for a friend' : me.st === 'out' ? 'ESCAPED! (walk back to leave)' : st.open ? 'THE EXIT IS OPEN: RUN!' : T.hint;
    return [line1, line2, me?.rl === 'c' ? '#ff5050' : '#ffd060'];
  }

  // Someone just got caught (free -> cage): the clown slashes them to pieces right there.
  watchKills() {
    const st = this.st;
    this.prevSt = this.prevSt || {};
    for (const [id, r] of Object.entries(st.ro)) {
      const was = this.prevSt[id];
      const key = `${r.st}:${r.kn || 0}`;
      this.prevSt[id] = key;
      if (!was || was === key || r.st !== 'cage' || st.ph !== 'play') continue;
      const at = this.w.W(+r.kx || 0, 0, +r.kz || 0);
      const killer = this.bots.get(r.kb)?.model || this.clowns.get(r.kb);
      killer?.slash?.();
      let yaw = Math.random() * 6;
      if (killer) yaw = Math.atan2(killer.root.position.x - at.x, killer.root.position.z - at.z);   // they fall facing the clown
      this.h.cutUp?.(at, yaw, this.colorOf(id), id === this.myId);
      if (id !== this.myId) { this.stabSounds(at); }
    }
  }
  colorOf(id) { return this.h.colorOf?.(id) ?? Math.abs([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 8; }
  stabSounds() { [0, 120, 260, 420].forEach((d, k) => setTimeout(() => this.h.sound.beep?.(900 - k * 150, 0.06, 0.12, 'sawtooth'), d)); setTimeout(() => this.h.sound.rip?.(), 150); setTimeout(() => this.laugh(), 700); }
  // The bell on his tricycle: ring-ring when he's riding toward you.
  bells(dt, lh) {
    if (!this.L.bells) return;
    this.bellT = (this.bellT || 0) - dt;
    if (this.bellT > 0) return;
    for (const m of [...[...this.bots.values()].map((b) => b.model), ...this.clowns.values()]) {
      if (!m?.riding) continue;
      const d = m.root.position.distanceTo(this.w.W(lh.x, 0, lh.z));
      if (d > 16) continue;
      const v = 0.14 * (1 - d / 18);
      [0, 140].forEach((dl) => setTimeout(() => { this.h.sound.beep?.(2300, 0.09, v, 'sine'); this.h.sound.beep?.(3100, 0.07, v * 0.6, 'sine'); }, dl));
      this.bellT = 2.5 + Math.random() * 2;
      return;
    }
  }
  // A human clown holds the knife in their right hand.
  holdKnife(hand) {
    if (!this.myKnife) { this.myKnife = makeKnife(); this.myKnife.scale.setScalar(1.3); this.h.scene.add(this.myKnife); }
    this.myKnife.visible = !!hand && !!hand.quat;
    if (!this.myKnife.visible) return;
    this.myKnife.position.copy(hand.pos);
    this.myKnife.quaternion.copy(hand.quat);
    this.myKnife.rotateX(-Math.PI / 2);   // blade forward, out of the fist
  }
  laugh() { this.L.laugh(this.h.sound); }
  // A slow, out-of-tune music box now and then.
  music(dt) {
    this.musicT -= dt;
    if (this.musicT > 0) return;
    this.musicT = this.L.music(this.h.sound);
  }

  // ---- The leader ----
  lead(s, others) {
    const st = this.st;
    const ids = [this.myId, ...others.map((p) => p.id)];
    const humansNow = Object.keys(st.ro).filter((k) => !st.ro[k].bot);
    if (ids.some((id) => !st.ro[id]) || humansNow.some((id) => !ids.includes(id))) st.ro = fillRoster(Object.fromEntries(Object.entries(st.ro).filter(([k, o]) => o.bot || ids.includes(k))), ids);
    st.tl -= s.dt;
    if (st.ph === 'play' && freeCount(st.ro) === 0) { st.ph = 'end'; st.tl = END_TIME; st.wn = outCount(st.ro) > 0 ? 's' : 'c'; }
    if (st.tl <= 0) {
      if (st.ph === 'warm') {
        st.ph = 'play'; st.tl = this.L.playTime; st.wn = ''; st.tk = 0; st.open = 0; st.it = (this.L.hide ? pickHidden(this.L.spots.length, this.L.hide) : this.L.spots.map(() => 1));
        for (const r of Object.values(st.ro)) { r.st = 'free'; r.cg = -1; r.t = 0; }
        this.placeBots();
      } else if (st.ph === 'play') { st.ph = 'end'; st.tl = END_TIME; st.wn = outCount(st.ro) > 0 ? 's' : 'c'; }
      else {
        st.ph = 'warm'; st.tl = WARM_TIME; st.open = 0;
        for (const r of Object.values(st.ro)) { r.st = 'free'; r.cg = -1; if (!r.bot) r.rl = 's'; }
        st.ro = fillRoster(st.ro, Object.keys(st.ro).filter((k) => !st.ro[k].bot));
        this.placeBots();
      }
    }
    this.brains(s.dt, others);
    this.sendT -= s.dt;
    if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: this.L.net, s: this.snap(), w: this.myId }); }
  }
  placeBots() {
    let k = Object.values(this.st.ro).filter((o) => !o.bot).length;
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (!r.bot) continue;
      const b = this.bots.get(id) || this.addBot(id, r);
      b.pos.copy(r.rl === 'c' ? this.L.home : startSpot(k++, this.L.start)); b.goal = null; b.think = 0.5 + Math.random();
    }
  }
  addBot(id, r) {
    const b = { pos: (r?.rl === 'c' ? this.L.home : this.L.start).clone(), yaw: 0, goal: null, think: 1, mv: false, model: null, shown: new THREE.Vector3(), look: '', speed: 0, help: -1 };
    this.bots.set(id, b);
    return b;
  }
  // AI. Survivors: tickets, run from the clown, free friends, run for the gate.
  // The clown: chase the nearest free survivor (a lunge when close), else prowl.
  brains(dt, others) {
    const st = this.st, all = this.people(others);
    const free = all.filter((p) => p.r.rl === 's' && p.r.st === 'free');
    const clowns = all.filter((p) => p.r.rl === 'c');
    for (const [id, r] of Object.entries(st.ro)) {
      if (!r.bot) continue;
      const b = this.bots.get(id) || this.addBot(id, r);
      b.think -= dt;
      if (st.ph !== 'play' || r.st !== 'free') { b.mv = false; continue; }
      let goal = b.goal, speed = this.L.speed.s;
      if (r.rl === 'c') {
        let prey = null, pd = 1e9;
        for (const p of free) { const d = Math.hypot(p.p.x - b.pos.x, p.p.z - b.pos.z); if (d < pd) { pd = d; prey = p; } }
        // a walkie-talkie it can hear (build 82): go and look
        let heard = null, hd = 20;
        for (const n of this.h.radioNoises?.() || []) { const lp = n.pos.clone().sub(this.w.O); const d = Math.hypot(lp.x - b.pos.x, lp.z - b.pos.z); if (d < hd) { hd = d; heard = lp.setY(0); } }
        if (prey && pd < this.L.chase) { goal = prey.p; speed = pd < 4 ? this.L.speed.lunge : this.L.speed.c; }
        else if (heard) { goal = heard; speed = this.L.speed.c; b.think = 3; }
        else if (!goal || b.think <= 0 || Math.hypot(goal.x - b.pos.x, goal.z - b.pos.z) < 0.6) { const t = this.L.spots[Math.floor(Math.random() * this.L.spots.length)]; goal = new THREE.Vector3(t[0], 0, t[1]); b.think = 6; speed = this.L.speed.s; }
        // catch bots (humans report their own catches)
        for (const p of free) if (p.bot && Math.hypot(p.p.x - b.pos.x, p.p.z - b.pos.z) < CATCH_R) this.handle({ q: 'caught', by: id, w: p.id });
      } else {
        // the clown near? run
        let th = null, td = 1e9;
        for (const c of clowns) { const d = Math.hypot(c.p.x - b.pos.x, c.p.z - b.pos.z); if (d < td) { td = d; th = c; } }
        if (th && td < 6.5) {
          const away = b.pos.clone().sub(th.p).setY(0); if (away.lengthSq() < 1e-4) away.set(1, 0, 0);
          goal = b.pos.clone().addScaledVector(away.normalize(), 6); const fb = this.L.floors ? this.L.floors[this.floorOf(b.pos.x)] : this.L.b; goal.x = THREE.MathUtils.clamp(goal.x, fb.x0 + 1, fb.x1 - 1); goal.z = THREE.MathUtils.clamp(goal.z, this.L.b.z0 + 1, this.L.b.z1 - 1);
          speed = this.L.speed.s * 1.1; b.think = 0.4;
        } else if (b.think <= 0 || !goal) {
          b.think = 1 + Math.random();
          const caged = this.L.cages.map((c, i) => Object.values(st.ro).some((o) => o.st === 'cage' && o.cg === i));
          if (st.open) goal = new THREE.Vector3(0, 0, this.L.b.z0 + 0.6);
          else if (caged.some(Boolean) && (b.help >= 0 || Math.random() < 0.4)) { const i = b.help >= 0 && caged[b.help] ? b.help : caged.indexOf(true); b.help = i; goal = this.L.cages[i].lever.clone().setY(0).add(new THREE.Vector3(0.6, 0, 0)); }
          else {
            b.help = -1;
            let best = null, bd = 1e9;
            st.it.forEach((on, i) => { if (!on) return; const d = Math.hypot(this.L.spots[i][0] - b.pos.x, this.L.spots[i][1] - b.pos.z) + Math.random() * 6; if (d < bd) { bd = d; best = i; } });
            goal = best != null ? new THREE.Vector3(this.L.spots[best][0], 0, this.L.spots[best][1]) : this.L.start.clone();
          }
        }
        // touch things on the way
        st.it.forEach((on, i) => { if (on && Math.hypot(this.L.spots[i][0] - b.pos.x, this.L.spots[i][1] - b.pos.z) < PICK_R) this.handle({ q: 'pick', i, w: id }); });
        this.L.cages.forEach((c, i) => { if (Math.hypot(c.lever.x - b.pos.x, c.lever.z - b.pos.z) < 0.9 && Object.values(st.ro).some((o) => o.st === 'cage' && o.cg === i)) { this.handle({ q: 'lever', i, w: id }); b.help = -1; } });
        if (st.open && Math.abs(b.pos.x) < 1.6 && b.pos.z < this.L.b.z0 + 1.0) { this.handle({ q: 'out', w: id }); continue; }
        // human clowns catching bots
        for (const c of clowns) if (!c.bot && Math.hypot(c.p.x - b.pos.x, c.p.z - b.pos.z) < CATCH_R) { this.handle({ q: 'caught', by: c.id, w: id }); break; }
      }
      b.goal = goal;
      if (!goal || st.ro[id].st !== 'free') { b.mv = false; continue; }
      // close to the goal: walk straight at it (hidden tickets sit in tight spots the grid calls closed)
      const sub = this.route(b, goal);
      if (!sub) { b.mv = false; continue; }   // just took the stairs
      const np = Math.hypot(sub.x - b.pos.x, sub.z - b.pos.z) < 1.5 && this.clearTo(b.pos, sub) ? sub.clone().setY(0) : nextPoint(this.nav, b.pos, sub);
      const nx = stepToward(b.pos, np, speed, dt);
      if (nx.distanceTo(b.pos) > 1e-4) b.yaw = Math.atan2(nx.x - b.pos.x, nx.z - b.pos.z);
      b.mv = nx.distanceTo(b.pos) > 1e-4; b.speed = speed; b.pos.copy(nx);
    }
  }

  // Which floor an x position is on (levels with floors side by side; 0 otherwise).
  floorOf(x) { const F = this.L.floors; if (!F) return 0; const i = F.findIndex((f) => x > f.x0 - 15 && x < f.x1 + 15); return i < 0 ? 0 : i; }
  // A goal on another floor: head for the stairs instead (and take them when you get there).
  route(b, goal) {
    if (!this.L.stairs) return goal;
    const fa = this.floorOf(b.pos.x), fg = this.floorOf(goal.x);
    if (fa === fg) return goal;
    const link = this.L.stairs.find((q) => q.from === fa && q.to === fg) || this.L.stairs.find((q) => q.from === fa && q.to === 0) || this.L.stairs.find((q) => q.from === fa);
    if (!link) return goal;
    if (Math.hypot(link.go[0] - b.pos.x, link.go[1] - b.pos.z) < 0.6) { b.pos.set(link.land[0], 0, link.land[1]); b.think = 0; return null; }
    return new THREE.Vector3(link.go[0], 0, link.go[1]);
  }
  // Nothing tall (a wall, a wardrobe, a tree) between a bot and a point? (so they never walk through walls)
  clearTo(a, b) {
    const O = this.w.O;
    for (let k = 1; k < 8; k++) {
      const f = k / 8, x = O.x + a.x + (b.x - a.x) * f, z = O.z + a.z + (b.z - a.z) * f;
      for (const c of this.w.colliders) if (c.max.y - O.y > 1.0 && c.min.y - O.y < 1.6 && x > c.min.x - 0.05 && x < c.max.x + 0.05 && z > c.min.z - 0.05 && z < c.max.z + 0.05) return false;
    }
    return true;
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
      if (b.look !== r.rl) {
        b.model?.removeFrom(this.h.scene);
        b.model = r.rl === 'c' ? this.L.makeMonster() : this.h.makeSurvivor?.(Math.abs([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 8);
        b.model?.addTo(this.h.scene); b.look = r.rl;
        b.shown.copy(this.w.W(b.pos.x, 0, b.pos.z));
      }
      if (!b.model) continue;
      const target = this.w.W(b.pos.x, 0, b.pos.z);
      if (b.shown.distanceTo(target) > 3) b.shown.copy(target);
      b.shown.lerp(target, 1 - Math.exp(-dt * 12));
      b.model.update(dt, b.shown, new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)), b.mv ? (b.speed || 2.5) : 0);
    }
  }
  // Human clowns: the others see a clown where that player is.
  drawClowns(dt, others) {
    const seen = new Set();
    for (const o of others) {
      if (!this.isClown(o.id)) continue;
      seen.add(o.id);
      let m = this.clowns.get(o.id);
      if (!m) { m = this.L.makeMonster(); m.addTo(this.h.scene); m.last = o.head.clone(); this.clowns.set(o.id, m); }
      const feet = o.head.clone(); feet.y = this.w.O.y;
      const v = o.head.clone().sub(m.last).setY(0); const sp = v.length() / Math.max(dt, 1e-3); m.last.copy(o.head);
      m.update(dt, feet, new THREE.Vector3(Math.sin(o.yaw || 0), 0, Math.cos(o.yaw || 0)), Math.min(4, sp));
    }
    for (const [id, m] of this.clowns) if (!seen.has(id)) { m.removeFrom(this.h.scene); this.clowns.delete(id); }
  }
  // A diamond over the survivors you can see: green = free, orange = caged.
  drawMarkers(s, others) {
    const seen = new Set();
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (r.rl !== 's' || r.st === 'out' || id === this.myId) continue;
      let p = null;
      if (r.bot) { const b = this.bots.get(id); if (b?.model) p = b.shown.clone().setY(b.shown.y + 1.5); }
      else { const o = others.find((q) => q.id === id); if (o) p = o.head.clone().setY(o.head.y + 0.5); }
      if (!p) continue;
      seen.add(id);
      const key = r.st;
      let m = this.markers.get(id);
      if (!m || m.key !== key) {
        if (m) this.h.scene.remove(m);
        m = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: key === 'cage' ? 0xff8020 : 0x40ff70, fog: false }));
        m.scale.y = 1.5; m.key = key; this.h.scene.add(m); this.markers.set(id, m);
      }
      m.position.copy(p); m.rotation.y = s.t * 2;
    }
    for (const [id, m] of this.markers) if (!seen.has(id)) { this.h.scene.remove(m); this.markers.delete(id); }
  }
  drawSigns() {
    const st = this.st, tl = Math.max(0, Math.ceil(st.tl));
    const key = `${st.ph}|${tl}|${st.tk}|${st.open}|${st.wn}`;
    if (key === this.signKey) return;
    this.signKey = key;
    const clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
    this.w.signs.forEach((sg, si) => { this.L.drawSign(sg, si, st, clock, this.L); sg.tex.needsUpdate = true; });
  }
}
