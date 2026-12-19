import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { FLOORS, KINDS, TOP, ROOM, blocked, slide, chase, inCloset, makeMaze } from '../src/elevfloors.js';
import { stepElevator, freshState, freshFloor, inCar, RIDE_TIME, OPEN_TIME } from '../src/elevator.js';
import { rng } from '../src/lab.js';

const P = (id, x, y, z) => ({ id, head: new Vector3(x, y, z) });
const f0 = (players = [P('me', 0, 1, -8)]) => ({ dt: 0.05, t: 0, me: 'me', head: players[0].head, look: new Vector3(0, 0, -1), hands: [null, null], players });

test('there are 25 floors, each a known kind with a time limit', () => {
  assert.equal(FLOORS.length, 25); assert.equal(TOP, 25);
  FLOORS.forEach((F, i) => {
    assert.ok(KINDS[F.kind], `floor ${i + 1} kind ${F.kind}`);
    assert.ok(F.time >= 20 && F.time <= 120, `floor ${i + 1} time`);
    assert.equal(F.n, i + 1);
    assert.ok(F.name && F.goal);
  });
  assert.ok(new Set(FLOORS.map((F) => F.kind)).size >= 15, 'lots of different games');
});

test('every floor starts with a state that can be sent over the network', () => {
  for (const F of FLOORS) for (const seed of [1, 2, 3]) {
    const g = freshFloor(F.n, seed);
    assert.deepEqual(JSON.parse(JSON.stringify(g)), g, `floor ${F.n}`);
    assert.equal(g.win, 0); assert.deepEqual(g.out, {});
  }
});

// Play each floor by sending the acts a perfect player would.
function solve(F, g) {
  const K = KINDS[F.kind], act = (a, who = 'me') => K.act(g, a, who, F.p);
  const f = f0();
  switch (F.kind) {
    case 'collect': g.it.forEach((_, i) => act({ k: 'get', i })); break;
    case 'simon': for (let k = 0; k < 400 && g.ph !== 'input'; k++) K.step(g, 0.05, f, F.p); g.seq.forEach((b) => act({ k: 'press', b })); break;
    case 'whack': for (let k = 0; k < 4000 && !g.win; k++) { K.step(g, 0.05, f, F.p); for (const [h] of g.up.slice()) act({ k: 'hit', h }); } break;
    case 'findkey': g.ch.forEach((_, i) => act({ k: 'open', i })); act({ k: 'key' }); act({ k: 'lock' }); break;
    case 'redlight': case 'climb': case 'beams': case 'maze': act({ k: F.kind === 'redlight' ? 'ring' : 'btn' }); break;
    case 'dontlook': act({ k: 'btn' }); break;
    case 'code': for (const d of g.code) act({ k: 'key', d }); act({ k: 'key', d: 'OK' }); break;
    case 'candles': g.c.forEach((_, i) => act({ k: 'light', i })); break;
    case 'feed': for (let i = 0; i < g.n; i++) { act({ k: 'get', i }); act({ k: 'give' }); } break;
    case 'count': act({ k: 'ans', n: g.n }); break;
    case 'survive': case 'dodge': case 'lava': case 'hide': return 'time';
    default: throw new Error(F.kind);
  }
  return g.win ? 'win' : 'no';
}
test('every floor can be won', () => {
  for (const F of FLOORS) for (const seed of [7, 99, 12345]) {
    const g = freshFloor(F.n, seed);
    const r = solve(F, g);
    assert.ok(r === 'win' || (r === 'time' && KINDS[F.kind].timeWin), `floor ${F.n} ${F.name} seed ${seed}: ${r}`);
  }
});

