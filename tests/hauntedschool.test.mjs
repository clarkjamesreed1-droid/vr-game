// The Haunted School (build 148): every spawn, scroll spot, the monster and the
// front doors must be reachable; every room has a door; desks leave aisles.
import assert from 'node:assert/strict';
import school, { ROOMS } from '../src/maps/hauntedschool.js';

const rows = school.layout.trim().split('\n');
const H = rows.length, W = rows[0].length;
assert.ok(rows.every((r) => r.length === W), 'rows all the same width');
const at = (x, z) => rows[z]?.[x] ?? '#';
for (let x = 0; x < W; x++) { assert.ok('#G'.includes(at(x, 0)) && '#G'.includes(at(x, H - 1)), 'closed border'); }
let start = null;
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (at(x, z) === 'P' && !start) start = [x, z];
const seen = new Set([start.join()]);
const q = [start];
while (q.length) {
  const [x, z] = q.pop();
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, nz = z + dz, c = at(nx, nz);
    if ('#bDh'.includes(c) || seen.has(nx + ',' + nz)) continue;
    seen.add(nx + ',' + nz);
    if (c !== 'G') q.push([nx, nz]);
  }
}
const count = { P: 0, s: 0, S: 0, G: 0, h: 0, D: 0 };
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const c = at(x, z);
  if (c in count) count[c]++;
  if ('PsSG'.includes(c)) assert.ok(seen.has(x + ',' + z), `${c} at ${x},${z} reachable`);
  // high spots (shelves / bleachers) need a floor cell beside them to climb from
  if (c === 'h') assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => seen.has((x + dx) + ',' + (z + dz))), `shelf ${x},${z} reachable`);
}
for (const r of ROOMS) {
  let open = 0;
  for (let z = r.y0; z <= r.y1; z++) for (let x = r.x0; x <= r.x1; x++) if (seen.has(x + ',' + z)) open++;
  assert.ok(open > 30, `${r.kind} room can be walked into`);
}
assert.ok(count.P >= 8, 'spawns'); assert.ok(count.s >= 20, 'scroll spots'); assert.equal(count.S, 1); assert.equal(count.G, 1);
assert.ok(count.D >= 20, 'desks'); assert.ok(count.h >= 10, 'shelves and bleachers');
console.log('school ok', W + 'x' + H, count);
