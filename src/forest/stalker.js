// HUSH Forest: THE STALKER, an original monster (bark-skinned, eyeless).
// Very tall and thin, grey-brown skin cracked like old tree bark, long
// clawed arms, no eyes, a lipless mouth of long teeth. Walks upright
// while it searches; drops onto all fours and gallops when it charges.
// Same API as the other monster models: root, radius, size, head, face,
// update(dt, pos, heading, speed), reach(handsWorld), addTo, removeFrom.
import * as THREE from '../../lib/three/three.module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

function limb(mat, r0, r1, seg = 8) {
  const geo = new THREE.CylinderGeometry(r1, r0, 1, seg);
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

// Two-bone reach: where the middle joint (elbow/knee) goes so both bones
// keep their length, bending towards `bend`.
function joint(out, from, to, l1, l2, bend) {
  _a.subVectors(to, from);
  const d = Math.min(_a.length(), l1 + l2 - 1e-3);
  _a.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _b.copy(bend).addScaledVector(_a, -bend.dot(_a)).normalize();
  return out.copy(from).addScaledVector(_a, x).addScaledVector(_b, h);
}

let M = null;
function mats() {
  if (M) return M;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#58504a'; g.fillRect(0, 0, 256, 256);
  // Bark: long vertical plates split by dark cracks, lighter ridges, a little moss.
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 256;
    g.strokeStyle = `rgba(20,14,10,${0.5 + Math.random() * 0.4})`; g.lineWidth = 1 + Math.random() * 3;
    g.beginPath(); g.moveTo(x, 0);
    for (let y = 0; y <= 256; y += 16) g.lineTo(x + (Math.random() - 0.5) * 10, y);
    g.stroke();
  }
  for (let i = 0; i < 120; i++) { g.strokeStyle = `rgba(30,20,15,${Math.random() * 0.6})`; g.lineWidth = 1; const x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 20, y + Math.random() * 6); g.stroke(); }
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(150,140,125,${Math.random() * 0.25})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 8 + Math.random() * 30); }
  for (let i = 0; i < 25; i++) { g.fillStyle = `rgba(60,80,30,${Math.random() * 0.4})`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 7, 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  M = {
    bark: new THREE.MeshLambertMaterial({ map: t, bumpMap: t, bumpScale: 4 }),
    gum: new THREE.MeshPhongMaterial({ color: 0x3a0a0c, specular: 0x553333, shininess: 70 }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x0a0202 }),
    tooth: new THREE.MeshPhongMaterial({ color: 0xc8bc98, specular: 0x444444, shininess: 40 }),
    claw: new THREE.MeshPhongMaterial({ color: 0x15100c, specular: 0x666666, shininess: 70 }),
  };
  return M;
}

function makeHead(m) {
  const head = new THREE.Group();          // +z = the way the face points
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), m.bark);
  skull.scale.set(0.11, 0.13, 0.17); skull.position.set(0, 0.03, 0.02);
  // Smooth bulges where eyes should be (it has none).
  for (const s of [-1, 1]) {
    const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m.bark);
    lump.scale.set(0.04, 0.014, 0.025); lump.position.set(s * 0.055, 0.07, 0.15);
    head.add(lump);
  }
  // Long jaw: the bottom of the face, split open by a lipless mouth.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.03, 0.02);
  const jawBone = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), m.bark);
  jawBone.scale.set(0.095, 0.05, 0.16); jawBone.position.set(0, -0.05, 0.03);
  jaw.add(jawBone);
  head.add(skull, jaw);
  // Mouth: dark gash, raw gums, two rows of long teeth (no lips at all).
  const gash = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), m.mouth);
  gash.scale.set(0.085, 0.03, 0.1); gash.position.set(0, -0.03, 0.1);
  const gumTop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 16, Math.PI), m.gum);
  gumTop.rotation.x = Math.PI / 2; gumTop.position.set(0, -0.015, 0.1);
  head.add(gash, gumTop);
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (i + 0.5) / 11;
    const up = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.065 + Math.random() * 0.03, 5), m.tooth);
    up.position.set(Math.cos(a) * 0.075, -0.035, 0.1 + Math.sin(a) * 0.075); up.rotation.x = Math.PI;
    head.add(up);
    const dn = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.06 + Math.random() * 0.025, 5), m.tooth);
    dn.position.set(Math.cos(a) * 0.07, -0.035, 0.09 + Math.sin(a) * 0.07);
    jaw.add(dn);
  }
  return { head, jaw };
}

