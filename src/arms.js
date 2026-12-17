// HUSH: rip your own arm off (Be the Monster, survivors only).
//
//  - Grab one of your arms with your other hand (trigger) and hold 3 s: it
//    comes off, and you're holding it. That hand can't grab or climb now.
//  - Arms lie where they're dropped. Anyone alive can pick one up (trigger).
//  - Hold an arm against an empty shoulder for 3 s to put it on: your own
//    shoulder, or another player's (you can give arms, but nobody can take
//    yours off: only you can rip off your own arms).
//  - Dead survivors' bodies: hold one of their arms for 3 s to pull it off.
//
// Network messages (all only between players in the same round):
//   {t:'la', o:'new', id, c, hand, p, b}  a loose arm appears (held by the
//        sender in `hand`, or falling at p if hand < 0; b: it bleeds)
//   {t:'la', o:'pick', id, hand} / {o:'drop', id, p, v} / {o:'gone', id}
//   {t:'arm', k, c, to}   arm of colour c given to `to`'s shoulder k
//   {t:'barm', v, k}      arm k pulled off the body of dead player v
import * as THREE from '../lib/three/three.module.js';

export const HOLD_SECONDS = 3;
const PICK_RADIUS = 0.28;   // m, hand to the middle (or either end) of a loose arm
const RIP_RADIUS = 0.15;    // m, hand to your other arm
const SHOULDER_RADIUS = 0.3; // m, held arm to an empty shoulder
const BODY_RADIUS = 0.22;   // m, hand to a dead body's hand / arm
const LABELS = { rip: 'RIPPING ARM OFF', on: 'PUTTING ARM ON', give: 'GIVING ARM', take: 'PULLING ARM OFF' };

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const HOLD_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const UPV = new THREE.Vector3(0, 1, 0);
const LIE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

// Distance from p to the segment a-b.
export function segDist(p, a, b) {
  _s1.subVectors(b, a);
  const len2 = _s1.lengthSq();
  const t = len2 > 0 ? Math.min(1, Math.max(0, _s1.dot(_s2.subVectors(p, a)) / len2)) : 0;
  return p.distanceTo(_s2.copy(a).addScaledVector(_s1, t));
}

export class Arms {
  // makeArm(colour) -> Object3D; send(msg) broadcasts; gore/sound optional.
  constructor({ scene, makeArm, send = () => {}, gore = null, sound = null, onChange = () => {} }) {
    Object.assign(this, { scene, makeArm, send, gore, sound, onChange });
    this.mine = [0, 0];       // colour of each of your arms, -1 = ripped off
    this.items = new Map();   // id -> loose arm
    this.bodies = new Map();  // dead player id -> survivor model
    this.holding = [null, null]; // loose arm in each of your hands
    this.action = [null, null];  // { kind, key, t } per hand
    this.lastTrig = [false, false];
    this.prevHand = [null, null];
    this.handVel = [new THREE.Vector3(), new THREE.Vector3()];
    this.nextId = 0;
    this.myId = 'me';
    this.shoulderObj = [0, 1].map(() => { const o = new THREE.Object3D(); scene.add(o); return o; });
  }

  reset(color) {
    this.mine = [color, color];
    for (const it of this.items.values()) this.scene.remove(it.mesh);
    this.items.clear();
    this.bodies.clear();
    this.holding = [null, null];
    this.action = [null, null];
    this.onChange();
  }

  has(i) { return this.mine[i] >= 0; }
  get missing() { return this.mine.filter((c) => c < 0).length; }
  addBody(id, model) { if (model?.setArm) this.bodies.set(id, model); }

