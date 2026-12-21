// HUSH: ESCAPE GRANDMA'S HOUSE (build 72). An old, dark house at night, three floors since
// build 78 (ground floor, UPSTAIRS, THE BASEMENT). Find 12 old brass KEYS hidden around the rooms to unlock the FRONT DOOR,
// then get out before it slams shut again (1 minute). GRANDMA lives in the back
// bedroom: an AI (nobody plays her). She shuffles around the house humming,
// and when she sees you she scuttles after you, bent double, cleaver up.
// Caught: she chops you up (your body stays where it fell) and you wake up
// locked in the PANTRY; a friend pulls the lever by your cell to let you out.
//
// The game itself is the carnival's (carnival.js, class Carnival) run with
// GRANDMA_LEVEL: the same rounds, roster, AI, multiplayer and gore. Network
// type 'gm' (field `f` is the sender id from the network layer, so not used).
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { makeArch } from './portalarch.js';

export const GRANNY_ORIGIN = new THREE.Vector3(1000, 0, 1000);
export const HX0 = -20, HX1 = 20, HZ0 = -15, HZ1 = 15;   // the house: 40 x 30 m
export const WALL_H = 3.2;
export const GRANNY_NAV = { x0: -140, z0: HZ0, nx: 280, nz: HZ1 - HZ0 };   // build 78: covers all three floors (side by side)
export const HALL = 3.7;                                  // the hallway: x -3.7 .. 3.7
export const FRONT_DOOR = { x0: -1.5, x1: 1.5, z: HZ0 };
export const YARD = { x0: -6, x1: 6, z0: HZ0 - 8, z1: HZ0 };
export const G_START = new THREE.Vector3(0, 0, -11);
export const G_HOME = new THREE.Vector3(12, 0, 9.5);      // grandma's bedroom
export const G_NEED = 12;
// Build 74: a BACK TO HUB portal on the hallway's west wall, just inside the front door.
export const HUB_ARCH = { x: -HALL, z: -12.8 };
// The pantry cells (back left room) with a lever beside each.
export const PANTRY = [8, 10.6, 13.2].map((z) => ({ x: -17.5, z, lever: new THREE.Vector3(-15.7, 1.0, z + 0.7) }));

// Walls as [x0, z0, x1, z1] (thickness 0.2). Doors are 2 m gaps centred on a half metre
// (x.5), so the AI's 1 m walking grid sees them open (it needs 0.8 m each side of a cell centre).
const T = 0.1;
const wallZ = (z, x0, x1, gaps = []) => { const out = []; let a = x0; for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g0 > a) out.push([a, z - T, g0, z + T]); a = g1; } if (a < x1) out.push([a, z - T, x1, z + T]); return out; };
const wallX = (x, z0, z1, gaps = []) => wallZ(0, z0, z1, gaps).map(([a, , b]) => [x - T, a, x + T, b]);
const door = (c) => [c - 1, c + 1];
export const WALLS = [
  ...wallZ(HZ0, HX0, HX1, [[FRONT_DOOR.x0, FRONT_DOOR.x1]]),   // front (the front door in the middle)
  ...wallZ(HZ1, HX0, HX1),                                     // back
  ...wallX(HX0, HZ0, HZ1), ...wallX(HX1, HZ0, HZ1),            // sides
  ...wallX(-HALL, HZ0, HZ1, [door(-9.5), door(1.5), door(10.5)]),  // hallway, west: living room, kitchen, pantry
  ...wallX(HALL, HZ0, HZ1, [door(-10.5), door(0.5), door(10.5)]),    // hallway, east: dining, bedroom, grandma's room
  ...wallZ(-3, HX0, -HALL, [door(-12.5)]),                      // living room | kitchen
  ...wallZ(6, HX0, -HALL, [door(-10.5)]),                       // kitchen | pantry
  ...wallZ(-4, HALL, HX1, [door(12.5)]),                        // dining | bedroom
  ...wallZ(5, HALL, HX1, [door(14.5)]),                         // bedroom | grandma's room
];
// Furniture: [x0, z0, x1, z1, height, kind]
export const FURN = [
  // living room
  [-14, -13.5, -10, -12.6, 0.8, 'sofa'], [-13, -11, -11, -10, 0.45, 'table'], [-19.8, -11, -19.2, -7, 1.1, 'cabinet'],
  [-19.8, -6, -19.2, -4, 1.4, 'fireplace'], [-8, -13, -7.2, -12.2, 1.0, 'chair'], [-9, -14.8, -6, -14.4, 2.2, 'shelf'],
  [-18, -9, -17, -8, 0.9, 'chair'],
  // kitchen
  [-19.8, -2.6, -19.1, 5.7, 0.95, 'counter'], [-19.1, 5.1, -12, 5.8, 0.95, 'counter'], [-13, 0, -10, 2, 0.8, 'table'],
  [-5, 4.8, -4, 5.8, 2.0, 'fridge'], [-16.2, 5.1, -15, 5.8, 1.0, 'stove'],
  // pantry
  [-16, 14.3, -4, 14.9, 2.2, 'shelf'], [-6, 8, -4.5, 9.5, 1.0, 'crate'],
  // dining room
  [8, -11, 16, -8.6, 0.8, 'table'], [19.3, -13, 19.9, -9, 2.0, 'cabinet'], [4, -14.8, 4.8, -14.2, 2.3, 'clock'],
  // bedroom
  [15, -3.6, 19.6, -0.5, 0.6, 'bed'], [19.2, 2, 19.9, 4.5, 2.2, 'wardrobe'], [6, 3.8, 7.5, 4.6, 0.6, 'crate'], [5, -3.6, 7, -3, 0.8, 'table'],
  // grandma's bedroom
  [12, 11, 17, 14.6, 0.7, 'bed'], [19.3, 6, 19.9, 9, 1.2, 'cabinet'], [8, 12, 9, 13, 1.0, 'chair'], [4, 14.3, 7, 14.9, 2.2, 'wardrobe'],
  // hallway
  [3.0, 3, 3.55, 4, 0.9, 'table'],
];
export const KEY_SPOTS = [
  [-16, -6], [-8, -6.5], [-17, -14],        // living room
  [-7, -1], [-16, 3],                       // kitchen
  [-8, 12], [-12, 9],                       // pantry
  [0, 6], [0, 13],                          // hallway
  [6, -6], [18, -6], [12, -13.5],           // dining room
  [10, 2], [17, 3],                         // bedroom
  [6, 7], [16, 7.5],                        // grandma's room
];
// Build 76: keys are HIDDEN. A pool of spots beside (and on top of) the furniture and
// tucked in along the walls; each round only G_SHOW of them get a key, picked at random.
// [x, z, y]. Keys lie on the floor (or on a table top), no beam, no glint.
export const G_SHOW = 30;     // build 78: three floors, so more keys out (and you need 12)

