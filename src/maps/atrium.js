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

// Build 129: the SUNKEN atrium. The maze is the TOP floor (level 3): you walk in onto a
// narrow balcony and look DOWN into a pit two floors deep, with a wide balcony and a
// bridge one floor down and the pit floor at the bottom. Floors 0 and 1 are '@' (solid
// ground) everywhere else, except the rooms ramps lead down to (addRampRooms).
// Returns { floors, base: 2 } (base: the main floor's index; map.js puts it at y 0).
export function sunkenAtrium(rows, { x0, y0, x1, y1 }) {
  const H = rows.length, W = rows[0].length;
  const L = [rows.map((r) => [...r].fill('@')), rows.map((r) => [...r].fill('@')), rows.map((r) => [...r])];
  const set = (l, x, y, c) => { L[l][y][x] = c; };
  const mx = Math.floor((x0 + x1) / 2), my = Math.floor((y0 + y1) / 2);
  // Build 130: ONE huge room, three floors tall. No half-floors: just a narrow walkway round
  // the top (where you come in from the maze), four giant pillars, and one long ramp down
  // the right-hand wall with a small landing halfway.
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const wall = x === x0 || x === x1 || y === y0 || y === y1;
    const ledge = x === x0 + 1 || x === x1 - 1 || y === y0 + 1 || y === y1 - 1;
    set(0, x, y, wall ? '#' : '.');                 // the floor of the huge room
    set(1, x, y, wall ? '#' : '~');                 // open air
    set(2, x, y, wall ? '#' : ledge ? '.' : '~');   // the walkway round the top (maze level)
  }
  for (const [px, py] of [[x0 + 4, y0 + 4], [x1 - 4, y0 + 4], [x0 + 4, y1 - 4], [x1 - 4, y1 - 4]]) for (let l = 0; l < 3; l++) set(l, px, py, '#');
  // The ramp (def.rampStairs), down the right wall from the top walkway: top half, landing, bottom half.
  const rx = x1 - 1, land = Math.floor((y0 + y1) / 2) + 1;
  for (let y = y0 + 2; y < land; y++) { set(1, rx, y, '^'); set(2, rx, y, '~'); set(0, rx, y, '#'); }
  set(1, rx, land, '.'); set(2, rx, land, '~'); set(0, rx, land, '#');   // build 132: solid under the top half and the landing (no floating ramp)
  for (let y = land + 1; y <= y1 - 2; y++) { set(0, rx, y, '^'); set(2, rx, y, '~'); }   // (floor at its foot: the AI walks on at the end)
  // On the floor: crate piles and high ledges to hide behind and climb, scrolls; one up top.
  for (const [l, x, y, c] of [
    [0, x0 + 6, y0 + 6, 'b'], [0, x0 + 7, y0 + 6, 'b'], [0, x1 - 6, my + 2, 'b'], [0, mx - 2, y1 - 3, 'b'],
    [0, mx, y0 + 3, 'h'], [0, x1 - 3, y1 - 4, 'h'], [0, x0 + 2, my, 'h'],
    [0, mx + 1, my, 's'], [0, x0 + 2, y1 - 3, 's'], [0, x1 - 3, y0 + 2, 's'], [0, mx - 3, my - 3, 's'],
    [1, rx, land, 's'], [2, x0 + 1, y1 - 1, 's'],
  ]) if (L[l][y][x] === '.') set(l, x, y, c);
  // Doorways from the maze onto the top balcony.
  const open = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && '.sP'.includes(L[2][y][x]);
  const sides = [];
  if (x0 > 0) sides.push([...Array(y1 - y0 - 1)].map((_, i) => [x0, y0 + 1 + i, x0 - 1, y0 + 1 + i]));
  if (x1 < W - 1) sides.push([...Array(y1 - y0 - 1)].map((_, i) => [x1, y0 + 1 + i, x1 + 1, y0 + 1 + i]));
  if (y0 > 0) sides.push([...Array(x1 - x0 - 1)].map((_, i) => [x0 + 1 + i, y0, x0 + 1 + i, y0 - 1]));
  if (y1 < H - 1) sides.push([...Array(x1 - x0 - 1)].map((_, i) => [x0 + 1 + i, y1, x0 + 1 + i, y1 + 1]));
  let total = 0;
  for (const side of sides) {
    let last = -99, made = 0;
    side.forEach(([wx, wy, ox, oy], i) => {
      const inner = [wx + Math.sign(wx - ox), wy + Math.sign(wy - oy)];
      if (i - last >= 4 && open(ox, oy) && L[2][inner[1]][inner[0]] === '.') { set(2, wx, wy, '.'); last = i; made++; }
    });
    total += made;
  }
  if (!total) throw new Error('sunkenAtrium: no doorway possible');
  return L;
}

