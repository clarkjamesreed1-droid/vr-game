// HUSH: AI for solo play. Grid pathfinding over the text map + simple brains
// for an AI monster (chases) and an AI survivor (collects, flees, escapes).
// No rendering here, so it can be unit-tested in Node.
import { Vector3 } from '../lib/three/three.module.js';

const BLOCKED = new Set(['#', 'h', 'b', 'T', '~', '@', '%', 'w', 'W', 'o', 'a', 'l', 'p', '=', 'd', 'm', '1', '2', '3', '4', 'R', 'U', 'Q', 'D']); // build 148: 'D' school desk // walls, ledges, crates, trees, holes in an upper floor, outside, sealed ceiling; build 101: windows, sofas, arcades, pillars, plants, low walls; build 127: climbing blocks '1'-'4'
export { BLOCKED };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// Staircases (on a floor's layout): arrows point the way UP.
export const STAIR_DIRS = { '^': [0, -1], v: [0, 1], '<': [-1, 0], '>': [1, 0] };

// A cell is [x, y, level]. Maps can have several floors stacked `fh` metres
// apart, joined by staircases.
export class Grid {
  // grid: { levels: [rows...], w, h, cs, ox, oz, fh } (see gridFromDef).
  constructor({ levels, rows, w, h, cs, ox, oz, fh = 3, yb = 0 }) {
    this.levels = levels || [rows];
    Object.assign(this, { w, h, cs, ox, oz, fh, yb });   // yb: world height of level 0 (below 0 when the main floor has floors under it)
    this.base = Math.round(-yb / fh);   // the main floor (where a level isn't given)
    this.rows = this.levels[this.base];
    // Each stair cell: its direction, index from the bottom and run length.
    // Stairs can be on any floor but the top one; they lead to the floor above.
    this.stairs = new Map();
    this.levels.forEach((rows, l) => {
      if (l === this.levels.length - 1) return;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const d = STAIR_DIRS[rows[y][x]];
        if (!d || this.stairOf(x - d[0], y - d[1], l)?.dir === d) continue;
        let n = 0;
        while (rows[y + d[1] * n]?.[x + d[0] * n] === rows[y][x]) n++;
        for (let k = 0; k < n; k++) this.stairs.set(this.idx(x + d[0] * k, y + d[1] * k, l), { dir: d, k, n });
      }
    });
  }

  stairOf(x, y, l = this.base) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return undefined;
    return this.stairs?.get(this.idx(x, y, l));
  }
  idx(x, y, l = this.base) { return (l * this.h + y) * this.w + x; }

  walkable(x, y, l = this.base) {
    const rows = this.levels[l];
    return !!rows && x >= 0 && y >= 0 && x < this.w && y < this.h && !BLOCKED.has(rows[y][x]);
  }

  // Floor height under a point on level l (stairs ramp up smoothly).
  heightAt(x, z, l = this.base) {
    const cx = Math.floor((x - this.ox) / this.cs), cy = Math.floor((z - this.oz) / this.cs);
    const st = this.stairOf(cx, cy, l);
    if (!st) return l * this.fh + this.yb;
    // Position along the run, 0 at the bottom edge .. 1 at the top edge.
    const fx = (x - this.ox) / this.cs - cx, fz = (z - this.oz) / this.cs - cy;
    const along = st.dir[0] ? (st.dir[0] > 0 ? fx : 1 - fx) : (st.dir[1] > 0 ? fz : 1 - fz);
    return l * this.fh + this.yb + this.fh * (st.k + along) / st.n;
  }

  cellOf(p) {
    const x = Math.floor((p.x - this.ox) / this.cs), y = Math.floor((p.z - this.oz) / this.cs);
    let l = Math.max(0, Math.min(this.levels.length - 1, Math.floor(((p.y || 0) - this.yb + 0.6) / this.fh)));
    // Halfway up a staircase you still belong to the floor below.
    while (l > 0 && !this.walkable(x, y, l) && (this.stairOf(x, y, l - 1) || this.walkable(x, y, l - 1))) l--;
    return [x, y, l];
  }

  center(x, y, l = this.base, out = new Vector3()) {
    out.set(this.ox + (x + 0.5) * this.cs, 0, this.oz + (y + 0.5) * this.cs);
    out.y = this.heightAt(out.x, out.z, l);
    return out;
  }

  // Nearest walkable cell to a world position (players can stand on crates).
  nearestWalkable(p) {
    const [cx, cy, l] = this.cellOf(p);
    if (this.walkable(cx, cy, l)) return [cx, cy, l];
    for (let r = 1; r < 4; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (this.walkable(cx + dx, cy + dy, l)) return [cx + dx, cy + dy, l];
      }
    }
    return [cx, cy, l];
  }

  // Cells you can step to from (x, y, l): [nx, ny, nl, cost].
  links(x, y, l = this.base) {
    const out = [];
    const st = this.stairOf(x, y, l);
    if (st) { // on stairs: only up or down the run
      const [dx, dy] = st.dir;
      if (st.k < st.n - 1) out.push([x + dx, y + dy, l, 1]);
      else if (this.walkable(x + dx, y + dy, l + 1)) out.push([x + dx, y + dy, l + 1, 1]);
      if (st.k > 0) out.push([x - dx, y - dy, l, 1]);
      else if (this.walkable(x - dx, y - dy, l) && !this.stairOf(x - dx, y - dy, l)) out.push([x - dx, y - dy, l, 1]);
      return out;
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!this.walkable(nx, ny, l)) continue;
      if (dx && dy && (!this.walkable(x + dx, y, l) || !this.walkable(x, y + dy, l))) continue;
      const nst = this.stairOf(nx, ny, l);
      if (nst) { // only step onto the bottom of a staircase, going up it
        if (nst.k === 0 && nst.dir[0] === dx && nst.dir[1] === dy) out.push([nx, ny, l, 1]);
        continue;
      }
      out.push([nx, ny, l, dx && dy ? 1.414 : 1]);
    }
    if (l > 0) { // top landing: step down onto the top of a staircase
      for (const [dx, dy] of DIRS.slice(0, 4)) {
        const st2 = this.stairOf(x - dx, y - dy, l - 1);
        if (st2 && st2.k === st2.n - 1 && st2.dir[0] === dx && st2.dir[1] === dy) out.push([x - dx, y - dy, l - 1, 1]);
      }
    }
    return out;
  }

  // Breadth-first distance (in steps) from a target cell to every cell.
  // Diagonals only where both side cells are open (no corner cutting).
  field([tx, ty, tl = this.base]) {
    const d = new Float32Array(this.w * this.h * this.levels.length).fill(Infinity);
    if (!this.walkable(tx, ty, tl)) return d;
    const q = [[tx, ty, tl]];
    d[this.idx(tx, ty, tl)] = 0;
    for (let i = 0; i < q.length; i++) {
      const [x, y, l] = q[i];
      const base = d[this.idx(x, y, l)];
      for (const [nx, ny, nl, c] of this.links(x, y, l)) {
        const nd = base + c;
        if (nd < d[this.idx(nx, ny, nl)]) { d[this.idx(nx, ny, nl)] = nd; q.push([nx, ny, nl]); }
      }
    }
    return d;
  }

  // Next cell to step to from (x, y, l): lowest (or highest, to flee) distance.
  step(field, [x, y, l = this.base], flee = false) {
    let best = null;
    let bestV = field[this.idx(x, y, l)];
    for (const [nx, ny, nl] of this.links(x, y, l)) {
      const v = field[this.idx(nx, ny, nl)];
      if (!Number.isFinite(v)) continue;
      if (flee ? v > bestV : v < bestV) { bestV = v; best = [nx, ny, nl]; }
    }
    return best;
  }
}

