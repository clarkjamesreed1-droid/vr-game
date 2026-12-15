// HUSH: creature models with procedural animation.
//  - Pale monster: gaunt grey humanoid, TOP HALF ONLY, sunken glowing eyes,
//    gaping toothed jaw, very long clawed arms it drags itself along with.
//  - Survivor: dark gorilla-like body built from separable parts (head,
//    upper body, lower body) so the monster can tear it apart.
//  - Claw hand: what your own hands look like when you are the monster.
import * as THREE from '../lib/three/three.module.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A cylinder we can stretch between two points (in its parent's space).
function limb(mat, r0, r1, seg = 7) {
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

// Pale skin with faint darker streaks (wrinkles / ribs).
function skinTexture(ribs) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#9a96a0'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(40,35,50,${Math.random() * 0.15})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 6 + Math.random() * 18);
  }
  if (ribs) {
    g.strokeStyle = 'rgba(30,25,40,0.55)'; g.lineWidth = 3;
    for (let k = 0; k < 6; k++) {
      const y = 30 + k * 12;
      g.beginPath(); g.moveTo(10, y + 8); g.quadraticCurveTo(64, y - 6, 118, y + 8); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const PALE = 0xa6a2ac;
let _paleMat, _paleRibMat, _clawMat, _darkMat, _eyeMat, _toothMat;
function mats() {
  if (_paleMat) return;
  _paleMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: skinTexture(false) });
  _paleRibMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: skinTexture(true) });
  _clawMat = new THREE.MeshLambertMaterial({ color: 0x18161a });
  _darkMat = new THREE.MeshBasicMaterial({ color: 0x050405 });
  _eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  _toothMat = new THREE.MeshLambertMaterial({ color: 0xd8d2c0 });
}

// A long-fingered clawed hand. Fingers point along -Z (like a controller).
export function makeClawHand(scale = 1) {
  mats();
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.09), _paleMat);
  g.add(palm);
  const finger = (x, len, angle, curl) => {
    const f = limb(_paleMat, 0.011, 0.008, 5);
    const base = V(x, 0, -0.04);
    const tip = V(x + Math.sin(angle) * len, -curl, -0.04 - Math.cos(angle) * len);
    f.span(base, tip);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.045, 5), _clawMat);
    claw.position.copy(tip).add(V(Math.sin(angle) * 0.02, -0.01, -0.02));
    claw.rotation.x = -Math.PI / 2 - 0.4;
    g.add(f, claw);
  };
  finger(-0.03, 0.14, -0.15, 0.03);
  finger(-0.01, 0.16, -0.05, 0.03);
  finger(0.012, 0.16, 0.05, 0.03);
  finger(0.032, 0.13, 0.15, 0.03);
  finger(0.045, 0.08, 1.0, 0.0); // thumb
  g.scale.setScalar(scale);
  return g;
}

// A monkey hand: leathery palm, short thick fingers, a fur cuff at the wrist.
// Fingers point along -Z (like a controller).
const MONKEY = { fur: 0x5b3a1e, face: 0xc49a6c, palm: 0x7d5a3c, eye: 0x1a0e06 };
export function makeMonkeyHand(scale = 1) {
  const g = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: MONKEY.palm });
  const fur = new THREE.MeshLambertMaterial({ color: MONKEY.fur });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.08), skin);
  g.add(palm);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.05, 10), fur);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0, 0.06);
  g.add(cuff);
  const finger = (x, len, angle) => {
    const f = limb(skin, 0.013, 0.011, 6);
    const tip = V(x + Math.sin(angle) * len, -0.012, -0.04 - Math.cos(angle) * len);
    f.span(V(x, 0, -0.035), tip);
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), skin);
    knuckle.position.copy(tip);
    g.add(f, knuckle);
  };
  finger(-0.027, 0.065, -0.08);
  finger(-0.009, 0.072, -0.02);
  finger(0.009, 0.072, 0.02);
  finger(0.027, 0.06, 0.08);
  finger(0.042, 0.045, 0.9); // thumb
  g.scale.setScalar(scale);
  return g;
}

