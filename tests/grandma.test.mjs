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

// Flood fill (0.25 m) on one floor from a start point.
function walkFloor(list, x0, sx, sz) {
  const S = 0.25, nx = Math.round((HX1 - HX0) / S), nz = Math.round((HZ1 - HZ0) / S);
  const ok = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) ok[i + j * nx] = hit(x0 + (i + 0.5) * S, HZ0 + (j + 0.5) * S, R, list) ? 0 : 1;
  const cell = (x, z) => Math.floor((x - x0) / S) + Math.floor((z - HZ0) / S) * nx;
  const q = [cell(sx, sz)]; seen[q[0]] = 1;
  while (q.length) { const c = q.pop(), i = c % nx, j = (c - i) / nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const k = a + b * nx; if (!seen[k] && ok[k]) { seen[k] = 1; q.push(k); } } }
  return (x, z) => { const c = cell(x, z); return c >= 0 && c < nx * nz && !!seen[c]; };
}

test('build 78: three floors - every key, stair and landing on each floor can be walked to, by you and by the AI', async () => {
  const THREE = await import('../lib/three/three.module.js');
  const { buildNav, fieldTo, cellOf } = await import('../src/mvm.js');
  const { GRANNY_NAV, FLOORS, STAIRS, floorAt } = await import('../src/grandma.js');
  const { pickHidden } = await import('../src/carnival.js');
  assert.equal(GRANDMA_LEVEL.spots, HIDE_KEYS);
  assert.equal(GRANDMA_LEVEL.hide, G_SHOW);
  assert.equal(GRANDMA_LEVEL.stairs, STAIRS);
  assert.equal(FLOORS.length, 3);
  assert.ok(G_SHOW >= G_NEED + 10);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const all = FLOORS.flatMap((f) => [...f.walls, ...f.furn.map(([x0, z0, x1, z1]) => [x0, z0, x1, z1]), ...f.extra]);
  const nav = buildNav(all.map(([x0, z0, x1, z1]) => ({ min: V(x0, 0, z0), max: V(x1, 2, z1) })), V(0, 0, 0), GRANNY_NAV);
  FLOORS.forEach((f, fi) => {
    const list = [...f.walls, ...f.furn.map(([x0, z0, x1, z1]) => [x0, z0, x1, z1]), ...f.extra];
    const st = fi === 0 ? [G_START.x, G_START.z] : STAIRS.find((q) => q.to === fi).land;
    const reach = walkFloor(list, f.x0, st[0], st[1]);
    const [si, sj] = cellOf(st[0], st[1], GRANNY_NAV);
    const field = fieldTo(nav, si, sj);
    const steps = (x, z) => { const [i, j] = cellOf(x, z, GRANNY_NAV); return field[i + j * GRANNY_NAV.nx]; };
    const keys = HIDE_KEYS.filter(([x]) => floorAt(x) === fi);
    assert.ok(keys.length >= 40, `${f.name}: plenty of hiding places (${keys.length})`);
    for (const [x, z, y] of keys) {
      if (y < 0.1) { assert.ok(!hit(x, z, 0.35, list), `key ${x},${z} inside something`); assert.ok([[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([dx, dz]) => reach(x + dx, z + dz)), `${f.name}: key ${x},${z} can't be walked to`); }
      else {
        let ok = false;
        for (const rr of [0.62, 0.75]) for (let a = 0; a < 6.28; a += 0.2) { const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; if (!hit(px, pz, R, list) && reach(px, pz)) ok = true; }   // body (0.65) or hand reach
        assert.ok(ok, `${f.name}: table key ${x},${z} can be grabbed`);
      }
      let ai = false;
      for (let i = Math.floor(x - GRANNY_NAV.x0) - 2; i <= Math.floor(x - GRANNY_NAV.x0) + 2; i++) for (let j = 0; j < GRANNY_NAV.nz; j++) {
        const cx = GRANNY_NAV.x0 + i + 0.5, cz = GRANNY_NAV.z0 + j + 0.5;
        if (Math.hypot(cx - x, cz - z) < 1.5 && field[i + j * GRANNY_NAV.nx] < 1e8 && clearLine(cx, cz, x, z)) ai = true;
      }
      assert.ok(ai, `${f.name}: the AI can get to the key at ${x},${z}`);
    }
    // the stairs out of this floor: you and the AI can get onto them, and they land on open floor
    for (const q of STAIRS.filter((q) => q.from === fi)) {
      assert.ok(reach(q.go[0], q.go[1]), `${f.name}: you can walk to the stairs`);
      assert.ok(steps(q.go[0], q.go[1]) < 1e8, `${f.name}: the AI can walk to the stairs`);
      assert.ok(floorAt(q.land[0]) === q.to, 'lands on the right floor');
      const back = STAIRS.find((r) => r.from === q.to && r.to === fi);
      assert.ok(back, 'and there are stairs back');
      assert.ok(!(q.land[0] > back.box.x0 && q.land[0] < back.box.x1 && q.land[1] > back.box.z0), 'you land off the stairs (no bouncing)');
    }
  });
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
