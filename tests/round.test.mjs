// Run with: node tests/round.test.mjs
import assert from 'node:assert/strict';
import { Round, scrollsNeeded, pickScrollSpots, formatTime, ROUND_SECONDS } from '../src/round.js';
import map from '../src/maps/backrooms1.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }
const run = (r, seconds, dt = 0.1) => { const ev = []; for (let t = 0; t < seconds; t += dt) ev.push(...r.update(dt)); return ev; };

test('scroll formula: ceil(survivors x 1.5)', () => {
  assert.equal(scrollsNeeded(1), 2);
  assert.equal(scrollsNeeded(5), 8);
  assert.equal(scrollsNeeded(6), 9);
  assert.equal(scrollsNeeded(19), 29); // 20 players, 1 monster
});

test('countdown then collect phase', () => {
  const r = new Round(5);
  run(r, 5.2);
  assert.equal(r.state, 'collect');
  assert.equal(r.needed, 8);
});

test('collecting all scrolls triggers the alarm, escaping wins', () => {
  const r = new Round(2);
  run(r, 6);
  const ev = [];
  for (let i = 0; i < 3; i++) ev.push(...r.collectScroll());
  assert.equal(r.state, 'escape');
  assert.ok(ev.some((e) => e.type === 'alarm'));
  assert.equal(r.monsterSpeed, 1.1);
  assert.ok(!r.escaped().some((e) => e.type === 'won'), 'one of two out: not over yet');
  assert.ok(r.escaped().some((e) => e.type === 'won'), 'both out: survivors win');
});

test('many survivors: one dying does not end the round', () => {
  const r = new Round(9);
  run(r, 6);
  const ev = r.killed();
  assert.deepEqual(ev.map((e) => e.type), ['died']);
  assert.equal(r.state, 'collect');
  for (let i = 0; i < 7; i++) r.killed();
  assert.equal(r.alive, 1);
  assert.deepEqual(r.killed().map((e) => e.type), ['died', 'killed']);
  assert.equal(r.state, 'lost');
});

test('some escape, the rest die: survivors win', () => {
  const r = new Round(3);
  run(r, 6);
  for (let i = 0; i < 5; i++) r.collectScroll();
  r.escaped();
  r.killed();
  const ev = r.killed();
  assert.ok(ev.some((e) => e.type === 'won'));
});

test('clock runs out after someone escaped: survivors win', () => {
  const r = new Round(3);
  run(r, 6);
  for (let i = 0; i < 5; i++) r.collectScroll();
  r.escaped();
  const ev = run(r, ROUND_SECONDS + 1);
  assert.ok(ev.some((e) => e.type === 'won'));
});

test('a survivor leaving mid-round counts them out', () => {
  const r = new Round(2, 'survival');
  run(r, 6);
  r.killed();
  assert.deepEqual(r.left().map((e) => e.type), ['lost']);
});

test('time runs out while collecting: monster wins', () => {
  const r = new Round(5);
  const ev = run(r, 5 + ROUND_SECONDS + 1);
  assert.ok(ev.some((e) => e.type === 'lost'));
});

test('escape uses the time left on the same clock', () => {
  const r = new Round(1);
  run(r, 5 + 100);
  r.collectScroll(); r.collectScroll();
  assert.equal(r.state, 'escape');
  assert.ok(r.timeLeft < 51 && r.timeLeft > 49);
  const ev = run(r, 51);
  assert.ok(ev.some((e) => e.type === 'lost'));
});

test('round signals "over" once, a few seconds after it ends', () => {
  const r = new Round(1);
  run(r, 6); r.collectScroll(); r.collectScroll(); r.escaped();
  const ev = run(r, 10);
  assert.equal(ev.filter((e) => e.type === 'over').length, 1);
});

test('survival theme: no scrolls, survivors win when time runs out', () => {
  const r = new Round(5, 'survival');
  assert.equal(r.needed, 0);
  run(r, 5.2);
  assert.equal(r.state, 'survive');
  assert.deepEqual(r.collectScroll(), []);
  const ev = run(r, 151);
  assert.ok(ev.some((e) => e.type === 'survived'));
  assert.equal(r.state, 'won');
});

test('map has enough scroll spots for a full 20-player room', () => {
  const n = [...(map.floors || [map.layout]).join('')].filter((c) => c === 's' || c === 'h').length;
  assert.ok(n >= scrollsNeeded(19), `${n} spots`);
});

test('spot picker includes a high ledge spot', () => {
  const spots = [...Array(30)].map((_, i) => ({ id: i, high: i >= 28 }));
  for (let k = 0; k < 50; k++) assert.ok(pickScrollSpots(spots, 8).some((s) => s.high));
});

test('time format', () => {
  assert.equal(formatTime(150), '2:30');
  assert.equal(formatTime(9.2), '0:10');
});

console.log(`${passed} tests passed`);
