// HUSH: AI for solo play. Grid pathfinding over the text map + simple brains
// for an AI monster (chases) and an AI survivor (collects, flees, escapes).
// No rendering here, so it can be unit-tested in Node.
import { Vector3 } from '../lib/three/three.module.js';

const BLOCKED = new Set(['#', 'h', 'b']); // walls, ledges, crates
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Grid {
  // grid: { rows, w, h, cs, ox, oz } as returned by buildMap / gridFromDef.
  constructor({ rows, w, h, cs, ox, oz }) {
    Object.assign(this, { rows, w, h, cs, ox, oz });
  }

  walkable(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && !BLOCKED.has(this.rows[y][x]);
  }

  cellOf(p) {
    return [Math.floor((p.x - this.ox) / this.cs), Math.floor((p.z - this.oz) / this.cs)];
  }

  center(x, y, out = new Vector3()) {
    return out.set(this.ox + (x + 0.5) * this.cs, 0, this.oz + (y + 0.5) * this.cs);
  }

  // Nearest walkable cell to a world position (players can stand on crates).
  nearestWalkable(p) {
    const [cx, cy] = this.cellOf(p);
    if (this.walkable(cx, cy)) return [cx, cy];
    for (let r = 1; r < 4; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (this.walkable(cx + dx, cy + dy)) return [cx + dx, cy + dy];
      }
    }
    return [cx, cy];
  }

  // Breadth-first distance (in steps) from a target cell to every cell.
  // Diagonals only where both side cells are open (no corner cutting).
  field([tx, ty]) {
    const d = new Float32Array(this.w * this.h).fill(Infinity);
    if (!this.walkable(tx, ty)) return d;
    const q = [[tx, ty]];
    d[ty * this.w + tx] = 0;
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      const base = d[y * this.w + x];
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (!this.walkable(nx, ny)) continue;
        if (dx && dy && (!this.walkable(x + dx, y) || !this.walkable(x, y + dy))) continue;
        const nd = base + (dx && dy ? 1.414 : 1);
        if (nd < d[ny * this.w + nx]) { d[ny * this.w + nx] = nd; q.push([nx, ny]); }
      }
    }
    return d;
  }

  // Next cell to step to from (x, y): lowest (or highest, to flee) distance.
  step(field, [x, y], flee = false) {
    let best = null;
    let bestV = field[y * this.w + x];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!this.walkable(nx, ny)) continue;
      if (dx && dy && (!this.walkable(x + dx, y) || !this.walkable(x, y + dy))) continue;
      const v = field[ny * this.w + nx];
      if (!Number.isFinite(v)) continue;
      if (flee ? v > bestV : v < bestV) { bestV = v; best = [nx, ny]; }
    }
    return best;
  }
}

export function gridFromDef(def) {
  const rows = def.layout.trim().split('\n').map((r) => r.trimEnd());
  const w = rows[0].length, h = rows.length, cs = def.cellSize;
  return { rows, w, h, cs, ox: -(w * cs) / 2, oz: -(h * cs) / 2 };
}

// Something that walks around the grid on the floor.
export class Walker {
  constructor(grid, pos, speed) {
    this.grid = grid;
    this.pos = pos.clone().setY(0);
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
    let aim;
    const dist = Math.hypot(target.x - this.pos.x, target.z - this.pos.z);
    if (Math.abs(here[0] - goal[0]) <= 1 && Math.abs(here[1] - goal[1]) <= 1) {
      aim = target.clone().setY(0);
    } else {
      const next = g.step(field, here);
      if (!next) { this.moving = 0; return dist; }
      aim = g.center(next[0], next[1]);
    }
    this.advance(aim, dt, speedScale);
    return dist;
  }

  // Step away from `threat` (world point) using a field centred on it.
  fleeFrom(threat, dt, speedScale = 1) {
    const g = this.grid;
    const field = this.fieldTo(g.nearestWalkable(threat));
    const next = g.step(field, g.nearestWalkable(this.pos), true);
    if (!next) { this.moving = 0; return; }
    this.advance(g.center(next[0], next[1]), dt, speedScale);
  }

  advance(aim, dt, speedScale) {
    const dx = aim.x - this.pos.x, dz = aim.z - this.pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) { this.moving = 0; return; }
    const stepLen = Math.min(len, this.speed * speedScale * dt);
    const nx = this.pos.x + (dx / len) * stepLen;
    const nz = this.pos.z + (dz / len) * stepLen;
    // Never step into a blocked cell (slide along walls instead).
    const [cx, cy] = this.grid.cellOf({ x: nx, z: nz });
    if (this.grid.walkable(cx, cy)) { this.pos.x = nx; this.pos.z = nz; }
    else {
      const [ax] = this.grid.cellOf({ x: nx, z: this.pos.z });
      const [, by] = this.grid.cellOf({ x: this.pos.x, z: nz });
      if (this.grid.walkable(ax, this.grid.cellOf(this.pos)[1])) this.pos.x = nx;
      else if (this.grid.walkable(this.grid.cellOf(this.pos)[0], by)) this.pos.z = nz;
    }
    this.heading.set(dx / len, 0, dz / len);
    this.moving = stepLen / Math.max(dt, 1e-6);
  }
}

export const MONSTER_SPEED = 2.2;   // m/s (slow chase; +10% during escape)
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
    const dm = Math.hypot(ctx.monster.x - this.pos.x, ctx.monster.z - this.pos.z);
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
      do { c = [Math.floor(this.random() * this.grid.w), Math.floor(this.random() * this.grid.h)]; } while (!this.grid.walkable(...c));
      this.wander = this.grid.center(...c);
    }
    return out;
  }
}
