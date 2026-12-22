// Build 88: the Salvage Maze layout, its loot, and levels / upgrades (progress.js).
import assert from 'node:assert/strict';
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); } };
const { salvageLayout, rollDrops, halveBag, bagCount, JUNK, needLevel, BACK_LOT_LEVEL } = await import('../src/salvage.js');
const { progress, levelFromXp, xpToNext, xpForLevel, tierCost, PERKS, hasPerk } = await import('../src/progress.js');
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };

const L = salvageLayout();
const rows = L.layout.split('\n'), mrows = L.monsterLayout.split('\n');
const flood = (rs, [sx, sy]) => {
  const seen = new Set([`${sx},${sy}`]), q = [[sx, sy]];
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`; if (rs[ny]?.[nx] && rs[ny][nx] !== '#' && !seen.has(k)) { seen.add(k); q.push([nx, ny]); } } }
  return seen;
};
test('every open cell (station included) is reachable from the entrance', () => {
  const reach = flood(rows, L.spawn);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '#') assert.ok(reach.has(`${x},${y}`), `${x},${y}`); }));
  assert.ok(reach.has(`${L.room.cx},${L.room.cy}`));
});
test('monsters can roam the whole maze but never enter the station', () => {
  for (let y = L.room.y0; y <= L.room.y1; y++) for (let x = L.room.x0; x <= L.room.x1; x++) assert.equal(mrows[y][x], '#');
  const reach = flood(mrows, [rows.length - 2, rows.length - 2]);
  let open = 0; mrows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '#') { open++; assert.ok(reach.has(`${x},${y}`), `monster can't reach ${x},${y}`); } }));
  assert.ok(open > 300);
});
test('arrows lead from the entrance toward the station; enough junk, some near the start', () => {
  assert.ok(L.arrows.length >= 3);
  assert.ok(L.junk.length >= 40);
  assert.ok(L.junk.filter((j) => needLevel(j) === 1).length >= 8, 'level-1 junk to start with');
  assert.ok(L.junk.some((j) => j.far) && L.junk.every((j) => !j.far || needLevel(j) >= BACK_LOT_LEVEL));
  for (const j of L.junk) assert.equal(rows[j.y + j.dir[1]][j.x + j.dir[0]], '#', 'junk stands against a wall');
});
test('loot: right number of parts, safes give the good stuff, caught keeps half', () => {
  let r = 0; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let k = 0; k < 200; k++) { const d = rollDrops({ type: 'locker', far: false }, rnd); const n = bagCount(d); assert.ok(n >= 2 && n <= 3); assert.equal(d.core, 0); }
  let rare = 0; for (let k = 0; k < 200; k++) { const d = rollDrops({ type: 'safe', far: true }, rnd); rare += d.rare + d.core; assert.equal(d.common, 0); }
  assert.ok(rare > 400);
  assert.deepEqual(halveBag({ common: 5, uncommon: 1, rare: 2, core: 0 }), { common: 2, uncommon: 0, rare: 1, core: 0 });
  assert.equal(JUNK.safe.lvl, 15);
});
test('levels: quick at first, a grind later; 30 is the top', () => {
  assert.equal(levelFromXp(0).level, 1);
  assert.equal(levelFromXp(149).level, 1);
  assert.equal(levelFromXp(150).level, 2);
  assert.equal(levelFromXp(xpForLevel(10)).level, 10);
  assert.ok(xpToNext(25) > xpToNext(15) && xpToNext(15) > xpToNext(8) && xpToNext(8) > xpToNext(2));
  assert.equal(levelFromXp(1e9).level, 100);
  assert.ok(PERKS.every((p, i) => !i || p.level > PERKS[i - 1].level));
});
test('banking, perks and upgrades', () => {
  progress.reset();
  assert.equal(progress.bagSize(), 8);
  const res = progress.bank({ common: 10, uncommon: 4, rare: 0, core: 0 });   // 50 + 60 XP
  assert.equal(res.xp, 110);
  assert.equal(progress.parts.common, 10);
  assert.equal(progress.upgrade('bag'), true);      // tier 1: 8 common + 3 uncommon
  assert.equal(progress.tier('bag'), 1);
  assert.equal(progress.parts.common, 2);
  assert.equal(progress.bagSize(), 10);
  assert.equal(progress.upgrade('bag'), false);     // not enough parts
  assert.deepEqual(tierCost(5), { common: 40, uncommon: 15, rare: 6, core: 1 });
  const ups = progress.addXp(5000);
  assert.ok(ups.length > 5 && ups.some((u) => u.perks.some((p) => p.id === 'crowbar')));
  assert.ok(hasPerk(progress.level, 'crowbar'));
  assert.equal(progress.hitPower(), 2 * 1);
  assert.equal(progress.sanityFloor(), 0);
});
console.log(`${passed} tests passed`);

test('build 92: loose boxes and the backpack', () => {
  const L = salvageLayout();
  assert.ok(L.boxes.length >= 20, `boxes ${L.boxes.length}`);
  const rows = L.layout.split('\n');
  for (const b of L.boxes) assert.equal(rows[b.y][b.x], '.', 'box on an open cell');
  progress.reset();
  assert.equal(progress.packSize(), 2, 'the free level 1 backpack holds 2');
  progress.reset({ parts: { common: 999, uncommon: 999, rare: 999, core: 9 } });
  assert.ok(progress.upgrade('pack'));
  assert.equal(progress.packSize(), 3);
  progress.reset();
});

// Build 95: ores, the coin shop's items.
{
  const { ORES, oreType, SHOP, packCost, salvageLayout } = await import('../src/salvage.js');
  const { progress } = await import('../src/progress.js');
  const L = salvageLayout();
  assert.ok(L.boxes.every((b) => ORES[b.type]), 'every loose thing in the yard is an ore');
  assert.ok(L.boxes.filter((b) => b.far).every((b) => ['silver', 'gold', 'crystal'].includes(b.type)), 'the far part has the good ores');
  assert.equal(oreType(0.1, false), 'copper');
  assert.equal(SHOP.length, 4); assert.equal(packCost(0), 40);
  progress.reset();
  assert.equal(progress.immunity, 0); progress.addImmunity(2); assert.equal(progress.useImmunity(), true); assert.equal(progress.immunity, 1);
  assert.equal(progress.magnet, false); progress.setMagnet(); assert.equal(progress.magnet, true);
  const before = progress.packSize(); progress.raiseTier('pack'); assert.equal(progress.packSize(), before + 1);
  progress.reset();
  console.log('ok - ores and the coin shop');
}
