// HUSH: the level 2 monster ("the Crawler"), from the creator's reference
// picture. A gaunt, crouching thing that scuttles on all fours: long stringy
// black hair over its face, big glossy black eyes, needle teeth dripping
// blood, grey-green rotting skin with ribs showing and a ridge of bony spikes
// down its spine, very long thin arms with huge webbed claws, and bent,
// frog-like back legs with webbed feet. All built from simple shapes in code.
//
// Same interface as makePaleMonster: { root, radius, size, update, reach, addTo, removeFrom }.
import * as THREE from '../../lib/three/three.module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const _a = new THREE.Vector3();

// A tapered tube between two points (re-aimed every frame for animation).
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

let M = null; // shared materials
function mats() {
  if (M) return M;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#5c6650'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const r = Math.random();
    g.fillStyle = r < 0.4 ? `rgba(30,35,20,${Math.random() * 0.4})` : r < 0.7 ? `rgba(120,130,90,${Math.random() * 0.3})` : `rgba(70,30,25,${Math.random() * 0.3})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 4, 1 + Math.random() * 7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  M = {
    skin: new THREE.MeshLambertMaterial({ map: tex, bumpMap: tex, bumpScale: 2 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x2c3226 }),
    bone: new THREE.MeshLambertMaterial({ color: 0xb4b096 }),
    web: new THREE.MeshLambertMaterial({ color: 0x7d9a3c, emissive: 0x1c2a08, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    eye: new THREE.MeshPhongMaterial({ color: 0x050505, specular: 0xffffff, shininess: 120 }),
    hair: new THREE.MeshLambertMaterial({ color: 0x0b0b0b, side: THREE.DoubleSide }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x1a0202 }),
    gum: new THREE.MeshLambertMaterial({ color: 0x6a1414 }),
    tooth: new THREE.MeshLambertMaterial({ color: 0xe8e2c8 }),
    blood: new THREE.MeshLambertMaterial({ color: 0x8a0606, emissive: 0x200000 }),
    claw: new THREE.MeshLambertMaterial({ color: 0x1e1a14 }),
  };
  return M;
}

// A huge webbed hand/foot lying on the ground, fingers pointing along +z.
function webbedPaw(m, fingers, len, spread, thick) {
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(thick * 2.2, 8, 6), m.skin);
  palm.scale.set(1.4, 0.5, 1);
  g.add(palm);
  const tips = [];
  for (let i = 0; i < fingers; i++) {
    const a = (i / (fingers - 1) - 0.5) * spread;
    const knuckle = V(Math.sin(a) * thick * 2, 0, Math.cos(a) * thick * 1.5);
    const mid = V(Math.sin(a) * len * 0.55, len * 0.18, Math.cos(a) * len * 0.5); // knuckles arch up
    const tip = V(Math.sin(a * 1.15) * len, -0.01, Math.cos(a * 1.15) * len);
    const f1 = limb(m.skin, thick, thick * 0.75); f1.span(knuckle, mid);
    const f2 = limb(m.skin, thick * 0.75, thick * 0.45); f2.span(mid, tip);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(thick * 0.9, 6, 5), m.bone); joint.position.copy(mid);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(thick * 0.5, len * 0.28, 5), m.claw);
    claw.position.copy(tip).add(V(Math.sin(a) * len * 0.1, -0.02, Math.cos(a) * len * 0.1));
    claw.quaternion.setFromUnitVectors(UP, V(Math.sin(a), -0.5, Math.cos(a)).normalize());
    g.add(f1, f2, joint, claw);
    tips.push(mid, tip);
  }
  // Webbing: a membrane between each pair of fingers (knuckle area -> two tips).
  const pos = [];
  for (let i = 0; i < fingers - 1; i++) {
    const a0 = tips[i * 2], b0 = tips[i * 2 + 1], a1 = tips[i * 2 + 2], b1 = tips[i * 2 + 3];
    const base = V(0, 0.01, thick);
    // membrane sags a little between the fingers
    const sag = b0.clone().add(b1).multiplyScalar(0.5).lerp(base, 0.35);
    for (const [p, q, r] of [[base, a0, a1], [a0, b0, sag], [a0, sag, a1], [a1, sag, b1]]) pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wg.computeVertexNormals();
  g.add(new THREE.Mesh(wg, m.web));
  return g;
}

export function makeCrawler(size = 1) {
  const m = mats();
  const root = new THREE.Group();     // floor position + facing (+z = forward)
  root.scale.setScalar(size);
  const body = new THREE.Group();     // bobs and jerks while scuttling
  root.add(body);

  // Hunched spine: hips (back) -> high hump -> shoulders -> neck (low, forward).
  const spine = new THREE.CatmullRomCurve3([V(0, 0.55, -0.42), V(0, 0.86, -0.2), V(0, 0.95, 0.02), V(0, 0.8, 0.22), V(0, 0.66, 0.36)]);
  const torsoGeo = new THREE.TubeGeometry(spine, 24, 0.14, 9, false);
  // Fatter chest, thin waist.
  const p = torsoGeo.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 10) / 24;
    const k = 0.8 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.3)) - (t > 0.85 ? 0.4 : 0);
    spine.getPointAt(Math.min(1, t), c);
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k * 1.15, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
  }
  torsoGeo.computeVertexNormals();
  body.add(new THREE.Mesh(torsoGeo, m.skin));
  // Close the ends of the body: bony hips and hunched shoulders.
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m.skin);
  pelvis.position.copy(spine.getPointAt(0)); pelvis.scale.set(1.25, 0.9, 1.1);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), m.skin);
  shoulders.position.copy(spine.getPointAt(1)); shoulders.scale.set(1.5, 0.9, 1);
  body.add(pelvis, shoulders);
  // Ribs showing through the skin: curved bones down both sides of the chest.
  const girth = (t) => 0.14 * (0.8 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.3)));
  for (let i = 0; i < 8; i++) {
    const t = 0.3 + i * 0.065;
    const pt = spine.getPointAt(t), T = spine.getTangentAt(t);
    const U = V(0, 1, 0).addScaledVector(T, -T.y).normalize();
    const Sd = new THREE.Vector3().crossVectors(T, U).normalize();
    const R = girth(t) * 0.97 + 0.006;
    for (const side of [-1, 1]) {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const th = 0.42 * Math.PI - (k / 6) * 0.95 * Math.PI;
        pts.push(pt.clone().addScaledVector(Sd, side * Math.cos(th) * R * 1.02).addScaledVector(U, Math.sin(th) * R).addScaledVector(T, -k * 0.012));
      }
      body.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.009, 4, false), m.bone));
    }
  }
  // Ridge of bony spikes down the spine (biggest on the hump).
  for (let i = 0; i < 13; i++) {
    const t = 0.05 + i * 0.065;
    const pt = spine.getPointAt(t), tan = spine.getTangentAt(t);
    const h = 0.06 + 0.1 * Math.sin(Math.PI * (i / 12));
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022 + h * 0.15, h, 5), m.bone);
    const out = V(0, 1, 0).sub(tan.clone().multiplyScalar(tan.y)).normalize().add(tan.clone().multiplyScalar(-0.6)).normalize();
    spike.position.copy(pt).addScaledVector(out, 0.11 + h / 2);
    spike.quaternion.setFromUnitVectors(UP, out);
    body.add(spike);
  }

  // Head: low and forward, hanging under stringy hair.
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.48);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), m.skin);
  skull.scale.set(1.0, 1.05, 1.15);
  head.add(skull);
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), m.dark);
    socket.position.set(s * 0.065, 0.03, 0.12);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), m.eye);
    eye.position.set(s * 0.066, 0.032, 0.135);
    head.add(socket, eye);
  }
  // Wide mouth with needle teeth.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.075, 0.12);
  head.add(jaw);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), m.mouth);
  mouth.scale.set(1.25, 0.55, 0.45);
  jaw.add(mouth);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 5, 16), m.gum);
  lip.scale.set(1.2, 0.55, 1);
  lip.position.z = 0.015;
  jaw.add(lip);
  for (let i = 0; i < 14; i++) {
    const a = (i / 13) * Math.PI;
    for (const top of [true, false]) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.035 + Math.random() * 0.02, 4), m.tooth);
      tooth.position.set(Math.cos(a) * 0.085, (top ? 1 : -1) * Math.sin(a) * 0.03, 0.03);
      if (top) tooth.rotation.x = Math.PI;
      jaw.add(tooth);
    }
  }
  // Blood dripping from the mouth.
  for (let i = 0; i < 4; i++) {
    const len = 0.05 + Math.random() * 0.18;
    const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, len, 5), m.blood);
    drip.position.set((Math.random() - 0.5) * 0.12, -0.04 - len / 2, 0.04);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), m.blood);
    drop.position.set(drip.position.x, -0.04 - len, 0.04);
    jaw.add(drip, drop);
  }
  // Long stringy black hair, hanging down over the face and sides.
  const hair = new THREE.Group();
  head.add(hair);
  for (let i = 0; i < 90; i++) {
    const a = (Math.random() - 0.5) * Math.PI * 1.7; // around the scalp (0 = front)
    const back = Math.abs(a) / Math.PI;
    const len = 0.25 + Math.random() * 0.5;
    const sg = new THREE.PlaneGeometry(0.008 + Math.random() * 0.016, len, 1, 3);
    const sp = sg.attributes.position; // taper and kink each strand
    for (let k = 0; k < sp.count; k++) { const f = 0.5 - sp.getY(k) / len; sp.setX(k, sp.getX(k) * (1 - f * 0.7) + Math.sin(f * 5 + i) * 0.01 * f); }
    const strand = new THREE.Mesh(sg, m.hair);
    const r = 0.15;
    strand.position.set(Math.sin(a) * r * 1.02, 0.12 - len / 2 + back * 0.05, Math.cos(a) * r * 1.1 - 0.02);
    strand.rotation.set(0.15 * Math.cos(a), a, (Math.random() - 0.5) * 0.25);
    // Front strands part around the eyes so you can still see them staring.
    if (Math.abs(a) < 0.35 && Math.abs(strand.position.x) < 0.04) strand.position.x += Math.sign(strand.position.x || 1) * 0.05;
    hair.add(strand);
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.158, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), m.hair);
  crown.scale.set(1.02, 1.07, 1.17);
  head.add(crown);
  const neck = limb(m.skin, 0.06, 0.05);
  body.add(neck);

  // Long thin arms with elbows jutting up, huge webbed claws on the ground.
  const arms = [-1, 1].map((side) => {
    const upper = limb(m.skin, 0.045, 0.032);
    const fore = limb(m.skin, 0.032, 0.028);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), m.bone);
    const paw = webbedPaw(m, 4, 0.5, 1.15, 0.028);
    root.add(upper, fore, elbow, paw);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), m.skin);
    root.add(joint);
    return { side, upper, fore, elbow, paw, joint };
  });
  // Frog legs: knees jut up and out, feet webbed.
  const legs = [-1, 1].map((side) => {
    const thigh = limb(m.skin, 0.06, 0.045);
    const shin = limb(m.skin, 0.04, 0.03);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m.bone);
    const foot = webbedPaw(m, 4, 0.22, 0.9, 0.018);
    root.add(thigh, shin, knee, foot);
    return { side, thigh, shin, knee, foot };
  });

  let t = 0;
  const sh = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0), hip = V(0, 0, 0), kn = V(0, 0, 0), an = V(0, 0, 0);
  const nb = V(0, 0, 0), hb = V(0, 0, 0);
  function pose(moving) {
    nb.set(0, 0.68, 0.33).add(body.position);
    hb.copy(head.position).add(body.position).add(V(0, 0.02, -0.1));
    neck.span(nb, hb);
    for (const A of arms) {
      sh.set(A.side * 0.17, 0.8, 0.22).add(body.position);
      A.joint.position.copy(sh);
      // Each claw reaches forward, plants, and drags back (alternating, jerky).
      const ph = t * 1.6 + (A.side > 0 ? Math.PI : 0);
      const cyc = (ph / (Math.PI * 2)) % 1;
      const reach = cyc < 0.35 ? cyc / 0.35 : 1 - (cyc - 0.35) / 0.65;
      const lift = cyc < 0.35 ? Math.sin((cyc / 0.35) * Math.PI) : 0;
      wr.set(A.side * (0.34 + 0.04 * reach), 0.03 + lift * 0.22 * moving, 0.6 + (0.2 + 0.35 * reach) * (0.4 + 0.6 * moving));
      el.set(A.side * 0.4, 0.9 + lift * 0.1, (sh.z + wr.z) / 2 - 0.02); // elbows up, like the picture
      A.upper.span(sh, el);
      A.fore.span(el, wr);
      A.elbow.position.copy(el);
      A.paw.position.copy(wr);
      A.paw.rotation.set(-lift * 0.6 * moving, A.side * 0.15, 0);
    }
    for (const L of legs) {
      const ph = t * 1.6 + (L.side > 0 ? 0 : Math.PI);
      const push = Math.sin(ph) * 0.12 * moving;
      hip.set(L.side * 0.16, 0.56, -0.4).add(body.position);
      an.set(L.side * 0.3, 0.1 + Math.max(0, Math.cos(ph)) * 0.08 * moving, -0.62 + push);
      kn.set(L.side * 0.42, 0.78, -0.3 + push * 0.5);                 // knees jut up, frog-like
      L.thigh.span(hip, kn);
      L.shin.span(kn, an);
      L.knee.position.copy(kn);
      L.foot.position.set(an.x, 0.02, an.z + 0.05);
      L.foot.rotation.y = L.side * 0.3;
    }
  }
  pose(0);

  return {
    root,
    radius: 0.55 * size,
    size,
    update(dt, pos, heading, speed) {
      t += dt * (1.0 + speed * 2.6);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      // Jerky scuttle: the body lurches forward in sudden bursts.
      const jerk = Math.pow(Math.max(0, Math.sin(t * 3.2)), 6);
      body.position.z = jerk * 0.08 * moving;
      body.position.y = Math.abs(Math.sin(t * 1.6)) * 0.035 * moving;
      body.rotation.z = Math.sin(t * 1.6) * 0.04 * moving;
      body.scale.y = 1 + Math.sin(t * 1.3) * 0.02;
      head.rotation.z = Math.sin(t * 0.9) * 0.2 + (Math.random() < 0.03 ? (Math.random() - 0.5) * 0.7 : 0); // twitch
      head.rotation.x = 0.1 + Math.sin(t * 0.6) * 0.1;
      jaw.scale.y = 1 + 0.35 * Math.max(0, Math.sin(t * 1.4));
      hair.rotation.x = -body.position.z * 1.5;
      pose(moving);
    },
    reach() {},
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}
