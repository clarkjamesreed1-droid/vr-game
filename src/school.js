// The abandoned school (build 93): a huge two-floor maze full of monsters,
// junk and boxes. From the hub: down a long hallway off the main hall, into
// the rusty elevator, down the mineshaft. Out of the elevator, take a RIGHT
// then a LEFT: the salvage room (upgrades, backpack, box opener, flares) with
// another elevator further down, to the Junkyard.
//
// Floor 0 (y = 0) and floor 1 (y = FH), 29 x 29 cells of CELL m. North is -z
// (row 0), east is +x (column 28). The front door is in the east wall.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { rng, N4, CELL, pathBetween, oreType } from './salvage.js';

export const SCHOOL_W = 29;
export const SCHOOL_FH = 3.2;
export const SCHOOL_ORIGIN = { x: -2400, z: 2400 };
const DOOR = [28, 9];                   // the doorway to the elevator from the hub (east wall)
const ROOM = { x0: 18, y0: 0, x1: 24, y1: 6, cx: 21, cy: 3 };
const STAIRS = [[3, 13], [13, 23], [11, 3]];   // [x, y] of the bottom of each run (runs go east, 4 cells)
const RUN = 4;

// Returns the same shape as salvageLayout (see salvage.js), with floors.
export function schoolLayout(seed = 23) {
  const R = rng(seed), W = SCHOOL_W, ROOMS = (W - 1) / 2;
  const inStation = (x, y) => x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1;
  const stairCells = (l) => STAIRS.flatMap(([sx, sy]) => Array.from({ length: RUN }, (_, k) => [sx + k, sy]));
  const floors = [0, 1].map((l) => {
    const g = Array.from({ length: W }, () => Array(W).fill('#'));
    // Rooms that can't be used: the station (floor 0), the stairwell holes (floor 1).
    const skip = new Set();
    for (let ry = 0; ry < ROOMS; ry++) for (let rx = 0; rx < ROOMS; rx++) {
      const x = rx * 2 + 1, y = ry * 2 + 1;
      if (l === 0 && inStation(x, y)) skip.add(`${rx},${ry}`);
      if (l === 1 && stairCells().some(([a, b]) => a === x && b === y)) skip.add(`${rx},${ry}`);
    }
    // Depth-first maze of corridors, then knock out walls for loops.
    const seen = new Set([...skip, '13,4']), stack = [[13, 4]];
    g[9][27] = '.';
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const next = N4.map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < ROOMS && ny < ROOMS && !seen.has(`${nx},${ny}`));
      if (!next.length) { stack.pop(); continue; }
      const [nx, ny, dx, dy] = next[Math.floor(R() * next.length)];
      seen.add(`${nx},${ny}`);
      g[y * 2 + 1 + dy][x * 2 + 1 + dx] = '.';
      g[ny * 2 + 1][nx * 2 + 1] = '.';
      stack.push([nx, ny]);
    }
    for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '#' && x % 2 !== y % 2 && R() < 0.22 && !(l === 0 && inStation(x, y))) g[y][x] = '.';
    // Classrooms: 5 x 5 open rooms (desks go in them).
    const rooms = [];
    for (let tries = 0; tries < 200 && rooms.length < 6; tries++) {
      const x0 = 1 + 2 * Math.floor(R() * (ROOMS - 2)), y0 = 1 + 2 * Math.floor(R() * (ROOMS - 2));
      const cells = []; let ok = true;
      for (let y = y0; y < y0 + 5 && ok; y++) for (let x = x0; x < x0 + 5 && ok; x++) {
        if (x >= W - 1 || y >= W - 1 || (l === 0 && (inStation(x, y) || (x >= 24 && y >= 2 && y <= 11))) || stairCells().some(([a, b]) => Math.abs(a - x) <= 1 && Math.abs(b - y) <= 1)) ok = false;
        cells.push([x, y]);
      }
      if (!ok || rooms.some((r) => Math.abs(r.x0 - x0) < 7 && Math.abs(r.y0 - y0) < 7)) continue;
      for (const [x, y] of cells) g[y][x] = '.';
      rooms.push({ x0, y0, l });
    }
    g.rooms = rooms;
    return g;
  });
  const [g0, g1] = floors;
  // The entrance: door -> corridor west -> RIGHT (north) -> LEFT (west) into the station.
  g0[DOOR[1]][DOOR[0]] = '.';
  for (const [x, y] of [[27, 9], [26, 9], [25, 9], [25, 8], [25, 7], [25, 6], [25, 5], [25, 4], [25, 3]]) g0[y][x] = '.';
  for (const [x, y] of [[26, 8], [26, 7], [26, 6], [26, 5], [26, 4], [26, 3], [26, 2], [25, 2], [24, 2]]) g0[y][x] = '#';
  // The station: a 5 x 5 room in the north-east, doors east and south, the elevator north.
  for (let y = ROOM.y0; y <= ROOM.y1; y++) for (let x = ROOM.x0; x <= ROOM.x1; x++) g0[y][x] = x === ROOM.x0 || x === ROOM.x1 || y === ROOM.y0 || y === ROOM.y1 ? '#' : '.';
  const doors = [[ROOM.x1, ROOM.cy], [ROOM.cx, ROOM.y1]];
  for (const [x, y] of doors) g0[y][x] = '.';
  g0[ROOM.y1 + 1][ROOM.cx] = '.';
  const exit = [ROOM.cx, ROOM.y0];
  g0[exit[1]][exit[0]] = '.';
  // Stairs (floor 0 -> 1): the run on floor 0, a hole above it on floor 1, open landings.
  for (const [sx, sy] of STAIRS) {
    g0[sy][sx - 1] = '.'; g0[sy][sx + RUN] = '.';
    for (let k = 0; k < RUN; k++) { g0[sy][sx + k] = '>'; g1[sy][sx + k] = '~'; g0[sy - 1][sx + k] = '#'; g0[sy + 1][sx + k] = '#'; }
    g1[sy][sx + RUN] = '.'; g1[sy][sx + RUN + 1] = '.';
    g1[sy][sx - 1] = '#';
  }
  // Every open cell must be reachable (both floors, through the stairs).
  const spawn = [27, 9];
  const reachAll = () => {
    const key = (x, y, l) => `${x},${y},${l}`, seen = new Set([key(...spawn, 0)]), q = [[...spawn, 0]];
    while (q.length) {
      const [x, y, l] = q.pop();
      const G = floors[l];
      const step = (nx, ny, nl) => { const k = key(nx, ny, nl); if (!seen.has(k) && floors[nl][ny]?.[nx] && floors[nl][ny][nx] !== '#' && floors[nl][ny][nx] !== '~') { seen.add(k); q.push([nx, ny, nl]); } };
      for (const [dx, dy] of N4) step(x + dx, y + dy, l);
      if (l === 0 && G[y][x] === '>' && G[y][x + 1] !== '>') step(x + 1, y, 1);           // top of a run
      if (l === 1) for (const [sx, sy] of STAIRS) if (x === sx + RUN && y === sy) step(sx + RUN - 1, sy, 0);
    }
    return seen;
  };
  // Join anything cut off by opening a wall next to it (rarely needed).
  for (let pass = 0; pass < 40; pass++) {
    const seen = reachAll();
    let fixed = false;
    for (let l = 0; l < 2 && !fixed; l++) for (let y = 1; y < W - 1 && !fixed; y++) for (let x = 1; x < W - 1 && !fixed; x++) {
      const c = floors[l][y][x];
      if (c === '#' || c === '~' || seen.has(`${x},${y},${l}`)) continue;
      for (const [dx, dy] of N4) {
        const wx = x + dx, wy = y + dy, ox = x + 2 * dx, oy = y + 2 * dy;
        if (floors[l][wy]?.[wx] === '#' && wx > 0 && wy > 0 && wx < W - 1 && wy < W - 1 && seen.has(`${ox},${oy},${l}`) && !(l === 0 && (wx === ROOM.x0 || wy === ROOM.y1 || wx === ROOM.x1) && wx >= ROOM.x0 && wx <= ROOM.x1 && wy <= ROOM.y1)) { floors[l][wy][wx] = '.'; fixed = true; break; }
      }
    }
    if (!fixed) break;
  }
  // Arrows on the floor: door -> station (only a few: it's right, then left).
  const path = pathBetween(g0, spawn, [ROOM.x1, ROOM.cy]) || [];
  const arrows = [];
  for (let i = 1; i < path.length - 1; i += 2) { const [x, y] = path[i], [nx, ny] = path[i + 1]; arrows.push({ x, y, dir: [nx - x, ny - y], l: 0 }); }
  // Junk (both floors) against walls, and loose boxes.
  const nearDoor = (x, y) => x >= 23 && y >= 1 && y <= 11;
  const stairNear = (x, y) => STAIRS.some(([sx, sy]) => x >= sx - 2 && x <= sx + RUN + 1 && Math.abs(y - sy) <= 1);
  const cand = [];
  for (let l = 0; l < 2; l++) for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (floors[l][y][x] !== '.' || (l === 0 && (inStation(x, y) || nearDoor(x, y) || Math.abs(y - ROOM.y1 - 1) + Math.abs(x - ROOM.cx) < 2)) || stairNear(x, y)) continue;
    const walls = N4.filter(([dx, dy]) => floors[l][y + dy][x + dx] === '#');
    if (!walls.length) continue;
    cand.push({ x, y, l, dir: walls[Math.floor(R() * walls.length)], dead: walls.length === 3 });
  }
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  cand.sort((a, b) => b.dead - a.dead);
  const junk = [], used = new Set();
  for (const c of cand) {
    if (junk.length >= 72) break;
    if ([...used].some((k) => { const [a, b, l] = k.split(',').map(Number); return l === c.l && Math.abs(a - c.x) + Math.abs(b - c.y) < 2; })) continue;
    used.add(`${c.x},${c.y},${c.l}`);
    const d = Math.hypot(c.x - spawn[0], c.y - spawn[1]), r = R();
    const far = c.l === 1 && d > 22;      // the far side of the top floor: the "back lot"
    const near = c.l === 0 && d < 13;
    const type = near ? (r < 0.4 ? 'locker' : r < 0.8 ? 'crate' : 'tv') : r < 0.35 ? 'locker' : r < 0.55 ? 'crate' : r < 0.75 ? 'tv' : r < 0.88 ? 'vending' : 'safe';
    junk.push({ x: c.x, y: c.y, l: c.l, dir: c.dir, far, type });
  }
  const boxes = [];
  const BR = rng(seed + 5);
  for (let tries = 0; tries < 3000 && boxes.length < 34; tries++) {
    const l = BR() < 0.5 ? 0 : 1, x = 1 + Math.floor(BR() * (W - 2)), y = 1 + Math.floor(BR() * (W - 2));
    if (floors[l][y][x] !== '.' || (l === 0 && (inStation(x, y) || (x >= 24 && y >= 2 && y <= 10))) || stairNear(x, y) || used.has(`${x},${y},${l}`)) continue;
    if ([...used].some((k) => { const [a, b, q] = k.split(',').map(Number); return q === l && Math.abs(a - x) + Math.abs(b - y) < 2; })) continue;
    used.add(`${x},${y},${l}`);
    const far = l === 1 && Math.hypot(x - spawn[0], y - spawn[1]) > 22;
    boxes.push({ x, y, l, type: oreType(BR(), far), far });   // build 95: ores
  }
  const rows = (g) => g.map((r) => r.join(''));
  const layoutFloors = [rows(g0), rows(g1)];
  // Monsters stay out of the station, the front door and the elevator.
  const m0 = g0.map((r) => [...r]);
  for (let y = ROOM.y0; y <= ROOM.y1; y++) for (let x = ROOM.x0; x <= ROOM.x1; x++) m0[y][x] = '#';
  m0[DOOR[1]][DOOR[0]] = '#'; m0[9][27] = '#';
  return {
    floors: layoutFloors, monsterFloors: [rows(m0), rows(g1)],
    classrooms: [...g0.rooms, ...g1.rooms],
    junk, boxes, room: { ...ROOM, doors }, spawn, exit, exitDir: [0, -1], door: DOOR, arrows,
  };
}

