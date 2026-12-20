// HUSH: MONSTER VS MONSTER (build 59). Two teams, RED and BLUE. Each team has
// one MONSTER and some survivors. Survivors pick up the glowing orbs in the
// middle of the arena (touch one, carry up to 3) and bring them back to their
// own base to score. Your team's monster protects you and hunts the OTHER
// team's survivors. Caught: you drop what you carry (the monster's team gets
// it) and you go back to your base. Most orbs when time runs out wins.
// Your own base is safe: monsters can't catch you there.
//
// Flow: WARMUP (15 s, step on your base's purple MONSTER pad to be your
// team's monster) -> PLAY (4 min) -> END (8 s) -> warmup again.
// AI fills every empty spot (1 monster + 2 survivors a team).
//
// Multiplayer: the player with the smallest id LEADS (runs the AI, the orbs,
// the score, the clock) and sends it all 10 times a second. Everyone else
// asks the leader: join, pick up an orb, deliver, "I was caught", be monster.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

export const MVM_ORIGIN = new THREE.Vector3(-600, 0, 600);
export const X0 = -15, X1 = 15, Z0 = -30, Z1 = 30, WALL_H = 4.5;
export const BASE_Z = 22;                          // |z| past this: in a base
export const WARM_TIME = 15, PLAY_TIME = 240, END_TIME = 8;
export const MAX_CARRY = 3, ITEM_RESPAWN = 8, SAFE_TIME = 3;
export const BOT_SURV_SPEED = 2.5, BOT_MON_SPEED = 3.1;
export const CAMP_Z = 17;                         // AI monsters don't hunt past this toward the enemy base
export const CATCH_R = 1.0;                        // a monster this close (flat) catches you
export const PICK_R = 0.55;
export const WIN_COINS = 10, PLAY_COINS = 3;
export const TEAMS = ['r', 'b'];
export const TEAM_NAME = { r: 'RED', b: 'BLUE' };
export const TEAM_COLOR = { r: 0xd02020, b: 0x2050e0 };
export const TEAM_CSS = { r: '#ff4040', b: '#4a80ff' };
export const SURV_COLOR = { r: 1, b: 2 };          // CRIMSON / OCEAN monkeys
export const MON_LOOK = { r: 'pale', b: 'hollow' };

// Red base at +z, blue base at -z.
export const baseSign = (tm) => (tm === 'r' ? 1 : -1);
export const inBase = (tm, z) => z * baseSign(tm) > BASE_Z;
// Players line up at the back of the base; the AI starts a row in front.
export const spawnFor = (tm, k = 0) => new THREE.Vector3(((k % 5) - 2) * 1.6 + (k >= 5 ? 0.8 : 0), 0, baseSign(tm) * (28.6 - (k >= 5 ? 1.2 : 0)));
export const botSpawn = (tm, k = 0) => new THREE.Vector3(((k % 4) - 1.5) * 2.2, 0, baseSign(tm) * 24.2);
export const dropPad = (tm) => new THREE.Vector3(0, 0, baseSign(tm) * 25.5);
export const monsterPad = (tm) => new THREE.Vector3(baseSign(tm) * 10, 0, baseSign(tm) * 27);
export const exitDoor = (tm) => new THREE.Vector3(-baseSign(tm) * (X1 - 0.2), 0, baseSign(tm) * 27);
export const other = (tm) => (tm === 'r' ? 'b' : 'r');

// The middle, for the red half (z > 0); the blue half is the same turned
// around (x, z) -> (-x, -z), so it's fair.  [x0, z0, x1, z1, height, kind]
const HALF = [
  [-9.6, 4, -8, 5.6, 1.2, 'crate'], [-8, 4.2, -6.8, 5.4, 0.8, 'crate'], [6, 8, 7.6, 9.6, 1.4, 'crate'],
  [3, 14, 4.2, 15.2, 1.0, 'crate'], [-4.4, 11.6, -2.8, 13.2, 1.3, 'crate'], [10, 14.6, 11.6, 16.2, 1.2, 'crate'],
  [-12.6, 9, -11.2, 10.4, 0.9, 'crate'], [11.4, 3, 12.8, 4.4, 1.6, 'crate'],
  [-7, 18.2, -1.5, 18.6, 2.4, 'wall'], [3.5, 18.2, 9.5, 18.6, 2.4, 'wall'],
  [7.8, 1.5, 8.2, 6, 2.4, 'wall'], [-3, 7, 2, 7.4, 1.0, 'wall'], [-14.6, 13.6, -10.5, 14, 2.4, 'wall'],
  [-1.2, -1.2, 1.2, 1.2, 3.2, 'tower'],
];
export const OBSTACLES = [...HALF, ...HALF.filter((o) => o[5] !== 'tower').map(([x0, z0, x1, z1, h, k]) => [-x1, -z1, -x0, -z0, h, k])];
// Overhead pipes (climbable, monkeys and monsters walk under them).
const PIPES_HALF = [[-14, 6, 14, 6, 2.7], [-14, 16, -4, 16, 2.4], [5, 11, 5, 20, 2.9]];
export const PIPES = [...PIPES_HALF, ...PIPES_HALF.map(([x0, z0, x1, z1, y]) => [-x0, -z0, -x1, -z1, y])];
// Big pipes standing up (solid).
const COLS_HALF = [[-13.5, 2], [13.6, 18], [-5.5, 15.5], [1.5, 10.5]];
export const COLUMNS = [...COLS_HALF, ...COLS_HALF.map(([x, z]) => [-x, -z])];
// Where orbs show up (all in the middle, |z| < 20).
const ITEM_HALF = [[-10.5, 2.2], [-5, 9.4], [5, 4], [12.4, 10.6], [0, 16], [-11, 17.6], [8.6, 12.6]];
export const ITEM_SPOTS = [...ITEM_HALF, ...ITEM_HALF.map(([x, z]) => [-x, -z]), [0, 2.6], [0, -2.6]];
export const ITEM_COUNT = 10;

