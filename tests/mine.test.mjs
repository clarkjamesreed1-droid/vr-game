// The Mines: the Starter Mine cave (build 98), ores and upgrades.
import assert from 'node:assert/strict';
import { caveField, FW, FH, CAMP, DOOR, REG, ORES, UPGRADES, MAX_UP, packSize, pickDamage, mineSave, MINES, WATER_ENTRY, WATER_LEVEL } from '../src/mine.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ok - ${name}`); };
const F = caveField();
const at = (i, j) => F.open[F.id(i, j)] === 1;

test('build 125: three times the floor of build 98 (about 10,000 m2 then)', () => {
  let open = 0; for (const v of F.open) open += v;
  assert.ok(open >= 27000, `${open} m2 of floor`);
  assert.ok(F.chambers.length >= 50, `${F.chambers.length} chambers`);
  assert.ok(F.veins.length >= 500, `${F.veins.length} veins`);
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
// ---- Build 125: the water hole and the Flooded Caves ----
const Wf = caveField(21, true);
const wat = (i, j) => Wf.open[Wf.id(i, j)] === 1;
test('the water hole: in the open middle of a chamber partway in, off the rails, level 20', () => {
  assert.ok(F.pool, 'there is a water hole');
  const i = Math.floor(F.pool.x), j = Math.floor(F.pool.z);
  assert.ok(at(i, j) && F.sd[F.id(i, j)] >= 4.5, 'room round it for the pool');
  assert.ok(F.pool.d > 40, `it's well into the cave (${F.pool.d} m walk)`);
  assert.ok(F.rail.every((p) => Math.hypot(p.x - F.pool.x, p.z - F.pool.z) >= 6), 'not on the minecart line');
  assert.equal(WATER_LEVEL, 20);
  assert.deepEqual(MINES.find((m) => m.id === 'water'), { id: 'water', name: 'THE FLOODED CAVES', level: 20, open: true });
});
test('the Flooded Caves are the same size as the Starter Mine', () => {
  assert.equal(Wf.open.length, F.open.length);
  let a = 0, b = 0; for (const v of F.open) a += v; for (const v of Wf.open) b += v;
  assert.ok(b > a * 0.8 && b < a * 1.25, `floor: ${b} m2 under water vs ${a} m2 up top`);
  assert.ok(Wf.chambers.length >= 50);
  assert.ok(Wf.ox !== F.ox || Wf.oz !== F.oz, 'a separate place');
});
test('Flooded Caves: everything reachable from under the water hole, no camp, no rails', () => {
  assert.ok(wat(Math.floor(WATER_ENTRY.x), Math.floor(WATER_ENTRY.z)));
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) if (wat(i, j)) assert.ok(Wf.pathDist[Wf.id(i, j)] >= 0, `cell ${i},${j} is cut off`);
  assert.equal(Wf.rail.length, 0);
  assert.ok(!Wf.region.some((r) => r !== REG.natural), 'all natural cave');
  assert.equal(Wf.pool, null);
});
test('Flooded Caves: only underwater ore, better further in, higher up the walls', () => {
  assert.ok(Wf.veins.length >= 400, `${Wf.veins.length} veins`);
  for (const v of Wf.veins) { assert.ok(ORES[v.type].wet, v.type); assert.ok(wat(v.i, v.j) && !wat(v.i + v.dir[0], v.j + v.dir[1])); }
  for (const v of F.veins) assert.ok(!ORES[v.type].wet, 'no underwater ore up top');
  assert.ok(Wf.veins.filter((v) => v.d < 80).every((v) => v.type !== 'gold'), 'no sunken gold near the hole');
  assert.ok(Wf.veins.some((v) => v.type === 'gold') && Wf.veins.some((v) => v.h > 2), 'gold further in; veins you swim up to');
  const best = (k) => Math.max(...Object.values(ORES).filter((o) => !!o.wet === k).map((o) => o.coins));
  assert.ok(best(true) > best(false), 'worth the swim');
});
console.log(`${n} tests passed`);
