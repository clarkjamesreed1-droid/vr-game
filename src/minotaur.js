// HUSH Labyrinth: THE MINOTAUR (Be the Monster, Labyrinth map only).
// A huge bull-headed brute: shaggy dark-brown fur, a heavy hump of muscle
// across the shoulders, a long bull skull with a brass nose ring, glowing
// red eyes, long curved horns, a torn leather kilt, broken iron shackles on
// both wrists and cloven hooves. Built at human scale (head ~1.72 m); the
// Labyrinth uses it at size 2, so it's about 4 m tall.
// Same API as the other monster models: root, radius, size, head, face,
// slots, update(dt, pos, heading, speed), reach(handsWorld), addTo, removeFrom.
import * as THREE from '../lib/three/three.module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

function limb(mat, r0, r1, seg = 10) {
  const geo = new THREE.CylinderGeometry(r1, r0, 1, seg, 3);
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

// Two-bone reach (elbow/knee bends towards `bend`, bones keep their length).
function joint(out, from, to, l1, l2, bend) {
  _a.subVectors(to, from);
  const d = Math.min(_a.length(), l1 + l2 - 1e-3);
  _a.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _b.copy(bend).addScaledVector(_a, -bend.dot(_a)).normalize();
  return out.copy(from).addScaledVector(_a, x).addScaledVector(_b, h);
}

function canvasTex(size, draw, rep = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  return t;
}

let M = null;
function mats() {
  if (M) return M;
  // Shaggy fur: thousands of short dark strands over a brown base.
  const fur = canvasTex(256, (g, S) => {
    g.fillStyle = '#3a2618'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4000; i++) {
      const x = Math.random() * S, y = Math.random() * S, l = 4 + Math.random() * 9;
      const c = Math.random();
      g.strokeStyle = c < 0.45 ? 'rgba(20,12,6,0.55)' : c < 0.85 ? 'rgba(80,52,30,0.45)' : 'rgba(120,85,55,0.35)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y + l); g.stroke();
    }
  }, 2);
  const furBump = fur.clone(); furBump.colorSpace = THREE.NoColorSpace;
  // Bare hide (muzzle, chest, palms): dark leathery skin with pores and scars.
  const hide = canvasTex(128, (g, S) => {
    g.fillStyle = '#2a1c16'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '10,6,4' : '70,50,40'},${Math.random() * 0.35})`; g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(110,70,60,0.5)'; g.lineWidth = 1.5; g.beginPath(); const x = Math.random() * S, y = Math.random() * S; g.moveTo(x, y); g.lineTo(x + 20 + Math.random() * 20, y + (Math.random() - 0.5) * 14); g.stroke(); }
  });
  // Horn: pale ivory going dark at the base, with growth rings.
  const horn = canvasTex(128, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#2a2218'); gr.addColorStop(0.45, '#8a7a60'); gr.addColorStop(1, '#e8dcc0');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S * 0.7; y += 5 + Math.random() * 4) { g.fillStyle = `rgba(20,14,8,${0.25 + Math.random() * 0.3})`; g.fillRect(0, y, S, 1.5); }
  });
  const leather = canvasTex(128, (g, S) => {
    g.fillStyle = '#4a3020'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`; g.fillRect(Math.random() * S, Math.random() * S, 3, 1); }
    g.strokeStyle = '#1a0e08'; g.lineWidth = 2; for (let x = 6; x < S; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 4, S); g.stroke(); }
  });
  M = {
    fur: new THREE.MeshStandardMaterial({ map: fur, bumpMap: furBump, bumpScale: 2.5, roughness: 0.95, metalness: 0 }),
    hide: new THREE.MeshStandardMaterial({ map: hide, roughness: 0.7, metalness: 0 }),
    horn: new THREE.MeshStandardMaterial({ map: horn, roughness: 0.45, metalness: 0 }),
    hoof: new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.4 }),
    nose: new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.25 }),   // wet nose
    brass: new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.3, metalness: 0.9 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.55, metalness: 0.8 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xff2a10 }),
    socket: new THREE.MeshBasicMaterial({ color: 0x050302 }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xd8cca8, roughness: 0.5 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x3a0e0c, roughness: 0.4 }),
    leather: new THREE.MeshStandardMaterial({ map: leather, roughness: 0.85, side: THREE.DoubleSide }),
  };
  return M;
}

const blob = (mat, sx, sy, sz, x, y, z, seg = 16) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)), mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  return m;
};

