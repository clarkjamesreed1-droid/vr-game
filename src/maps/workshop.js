// Santa's Workshop: a cosy-turned-creepy toy workshop on TWO floors.
//
// Same characters as Backrooms 1 (see backrooms1.js), plus:
//   T  Christmas tree (blocks the way, climbable)
//   ^ v < >  staircase on the ground floor; the arrow points the way UP.
//            The upper floor must have '~' (a hole) above every stair cell,
//            and open floor just past the top step.
//   ~  hole in the upper floor (stairwell)
// floors[0] is the ground floor, floors[1] the upper floor.
// The layout below is one third of the map: the game joins 3 flipped copies
// of it into an L shape (see expand.js), so the real map is 3x bigger.

// Build 85: just this one copy, with bigger cells (2.2 m), about the size of
// the Playplace (it used to be 3 copies joined by expand.js).
import { withAtriumWing } from './atrium.js';
import { openUp } from './openup.js';
import { addCreative } from './creative.js';
// Build 101: windows out at a snowy night, a cosy sofa corner, pillars, plants, skylights upstairs.
// Build 131: an atrium wing (a huge sunken room) built onto one outside wall, see atrium.js.
// Build 133: opened up like the Backrooms (wider doorways, rails), see openup.js.
export default addCreative(withAtriumWing(openUp({
  name: "Santa's Workshop",
  style: 'workshop',
  origin: { x: 400, z: 0 },   // built away from the other maps
  cellSize: 2.2,
  floorHeight: 3.2,
  wallHeight: 3.2,
  ledgeHeight: 1.1,   // workbenches
  crateHeight: 0.8,   // big presents
  floors: [`
###################
#P....b....#...s..#
#.^...........h...#
#.^..T.###....#...#
#.^...........#.s.#
#.^....s.##...#...#
#............b....#
#..h..###.....###.#
#.......#..S......#
#.s..b..#.....v...#
#.......##....v.T.#
#..T..........v...#
#....s.....P..v.s.#
#.P.....b.........#
#########G#########
`, `
###################
#...P....#....s...#
#.~.....h#........#
#.~..........b....#
#.~...s...###.....#
#.~.......#...h...#
#...b.....#.......#
#.....##......s...#
#.s...#...........#
#.........b...~...#
#....T........~...#
#..#####......~.s.#
#....s........~...#
#.P.......h.......#
###################
`],
}, { passes: 1 })), { windows: 4, outer: 12, sky: 3, lounges: 2, arcades: 0, pillars: 2, plants: 3, low: 1 });
