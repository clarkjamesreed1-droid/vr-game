// Run with: node tests/forest.test.mjs
// The Forest: the map is fully connected, every key spot, the cage and the
// exit can be reached, and the monster hears quiet/loud campers correctly.
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { forestLayout, forestGrid, LANDMARKS, CAMP, HUT, EXIT, N, pickKeyCells, rng } from '../src/forest/forestmap.js';
import { Forest, KEYS_NEEDED, CHASE_SPEED, STALK_SPEED, hearRange, BUMP, VOICE_MAX } from '../src/forest/forest.js';
import { micLevel } from '../src/forest/mic.js';
import { Walker } from '../src/ai.js';
import backrooms1 from '../src/maps/backrooms1.js';
import { Grid, gridFromDef } from '../src/ai.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok -', name); };

const rows = forestLayout();
const g = forestGrid(rows);
const start = [CAMP[0] + 2, CAMP[1]];
const field = g.field(start);
const reach = (x, y) => Number.isFinite(field[g.idx(x, y)]) && field[g.idx(x, y)] >= 0;

test('forest is the same for everyone (fixed seed) and 88 x 88 (176 m)', () => {
  assert.deepEqual(forestLayout(), rows);
  assert.equal(rows.length, N);
  assert.ok(rows.every((r) => r.length === N));
});

test('every open cell can be reached from camp', () => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g.walkable(x, y)) assert.ok(reach(x, y), `cell ${x},${y}`);
});

test('every landmark, the cage and the exit are reachable', () => {
  for (const l of LANDMARKS) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach(l.at[0] + dx, l.at[1] + dy)), l.name);
  assert.ok(reach(...HUT.cage), 'cage');
  assert.ok(reach(...HUT.door), 'hut door');
  assert.ok(reach(...EXIT), 'exit');
});

test('lots of trees', () => {
  const trees = rows.join('').split('T').length - 1;
  assert.ok(trees > 900, `${trees} trees`);
});

test('keys go on random open spots, far apart, away from camp, jail and gate', () => {
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const k = pickKeyCells(rows, rng(i + 1));
    assert.equal(k.length, KEYS_NEEDED);
    for (const [x, y] of k) {
      assert.equal(rows[y][x], '.');
      assert.ok(reach(x, y), `key ${x},${y} reachable`);
      assert.ok(Math.hypot(x - CAMP[0], y - CAMP[1]) >= 12, 'not at camp');
      assert.ok(!(x >= HUT.x0 - 2 && x <= HUT.x1 + 2 && y >= HUT.y0 - 2 && y <= HUT.y1 + 3), 'not at the jail');
      seen.add(`${x},${y}`);
    }
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) assert.ok(Math.hypot(k[a][0] - k[b][0], k[a][1] - k[b][1]) >= 14, 'far apart');
  }
  assert.ok(seen.size > 120, `different spots every hunt (${seen.size})`);
});

test('the freed prisoner can walk out of the cage to the exit', () => {
  const w = new Walker(g, g.center(...HUT.cage), 3.3);
  const exit = g.center(...EXIT);
  for (let i = 0; i < 2000 && w.pos.distanceTo(exit) > 0.5; i++) w.moveTo(exit, 0.05, 1);
  assert.ok(w.pos.distanceTo(exit) < 0.6, `ended at ${w.pos.toArray()}`);
});

test('hearing range: silent and still = only a bump; steps and voice carry', () => {
  assert.equal(hearRange(0, 0), BUMP);
  assert.equal(hearRange(0.2, 0), BUMP);            // tiny shuffle: silent
  assert.ok(hearRange(1, 0) > 4 && hearRange(1, 0) < 6);
  assert.ok(hearRange(4, 0) > 18);                  // running
  assert.ok(hearRange(0, 0.1) > 6 && hearRange(0, 0.1) < 12);   // a quiet word
  assert.equal(hearRange(0, 1), VOICE_MAX);         // a scream
  assert.equal(hearRange(5, 0, true), 0);           // climbing a tree is quiet...
  assert.ok(hearRange(0, 0.5, true) > 15);          // ...but talking up there isn't
});

test('microphone loudness: room noise is silence, shouting is 1', () => {
  assert.equal(micLevel(-70), 0);
  assert.equal(micLevel(-50), 0);
  assert.ok(micLevel(-35) > 0.3 && micLevel(-35) < 0.6);
  assert.equal(micLevel(-5), 1);
});

test('the monster finds you only by sound', () => {
  const ctx = { keys: [], w: { cage: { outside: new Vector3(1, 0, 1) }, spots: [{ pos: new Vector3(5, 0, 5) }], spawns: [new Vector3(9, 0, 9)] }, h: { sound: {} } };
  const m = { ai: { pos: new Vector3(0, 0, 0) }, state: 'stalk', wander: null };
  const brain = (prey) => Forest.prototype.brain.call(ctx, m, 0.1, prey);
  const P = (x, spd, voice = 0, y = 1.5) => [{ id: 'a', pos: new Vector3(x, y, 0), spd, voice }];
  // Standing still and silent 3 m away: it walks past.
  let r = brain(P(3, 0));
  assert.equal(m.state, 'stalk'); assert.equal(r.speed, STALK_SPEED);
  // Bumping into it: it notices.
  brain(P(1, 0)); assert.equal(m.state, 'chase');
  m.state = 'stalk';
  // Walking slowly 12 m away: not heard. Running 12 m away: heard.
  brain(P(12, 1)); assert.equal(m.state, 'stalk');
  r = brain(P(12, 3.5)); assert.equal(m.state, 'chase'); assert.equal(r.speed, CHASE_SPEED);
  // Gone quiet: it searches where it last heard you.
  r = brain(P(12, 0)); assert.equal(m.state, 'search'); assert.ok(r.target.x > 10);
  // Talking 20 m away, standing still: heard.
  m.state = 'stalk';
  brain(P(20, 0, 0.6)); assert.equal(m.state, 'chase');
  // Up a tree, silent: safe.
  m.state = 'stalk';
  brain(P(2, 3, 0, 5)); assert.equal(m.state, 'stalk');
});

test('Backrooms: the top-left quarter is cut, everything left is connected', () => {
  const gb = new Grid(gridFromDef(backrooms1));
  const L = gb.levels[0];
  const h = L.length, w = L[0].length;
  let open = 0;
  for (let y = 0; y < h / 3 - 1; y++) for (let x = 0; x < w / 3 - 1; x++) if (L[y][x] !== '@') open++;
  assert.equal(open, 0, 'top-left copy removed');
  let s; L.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S') s = [x, y, 0]; }));
  const f = gb.field(s);
  let bad = 0;
  gb.levels.forEach((rows, l) => rows.forEach((r, y) => [...r].forEach((c, x) => { if (gb.walkable(x, y, l) && !gb.stairOf(x, y, l) && !Number.isFinite(f[gb.idx(x, y, l)])) bad++; })));
  assert.equal(bad, 0, 'unreachable cells');
});

console.log(`\n${passed} passed`);
