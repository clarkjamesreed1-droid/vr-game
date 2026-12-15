// HUSH: creature models with procedural animation.
//  - Spider monster: black with a little red, glowing red eyes, 8 walking legs.
//  - Survivor: a dark, gorilla-like body that knuckle-walks on long arms.
import * as THREE from '../lib/three/three.module.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();

// A cylinder we can stretch between two points every frame.
function limb(mat, r0, r1) {
  const geo = new THREE.CylinderGeometry(r1, r0, 1, 7);
  geo.translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, mat);
  m.span = (from, to) => {
    _a.subVectors(to, from);
    const len = _a.length() || 1e-3;
    m.position.copy(from);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(UP, _a.divideScalar(len));
  };
  return m;
}

export function makeSpider() {
  const root = new THREE.Group();     // world position + facing
  const body = new THREE.Group();     // bobs while walking
  root.add(body);
  const black = new THREE.MeshLambertMaterial({ color: 0x0b0b0c });
  const red = new THREE.MeshLambertMaterial({ color: 0x8a0c0c, emissive: 0x300000 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a, fog: false });

  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), black);
  abdomen.scale.set(0.42, 0.34, 0.55);
  abdomen.position.set(0, 0.75, -0.45);
  const mark = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), red); // the "little red"
  mark.scale.set(0.1, 0.05, 0.16);
  mark.position.set(0, 1.08, -0.45);
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), black);
  thorax.position.set(0, 0.68, 0.12);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), black);
  head.position.set(0, 0.7, 0.42);
  body.add(abdomen, mark, thorax, head);
  for (const [x, y] of [[-0.06, 0.77], [0.06, 0.77], [-0.12, 0.72], [0.12, 0.72], [-0.04, 0.66], [0.04, 0.66]]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), eyeMat);
    e.position.set(x, y, 0.57);
    body.add(e);
  }
  // Fangs.
  for (const x of [-0.05, 0.05]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 6), red);
    f.position.set(x, 0.56, 0.55); f.rotation.x = Math.PI;
    body.add(f);
  }

  // Legs: hip on the thorax, knee high and out, foot on the floor.
  const legs = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let k = 0; k < 4; k++) {
      const upper = limb(black, 0.035, 0.025);
      const lower = limb(black, 0.025, 0.01);
      root.add(upper, lower);
      legs.push({
        side, k, upper, lower,
        phase: (k % 2 === 0 ? 0 : Math.PI) + (side > 0 ? Math.PI : 0),
        hipZ: 0.25 - k * 0.15,
        footZ: 0.75 - k * 0.5,
      });
    }
  }

  let t = 0;
  const hip = new THREE.Vector3(), knee = new THREE.Vector3(), foot = new THREE.Vector3();
  return {
    root,
    radius: 0.55,
    update(dt, pos, heading, speed) {
      t += dt * (2 + speed * 3.2);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      root.updateMatrixWorld(true);
      const moving = Math.min(1, speed / 1.5);
      body.position.y = Math.sin(t * 2) * 0.03 * moving;
      for (const L of legs) {
        const s = Math.sin(t + L.phase);
        const lift = Math.max(0, Math.cos(t + L.phase)) * 0.15 * moving;
        hip.set(L.side * 0.2, 0.7 + body.position.y, L.hipZ);
        foot.set(L.side * 0.95, lift, L.footZ + s * 0.25 * moving);
        knee.set(L.side * 0.62, 1.05 + lift, (L.hipZ + foot.z) / 2);
        // Local -> world (root has position + yaw only).
        root.localToWorld(hip); root.localToWorld(knee); root.localToWorld(foot);
        L.upper.span(hip, knee);
        L.lower.span(knee, foot);
      }
    },
    addTo(scene) { scene.add(root); for (const L of legs) { root.remove(L.upper, L.lower); scene.add(L.upper, L.lower); } },
    removeFrom(scene) { scene.remove(root); for (const L of legs) scene.remove(L.upper, L.lower); },
  };
}

export function makeSurvivor() {
  const root = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: 0x4a4644 });
  const skin = new THREE.MeshLambertMaterial({ color: 0x2c2a29 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf0f0e0 });
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), fur);
  torso.scale.set(0.3, 0.38, 0.25);
  torso.position.set(0, 0.72, 0);
  torso.rotation.x = 0.35;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), fur);
  head.position.set(0, 1.12, 0.12);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), skin);
  face.scale.set(1, 0.85, 0.6);
  face.position.set(0, 1.09, 0.24);
  root.add(torso, head, face);
  for (const x of [-0.05, 0.05]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), eyeMat);
    e.position.set(x, 1.13, 0.3);
    root.add(e);
  }
  const arms = [-1, 1].map((side) => {
    const a = limb(fur, 0.06, 0.05);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), skin);
    return { side, a, hand };
  });

  let t = 0;
  const sh = new THREE.Vector3(), hd = new THREE.Vector3();
  return {
    root,
    radius: 0.35,
    headHeight: 1.12,
    update(dt, pos, heading, speed, busy = false) {
      t += dt * (1.5 + speed * 2.5);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      root.updateMatrixWorld(true);
      const moving = Math.min(1, speed / 1.5);
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        sh.set(A.side * 0.3, 0.95, 0.05);
        if (busy) hd.set(A.side * 0.15, 0.75 + Math.sin(t * 6) * 0.03, 0.4); // fiddling with a scroll
        else hd.set(A.side * 0.4, 0.07 + Math.max(0, Math.cos(ph)) * 0.25 * moving, 0.35 + Math.sin(ph) * 0.45 * moving);
        root.localToWorld(sh); root.localToWorld(hd);
        A.a.span(sh, hd);
        A.hand.position.copy(hd);
      }
    },
    addTo(scene) { scene.add(root); for (const A of arms) scene.add(A.a, A.hand); },
    removeFrom(scene) { scene.remove(root); for (const A of arms) scene.remove(A.a, A.hand); },
  };
}