// A horn: tapering, curving out sideways, then forward and up at the tip.
function makeHorn(m, side) {
  const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(side * 0.16, 0.03, -0.02), V(side * 0.3, 0.1, 0.03), V(side * 0.36, 0.24, 0.12), V(side * 0.33, 0.36, 0.2)]);
  const g = new THREE.Group();
  const N = 12;
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N;
    const r0 = 0.05 * (1 - t0) + 0.004, r1 = 0.05 * (1 - t1) + 0.004;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 10), m.horn);
    const p0 = curve.getPoint(t0), p1 = curve.getPoint(t1);
    _a.subVectors(p1, p0); const len = _a.length();
    seg.geometry.translate(0, 0.5, 0);
    seg.position.copy(p0); seg.scale.set(1, len * 1.05, 1);
    seg.quaternion.setFromUnitVectors(UP, _a.normalize());
    // Horn texture runs base (dark) to tip (pale).
    const uv = seg.geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (t0 + (t1 - t0) * uv.getY(k)));
    g.add(seg);
  }
  return g;
}

function makeHead(m) {
  const head = new THREE.Group();   // origin = centre of the skull; +z forward
  // Skull, brow ridge, forelock of shaggy fur.
  head.add(blob(m.fur, 0.15, 0.15, 0.16, 0, 0.02, -0.02));
  head.add(blob(m.fur, 0.16, 0.05, 0.08, 0, 0.09, 0.07));
  for (let i = 0; i < 7; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), m.fur);
    tuft.position.set((i - 3) * 0.035, 0.12, 0.08 + Math.abs(i - 3) * -0.01);
    tuft.rotation.set(2.4 + Math.random() * 0.3, 0, (i - 3) * 0.15);
    head.add(tuft);
  }
  // Long bull muzzle: wide, flat on top, ending in a broad wet nose.
  head.add(blob(m.fur, 0.11, 0.1, 0.16, 0, -0.04, 0.14));
  head.add(blob(m.hide, 0.095, 0.075, 0.07, 0, -0.07, 0.28));
  const nose = blob(m.nose, 0.085, 0.055, 0.035, 0, -0.06, 0.335);
  head.add(nose);
  for (const s of [-1, 1]) {
    const nostril = blob(m.socket, 0.02, 0.014, 0.012, s * 0.038, -0.06, 0.365, 8);
    nostril.rotation.z = s * 0.4;
    head.add(nostril);
  }
  // Brass ring through the nose.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 8, 20), m.brass);
  ring.position.set(0, -0.1, 0.36);
  head.add(ring);
  // Eyes: set wide on the sides, deep sockets, glowing red.
  for (const s of [-1, 1]) {
    head.add(blob(m.socket, 0.035, 0.028, 0.03, s * 0.115, 0.04, 0.1, 10));
    const eye = blob(m.eye, 0.017, 0.015, 0.015, s * 0.126, 0.04, 0.115, 10);
    head.add(eye);
    head.add(blob(m.fur, 0.05, 0.015, 0.035, s * 0.11, 0.075, 0.1, 8));   // heavy brow over it
  }
  // Ears: sideways, under the horns.
  for (const s of [-1, 1]) {
    const ear = blob(m.fur, 0.08, 0.025, 0.04, s * 0.2, 0.02, -0.04, 10);
    ear.rotation.z = s * -0.35;
    head.add(ear);
    const inner = blob(m.hide, 0.06, 0.012, 0.025, s * 0.205, 0.03, -0.025, 8);
    inner.rotation.z = s * -0.35;
    head.add(inner);
  }
  // Horns.
  for (const s of [-1, 1]) {
    const h = makeHorn(m, s);
    h.position.set(s * 0.1, 0.1, -0.02);
    head.add(h);
  }
  // Lower jaw: hangs open, a row of blunt teeth and a couple of tusks.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0.06);
  head.add(jaw);
  jaw.add(blob(m.fur, 0.085, 0.035, 0.15, 0, -0.03, 0.1));
  jaw.add(blob(m.mouth, 0.07, 0.02, 0.12, 0, 0.0, 0.12));
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.017;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.025, 0.012), m.tooth);
    tooth.position.set(x, 0.015, 0.2 - Math.abs(x) * 0.6);
    jaw.add(tooth);
  }
  for (const s of [-1, 1]) {
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 6), m.tooth);
    tusk.position.set(s * 0.065, 0.04, 0.16); tusk.rotation.z = s * -0.2;
    jaw.add(tusk);
  }
  // Drool strands.
  for (const s of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0015, 0.12, 4), new THREE.MeshStandardMaterial({ color: 0xc8c0b0, transparent: true, opacity: 0.55, roughness: 0.1 }));
    d.position.set(s * 0.05, -0.09, 0.2);
    jaw.add(d);
  }
  return { head, jaw };
}

