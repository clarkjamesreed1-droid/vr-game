// The Labyrinth: every spawn, key spot, the Minotaur's den and the gate must be
// reachable from the middle chamber.
import assert from 'node:assert/strict';
import lab from '../src/maps/labyrinth.js';

const rows = (lab.floors ? lab.floors[lab.base || 0] : lab.layout).trim().split('\n');   // (build 131: the main floor, with its atrium wing)
const H = rows.length, W = rows[0].length;
assert.ok(rows.every((r) => r.length === W), 'rows all the same width');
const at = (x, z) => rows[z]?.[x] ?? '#';
let start = null;
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (at(x, z) === 'P' && !start) start = [x, z];
assert.ok(start, 'has a spawn');
const seen = new Set([start.join()]);
const q = [start];
while (q.length) {
  const [x, z] = q.pop();
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, nz = z + dz, c = at(nx, nz);
    if (c === '#' || c === 'b' || seen.has(nx + ',' + nz)) continue;
    seen.add(nx + ',' + nz);
    if (c !== 'G') q.push([nx, nz]);
  }
}
const count = { P: 0, s: 0, S: 0, G: 0 };
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const c = at(x, z);
  if (c in count) { count[c]++; assert.ok(seen.has(x + ',' + z), `${c} at ${x},${z} reachable`); }
}
assert.ok(count.P >= 8, 'spawns');
assert.ok(count.s >= 10, 'key spots');
assert.equal(count.S, 1);
assert.equal(count.G, 1);
assert.equal(lab.monsterLook, 'minotaur');
console.log('labyrinth ok', W + 'x' + H, count);
