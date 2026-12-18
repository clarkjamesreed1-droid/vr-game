// HUSH Extreme Survival: monster levels 3-5 (original designs).
//   Level 3 THE GUT        a bloated, pale, veiny sac on four stilt-thin legs.
//                          A vertical eye splits open in its middle, a mouth runs
//                          sideways across the whole body, a tongue drags on the
//                          floor. Waddles, then sprints.
//   Level 4 THE MANY-EYED  a lumpy grey-purple ball covered in small blinking
//                          eyes; one huge eye opens when it spots you; a mouth
//                          that splits open sideways; two long hooked arms
//                          dragging it along the floor.
//   Level 5 THE SWALLOWER  round, wet, red-black, no eyes: it hunts by sound.
//                          The whole front is a mouth that gapes open on rings
//                          of teeth, and a long tongue whips out to grab you.
// Same model API as the other monsters: root, radius, size,
// update(dt, pos, heading, speed), addTo, removeFrom, plus setAlert(0..1)
// (eye open / mouth gaping) and lash(k) (tongue out 0..1, Swallower).
import * as THREE from '../../lib/three/three.module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const _a = new THREE.Vector3();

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

// A lumpy blob: a sphere pushed in and out (seeded so every copy differs).
function lumpyGeo(sx, sy, sz, wob = 0.08, freq = 3, seg = [28, 20], shape = null) {
  const geo = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const p = geo.attributes.position, v = new THREE.Vector3();
  const ph = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1 + wob * (Math.sin(v.x * freq + ph[0]) * Math.sin(v.y * freq * 1.3 + ph[1]) + 0.6 * Math.sin(v.z * freq * 1.7 + ph[2]));
    if (shape) k *= shape(v);
    p.setXYZ(i, v.x * k * sx, v.y * k * sy, v.z * k * sz);
  }
  geo.computeVertexNormals();
  return geo;
}

function tex(size, draw, rep = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  return t;
}
function spots(g, S, n, rgb, amax, r0, r1) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = r0 + Math.random() * (r1 - r0);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${Math.random() * amax})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function veins(g, S, n, color, w) {
  g.strokeStyle = color; g.lineCap = 'round';
  const br = (x, y, a, w, d) => {
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); }
    g.stroke();
    if (d > 0) { br(x, y, a + 0.6, w * 0.7, d - 1); if (Math.random() < 0.6) br(x, y, a - 0.6, w * 0.7, d - 1); }
  };
  for (let i = 0; i < n; i++) br(Math.random() * S, Math.random() * S, Math.random() * 6.3, w, 4);
}

