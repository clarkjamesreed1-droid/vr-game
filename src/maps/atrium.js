// The Atrium: one giant room, three floors tall, for the empty corner of
// the 3x Backrooms (see expand.js).
//
//   - A wide hallway leads in from the maze at ground level.
//   - The two upper floors are not real floors: just narrow balconies
//     around the walls and catwalk bridges over a huge drop.
//   - The other way out: a door off the first balcony leads to a staircase
//     that goes down and out into a different part of the maze.
//
// Extra characters used here:
//   %  sealed ceiling: the floor above the maze (nothing up there)
//   @  outside the building
//   ~  open drop (no floor on this level)
//   ^ v < >  stairs up to the next floor (can be on any floor but the top)
//
// n: size of the corner (cells). openLeft(i) / openTop(i): is the maze cell
// just past the corner's left / top border at position i walkable?
// Returns three floors, each an array of strings.
export function atrium(n, openLeft, openTop) {
  const L = [0, 1, 2].map(() => Array.from({ length: n }, () => Array(n).fill('@')));
  const set = (l, x, y, c) => { if (x >= 0 && y >= 0 && x < n && y < n) L[l][y][x] = c; };

  // The room: walls on x/y = A and B, inside A+1 .. B-1.
  const A = 10, B = n - 2;
  for (let y = A; y <= B; y++) for (let x = A; x <= B; x++) {
    const wall = x === A || x === B || y === A || y === B;
    const inside = (k) => k > A && k < B;
    set(0, x, y, wall ? '#' : '.');
    // First balcony: 2 cells wide around the walls, plus a bridge across.
    const ring1 = x <= A + 2 || x >= B - 2 || y <= A + 2 || y >= B - 2;
    const bridge1 = y === Math.floor((A + B) / 2) && inside(x);
    set(1, x, y, wall ? '#' : ring1 || bridge1 ? '.' : '~');
    // Second balcony: 1 cell wide, plus a bridge the other way.
    const ring2 = x === A + 1 || x === B - 1 || y === A + 1 || y === B - 1;
    const bridge2 = x === Math.floor((A + B) / 2) && inside(y);
    set(2, x, y, wall ? '#' : ring2 || bridge2 ? '.' : '~');
  }

  // Four huge pillars from floor to roof.
  const q1 = A + 6, q2 = B - 6;
  for (const [px, py] of [[q1, q1], [q2, q1], [q1, q2], [q2, q2]]) for (let l = 0; l < 3; l++) set(l, px, py, '#');

  // Stairs ground -> first balcony along the bottom wall (going right).
  for (let x = A + 3; x <= A + 6; x++) { set(0, x, B - 1, '>'); set(1, x, B - 1, '~'); set(2, x, B - 1, '.'); }
  set(1, A + 7, B - 1, '.');
  // Stairs first -> second balcony along the right wall (going up, -y).
  const sy = Math.floor((A + B) / 2) + 2;
  for (let y = sy; y < sy + 4; y++) { set(1, B - 1, y, '^'); set(2, B - 1, y, '~'); }
  set(2, B - 1, sy - 1, '.');
  set(1, B - 1, sy - 2, '.'); // keep the bridge end clear

  // Ground: crates to hide behind, a few high ledges and scroll spots.
  for (const [x, y, c] of [
    [A + 4, A + 4, 'b'], [A + 5, A + 4, 'b'], [B - 4, A + 5, 'b'], [A + 9, B - 5, 'b'],
    [B - 5, B - 4, 'b'], [A + 3, A + 12, 'b'], [B - 8, A + 9, 'b'],
    [A + 8, A + 3, 'h'], [B - 3, B - 8, 'h'],
    [A + 10, A + 10, 's'], [B - 3, A + 3, 's'], [A + 3, B - 4, 's'],
  ]) set(0, x, y, c);
  // Balconies: scrolls and ledges way up high.
  for (const [l, x, y, c] of [
    [1, A + 1, A + 1, 's'], [1, B - 2, A + 1, 'h'], [1, Math.floor((A + B) / 2), Math.floor((A + B) / 2), 's'],
    [1, A + 1, B - 5, 's'], [2, B - 1, A + 1, 's'], [2, A + 1, B - 1, 's'],
    [2, Math.floor((A + B) / 2), A + 4, 's'],
  ]) set(l, x, y, c);

  // Main hallway (2 wide) from the maze on the left into the room, ground floor.
  const pick = (open, lo, hi, want, wide) => {
    let best = -1;
    for (let i = lo; i <= hi; i++) {
      if (open(i) && (!wide || open(i + 1)) && (best < 0 || Math.abs(i - want) < Math.abs(best - want))) best = i;
    }
    return best;
  };
  let r = pick(openLeft, A + 2, B - 6, A + 7, true);
  const wide = r >= 0;
  if (!wide) r = pick(openLeft, A + 2, B - 6, A + 7, false);
  if (r < 0) throw new Error('atrium: no place for the hallway');
  const rows = wide ? [r, r + 1] : [r];
  for (let x = 0; x <= A; x++) {
    set(0, x, rows[0] - 1, '#');
    set(0, x, rows[rows.length - 1] + 1, '#');
    for (const y of rows) set(0, x, y, '.');
    // Above the hallway: a sealed ceiling (the room's own wall stays a wall).
    if (x < A) for (let y = rows[0] - 1; y <= rows[rows.length - 1] + 1; y++) { set(1, x, y, '%'); set(2, x, y, '@'); }
  }
  set(0, 4, rows[0], 's'); // a scroll in the hallway

  // The other way out: from the first balcony through a door in the top
  // wall, down a staircase, out into the maze above.
  const c = pick(openTop, A + 3, B - 4, B - 6, false);
  if (c < 0) throw new Error('atrium: no place for the back exit');
  for (let y = 0; y <= A; y++) {
    set(0, c - 1, y, '#'); set(0, c + 1, y, '#');
    set(1, c - 1, y, '#'); set(1, c + 1, y, '#');
    if (y < A) for (const x of [c - 1, c, c + 1]) set(2, x, y, '%');
  }
  // Ground: walk in from the maze, then 4 stairs going up toward the room.
  for (let y = 0; y <= 3; y++) { set(0, c, y, '.'); set(1, c, y, '%'); }
  for (let y = 4; y <= 7; y++) { set(0, c, y, 'v'); set(1, c, y, '~'); }
  for (let y = 8; y <= A; y++) set(0, c, y, '#');
  // First floor: landing, then the door onto the balcony.
  for (let y = 8; y <= A; y++) set(1, c, y, '.');
  set(1, c, 3, '#');
  for (let y = 0; y <= 2; y++) for (const x of [c - 1, c + 1]) set(1, x, y, '%');

  return L.map((lv) => lv.map((row) => row.join('')));
}

