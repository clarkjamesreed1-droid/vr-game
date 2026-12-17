// Run with: node tests/locomotion.test.mjs
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { Locomotion, extendArms } from '../src/locomotion.js';

const box = (x0, y0, z0, x1, y1, z1) => ({ min: new Vector3(x0, y0, z0), max: new Vector3(x1, y1, z1) });
const floor = box(-50, -1, -50, 50, 0, 50);
const wall = box(-50, 0, -5, 50, 3, -4.8); // wall in front (negative z)
const dt = 1 / 72;
const V = (x, y, z) => new Vector3(x, y, z);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }

function standing() {
  const loco = new Locomotion([floor, wall]);
  loco.setSpawn(V(0, 0, 0));
  return loco;
}
const HEAD = V(0, 1.6, 0);
const hands = (y, z = -0.3) => [V(-0.25, y, z), V(0.25, y, z)];

test('falls and rests on body when hands are up', () => {
  const loco = standing();
  for (let i = 0; i < 300; i++) loco.update(dt, HEAD, hands(1.4));
  const bodyBottom = loco.rig.y + HEAD.y - loco.cfg.bodyLength;
  assert.ok(Math.abs(bodyBottom) < 0.02, `body bottom at ${bodyBottom}`);
  assert.ok(loco.grounded);
});

test('hands hanging relaxed touch the floor (floor-level hands)', () => {
  const loco = standing();
  for (let i = 0; i < 300; i++) loco.update(dt, HEAD, hands(0.85));
  assert.ok(loco.anyContact, 'hands should be touching the floor');
  for (const h of loco.hands) assert.ok(h.visual.y >= loco.cfg.handRadius - 1e-6, 'hand not inside floor');
});

test('pushing down into the floor lifts the body', () => {
  const loco = standing();
  for (let i = 0; i < 200; i++) loco.update(dt, HEAD, hands(0.85));
  const y0 = loco.rig.y;
  for (let i = 1; i <= 20; i++) loco.update(dt, HEAD, hands(0.85 - 0.015 * i));
  assert.ok(loco.rig.y > y0 + 0.2, `rose ${loco.rig.y - y0}`);
});

test('pulling hands back along the floor moves you forward', () => {
  const loco = standing();
  for (let i = 0; i < 200; i++) loco.update(dt, HEAD, hands(0.85, -0.4));
  const z0 = loco.rig.z;
  for (let i = 1; i <= 20; i++) loco.update(dt, HEAD, hands(0.85, -0.4 + 0.03 * i));
  assert.ok(loco.rig.z < z0 - 0.5, `moved ${loco.rig.z - z0}`);
});

test('fast push then release launches you (jump)', () => {
  const loco = standing();
  for (let i = 0; i < 200; i++) loco.update(dt, HEAD, hands(0.85));
  for (let i = 1; i <= 10; i++) loco.update(dt, HEAD, hands(0.85 - 0.04 * i));
  // lift hands away from floor quickly
  loco.update(dt, HEAD, hands(1.5));
  assert.ok(!loco.anyContact, 'released');
  assert.ok(loco.velocity.y > 2, `launch speed ${loco.velocity.y}`);
  let peak = loco.rig.y;
  for (let i = 0; i < 100; i++) { loco.update(dt, HEAD, hands(1.5)); peak = Math.max(peak, loco.rig.y); }
  assert.ok(peak > loco.rig.y + 0.1, 'went up then came down');
});

test('cannot pass through walls', () => {
  const loco = standing();
  for (let i = 0; i < 200; i++) loco.update(dt, HEAD, hands(1.4));
  loco.velocity.set(0, 3, -15); // fling at the wall
  for (let i = 0; i < 200; i++) loco.update(dt, HEAD, hands(1.4));
  assert.ok(loco.rig.z > -4.8 + 0.1, `rig z ${loco.rig.z}`);
});

test('fast hand swing does not tunnel through the floor', () => {
  const loco = standing();
  for (let i = 0; i < 200; i++) loco.update(dt, HEAD, hands(1.4));
  loco.update(dt, HEAD, hands(-0.5)); // hand jumps 2 m in one frame
  for (const h of loco.hands) assert.ok(h.visual.y > 0, 'hand stays above floor');
});