// ---- Walking around (for the AI): a 1 m grid of the arena -------------------
export const NAV = { x0: X0, z0: Z0, nx: X1 - X0, nz: Z1 - Z0 };
const NAV_ = NAV;
export function buildNav(boxes, origin = new THREE.Vector3(), grid = NAV) {
  const NAV = grid, { nx, nz } = NAV;
  const blocked = new Uint8Array(nx * nz);
  const r = 0.3;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const cx = origin.x + NAV.x0 + i + 0.5, cz = origin.z + NAV.z0 + j + 0.5;
    for (const c of boxes) {
      if (c.max.y <= origin.y + 0.45 || c.min.y >= origin.y + 1.6) continue;
      if (cx + 0.5 + r > c.min.x && cx - 0.5 - r < c.max.x && cz + 0.5 + r > c.min.z && cz - 0.5 - r < c.max.z) { blocked[i + j * nx] = 1; break; }
    }
  }
  return { blocked, fields: new Map(), g: grid };
}
export const cellOf = (x, z, NAV = NAV_) => [THREE.MathUtils.clamp(Math.floor(x - NAV.x0), 0, NAV.nx - 1), THREE.MathUtils.clamp(Math.floor(z - NAV.z0), 0, NAV.nz - 1)];
export const cellCenter = (i, j, NAV = NAV_) => new THREE.Vector3(NAV.x0 + i + 0.5, 0, NAV.z0 + j + 0.5);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// Nearest open cell (a target standing on a crate: go next to it).
export function openCell(nav, i, j) {
  const NAV = nav.g || NAV_;
  if (!nav.blocked[i + j * NAV.nx]) return [i, j];
  for (let d = 1; d < 6; d++) for (let a = -d; a <= d; a++) for (const [u, v] of [[i + a, j - d], [i + a, j + d], [i - d, j + a], [i + d, j + a]]) {
    if (u >= 0 && v >= 0 && u < NAV.nx && v < NAV.nz && !nav.blocked[u + v * NAV.nx]) return [u, v];
  }
  return [i, j];
}
// Steps to the goal cell from every cell (breadth first, no corner cutting).
export function fieldTo(nav, gi, gj) {
  const NAV = nav.g || NAV_;
  [gi, gj] = openCell(nav, gi, gj);
  const key = gi + gj * NAV.nx;
  let f = nav.fields.get(key);
  if (f) return f;
  const { nx, nz } = NAV;
  f = new Float32Array(nx * nz).fill(1e9);
  f[key] = 0;
  const q = [key]; let h = 0;
  while (h < q.length) {
    const k = q[h++], i = k % nx, j = (k - i) / nx;
    for (const [di, dj] of DIRS) {
      const u = i + di, v = j + dj;
      if (u < 0 || v < 0 || u >= nx || v >= nz) continue;
      const n = u + v * nx;
      if (nav.blocked[n]) continue;
      if (di && dj && (nav.blocked[u + j * nx] || nav.blocked[i + v * nx])) continue;
      const c = f[k] + (di && dj ? 1.414 : 1);
      if (c < f[n]) { f[n] = c; q.push(n); }
    }
    // (a plain queue is close enough to shortest for a 1 m grid)
  }
  if (nav.fields.size > 400) nav.fields.clear();
  nav.fields.set(key, f);
  return f;
}
// The next point to walk to on the way to `goal` (arena coords).
export function nextPoint(nav, pos, goal) {
  const NAV = nav.g || NAV_;
  const [gi, gj] = cellOf(goal.x, goal.z, NAV);
  const [i, j] = cellOf(pos.x, pos.z, NAV);
  const [oi, oj] = openCell(nav, gi, gj);
  if (Math.abs(i - oi) <= 1 && Math.abs(j - oj) <= 1) return oi === gi && oj === gj ? goal.clone().setY(0) : cellCenter(oi, oj, NAV);
  const f = fieldTo(nav, gi, gj);
  let best = null, bv = f[i + j * NAV.nx];
  for (const [di, dj] of DIRS) {
    const u = i + di, v = j + dj;
    if (u < 0 || v < 0 || u >= NAV.nx || v >= NAV.nz) continue;
    if (di && dj && (nav.blocked[u + j * NAV.nx] || nav.blocked[i + v * NAV.nx])) continue;
    const val = f[u + v * NAV.nx];
    if (val < bv - 1e-4) { bv = val; best = [u, v]; }
  }
  if (!best) { const [ui, uj] = openCell(nav, i, j); return cellCenter(ui, uj, NAV); }   // stuck in a wall cell: step out
  return cellCenter(best[0], best[1], NAV);
}
// Move from pos toward point p (flat), at most speed*dt.
export function stepToward(pos, p, speed, dt) {
  const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz);
  if (d < 1e-4) return pos.clone();
  const k = Math.min(d, speed * dt) / d;
  return new THREE.Vector3(pos.x + dx * k, 0, pos.z + dz * k);
}
// A step away from `threat`: the open neighbour cell furthest from it.
export function fleePoint(nav, pos, threat, tm) {
  const [i, j] = cellOf(pos.x, pos.z);
  let best = null, bs = -1e9;
  for (const [di, dj] of DIRS) {
    const u = i + di, v = j + dj;
    if (u < 0 || v < 0 || u >= NAV.nx || v >= NAV.nz || nav.blocked[u + v * NAV.nx]) continue;
    if (di && dj && (nav.blocked[u + j * NAV.nx] || nav.blocked[i + v * NAV.nx])) continue;
    const c = cellCenter(u, v);
    // away from the monster, and a little toward home (home is safe)
    const s = Math.hypot(c.x - threat.x, c.z - threat.z) + 0.35 * c.z * baseSign(tm);
    if (s > bs) { bs = s; best = c; }
  }
  return best || pos.clone();
}

// Who is on which team. players: ids of the humans. old: the roster so far.
// Humans keep their team; new ones go to the team with fewer humans. Each
// team gets 1 monster and at least 2 survivors (AI fills the rest).
export function fillRoster(old, players) {
  const ro = {};
  const humans = { r: [], b: [] };
  for (const id of players) {
    const o = old[id];
    if (o && !o.bot) { ro[id] = { ...o }; humans[o.tm].push(id); }
  }
  for (const id of players) {
    if (ro[id]) continue;
    const tm = humans.r.length <= humans.b.length ? 'r' : 'b';
    ro[id] = { tm, rl: 's', c: 0, bot: false };
    humans[tm].push(id);
  }
  for (const tm of TEAMS) {
    const ids = humans[tm];
    // more than one human monster (both stepped on the pad): keep the first
    const mons = ids.filter((id) => ro[id].rl === 'm');
    for (const id of mons.slice(1)) ro[id].rl = 's';
    const needMon = mons.length === 0;
    const survs = ids.filter((id) => ro[id].rl === 's').length;
    const want = { m: needMon ? 1 : 0, s: Math.max(0, 2 - survs) };
    // reuse the old bots (they keep their place)
    for (const [id, o] of Object.entries(old)) {
      if (!o.bot || o.tm !== tm) continue;
      if (want[o.rl] > 0) { want[o.rl]--; ro[id] = { ...o }; }
    }
    let n = 0;
    while (want.m > 0) { const id = `ai-${tm}m${n++}`; if (!ro[id]) { ro[id] = { tm, rl: 'm', c: 0, bot: true }; want.m--; } }
    n = 0;
    while (want.s > 0) { const id = `ai-${tm}s${n++}`; if (!ro[id]) { ro[id] = { tm, rl: 's', c: 0, bot: true }; want.s--; } }
  }
  return ro;
}
export function winner(sc) { return sc[0] > sc[1] ? 'r' : sc[1] > sc[0] ? 'b' : ''; }