// Build 129: RAMP ROOMS. A ramp sinks through the maze floor (a 1-wide slot with walls each
// side) and leads down to a room under the maze, one floor down. L: levels as arrays of
// chars, base: the maze's level. Only where nothing in the maze gets cut off.
const RAMP_LEN = 5, ROOM = { len: 5, half: 2 };
const UP = { '0,-1': '^', '0,1': 'v', '-1,0': '<', '1,0': '>' };
export function addRampRooms(L, base, want, seed = 'ramps') {
  let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const M = L[base], U = L[base - 1], H = M.length, W = M[0].length;
  const at = (G, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? undefined : G[y][x]);
  const walkM = (c) => c !== undefined && !'#@%~wWbhGlopak=dmT1234RU'.includes(c);
  const reach = () => {
    let st = null; for (let y = 0; y < H && !st; y++) for (let x = 0; x < W; x++) if (M[y][x] === 'P') { st = [x, y]; break; }
    const seen = new Set([st.join()]), q = [st];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!seen.has(k) && walkM(at(M, x + dx, y + dy))) { seen.add(k); q.push([x + dx, y + dy]); } } }
    return seen;
  };
  const made = [];
  const spots = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) spots.push([x, y, d]);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  for (const [ex, ey, [dx, dy]] of spots) {
    if (made.length >= want) break;
    if (!'.sP'.includes(M[ey][ex]) || made.some(([a, b]) => Math.abs(a - ex) + Math.abs(b - ey) < 9)) continue;
    const px = -dy, py = dx;   // sideways
    const P = (i, o) => [ex + dx * i + px * o, ey + dy * i + py * o];
    let ok = true;
    const mSet = [], uSet = [];
    // The slot: run cells 1..RAMP_LEN, walls beside them and one past the end (on the maze level).
    for (let i = 1; i <= RAMP_LEN + 1 && ok; i++) for (let o = -1; o <= 1 && ok; o++) {
      const [x, y] = P(i, o), m = at(M, x, y), u = at(U, x, y);
      if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1 || u !== '@') { ok = false; break; }
      const run = o === 0 && i <= RAMP_LEN;
      if (run) { if (m !== '.') ok = false; else { mSet.push([x, y, '~']); uSet.push([x, y, UP[`${-dx},${-dy}`]]); } }
      else { if (m !== '#' && m !== '.') ok = false; else { mSet.push([x, y, m === '#' ? '#' : '=']); uSet.push([x, y, '#']); } }   // (build 132: a rail round the slot, not a wall: the halls stay open)
    }
    // The room: past the end of the ramp, one floor down.
    for (let i = RAMP_LEN; i <= RAMP_LEN + ROOM.len + 1 && ok; i++) for (let o = -ROOM.half - 1; o <= ROOM.half + 1 && ok; o++) {
      const [x, y] = P(i, o);
      if (x < 0 || y < 0 || x >= W || y >= H) { ok = false; break; }
      if (i === RAMP_LEN && Math.abs(o) <= 1) continue;   // the ramp's own cells
      const wall = i === RAMP_LEN || i === RAMP_LEN + ROOM.len + 1 || Math.abs(o) === ROOM.half + 1;
      if (at(U, x, y) !== '@' || at(M, x, y) === '~' || (!wall && (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1))) { ok = false; break; }
      uSet.push([x, y, wall ? '#' : '.']);
    }
    if (!ok) continue;
    const before = reach(), old = mSet.map(([x, y]) => M[y][x]), oldU = uSet.map(([x, y]) => U[y][x]);
    for (const [x, y, c] of mSet) M[y][x] = c;
    const after = reach();
    const lost = [...before].some((k) => !after.has(k) && !mSet.some(([x, y]) => `${x},${y}` === k));
    if (lost || !after.has(`${ex},${ey}`)) { mSet.forEach(([x, y], i) => { M[y][x] = old[i]; }); continue; }
    for (const [x, y, c] of uSet) U[y][x] = c;
    // Things in the room: scrolls, a crate to hide behind, a high ledge.
    const room = (i, o) => P(RAMP_LEN + i, o);
    for (const [i, o, c] of [[ROOM.len, 0, 's'], [2, -ROOM.half, 'b'], [ROOM.len, ROOM.half, 'h'], [3, ROOM.half, 's'], [1, -ROOM.half, 's']]) { const [x, y] = room(i, o); if (U[y][x] === '.') U[y][x] = c; }
    made.push([ex, ey, dx, dy]);
    void oldU;
  }
  return made;
}

