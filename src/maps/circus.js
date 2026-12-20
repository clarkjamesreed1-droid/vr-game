// The Circus (build 70): a Be the Monster map. A huge striped BIG TOP in the
// middle (the round ring, pedestals and bleachers) with four ways in, and a
// maze of BACKSTAGE rooms and corridors all around it (dressing rooms,
// animal pens, storage). The monster starts backstage in the top-left
// corner; survivors start in the ring. The gate is in the bottom wall.
// Monsters on this map hold a KNIFE (see main.js: one hard swing into a
// survivor cuts them apart).
// Same characters as the other maps (see backrooms1.js).

export const SIZE = 39;

export function circusLayout() {
  const W = SIZE, c = (W - 1) / 2;
  const g = Array.from({ length: W }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === W - 1 ? '#' : '.')));
  const set = (x, y, ch) => { if (x > 0 && y > 0 && x < W - 1 && y < W - 1) g[y][x] = ch; };
  // Backstage: rooms made of wall lines with doorways, before the big top is carved out.
  const hLine = (y, x0, x1, doors) => { for (let x = x0; x <= x1; x++) if (!doors.includes(x)) set(x, y, '#'); };
  const vLine = (x, y0, y1, doors) => { for (let y = y0; y <= y1; y++) if (!doors.includes(y)) set(x, y, '#'); };
  for (const k of [6, 32]) { hLine(k, 1, W - 2, [3, 4, 9, 19, 29, 34, 35]); vLine(k, 1, W - 2, [3, 4, 9, 19, 29, 34, 35]); }
  for (const k of [12, 26]) { hLine(k, 1, 5, [3]); hLine(k, 33, W - 2, [35]); vLine(k, 1, 5, [3]); vLine(k, 33, W - 2, [35]); }
  // The big top: a round room (radius 11.5) with a canvas wall, 4 entrances.
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = Math.hypot(x - c, y - c);
    if (r < 11.5) g[y][x] = '.';
    else if (r < 12.5) {
      const door = (Math.abs(x - c) <= 1 && Math.abs(y - c) > 10) || (Math.abs(y - c) <= 1 && Math.abs(x - c) > 10);
      g[y][x] = door ? '.' : '#';
    }
  }
  // Inside: pedestals round the ring (crates), bleachers round the edge (ledges).
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.5; set(Math.round(c + Math.cos(a) * 4), Math.round(c + Math.sin(a) * 4), 'b'); }
  for (let k = 0; k < 40; k++) {
    const a = k / 40 * Math.PI * 2, x = Math.round(c + Math.cos(a) * 9.5), y = Math.round(c + Math.sin(a) * 9.5);
    const nearDoor = Math.abs(x - c) <= 2 || Math.abs(y - c) <= 2;
    if (!nearDoor && k % 5 !== 0) set(x, y, 'h');
  }
  // Survivors in the ring; the monster backstage, top-left.
  g[c][c] = 'b';
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2], [-1, -3], [1, 3]]) g[c + dy][c + dx] = 'P';
  g[2][2] = 'S';
  // Gate in the bottom wall, below the bottom-middle corridor.
  g[W - 1][c] = 'G'; g[W - 2][c] = '.';
  // Crates (props backstage) and scroll spots.
  for (const [x, y] of [[9, 3], [15, 9], [23, 9], [29, 3], [3, 15], [9, 22], [35, 15], [29, 22], [9, 35], [15, 29], [23, 29], [29, 35], [3, 29], [35, 9]]) if (g[y][x] === '.') g[y][x] = 'b';
  const scrolls = [[3, 9], [9, 9], [16, 3], [22, 4], [35, 4], [30, 9], [3, 20], [8, 16], [35, 20], [30, 16], [4, 35], [9, 30], [16, 35], [23, 34], [35, 34], [30, 29], [10, 26], [28, 12], [19, 14], [24, 22], [14, 23], [19, 25], [3, 24], [35, 25]];
  for (const [x, y] of scrolls) if (g[y][x] === '.') g[y][x] = 's';
  return g.map((r) => r.join('')).join('\n');
}

export default {
  name: 'The Circus',
  style: 'circus',
  origin: { x: 1200, z: -1200 },   // built away from everything else
  cellSize: 2.0,
  wallHeight: 4.5,
  ledgeHeight: 1.2,               // bleachers
  crateHeight: 0.9,               // pedestals and prop crates
  knife: true,                    // monsters hold a knife (main.js)
  layout: circusLayout(),
};
