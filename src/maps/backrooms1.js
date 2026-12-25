// Backrooms 1: the first hand-editable HUSH map.
//
// Each character is one 1.65 m x 1.65 m cell:
//   #  wall (full height)          .  floor
//   S  monster spawn               P  survivor spawn point
//   G  the big escape gate (in the outer wall; opens when all scrolls are found)
//   s  scroll spot on the floor    h  high ledge (1.7 m box) with a scroll spot on top
//   b  low crate (0.8 m), good for cover and climbing
//   d  bed (build 103)               m  mannequin (build 103)
// Edit freely: keep the outer border as '#'.

// Build 85: the map is just this one copy (about the size of the Playplace);
// it used to be joined into an L of copies plus the Atrium (expand.js).
// Build 103: a new south wing (a mannequin showroom, two bedrooms, a pillar hall, small side rooms,
// a storage room); the gate moved to its far wall.
// Build 87: the top-right quarter of the maze is now a small Atrium (see
// withAtrium below): a 3-floor room with balconies, bridges and stairs.
import { withSunkenAtrium } from './atrium.js';
import { addCreative } from './creative.js';
// Build 101: addCreative adds windows (inside and out), sofa corners, an arcade corner, pillars, plants and skylights.

// Build 129: the atrium is SUNKEN: the maze is level 3, the atrium drops two floors below it,
// and ramps sink through the maze floor down to rooms underneath.
export default addCreative(withSunkenAtrium({
  name: 'Backrooms 1',
  cellSize: 1.65,   // 10% bigger than the first version (1.5)
  wallHeight: 3.3,
  floorHeight: 3.3,
  ledgeHeight: 1.7,
  crateHeight: 0.8,
  rampRooms: 6,
  layout: `
#################################
#..s......#........h#.....#.....#
#.........#....S....#.......s...#
#...s#.......#................P.#
#.s..#.......#.......s...h#.....#
#######s.#########..#############
#....#.....b....#h.#......s#....#
#...b#........s.#..#....s..#....#
#s...#####..#####.s...#........b#
#....#......#...#.....#......b..#
#....#s...P.#......h#####.s######
#....#.......s.....#..#.b......s#
#..###..........#..#..#.........#
#..s.#.#...###..#..#..#....#..P.#
#...........#...#.s#..#....#....#
#...s.......#.b.#..#.s#.P..#....#
####..####..########.......#...h#
#.....#h......#....#....#####..##
#..P.......s..#....#...s.#......#
#......#####..###..#..#.........#
#s.#..#....#..#....#..#.s.......#
#..#..#....#..#....#.#..#########
#..#..#........##......s..#.....#
#.b#..#..........P.#......#...s.#
#..#..#s...#s.#....#..s...#b....#
#..#.##..######...s#.....h#....h#
#..#..b.......#b...####..##.s####
#..#..........#....#......#.....#
########.#######..##.P.....s....#
#........s.........#......#...P.#
#.P........P..s....#............#
#......#.....#.....#.s..........#
###.#######.############.#####.##
#.........#..........#....#.....#
#.m.m.m.m.#..l..l..l.#ds..#d.b..#
#.........#..........#....#.....#
#.m.m.m.m...........s#d...#d....#
#.....s...#..l..h..l.###.####.###
#.m.m.m.m.#..........#..........#
#.........#..l..l..l.#..P.......#
#####.#####..........#....#.###.#
#.........###.....####.s..#..s#.#
#.h...s...#....P........###...#.#
#.........#.s.....#.....#.....#.#
####..b####.......#..b..#..b..#.#
#.s.......#..b..b.#.....h.......#
#....P....#.......#s....#.....s.#
#.........#.....................#
########################G########
`,
}), { windows: 7, outer: 10, sky: 0, lounges: 3, arcades: 3, pillars: 3, plants: 5, low: 3 });
