// The Haunted School (build 148): a Be the Monster map. An old school at night:
// two long hallways lined with lockers cross in the middle. North of the main
// hallway: two classrooms (rows of desks, a chalkboard), a library (tall
// bookshelves) and a science lab (lab benches). South: the cafeteria (long
// tables) on the left and the gym (bleachers) on the right. The front doors
// (the escape gate) are at the south end of the middle hallway.
// Survivors start where the hallways cross; the monster starts at the far end
// of the gym.
//
// Same characters as the other maps (see backrooms1.js), plus:
//   ,  hallway floor (lockers go on the walls beside it)
//   D  a school desk with its chair (low cover; the AI walks round it)
// `rooms` (below) tells the decorations what each room is.
//
// Build 159: the school is much bigger. The main hallway carries on east into a new wing (a MUSIC
// room and an ART room to the north, a big AUDITORIUM with a stage to the south), and the middle
// hallway carries on south past the old front doors into a new wing: the BATHROOMS and the NURSE'S
// office on the west, the PRINCIPAL'S office and the TEACHERS' LOUNGE on the east, and past those
// a COMPUTER LAB and the JANITOR'S CLOSET. The front doors moved to the new south end.

export const W = 61, H = 47;

export function schoolLayout() {
  const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.')));
  const set = (x, y, ch) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y][x] = ch; };
  const hLine = (y, x0, x1, doors = []) => { for (let x = x0; x <= x1; x++) if (!doors.includes(x)) set(x, y, '#'); };
  const vLine = (x, y0, y1, doors = []) => { for (let y = y0; y <= y1; y++) if (!doors.includes(y)) set(x, y, '#'); };
  // Hallway walls (the hallways are 3 cells wide: y 15-17 and x 19-21).
  hLine(14, 1, 18, [4, 14]); hLine(14, 22, 39, [26, 36]);        // north side: a door into each room
  hLine(18, 1, 18, [5, 13]); hLine(18, 22, 39, [27, 35]);        // south side: 2 doors each into the cafeteria and the gym
  vLine(18, 1, 13, [7]); vLine(22, 1, 13, [7]);                  // side doors from the middle hallway into the rooms
  vLine(18, 19, 31, [24]); vLine(22, 19, 31, [24]);
  // North rooms: two classrooms on the left, the library and the lab on the right (a door between each pair).
  vLine(9, 1, 13, [10]); vLine(31, 1, 13, [4]);
  // ---- Build 159: the new wings. The old outside walls are inside walls now (with a few doors for loops).
  vLine(40, 1, 13, [8]); vLine(40, 19, 31, [24]); hLine(32, 1, 39, [7, 26]); hLine(32, 41, 59, [48]);
  // East wing: music + art north of the hallway, the auditorium south of it.
  hLine(14, 41, 59, [45, 55]); hLine(18, 41, 59, [44, 52]); vLine(50, 1, 13, [6]);
  // South wing: off the middle hallway.
  vLine(18, 33, 45, [36, 42]); vLine(22, 33, 45, [36, 42]);
  vLine(9, 33, 45, [39]); vLine(31, 33, 45, [39]); vLine(40, 33, 45, [41]); vLine(54, 33, 45, [38]);
  // Hallways.
  for (let x = 1; x < W - 1; x++) for (let y = 15; y <= 17; y++) g[y][x] = ',';
  for (let y = 1; y < H - 1; y++) for (let x = 19; x <= 21; x++) g[y][x] = ',';
  // Classrooms: rows of desks facing the chalkboard on the north wall, the teacher's desk at the front.
  for (const x0 of [1, 10]) {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) set(x0 + 2 + c * 2, 5 + r * 2, 'D');
    set(x0 + 4, 2, 'b');
  }
  // Library: tall shelves (climb them: a scroll on top) in rows.
  for (const y of [3, 7, 11]) for (const x of [24, 25, 27, 28]) set(x, y, 'h');
  set(29, 5, 'b'); set(23, 9, 'b');
  // Science lab: long benches.
  for (const y of [4, 8, 11]) for (let x = 33; x <= 37; x++) if (x !== 35) set(x, y, 'b');
  // Cafeteria: long tables.
  for (const y of [21, 25, 29]) { for (let x = 3; x <= 7; x++) set(x, y, 'b'); for (let x = 11; x <= 15; x++) set(x, y, 'b'); }
  // Gym: bleachers along the south wall (climb up), a stack of mats.
  for (let x = 24; x <= 38; x++) if (x % 5 !== 1) set(x, 31, 'h');
  set(31, 23, 'b'); set(32, 23, 'b');
  // ---- Build 159: furniture in the new rooms.
  // Music room: tiered risers (low platforms) and the piano.
  for (const y of [6, 9, 12]) for (let x = 42; x <= 48; x++) if (x !== 45) set(x, y, 'b');
  set(46, 2, 'b'); set(47, 2, 'b');
  // Art room: big work tables, shelves of paint on the back wall.
  for (const y of [5, 9]) for (const x of [52, 53, 56, 57]) set(x, y, 'b');
  for (const x of [52, 53, 54, 56, 57, 58]) set(x, 12, 'h');
  // Auditorium: rows of seats (with a middle aisle) facing the stage at the east end.
  for (let y = 21; y <= 29; y += 2) for (let x = 42; x <= 52; x++) if (x !== 47) set(x, y, 'b');
  for (let y = 20; y <= 30; y++) for (let x = 56; x <= 59; x++) set(x, y, 'b');
  // Bathrooms: a row of stalls (tall partitions) and sinks.
  for (const x of [2, 4, 6, 8]) for (const y of [34, 35, 36]) set(x, y, 'h');
  for (let x = 2; x <= 7; x++) set(x, 44, 'b');
  // Nurse's office: beds.
  for (const [x, y] of [[11, 35], [12, 35], [15, 35], [16, 35], [11, 43], [12, 43], [15, 43], [16, 43]]) set(x, y, 'b');
  set(13, 39, 'h');
  // Principal's office: a big desk, bookcases behind it.
  for (let x = 25; x <= 28; x++) set(x, 38, 'b');
  for (const x of [24, 25, 28, 29]) set(x, 34, 'h');
  // Teachers' lounge: a couch, a table, the fridge.
  for (let x = 33; x <= 36; x++) set(x, 44, 'b');
  set(35, 39, 'b'); set(36, 39, 'b'); set(38, 34, 'h');
  // Computer lab: rows of desks (computers on them).
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) set(43 + c * 3, 36 + r * 2 + (r > 1 ? 1 : 0), 'D');
  // Janitor's closet: shelves.
  for (const y of [35, 36, 39, 40, 43, 44]) { set(56, y, 'h'); set(58, y, 'h'); }
  // Survivors where the hallways cross; the monster at the far end of the gym.
  for (const [x, y] of [[19, 15], [21, 15], [19, 17], [21, 17], [20, 16], [17, 16], [23, 16], [20, 13], [20, 19], [16, 15]]) g[y][x] = 'P';
  g[20][38] = 'S';
  // The front doors: the south end of the middle hallway.
  g[H - 1][20] = 'G';   // (build 159: the new south end)
  // Scroll spots all over (in rooms, in corners, behind things).
  const scrolls = [[2, 2], [8, 12], [11, 2], [17, 12], [2, 16], [38, 16], [29, 2], [23, 12], [33, 2], [38, 12], [36, 6],
    [2, 20], [17, 30], [9, 23], [13, 27], [24, 20], [38, 28], [28, 26], [35, 20], [20, 2], [20, 30], [12, 16], [28, 16], [5, 7], [14, 9],
    [44, 2], [49, 12], [52, 2], [58, 7], [45, 16], [58, 16], [42, 20], [54, 30], [47, 25], [3, 38], [7, 42], [10, 34], [17, 44],
    [23, 44], [30, 35], [33, 34], [39, 43], [42, 34], [53, 44], [57, 38], [57, 45], [20, 40]];
  for (const [x, y] of scrolls) if (g[y][x] === '.' || g[y][x] === ',') g[y][x] = 's';
  return g.map((r) => r.join('')).join('\n');
}

