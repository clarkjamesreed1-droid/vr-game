// Run with: node tests/ai.test.mjs
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { Grid, gridFromDef, MonsterAI, SurvivorAI, FLEE_RADIUS } from '../src/ai.js';
import map from '../src/maps/backrooms1.js';
import workshop from '../src/maps/workshop.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }
const grid = new Grid(gridFromDef(map));
const find = (ch) => {
  const out = [];
  grid.rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === ch) out.push(grid.center(x, y)); }));
  return out;
};
const exit = find('S')[0];
const spawns = find('P');

test('every survivor spawn is reachable from the monster spawn', () => {
  const f = grid.field(grid.cellOf(exit));
  for (const p of spawns) {
    const [x, y] = grid.cellOf(p);
    assert.ok(Number.isFinite(f[y * grid.w + x]), `spawn ${x},${y}`);
  }
});

test('AI monster reaches a far, still player without walking through walls', () => {
  const m = new MonsterAI(grid, exit);
  const target = spawns.reduce((a, b) => (a.distanceTo(exit) > b.distanceTo(exit) ? a : b));
  let t = 0;
  while (m.pos.distanceTo(target) > 0.5 && t < 120) {
    m.update(1 / 30, target);
    const [cx, cy, cl] = grid.cellOf(m.pos);   // (it may take the stairs over the atrium)
    assert.ok(grid.walkable(cx, cy, cl) || grid.stairOf(cx, cy, cl), `monster inside wall at ${cx},${cy},${cl}`);
    t += 1 / 30;
  }
  assert.ok(t < 120, 'monster arrived');
  console.log(`     (took ${t.toFixed(1)} s to cross the map)`);
});

test('escape speed bonus makes the monster faster', () => {
  const a = new MonsterAI(grid, exit), b = new MonsterAI(grid, exit);
  const target = spawns[0];
  for (let i = 0; i < 60; i++) { a.update(1 / 30, target, 1); b.update(1 / 30, target, 1.1); }
  assert.ok(b.pos.distanceTo(target) < a.pos.distanceTo(target));
});

test('AI survivor collects scrolls then escapes when the alarm sounds', () => {
  const s = new SurvivorAI(grid, spawns[0]);
  const far = new Vector3(999, 0, 999);
  const scrollSpots = find('s').slice(0, 2).map((pos, i) => ({ pos, id: i }));
  let left = scrollSpots.slice();
  let t = 0;
  while (left.length && t < 200) {
    const r = s.update(1 / 30, { monster: far, scrolls: left, alarm: false, exit, theme: 'locate' });
    if (r.collected) left = left.filter((x) => x !== r.collected);
    t += 1 / 30;
  }
  assert.equal(left.length, 0, 'collected both');
  t = 0;
  while (s.pos.distanceTo(exit) > 0.9 && t < 120) { s.update(1 / 30, { monster: far, scrolls: [], alarm: true, exit, theme: 'locate' }); t += 1 / 30; }
  assert.ok(s.pos.distanceTo(exit) <= 0.9, 'reached exit');
});

test('AI survivor runs away from a nearby monster', () => {
  const s = new SurvivorAI(grid, spawns[1]);
  const monster = s.pos.clone().add(new Vector3(1.5, 0, 0));
  const [mx, my] = grid.cellOf(monster);
  if (!grid.walkable(mx, my)) monster.set(s.pos.x - 1.5, 0, s.pos.z);
  const d0 = s.pos.distanceTo(monster);
  for (let i = 0; i < 30; i++) s.update(1 / 30, { monster, scrolls: [], alarm: false, exit, theme: 'survival' });
  assert.equal(s.task, 'flee');
  assert.ok(s.pos.distanceTo(monster) > d0, 'got further away');
  assert.ok(d0 < FLEE_RADIUS);
});

// ---- Santa's Workshop: two floors joined by stairs ----
const wg = new Grid(gridFromDef(workshop));
const wfind = (ch) => {
  const out = [];
  wg.levels.forEach((rows, l) => rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === ch) out.push(wg.center(x, y, l)); })));
  return out;
};
const wS = wfind('S')[0];