test('wrong answers: simon replays, the code clears, the count fails', () => {
  const s = freshFloor(2, 5); const K = KINDS.simon;
  for (let k = 0; k < 400 && s.ph !== 'input'; k++) K.step(s, 0.05, f0(), {});
  K.act(s, { k: 'press', b: (s.seq[0] + 1) % 4 }, 'me');
  assert.equal(s.ph, 'show'); assert.equal(s.pos, 0); assert.equal(s.win, 0);
  const c = freshFloor(8, 5);
  for (const d of '0000') KINDS.code.act(c, { k: 'key', d }, 'me');
  if (c.code !== '0000') { KINDS.code.act(c, { k: 'key', d: 'OK' }, 'me'); assert.equal(c.typed, ''); assert.equal(c.win, 0); }
  const n = freshFloor(17, 5);
  KINDS.count.act(n, { k: 'ans', n: n.n === 9 ? 1 : n.n + 1 }, 'me');
  assert.equal(n.fail, 1);
});

test('feed: one piece of meat at a time', () => {
  const g = freshFloor(14, 3);
  KINDS.feed.act(g, { k: 'get', i: 0 }, 'me');
  KINDS.feed.act(g, { k: 'get', i: 1 }, 'me');
  assert.equal(g.meat[1][2], 0, 'can\'t pick up a second one');
  KINDS.feed.act(g, { k: 'give' }, 'me');
  assert.equal(g.fed, 1);
});

test('the climb is a real staircase: every ledge a jump from the last, none on top of another', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = freshFloor(7, seed);
    assert.equal(g.steps.length, FLOORS[6].p.n);
    for (let i = 1; i < g.steps.length; i++) {
      const a = g.steps[i - 1], b = g.steps[i];
      assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[2] - b[2]) - 1.8) < 0.05);
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(g.steps[j][0] - b[0], g.steps[j][2] - b[2]) >= 1.6);
    }
    assert.ok(g.steps.every((s) => s[0] > ROOM.x0 + 1 && s[0] < ROOM.x1 - 1 && s[2] > ROOM.z0 + 0.8 && s[2] < -5.5));
  }
});

test('items are never inside crates', () => {
  for (const F of FLOORS.filter((x) => x.kind === 'collect')) for (const seed of [1, 2, 3, 4]) {
    const g = freshFloor(F.n, seed);
    assert.equal(g.it.length, F.p.n);
    for (const o of g.it) assert.ok(!blocked(o[0], o[2], g.rects, 0.3), `floor ${F.n} item ${o}`);
  }
});

test('monsters chase the nearest player who is not out, sliding round crates', () => {
  const g = { m: [[0, -15, 0, 0]], out: {} };
  const f = f0([P('a', 5, 1, -10), P('b', -2, 1, -14)]);
  for (let k = 0; k < 40; k++) chase(g, 0.05, f, 3, []);
  assert.ok(Math.hypot(g.m[0][0] + 2, g.m[0][1] + 14) < 0.3, 'went for b');
  g.out.b = 1;
  for (let k = 0; k < 80; k++) chase(g, 0.05, f, 3, []);
  assert.ok(Math.hypot(g.m[0][0] - 5, g.m[0][1] + 10) < 0.8, 'then a');
  // a crate in the way: it slides round, never inside
  const rects = [[-1, -11, 1, -9]];
  const pos = slide(0, -12, 0, -8, 0.5, rects);
  assert.ok(!blocked(pos[0], pos[1], rects));
});

test('the hide floor: closets keep you safe', () => {
  assert.ok(inCloset({ x: -7.3, z: -5 }));
  assert.ok(!inCloset({ x: 0, z: -9 }));
  const g = freshFloor(18, 1), v = {};
  g.ph = 2;
  const f = f0([P('me', 0, 1, -9)]); f.dt = 0.6;
  assert.deepEqual(KINDS.hide.local(g, f, v, {}), [{ k: 'out' }]);
  const v2 = {}; const f2 = f0([P('me', -7.3, 1, -5)]); f2.dt = 0.6;
  assert.deepEqual(KINDS.hide.local(g, f2, v2, {}), []);
});