let M = null;
function mats() {
  if (M) return M;
  const gut = tex(256, (g, S) => {               // pale, blotchy, veiny, stretch marks
    g.fillStyle = '#d6c4b4'; g.fillRect(0, 0, S, S);
    spots(g, S, 60, '170,120,120', 0.4, 10, 40);
    spots(g, S, 30, '120,140,110', 0.25, 10, 30);
    veins(g, S, 18, 'rgba(90,60,110,0.55)', 2.2);
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(240,225,215,0.5)'; g.lineWidth = 1.5; const x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 18); g.stroke(); }
  });
  const ball = tex(256, (g, S) => {              // grey-purple, lumpy, bruised
    g.fillStyle = '#6a5a72'; g.fillRect(0, 0, S, S);
    spots(g, S, 80, '40,30,50', 0.45, 8, 30);
    spots(g, S, 40, '140,120,140', 0.3, 8, 24);
    veins(g, S, 10, 'rgba(120,30,50,0.4)', 1.6);
  });
  const wet = tex(256, (g, S) => {               // red-black, glistening
    g.fillStyle = '#2a0608'; g.fillRect(0, 0, S, S);
    spots(g, S, 70, '110,10,16', 0.55, 10, 40);
    spots(g, S, 50, '5,0,0', 0.6, 6, 26);
    veins(g, S, 10, 'rgba(160,30,40,0.4)', 2);
  });
  M = {
    gut: new THREE.MeshPhongMaterial({ map: gut, bumpMap: gut, bumpScale: 2, specular: 0x554444, shininess: 40 }),
    ball: new THREE.MeshPhongMaterial({ map: ball, bumpMap: ball, bumpScale: 3, specular: 0x333333, shininess: 20 }),
    wet: new THREE.MeshPhongMaterial({ map: wet, bumpMap: wet, bumpScale: 2, specular: 0xcc8888, shininess: 140 }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x120002, side: THREE.DoubleSide }),
    gum: new THREE.MeshPhongMaterial({ color: 0x7a1820, specular: 0x664444, shininess: 80 }),
    tongue: new THREE.MeshPhongMaterial({ color: 0x9a3040, specular: 0x886666, shininess: 90 }),
    tooth: new THREE.MeshPhongMaterial({ color: 0xd8ceb0, specular: 0x444444, shininess: 40 }),
    eyeWhite: new THREE.MeshPhongMaterial({ color: 0xe8e2c0, emissive: 0x222010, specular: 0xffffff, shininess: 120 }),
    yellowEye: new THREE.MeshPhongMaterial({ color: 0xd8c020, emissive: 0x3a3000, specular: 0xffffff, shininess: 120 }),
    redEye: new THREE.MeshPhongMaterial({ color: 0xc81010, emissive: 0x500000, specular: 0xffffff, shininess: 120 }),
    pupil: new THREE.MeshBasicMaterial({ color: 0x050505 }),
    claw: new THREE.MeshPhongMaterial({ color: 0x1a1410, specular: 0x555555, shininess: 60 }),
    bone: new THREE.MeshLambertMaterial({ color: 0xb8ae96 }),
  };
  return M;
}

// A row of teeth along a curve (points), pointing along `dir(i)`.
function teethAlong(group, pts, len, r, dirFn, mat) {
  pts.forEach((p, i) => {
    const t = new THREE.Mesh(new THREE.ConeGeometry(r * (0.7 + Math.random() * 0.6), len * (0.6 + Math.random() * 0.7), 5), mat);
    t.position.copy(p);
    t.quaternion.setFromUnitVectors(UP, dirFn(i, p).normalize());
    group.add(t);
  });
}

const api = (root, size, radius, update, extra = {}) => ({
  root, size, radius: radius * size, head: V(0, 1, 0.2),
  update, reach() {}, setAlert() {}, lash() {},
  addTo(scene) { scene.add(root); }, removeFrom(scene) { scene.remove(root); },
  ...extra,
});

