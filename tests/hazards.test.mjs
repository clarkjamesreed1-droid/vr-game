// The hall's hydraulic press and furnace.
import assert from 'node:assert/strict';
import { ramBottom, crushes, inFire, PRESS, WARN_TIME, SLAM_TIME, HOLD_TIME, PRESS_CYCLE } from '../src/hazards.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };
const P = (x, y, z) => ({ x, y, z });

test('the ram waits while the alarm flashes, slams, holds, then rises', () => {
  assert.equal(ramBottom(null), PRESS.up);
  assert.equal(ramBottom(WARN_TIME - 0.01), PRESS.up);
  assert.ok(ramBottom(WARN_TIME + SLAM_TIME / 2) < PRESS.up);
  assert.equal(ramBottom(WARN_TIME + SLAM_TIME + 0.1), PRESS.bed);
  assert.ok(ramBottom(WARN_TIME + SLAM_TIME + HOLD_TIME + 1) > PRESS.bed);
  assert.equal(ramBottom(PRESS_CYCLE + 1), PRESS.up);
});
test('standing on the bed: crushed when the ram comes down, safe while it is up', () => {
  const head = P(-13.5, PRESS.bed + 1.3, 6);
  assert.equal(crushes(head, PRESS.up), false);
  assert.equal(crushes(head, PRESS.bed + 1.4), true);
  assert.equal(crushes(head, PRESS.bed), true);
});
test('next to the press is safe', () => {
  assert.equal(crushes(P(-10.5, 2.8, 6), PRESS.bed), false);   // on the yellow step
  assert.equal(crushes(P(-13.5, 1.2, 6), PRESS.bed), false);   // below the bed top (impossible, but not crushed)
});
test('the furnace: walking in burns, standing in front is fine', () => {
  assert.equal(inFire(P(-13.5, 1.4, -6)), true);
  assert.equal(inFire(P(-12.2, 1.4, -6)), false);
  assert.equal(inFire(P(-13.5, 1.4, -3)), false);
});
console.log(`${passed} tests passed`);
