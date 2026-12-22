// The Mines: the Starter Mine cave (build 98), ores and upgrades.
import assert from 'node:assert/strict';
import { caveField, FW, FH, CAMP, DOOR, REG, ORES, UPGRADES, MAX_UP, packSize, pickDamage, mineSave, MINES } from '../src/mine.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ok - ${name}`); };
const F = caveField();
const at = (i, j) => F.open[F.id(i, j)] === 1;

test('a cave five times the old mine (about 1,800 m2 of floor then)', () => {
  let open = 0; for (const v of F.open) open += v;
  assert.ok(open >= 9000, `${open} m2 of floor`);
  assert.ok(F.chambers.length >= 12, `${F.chambers.length} chambers`);
});
test('every open cell can be walked to from the elevator', () => {
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) if (at(i, j)) assert.ok(F.pathDist[F.id(i, j)] >= 0, `cell ${i},${j} is cut off`);
  assert.ok(at(DOOR.i0, DOOR.j0) && at(DOOR.i1, DOOR.j1), 'the doorway is open');
});
test('the camp is a dug room (straight walls) with only the doorway and the tunnel out', () => {
  let gaps = 0;
  for (let j = CAMP.j0 - 1; j <= CAMP.j1 + 1; j++) for (let i = CAMP.i0 - 1; i <= CAMP.i1 + 1; i++) {
    const edge = i === CAMP.i0 - 1 || i === CAMP.i1 + 1 || j === CAMP.j0 - 1 || j === CAMP.j1 + 1;
    if (edge && at(i, j)) gaps++;
    if (!edge) { assert.ok(at(i, j)); assert.equal(F.region[F.id(i, j)], REG.camp); }
  }
  assert.equal(gaps, 2 + 5, 'the 2 m doorway and the 5 m tunnel');
});
test('the minecart line runs from the camp far into the cave, on open floor', () => {
  const a = F.rail[0], b = F.rail[F.rail.length - 1];
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 80, 'it goes a long way');
  for (const p of F.rail) assert.ok(at(Math.floor(p.x), Math.floor(p.z)), `rail at ${p.x},${p.z} is in the rock`);
});
test('ore veins: lots, on natural rock, crystals deep inside', () => {
  assert.ok(F.veins.length >= 150, `${F.veins.length} veins`);
  for (const v of F.veins) { assert.ok(at(v.i, v.j)); assert.ok(!at(v.i + v.dir[0], v.j + v.dir[1])); assert.equal(F.region[F.id(v.i, v.j)], REG.natural); assert.ok(ORES[v.type]); }
  assert.ok(F.veins.filter((v) => v.d < 60).every((v) => v.type !== 'crystal'), 'no crystals near the camp');
  assert.ok(F.veins.some((v) => v.type === 'crystal'));
});
test('upgrades: bigger pack, stronger pick, saved', () => {
  mineSave.reset();
  assert.equal(packSize(mineSave.tier('pack')), 4);
  assert.ok(pickDamage(MAX_UP) > pickDamage(0) * 3);
  for (const u of UPGRADES) assert.equal(u.costs.length, MAX_UP);
  assert.equal(mineSave.raise('pack'), true); assert.equal(packSize(mineSave.tier('pack')), 6);
  for (let k = 0; k < 10; k++) mineSave.raise('pack');
  assert.equal(mineSave.tier('pack'), MAX_UP);
  mineSave.reset();
});
test('the mines open at levels 1, 20, 50, 100', () => assert.deepEqual(MINES.map((m) => m.level), [1, 20, 50, 100]));
console.log(`${n} tests passed`);