// ---- Build 78: UPSTAIRS and the BASEMENT ------------------------------------------------
// The extra floors are built off to the side (x +120 and x -120) so the AI's flat walking grid
// still works; the stairs move you between them (walk onto the steps). Same 40 x 30 m footprint,
// same hallway down the middle; the stairs are at the back of the hallway.
export const UP_DX = 120, BASE_DX = -120;
export const STAIR_E = { x0: 0.8, x1: 3.6, z0: 12.0, z1: HZ1 };    // ground: UP;   upstairs: DOWN
export const STAIR_W = { x0: -3.6, x1: -0.8, z0: 12.0, z1: HZ1 };  // ground: DOWN; basement: UP
const outer = () => [...wallZ(HZ0, HX0, HX1), ...wallZ(HZ1, HX0, HX1), ...wallX(HX0, HZ0, HZ1), ...wallX(HX1, HZ0, HZ1)];
export const WALLS_UP = [
  ...outer(),
  ...wallX(-HALL, HZ0, HZ1, [door(-9.5), door(1.5), door(10.5)]),   // bathroom, nursery, sewing room
  ...wallX(HALL, HZ0, HZ1, [door(-10.5), door(0.5), door(9.5)]),    // library, guest room, attic storage
  ...wallZ(-3, HX0, -HALL, [door(-16.5)]), ...wallZ(6, HX0, -HALL, [door(-8.5)]),
  ...wallZ(-4, HALL, HX1, [door(8.5)]), ...wallZ(5, HALL, HX1, [door(16.5)]),
];
export const FURN_UP = [
  // bathroom
  [-19.6, -14.6, -17.6, -13.4, 0.6, 'tub'], [-12, -14.6, -11.4, -14, 0.5, 'toilet'], [-8, -14.6, -7, -14.1, 0.9, 'sink'], [-19.7, -8, -19.2, -6, 1.8, 'cabinet'],
  // nursery
  [-18, 2, -16.5, 3.4, 1.0, 'crib'], [-18, -1.5, -16.5, -0.1, 1.0, 'crib'], [-10, 0, -9.2, 0.8, 0.9, 'chair'], [-6, 4, -5, 5, 0.6, 'crate'], [-14, 3.6, -12, 4.8, 0.6, 'table'],
  // sewing room
  [-16, 9, -12, 10.5, 0.8, 'table'], [-14.5, 11, -13.7, 11.8, 0.9, 'chair'], [-19.8, 8, -19.3, 13, 2.0, 'shelf'], [-7, 13.5, -5.5, 14.8, 0.8, 'crate'], [-12, 14.3, -9, 14.9, 2.2, 'wardrobe'], [-18, 13.4, -17.4, 14.2, 1.7, 'dummy'],
  // library
  [6, -14.8, 12, -14.3, 2.4, 'shelf'], [14, -14.8, 19.8, -14.3, 2.4, 'shelf'], [19.3, -12, 19.9, -6, 2.4, 'shelf'], [9, -10, 13, -8, 0.8, 'table'], [10, -7.6, 10.8, -6.8, 0.9, 'chair'],
  // guest bedroom
  [15, -3.6, 19.6, -0.5, 0.6, 'bed'], [19.2, 2, 19.9, 4.5, 2.2, 'wardrobe'], [6, 3.8, 7.5, 4.6, 0.8, 'table'],
  // attic storage
  [6, 13, 7.5, 14.5, 1.0, 'crate'], [9, 12.5, 10.2, 13.7, 0.7, 'crate'], [12, 7, 13.5, 8.5, 1.2, 'crate'], [16, 12, 18, 14.6, 0.6, 'bed'], [18.8, 6, 19.8, 9, 1.6, 'cabinet'], [14, 10, 15, 11, 0.9, 'crate'],
];
export const WALLS_BASE = [
  ...outer(),
  ...wallX(-HALL, HZ0, HZ1, [door(-9.5), door(1.5), door(9.5)]),    // laundry, wine cellar, doll room
  ...wallX(HALL, HZ0, HZ1, [door(-7.5), door(7.5)]),                 // boiler room, storage
  ...wallZ(-3, HX0, -HALL, [door(-12.5)]), ...wallZ(6, HX0, -HALL, [door(-10.5)]),
  ...wallZ(0, HALL, HX1, [door(12.5)]),
];
export const FURN_BASE = [
  // laundry
  [-19.6, -14.6, -18.6, -13.6, 1.0, 'washer'], [-18.4, -14.6, -17.4, -13.6, 1.0, 'washer'], [-12, -8, -9, -6.8, 0.9, 'table'], [-19.8, -10, -19.3, -5, 2.0, 'shelf'], [-6, -14.6, -4.6, -13.4, 0.7, 'crate'],
  // wine cellar
  [-19.8, -2, -19.3, 5, 2.2, 'shelf'], [-16, 5.3, -8, 5.8, 2.2, 'shelf'], [-14, -1, -13, 0, 1.0, 'barrel'], [-12, -1, -11, 0, 1.0, 'barrel'], [-8, 1, -7, 2, 1.0, 'barrel'],
  // the doll room
  [-14, 10, -11, 11.5, 0.7, 'table'], [-12.8, 12, -12, 12.8, 0.8, 'chair'], [-19.8, 8, -19.3, 14, 2.0, 'shelf'], [-6, 13.5, -4.5, 14.8, 0.9, 'crate'], [-9, 13, -6.5, 14.6, 0.5, 'bed'],
  // boiler room
  [15, -12, 19.5, -8, 2.6, 'boiler'], [7, -14.6, 8.5, -13.2, 1.0, 'crate'], [9, -5, 12, -3.8, 0.9, 'table'], [17, -3, 18, -2, 1.0, 'barrel'],
  // storage
  [6, 3, 7.5, 4.5, 1.2, 'crate'], [10, 5, 11.5, 6.5, 0.8, 'crate'], [15, 2, 17, 3.5, 1.4, 'crate'], [8, 10, 9.2, 11.2, 0.7, 'crate'], [13, 9, 15.5, 10.2, 1.0, 'crate'], [17.5, 12, 19.8, 14.8, 1.6, 'cabinet'], [5, 13.5, 6.2, 14.8, 1.0, 'barrel'],
];
const shiftBox = (dx) => ([x0, z0, x1, z1, ...rest]) => [x0 + dx, z0, x1 + dx, z1, ...rest];
const sbox = (s) => [s.x0, s.z0, s.x1, s.z1];
// Each floor: where it is, its walls and furniture (already moved into place), and what else is solid.
export const FLOORS = [
  { id: 'ground', name: 'GROUND FLOOR', dx: 0, walls: WALLS, furn: FURN, stairs: [STAIR_E, STAIR_W],
    extra: [...PANTRY.map((c) => [c.x - 1.1, c.z - 1.1, c.x + 1.1, c.z + 1.1]), ...PANTRY.map((c) => [c.lever.x - 0.15, c.lever.z - 0.1, c.lever.x + 0.15, c.lever.z + 0.1])] },
  { id: 'up', name: 'UPSTAIRS', dx: UP_DX, walls: WALLS_UP.map(shiftBox(UP_DX)), furn: FURN_UP.map(shiftBox(UP_DX)), stairs: [STAIR_E], extra: [] },
  { id: 'base', name: 'THE BASEMENT', dx: BASE_DX, walls: WALLS_BASE.map(shiftBox(BASE_DX)), furn: FURN_BASE.map(shiftBox(BASE_DX)), stairs: [STAIR_W], extra: [] },
].map((f) => ({ ...f, x0: f.dx + HX0, x1: f.dx + HX1, z0: HZ0, z1: HZ1, stairBoxes: f.stairs.map((st) => shiftBox(f.dx)(sbox(st))) }));
// Stairs: walk onto the steps (past the first one) and you come out at the other end.
const stair = (from, to, st, land) => ({ from, to, name: FLOORS[to].name, box: { x0: st.x0 + FLOORS[from].dx, x1: st.x1 + FLOORS[from].dx, z0: st.z0 + 0.3, z1: st.z1 }, go: [(st.x0 + st.x1) / 2 + FLOORS[from].dx, st.z0 + 0.8], land: [land[0] + FLOORS[to].dx, land[1]] });
export const STAIRS = [
  stair(0, 1, STAIR_E, [2.2, 10.6]), stair(1, 0, STAIR_E, [2.2, 10.6]),
  stair(0, 2, STAIR_W, [-2.2, 10.6]), stair(2, 0, STAIR_W, [-2.2, 10.6]),
];
// Lamp spots per floor [x, z, colour] (9 each; #4 flickers, #7 breathes).
export const LIGHT_SETS = [
  [[0, -11, 0xffb070], [-12, -9, 0xff9a50], [-12, 1.5, 0xc8d0a0], [-10, 10.5, 0x80a060], [0, 2, 0xffa060], [12, -10, 0xffb070], [12, 0.5, 0x9090c0], [12, 9, 0xff4020], [0, 12, 0xffa060]],
  [[0, -11, 0xffb070], [-12, -9, 0xb0d0c0], [-12, 1.5, 0xffb0c0], [-12, 10.5, 0xffc080], [0, 2, 0xffa060], [12, -10, 0xffb060], [12, 0.5, 0x8080c0], [12, 10, 0xff5030], [0, 12, 0xffa060]],
  [[0, -11, 0x90a080], [-12, -9, 0xa0b0b0], [-12, 1.5, 0xa08060], [-12, 10.5, 0xc08080], [0, 2, 0x90a080], [12, -8, 0xa09080], [12, 7, 0x8090a0], [16, -6, 0xff3010], [0, 12, 0x90a080]],
];
export const floorAt = (x) => { const i = FLOORS.findIndex((f) => x > f.x0 - 15 && x < f.x1 + 15); return i < 0 ? 0 : i; };