// ---- The arena ------------------------------------------------------------------
function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.ctx = c.getContext('2d'); m.c = c; m.tex = tex;
  return m;
}
function dirtTexture(base, spots) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = spots[i % spots.length]; g.globalAlpha = 0.05 + Math.random() * 0.12;
    const r = 2 + Math.random() * 14; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildMvm(scene) {
  const O = MVM_ORIGIN;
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
  const solid = (x0, y0, z0, x1, y1, z1) => { const c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; colliders.push(c); return c; };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => { if (isSolid) solid(x0, y0, z0, x1, y1, z1); if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const groundTex = dirtTexture('#2e2a24', ['#1a1712', '#4a4030', '#3a2418']); groundTex.repeat.set(8, 16);
  const ground = L(0xffffff, { map: groundTex });
  const wallM = L(0x3a3c3e), dark = L(0x1c1d1f), rust = L(0x6a3a1c), wood = L(0x5a4026), woodD = L(0x3e2c1a), metal = L(0x55595c);
  const team = { r: L(0x5a1414), b: L(0x142a5a) };
  const teamGlow = { r: new THREE.MeshBasicMaterial({ color: 0xff3030 }), b: new THREE.MeshBasicMaterial({ color: 0x3a70ff }) };
  const purple = new THREE.MeshBasicMaterial({ color: 0xa040ff, transparent: true, opacity: 0.75 });
  const green = new THREE.MeshBasicMaterial({ color: 0x20c050, transparent: true, opacity: 0.75 });

  // Ground and the outer walls (tall: you can't climb out).
  const floor = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 1, Z1 - Z0), ground);
  floor.position.set(0, -0.5, 0); group.add(floor);
  solid(X0, -1, Z0, X1, 0, Z1);
  box(X0 - 0.4, 0, Z0 - 0.4, X0, WALL_H, Z1 + 0.4, wallM);
  box(X1, 0, Z0 - 0.4, X1 + 0.4, WALL_H, Z1 + 0.4, wallM);
  box(X0, 0, Z1, X1, WALL_H, Z1 + 0.4, team.r);
  box(X0, 0, Z0 - 0.4, X1, WALL_H, Z0, team.b);
  // barbed top
  for (const x of [X0 - 0.2, X1 + 0.2]) for (let z = Z0; z < Z1; z += 1.5) place(new THREE.ConeGeometry(0.06, 0.35, 4), metal, x, WALL_H + 0.17, z);
  // stains on the walls
  for (let k = 0; k < 18; k++) {
    const side = k % 2 ? X1 - 0.01 : X0 + 0.01;
    place(new THREE.BoxGeometry(0.01, 0.3 + Math.random() * 1.6, 0.4 + Math.random()), rust, side, 0.4 + Math.random() * 2, Z0 + 3 + Math.random() * 54);
  }

  // The bases: coloured floor, a low wall with gaps, the drop pad, the
  // MONSTER pad, the exit door and a big score sign.
  const pads = {}, signs = {};
  for (const tm of TEAMS) {
    const s = baseSign(tm);
    const zIn = s * BASE_Z, zEnd = s * 30;
    const zA = Math.min(zIn, zEnd), zB = Math.max(zIn, zEnd);
    box(X0, 0, zA, X1, 0.02, zB, team[tm], false);
    // the line
    box(X0, 0.02, zIn - 0.1, X1, 0.04, zIn + 0.1, teamGlow[tm], false);
    // low wall with 3 gaps
    for (const [a, b] of [[X0, -9.5], [-7, -1.5], [1.5, 7], [9.5, X1]]) box(a, 0, zIn - 0.2, b, 0.9, zIn + 0.2, team[tm]);
    // drop pad: a ring on the floor and a glowing pillar
    const dp = dropPad(tm);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 32), teamGlow[tm]);
    ring.rotation.x = -Math.PI / 2; ring.position.set(dp.x, 0.05, dp.z); group.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: TEAM_COLOR[tm], transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.position.set(dp.x, 3, dp.z); group.add(beam);
    // monster pad
    const mp = monsterPad(tm);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 24), purple);
    pad.position.set(mp.x, 0.04, mp.z); group.add(pad);
    const padSign = canvasPlane(1.8, 0.6, 384);
    padSign.ctx.fillStyle = 'rgba(20,0,30,0.85)'; padSign.ctx.fillRect(0, 0, 384, 128);
    padSign.ctx.fillStyle = '#d090ff'; padSign.ctx.font = 'bold 40px sans-serif'; padSign.ctx.textAlign = 'center';
    padSign.ctx.fillText('BE THE MONSTER', 192, 55); padSign.ctx.font = '26px sans-serif'; padSign.ctx.fillText('stand here (warmup)', 192, 100);
    padSign.tex.needsUpdate = true;
    padSign.position.set(mp.x, 1.9, mp.z); padSign.rotation.y = s > 0 ? Math.PI : 0; group.add(padSign);
    pads[tm] = pad;
    // exit door (green) on the side wall
    const ex = exitDoor(tm);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), green);
    door.position.set(ex.x - Math.sign(ex.x) * 0.02, 1.2, ex.z); door.rotation.y = ex.x > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(door);
    const exSign = canvasPlane(1.6, 0.4, 256);
    exSign.ctx.fillStyle = '#0a2010'; exSign.ctx.fillRect(0, 0, 256, 64); exSign.ctx.fillStyle = '#60ff90';
    exSign.ctx.font = 'bold 34px sans-serif'; exSign.ctx.textAlign = 'center'; exSign.ctx.fillText('EXIT TO HUB', 128, 44); exSign.tex.needsUpdate = true;
    exSign.position.set(ex.x - Math.sign(ex.x) * 0.03, 2.65, ex.z); exSign.rotation.y = door.rotation.y; group.add(exSign);
    // score sign on the back wall
    const sign = canvasPlane(7, 2.2, 700);
    sign.position.set(0, 3.0, s * (30 - 0.03)); sign.rotation.y = s > 0 ? Math.PI : 0; group.add(sign);
    signs[tm] = sign;
    // team banners
    for (const x of [-12, -6, 6, 12]) place(new THREE.BoxGeometry(1.2, 2.2, 0.03), teamGlow[tm], x, 2.6, s * (30 - 0.05));
  }

  // The middle: crates, walls, the tower, pipes.
  for (const [x0, z0, x1, z1, h, kind] of OBSTACLES) {
    if (kind === 'crate') {
      box(x0, 0, z0, x1, h, z1, wood);
      // dark planks on the sides
      place(new THREE.BoxGeometry(x1 - x0 + 0.02, 0.08, z1 - z0 + 0.02), woodD, (x0 + x1) / 2, h * 0.5, (z0 + z1) / 2);
      place(new THREE.BoxGeometry(x1 - x0 + 0.02, 0.08, z1 - z0 + 0.02), woodD, (x0 + x1) / 2, h - 0.04, (z0 + z1) / 2);
    } else if (kind === 'wall') {
      box(x0, 0, z0, x1, h, z1, wallM);
      place(new THREE.BoxGeometry(x1 - x0 + 0.02, 0.1, z1 - z0 + 0.02), rust, (x0 + x1) / 2, 0.05, (z0 + z1) / 2);
    } else {
      // the tower: a rusty water tank on legs in the middle (walk under, climb the legs)
      for (const [lx, lz] of [[x0, z0], [x1 - 0.2, z0], [x0, z1 - 0.2], [x1 - 0.2, z1 - 0.2]]) box(lx, 0, lz, lx + 0.2, h, lz + 0.2, metal);
      box(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.15, z1 + 0.3, dark);
      place(new THREE.CylinderGeometry(1.6, 1.6, 2, 16), rust, 0, h + 1.15, 0);
      solid(-1.6, h + 0.15, -1.6, 1.6, h + 2.15, 1.6);
    }
  }
  for (const [x0, z0, x1, z1, y] of PIPES) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    place(new THREE.CylinderGeometry(0.12, 0.12, len, 8), metal, (x0 + x1) / 2, y, (z0 + z1) / 2, Math.PI / 2, Math.atan2(x1 - x0, z1 - z0), 0);
    solid(Math.min(x0, x1) - 0.12, y - 0.12, Math.min(z0, z1) - 0.12, Math.max(x0, x1) + 0.12, y + 0.12, Math.max(z0, z1) + 0.12);
    // brackets down to the ground at the ends
    for (const [px, pz] of [[x0, z0], [x1, z1]]) place(new THREE.BoxGeometry(0.08, y, 0.08), dark, px, y / 2, pz);
  }
  for (const [x, z] of COLUMNS) {
    place(new THREE.CylinderGeometry(0.4, 0.4, 3.4, 12), rust, x, 1.7, z);
    place(new THREE.CylinderGeometry(0.46, 0.46, 0.15, 12), dark, x, 2.6, z);
    solid(x - 0.4, 0, z - 0.4, x + 0.4, 3.4, z + 0.4);
  }
  // bones and junk on the ground (looks only)
  const bone = L(0xd8d0b8);
  for (let k = 0; k < 40; k++) {
    const x = X0 + 1 + Math.random() * 28, z = -19 + Math.random() * 38;
    place(new THREE.CylinderGeometry(0.03, 0.03, 0.3 + Math.random() * 0.2, 5), bone, x, 0.03, z, Math.PI / 2, Math.random() * 6, 0);
  }

  for (const [mat, geos] of pending) { const m = new THREE.Mesh(mergeGeometries(geos), mat); group.add(m); }

  // Lights: a red glow and a blue glow at the bases, a sick green one in the middle.
  const lights = [];
  for (const [c, z, i] of [[0xff2020, 25, 30], [0x3060ff, -25, 30], [0x60ff80, 0, 18]]) {
    const l = new THREE.PointLight(c, i, 32, 1.4); l.position.set(0, 4.5, z); group.add(l); lights.push(l);
  }
  const amb = new THREE.HemisphereLight(0x405070, 0x100808, 0.9); group.add(amb);

  // The orbs (glowing jars of light).
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xfff07a });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending });
  const orbGeo = new THREE.IcosahedronGeometry(0.16, 1), haloGeo = new THREE.SphereGeometry(0.32, 12, 8);
  const makeOrb = (scale = 1) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(orbGeo, orbMat)); g.add(new THREE.Mesh(haloGeo, haloMat));
    g.scale.setScalar(scale); return g;
  };
  const orbs = [];
  for (let i = 0; i < ITEM_SPOTS.length; i++) { const o = makeOrb(); o.visible = false; group.add(o); orbs.push(o); }
  // beams over the orbs so you can find them in the fog
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe070, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beams = orbs.map((o) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 7, 8, 1, true), beamMat); b.position.y = 3.6; o.add(b); return b; });

  return { O, W, group, colliders, pads, signs, orbs, beams, lights, makeOrb, teamGlow };
}

