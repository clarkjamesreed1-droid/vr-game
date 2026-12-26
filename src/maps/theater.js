// The Theater (build 124): a Be the Monster map. An old movie theater with
// two theaters side by side. Each one has a huge glowing screen at the front,
// curtains, and rows of red seats stepping back to the doors (the seat rows are
// low ledges you can hide behind or climb). An exit door between the two
// screens links them. Below them is the lobby: the concession counter, a
// ticket booth, posters and two restrooms. The monster starts locked in the
// projection room between the theater doors; survivors start in the lobby.
// The gate is the front doors in the bottom wall.
// Same characters as the other maps (see backrooms1.js).

export const W = 23;

export function theaterLayout() {
  const c = (W - 1) / 2;   // 11
  const g = Array.from({ length: W }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === W - 1 ? '#' : '.')));
  const set = (x, y, ch) => { if (x > 0 && y > 0 && x < W - 1 && y < W - 1) g[y][x] = ch; };
  const hLine = (y, x0, x1, doors = []) => { for (let x = x0; x <= x1; x++) if (!doors.includes(x)) set(x, y, '#'); };
  const vLine = (x, y0, y1, doors = []) => { for (let y = y0; y <= y1; y++) if (!doors.includes(y)) set(x, y, '#'); };
  // The two theaters (top), split by a wall with an exit door near the screens.
  vLine(c, 1, 13, [3]);
  hLine(13, 1, W - 2, [2, 8, 14, 20]);   // two doors into each theater from the lobby
  // Seat rows: low ledges with aisles down the sides and the middle.
  for (const x0 of [1, c + 1]) for (const y of [5, 7, 9, 11]) for (const dx of [2, 3, 4, 6, 7, 8]) set(x0 + dx - 1, y, 'h');
  // The projection room (the monster's start), between the theater doors.
  hLine(16, 9, 13, [c]); vLine(9, 14, 15); vLine(13, 14, 15);
  g[14][c] = 'S';
  // Restrooms in the bottom corners.
  hLine(17, 1, 4, [2]); vLine(5, 17, 21, [19]);
  hLine(17, W - 5, W - 2, [W - 3]); vLine(W - 6, 17, 21, [19]);
  // The concession counter and the ticket booth (crates you can hide behind).
  for (const x of [8, 9, 13, 14]) set(x, 18, 'b');
  set(7, 15, 'b'); set(15, 15, 'b');
  // Survivors in the lobby; the gate is the front doors below them.
  for (const [x, y] of [[9, 20], [10, 20], [11, 20], [12, 20], [13, 20], [10, 19], [12, 19], [11, 19], [8, 20], [14, 20]]) g[y][x] = 'P';
  g[W - 1][c] = 'G'; g[W - 2][c] = '.';
  // Scroll spots: theaters, lobby, restrooms.
  const scrolls = [[1, 1], [10, 1], [12, 1], [21, 1], [1, 6], [10, 8], [12, 6], [21, 8], [5, 10], [17, 10], [1, 12], [21, 12],
    [3, 3], [19, 3], [5, 4], [17, 4], [1, 15], [21, 15], [6, 18], [16, 18], [1, 21], [21, 21], [3, 20], [19, 20], [11, 17]];
  for (const [x, y] of scrolls) if (g[y]?.[x] === '.') g[y][x] = 's';
  return g.map((r) => r.join('')).join('\n');
}

import { withAtriumWing } from './atrium.js';
import { openUp } from './openup.js';
import { addCreative } from './creative.js';
// Build 131: an atrium wing (a huge sunken room) built onto one outside wall, see atrium.js.
// Build 133: opened up like the Backrooms (wider doorways, rails), see openup.js.
export default addCreative(withAtriumWing(openUp({
  name: 'The Theater',
  style: 'theater',
  origin: { x: -1200, z: 1200 },   // built away from everything else
  cellSize: 2.0,
  wallHeight: 5.0,
  ledgeHeight: 0.8,                // seat rows
  crateHeight: 1.0,                // the concession counter
  layout: theaterLayout(),
}, {})), { windows: 0, outer: 0, sky: 0, lounges: 2, arcades: 2, pillars: 0, plants: 2, low: 0 });
