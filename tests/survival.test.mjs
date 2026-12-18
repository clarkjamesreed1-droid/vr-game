// Run with: node tests/survival.test.mjs
// Extreme Survival: throwing (no rendering needed) and monster levels.
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { Throwables, DAMAGE } from '../src/survival/throwables.js';
import { levelStats, LEVELS, formatTime, addScore, FLOOR_NAMES } from '../src/survival/survival.js';
import hospital from '../src/maps/hospital.js';
import { Grid, gridFromDef, STAIR_DIRS } from '../src/ai.js';
import { Shotgun, shotgunHit, SHOTGUN_DAMAGE, SHOTGUN_RANGE, gunDamage, gunLevel } from '../src/survival/shotgun.js';
import { Quaternion } from '../lib/three/three.module.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }
const fakeScene = { add() {}, remove() {} };
const floor = [{ min: new Vector3(-50, -1, -50), max: new Vector3(50, 0, 50) }];
const DT = 1 / 72;

// Swing the right hand along +x at `speed` m/s, holding the trigger, then let go.
function swingAndThrow(th, start, speed, targets = []) {
  const hands = [null, { pos: start.clone(), trigger: false }];
  th.update(DT, hands, floor, targets);
  hands[1].trigger = true;
  th.update(DT, hands, floor, targets); // grab
  for (let i = 0; i < 12; i++) { hands[1].pos.x += speed * DT; th.update(DT, hands, floor, targets); }
  hands[1].trigger = false;
  hands[1].pos.x += speed * DT;
  return th.update(DT, hands, floor, targets);
}

test('grab a rock and throw it: it flies at about your hand speed', () => {
  const th = new Throwables(fakeScene);
  const rock = th.add('rock', new Vector3(0, 1.13, 0));
  swingAndThrow(th, new Vector3(0, 1.2, 0), 8);
  assert.ok(rock.flying, 'flying');
  assert.ok(rock.vel.x > 6 && rock.vel.x < 12, `speed ${rock.vel.x.toFixed(1)}`);
});

test('a thrown rock falls and comes to rest on the floor', () => {
  const th = new Throwables(fakeScene);
  const rock = th.add('rock', new Vector3(0, 1.13, 0));
  swingAndThrow(th, new Vector3(0, 1.2, 0), 6);
  for (let i = 0; i < 72 * 6 && rock.flying; i++) th.update(DT, [null, null], floor, []);
  assert.ok(!rock.flying, 'came to rest');
  assert.ok(rock.pos.y > 0 && rock.pos.y < 0.2, `on the floor (y=${rock.pos.y.toFixed(2)})`);
  assert.ok(rock.pos.x > 2, `flew forward (x=${rock.pos.x.toFixed(1)})`);
});

test('hitting a monster does damage (rock 10, crowbar 30, x2 with strong arm)', () => {
  for (const [kind, power, want] of [['rock', 1, DAMAGE.rock], ['crowbar', 1, DAMAGE.crowbar], ['rock', 2, 2 * DAMAGE.rock]]) {
    const th = new Throwables(fakeScene);
    th.add(kind, new Vector3(0, 1.13, 0));
    const target = { pos: new Vector3(3, 1.1, 0), radius: 0.6, ref: 'monster' };
    const hands = [null, { pos: new Vector3(0, 1.2, 0), trigger: false }];
    let hits = [];
    th.update(DT, hands, floor, [target]);
    hands[1].trigger = true;
    th.update(DT, hands, floor, [target]);
    for (let i = 0; i < 12; i++) { hands[1].pos.x += 9 * DT; th.update(DT, hands, floor, [target]); }
    hands[1].trigger = false;
    for (let i = 0; i < 72 && !hits.length; i++) hits = th.update(DT, hands, floor, [target], { power });
    assert.equal(hits.length, 1, `${kind} hit`);
    assert.equal(hits[0].damage, want);
  }
});

test('a slow toss does no damage', () => {
  const th = new Throwables(fakeScene);
  th.add('rock', new Vector3(0, 1.13, 0));
  const target = { pos: new Vector3(0.6, 1.0, 0), radius: 0.6, ref: 'm' };
  const hits = swingAndThrow(th, new Vector3(0, 1.2, 0), 0.5, [target]);
  assert.equal(hits.length, 0);
});

test('monster levels: level 1 = pale (100 HP), level 2 = crawler (150 HP), then tougher', () => {
  assert.equal(levelStats(1).hp, 100);
  assert.equal(levelStats(2).hp, 150);
  assert.equal(levelStats(2).name, LEVELS[1].name);
  assert.ok(levelStats(3).hp > levelStats(2).hp && levelStats(3).speed > levelStats(2).speed);
  assert.equal(formatTime(151), '2:31');
});


test('monster levels 3-5: the Gut, the Many-Eyed, the Swallower; then the types repeat, tougher', () => {
  assert.deepEqual([3, 4, 5].map((l) => levelStats(l).name), ['THE GUT', 'THE MANY-EYED', 'THE SWALLOWER']);
  assert.ok(levelStats(4).hp > levelStats(3).hp && levelStats(5).hp > levelStats(4).hp);
  assert.equal(levelStats(6).name, LEVELS[0].name);
  assert.ok(levelStats(6).hp > levelStats(1).hp && levelStats(6).speed > levelStats(1).speed);
  assert.ok(levelStats(5).hearing && levelStats(5).tongue > 2, 'swallower hunts by sound, has a tongue');
  assert.ok(levelStats(4).sight && levelStats(3).gait === 'burst');
});

