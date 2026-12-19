// HUSH: the HAUNTED ELEVATOR's 25 floors (build 60). Each floor is a room
// in front of the elevator door with one minigame and a time limit.
//
// A floor kind is:
//   init(r, p)          -> g      the floor's state (leader only; plain JSON, sent to everyone)
//   build(B, g, p)      -> v      draw it (everyone), v.update(g, f) every frame
//   local(g, f, v, p)   -> [acts] what I did this frame (touches...) -> sent to the leader
//   act(g, a, who, p)             the leader applies one act
//   step(g, dt, f, p)             the leader runs monsters, timers...
//   timeWin: true                 surviving until the time runs out wins
// g always has: win, fail, out ({ id: 1 } players caught / fallen this try).
// Coordinates are the elevator's local ones: the room is x -8..8, z -17.3..-1.3,
// the elevator car is x -1.3..1.3, z -1.3..1.3 (its door at z -1.3).
// f (every frame): { dt, t, me, head, look, hands: [{ pos, trig } | null], players: [{ id, head }] }
import * as THREE from '../lib/three/three.module.js';

export const ROOM = { x0: -8, x1: 8, z0: -17.3, z1: -1.3, h: 6 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const randIn = (r, a, b) => a + r() * (b - a);
function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const flat = (a, x, z) => Math.hypot(a.x - x, a.z - z);
export const inRoom = (p) => p.z < ROOM.z1 - 0.2;

// Is a hand (or the head) of mine touching point (x, y, z)?
export function touching(f, x, y, z, r = 0.3, head = true) {
  for (const h of f.hands) if (h && Math.hypot(h.pos.x - x, h.pos.y - y, h.pos.z - z) < r) return true;
  return head && Math.hypot(f.head.x - x, f.head.y - y, f.head.z - z) < r + 0.1;
}
// Ask for something once (not every frame while you keep touching it).
function once(v, key, ms = 500) {
  v.asked = v.asked || new Map();
  const now = performance.now(), at = v.asked.get(key) || 0;
  if (now - at < ms) return false;
  v.asked.set(key, now); return true;
}
// Buttons: press = a hand comes within r of it (each hand has to come away first).
function pressed(f, v, pads, r = 0.13) {
  v.latch = v.latch || [-1, -1];
  for (let i = 0; i < 2; i++) {
    const h = f.hands[i];
    if (!h) { v.latch[i] = -1; continue; }
    let near = -1;
    pads.forEach((p, j) => { if (Math.hypot(h.pos.x - p[0], h.pos.y - p[1], h.pos.z - p[2]) < r) near = j; });
    if (near >= 0 && v.latch[i] !== near) { v.latch[i] = near; return near; }
    if (near < 0 && pads.every((p) => Math.hypot(h.pos.x - p[0], h.pos.y - p[1], h.pos.z - p[2]) > r + 0.08)) v.latch[i] = -1;
  }
  return -1;
}

// ---- Monsters that chase (the leader moves them) ------------------------------------
// g.m: [[x, z, yaw, moving]]; g.mw: wander goals; rects: [[x0, z0, x1, z1]] to walk around.
export function blocked(x, z, rects, r = 0.35) {
  if (x < ROOM.x0 + r || x > ROOM.x1 - r || z < ROOM.z0 + r || z > ROOM.z1 - 0.5) return true;
  for (const q of rects) if (x > q[0] - r && x < q[2] + r && z > q[1] - r && z < q[3] + r) return true;
  return false;
}
export function slide(x, z, tx, tz, step, rects) {
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
  if (d < 1e-4) return [x, z];
  const k = Math.min(d, step) / d;
  for (const [ax, az] of [[dx * k, dz * k], [Math.sign(dx) * Math.min(Math.abs(dx), step), 0], [0, Math.sign(dz) * Math.min(Math.abs(dz), step)]]) {
    if (Math.abs(ax) + Math.abs(az) < 1e-6) continue;
    if (!blocked(x + ax, z + az, rects)) return [x + ax, z + az];
  }
  return [x, z];
}
export function chase(g, dt, f, speed, rects = [], r = Math.random) {
  g.mw = g.mw || g.m.map(() => [0, -9]);
  g.m.forEach((m, i) => {
    let best = null, bd = 1e9;
    for (const p of f.players) {
      if (g.out[p.id] || !inRoom(p.head) || p.head.y > 2.6) continue;
      const d = flat(p.head, m[0], m[1]);
      if (d < bd) { bd = d; best = p.head; }
    }
    let tx, tz, sp = speed;
    if (best) { tx = best.x; tz = best.z; }
    else {
      const w = g.mw[i];
      if (Math.hypot(w[0] - m[0], w[1] - m[1]) < 0.6) { w[0] = randIn(r, -6.5, 6.5); w[1] = randIn(r, -16, -4); }
      tx = w[0]; tz = w[1]; sp = speed * 0.5;
    }
    const [nx, nz] = slide(m[0], m[1], tx, tz, sp * dt, rects);
    m[3] = Math.hypot(nx - m[0], nz - m[1]) > 1e-4 ? 1 : 0;
    if (m[3]) m[2] = Math.atan2(nx - m[0], nz - m[1]);
    m[0] = nx; m[1] = nz;
    // stuck in a corner: pick a new way
    if (!m[3] && !best) g.mw[i] = [randIn(r, -6.5, 6.5), randIn(r, -16, -4)];
  });
}
export const caught = (g, f, rad = 0.8) => (g.m || []).some((m) => flat(f.head, m[0], m[1]) < rad && f.head.y < 2.4);
// Draw them (everyone).
function monsterViews(B, g, look, size) {
  return (g.m || []).map((m) => ({ model: B.monster(look, size), shown: V(m[0], 0, m[1]) }));
}
function drawMonsters(B, views, g, dt, speed) {
  (g.m || []).forEach((m, i) => {
    const mv = views[i]; if (!mv) return;
    const want = V(m[0], 0, m[1]);
    if (mv.shown.distanceTo(want) > 3) mv.shown.copy(want);
    mv.shown.lerp(want, 1 - Math.exp(-dt * 12));
    mv.model.update(dt, B.W(mv.shown.x, 0, mv.shown.z), V(Math.sin(m[2]), 0, Math.cos(m[2])), m[3] ? speed : 0);
  });
}
const startMonsters = (r, n) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 4, -15.5, 0, 0]);

// A spot in the room for things (away from the door).
const spot = (r, m = 1) => [randIn(r, ROOM.x0 + m, ROOM.x1 - m), randIn(r, ROOM.z0 + m, -3.5)];
// Some crates to hide behind / climb (rects).
function crates(r, n) {
  const out = [];
  for (let k = 0; k < n * 4 && out.length < n; k++) {
    const [x, z] = spot(r, 1.5), w = randIn(r, 0.8, 1.6), d = randIn(r, 0.8, 1.6);
    const q = [x - w / 2, z - d / 2, x + w / 2, z + d / 2, +randIn(r, 0.6, 1.3).toFixed(2)];
    if (Math.abs(x) < 2 && z > -6) continue;           // keep the way out of the elevator clear
    if (out.some((o) => q[0] < o[2] + 1 && q[2] > o[0] - 1 && q[1] < o[3] + 1 && q[3] > o[1] - 1)) continue;
    out.push(q.map((v) => +(+v).toFixed(2)));
  }
  return out;
}
function buildCrates(B, rects) { for (const q of rects) B.crate(q[0], q[1], q[2], q[3], q[4] || 1); }

