// Makes a map 3x bigger: three copies of its layout joined in an L shape
//
//      +------+------+
//      |  A   |  B   |     A = flipped top-to-bottom
//      +------+------+     B = turned around (flipped both ways)
//      |  C   |@@@@@@|     C = the original (keeps the escape gate)
//      +------+------+     @ = nothing (outside the building)
//
// Neighbouring copies share their border wall, with doorways punched through
// it. Only one monster spawn (in B, far from the gate) and one gate (in C)
// are kept. Works on single maps (layout) and multi-floor maps (floors).
// skipA: leave copy A out (that quarter is outside the building; B and C
// stay joined through the corner room).
const SWAP_X = { '<': '>', '>': '<' };
const SWAP_Y = { '^': 'v', v: '^' };

const parse = (t) => t.trim().split('\n').map((r) => r.trimEnd());
const flipX = (rows) => rows.map((r) => [...r].reverse().map((c) => SWAP_X[c] || c).join(''));
const flipY = (rows) => [...rows].reverse().map((r) => [...r].map((c) => SWAP_Y[c] || c).join(''));

const OPEN = (c) => c !== undefined && !'#@hbT~<>^vG'.includes(c);

// floorsText: array of layout strings (one per floor) -> array of bigger ones.
// corner (optional): fn(size, openLeft, openTop) -> floors (arrays of strings)
// that fill the empty corner (e.g. the Atrium). If it has more floors than
// the map, the maze gets a sealed ceiling ('%') on the floor above it.
export function expandLayouts(floorsText, corner, skipA = false) {
  const levels = floorsText.map(parse);
  const tw = levels[0][0].length, th = levels[0].length;
  const W = tw * 2 - 1, H = th * 2 - 1; // copies share their border walls
  // Doorways are chosen on the ground floor and reused upstairs where possible.
  const out = levels.map((rows) => {
    const tiles = [
      { rows: flipY(rows), x: 0, y: 0, keepS: false, keepG: false },
      { rows: flipX(flipY(rows)), x: tw - 1, y: 0, keepS: true, keepG: false },
      { rows, x: 0, y: th - 1, keepS: false, keepG: true },
    ].filter((t) => !(skipA && t.x === 0 && t.y === 0));
    const g = Array.from({ length: H }, () => Array(W).fill('@'));
    for (const t of tiles) {
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
        let c = t.rows[y][x];
        if (c === 'S' && !t.keepS) c = '.';
        if (c === 'G' && !t.keepG) c = '#';
        const cur = g[t.y + y][t.x + x];
        if (cur === '@' || c === '#') g[t.y + y][t.x + x] = c; // shared walls stay walls
      }
    }
    return g;
  });
  // Punch doorways through the two shared walls on every floor.
  const seams = [
    { fixed: tw - 1, from: 1, to: th - 2, vertical: true },  // A | B
    { fixed: th - 1, from: 1, to: tw - 2, vertical: false }, // A / C
  ];
  if (!skipA) out.forEach((g) => {
    for (const s of seams) {
      let last = -99, made = 0;
      for (let i = s.from; i <= s.to; i++) {
        const [x, y] = s.vertical ? [s.fixed, i] : [i, s.fixed];
        const a = s.vertical ? g[y][x - 1] : g[y - 1][x];
        const b = s.vertical ? g[y][x + 1] : g[y + 1][x];
        if (OPEN(a) && OPEN(b) && i - last >= 5) {
          g[y][x] = '.';
          last = i;
          made++;
        }
      }
      if (!made) throw new Error('expandLayouts: no doorway possible on a seam');
    }
  });
  if (corner) {
    const cf = corner(tw, (i) => OPEN(out[0][th - 1 + i]?.[tw - 2]), (i) => OPEN(out[0][th - 2]?.[tw - 1 + i]));
    const m = out.length;
    for (let l = m; l < cf.length; l++) {
      out.push(out[0].map((row) => row.map((c) => (c === '@' || l > m ? '@' : '%'))));
    }
    cf.forEach((rows, l) => {
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
        if (rows[y][x] !== '@') out[l][th - 1 + y][tw - 1 + x] = rows[y][x];
      }
    });
  }
  return out.map((g) => '\n' + g.map((r) => r.join('')).join('\n') + '\n');
}

// Returns a copy of a map definition that is 3x bigger.
// def.corner: optional corner builder (see expandLayouts).
export function expandMap(def) {
  const floors = expandLayouts(def.floors || [def.layout], def.corner, def.skipA);
  if (floors.length === 1) return { ...def, layout: floors[0] };
  const { layout, ...rest } = def;
  return { ...rest, floors, floorHeight: def.floorHeight || def.wallHeight };
}
