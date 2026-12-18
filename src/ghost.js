// Ghost mode: when you die in a round while others are still alive, you
// don't just watch. You float around as a see-through ghost:
//  - hold a TRIGGER to fly the way that hand points (through walls too),
//  - A or X: FLICKER the lights for everyone (the screen strobes dark),
//  - B: BOO, a spooky moan from where you are (players near you shiver),
//  - swing a hand fast through a body part or organ to knock it flying.
// Ghosts can't touch scrolls, keys or the gate, and monsters ignore them.
import * as THREE from '../lib/three/three.module.js';

export const GHOST = {
  flySpeed: 3.2,        // m/s at full trigger
  accel: 6,             // how fast you speed up / slow down
  minY: 0.15,           // lowest head-ish height above the floor (rig)
  maxY: 7,              // highest you can go
  flickerCooldown: 10,  // seconds
  booCooldown: 6,
  knockSpeed: 1.6,      // hand speed (m/s) that knocks things
  knockRadius: 0.35,
  chillRange: 2.5,      // living players this close feel a BOO
};

// Fly: each pulled trigger pushes you the way that hand points (head -> hand).
// Returns the new velocity. `rig` is moved in place. No gravity, no walls.
export function ghostFly(rig, vel, dt, headLocal, handLocals, triggers) {
  const want = new THREE.Vector3();
  for (let i = 0; i < 2; i++) {
    const h = handLocals[i];
    if (!h || triggers[i] < 0.1) continue;
    const dir = h.clone().sub(headLocal);
    dir.y += 0.25; // hands hang low: aim a bit higher than the hand itself
    if (dir.lengthSq() < 1e-4) continue;
    want.addScaledVector(dir.normalize(), triggers[i]);
  }
  if (want.lengthSq() > 1) want.normalize();
  want.multiplyScalar(GHOST.flySpeed);
  vel.lerp(want, 1 - Math.exp(-GHOST.accel * dt));
  rig.addScaledVector(vel, dt);
  rig.y = Math.min(GHOST.maxY, Math.max(GHOST.minY - 0.9, rig.y));
  return vel;
}

// Turn a survivor model into a glowing see-through ghost (its own materials,
// so other models keep theirs).
export function ghostify(model) {
  const seen = new Map();
  model.root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    const swap = (m) => {
      if (seen.has(m)) return seen.get(m);
      const g = new THREE.MeshBasicMaterial({
        color: 0xbfe6ff, transparent: true, opacity: 0.28, depthWrite: false,
        side: THREE.DoubleSide, fog: false,
      });
      seen.set(m, g);
      return g;
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    o.renderOrder = 5;
  });
  model.ghost = true;
  return model;
}

// Bob up and down a little and shimmer (call every frame on a ghost model).
export function ghostShimmer(model, t, seed = 0) {
  const k = 0.22 + Math.sin(t * 3.1 + seed) * 0.06;
  model.root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) o.material.opacity = k; });
}

// Cooldowns and button latches for the ghost's powers.
export function makeGhostPowers() {
  return {
    flicker: 0, boo: 0, latch: { flicker: false, boo: false },
    reset() { this.flicker = 0; this.boo = 0; this.latch.flicker = this.latch.boo = false; },
    // buttons: { flicker: bool, boo: bool }. Returns the powers to use now.
    update(dt, buttons) {
      this.flicker = Math.max(0, this.flicker - dt);
      this.boo = Math.max(0, this.boo - dt);
      const use = [];
      if (buttons.flicker && !this.latch.flicker && this.flicker <= 0) { this.flicker = GHOST.flickerCooldown; use.push('flicker'); }
      if (buttons.boo && !this.latch.boo && this.boo <= 0) { this.boo = GHOST.booCooldown; use.push('boo'); }
      this.latch.flicker = buttons.flicker; this.latch.boo = buttons.boo;
      return use;
    },
    wrist() {
      const f = this.flicker > 0 ? `FLICKER ${Math.ceil(this.flicker)}s` : 'FLICKER: A/X';
      const b = this.boo > 0 ? `BOO ${Math.ceil(this.boo)}s` : 'BOO: B';
      return `${f} · ${b}`;
    },
  };
}

// Lights flicker: a strobe of darkness over 1.4 s. Returns opacity 0..1 for
// a black sphere around the head, given time since the flicker started.
export function flickerDark(s) {
  if (s < 0 || s > 1.4) return 0;
  // Fixed pattern so it looks the same each time: on/off/on/off...
  const slots = [0.9, 0, 0.95, 0.2, 0, 0.92, 0.85, 0, 0.95, 0.5, 0.9, 0.3, 0, 0.8];
  return slots[Math.min(slots.length - 1, Math.floor(s / 0.1))];
}