// ==== The kinds ======================================================================

// COLLECT: touch every glowing thing (maybe with monsters about).
const collect = {
  init(r, p) {
    const rects = crates(r, p.crates ?? 3);
    const it = [];
    for (let k = 0; it.length < p.n && k < 400; k++) {
      const [x, z] = spot(r, 0.8);
      if (blocked(x, z, rects, 0.4)) continue;
      if (it.some((o) => Math.hypot(o[0] - x, o[2] - z) < 1.5)) continue;
      it.push([+x.toFixed(2), +randIn(r, 0.4, 1.1).toFixed(2), +z.toFixed(2), 0]);
    }
    return { rects, it, m: startMonsters(r, p.mons || 0), got: 0 };
  },
  build(B, g, p) {
    buildCrates(B, g.rects);
    const items = g.it.map((o) => { const m = B.item(p.item); m.position.set(o[0], o[1], o[2]); return m; });
    const mons = monsterViews(B, g, p.look || 'pale', p.size || 1);
    return { items, mons, update(g2, f) {
      g2.it.forEach((o, i) => { const m = items[i]; m.visible = !o[3]; m.position.y = o[1] + Math.sin(f.t * 2 + i) * 0.06; m.rotation.y = f.t + i; });
      drawMonsters(B, mons, g2, f.dt, p.speed || 2);
    } };
  },
  local(g, f, v, p) {
    const acts = [];
    g.it.forEach((o, i) => { if (!o[3] && touching(f, o[0], o[1], o[2], 0.32) && once(v, i)) acts.push({ k: 'get', i }); });
    if (caught(g, f, (p.size || 1) * 0.75)) acts.push({ k: 'out' });
    return acts;
  },
  act(g, a) { const o = g.it[a.i]; if (a.k === 'get' && o && !o[3]) { o[3] = 1; g.got++; if (g.got >= g.it.length) g.win = 1; } },
  step(g, dt, f, p) { if (g.m.length) chase(g, dt, f, p.speed || 2, g.rects); },
  progress: (g) => `${g.got} / ${g.it.length}`,
};

// SURVIVE: monsters hunt you; still in the room when time runs out = win.
const survive = {
  timeWin: true,
  init(r, p) { return { rects: crates(r, p.crates ?? 5), m: startMonsters(r, p.mons || 1) }; },
  build(B, g, p) {
    buildCrates(B, g.rects);
    const mons = monsterViews(B, g, p.look || 'hollow', p.size || 1);
    return { update(g2, f) { drawMonsters(B, mons, g2, f.dt, p.speed); } };
  },
  local(g, f, v, p) { return caught(g, f, (p.size || 1) * 0.75) ? [{ k: 'out' }] : []; },
  act() {},
  step(g, dt, f, p) { chase(g, dt, f, p.speed, g.rects); },
  progress: () => 'Stay alive!',
};

// SIMON: watch the coloured buttons light up, then press them in that order.
const SIMON_C = [0xe02020, 0x2060e0, 0x20c040, 0xe0c020];
const SIMON_X = [-0.75, -0.25, 0.25, 0.75];
const SIMON_P = SIMON_X.map((x) => [x, 0.95, -5.85]);
const simon = {
  init(r, p) { return { seq: Array.from({ length: p.n }, () => Math.floor(r() * 4)), pos: 0, ph: 'show', st: -1, lp: [-1, 0], tries: 0 }; },
  build(B, g) {
    B.box(-1.4, 0, -6.3, 1.4, 1.6, -5.9, 0x2a2420);
    const pads = SIMON_P.map((q, i) => { const m = B.mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 20), B.glowMat(SIMON_C[i]), q[0], q[1], q[2] - 0.0); m.rotation.x = Math.PI / 2; return m; });
    const sign = B.label('WATCH... THEN COPY', 2.6, 0.4, { color: '#ffd060' }); sign.position.set(0, 1.85, -5.88);
    return { update(g2, f) {
      const show = g2.ph === 'show' && g2.st >= 0 ? Math.floor(g2.st / 0.8) : -1;
      const on = show >= 0 && g2.st % 0.8 < 0.55 ? g2.seq[show] : -1;
      const flash = performance.now() - (this.lpAt || 0) < 300 ? g2.lp[0] : -1;
      if (g2.lp[1] !== this.lpN) { this.lpN = g2.lp[1]; this.lpAt = performance.now(); }
      pads.forEach((m, i) => { m.material.color.setHex(SIMON_C[i]).multiplyScalar(i === on || i === flash ? 1.6 : 0.3); });
      sign.draw(g2.ph === 'show' ? 'WATCH...' : `YOUR TURN  ${g2.pos} / ${g2.seq.length}`);
    } };
  },
  local(g, f, v) { if (g.ph !== 'input') return []; const b = pressed(f, v, SIMON_P, 0.17); return b >= 0 ? [{ k: 'press', b }] : []; },
  act(g, a) {
    if (a.k !== 'press' || g.ph !== 'input') return;
    g.lp = [a.b, g.lp[1] + 1];
    if (a.b === g.seq[g.pos]) { g.pos++; if (g.pos >= g.seq.length) g.win = 1; }
    else { g.ph = 'show'; g.st = -1; g.pos = 0; g.tries++; g.buzz = (g.buzz || 0) + 1; }
  },
  step(g, dt) { if (g.ph === 'show') { g.st += dt; if (g.st >= g.seq.length * 0.8) { g.ph = 'input'; g.st = 0; } } },
  progress: (g) => (g.ph === 'show' ? 'Watch the buttons' : `${g.pos} / ${g.seq.length}`),
};

// WHACK: heads pop out of holes in a table; hit them.
const HOLES = [];
for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) HOLES.push([-1.5 + i, 0.62, -5.4 - j * 0.9]);
const whack = {
  init(r, p) { return { up: [], hits: 0, next: 0.5, n: p.n, seed: Math.floor(r() * 1e9) }; },
  build(B) {
    B.box(-2.2, 0, -6.2, 2.2, 0.6, -4.6, 0x3a2a1a);
    for (const h of HOLES) { const m = B.mesh(new THREE.CircleGeometry(0.22, 16), B.basic(0x050505), h[0], 0.605, h[2]); m.rotation.x = -Math.PI / 2; }
    const heads = HOLES.map((h) => { const m = B.item('head'); m.position.set(h[0], 0.2, h[2]); return m; });
    return { update(g2, f) {
      heads.forEach((m, i) => { const u = g2.up.find((q) => q[0] === i); const want = u ? 0.82 : 0.35; m.position.y += (want - m.position.y) * Math.min(1, f.dt * 18); m.visible = m.position.y > 0.4; m.rotation.y = Math.sin(f.t * 5 + i) * 0.4; });
    } };
  },
  local(g, f, v) {
    const acts = [];
    for (const [i] of g.up) { const h = HOLES[i]; if (touching(f, h[0], 0.85, h[2], 0.24, false) && once(v, i, 300)) acts.push({ k: 'hit', h: i }); }
    return acts;
  },
  act(g, a) { const k = g.up.findIndex((q) => q[0] === a.h); if (a.k === 'hit' && k >= 0) { g.up.splice(k, 1); g.hits++; if (g.hits >= g.n) g.win = 1; } },
  step(g, dt, f, p) {
    for (const q of g.up) q[1] -= dt;
    g.up = g.up.filter((q) => q[1] > 0);
    g.next -= dt;
    if (g.next <= 0 && g.up.length < 3) {
      const free = HOLES.map((_, i) => i).filter((i) => !g.up.some((q) => q[0] === i));
      g.up.push([free[Math.floor(Math.random() * free.length)], p.stay]);
      g.next = p.every * (0.6 + Math.random() * 0.8);
    }
  },
  progress: (g) => `${g.hits} / ${g.n}`,
};

