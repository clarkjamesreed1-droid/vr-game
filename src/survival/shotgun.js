// HUSH Extreme Survival: the low-tier pump shotgun (an item you can pick).
// It sits in your right hand. Trigger: BANG (25 damage to the monster you're
// aiming at, short range spread). Then it must be pumped: squeeze the GRIP
// button (the side button) and let go. Unlimited shells.
import * as THREE from '../../lib/three/three.module.js';

export const SHOTGUN_DAMAGE = 25;
// The gun levels up every 2 kills (your team's): each level hits 1.5x harder.
// Level 1: 25, level 2: 37.5, level 3: 56, level 4: 84...
export const gunLevel = (kills) => 1 + Math.floor(kills / 2);
export const gunDamage = (kills) => SHOTGUN_DAMAGE * 1.5 ** (gunLevel(kills) - 1);
export const SHOTGUN_RANGE = 22;     // metres
const SPREAD = 0.11;                 // how far off-centre still hits (radians, roughly)

let mats = null;
function materials() {
  if (mats) return mats;
  mats = {
    metal: new THREE.MeshPhongMaterial({ color: 0x3a3c40, specular: 0x666666, shininess: 50 }),
    wood: new THREE.MeshLambertMaterial({ color: 0x6a3e1c }),
    flash: new THREE.MeshBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0.9, fog: false, depthWrite: false }),
  };
  return mats;
}

// Barrel points along -Z (like the controller's pointing ray).
export function makeShotgunModel() {
  const m = materials();
  const g = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.62, 10), m.metal);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.045, -0.3);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.46, 8), m.metal); // magazine tube
  tube.rotation.x = Math.PI / 2; tube.position.set(0, 0.015, -0.25);
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.2), m.metal);
  receiver.position.set(0, 0.03, 0.02);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.3), m.wood);
  stock.position.set(0, -0.005, 0.26); stock.rotation.x = 0.18;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.045), m.wood);
  grip.position.set(0, -0.04, 0.08); grip.rotation.x = -0.35;
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10), m.wood); // the sliding fore-end
  pump.rotation.x = Math.PI / 2; pump.position.set(0, 0.018, -0.28);
  const flash = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 8), m.flash);
  flash.rotation.x = -Math.PI / 2; flash.position.set(0, 0.045, -0.72); flash.visible = false;
  const light = new THREE.PointLight(0xffc060, 0, 8);
  light.position.set(0, 0.05, -0.7);
  g.add(barrel, tube, receiver, stock, grip, pump, flash, light);
  g.userData = { pump, flash, light };
  return g;
}

export class Shotgun {
  constructor(scene) {
    this.scene = scene;
    this.model = makeShotgunModel();
    this.model.visible = false;
    scene.add(this.model);
    this.state = 'ready';   // ready | pump (needs pumping)
    this.lastTrig = false;
    this.lastGrip = false;
    this.flashT = 0;
    this.kick = 0;
    this.pumpT = 0;
  }

  set visible(v) { this.model.visible = v; }
  get needsPump() { return this.state === 'pump'; }

  reset() { this.state = 'ready'; this.lastTrig = this.lastGrip = false; this.flashT = 0; this.kick = 0; }

  // hand: { pos, quat (aim), trigger, grip } or null.
  // Returns a shot { origin, dir } on the frame it fires, else null.
  update(dt, hand, { onFire = null, onPump = null, onClick = null } = {}) {
    const u = this.model.userData;
    this.flashT = Math.max(0, this.flashT - dt);
    u.flash.visible = this.flashT > 0.03;
    u.light.intensity = this.flashT > 0 ? 6 * (this.flashT / 0.08) : 0;
    this.kick = Math.max(0, this.kick - dt * 6);
    this.pumpT = Math.max(0, this.pumpT - dt * 4);
    u.pump.position.z = -0.28 + Math.sin(this.pumpT * Math.PI) * 0.09; // slide back and forward
    if (!hand) { this.model.visible = false; return null; }
    this.model.visible = true;
    this.model.position.copy(hand.pos);
    this.model.quaternion.copy(hand.quat);
    this.model.rotateX(this.kick * 0.5);               // recoil: barrel kicks up
    this.model.translateZ(this.kick * 0.06);

    let shot = null;
    const trigDown = hand.trigger && !this.lastTrig;
    const gripUp = !hand.grip && this.lastGrip;
    this.lastTrig = hand.trigger;
    if (hand.grip && !this.lastGrip && this.state === 'pump') this.pumpT = 0.5; // slide back
    this.lastGrip = hand.grip;
    if (gripUp && this.state === 'pump') { this.state = 'ready'; this.pumpT = 1; onPump?.(); }
    if (trigDown) {
      if (this.state === 'ready') {
        this.state = 'pump';
        this.flashT = 0.08;
        this.kick = 1;
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(hand.quat).normalize();
        const origin = hand.pos.clone().addScaledVector(dir, 0.7);
        u.flash.rotation.z = Math.random() * 6;
        shot = { origin, dir };
        onFire?.(shot);
      } else onClick?.(); // needs a pump first
    }
    return shot;
  }
}

// Which target does a shot hit? targets: [{ pos, radius, ref }]. blocked(a, b)
// tells if a wall is in the way. Nearest hit within range and spread wins.
export function shotgunHit(shot, targets, blocked = () => false) {
  let best = null, bestT = SHOTGUN_RANGE;
  const to = new THREE.Vector3();
  for (const tg of targets) {
    to.subVectors(tg.pos, shot.origin);
    const t = to.dot(shot.dir);
    if (t < -0.3 || t > bestT) continue;
    const off = to.clone().addScaledVector(shot.dir, -t).length();
    if (off > tg.radius + Math.max(0.15, t * SPREAD)) continue;   // the spread widens with distance
    if (blocked(shot.origin, tg.pos)) continue;
    best = tg; bestT = t;
  }
  return best;
}