const parseRows = (text) => text.trim().split('\n').map((r) => r.trimEnd());
export function gridFromDef(def) {
  const levels = (def.floors || [def.layout]).map(parseRows);
  const w = levels[0][0].length, h = levels[0].length, cs = def.cellSize;
  const o = def.origin || { x: 0, z: 0 };
  const fh = def.floorHeight || def.wallHeight, base = def.base || 0;
  return { levels, rows: levels[base], w, h, cs, ox: o.x - ((def.pad?.w0 ?? w) / 2 + (def.pad?.x0 ?? 0)) * cs, oz: o.z - ((def.pad?.h0 ?? h) / 2 + (def.pad?.y0 ?? 0)) * cs, fh, yb: -base * fh };   // def.pad: the map's own cells stay put when a wing is added
}

// Something that walks around the grid on the floor.
export class Walker {
  constructor(grid, pos, speed) {
    this.grid = grid;
    this.pos = pos.clone();
    this.level = grid.cellOf(this.pos)[2];
    this.pos.y = grid.heightAt(this.pos.x, this.pos.z, this.level);
    this.speed = speed;
    this.heading = new Vector3(0, 0, 1);
    this.moving = 0;          // current speed (for animation)
    this._fieldKey = '';
    this._field = null;
  }

  fieldTo(cell) {
    const key = cell.join(',');
    if (key !== this._fieldKey) { this._field = this.grid.field(cell); this._fieldKey = key; }
    return this._field;
  }

  // Walk toward world point `target` along the grid. Returns distance left.
  moveTo(target, dt, speedScale = 1) {
    const g = this.grid;
    const goal = g.nearestWalkable(target);
    const here = g.nearestWalkable(this.pos);
    const field = this.fieldTo(goal);
    let aim, aimLevel = here[2];
    const dist = Math.hypot(target.x - this.pos.x, target.z - this.pos.z) + Math.abs((target.y || 0) - this.pos.y);
    if (here[2] === goal[2] && !g.stairOf(here[0], here[1], here[2]) && Math.abs(here[0] - goal[0]) <= 1 && Math.abs(here[1] - goal[1]) <= 1) {
      aim = target.clone();
    } else {
      const next = g.step(field, here);
      if (!next) { this.moving = 0; return dist; }
      aim = g.center(next[0], next[1], next[2]);
      aimLevel = next[2];
    }
    this.advance(aim, dt, speedScale, aimLevel);
    return dist;
  }