// FIND THE KEY: open the chests (one has the key), then put it in the lock.
const LOCK = [0, 1.0, -17.15];
const findkey = {
  init(r, p) {
    const ch = [];
    for (let k = 0; ch.length < p.n && k < 300; k++) {
      const [x, z] = spot(r, 1);
      if (ch.some((o) => Math.hypot(o[0] - x, o[1] - z) < 2)) continue;
      if (Math.abs(x) < 1.5 && z > -5) continue;
      ch.push([+x.toFixed(2), +z.toFixed(2), 0]);
    }
    return { ch, key: Math.floor(r() * ch.length), got: 0 };
  },
  build(B, g) {
    const chests = g.ch.map((o) => B.chest(o[0], o[1]));
    const key = B.item('key');
    const lock = B.mesh(new THREE.BoxGeometry(0.4, 0.4, 0.1), B.glowMat(0xffd040), LOCK[0], LOCK[1], LOCK[2]);
    B.box(-1, 0, -17.29, 1, 2.4, -17.2, 0x3a1a10, false);
    const lockSign = B.label('LOCK', 0.8, 0.25, { color: '#ffd040' }); lockSign.position.set(0, 1.4, -17.18); lockSign.draw('LOCK');
    return { update(g2, f) {
      chests.forEach((c, i) => c.open(g2.ch[i][2]));
      const kc = g2.ch[g2.key];
      key.visible = kc[2] === 1 && !g2.got;
      key.position.set(kc[0], 0.9 + Math.sin(f.t * 3) * 0.05, kc[1]); key.rotation.y = f.t * 2;
      lock.material.color.setHex(g2.got ? 0xffd040 : 0x403010).multiplyScalar(g2.got ? 0.6 + 0.4 * Math.sin(f.t * 6) : 1);
    } };
  },
  local(g, f, v) {
    const acts = [];
    g.ch.forEach((o, i) => { if (!o[2] && touching(f, o[0], 0.55, o[1], 0.45) && once(v, `c${i}`)) acts.push({ k: 'open', i }); });
    const kc = g.ch[g.key];
    if (kc[2] && !g.got && touching(f, kc[0], 0.9, kc[1], 0.35) && once(v, 'key')) acts.push({ k: 'key' });
    if (g.got && touching(f, LOCK[0], LOCK[1], LOCK[2], 0.3) && once(v, 'lock')) acts.push({ k: 'lock' });
    return acts;
  },
  act(g, a) {
    if (a.k === 'open' && g.ch[a.i]) { if (!g.ch[a.i][2]) { g.ch[a.i][2] = 1; if (a.i !== g.key) g.boo = (g.boo || 0) + 1; } }
    if (a.k === 'key' && g.ch[g.key][2]) g.got = 1;
    if (a.k === 'lock' && g.got) g.win = 1;
  },
  step() {},
  progress: (g) => (g.got ? 'Put the key in the LOCK' : `Chests opened: ${g.ch.filter((o) => o[2]).length} / ${g.ch.length}`),
};

// RED LIGHT, GREEN LIGHT: a giant doll faces the wall. Move only while it does;
// if it sees you move, you're out. Ring the bell next to it.
const BELL = [1.3, 0.9, -16.3];
const redlight = {
  init(r, p) { return { look: 0, t: randIn(r, 2, 3.5), n: 0 }; },
  build(B, g) {
    const doll = B.doll(2.4); doll.position.set(0, 0, -16.2);
    const bell = B.item('bell'); bell.position.set(...BELL);
    B.box(1.1, 0, -16.5, 1.5, 0.7, -16.1, 0x3a2a1a);
    const light = B.mesh(new THREE.SphereGeometry(0.25, 12, 8), B.glowMat(0x20ff40), 0, 4.8, -16.9);
    return { update(g2, f) {
      const want = g2.look >= 1 ? 0 : Math.PI;
      doll.rotation.y += (want - doll.rotation.y) * Math.min(1, f.dt * (g2.look >= 1 ? 14 : 4));
      light.material.color.setHex(g2.look >= 1 ? 0xff2020 : g2.look > 0 ? 0xffa020 : 0x20ff40);
      bell.rotation.z = Math.sin(f.t * 3) * 0.1;
    } };
  },
  local(g, f, v, p) {
    const acts = [];
    // it's looking: don't move (a little shake is OK)
    if (g.look >= 1) {
      if (v.seenN !== g.n) { v.seenN = g.n; v.at = f.head.clone(); v.since = 0; }
      v.since += f.dt;
      if (v.since > 0.35 && inRoom(f.head) && v.at && flat(f.head, v.at.x, v.at.z) + Math.abs(f.head.y - v.at.y) > (p.tol || 0.18)) acts.push({ k: 'out' });
    }
    if (touching(f, BELL[0], BELL[1], BELL[2], 0.35) && once(v, 'bell')) acts.push({ k: 'ring' });
    return acts;
  },
  act(g, a) { if (a.k === 'ring') g.win = 1; },
  step(g, dt, f, p) {
    g.t -= dt;
    if (g.t > 0) return;
    if (g.look === 0) { g.look = 0.5; g.t = 0.7; }                                        // turning...
    else if (g.look === 0.5) { g.look = 1; g.n++; g.t = randIn(Math.random, p.red[0], p.red[1]); }
    else { g.look = 0; g.t = randIn(Math.random, p.green[0], p.green[1]); }
  },
  progress: (g) => (g.look >= 1 ? 'FREEZE!' : g.look > 0 ? 'It is turning...' : 'GO! Ring the bell'),
};

