// HUSH (build 127): map gadgets for the Be the Monster maps.
//
//   BOUNCE PADS   step on one and it throws you high in the air: up onto the
//                 high ledges (scrolls!), over crates, away from the monster.
//                 They work for the monster too.
//   VENTS         a pair of floor grates joined by a duct. A survivor who stands
//                 on one for a moment crawls through and pops out of the other.
//                 The monster is too big to fit (but it can wait at the other end).
//   MOVING FLOORS conveyor belts / slippery floors that carry you along.
//
// Each map has its own look and its own mix (GADGETS below): the Circus has
// trampolines, the Workshop conveyor belts and springs, the hospital wet floors
// and laundry chutes, the Playplace bouncy pads and tube slides...
//
// Where they go is worked out from the map's layout (planGadgets, no three.js:
// tested in tests/gadgets.test.mjs), seeded with the map's name so every
// player gets the same map. Gadgets only go on plain floor ('.') on the ground
// floor, away from the gate, the spawns, stairs and each other. They have no
// colliders (pads and grates are flat), so they never block a path and the
// monster AI walks over them as if they weren't there.
import * as THREE from '../lib/three/three.module.js';
import { BLOCKED } from './ai.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { stepHeight, isBlock, liftSteps } from './maps/designs.js';
import { buildPitBeasts } from './beasts.js';

// Per map (by name). pads / vents (pairs) / strips: how many. look: colours and names.
export const GADGETS = {
  'Backrooms 1': { pads: 3, vents: 2, strips: 1, look: { pad: 0xe0c040, ring: 0xfff080, vent: 0x8a8460, strip: 'belt', blockStyle: 'box', blocks: [0xb8a050, 0x8a7838], trim: 0xe0d080, padName: 'SPRING', ventName: 'VENT' } },
  "Santa's Workshop": { pads: 2, vents: 1, strips: 3, look: { pad: 0xd02020, ring: 0x40ff60, vent: 0x5a3a20, strip: 'belt', blockStyle: 'gift', blocks: [0xc02828, 0x208040], trim: 0xf0e0a0, padName: 'TOY SPRING', ventName: 'CHIMNEY' } },
  'St. Ash Hospital': { pads: 1, vents: 2, strips: 3, look: { pad: 0x80b0a0, ring: 0xd0fff0, vent: 0x9aa8a0, strip: 'wet', blockStyle: 'crate', blocks: [0x7a8a84, 0x5a6a66], trim: 0xd0e8e0, padName: 'BED SPRINGS', ventName: 'LAUNDRY CHUTE' } },
  'The Labyrinth': { pads: 2, vents: 3, strips: 0, look: { pad: 0x6a5a40, ring: 0xffa040, vent: 0x4a4038, strip: 'belt', blockStyle: 'stone', blocks: [0x6a6258, 0x50483e], trim: 0x8a8070, padName: 'TRAP SPRING', ventName: 'SECRET TUNNEL' } },
  'The Circus': { pads: 2, vents: 1, strips: 0, look: { pad: 0x2050d0, ring: 0xff3030, vent: 0x6a2020, strip: 'belt', blockStyle: 'drum', blocks: [0xd02020, 0x2050d0], trim: 0xffd040, padName: 'TRAMPOLINE', ventName: 'CLOWN HATCH' } },
  'The Playplace': { pads: 4, vents: 3, strips: 1, look: { pad: 0x20c040, ring: 0xffe020, vent: 0x2060e0, strip: 'belt', blockStyle: 'toy', blocks: [0xf0c020, 0x2080e0], trim: 0xff4040, padName: 'BOUNCE PAD', ventName: 'TUBE SLIDE' } },
  'The Theater': { pads: 2, vents: 2, strips: 1, look: { pad: 0x8a1020, ring: 0xffd060, vent: 0x3a2a20, strip: 'wet', blockStyle: 'velvet', blocks: [0x701820, 0x3a1810], trim: 0xd0a040, padName: 'STAGE SPRING', ventName: 'AIR DUCT' } },
};

// Tuning.
export const PAD = { r: 0.55, maxRise: 4.0, minRise: 1.2, cool: 0.6 };
export const VENT = { hold: 0.6, cool: 2.5, r: 0.55 };
export const STRIP = { belt: 2.2, wet: 3.0 };     // m/s
const HEAD_ABOVE = 1.0;   // how far a player's head is above the floor when standing (roughly: the body is short)

