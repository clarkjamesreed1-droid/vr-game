// Run with: node tests/forest.test.mjs
// The Forest: the map is fully connected, every key spot, the cage and the
// exit can be reached, and the monster hears quiet/loud campers correctly.
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { forestLayout, forestGrid, LANDMARKS, CAMP, HUT, EXIT, N } from '../src/forest/forestmap.js';
import { Forest, pickKeys, KEYS_NEEDED, HEAR_NEAR, HEAR_FAR, CHASE_SPEED, STALK_SPEED } from '../src/forest/forest.js';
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

test('forest is the same for everyone (fixed seed) and 44 x 44', () => {
  assert.deepEqual(forestLayout(), rows);
  assert.equal(rows.length, N);
  assert.ok(rows.every((r) => r.length === N));
});

test('every open cell can be reached from camp', () => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g.walkable(x, y)) assert.ok(reach(x, y), `cell ${x},${y}`);
});

test('a key spot next to every landmark, the cage and the exit are reachable', () => {
  for (const l of LANDMARKS) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach(l.at[0] + dx, l.at[1] + dy)), l.name);
  assert.ok(reach(...HUT.cage), 'cage');
  assert.ok(reach(...HUT.door), 'hut door');
  assert.ok(reach(...EXIT), 'exit');
});

test('lots of trees', () => {
  const trees = rows.join('').split('T').length - 1;
  assert.ok(trees > 200, `${trees} trees`);
});

test('pickKeys picks 3 different landmarks', () => {
  for (let i = 0; i < 50; i++) {
    const k = pickKeys(LANDMARKS.length);
    assert.equal(k.length, KEYS_NEEDED);
    assert.equal(new Set(k).size, KEYS_NEEDED);
    assert.ok(k.every((x) => x >= 0 && x < LANDMARKS.length));
  }
});

test('the freed prisoner can walk out of the cage to the exit', () => {
  const w = new Walker(g, g.center(...HUT.cage), 3.3);
  const exit = g.center(...EXIT);
  for (let i = 0; i < 2000 && w.pos.distanceTo(exit) > 0.5; i++) w.moveTo(exit, 0.05, 1);
  assert.ok(w.pos.distanceTo(exit) < 0.6, `ended at ${w.pos.toArray()}`);
});

test('the monster: hears you close or fast, not slow and far, not up a tree', () => {
  const ctx = { keys: [], w: { cage: { outside: new Vector3(1, 0, 1) }, keySpots: [{ pos: new Vector3(5, 0, 5) }], spawns: [new Vector3(9, 0, 9)] }, h: { sound: {} } };
  const m = { ai: { pos: new Vector3(0, 0, 0) }, state: 'stalk', wander: null };
  const brain = (prey) => Forest.prototype.brain.call(ctx, m, 0.1, prey);
  // Slow and far: it keeps stalking.
  let r = brain([{ id: 'a', pos: new Vector3(12, 1.5, 0), spd: 1 }]);
  assert.equal(m.state, 'stalk'); assert.equal(r.speed, STALK_SPEED);
  // Fast within 20 m: it charges.
  r = brain([{ id: 'a', pos: new Vector3(HEAR_FAR - 2, 1.5, 0), spd: 3 }]);
  assert.equal(m.state, 'chase'); assert.equal(r.speed, CHASE_SPEED);
  // Lost you: it searches where it last heard you.
  r = brain([{ id: 'a', pos: new Vector3(30, 1.5, 0), spd: 0 }]);
  assert.equal(m.state, 'search'); assert.ok(r.target.x > 15);
  // Close, even standing still: it hears you.
  m.state = 'stalk';
  brain([{ id: 'a', pos: new Vector3(HEAR_NEAR - 1, 1.5, 0), spd: 0 }]);
  assert.equal(m.state, 'chase');
  // Up a tree (head 5 m up): safe.
  m.state = 'stalk';
  brain([{ id: 'a', pos: new Vector3(2, 5, 0), spd: 0 }]);
  assert.equal(m.state, 'stalk');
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