const inBox = (x, z, r, list) => list.some(([x0, z0, x1, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);
const solidOf = (f) => [...f.walls, ...f.furn.map(([x0, z0, x1, z1]) => [x0, z0, x1, z1]), ...f.extra];
const tallOf = (f) => [...f.walls, ...f.furn.filter((q) => q[4] > 1.0).map(([x0, z0, x1, z1]) => [x0, z0, x1, z1])];
export const ALL_TALL = FLOORS.flatMap(tallOf);
export const clearLine = (ax, az, bx, bz, list = ALL_TALL) => { for (let k = 1; k < 10; k++) { const f = k / 10; if (inBox(ax + (bx - ax) * f, az + (bz - az) * f, 0.05, list)) return false; } return true; };
// Hiding places on one floor: on top of low furniture, on the floor beside each piece, and along the walls.
function hideSpots(f, isGround) {
  const SOLID = [...solidOf(f), ...f.stairBoxes], TALL = tallOf(f), X0 = f.x0, X1 = f.x1;
  const navOpen = (cx, cz) => !inBox(cx, cz, 0.8, solidOf(f));   // the AI's 1 m grid (stairs aren't solid)
  // which grid cells the AI can actually walk to on this floor (from the bottom of the stairs / the start)
  const conn = new Set(), from = [Math.floor(isGround ? G_START.x : f.dx + (f.stairs[0].x0 + f.stairs[0].x1) / 2), Math.floor(10.6)];
  for (const q = [from]; q.length;) { const [i, j] = q.pop(), k = i * 1000 + j; if (conn.has(k) || i < X0 || i >= X1 || j < HZ0 || j >= HZ1 || !navOpen(i + 0.5, j + 0.5)) continue; conn.add(k); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  const out = [], near = (x, z) => out.some(([a, b]) => Math.hypot(a - x, b - z) < 1.6);
  // somewhere the AI can step to and walk straight over to the spot from
  const reachable = (x, z, rr = 1.3) => { for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) for (let j = Math.floor(z) - 1; j <= Math.floor(z) + 1; j++) { const cx = i + 0.5, cz = j + 0.5; if (Math.hypot(cx - x, cz - z) < rr && conn.has(i * 1000 + j) && clearLine(cx, cz, x, z, TALL)) return true; } return false; };
  const okSpot = (x, z, walkTo = true) => x > X0 + 0.4 && x < X1 - 0.4 && z > HZ0 + 0.4 && z < HZ1 - 0.4 && !(isGround && Math.abs(x) < HALL && z < -8) && !inBox(x, z, 0.5, f.stairBoxes) && !near(x, z) && (!walkTo || reachable(x, z));
  const floor = (x, z) => { if (okSpot(x, z) && !inBox(x, z, 0.35, SOLID)) { out.push([+x.toFixed(2), +z.toFixed(2), 0.02]); return true; } return false; };
  f.furn.forEach(([x0, z0, x1, z1, h, kind]) => {
    if (h > 1.2 || kind === 'sofa' || kind === 'tub' || kind === 'toilet' || kind === 'crib') return;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, e = Math.min(0.25, (x1 - x0) / 2, (z1 - z0) / 2);
    for (const [x, z, sx, sz] of [[cx, z0 + e, cx, z0 - 0.35], [cx, z1 - e, cx, z1 + 0.35], [x0 + e, cz, x0 - 0.35, cz], [x1 - e, cz, x1 + 0.35, cz]]) {
      if (sx > X0 + 0.4 && sx < X1 - 0.4 && sz > HZ0 + 0.4 && sz < HZ1 - 0.4 && !inBox(sx, sz, 0.3, SOLID) && okSpot(x, z, false) && reachable(x, z, 1.45)) { out.push([+x.toFixed(2), +z.toFixed(2), +(h + 0.02).toFixed(2)]); break; }
    }
  });
  f.furn.forEach(([x0, z0, x1, z1]) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = 0.45;
    for (const [x, z] of [[cx, z1 + g], [x1 + g, cz], [cx, z0 - g], [x0 - g, cz], [x0 + 0.3, z1 + g], [x1 - 0.3, z0 - g]]) if (floor(x, z)) break;
  });
  for (let x = X0 + 0.5; x < X1; x += 1) for (let z = HZ0 + 0.5; z < HZ1; z += 1) if (inBox(x, z, 0.6, f.walls) && !inBox(x, z, 0.4, f.walls)) floor(x, z);
  return out;
}
export const HIDE_KEYS = FLOORS.flatMap((f, i) => hideSpots(f, i === 0));
// Build 77: the woods around grandma's house. A few pines inside the front yard (solid, you
// can hide behind them) and a thick dark forest all round the outside. Seeded: the same for everyone.
export const YARD_TREES = [[-5.1, -16.6, 6.5], [5.0, -17.4, 7.2], [-5.35, -22.4, 5.8], [5.35, -22.3, 6.8]];
export const YARD_TREE_R = 0.25;
export const WOODS = (() => {
  let seed = 77;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const out = [];
  for (let k = 0; k < 900 && out.length < 170; k++) {
    const x = -45 + rnd() * 90, z = -50 + rnd() * 85;
    if (x > HX0 - 1.5 && x < HX1 + 1.5 && z > HZ0 - 1 && z < HZ1 + 1.5) continue;            // the house
    if (x > YARD.x0 - 1.2 && x < YARD.x1 + 1.2 && z > YARD.z0 - 1.2) continue;              // the yard
    const d = Math.min(Math.hypot(Math.max(0, Math.abs(x) - YARD.x1), Math.max(0, YARD.z0 - z)), 99);
    if (z < HZ0 && rnd() > 0.35 + 0.65 * Math.exp(-d / 14)) continue;                          // thickest near the yard
    if (out.some(([a, b]) => Math.hypot(a - x, b - z) < 2.2)) continue;
    out.push([+x.toFixed(2), +z.toFixed(2), +(6 + rnd() * 6).toFixed(2)]);
  }
  return out;
})();
export const G_SPEED = { s: 2.5, c: 3.4, lunge: 4.4 };

// ---- Drawing helpers ------------------------------------------------------------------
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  return t;
}
function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { m, c, ctx: c.getContext('2d'), tex };
}
const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

// Faded flowery wallpaper with water stains and scratches.
function wallpaper() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6a5a48'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(40,30,20,0.25)'; g.fillRect(x, 0, 3, h); }
    for (let y = 16; y < h; y += 42) for (let x = 16; x < w; x += 32) {
      const ox = (y / 42) % 2 ? 16 : 0;
      g.fillStyle = '#7a3a40'; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.beginPath(); g.arc(x + ox + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 0, 7); g.fill(); }
      g.fillStyle = '#c8a050'; g.beginPath(); g.arc(x + ox, y, 3, 0, 7); g.fill();
      g.strokeStyle = '#4a5a30'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + ox, y + 6); g.lineTo(x + ox + 6, y + 16); g.stroke();
    }
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(30,20,10,0.25)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h * 0.4, 20 + Math.random() * 30, 40 + Math.random() * 60, 0, 0, 7); g.fill(); }
    for (let k = 0; k < 8; k++) { g.strokeStyle = 'rgba(20,10,5,0.5)'; g.lineWidth = 1.5; const x = Math.random() * w, y = 120 + Math.random() * 100; g.beginPath(); for (let j = 0; j < 4; j++) { g.moveTo(x + j * 5, y); g.lineTo(x + j * 5 + 4, y + 40); } g.stroke(); }
  });
}
function floorboards() {
  return canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) { g.fillStyle = ['#3a2416', '#442a1a', '#34200f', '#3e2818'][(y / 32) % 4]; g.fillRect(0, y, w, 32); g.fillStyle = '#1a0e06'; g.fillRect(0, y, w, 2); const cut = (y * 37) % w; g.fillRect(cut, y, 2, 32); }
    for (let k = 0; k < 300; k++) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(Math.random() * w, Math.random() * h, 8 + Math.random() * 20, 1); }
  });
}