function makeHand(m) {
  const g = new THREE.Group();   // fingers along +z, palm down
  g.add(blob(m.hide, 0.06, 0.03, 0.07, 0, 0, 0.02, 12));
  g.add(blob(m.fur, 0.065, 0.032, 0.05, 0, 0.012, -0.02, 12));
  const fingers = [];
  [-1.5, -0.5, 0.5, 1.5].forEach((k) => {
    const f = limb(m.hide, 0.017, 0.014, 7);
    f.span(V(k * 0.026, 0, 0.07), V(k * 0.03, -0.035, 0.15));
    const tip = limb(m.hide, 0.014, 0.011, 7);
    tip.span(V(k * 0.03, -0.035, 0.15), V(k * 0.03, -0.075, 0.19));
    const nail = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.03, 5), m.hoof);
    nail.position.set(k * 0.03, -0.085, 0.2); nail.rotation.x = 2.2;
    g.add(f, tip, nail); fingers.push(f);
  });
  const thumb = limb(m.hide, 0.019, 0.014, 7);
  thumb.span(V(-0.05, -0.005, 0.02), V(-0.08, -0.04, 0.09));
  g.add(thumb);
  return g;
}

// A broken iron shackle with a few dangling chain links.
function makeShackle(m) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 14, 1, true), m.iron);
  band.material = m.iron;
  g.add(band);
  for (let i = 0; i < 4; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 6, 10), m.iron);
    link.position.set(0.06, -0.04 - i * 0.03, 0);
    link.rotation.y = i % 2 ? Math.PI / 2 : 0;
    g.add(link);
  }
  return g;
}

