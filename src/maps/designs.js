// HUSH (build 127): climbing designs for the Be the Monster maps, to make them
// more fun to run around (and to get away from the monster). Each design is a
// group of solid blocks of different heights (layout characters '1'..'4': a
// block that many steps tall; see map STEP below):
//
//   TOWER   a 2 x 2 spiral of blocks, each a step higher: climb round and up to the top.
//   HOPS    three pillars in a row with a gap between each, each one higher: jump across.
//   STEPS   two blocks stepping up to a high ledge ('h'), so you can climb up to its scroll.
//
// The blocks are part of the layout, so the monster AI walks round them like
// any crate. Like creative.js: only on plain floor ('.') on the ground floor,
// away from the gate and the spawns, and after every block a flood fill checks
// that nothing got cut off (if it did, that design is undone). Same seed (the
// map's name) -> the same map for everyone. They are drawn by gadgets.js.
import { BLOCKED } from '../ai.js';
import { reach } from './creative.js';

export const DESIGNS = {
  'Backrooms 1': { towers: 2, hops: 1, steps: 2 },
  "Santa's Workshop": { towers: 2, hops: 1, steps: 1 },
  'St. Ash Hospital': { towers: 1, hops: 2, steps: 2 },
  'The Labyrinth': { towers: 2, hops: 2, steps: 2 },
  'The Circus': { towers: 2, hops: 2, steps: 2 },
  'The Playplace': { towers: 3, hops: 2, steps: 2 },
  'The Theater': { towers: 2, hops: 1, steps: 1 },
};

// How tall one step is: up to 0.6 m, lower under a low ceiling (the top block stays well under it).
export const stepHeight = (def) => Math.min(0.6, ((def.floorHeight || def.wallHeight) - 1.3) / 4);
export const isBlock = (c) => c >= '1' && c <= '4';

function rng(str) { let s = 2166136261; for (const c of str) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const walk = (c) => c !== undefined && !BLOCKED.has(c);

export function addDesigns(def, cfg = DESIGNS[def.name]) {
  if (!cfg) return def;
  const R = rng((def.name || 'map') + ':designs');
  const floors = (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => [...r.trimEnd()]));
  const g = floors[0], h = g.length, w = g[0].length;
  const at = (x, y) => g[y]?.[x];
  let start = null; g.forEach((r, y) => r.forEach((c, x) => { if (!start && c === 'P') start = [x, y]; }));
  if (!start) return def;
  let base = reach(g, start);
  const special = []; g.forEach((r, y) => r.forEach((c, x) => { if ('GPS'.includes(c)) special.push([x, y, c]); }));
  const near = (x, y, r, chars) => special.some(([a, b, c]) => chars.includes(c) && Math.abs(a - x) <= r && Math.abs(b - y) <= r);
  const overhead = (x, y) => floors.slice(1).some((G) => '~v^<>'.includes(G[y]?.[x] || '#')) || floors.some((G) => '~v^<>'.includes(G[y]?.[x] || '#') && G !== g) || '~v^<>'.includes(at(x, y));
  const ok = (x, y) => at(x, y) === '.' && !near(x, y, 3, 'G') && !near(x, y, 1, 'PS') && !overhead(x, y);
  const placed = [];
  const spaced = (x, y, r) => placed.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) >= r);
  // Put a design down (cells: [x, y, n]); undo all of it if anything gets cut off.
  const tryPut = (cells) => {
    if (!cells.every(([x, y]) => ok(x, y))) return false;
    for (const [x, y, n] of cells) g[y][x] = String(n);
    const n = reach(g, start);
    if (n === base - cells.length) { base = n; placed.push(...cells); return true; }
    for (const [x, y] of cells) g[y][x] = '.';
    return false;
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const all = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) all.push([x, y]);
  shuffle(all);
  const out = { towers: [], hops: [], steps: [] };
  // Towers: in open rooms (a clear ring round the 2x2 so you can walk round and climb on).
  for (const need of [11, 8, 6]) for (const [x, y] of all) {   // open rooms first, then tighter spots
    if (out.towers.length >= cfg.towers) break;
    let ring = 0; for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) if ((i < 0 || i > 1 || j < 0 || j > 1) && walk(at(x + i, y + j))) ring++;
    if (ring < need || !spaced(x, y, 6)) continue;
    const spin = Math.floor(R() * 4), sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const cells = sq.map(([i, j], k) => [x + i, y + j, ((k - spin + 4) % 4) + 1]);
    if (tryPut(cells)) out.towers.push([x, y]);
  }
  // Hops: three pillars along a straight run of 5 open cells, open on both sides (you jump between them).
  for (const [x, y] of all) {
    if (out.hops.length >= cfg.hops) break;
    for (const [dx, dy] of shuffle([[1, 0], [0, 1]])) {
      let fine = spaced(x, y, 6);
      for (let k = 0; k < 5 && fine; k++) { const X = x + dx * k, Y = y + dy * k; if (!ok(X, Y) || (!walk(at(X + dy, Y + dx)) && !walk(at(X - dy, Y - dx)))) fine = false; }
      if (!fine) continue;
      const up = R() < 0.5;
      const cells = [0, 2, 4].map((k, i) => [x + dx * k, y + dy * k, up ? i + 1 : 3 - i]);
      if (tryPut(cells)) { out.hops.push([x, y]); break; }
    }
  }
  // Steps up to high ledges: two blocks in a row leading to an 'h'.
  for (const [x, y] of all) {
    if (out.steps.length >= cfg.steps) break;
    if (at(x, y) !== 'h' || !spaced(x, y, 5)) continue;
    for (const [dx, dy] of shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]])) {
      const a = [x + dx, y + dy], b = [x + 2 * dx, y + 2 * dy];
      if (tryPut([[a[0], a[1], 2], [b[0], b[1], 1]])) { out.steps.push([x, y]); break; }
    }
  }
  const text = floors.map((G) => G.map((r) => r.join('')).join('\n'));
  const res = { ...def, designs: out };
  if (def.floors) res.floors = text; else res.layout = text[0];
  return res;
}