// DON'T LOOK AWAY: statues only move while nobody is looking at them. Press the button behind them.
const FAR_BTN = [0, 1.0, -17.1];
const dontlook = {
  init(r, p) { return { m: Array.from({ length: p.n }, (_, i) => [(i - (p.n - 1) / 2) * 5, -12, 0, 0]), seen: {}, rects: crates(r, 3) }; },
  build(B, g, p) {
    buildCrates(B, g.rects);
    const mons = monsterViews(B, g, p.look || 'watcher', 1.15);
    const btn = B.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 20), B.glowMat(0xff3030), FAR_BTN[0], FAR_BTN[1], FAR_BTN[2]); btn.rotation.x = Math.PI / 2;
    const s = B.label('PRESS', 1, 0.3, { color: '#ff6060' }); s.position.set(0, 1.5, -17.15); s.draw('PRESS');
    return { update(g2, f) { drawMonsters(B, mons, g2, f.dt, 0); btn.scale.setScalar(1 + Math.sin(f.t * 5) * 0.1); } };
  },
  local(g, f, v) {
    const acts = [];
    // which statues am I looking at? (within ~35 degrees of where I look)
    const bits = g.m.map((m) => { const d = V(m[0] - f.head.x, 0.9 - f.head.y, m[1] - f.head.z); const len = d.length(); return len < 16 && d.normalize().dot(f.look) > 0.82 ? 1 : 0; });
    const key = bits.join('');
    if (key !== v.lastBits || once(v, 'look', 250)) { v.lastBits = key; acts.push({ k: 'look', s: bits }); }
    if (caught(g, f, 0.85)) acts.push({ k: 'out' });
    if (touching(f, FAR_BTN[0], FAR_BTN[1], FAR_BTN[2], 0.3) && once(v, 'btn')) acts.push({ k: 'btn' });
    return acts;
  },
  act(g, a, who) {
    if (a.k === 'look') g.seen[who] = [a.s, Date.now()];
    if (a.k === 'btn') g.win = 1;
  },
  step(g, dt, f, p) {
    const now = Date.now();
    g.m.forEach((m, i) => {
      const watched = f.players.some((pl) => !g.out[pl.id] && inRoom(pl.head) && g.seen[pl.id] && now - g.seen[pl.id][1] < 700 && g.seen[pl.id][0][i]);
      if (watched) { m[3] = 0; return; }
      // nobody looking: it moves (fast) at the nearest player
      let best = null, bd = 1e9;
      for (const pl of f.players) { if (g.out[pl.id] || !inRoom(pl.head)) continue; const d = flat(pl.head, m[0], m[1]); if (d < bd) { bd = d; best = pl.head; } }
      if (!best) { m[3] = 0; return; }
      const [nx, nz] = slide(m[0], m[1], best.x, best.z, p.speed * dt, g.rects);
      m[2] = Math.atan2(best.x - m[0], best.z - m[1]); m[3] = 1; m[0] = nx; m[1] = nz;
    });
  },
  progress: () => "Don't take your eyes off them",
};

// CLIMB: the button is up high on a stack of ledges.
const climb = {
  init(r, p) {
    // a staircase of ledges going round the room up to the top
    // each ledge 1.8 m from the last (a small gap to jump), never right over another one
    const steps = [[+randIn(r, -4, 4).toFixed(2), 0.6, -7]];
    while (steps.length < p.n) {
      const [px, py, pz] = steps[steps.length - 1];
      let ok = null;
      for (let k = 0; k < 60 && !ok; k++) {
        const a = r() * Math.PI * 2, x = px + Math.cos(a) * 1.8, z = pz + Math.sin(a) * 1.8;
        if (x < -6.6 || x > 6.6 || z < -16.3 || z > -6) continue;
        if (steps.some((q) => Math.hypot(q[0] - x, q[2] - z) < 1.6)) continue;
        ok = [+x.toFixed(2), +(py + p.rise).toFixed(2), +z.toFixed(2)];
      }
      if (!ok) { steps.length = 1; steps[0] = [+randIn(r, -4, 4).toFixed(2), 0.6, -7]; continue; }
      steps.push(ok);
    }
    return { steps };
  },
  build(B, g) {
    g.steps.forEach((s, i) => B.box(s[0] - 0.7, s[1] - 0.25, s[2] - 0.7, s[0] + 0.7, s[1], s[2] + 0.7, i % 2 ? 0x4a3a2a : 0x5a4a32));
    // posts under them
    g.steps.forEach((s) => B.box(s[0] - 0.08, 0, s[2] - 0.08, s[0] + 0.08, s[1] - 0.25, s[2] + 0.08, 0x2a2a2a, false));
    const top = g.steps[g.steps.length - 1];
    const btn = B.mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 20), B.glowMat(0x30ff60), top[0], top[1] + 0.06, top[2]);
    return { top, update(g2, f) { btn.scale.setScalar(1 + Math.sin(f.t * 5) * 0.1); } };
  },
  local(g, f, v) { const t = g.steps[g.steps.length - 1]; return touching(f, t[0], t[1] + 0.1, t[2], 0.35) && once(v, 'b') ? [{ k: 'btn' }] : []; },
  act(g, a) { if (a.k === 'btn') g.win = 1; },
  step() {},
  progress: () => 'Climb to the green button',
};

// CODE: 4 numbers are written in blood around the room (in order of their colour dots); type them.
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
const KEY_P = KEYS.map((k, i) => [-0.2 + (i % 3) * 0.2, 1.15 - Math.floor(i / 3) * 0.17, -5.86]);
const CODE_WALLS = [[-7.98, 1.6, -6, Math.PI / 2], [-7.98, 1.2, -13, Math.PI / 2], [7.98, 1.8, -9, -Math.PI / 2], [7.98, 1.0, -15, -Math.PI / 2], [-4, 1.5, -17.28, 0], [4, 2.0, -17.28, 0]];
const DOTS = [['#ff3030', 'RED'], ['#30a0ff', 'BLUE'], ['#30ff60', 'GREEN'], ['#ffe030', 'YELLOW']];
const code = {
  init(r) { return { code: Array.from({ length: 4 }, () => Math.floor(r() * 10)).join(''), at: shuffle([0, 1, 2, 3, 4, 5], r).slice(0, 4), typed: '', wrong: 0 }; },
  build(B, g) {
    B.box(-0.5, 0, -6.2, 0.5, 1.5, -5.9, 0x30302c);
    const keys = KEY_P.map((q, i) => { const m = B.label(KEYS[i], 0.16, 0.13, { color: '#e0ffe0', bg: '#203020' }); m.position.set(q[0], q[1], q[2]); m.draw(KEYS[i]); return m; });
    const scr = B.label('', 0.6, 0.15, { color: '#60ff90', bg: '#000' }); scr.position.set(0, 1.35, -5.86);
    const order = B.label('', 1.6, 0.55, { color: '#ddd', bg: '#1a1a1a' }); order.position.set(0, 1.85, -5.86);
    const og = order.ctx; og.fillStyle = '#111'; og.fillRect(0, 0, order.c.width, order.c.height); og.font = 'bold 40px sans-serif'; og.textAlign = 'center';
    DOTS.forEach((d, i) => { og.fillStyle = d[0]; og.beginPath(); og.arc(60 + i * 100, 85, 30, 0, 7); og.fill(); og.fillStyle = '#ddd'; og.fillText(String(i + 1), 60 + i * 100, 38); });
    order.tex.needsUpdate = true;
    g.at.forEach((w, i) => {
      const c = CODE_WALLS[w];
      const m = B.label('', 0.9, 0.9, { color: '#a00000' }); m.position.set(c[0], c[1], c[2]); m.rotation.y = c[3];
      const x = m.ctx; x.clearRect(0, 0, m.c.width, m.c.height); x.fillStyle = '#e01010'; x.font = 'bold 300px serif'; x.textAlign = 'center'; x.fillText(g.code[i], m.c.width / 2, m.c.height * 0.8);
      x.fillStyle = DOTS[i][0]; x.beginPath(); x.arc(m.c.width * 0.88, m.c.height * 0.12, 40, 0, 7); x.fill(); m.tex.needsUpdate = true;
    });
    void keys;
    return { update(g2) { if (this.k !== g2.typed + g2.wrong) { this.k = g2.typed + g2.wrong; scr.draw(g2.typed.padEnd(4, '_')); } } };
  },
  local(g, f, v) { const k = pressed(f, v, KEY_P, 0.075); return k >= 0 ? [{ k: 'key', d: KEYS[k] }] : []; },
  act(g, a) {
    if (a.k !== 'key') return;
    if (a.d === 'C') g.typed = '';
    else if (a.d === 'OK') { if (g.typed === g.code) g.win = 1; else { g.typed = ''; g.wrong++; g.buzz = (g.buzz || 0) + 1; } }
    else if (g.typed.length < 4) g.typed += a.d;
  },
  step() {},
  progress: (g) => `Code: ${g.typed.padEnd(4, '_')}`,
};