// def.layout + def.atrium {x0, y0, x1, y1} + def.sunken + def.rampRooms -> the 3-floor sunken version.
export function withSunkenAtrium(def) {
  const { layout, atrium: box, rampRooms = 0, ...rest } = def;
  const rows = layout.trim().split('\n').map((r) => r.trimEnd());
  const L = sunkenAtrium(rows, box || { x0: 18, y0: 0, x1: 32, y1: 16 });
  const ramps = addRampRooms(L, 2, rampRooms, def.name || 'ramps');
  return { ...rest, base: 2, rampStairs: true, rampRooms: ramps, floors: L.map((lv) => '\n' + lv.map((r) => r.join('')).join('\n') + '\n') };
}

// Build 131: an ATRIUM WING for any map. A huge sunken room is built onto one outside wall
// of the map (not the gate's), joined to it by doorways: a walkway round the top at floor
// level, a pit one or two floors deep (one if the map's floors are already tall), giant
// pillars, a long ramp down the far wall, and things to find at the bottom. Floors above
// the main one (if any) stay open over it, so the room goes right up to the roof.
// The map's own cells keep their place in the world: def.pad says where they are in the
// bigger grid (map.js and the AI use it, and the map's decorations only see that part).
const STAIR_CH = { '0,-1': '^', '0,1': 'v', '-1,0': '<', '1,0': '>' };
const STAIR_DIR = { '^': [0, -1], v: [0, 1], '<': [-1, 0], '>': [1, 0] };
export function withAtriumWing(def, opts = {}) {
  const levels = (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => [...r.trimEnd()]));
  const core = levels[0], h = core.length, w = core[0].length, cs = def.cellSize;
  const FH = def.floorHeight || def.wallHeight;
  const depth = opts.depth ?? (FH > 3.6 ? 1 : 2);          // pit floors under the main one
  const Di = opts.across ?? Math.max(7, Math.min(10, Math.round(19 / cs)));   // interior cells away from the map
  const walkIn = (c) => '.sPrc'.includes(c);
  // The four sides: cells of the outside wall with the map's inside next to them.
  const sideCells = {
    left: [...Array(h)].map((_, y) => [0, y, 1, y]), right: [...Array(h)].map((_, y) => [w - 1, y, w - 2, y]),
    top: [...Array(w)].map((_, x) => [x, 0, x, 1]), bottom: [...Array(w)].map((_, x) => [x, h - 1, x, h - 2]),
  };
  const gateSide = Object.keys(sideCells).filter((k) => sideCells[k].some(([x, y]) => levels.some((G) => G[y][x] === 'G')));
  let best = null;
  for (const side of opts.side ? [opts.side] : Object.keys(sideCells)) {
    if (gateSide.includes(side)) continue;
    const cells = sideCells[side], n = cells.length;
    const Lw = Math.min(opts.along ?? 11, n - 4);
    for (let off = 1; off + Lw + 1 <= n - 2; off++) {
      // Doorway candidates: wall cells along the walkway (not its corners) with the map open inside.
      let k = 0;
      for (let i = off + 2; i <= off + Lw - 1; i++) { const [x, y, ix, iy] = cells[i]; if (core[y][x] === '#' && walkIn(core[iy][ix])) k++; }
      const score = k * 10 - Math.abs(off + Lw / 2 - n / 2);
      if (k && (!best || score > best.score)) best = { side, off, Lw, score };
    }
  }
  if (!best) return def;
  const { side, off, Lw } = best;
  // The wing in its own frame: column 0 is the map's outside wall, rows 0..Lw+1.
  const WW = Di + 2, WH = Lw + 2, nl = levels.length + depth, B = depth;
  const wing = [...Array(nl)].map(() => [...Array(WH)].map(() => Array(WW).fill(null)));
  const put = (l, c, r, ch) => { wing[l][r][c] = ch; };
  for (let r = 0; r < WH; r++) for (let c = 1; c < WW; c++) {
    const wall = c === WW - 1 || r === 0 || r === WH - 1;
    const ring = c === 1 || c === Di || r === 1 || r === Lw;
    for (let l = 0; l < nl; l++) {
      if (wall) { put(l, c, r, '#'); continue; }
      put(l, c, r, l === 0 ? '.' : l < B ? '~' : l === B ? (ring ? '.' : '~') : '~');
    }
  }
  const pillars = Di >= 8 && Lw >= 8 ? [[3, 3], [Di - 2, 3], [3, Lw - 2], [Di - 2, Lw - 2]] : [];
  for (const [c, r] of pillars) for (let l = 0; l < nl; l++) put(l, c, r, '#');
  // The ramp down the far wall (column Di), going down as r grows: canonical '^' (up = -r).
  const rc = Di;
  if (B === 2) {
    const land = Math.floor((Lw + 2) / 2);
    for (let r = 2; r < land; r++) { put(1, rc, r, '^'); put(2, rc, r, '~'); put(0, rc, r, '#'); }
    put(1, rc, land, '.'); put(2, rc, land, '~'); put(0, rc, land, '#');   // solid underneath (build 132)
    for (let r = land + 1; r <= Lw - 1; r++) { put(0, rc, r, '^'); put(2, rc, r, '~'); put(1, rc, r, '~'); }
  } else {
    for (let r = 2; r <= Lw - 1; r++) { put(0, rc, r, '^'); put(1, rc, r, '~'); }
  }
  // Things at the bottom: crates, high ledges, scrolls; a scroll up on the walkway.
  const mid = Math.floor((Lw + 1) / 2), cm = Math.floor((Di + 1) / 2);
  for (const [l, c, r, ch] of [
    [0, cm, mid, 'h'], [0, 2, 2, 'b'], [0, 2, Lw - 1, 'h'], [0, cm - 1, Lw - 2, 'b'], [0, Di - 2, mid - 1, 'b'],
    [0, cm + 1, 2, 's'], [0, 2, mid + 1, 's'], [0, cm, Lw - 1, 's'], [0, Di - 3, Lw - 3, 's'], [B, 1, Lw, 's'],
  ]) if (wing[l][r][c] === '.') put(l, c, r, ch);
  // Place the wing beside the map.
  const grow = Di + 1;
  const W2 = side === 'left' || side === 'right' ? w + grow : w, H2 = side === 'top' || side === 'bottom' ? h + grow : h;
  const cx0 = side === 'left' ? grow : 0, cy0 = side === 'top' ? grow : 0;
  const toG = (c, r) => side === 'right' ? [w - 1 + c, off + r] : side === 'left' ? [grow - c, off + r]
    : side === 'bottom' ? [off + r, h - 1 + c] : [off + r, grow - c];
  const dirMap = ([dc, dr]) => side === 'right' ? [dc, dr] : side === 'left' ? [-dc, dr] : side === 'bottom' ? [dr, dc] : [dr, -dc];
  const out = [...Array(nl)].map((_, l) => {
    const G = [...Array(H2)].map(() => Array(W2).fill('@'));
    const src = levels[l - B];
    if (src) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) G[cy0 + y][cx0 + x] = src[y][x];
    for (let r = 0; r < WH; r++) for (let c = 1; c < WW; c++) {
      let ch = wing[l][r][c]; if (ch == null) continue;
      if (STAIR_DIR[ch]) ch = STAIR_CH[dirMap(STAIR_DIR[ch]).join(',')];
      const [x, y] = toG(c, r); G[y][x] = ch;
    }
    return G;
  });
  // The map's outside wall where the wing joins it: a wall on every floor (pit floors too),
  // with doorways on the main floor onto the walkway.
  for (let r = 0; r < WH; r++) { const [x, y] = toG(0, r); for (let l = 0; l < B; l++) out[l][y][x] = '#'; }
  let last = -99, doors = 0;
  for (let r = 2; r <= Lw - 1; r++) {
    const [x, y] = toG(0, r), [ix, iy] = [x - (toG(1, r)[0] - x), y - (toG(1, r)[1] - y)], [wx, wy] = toG(1, r);
    if (r - last >= 3 && doors < 3 && out[B][y][x] === '#' && walkIn(out[B][iy][ix]) && out[B][wy][wx] === '.') { out[B][y][x] = '.'; last = r; doors++; }
  }
  if (!doors) return def;
  const res = { ...def, base: B, rampStairs: true, pad: { x0: cx0, y0: cy0, w0: w, h0: h }, wing: { side, depth: B, cells: [toG(1, 1), toG(Di, Lw)] } };
  delete res.layout;
  res.floors = out.map((G) => '\n' + G.map((r) => r.join('')).join('\n') + '\n');
  return res;
}