  // Step away from `threat` (world point) using a field centred on it.
  fleeFrom(threat, dt, speedScale = 1) {
    const g = this.grid;
    const field = this.fieldTo(g.nearestWalkable(threat));
    const next = g.step(field, g.nearestWalkable(this.pos), true);
    if (!next) { this.moving = 0; return; }
    this.advance(g.center(next[0], next[1], next[2]), dt, speedScale, next[2]);
  }

  advance(aim, dt, speedScale, aimLevel = this.level) {
    const g = this.grid;
    const dx = aim.x - this.pos.x, dz = aim.z - this.pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) { this.moving = 0; return; }
    const stepLen = Math.min(len, this.speed * speedScale * dt);
    const nx = this.pos.x + (dx / len) * stepLen;
    const nz = this.pos.z + (dz / len) * stepLen;
    const [hx, hy] = g.cellOf({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    const [cx, cy] = g.cellOf({ x: nx, y: this.pos.y, z: nz });
    const sameCell = cx === hx && cy === hy;
    // Entering a new cell: you're on the aim's level once you reach its cell.
    const lvl = sameCell ? this.level : aimLevel;
    const ok = (x, y) => g.walkable(x, y, lvl) || g.stairOf(x, y, lvl) || g.walkable(x, y, this.level);
    // Never step into a blocked cell (slide along walls instead).
    if (ok(cx, cy)) { this.pos.x = nx; this.pos.z = nz; if (!sameCell) this.level = lvl; }
    else {
      const [ax] = g.cellOf({ x: nx, y: this.pos.y, z: this.pos.z });
      const [, by] = g.cellOf({ x: this.pos.x, y: this.pos.y, z: nz });
      if (ok(ax, hy)) this.pos.x = nx;
      else if (ok(hx, by)) this.pos.z = nz;
    }
    this.pos.y = g.heightAt(this.pos.x, this.pos.z, this.level);
    this.heading.set(dx / len, 0, dz / len);
    this.moving = stepLen / Math.max(dt, 1e-6);
  }
}

export const MONSTER_SPEED = 2.64;  // m/s (was 2.2, +20% in build 46; +10% more during escape)
export const SURVIVOR_SPEED = 2.6;  // m/s
export const MONSTER_RELEASE_DELAY = 5; // s after the round starts

// AI monster: hunts the target (the player's position) relentlessly.
export class MonsterAI extends Walker {
  constructor(grid, pos) {
    super(grid, pos, MONSTER_SPEED);
  }

  update(dt, targetPos, speedScale = 1) {
    return this.moveTo(targetPos, dt, speedScale);
  }
}

// AI survivor: collects scrolls (Locate), runs from the monster when it's
// close, and heads for the exit once the alarm goes off.
export const FLEE_RADIUS = 5;
export class SurvivorAI extends Walker {
  constructor(grid, pos, random = Math.random) {
    super(grid, pos, SURVIVOR_SPEED);
    this.random = random;
    this.task = 'idle';
    this.target = null;   // scroll item being fetched
    this.collecting = 0;
    this.fleeTime = 0;
    this.wander = null;
  }

  // ctx: { monster: Vector3, scrolls: [{pos: Vector3, item}], alarm: bool, exit: Vector3, theme }
  // Returns { collected: item } when a scroll finished collecting, or {}.
  update(dt, ctx) {
    const out = {};
    const dm = Math.hypot(ctx.monster.x - this.pos.x, ctx.monster.z - this.pos.z) + Math.max(0, Math.abs(ctx.monster.y - this.pos.y) - 1.5) * 3;
    if (dm < FLEE_RADIUS) this.fleeTime = 1.5;
    if (this.fleeTime > 0) {
      this.fleeTime -= dt;
      this.collecting = 0;
      this.task = 'flee';
      this.fleeFrom(ctx.monster, dt);
      return out;
    }
    if (ctx.alarm) {
      this.task = 'escape';
      this.moveTo(ctx.exit, dt);
      return out;
    }
    if (ctx.theme === 'locate' && ctx.scrolls.length) {
      if (!this.target || !ctx.scrolls.includes(this.target)) {
        // Closest scroll by straight-line distance.
        this.target = ctx.scrolls.reduce((a, b) => (a.pos.distanceTo(this.pos) < b.pos.distanceTo(this.pos) ? a : b));
        this.collecting = 0;
      }
      const d = this.moveTo(this.target.pos, dt);
      if (d < 0.6) {
        this.task = 'collect';
        this.moving = 0;
        this.collecting += dt;
        if (this.collecting >= 3) { out.collected = this.target; this.target = null; this.collecting = 0; }
      } else {
        this.task = 'fetch';
      }
      return out;
    }
    // Survival (or nothing left to do): wander between random far cells.
    this.task = 'wander';
    if (!this.wander || this.moveTo(this.wander, dt) < 0.5) {
      let c;
      do { c = [Math.floor(this.random() * this.grid.w), Math.floor(this.random() * this.grid.h), Math.floor(this.random() * this.grid.levels.length)]; } while (!this.grid.walkable(...c));
      this.wander = this.grid.center(...c);
    }
    return out;
  }
}
