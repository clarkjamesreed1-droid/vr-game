import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WALLS, FURN, KEY_SPOTS, PANTRY, G_START, G_HOME, G_NEED, HX0, HX1, HZ0, HZ1, FRONT_DOOR, GRANDMA_LEVEL } from '../src/grandma.js';
import { startSpot } from '../src/carnival.js';

const R = 0.3;   // a body
const CAGE = 1.1;
const blocks = [...WALLS, ...FURN.map(([x0, z0, x1, z1]) => [x0, z0, x1, z1]), ...PANTRY.map((c) => [c.x - CAGE, c.z - CAGE, c.x + CAGE, c.z + CAGE]), ...PANTRY.map((c) => [c.lever.x - 0.15, c.lever.z - 0.1, c.lever.x + 0.15, c.lever.z + 0.1])];
const hit = (x, z, r = R, list = blocks) => list.some(([x0, z0, x1, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);

// Flood fill on a 0.25 m grid from the start: where can a body walk?
function walkable() {
  const S = 0.25, nx = Math.round((HX1 - HX0) / S), nz = Math.round((HZ1 - HZ0) / S);
  const ok = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) ok[i + j * nx] = hit(HX0 + (i + 0.5) * S, HZ0 + (j + 0.5) * S) ? 0 : 1;
  const cell = (x, z) => Math.floor((x - HX0) / S) + Math.floor((z - HZ0) / S) * nx;
  const q = [cell(G_START.x, G_START.z)]; seen[q[0]] = 1;
  while (q.length) { const c = q.pop(), i = c % nx, j = (c - i) / nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const k = a + b * nx; if (ok[k] && !seen[k]) { seen[k] = 1; q.push(k); } } }
  return (x, z) => !!seen[cell(x, z)];
}

test("grandma's house: keys, start, home and levers are on open floor you can walk to", () => {
  const reach = walkable();
  assert.ok(KEY_SPOTS.length >= G_NEED + 4, 'enough spare keys');
  for (const [x, z] of KEY_SPOTS) { assert.ok(!hit(x, z, 0.4), `key ${x},${z} is inside something`); assert.ok(reach(x, z), `key ${x},${z} can't be reached`); }
  for (let k = 0; k < 8; k++) { const p = startSpot(k, G_START); assert.ok(!hit(p.x, p.z), `start ${k} blocked`); assert.ok(reach(p.x, p.z), `start ${k}`); }
  assert.ok(reach(G_HOME.x, G_HOME.z), 'grandma can get out of her room');
  for (const c of PANTRY) assert.ok(reach(c.lever.x + 0.7, c.lever.z), 'a lever you can reach');
  assert.ok(reach(0, HZ0 + 0.5), 'the front door');
});

test('pantry cells: inside is free, apart from each other, inside the house', () => {
  const others = [...WALLS, ...FURN.map(([x0, z0, x1, z1]) => [x0, z0, x1, z1])];
  for (const c of PANTRY) {
    assert.ok(!hit(c.x, c.z, 0.5, others), 'cell interior is free');
    assert.ok(c.x - CAGE > HX0 && c.z + CAGE < HZ1, 'inside the house');
  }
  for (let i = 1; i < PANTRY.length; i++) assert.ok(PANTRY[i].z - PANTRY[i - 1].z > CAGE * 2, 'cells do not overlap');
  assert.equal(GRANDMA_LEVEL.cages, PANTRY);
  assert.equal(GRANDMA_LEVEL.gate, FRONT_DOOR);
  assert.equal(GRANDMA_LEVEL.human, false, 'grandma is always the AI');
});

test("the AI's walking grid can get from the start to every key, every lever, grandma's room and the front door", async () => {
  const THREE = await import('../lib/three/three.module.js');
  const { buildNav, fieldTo, cellOf } = await import('../src/mvm.js');
  const { GRANNY_NAV } = await import('../src/grandma.js');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const boxes = blocks.map(([x0, z0, x1, z1]) => ({ min: V(x0, 0, z0), max: V(x1, 2, z1) }));
  const nav = buildNav(boxes, V(0, 0, 0), GRANNY_NAV);
  const [si, sj] = cellOf(G_START.x, G_START.z, GRANNY_NAV);
  const f = fieldTo(nav, si, sj);
  const steps = (x, z) => { const [i, j] = cellOf(x, z, GRANNY_NAV); return f[i + j * GRANNY_NAV.nx]; };
  for (const [x, z] of KEY_SPOTS) assert.ok(steps(x, z) < 1e8, `the AI can't reach the key at ${x},${z}`);
  for (const c of PANTRY) assert.ok(steps(c.lever.x + 0.8, c.lever.z) < 1e8, 'the AI can reach a lever');
  assert.ok(steps(G_HOME.x, G_HOME.z) < 1e8, "grandma's room");
  assert.ok(steps(0, HZ0 + 1.5) < 1e8, 'the front door');
});
