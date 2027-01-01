// HUSH: arm-based locomotion ("push the world with your hands").
//
// Pure physics, no rendering, so it can be unit-tested in Node.
// Coordinates: the player "rig" is a point in the world. Head and hand
// positions come from the headset in rig-local space (rig never rotates;
// the player turns their real body).
//
// How movement works:
//  - When a hand touches a surface it sticks to that spot (the "anchor").
//  - While stuck, moving your real hand moves your BODY the opposite way,
//    so pulling a hand backwards along the floor pushes you forward and
//    pushing down into the floor lifts you up.
//  - Lifting the hand off the surface releases it. If no hand is touching,
//    you keep the speed you had (that's the jump) and gravity pulls you down.
//  - Walls and ceilings are SLIPPERY: a hand on a wall slides along it and
//    can only push you away from it (wall jumps), it never holds you, so you
//    don't stick to walls and gravity keeps working. Only floors and the
//    tops of things (surfaces facing up) grip.
//  - Your body (a capsule from your eyes down to roughly where your hands
//    hang) collides with walls and floors so you can't pass through them.

import { Vector3 } from '../lib/three/three.module.js';

export const DEFAULTS = {
  gravity: 9.8,            // m/s^2
  handRadius: 0.07,        // m, size of the hand collider
  headRadius: 0.17,        // m
  bodyRadius: 0.16,        // m
  bodyLength: 0.75,        // m from eyes down to bottom of body; calibratable
  maxArmLength: 1.8,       // m, hand anchor further than this from head lets go (long arms)
  releaseDistance: 0.015,  // m, lift hand this far off a surface to let go
  velocityFrames: 6,       // frames averaged for launch velocity
  jumpMultiplier: 1.25,    // launch boost
  moveBoost: 1,            // each pull moves you this much further (monster speed abilities)
  maxJumpSpeed: 7.5,       // m/s
  maxFallSpeed: 33,        // m/s (build 152/154: high, so the trampoline can bounce you right up to the dark opening)
  groundFriction: 8,       // how fast body sliding stops when resting on floor
  respawnBelowY: -20,
  airDrag: 0,              // zero gravity (build 65): drifting slows down this fast...
  minDrift: 0,             // ...but never below this speed (m/s)
  gripNormalY: -2,         // surfaces facing up more than this grip; the rest are slippery (-2: every surface grips, walls too)
};

const _v = new Vector3();
const _up = new Vector3(0, 1, 0);
const _w = new Vector3();

// Long arms: your virtual hands reach further than your real ones, measured
// from each shoulder. With 1.35, relaxed hanging hands reach below your body,
// so you touch the floor with your hands instead of sitting on it.
export const ARM_SCALE = 1.35;
export function extendArms(headLocal, yaw, handLocals, scale = ARM_SCALE) {
  return handLocals.map((h, i) => {
    if (!h) return null;
    const shoulder = new Vector3(i === 0 ? -0.18 : 0.18, -0.25, 0).applyAxisAngle(_up, yaw).add(headLocal);
    return h.clone().sub(shoulder).multiplyScalar(scale).add(shoulder);
  });
}
const _q = new Vector3();

// Push a sphere out of every box it overlaps. Returns the total push vector
// (and fills `outNormal` with the direction of the biggest push).
export function resolveSphere(center, radius, boxes, outNormal) {
  const total = new Vector3();
  let best = 0;
  for (const b of boxes) {
    _q.set(
      Math.min(Math.max(center.x, b.min.x), b.max.x),
      Math.min(Math.max(center.y, b.min.y), b.max.y),
      Math.min(Math.max(center.z, b.min.z), b.max.z),
    );
    _v.subVectors(center, _q);
    const d2 = _v.lengthSq();
    if (d2 >= radius * radius) continue;
    let push;
    if (d2 > 1e-10) {
      const d = Math.sqrt(d2);
      push = _v.multiplyScalar((radius - d) / d).clone();
    } else {
      // Centre is inside the box: push out along the shallowest axis.
      const opts = [
        [b.max.x - center.x + radius, new Vector3(1, 0, 0)],
        [center.x - b.min.x + radius, new Vector3(-1, 0, 0)],
        [b.max.y - center.y + radius, new Vector3(0, 1, 0)],
        [center.y - b.min.y + radius, new Vector3(0, -1, 0)],
        [b.max.z - center.z + radius, new Vector3(0, 0, 1)],
        [center.z - b.min.z + radius, new Vector3(0, 0, -1)],
      ].sort((a, c) => a[0] - c[0]);
      push = opts[0][1].multiplyScalar(opts[0][0]);
    }
    center.add(push);
    total.add(push);
    const len = push.length();
    if (outNormal && len > best) {
      best = len;
      outNormal.copy(push).divideScalar(len);
    }
  }
  return total;
}