  // ---- loose arms -----------------------------------------------------------------
  spawn(id, c, at = null) {
    const mesh = this.makeArm(c);
    if (at) mesh.position.copy(at);
    this.scene.add(mesh);
    const it = { id, c, mesh, holder: null, hand: -1, vel: new THREE.Vector3(), resting: !at, yaw: Math.random() * 6.28 };
    this.items.set(id, it);
    return it;
  }
  remove(it) {
    this.scene.remove(it.mesh);
    this.items.delete(it.id);
    for (let i = 0; i < 2; i++) if (this.holding[i] === it) this.holding[i] = null;
  }
  bleed(it, shoulderAt = null) {
    if (!this.gore) return;
    if (shoulderAt) this.gore.splash(shoulderAt, 30, 2.2);
    this.gore.spurt(it.mesh, new THREE.Vector3(0, 0.43, 0), new THREE.Vector3(0, 1, 0), 2.5);
    this.gore.drip(it.mesh, new THREE.Vector3(0, 0.43, 0), 10, 0.1);
  }
  // A new arm in your hand i.
  newHeld(i, c, bleed, shoulderAt) {
    const id = `${this.myId}:${this.nextId++}`;
    const it = this.spawn(id, c);
    it.holder = 'me'; it.hand = i;
    this.holding[i] = it;
    if (bleed) this.bleed(it, shoulderAt);
    this.send({ t: 'la', o: 'new', id, c, hand: i, b: bleed ? 1 : 0 });
    return it;
  }
  letGo(i) {
    const it = this.holding[i];
    if (!it) return;
    this.holding[i] = null;
    it.holder = null; it.hand = -1; it.resting = false;
    it.vel.copy(this.handVel[i]).clampLength(0, 8);
    this.send({ t: 'la', o: 'drop', id: it.id, p: it.mesh.position.toArray(), v: it.vel.toArray() });
  }

  // ---- messages from other players --------------------------------------------------
  // remoteShoulder(id, k) -> world position of that player's shoulder (for blood).
  onMessage(m, myId, remoteShoulder = () => null) {
    if (m.t === 'la') {
      let it = this.items.get(m.id);
      if (m.o === 'new' && !it) {
        it = this.spawn(m.id, m.c, m.p ? new THREE.Vector3().fromArray(m.p) : null);
        if (m.hand >= 0) { it.holder = m.f; it.hand = m.hand; } else it.resting = false;
        if (m.b) this.bleed(it, remoteShoulder(m.f, m.hand >= 0 ? 1 - m.hand : 0));
      } else if (it && m.o === 'pick') {
        if (it.holder === 'me') return; // we both grabbed it: you keep it
        it.holder = m.f; it.hand = m.hand;
      } else if (it && m.o === 'drop') {
        if (it.holder === 'me') return;
        it.holder = null; it.hand = -1; it.resting = false;
        it.mesh.position.fromArray(m.p); it.vel.fromArray(m.v);
      } else if (it && m.o === 'gone') this.remove(it);
    } else if (m.t === 'arm' && m.to === myId) {
      // Someone put an arm on your shoulder.
      let k = m.k;
      if (this.has(k)) k = this.mine.findIndex((c) => c < 0);
      if (k < 0) { // no empty shoulder any more: it falls on the floor
        const id = `${this.myId}:${this.nextId++}`;
        const at = (this.lastShoulders?.[m.k] || new THREE.Vector3()).clone();
        const it = this.spawn(id, m.c, at);
        it.resting = false;
        this.send({ t: 'la', o: 'new', id, c: m.c, hand: -1, p: at.toArray() });
        return 'full';
      }
      this.mine[k] = m.c;
      this.onChange();
      this.sound?.chime();
      return 'got';
    } else if (m.t === 'barm') {
      this.bodies.get(m.v)?.setArm(m.k, -1);
    }
    return null;
  }
  // A player left: arms they held fall.
  playerLeft(id) {
    for (const it of this.items.values()) if (it.holder === id) { it.holder = null; it.hand = -1; it.resting = false; it.vel.set(0, 0, 0); }
  }