export function makeMinotaur(size = 1) {
  const m = mats();
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();   // leans forward when it charges
  root.add(body);

  // Torso: hips, belly, huge chest, the hump of muscle behind the neck.
  const pelvis = blob(m.fur, 0.2, 0.14, 0.15, 0, 0.98, 0);
  const belly = blob(m.fur, 0.21, 0.2, 0.17, 0, 1.15, 0.01);
  const chest = blob(m.fur, 0.3, 0.2, 0.2, 0, 1.36, 0.02);
  const pecs = [-1, 1].map((s) => blob(m.hide, 0.13, 0.1, 0.06, s * 0.12, 1.36, 0.15, 12));
  const hump = blob(m.fur, 0.24, 0.15, 0.17, 0, 1.52, -0.08);
  const abs = [];
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) abs.push(blob(m.hide, 0.05, 0.04, 0.025, s * 0.055, 1.22 - r * 0.075, 0.17 - r * 0.005, 8));
  const delts = [-1, 1].map((s) => blob(m.fur, 0.12, 0.12, 0.12, s * 0.33, 1.44, 0));
  body.add(pelvis, belly, chest, ...pecs, hump, ...abs, ...delts);
  // Thick bull neck and the head.
  const neck = blob(m.fur, 0.15, 0.14, 0.14, 0, 1.58, 0.06);
  body.add(neck);
  const { head, jaw } = makeHead(m);
  head.position.set(0, 1.72, 0.12);
  body.add(head);
  // Torn leather kilt with a rope belt.
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 6, 24), m.leather);
  belt.rotation.x = Math.PI / 2; belt.position.set(0, 1.02, 0); belt.scale.set(1, 0.78, 1);
  body.add(belt);
  const flaps = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.28 + (i % 3) * 0.05), m.leather);
    flap.geometry.translate(0, -0.14, 0);
    flap.position.set(Math.sin(a) * 0.21, 1.0, Math.cos(a) * 0.165);
    flap.rotation.y = a;
    body.add(flap); flaps.push(flap);
  }
  // Tail with a tuft.
  const tail = limb(m.fur, 0.035, 0.02, 6);
  const tuft = blob(m.fur, 0.04, 0.07, 0.04, 0, 0, 0, 8);
  body.add(tail, tuft);

  // Arms: massive, with big hands and broken shackles.
  const ARM = [0.4, 0.38];
  const arms = [-1, 1].map((s) => {
    const up = limb(m.fur, 0.085, 0.07), fore = limb(m.fur, 0.075, 0.055);
    const bicep = blob(m.fur, 0.075, 0.1, 0.075, 0, 0, 0, 12);
    const elbow = blob(m.fur, 0.065, 0.065, 0.065, 0, 0, 0, 10);
    const hand = makeHand(m);
    const shackle = makeShackle(m);
    root.add(up, fore, bicep, elbow, hand, shackle);
    return { s, up, fore, bicep, elbow, hand, shackle, target: null };
  });
  // Legs: thick thighs, backward-bent bull hocks, cloven hooves.
  const legs = [-1, 1].map((s) => {
    const thigh = limb(m.fur, 0.13, 0.1), shin = limb(m.fur, 0.09, 0.06), cannon = limb(m.fur, 0.055, 0.05);
    const knee = blob(m.fur, 0.08, 0.08, 0.08, 0, 0, 0, 10);
    const hoof = new THREE.Group();
    for (const k of [-1, 1]) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.09, 8, 1, false, 0, Math.PI), m.hoof);
      toe.rotation.y = k > 0 ? 0 : Math.PI; toe.position.set(k * 0.012, 0.045, 0.02);
      hoof.add(toe);
    }
    hoof.add(blob(m.fur, 0.055, 0.03, 0.055, 0, 0.1, 0, 8));
    root.add(thigh, shin, cannon, knee, hoof);
    return { s, thigh, shin, cannon, knee, hoof };
  });

  let t = 0, run = 0, lastMoving = 0;
  const sh = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0), hp = V(0, 0, 0), kn = V(0, 0, 0), hk = V(0, 0, 0), ft = V(0, 0, 0);
  const tailPts = [V(0, 0.98, -0.15), V(0, 0.6, -0.25)];

  function pose(moving) {
    const bob = Math.abs(Math.sin(t)) * 0.035 * moving;
    body.position.set(0, bob - 0.06 * run, 0.04 * run);
    body.rotation.x = 0.28 * run + Math.sin(t * 0.8) * 0.01;    // head down to charge
    head.rotation.set(-0.15 + 0.35 * run + Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.37) * 0.25 * (1 - run), Math.sin(t * 0.5) * 0.05);
    jaw.rotation.x = 0.1 + 0.15 * Math.max(0, Math.sin(t * 0.9)) + 0.15 * run;
    chest.scale.y = 0.2 * (1 + Math.sin(t * 0.7) * 0.03);       // heavy breathing
    flaps.forEach((f, i) => { f.rotation.x = Math.sin(t * 2 + i) * 0.15 * moving + 0.05; });
    body.updateMatrixWorld(true);
    const bm = body.matrix;
    // Tail swishes.
    _a.copy(tailPts[0]).applyMatrix4(bm);
    _b.set(Math.sin(t * 1.3) * 0.2, 0.55, -0.35).applyMatrix4(bm);
    tail.span(_a, _b); tuft.position.copy(_b);
    for (const A of arms) {
      sh.set(A.s * 0.36, 1.44, 0.0).applyMatrix4(bm);
      if (A.target) wr.copy(A.target);
      else {
        const sw = Math.sin(t + (A.s > 0 ? 0 : Math.PI)) * 0.3 * moving;
        wr.set(A.s * 0.48, 0.78 + run * 0.15, 0.05 + sw + run * 0.25).applyMatrix4(bm);
      }
      joint(el, sh, wr, ARM[0], ARM[1], _c.set(A.s * 0.5, -0.2, -1));
      A.up.span(sh, el); A.fore.span(el, wr);
      A.bicep.position.copy(sh).lerp(el, 0.45); A.bicep.quaternion.copy(A.up.quaternion);
      A.elbow.position.copy(el);
      A.hand.position.copy(wr);
      _a.subVectors(wr, el).normalize();
      A.hand.quaternion.setFromUnitVectors(V(0, 0, 1), _a);
      A.shackle.position.copy(el).lerp(wr, 0.85);
      A.shackle.quaternion.setFromUnitVectors(UP, _a);
    }
    for (const L of legs) {
      const ph = t + (L.s > 0 ? 0 : Math.PI);
      hp.set(L.s * 0.13, 0.94, 0).applyMatrix4(bm);
      const stride = Math.sin(ph) * (0.32 + 0.18 * run) * moving;
      ft.set(L.s * 0.15, Math.max(0, Math.cos(ph)) * 0.18 * moving, stride);
      // Bull leg: knee forward, hock backward.
      hk.set(L.s * 0.15, 0.3 + ft.y, ft.z - 0.12);
      joint(kn, hp, hk, 0.42, 0.3, _c.set(0, 0, 1));
      L.thigh.span(hp, kn); L.shin.span(kn, hk); L.cannon.span(hk, ft.clone().add(_c.set(0, 0.1, 0)));
      L.knee.position.copy(kn);
      L.hoof.position.copy(ft);
    }
    for (const A of arms) A.target = null;
  }
  pose(0);

  return {
    root, size, radius: 0.55 * size,
    head: V(0, 1.72, 0.12), face: V(0, 1.68, 0.4),
    slots: { head, hc: V(0, 0.05, -0.02), hr: 0.17, body, neck: V(0, 1.6, 0.06), sw: 0.6 },
    update(dt, pos, heading, speed) {
      const moving = Math.min(1, speed / 1.2);
      run += ((speed > 3 ? 1 : 0) - run) * Math.min(1, dt * 3);
      t += dt * (1.4 + speed * 1.6);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      lastMoving = moving;
      pose(moving);
    },
    // Hands to where a real player's hands are (world positions or null).
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      arms.forEach((A) => { const w = handsWorld[A.s < 0 ? 0 : 1]; A.target = w ? w.clone().applyMatrix4(inv) : null; });
      pose(lastMoving);
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}