// ---- Level 3: THE GUT ---------------------------------------------------------------
export function makeGut(size = 1) {
  const m = mats();
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const C = V(0, 1.35, 0);                    // centre of the sac
  const R = V(0.42, 0.5, 0.38);
  // The sac: saggy at the bottom.
  const sac = new THREE.Mesh(lumpyGeo(R.x, R.y, R.z, 0.06, 3, [32, 24], (v) => (v.y < -0.3 ? 1 + (-v.y - 0.3) * 0.25 : 1)), m.gut);
  sac.position.copy(C);
  body.add(sac);
  // Sideways mouth across the whole front: a dark band, lips, two rows of teeth.
  const mouth = new THREE.Group();
  mouth.position.copy(C);
  body.add(mouth);
  const theta0 = Math.PI * 0.56, thetaL = Math.PI * 0.09, phiL = Math.PI * 0.85;
  const band = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 4, Math.PI / 2 - phiL / 2 + Math.PI, phiL, theta0, thetaL), m.mouth);
  band.scale.copy(R).multiplyScalar(1.01);
  band.rotation.y = Math.PI;
  mouth.add(band);
  const rim = (theta) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const ph = -phiL / 2 + (i / 16) * phiL;
      pts.push(V(Math.sin(ph) * Math.sin(theta) * R.x * 1.02, Math.cos(theta) * R.y * 1.02, Math.cos(ph) * Math.sin(theta) * R.z * 1.02));
    }
    return pts;
  };
  const top = rim(theta0), bot = rim(theta0 + thetaL);
  for (const pts of [top, bot]) {
    const lip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 6, false), m.gum);
    mouth.add(lip);
  }
  teethAlong(mouth, top.slice(1, -1), 0.06, 0.012, () => V(0, -1, 0.15), m.tooth);
  teethAlong(mouth, bot.slice(1, -1), 0.05, 0.011, () => V(0, 1, 0.15), m.tooth);
  // Tongue: out of the middle of the mouth, down to the floor, dragging.
  const tongue = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    V(0, 1.11, 0.34), V(0.02, 0.9, 0.46), V(-0.03, 0.45, 0.55), V(0.02, 0.06, 0.66), V(0, 0.02, 0.9), V(0.05, 0.02, 1.08)]), 40, 0.035, 8, false), m.tongue);
  tongue.scale.set(1.4, 1, 1);
  body.add(tongue);
  // The vertical eye in the middle of the body: a yellow eye with a slit
  // pupil, between two fleshy lids that slide apart when it opens.
  const eyeAt = V(0, 1.52, 0.33);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m.yellowEye);
  eye.scale.set(0.07, 0.13, 0.05); eye.position.copy(eyeAt);
  const slit = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m.pupil);
  slit.scale.set(0.014, 0.1, 0.02); slit.position.copy(eyeAt).add(V(0, 0, 0.04));
  body.add(eye, slit);
  const lids = [-1, 1].map((s) => {
    const lid = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), m.gut);
    lid.scale.set(0.06, 0.16, 0.07);
    lid.position.copy(eyeAt).add(V(s * 0.035, 0, 0.012));
    body.add(lid);
    return { s, lid };
  });
  // Four stilt legs: thin, long, high knees.
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const thigh = limb(m.gut, 0.035, 0.022, 6), shin = limb(m.gut, 0.022, 0.012, 6);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), m.gut);
    root.add(thigh, shin, knee);
    return { sx, sz, ph: [0, Math.PI, Math.PI, 0][i], thigh, shin, knee };
  });
  let t = 0, alert = 0, open = 0;
  const hip = V(0, 0, 0), kn = V(0, 0, 0), ft = V(0, 0, 0);
  return api(root, size, 0.5, function update(dt, pos, heading, speed) {
    t += dt * (1 + speed * 2.2);
    root.position.copy(pos);
    if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
    const moving = Math.min(1, speed / 1.2), sprint = Math.min(1, Math.max(0, (speed - 1.8) / 1.5));
    // Waddle: rock side to side; sprinting: lean forward and bounce.
    body.rotation.z = Math.sin(t) * 0.12 * moving * (1 - sprint);
    body.rotation.x = 0.25 * sprint;
    body.position.y = Math.abs(Math.sin(t)) * 0.06 * moving;
    sac.scale.set(1 + Math.sin(t * 2) * 0.03, 1 - Math.sin(t * 2) * 0.03, 1); // jiggle
    mouth.scale.y = 1 + 0.6 * Math.max(0, Math.sin(t * 0.7)) + sprint * 0.5;
    tongue.rotation.y = Math.sin(t * 0.9) * 0.15;
    open += ((alert > 0.5 || sprint > 0.3 ? 1 : 0.15) - open) * Math.min(1, dt * 5);
    for (const { s, lid } of lids) lid.position.x = eyeAt.x + s * (0.035 + open * 0.06);
    eye.rotation.y = Math.sin(t * 0.4) * 0.3;
    for (const L of legs) {
      const ph = t + L.ph;
      const lift = Math.max(0, Math.sin(ph)) * 0.15 * moving;
      hip.set(L.sx * 0.2, 1.05 + body.position.y, L.sz * 0.15);
      ft.set(L.sx * 0.5, lift, L.sz * 0.42 + Math.cos(ph) * 0.25 * moving);
      kn.set(L.sx * 0.55, 1.35 + lift * 0.5, L.sz * 0.3 + Math.cos(ph) * 0.12 * moving);
      L.thigh.span(hip, kn); L.shin.span(kn, ft); L.knee.position.copy(kn);
    }
  }, { setAlert(k) { alert = k; }, head: V(0, 1.5, 0.3) });
}

