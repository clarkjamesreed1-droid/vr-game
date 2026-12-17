// St. Ash Hospital: the Extreme Survival map. An abandoned, half-collapsed
// hospital. Step 1 has the first 3 of its 8 floors.
//
// Same characters as the other maps (see backrooms1.js and workshop.js):
//   #  wall          .  floor        P  player spawn     S  monster spawn
//   b  hospital bed  h  counter      ^ v < >  stairs (arrow = way UP)
//   ~  hole in the floor: above a staircase, or a collapsed floor you can drop through
// Extreme Survival only:
//   r  a rock to throw        c  a crowbar to throw (hits harder)
// floors[0] is the ground floor (ER), floors[1] the wards, floors[2] surgery.
export default {
  name: 'St. Ash Hospital',
  style: 'hospital',
  origin: { x: 0, z: 600 },   // built away from everything else
  cellSize: 1.65,
  floorHeight: 3.1,
  wallHeight: 3.1,
  ledgeHeight: 1.1,
  crateHeight: 0.6,
  floors: [`
#########################
#.r....#.......#..b.....#
#..P...#..b.b..#.....r..#
#......#.......#..S.....#
#....b.#...h...#........#
###.######.########.###.#
#...>>>>.........P......#
#.c..........r...<<<<...#
###.#####.######.####.###
#....#.......#.....#....#
#.b..#..r....#..b..#.r..#
#....#...S...#.....#....#
#..P.#.......#..h..#..b.#
#########################
`, `
#########################
#....#....b#.....#..r...#
#.b..#.....#..b..#......#
#..r.#..S..#.....#..b...#
#....#.....#..c..#......#
##.#####.######.#####.###
#...~~~~.........<<<<...#
#........>>>>....~~~~...#
###.####.#######.#####.##
#.....#..~~..#......#...#
#.r...#..~~..#..b...#.r.#
#..b..#......#...S..#...#
#.....#...r..#......#..b#
#########################
`, `
#########################
#..r..#.......#...b...c.#
#.....#..hhh..#.........#
#..b..#...S...#..r......#
#.....#.......#......b..#
###.######.###########.##
#................~~~~...#
#........~~~~.......r...#
##.####.#####.####.###.##
#...#.....#.....#...#...#
#.r.#..b..#..S..#.c.#.b.#
#...#.....#.....#...#...#
#.b.#..r..#.....#...#..r#
#########################
`],
};