export class Locomotion {
  constructor(boxes, options = {}) {
    this.boxes = boxes;
    this.cfg = { ...DEFAULTS, ...options };
    this.rig = new Vector3();
    this.spawn = new Vector3();
    this.velocity = new Vector3();
    this.grounded = false;      // body resting on a floor
    this.history = [];
    this.hands = [0, 1].map(() => ({
      tracked: false,
      contact: false,
      anchor: new Vector3(),
      normal: new Vector3(),
      visual: new Vector3(),     // where the hand is drawn (never inside walls)
      last: new Vector3(),
      justTouched: false,
      impactSpeed: 0,
      slippery: false,           // touching a wall/ceiling (slides, doesn't hold)
    }));
  }

  setSpawn(p) {
    this.spawn.copy(p);
    this.respawn();
  }

  respawn() {
    this.rig.copy(this.spawn);
    this.velocity.set(0, 0, 0);
    this.history.length = 0;
    for (const h of this.hands) { h.contact = false; h.tracked = false; }
  }

  get anyContact() {
    return this.hands.some((h) => h.contact);
  }

  // A hand that is holding on (touching a floor or the top of something).
  get anyGrip() {
    return this.hands.some((h) => h.contact && !h.slippery);
  }

  // Set body length so relaxed hanging hands sit `margin` below the body
  // (hands touch the floor first).
  calibrate(headLocal, handLocals, margin = 0) {
    const ys = handLocals.filter(Boolean).map((h) => h.y);
    if (!ys.length) return this.cfg.bodyLength;
    const avg = ys.reduce((a, b) => a + b, 0) / ys.length;
    this.cfg.bodyLength = Math.min(1.3, Math.max(0.35, headLocal.y - avg - margin));
    return this.cfg.bodyLength;
  }

  // dt: seconds. headLocal: Vector3. handLocals: [Vector3|null, Vector3|null].
  update(dt, headLocal, handLocals) {
    const c = this.cfg;
    dt = Math.min(dt, 1 / 30); // avoid huge steps after a hitch
    const before = this.rig.clone();
    const wasGrip = this.anyGrip;

    // 1. Free flight: gravity + momentum when no hand is holding on
    //    (hands on walls don't hold you).
    if (!wasGrip) {
      this.velocity.y = Math.max(this.velocity.y - c.gravity * dt, -c.maxFallSpeed);
      if (c.airDrag > 0) {
        const sp = this.velocity.length();
        if (sp > c.minDrift) this.velocity.setLength(Math.max(c.minDrift, sp * Math.exp(-c.airDrag * dt)));
      }
      if (this.grounded) {
        const f = Math.exp(-c.groundFriction * dt);
        this.velocity.x *= f;
        this.velocity.z *= f;
      }
      this.rig.addScaledVector(this.velocity, dt);
    }
    this.resolveBody(headLocal);

    // 2. Hands.
    const head = this.rig.clone().add(headLocal);
    const corr = new Vector3();      // from gripping hands
    const push = new Vector3();      // from slippery (wall) hands
    let n = 0, m = 0;
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i];
      const local = handLocals[i];
      h.justTouched = false;
      if (!local) { h.tracked = false; h.contact = false; continue; }
      const phys = this.rig.clone().add(local);
      if (!h.tracked) { h.last.copy(phys); h.tracked = true; }

