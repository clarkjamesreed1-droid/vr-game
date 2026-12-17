// HUSH Extreme Survival: rocks and crowbars you pick up and THROW at monsters.
// Grab one with the trigger, swing your real arm and let go of the trigger to
// throw it: the faster your hand moves, the faster it flies. It falls under
// gravity, bounces off walls and floors and comes to rest where it lands (so
// you can go and pick it up again).
import * as THREE from '../../lib/three/three.module.js';

export const DAMAGE = { rock: 10, crowbar: 30, noise: 0 };
const GRAVITY = 9.8;
const PICK_RADIUS = 0.32;   // how close your hand must be to grab one
const HIT_SPEED = 2.5;      // m/s: slower than this does no damage
const MAX_SPEED = 26;

let mats = null;
function materials() {
  if (mats) return mats;
  mats = {
    rock: new THREE.MeshLambertMaterial({ color: 0x8a867c, emissive: 0x1a1916, flatShading: true }),
    bar: new THREE.MeshLambertMaterial({ color: 0x9a2a1a, emissive: 0x200604 }),
    tip: new THREE.MeshLambertMaterial({ color: 0x4a4a48 }),
    noise: new THREE.MeshLambertMaterial({ color: 0xe0a020, emissive: 0x2a1800 }),
    grille: new THREE.MeshLambertMaterial({ color: 0x1a1a1a }),
  };
  return mats;
}

function rockMesh() {
  const geo = new THREE.DodecahedronGeometry(0.085, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.8 + Math.random() * 0.4), p.getY(i) * (0.65 + Math.random() * 0.3), p.getZ(i) * (0.8 + Math.random() * 0.4));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, materials().rock);
}

function crowbarMesh() {
  const m = materials();
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.7, 8), m.bar);
  g.add(bar);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 12, Math.PI * 1.1), m.bar);
  hook.position.set(0.06, 0.35, 0);
  g.add(hook);
  const claw = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.03), m.tip);
  claw.position.set(-0.02, -0.36, 0);
  claw.rotation.z = 0.5;
  g.add(claw);
  return g;
}

// The noise maker: an orange box with a speaker and a light on top.
function noiseMesh() {
  const m = materials();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.09), m.noise));
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 12), m.grille);
  sp.rotation.x = Math.PI / 2; sp.position.z = 0.047;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0x401000 }));
  lamp.position.y = 0.055;
  g.add(sp, lamp);
  g.userData.lamp = lamp;
  return g;
}