// What each room is (cell bounds, inclusive), for the decorations.
export const ROOMS = [
  { kind: 'class', x0: 1, y0: 1, x1: 8, y1: 13, board: "DON'T LOOK BACK" },
  { kind: 'class', x0: 10, y0: 1, x1: 17, y1: 13, board: 'STAY QUIET\nIT HEARS YOU' },
  { kind: 'library', x0: 23, y0: 1, x1: 30, y1: 13 },
  { kind: 'lab', x0: 32, y0: 1, x1: 39, y1: 13, board: 'H2O + ??? = RUN' },
  { kind: 'cafe', x0: 1, y0: 19, x1: 17, y1: 31 },
  { kind: 'gym', x0: 23, y0: 19, x1: 39, y1: 31 },
  // Build 159: the new rooms.
  { kind: 'music', x0: 41, y0: 1, x1: 49, y1: 13, board: 'DO RE MI\nDON\'T SCREAM' },
  { kind: 'art', x0: 51, y0: 1, x1: 59, y1: 13, board: 'DRAW WHAT\nYOU SAW' },
  { kind: 'stage', x0: 41, y0: 19, x1: 59, y1: 31 },
  { kind: 'bath', x0: 1, y0: 33, x1: 8, y1: 45 },
  { kind: 'nurse', x0: 10, y0: 33, x1: 17, y1: 45 },
  { kind: 'office', x0: 23, y0: 33, x1: 30, y1: 45 },
  { kind: 'lounge', x0: 32, y0: 33, x1: 39, y1: 45 },
  { kind: 'computer', x0: 41, y0: 33, x1: 53, y1: 45, board: 'SYSTEM ERROR\nIT IS INSIDE' },
  { kind: 'janitor', x0: 55, y0: 33, x1: 59, y1: 45 },
];

export default {
  name: 'The Haunted School',
  style: 'hschool',
  origin: { x: -1800, z: -1800 },   // built away from everything else
  cellSize: 2.0,
  wallHeight: 3.6,
  ledgeHeight: 1.9,                // bookshelves and the top of the bleachers
  crateHeight: 0.8,                // tables, benches, the teacher's desk
  rooms: ROOMS,
  layout: schoolLayout(),
};
