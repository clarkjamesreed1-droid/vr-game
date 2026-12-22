// NO VACANCY (build 100): the inn's plan and furniture (no three.js needed for these parts).
import assert from 'node:assert/strict';
import { planRun, furnish, LAST_ROOM, DOOR_W } from '../src/novacancy.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ok - ${name}`); };
const seeds = [1, 42, 777, 123456, 99999];

test('101 rooms (the lobby to ROOM 100), joined door to door', () => {
  for (const s of seeds) {
    const P = planRun(s);
    assert.equal(P.length, LAST_ROOM + 1);
    assert.equal(P[0].kind, 'lobby'); assert.equal(P[LAST_ROOM].kind, 'checkout');
    for (let k = 1; k < P.length; k++) {
      assert.equal(P[k].z0, P[k - 1].z1, 'rooms touch');
      assert.equal(P[k].entryX, P[k - 1].exitX, 'the door lines up');
      for (const x of [P[k].entryX]) assert.ok(Math.abs(x - P[k].cx) <= P[k].w / 2 - DOOR_W / 2, `room ${k}: entry door inside its wall`);
      assert.ok(Math.abs(P[k - 1].exitX - P[k - 1].cx) <= P[k - 1].w / 2 - DOOR_W / 2, `room ${k - 1}: exit door inside its wall`);
    }
  }
});
test('the same seed gives the same inn (friends share one)', () => assert.deepEqual(planRun(5), planRun(5)));
test('the Howl comes often but not all the time, never in the first rooms', () => {
  for (const s of seeds) {
    const H = planRun(s).filter((r) => r.howl).map((r) => r.n);
    assert.ok(H.length >= 6 && H.length <= 16, `${H.length} howls`);
    assert.ok(H[0] >= 7);
    for (let k = 1; k < H.length; k++) { assert.ok(H[k] - H[k - 1] >= 5, 'at least 5 rooms apart'); assert.ok(H[k] - H[k - 1] <= 14, 'at most 14 rooms apart'); }
  }
});
test('every room after the lobby has somewhere to hide, and a key if its door is locked', () => {
  for (const s of seeds) for (const r of planRun(s)) {
    const F = furnish(r);
    if (r.kind !== 'lobby' && r.kind !== 'checkout') assert.ok(F.beds.length + F.closets.length > 0, `room ${r.n} (${r.kind}) has no hiding spot`);
    if (r.locked) { assert.ok(F.key, `room ${r.n} is locked with no key`); assert.ok(Math.abs(F.key.x - r.cx) < r.w / 2 && F.key.z < r.z0 && F.key.z > r.z1, 'the key is in the room'); }
    for (const h of [...F.beds, ...F.closets]) {
      assert.ok(Math.hypot(h.x - r.exitX, h.z - r.z1) > 1.6, `room ${r.n}: furniture blocks the exit door`);
      if (r.n > 0) assert.ok(Math.hypot(h.x - r.entryX, h.z - r.z0) > 1.6, `room ${r.n}: furniture blocks the entry door`);
    }
  }
});
test('locked doors are never two in a row, never the last ones', () => {
  for (const s of seeds) { const P = planRun(s); for (let k = 1; k < P.length; k++) if (P[k].locked) { assert.ok(!P[k - 1].locked); assert.ok(k < LAST_ROOM - 1); } }
});
console.log(`${n} tests passed`);
