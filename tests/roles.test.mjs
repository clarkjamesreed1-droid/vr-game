// Run with: node tests/roles.test.mjs
import assert from 'node:assert/strict';
import { assignRoles, monsterCount } from '../src/roles.js';
import { MAX_PLAYERS } from '../src/net.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }
const ids = (n) => [...Array(n)].map((_, i) => `p${i}`);
const count = (roles, r) => Object.values(roles).filter((x) => x === r).length;

test('room holds at most 10 players', () => assert.equal(MAX_PLAYERS, 10));

test('one monster, everyone else survives (2 to 10 players)', () => {
  for (let n = 2; n <= 10; n++) {
    const roles = assignRoles(ids(n), 'one');
    assert.equal(count(roles, 'monster'), 1);
    assert.equal(count(roles, 'survivor'), n - 1);
  }
});

test('two monsters mode: 2 monsters with 3+ players, 1 with 2 players', () => {
  assert.equal(monsterCount(2, 'two'), 1);
  for (let n = 3; n <= 10; n++) assert.equal(count(assignRoles(ids(n), 'two'), 'monster'), 2);
});

test('the monster is picked at random', () => {
  const seen = new Set();
  for (let k = 0; k < 200; k++) seen.add(Object.entries(assignRoles(ids(5), 'one')).find(([, r]) => r === 'monster')[0]);
  assert.equal(seen.size, 5);
});

test('?role= forces your own side', () => {
  for (let k = 0; k < 30; k++) {
    assert.equal(assignRoles(ids(6), 'one', { force: 'monster', me: 'p3' }).p3, 'monster');
    assert.equal(assignRoles(ids(6), 'two', { force: 'survivor', me: 'p3' }).p3, 'survivor');
  }
});

console.log(`${passed} tests passed`);
