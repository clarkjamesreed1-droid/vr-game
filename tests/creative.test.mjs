// Build 101: the creative pass (windows, sofas, arcades, pillars, plants, low walls, skylights)
// must never cut anything off.
import assert from 'node:assert/strict';
import { addCreative, reach } from '../src/maps/creative.js';
import backrooms from '../src/maps/backrooms1.js';
import workshop from '../src/maps/workshop.js';
import circus, { circusLayout } from '../src/maps/circus.js';
import playplace from '../src/maps/playplace.js';
import labyrinth from '../src/maps/labyrinth.js';
import hospital from '../src/maps/hospital.js';
import { BLOCKED } from '../src/ai.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ok - ${name}`); };
const grid = (def) => (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => [...r.trimEnd()]));
const maps = { backrooms, workshop, circus, playplace, labyrinth, hospital };

test('every map got new pieces', () => {
  for (const [k, d] of Object.entries(maps)) {
    const c = d.creative, total = Object.values(c).reduce((s, v) => s + v.length, 0);
    assert.ok(total >= 10, `${k}: only ${total} pieces`);
    assert.ok(c.outer.length >= 6, `${k}: windows to the outside`);
  }
});
test('spawns, scrolls, the monster and the gate can all still be reached (ground floor)', () => {
  for (const [k, d] of Object.entries(maps)) {
    const g = grid(d)[d.base || 0];
    const find = (chs) => { const out = []; g.forEach((r, y) => r.forEach((c, x) => { if (chs.includes(c)) out.push([x, y]); })); return out; };
    const start = find('P')[0];
    // Flood from the start; every target must be in it.
    const h = g.length, w = g[0].length, seen = new Set([start.join()]), q = [start];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x2 = x + dx, y2 = y + dy, key = `${x2},${y2}`; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h || seen.has(key) || BLOCKED.has(g[y2][x2])) continue; seen.add(key); q.push([x2, y2]); } }
    for (const [x, y] of find('PsS')) assert.ok(seen.has(`${x},${y}`), `${k}: ${g[y][x]} at ${x},${y} is cut off`);
    for (const [x, y] of find('G')) assert.ok([[0, -1], [0, 1], [1, 0], [-1, 0]].some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`)), `${k}: the gate is cut off`);
  }
});
test('the same map every time (so every player gets the same one)', () => {
  const a = addCreative({ name: 'The Circus', layout: circusLayout() }), b = addCreative({ name: 'The Circus', layout: circusLayout() });
  assert.equal(a.layout, b.layout);
});
test('it never takes away floor that was reachable (only the cells it fills)', () => {
  const before = { name: 'test', layout: circusLayout() }, after = addCreative(before);
  const g0 = grid(before)[0], g1 = grid(after)[0];
  const start = (() => { for (let y = 0; y < g0.length; y++) for (let x = 0; x < g0[y].length; x++) if (g0[y][x] === 'P') return [x, y]; })();
  const solidAdded = g1.flat().filter((c, i) => g0.flat()[i] === '.' && BLOCKED.has(c)).length;
  assert.equal(reach(g1, start), reach(g0, start) - solidAdded);
});
console.log(`${n} tests passed`);