test('the maze has a way from the elevator to every cell', () => {
  const { h, v } = makeMaze(rng(42));
  const N = h.length, seen = new Set(['4,7']), q = [[4, 7]];
  while (q.length) {
    const [i, j] = q.pop();
    const go = (a, b) => { const k = `${a},${b}`; if (!seen.has(k)) { seen.add(k); q.push([a, b]); } };
    if (i < N - 1 && !v[i][j]) go(i + 1, j); if (i > 0 && !v[i - 1][j]) go(i - 1, j);
    if (j < N - 1 && !h[i][j]) go(i, j + 1); if (j > 0 && !h[i][j - 1]) go(i, j - 1);
  }
  assert.equal(seen.size, N * N);
});

// ---- The elevator ----------------------------------------------------------------
const run = (S, secs, players, step) => { const ev = []; for (let t = 0; t < secs; t += 0.05) ev.push(...stepElevator(S, 0.05, players, step)); return ev; };

test('GO: ride up to floor 1, doors open, then the clock runs', () => {
  const S = freshState();
  S.st = 'ride'; S.to = 1; S.tl = RIDE_TIME;
  const ev = run(S, RIDE_TIME + 0.1, [P('me', 0, 1, 0)]);
  assert.ok(ev.includes('arrive')); assert.equal(S.fl, 1); assert.equal(S.st, 'open');
  run(S, OPEN_TIME + 0.1, [P('me', 0, 1, 0)]);
  assert.equal(S.st, 'play'); assert.ok(S.tl > FLOORS[0].time - 1);
});

test('win: back in the elevator and it goes UP; fail: it drops ONE floor', () => {
  const S = freshState(); S.st = 'play'; S.fl = 5; S.g = freshFloor(5, 1); S.tl = 30;
  S.g.win = 1;
  const me = P('me', 0, 1, -8);
  run(S, 0.1, [me]);
  assert.equal(S.st, 'won');
  run(S, 2, [P('me', 0, 1, 0)]);           // walked into the car
  assert.equal(S.st, 'ride'); assert.equal(S.to, 6);
  run(S, RIDE_TIME + 0.1, [me]);
  assert.equal(S.fl, 6);
  run(S, OPEN_TIME + 0.1, [me]);
  run(S, FLOORS[5].time + 0.5, [me]);       // nothing done: time's up
  assert.equal(S.st, 'fail'); assert.equal(S.why, 'time');
  run(S, 3, [me]);
  assert.equal(S.st, 'ride'); assert.equal(S.to, 5);
});

test('floor 1 never drops below 1; everyone out = fail; survive floors win when time runs out', () => {
  const S = freshState(); S.st = 'play'; S.fl = 1; S.g = freshFloor(1, 1); S.tl = 0.05;
  run(S, 3, [P('me', 0, 1, -8)]);
  assert.equal(S.to, 1);
  const T = freshState(); T.st = 'play'; T.fl = 9; T.g = freshFloor(9, 1); T.tl = 20;
  T.g.out = { a: 1, b: 1 };
  run(T, 0.1, [P('a', 0, 1, 0), P('b', 0, 1, 0)]);
  assert.equal(T.st, 'fail'); assert.equal(T.why, 'out');
  const U = freshState(); U.st = 'play'; U.fl = 9; U.g = freshFloor(9, 1); U.tl = 0.1;
  U.g.out = { a: 1 };
  run(U, 0.2, [P('a', 0, 1, 0), P('b', 0, 1, -8)]);
  assert.equal(U.st, 'won', 'b survived');
});

test('beating floor 25 ends the run, then the elevator goes back down to the lobby', () => {
  const S = freshState(); S.st = 'play'; S.fl = 25; S.g = freshFloor(25, 1); S.tl = 30; S.g.win = 1;
  const ev = run(S, 15, [P('me', 0, 1, 0)]);
  assert.ok(ev.includes('top'));
  run(S, 20, [P('me', 0, 1, 0)]);
  assert.equal(S.st, 'lobby'); assert.equal(S.fl, 0);
  assert.ok(inCar({ x: 0, z: 0.4 })); assert.ok(!inCar({ x: 0, z: -3 }));
});