// DODGE: huge skulls roll across the room; don't get hit until the time is up.
const dodge = {
  timeWin: true,
  init(r) { return { b: [], next: 1, id: 0 }; },
  build(B) {
    const pool = [];
    return { update(g2, f) {
      while (pool.length < g2.b.length) pool.push(B.item('skull'));
      pool.forEach((m, i) => { const b = g2.b[i]; m.visible = !!b; if (!b) return; m.position.set(b[1], 0.42, b[0]); m.rotation.z = -b[1] * 1.6 * Math.sign(b[2]); });
    } };
  },
  local(g, f) { return g.b.some((b) => Math.hypot(f.head.x - b[1], f.head.z - b[0]) < 0.6 && f.head.y < 1.6) ? [{ k: 'out' }] : []; },
  act() {},
  step(g, dt, f, p) {
    for (const b of g.b) b[1] += b[2] * dt;
    g.b = g.b.filter((b) => Math.abs(b[1]) < 9);
    g.next -= dt;
    if (g.next <= 0) {
      g.next = p.every * (0.5 + Math.random());
      // aim some at where people are
      const ps = f.players.filter((pl) => !g.out[pl.id] && inRoom(pl.head));
      const z = ps.length && Math.random() < 0.6 ? ps[Math.floor(Math.random() * ps.length)].head.z + randIn(Math.random, -0.5, 0.5) : randIn(Math.random, -16.5, -2.5);
      const dir = Math.random() < 0.5 ? 1 : -1;
      g.b.push([+THREE.MathUtils.clamp(z, -16.6, -2.4).toFixed(2), -8.5 * dir, dir * randIn(Math.random, p.speed[0], p.speed[1]), g.id++]);
    }
  },
  progress: () => 'Dodge the skulls!',
};

// CANDLES: light them all (touch); a ghost floats about blowing them out.
const candles = {
  init(r, p) {
    const c = [];
    for (let k = 0; c.length < p.n && k < 300; k++) { const [x, z] = spot(r, 0.8); if (c.some((o) => Math.hypot(o[0] - x, o[1] - z) < 2)) continue; if (Math.abs(x) < 1.2 && z > -4) continue; c.push([+x.toFixed(2), +z.toFixed(2), 0]); }
    return { c, gh: [0, 1.1, -10], gt: -1, lit: 0 };
  },
  build(B, g) {
    const cs = g.c.map((o) => { B.box(o[0] - 0.2, 0, o[1] - 0.2, o[0] + 0.2, 0.55, o[1] + 0.2, 0x2a2420, true); const m = B.item('candle'); m.position.set(o[0], 0.55, o[1]); return m; });
    const ghost = B.ghost();
    return { update(g2, f) {
      cs.forEach((m, i) => m.light(g2.c[i][2]));
      ghost.position.lerp(V(g2.gh[0], g2.gh[1] + Math.sin(f.t * 2) * 0.1, g2.gh[2]), 1 - Math.exp(-f.dt * 8));
      ghost.rotation.y = f.t;
    } };
  },
  local(g, f, v) { const a = []; g.c.forEach((o, i) => { if (!o[2] && touching(f, o[0], 0.75, o[1], 0.3) && once(v, i)) a.push({ k: 'light', i }); }); return a; },
  act(g, a) { const o = g.c[a.i]; if (a.k === 'light' && o && !o[2]) { o[2] = 1; if (g.c.every((q) => q[2])) g.win = 1; } },
  step(g, dt, f, p) {
    // the ghost goes for a lit candle and blows it out
    if (g.gt < 0 || !g.c[g.gt] || !g.c[g.gt][2]) { const lit = g.c.map((o, i) => (o[2] ? i : -1)).filter((i) => i >= 0); g.gt = lit.length ? lit[Math.floor(Math.random() * lit.length)] : -1; }
    const t = g.gt >= 0 ? g.c[g.gt] : [0, -10];
    const d = Math.hypot(t[0] - g.gh[0], t[1] - g.gh[2]), s = p.speed * dt;
    if (d > 0.05) { g.gh[0] += (t[0] - g.gh[0]) * Math.min(1, s / d); g.gh[2] += (t[1] - g.gh[2]) * Math.min(1, s / d); }
    if (g.gt >= 0 && d < 0.3) { g.c[g.gt][2] = 0; g.gt = -1; g.puff = (g.puff || 0) + 1; }
  },
  progress: (g) => `Lit: ${g.c.filter((o) => o[2]).length} / ${g.c.length}`,
};

// LAVA: the floor tiles crack and fall into the fire. Stay up until the time is up.
const LT = 8, LS = 2;           // 8 x 8 tiles of 2 m
const lava = {
  timeWin: true,
  noFloor: true,
  init() { return { t: Array(LT * LT).fill(0), next: 2 }; },           // 0 ok, 1..: cracking (seconds), -1 gone
  build(B, g) {
    B.lava();
    const tiles = [];
    for (let i = 0; i < LT; i++) for (let j = 0; j < LT; j++) {
      const x0 = ROOM.x0 + i * LS, z0 = ROOM.z0 + j * LS;
      const col = B.box(x0 + 0.03, -0.3, z0 + 0.03, x0 + LS - 0.03, 0, z0 + LS - 0.03, null);
      const m = B.mesh(new THREE.BoxGeometry(LS - 0.06, 0.3, LS - 0.06), B.mat((i + j) % 2 ? 0x4a4440 : 0x3a3430).clone(), x0 + LS / 2, -0.15, z0 + LS / 2);
      tiles.push({ col, m, home: col.min.y });
    }
    // a strip in front of the elevator never falls
    B.box(-1.3, -0.3, -1.3 - 0.6, 1.3, 0, -1.3, 0x303030);
    return { update(g2, f) {
      tiles.forEach((tl, k) => {
        const s = g2.t[k];
        if (s < 0) { tl.m.position.y = Math.max(-6, tl.m.position.y - f.dt * 6); tl.col.min.y = -50; tl.col.max.y = -49.7; return; }
        tl.m.position.y = -0.15; tl.col.min.y = tl.home; tl.col.max.y = tl.home + 0.3;
        tl.m.material.color.setHex(s > 0 ? (Math.floor(f.t * 10) % 2 ? 0xff5010 : 0x4a2010) : 0x4a4440);
        tl.m.position.x = ROOM.x0 + (k / LT | 0) * LS + LS / 2 + (s > 0 ? Math.sin(f.t * 60) * 0.03 : 0);
      });
    } };
  },
  local(g, f) { return f.head.y < -0.8 && inRoom(f.head) ? [{ k: 'out' }] : []; },
  act() {},
  step(g, dt, f, p) {
    for (let k = 0; k < g.t.length; k++) if (g.t[k] > 0 && (g.t[k] -= dt) <= 0) g.t[k] = -1;
    g.next -= dt;
    if (g.next > 0) return;
    g.next = p.every;
    // crack the tile under someone (or a random one)
    const ok = g.t.map((s, k) => (s === 0 ? k : -1)).filter((k) => k >= 0);
    if (ok.length <= p.keep) return;
    const ps = f.players.filter((pl) => !g.out[pl.id] && inRoom(pl.head));
    let k = ok[Math.floor(Math.random() * ok.length)];
    if (ps.length && Math.random() < 0.5) {
      const pl = ps[Math.floor(Math.random() * ps.length)].head;
      const kk = Math.floor((pl.x - ROOM.x0) / LS) * LT + Math.floor((pl.z - ROOM.z0) / LS);
      if (g.t[kk] === 0) k = kk;
    }
    g.t[k] = p.warn;
  },
  progress: (g) => `Floor left: ${g.t.filter((s) => s >= 0).length}`,
};