// ---- Pale monster (top half only) -----------------------------------------
export function makePaleMonster() {
  mats();
  const root = new THREE.Group();   // floor position + facing
  const body = new THREE.Group();   // lunges/bobs while crawling
  root.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), _paleRibMat);
  chest.scale.set(0.24, 0.3, 0.17);
  chest.position.set(0, 0.6, 0);
  chest.rotation.x = 0.7; // hunched forward
  body.add(chest);
  // Spine bumps on the back.
  for (let k = 0; k < 5; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), _paleMat);
    b.position.set(0, 0.48 + k * 0.08, -0.13 + k * 0.045);
    body.add(b);
  }
  // Torn-off waist: ragged strips hanging from where the legs should be.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18 + Math.random() * 0.12, 4), k % 2 ? _paleMat : _clawMat);
    strip.position.set(Math.cos(a) * 0.15, 0.32, Math.sin(a) * 0.1 - 0.08);
    strip.rotation.x = Math.PI;
    body.add(strip);
  }

  // Head: long skull, sunken eye sockets with glowing pupils, gaping jaw.
  const head = new THREE.Group();
  head.position.set(0, 0.88, 0.36);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), _paleMat);
  skull.scale.set(0.12, 0.16, 0.13);
  head.add(skull);
  for (const x of [-0.048, 0.048]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), _darkMat);
    socket.scale.set(1, 0.85, 0.5);
    socket.position.set(x, 0.035, 0.105);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), _eyeMat);
    eye.position.set(x, 0.035, 0.124);
    head.add(socket, eye);
  }
  const jaw = new THREE.Group(); // opens and shuts
  head.add(jaw);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), _darkMat);
  mouth.scale.set(0.055, 0.085, 0.04);
  mouth.position.set(0, -0.085, 0.1);
  jaw.add(mouth);
  for (let k = 0; k < 10; k++) {
    const top = k < 5;
    const x = -0.04 + (k % 5) * 0.02;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.03, 4), _toothMat);
    tooth.position.set(x, top ? -0.02 : -0.155, 0.125);
    if (top) tooth.rotation.x = Math.PI;
    jaw.add(tooth);
  }
  const neck = limb(_paleMat, 0.04, 0.03);
  body.add(neck);

  // Arms: shoulder -> elbow -> wrist, each with a big clawed hand.
  const arms = [-1, 1].map((side) => {
    const upper = limb(_paleMat, 0.045, 0.032);
    const fore = limb(_paleMat, 0.032, 0.024);
    const hand = makeClawHand(1.5);
    root.add(upper, fore, hand);
    return { side, upper, fore, hand };
  });

  let t = 0;
  const sh = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0);
  return {
    root,
    radius: 0.6,
    update(dt, pos, heading, speed) {
      t += dt * (1.2 + speed * 2.2);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      // Body lunges forward as the arms pull.
      body.position.z = Math.sin(t * 2) * 0.06 * moving;
      body.position.y = Math.abs(Math.sin(t)) * 0.05 * moving;
      head.rotation.z = Math.sin(t * 0.7) * 0.15;            // twitchy head tilt
      jaw.scale.y = 1 + 0.25 * Math.max(0, Math.sin(t * 1.3)); // jaw gapes
      neck.span(V(0, 0.8, 0.12).add(body.position), V(0, 0.82, 0.3).add(body.position));
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        const reach = (Math.sin(ph) + 1) / 2;               // 0 = pulled back, 1 = reaching
        const lift = Math.max(0, Math.cos(ph)) * 0.25 * moving;
        sh.set(A.side * 0.22, 0.76, 0.12).add(body.position);
        wr.set(A.side * 0.42, 0.04 + lift, 0.25 + reach * 0.85 * moving + (1 - moving) * 0.45);
        el.set(A.side * 0.55, 0.62 + lift * 0.5, (sh.z + wr.z) / 2 - 0.1);
        A.upper.span(sh, el);
        A.fore.span(el, wr);
        A.hand.position.copy(wr);
        A.hand.rotation.set(0.2 - lift, Math.PI + A.side * 0.25, 0); // fingers forward, palm down
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// ---- Survivor (tearable) -------------------------------------------------
export function makeSurvivor() {
  const root = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: MONKEY.fur });
  const skin = new THREE.MeshLambertMaterial({ color: MONKEY.face });
  const darkSkin = new THREE.MeshLambertMaterial({ color: MONKEY.palm });
  const eyeMat = new THREE.MeshLambertMaterial({ color: MONKEY.eye });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const gore = new THREE.MeshLambertMaterial({ color: 0x3a0606, emissive: 0x100000 });

  // Rest positions (root space).
  const HEAD = V(0, 1.12, 0.08), CHEST = V(0, 0.8, 0), HIPS = V(0, 0.5, 0), NECK = V(0, 1.0, 0.04);

  const upper = new THREE.Group();
  const lower = new THREE.Group();
  const head = new THREE.Group();
  root.add(upper, lower, head);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), fur);
  chest.scale.set(0.28, 0.24, 0.22);
  chest.position.copy(CHEST);
  upper.add(chest);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin); // lighter belly patch
  belly.scale.set(0.17, 0.17, 0.08);
  belly.position.set(0, 0.76, 0.16);
  upper.add(belly);
  const neck = limb(fur, 0.07, 0.06);
  upper.add(neck);

  const hips = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), fur);
  hips.scale.set(0.24, 0.16, 0.19);
  hips.position.copy(HIPS);
  lower.add(hips);
  const legs = [-1, 1].map((side) => { const l = limb(fur, 0.07, 0.055); lower.add(l); return { side, l }; });
  const feet = legs.map(() => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), darkSkin); f.scale.set(1, 0.6, 1.4); lower.add(f); return f; });
  // Curly tail: a chain of shrinking segments.
  const tail = [];
  for (let k = 0; k < 9; k++) { const seg = limb(fur, 0.035 - k * 0.0025, 0.032 - k * 0.0025, 6); lower.add(seg); tail.push(seg); }

  // Monkey head: furry skull, heart-shaped tan face, big muzzle, round ears.
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), fur);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin);
  mask.scale.set(0.125, 0.11, 0.07);
  mask.position.set(0, 0.015, 0.12);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin);
  muzzle.scale.set(0.1, 0.075, 0.08);
  muzzle.position.set(0, -0.075, 0.14);
  const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), fur);
  brow.scale.set(0.13, 0.03, 0.05);
  brow.position.set(0, 0.075, 0.15);
  head.add(skull, mask, muzzle, brow);
  for (const x of [-0.048, 0.048]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), eyeMat);
    e.position.set(x, 0.025, 0.175);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), shine);
    glint.position.set(x + 0.007, 0.033, 0.195);
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), eyeMat);
    nostril.position.set(x * 0.35, -0.055, 0.215);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), skin);
    ear.scale.set(0.02, 0.055, 0.05);
    ear.position.set(Math.sign(x) * 0.175, 0.01, 0.0);
    const earRim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), fur);
    earRim.rotation.y = Math.PI / 2;
    earRim.position.copy(ear.position);
    head.add(e, glint, nostril, ear, earRim);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.01), eyeMat);
  mouth.position.set(0, -0.11, 0.205);
  head.add(mouth);
  head.position.copy(HEAD);

  const arms = [-1, 1].map((side) => {
    const a = limb(fur, 0.06, 0.05);
    const hand = makeMonkeyHand(1.2);
    upper.add(a, hand);
    return { side, a, hand };
  });

  // Gore stumps, shown once a part is torn off.
  const neckStump = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), gore);
  neckStump.rotation.x = -Math.PI / 2; neckStump.position.copy(NECK).add(V(0, 0.02, 0)); neckStump.visible = false;
  upper.add(neckStump);
  const headStump = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), gore);
  headStump.rotation.x = Math.PI / 2; headStump.position.set(0, -0.15, 0); headStump.visible = false;
  head.add(headStump);
  const waistTop = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), gore);
  waistTop.rotation.x = Math.PI / 2; waistTop.position.set(0, 0.62, 0); waistTop.visible = false;
  upper.add(waistTop);
  const waistBottom = new THREE.Mesh(new THREE.CircleGeometry(0.18, 14), gore);
  waistBottom.rotation.x = -Math.PI / 2; waistBottom.position.set(0, 0.62, 0); waistBottom.visible = false;
  lower.add(waistBottom);

  let t = 0;
  const sh = V(0, 0, 0), hd = V(0, 0, 0), hp = V(0, 0, 0), ft = V(0, 0, 0);
  const torn = { head: false, lower: false };

  const self = {
    root,
    radius: 0.35,
    torn,
    parts: { head, upper, lower },
    rest: { head: HEAD, chest: CHEST, hips: HIPS },

    // World position of a body point: 'head' | 'chest' | 'hips'.
    worldPoint(name, out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      if (name === 'head') return head.getWorldPosition(out);
      if (name === 'hips') return out.copy(HIPS).add(lower.position).applyMatrix4(root.matrixWorld);
      return out.copy(CHEST).applyMatrix4(root.matrixWorld);
    },

    // mode: 'walk' | 'collect' | 'held'
    update(dt, pos, heading, speed, mode = 'walk') {
      t += dt * (mode === 'held' ? 9 : 1.5 + speed * 2.5);
      if (mode !== 'held') {
        root.position.copy(pos);
        root.rotation.set(0, heading.lengthSq() > 0 ? Math.atan2(heading.x, heading.z) : root.rotation.y, 0);
      }
      const moving = mode === 'walk' ? Math.min(1, speed / 1.5) : 0;
      if (!torn.head) neck.span(NECK.clone().setY(0.92), head.position.clone().add(V(0, -0.12, 0)));
      else neck.span(NECK.clone().setY(0.92), NECK);
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        sh.set(A.side * 0.3, 0.95, 0.05);
        if (mode === 'collect') hd.set(A.side * 0.15, 0.75 + Math.sin(t * 6) * 0.03, 0.4);
        else if (mode === 'held') hd.set(A.side * 0.5, 0.9 + Math.sin(ph * 1.7) * 0.25, 0.2 + Math.cos(ph) * 0.2); // flailing
        else hd.set(A.side * 0.4, 0.07 + Math.max(0, Math.cos(ph)) * 0.25 * moving, 0.35 + Math.sin(ph) * 0.45 * moving);
        A.a.span(sh, hd);
        A.hand.position.copy(hd);
        A.hand.rotation.set(mode === 'walk' ? 0.6 : -0.4, Math.PI, 0); // knuckles forward
      }
      // Tail curls up behind and sways.
      let tp = V(0, 0.45, -0.17), ang = -0.2;
      for (let k = 0; k < tail.length; k++) {
        ang += 0.32 + (mode === 'held' ? Math.sin(t * 3 + k) * 0.3 : Math.sin(t * 0.8 + k * 0.4) * 0.06);
        const next = tp.clone().add(V(Math.sin(t * 0.6 + k * 0.5) * 0.01, Math.sin(ang) * 0.07, -Math.cos(ang) * 0.07));
        tail[k].span(tp, next);
        tp = next;
      }
      legs.forEach(({ side, l }, i) => {
        const ph = t + (side > 0 ? 0 : Math.PI);
        hp.set(side * 0.1, 0.45, 0);
        if (mode === 'held') ft.set(side * 0.15, 0.1 + Math.sin(ph * 1.3) * 0.12, Math.cos(ph) * 0.15); // kicking
        else ft.set(side * 0.15, 0.05 + Math.max(0, Math.sin(ph)) * 0.08 * moving, Math.cos(ph) * 0.15 * moving);
        l.span(hp, ft);
        feet[i].position.copy(ft);
      });
    },

    // Hang the survivor from a hand at its chest; it wriggles.
    setHeld(handWorld, yaw) {
      // Wriggle around the point you're holding (its chest), not its feet.
      root.rotation.set(Math.sin(t * 0.8) * 0.15, yaw, Math.sin(t * 1.1) * 0.18);
      root.updateMatrix();
      const chestOffset = CHEST.clone().applyQuaternion(root.quaternion);
      root.position.copy(handWorld).sub(chestOffset);
    },

    // Pull a part ('head' | 'lower') toward a hand. Returns how far it's
    // stretched (m). The part follows the hand partway; the neck stretches.
    pull(name, handWorld, grabWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      const hl = handWorld.clone().applyMatrix4(inv);
      const gl = grabWorld.clone().applyMatrix4(inv);
      const d = hl.sub(gl);
      const stretch = d.length();
      if (name === 'head') head.position.copy(HEAD).addScaledVector(d, 0.85);
      else lower.position.copy(d).multiplyScalar(0.6);
      return stretch;
    },

    resetPull() {
      head.position.copy(HEAD);
      lower.position.set(0, 0, 0);
    },

    // Tear a part off: it moves into the scene (keeping its world pose).
    detach(name, scene) {
      root.updateMatrixWorld(true);
      if (name === 'head') {
        torn.head = true;
        neckStump.visible = headStump.visible = true;
        scene.attach(head);
        return head;
      }
      torn.lower = true;
      waistTop.visible = waistBottom.visible = true;
      scene.attach(lower);
      return lower;
    },

    addTo(scene) { scene.add(root); },
    removeFrom(scene) {
      scene.remove(root);
      if (head.parent === scene) scene.remove(head);
      if (lower.parent === scene) scene.remove(lower);
    },
  };
  return self;
}
