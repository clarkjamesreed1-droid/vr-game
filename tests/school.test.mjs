// Build 93: the abandoned school (two floors, the salvage room right then left of the elevator).
import assert from 'node:assert/strict';
const { schoolLayout } = await import('../src/school.js');
const { Grid } = await import('../src/ai.js');
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log(`  ok - ${name}`); };

const L = schoolLayout();
const grid = new Grid({ levels: L.floors, w: L.floors[0][0].length, h: L.floors[0].length, cs: 2, ox: 0, oz: 0, fh: 3.2 });

test('every open cell on both floors can be walked to from the elevator', () => {
  const d = grid.field([...L.spawn, 0]);
  let open = 0, miss = 0;
  for (let l = 0; l < 2; l++) for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    if (!grid.walkable(x, y, l) || (l === 0 && x === L.door[0] && y === L.door[1])) continue;
    open++; if (d[grid.idx(x, y, l)] === Infinity) miss++;
  }
  assert.ok(open > 600, `open ${open}`);
  assert.equal(miss, 0, `${miss} cells cut off`);
});

test('out of the elevator: right (north), then left (west) into the salvage room', () => {
  const R = L.room, rows = L.floors[0];
  assert.equal(rows[9][27], '.');
  for (let y = R.cy; y <= 9; y++) assert.equal(rows[y][25], '.', `corridor north at row ${y}`);
  assert.equal(rows[R.cy][R.x1], '.', 'the station door on the left at the top');
});

test('two floors with stairs, junk, boxes and classrooms', () => {
  assert.equal(L.floors.length, 2);
  assert.ok(grid.stairs.size >= 12, 'three staircases');
  assert.ok(L.junk.length >= 60 && L.junk.some((j) => j.l === 1) && L.junk.some((j) => j.l === 0));
  assert.ok(L.boxes.length >= 25);
  assert.ok(L.classrooms.length >= 8);
  for (const j of L.junk) assert.equal(L.floors[j.l][j.y][j.x], '.');
});

test('monsters stay out of the salvage room and the elevators', () => {
  const m = L.monsterFloors[0], R = L.room;
  for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) assert.equal(m[y][x], '#');
  assert.equal(m[L.door[1]][L.door[0]], '#');
});
console.log(`${passed} tests passed`);