// FEED THE BEAST: carry chunks of meat to the cage (one at a time).
const CAGE = { x0: -2.5, x1: 2.5, z0: -17.2, z1: -14.2 };
const feed = {
  init(r, p) {
    const meat = [];
    for (let k = 0; meat.length < p.n + 2 && k < 300; k++) { const [x, z] = spot(r, 0.8); if (z < -12.5 || meat.some((o) => Math.hypot(o[0] - x, o[1] - z) < 1.6)) continue; meat.push([+x.toFixed(2), +z.toFixed(2), 0]); }
    return { meat, carry: {}, fed: 0, n: p.n };
  },
  build(B, g, p) {
    // the cage: bars in front, the beast inside
    for (let x = CAGE.x0; x <= CAGE.x1 + 0.01; x += 0.35) B.box(x - 0.03, 0, CAGE.z1 - 0.03, x + 0.03, 2.6, CAGE.z1 + 0.03, 0x606468);
    B.box(CAGE.x0 - 0.1, 2.6, CAGE.z0, CAGE.x1 + 0.1, 2.75, CAGE.z1 + 0.05, 0x404448);
    B.box(CAGE.x0 - 0.15, 0, CAGE.z0, CAGE.x0, 2.6, CAGE.z1, 0x404448); B.box(CAGE.x1, 0, CAGE.z0, CAGE.x1 + 0.15, 2.6, CAGE.z1, 0x404448);
    const beast = B.monster(p.look || 'hag', 1.3);
    const meats = g.meat.map((o) => { const m = B.item('meat'); m.position.set(o[0], 0.35, o[1]); return m; });
    const mine = B.item('meat'); mine.visible = false;
    return { update(g2, f) {
      beast.update(f.dt, B.W(Math.sin(f.t * 0.7) * 1.5, 0, -15.8), V(0, 0, 1), 1);
      meats.forEach((m, i) => { m.visible = !g2.meat[i][2]; m.rotation.y = f.t + i; });
      const h = f.hands[1] || f.hands[0];
      mine.visible = !!g2.carry[f.me] && !!h;
      if (mine.visible) mine.position.copy(h.pos).add(V(0, 0.12, 0));
    } };
  },
  local(g, f, v) {
    const a = [];
    if (!g.carry[f.me]) g.meat.forEach((o, i) => { if (!o[2] && touching(f, o[0], 0.35, o[1], 0.35) && once(v, i)) a.push({ k: 'get', i }); });
    else if (f.hands.some((h) => h && h.pos.z < CAGE.z1 + 0.35 && h.pos.x > CAGE.x0 && h.pos.x < CAGE.x1) && once(v, 'give')) a.push({ k: 'give' });
    return a;
  },
  act(g, a, who) {
    if (a.k === 'get' && !g.carry[who] && g.meat[a.i] && !g.meat[a.i][2]) { g.meat[a.i][2] = 1; g.carry[who] = 1; }
    if (a.k === 'give' && g.carry[who]) { g.carry[who] = 0; g.fed++; g.chomp = (g.chomp || 0) + 1; if (g.fed >= g.n) g.win = 1; }
  },
  step(g) { if (!g.win && g.meat.every((o) => o[2]) && !Object.values(g.carry).some(Boolean) && g.fed < g.n) g.fail = 1; },
  progress: (g) => `Fed: ${g.fed} / ${g.n}`,
};

// BEAMS: no floor, a pit. Cross on thin beams (and bars over your head) to the button.
const beams = {
  noFloor: true,
  init(r, p) {
    // a path of beams zig-zagging to the far platform
    const path = [];
    let x = 0, z = -2.0;
    while (z > -14) {
      const nx = THREE.MathUtils.clamp(x + randIn(r, -4, 4), -6, 6), nz = z - randIn(r, 2.6, 3.6);
      path.push([+x.toFixed(2), +z.toFixed(2), +nx.toFixed(2), +Math.max(nz, -14.5).toFixed(2)]);
      x = nx; z = Math.max(nz, -14.5);
    }
    return { path, end: [x, z], w: p.w };
  },
  build(B, g) {
    B.pit();
    // start ledge and end platform
    B.box(-2, -0.4, -2.6, 2, 0, -1.3, 0x404040);
    const [ex, ez] = g.end;
    B.box(-7.9, -0.4, -17.2, 7.9, 0, Math.min(ez, -14.5) + 0.3, 0x404040);
    for (const [x0, z0, x1, z1] of g.path) {
      const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0);
      // a beam is a row of small boxes (colliders must be axis-aligned)
      const n = Math.ceil(len / 0.35);
      for (let k = 0; k <= n; k++) {
        const t = k / n, cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t, hw = g.w / 2;
        B.box(cx - hw, -0.25, cz - hw, cx + hw, 0, cz + hw, null);
      }
      B.mesh(new THREE.BoxGeometry(g.w, 0.25, len + g.w), B.mat(0x5a4026), (x0 + x1) / 2, -0.125, (z0 + z1) / 2).rotation.y = a;
      // a bar overhead to hold on to
      const bar = B.mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 8), B.mat(0x707478), (x0 + x1) / 2, 1.9, (z0 + z1) / 2);
      bar.quaternion.setFromUnitVectors(V(0, 1, 0), V(x1 - x0, 0, z1 - z0).normalize());
      for (let k = 0; k <= Math.ceil(len / 0.4); k++) { const t = k / Math.ceil(len / 0.4); const cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t; B.box(cx - 0.05, 1.85, cz - 0.05, cx + 0.05, 1.95, cz + 0.05, null); }
    }
    const btn = B.mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 20), B.glowMat(0x30ff60), 0, 0.8, -17.0); btn.rotation.x = Math.PI / 2;
    B.box(-0.4, 0, -17.25, 0.4, 0.7, -16.9, 0x303030);
    return { update(g2, f) { btn.scale.setScalar(1 + Math.sin(f.t * 5) * 0.1); } };
  },
  local(g, f, v) {
    const a = [];
    if (f.head.y < -1.2 && inRoom(f.head)) a.push({ k: 'out' });
    if (touching(f, 0, 0.8, -17.0, 0.35) && once(v, 'b')) a.push({ k: 'btn' });
    return a;
  },
  act(g, a) { if (a.k === 'btn') g.win = 1; },
  step() {},
  progress: () => 'Cross the pit · press the green button',
};