// Build 87: a small Atrium INSIDE a one-copy map. It replaces the cells from
// (x0, y0) to (x1, y1) (the room's walls; one edge may be the outer wall) and
// adds two upper floors: balconies and bridges in the room, a sealed ceiling
// ('%') over the rest of the ground floor and nothing ('@') above that.
// Doorways are punched through the room's walls wherever the maze outside is open.
export function smallAtrium(rows, { x0, y0, x1, y1 }) {
  const H = rows.length, W = rows[0].length;
  const L = [rows.map((r) => [...r]), rows.map((r) => [...r].fill('%')), rows.map((r) => [...r].fill('@'))];
  const set = (l, x, y, c) => { L[l][y][x] = c; };
  const mx = Math.floor((x0 + x1) / 2), my = Math.floor((y0 + y1) / 2);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const wall = x === x0 || x === x1 || y === y0 || y === y1;
    const ring1 = x <= x0 + 2 || x >= x1 - 2 || y <= y0 + 2 || y >= y1 - 2;
    const ring2 = x === x0 + 1 || x === x1 - 1 || y === y0 + 1 || y === y1 - 1;
    set(0, x, y, wall ? '#' : '.');
    set(1, x, y, wall ? '#' : ring1 || y === my ? '.' : '~');     // wide balcony + bridge across
    set(2, x, y, wall ? '#' : ring2 || x === mx ? '.' : '~');     // narrow balcony + bridge the other way
  }
  // Four pillars, floor to roof.
  for (const [px, py] of [[x0 + 4, y0 + 4], [x1 - 4, y0 + 4], [x0 + 4, y1 - 4], [x1 - 4, y1 - 4]]) for (let l = 0; l < 3; l++) set(l, px, py, '#');
  // Stairs: ground -> first balcony along the bottom wall (going right),
  // first -> second balcony along the right wall (going up).
  for (let x = x0 + 3; x <= x0 + 6; x++) { set(0, x, y1 - 1, '>'); set(1, x, y1 - 1, '~'); }
  set(1, x0 + 7, y1 - 1, '.');
  const sy = my + 2;
  for (let y = sy; y < sy + 4; y++) { set(1, x1 - 1, y, '^'); set(2, x1 - 1, y, '~'); }
  set(2, x1 - 1, sy - 1, '.');
  // Things on the ground and up on the balconies.
  for (const [l, x, y, c] of [
    [0, x0 + 6, y0 + 6, 'b'], [0, x1 - 6, my + 2, 'b'], [0, mx, y0 + 3, 'h'], [0, x1 - 3, y1 - 4, 'h'],
    [0, mx + 1, my, 's'], [0, x0 + 2, y1 - 3, 's'],
    [1, x0 + 1, y0 + 1, 's'], [1, mx, my, 's'], [1, x1 - 2, y0 + 1, 's'],
    [2, x0 + 1, y1 - 1, 's'], [2, mx, y0 + 3, 's'],
  ]) if (L[l][y][x] === '.') set(l, x, y, c);
  // Doorways into the maze (ground floor), a few cells apart, not into the stairs.
  const open = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && '.sP'.includes(L[0][y][x]);
  const sides = [];
  if (x0 > 0) sides.push([...Array(y1 - y0 - 1)].map((_, i) => [x0, y0 + 1 + i, x0 - 1, y0 + 1 + i]));
  if (x1 < W - 1) sides.push([...Array(y1 - y0 - 1)].map((_, i) => [x1, y0 + 1 + i, x1 + 1, y0 + 1 + i]));
  if (y0 > 0) sides.push([...Array(x1 - x0 - 1)].map((_, i) => [x0 + 1 + i, y0, x0 + 1 + i, y0 - 1]));
  if (y1 < H - 1) sides.push([...Array(x1 - x0 - 1)].map((_, i) => [x0 + 1 + i, y1, x0 + 1 + i, y1 + 1]));
  for (const side of sides) {
    let last = -99, made = 0;
    side.forEach(([wx, wy, ox, oy], i) => {
      const inner = [wx + Math.sign(wx - ox), wy + Math.sign(wy - oy)];
      if (i - last >= 4 && open(ox, oy) && L[0][inner[1]][inner[0]] === '.') { set(0, wx, wy, '.'); last = i; made++; }
    });
    if (!made) throw new Error('smallAtrium: no doorway possible on a side');
  }
  return L.map((lv) => '\n' + lv.map((r) => r.join('')).join('\n') + '\n');
}

// def.layout + def.atrium {x0, y0, x1, y1} -> a 3-floor def.
export function withAtrium(def) {
  const { layout, atrium: box, ...rest } = def;
  const rows = layout.trim().split('\n').map((r) => r.trimEnd());
  return { ...rest, floors: smallAtrium(rows, box || { x0: 18, y0: 0, x1: 32, y1: 16 }) };
}