function makeClawHand(m) {
  const g = new THREE.Group();                  // fingers along +z
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m.bark);
  palm.scale.set(0.05, 0.02, 0.06);
  g.add(palm);
  [-1.5, -0.5, 0.5, 1.5].forEach((k) => {
    const f = limb(m.bark, 0.011, 0.007, 5);
    const base = V(k * 0.022, 0, 0.04), tip = V(k * 0.04, -0.04, 0.2);
    f.span(base, tip);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.09, 5), m.claw);
    claw.position.copy(tip).add(V(0, -0.025, 0.03)); claw.rotation.x = Math.PI / 2 + 0.7;
    g.add(f, claw);
  });
  return g;
}

export function makeStalker(size = 1) {
  const m = mats();
  const root = new THREE.Group();
  root.scale.setScalar(size);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), m.bark);
  pelvis.scale.set(0.15, 0.1, 0.1);
  const torso = limb(m.bark, 0.11, 0.15, 10);   // hips -> chest
  const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), m.bark);
  chest.scale.set(0.22, 0.13, 0.12);
  const neck = limb(m.bark, 0.05, 0.04, 7);
  const { head, jaw } = makeHead(m);
  root.add(pelvis, torso, chest, neck, head);
  // Ribs showing through the bark on the sides.
  const ribs = new THREE.Group();
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.13 - i * 0.01, 0.008, 4, 10, Math.PI * 0.6), m.bark);
    r.position.set(0, 0.05 - i * 0.07, 0); r.rotation.set(Math.PI / 2, 0, s > 0 ? -0.3 : Math.PI + 0.3);
    ribs.add(r);
  }
  root.add(ribs);

  const arms = [-1, 1].map((s) => {
    const up = limb(m.bark, 0.05, 0.04), fore = limb(m.bark, 0.04, 0.028);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), m.bark);
    const hand = makeClawHand(m);
    root.add(up, fore, elbow, hand);
    return { s, up, fore, elbow, hand, target: null };
  });
  const legs = [-1, 1].map((s) => {
    const thigh = limb(m.bark, 0.07, 0.05), shin = limb(m.bark, 0.05, 0.03);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m.bark);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), m.bark);
    foot.scale.set(0.05, 0.03, 0.14);
    root.add(thigh, shin, knee, foot);
    return { s, thigh, shin, knee, foot };
  });

  const ARM = [0.55, 0.6], LEG = [0.62, 0.62];
  let t = 0, run = 0;
  const hip = V(0, 0, 0), ch = V(0, 0, 0), nk = V(0, 0, 0), hd = V(0, 0, 0);
  const sh = V(0, 0, 0), wr = V(0, 0, 0), el = V(0, 0, 0), hp = V(0, 0, 0), ft = V(0, 0, 0), kn = V(0, 0, 0);
  const lerpV = (o, a, b, k) => o.copy(a).lerp(b, k);

  function pose(moving) {
    const k = run;
    const bob = Math.abs(Math.sin(t)) * (0.04 + 0.08 * k) * moving;
    // Spine: upright (searching) .. low and long (galloping).
    lerpV(hip, V(0, 1.2, 0), V(0, 0.95, -0.45), k).y += bob;
    lerpV(ch, V(0, 1.8, 0.06), V(0, 1.05 + Math.sin(t * 2) * 0.05 * moving, 0.4), k).y += bob;
    lerpV(nk, V(0, 2.0, 0.12), V(0, 1.1, 0.62), k).y += bob;
    lerpV(hd, V(0, 2.12, 0.2), V(0, 1.08, 0.82), k).y += bob;
    pelvis.position.copy(hip);
    torso.span(hip, ch);
    chest.position.copy(ch);
    chest.quaternion.copy(torso.quaternion);
    ribs.position.copy(ch).lerp(hip, 0.25); ribs.quaternion.copy(torso.quaternion);
    neck.span(ch, nk);
    head.position.copy(hd);
    // Head points forward; it twitches and tilts, listening.
    head.rotation.set(0.25 - 0.1 * k + Math.sin(t * 0.7) * 0.08, Math.sin(t * 0.43) * 0.3 * (1 - k), Math.sin(t * 0.9) * 0.2 + (Math.random() < 0.02 ? (Math.random() - 0.5) * 0.6 : 0));
    jaw.rotation.x = 0.15 + 0.35 * k + 0.2 * Math.max(0, Math.sin(t * 1.3));
    for (const A of arms) {
      const ph = t + (A.s > 0 ? Math.PI : 0);
      _c.set(A.s * 0.22, 0, 0).applyQuaternion(torso.quaternion);
      sh.copy(ch).add(_c);
      if (A.target) wr.copy(A.target);
      else {
        // Upright: long arms hanging to the knees, swinging. Galloping: reach forward, slam down, pull back.
        const swing = Math.sin(ph) * 0.35 * moving;
        _a.set(A.s * 0.38, 0.55 - Math.abs(swing) * 0.2, 0.1 + swing);
        const cyc = (ph / (Math.PI * 2)) % 1;
        const reach = Math.sin(ph * 2) * 0.5 + 0.5;
        _b.set(A.s * 0.32, 0.03 + Math.max(0, Math.sin(ph * 2)) * 0.25 * moving, 0.75 + reach * 0.45 * moving);
        void cyc;
        wr.copy(_a).lerp(_b, k);
      }
      joint(el, sh, wr, ARM[0], ARM[1], _c.set(A.s * 0.6, 0.3 + 0.5 * k, -1));
      A.up.span(sh, el); A.fore.span(el, wr); A.elbow.position.copy(el);
      A.hand.position.copy(wr);
      A.hand.rotation.set(k * 0.3, A.s * 0.2, 0);
    }
    for (const L of legs) {
      const ph = t + (L.s > 0 ? 0 : Math.PI);
      hp.copy(hip).add(_c.set(L.s * 0.12, -0.05, 0));
      const stride = Math.sin(ph) * (0.35 + 0.25 * k) * moving;
      ft.set(L.s * 0.16, 0.04 + Math.max(0, Math.cos(ph)) * 0.15 * moving, hip.z + stride - 0.05 * k);
      joint(kn, hp, ft, LEG[0], LEG[1], _c.set(L.s * 0.2, 0.2, 1));
      L.thigh.span(hp, kn); L.shin.span(kn, ft); L.knee.position.copy(kn);
      L.foot.position.copy(ft).add(_c.set(0, -0.01, 0.06));
    }
    for (const A of arms) A.target = null;
  }
  pose(0);

  return {
    root, size, radius: 0.5 * size,
    head: V(0, 2.12, 0.2), face: V(0, 2.1, 0.3),
    update(dt, pos, heading, speed) {
      const moving = Math.min(1, speed / 1.5);
      const want = speed > 3.2 ? 1 : 0;
      run += (want - run) * Math.min(1, dt * 4);
      t += dt * (1.2 + speed * (1.6 + run * 0.8));
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      pose(moving);
    },
    // Hands to world points (the jump scare's claws).
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      arms.forEach((A, i) => { const w = handsWorld[A.s < 0 ? 0 : 1] || handsWorld[i]; if (w) { A.target = w.clone().applyMatrix4(inv); } });
      pose(0);
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}