// ---- Level 4: THE MANY-EYED ---------------------------------------------------------
export function makeManyEyed(size = 1) {
  const m = mats();
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const C = V(0, 1.0, 0), R = 0.55;
  const blob = new THREE.Mesh(lumpyGeo(R, R * 0.92, R, 0.12, 4), m.ball);
  blob.position.copy(C);
  body.add(blob);
  // Small eyes all over (not on the bottom), each blinking on its own.
  const small = [];
  for (let i = 0; i < 34; i++) {
    const y = -0.35 + Math.random() * 1.3, a = Math.random() * Math.PI * 2;
    const d = V(Math.cos(a) * Math.sqrt(Math.max(0, 1 - y * y)), y, Math.sin(a) * Math.sqrt(Math.max(0, 1 - y * y))).normalize();
    if (d.z > 0.55 && Math.abs(d.y) < 0.55 && Math.abs(d.x) < 0.5) continue; // keep the front clear for the big eye and mouth
    const r = 0.03 + Math.random() * 0.04;
    const g = new THREE.Group();
    g.position.copy(C).addScaledVector(d, R * 0.97);
    g.quaternion.setFromUnitVectors(V(0, 0, 1), d);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), Math.random() < 0.2 ? m.yellowEye : m.eyeWhite);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 8, 6), m.pupil);
    pup.position.z = r * 0.75;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.ball);
    lid.rotation.x = Math.PI / 2;
    g.add(ball, pup, lid);
    body.add(g);
    small.push({ g, pup, lid, next: Math.random() * 4, blink: 0 });
  }
  // The huge eye on the front, shut until it spots you.
  const bigAt = V(0, 1.18, R * 0.82);
  const big = new THREE.Group();
  big.position.copy(bigAt);
  body.add(big);
  const bigBall = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), m.eyeWhite);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), m.redEye); iris.position.z = 0.12; iris.scale.z = 0.6;
  const bigPup = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), m.pupil); bigPup.position.z = 0.17; bigPup.scale.z = 0.5;
  big.add(bigBall, iris, bigPup);
  // Veins in the white of the big eye.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pts = [0.7, 0.45, 0.25].map((k, j) => V(Math.cos(a + j * 0.2) * 0.2 * Math.sin(k * 1.6), Math.sin(a + j * 0.2) * 0.2 * Math.sin(k * 1.6), 0.2 * Math.cos(k * 1.6)));
    big.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.004, 4), m.gum));
  }
  const lidTop = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.ball);
  const lidBot = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m.ball);
  big.add(lidTop, lidBot);
  // Mouth below it: splits open sideways into two jaws full of teeth.
  const mouthAt = V(0, 0.8, R * 0.85);
  const jaws = [-1, 1].map((s) => {
    const j = new THREE.Group();
    j.position.copy(mouthAt);
    const half = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10, s > 0 ? 0 : Math.PI, Math.PI, 0, Math.PI), m.ball);
    half.scale.set(1, 0.8, 0.5);
    const inside = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12, Math.PI / 2, Math.PI), m.mouth);
    inside.rotation.y = s * Math.PI / 2; inside.scale.set(1, 0.8, 1);
    j.add(half, inside);
    const pts = [];
    for (let i = 0; i < 6; i++) pts.push(V(0, 0.11 - i * 0.045, 0.06));
    teethAlong(j, pts, 0.05, 0.01, () => V(-s, 0, 0.3), m.tooth);
    body.add(j);
    return { s, j };
  });
  // Two long arms with hooked claws, dragging it along.
  const arms = [-1, 1].map((s) => {
    const up = limb(m.ball, 0.07, 0.05, 7), fore = limb(m.ball, 0.05, 0.035, 7);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), m.ball);
    const hand = new THREE.Group();
    for (let f = 0; f < 3; f++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.2, 5), m.claw);
      c.position.set((f - 1) * 0.05, 0.02, 0.08); c.rotation.x = Math.PI / 2 + 0.9; hand.add(c);
    }
    root.add(up, fore, elbow, hand);
    return { s, up, fore, elbow, hand };
  });
  let t = 0, alert = 0, open = 0, gape = 0;
  const sh = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0), look = V(0, 0, 0);
  return api(root, size, 0.6, function update(dt, pos, heading, speed) {
    t += dt * (1 + speed * 1.8);
    root.position.copy(pos);
    if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
    const moving = Math.min(1, speed / 1.2);
    // Lurches forward each time the arms pull.
    const pull = Math.max(0, Math.sin(t * 2));
    body.position.set(0, Math.abs(Math.sin(t * 2)) * 0.05 * moving, pull * 0.05 * moving);
    body.rotation.x = Math.sin(t * 2) * 0.08 * moving;
    open += (alert - open) * Math.min(1, dt * 4);
    lidTop.rotation.x = -open * 1.2; lidBot.rotation.x = open * 1.2;
    look.set(Math.sin(t * 0.7) * 0.3, Math.sin(t * 0.5) * 0.15, 1);
    big.lookAt(look.applyMatrix4(big.matrixWorld)); big.rotation.set(Math.sin(t * 0.6) * 0.15, Math.sin(t * 0.7) * 0.3, 0);
    gape += ((alert > 0.5 ? 0.6 + 0.4 * Math.max(0, Math.sin(t * 3)) : 0.1) - gape) * Math.min(1, dt * 6);
    for (const { s, j } of jaws) j.rotation.y = s * gape * 0.6;
    for (const e of small) {
      e.next -= dt;
      if (e.next <= 0) { e.blink = 0.18; e.next = 1 + Math.random() * 5; }
      e.blink = Math.max(0, e.blink - dt);
      e.lid.rotation.x = Math.PI / 2 - (e.blink > 0 ? 0 : 1.5);
      e.pup.position.x = Math.sin(t * 0.8 + e.next) * 0.01;
    }
    for (const A of arms) {
      const ph = t * 2 + (A.s > 0 ? Math.PI : 0);
      const reach = (Math.sin(ph) + 1) / 2;
      sh.set(A.s * 0.5, 1.15 + body.position.y, 0.1 + body.position.z);
      wr.set(A.s * 0.75, 0.04 + Math.max(0, Math.cos(ph)) * 0.25 * moving, 0.4 + reach * 0.8 * moving);
      el.set(A.s * 0.95, 1.35, (sh.z + wr.z) / 2);
      A.up.span(sh, el); A.fore.span(el, wr); A.elbow.position.copy(el);
      A.hand.position.copy(wr); A.hand.rotation.y = A.s * 0.3;
    }
  }, { setAlert(k) { alert = k; }, head: V(0, 1.1, 0.4) });
}