// ---- Grandma (an original design) ----------------------------------------------------
// A very tall, very thin old woman, bent over: grey bun, round glasses with red
// eyes glowing behind them, a long purple flowery nightdress, a knitted shawl,
// fluffy slippers, long bony fingers and a bloody meat cleaver.
export function makeCleaver() {
  const g = new THREE.Group();
  const steel = L(0xd0d4d8, { emissive: 0x2a2e32 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.16, 8), L(0x3a2010)); g.add(handle);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.13), steel); blade.position.set(0, 0.18, 0.035); g.add(blade);
  const blood = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.1, 0.07), L(0x6a0000)); blood.position.set(0, 0.22, 0.06); g.add(blood);
  return g;
}
export function makeGrandma(size = 1) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const add = (geo, mat, x, y, z, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const dressTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#4a2a5a'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k++) { const x = Math.random() * w, y = Math.random() * h; g.fillStyle = ['#b07090', '#d0b060', '#8090c0'][k % 3]; for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(x + Math.cos(j * 1.57) * 3, y + Math.sin(j * 1.57) * 3, 2.5, 0, 7); g.fill(); } }
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(60,0,0,0.5)'; g.beginPath(); g.ellipse(Math.random() * w, h * 0.5 + Math.random() * h * 0.5, 3 + Math.random() * 6, 4 + Math.random() * 10, 0, 0, 7); g.fill(); }
  }, [2, 2]);
  const dress = L(0xffffff, { map: dressTex }), skin = L(0xcfc2aa), shawl = L(0x5a6a50), hair = L(0xe4e2e8), slipper = L(0xd8a0b0), stock = L(0x3a3430);
  // legs (thin, in dark stockings) and fluffy slippers
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.12, 0.75, 0); body.add(g);
    add(new THREE.CylinderGeometry(0.045, 0.04, 0.75, 8), stock, 0, -0.37, 0, g);
    add(new THREE.SphereGeometry(0.09, 10, 8), slipper, 0, -0.74, 0.06, g).scale.set(0.9, 0.6, 1.7);
    return g;
  });
  // the upper body bends forward at the hips
  const upper = new THREE.Group(); upper.position.set(0, 0.85, 0); body.add(upper);
  // the skirt hangs from the hips to mid-shin (build 79: shorter and narrower, so you see her shuffling feet).
  // It hangs from a pivot at the hips so it can sway with her steps.
  const skirtPivot = new THREE.Group(); skirtPivot.position.set(0, 0.88, 0); body.add(skirtPivot);
  const skirt = add(new THREE.CylinderGeometry(0.19, 0.32, 0.62, 14, 1, true), new THREE.MeshLambertMaterial({ map: dressTex, side: THREE.DoubleSide }), 0, -0.31, 0, skirtPivot); skirt.scale.set(1, 1, 0.85);
  const torso = add(new THREE.CylinderGeometry(0.17, 0.2, 0.7, 12), dress, 0, 0.35, 0, upper); torso.scale.z = 0.8;
  const wrap = add(new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), shawl, 0, 0.62, -0.02, upper); wrap.scale.set(1.05, 0.7, 0.9);
  for (let k = 0; k < 7; k++) add(new THREE.ConeGeometry(0.025, 0.12, 4), shawl, -0.21 + k * 0.07, 0.55, 0.18, upper).rotation.x = Math.PI;   // shawl tassels
  // neck and head (the head pokes forward, vulture-like)
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 8), skin, 0, 0.8, 0.06, upper).rotation.x = 0.6;
  const head = new THREE.Group(); head.position.set(0, 0.95, 0.15); upper.add(head);
  add(new THREE.SphereGeometry(0.15, 16, 12), skin, 0, 0, 0, head).scale.set(0.95, 1.1, 1);
  const faceTex = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(90,60,40,0.7)'; g.lineWidth = 2;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(70, 50 + k * 9); g.quadraticCurveTo(128, 42 + k * 9, 186, 50 + k * 9); g.stroke(); }   // forehead wrinkles
    for (const x of [86, 170]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x - 30, 120 + k * 6); g.lineTo(x - 44, 116 + k * 9); g.stroke(); }
    g.fillStyle = '#3a0a0a'; g.beginPath(); g.moveTo(66, 172); g.quadraticCurveTo(128, 232, 190, 172); g.quadraticCurveTo(128, 196, 66, 172); g.fill();   // a wide, thin grin
    g.fillStyle = '#d8cc9a';
    for (let k = 0; k < 7; k++) { const x = 84 + k * 15, y = 180 + Math.sin(k / 6 * Math.PI) * 10; g.fillRect(x - 3, y, 7, 9 + (k % 2) * 4); }   // a few long crooked teeth
    g.strokeStyle = 'rgba(90,60,40,0.8)'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 66, 172); g.lineTo(128 + s * 80, 200); g.stroke(); }
  });
  faceTex.wrapS = faceTex.wrapT = THREE.ClampToEdgeWrapping;
  add(new THREE.SphereGeometry(0.152, 16, 12, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.18, Math.PI * 0.64), new THREE.MeshLambertMaterial({ map: faceTex, transparent: true }), 0, 0, 0, head).scale.set(0.95, 1.1, 1);
  add(new THREE.ConeGeometry(0.03, 0.09, 6), skin, 0, 0.0, 0.16, head).rotation.x = Math.PI / 2 + 0.3;   // a long hooked nose
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff2010 });
  for (const x of [-0.05, 0.05]) add(new THREE.SphereGeometry(0.016, 8, 6), eyeM, x, 0.04, 0.13, head);
  const glassM = L(0x8a7a50);
  for (const x of [-0.055, 0.055]) add(new THREE.TorusGeometry(0.04, 0.006, 6, 16), glassM, x, 0.04, 0.15, head);
  add(new THREE.BoxGeometry(0.03, 0.006, 0.006), glassM, 0, 0.045, 0.155, head);
  add(new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, -0.02, head).scale.set(1.0, 1.12, 1.04);   // thin grey hair, pulled back
  add(new THREE.SphereGeometry(0.08, 10, 8), hair, 0, 0.12, -0.15, head);   // the bun
  add(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 4), L(0x404040), 0.02, 0.14, -0.16, head).rotation.z = 1.2;   // a hairpin (a knitting needle)
  // long thin arms with long bony fingers
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.22, 0.6, 0.02); upper.add(g);
    add(new THREE.CylinderGeometry(0.045, 0.04, 0.9, 8), shawl, 0, -0.42, 0, g);
    add(new THREE.SphereGeometry(0.05, 8, 6), skin, 0, -0.9, 0, g).scale.set(1, 1.1, 0.7);
    for (let k = 0; k < 4; k++) { const f = add(new THREE.CylinderGeometry(0.008, 0.006, 0.15, 4), skin, -0.03 + k * 0.02, -1.0, 0.01, g); f.rotation.x = 0.2; }
    return { g, s };
  });
  // THE CLEAVER in her right hand (arms[0]: she faces +z, so her right is -x)
  const cleaver = makeCleaver(); cleaver.scale.setScalar(1.6); cleaver.position.set(0, -0.98, 0.02); cleaver.rotation.x = Math.PI; arms[0].g.add(cleaver);
  root.scale.setScalar(size * 1.15);   // about 2.2 m tall even bent over
  let t = 0, slashT = 0, hunch = 0.35;
  return {
    root, head,
    get riding() { return false; },
    slash() { slashT = 0.55; },
    update(dt, pos, heading, speed) {
      t += dt * (1.2 + speed * 2.4);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      slashT = Math.max(0, slashT - dt);
      const chase = speed > 3.0, mv = Math.min(1, speed / 1.2);
      // shuffling: bent over. Chasing: bent right down, scuttling, arms reaching out.
      hunch += ((chase ? 1.0 : 0.35) - hunch) * Math.min(1, dt * 4);
      upper.rotation.x = hunch;
      body.position.y = Math.abs(Math.sin(t * 2)) * (chase ? 0.07 : 0.03) * mv - (chase ? 0.12 : 0);
      // build 79: a proper walk - long shuffling steps, a side-to-side waddle, the hem swinging
      const stride = chase ? 0.9 : 0.55, step = Math.sin(t * 2);
      legs[0].rotation.x = step * stride * mv; legs[1].rotation.x = -step * stride * mv;
      legs[0].position.y = 0.75 + Math.max(0, Math.cos(t * 2)) * 0.05 * mv; legs[1].position.y = 0.75 + Math.max(0, -Math.cos(t * 2)) * 0.05 * mv;   // lift the foot that swings through
      body.rotation.z = Math.cos(t * 2) * (chase ? 0.05 : 0.08) * mv;
      skirtPivot.rotation.x = -Math.abs(step) * 0.12 * mv - (chase ? 0.15 : 0);
      skirtPivot.rotation.z = -Math.cos(t * 2) * 0.1 * mv;
      for (const a of arms) {
        if (chase) { a.g.rotation.x = -1.6 + Math.sin(t * 4 + a.s) * 0.35; a.g.rotation.z = a.s * 0.25; }
        else { a.g.rotation.x = -0.2 + Math.sin(t * 0.8 + a.s) * 0.12; a.g.rotation.z = a.s * 0.08; }
      }
      if (!chase) arms[0].g.rotation.x = -0.9 + Math.sin(t * 0.6) * 0.1;   // the cleaver held ready
      if (slashT > 0) { const k = 1 - slashT / 0.55; arms[0].g.rotation.x = k < 0.35 ? -3.0 : -3.0 + (k - 0.35) / 0.65 * 2.8; arms[0].g.rotation.z = -0.3; }
      head.rotation.x = -hunch * 0.9;   // she keeps looking at you even bent over
      head.rotation.z = Math.sin(t * 0.4) * 0.3 + (Math.random() < 0.012 ? 0.6 : 0);   // a slow tilt, and a twitch
      eyeM.color.setHex(chase || Math.sin(t * 0.7) > 0.9 ? 0xff2010 : 0x801008);
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// ---- The house -------------------------------------------------------------------------
export function buildGrandmaHouse(scene) {
  const O = GRANNY_ORIGIN;
  const group = new THREE.Group(); group.position.copy(O); group.visible = false; scene.add(group);
  const colliders = [];
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const pending = new Map();
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz)), one));
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const solid = (x0, y0, z0, x1, y1, z1) => { const c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; colliders.push(c); return c; };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => { if (isSolid) solid(x0, y0, z0, x1, y1, z1); if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // floor, ceiling, the front yard
  const fb = floorboards(); fb.repeat.set(10, 8);
  const concTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#3a3836'; g.fillRect(0, 0, w, h); for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${k % 2 ? 20 : 90},${k % 2 ? 18 : 84},${k % 2 ? 16 : 76},0.25)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(20,30,20,0.12)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 10, 4 + Math.random() * 8, 0, 0, 7); g.fill(); } }, [8, 6]);
  const floorM = L(0xffffff, { map: fb }), concM = L(0xffffff, { map: concTex });
  for (const f of FLOORS) {
    box(f.x0, -1, HZ0, f.x1, 0, HZ1, f.id === 'base' ? concM : floorM);
    place(new THREE.BoxGeometry(HX1 - HX0, 0.2, HZ1 - HZ0), L(f.id === 'base' ? 0x1e1c1a : 0x2a2420), f.dx, WALL_H + 0.1, 0);
  }
  const grass = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#1a2414'; g.fillRect(0, 0, w, h); for (let k = 0; k < 400; k++) { g.fillStyle = ['#223018', '#141c10', '#2a3a1e'][k % 3]; g.fillRect(Math.random() * w, Math.random() * h, 1, 4); } }, [4, 3]);
  box(YARD.x0 - 1, -1, YARD.z0 - 1, YARD.x1 + 1, 0, YARD.z1, L(0xffffff, { map: grass }));
  const picket = L(0x9a9488);
  box(YARD.x0 - 0.1, 0, YARD.z0, YARD.x0, 1.1, YARD.z1, picket); box(YARD.x1, 0, YARD.z0, YARD.x1 + 0.1, 1.1, YARD.z1, picket);
  box(YARD.x0 - 0.1, 0, YARD.z0 - 0.1, YARD.x1 + 0.1, 1.1, YARD.z0, picket);
  place(new THREE.BoxGeometry(1.6, 0.04, YARD.z1 - YARD.z0), L(0x5a5650), 0, 0.02, (YARD.z0 + YARD.z1) / 2);   // the path

  // build 77: the woods. The forest floor (just under the yard's grass), then pines.
  place(new THREE.BoxGeometry(100, 0.2, 100), L(0xffffff, { map: grass }), 0, -0.12, -12);
  const trunkM = L(0x22180f), needlesA = L(0x0f1f14), needlesB = L(0x15281a);
  const pine = (x, z, h, i) => {
    place(new THREE.CylinderGeometry(0.12, 0.25, h * 0.5, 6), trunkM, x, h * 0.25, z);
    for (let k = 0; k < 3; k++) { const r = (1.6 - k * 0.42) * (h / 7), ch = h * (0.42 - k * 0.06); place(new THREE.ConeGeometry(r, ch, 7), k % 2 ? needlesB : needlesA, x, h * (0.3 + k * 0.2) + ch / 2, z, 0, i + k, 0); }
  };
  YARD_TREES.forEach(([x, z, h], i) => { solid(x - YARD_TREE_R, 0, z - YARD_TREE_R, x + YARD_TREE_R, h, z + YARD_TREE_R); pine(x, z, h, i); });
  WOODS.forEach(([x, z, h], i) => pine(x, z, h, i + 7));

  // walls (wallpaper inside, a dado rail)
  const wp = wallpaper();
  const wallM = L(0xffffff, { map: wp });
  const wallC = new THREE.MeshLambertMaterial({ map: (() => { const t = concTex.clone(); t.repeat.set(1, 1); t.needsUpdate = true; return t; })() });
  for (const f of FLOORS) for (const [x0, z0, x1, z1] of f.walls) {
    box(x0, 0, z0, x1, WALL_H, z1, null);
    const geo = new THREE.BoxGeometry(x1 - x0, WALL_H, z1 - z0);
    // stretch the wallpaper so its pattern stays the same size on every wall
    const len = Math.max(x1 - x0, z1 - z0), uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len / 2.5, uv.getY(k) * WALL_H / 2.5);
    place(geo, f.id === 'base' ? wallC : wallM, (x0 + x1) / 2, WALL_H / 2, (z0 + z1) / 2);
    if (f.id !== 'base') place(new THREE.BoxGeometry(x1 - x0 + 0.04, 0.08, z1 - z0 + 0.04), L(0x3a2414), (x0 + x1) / 2, 0.95, (z0 + z1) / 2);
  }
  // the outside of the house, seen from the yard
  place(new THREE.BoxGeometry(HX1 - HX0 + 0.4, 5, 0.1), L(0x4a4038), 0, 2.5, HZ0 - 0.16);
  place(new THREE.ConeGeometry(16, 6, 4, 1), L(0x201a18), 0, 8, 0, 0, Math.PI / 4);   // the roof, over the top
  // door frames
  const frameM = L(0x2a1a0e);
  const gapsX = [[-HALL, -9.5], [-HALL, 1.5], [-HALL, 10.5], [HALL, -10.5], [HALL, 0.5], [HALL, 10.5]];
  for (const [x, z] of gapsX) { place(new THREE.BoxGeometry(0.3, 0.12, 2.2), frameM, x, 2.3, z); }
  const gapsZ = [[-12.5, -3], [-10.5, 6], [12.5, -4], [14.5, 5]];
  for (const [x, z] of gapsZ) { place(new THREE.BoxGeometry(2.2, 0.12, 0.3), frameM, x, 2.3, z); }

  // furniture
  const wood = L(0x4a2e1a), darkWood = L(0x2e1c10), fabric = L(0x5a2a2a), linen = L(0xa89a88), metal = L(0x6a6a6a), white = L(0xc8c0b0);
  const porcelain = L(0xd8d4cc), rust = L(0x5a3420);
  for (const [x0, z0, x1, z1, h, kind] of FLOORS.flatMap((f) => f.furn)) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0;
    if (kind === 'sofa') { box(x0, 0, z0, x1, 0.45, z1, fabric); box(x0, 0.45, z0, x1, h, z0 + 0.25, fabric, false); box(x0, 0.45, z0, x0 + 0.25, 0.65, z1, fabric, false); box(x1 - 0.25, 0.45, z0, x1, 0.65, z1, fabric, false); }
    else if (kind === 'table') { box(x0, h - 0.06, z0, x1, h, z1, wood, false); solid(x0, 0, z0, x1, h, z1); for (const [lx, lz] of [[x0 + 0.08, z0 + 0.08], [x1 - 0.08, z0 + 0.08], [x0 + 0.08, z1 - 0.08], [x1 - 0.08, z1 - 0.08]]) place(new THREE.BoxGeometry(0.06, h - 0.06, 0.06), darkWood, lx, (h - 0.06) / 2, lz); }
    else if (kind === 'chair') { box(x0, 0.4, z0, x1, 0.48, z1, wood, false); solid(x0, 0, z0, x1, h, z1); place(new THREE.BoxGeometry(wx, h - 0.48, 0.06), wood, cx, (h + 0.48) / 2, z1 - 0.03); for (const [lx, lz] of [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05], [x0 + 0.05, z1 - 0.05], [x1 - 0.05, z1 - 0.05]]) place(new THREE.BoxGeometry(0.04, 0.4, 0.04), darkWood, lx, 0.2, lz); }
    else if (kind === 'bed') { box(x0, 0, z0, x1, 0.35, z1, darkWood); box(x0 + 0.05, 0.35, z0 + 0.05, x1 - 0.05, h, z1 - 0.05, linen, false); place(new THREE.BoxGeometry(wx * 0.3, 0.12, wz * 0.6), white, x1 - wx * 0.2, h + 0.06, cz); place(new THREE.BoxGeometry(0.08, 1.2, wz), darkWood, x1 - 0.04, 0.6, cz); }
    else if (kind === 'fridge') { box(x0, 0, z0, x1, h, z1, white); place(new THREE.BoxGeometry(0.04, 0.4, 0.04), metal, x0 - 0.02, 1.2, cz); }
    else if (kind === 'stove') { box(x0, 0, z0, x1, h, z1, L(0x2a2a2a)); for (const k of [-1, 1]) place(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 12), metal, cx + k * 0.3, h + 0.01, cz); place(new THREE.CylinderGeometry(0.15, 0.13, 0.2, 12), metal, cx - 0.3, h + 0.12, cz); }
    else if (kind === 'fireplace') { box(x0, 0, z0, x1, h, z1, L(0x5a3a30)); place(new THREE.BoxGeometry(0.1, 0.6, 1.2), L(0x0a0604), x1 + 0.01, 0.4, cz); }
    else if (kind === 'clock') { box(x0, 0, z0, x1, h, z1, darkWood); place(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), white, cx, h - 0.4, z1 + 0.02, Math.PI / 2); }
    else if (kind === 'counter') { box(x0, 0, z0, x1, h - 0.05, z1, wood); box(x0 - 0.02, h - 0.05, z0 - 0.02, x1 + 0.02, h, z1 + 0.02, L(0x8a8478), false); }
    else if (kind === 'crate') box(x0, 0, z0, x1, h, z1, L(0x6a4a2a));
    else if (kind === 'tub') { box(x0, 0, z0, x1, h, z1, porcelain); place(new THREE.BoxGeometry(wx - 0.2, 0.02, wz - 0.2), L(0x3a1010), cx, h + 0.005, cz); }   // full of something dark
    else if (kind === 'toilet' || kind === 'sink' || kind === 'washer') { box(x0, 0, z0, x1, h, z1, porcelain); if (kind === 'washer') place(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 16), L(0x202428), cx, 0.55, z1 + 0.01, Math.PI / 2); }
    else if (kind === 'crib') { box(x0, 0, z0, x1, 0.4, z1, wood); for (let k = 0; k <= 6; k++) { const f = k / 6; place(new THREE.BoxGeometry(0.03, h - 0.4, 0.03), wood, x0 + f * wx, (h + 0.4) / 2, z0); place(new THREE.BoxGeometry(0.03, h - 0.4, 0.03), wood, x0 + f * wx, (h + 0.4) / 2, z1); } solid(x0, 0, z0, x1, h, z1); }
    else if (kind === 'dummy') { solid(x0, 0, z0, x1, h, z1); place(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), metal, cx, 0.45, cz); place(new THREE.CylinderGeometry(0.2, 0.14, 0.7, 10), fabric, cx, 1.2, cz); place(new THREE.SphereGeometry(0.1, 8, 6), linen, cx, 1.62, cz); }
    else if (kind === 'barrel') { solid(x0, 0, z0, x1, h, z1); place(new THREE.CylinderGeometry(wx / 2, wx / 2 * 0.9, h, 12), L(0x4a2c18), cx, h / 2, cz); for (const y of [0.15, h - 0.15]) place(new THREE.CylinderGeometry(wx / 2 + 0.01, wx / 2 + 0.01, 0.05, 12), metal, cx, y, cz); }
    else if (kind === 'boiler') { box(x0, 0, z0, x1, h, z1, rust); place(new THREE.CylinderGeometry(0.12, 0.12, WALL_H - h, 8), rust, cx, (h + WALL_H) / 2, cz); place(new THREE.BoxGeometry(0.5, 0.3, 0.05), L(0xff5010, { emissive: 0xa02000 }), cx, 0.6, z1 + 0.03); }
    else box(x0, 0, z0, x1, h, z1, kind === 'shelf' ? wood : kind === 'wardrobe' ? darkWood : wood);
    // things on shelves: jars, books
    if (kind === 'shelf') for (let k = 0; k < 10; k++) place(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), L([0x6a5a30, 0x803020, 0x405a30][k % 3]), x0 + 0.3 + (k % 5) * (wx - 0.6) / 4, 0.6 + Math.floor(k / 5) * 0.8, cz + (wz > wx ? (k % 5) * 0.4 - 0.8 : 0));
  }
  // rugs, portraits, lamps
  place(new THREE.BoxGeometry(5, 0.01, 4), L(0x5a1a1a), -11, 0.006, -9.5);
  place(new THREE.BoxGeometry(2.6, 0.01, 22), L(0x3a1a2a), 0, 0.006, 2);
  const portraitTex = canvasTex(128, 160, (g, w, h) => {
    g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a4a3a'; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#c8b8a0'; g.beginPath(); g.ellipse(w / 2, 60, 26, 32, 0, 0, 7); g.fill();
    g.fillStyle = '#9a9690'; g.beginPath(); g.ellipse(w / 2, 40, 30, 18, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#ff2010'; g.fillRect(w / 2 - 14, 58, 6, 4); g.fillRect(w / 2 + 8, 58, 6, 4);
    g.fillStyle = '#4a2a5a'; g.fillRect(w / 2 - 34, 96, 68, 54);
  });
  const portraitM = new THREE.MeshLambertMaterial({ map: portraitTex });
  for (const [x, z, ry] of [[-HALL + 0.12, -4, Math.PI / 2], [-HALL + 0.12, 6, Math.PI / 2], [HALL - 0.12, -5, -Math.PI / 2], [HALL - 0.12, 6, -Math.PI / 2], [0, HZ1 - 0.12, Math.PI]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), portraitM); p.position.set(x, 1.8, z); p.rotation.y = ry; group.add(p);
  }
  // blood: a trail from the kitchen to the pantry, and a smear by grandma's bed
  const bloodM = new THREE.MeshBasicMaterial({ color: 0x3a0404 });
  for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.15 + Math.random() * 0.2, 10), bloodM); m.rotation.x = -Math.PI / 2; m.position.set(-11 + Math.sin(k) * 1.2, 0.012, 2.5 + k * 0.6); group.add(m); }
  const smear = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.6), bloodM); smear.rotation.x = -Math.PI / 2; smear.position.set(11, 0.012, 10); group.add(smear);

  // the pantry cells and their levers
  const barM = L(0x3a3a3a), leverBase = L(0x2a2a2a);
  const levers = [];
  for (const c of PANTRY) {
    const H = 2.3, hw = 1.1;
    for (let k = 0; k <= 8; k++) { const f = -hw + k * hw / 4; place(new THREE.CylinderGeometry(0.02, 0.02, H, 5), barM, c.x + f, H / 2, c.z - hw); place(new THREE.CylinderGeometry(0.02, 0.02, H, 5), barM, c.x + f, H / 2, c.z + hw); place(new THREE.CylinderGeometry(0.02, 0.02, H, 5), barM, c.x + hw, H / 2, c.z + f); place(new THREE.CylinderGeometry(0.02, 0.02, H, 5), barM, c.x - hw, H / 2, c.z + f); }
    place(new THREE.BoxGeometry(hw * 2, 0.06, hw * 2), barM, c.x, H, c.z);
    solid(c.x - hw, 0, c.z - hw - 0.04, c.x + hw, H, c.z - hw + 0.04); solid(c.x - hw, 0, c.z + hw - 0.04, c.x + hw, H, c.z + hw + 0.04); solid(c.x + hw - 0.04, 0, c.z - hw, c.x + hw + 0.04, H, c.z + hw); solid(c.x - hw - 0.04, 0, c.z - hw, c.x - hw + 0.04, H, c.z + hw);
    const lv = c.lever;
    place(new THREE.BoxGeometry(0.3, 0.8, 0.2), leverBase, lv.x, 0.4, lv.z);
    solid(lv.x - 0.15, 0, lv.z - 0.1, lv.x + 0.15, 0.8, lv.z + 0.1);
    const arm = new THREE.Group(); arm.position.set(lv.x, 0.8, lv.z); group.add(arm);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6), barM); stick.position.y = 0.2; arm.add(stick);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 })); knob.position.y = 0.42; arm.add(knob);
    levers.push({ arm, knob });
  }
  // the front door (swings open when you have the keys)
  const doorM = L(0x3a1e10);
  const frontDoor = new THREE.Group(); frontDoor.position.set(FRONT_DOOR.x0, 0, HZ0); group.add(frontDoor);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(FRONT_DOOR.x1 - FRONT_DOOR.x0, 2.4, 0.08), doorM); slab.position.set((FRONT_DOOR.x1 - FRONT_DOOR.x0) / 2, 1.2, 0); frontDoor.add(slab);
  const knobF = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), L(0xc0a040)); knobF.position.set(FRONT_DOOR.x1 - FRONT_DOOR.x0 - 0.3, 1.0, 0.07); frontDoor.add(knobF);
  for (let k = 0; k < 3; k++) { const lock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), L(0xb09030)); lock.position.set(FRONT_DOOR.x1 - FRONT_DOOR.x0 - 0.3, 1.3 + k * 0.25, 0.07); frontDoor.add(lock); }
  place(new THREE.BoxGeometry(FRONT_DOOR.x1 - FRONT_DOOR.x0 + 0.4, 0.3, 0.3), frameM, 0, 2.55, HZ0);
  const gateBox = { min: W(FRONT_DOOR.x0, 0, HZ0 - 0.2), max: W(FRONT_DOOR.x1, 2.6, HZ0 + 0.2) };

  // lights: a few dim lamps (one flickers). Build 78: there's one set of 9 lights; they jump to
  // whichever floor you're on (same number of lights = no stutter when you change floors).
  const lights = [], lampShade = L(0x6a5a40, { side: THREE.DoubleSide });
  FLOORS.forEach((f, fi) => LIGHT_SETS[fi].forEach(([x, z]) => place(new THREE.CylinderGeometry(0.18, 0.28, 0.2, 10, 1, true), lampShade, x + f.dx, WALL_H - 0.4, z)));
  for (const [x, z, c] of LIGHT_SETS[0]) { const l = new THREE.PointLight(c, 5, 11, 1.6); l.position.set(x, WALL_H - 0.5, z); group.add(l); lights.push(l); }
  let lightFloor = 0;
  const setFloor = (fi) => { if (fi === lightFloor || !LIGHT_SETS[fi]) return; lightFloor = fi; LIGHT_SETS[fi].forEach(([x, z, c], k) => { lights[k].position.set(x + FLOORS[fi].dx, WALL_H - 0.5, z); lights[k].color.setHex(c); }); };

  // build 78: the stairs. Up = steps climbing into a dark gap in the ceiling; down = a dark
  // stairwell in the floor with a railing. Walk onto them to change floors.
  const stepM = L(0x3a2414), holeM = new THREE.MeshBasicMaterial({ color: 0x020101 }), railM = L(0x2a1a0e);
  const upStairs = (st, dx) => {
    const wx = st.x1 - st.x0, cx = (st.x0 + st.x1) / 2 + dx, n = 10, run = (st.z1 - st.z0) / n;
    for (let k = 0; k < n; k++) { const z = st.z0 + k * run; place(new THREE.BoxGeometry(wx, 0.3, st.z1 - z), stepM, cx, k * 0.3 + 0.15, (z + st.z1) / 2); }
    place(new THREE.BoxGeometry(wx, 0.02, 1.6), holeM, cx, WALL_H - 0.01, st.z1 - 0.8);
  };
  const downStairs = (st, dx) => {
    const wx = st.x1 - st.x0, cx = (st.x0 + st.x1) / 2 + dx, dz = st.z1 - st.z0;
    place(new THREE.BoxGeometry(wx, 0.01, dz), holeM, cx, 0.006, (st.z0 + st.z1) / 2);
    for (let k = 0; k < 5; k++) place(new THREE.BoxGeometry(wx, 0.012, 0.06), L([0x3a2414, 0x2a1a0e, 0x1a100a, 0x100a06, 0x080404][k]), cx, 0.008, st.z0 + 0.1 + k * 0.32);
    const side = st.x0 > 0 ? st.x0 : st.x1;   // the open side (the other side is the hallway wall)
    for (let z = st.z0 + 0.4; z < st.z1; z += 0.6) place(new THREE.BoxGeometry(0.05, 1.0, 0.05), railM, side + dx, 0.5, z);
    place(new THREE.BoxGeometry(0.08, 0.06, dz - 0.3), railM, side + dx, 1.0, (st.z0 + st.z1) / 2 + 0.15);
  };
  upStairs(STAIR_E, 0); downStairs(STAIR_W, 0); downStairs(STAIR_E, UP_DX); upStairs(STAIR_W, BASE_DX);
  for (const [st, dx, txt] of [[STAIR_E, 0, 'UPSTAIRS \u25B2'], [STAIR_W, 0, 'BASEMENT \u25BC'], [STAIR_E, UP_DX, 'DOWNSTAIRS \u25BC'], [STAIR_W, BASE_DX, 'UPSTAIRS \u25B2']]) {
    const sg = canvasPlane(2.4, 0.5, 256);
    sg.ctx.fillStyle = '#140c06'; sg.ctx.fillRect(0, 0, 256, 54); sg.ctx.fillStyle = '#d8b070'; sg.ctx.font = 'bold 30px serif'; sg.ctx.textAlign = 'center'; sg.ctx.fillText(txt, 128, 38); sg.tex.needsUpdate = true;
    sg.m.position.set((st.x0 + st.x1) / 2 + dx, 2.75, st.z0 - 0.05); sg.m.rotation.y = Math.PI; group.add(sg.m);
  }
  // the basement: bloody drips and a trail down the hallway; upstairs: a little blood in the bathroom
  const dripM = new THREE.MeshBasicMaterial({ color: 0x3a0404 });
  for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.1 + (k % 3) * 0.08, 10), dripM); m.rotation.x = -Math.PI / 2; m.position.set(BASE_DX + Math.sin(k * 1.7) * 1.2, 0.012, -12 + k * 1.7); group.add(m); }
  for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.12 + (k % 2) * 0.1, 10), dripM); m.rotation.x = -Math.PI / 2; m.position.set(UP_DX - 17 + k * 0.5, 0.012, -12.8 + Math.sin(k) * 0.4); group.add(m); }
  group.add(new THREE.HemisphereLight(0x404860, 0x1a1008, 0.9));

  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  // the keys: old brass keys, hidden (build 76): lying on the floor or a table top, dull, no beam
  const keyM = new THREE.MeshLambertMaterial({ color: 0x9a7a30, emissive: 0x1a1004 });
  const tickets = HIDE_KEYS.map(([x, z, y], i) => {
    const g = new THREE.Group(); g.position.set(x, y + 0.015, z); group.add(g);
    const k = new THREE.Group(); k.rotation.set(-Math.PI / 2, 0, (i * 1.9) % 6.28); g.add(k);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 14), keyM); ring.position.y = 0.1; k.add(ring);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.02), keyM); shaft.position.y = -0.04; k.add(shaft);
    for (const yy of [-0.1, -0.06]) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.02), keyM); tooth.position.set(0.025, yy, 0); k.add(tooth); }
    return g;
  });
  // signs: over the front door (inside) and on grandma's door
  const signs = [];
  for (const [x, y, z, ry, w] of [[0, 2.85, HZ0 + 0.12, 0, 3.0], [HALL - 0.12, 2.75, 10.5, -Math.PI / 2, 2.0]]) {
    const sg = canvasPlane(w, w * 0.28, 512); sg.m.position.set(x, y, z); sg.m.rotation.y = ry; group.add(sg.m); signs.push(sg);
  }
  const hubArch = makeArch(0x4080ff); hubArch.group.position.set(HUB_ARCH.x + 0.12, 0, HUB_ARCH.z); hubArch.group.rotation.y = Math.PI / 2; group.add(hubArch.group);
  const hubSign = canvasPlane(1.6, 0.4, 256);
  hubSign.ctx.fillStyle = '#0a1020'; hubSign.ctx.fillRect(0, 0, 256, 64); hubSign.ctx.fillStyle = '#a0c8ff'; hubSign.ctx.font = 'bold 34px sans-serif'; hubSign.ctx.textAlign = 'center'; hubSign.ctx.fillText('BACK TO HUB', 128, 44); hubSign.tex.needsUpdate = true;
  hubSign.m.position.set(HUB_ARCH.x + 0.55, 2.95, HUB_ARCH.z); hubSign.m.rotation.y = Math.PI / 2; group.add(hubSign.m);
  let open = 0;
  return {
    O, W, group, colliders, gateBox, tickets, signs, levers, lights, setFloor,
    atHub(lh) { return Math.abs(lh.z - HUB_ARCH.z) < 0.9 && lh.x < HUB_ARCH.x + 0.45 && lh.x > HUB_ARCH.x - 0.25; },   // build 76: hallway side only (the living room is behind this wall)
    pad: { visible: false, material: {} }, padSign: { m: { visible: false } },
    setGate(o) { this.gateTarget = o ? 1 : 0; },
    tick(t, dt) {
      open += ((this.gateTarget || 0) - open) * Math.min(1, dt * 1.5);
      frontDoor.rotation.y = -open * 1.6;
      hubArch.tick(t);
      lights[4].intensity = Math.random() < 0.06 ? 0.4 : 5;      // the hallway lamp flickers
      lights[7].intensity = 3 + Math.sin(t * 1.3) * 1.5;         // grandma's red lamp breathes
    },
  };
}

