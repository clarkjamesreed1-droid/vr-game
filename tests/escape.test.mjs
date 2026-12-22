import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupOf, tally, winnerOf, EscapeQueue, ESC_MODES, BOARD_TIME, MAX_GROUP } from '../src/escape.js';

test('group: first 4 ids in order, no repeats', () => {
  assert.deepEqual(groupOf(['d', 'b', 'a', 'b']), ['a', 'b', 'd']);
  assert.equal(groupOf(['e', 'd', 'c', 'b', 'a']).length, MAX_GROUP);
  assert.deepEqual(groupOf(['e', 'd', 'c', 'b', 'a']), ['a', 'b', 'c', 'd']);
});

test('votes: only the group counts; ties are random among the top', () => {
  const v = new Map([['a', 0], ['b', 2], ['c', 2], ['x', 1]]);
  assert.deepEqual(tally(v, ['a', 'b', 'c']), [1, 0, 2, 0]);
  assert.equal(winnerOf([1, 0, 2, 0]), 2);
  assert.equal(winnerOf([1, 1, 0, 0], () => 0), 0);
  assert.equal(winnerOf([1, 1, 0, 0], () => 0.99), 1);
  assert.equal(ESC_MODES.length, 4);
  assert.deepEqual(ESC_MODES.map((m) => m.id), ['forest', 'carn', 'granny', 'nvac']);
});

// Two players on a fake network: both step in, the leader's countdown takes
// both to the vote room, they vote and both go to the same mode.
function fakePlayer(id, bus, log) {
  const sign = { text() {} };
  const room = { group: { visible: false }, posters: [{ userData: {} }], spot: () => ({ x: 0, z: 0 }), header: { text() {} }, showVotes() {}, atExit: () => false, posterAt: () => -1, tick() {} };
  const q = new EscapeQueue(room, { sign, tick() {} }, {
    send: (m) => bus.push({ ...m, f: id }), myId: () => id,
    sound: { chime() {}, beep() {} }, hud: { announce() {} }, pulse() {},
    enter: () => log.push(`${id}:enter`), teleport() {}, go: (mode) => log.push(`${id}:go:${mode}`), goHub() {},
  });
  return { q, room };
}

test('two players board together, vote, and go to the same mode', () => {
  const bus = [], log = [];
  const A = fakePlayer('a', bus, log), B = fakePlayer('b', bus, log);
  const deliver = () => { while (bus.length) { const m = bus.shift(); for (const p of [A, B]) if (p.q.me !== m.f) p.q.onMessage(m); } };
  for (let t = 0; t < BOARD_TIME + 1 && A.q.phase === 'hub'; t += 0.1) { A.q.updateHub(0.1, t, true); B.q.updateHub(0.1, t, true); deliver(); }
  assert.equal(A.q.phase, 'vote');
  assert.equal(B.q.phase, 'vote');
  assert.deepEqual(A.q.group, ['a', 'b']);
  assert.deepEqual(B.q.group, ['a', 'b']);
  // Both poke the CARNIVAL poster.
  for (const p of [A, B]) p.room.posterAt = () => 1;
  for (let t = 0; t < 12 && log.filter((l) => l.includes(':go:')).length < 2; t += 0.1) {
    A.q.updateVote(0.1, [{ pos: {}, r: 0.05 }], {}); B.q.updateVote(0.1, [{ pos: {}, r: 0.05 }], {}); deliver();
  }
  assert.ok(log.includes('a:go:carn'), log.join(' '));
  assert.ok(log.includes('b:go:carn'), log.join(' '));
});

test('a fifth player is left out (FULL)', () => {
  const bus = [], log = [];
  const P = ['a', 'b', 'c', 'd', 'e'].map((id) => fakePlayer(id, bus, log));
  const deliver = () => { while (bus.length) { const m = bus.shift(); for (const p of P) if (p.q.me !== m.f) p.q.onMessage(m); } };
  for (let t = 0; t < BOARD_TIME + 1 && P[0].q.phase === 'hub'; t += 0.1) { for (const p of P) p.q.updateHub(0.1, t, true); deliver(); }
  assert.deepEqual(P[0].q.group, ['a', 'b', 'c', 'd']);
  assert.equal(P[4].q.phase, 'hub');
});
