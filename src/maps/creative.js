// HUSH (build 101): make a round map more interesting without breaking it.
// Adds windows (between rooms and out of the building), sofa hangout corners,
// arcade machines, pillars, plants, low walls and skylights to a map's layout.
//
// Safety rules:
//   - pieces only go on plain floor ('.'), never on spawns, scrolls, stairs or the gate
//   - nothing goes near the escape gate
//   - after EVERY solid piece, a flood fill checks that every floor cell that was
//     reachable before still is (only that one cell is lost). If not, it's undone.
//   - pieces never go in corridors (walls on both sides).
// Same seed (the map's name) -> the same map every time, for every player.
import { BLOCKED } from '../ai.js';
import { addDesigns } from './designs.js';

function rng(str) { let s = 2166136261; for (const c of str) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const walk = (c) => c !== undefined && !BLOCKED.has(c);
const wallish = (c) => c === '#' || c === 'w' || c === 'W';

// How many cells a flood fill from `start` reaches (4 directions).
export function reach(g, start) {
  const h = g.length, w = g[0].length, seen = new Uint8Array(w * h), q = [start];
  seen[start[1] * w + start[0]] = 1; let n = 0;
  while (q.length) {
    const [x, y] = q.pop(); n++;
    for (const [dx, dy] of N4) { const x2 = x + dx, y2 = y + dy; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h || seen[y2 * w + x2] || !walk(g[y2][x2])) continue; seen[y2 * w + x2] = 1; q.push([x2, y2]); }
  }
  return n;
}
const startOf = (g) => { for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) if (g[y][x] === 'P') return [x, y]; for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) if (walk(g[y][x])) return [x, y]; return null; };