// ---- The game -------------------------------------------------------------------
// h: { hud, sound, scene, pulse(i,s,ms), earn(n, why), teleport(worldPoint), goHub(),
//      send(msg), myId(), players() -> [{ id, head }], setLook('monster'|'survivor'),
//      makeSurvivor(colorIndex), makeMonster(look), caughtFx() }
export class Mvm {
  constructor(world, h) {
    this.w = world; this.h = h;
    this.active = false;
    this.nav = null;
    this.st = this.freshState();
    this.bots = new Map();     // id -> { pos, yaw, mv, goal, think, model, shown, wait }
    this.markers = new Map();  // id -> marker sprite group
    this.lastSnap = 0;
    this.sendT = 0;
    this.pickAsk = new Map();
    this.myLook = 'survivor';
    this.safeT = 0;
    this.caughtT = 0;
    this.lastPhase = '';
    this.signKey = '';
    this.paid = false;
  }

  get myId() { return this.h.myId?.() || 'me'; }
  get me() { return this.st.ro[this.myId]; }
  get leader() {
    const ids = [this.myId, ...(this.h.players?.() || []).map((p) => p.id)];
    return ids.sort()[0];
  }
  get isLeader() { return this.leader === this.myId; }
  freshState() {
    return { ph: 'warm', tl: WARM_TIME, sc: [0, 0], it: ITEM_SPOTS.slice(0, ITEM_COUNT).map(() => [0, 0, 0]), ro: {}, bp: {}, wn: '', g: Date.now() };
  }

