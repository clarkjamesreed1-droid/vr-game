// Speed boost (moveBoost): one pull moves you further, hands stay planted.
import assert from 'node:assert/strict';
import { Vector3 as V, Box3 } from '../lib/three/three.module.js';
import { Locomotion } from '../src/locomotion.js';
const floor = { min: new V(-50, -1, -50), max: new V(50, 0, 50) };
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };
const HEAD = new V(0, 1.6, 0), dt = 1 / 72;
function pull(boost) {
  const loco = new Locomotion([floor]);
  loco.cfg.moveBoost = boost;
  loco.setSpawn(new V(0, 0, 0));
  for (let i = 0; i < 40; i++) loco.update(dt, HEAD, [null, null]); // settle
  const y = -loco.rig.y + 0.06; // hands touching the floor
  const hands = (z) => [new V(-0.2, y, z), new V(0.2, y, z)];
  for (let i = 0; i < 6; i++) loco.update(dt, HEAD, hands(-0.5)); // hands on the floor
  const z0 = loco.rig.z;
  for (let i = 1; i <= 20; i++) loco.update(dt, HEAD, hands(-0.5 + 0.02 * i)); // pull 40 cm back
  return z0 - loco.rig.z;
}
test('+15% speed: the same pull moves you 15% further', () => {
  const a = pull(1), b = pull(1.15);
  assert.ok(a > 0.3, `normal pull moved ${a.toFixed(3)}`);
  assert.ok(Math.abs(b / a - 1.15) < 0.03, `boosted ${b.toFixed(3)} vs ${a.toFixed(3)}`);
});
console.log(`${passed} tests passed`);
