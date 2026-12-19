import test from 'node:test';
import assert from 'node:assert/strict';
import { makePuzzles, labStep, mergeState, freshState, fmtTime, roomOf, rng, DOOR_Z, MON_SPEED } from '../src/lab.js';
import { GAMES, better } from '../src/scores.js';
import { Vector3 } from '../lib/three/three.module.js';

test('puzzles are the same for the same seed (friends share them)', () => {
  const a = makePuzzles(1234567), b = makePuzzles(1234567);
  assert.deepEqual(a, b);
  assert.notDeepEqual(makePuzzles(1), makePuzzles(2));
});

test('puzzles are well formed', () => {
  for (let seed = 1; seed < 200; seed++) {
    const p = makePuzzles(seed * 7919);
    assert.match(p.code, /^\d{4}$/);
    assert.equal(p.code, p.digits.join(''));
    assert.equal(new Set(p.clueSpots).size, 4, 'four different clue spots');
    assert.deepEqual([...p.leverColors].sort(), [0, 1, 2, 3]);
    assert.deepEqual([...p.leverOrder].sort(), [0, 1, 2, 3]);
    assert.equal(p.pieceSpots.length, 3);
    p.pieceSpots.forEach((s, room) => assert.equal(roomOf(s[0], s[2]), room, 'one key piece in each room'));
    for (const s of p.pieceSpots) assert.ok(s[1] < 1.3, 'pieces are within a monkey\'s reach');
  }
});

test('rng gives numbers in 0..1', () => {
  const r = rng(42);
  for (let i = 0; i < 1000; i++) { const v = r(); assert.ok(v >= 0 && v < 1); }
});

test('the monster walks toward you inside a room', () => {
  const from = new Vector3(3, 0, -12), to = new Vector3(-3, 0, -12);
  const next = labStep(from, to, 0.5, [false, false]);
  assert.ok(next.x < from.x);
  assert.ok(Math.abs(from.distanceTo(next) - MON_SPEED * 0.5) < 1e-6);
});

test('a closed door stops the monster; an open one lets it through', () => {
  const from = new Vector3(2, 0, -12), you = new Vector3(0, 0, -3);   // it is in the lab, you are in the office
  assert.deepEqual(labStep(from, you, 0.1, [false, false]).toArray(), from.toArray());
  let p = from.clone();
  for (let i = 0; i < 400 && roomOf(p.x, p.z) !== 0; i++) p = labStep(p, you, 0.05, [true, false]);
  assert.equal(roomOf(p.x, p.z), 0, 'reached the office through door 1');
  // and it goes on to you
  for (let i = 0; i < 400; i++) p = labStep(p, you, 0.05, [true, false]);
  assert.ok(p.distanceTo(you) < 0.1);
});

test('the monster never leaves the rooms', () => {
  let p = new Vector3(5, 0, -18);
  const you = new Vector3(-20, 0, 40);   // far outside
  for (let i = 0; i < 300; i++) { p = labStep(p, you, 0.1, [true, true]); assert.ok(p.z <= 0 && p.z >= -30 && Math.abs(p.x) <= 6); }
  assert.ok(DOOR_Z.length === 2);
});

test('merging states: doors only open, newer pieces win', () => {
  const a = freshState(100), b = freshState(100);
  b.doors[0] = true; b.pieces[1] = { st: 2, v: 3, by: 'x', p: null };
  a.pieces[1] = { st: 1, v: 2, by: 'me', p: null };
  a.doors[1] = true;
  const m = mergeState(a, b);
  assert.deepEqual(m.doors, [true, true]);
  assert.equal(m.pieces[1].st, 2);
  // an older message can't undo a placed piece
  const old = freshState(100);
  assert.equal(mergeState(m, old).pieces[1].st, 2);
  assert.equal(mergeState(m, old).doors[0], true);
  // the key
  b.key = { st: 3, v: 5, by: '' };
  assert.equal(mergeState(a, b).key.st, 3);
});

test('lab times show as m:ss and lower is better on the board', () => {
  assert.equal(fmtTime(0), '0:00');
  assert.equal(fmtTime(65), '1:05');
  assert.equal(fmtTime(480), '8:00');
  assert.ok(GAMES.lab.low);
  assert.equal(GAMES.lab.fmt(125), '2:05');
  assert.ok(better('lab', 100, 200));
  assert.ok(!better('lab', 300, 200));
});
