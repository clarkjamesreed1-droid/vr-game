// Build 127: map gadgets (bounce pads, vents, moving floors) land in good spots on every Be the Monster map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planGadgets, pathDist, padRise, padSpeed, GADGETS, PAD } from '../src/gadgets.js';
import backrooms1 from '../src/maps/backrooms1.js';
import workshop from '../src/maps/workshop.js';
import hospital from '../src/maps/hospital.js';
import labyrinth from '../src/maps/labyrinth.js';
import circus from '../src/maps/circus.js';
import playplace from '../src/maps/playplace.js';
import theater from '../src/maps/theater.js';

const MAPS = [backrooms1, workshop, hospital, labyrinth, circus, playplace, theater];
const levelsOf = (def) => (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => r.trimEnd()));
const mainOf = (def) => levelsOf(def)[def.base || 0];

test('every map has its gadgets, as many as asked for', () => {
  for (const def of MAPS) {
    const cfg = GADGETS[def.name];
    assert.ok(cfg, `no gadgets for ${def.name}`);
    const p = planGadgets(def, levelsOf(def));
    assert.equal(p.pads.length, cfg.pads, `${def.name} pads`);
    assert.equal(p.vents.length, cfg.vents, `${def.name} vents`);
    assert.equal(p.strips.length, cfg.strips, `${def.name} strips`);
  }
});

test('gadgets only sit on plain floor, away from the gate and spawns, and never overlap', () => {
  for (const def of MAPS) {
    const L = levelsOf(def), g = L[def.base || 0];
    const p = planGadgets(def, L);
    const cells = [...p.pads.map((c) => [c.x, c.y]), ...p.vents.flatMap((v) => [[v.a.x, v.a.y], [v.b.x, v.b.y]])];
    for (const s of p.strips) for (let k = 0; ; k++) { const x = s.x0 + Math.sign(s.x1 - s.x0) * k, y = s.y0 + Math.sign(s.y1 - s.y0) * k; cells.push([x, y]); if (x === s.x1 && y === s.y1) break; }
    const seen = new Set();
    for (const [x, y] of cells) {
      assert.equal(g[y][x], '.', `${def.name} gadget on '${g[y][x]}' at ${x},${y}`);
      assert.ok(!seen.has(x + ',' + y), `${def.name} overlap at ${x},${y}`); seen.add(x + ',' + y);
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) assert.notEqual(g[y + j]?.[x + i], 'G', `${def.name} gadget near the gate`);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) assert.ok(!'PS'.includes(g[y + j]?.[x + i] || '#'), `${def.name} gadget on a spawn`);
    }
  }
});

test('vents are real shortcuts: both ends reachable and far apart by walking', () => {
  for (const def of MAPS) {
    const L = levelsOf(def), g = L[def.base || 0].map((r) => [...r]);
    for (const v of planGadgets(def, L).vents) {
      const d = pathDist(g, v.a.x, v.a.y)(v.b.x, v.b.y);
      assert.ok(d >= 12, `${def.name} vent only ${d} cells apart by path`);
    }
  }
});

test('same map, same gadgets (every player sees the same thing)', () => {
  for (const def of MAPS) assert.deepEqual(planGadgets(def, levelsOf(def)), planGadgets(def, levelsOf(def)));
});

test('bounce pads throw you high but keep your head under the ceiling', () => {
  for (const def of MAPS) for (const p of planGadgets(def, levelsOf(def)).pads) {
    const rise = padRise(p.ceil);
    assert.ok(rise >= PAD.minRise && rise <= PAD.maxRise);
    assert.ok(p.ceil < 2.6 || 1.0 + rise <= p.ceil - 0.5 + 1e-9, `${def.name} pad bonks the ceiling`);
    assert.ok(Math.abs(padSpeed(rise) ** 2 / (2 * 9.8) - rise) < 1e-9);
  }
  // high enough to get up on a 1.7 m ledge under a 3.3 m ceiling
  assert.ok(padRise(3.3) >= 1.7);
});

// ---- Climbing designs (maps/designs.js) ----
import { stepHeight, isBlock, isDesign, DESIGNS, liftSteps, LIFT_PERIOD } from '../src/maps/designs.js';
import { reach } from '../src/maps/creative.js';
import { BLOCKED } from '../src/ai.js';

test('climbing designs: towers, hops and steps on the maps, under the ceiling, AI walks round them', () => {
  let total = 0;
  for (const def of MAPS) {
    const g = mainOf(def);
    const blocks = g.join('').split('').filter(isBlock).length;
    total += blocks;
    for (const c of '1234') assert.ok(BLOCKED.has(c));
    assert.ok(4 * stepHeight(def) <= (def.floorHeight || def.wallHeight) - 1.3 + 1e-9, `${def.name} top block too high`);
    const d = def.designs;
    const n = Object.values(d).reduce((a, v) => a + v.length, 0);
    assert.ok(n >= (def.name === 'The Circus' ? 1 : 3), `${def.name} has too few designs (${n})`);
    for (const c of 'RU') assert.ok(BLOCKED.has(c));
  }
  assert.ok(total >= 40, `only ${total} blocks`);
});

test('nothing on a map gets cut off by the designs', () => {
  for (const def of MAPS) {
    const g = mainOf(def).map((r) => [...r]);
    let start = null; g.forEach((r, y) => r.forEach((c, x) => { if (!start && c === 'P') start = [x, y]; }));
    const n = reach(g, start);
    // put every block back to floor: the only extra cells reached are the blocks themselves
    const open = g.map((r) => r.map((c) => (isDesign(c) ? '.' : c)));
    const blocks = g.flat().filter(isDesign).length;
    assert.equal(reach(open, start), n + blocks, `${def.name}: a design cut part of the map off`);
  }
});

test('the new designs: forts keep their middle reachable, ramps lead up to a platform, lifts go up and down', () => {
  let forts = 0, ramps = 0, lifts = 0;
  for (const def of MAPS) {
    const g = mainOf(def);
    for (const p of def.designParts) {
      if (p.kind === 'fort') { forts++; assert.equal(g[p.y + 1][p.x + 1], '.', 'fort middle is open'); assert.equal(g[p.y + p.door[1]][p.x + p.door[0]], '.', 'fort door is open'); }
      if (p.kind === 'ramp') { ramps++; assert.equal(g[p.y][p.x], 'R'); assert.equal(g[p.y + p.dy][p.x + p.dx], 'R'); assert.equal(g[p.y + 2 * p.dy][p.x + 2 * p.dx], '3'); assert.ok(!BLOCKED.has(g[p.y - p.dy][p.x - p.dx]), 'room to run up'); }
      if (p.kind === 'lift') { lifts++; assert.equal(g[p.y][p.x], 'U'); }
    }
  }
  assert.ok(forts >= 3 && ramps >= 6 && lifts >= 10, `forts ${forts} ramps ${ramps} lifts ${lifts}`);
  const hs = Array.from({ length: 200 }, (_, i) => liftSteps((i / 200) * LIFT_PERIOD));
  assert.ok(Math.min(...hs) >= 0.25 - 1e-9 && Math.max(...hs) <= 4 + 1e-9 && Math.max(...hs) > 3.9 && Math.min(...hs) < 0.3);
  for (let i = 1; i < hs.length; i++) assert.ok(Math.abs(hs[i] - hs[i - 1]) < 0.4, 'lifts move smoothly');
});
