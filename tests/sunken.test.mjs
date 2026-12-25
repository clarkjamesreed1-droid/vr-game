// Run with: node tests/sunken.test.mjs  (build 129: the Backrooms' sunken atrium and ramp rooms)
import assert from 'node:assert/strict';
import { Grid, gridFromDef } from '../src/ai.js';
import backrooms from '../src/maps/backrooms1.js';
import circus from '../src/maps/circus.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }
const L = backrooms.floors.map((t) => t.trim().split('\n').map((r) => r.trimEnd()));

test('the maze is the top floor (level 3) and the atrium drops two floors below it', () => {
  assert.equal(backrooms.base, 2);
  assert.equal(L.length, 3);
  assert.ok(L[2].join('').includes('S') && L[2].join('').includes('G'), 'monster spawn and gate on the maze level');
  assert.ok(!L[0].join('').includes('P') && !L[1].join('').includes('P'), 'nobody spawns down below');
  const pitFloor = L[0].join('').split('').filter((c) => c === '.').length;
  assert.ok(pitFloor > 100, 'a big pit floor');
});

test('at least 5 ramps sink through the maze floor down to rooms, and every room can be reached', () => {
  assert.ok(backrooms.rampRooms.length >= 5, `${backrooms.rampRooms.length} ramp rooms`);
  const g = new Grid(gridFromDef(backrooms));
  let s; g.rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S') s = [x, y, g.base]; }));
  const f = g.field(s);
  for (const [ex, ey, dx, dy] of backrooms.rampRooms) {
    for (let i = 1; i <= 5; i++) { assert.equal(L[2][ey + dy * i][ex + dx * i], '~', 'a slot in the maze floor'); assert.ok('^v<>'.includes(L[1][ey + dy * i][ex + dx * i]), 'a ramp under it'); }
    const [rx, ry] = [ex + dx * 7, ey + dy * 7];
    assert.equal(L[1][ry][rx] === '#', false, 'a room at the bottom');
    assert.ok(Number.isFinite(f[g.idx(rx, ry, 1)]), `the room past ramp ${ex},${ey} can be reached`);
  }
  // Nothing below the maze level is reachable except through the atrium and the ramps.
  let below = 0; for (let l = 0; l < 2; l++) L[l].forEach((r, y) => [...r].forEach((c, x) => { if (g.walkable(x, y, l) && !g.stairOf(x, y, l) && !Number.isFinite(f[g.idx(x, y, l)])) below++; }));
  assert.equal(below, 0, 'no unreachable cells down below');
});

test('the AI knows where the floors are: the maze at y 0, the pit 2 floors down', () => {
  const g = new Grid(gridFromDef(backrooms));
  assert.equal(g.heightAt(0, 0), 0);
  assert.ok(Math.abs(g.heightAt(0, 0, 0) + 2 * 3.3) < 1e-9);
  let p; L[0].forEach((r, y) => [...r].forEach((c, x) => { if (!p && c === '.') p = [x, y]; }));
  const pos = g.center(p[0], p[1], 0);
  assert.equal(g.cellOf(pos)[2], 0, 'a point on the pit floor is on level 0');
});

test('the circus is less cramped', () => {
  const n = (ch) => [...circus.layout].filter((c) => ch.includes(c)).length;
  assert.ok(n('b') <= 10, `crates ${n('b')}`);
  assert.ok(n('1234RU') <= 6, 'only a couple of climbing designs');
});
console.log(`${passed} tests passed`);