test('calibration sets body length from relaxed hands', () => {
  const loco = standing();
  const len = loco.calibrate(V(0, 1.5, 0), [V(0, 0.8, 0), V(0, 0.7, 0)]);
  assert.ok(Math.abs(len - 0.75) < 1e-9);
});

test('falling out of the world respawns', () => {
  const loco = new Locomotion([]);
  loco.setSpawn(V(0, 0, 0));
  for (let i = 0; i < 400; i++) loco.update(dt, HEAD, [null, null]);
  assert.ok(loco.rig.y > -20);
});

test('long arms: relaxed hands reach below the body, so they touch the floor first', () => {
  const loco = standing();
  const raw = hands(1.6 - 0.75, 0); // real hands hang 0.75 m below the eyes
  const ext = extendArms(HEAD, 0, raw);
  const bodyBottom = HEAD.y - loco.cfg.bodyLength;
  for (const h of ext) assert.ok(h.y < bodyBottom - 0.1, `hand ${h.y.toFixed(2)} vs body ${bodyBottom.toFixed(2)}`);
  for (let i = 0; i < 300; i++) loco.update(dt, HEAD, ext);
  assert.ok(loco.anyContact, 'standing on hands');
  const bottom = loco.rig.y + HEAD.y - loco.cfg.bodyLength;
  assert.ok(bottom > 0.05, `body is held off the floor by the hands (${bottom.toFixed(2)} m)`);
});

test('arm extension keeps hands attached at the shoulder', () => {
  const ext = extendArms(HEAD, 0, [V(-0.18, 1.35, 0), null]);
  assert.ok(Math.abs(ext[0].y - 1.35) < 1e-9); // hand at the shoulder stays put
  assert.equal(ext[1], null);
});

// --- Slippery walls ---------------------------------------------------------
// Player in the air next to the wall at z=-4.8, hands on the wall.
function nearWall() {
  const loco = new Locomotion([floor, wall]);
  loco.setSpawn(V(0, 1.5, -4.2));        // floating in front of the wall
  return loco;
}
// hands start 3 cm in front of the wall; dz moves them towards it
const wallHands = (dz, dy = 0) => [V(-0.25, 1.2 + dy, -0.5 + dz), V(0.25, 1.2 + dy, -0.5 + dz)];

test('hands on a wall do NOT hold you up: you slide down it', () => {
  const loco = nearWall();
  const y0 = loco.rig.y;
  for (let i = 0; i < 30; i++) loco.update(dt, HEAD, wallHands(-0.004 * i)); // slowly press
  assert.ok(loco.hands.some((h) => h.contact && h.slippery), 'hands are touching the wall');
  assert.ok(loco.rig.y < y0 - 0.15, `fell ${(y0 - loco.rig.y).toFixed(2)} m`);
});

test('dragging hands sideways along a wall does not drag you', () => {
  const loco = nearWall();
  for (let i = 0; i < 10; i++) loco.update(dt, HEAD, wallHands(-0.004 * i));
  const x0 = loco.rig.x;
  for (let i = 1; i <= 15; i++) {
    const hs = wallHands(-0.04 - 0.002 * i).map((h) => h.add(V(0.04 * i, 0, 0)));
    loco.update(dt, HEAD, hs);
  }
  assert.ok(Math.abs(loco.rig.x - x0) < 0.02, `moved sideways ${(loco.rig.x - x0).toFixed(3)} m`);
});

test('shoving a wall pushes you away from it (wall jump)', () => {
  const loco = nearWall();
  const z0 = loco.rig.z;
  for (let i = 0; i <= 8; i++) loco.update(dt, HEAD, wallHands(-0.05 * i)); // 3.6 m/s shove
  assert.ok(loco.rig.z > z0 + 0.2, `pushed back ${(loco.rig.z - z0).toFixed(2)} m`);
  assert.ok(loco.velocity.z > 2, `flying away at ${loco.velocity.z.toFixed(1)} m/s`);
});

test('a hand on a wall never sinks into it', () => {
  const loco = nearWall();
  for (let i = 0; i <= 20; i++) {
    loco.update(dt, HEAD, wallHands(-0.03 * i));
    for (const h of loco.hands) if (h.contact) assert.ok(h.visual.z >= -4.8 + loco.cfg.handRadius - 0.01, `hand z ${h.visual.z}`);
  }
});

console.log(`${passed} tests passed`);