// ---- The level (what Carnival needs to run this house) ------------------------------
function grannySign(sg, si, st, clock, Lv) {
  const g = sg.ctx, Wd = sg.c.width, Hd = sg.c.height;
  g.fillStyle = '#1a100a'; g.fillRect(0, 0, Wd, Hd);
  g.strokeStyle = '#7a5a30'; g.lineWidth = 8; g.strokeRect(4, 4, Wd - 8, Hd - 8);
  g.textAlign = 'center';
  if (si === 1) { g.font = 'italic bold 52px serif'; g.fillStyle = '#c8a070'; g.fillText("Grandma's room", Wd / 2, Hd * 0.45); g.font = '30px serif'; g.fillStyle = '#a06040'; g.fillText('knock first, dearie', Wd / 2, Hd * 0.8); return; }
  g.font = 'bold 34px serif'; g.fillStyle = '#e0c080'; g.fillText(st.open ? 'THE DOOR IS OPEN - RUN' : 'FRONT DOOR', Wd / 2, Hd * 0.36);
  g.font = 'bold 44px sans-serif'; g.fillStyle = '#ffffff';
  g.fillText(st.ph === 'warm' ? `STARTS IN ${clock}` : st.ph === 'play' ? `KEYS ${Math.min(st.tk, Lv.need)}/${Lv.need}  ·  ${clock}` : st.wn === 's' ? 'SOMEONE GOT OUT!' : 'GRANDMA WINS', Wd / 2, Hd * 0.78);
}
export const GRANDMA_LEVEL = {
  id: 'granny', net: 'gm',
  b: { x0: HX0, x1: HX1, z0: HZ0, z1: HZ1 }, nav: GRANNY_NAV,
  spots: HIDE_KEYS, hide: G_SHOW, need: G_NEED, playTime: 420, gateTime: 60, floors: FLOORS, stairs: STAIRS,
  gate: FRONT_DOOR, outArea: YARD, start: G_START, home: G_HOME, cages: PANTRY,
  speed: G_SPEED, chase: 14, human: false, pad: new THREE.Vector3(0, 0, -100), padR: 0,
  makeMonster: () => makeGrandma(1), bells: false,
  text: {
    title: "ESCAPE GRANDMA'S HOUSE", short: "GRANDMA'S", place: "grandma's house", items: 'keys', door: 'the FRONT DOOR',
    monster: 'GRANDMA', lair: 'Grandma is in her room... for now', hint: 'The keys are hidden. Be quiet.',
    caught: ['GRANDMA CHOPPED YOU UP!', 'You wake up locked in the pantry...', 'A friend can pull the lever to free you'],
  },
  // A cackle: "heh heh heh".
  laugh: (snd) => [0, 220, 440].forEach((d, k) => setTimeout(() => { snd.beep?.(300 - k * 20, 0.14, 0.12, 'sawtooth'); snd.beep?.(610 - k * 40, 0.1, 0.05, 'square'); }, d)),
  // Now and then: the grandfather clock ticks and chimes, or she hums a lullaby.
  music: (snd) => {
    if (Math.random() < 0.5) {
      for (let k = 0; k < 8; k++) setTimeout(() => snd.beep?.(k % 2 ? 1400 : 1100, 0.03, 0.03, 'square'), k * 1000);
      [0, 1].forEach((j) => setTimeout(() => snd.beep?.(196, 1.4, 0.06, 'triangle'), 8200 + j * 1600));
    } else {
      const notes = [392, 330, 330, 349, 294, 294, 262, 294, 330, 349, 392, 392, 392];
      notes.forEach((f, k) => setTimeout(() => snd.beep?.(f * (0.98 + Math.random() * 0.03), 0.35, 0.03, 'sine'), k * 380));
    }
    return 15 + Math.random() * 12;
  },
  drawSign: grannySign,
};