  enter() {
    this.active = true; this.w.group.visible = true;
    if (!this.nav) this.nav = buildNav(this.w.colliders, this.w.O);
    this.st = this.freshState();
    this.resetItems();
    this.lastSnap = 0; this.paid = false; this.lastPhase = ''; this.safeT = SAFE_TIME;
    this.setLook('survivor');
    const others = this.h.players?.() || [];
    this.enterAt = performance.now(); this.myTeam = '';
    this.joining = others.length > 0;
    if (others.length) this.ask({ q: 'join' });
    if (this.isLeader && !this.joining) this.st.ro = fillRoster({}, [this.myId, ...others.map((p) => p.id)]);
    this.goHome();
    this.h.hud.announce(['MONSTER VS MONSTER', 'Grab the glowing orbs · bring them to your base', 'Your monster guards you. Theirs hunts you.'], 6, '#ffd060');
  }
  leave() {
    this.active = false; this.w.group.visible = false;
    for (const b of this.bots.values()) b.model?.removeFrom(this.h.scene);
    this.bots.clear();
    for (const m of this.markers.values()) this.h.scene.remove(m);
    this.markers.clear();
    this.setLook('survivor');
  }
  setLook(l) { if (this.myLook !== l) { this.myLook = l; this.h.setLook?.(l); } }
  goHome() {
    const me = this.me;
    const tm = me?.tm || 'r';
    const k = Object.keys(this.st.ro).filter((id) => this.st.ro[id].tm === tm && !this.st.ro[id].bot).sort().indexOf(this.myId);
    const p = spawnFor(tm, Math.max(0, k));
    this.h.teleport(this.w.W(p.x, 0, p.z));
  }
  resetItems() {
    // pick ITEM_COUNT different spots
    const spots = ITEM_SPOTS.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, ITEM_COUNT);
    this.st.it = spots.map((s) => [ITEM_SPOTS[s][0], ITEM_SPOTS[s][1], 1]);
    this.itemTimers = this.st.it.map(() => 0);
  }
  respawnItem(i) {
    const used = new Set(this.st.it.filter((o) => o[2]).map((o) => `${o[0]},${o[1]}`));
    const free = ITEM_SPOTS.filter((s) => !used.has(`${s[0]},${s[1]}`));
    const s = free[Math.floor(Math.random() * free.length)] || ITEM_SPOTS[i];
    this.st.it[i] = [s[0], s[1], 1];
  }

  // ---- Messages -------------------------------------------------------------------
  ask(req) {
    req.w = this.myId;
    if (this.isLeader) this.handle(req);
    else this.h.send?.({ t: 'mv', ...req, to: this.leader });
  }
  onMessage(m) {
    if (!this.active) return;
    if (m.s) {
      if (m.w === this.myId || this.isLeader && m.w > this.myId) return;
      this.applySnap(m.s);
      return;
    }
    if (m.q && this.isLeader) this.handle(m);
  }
  // The leader's side: someone asks for something.
  handle(m) {
    const st = this.st, id = String(m.w || '');
    if (!id) return;
    if (m.q === 'join') { if (!st.ro[id]) st.ro = fillRoster(st.ro, [...Object.keys(st.ro).filter((k) => !st.ro[k].bot), id]); return; }
    const r = st.ro[id];
    if (!r) return;
    if (m.q === 'pick') {
      const it = st.it[m.i];
      if (st.ph !== 'play' || !it || !it[2] || r.rl !== 's' || r.c >= MAX_CARRY) return;
      it[2] = 0; this.itemTimers[m.i] = ITEM_RESPAWN; r.c++;
    } else if (m.q === 'drop') {
      if (st.ph !== 'play' || r.c <= 0 || r.rl !== 's') return;
      st.sc[r.tm === 'r' ? 0 : 1] += r.c; r.c = 0;
      this.h.onEvent?.('score', r.tm);
    } else if (m.q === 'caught') {
      const by = st.ro[m.by];
      if (!by || by.tm === r.tm || by.rl !== 'm') return;
      if (r.c > 0 && st.ph === 'play') st.sc[by.tm === 'r' ? 0 : 1] += r.c;
      r.c = 0;
    } else if (m.q === 'mon') {
      if (st.ph !== 'warm') return;
      const mate = Object.entries(st.ro).find(([k, o]) => o.tm === r.tm && o.rl === 'm' && !o.bot && k !== id);
      if (mate) return;     // a friend is already your monster
      for (const [k, o] of Object.entries(st.ro)) if (o.tm === r.tm && o.rl === 'm' && o.bot) delete st.ro[k];
      r.rl = 'm';
      st.ro = fillRoster(st.ro, Object.keys(st.ro).filter((k) => !st.ro[k].bot));
    } else if (m.q === 'surv') {
      if (st.ph !== 'warm') return;
      r.rl = 's';
      st.ro = fillRoster(st.ro, Object.keys(st.ro).filter((k) => !st.ro[k].bot));
    }
    this.sendT = 0;
  }
  snap() {
    const st = this.st;
    const bp = {};
    for (const [id, b] of this.bots) bp[id] = [+b.pos.x.toFixed(2), +b.pos.z.toFixed(2), +b.yaw.toFixed(2), b.mv ? 1 : 0, b.wait > 0 ? 1 : 0];
    return { ph: st.ph, tl: +st.tl.toFixed(1), sc: st.sc, it: st.it, ro: st.ro, bp, wn: st.wn, g: st.g };
  }
  applySnap(s) {
    const st = this.st;
    st.ph = s.ph; st.tl = +s.tl || 0; st.sc = s.sc || [0, 0]; st.it = s.it || []; st.ro = s.ro || {}; st.wn = s.wn || ''; st.g = s.g;
    st.bp = s.bp || {};
    if (!this.itemTimers || this.itemTimers.length !== st.it.length) this.itemTimers = st.it.map(() => ITEM_RESPAWN / 2);
    this.lastSnap = performance.now();
    this.joining = false;
  }

  // ---- Every frame --------------------------------------------------------------------
  // s: { dt, t, head (world), hands: [{ pos } | null] }  ->  wrist lines
  update(s) {
    if (!this.active) return null;
    const w = this.w, st = this.st;
    const L = (p) => p.clone().sub(w.O);
    const lh = L(s.head);
    const others = this.h.players?.() || [];
    const leading = this.isLeader;
    // Just came in while others are here: wait for their game before leading.
    if (this.joining && performance.now() - this.enterAt > 2000) this.joining = false;
    if (leading && !this.joining) this.lead(s, others);

    const me = this.me;
    // I'm not on a team yet (just came in): ask again now and then.
    if (!me) { this.joinT = (this.joinT || 0) - s.dt; if (this.joinT <= 0) { this.joinT = 1; this.ask({ q: 'join' }); } }
    // Look like what I am; go to my base when I get (or change) a team.
    this.setLook(me?.rl === 'm' ? 'monster' : 'survivor');
    if (me && me.tm !== this.myTeam) { this.myTeam = me.tm; this.goHome(); this.h.hud.toast?.(`You are on the ${TEAM_NAME[me.tm]} team`); }

    // Bots that the leader runs: show them where it says.
    this.syncBots(s.dt);
    this.drawOrbs(s.t);
    this.drawMarkers(s, others);
    this.drawSigns();

    // Phase changes (everyone): announcements.
    if (st.ph !== this.lastPhase) {
      const was = this.lastPhase; this.lastPhase = st.ph;
      if (st.ph === 'warm' && was) { this.paid = false; this.goHome(); this.h.hud.announce(['NEW GAME IN 15 s', 'Stand on the purple pad to be your team\'s monster'], 4, '#d090ff'); }
      if (st.ph === 'play') {
        this.paid = false; this.safeT = SAFE_TIME;
        if (was) this.goHome();
        this.h.sound.chime?.();
        const tm = me?.tm || 'r';
        this.h.hud.announce(me?.rl === 'm'
          ? [`YOU ARE THE ${TEAM_NAME[tm]} MONSTER`, `Hunt the ${TEAM_NAME[other(tm)]} survivors`, 'Guard your team']
          : [`GO, ${TEAM_NAME[tm]} TEAM!`, 'Grab orbs (up to 3) · bring them home', `Run from the ${TEAM_NAME[other(tm)]} monster`], 4, TEAM_CSS[tm]);
      }
      if (st.ph === 'end' && was === 'play') {
        const wn = st.wn, tm = me?.tm;
        this.h.hud.announce(wn ? [`${TEAM_NAME[wn]} TEAM WINS!`, `${st.sc[0]} - ${st.sc[1]}`, wn === tm ? 'Well played!' : 'Next time...'] : ['A DRAW!', `${st.sc[0]} - ${st.sc[1]}`], 6, wn ? TEAM_CSS[wn] : '#ffffff');
        if (!this.paid && tm) {
          this.paid = true;
          const win = wn && wn === tm;
          this.h.earn?.(win ? WIN_COINS + PLAY_COINS : PLAY_COINS, win ? 'Your team won' : 'Played Monster vs Monster');
          if (win) this.h.onEvent?.('win');
        }
      }
    }

    // Exit doors (any time).
    for (const tm of TEAMS) { const e = exitDoor(tm); if (Math.hypot(lh.x - e.x, lh.z - e.z) < 0.9 && lh.y < 3) { this.h.goHub(); return null; } }

    if (me) {
      // Warmup: the monster pad.
      if (st.ph === 'warm') {
        const mp = monsterPad(me.tm);
        const on = Math.hypot(lh.x - mp.x, lh.z - mp.z) < 0.8;
        if (on && me.rl !== 'm' && !this.padLatch) { this.padLatch = true; this.ask({ q: 'mon' }); this.h.pulse?.(0, 0.6, 120); this.h.pulse?.(1, 0.6, 120); }
        // ...and the team's drop ring to be a survivor again
        const back = me.rl === 'm' && Math.hypot(lh.x - dropPad(me.tm).x, lh.z - dropPad(me.tm).z) < 1.4;
        if (back && performance.now() - (this.survAt || 0) > 1000) { this.survAt = performance.now(); this.ask({ q: 'surv' }); }
        if (!on) this.padLatch = false;
      }
      this.safeT = Math.max(0, this.safeT - s.dt);
      if (st.ph === 'play' && me.rl === 's') {
        // Pick up orbs with a hand (or your head).
        const pts = [lh, ...s.hands.filter(Boolean).map((hd) => L(hd.pos))];
        st.it.forEach((it, i) => {
          if (!it[2] || me.c >= MAX_CARRY) return;
          const op = new THREE.Vector3(it[0], 0.55, it[1]);
          if (!pts.some((p) => p.distanceTo(op) < PICK_R + 0.1 || (p === lh && Math.hypot(p.x - op.x, p.z - op.z) < 0.5 && p.y < 1.6))) return;
          const at = this.pickAsk.get(i) || 0;
          if (performance.now() - at < 400) return;
          this.pickAsk.set(i, performance.now());
          this.ask({ q: 'pick', i });
          this.h.sound.beep?.(880, 0.08, 0.1);
          this.h.pulse?.(0, 0.4, 60); this.h.pulse?.(1, 0.4, 60);
        });
        // Bring them home.
        if (me.c > 0 && inBase(me.tm, lh.z) && performance.now() - (this.dropAt || 0) > 500) { this.dropAt = performance.now(); this.ask({ q: 'drop' }); this.h.sound.chime?.(); this.h.hud.toast?.(`+${me.c} for ${TEAM_NAME[me.tm]}!`); }
        // Caught by the other team's monster?
        if (this.safeT <= 0 && !inBase(me.tm, lh.z)) {
          for (const mon of this.monsters(other(me.tm), others)) {
            if (Math.hypot(mon.p.x - lh.x, mon.p.z - lh.z) < CATCH_R * (mon.bot ? 1 : 1.15) && Math.abs(mon.p.y - lh.y) < 2.2) {
              this.ask({ q: 'caught', by: mon.id });
              this.safeT = SAFE_TIME + 1;
              this.h.caughtFx?.();
              this.h.hud.announce(['CAUGHT!', me.c ? `You dropped ${me.c} orb${me.c > 1 ? 's' : ''}` : 'Back to your base...'], 2.5, '#ff3030');
              this.h.onEvent?.('caught');
              setTimeout(() => { if (this.active) this.goHome(); }, 900);
              break;
            }
          }
        }
      }
    }

    // Wrist.
    const tl = Math.max(0, Math.ceil(st.tl));
    const clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
    const line1 = `RED ${st.sc[0]} - ${st.sc[1]} BLUE  ${st.ph === 'warm' ? 'starts ' : ''}${clock}`;
    const line2 = !me ? 'Joining...' : st.ph === 'warm' ? (me.rl === 'm' ? `You: ${TEAM_NAME[me.tm]} MONSTER` : `You: ${TEAM_NAME[me.tm]} · purple pad = monster`)
      : me.rl === 'm' ? `${TEAM_NAME[me.tm]} MONSTER · hunt ${TEAM_NAME[other(me.tm)]}` : `Carrying ${me.c}/${MAX_CARRY}${me.c ? ' · go home!' : ''}`;
    return [line1, line2, me ? TEAM_CSS[me.tm] : '#ffffff'];
  }

  // Monsters of a team, with where they are (arena coords). others: human players.
  monsters(tm, others) {
    const out = [];
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (r.tm !== tm || r.rl !== 'm') continue;
      if (r.bot) { const b = this.bots.get(id); if (b) out.push({ id, p: b.pos, bot: true }); continue; }
      if (id === this.myId) { if (this.lastHead) out.push({ id, p: this.lastHead, bot: false }); continue; }
      const o = others.find((p) => p.id === id);
      if (o) out.push({ id, p: o.head.clone().sub(this.w.O), bot: false });
    }
    return out;
  }
  survivors(tm, others) {
    const out = [];
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (r.tm !== tm || r.rl !== 's') continue;
      if (r.bot) { const b = this.bots.get(id); if (b && b.wait <= 0) out.push({ id, p: b.pos, bot: true, c: r.c }); continue; }
      if (id === this.myId) { if (this.lastHead) out.push({ id, p: this.lastHead, bot: false, c: r.c }); continue; }
      const o = others.find((p) => p.id === id);
      if (o) out.push({ id, p: o.head.clone().sub(this.w.O), bot: false, c: r.c });
    }
    return out;
  }

  // ---- The leader runs the game ---------------------------------------------------------
  lead(s, others) {
    const st = this.st;
    this.lastHead = s.head.clone().sub(this.w.O);
    // Players come and go: fix the roster.
    const ids = [this.myId, ...others.map((p) => p.id)];
    const humansNow = Object.keys(st.ro).filter((k) => !st.ro[k].bot);
    if (ids.some((id) => !st.ro[id]) || humansNow.some((id) => !ids.includes(id))) st.ro = fillRoster(Object.fromEntries(Object.entries(st.ro).filter(([k, o]) => o.bot || ids.includes(k))), ids);
    // Clock.
    st.tl -= s.dt;
    if (st.tl <= 0) {
      if (st.ph === 'warm') { st.ph = 'play'; st.tl = PLAY_TIME; st.sc = [0, 0]; st.wn = ''; this.resetItems(); for (const r of Object.values(st.ro)) r.c = 0; this.placeBots(); }
      else if (st.ph === 'play') { st.ph = 'end'; st.tl = END_TIME; st.wn = winner(st.sc); }
      else { st.ph = 'warm'; st.tl = WARM_TIME; for (const r of Object.values(st.ro)) r.c = 0; this.placeBots(); }
    }
    // Orbs come back.
    if (this.itemTimers) st.it.forEach((it, i) => { if (!it[2] && (this.itemTimers[i] -= s.dt) <= 0) this.respawnItem(i); });
    // AI.
    this.brains(s.dt, others);
    // Tell everyone.
    this.sendT -= s.dt;
    if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: 'mv', s: this.snap(), w: this.myId }); }
  }
  placeBots() {
    const counts = { r: 0, b: 0 };
    for (const [id, r] of Object.entries(this.st.ro)) {
      if (!r.bot) continue;
      const b = this.bots.get(id); if (!b) continue;
      b.pos.copy(botSpawn(r.tm, counts[r.tm]++)); b.wait = 0; b.goal = null;
    }
  }
  brains(dt, others) {
    const st = this.st, nav = this.nav;
    for (const [id, r] of Object.entries(st.ro)) {
      if (!r.bot) continue;
      let b = this.bots.get(id);
      if (!b) b = this.addBot(id, r);
      b.mv = false;
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) b.pos.copy(botSpawn(r.tm, Math.floor(Math.random() * 4))); continue; }
      if (st.ph !== 'play') continue;
      b.think -= dt;
      let target = null, speed = r.rl === 'm' ? BOT_MON_SPEED : BOT_SURV_SPEED;
      if (r.rl === 'm') {
        // Hunt the nearest enemy survivor that is out of their base (and on the ground).
        let best = null, bd = 1e9;
        for (const v of this.survivors(other(r.tm), others)) {
          // (no camping: the AI leaves survivors alone near their own base)
          if (v.p.z * baseSign(other(r.tm)) > CAMP_Z || v.p.y > 2.4) continue;
          const d = Math.hypot(v.p.x - b.pos.x, v.p.z - b.pos.z) - (v.c ? 3 : 0);
          if (d < bd) { bd = d; best = v; }
        }
        if (best && bd < 20) {
          target = best.p;
          if (best.bot && Math.hypot(best.p.x - b.pos.x, best.p.z - b.pos.z) < CATCH_R) this.botCatch(id, best.id);
        } else {
          // Patrol: guard the orbs nearest your own half's side of the middle.
          if (!b.goal || b.think <= 0 || Math.hypot(b.goal.x - b.pos.x, b.goal.z - b.pos.z) < 1) {
            const live = st.it.filter((it) => it[2]);
            const pick = live.length ? live[Math.floor(Math.random() * live.length)] : [0, 0];
            b.goal = new THREE.Vector3(pick[0], 0, pick[1]); b.think = 4;
          }
          target = b.goal; speed *= 0.6;
        }
      } else {
        // Survivor: run from the enemy monster, else get orbs, else go home.
        let threat = null, td = 1e9;
        for (const mon of this.monsters(other(r.tm), others)) { const d = Math.hypot(mon.p.x - b.pos.x, mon.p.z - b.pos.z); if (d < td) { td = d; threat = mon.p; } }
        const home = dropPad(r.tm);
        if (threat && td < 5.5 && !inBase(r.tm, b.pos.z) && b.pos.z * baseSign(r.tm) < CAMP_Z) {
          const fp = fleePoint(nav, b.pos, threat, r.tm);
          b.pos.copy(stepToward(b.pos, fp, speed * 1.05, dt));
          b.yaw = Math.atan2(fp.x - b.pos.x, fp.z - b.pos.z); b.mv = true;
          continue;
        }
        // the nearest orb that a teammate isn't already going for
        const taken = new Set([...this.bots].filter(([k, o]) => k !== id && o.tm === r.tm && o.orb >= 0).map(([, o]) => o.orb));
        let near = -1, nd = 1e9;
        st.it.forEach((it, i) => { if (!it[2] || taken.has(i)) return; const d = Math.hypot(it[0] - b.pos.x, it[1] - b.pos.z); if (d < nd) { nd = d; near = i; } });
        b.orb = -1;
        const homeD = Math.hypot(home.x - b.pos.x, home.z - b.pos.z);
        if (r.c >= MAX_CARRY || (r.c > 0 && (near < 0 || nd > homeD * 0.8 || r.c >= 2)) || near < 0) target = r.c > 0 || near < 0 ? home : null;
        if (!target && near >= 0) {
          target = new THREE.Vector3(st.it[near][0], 0, st.it[near][1]); b.orb = near;
          if (nd < PICK_R + 0.3) { this.handle({ q: 'pick', i: near, w: id }); }
        }
        if (r.c > 0 && inBase(r.tm, b.pos.z)) this.handle({ q: 'drop', w: id });
        if (!target) target = home;
      }
      const np = nextPoint(nav, b.pos, target);
      const next = stepToward(b.pos, np, speed, dt);
      if (next.distanceToSquared(b.pos) > 1e-8) { b.yaw = Math.atan2(next.x - b.pos.x, next.z - b.pos.z); b.mv = true; }
      b.pos.copy(next);
    }
    // The leader's own monster (a human) catching AI survivors.
    for (const tm of TEAMS) for (const mon of this.monsters(tm, others)) {
      if (mon.bot) continue;
      for (const v of this.survivors(other(tm), others)) {
        if (!v.bot || inBase(other(tm), v.p.z)) continue;
        if (Math.hypot(v.p.x - mon.p.x, v.p.z - mon.p.z) < CATCH_R * 1.3 && Math.abs(mon.p.y - 0.9) < 2.2) this.botCatch(mon.id, v.id);
      }
    }
  }
  botCatch(monId, survId) {
    const b = this.bots.get(survId); if (!b || b.wait > 0) return;
    this.handle({ q: 'caught', by: monId, w: survId });
    b.wait = 3;   // gone for a moment, then back at its base
    this.h.onEvent?.('botcaught');
  }
  addBot(id, r) {
    const k = [...this.bots.values()].filter((b) => b.tm === r.tm).length;
    const b = { tm: r.tm, rl: r.rl, pos: botSpawn(r.tm, k), yaw: 0, mv: false, goal: null, think: 0, wait: 0, model: null, shown: new THREE.Vector3(), look: '' };
    this.bots.set(id, b);
    return b;
  }

  // Bots: the leader moves them; everyone else follows the snapshot. Draw them all.
  syncBots(dt) {
    const st = this.st;
    if (!this.isLeader) {
      for (const [id, p] of Object.entries(st.bp || {})) {
        const r = st.ro[id]; if (!r) continue;
        let b = this.bots.get(id); if (!b) b = this.addBot(id, r);
        b.pos.set(+p[0], 0, +p[1]); b.yaw = +p[2] || 0; b.mv = !!p[3]; b.wait = p[4] ? 1 : 0;
      }
    }
    for (const [id, b] of this.bots) {
      const r = st.ro[id];
      if (!r || !r.bot || (!this.isLeader && !st.bp?.[id])) { b.model?.removeFrom(this.h.scene); this.bots.delete(id); continue; }
      const look = r.rl === 'm' ? `m:${r.tm}` : `s:${r.tm}`;
      if (b.look !== look) {
        b.model?.removeFrom(this.h.scene);
        b.model = r.rl === 'm' ? this.h.makeMonster?.(MON_LOOK[r.tm]) : this.h.makeSurvivor?.(SURV_COLOR[r.tm]);
        b.model?.addTo(this.h.scene); b.look = look; b.tm = r.tm; b.rl = r.rl;
        b.shown.copy(this.w.W(b.pos.x, 0, b.pos.z));
      }
      if (!b.model) continue;
      const gone = b.wait > 0;
      b.model.root.visible = !gone;
      if (gone) continue;
      const target = this.w.W(b.pos.x, 0, b.pos.z);
      if (b.shown.distanceTo(target) > 4) b.shown.copy(target);
      b.shown.lerp(target, 1 - Math.exp(-dt * 12));
      b.model.update(dt, b.shown, new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)), b.mv ? (r.rl === 'm' ? BOT_MON_SPEED : BOT_SURV_SPEED) : 0);
    }
  }

  drawOrbs(t) {
    const st = this.st;
    this.w.orbs.forEach((o, i) => {
      const it = st.it[i];
      o.visible = !!(it && it[2] && st.ph === 'play');
      if (o.visible) { o.position.set(it[0], 0.55 + Math.sin(t * 2 + i) * 0.08, it[1]); o.rotation.y = t + i; }
    });
  }

  // A team-coloured diamond over every player's head (and the orbs they carry).
  drawMarkers(s, others) {
    const st = this.st, seen = new Set();
    for (const [id, r] of Object.entries(st.ro)) {
      let p = null;
      if (r.bot) { const b = this.bots.get(id); if (b && b.model?.root.visible) p = b.shown.clone().setY(r.rl === 'm' ? 2.9 : 1.55); }
      else if (id !== this.myId) { const o = others.find((q) => q.id === id); if (o) p = o.head.clone().setY(o.head.y + (r.rl === 'm' ? 1.0 : 0.55)); }
      if (!p) continue;
      seen.add(id);
      let m = this.markers.get(id);
      const key = `${r.tm}${r.rl}${r.c}`;
      if (!m || m.key !== key) {
        if (m) this.h.scene.remove(m);
        m = new THREE.Group(); m.key = key;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(r.rl === 'm' ? 0.2 : 0.12), new THREE.MeshBasicMaterial({ color: TEAM_COLOR[r.tm] }));
        gem.scale.y = 1.5; m.add(gem);
        for (let k = 0; k < r.c; k++) { const o = this.w.makeOrb(0.5); o.children[1].visible = false; o.position.set((k - (r.c - 1) / 2) * 0.2, 0.28, 0); m.add(o); }
        this.h.scene.add(m); this.markers.set(id, m);
      }
      m.position.copy(p); m.rotation.y = s.t * 2;
    }
    for (const [id, m] of this.markers) if (!seen.has(id)) { this.h.scene.remove(m); this.markers.delete(id); }
    // remember my head (for the leader's catch checks)
    this.lastHead = s.head.clone().sub(this.w.O);
  }

  drawSigns() {
    const st = this.st;
    const tl = Math.max(0, Math.ceil(st.tl));
    const key = `${st.ph}|${tl}|${st.sc}|${st.wn}`;
    if (key === this.signKey) return;
    this.signKey = key;
    for (const tm of TEAMS) {
      const sg = this.w.signs[tm], g = sg.ctx, Wd = sg.c.width, Hd = sg.c.height;
      g.clearRect(0, 0, Wd, Hd);
      g.fillStyle = 'rgba(8,6,6,0.9)'; g.fillRect(0, 0, Wd, Hd);
      g.textAlign = 'center';
      g.font = 'bold 34px sans-serif'; g.fillStyle = TEAM_CSS[tm];
      g.fillText(`${TEAM_NAME[tm]} BASE`, Wd / 2, 42);
      g.font = 'bold 96px sans-serif';
      g.fillStyle = TEAM_CSS.r; g.fillText(String(st.sc[0]), Wd * 0.25, 150);
      g.fillStyle = '#ddd'; g.fillText('-', Wd / 2, 150);
      g.fillStyle = TEAM_CSS.b; g.fillText(String(st.sc[1]), Wd * 0.75, 150);
      g.font = 'bold 34px sans-serif'; g.fillStyle = '#ffe080';
      const clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
      g.fillText(st.ph === 'warm' ? `STARTS IN ${clock}` : st.ph === 'play' ? clock : st.wn ? `${TEAM_NAME[st.wn]} WINS!` : 'DRAW!', Wd / 2, 205);
      sg.tex.needsUpdate = true;
    }
  }
}
