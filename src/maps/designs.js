// HUSH (build 127): climbing designs for the Be the Monster maps, to make them
// more fun to run around (and to get away from the monster). Each design is a
// group of solid blocks of different heights (layout characters '1'..'4': a
// block that many steps tall; see map STEP below):
//
//   TOWER   a 2 x 2 spiral of blocks, each a step higher: climb round and up to the top.
//   HOPS    three pillars in a row with a gap between each, each one higher: jump across.
//   STEPS   two blocks stepping up to a high ledge ('h'), so you can climb up to its scroll.
//
// Build 127b, more creative ones:
//   FORT      a 3 x 3 ring of walls with battlements, a door gap and an open middle:
//             hide inside, peek over the top, defend it. A flag on one corner.
//   PYRAMID   3 x 3: corners 1 step, sides 2, the top 3. King of the hill.
//   RAMP      a slope two cells long ('R') up onto a 3-step platform. Run up it!
//   LIFT      a platform ('U') that rises to 4 steps, waits, and sinks again. Ride it up
//             to the high stuff (it rises and falls on the same clock for everyone).
//   STONES    stepping stones: four low corners and a taller middle stone, with
//             gaps between them: hop round the circuit.
//
// The blocks are part of the layout, so the monster AI walks round them like
// any crate. Like creative.js: only on plain floor ('.') on the ground floor,
// away from the gate and the spawns, and after every block a flood fill checks
// that nothing got cut off (if it did, that design is undone). Same seed (the
// map's name) -> the same map for everyone. They are drawn by gadgets.js.
import { BLOCKED } from '../ai.js';
import { reach } from './creative.js';

export const DESIGNS = {
  'Backrooms 1': { forts: 1, pyramids: 1, ramps: 0, lifts: 2, stones: 1, towers: 1, hops: 1, steps: 2 },
  "Santa's Workshop": { forts: 1, pyramids: 1, ramps: 1, lifts: 1, stones: 1, towers: 1, hops: 1, steps: 1 },
  'St. Ash Hospital': { underHoles: false, forts: 1, pyramids: 0, ramps: 1, lifts: 2, stones: 1, towers: 1, hops: 1, steps: 2 },
  'The Labyrinth': { forts: 0, pyramids: 0, ramps: 1, lifts: 2, stones: 0, towers: 1, hops: 1, steps: 2 },
  'The Circus': { forts: 0, pyramids: 0, ramps: 0, lifts: 1, stones: 0, towers: 0, hops: 0, steps: 1 },   // build 129: it was too cramped
  'The Playplace': { forts: 1, pyramids: 1, ramps: 2, lifts: 2, stones: 1, towers: 2, hops: 1, steps: 2 },
  'The Theater': { forts: 1, pyramids: 1, ramps: 2, lifts: 2, stones: 1, towers: 1, hops: 1, steps: 1 },
};

// How tall one step is: up to 0.6 m, lower under a low ceiling (the top block stays well under it).
export const stepHeight = (def) => Math.min(0.6, ((def.floorHeight || def.wallHeight) - 1.3) / 4);
export const isBlock = (c) => c >= '1' && c <= '4';
export const isDesign = (c) => isBlock(c) || c === 'R' || c === 'U';
// A lift's height (in steps, 0.25 .. 4) at time t seconds: wait at the bottom, rise, wait at the top, sink.
export const LIFT_PERIOD = 8;
export function liftSteps(t, phase = 0) {
  const u = (((t / LIFT_PERIOD + phase) % 1) + 1) % 1, lo = 0.25, hi = 4;
  const e = (k) => k * k * (3 - 2 * k);
  if (u < 0.2) return lo;
  if (u < 0.45) return lo + (hi - lo) * e((u - 0.2) / 0.25);
  if (u < 0.7) return hi;
  if (u < 0.95) return hi - (hi - lo) * e((u - 0.7) / 0.25);
  return lo;
}

