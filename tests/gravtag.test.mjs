import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { layout, segHits, pathClear, nearPoint, fillRoster, count, pickMonster, spawnSpot, rng, RX, RH, RZ, HATCH, HATCH_R, MIN_PLAYERS } from '../src/gravtag.js';
import { Locomotion } from '../src/locomotion.js';

test('the wreckage is the same on every headset, inside the room, not overlapping', () => {
  const a = layout(), b = layout();
  assert.deepEqual(a, b);
  assert.ok(a.length > 50, `only ${a.length} things floating`);
  for (const o of a) {
    assert.ok(o.min[0] >= -RX + 3 && o.max[0] <= RX - 3 && o.min[1] >= 1 && o.max[1] <= RH - 1 && o.min[2] >= -RZ && o.max[2] <= RZ);
  }
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    const p = a[i], q = a[j];
    const hit = [0, 1, 2].every((k) => p.min[k] < q.max[k] && p.max[k] > q.min[k]);
    assert.ok(!hit, `${i} and ${j} overlap`);
  }
});

test('the rng is repeatable', () => {
  const r1 = rng(5), r2 = rng(5);
  for (let i = 0; i < 20; i++) assert.equal(r1(), r2());
});

test('segment vs box', () => {
  const box = { min: [-1, -1, -1], max: [1, 1, 1] };
  assert.ok(segHits([-5, 0, 0], [5, 0, 0], box));
  assert.ok(!segHits([-5, 3, 0], [5, 3, 0], box));
  assert.ok(segHits([-5, 1.2, 0], [5, 1.2, 0], box, 0.3));
  assert.ok(!segHits([-5, 0, 0], [-2, 0, 0], box));
  assert.ok(!pathClear([-5, 0, 0], [5, 0, 0], [box]));
  assert.ok(pathClear([-5, 0, 0], [5, 0, 0], [box], box));
  assert.deepEqual(nearPoint([5, 0, 0], box, 0.5), [1.5, 0, 0]);
});

test('AI fills the room, humans stay, one monster is picked', () => {
  let ro = fillRoster({}, ['me']);
  assert.equal(Object.keys(ro).length, MIN_PLAYERS);
  assert.equal(Object.values(ro).filter((o) => o.bot).length, MIN_PLAYERS - 1);
  ro.me.rl = 'm';
  ro = fillRoster(ro, ['me', 'p2']);
  assert.equal(ro.me.rl, 'm');
  assert.equal(Object.keys(ro).length, MIN_PLAYERS);
  assert.equal(count(ro, 'm'), 1);
  const id = pickMonster(ro, 0.999);
  assert.ok(ro[id]);
  // 8 humans: no AI at all
  const many = fillRoster({}, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  assert.equal(Object.values(many).filter((o) => o.bot).length, 0);
});

test('spawn spots are by the side walls, away from the exit hatch and clear of junk', () => {
  const junk = layout();
  for (const rl of ['s', 'm']) for (let k = 0; k < 8; k++) {
    const p = spawnSpot(rl, k);
    assert.ok(rl === 's' ? p.x < -RX + 2 : p.x > RX - 2);
    assert.ok(p.distanceTo(HATCH) > HATCH_R + 1, `spawn ${rl}${k} is in the exit`);
    for (const o of junk) assert.ok(!(p.x > o.min[0] - 0.5 && p.x < o.max[0] + 0.5 && p.y > o.min[1] - 0.5 && p.y < o.max[1] + 0.5 && p.z > o.min[2] - 0.5 && p.z < o.max[2] + 0.5));
  }
});

test('zero gravity: you drift, slow down, but never stop', () => {
  const loco = new Locomotion([], { gravity: 0, airDrag: 0.35, minDrift: 0.8 });
  loco.rig.set(0, 10, 0);
  loco.velocity.set(4, 0, 0);
  const head = new Vector3(0, 1.6, 0);
  for (let i = 0; i < 90 * 20; i++) loco.update(1 / 90, head, [null, null]);
  assert.ok(Math.abs(loco.rig.y - 10) < 1e-6, 'no falling');
  assert.ok(Math.abs(loco.velocity.length() - 0.8) < 0.01, `speed ${loco.velocity.length()}`);
  // a slow push stays slow (it doesn't speed up)
  loco.velocity.set(0.3, 0, 0);
  loco.update(1 / 90, head, [null, null]);
  assert.ok(Math.abs(loco.velocity.length() - 0.3) < 1e-6);
});
