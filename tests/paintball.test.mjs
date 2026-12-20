import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three/three.module.js';
import { segBox, firstHit, lineClear, fillRoster, winner, coverSpots, spawnFor, exitDoor, JUNK, FORTS, TEAM_MIN, X0, X1, Z0, Z1, segPointDist } from '../src/paintball.js';

const box = (x0, y0, z0, x1, y1, z1) => ({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
const flat = [...JUNK, ...FORTS.map((f) => [...f.slice(0, 4), f[4]])];
const insideAny = (x, z, pad = 0.3) => flat.some(([x0, z0, x1, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad);

test('segBox: hits the near face with the right normal, misses beside it', () => {
  const b = box(0, 0, 0, 1, 1, 1);
  const h = segBox(new THREE.Vector3(-1, 0.5, 0.5), new THREE.Vector3(2, 0.5, 0.5), b);
  assert.ok(h); assert.ok(Math.abs(h.t - 1 / 3) < 1e-6); assert.deepEqual(h.n, [-1, 0, 0]);
  const top = segBox(new THREE.Vector3(0.5, 3, 0.5), new THREE.Vector3(0.5, -1, 0.5), b);
  assert.deepEqual(top.n, [0, 1, 0]);
  assert.equal(segBox(new THREE.Vector3(-1, 2, 0.5), new THREE.Vector3(2, 2, 0.5), b), null);
  const f = firstHit(new THREE.Vector3(-5, 0.5, 0.5), new THREE.Vector3(5, 0.5, 0.5), [box(2, 0, 0, 3, 1, 1), b]);
  assert.equal(f.box.min.x, 0);
  assert.equal(lineClear(new THREE.Vector3(-1, 2, 0), new THREE.Vector3(2, 2, 0), [b]), true);
});

test('segPointDist', () => {
  assert.ok(Math.abs(segPointDist(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0), new THREE.Vector3(5, 2, 0)) - 2) < 1e-9);
  assert.ok(Math.abs(segPointDist(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0), new THREE.Vector3(-3, 4, 0)) - 5) < 1e-9);
});

test('roster: humans split onto the smaller team, AI fills both to the same size', () => {
  let ro = fillRoster({}, ['a']);
  assert.equal(ro.a.tm, 'r');
  assert.equal(Object.values(ro).filter((o) => o.tm === 'r').length, TEAM_MIN);
  assert.equal(Object.values(ro).filter((o) => o.tm === 'b').length, TEAM_MIN);
  ro = fillRoster(ro, ['a', 'b']);
  assert.equal(ro.a.tm, 'r'); assert.equal(ro.b.tm, 'b');
  const many = fillRoster({}, ['1', '2', '3', '4', '5', '6', '7']);
  const red = Object.values(many).filter((o) => o.tm === 'r').length, blue = Object.values(many).filter((o) => o.tm === 'b').length;
  assert.equal(red, blue); assert.equal(red, 4);
  assert.equal(winner([3, 1]), 'r'); assert.equal(winner([1, 3]), 'b'); assert.equal(winner([2, 2]), '');
});

test('map: fair (mirrored), spawns and cover are free, everything inside the fence', () => {
  for (const [x0, z0, x1, z1] of flat) { assert.ok(x0 >= X0 && x1 <= X1 && z0 >= Z0 && z1 <= Z1, `${x0},${z0}`); }
  for (const tm of ['r', 'b']) for (let k = 0; k < 12; k++) { const p = spawnFor(tm, k); assert.ok(!insideAny(p.x, p.z), `${tm} spawn ${k} at ${p.x},${p.z}`); }
  for (let k = 0; k < 12; k++) { const r = spawnFor('r', k), b = spawnFor('b', k); assert.equal(r.x, -b.x); assert.equal(r.z, -b.z); }
  const cs = coverSpots();
  assert.ok(cs.length > 30);
  for (const [x, z] of cs) assert.ok(!insideAny(x, z, 0.35), `cover ${x},${z}`);
  for (const tm of ['r', 'b']) { const e = exitDoor(tm); assert.ok(!insideAny(e.x + (e.x < 0 ? 0.6 : -0.6), e.z)); }
});