function rng(str) { let s = 2166136261; for (const c of str) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const walk = (c) => c !== undefined && !BLOCKED.has(c);
const wallish = (c) => c === '#' || c === 'w' || c === 'W';

// How fast a pad throws you up to rise `rise` metres.
export const padSpeed = (rise, g = 9.8) => Math.sqrt(2 * g * rise);
// How high a pad under a ceiling `ceil` m up may throw you (your head stays under it).
export const padRise = (ceil) => Math.max(PAD.minRise, Math.min(PAD.maxRise, ceil - HEAD_ABOVE - 0.5));

// Path distances (4 directions) from one cell over walkable cells.
export function pathDist(g, sx, sy) {
  const h = g.length, w = g[0].length, d = new Int32Array(w * h).fill(-1), q = [[sx, sy]];
  d[sy * w + sx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of N4) {
      const x2 = x + dx, y2 = y + dy;
      if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h || d[y2 * w + x2] >= 0 || !walk(g[y2][x2])) continue;
      d[y2 * w + x2] = d[y * w + x] + 1; q.push([x2, y2]);
    }
  }
  return (x, y) => d[y * w + x];
}

// Where the gadgets go. levels: arrays of row strings (floor 0 first). Returns
// { pads: [{x, y, ceil}], vents: [{a: {x, y}, b: {x, y}}], strips: [{x0, y0, x1, y1, dx, dy}] }.
export function planGadgets(def, levels, cfg = GADGETS[def.name]) {
  const out = { pads: [], vents: [], strips: [] };
  if (!cfg) return out;
  const R = rng((def.name || 'map') + ':gadgets');
  const B = def.base || 0;   // the main floor (maps with floors below it: build 129)
  const g = levels[B].map((r) => [...r]), h = g.length, w = g[0].length;
  const FH = def.floorHeight || def.wallHeight;
  const at = (x, y) => g[y]?.[x];
  const special = []; g.forEach((r, y) => r.forEach((c, x) => { if ('GPS'.includes(c)) special.push([x, y, c]); }));
  const near = (x, y, r, chars) => special.some(([a, b, c]) => chars.includes(c) && Math.abs(a - x) <= r && Math.abs(b - y) <= r);
  const used = new Uint8Array(w * h);
  const free = (x, y) => at(x, y) === '.' && !used[y * w + x];
  const take = (x, y, m = 1) => { for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) used[Y * w + X] = 1; } };
  // Stairs or holes on any floor at or next to a cell: keep clear.
  const stairy = (x, y) => levels.some((L, l) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = L[y + j]?.[x + i]; if (c && ('v^<>'.includes(c) || ((l === 0 || l === B) && c === '~'))) return true; /* l === B: an atrium's drop (build 131) */ } return false; });
  // Ceiling over a ground-floor cell: one floor up if the floor above has a floor there.
  const ceilAt = (x, y) => {
    let top = FH;   // under the floor above, or a hole in it ('~') all the way up
    for (let l = B + 1; l < levels.length; l++) { if (levels[l][y]?.[x] === '~') top = FH * (l - B + 1); else break; }
    return top;
  };
  const ok = (x, y) => free(x, y) && !near(x, y, 3, 'G') && !near(x, y, 1, 'PS') && !stairy(x, y);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cells = (f) => { const o = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (f(x, y)) o.push([x, y]); return shuffle(o); };
  const open8 = (x, y) => { let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && walk(at(x + i, y + j))) n++; return n; };
  const highNear = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if ('hb1234RU'.includes(at(x + i, y + j) || '#')) return true; return false; };
  const spread = (list, x, y, r) => list.every((p) => Math.abs(p.x - x) + Math.abs(p.y - y) >= r);

  // Moving floors first (they need long straight runs): 4-6 cells of plain floor in a row.
  if (cfg.strips) {
    const runs = [];
    for (const [dx, dy] of [[1, 0], [0, 1]]) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      let n = 0; while (n < 6 && ok(x + dx * n, y + dy * n)) n++;
      if (n >= 4) runs.push({ x, y, dx, dy, n });
    }
    shuffle(runs);
    for (const r of runs) {
      if (out.strips.length >= cfg.strips) break;
      let fine = true; for (let k = 0; k < r.n; k++) if (!free(r.x + r.dx * k, r.y + r.dy * k)) fine = false;
      if (!fine || !spread(out.strips.map((s) => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 })), r.x, r.y, 8)) continue;
      const flip = R() < 0.5;
      out.strips.push({ x0: r.x, y0: r.y, x1: r.x + r.dx * (r.n - 1), y1: r.y + r.dy * (r.n - 1), dx: flip ? -r.dx : r.dx, dy: flip ? -r.dy : r.dy });
      for (let k = 0; k < r.n; k++) take(r.x + r.dx * k, r.y + r.dy * k, 0);
      take(r.x - r.dx, r.y - r.dy, 0); take(r.x + r.dx * r.n, r.y + r.dy * r.n, 0);
    }
  }
  // Bounce pads: in open spots (room to land), best next to a high ledge or crate.
  if (cfg.pads) {
    const c = cells((x, y) => ok(x, y) && open8(x, y) >= 5);
    // roomy spots first, and next to something high (a ledge, crate or climbing block) first
    c.sort((a, b) => (open8(b[0], b[1]) >= 7) - (open8(a[0], a[1]) >= 7) || (highNear(b[0], b[1]) ? 1 : 0) - (highNear(a[0], a[1]) ? 1 : 0));
    for (const [x, y] of c) {
      if (out.pads.length >= cfg.pads) break;
      if (!free(x, y) || !spread(out.pads, x, y, 5)) continue;
      out.pads.push({ x, y, ceil: ceilAt(x, y) }); take(x, y);
    }
  }
  // Vents: pairs of grates in corners and dead ends, far apart by path (a real shortcut).
  if (cfg.vents) {
    const corner = (x, y) => N4.filter(([dx, dy]) => wallish(at(x + dx, y + dy))).length >= 2;
    let c = cells((x, y) => ok(x, y) && corner(x, y));
    c = c.concat(cells((x, y) => ok(x, y) && !corner(x, y) && N4.some(([dx, dy]) => wallish(at(x + dx, y + dy)))));
    const all = [];
    // (build 133: opened-up maps are shorter to walk across, so if no pair is far enough apart, accept closer ones)
    for (const minD of [12, 9, 7]) for (const [x, y] of c) {
      if (out.vents.length >= cfg.vents) break;
      if (!free(x, y) || !spread(all, x, y, 4)) continue;
      const dist = pathDist(g, x, y);
      let best = null, bd = 0;
      for (const [x2, y2] of c) {
        if (!free(x2, y2) || (x2 === x && y2 === y) || !spread(all, x2, y2, 4)) continue;
        const d = dist(x2, y2), straight = Math.abs(x2 - x) + Math.abs(y2 - y);
        if (d < minD || straight < 6) continue;
        const score = d + R() * 6;
        if (score > bd) { bd = score; best = [x2, y2]; }
      }
      if (!best) continue;
      out.vents.push({ a: { x, y }, b: { x: best[0], y: best[1] } });
      all.push({ x, y }, { x: best[0], y: best[1] });
      take(x, y); take(best[0], best[1]);
    }
  }
  return out;
}

