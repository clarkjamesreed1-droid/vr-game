// HUSH: scrolls you grab with the trigger and hold for 3 seconds to collect.
import * as THREE from '../lib/three/three.module.js';

export const HOLD_SECONDS = 3;
const GRAB_RADIUS = 0.22;

const paperGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.26, 12);
paperGeo.rotateZ(Math.PI / 2);
const capGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12);
capGeo.rotateZ(Math.PI / 2);

function makeScrollMesh() {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(paperGeo, new THREE.MeshLambertMaterial({ color: 0xe9dcae, emissive: 0x2a2208 }));
  const capMat = new THREE.MeshLambertMaterial({ color: 0x7a1010 });
  const a = new THREE.Mesh(capGeo, capMat); a.position.x = 0.14;
  const b = new THREE.Mesh(capGeo, capMat); b.position.x = -0.14;
  g.add(paper, a, b);
  g.userData.paper = paper;
  return g;
}

export class Scrolls {
  constructor(scene, colliders) {
    this.scene = scene;
    this.colliders = colliders;
    this.items = [];
    this.heldBy = [null, null]; // scroll held in each hand
  }

  clear() {
    for (const s of this.items) this.scene.remove(s.mesh);
    this.items = [];
    this.heldBy = [null, null];
  }

  spawn(spots) {
    this.clear();
    for (const spot of spots) {
      const mesh = makeScrollMesh();
      const p = spot.pos.clone();
      // Same small nudge on every headset (derived from the spot itself).
      const r = (k) => { const x = Math.sin(spot.pos.x * 12.9898 + spot.pos.z * 78.233 + k * 37.719) * 43758.5453; return x - Math.floor(x); };
      if (!spot.high) { p.x += (r(1) - 0.5) * 0.6; p.z += (r(2) - 0.5) * 0.6; }
      p.y += 0.045;
      mesh.position.copy(p);
      mesh.rotation.y = r(3) * Math.PI;
      this.scene.add(mesh);
      this.items.push({ mesh, pos: mesh.position, state: 'idle', held: 0, vy: 0, hand: -1, lastTick: 0 });
    }
  }

  // Height of the highest surface under point p (for dropped scrolls).
  groundUnder(p) {
    let top = 0;
    for (const b of this.colliders) {
      if (p.x >= b.min.x && p.x <= b.max.x && p.z >= b.min.z && p.z <= b.max.z && b.max.y <= p.y + 0.05) {
        top = Math.max(top, b.max.y);
      }
    }
    return top;
  }

  // hands: [{pos: Vector3, trigger: bool, triggerDown: bool}] for left/right.
  // Calls onCollect() when a scroll is collected; haptic(hand, strength, ms).
  update(dt, hands, { canCollect, onCollect, haptic }) {
    for (let i = 0; i < 2; i++) {
      const h = hands[i];
      let s = this.heldBy[i];
      if (!h) { if (s) this.drop(s); continue; }
      if (!s && h.triggerDown && canCollect) {
        let best = null, bestD = GRAB_RADIUS;
        for (const it of this.items) {
          if (it.state !== 'idle' && it.state !== 'falling') continue;
          const d = it.mesh.position.distanceTo(h.pos);
          if (d < bestD) { best = it; bestD = d; }
        }
        if (best) {
          best.state = 'held'; best.hand = i; best.held = 0; best.lastTick = 0;
          this.heldBy[i] = s = best;
          haptic(i, 0.4, 40);
        }
      }
      if (s) {
        if (!h.trigger || !canCollect) { this.drop(s); continue; }
        s.mesh.position.copy(h.pos);
        s.held += dt;
        const k = Math.min(1, s.held / HOLD_SECONDS);
        s.mesh.userData.paper.material.emissive.setRGB(0.16 + 0.8 * k, 0.13 + 0.6 * k, 0.03);
        if (Math.floor(s.held) > s.lastTick) { s.lastTick = Math.floor(s.held); haptic(i, 0.3, 30); }
        if (s.held >= HOLD_SECONDS) {
          s.state = 'gone';
          this.scene.remove(s.mesh);
          this.heldBy[i] = null;
          haptic(i, 1, 120);
          onCollect(s);
        }
      }
    }
    // Dropped scrolls fall to the surface below.
    for (const it of this.items) {
      if (it.state !== 'falling') continue;
      it.vy -= 9.8 * dt;
      it.mesh.position.y += it.vy * dt;
      const g = this.groundUnder(it.mesh.position) + 0.045;
      if (it.mesh.position.y <= g) { it.mesh.position.y = g; it.state = 'idle'; it.vy = 0; }
    }
  }

  // Scrolls lying around that someone could pick up.
  available() {
    return this.items.filter((it) => it.state === 'idle');
  }

  // An AI survivor finished collecting this scroll.
  take(it) {
    it.state = 'gone';
    this.scene.remove(it.mesh);
  }

  drop(s) {
    s.state = 'falling';
    s.vy = 0;
    s.held = 0;
    s.mesh.userData.paper.material.emissive.setHex(0x2a2208);
    if (s.hand >= 0) this.heldBy[s.hand] = null;
    s.hand = -1;
  }
}
