// The Circus (build 70): a Be the Monster map. A huge striped BIG TOP in the
// middle (the round ring, pedestals and bleachers) with four ways in, and a
// maze of BACKSTAGE rooms and corridors all around it (dressing rooms,
// animal pens, storage). The monster starts backstage in the top-left
// corner; survivors start in the ring. The gate is in the bottom wall.
// Monsters on this map hold a KNIFE (see main.js: one hard swing into a
// survivor cuts them apart).
// Same characters as the other maps (see backrooms1.js).

export const SIZE = 21;
export const PIT_R = 3.7;   // build 131: the ring's pit (withRingPit)   // build 85: was 39, now about the Playplace's size

export function circusLayout() {
  const W = SIZE, c = (W - 1) / 2;
  const g = Array.from({ length: W }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === W - 1 ? '#' : '.')));
  const set = (x, y, ch) => { if (x > 0 && y > 0 && x < W - 1 && y < W - 1) g[y][x] = ch; };
  // Backstage: a ring of rooms round the tent, wall lines with doorways.
  const hLine = (y, x0, x1, doors) => { for (let x = x0; x <= x1; x++) if (!doors.includes(x)) set(x, y, '#'); };
  const vLine = (x, y0, y1, doors) => { for (let y = y0; y <= y1; y++) if (!doors.includes(y)) set(x, y, '#'); };
  for (const k of [3, W - 4]) { hLine(k, 1, W - 2, [2, 6, c, W - 7, W - 3]); vLine(k, 1, W - 2, [2, 6, c, W - 7, W - 3]); }
  for (const k of [7, W - 8]) { hLine(k, 1, 2, [1]); hLine(k, W - 3, W - 2, [W - 2]); vLine(k, 1, 2, [1]); vLine(k, W - 3, W - 2, [W - 2]); }
  // The big top: a round room with a canvas wall, 4 entrances.
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = Math.hypot(x - c, y - c);
    if (r < 5.6) g[y][x] = '.';
    else if (r < 6.6) {
      const door = (Math.abs(x - c) <= 1 && Math.abs(y - c) > 5) || (Math.abs(y - c) <= 1 && Math.abs(x - c) > 5);
      g[y][x] = door ? '.' : '#';
    }
  }
  // Inside: pedestals (crates) and bleachers round the edge (ledges).
  for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) set(c + dx, c + dy, 'b');
  for (let k = 0; k < 28; k++) {
    const a = k / 28 * Math.PI * 2, x = Math.round(c + Math.cos(a) * 4.8), y = Math.round(c + Math.sin(a) * 4.8);
    const nearDoor = Math.abs(x - c) <= 2 || Math.abs(y - c) <= 2;
    if (!nearDoor && k % 4 !== 0 && g[y][x] === '.') set(x, y, 'h');
  }
  // Survivors in the ring; the monster backstage, top-left.
  g[c][c] = 'b';
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1], [-3, 0], [3, 0]]) g[c + dy][c + dx] = 'P';
  g[1][1] = 'S';
  // Gate in the bottom wall, below the bottom-middle corridor.
  g[W - 1][c] = 'G'; g[W - 2][c] = '.';
  // Prop crates backstage, and scroll spots all round the backstage ring.
  // (build 129: fewer, it was too cramped)
  for (const [x, y] of [[5, 5], [W - 6, 5], [5, W - 6], [W - 6, W - 6]]) if (g[y][x] === '.') g[y][x] = 'b';
  const scrolls = [[1, 3], [4, 1], [8, 2], [12, 1], [16, 2], [W - 2, 4], [W - 2, 8], [W - 3, 12], [W - 2, 16], [16, W - 2], [12, W - 3], [7, W - 2], [3, W - 2], [1, 15], [2, 11], [1, 8],
    [4, 4], [W - 5, 4], [4, W - 5], [W - 5, W - 5], [c, c - 4], [c - 4, c + 1], [c + 4, c - 1], [c + 1, c + 4]];
  for (const [x, y] of scrolls) if (g[y]?.[x] === '.') g[y][x] = 's';
  return g.map((r) => r.join('')).join('\n');
}

import { openUp } from './openup.js';
import { addRampRooms } from './atrium.js';
import { addCreative } from './creative.js';
// Build 131: the Circus's atrium is THE PIT: a huge round hole in the middle of the ring, one
// floor deep, where wild animals fight each other (and pay no attention to you). See withRingPit.
// Build 133: opened up like the Backrooms (wider doorways, rails), see openup.js.
export default addCreative(withRingPit(openUp({
  name: 'The Circus',
  style: 'circus',
  origin: { x: 1200, z: -1200 },   // built away from everything else
  cellSize: 2.0,
  wallHeight: 4.5,
  ledgeHeight: 1.2,               // bleachers
  crateHeight: 0.9,               // pedestals and prop crates
  knife: true,                    // monsters hold a knife (main.js)
  layout: circusLayout(),
}, {})), { windows: 6, outer: 10, sky: 3, lounges: 1, arcades: 1, pillars: 0, plants: 0, low: 0 });   // build 129: less clutter   // build 101: windows, dressing-room sofas, carnival arcade games, skylights

// Build 131: THE PIT. The middle of the ring becomes a round hole one floor deep (cells within
// PIT_R of the centre), walled all round down below, with a ramp along one side so anyone who
// falls in can walk back out. The survivors start round its edge instead of in the middle.
export function withRingPit(def) {
  const g = def.layout.trim().split('\n').map((r) => [...r]);
  const W = g.length, c = (W - 1) / 2;
  const inPit = (x, y) => Math.hypot(x - c, y - c) < PIT_R;
  const low = g.map((r) => r.map(() => '@'));
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (inPit(x, y)) { low[y][x] = '.'; g[y][x] = '~'; continue; }
    // the pit's walls: cells next to the pit, down below
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (inPit(x + i, y + j)) low[y][x] = '#';
  }
  // The ramp: up the column 2 east of the middle, going north, out onto the ring floor.
  const rx = c + 2;
  for (let y = c - 3; y <= c + 1; y++) low[y][rx] = '^';
  g[c - 4][rx] = '.';
  // Survivors start round the edge of the pit; a couple of scrolls down in it (dare you).
  const edge = [];
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const r = Math.hypot(x - c, y - c); if (r >= PIT_R && r < 4.7 && g[y][x] === '.' && !(x === rx && y === c - 4)) edge.push([x, y]); }
  edge.sort((a, b) => Math.atan2(a[1] - c, a[0] - c) - Math.atan2(b[1] - c, b[0] - c));
  for (let i = 0; i < 10; i++) { const [x, y] = edge[Math.floor(i * edge.length / 10)]; g[y][x] = 'P'; }
  for (const [x, y] of [[c - 2, c + 1], [c - 1, c - 2]]) if (low[y][x] === '.') low[y][x] = 's';
  // Build 133: and ramps down through the floor to rooms underneath, like the Backrooms.
  const rampRooms = addRampRooms([low, g], 1, 2, 'circus:ramps');
  const { layout, ...rest } = def;
  return { ...rest, base: 1, rampStairs: true, rampRooms, pit: { x: c, y: c, r: PIT_R }, floors: [low, g].map((G) => '\n' + G.map((r) => r.join('')).join('\n') + '\n') };
}