// ---- 3D ------------------------------------------------------------------------

function stripTexture(kind) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  if (kind === 'wet') {
    x.fillStyle = '#6a8a9a'; x.fillRect(0, 0, 64, 64);
    x.globalAlpha = 0.35; x.fillStyle = '#e0f4ff';
    for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(8 + i * 11 % 56, 6 + i * 23 % 52, 6, 2, 0, 0, Math.PI * 2); x.fill(); }
    x.globalAlpha = 0.6; x.strokeStyle = '#ffffff'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(14, 44); x.lineTo(32, 26); x.lineTo(50, 44); x.stroke();
  } else {
    x.fillStyle = '#1c1c1c'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#2c2c2c'; for (let i = 0; i < 64; i += 8) x.fillRect(0, i, 64, 3);
    x.fillStyle = '#e0b020'; x.beginPath(); x.moveTo(16, 48); x.lineTo(32, 30); x.lineTo(48, 48); x.lineTo(40, 48); x.lineTo(32, 40); x.lineTo(24, 48); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function labelTex(text, fg, bg) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 256, 64);
  x.fillStyle = fg; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// A wedge: low end at x 0, high end (height H) at x L, W wide (centred on z 0).
function rampGeometry(L, W, H) {
  const w = W / 2, P = [[0, 0, -w], [L, 0, -w], [L, H, -w], [0, 0, w], [L, 0, w], [L, H, w]];
  const tris = [[0, 2, 1], [3, 4, 5], [0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 1, 4], [0, 4, 3]];
  const pos = [], uv = [];
  for (const t of tris) for (const i of t) { pos.push(...P[i]); uv.push(P[i][0] / L, (P[i][2] + w) / W + P[i][1] / Math.max(H, 0.01) * 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

let _hazard = null;
function hazardTexture() {
  if (_hazard) return _hazard;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#e8c020'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#111';
  for (let i = -64; i < 128; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 8, 0); x.lineTo(i + 8 - 64, 64); x.lineTo(i - 64, 64); x.fill(); }
  _hazard = new THREE.CanvasTexture(c); _hazard.colorSpace = THREE.SRGBColorSpace;
  return _hazard;
}

// The look of the climbing blocks, per map: style, main colour, accent colour.
function blockTexture(style, base, accent) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  x.fillStyle = hex(base); x.fillRect(0, 0, 128, 128);
  const shade = (a) => { x.fillStyle = `rgba(0,0,0,${a})`; };
  if (style === 'box') {          // cardboard: tape down the middle, a darker edge, a scribbled label
    shade(0.18); x.fillRect(0, 0, 128, 6); x.fillRect(0, 122, 128, 6);
    x.fillStyle = 'rgba(230,210,150,0.8)'; x.fillRect(54, 0, 20, 128);
    x.strokeStyle = 'rgba(40,30,10,0.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(14, 96); x.lineTo(40, 92); x.moveTo(14, 104); x.lineTo(34, 102); x.stroke();
  } else if (style === 'gift') {  // wrapping paper with dots and a ribbon cross
    x.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc((i * 37) % 128, (i * 53) % 128, 5, 0, 7); x.fill(); }
    x.fillStyle = hex(accent); x.fillRect(54, 0, 20, 128); x.fillRect(0, 54, 128, 20);
  } else if (style === 'crate') { // supply crate: a frame and a red cross
    shade(0.3); x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,0.3)'; x.strokeRect(5, 5, 118, 118);
    x.fillStyle = '#c02020'; x.fillRect(52, 30, 24, 68); x.fillRect(30, 52, 68, 24);
  } else if (style === 'stone') { // big old stone bricks
    x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 4;
    for (let r = 0; r < 4; r++) { x.beginPath(); x.moveTo(0, r * 32); x.lineTo(128, r * 32); x.stroke(); for (let k = 0; k < 3; k++) { const bx = (k * 48 + (r % 2) * 24) % 128; x.beginPath(); x.moveTo(bx, r * 32); x.lineTo(bx, r * 32 + 32); x.stroke(); } }
    x.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 40; i++) x.fillRect((i * 29) % 128, (i * 41) % 128, 3, 3);
  } else if (style === 'drum') {  // circus drum: white stripes and a gold star
    x.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 128; i += 32) x.fillRect(i, 0, 14, 128);
    x.fillStyle = hex(accent); x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 12 : 28, a = k * Math.PI / 5 - Math.PI / 2; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill();
    x.fillRect(0, 0, 128, 8); x.fillRect(0, 120, 128, 8);
  } else if (style === 'toy') {   // toy building block: four studs and a letter
    x.fillStyle = 'rgba(255,255,255,0.3)'; for (const [a, b] of [[32, 32], [96, 32], [32, 96], [96, 96]]) { x.beginPath(); x.arc(a, b, 16, 0, 7); x.fill(); }
    x.fillStyle = hex(accent); x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ABCDEFG'[(base >> 4) % 7], 64, 66);
  } else if (style === 'velvet') { // velvet case with gold trim
    shade(0.25); for (let i = 0; i < 128; i += 8) x.fillRect(i, 0, 3, 128);
    x.strokeStyle = hex(accent); x.lineWidth = 5; x.strokeRect(10, 10, 108, 108);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const PAIR_COLORS = [0xffd020, 0x30e0ff, 0xff50c0, 0x80ff40];

// root: the map's group. cellX/cellZ: cell centre in world space. cs: cell size.
export function buildGadgets(root, def, levels, { cellX, cellZ, cs, colliders = null }) {
  const cfg = GADGETS[def.name];
  const plan = planGadgets(def, levels, cfg);
  const look = cfg?.look || {};
  const group = new THREE.Group(); group.name = 'gadgets'; root.add(group);
  const pads = [], vents = [], strips = [];

  // Climbing designs (maps/designs.js): blocks '1'..'4' (each a step taller), ramps ('R'),
  // lifts ('U'), forts with battlements and a flag. Textured in the map's own style
  // (cardboard boxes, gift boxes, supply crates, stone, circus drums, toy blocks, velvet cases).
  // Collision is always exactly what is drawn (ramps: thin steps under the slope, within 4 cm).
  const lifts = [], flags = [];
  // Build 131: the Circus's ring pit: sand on its floor and the fighting beasts (beasts.js).
  let pitBeasts = null, pitAt = null;
  if (def.pit) {
    const FHp = def.floorHeight || def.wallHeight;
    pitAt = { x: cellX(def.pit.x), z: cellZ(def.pit.y), floorY: -(def.base || 0) * FHp };
    const sand = new THREE.Mesh(new THREE.CircleGeometry((def.pit.r - 0.6) * cs, 40), new THREE.MeshLambertMaterial({ color: 0x7a5630 }));
    sand.rotation.x = -Math.PI / 2; sand.position.set(pitAt.x, pitAt.floorY + 0.012, pitAt.z); group.add(sand);
    pitBeasts = buildPitBeasts(group, pitAt, colliders);
  }
  {
    const step = stepHeight(def), m = 0.04, cap = 0.07;
    const cols = [...(look.blocks || [0x8a7a5a, 0x6a5a40]), look.trim ?? 0xe0d080];
    const texs = [0, 1].map((i) => blockTexture(look.blockStyle || 'box', cols[i], cols[2]));
    const mats = [new THREE.MeshLambertMaterial({ map: texs[0] }), new THREE.MeshLambertMaterial({ map: texs[1] }), new THREE.MeshLambertMaterial({ color: cols[2] })];
    const geos = [[], [], []];
    const addBox = (k, x0, y0, z0, x1, y1, z1, solid = true) => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); geos[k].push(g);
      if (solid) colliders?.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
    };
    const cellBox = (x, y) => [cellX(x) - cs / 2 + m, cellZ(y) - cs / 2 + m, cellX(x) + cs / 2 - m, cellZ(y) + cs / 2 - m];
    levels[def.base || 0].forEach((row, y) => [...row].forEach((c, x) => {
      if (!isBlock(c)) return;
      const n = +c, top = n * step, [x0, z0, x1, z1] = cellBox(x, y);
      addBox(n % 2, x0, 0, z0, x1, top - cap, z1, false); addBox(2, x0, top - cap, z0, x1, top, z1, false);
      colliders?.push({ min: new THREE.Vector3(x0, 0, z0), max: new THREE.Vector3(x1, top, z1) });
    }));
    for (const p of def.designParts || []) {
      if (p.kind === 'fort') {
        // Battlements along the outside edges of the wall blocks, and a flag on one corner.
        const top = 2 * step, mh = 0.28, mw = cs * 0.28;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
          if ((i === 1 && j === 1) || (i === p.door[0] && j === p.door[1])) continue;
          const [x0, z0, x1, z1] = cellBox(p.x + i, p.y + j);
          for (const [ex, ez] of [[i === 0 ? -1 : i === 2 ? 1 : 0, 0], [0, j === 0 ? -1 : j === 2 ? 1 : 0]]) {
            if (!ex && !ez) continue;
            for (const k of [0.25, 0.75]) {
              const cx = ex ? (ex < 0 ? x0 + mw / 2 : x1 - mw / 2) : x0 + (x1 - x0) * k, cz = ez ? (ez < 0 ? z0 + mw / 2 : z1 - mw / 2) : z0 + (z1 - z0) * k;
              addBox(2, cx - mw / 2, top, cz - mw / 2, cx + mw / 2, top + mh, cz + mw / 2);
            }
          }
        }
        const corner = [[0, 0], [2, 0], [2, 2], [0, 2]][p.flag], [x0, z0, x1, z1] = cellBox(p.x + corner[0], p.y + corner[1]);
        const fx = corner[0] ? x1 - 0.12 : x0 + 0.12, fz = corner[1] ? z1 - 0.12 : z0 + 0.12;
        addBox(2, fx - 0.03, top, fz - 0.03, fx + 0.03, top + 1.5, fz + 0.03);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.38, 6, 1).translate(0.3, 0, 0), new THREE.MeshLambertMaterial({ color: look.ring ?? 0xff3030, side: THREE.DoubleSide }));
        cloth.position.set(fx, top + 1.3, fz); group.add(cloth); flags.push(cloth);
      } else if (p.kind === 'ramp') {
        // A slope from the floor up to the platform block: drawn as a wedge, collision as 16 thin steps.
        const H = p.top * step, L = p.len * cs, W = cs - 2 * m, K = 16;
        const sx = cellX(p.x) - p.dx * cs / 2, sz = cellZ(p.y) - p.dy * cs / 2;   // the low end
        const wedge = rampGeometry(L, W, H); wedge.rotateY(Math.atan2(-p.dy, p.dx)); wedge.translate(sx, 0, sz);
        geos[0].push(wedge);
        for (let k = 0; k < K; k++) {
          const a0 = (k / K) * L, a1 = ((k + 1) / K) * L, hk = H * (k + 0.5) / K;
          const ax0 = sx + p.dx * a0, ax1 = sx + p.dx * a1, az0 = sz + p.dy * a0, az1 = sz + p.dy * a1;
          const min = new THREE.Vector3(p.dx ? Math.min(ax0, ax1) : sx - W / 2, 0, p.dy ? Math.min(az0, az1) : sz - W / 2);
          const max = new THREE.Vector3(p.dx ? Math.max(ax0, ax1) : sx + W / 2, hk, p.dy ? Math.max(az0, az1) : sz + W / 2);
          colliders?.push({ min, max });
        }
      } else if (p.kind === 'lift') {
        // A pillar that rises and sinks (the whole pillar is solid: no gap under a platform).
        const [x0, z0, x1, z1] = cellBox(p.x, p.y);
        const body = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1, z1 - z0).translate(0, 0.5, 0), mats[0]);
        const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.02, 0.08, z1 - z0 + 0.02), new THREE.MeshLambertMaterial({ map: hazardTexture() }));
        body.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); top.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
        group.add(body, top);
        const col = { min: new THREE.Vector3(x0, 0, z0), max: new THREE.Vector3(x1, 0.1, z1) };
        colliders?.push(col);
        lifts.push({ x0, x1, z0, z1, phase: p.phase, body, top, col, h: 0.1, step });
      }
    }
    geos.forEach((list, i) => { if (list.length) group.add(new THREE.Mesh(mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g)), mats[i])); });
    setLifts(Date.now() / 1000);
  }
  function setLifts(now) {
    for (const L of lifts) {
      const h = Math.max(0.1, liftSteps(now, L.phase) * L.step);
      L.dh = h - L.h; L.h = h;
      L.col.max.y = h; L.body.scale.y = h - 0.08; L.top.position.y = h - 0.04;
    }
  }

  // Bounce pads: a dark base ring, a coloured springy top with a bright ring and an arrow.
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  const topMat = new THREE.MeshLambertMaterial({ color: look.pad ?? 0xe0c040, emissive: look.pad ?? 0xe0c040, emissiveIntensity: 0.25 });
  const ringMat = new THREE.MeshBasicMaterial({ color: look.ring ?? 0xffffff });
  const baseGeo = new THREE.CylinderGeometry(PAD.r + 0.08, PAD.r + 0.12, 0.08, 20);
  const topGeo = new THREE.CylinderGeometry(PAD.r, PAD.r, 0.05, 20);
  const ringGeo = new THREE.RingGeometry(PAD.r * 0.62, PAD.r * 0.78, 24); ringGeo.rotateX(-Math.PI / 2);
  const arrowGeo = new THREE.ConeGeometry(0.14, 0.22, 3);   // points up
  for (const p of plan.pads) {
    const x = cellX(p.x), z = cellZ(p.y);
    const base = new THREE.Mesh(baseGeo, baseMat); base.position.set(x, 0.04, z); group.add(base);
    const top = new THREE.Group(); top.position.set(x, 0.08, z); group.add(top);
    const disc = new THREE.Mesh(topGeo, topMat); disc.position.y = 0.025; top.add(disc);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = 0.052; top.add(ring);
    const arrow = new THREE.Mesh(arrowGeo, ringMat); arrow.position.y = 0.16; top.add(arrow);
    const rise = padRise(p.ceil);
    pads.push({ x, z, top, arrow, rise, vy: padSpeed(rise), squash: 0, cool: 0 });
  }

  // Vents: a dark hole with grate slats and a frame in the pair's colour, and a little sign.
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const slatMat = new THREE.MeshLambertMaterial({ color: look.vent ?? 0x7a7a70 });
  const S = Math.min(cs * 0.8, 1.3);
  const holeGeo = new THREE.PlaneGeometry(S, S); holeGeo.rotateX(-Math.PI / 2);
  const slatGeo = new THREE.BoxGeometry(S, 0.03, 0.05);
  const slatsGeo = mergeGeometries([0, 1, 2, 3, 4].map((k) => slatGeo.clone().translate(0, 0.03, -S / 2 + (k + 0.5) * S / 5)));
  const frameGeo = mergeGeometries([[S + 0.1, 0.06, 0, -S / 2], [S + 0.1, 0.06, 0, S / 2], [0.06, S, -S / 2, 0], [0.06, S, S / 2, 0]].map(([w, d, px, pz]) => new THREE.BoxGeometry(w, 0.05, d).translate(px, 0.025, pz)));
  plan.vents.forEach((v, i) => {
    const col = PAIR_COLORS[i % PAIR_COLORS.length];
    const frameMat = new THREE.MeshBasicMaterial({ color: col });
    const ends = [v.a, v.b].map((e) => {
      const x = cellX(e.x), z = cellZ(e.y);
      const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
      const hole = new THREE.Mesh(holeGeo, holeMat); hole.position.y = 0.012; g.add(hole);
      g.add(new THREE.Mesh(slatsGeo, slatMat), new THREE.Mesh(frameGeo, frameMat));   // merged: few draw calls on Quest
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.175), new THREE.MeshBasicMaterial({ map: labelTex(look.ventName || 'VENT', '#000', '#' + col.toString(16).padStart(6, '0')), side: THREE.DoubleSide }));
      sign.position.set(0, 1.0, 0); g.add(sign);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5), slatMat); post.position.set(0, 0.5, 0); g.add(post);
      return { x, z, g, sign };
    });
    vents.push({ ends, color: col });
  });

  // Moving floors: a flat strip with a scrolling texture (the texture moves as fast as you do).
  const kind = look.strip || 'belt';
  const tex = plan.strips.length ? stripTexture(kind) : null;
  for (const s of plan.strips) {
    const n = Math.abs(s.x1 - s.x0) + Math.abs(s.y1 - s.y0) + 1;
    const along = s.dx !== 0;
    const len = n * cs, wid = cs * 0.7;
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(1, n * 1.5);
    const mat = new THREE.MeshLambertMaterial({ map: t, transparent: kind === 'wet', opacity: kind === 'wet' ? 0.85 : 1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), mat);
    m.rotation.x = -Math.PI / 2;
    // The arrow in the texture points along the plane's +v (world -z when lying flat): turn it to point along (dx, dy).
    m.rotation.z = Math.atan2(-s.dx, -s.dy);   // (Euler XYZ: turned in its own plane first, then laid flat)
    const cx = (cellX(s.x0) + cellX(s.x1)) / 2, cz = (cellZ(s.y0) + cellZ(s.y1)) / 2;
    m.position.set(cx, 0.015, cz); group.add(m);
    // Side rails for belts.
    if (kind === 'belt') for (const side of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(along ? len : 0.08, 0.06, along ? 0.08 : len), slatMat);
      r.position.set(cx + (along ? 0 : side * (wid / 2 + 0.04)), 0.03, cz + (along ? side * (wid / 2 + 0.04) : 0)); group.add(r);
    }
    const speed = STRIP[kind] ?? 2;
    strips.push({ x0: Math.min(cellX(s.x0), cellX(s.x1)) - (along ? cs / 2 : wid / 2), x1: Math.max(cellX(s.x0), cellX(s.x1)) + (along ? cs / 2 : wid / 2),
      z0: Math.min(cellZ(s.y0), cellZ(s.y1)) - (along ? wid / 2 : cs / 2), z1: Math.max(cellZ(s.y0), cellZ(s.y1)) + (along ? wid / 2 : cs / 2),
      dir: new THREE.Vector3(s.dx, 0, s.dy), speed, tex: t, cs });
  }

  let ventT = 0, ventCool = 0, ventOn = null, tooBigT = 0;
  const _move = new THREE.Vector3();
  return {
    plan, pads, vents, strips, group, lifts, pitBeasts,
    // ctx: { head (world), floorY, loco, survivor: bool, alive: bool, onPad(pad), onVent(from, to), tooBig() }
    update(dt, t, ctx = null) {
      setLifts(Date.now() / 1000);   // the same clock on every headset
      if (pitBeasts) {
        const ev = pitBeasts.update(dt, Date.now() / 1000);
        if (ev && ctx?.head && ctx.onBeast) ctx.onBeast(ev, pitAt, Math.hypot(ctx.head.x - pitAt.x, ctx.head.z - pitAt.z));
      }
      for (const f of flags) { f.rotation.y = Math.sin(t * 2.3 + f.position.x) * 0.5; f.scale.y = 1 + Math.sin(t * 5 + f.position.z) * 0.06; }
      if (ctx?.alive && ctx.head) for (const L of lifts) {
        // Standing on a lift: ride it (you and your gripping hands move with it).
        const { head, loco } = ctx;
        if (head.x < L.x0 - 0.15 || head.x > L.x1 + 0.15 || head.z < L.z0 - 0.15 || head.z > L.z1 + 0.15) continue;
        if (head.y - ctx.floorY - (L.h - L.dh) > (loco.cfg.bodyLength ?? 0.75) + 0.4 || !L.dh) continue;
        loco.rig.y += L.dh;
        for (const h of loco.hands) if (h.contact && !h.slippery) { h.anchor.y += L.dh; h.visual.y += L.dh; h.last.y += L.dh; }
      }
      for (const p of pads) {
        p.cool = Math.max(0, p.cool - dt);
        p.squash = Math.max(0, p.squash - dt * 4);
        p.top.scale.y = 1 - 0.7 * Math.sin(p.squash * Math.PI);
        p.arrow.position.y = 0.16 + 0.05 * Math.sin(t * 4 + p.x);
      }
      for (const s of strips) s.tex.offset.y -= (s.speed * dt) / (s.cs / 1.5);
      for (const v of vents) for (const e of v.ends) if (ctx?.head) e.sign.lookAt(ctx.head.x, e.sign.getWorldPosition(_move).y, ctx.head.z);
      if (!ctx || !ctx.alive || !ctx.head) return;
      const { head, loco } = ctx;
      const low = head.y - ctx.floorY < (loco.cfg.bodyLength ?? 0.75) + 0.45;   // standing on the ground floor
      // Pads.
      for (const p of pads) {
        if (p.cool > 0 || !low || Math.hypot(head.x - p.x, head.z - p.z) > PAD.r + 0.15 || loco.velocity.y > 1) continue;
        p.cool = PAD.cool; p.squash = 1;
        for (const h of loco.hands) h.contact = false;
        loco.grounded = false;
        loco.velocity.y = p.vy;
        ctx.onPad?.(p);
      }
      // Moving floors: carry you (and your gripping hands) along.
      if (low) for (const s of strips) {
        if (head.x < s.x0 || head.x > s.x1 || head.z < s.z0 || head.z > s.z1) continue;
        _move.copy(s.dir).multiplyScalar(s.speed * dt);
        loco.rig.add(_move);
        for (const h of loco.hands) if (h.contact && !h.slippery) { h.anchor.add(_move); h.visual.add(_move); h.last.add(_move); }
        break;
      }
      // Vents.
      ventCool = Math.max(0, ventCool - dt); tooBigT = Math.max(0, tooBigT - dt);
      let on = null;
      if (low) for (const v of vents) v.ends.forEach((e, i) => { if (Math.hypot(head.x - e.x, head.z - e.z) < VENT.r) on = { v, i }; });
      if (!on) { ventOn = null; ventT = 0; return; }
      if (ventOn?.arrived && ventOn.v === on.v && ventOn.i === on.i) return;   // just came out here: step off first
      if (!ctx.survivor) { if (tooBigT <= 0) { tooBigT = 5; ctx.tooBig?.(); } return; }
      if (ventCool > 0) return;
      if (!ventOn || ventOn.v !== on.v || ventOn.i !== on.i) { ventOn = on; ventT = 0; }
      ventT += dt;
      if (ventT < VENT.hold) return;
      const from = on.v.ends[on.i], to = on.v.ends[1 - on.i];
      _move.set(to.x - from.x, 0, to.z - from.z);
      loco.rig.add(_move);
      loco.velocity.set(0, 0, 0);
      for (const h of loco.hands) { h.contact = false; h.tracked = false; }
      ventCool = VENT.cool; ventT = 0; ventOn = { v: on.v, i: 1 - on.i, arrived: true };   // standing on the far end doesn't send you back
      ctx.onVent?.(from, to);
    },
  };
}
