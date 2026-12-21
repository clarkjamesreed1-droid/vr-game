// Build 82: walkie-talkies, sanity, hallucination helpers, mirror placement.
import assert from 'node:assert/strict';
import * as THREE from '../lib/three/three.module.js';
import { hipPos, radioNoises, radioRoute, SPEAKER_RANGE, CHANNELS } from '../src/radio.js';
import { SANITY, sanityStep, sanityStage, rayBoxes } from '../src/sanity.js';
import { findMirrorSpots, seeded, MIRROR } from '../src/mirrors.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1));

// ---- radio ------------------------------------------------------------------------------
test('the radio hangs on your LEFT hip, below your head', () => {
  const h = hipPos(V(0, 1.6, 0), 0);          // facing -Z: left is -X
  assert.ok(h.x < -0.1 && h.y < 1.0 && h.y > 0.6);
  const r = hipPos(V(0, 1.6, 0), Math.PI / 2); // facing -X: left is +Z
  assert.ok(r.z > 0.1, `z ${r.z}`);
});

test('nobody talking: no radio noise', () => {
  assert.deepEqual(radioNoises([{ id: 'a', pos: V(0, 1, 0), ch: 1, tx: false }, { id: 'b', pos: V(30, 1, 0), ch: 1, tx: false }]), []);
});

test('talking makes noise at the talker and at every radio on that channel (only)', () => {
  const n = radioNoises([
    { id: 'a', pos: V(0, 1, 0), head: V(0, 1.6, 0), ch: 2, tx: true },
    { id: 'b', pos: V(40, 1, 0), ch: 2, tx: false },
    { id: 'c', pos: V(-40, 1, 0), ch: 3, tx: false },
  ]);
  assert.deepEqual(n.map((x) => x.id).sort(), ['a', 'b']);
  assert.equal(n.find((x) => x.id === 'b').pos.x, 40);
});

test('same channel: you hear the talker through your own radio, however far', () => {
  const r = radioRoute({ id: 'me', pos: V(500, 1, 0), ch: 1 }, { id: 'a', ch: 1, tx: true }, []);
  assert.ok(r.mine);
});

test('other channel / the monster: only from a radio near you, quieter further away', () => {
  const radios = [{ id: 'b', pos: V(3, 1, 0), ch: 1 }, { id: 'c', pos: V(30, 1, 0), ch: 1 }, { id: 'd', pos: V(1, 1, 0), ch: 2 }];
  const near = radioRoute({ id: 'mon', pos: V(0, 1, 0), ch: 0 }, { id: 'a', ch: 1, tx: true }, radios);
  assert.ok(!near.mine && near.at && near.at.x === 3);
  const far = radioRoute({ id: 'mon', pos: V(0, 1, 0), ch: 0 }, { id: 'a', ch: 1, tx: true }, [{ id: 'b', pos: V(SPEAKER_RANGE + 1, 1, 0), ch: 1 }]);
  assert.equal(far.at, null);
  const mid = radioRoute({ id: 'mon', pos: V(0, 1, 0), ch: 4 }, { id: 'a', ch: 1, tx: true }, [{ id: 'b', pos: V(8, 1, 0), ch: 1 }]);
  assert.ok(mid.vol < near.vol);
  assert.equal(radioRoute({ id: 'me', pos: V(0, 1, 0), ch: 1 }, { id: 'a', ch: 1, tx: false }, radios).vol, 0);
  assert.equal(CHANNELS, 4);
});

// ---- sanity -----------------------------------------------------------------------------
test('alone, sanity drains; with a friend it comes back; a near monster drains faster', () => {
  let s = 100;
  for (let i = 0; i < 60; i++) s = sanityStep(s, 1, { friends: 0 });
  assert.ok(Math.abs(s - (100 - 60 * SANITY.alone)) < 1e-6);
  const back = sanityStep(s, 5, { friends: 1 });
  assert.ok(back > s);
  const scary = sanityStep(80, 1, { friends: 0, monsterDist: 2 });
  assert.ok(scary < sanityStep(80, 1, { friends: 0, monsterDist: 50 }));
  assert.equal(sanityStep(1, 10, {}), 0);
  assert.equal(sanityStep(99, 10, { friends: 2 }), 100);
});

test('stages', () => {
  assert.deepEqual([100, 70, 69, 40, 39, 15, 14, 0].map(sanityStage), [0, 0, 1, 1, 2, 2, 3, 3]);
});

test('rayBoxes finds the first wall and which way it faces', () => {
  const boxes = [box(5, 0, -1, 6, 3, 1), box(9, 0, -1, 10, 3, 1)];
  const hit = rayBoxes(V(0, 1.5, 0), V(1, 0, 0), 20, boxes);
  assert.ok(Math.abs(hit.dist - 5) < 1e-9);
  assert.equal(hit.normal.x, -1);
  assert.equal(rayBoxes(V(0, 1.5, 0), V(-1, 0, 0), 20, boxes), null);
  assert.equal(rayBoxes(V(0, 1.5, 0), V(1, 0, 0), 4, boxes), null);
});

// ---- mirrors ----------------------------------------------------------------------------
// A square room 30 x 30 m with a pillar in the middle.
const room = [
  box(-15, 0, -16, 15, 3, -15), box(-15, 0, 15, 15, 3, 16), box(-16, 0, -15, -15, 3, 15), box(15, 0, -15, 16, 3, 15),
  box(-1, 0, -1, 1, 3, 1),
  box(-20, -1, -20, 20, 0, 20),   // floor
];
const insideAny = (p) => room.some((b) => b.containsPoint(p));

test('mirrors go on walls, facing open floor, spread apart, never inside anything', () => {
  const spots = findMirrorSpots(room, 'test');
  assert.ok(spots.length >= 4, `${spots.length} spots`);
  for (const s of spots) {
    const front = s.pos.clone().addScaledVector(s.normal, 0.5);
    assert.ok(!insideAny(front), 'open space in front');
    assert.ok(Math.abs(s.floorY) < 1e-9, 'on the floor level');
    assert.ok(s.pos.y > MIRROR.bottom && s.pos.y < 2.5);
  }
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) assert.ok(spots[i].pos.distanceTo(spots[j].pos) >= MIRROR.gap);
});

test('the same map gives everyone the same mirrors', () => {
  const a = findMirrorSpots(room, 'carn:812'), b = findMirrorSpots(room, 'carn:812');
  assert.deepEqual(a.map((s) => s.pos.toArray()), b.map((s) => s.pos.toArray()));
  const r1 = seeded('x'), r2 = seeded('x');
  assert.equal(r1(), r2());
});

test('no tall walls: no mirrors (an open field)', () => {
  assert.deepEqual(findMirrorSpots([box(-50, -1, -50, 50, 0, 50), box(3, 0, 3, 3.3, 6, 3.3)], 'forest'), []);
});

console.log(`build82: ${passed} passed`);
