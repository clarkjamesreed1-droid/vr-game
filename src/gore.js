// HUSH: torn-off body parts that fall and tumble, plus dark goo droplets
// that splat on the floor. Stylized (dark, not bright red) on purpose.
import * as THREE from '../lib/three/three.module.js';

const gooGeo = new THREE.SphereGeometry(1, 6, 5);
const gooMat = new THREE.MeshLambertMaterial({ color: 0x2a0303, emissive: 0x0a0000 });
const MAX_GOO = 120;

export class Gore {
  constructor(scene, colliders) {
    this.scene = scene;
    this.colliders = colliders;
    this.pieces = [];   // { obj, vel, spin, resting }
    this.goo = [];      // { mesh, vel, landed }
    this.drips = [];    // { obj, offset, until, next }
  }

  floorUnder(p) {
    let top = 0;
    for (const b of this.colliders) {
      if (p.x >= b.min.x && p.x <= b.max.x && p.z >= b.min.z && p.z <= b.max.z && b.max.y <= p.y + 0.05) top = Math.max(top, b.max.y);
    }
    return top;
  }

  // Let go of a body part: it falls and tumbles.
  drop(obj, vel = new THREE.Vector3(), lift = 0.05) {
    if (obj.parent !== this.scene) this.scene.attach(obj);
    this.pieces.push({
      obj, vel: vel.clone(), resting: false, lift,
      spin: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6),
    });
  }

  // Burst of goo droplets from a world point.
  splash(at, count = 18, speed = 2) {
    for (let i = 0; i < count; i++) {
      if (this.goo.length >= MAX_GOO) this.scene.remove(this.goo.shift().mesh);
      const m = new THREE.Mesh(gooGeo, gooMat);
      m.scale.setScalar(0.012 + Math.random() * 0.02);
      m.position.copy(at);
      this.scene.add(m);
      const v = new THREE.Vector3((Math.random() - 0.5), Math.random() * 0.8 + 0.2, (Math.random() - 0.5)).normalize().multiplyScalar(speed * (0.4 + Math.random()));
      this.goo.push({ mesh: m, vel: v, landed: false });
    }
  }

  // Keep dripping from an object (a stump) for a few seconds.
  drip(obj, offset, seconds = 4) {
    this.drips.push({ obj, offset: offset.clone(), until: seconds, next: 0 });
  }

  update(dt) {
    for (const p of this.pieces) {
      if (p.resting) continue;
      p.vel.y -= 9.8 * dt;
      p.obj.position.addScaledVector(p.vel, dt);
      p.obj.rotation.x += p.spin.x * dt; p.obj.rotation.y += p.spin.y * dt; p.obj.rotation.z += p.spin.z * dt;
      const floor = this.floorUnder(p.obj.position) + p.lift;
      if (p.obj.position.y < floor) {
        p.obj.position.y = floor;
        if (Math.abs(p.vel.y) < 0.8) { p.resting = true; continue; }
        p.vel.y *= -0.25; p.vel.x *= 0.5; p.vel.z *= 0.5; p.spin.multiplyScalar(0.5);
        this.splash(p.obj.position, 4, 1);
      }
    }
    for (const g of this.goo) {
      if (g.landed) continue;
      g.vel.y -= 9.8 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      const floor = this.floorUnder(g.mesh.position);
      if (g.mesh.position.y <= floor + 0.003) {
        g.landed = true;
        g.mesh.position.y = floor + 0.003;
        const s = g.mesh.scale.x * 2.2;
        g.mesh.scale.set(s, 0.003, s); // splat
      }
    }
    const tmp = new THREE.Vector3();
    for (const d of this.drips) {
      d.until -= dt; d.next -= dt;
      if (d.until > 0 && d.next <= 0) {
        d.next = 0.08;
        d.obj.updateMatrixWorld(true);
        this.splash(tmp.copy(d.offset).applyMatrix4(d.obj.matrixWorld), 1, 0.3);
      }
    }
    this.drips = this.drips.filter((d) => d.until > 0 && d.obj.parent);
  }

  clear() {
    for (const p of this.pieces) this.scene.remove(p.obj);
    for (const g of this.goo) this.scene.remove(g.mesh);
    this.pieces = []; this.goo = []; this.drips = [];
  }
}
