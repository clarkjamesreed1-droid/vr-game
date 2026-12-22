// The Mines (build 95): the Starter Mine's layout, ores and upgrades.
import assert from 'node:assert/strict';
import { mineLayout, ORES, UPGRADES, MAX_UP, packSize, pickDamage, mineSave, CAMP, MINES } from '../src/mine.js';
import { reachable } from '../src/salvage.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ok - ${name}`); };

test('every floor cell can be reached from the elevator', () => {
  const L = mineLayout();
  const g = L.rows.map((r) => [...r]);
  const seen = reachable(g, [0, 10]);
  let floor = 0;
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) if (g[y][x] === '.') { floor++; assert.ok(seen.has(`${x},${y}`), `cell ${x},${y} is cut off`); }
  assert.ok(floor > 150, `a big mine (${floor} floor cells)`);
});
test('the camp is a closed room with the elevator and one tunnel out', () => {
  const L = mineLayout(), g = L.rows;
  let gaps = 0;
  for (let y = CAMP.y0 - 1; y <= CAMP.y1 + 1; y++) for (let x = CAMP.x0 - 1; x <= CAMP.x1 + 1; x++) {
    const edge = x === CAMP.x0 - 1 || x === CAMP.x1 + 1 || y === CAMP.y0 - 1 || y === CAMP.y1 + 1;
    if (edge && g[y][x] === '.') gaps++;
  }
  assert.equal(gaps, 2);
});
test('ore veins: lots, all against rock, copper near the camp and crystals deep', () => {
  const L = mineLayout(), g = L.rows;
  assert.ok(L.veins.length >= 60, `${L.veins.length} veins`);
  for (const v of L.veins) { assert.equal(g[v.y][v.x], '.'); assert.equal(g[v.y + v.dir[1]][v.x + v.dir[0]], '#'); assert.ok(ORES[v.type]); }
  const near = L.veins.filter((v) => Math.hypot(v.x - 4, v.y - 10) < 12);
  assert.ok(near.length && near.every((v) => v.type !== 'crystal'), 'no crystals right by the camp');
  assert.ok(L.veins.some((v) => v.type === 'crystal'));
  assert.ok(L.veins.some((v) => v.type === 'copper'));
});
test('upgrades: bigger pack, stronger pick, saved', () => {
  mineSave.reset();
  assert.equal(packSize(mineSave.tier('pack')), 4);
  assert.ok(pickDamage(MAX_UP) > pickDamage(0) * 3);
  for (const u of UPGRADES) assert.equal(u.costs.length, MAX_UP);
  assert.equal(mineSave.raise('pack'), true); assert.equal(packSize(mineSave.tier('pack')), 6);
  for (let k = 0; k < 10; k++) mineSave.raise('pack');
  assert.equal(mineSave.tier('pack'), MAX_UP);
  mineSave.addMined('iron', 2); assert.equal(mineSave.d.mined.iron, 2);
  mineSave.reset();
});
test('the mines open at levels 1, 20, 50, 100', () => {
  assert.deepEqual(MINES.map((m) => m.level), [1, 20, 50, 100]);
});
console.log(`${n} tests passed`);
