import test from 'node:test';
import assert from 'node:assert/strict';
import { wanderStep, clearAt, groundAt, MONSTER_SPEED } from '../src/devpowers.js';
import { freeAim, FREE_PITCH_MIN, FREE_PITCH_MAX } from '../src/hubcannon.js';
import { barrelDir } from '../src/cannon.js';
import { partyArea, ballHeights } from '../src/party.js';
import { Vector3 } from '../lib/three/three.module.js';

const box = (x0, y0, z0, x1, y1, z1) => ({ min: new Vector3(x0, y0, z0), max: new Vector3(x1, y1, z1) });

test('the dev monster walks straight at you on open ground', () => {
  const floor = [box(-50, -1, -50, 50, 0, 50)];
  const next = wanderStep(new Vector3(0, 0, 0), new Vector3(10, 0, 0), 0.5, floor);
  assert.ok(Math.abs(next.x - MONSTER_SPEED * 0.5) < 1e-6);
  assert.equal(next.y, 0);
});

test('the dev monster slides along a wall instead of going through it', () => {
  const boxes = [box(-50, -1, -50, 50, 0, 50), box(1, 0, -5, 1.3, 3, 5)];   // wall across x = 1..1.3
  let p = new Vector3(0, 0, 0);
  for (let i = 0; i < 50; i++) p = wanderStep(p, new Vector3(5, 0, 3), 0.05, boxes);
  assert.ok(p.x < 1 - 0.3, 'stayed this side of the wall');
  assert.ok(p.z > 0.5, 'slid along it');
  // walking through walls (when stuck) gets past
  for (let i = 0; i < 80; i++) p = wanderStep(p, new Vector3(5, 0, 3), 0.05, boxes, true);
  assert.ok(p.x > 1.3);
});

test('floors and knee-high steps do not block it; it steps up onto them', () => {
  const boxes = [box(-50, -1, -50, 50, 0, 50), box(2, 0, -2, 4, 0.3, 2)];
  assert.ok(clearAt(3, 0, 0, boxes));
  assert.equal(groundAt(3, 0, 0, boxes), 0.3);
  assert.equal(groundAt(0, 0, 0, boxes), 0);
});

test('free cannon aims any way round, pitch kept in range', () => {
  for (const look of [new Vector3(0, 0, 1), new Vector3(1, 0.2, 0), new Vector3(-1, -0.5, 0), new Vector3(0, 1, 0)]) {
    const a = freeAim(look.clone().normalize());
    assert.ok(a.pitch >= FREE_PITCH_MIN && a.pitch <= FREE_PITCH_MAX);
    const d = barrelDir(a.yaw, a.pitch);
    const flat = new Vector3(look.x, 0, look.z);
    if (flat.lengthSq() > 1e-6) assert.ok(new Vector3(d.x, 0, d.z).normalize().dot(flat.normalize()) > 0.999, 'points where you look');
  }
});

test('party fits under low ceilings', () => {
  assert.equal(partyArea('hub').top, 13.6);   // build 162: the new lobby is 14 m tall
  const low = partyArea('round', 3.0);
  assert.equal(low.top, 3.0);
  const b = ballHeights(3.0);
  assert.ok(b.up < 3.0 && b.down <= b.up && b.down > 1.5);
  const hub = ballHeights(8.6);
  assert.ok(Math.abs(hub.up - 8.4) < 1e-9 && Math.abs(hub.down - 6.2) < 1e-9);
});