// ---- Level 5: THE SWALLOWER ---------------------------------------------------------
export function makeSwallower(size = 1) {
  const m = mats();
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const C = V(0, 0.68, 0), R = 0.62;
  // The back of the body (behind the mouth) is one lumpy wet blob.
  // (its front is pulled in, inside the jaws: that's the inside of the mouth)
  const back = new THREE.Mesh(lumpyGeo(R, R * 0.92, R, 0.05, 3, [28, 20], (v) => (v.z > 0.05 ? 0.55 : 1)), m.wet);
  back.position.copy(C);
  body.add(back);
  // Upper and lower jaws: the front of the ball, hinged at the sides.
  const hinge = C.clone();
  const gumIn = m.gum.clone(); gumIn.side = THREE.BackSide;
  const lipMat = m.gum.clone(); lipMat.side = THREE.DoubleSide;
  const jaw = (s) => {
    const g = new THREE.Group();
    g.position.copy(hinge);
    // Front half of the ball (phi 0..PI faces +z), top or bottom quarter.
    const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 0.98, 28, 14, 0, Math.PI, s > 0 ? 0 : Math.PI / 2, Math.PI / 2), m.wet);
    const inside = new THREE.Mesh(new THREE.SphereGeometry(R * 0.96, 24, 12, 0, Math.PI, s > 0 ? 0 : Math.PI / 2, Math.PI / 2), gumIn);
    // A flat lip closing the open side of each jaw (dark red gum).
    const lip = new THREE.Mesh(new THREE.RingGeometry(R * 0.6, R * 0.98, 24, 1, 0, Math.PI), lipMat);
    lip.rotation.x = -Math.PI / 2;
    // Rings of teeth around the lip, pointing in and towards the other jaw.
    const rings = [[1.0, 0.075, 0.016], [0.9, 0.05, 0.012]];
    for (const [k, len, r] of rings) {
      const pts = [];
      for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; pts.push(V(Math.cos(a) * R * 0.93 * k, 0, Math.sin(a) * R * 0.93 * k)); }
      teethAlong(g, pts, len, r, (i, p) => V(-p.x * 0.6, -s, -p.z * 0.6), m.tooth);
    }
    g.add(shell, inside, lip);
    body.add(g);
    return g;
  };
  const upper = jaw(1), lower = jaw(-1);
  // The throat: a dark hole deep inside.
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), m.mouth);
  throat.position.copy(C).add(V(0, 0, -0.18));
  body.add(throat);
  // Tongue: a long tube that whips out (scaled along z).
  const tongueG = new THREE.Group();
  tongueG.position.copy(C).add(V(0, -0.12, -0.05));
  const tongue = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), m.tongue);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), m.tongue);
  tip.scale.set(1.2, 0.6, 1); tip.position.z = 1;
  tongueG.add(tongue, tip);
  body.add(tongueG);
  // Short stubby legs underneath that it hops on.
  const feet = [-1, 1].map((s) => {
    const f = new THREE.Mesh(lumpyGeo(0.13, 0.09, 0.18, 0.1), m.wet);
    root.add(f);
    return { s, f };
  });
  let t = 0, alert = 0, gape = 0, lash = 0;
  return api(root, size, 0.65, function update(dt, pos, heading, speed) {
    t += dt * (1 + speed * 2);
    root.position.copy(pos);
    if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
    const moving = Math.min(1, speed / 1.2);
    // Hops: up, squash on landing.
    const hop = Math.abs(Math.sin(t * 1.6));
    body.position.y = hop * 0.18 * moving;
    body.scale.set(1 + (1 - hop) * 0.08 * moving, 1 - (1 - hop) * 0.1 * moving, 1);
    const want = lash > 0 ? 1 : alert > 0.5 ? 0.55 + 0.25 * Math.sin(t * 4) : 0.12 + 0.05 * Math.sin(t);
    gape += (want - gape) * Math.min(1, dt * 8);
    upper.rotation.x = -gape * 0.75;
    lower.rotation.x = gape * 0.35;
    // Tongue: shoots out to ~2.4 m, then snaps back.
    const out = lash > 0 ? Math.sin(Math.min(1, lash) * Math.PI) : 0;
    tongueG.scale.set(1, 1, 0.25 + out * 2.4 / 1);
    tongueG.visible = gape > 0.2;
    tongueG.rotation.x = 0.15 - out * 0.1;
    tip.scale.set(1.2, 0.6, 1 / (0.25 + out * 2.4)); // keep the tip round
    for (const F of feet) F.f.position.set(F.s * 0.3, 0.05 + Math.max(0, Math.sin(t * 1.6 + F.s)) * 0.08 * moving, 0.05);
  }, { setAlert(k) { alert = k; }, lash(k) { lash = k; }, head: V(0, 0.7, 0.5) });
}
