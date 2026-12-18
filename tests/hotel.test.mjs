import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hotelResult, shotRole, moveCoins } from '../src/hotel/hotel.js';
import { hotelLayout, floorCells, W, H } from '../src/hotel/hotelmap.js';

test('coins for distance: 1 per 10 m', () => {
  assert.equal(moveCoins(0), 0);
  assert.equal(moveCoins(9.9), 0);
  assert.equal(moveCoins(10), 1);
  assert.equal(moveCoins(57), 5);
  assert.equal(moveCoins(-3), 0);
});

test('shot hiders: ghost in normal, seeker in infection', () => {
  assert.equal(shotRole('normal'), 'ghost');
  assert.equal(shotRole('infection'), 'seeker');
});

test('who wins', () => {
  const r = (o) => new Map(Object.entries(o));
  assert.equal(hotelResult(r({ a: 'seeker', b: 'hider' }), 10, 'normal'), null);
  assert.equal(hotelResult(r({ a: 'seeker', b: 'ghost' }), 10, 'normal'), 'seekers');
  assert.equal(hotelResult(r({ a: 'seeker', b: 'hider' }), 0, 'normal'), 'hiders');
  assert.equal(hotelResult(r({ a: 'out', b: 'hider' }), 10, 'normal'), 'hiders');
  // Infection: an out-of-health seeker is only stunned, never "out".
  assert.equal(hotelResult(r({ a: 'seeker', b: 'seeker', c: 'hider' }), 10, 'infection'), null);
  assert.equal(hotelResult(r({ a: 'seeker', b: 'seeker' }), 10, 'infection'), 'seekers');
});

test('hotel floor plan: size, pool, rooms connected', () => {
  const rows = hotelLayout();
  assert.equal(rows.length, H);
  for (const row of rows) assert.equal(row.length, W);
  assert.ok(rows.some((r) => r.includes('h')), 'pool');
  // Every floor cell can be reached from the lobby.
  const cells = new Set(floorCells(rows).map(([x, y]) => `${x},${y}`));
  const seen = new Set(['14,12']); const todo = [[14, 12]];
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (cells.has(k) && !seen.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); }
    }
  }
  assert.equal(seen.size, cells.size);
});
