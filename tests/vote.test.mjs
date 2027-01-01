// Run with: node tests/vote.test.mjs
import assert from 'node:assert/strict';
import { VoteCycle, PHASES, PHASE_SECONDS, START_DELAY } from '../src/vote.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }
const run = (v, s, dt = 0.1) => { const ev = []; for (let t = 0; t < s; t += dt) ev.push(...v.update(dt)); return ev; };

test('each timer waits for the first poke', () => {
  const v = new VoteCycle();
  run(v, PHASE_SECONDS * 5);
  assert.equal(v.phase.key, 'map');
  assert.equal(v.timeLeft, PHASE_SECONDS);
  assert.equal(v.armed, false);
  v.vote('a', 0);
  run(v, PHASE_SECONDS + 0.05);
  assert.equal(v.phase.key, 'mode');
  run(v, PHASE_SECONDS * 3);              // nobody voted on the mode yet
  assert.equal(v.phase.key, 'mode');
});

test('cycles map -> mode -> theme, 10 s each after a poke, then starts', () => {
  const v = new VoteCycle();
  assert.equal(v.phase.key, 'map');
  v.vote('a', 1);
  run(v, PHASE_SECONDS + 0.05);
  assert.equal(v.phase.key, 'mode');
  v.vote('a', 0);
  run(v, PHASE_SECONDS);
  assert.equal(v.phase.key, 'theme');
  v.vote('a', 1);
  const ev = run(v, PHASE_SECONDS + START_DELAY + 0.2);
  const start = ev.find((e) => e.type === 'start');
  assert.ok(start, 'round starts');
  assert.ok(PHASES[0].options.some((o) => o.id === start.result.map.id));
  assert.ok(['infection', 'one', 'two'].includes(start.result.mode.id));
  assert.ok(['survival', 'locate'].includes(start.result.theme.id));
  assert.equal(ev.filter((e) => e.type === 'start').length, 1);
});

test('majority wins', () => {
  const v = new VoteCycle();
  v.vote('a', 0);
  run(v, PHASE_SECONDS + 0.05);          // map decided
  v.vote('a', 2); v.vote('b', 2); v.vote('c', 0);
  run(v, PHASE_SECONDS);
  assert.equal(v.result.mode.id, 'two');
});

test('changing your vote replaces it', () => {
  const v = new VoteCycle();
  v.vote('a', 0);
  run(v, PHASE_SECONDS + 0.05);
  v.vote('a', 0); v.vote('a', 1);
  assert.deepEqual(v.counts(), [0, 1, 0, 0]);
});

test('ties are broken at random among the leaders', () => {
  const v = new VoteCycle(() => 0.99);
  v.vote('a', 0);
  run(v, PHASE_SECONDS + 0.05);
  v.vote('a', 0); v.vote('b', 1);
  run(v, PHASE_SECONDS);
  assert.equal(v.result.mode.id, 'one');
});

test('invalid poster index is ignored', () => {
  const v = new VoteCycle();
  assert.equal(v.vote('a', 5), false);
  assert.equal(PHASES[0].options.length, 7); // Backrooms, Santa's Workshop, Labyrinth, Circus, Playplace, Theater, Haunted School
});

test('build 124: each map vote shows 3 different maps at random', () => {
  const seen = new Set();
  for (let k = 0; k < 80; k++) {
    const v = new VoteCycle();
    assert.equal(v.phase.options.length, 3);
    assert.equal(new Set(v.phase.options.map((o) => o.id)).size, 3);
    v.phase.options.forEach((o) => seen.add(o.id));
  }
  assert.equal(seen.size, PHASES[0].options.length, 'every map comes up');
  const v = new VoteCycle(); v.setMapChoices(['theater', 'circus', 'workshop']);
  assert.deepEqual(v.phase.options.map((o) => o.id), ['theater', 'circus', 'workshop']);
});

console.log(`${passed} tests passed`);

test('IT SEES YOU and DARK (build 86, was NORMAL LIGHTING) are theme choices', () => {
  const ids = PHASES.find((p) => p.key === 'theme').options.map((o) => o.id);
  assert.ok(ids.includes('sees') && ids.includes('dark') && !ids.includes('lit'));
  assert.ok(ids.length <= 4, 'four posters fit on the wall');
});
