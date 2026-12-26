// The Playplace (build 83): a SMALL chase map for Be the Monster.
//
// An abandoned indoor play centre, about 40 x 40 m: big enough to run, too
// small and too open to hide in. Made for chasing, not for sneaking:
//   - no closed rooms or dead ends: every spot has at least two ways out
//   - short walls and soft-play blocks to run loops around
//   - a CLIMBING TOWER in the middle (stairs up from the west and east, a
//     high scroll on top) joined by two bridges to a balcony that runs round
//     the whole building, with stairs up in two corners. Jump down anywhere.
//   - the middle is open from top to bottom: from the balcony you see the
//     whole floor, so nobody stays hidden for long.
// Normal lighting, but the lights flicker a lot (short dips: you still see
// what's right in front of you). No lights-out blackouts on this map.
//
// Same characters as the other maps (see backrooms1.js and workshop.js).

export const SIZE = 21;

// Layout characters for both floors, built from a list of features so the
// tests can read them.
export const FEATURES = {
  pillars: [[8, 8], [12, 8], [8, 12], [12, 12]],                     // legs of the tower
  towerStairsW: [[5, 10], [6, 10], [7, 10]],                          // '>' up to the tower (east)
  towerStairsE: [[13, 10], [14, 10], [15, 10]],                       // '<' up to the tower (west)
  ringStairsW: [[1, 5], [1, 6], [1, 7]],                              // '^' up to the balcony (north)
  ringStairsE: [[19, 13], [19, 14], [19, 15]],                        // 'v' up to the balcony (south)
  walls: [[5, 4], [6, 4], [14, 4], [15, 4], [5, 16], [6, 16], [14, 16], [15, 16], [4, 13], [4, 14], [16, 6], [16, 7]],
  crates: [[3, 9], [7, 3], [13, 3], [17, 11], [10, 6], [10, 14], [6, 18], [14, 18], [3, 15], [16, 12], [12, 6], [8, 14]],
  ledges: [[3, 3], [17, 17], [17, 3], [3, 17], [10, 10]],             // high scroll spots (soft-play towers)
  scrolls: [[2, 10], [18, 9], [10, 2], [6, 7], [14, 7], [6, 13], [14, 13], [12, 5], [8, 15], [12, 15], [2, 19], [18, 19], [8, 2]],
  spawns: [[9, 16], [11, 16], [8, 17], [12, 17], [10, 17], [9, 18], [11, 18], [7, 15], [13, 15], [10, 16]],
  monster: [18, 2],
  gate: [10, 20],
  // upper floor
  bridges: [[10, 3], [10, 4], [10, 5], [10, 6], [10, 7], [10, 13], [10, 14], [10, 15], [10, 16], [10, 17]],
  upScrolls: [[2, 2], [18, 18], [10, 4], [9, 9], [11, 11], [2, 15], [18, 5]],
  upLedges: [[10, 10]],
};

export function playplaceLayout() {
  const W = SIZE, F = FEATURES;
  const blank = (fill) => Array.from({ length: W }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === W - 1 ? '#' : fill)));
  const g0 = blank('.'), g1 = blank('~');
  const put = (g, list, ch) => { for (const [x, y] of list) g[y][x] = ch; };
  // ground floor
  put(g0, F.pillars, '#');
  put(g0, F.walls, '#');
  put(g0, F.crates, 'b');
  put(g0, F.ledges, 'h');
  put(g0, F.scrolls, 's');
  put(g0, F.spawns, 'P');
  put(g0, F.towerStairsW, '>');
  put(g0, F.towerStairsE, '<');
  put(g0, F.ringStairsW, '^');
  put(g0, F.ringStairsE, 'v');
  g0[F.monster[1]][F.monster[0]] = 'S';
  g0[F.gate[1]][F.gate[0]] = 'G';
  // upper floor: the balcony all round (2 cells wide), the tower, the bridges
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (x <= 2 || x >= W - 3 || y <= 2 || y >= W - 3) g1[y][x] = '.';
    if (x >= 8 && x <= 12 && y >= 8 && y <= 12) g1[y][x] = '.';
  }
  put(g1, F.bridges, '.');
  // holes above every stair cell
  put(g1, [...F.towerStairsW, ...F.towerStairsE, ...F.ringStairsW, ...F.ringStairsE], '~');
  put(g1, F.upScrolls, 's');
  put(g1, F.upLedges, 'h');
  const txt = (g) => g.map((r) => r.join('')).join('\n');
  return [txt(g0), txt(g1)];
}

import { withAtriumWing } from './atrium.js';
import { openUp } from './openup.js';
import { addCreative } from './creative.js';
// Build 131: an atrium wing (a huge sunken room) built onto one outside wall, see atrium.js.
// Build 133: opened up like the Backrooms (wider doorways, rails), see openup.js.
export default addCreative(withAtriumWing(openUp({
  name: 'The Playplace',
  style: 'playplace',
  origin: { x: -1200, z: 1200 },   // built away from everything else
  cellSize: 2.0,
  floorHeight: 3.4,
  wallHeight: 3.4,
  ledgeHeight: 1.5,                // soft-play towers
  crateHeight: 0.9,                // foam blocks
  fog: [14, 46],                   // build 84: lit, you can see the whole building
  flicker: { every: [2.5, 6], len: [0.2, 0.9], dip: 0.35, fogFar: 16 },
  noBlackout: true,
  floors: playplaceLayout(),
}, {})), { windows: 0, outer: 12, sky: 0, lounges: 2, arcades: 4, pillars: 0, plants: 3, low: 0 });   // build 101: an arcade corner, parents' sofas, windows out at the town
