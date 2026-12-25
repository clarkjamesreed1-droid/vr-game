// Run with: node tests/sunken.test.mjs  (build 129: the Backrooms' sunken atrium and ramp rooms)
import assert from 'node:assert/strict';
import { Grid, gridFromDef } from '../src/ai.js';
import backrooms from '../src/maps/backrooms1.js';
import circus from '../src/maps/circus.js';
import workshop from '../src/maps/workshop.js';
import labyrinth from '../src/maps/labyrinth.js';
import playplace from '../src/maps/playplace.js';
import theater from '../src/maps/theater.js';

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
  const n = (ch) => [...circus.floors[circus.base]].filter((c) => ch.includes(c)).length;
  assert.ok(n('b') <= 10, `crates ${n('b')}`);
  assert.ok(n('1234RU') <= 6, 'only a couple of climbing designs');
});
test('every other Be the Monster map has an atrium wing: a sunken room the AI can get all round', () => {
  for (const d of [workshop, labyrinth, circus, playplace, theater]) {
    assert.ok(d.wing || d.pit, `${d.name} has a wing (the Circus: its ring pit)`);
    const g = new Grid(gridFromDef(d));
    let s; g.rows.forEach((r, y) => [...r].forEach((c, x) => { if (!s && c === 'S') s = [x, y, g.base]; }));
    const f = g.field(s);
    const Lv = d.floors.map((t) => t.trim().split('\n'));
    let pit = 0, bad = 0;
    Lv[0].forEach((r, y) => [...r].forEach((c, x) => { if (g.walkable(x, y, 0) && !g.stairOf(x, y, 0)) { pit++; if (!Number.isFinite(f[g.idx(x, y, 0)])) bad++; } }));
    assert.ok(pit > (d.pit ? 25 : 40), `${d.name}: a big pit floor (${pit})`);
    assert.equal(bad, 0, `${d.name}: every pit cell can be reached`);
    assert.ok(Lv[d.base].join('').split('~').length > 30, `${d.name}: open air at floor level (the drop)`);
  }
});
import('../src/beasts.js').then(({ fightAt, FIGHT }) => {
  const g = circus.floors[1].trim().split('\n'), c = circus.pit.x;
  assert.equal(g[c][c], '~', 'a hole in the middle');
  let ps = 0; g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'P') { ps++; assert.ok(Math.hypot(x - c, y - c) >= circus.pit.r, 'spawns not over the hole'); } }));
  assert.equal(ps, 10);
  const phases = new Set(); let minHalf = 9;
  for (let t = 0; t < FIGHT.period; t += 0.05) { const f = fightAt(t); phases.add(f.phase); minHalf = Math.min(minHalf, f.half); assert.ok(f.half * 2 >= 1.6, 'they never walk into each other'); assert.ok(f.half + 0.8 < (circus.pit.r - 0.5) * circus.cellSize, 'they stay in the pit'); }
  assert.deepEqual([...phases].sort(), ['back', 'charge', 'circle', 'clash']);
  assert.deepEqual(fightAt(1234.5), fightAt(1234.5));
  console.log('  ok - the Circus pit: in the middle of the ring, survivors round its edge, the beasts fight on the same clock for everyone');
  console.log(`${passed + 1} tests passed`);
});