// COUNT: how many dolls are walking about in the dark? Press that number. Wrong = fail.
const NUM_P = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => [-0.4 + (i % 3) * 0.4, 1.25 - Math.floor(i / 3) * 0.3, -5.86]);
const count = {
  init(r, p) { const n = p.min + Math.floor(r() * (p.max - p.min + 1)); return { n, d: Array.from({ length: n }, () => [randIn(r, -6, 6), randIn(r, -16, -7.5), randIn(r, 0.3, 0.8), r() * 6, randIn(r, 1, 4)].map((v) => +v.toFixed(2))), ans: 0 }; },
  build(B, g) {
    B.box(-0.8, 0, -6.2, 0.8, 1.55, -5.9, 0x30302c);
    NUM_P.forEach((q, i) => { const m = B.label(String(i + 1), 0.3, 0.25, { color: '#ffe0e0', bg: '#401010' }); m.position.set(q[0], q[1], q[2]); m.draw(String(i + 1)); });
    const s = B.label('HOW MANY DOLLS?', 1.8, 0.3, { color: '#ffd060' }); s.position.set(0, 1.75, -5.86); s.draw('HOW MANY DOLLS?');
    const dolls = g.d.map(() => B.doll(0.55));
    return { update(g2, f) {
      g2.d.forEach((d, i) => {
        const t = f.t * d[2] + d[3];
        const x = d[0] + Math.sin(t) * d[4], z = d[1] + Math.sin(t * 1.3) * 1.5;
        dolls[i].position.set(THREE.MathUtils.clamp(x, -7.5, 7.5), 0, THREE.MathUtils.clamp(z, -16.8, -6.8));
        dolls[i].rotation.y = Math.cos(t) > 0 ? Math.PI / 2 : -Math.PI / 2;
      });
    } };
  },
  local(g, f, v) { const k = pressed(f, v, NUM_P, 0.13); return k >= 0 ? [{ k: 'ans', n: k + 1 }] : []; },
  act(g, a) { if (a.k !== 'ans' || g.ans) return; g.ans = a.n; if (a.n === g.n) g.win = 1; else g.fail = 1; },
  step() {},
  progress: () => 'Count them. Press the number.',
};

// HIDE: when the lights go red, something walks through. Be inside a closet.
const CLOSETS = [[-7.9, -5, 'L'], [-7.9, -11, 'L'], [-7.9, -15.5, 'L'], [7.9, -7, 'R'], [7.9, -13, 'R'], [-3, -17.2, 'B'], [3, -17.2, 'B']];
const closetRect = (c) => (c[2] === 'L' ? [c[0], c[1] - 0.7, c[0] + 1.3, c[1] + 0.7] : c[2] === 'R' ? [c[0] - 1.3, c[1] - 0.7, c[0], c[1] + 0.7] : [c[0] - 0.7, c[1], c[0] + 0.7, c[1] + 1.3]);
export const inCloset = (p) => CLOSETS.some((c) => { const q = closetRect(c); return p.x > q[0] + 0.1 && p.x < q[2] - 0.1 && p.z > q[1] + 0.1 && p.z < q[3] - 0.1; });
const hide = {
  timeWin: true,
  init(r, p) { return { ph: 0, t: randIn(r, 5, 8), m: [[-9, -10, Math.PI / 2, 0]], n: 0 }; },   // ph 0 safe, 1 warning, 2 hunting
  build(B, g, p) {
    for (const c of CLOSETS) {
      const q = closetRect(c), col = 0x3a2a20;
      if (c[2] === 'B') { B.box(q[0], 0, q[1], q[0] + 0.08, 2.3, q[3], col); B.box(q[2] - 0.08, 0, q[1], q[2], 2.3, q[3], col); B.box(q[0], 2.3, q[1], q[2], 2.4, q[3], col); }
      else { B.box(q[0], 0, q[1], q[2], 2.3, q[1] + 0.08, col); B.box(q[0], 0, q[3] - 0.08, q[2], 2.3, q[3], col); B.box(q[0], 2.3, q[1], q[2], 2.4, q[3], col); }
      const s = B.label('HIDE', 0.6, 0.2, { color: '#ffd060' }); s.draw('HIDE');
      s.position.set((q[0] + q[2]) / 2, 2.55, (q[1] + q[3]) / 2); s.rotation.y = c[2] === 'L' ? Math.PI / 2 : c[2] === 'R' ? -Math.PI / 2 : 0;
    }
    const mons = monsterViews(B, g, p.look || 'lurker', 1.2);
    return { update(g2, f) { drawMonsters(B, mons, g2, f.dt, 3); mons[0].model.root.visible = g2.ph === 2; B.redLight(g2.ph); } };
  },
  local(g, f, v) {
    if (g.ph !== 2) { v.grace = 0; return []; }
    v.grace = (v.grace || 0) + f.dt;
    return v.grace > 0.5 && inRoom(f.head) && !inCloset(f.head) ? [{ k: 'out' }] : [];
  },
  act() {},
  step(g, dt, f, p) {
    g.t -= dt;
    const m = g.m[0];
    if (g.ph === 2) { m[0] += dt * 5 * Math.sign(Math.sin(m[2])); m[3] = 1; }
    if (g.t > 0) return;
    if (g.ph === 0) { g.ph = 1; g.t = p.warn; }
    else if (g.ph === 1) { g.ph = 2; g.t = 3.4; g.n++; const left = g.n % 2; m[0] = left ? -8.5 : 8.5; m[1] = randIn(Math.random, -14, -6); m[2] = left ? Math.PI / 2 : -Math.PI / 2; }
    else { g.ph = 0; g.t = randIn(Math.random, p.gap[0], p.gap[1]); m[3] = 0; }
  },
  progress: (g) => (g.ph === 2 ? 'HIDE!!' : g.ph === 1 ? 'IT IS COMING - HIDE!' : 'Wait... be ready to hide'),
};

