// The vents minigame: the maze is connected, the start and exit are open,
// and 3 orbs land in different reachable dead ends.
import assert from 'node:assert/strict';
import { ventMaze, VENT_N, VENT_START, VENT_EXIT, deadEnds, ductDistances, pickOrbs, ORBS_NEEDED, fmt } from '../src/vents.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };
const rows = ventMaze();

test('square maze with a solid border', () => {
  assert.equal(rows.length, VENT_N);
  assert.ok(rows.every((r) => r.length === VENT_N));
  assert.ok(rows[0].split('').every((c) => c === '#') && rows[VENT_N - 1].split('').every((c) => c === '#'));
  assert.ok(rows.every((r) => r[0] === '#' && r[VENT_N - 1] === '#'));
});
test('same maze for everyone (seeded)', () => assert.deepEqual(ventMaze(), rows));
test('every duct connects to the start, including the exit', () => {
  const d = ductDistances(rows, VENT_START);
  for (let z = 0; z < VENT_N; z++) for (let x = 0; x < VENT_N; x++) if (rows[z][x] === '.') assert.ok(d.has(x + ',' + z), `${x},${z}`);
  assert.ok(d.get(VENT_EXIT.join()) > 10, 'exit is a real trip away');
});
test('3 orbs in different dead ends, never at the start or exit', () => {
  for (let k = 0; k < 30; k++) {
    const o = pickOrbs(rows);
    assert.equal(o.length, ORBS_NEEDED);
    assert.equal(new Set(o.map((c) => c.join())).size, ORBS_NEEDED);
    const ends = new Set(deadEnds(rows).map((c) => c.join()));
    for (const c of o) { assert.ok(ends.has(c.join())); assert.notEqual(c.join(), VENT_START.join()); assert.notEqual(c.join(), VENT_EXIT.join()); }
  }
});
test('time format', () => { assert.equal(fmt(83.4), '1:23'); assert.equal(fmt(5), '0:05'); });
console.log(`${passed} tests passed`);
