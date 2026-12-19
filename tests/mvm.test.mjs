import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import {
  fillRoster, winner, inBase, buildNav, nextPoint, stepToward, fleePoint, cellOf, NAV,
  OBSTACLES, COLUMNS, ITEM_SPOTS, ITEM_COUNT, dropPad, spawnFor, monsterPad, BASE_Z, X0, X1,
} from '../src/mvm.js';

const box = (x0, y0, z0, x1, y1, z1) => ({ min: new Vector3(x0, y0, z0), max: new Vector3(x1, y1, z1) });
// The arena's solid parts (like buildMvm makes them, without drawing).
function arena() {
  const b = [box(X0, -1, -30, X1, 0, 30)];
  for (const [x0, z0, x1, z1, h, kind] of OBSTACLES) {
    if (kind === 'tower') { for (const [lx, lz] of [[x0, z0], [x1 - 0.2, z0], [x0, z1 - 0.2], [x1 - 0.2, z1 - 0.2]]) b.push(box(lx, 0, lz, lx + 0.2, h, lz + 0.2)); }
    else b.push(box(x0, 0, z0, x1, h, z1));
  }
  for (const [x, z] of COLUMNS) b.push(box(x - 0.4, 0, z - 0.4, x + 0.4, 3.4, z + 0.4));
  for (const s of [1, -1]) for (const [a, c] of [[X0, -9.5], [-7, -1.5], [1.5, 7], [9.5, X1]]) b.push(box(a, 0, s * BASE_Z - 0.2, c, 0.9, s * BASE_Z + 0.2));
  return b;
}
function walk(nav, from, to, speed = 2.5, maxT = 60) {
  let p = from.clone();
  for (let t = 0; t < maxT; t += 0.05) {
    if (Math.hypot(p.x - to.x, p.z - to.z) < 0.6) return t;
    p = stepToward(p, nextPoint(nav, p, to), speed, 0.05);
  }
  return -1;
}

test('one human: red team survivor, AI fills 1 monster + 2 survivors per team', () => {
  const ro = fillRoster({}, ['me']);
  assert.equal(ro.me.tm, 'r'); assert.equal(ro.me.rl, 's');
  for (const tm of ['r', 'b']) {
    const team = Object.values(ro).filter((o) => o.tm === tm);
    assert.equal(team.filter((o) => o.rl === 'm').length, 1, `${tm} monster`);
    assert.equal(team.filter((o) => o.rl === 's').length, 2, `${tm} survivors`);
  }
  assert.equal(Object.keys(ro).length, 6);
});

test('new players go to the smaller team and keep their team', () => {
  let ro = fillRoster({}, ['a']);
  ro = fillRoster(ro, ['a', 'b']);
  assert.notEqual(ro.a.tm, ro.b.tm);
  ro = fillRoster(ro, ['a', 'b', 'c']);
  const keepA = ro.a.tm;
  ro = fillRoster(ro, ['a', 'b', 'c', 'd']);
  assert.equal(ro.a.tm, keepA);
  const humans = Object.values(ro).filter((o) => !o.bot);
  assert.equal(humans.filter((o) => o.tm === 'r').length, 2);
  assert.equal(humans.filter((o) => o.tm === 'b').length, 2);
  // 2 humans on a team: only 1 AI monster each, no AI survivors needed
  assert.equal(Object.values(ro).filter((o) => o.bot && o.rl === 's').length, 0);
  assert.equal(Object.values(ro).filter((o) => o.bot && o.rl === 'm').length, 2);
});

test('a human monster replaces the AI monster; two human monsters on a team: only one', () => {
  let ro = fillRoster({}, ['a']);
  ro.a.rl = 'm';
  ro = fillRoster(Object.fromEntries(Object.entries(ro).filter(([, o]) => !(o.bot && o.tm === 'r' && o.rl === 'm'))), ['a']);
  const red = Object.values(ro).filter((o) => o.tm === 'r');
  assert.equal(red.filter((o) => o.rl === 'm').length, 1);
  assert.equal(red.filter((o) => o.rl === 's' && o.bot).length, 2);
  ro.x = { tm: 'r', rl: 'm', c: 0, bot: false };
  ro = fillRoster(ro, ['a', 'x']);
  assert.equal(Object.values(ro).filter((o) => o.tm === 'r' && o.rl === 'm').length, 1);
});

test('AI is dropped when humans fill the spots, and old AI keep their ids', () => {
  const ro1 = fillRoster({}, ['a']);
  const ro2 = fillRoster(ro1, ['a', 'b']);
  for (const [id, o] of Object.entries(ro2)) if (o.bot) assert.ok(ro1[id], `${id} kept`);
  const leaving = fillRoster(Object.fromEntries(Object.entries(ro2).filter(([k]) => k !== 'b')), ['a']);
  assert.equal(Object.keys(leaving).length, 6);
});

test('winner and bases', () => {
  assert.equal(winner([3, 1]), 'r'); assert.equal(winner([1, 4]), 'b'); assert.equal(winner([2, 2]), '');
  assert.ok(inBase('r', 25)); assert.ok(!inBase('r', -25)); assert.ok(inBase('b', -25)); assert.ok(!inBase('b', 10));
  assert.ok(inBase('r', dropPad('r').z) && inBase('b', dropPad('b').z));
  assert.ok(inBase('r', spawnFor('r').z) && inBase('b', monsterPad('b').z));
});

test('orb spots are open, in the middle, and not inside anything', () => {
  const nav = buildNav(arena());
  assert.ok(ITEM_SPOTS.length >= ITEM_COUNT);
  for (const [x, z] of ITEM_SPOTS) {
    assert.ok(Math.abs(z) < BASE_Z - 1, `spot ${x},${z} in the middle`);
    const [i, j] = cellOf(x, z);
    assert.equal(nav.blocked[i + j * NAV.nx], 0, `spot ${x},${z} is open`);
  }
});

test('AI can walk from each base to every orb and back', () => {
  const nav = buildNav(arena());
  for (const tm of ['r', 'b']) {
    for (const [x, z] of ITEM_SPOTS) {
      const t1 = walk(nav, spawnFor(tm), new Vector3(x, 0, z));
      assert.ok(t1 > 0, `${tm} reaches ${x},${z}`);
      const t2 = walk(nav, new Vector3(x, 0, z), dropPad(tm));
      assert.ok(t2 > 0, `${tm} comes home from ${x},${z}`);
    }
  }
});

test('the AI never walks into a solid box', () => {
  const boxes = arena().slice(1);
  const nav = buildNav(boxes.concat([box(X0, -1, -30, X1, 0, 30)]));
  let p = spawnFor('b');
  const goal = dropPad('r');
  for (let t = 0; t < 40; t += 0.05) {
    p = stepToward(p, nextPoint(nav, p, goal), 3, 0.05);
    for (const c of boxes) if (c.max.y > 0.45) assert.ok(!(p.x > c.min.x && p.x < c.max.x && p.z > c.min.z && p.z < c.max.z), `inside a box at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
  }
  assert.ok(Math.hypot(p.x - goal.x, p.z - goal.z) < 1);
});

test('fleeing steps away from the monster', () => {
  const nav = buildNav(arena());
  const pos = new Vector3(-5, 0, 2.5), mon = new Vector3(-6.5, 0, 2.5);
  const fp = fleePoint(nav, pos, mon, 'r');
  assert.ok(Math.hypot(fp.x - mon.x, fp.z - mon.z) > Math.hypot(pos.x - mon.x, pos.z - mon.z));
});