// The Atrium (giant 3-floor room in the Backrooms' corner).
const allCells = (g) => {
  const out = [];
  g.levels.forEach((rows, l) => rows.forEach((r, y) => [...r].forEach((c, x) => { if (g.walkable(x, y, l)) out.push([x, y, l]); })));
  return out;
};
test('backrooms: every walkable cell on all 3 floors is reachable from the monster spawn', () => {
  assert.equal(grid.levels.length, 3);
  const f = grid.field(grid.cellOf(exit));
  const bad = allCells(grid).filter(([x, y, l]) => !Number.isFinite(f[grid.idx(x, y, l)]));
  assert.equal(bad.length, 0, `unreachable: ${bad.slice(0, 5).join(' | ')}`);
  assert.ok(allCells(grid).some(([, , l]) => l === 2), 'has a top balcony');
});

test('backrooms: the Atrium has a second way out (main hallway blocked)', () => {
  const n = 33, seam = n - 1;
  const levels = grid.levels.map((rows) => [...rows]);
  // Wall up every ground-floor doorway on the corner's left seam (the main hallway).
  for (let y = seam; y < grid.h; y++) {
    const r = levels[0][y];
    if (r[seam] !== '#' && r[seam] !== '@') levels[0][y] = r.slice(0, seam) + '#' + r.slice(seam + 1);
  }
  const g2 = new Grid({ ...gridFromDef(map), levels });
  const f = g2.field(g2.cellOf(exit));
  const mid = [seam + 20, seam + 20, 0]; // middle of the giant room
  assert.ok(g2.walkable(...mid));
  assert.ok(Number.isFinite(f[g2.idx(...mid)]), 'room reachable without the main hallway');
});

test('backrooms: AI monster climbs to the top balcony of the Atrium', () => {
  const top = allCells(grid).filter(([, , l]) => l === 2).map(([x, y, l]) => grid.center(x, y, l));
  const target = top[Math.floor(top.length / 2)];
  const m = new MonsterAI(grid, exit);
  let t = 0, maxY = 0;
  while (m.pos.distanceTo(target) > 0.6 && t < 200) {
    m.update(1 / 30, target);
    maxY = Math.max(maxY, m.pos.y);
    const [cx, cy, l] = grid.cellOf(m.pos);
    assert.ok(grid.walkable(cx, cy, l) || grid.stairOf(cx, cy, l) || grid.stairOf(cx, cy, l - 1), `inside wall at ${cx},${cy},${l}`);
    t += 1 / 30;
  }
  assert.ok(t < 200, `reached the top balcony (stuck at ${m.pos.toArray().map((v) => v.toFixed(1))})`);
  console.log(`     (reached y=${target.y.toFixed(1)} in ${t.toFixed(1)} s)`);
});

test('workshop: every spawn and scroll spot on both floors is reachable', () => {
  const f = wg.field(wg.cellOf(wS));
  const spots = [...wfind('P'), ...wfind('s')];
  assert.ok(spots.some((p) => p.y > 1), 'has upstairs spots');
  for (const p of spots) {
    const c = wg.cellOf(p);
    assert.ok(Number.isFinite(f[wg.idx(...c)]), `unreachable ${c}`);
  }
});

test('workshop: AI monster climbs the stairs to an upstairs player and back down', () => {
  const up = wfind('P').filter((p) => p.y > 1);
  const m = new MonsterAI(wg, wS);
  for (const target of [up[0], wfind('P').find((p) => p.y === 0 && p.distanceTo(wS) > 8)]) {
    let t = 0, maxY = 0;
    while (m.pos.distanceTo(target) > 0.6 && t < 90) {
      m.update(1 / 30, target);
      maxY = Math.max(maxY, m.pos.y);
      const [cx, cy, l] = wg.cellOf(m.pos);
      assert.ok(wg.walkable(cx, cy, l) || wg.stairOf(cx, cy, l) || wg.stairOf(cx, cy, l - 1), `inside wall at ${cx},${cy},${l}`);
      t += 1 / 30;
    }
    assert.ok(t < 90, `reached ${target.toArray()} (stuck at ${m.pos.toArray().map((v) => v.toFixed(1))})`);
    console.log(`     (reached y=${target.y.toFixed(1)} in ${t.toFixed(1)} s)`);
  }
});

console.log(`${passed} tests passed`);