export function addCreative(def, opts = {}) {
  const o = { windows: 6, outer: 8, sky: 4, lounges: 2, arcades: 3, pillars: 3, plants: 4, low: 2, ...opts };
  const R = rng(def.name || 'map');
  const floors = (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => [...r.trimEnd()]));
  const B = def.base || 0;   // build 129: the main floor can have floors below it (the Backrooms' sunken atrium)
  const g = floors[B], h = g.length, w = g[0].length, above = floors.slice(B + 1);
  const at = (G, x, y) => G[y]?.[x];
  const gate = []; floors.forEach((G) => G.forEach((r, y) => r.forEach((c, x) => { if (c === 'G') gate.push([x, y]); })));
  const nearGate = (x, y, r = 2) => gate.some(([gx, gy]) => Math.abs(gx - x) <= r && Math.abs(gy - y) <= r);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cells = (G, ok) => { const out = []; for (let y = 1; y < G.length - 1; y++) for (let x = 1; x < G[y].length - 1; x++) if (ok(x, y)) out.push([x, y]); return shuffle(out); };
  const start = startOf(g);
  let base = start ? reach(g, start) : 0;
  // Place a solid piece on floor 0 only if nothing else gets cut off.
  const trySolid = (x, y, ch) => {
    if (g[y][x] !== '.' || nearGate(x, y) || above.some((G) => '~v^<>'.includes(at(G, x, y)))) return false;
    if (floors.some((G) => N4.some(([dx, dy]) => '^v<>'.includes(at(G, x + dx, y + dy) || '#')))) return false;   // never block the end of a ramp or stairs
    g[y][x] = ch;
    const n = reach(g, start);
    if (n === base - 1) { base = n; return true; }
    g[y][x] = '.'; return false;
  };
  const openAround = (G, x, y) => N8.filter(([dx, dy]) => walk(at(G, x + dx, y + dy))).length;
  const corridor = (G, x, y) => (wallish(at(G, x - 1, y)) && wallish(at(G, x + 1, y))) || (wallish(at(G, x, y - 1)) && wallish(at(G, x, y + 1)));
  const oneWall = (G, x, y) => { const ws = N4.filter(([dx, dy]) => wallish(at(G, x + dx, y + dy))); if (ws.length !== 1) return null; const [dx, dy] = ws[0]; return walk(at(G, x - dx, y - dy)) && walk(at(G, x + dy, y + dx)) && walk(at(G, x - dy, y - dx)) ? ws[0] : null; };
  const spaced = (list, x, y, r) => list.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) >= r);
  const placed = { lounges: [], arcades: [], pillars: [], plants: [], sky: [], windows: [], outer: [] };

  // Windows in inside walls: a 1-thick straight wall with space on both sides.
  floors.forEach((G, l) => {
    const want = l === 0 ? o.windows : Math.floor(o.windows / 2);
    let n = 0;
    for (const [x, y] of cells(G, (x, y) => G[y][x] === '#')) {
      if (n >= want) break;
      const ew = walk(at(G, x - 1, y)) && walk(at(G, x + 1, y)) && wallish(at(G, x, y - 1)) && wallish(at(G, x, y + 1));
      const ns = walk(at(G, x, y - 1)) && walk(at(G, x, y + 1)) && wallish(at(G, x - 1, y)) && wallish(at(G, x + 1, y));
      if (!(ew || ns) || nearGate(x, y) || !spaced(placed.windows, x, y, 3)) continue;
      // Often two or three side by side (a long window).
      G[y][x] = 'w'; placed.windows.push([x, y]); n++;
      const [sx, sy] = ew ? [0, 1] : [1, 0];
      for (const s of [1, -1]) { const x2 = x + sx * s, y2 = y + sy * s; if (R() < 0.6 && G[y2]?.[x2] === '#' && (ew ? walk(at(G, x2 - 1, y2)) && walk(at(G, x2 + 1, y2)) : walk(at(G, x2, y2 - 1)) && walk(at(G, x2, y2 + 1)))) G[y2][x2] = 'w'; }
    }
  });
  // Low walls: some 1-thick inside walls become 1 m tall (see over, climb over).
  { let n = 0;
    for (const [x, y] of cells(g, (x, y) => g[y][x] === '#')) {
      if (n >= o.low) break;
      const ew = walk(at(g, x - 1, y)) && walk(at(g, x + 1, y)) && wallish(at(g, x, y - 1)) && wallish(at(g, x, y + 1));
      const ns = walk(at(g, x, y - 1)) && walk(at(g, x, y + 1)) && wallish(at(g, x - 1, y)) && wallish(at(g, x + 1, y));
      if (!(ew || ns) || nearGate(x, y) || above.some((G) => at(G, x, y) !== '#' && at(G, x, y) !== '%' && at(G, x, y) !== '@')) continue;
      g[y][x] = '='; n++;
    } }
  // Outer windows, every few metres along the outside wall, where there's floor inside.
  floors.forEach((G) => {
    const H = G.length, Wd = G[0].length, list = [];
    for (let x = 1; x < Wd - 1; x++) { list.push([x, 0, 0, 1]); list.push([x, H - 1, 0, -1]); }
    for (let y = 1; y < H - 1; y++) { list.push([0, y, 1, 0]); list.push([Wd - 1, y, -1, 0]); }
    let n = 0;
    for (const [x, y, dx, dy] of shuffle(list)) {
      if (n >= o.outer) break;
      if (G[y][x] !== '#' || !walk(at(G, x + dx, y + dy)) || nearGate(x, y, 3) || !spaced(placed.outer, x, y, 3)) continue;
      G[y][x] = 'W'; placed.outer.push([x, y]); n++;
    }
  });
  // Skylights under the roof: in open spots.
  { const T = floors[floors.length - 1]; let n = 0;
    for (const [x, y] of cells(T, (x, y) => T[y][x] === '.' && openAround(T, x, y) >= 7)) { if (n >= o.sky) break; if (!spaced(placed.sky, x, y, 5)) continue; T[y][x] = 'k'; placed.sky.push([x, y]); n++; } }
  // Hangout corners and arcades against a wall; pillars and plants in open rooms.
  for (const [x, y] of cells(g, (x, y) => g[y][x] === '.' && oneWall(g, x, y) && !corridor(g, x, y))) {
    if (placed.lounges.length < o.lounges && spaced(placed.lounges, x, y, 8) && trySolid(x, y, 'o')) placed.lounges.push([x, y]);
  }
  // An arcade corner: machines side by side along one wall (the longest row we can fit, up to o.arcades).
  if (o.arcades) {
    let best = null;
    for (const [x, y] of cells(g, (x, y) => g[y][x] === '.' && oneWall(g, x, y) && !corridor(g, x, y))) {
      const [dx, dy] = oneWall(g, x, y), row = [[x, y]];
      for (let s = 1; row.length < o.arcades; s++) { const x2 = x + dy * s, y2 = y + dx * s, ow = g[y2]?.[x2] === '.' && oneWall(g, x2, y2); if (!ow || ow[0] !== dx || ow[1] !== dy) break; row.push([x2, y2]); }
      if (!best || row.length > best.length) best = row;
      if (best.length >= o.arcades) break;
    }
    for (const [x, y] of best || []) if (trySolid(x, y, 'a')) placed.arcades.push([x, y]);
  }
  for (const [x, y] of cells(g, (x, y) => g[y][x] === '.' && openAround(g, x, y) === 8)) {
    if (placed.pillars.length < o.pillars && spaced(placed.pillars, x, y, 4) && trySolid(x, y, 'l')) { placed.pillars.push([x, y]); continue; }
  }
  for (const [x, y] of cells(g, (x, y) => g[y][x] === '.' && N4.filter(([dx, dy]) => wallish(at(g, x + dx, y + dy))).length === 2 && !corridor(g, x, y))) {
    if (placed.plants.length < o.plants && spaced(placed.plants, x, y, 5) && trySolid(x, y, 'p')) placed.plants.push([x, y]);
  }
  const text = floors.map((G) => G.map((r) => r.join('')).join('\n'));
  const out = { ...def };
  if (def.floors) out.floors = text; else out.layout = text[0];
  out.creative = placed;
  return addDesigns(out);   // build 127: climbing towers, hop pillars, steps up to ledges
}