      if (h.contact) {
        _v.subVectors(phys, h.anchor);
        if (_v.dot(h.normal) > c.releaseDistance || h.anchor.distanceTo(head) > c.maxArmLength) {
          h.contact = false;
        } else if (h.slippery) {
          this.slide(h, phys, push) && m++;
        } else {
          corr.add(h.anchor).sub(phys);
          n++;
          h.visual.copy(h.anchor);
        }
      }
      if (!h.contact) {
        const hit = this.sweepHand(h.last, phys);
        if (hit) {
          h.contact = true;
          h.justTouched = true;
          h.impactSpeed = h.last.distanceTo(phys) / dt;
          h.anchor.copy(hit.pos);
          h.normal.copy(hit.normal);
          h.slippery = hit.normal.y < c.gripNormalY;
          if (h.slippery) {
            this.slide(h, phys, push) && m++;
          } else {
            corr.add(hit.pos).sub(phys);
            n++;
            h.visual.copy(hit.pos);
          }
        } else {
          h.visual.copy(phys);
        }
      }
      h.last.copy(h.visual);
    }

    // 3. Move the body so gripping hands stay where they are, and away from
    //    walls that hands are pushing into.
    if (n > 0) {
      this.rig.addScaledVector(corr, c.moveBoost / n);
      // With a boost the body moved further than the hand pulled: the grip
      // points come along, so the hands stay put relative to you.
      if (c.moveBoost !== 1) for (const h of this.hands) if (h.contact && !h.slippery) { h.anchor.addScaledVector(corr, (c.moveBoost - 1) / n); h.visual.copy(h.anchor); h.last.copy(h.visual); }
    }
    if (m > 0) this.rig.addScaledVector(push, 1 / m);
    if (n > 0 || m > 0) this.resolveBody(headLocal);

    // 4. Track velocity; launch when the last gripping hand lets go.
    const frameVel = this.rig.clone().sub(before).divideScalar(dt);
    if (this.anyGrip) {
      this.history.push(frameVel);
      if (this.history.length > c.velocityFrames) this.history.shift();
      this.velocity.set(0, 0, 0);
    } else {
      if (wasGrip) {
        const avg = new Vector3();
        for (const v of this.history) avg.add(v);
        if (this.history.length) avg.divideScalar(this.history.length);
        avg.multiplyScalar(c.jumpMultiplier);
        if (avg.length() > c.maxJumpSpeed) avg.setLength(c.maxJumpSpeed);
        this.velocity.copy(avg);
        this.history.length = 0;
      }
      // Walls never throw you: a hand pushing into a wall only keeps you
      // from going through it (step 3), it adds no speed.
    }

    if (this.rig.y + headLocal.y < c.respawnBelowY) this.respawn();
  }

  // A hand on a wall: it slides along the wall with your real hand, and only
  // the part of the movement INTO the wall pushes your body away. Returns
  // true when it pushed.
  slide(h, phys, push) {
    _v.subVectors(phys, h.anchor);
    const dn = _v.dot(h.normal);              // < 0: hand is pressed into the wall
    h.anchor.add(_v.addScaledVector(h.normal, -dn)); // anchor stays on the wall surface
    // Slid off the edge of the wall (doorway, corner): let go.
    _w.copy(h.anchor);
    if (resolveSphere(_w, this.cfg.handRadius * 1.3, this.boxes).lengthSq() === 0) {
      h.contact = false;
      h.visual.copy(phys);
      return false;
    }
    h.visual.copy(h.anchor).addScaledVector(h.normal, Math.max(dn, 0));
    if (dn >= 0) return false;
    push.addScaledVector(h.normal, -dn);
    return true;
  }

  // Move a hand from `from` to `to`; return the first surface it touches.
  sweepHand(from, to) {
    const r = this.cfg.handRadius;
    const dist = from.distanceTo(to);
    const steps = Math.max(1, Math.ceil(dist / (r * 0.5)));
    const p = new Vector3();
    const normal = new Vector3();
    for (let k = 1; k <= steps; k++) {
      p.lerpVectors(from, to, k / steps);
      const push = resolveSphere(p, r, this.boxes, normal);
      if (push.lengthSq() > 0) return { pos: p.clone(), normal: normal.clone() };
    }
    return null;
  }

  // Keep the head and body capsule out of walls, floors and ceilings.
  resolveBody(headLocal) {
    const c = this.cfg;
    this.grounded = false;
    const head = this.rig.clone().add(headLocal);
    const spheres = [
      [0, c.headRadius],
      [(c.bodyLength - c.bodyRadius) * 0.5, c.bodyRadius],
      [c.bodyLength - c.bodyRadius, c.bodyRadius],
    ];
    const normal = new Vector3();
    for (let pass = 0; pass < 2; pass++) {
      for (const [down, r] of spheres) {
        const p = head.clone();
        p.y -= down;
        const push = resolveSphere(p, r, this.boxes, normal);
        if (push.lengthSq() === 0) continue;
        this.rig.add(push);
        head.add(push);
        const into = this.velocity.dot(normal);
        if (into < 0) this.velocity.addScaledVector(normal, -into);
        if (normal.y > 0.7) this.grounded = true;
      }
    }
  }
}