  // ---- every frame ----------------------------------------------------------------------
  // ctx: {
  //   active: you're an alive survivor in a round (else you can't use arms),
  //   hands: [{ pos, quat, trigger, busy } | null] (your hands, world; busy =
  //     holding a scroll), shoulders: [Vector3, Vector3] (yours, world),
  //   others: [{ id, shoulders: [V, V], arms: [c, c] }] alive survivors you
  //     can give an arm to, remoteHand(id, i) -> Vector3|null,
  //   floorUnder(p) -> y, haptic(i, strength, ms)
  // }
  // Returns wrist lines while you're doing something, else null.
  update(dt, ctx) {
    let wrist = null;
    for (let i = 0; i < 2; i++) {
      const h = ctx.active ? ctx.hands[i] : null;
      if (!h) {
        if (this.holding[i]) this.letGo(i);
        this.action[i] = null; this.lastTrig[i] = false; this.prevHand[i] = null;
        continue;
      }
      if (this.prevHand[i] && dt > 0) this.handVel[i].lerp(_a.subVectors(h.pos, this.prevHand[i]).divideScalar(dt), 0.5);
      this.prevHand[i] = (this.prevHand[i] || new THREE.Vector3()).copy(h.pos);
      const down = h.trigger && !this.lastTrig[i];
      this.lastTrig[i] = h.trigger;
      if (!h.trigger) { if (this.holding[i]) this.letGo(i); this.action[i] = null; continue; }
      if (h.busy) { this.action[i] = null; continue; }

      // Pick up a loose arm.
      if (down && !this.holding[i]) {
        let best = null, bestD = PICK_RADIUS;
        for (const it of this.items.values()) {
          if (it.holder) continue;
          const d = this.distToArm(h.pos, it.mesh);
          if (d < bestD) { best = it; bestD = d; }
        }
        if (best) {
          best.holder = 'me'; best.hand = i; best.resting = true;
          this.holding[i] = best;
          ctx.haptic(i, 0.5, 50);
          this.send({ t: 'la', o: 'pick', id: best.id, hand: i });
          this.action[i] = null;
          continue;
        }
      }

      // What is this hand doing (held for 3 s)?
      let want = null;
      const held = this.holding[i];
      if (held) {
        const k = this.mine.findIndex((c, j) => c < 0 && ctx.shoulders[j].distanceTo(h.pos) < SHOULDER_RADIUS);
        if (k >= 0) want = { kind: 'on', key: `on${k}`, k };
        else {
          for (const o of ctx.others) {
            const k2 = [0, 1].find((j) => o.arms[j] < 0 && o.shoulders[j].distanceTo(h.pos) < SHOULDER_RADIUS);
            if (k2 !== undefined) { want = { kind: 'give', key: `give${o.id}:${k2}`, id: o.id, k: k2 }; break; }
          }
        }
      } else {
        const j = 1 - i; // your other arm
        if (this.has(j) && ctx.hands[j] && segDist(h.pos, ctx.shoulders[j], ctx.hands[j].pos) < RIP_RADIUS) want = { kind: 'rip', key: `rip${j}`, k: j };
        else {
          for (const [id, body] of this.bodies) {
            for (const k of [0, 1]) {
              if (body.armColor(k) < 0 || !body.root.parent) continue;
              const hw = body.armHandWorld(k, _e1), sw = body.shoulderWorld(k, _e2);
              if (segDist(h.pos, sw, hw) < BODY_RADIUS) { want = { kind: 'take', key: `take${id}:${k}`, id, k, body }; break; }
            }
            if (want) break;
          }
        }
      }
      const act = this.action[i];
      if (!want) { this.action[i] = null; continue; }
      if (!act || act.key !== want.key) { this.action[i] = { ...want, t: 0 }; continue; }
      act.t += dt;
      ctx.haptic(i, 0.15 + 0.6 * Math.min(1, act.t / HOLD_SECONDS), 20);
      if (act.kind === 'rip') ctx.haptic(act.k, 0.2 + 0.7 * Math.min(1, act.t / HOLD_SECONDS), 20);
      wrist = [LABELS[act.kind], `${Math.max(0, HOLD_SECONDS - act.t).toFixed(1)}`];
      if (act.t < HOLD_SECONDS) continue;
      this.action[i] = null;
      this.finish(act, i, ctx);
      wrist = null;
    }

    // Loose arms: follow the hand holding them, or fall and lie on the floor.
    for (const it of this.items.values()) {
      if (it.holder === 'me') {
        const h = ctx.hands[it.hand];
        if (h) { it.mesh.position.copy(h.pos); it.mesh.quaternion.copy(h.quat).multiply(HOLD_TURN); }
      } else if (it.holder) {
        const p = ctx.remoteHand(it.holder, it.hand);
        if (p) { it.mesh.position.copy(p).y -= 0.05; it.mesh.quaternion.identity(); }
      } else if (!it.resting) {
        it.vel.y -= 9.8 * dt;
        it.mesh.position.addScaledVector(it.vel, dt);
        _q.setFromAxisAngle(UPV, it.yaw).multiply(LIE);
        it.mesh.quaternion.slerp(_q, Math.min(1, dt * 6));
        const floor = ctx.floorUnder(it.mesh.position) + 0.07;
        if (it.mesh.position.y < floor) {
          it.mesh.position.y = floor;
          if (Math.abs(it.vel.y) < 1) { it.resting = true; it.mesh.quaternion.copy(_q); }
          it.vel.y *= -0.25; it.vel.x *= 0.5; it.vel.z *= 0.5;
        }
      }
    }
    if (ctx.shoulders) {
      this.lastShoulders = ctx.shoulders.map((v) => v.clone());
      for (let i = 0; i < 2; i++) this.shoulderObj[i].position.copy(ctx.shoulders[i]);
    }
    return wrist;
  }