// MAZE: a dark maze fills the room; find the green button.
const MN = 8, MC = 2;      // 8 x 8 cells of 2 m
export function makeMaze(r) {
  // walls: h[i][j] = wall on the south (+z) side of cell (i, j); v[i][j] = wall on the east (+x) side
  const seen = Array.from({ length: MN }, () => Array(MN).fill(false));
  const h = Array.from({ length: MN }, () => Array(MN).fill(1)), v = Array.from({ length: MN }, () => Array(MN).fill(1));
  const stack = [[Math.floor(MN / 2), MN - 1]]; seen[Math.floor(MN / 2)][MN - 1] = true;
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < MN && b < MN && !seen[a][b]);
    if (!nb.length) { stack.pop(); continue; }
    const [a, b] = nb[Math.floor(r() * nb.length)];
    if (a > i) v[i][j] = 0; else if (a < i) v[a][b] = 0; else if (b > j) h[i][j] = 0; else h[a][b] = 0;
    seen[a][b] = true; stack.push([a, b]);
  }
  // the exit: the dead end furthest from the start
  return { h, v };
}
const maze = {
  init(r) { const m = makeMaze(r); return { h: m.h, v: m.v, end: [Math.floor(r() * MN), 0] }; },
  build(B, g) {
    const x0 = ROOM.x0, z0 = ROOM.z0, H = 2.6, t = 0.12, col = 0x2a3a2a;
    for (let i = 0; i < MN; i++) for (let j = 0; j < MN; j++) {
      const cx = x0 + i * MC, cz = z0 + j * MC;
      if (g.h[i][j] && j < MN - 1) B.box(cx, 0, cz + MC - t, cx + MC, H, cz + MC + t, col);
      if (g.v[i][j] && i < MN - 1) B.box(cx + MC - t, 0, cz, cx + MC + t, H, cz + MC, col);
    }
    const [ei, ej] = g.end;
    const bx = x0 + ei * MC + MC / 2, bz = z0 + ej * MC + 0.2;
    const btn = B.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 20), B.glowMat(0x30ff60), bx, 0.9, bz); btn.rotation.x = Math.PI / 2;
    const beam = B.mesh(new THREE.CylinderGeometry(0.1, 0.3, 6, 10, 1, true), B.beam(0x60ff90), bx, 3, bz + 0.5);
    void beam;
    return { btn: [bx, 0.9, bz], update(g2, f) { btn.scale.setScalar(1 + Math.sin(f.t * 5) * 0.1); } };
  },
  local(g, f, v) { const [bx, by, bz] = v.btn; return touching(f, bx, by, bz, 0.35) && once(v, 'b') ? [{ k: 'btn' }] : []; },
  act(g, a) { if (a.k === 'btn') g.win = 1; },
  step() {},
  progress: () => 'Find the green button (look for its light)',
};

export const KINDS = { collect, survive, simon, whack, findkey, redlight, dontlook, climb, code, dodge, candles, lava, feed, beams, count, hide, maze };

// ---- The 25 floors (getting harder) ------------------------------------------------
export const THEMES = [
  { wall: 0x6a7a6a, floor: 0x5a5a50, light: 0xd8ffd0 },   // old hospital
  { wall: 0x5a2020, floor: 0x3a2418, light: 0xffc0a0 },   // red wallpaper
  { wall: 0x4a3a28, floor: 0x3a2a1a, light: 0xffd8a0 },   // wood
  { wall: 0x505458, floor: 0x404448, light: 0xc0d0ff },   // concrete
  { wall: 0x2a2030, floor: 0x1a1620, light: 0xd0a0ff },   // purple dark
];
export const FLOORS = [
  { kind: 'collect', name: 'THE CANDLE ROOM', goal: 'Grab all 5 glowing candles', time: 45, p: { n: 5, item: 'candle' } },
  { kind: 'simon', name: 'THE PANEL', goal: 'Watch the buttons, then copy them', time: 45, p: { n: 3 } },
  { kind: 'whack', name: 'POP-UP HEADS', goal: 'Hit 8 heads', time: 40, p: { n: 8, stay: 1.8, every: 0.9 } },
  { kind: 'redlight', name: 'THE DOLL', goal: 'Ring the bell. Freeze when it looks!', time: 60, p: { green: [2, 4], red: [1.5, 3], tol: 0.2 } },
  { kind: 'findkey', name: 'THE STORAGE ROOM', goal: 'Find the key in a chest, put it in the LOCK', time: 50, p: { n: 6 } },
  { kind: 'collect', name: 'THE EYE COLLECTION', goal: 'Grab 7 eyeballs. Something is awake.', time: 60, p: { n: 7, item: 'eye', mons: 1, speed: 1.6, look: 'pale' } },
  { kind: 'climb', name: 'THE TOWER', goal: 'Climb to the green button', time: 70, p: { n: 7, rise: 0.55 } },
  { kind: 'code', name: 'THE CODE', goal: 'Find 4 numbers on the walls · type them in colour order', time: 70, p: {} },
  { kind: 'survive', name: 'THE HUNT', goal: 'Survive 25 seconds', time: 25, p: { mons: 1, speed: 2.4, look: 'hollow' } },
  { kind: 'dodge', name: 'THE BOWLING ALLEY', goal: 'Dodge the rolling skulls for 25 s', time: 25, p: { every: 0.9, speed: [3, 5] } },
  { kind: 'candles', name: 'THE GHOST', goal: 'Light all 6 candles. The ghost blows them out.', time: 55, p: { n: 6, speed: 1.4 } },
  { kind: 'dontlook', name: 'THE STATUE', goal: "Press the red button. Don't look away from it!", time: 60, p: { n: 1, speed: 3.5, look: 'watcher' } },
  { kind: 'lava', name: 'THE FURNACE FLOOR', goal: 'Stay on the floor for 30 s', time: 30, p: { every: 0.9, warn: 1.5, keep: 6 } },
  { kind: 'feed', name: 'FEEDING TIME', goal: 'Bring 5 pieces of meat to the cage', time: 70, p: { n: 5, look: 'hag' } },
  { kind: 'simon', name: 'THE PANEL AGAIN', goal: 'Copy 5 buttons', time: 55, p: { n: 5 } },
  { kind: 'beams', name: 'THE PIT', goal: 'Cross the beams · press the green button', time: 70, p: { w: 0.55 } },
  { kind: 'count', name: 'THE NURSERY', goal: 'Count the dolls · press the number', time: 40, p: { min: 4, max: 9 } },
  { kind: 'hide', name: 'THE CLOSETS', goal: 'Hide in a closet when the lights go red', time: 40, p: { warn: 3, gap: [4, 7], look: 'lurker' } },
  { kind: 'maze', name: 'THE MAZE', goal: 'Find the green button in the maze', time: 90, p: {} },
  { kind: 'whack', name: 'ANGRY HEADS', goal: 'Hit 14 heads (they are quick)', time: 40, p: { n: 14, stay: 1.1, every: 0.6 } },
  { kind: 'collect', name: 'THE HEART ROOM', goal: 'Grab 9 hearts. Two of them hunt you.', time: 75, p: { n: 9, item: 'heart', mons: 2, speed: 1.9, look: 'screecher' } },
  { kind: 'redlight', name: 'THE DOLL IS ANGRY', goal: 'Ring the bell. It turns faster now.', time: 60, p: { green: [1.2, 2.5], red: [2, 3.5], tol: 0.14 } },
  { kind: 'dontlook', name: 'THE STATUES', goal: 'Two statues. Press the red button.', time: 70, p: { n: 2, speed: 4, look: 'watcher' } },
  { kind: 'lava', name: 'THE MELTDOWN', goal: 'Stay on the floor for 40 s', time: 40, p: { every: 0.55, warn: 1.1, keep: 3 } },
  { kind: 'collect', name: 'THE TOP FLOOR', goal: 'Grab the 3 keys. IT is fast.', time: 90, p: { n: 3, item: 'key', mons: 1, speed: 2.7, size: 1.5, look: 'minotaur', crates: 6 } },
].map((fl, i) => ({ ...fl, n: i + 1, theme: THEMES[i % THEMES.length], dark: [6, 11, 17, 19, 21, 25].includes(i + 1) }));
export const TOP = FLOORS.length;