test('hospital: 8 floors, every staircase has a hole above it, every room is reachable', () => {
  const L = hospital.floors.map((t) => t.trim().split('\n').map((r) => r.trimEnd()));
  assert.equal(L.length, 8);
  assert.equal(FLOOR_NAMES.length, 8);
  for (const rows of L) { assert.equal(rows.length, L[0].length); for (const r of rows) assert.equal(r.length, L[0][0].length); }
  L.forEach((rows, l) => rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (STAIR_DIRS[ch] && l < L.length - 1) assert.equal(L[l + 1][y][x], '~', `stairs at floor ${l} ${x},${y} need a hole above`);
    if (ch === '~') assert.ok(STAIR_DIRS[L[l - 1][y][x]] || '.rcPS'.includes(L[l - 1][y][x]), `hole at floor ${l} ${x},${y} must be over stairs or open floor`);
  })));
  const g = new Grid(gridFromDef(hospital));
  let start = null;
  L[0].forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'P' && !start) start = [x, y, 0]; }));
  const f = g.field(start);
  L.forEach((rows, l) => rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (g.walkable(x, y, l) && !g.stairOf(x, y, l)) assert.ok(Number.isFinite(f[g.idx(x, y, l)]), `floor ${l + 1} cell ${x},${y} can't be reached`);
  })));
  // Every floor has somewhere for monsters to come from.
  L.forEach((rows, l) => assert.ok(rows.some((r) => r.includes('S')), `floor ${l + 1} has a monster spawn`));
});

test('high scores: best time first, top 10 kept, your rank returned', () => {
  let list = [];
  for (const t of [30, 90, 10, 60]) list = addScore(list, { t }).list;
  assert.deepEqual(list.map((r) => r.t), [90, 60, 30, 10]);
  for (let i = 0; i < 12; i++) list = addScore(list, { t: 100 + i }).list;
  assert.equal(list.length, 10);
  const r = addScore(list, { t: 5 });
  assert.equal(r.rank, -1, 'too slow to make the board');
  assert.equal(addScore(list, { t: 500 }).rank, 0);
});

// ---- Shotgun -------------------------------------------------------------------
const gunScene = { add() {}, remove() {} };
const aimAhead = new Quaternion(); // looking down -Z
const gunHand = (trigger, grip = false) => ({ pos: new Vector3(0, 1.4, 0), quat: aimAhead, trigger, grip });

test('shotgun: fires once, then must be pumped (GRIP) before firing again', () => {
  const g = new Shotgun(gunScene);
  let shots = 0, clicks = 0;
  const cb = { onFire: () => shots++, onClick: () => clicks++ };
  g.update(DT, gunHand(false), cb);
  g.update(DT, gunHand(true), cb);  // BANG
  g.update(DT, gunHand(false), cb);
  g.update(DT, gunHand(true), cb);  // click: needs a pump
  assert.equal(shots, 1); assert.equal(clicks, 1); assert.ok(g.needsPump);
  g.update(DT, gunHand(false, true), cb);  // squeeze grip
  g.update(DT, gunHand(false, false), cb); // let go: pumped
  assert.ok(!g.needsPump);
  g.update(DT, gunHand(true), cb);
  assert.equal(shots, 2);
});

test('shotgun: hits the monster you aim at for 25, not one behind a wall or out of range', () => {
  assert.equal(SHOTGUN_DAMAGE, 25);
  const shot = { origin: new Vector3(0, 1.4, 0), dir: new Vector3(0, 0, -1) };
  const near = { pos: new Vector3(0.3, 1.3, -6), radius: 0.4, ref: 'near' };
  const far = { pos: new Vector3(0, 1.3, -(SHOTGUN_RANGE + 2)), radius: 0.4, ref: 'far' };
  const side = { pos: new Vector3(4, 1.3, -3), radius: 0.4, ref: 'side' };
  assert.equal(shotgunHit(shot, [far, side, near])?.ref, 'near');
  assert.equal(shotgunHit(shot, [far, side]), null);
  assert.equal(shotgunHit(shot, [near], () => true), null, 'wall in the way');
});

test('noise maker: thrown, it reports landing once (and never hurts)', () => {
  const th = new Throwables(fakeScene);
  const nz = th.add('noise', new Vector3(0, 1.13, 0));
  let landed = 0;
  const hands = [null, { pos: new Vector3(0, 1.2, 0), trigger: false }];
  const target = [{ pos: new Vector3(1.0, 1.2, 0), radius: 0.5, ref: 'm' }];
  th.update(DT, hands, floor, target);
  hands[1].trigger = true; th.update(DT, hands, floor, target);
  let hits = [];
  for (let i = 0; i < 10; i++) { hands[1].pos.x += 6 * DT; hits.push(...th.update(DT, hands, floor, target)); }
  hands[1].trigger = false;
  for (let i = 0; i < 72 * 6; i++) hits.push(...th.update(DT, hands, floor, target, { onLand: () => landed++ }));
  assert.equal(landed, 1);
  assert.ok(!nz.flying);
  assert.ok(hits.every((h) => h.damage === 0));
});

test('the shotgun levels up every 2 kills: 1.5x damage each level', () => {
  assert.equal(gunLevel(0), 1); assert.equal(gunLevel(1), 1); assert.equal(gunLevel(2), 2); assert.equal(gunLevel(5), 3);
  assert.equal(gunDamage(0), 25); assert.equal(gunDamage(1), 25);
  assert.equal(gunDamage(2), 37.5); assert.equal(gunDamage(4), 56.25); assert.equal(gunDamage(6), 84.375);
});

console.log(`${passed} tests passed`);