export class Throwables {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.handPrev = [null, null];
    this.handVel = [new THREE.Vector3(), new THREE.Vector3()];
    this.holding = [null, null];
    this.lastTrig = [false, false];
  }

  clear() {
    for (const it of this.items) this.scene.remove(it.mesh);
    this.items = [];
    this.holding = [null, null];
  }

  add(kind, pos) {
    const mesh = kind === 'crowbar' ? crowbarMesh() : kind === 'noise' ? noiseMesh() : rockMesh();
    const it = { kind, mesh, pos: pos.clone(), vel: new THREE.Vector3(), spin: new THREE.Vector3(), flying: false, hitDone: true, held: -1 };
    it.pos.y += kind === 'crowbar' ? 0.03 : kind === 'noise' ? 0.05 : 0.07;
    if (kind === 'crowbar') mesh.rotation.set(Math.PI / 2, Math.random() * 6, 0);
    else mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    mesh.position.copy(it.pos);
    this.scene.add(mesh);
    this.items.push(it);
    return it;
  }

  // Is there already something lying within r metres of p?
  near(p, r = 0.6) { return this.items.some((it) => it.held < 0 && it.pos.distanceTo(p) < r); }

  // hands: [{ pos: Vector3, trigger: bool } | null] (world space).
  // colliders: [{min, max}] boxes things bounce off.
  // targets: [{ pos: Vector3 (body centre), radius, ref }].
  // Returns hits: [{ ref, damage, kind, point, dir }].
  update(dt, hands, colliders, targets, { power = 1, haptic = null, onThrow = null, onLand = null } = {}) {
    const hits = [];
    for (let i = 0; i < 2; i++) {
      const h = hands[i];
      if (!h) { this.handPrev[i] = null; this.lastTrig[i] = false; continue; }
      // Hand speed (smoothed over a few frames).
      if (this.handPrev[i] && dt > 0) {
        const v = h.pos.clone().sub(this.handPrev[i]).divideScalar(dt);
        this.handVel[i].lerp(v, 0.5);
      }
      this.handPrev[i] = h.pos.clone();
      const down = h.trigger && !this.lastTrig[i];
      const up = !h.trigger && this.lastTrig[i];
      this.lastTrig[i] = h.trigger;
      if (down && !this.holding[i]) {
        let best = null, bd = PICK_RADIUS;
        for (const it of this.items) {
          if (it.held >= 0) continue;
          const d = it.pos.distanceTo(h.pos);
          if (d < bd) { bd = d; best = it; }
        }
        if (best) { best.held = i; best.flying = false; this.holding[i] = best; haptic?.(i, 0.4, 40); }
      }
      const it = this.holding[i];
      if (it) {
        it.pos.copy(h.pos);
        it.mesh.position.copy(it.pos);
        if (up) { // THROW
          this.holding[i] = null;
          it.held = -1;
          it.vel.copy(this.handVel[i]).multiplyScalar(1.15);
          if (it.vel.length() > MAX_SPEED) it.vel.setLength(MAX_SPEED);
          it.flying = true;
          it.hitDone = it.kind === 'noise'; // the noise maker doesn't hurt
          it.thrown = true;
          it.spin.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, it.kind === 'crowbar' ? 14 : (Math.random() - 0.5) * 8);
          if (it.vel.length() > HIT_SPEED) { onThrow?.(it); haptic?.(i, 0.25, 30); }
        }
      }
    }

    for (const it of this.items) {
      if (!it.flying) continue;
      const r = it.kind === 'crowbar' ? 0.05 : 0.07;
      it.vel.y -= GRAVITY * dt;
      // Small sub-steps so fast throws don't pass through thin walls.
      const steps = Math.max(1, Math.ceil((it.vel.length() * dt) / 0.12));
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        it.pos.addScaledVector(it.vel, sdt);
        // Hit a monster?
        if (!it.hitDone && it.vel.length() > HIT_SPEED) {
          for (const tg of targets) {
            if (it.pos.distanceTo(tg.pos) < tg.radius + r) {
              const dir = it.vel.clone().setY(0).normalize();
              hits.push({ ref: tg.ref, damage: Math.round(DAMAGE[it.kind] * power), kind: it.kind, point: it.pos.clone(), dir });
              it.hitDone = true;
              it.vel.multiplyScalar(-0.2).setY(1.2); // bounce off it
              break;
            }
          }
        }
        // Bounce off walls/floors.
        for (const b of colliders) {
          if (it.pos.x < b.min.x - r || it.pos.x > b.max.x + r || it.pos.y < b.min.y - r || it.pos.y > b.max.y + r || it.pos.z < b.min.z - r || it.pos.z > b.max.z + r) continue;
          const pen = [
            [it.pos.x - (b.min.x - r), 0, -1], [(b.max.x + r) - it.pos.x, 0, 1],
            [it.pos.y - (b.min.y - r), 1, -1], [(b.max.y + r) - it.pos.y, 1, 1],
            [it.pos.z - (b.min.z - r), 2, -1], [(b.max.z + r) - it.pos.z, 2, 1],
          ].reduce((a, c) => (c[0] < a[0] ? c : a));
          const [d, axis, sign] = pen;
          const key = axis === 0 ? 'x' : axis === 1 ? 'y' : 'z';
          it.pos[key] += sign * d;
          if (it.vel[key] * sign < 0) it.vel[key] *= -0.3;
          // friction along the surface
          for (const k of ['x', 'y', 'z']) if (k !== key) it.vel[k] *= 0.75;
          it.spin.multiplyScalar(0.6);
          if (axis === 1 && sign > 0 && it.vel.length() < 0.6) { // resting on top
            it.flying = false;
            it.hitDone = true;
            it.vel.set(0, 0, 0);
            if (it.kind === 'crowbar') it.mesh.rotation.x = Math.PI / 2;
            if (it.thrown) { it.thrown = false; onLand?.(it); }
          }
        }
        if (!it.flying) break;
      }
      if (it.pos.y < -30) { it.flying = false; } // fell out of the world
      if (!it.flying && it.thrown) { it.thrown = false; onLand?.(it); }
      it.mesh.position.copy(it.pos);
      it.mesh.rotation.x += it.spin.x * dt;
      it.mesh.rotation.y += it.spin.y * dt;
      it.mesh.rotation.z += it.spin.z * dt;
    }
    return hits;
  }
}
