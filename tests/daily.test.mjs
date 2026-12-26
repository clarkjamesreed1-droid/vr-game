// Build 135: maps nudged a minuscule amount, and a daily shop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nudge } from '../src/maps/nudge.js';
import { dailyShop, priceOf, ITEMS, SLOTS, itemById } from '../src/accessories.js';
import { Grid, gridFromDef } from '../src/ai.js';

const IDS = ['backrooms1', 'workshop', 'labyrinth', 'circus', 'playplace', 'theater'];
// cells of the main floor reachable from its first walkable cell (4 directions, same floor)
const reachable = (def) => {
  const g = new Grid(gridFromDef(def)), l = g.base || 0, seen = new Set(), q = [];
  for (let y = 0; y < g.h && !q.length; y++) for (let x = 0; x < g.w; x++) if (g.walkable(x, y, l)) { q.push([x, y]); break; }
  while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || !g.walkable(x, y, l)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  return seen.size;
};

test('nudged maps change a little, the same every time, and nothing gets cut off', async () => {
  for (const id of IDS) {
    const def = (await import(`../src/maps/${id}.js`)).default;
    const a = nudge(def, 'build135'), b = nudge(def, 'build135');
    assert.deepEqual(a.floors || a.layout, b.floors || b.layout, `${id} same for every player`);
    const diff = (a.floors || [a.layout]).join('').split('').filter((c, i) => c !== (def.floors || [def.layout]).join('')[i]).length;
    assert.ok(diff > 0 && diff <= 16, `${id}: a minuscule change (${diff} cells)`);
    assert.ok(reachable(a) >= reachable(def), `${id} still connected (${reachable(a)} vs ${reachable(def)})`);
  }
});

test('the shop changes daily, the same for everyone, with a deal', () => {
  const d1 = dailyShop('2026-12-26'), d1b = dailyShop('2026-12-26'), d2 = dailyShop('2026-12-27');
  assert.deepEqual([...d1.ids], [...d1b.ids]);
  assert.notDeepEqual([...d1.ids].sort(), [...d2.ids].sort());
  for (const s of SLOTS) { const n = ITEMS.filter((i) => i.slot === s).length; if (n) assert.ok([...d1.ids].filter((id) => itemById(id).slot === s).length >= Math.min(2, n), s); }
  assert.ok(d1.ids.has(d1.deal.id));
  assert.ok(priceOf(d1.deal.id, d1) < itemById(d1.deal.id).price);
});
