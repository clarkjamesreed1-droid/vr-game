// The Playplace (build 83): a small chase map with no hiding holes.
import assert from 'node:assert/strict';
import def, { SIZE, FEATURES, playplaceLayout } from '../src/maps/playplace.js';
import { Grid, gridFromDef } from '../src/ai.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };
const [g0, g1] = playplaceLayout().map((t) => t.split('\n'));
const grid = new Grid(gridFromDef(def));
const at = (rows, x, y) => rows[y][x];

test('small: about 40 x 40 m, two floors', () => {
  assert.equal(g0.length, SIZE); assert.equal(g0[0].length, SIZE);
  assert.equal(g1.length, SIZE);
  const side = SIZE * def.cellSize;
  assert.ok(side >= 36 && side <= 46, `${side} m`);
});

test('border is wall on both floors (except the gate)', () => {
  for (const rows of [g0, g1]) for (let i = 0; i < SIZE; i++) {
    for (const [x, y] of [[i, 0], [i, SIZE - 1], [0, i], [SIZE - 1, i]]) if (!(rows === g0 && x === FEATURES.gate[0] && y === FEATURES.gate[1])) assert.equal(at(rows, x, y), '#', `${x},${y}`);
  }
});

test('every stair has a hole above it and open floor past its top step', () => {
  const runs = [[FEATURES.towerStairsW, [1, 0]], [FEATURES.towerStairsE, [-1, 0]], [FEATURES.ringStairsW, [0, -1]], [FEATURES.ringStairsE, [0, 1]]];
  for (const [cells, [dx, dy]] of runs) {
    for (const [x, y] of cells) assert.equal(at(g1, x, y), '~');
    const top = cells.reduce((a, b) => (b[0] * dx + b[1] * dy > a[0] * dx + a[1] * dy ? b : a));
    assert.equal(at(g1, top[0] + dx, top[1] + dy), '.', 'open floor past the top');
    const bottom = cells.reduce((a, b) => (b[0] * dx + b[1] * dy < a[0] * dx + a[1] * dy ? b : a));
    assert.ok(!'#bh'.includes(at(g0, bottom[0] - dx, bottom[1] - dy)), 'room to step on at the bottom');
  }
});

test('the AI can reach every scroll, spawn, the gate and the tower top from the monster spawn', () => {
  const [mx, my] = FEATURES.monster;
  const P = def.pad || { x0: 0, y0: 0 }, B = def.base || 0;   // build 131: the map's own cells inside the bigger grid (atrium wing)
  const field = grid.field([mx + P.x0, my + P.y0, B]);
  const reach = (x, y, l) => field[grid.idx(x + P.x0, y + P.y0, l + B)] < 1e8;
  for (const [x, y] of [...FEATURES.scrolls, ...FEATURES.spawns]) assert.ok(reach(x, y, 0), `ground ${x},${y}`);
  for (const [x, y] of FEATURES.upScrolls) assert.ok(reach(x, y, 1), `upstairs ${x},${y}`);
  assert.ok(reach(FEATURES.gate[0], FEATURES.gate[1] - 1, 0), 'in front of the gate');
  assert.ok(reach(10, 9, 1), 'tower top');
});

test('no dead ends or closets: every open ground cell has at least 2 open neighbours, no 1-cell pockets', () => {
  const open = (x, y) => x > 0 && y > 0 && x < SIZE - 1 && y < SIZE - 1 && !'#bh'.includes(at(g0, x, y));
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    if (!open(x, y)) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => open(x + dx, y + dy)).length;
    assert.ok(n >= 2, `dead end at ${x},${y}`);
  }
});

test('lit: fog sees most of the map, flicker dims but never goes black, no blackouts', () => {
  assert.ok(def.fog[1] >= 30);
  assert.ok(def.flicker.dip >= 0.3 && def.flicker.fogFar >= 10);
  assert.ok(def.flicker.every[1] <= 8, 'flickers often');
  assert.equal(def.noBlackout, true);
});

console.log(`playplace: ${passed} passed`);
