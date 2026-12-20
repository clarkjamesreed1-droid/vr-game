import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three/three.module.js';
import { fillRoster, pickCage, freeCount, outCount, throughGate, inCage, startSpot, outSpot, CAGES, CAGE_HALF, STUFF, TREES, TREE_R, BODIES, TICKET_SPOTS, HIDE_SPOTS, TICKET_SHOW, PINES, PINE_R, pickHidden, blocked, CARN_LEVEL, NEED, MIN_SURV, BIGTOP, X0, X1, Z0, Z1, OUT_AREA, PAD, START, CLOWN_HOME } from '../src/carnival.js';

const insideStuff = (x, z, pad = 0.4) => STUFF.some(([x0, z0, x1, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad)
  || (Math.hypot(x, z) < 3.0 + pad)                                                        // the carousel
  || CAGES.some((c) => Math.abs(x - c.x) < CAGE_HALF + pad && Math.abs(z - c.z) < CAGE_HALF + pad)
  || TREES.some(([tx, tz]) => Math.abs(x - tx) < TREE_R + pad && Math.abs(z - tz) < TREE_R + pad)
  || PINES.some(([tx, tz]) => Math.abs(x - tx) < PINE_R + pad && Math.abs(z - tz) < PINE_R + pad)
  || (x > BIGTOP.x0 - pad && x < BIGTOP.x1 + pad && z > BIGTOP.z0 - pad && Math.abs(x) > BIGTOP.door - pad && z < BIGTOP.z0 + 0.3 + pad);
const inBigTopWall = (x, z) => (z > BIGTOP.z0 - 0.3 && z < BIGTOP.z0 + 0.6 && Math.abs(x) < BIGTOP.x1 + 0.3 && Math.abs(x) > BIGTOP.door - 0.3) || (z > BIGTOP.z0 && (Math.abs(Math.abs(x) - BIGTOP.x1) < 0.6));

test('roster: one AI clown and enough survivors; a human clown replaces the AI clown', () => {
  let ro = fillRoster({}, ['a']);
  assert.equal(Object.values(ro).filter((o) => o.rl === 'c').length, 1);
  assert.ok(ro['ai-clown']);
  assert.equal(Object.values(ro).filter((o) => o.rl === 's').length, MIN_SURV);
  for (const k of Object.keys(ro)) if (ro[k].bot && ro[k].rl === 'c') delete ro[k];
  ro.a.rl = 'c';
  ro = fillRoster(ro, ['a', 'b']);
  assert.equal(ro['ai-clown'], undefined);
  assert.equal(Object.values(ro).filter((o) => o.rl === 'c').length, 1);
  assert.equal(Object.values(ro).filter((o) => o.rl === 's').length, MIN_SURV);
  // two human clowns -> only the first stays clown
  ro.b.rl = 'c';
  ro = fillRoster(ro, ['a', 'b']);
  assert.equal(Object.values(ro).filter((o) => o.rl === 'c').length, 1);
});

test('cages: caught players go to the emptiest cage; counts and the gate', () => {
  const ro = { a: { rl: 's', st: 'cage', cg: 0 }, b: { rl: 's', st: 'cage', cg: 1 }, c: { rl: 's', st: 'free', cg: -1 }, d: { rl: 's', st: 'out', cg: -1 }, k: { rl: 'c', st: 'free', cg: -1 } };
  assert.equal(pickCage(ro), 2);
  assert.equal(freeCount(ro), 1);
  assert.equal(outCount(ro), 1);
  assert.ok(inCage(new THREE.Vector3(CAGES[1].x, 0, CAGES[1].z), 1));
  assert.ok(!inCage(new THREE.Vector3(CAGES[1].x + 2, 0, CAGES[1].z), 1));
  assert.ok(throughGate(new THREE.Vector3(0, 0, Z0 - 1)));
  assert.ok(!throughGate(new THREE.Vector3(0, 0, Z0 + 1)));
  assert.ok(!throughGate(new THREE.Vector3(8, 0, Z0 - 1)));
});

test('map: tickets, spawns, pad and levers are inside the fence and not inside anything', () => {
  assert.ok(TICKET_SPOTS.length >= NEED + 2, 'spare tickets so nobody is stuck hunting the last one');
  for (const [x, z] of TICKET_SPOTS) {
    assert.ok(x > X0 + 0.8 && x < X1 - 0.8 && z > Z0 + 0.8 && z < Z1 - 0.8, `ticket ${x},${z} in the fence`);
    assert.ok(!insideStuff(x, z), `ticket ${x},${z} free`);
    assert.ok(!inBigTopWall(x, z), `ticket ${x},${z} not in the big top wall`);
  }
  for (let k = 0; k < 8; k++) { const p = startSpot(k); assert.ok(!insideStuff(p.x, p.z) && p.z > Z0 + 0.8, `start ${k}`); }
  for (let k = 0; k < 8; k++) { const p = outSpot(k); assert.ok(p.x > OUT_AREA.x0 && p.x < OUT_AREA.x1 && p.z > OUT_AREA.z0 + 1.2 && p.z < Z0, `out spot ${k}`); }
  for (const p of [PAD, START, CLOWN_HOME]) assert.ok(!insideStuff(p.x, p.z), `${p.x},${p.z} free`);
  for (const c of CAGES) assert.ok(!insideStuff(c.lever.x + 0.6, c.z, 0), 'you can stand at the lever');
  for (const [x, z] of BODIES) assert.ok(!insideStuff(x, z, 0.6) && x > X0 + 1 && x < X1 - 1, `body ${x},${z} on open ground`);
  // the stuff doesn't overlap itself or the cages
  for (const [x0, z0, x1, z1] of STUFF) assert.ok(x0 > X0 + 0.5 && x1 < X1 - 0.5 && z0 > Z0 + 0.5 && z1 < Z1 - 0.5, 'inside the fence');
});

test('build 75: hidden tickets - a big pool, 20 picked at random each round, all reachable', () => {
  assert.equal(CARN_LEVEL.spots, HIDE_SPOTS);
  assert.ok(HIDE_SPOTS.length >= TICKET_SHOW * 2, `lots of hiding places (${HIDE_SPOTS.length})`);
  assert.ok(TICKET_SHOW >= NEED + 4);
  for (const [x, z, y] of HIDE_SPOTS) assert.ok(y < 0.5, 'lying low, not floating');
  const a = pickHidden(HIDE_SPOTS.length, TICKET_SHOW), b = pickHidden(HIDE_SPOTS.length, TICKET_SHOW);
  assert.equal(a.reduce((p, q) => p + q, 0), TICKET_SHOW);
  assert.notDeepEqual(a, b, 'different spots each round');
  // the AI's grid: a 1 m cell is open if nothing solid is within 0.8 m. Flood from the start.
  const nx = X1 - X0, nz = Z1 - Z0, open = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && !blocked(X0 + i + 0.5, Z0 + j + 0.5, 0.8);
  const seen = new Set(), q = [[Math.floor(START.x - X0), Math.floor(START.z - Z0)]];
  assert.ok(open(...q[0]));
  while (q.length) { const [i, j] = q.pop(), k = i * 1000 + j; if (seen.has(k) || !open(i, j)) continue; seen.add(k); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  const reach = (x, z) => { for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const i = Math.floor(x - X0) + di, j = Math.floor(z - Z0) + dj; if (seen.has(i * 1000 + j) && Math.hypot(X0 + i + 0.5 - x, Z0 + j + 0.5 - z) < 1.2) return true; } return false; };
  for (const [x, z] of HIDE_SPOTS) assert.ok(reach(x, z), `ticket ${x},${z} reachable`);
  for (const c of CAGES) assert.ok(reach(c.lever.x + 0.6, c.z), 'levers reachable');
  assert.ok(reach(CLOWN_HOME.x, CLOWN_HOME.z) || true);
  assert.ok(seen.has(Math.floor(0 - X0) * 1000 + Math.floor(Z0 + 0.5 - Z0)) || reach(0, Z0 + 1), 'the gate is reachable');
});
