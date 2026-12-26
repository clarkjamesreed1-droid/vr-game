// The Labyrinth: a giant stone maze (Be the Monster map).
//   - Survivors start in the round chamber in the MIDDLE.
//   - The monster is a giant MINOTAUR (whoever is the monster; see main.js)
//     and starts in the far top-left corner.
//   - Keys ('s', drawn as keys on this map) lie in dead ends; find enough
//     and the gate in the bottom wall ('G') opens.
// The maze is generated from a fixed seed, so every player gets the same one.
// It's a "perfect" maze with some extra gaps knocked through so there are
// loops to run around. 29 x 29 rooms -> 59 x 59 cells of 2.4 m (about 140 m).
// Since build 54 the bottom-right quarter is cut off (walled off, '@' behind
// the wall); the maze is re-joined wherever the cut split it, and the gate
// moved to the bottom-left.
// Same characters as the other maps (see backrooms1.js).

export const ROOMS = 9;            // rooms per side (odd, so there's a middle). Build 85: was 29, now about the Playplace's size
const LOOPS = 0.09;                // share of inner walls knocked out for loops
const KEY_SPOTS = 44;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function labyrinthLayout(seed = 7) {
  const R = rng(seed);
  const W = ROOMS * 2 + 1;
  const g = Array.from({ length: W }, () => Array(W).fill('#'));
  const mid = (ROOMS - 1) / 2;
  const inChamber = (rx, ry) => Math.abs(rx - mid) <= 2 && Math.abs(ry - mid) <= 2;
  // Depth-first maze over the rooms.
  const seen = new Set();
  const stack = [[0, 0]];
  seen.add('0,0');
  g[1][1] = '.';
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < ROOMS && ny < ROOMS && !seen.has(`${nx},${ny}`));
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = next[Math.floor(R() * next.length)];
    seen.add(`${nx},${ny}`);
    g[y * 2 + 1 + dy][x * 2 + 1 + dx] = '.';
    g[ny * 2 + 1][nx * 2 + 1] = '.';
    stack.push([nx, ny]);
  }
  // Knock out some walls between rooms (loops, so you can circle round it).
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] !== '#' || (x % 2) === (y % 2)) continue;  // only walls between two rooms
    if (R() < LOOPS) g[y][x] = '.';
  }
  // The round chamber in the middle (5 x 5 rooms, open).
  const c0 = (mid - 2) * 2 + 1, c1 = (mid + 2) * 2 + 1, cc = mid * 2 + 1;
  for (let y = c0; y <= c1; y++) for (let x = c0; x <= c1; x++) {
    const r = Math.hypot(x - cc, y - cc);
    if (r <= 4.6) g[y][x] = '.';
  }
  // Cut off the bottom-right quarter (but not the round chamber).
  const cut = (x, y) => ROOMS >= 15 && x >= cc + 2 && y >= cc + 2 && Math.hypot(x - cc, y - cc) > 5.4;
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (!cut(x, y)) continue;
    // Cells on the edge of the cut become the new wall; the rest is outside.
    const edge = N8.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < W && ny < W && !cut(nx, ny); });
    g[y][x] = edge ? '#' : '@';
  }
  // The cut may have split the maze: knock through walls until every room
  // can be reached from the middle again.
  for (;;) {
    const reach = new Set([`${cc},${cc}`]), q = [[cc, cc]];
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of N8.slice(0, 4)) {
        const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
        if (g[ny]?.[nx] === '.' && !reach.has(k)) { reach.add(k); q.push([nx, ny]); }
      }
    }
    let joined = false;
    for (let y = 1; y < W - 1 && !joined; y += 2) for (let x = 1; x < W - 1 && !joined; x += 2) {
      if (g[y][x] !== '.' || reach.has(`${x},${y}`)) continue;
      for (const [dx, dy] of N8.slice(0, 4)) {
        const wx = x + dx, wy = y + dy, ox = x + dx * 2, oy = y + dy * 2;
        if (g[wy]?.[wx] === '#' && reach.has(`${ox},${oy}`) && !cut(wx, wy) && wx > 0 && wy > 0 && wx < W - 1 && wy < W - 1) { g[wy][wx] = '.'; joined = true; break; }
      }
    }
    if (!joined) break;
  }
  // Survivors start around the middle; a pillar in the very centre.
  g[cc][cc] = 'b';
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2], [-3, 0], [3, 0]]) g[cc + dy][cc + dx] = 'P';
  // Monster: far top-left corner. Gate: bottom wall, below a room near the left.
  g[1][1] = 'S';
  const gx = 3 * 2 + 1;
  g[W - 1][gx] = 'G';
  g[W - 2][gx] = '.';
  // Key spots: dead ends (one way in), away from the middle and the monster.
  const dead = [];
  for (let ry = 0; ry < ROOMS; ry++) for (let rx = 0; rx < ROOMS; rx++) {
    if (inChamber(rx, ry) || (rx < 2 && ry < 2)) continue;
    const x = rx * 2 + 1, y = ry * 2 + 1;
    if (g[y][x] !== '.') continue;
    const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => g[y + dy][x + dx] !== '#').length;
    if (ways === 1) dead.push([x, y]);
  }
  for (let i = dead.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [dead[i], dead[j]] = [dead[j], dead[i]]; }
  // Small maze: not enough dead ends, so top up with other rooms outside the chamber.
  if (dead.length < 18) {
    const more = [];
    for (let ry = 0; ry < ROOMS; ry++) for (let rx = 0; rx < ROOMS; rx++) {
      const x = rx * 2 + 1, y = ry * 2 + 1;
      if (!inChamber(rx, ry) && !(rx < 2 && ry < 2) && g[y][x] === '.' && !dead.some(([a, b]) => a === x && b === y)) more.push([x, y]);
    }
    for (let i = more.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [more[i], more[j]] = [more[j], more[i]]; }
    dead.push(...more.slice(0, 18 - dead.length));
  }
  for (const [x, y] of dead.slice(0, KEY_SPOTS)) g[y][x] = 's';
  return g.map((r) => r.join('')).join('\n');
}

import { withAtriumWing } from './atrium.js';
import { openUp } from './openup.js';
import { addCreative } from './creative.js';
// Build 131: an atrium wing (a huge sunken room) built onto one outside wall, see atrium.js.
// Build 133: opened up like the Backrooms (wider doorways, rails), see openup.js.
export default addCreative(withAtriumWing(openUp({
  name: 'The Labyrinth',
  style: 'labyrinth',
  origin: { x: -600, z: 600 },   // built away from everything else
  cellSize: 2.4,
  wallHeight: 6,                 // tall: the Minotaur is about 4 m
  ledgeHeight: 1.0,
  crateHeight: 1.2,              // the pillar in the middle
  keys: true,                    // collectibles are keys, and it's always "find them, then escape"
  monsterSize: 2,                // the monster is a giant
  monsterLook: 'minotaur',
  layout: labyrinthLayout(),
}, { passes: 1 })), { windows: 8, outer: 10, sky: 5, lounges: 0, arcades: 0, pillars: 4, plants: 6, low: 3 });   // build 101: windows in the stone, moonlit skylights, pillars, overgrown plants
