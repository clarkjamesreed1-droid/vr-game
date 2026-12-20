import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WALLS, FURN, KEY_SPOTS, HIDE_KEYS, G_SHOW, clearLine, PANTRY, G_START, G_HOME, G_NEED, HX0, HX1, HZ0, HZ1, FRONT_DOOR, GRANDMA_LEVEL } from '../src/grandma.js';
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

test('build 76: keys hide in random spots - floor spots are clear, table-top keys can be grabbed, the AI reaches them all', async () => {
  const THREE = await import('../lib/three/three.module.js');
  const { buildNav, fieldTo, cellOf } = await import('../src/mvm.js');
  const { GRANNY_NAV } = await import('../src/grandma.js');
  const { pickHidden } = await import('../src/carnival.js');
  assert.equal(GRANDMA_LEVEL.spots, HIDE_KEYS);
  assert.equal(GRANDMA_LEVEL.hide, G_SHOW);
  assert.ok(HIDE_KEYS.length >= G_SHOW * 3, `plenty of hiding places (${HIDE_KEYS.length})`);
  assert.ok(G_SHOW >= G_NEED + 4);
  const reach = walkable();
  for (const [x, z, y] of HIDE_KEYS) {
    if (y < 0.1) { assert.ok(!hit(x, z, 0.35), `key ${x},${z} inside something`); assert.ok([[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([dx, dz]) => reach(x + dx, z + dz)), `key ${x},${z} can't be walked to`); }
    else {
      // on a table: you can stand close enough (pick-up reach 0.65 m) on open floor
      let ok = false;
      for (let a = 0; a < 6.28; a += 0.2) { const px = x + Math.cos(a) * 0.62, pz = z + Math.sin(a) * 0.62; if (!hit(px, pz) && reach(px, pz)) ok = true; }
      assert.ok(ok, `table key ${x},${z} can be grabbed`);
      assert.ok(y < 1.3, 'within reach');
    }
  }
  // the AI: an open cell it can walk to, with a clear straight line to the key
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const nav = buildNav(blocks.map(([x0, z0, x1, z1]) => ({ min: V(x0, 0, z0), max: V(x1, 2, z1) })), V(0, 0, 0), GRANNY_NAV);
  const [si, sj] = cellOf(G_START.x, G_START.z, GRANNY_NAV);
  const f = fieldTo(nav, si, sj);
  for (const [x, z] of HIDE_KEYS) {
    let ok = false;
    for (let i = 0; i < GRANNY_NAV.nx; i++) for (let j = 0; j < GRANNY_NAV.nz; j++) {
      const cx = HX0 + i + 0.5, cz = HZ0 + j + 0.5;
      if (Math.hypot(cx - x, cz - z) < 1.5 && f[i + j * GRANNY_NAV.nx] < 1e8 && clearLine(cx, cz, x, z)) ok = true;
    }
    assert.ok(ok, `the AI can get to the key at ${x},${z}`);
  }
  const on = pickHidden(HIDE_KEYS.length, G_SHOW);
  assert.equal(on.reduce((a, b) => a + b, 0), G_SHOW);
});

test('build 77: the yard trees leave the path, the front door and the escape spots clear', async () => {
  const { YARD_TREES, YARD_TREE_R, WOODS, YARD } = await import('../src/grandma.js');
  const { outSpot } = await import('../src/carnival.js');
  for (const [x, z] of YARD_TREES) {
    assert.ok(x > YARD.x0 + 0.6 && x < YARD.x1 - 0.6 && z > YARD.z0 + 0.5 && z < YARD.z1 - 0.5, 'inside the yard fence');
    assert.ok(Math.abs(x) > 2.5, 'off the path');
    for (let k = 0; k < 18; k++) { const p = outSpot(k, HZ0); assert.ok(Math.hypot(p.x - x, p.z - z) > YARD_TREE_R + 0.9, `escape spot ${k} clear`); }
  }
  for (const [x, z] of WOODS) assert.ok(!(x > YARD.x0 - 1 && x < YARD.x1 + 1 && z > YARD.z0 - 1 && z < YARD.z1) && !(x > HX0 && x < HX1 && z > HZ0 && z < HZ1), 'the woods stay outside');
  assert.ok(WOODS.length > 100);
});
