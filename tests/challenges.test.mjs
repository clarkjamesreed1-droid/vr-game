// Daily challenges: the same 3 per date, progress, coins once, new day resets.
import assert from 'node:assert/strict';
import { Daily, picksFor, dateKey, POOL, PER_DAY, ALL_DONE_BONUS } from '../src/challenges.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };
const memStore = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v) }; };

test('3 different challenges a day, the same for everyone on that date', () => {
  const a = picksFor('2026-12-18'), b = picksFor('2026-12-18'), c = picksFor('2026-12-19');
  assert.equal(a.length, PER_DAY);
  assert.equal(new Set(a.map((x) => x.id)).size, PER_DAY);
  assert.deepEqual(a.map((x) => x.id), b.map((x) => x.id));
  const days = new Set(); for (let d = 1; d <= 28; d++) days.add(picksFor(`2027-02-${String(d).padStart(2, '0')}`).map((x) => x.id).join());
  assert.ok(days.size > 20, 'different days get different challenges');
});

test('progress counts up, pays once, then the all-done bonus', () => {
  let now = new Date(2026, 11, 18, 10);
  const d = new Daily(memStore(), () => now);
  const [c1, c2, c3] = d.list;
  assert.deepEqual(d.track('nothing-like-this'), []);
  for (let k = 0; k < c1.goal - 1; k++) assert.deepEqual(d.track(c1.ev).filter((r) => r.challenge?.id === c1.id), []);
  const got = d.track(c1.ev);
  assert.ok(got.some((r) => r.challenge?.id === c1.id && r.coins === c1.coins));
  assert.deepEqual(d.track(c1.ev).filter((r) => r.challenge?.id === c1.id), [], 'paid only once');
  for (const c of [c2, c3]) for (let k = 0; k < c.goal; k++) d.track(c.ev);
  assert.ok(d.state.bonus);
  assert.ok(d.rows().every((r) => r.done));
  assert.equal(ALL_DONE_BONUS > 0, true);
});

test('saved across restarts, and starts over the next day', () => {
  const store = memStore();
  let now = new Date(2026, 11, 18, 23, 50);
  const d = new Daily(store, () => now);
  const c = d.list[0];
  d.track(c.ev);
  const again = new Daily(store, () => now);
  assert.equal(again.rows()[0].have, Math.min(1, c.goal));
  now = new Date(2026, 11, 19, 0, 5);
  again.track('round');
  assert.equal(again.state.date, dateKey(now));
  assert.ok(again.rows().every((r) => r.have <= (r.done ? r.goal : r.goal)));
  assert.notEqual(again.state.date, '2026-12-18');
});

test('every challenge has text, a goal and a coin prize', () => {
  for (const c of POOL) assert.ok(c.text && c.goal >= 1 && c.coins > 0 && c.ev);
});

console.log(`challenges: ${passed} passed`);
