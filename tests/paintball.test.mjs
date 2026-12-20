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

test('build 80: capture the flag - flags reachable, rules work', async () => {
  const { buildNav, fieldTo, cellOf, NAV } = await import('../src/mvm.js');
  const { flagHome, freshFlags, stepFlags, FLAG_RETURN, PATHS } = await import('../src/paintball.js');
  // the colliders the game builds: junk + forts + the fence/cliff (heights matter for the AI grid)
  const boxes = flat.map(([x0, z0, x1, z1, h]) => box(x0, h === 2.0 ? 1.5 : 0, z0, x1, h, z1));
  boxes.push(box(X0 - 4, 0, Z0 - 1, X0, 7, Z1 + 1), box(X1, 0, Z0, X1 + 0.4, 3.6, Z1), box(X0, 0, Z0 - 0.4, X1, 3.6, Z0), box(X0, 0, Z1, X1, 3.6, Z1 + 0.4));
  const nav = buildNav(boxes);
  for (const tm of ['r', 'b']) {
    const [hx, hz] = flagHome(tm);
    assert.ok(!insideAny(hx, hz, 0.9), `flag ${tm} is clear`);
    const [i, j] = cellOf(hx, hz, NAV);
    assert.equal(nav.blocked[i + j * NAV.nx], 0, `flag ${tm} cell open`);
    const f = fieldTo(nav, i, j);
    for (const other of ['r', 'b']) for (let k = 0; k < 12; k++) {
      const p = spawnFor(other, k), [a, b] = cellOf(p.x, p.z, NAV);
      let best = Infinity; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const d = f[(a + u) + (b + v) * NAV.nx]; if (d >= 0 && d < best) best = d; }
      assert.ok(best < 1e9, `${tm} flag reachable from ${other} spawn ${k}`);
    }
    for (let k = 0; k < 12; k++) { const p = spawnFor(tm, k); assert.ok(Math.hypot(p.x - hx, p.z - hz) > 1.5, 'no spawning on your flag'); }
  }
  for (const [xa, za, xb, zb] of PATHS) assert.ok(Math.abs(xa) <= 15 && Math.abs(zb) <= 30);
  // rules
  const fl = freshFlags(), sc = [0, 0];
  const [bx, bz] = flagHome('b'), [rx, rz] = flagHome('r');
  let ev = stepFlags(fl, sc, [{ id: 'a', tm: 'r', dn: 0, x: bx + 0.5, z: bz }], 0.1);
  assert.equal(fl.b.s, 'c'); assert.equal(fl.b.by, 'a'); assert.equal(ev[0].e, 'take');
  stepFlags(fl, sc, [{ id: 'a', tm: 'r', dn: 0, x: 0, z: 0 }], 0.1);
  assert.equal(fl.b.x, 0);
  ev = stepFlags(fl, sc, [{ id: 'a', tm: 'r', dn: 2, x: 0, z: 0 }], 0.1);   // splatted: drops it
  assert.equal(fl.b.s, 'd'); assert.equal(ev[0].e, 'drop');
  stepFlags(fl, sc, [{ id: 'q', tm: 'b', dn: 0, x: 0.3, z: 0 }], 0.1);    // blue touches it: back home
  assert.equal(fl.b.s, 'h'); assert.equal(fl.b.x, bx);
  stepFlags(fl, sc, [{ id: 'a', tm: 'r', dn: 0, x: bx, z: bz }], 0.1);
  stepFlags(fl, sc, [{ id: 'a', tm: 'r', dn: 0, x: rx, z: rz }], 0.1);    // home with it: capture
  assert.deepEqual(sc, [1, 0]); assert.equal(fl.b.s, 'h');
  // can't capture while your own flag is away; a dropped flag goes home by itself
  stepFlags(fl, sc, [{ id: 'a', tm: 'r', dn: 0, x: bx, z: bz }, { id: 'q', tm: 'b', dn: 0, x: rx, z: rz }], 0.1);
  stepFlags(fl, sc, [{ id: 'a', tm: 'r', dn: 0, x: rx, z: rz }, { id: 'q', tm: 'b', dn: 0, x: 5, z: 5 }], 0.1);
  assert.deepEqual(sc, [1, 0]);
  stepFlags(fl, sc, [{ id: 'q', tm: 'b', dn: 0, x: 5, z: 5 }], 0.1);   // a left: blue flag drops
  assert.equal(fl.b.s, 'd');
  stepFlags(fl, sc, [], FLAG_RETURN + 1);
  assert.equal(fl.b.s, 'h');
});
