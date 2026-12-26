// HUSH: OPEN UP (build 133). Makes a map feel more like the open Backrooms: every doorway in a
// thin wall gets wider (the wall cells beside it go), and the middle of each long thin wall
// becomes a half-height wall with a rail ('='), so you can see across rooms. Runs on the
// main floor, before an atrium wing or pit is added. Never touches the outer wall, the gate,
// stairs or anything under an upstairs hole or stair. Only ever opens things up, so nothing
// can get cut off.
//   passes: how much wider each doorway gets on each side. rails: turn long walls into rails.
const STAIRS = 'v^<>';
export function openUp(def, { passes = 2, rails = true } = {}) {
  const levels = (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => [...r.trimEnd()]));
  const g = levels[0], h = g.length, w = g[0].length;
  const at = (x, y) => g[y]?.[x];
  const solid = (c) => c === undefined || '#wW='.includes(c);
  const walk = (c) => c !== undefined && !solid(c) && !STAIRS.includes(c) && c !== '~';
  const gates = []; levels.forEach((G) => G.forEach((r, y) => r.forEach((c, x) => { if (c === 'G') gates.push([x, y]); })));
  const keep = (x, y) => x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1
    || gates.some(([a, b]) => Math.abs(a - x) <= 2 && Math.abs(b - y) <= 2)
    || levels.some((G) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = G[y + j]?.[x + i]; if (c && (STAIRS.includes(c) || c === '~')) return true; } return false; });
  // A thin wall cell: walls on two opposite sides (the wall's line), open floor on the other two.
  const line = (x, y) => {
    if (at(x, y) !== '#') return null;
    if (walk(at(x - 1, y)) && walk(at(x + 1, y))) return [0, 1];   // the wall runs north-south
    if (walk(at(x, y - 1)) && walk(at(x, y + 1))) return [1, 0];   // the wall runs east-west
    return null;
  };
  let opened = 0, railed = 0;
  for (let p = 0; p < passes; p++) {
    const go = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const d = line(x, y); if (!d || keep(x, y)) continue;
      // next to a doorway along the wall's line
      if (walk(at(x + d[0], y + d[1])) || walk(at(x - d[0], y - d[1]))) go.push([x, y]);
    }
    for (const [x, y] of go) { g[y][x] = '.'; opened++; }
  }
  if (rails) {
    // Long thin walls (6+ cells in a straight run): the middle third becomes a rail.
    const seen = new Set();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const d = line(x, y); if (!d || seen.has(`${x},${y}`)) continue;
      if (line(x - d[0], y - d[1])?.join() === d.join()) continue;   // not the start of a run
      const run = []; let cx = x, cy = y;
      while (line(cx, cy)?.join() === d.join()) { run.push([cx, cy]); seen.add(`${cx},${cy}`); cx += d[0]; cy += d[1]; }
      if (run.length < 6) continue;
      const a = Math.floor(run.length / 3), b = run.length - a;
      for (let i = a; i < b; i++) { const [rx, ry] = run[i]; if (!keep(rx, ry)) { g[ry][rx] = '='; railed++; } }
    }
  }
  const text = levels.map((G) => G.map((r) => r.join('')).join('\n'));
  const out = { ...def, opened: { cells: opened, rails: railed } };
  if (def.floors) out.floors = text; else out.layout = text[0];
  return out;
}