export function schoolDef(seed = 23) {
  const L = schoolLayout(seed);
  return {
    name: 'The Abandoned School',
    style: 'school',
    origin: SCHOOL_ORIGIN,
    cellSize: CELL,
    wallHeight: SCHOOL_FH,
    ledgeHeight: 1.2,
    crateHeight: 0.9,
    fog: [3, 19],   // build 95: darker, closer fog
    floors: L.floors.map((f) => f.join('\n')),
    salvage: L,
  };
}
// Where the front door's outside face is (world), and the door's middle z.
export function schoolDoor() {
  const ox = SCHOOL_ORIGIN.x - (SCHOOL_W * CELL) / 2, oz = SCHOOL_ORIGIN.z - (SCHOOL_W * CELL) / 2;
  return { x: ox + SCHOOL_W * CELL, z: oz + (DOOR[1] + 0.5) * CELL };
}

// ---- The look: desks and chalkboards in the classrooms, papers. Merged into
// a few meshes. Returns extra colliders (none).
export function buildSchoolDecor(root, def, C) {
  const L = def.salvage, R = rng(93), FH = def.wallHeight;
  const lists = { wood: [], metal: [], paper: [], board: [] };
  const box = new THREE.BoxGeometry(1, 1, 1), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const add = (kind, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => { const g = box.clone().applyMatrix4(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz))); lists[kind].push(g.index ? g.toNonIndexed() : g); };
  const rows = L.floors;
  for (const cr of L.classrooms) {
    const y0 = cr.l * FH;
    // Desks in rows, some knocked over; chairs behind them.
    for (let ry = 0; ry < 3; ry++) for (let rx = 0; rx < 3; rx++) {
      if (R() < 0.15) continue;
      const c = C(cr.x0 + 1 + rx * 1.5, cr.y0 + 1 + ry * 1.5, 0), x = c.x - CELL / 2 + (rx * 1.5 % 1) * CELL, z = c.z + (R() - 0.5) * 0.3;
      const tipped = R() < 0.25, ry2 = (R() - 0.5) * 0.4;
      if (tipped) { add('wood', x, y0 + 0.35, z, 0.7, 0.04, 0.5, ry2, 0, Math.PI / 2 - 0.2); add('metal', x + 0.2, y0 + 0.2, z, 0.4, 0.04, 0.04, ry2); }
      else {
        add('wood', x, y0 + 0.72, z, 0.7, 0.04, 0.5, ry2);
        for (const [a, b] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) add('metal', x + a, y0 + 0.36, z + b, 0.03, 0.72, 0.03, ry2);
        add('wood', x, y0 + 0.42, z + 0.5, 0.38, 0.04, 0.36);
        add('wood', x, y0 + 0.65, z + 0.68, 0.38, 0.4, 0.03);
        for (const [a, b] of [[-0.16, 0.36], [0.16, 0.36], [-0.16, 0.64], [0.16, 0.64]]) add('metal', x + a, y0 + 0.21, z + b, 0.025, 0.42, 0.025);
      }
    }
    // A chalkboard on the north wall if there is one, the teacher's desk in front.
    const f = rows[cr.l];
    const midX = cr.x0 + 2;
    if (f[cr.y0 - 1]?.[midX] === '#') { const c = C(midX, cr.y0, 0); add('board', c.x, y0 + 1.6, c.z - CELL / 2 + 0.03, 3.2, 1.1, 0.04); add('wood', c.x, y0 + 0.95, c.z - CELL / 2 + 0.06, 3.3, 0.05, 0.08); }
    const t = C(midX, cr.y0, 0); add('wood', t.x + 0.8, y0 + 0.75, t.z + 0.3, 1.4, 0.06, 0.7); add('wood', t.x + 0.8, y0 + 0.37, t.z + 0.3, 1.3, 0.72, 0.6);
  }
  // Papers and fallen ceiling tiles all over the floors.
  for (let l = 0; l < rows.length; l++) for (let y = 1; y < rows[l].length - 1; y++) for (let x = 1; x < rows[l][0].length - 1; x++) {
    if (rows[l][y][x] !== '.' || R() > 0.4) continue;
    const c = C(x, y, 0), y0 = l * FH;
    for (let k = 0, n = 1 + Math.floor(R() * 3); k < n; k++) add('paper', c.x + (R() - 0.5) * 1.6, y0 + 0.006 + k * 0.002, c.z + (R() - 0.5) * 1.6, 0.21, 0.004, 0.3, R() * 6.28);
    if (R() < 0.12) add('metal', c.x + (R() - 0.5) * 1.2, y0 + 0.02, c.z + (R() - 0.5) * 1.2, 0.6, 0.03, 0.6, R() * 6.28, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3);
  }
  const mats = {
    wood: new THREE.MeshLambertMaterial({ color: 0x8a6a44 }),
    metal: new THREE.MeshLambertMaterial({ color: 0x6a6e70 }),
    paper: new THREE.MeshLambertMaterial({ color: 0xd8d4c4 }),
    board: new THREE.MeshLambertMaterial({ color: 0x24382c }),
  };
  for (const [k, list] of Object.entries(lists)) if (list.length) root.add(new THREE.Mesh(mergeGeometries(list), mats[k]));

  return [];
}
