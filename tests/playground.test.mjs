import test from 'node:test';
import assert from 'node:assert/strict';
import { moverZ, bladeAngle, bladeHits, targetPoints, RACE, LAVA, WH, HOOP } from '../src/playground.js';
import { chaseStep, flyWant, inAreas, FLY_SPEED } from '../src/devpowers.js';
import { better, saveBest, localBest, cleanName, parseTop, boardOnline } from '../src/scores.js';
import { Vector3 } from '../lib/three/three.module.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('moving floor goes between its two ends and pauses there', () => {
  const { zA, zB, period } = RACE.mover;
  assert.equal(moverZ(0), zA);
  assert.equal(moverZ(period * 0.55), zB);
  for (let t = 0; t < period * 2; t += 0.1) { const z = moverZ(t); assert.ok(z <= zA + 1e-9 && z >= zB - 1e-9); }
});

test('blades swing and hit what is under them', () => {
  const b = RACE.blades[0];
  // find a time it hangs straight down
  let t0 = 0; for (let t = 0; t < 5; t += 0.001) if (Math.abs(bladeAngle(b, t)) < 0.01) { t0 = t; break; }
  const under = new Vector3(b.x, RACE.bladePivotY - 3.4, -15.5);
  assert.ok(bladeHits(b, t0, under));
  assert.ok(!bladeHits(b, t0, new Vector3(b.x + 2, under.y, under.z)));    // beside it
  assert.ok(!bladeHits(b, t0, new Vector3(b.x, under.y, under.z + 3)));    // far to the side
});

test('far targets are worth more', () => {
  assert.ok(targetPoints(-33) > targetPoints(-18));
  assert.ok(targetPoints(-18) >= 1);
});

test('the race is inside the warehouse; the hoop is in the room', () => {
  assert.ok(LAVA.x0 >= WH.x0 && LAVA.x1 <= WH.x1 && LAVA.z0 >= WH.z0 && LAVA.z1 <= WH.z1);
  assert.ok(HOOP.z < WH.z1 && HOOP.z > WH.z0);
});

test('the monster walks to you, through the door between rooms', () => {
  let p = new Vector3(0, 0, 0);
  const target = new Vector3(44, 0, -20); // in the warehouse (build 126: it moved out with the hall's right wall)
  for (let i = 0; i < 400; i++) p = chaseStep(p, target, 0.1);
  assert.ok(p.distanceTo(target) < 0.5, `got to ${p.toArray()}`);
  assert.ok(!inAreas(0, 40) && inAreas(0, 0) && inAreas(0, 30) && inAreas(30.3, -9));
});

test('fly: grip points you where the hand is', () => {
  const v = flyWant(new Vector3(0, 1.5, 0), [new Vector3(0, 1.25, -0.5), null], [true, false]);
  assert.ok(v.z < 0 && Math.abs(v.length() - FLY_SPEED) < 1e-6);
  assert.equal(flyWant(new Vector3(0, 1.5, 0), [new Vector3(0, 1.25, -0.5), null], [false, false]).length(), 0);
});

test('scores: race is lower-better, the others higher-better', () => {
  const s = mem();
  assert.ok(saveBest('race', 40, s)); assert.ok(!saveBest('race', 50, s)); assert.ok(saveBest('race', 30.5, s));
  assert.equal(localBest('race', s), 30.5);
  assert.ok(saveBest('hoops', 3, s)); assert.ok(!saveBest('hoops', 2, s));
  assert.ok(better('range', 10, null));
  assert.equal(cleanName('ab<c>d!!'), 'ABCD');
  assert.equal(cleanName(''), 'PLAYER');
  assert.deepEqual(parseTop([{ document: { fields: { name: { stringValue: 'bo' }, score: { doubleValue: 12 } } } }, { readTime: 'x' }]), [{ name: 'BO', score: 12 }]);
  assert.equal(boardOnline(), false);
});