  distToArm(p, mesh) {
    _e1.set(0, 0.42, 0).multiplyScalar(mesh.scale.x).applyQuaternion(mesh.quaternion).add(mesh.position);
    _e2.set(0, -0.45, 0).multiplyScalar(mesh.scale.x).applyQuaternion(mesh.quaternion).add(mesh.position);
    return segDist(p, _e1, _e2);
  }

  finish(act, i, ctx) {
    if (act.kind === 'rip') {
      const c = this.mine[act.k];
      this.mine[act.k] = -1;
      this.onChange();
      this.sound?.rip();
      ctx.haptic(act.k, 1, 300); ctx.haptic(i, 1, 200);
      this.newHeld(i, c, true, ctx.shoulders[act.k]);
      if (this.gore) {
        this.shoulderObj[act.k].position.copy(ctx.shoulders[act.k]);
        this.gore.spurt(this.shoulderObj[act.k], new THREE.Vector3(), new THREE.Vector3(act.k ? 1 : -1, 0.6, 0), 3);
        this.gore.drip(this.shoulderObj[act.k], new THREE.Vector3(), 12, 0.12);
      }
    } else if (act.kind === 'on') {
      const it = this.holding[i];
      if (!it) return;
      this.mine[act.k] = it.c;
      this.onChange();
      this.remove(it);
      this.send({ t: 'la', o: 'gone', id: it.id });
      this.sound?.chime();
      ctx.haptic(i, 1, 150); ctx.haptic(act.k, 1, 150);
    } else if (act.kind === 'give') {
      const it = this.holding[i];
      if (!it) return;
      this.remove(it);
      this.send({ t: 'la', o: 'gone', id: it.id });
      this.send({ t: 'arm', k: act.k, c: it.c, to: act.id });
      this.sound?.chime();
      ctx.haptic(i, 1, 150);
      return { gave: act.id };
    } else if (act.kind === 'take') {
      const c = act.body.armColor(act.k);
      const sw = act.body.shoulderWorld(act.k, new THREE.Vector3());
      act.body.setArm(act.k, -1);
      this.send({ t: 'barm', v: act.id, k: act.k });
      this.sound?.rip();
      ctx.haptic(i, 1, 200);
      this.newHeld(i, c, true, sw);
    }
    return null;
  }
}
