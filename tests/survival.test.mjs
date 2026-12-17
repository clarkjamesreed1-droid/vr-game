// Run with: node tests/survival.test.mjs
// Extreme Survival: throwing (no rendering needed) and monster levels.
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three/three.module.js';
import { Throwables, DAMAGE } from '../src/survival/throwables.js';
import { levelStats, LEVELS, formatTime } from '../src/survival/survival.js';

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

console.log(`${passed} tests passed`);
