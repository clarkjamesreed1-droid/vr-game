// HUSH: NUDGE (build 135). Makes a map a MINUSCULE amount different: a few crates ('b') and
// scrolls ('s') shift a cell or two, and one or two half walls with a rail ('=') open up.
// Same seed, same result, so every player gets the same map. Walls, stairs, holes, gates and
// spawns never move, and a crate move is kept only if no floor gets cut off.
const STAIRS = 'v^<>';
function rng(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
export function nudge(def, seed = 'v1', { moves = 5, rails = 2 } = {}) {
  const R = rng((def.name || 'map') + ':' + seed);
  const levels = (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => [...r.trimEnd()]));
  const B = def.floors ? (def.base || 0) : 0, g = levels[B], h = g.length, w = g[0].length;
  const at = (x, y) => g[y]?.[x];
  const block = (c) => c === undefined || '#wW=b@~'.includes(c) || STAIRS.includes(c);
  const near = (x, y) => levels.some((G) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = G[y + j]?.[x + i]; if (c && (STAIRS.includes(c) || '~GPSU'.includes(c))) return true; } return false; });
  const reach = () => {
    let s = null; for (let y = 0; y < h && !s; y++) for (let x = 0; x < w; x++) if (!block(at(x, y))) { s = [x, y]; break; }
    if (!s) return 0;
    const seen = new Set([s.join()]), q = [s];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!seen.has(k) && !block(at(x + dx, y + dy))) { seen.add(k); q.push([x + dx, y + dy]); } } }
    return seen.size;
  };
  const items = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if ('bs'.includes(at(x, y)) && !near(x, y)) items.push([x, y]);
  let moved = 0, opened = 0, tries = 0;
  const base = reach();
  while (moved < moves && items.length && tries++ < 200) {
    const k = Math.floor(R() * items.length), [x, y] = items[k], ch = at(x, y);
    const nx = x + Math.floor(R() * 5) - 2, ny = y + Math.floor(R() * 5) - 2;
    if (at(nx, ny) !== '.' || near(nx, ny) || nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
    g[y][x] = '.'; g[ny][nx] = ch;
    if (ch === 'b' && reach() < base) { g[ny][nx] = '.'; g[y][x] = ch; continue; }   // would cut something off
    items.splice(k, 1); moved++;
  }
  const rl = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (at(x, y) === '=' && !near(x, y)) rl.push([x, y]);
  for (let i = 0; i < rails && rl.length; i++) { const [x, y] = rl.splice(Math.floor(R() * rl.length), 1)[0]; g[y][x] = '.'; opened++; }
  const text = levels.map((G) => G.map((r) => r.join('')).join('\n'));
  const out = { ...def, nudged: { moved, opened } };
  if (def.floors) out.floors = text; else out.layout = text[0];
  return out;
}
