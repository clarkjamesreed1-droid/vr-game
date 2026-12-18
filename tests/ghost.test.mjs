// Ghost mode: flying, cooldowns, the light flicker pattern.
import assert from 'node:assert/strict';
import * as THREE from '../lib/three/three.module.js';
import { GHOST, ghostFly, makeGhostPowers, flickerDark } from '../src/ghost.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

test('no trigger: you float still', () => {
  const rig = V(0, 0, 0), vel = V(0, 0, 0);
  for (let i = 0; i < 60; i++) ghostFly(rig, vel, 1 / 60, V(0, 1.6, 0), [V(0, 1.6, -0.6), null], [0, 0]);
  assert.ok(rig.length() < 1e-6);
});

test('trigger held: you fly the way your hand points, up to top speed', () => {
  const rig = V(0, 0, 0), vel = V(0, 0, 0);
  for (let i = 0; i < 120; i++) ghostFly(rig, vel, 1 / 60, V(0, 1.6, 0), [null, V(0, 1.35, -0.6)], [0, 1]);
  assert.ok(rig.z < -3, `moved forward ${rig.z}`);
  assert.ok(Math.abs(rig.x) < 1e-6);
  assert.ok(vel.length() <= GHOST.flySpeed + 1e-6);
});

test('you cannot fly through the floor or into the sky', () => {
  const rig = V(0, 0, 0), vel = V(0, 0, 0);
  for (let i = 0; i < 300; i++) ghostFly(rig, vel, 1 / 60, V(0, 1.6, 0), [V(0, 0, 0), V(0, 0, 0)], [1, 1]);
  assert.ok(rig.y >= GHOST.minY - 0.9 - 1e-6);
  for (let i = 0; i < 900; i++) ghostFly(rig, vel, 1 / 60, V(0, 1.6, 0), [V(0, 3, 0), null], [1, 0]);
  assert.ok(rig.y <= GHOST.maxY + 1e-6);
});

test('flicker and BOO have cooldowns and need a fresh press', () => {
  const g = makeGhostPowers();
  assert.deepEqual(g.update(0.1, { flicker: true, boo: true }), ['flicker', 'boo']);
  assert.deepEqual(g.update(0.1, { flicker: false, boo: false }), []);
  assert.deepEqual(g.update(0.1, { flicker: true, boo: true }), []); // cooling down
  for (let i = 0; i < 100; i++) g.update(0.1, { flicker: false, boo: false });
  assert.deepEqual(g.update(0.1, { flicker: true, boo: false }), ['flicker']);
  assert.deepEqual(g.update(0.1, { flicker: true, boo: false }), []); // held, not pressed again
  g.reset();
  assert.equal(g.flicker, 0);
});

test('the flicker strobes dark for a moment, then the lights are back', () => {
  assert.equal(flickerDark(-1), 0);
  assert.ok(flickerDark(0.05) > 0.5);
  assert.equal(flickerDark(2), 0);
  const vals = Array.from({ length: 14 }, (_, i) => flickerDark(i * 0.1 + 0.05));
  assert.ok(vals.some((v) => v === 0) && vals.some((v) => v > 0.8));
});

console.log(`ghost: ${passed} passed`);
