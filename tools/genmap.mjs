// One-off helper that drafted the Backrooms 1 layout. The output was pasted
// into src/maps/backrooms1.js and is now edited BY HAND there; this script is
// kept only for reference. Run: node tools/genmap.mjs [seed]
const W = 33, H = 33;
let seed = Number(process.argv[2] ?? 1337);
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.')));

// Recursive division: office-like rooms joined by doorways (Backrooms feel).
function divide(x0, y0, x1, y1) {
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w < 7 && h < 7) return;
  const horizontal = h > w || (h === w && rnd() < 0.5);
  if (horizontal) {
    if (h < 7) return;
    const y = y0 + 2 * ri(1, Math.floor((h - 3) / 2)) ;
    for (let x = x0; x <= x1; x++) g[y][x] = '#';
    const doors = w > 12 ? 2 : 1;
    for (let d = 0; d < doors; d++) { const dx = x0 + ri(0, w - 2); g[y][dx] = '.'; g[y][dx + 1] = '.'; }
    divide(x0, y0, x1, y - 1); divide(x0, y + 1, x1, y1);
  } else {
    if (w < 7) return;
    const x = x0 + 2 * ri(1, Math.floor((w - 3) / 2));
    for (let y = y0; y <= y1; y++) g[y][x] = '#';
    const doors = h > 12 ? 2 : 1;
    for (let d = 0; d < doors; d++) { const dy = y0 + ri(0, h - 2); g[dy][x] = '.'; g[dy + 1][x] = '.'; }
    divide(x0, y0, x - 1, y1); divide(x + 1, y0, x1, y1);
  }
}
divide(1, 1, W - 2, H - 2);
// Knock extra holes for loops so it isn't a dead-end maze.
for (let i = 0; i < 40; i++) {
  const x = ri(2, W - 3), y = ri(2, H - 3);
  if (g[y][x] === '#' && ((g[y][x - 1] === '.' && g[y][x + 1] === '.') || (g[y - 1][x] === '.' && g[y + 1][x] === '.'))) g[y][x] = '.';
}
console.log(g.map((r) => r.join('')).join('\n'));