function rng(str) { let s = 2166136261; for (const c of str) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const walk = (c) => c !== undefined && !BLOCKED.has(c);

export function addDesigns(def, cfg = DESIGNS[def.name]) {
  if (!cfg) return def;
  const R = rng((def.name || 'map') + ':designs');
  const floors = (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => [...r.trimEnd()]));
  const g = floors[def.base || 0], h = g.length, w = g[0].length;
  const at = (x, y) => g[y]?.[x];
  let start = null; g.forEach((r, y) => r.forEach((c, x) => { if (!start && c === 'P') start = [x, y]; }));
  if (!start) return def;
  let base = reach(g, start);
  const special = []; g.forEach((r, y) => r.forEach((c, x) => { if ('GPS~'.includes(c)) special.push([x, y, c]); }));
  const near = (x, y, r, chars) => special.some(([a, b, c]) => chars.includes(c) && Math.abs(a - x) <= r && Math.abs(b - y) <= r);
  // Stairs on any floor stay clear, and so does anything under a hole in the floor above (holes are over open floor).
  const overhead = (x, y) => floors.some((G) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ('v^<>'.includes(G[y + j]?.[x + i] || '#')) return true; return false; }) || (cfg.underHoles === false && floors.some((G) => G[y]?.[x] === '~')) || at(x, y) === '~';
  const ok = (x, y) => at(x, y) === '.' && !near(x, y, 3, 'G') && !near(x, y, 1, 'PS') && !near(x, y, 1, '~') && !overhead(x, y);   // (not on an atrium's walkway)
  const placed = [];
  const spaced = (x, y, r) => placed.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) >= r);
  // Put a design down (cells: [x, y, n]); undo all of it if anything gets cut off.
  const tryPut = (cells) => {
    if (!cells.every(([x, y]) => ok(x, y))) return false;
    for (const [x, y, n] of cells) g[y][x] = typeof n === 'number' ? String(n) : n;
    const n = reach(g, start);
    if (n === base - cells.length) { base = n; placed.push(...cells); return true; }
    for (const [x, y] of cells) g[y][x] = '.';
    return false;
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const all = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) all.push([x, y]);
  shuffle(all);
  const out = { forts: [], pyramids: [], ramps: [], lifts: [], stones: [], towers: [], hops: [], steps: [] };
  const parts = [];   // details gadgets.js needs to draw them (ramps' direction, lifts' clocks, forts' doors)
  const ringOpen = (x, y, n) => { let k = 0; for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) if ((i < 0 || i >= n || j < 0 || j >= n) && walk(at(x + i, y + j))) k++; return k; };
  const square = (x, y, n) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!ok(x + i, y + j)) return false; return true; };
  // Forts: a ring of 2-step walls round an open middle, one side's middle left open as the door.
  for (const need of [12, 9, 7]) for (const [x, y] of all) {   // roomy spots first
    if (out.forts.length >= (cfg.forts || 0)) break;
    if (!square(x, y, 3) || ringOpen(x, y, 3) < need || !spaced(x, y, 7)) continue;
    const doors = shuffle([[1, 0], [1, 2], [0, 1], [2, 1]]), door = doors[0];
    const cells = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (!(i === 1 && j === 1) && !(i === door[0] && j === door[1])) cells.push([x + i, y + j, 2]);
    if (tryPut(cells)) { out.forts.push([x, y]); parts.push({ kind: 'fort', x, y, door, flag: Math.floor(R() * 4) }); placed.push([x + 1, y + 1]); }
  }
  // Pyramids: king of the hill.
  for (const need of [12, 9, 7]) for (const [x, y] of all) {   // roomy spots first
    if (out.pyramids.length >= (cfg.pyramids || 0)) break;
    if (!square(x, y, 3) || ringOpen(x, y, 3) < need || !spaced(x, y, 7)) continue;
    const cells = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) cells.push([x + i, y + j, i === 1 && j === 1 ? 3 : i === 1 || j === 1 ? 2 : 1]);
    if (tryPut(cells)) out.pyramids.push([x, y]);
  }
  // Ramps: two slope cells up onto a 3-step platform, with room to run at the bottom.
  for (const [x, y] of all) {
    if (out.ramps.length >= (cfg.ramps || 0)) break;
    if (!spaced(x, y, 6)) continue;
    for (const [dx, dy] of shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]])) {
      if (!walk(at(x - dx, y - dy)) || !walk(at(x - 2 * dx, y - 2 * dy))) continue;
      const cells = [[x, y, 'R'], [x + dx, y + dy, 'R'], [x + 2 * dx, y + 2 * dy, 3]];
      if (tryPut(cells)) { out.ramps.push([x, y]); parts.push({ kind: 'ramp', x, y, dx, dy, len: 2, top: 3 }); break; }
    }
  }
  // Lifts: best next to a high ledge or a tall block (ride up to it), else in the open.
  const highBeside = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => 'h34'.includes(at(x + dx, y + dy) || '#'));
  const liftSpots = all.filter(([x, y]) => ok(x, y)).sort((a, b) => highBeside(b[0], b[1]) - highBeside(a[0], a[1]));
  for (const [x, y] of liftSpots) {
    if (out.lifts.length >= (cfg.lifts || 0)) break;
    let open = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && walk(at(x + i, y + j))) open++;
    if (open < 4 || !spaced(x, y, 6)) continue;
    if (tryPut([[x, y, 'U']])) { out.lifts.push([x, y]); parts.push({ kind: 'lift', x, y, phase: R() }); }
  }
  // Stepping stones: a 3 x 3 patch: low corners, a taller middle, gaps between.
  for (const need of [11, 9, 7]) for (const [x, y] of all) {   // roomy spots first
    if (out.stones.length >= (cfg.stones || 0)) break;
    if (!square(x, y, 3) || ringOpen(x, y, 3) < need || !spaced(x, y, 6)) continue;
    const cells = [[x, y, 1], [x + 2, y, 2], [x + 2, y + 2, 1], [x, y + 2, 2], [x + 1, y + 1, 3]];
    if (tryPut(cells)) out.stones.push([x, y]);
  }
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
  const res = { ...def, designs: out, designParts: parts };
  if (def.floors) res.floors = text; else res.layout = text[0];
  return res;
}
