// HUSH: the fancier item-shop stuff (build 46).
//  - Costumes (slot 'suit'): worn over your whole body. Built like back items,
//    for a survivor-sized body with the neck at the origin, shoulders 0.3 m
//    to each side; in these units the survivor's round body is centred at
//    y = -0.3 (half-size 0.26 x 0.35 x 0.22) and the head at (0, 0.125, 0.075),
//    radius 0.22, facing +z.
//  - Glowing / animated things: halo and fire crown (hats), laser eyes (face),
//    orbiting stars and ghost aura (back).
//  - Funny hats: chicken, traffic cone, viking helmet, chef hat, sombrero.
// Hats and face items are built for a head of radius 1 at the origin, facing +z.
import * as THREE from '../lib/three/three.module.js';

const now = () => performance.now() / 1000;
const cache = new Map();
const lam = (color, o = {}) => {
  const k = 'l' + color + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new THREE.MeshLambertMaterial({ color, ...o }));
  return cache.get(k);
};
const std = (color, o = {}) => {
  const k = 's' + color + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, ...o }));
  return cache.get(k);
};
// Bright, see-through, adds light (for flames, beams, glows). One per item, so
// each can flicker on its own.
const glow = (color, opacity = 0.8) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const SPH = new THREE.SphereGeometry(1, 16, 12);
function mesh(geo, m, p = [0, 0, 0], s = null, r = null) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...p);
  if (s) o.scale.set(...s);
  if (r) o.rotation.set(...r);
  return o;
}
// A soft round glow picture for sprites.
let _soft;
function softTex() {
  if (_soft) return _soft;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _soft = new THREE.CanvasTexture(c);
  return _soft;
}
const sprite = (color, size, opacity = 0.8) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  return s;
};
// A flat five-pointed star.
function starGeo(r = 1, depth = 0.3) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    i ? sh.lineTo(x, y) : sh.moveTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: r * 0.08, bevelThickness: r * 0.08, bevelSegments: 1 });
  g.center();
  return g;
}
// Run fn(t) every frame the object is drawn.
const animate = (obj, fn) => { obj.onBeforeRender = () => fn(now()); };

export const EXTRA_ITEMS = [
  // Funny hats
  { id: 'chef', slot: 'hat', name: 'CHEF HAT', price: 20 },
  { id: 'cone', slot: 'hat', name: 'TRAFFIC CONE', price: 25 },
  { id: 'sombrero', slot: 'hat', name: 'SOMBRERO', price: 35 },
  { id: 'chicken', slot: 'hat', name: 'CHICKEN', price: 40 },
  { id: 'viking', slot: 'hat', name: 'VIKING HELMET', price: 45 },
  // Glowing / animated
  { id: 'halo', slot: 'hat', name: 'HALO', price: 60 },
  { id: 'firecrown', slot: 'hat', name: 'FIRE CROWN', price: 120 },
  { id: 'laser', slot: 'face', name: 'LASER EYES', price: 70 },
  { id: 'stars', slot: 'back', name: 'ORBITING STARS', price: 80 },
  { id: 'aura', slot: 'back', name: 'GHOST AURA', price: 90 },
  // Costumes
  { id: 'pumpkin', slot: 'suit', name: 'PUMPKIN', price: 100 },
  { id: 'snowman', slot: 'suit', name: 'SNOWMAN', price: 120 },
  { id: 'dino', slot: 'suit', name: 'DINO COSTUME', price: 130 },
  { id: 'xmastree', slot: 'suit', name: 'CHRISTMAS TREE', price: 150 },
  { id: 'astronaut', slot: 'suit', name: 'ASTRONAUT', price: 150 },
  { id: 'knight', slot: 'suit', name: 'KNIGHT ARMOUR', price: 150 },
];

export const EXTRA_BUILD = {
  // ---- Funny hats -------------------------------------------------------------
  chef() {
    const g = new THREE.Group(), w = lam(0xf6f6f2);
    g.add(mesh(new THREE.CylinderGeometry(0.8, 0.86, 0.55, 20), w, [0, 0.95, 0]));
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      g.add(mesh(SPH, w, [Math.sin(a) * 0.5, 1.45, Math.cos(a) * 0.5], [0.45, 0.4, 0.45]));
    }
    g.add(mesh(SPH, w, [0, 1.6, 0], [0.55, 0.45, 0.55]));
    g.rotation.z = 0.08;
    return g;
  },
  cone() {
    const g = new THREE.Group(), o = lam(0xff6a10, { emissive: 0x401800 }), wh = lam(0xf8f8f8, { emissive: 0x303030 });
    g.add(mesh(new THREE.ConeGeometry(0.72, 1.9, 24), o, [0, 1.6, 0]));
    for (const [y, r] of [[1.35, 0.56], [1.85, 0.37]]) g.add(mesh(new THREE.CylinderGeometry(r - 0.06, r, 0.18, 24), wh, [0, y, 0]));
    g.add(mesh(new THREE.BoxGeometry(1.7, 0.08, 1.7), lam(0x202020), [0, 0.67, 0]));
    g.rotation.z = -0.12;
    return g;
  },
  sombrero() {
    const g = new THREE.Group(), straw = lam(0xd8b060), red = lam(0xc02020), green = lam(0x208040);
    g.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.06, 32), straw, [0, 0.72, 0]));
    g.add(mesh(new THREE.TorusGeometry(2.25, 0.1, 6, 32), straw, [0, 0.8, 0], null, [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.0, 20), straw, [0, 1.25, 0]));
    g.add(mesh(SPH, straw, [0, 1.75, 0], [0.55, 0.15, 0.55]));
    g.add(mesh(new THREE.CylinderGeometry(0.83, 0.86, 0.14, 20), red, [0, 0.85, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.1, 20), green, [0, 1.05, 0]));
    g.add(mesh(new THREE.TorusGeometry(1.7, 0.05, 4, 32), red, [0, 0.77, 0], null, [Math.PI / 2, 0, 0]));
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.add(mesh(SPH, k % 2 ? red : green, [Math.sin(a) * 2.32, 0.68, Math.cos(a) * 2.32], [0.09, 0.09, 0.09]));
    }
    return g;
  },
  chicken() {
    const g = new THREE.Group(), w = lam(0xf4f2ea), red = lam(0xd01818), beak = lam(0xf0a020), blk = lam(0x080808);
    const bird = new THREE.Group();
    bird.scale.setScalar(1.45);
    bird.position.y = -0.45;
    g.add(bird);
    bird.add(mesh(SPH, w, [0, 1.25, -0.05], [0.6, 0.45, 0.75]));
    const head = new THREE.Group();
    head.position.set(0, 1.75, 0.45);
    bird.add(head);
    head.add(mesh(SPH, w, [0, 0, 0], [0.3, 0.33, 0.3]));
    for (let k = 0; k < 3; k++) head.add(mesh(SPH, red, [0, 0.33 - k * 0.02, -0.1 + k * 0.12], [0.06, 0.12, 0.07]));
    head.add(mesh(new THREE.ConeGeometry(0.08, 0.22, 8), beak, [0, -0.02, 0.36], null, [Math.PI / 2, 0, 0]));
    head.add(mesh(SPH, red, [0, -0.17, 0.26], [0.05, 0.09, 0.04]));
    for (const s of [-1, 1]) {
      head.add(mesh(SPH, blk, [s * 0.2, 0.06, 0.18], [0.045, 0.05, 0.03]));
      bird.add(mesh(SPH, w, [s * 0.55, 1.25, -0.05], [0.12, 0.3, 0.55], [0.2, 0, s * 0.2]));
    }
    for (let k = 0; k < 3; k++) bird.add(mesh(SPH, w, [(k - 1) * 0.12, 1.55, -0.75], [0.08, 0.3, 0.12], [-0.5, 0, (k - 1) * 0.3]));
    // Looks around and pecks now and then.
    animate(head, (t) => {
      head.rotation.y = Math.sin(t * 1.3) * 0.6;
      head.rotation.x = Math.max(0, Math.sin(t * 2.1) - 0.8) * 3;
      bird.position.y = -0.45 + Math.abs(Math.sin(t * 4)) * 0.05;
    });
    return g;
  },
  viking() {
    const g = new THREE.Group();
    const metal = std(0xa8acb2, { metalness: 0.45, roughness: 0.35 }), horn = lam(0xeadcb8), band = std(0xc89838, { metalness: 0.45, roughness: 0.4 });
    g.add(mesh(new THREE.SphereGeometry(1.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal, [0, 0.2, 0], [1, 0.95, 1]));
    g.add(mesh(new THREE.TorusGeometry(1.05, 0.08, 8, 32), band, [0, 0.25, 0], null, [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.BoxGeometry(0.12, 1.0, 0.06), band, [0, 0.75, 1.0], null, [-0.25, 0, 0]));
    g.add(mesh(new THREE.BoxGeometry(0.15, 0.45, 0.08), metal, [0, 0.08, 1.12]));   // nose guard
    for (const s of [-1, 1]) {
      // A curved horn: a chain of shrinking cones.
      let p = new THREE.Vector3(s * 0.95, 0.6, 0), d = new THREE.Vector3(s, 0.5, 0).normalize(), r = 0.2;
      for (let k = 0; k < 5; k++) {
        const q = p.clone().addScaledVector(d, 0.22);
        const c = mesh(new THREE.CylinderGeometry(r * 0.8, r, 0.24, 10), horn, [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2]);
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        g.add(c);
        p = q; r *= 0.78; d.applyAxisAngle(new THREE.Vector3(0, 0, 1), s * 0.32);
      }
      g.add(mesh(new THREE.ConeGeometry(r, 0.2, 8), horn, [p.x, p.y + 0.08, p.z]));
    }
    return g;
  },

  // ---- Glowing / animated -----------------------------------------------------
  halo() {
    const g = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(0.75, 0.07, 10, 40), new THREE.MeshBasicMaterial({ color: 0xfff2a0, fog: false }), [0, 1.55, -0.1], null, [Math.PI / 2 - 0.2, 0, 0]);
    const halo = mesh(new THREE.TorusGeometry(0.75, 0.22, 8, 40), glow(0xffe060, 0.35), [0, 0, 0]);
    ring.add(halo);
    g.add(ring);
    animate(ring, (t) => { ring.position.y = 1.55 + Math.sin(t * 2) * 0.06; halo.material.opacity = 0.25 + 0.12 * Math.sin(t * 3); });
    return g;
  },
  firecrown() {
    const g = new THREE.Group();
    const outer = glow(0xff5010, 0.75), inner = glow(0xffd040, 0.9);
    const flames = [];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const f = new THREE.Group();
      f.position.set(Math.sin(a) * 0.62, 0.85, Math.cos(a) * 0.62);
      f.add(mesh(new THREE.ConeGeometry(0.2, 0.75, 10), outer, [0, 0.35, 0]));
      f.add(mesh(new THREE.ConeGeometry(0.1, 0.45, 8), inner, [0, 0.24, 0]));
      g.add(f);
      flames.push({ f, ph: k * 1.7 });
    }
    g.add(mesh(new THREE.TorusGeometry(0.7, 0.07, 8, 32), std(0x302018, { roughness: 0.6, emissive: 0x501000 }), [0, 0.8, 0], null, [Math.PI / 2, 0, 0]));
    const light = sprite(0xff8030, 2.4, 0.45);
    light.position.y = 1.2;
    g.add(light);
    animate(flames[0].f.children[0], (t) => {
      for (const { f, ph } of flames) {
        const n = 0.75 + 0.35 * Math.sin(t * 9 + ph) + 0.15 * Math.sin(t * 23 + ph * 2);
        f.scale.set(1 - (n - 0.75) * 0.3, n, 1 - (n - 0.75) * 0.3);
        f.rotation.z = Math.sin(t * 5 + ph) * 0.15;
      }
      light.material.opacity = 0.35 + 0.15 * Math.sin(t * 13);
    });
    return g;
  },
  laser() {
    const g = new THREE.Group();
    const beamMat = glow(0xff1010, 0.7), core = glow(0xffd0d0, 0.9);
    const beams = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(s * 0.34, 0.2, 1.08);
      g.add(eye);
      eye.add(mesh(SPH, core, [0, 0, 0], [0.16, 0.16, 0.08]));
      const glowS = sprite(0xff2020, 0.9, 0.9);
      eye.add(glowS);
      const beam = mesh(new THREE.CylinderGeometry(0.06, 0.06, 9, 8, 1, true), beamMat, [0, 0, 4.5], null, [Math.PI / 2, 0, 0]);
      beam.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 9, 6, 1, true), core));
      eye.add(beam);
      beams.push(beam, glowS);
    }
    animate(beams[0], (t) => {
      const on = 0.55 + 0.35 * Math.sin(t * 12);
      beamMat.opacity = on;
      for (const b of beams) if (b.isSprite) b.material.opacity = on;
    });
    return g;
  },
  stars() {
    const g = new THREE.Group(), ring = new THREE.Group();
    ring.position.set(0, 0.32, 0.05);
    ring.rotation.x = 0.25;
    g.add(ring);
    const geo = starGeo(0.07, 0.03), cols = [0xfff060, 0x80e0ff, 0xff80e0, 0xa0ff80, 0xffb040];
    const stars = cols.map((c, k) => {
      const a = (k / cols.length) * Math.PI * 2;
      const s = mesh(geo, new THREE.MeshBasicMaterial({ color: c, fog: false }), [Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6]);
      s.add(sprite(c, 0.22, 0.6));
      ring.add(s);
      return s;
    });
    animate(stars[0], (t) => {
      ring.rotation.y = t * 1.6;
      stars.forEach((s, k) => { s.rotation.y = t * 3 + k; s.position.y = Math.sin(t * 2 + k * 1.3) * 0.06; });
    });
    return g;
  },
  aura() {
    const g = new THREE.Group();
    const wisps = [];
    for (let k = 0; k < 12; k++) {
      const s = sprite(k % 3 ? 0x90e8ff : 0xe0c0ff, 0.22 + (k % 4) * 0.06, 0.5);
      g.add(s);
      wisps.push({ s, a: (k / 12) * Math.PI * 2, ph: k / 12 });
    }
    const shell = mesh(SPH, glow(0x60c0ff, 0.08), [0, -0.3, 0], [0.42, 0.55, 0.38]);
    g.add(shell);
    animate(shell, (t) => {
      for (const w of wisps) {
        const u = (t * 0.35 + w.ph) % 1;                // rises from the bottom to the head, then again
        const a = w.a + t * 1.2;
        w.s.position.set(Math.sin(a) * 0.36, -0.75 + u * 1.1, Math.cos(a) * 0.32);
        w.s.material.opacity = Math.sin(u * Math.PI) * 0.6;
      }
      shell.material.opacity = 0.06 + 0.03 * Math.sin(t * 2.5);
    });
    return g;
  },

  // ---- Costumes ------------------------------------------------------------------
  xmastree() {
    const g = new THREE.Group();
    const needles = lam(0x1d5a28), dark = lam(0x123d1a), trunk = lam(0x5a3818);
    g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 10), trunk, [0, -0.88, 0]));
    // Tiers of branches, wide at the bottom; the top one wraps round the back
    // of your head so your face pokes out.
    const tiers = [[-0.8, -0.42, 0.3, 0.55], [-0.5, -0.15, 0.27, 0.5], [-0.25, 0.06, 0.22, 0.44]];
    for (const [y0, y1, rT, rB] of tiers) {
      g.add(mesh(new THREE.CylinderGeometry(rT, rB, y1 - y0, 20), needles, [0, (y0 + y1) / 2, 0]));
      g.add(mesh(new THREE.CylinderGeometry(rB + 0.01, rB + 0.03, 0.04, 20), dark, [0, y0 + 0.02, 0]));
    }
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.38, 0.42, 20, 1, true, Math.PI * 0.32, Math.PI * 1.36), new THREE.MeshLambertMaterial({ color: 0x1d5a28, side: THREE.DoubleSide }), [0, 0.2, 0]));
    g.add(mesh(new THREE.ConeGeometry(0.17, 0.34, 16), needles, [0, 0.55, 0]));
    // Gold star on top.
    const star = mesh(starGeo(0.11, 0.04), new THREE.MeshBasicMaterial({ color: 0xffd840, fog: false }), [0, 0.8, 0]);
    star.add(sprite(0xffe080, 0.45, 0.7));
    g.add(star);
    // Baubles and a string of blinking lights in three colours.
    const surface = (y, a, pad = 0.02) => {
      for (const [y0, y1, rT, rB] of tiers) if (y >= y0 && y <= y1) {
        const r = rB + (rT - rB) * ((y - y0) / (y1 - y0)) + pad;
        return [Math.sin(a) * r, y, Math.cos(a) * r];
      }
      return null;
    };
    const baubleCols = [0xd01818, 0xe0b020, 0x2050d0, 0xc0c0d0];
    for (let k = 0; k < 16; k++) {
      const y = -0.75 + (k / 16) * 0.78, a = k * 2.4;
      const p = surface(y, a, 0.035);
      if (p) g.add(mesh(SPH, std(baubleCols[k % 4], { metalness: 0.7, roughness: 0.2 }), p, [0.045, 0.045, 0.045]));
    }
    const bulbMats = [0xff3030, 0x30ff60, 0x4080ff].map((c) => new THREE.MeshBasicMaterial({ color: c, fog: false }));
    const bulbGeo = new THREE.SphereGeometry(0.022, 8, 6);
    for (let k = 0; k < 42; k++) {
      const y = -0.78 + (k / 42) * 0.82, a = k * 0.75;   // spirals up the tree
      const p = surface(y, a);
      if (p) g.add(mesh(bulbGeo, bulbMats[k % 3], p));
    }
    const base = bulbMats.map((m) => m.color.clone());
    animate(star, (t) => {
      star.rotation.y = t * 0.8;
      bulbMats.forEach((m, i) => m.color.copy(base[i]).multiplyScalar(Math.sin(t * 4 + i * 2.1) > -0.2 ? 1 : 0.15));
    });
    return g;
  },
  snowman() {
    const g = new THREE.Group();
    const snow = std(0xf4f6fa, { roughness: 0.9 }), coal = lam(0x111111), twig = lam(0x4a3018), carrot = lam(0xf07010), scarf = lam(0xc02030);
    g.add(mesh(SPH, snow, [0, -0.66, 0], [0.44, 0.4, 0.42]));
    g.add(mesh(SPH, snow, [0, -0.24, 0], [0.34, 0.32, 0.32]));
    for (const y of [-0.12, -0.26, -0.4]) g.add(mesh(SPH, coal, [0, y, Math.sqrt(Math.max(0, 0.32 ** 2 - (y + 0.24) ** 2)) + 0.005], [0.03, 0.03, 0.02]));
    for (const y of [-0.55, -0.72]) g.add(mesh(SPH, coal, [0, y, Math.sqrt(Math.max(0, 0.42 ** 2 - ((y + 0.66) / 0.4 * 0.42) ** 2)) + 0.005], [0.035, 0.035, 0.02]));
    g.add(mesh(new THREE.TorusGeometry(0.19, 0.06, 8, 20), scarf, [0, 0.0, 0.02], null, [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.3, 0.05), scarf, [0.1, -0.12, 0.22], null, [0.2, 0, 0.15]));
    g.add(mesh(new THREE.ConeGeometry(0.035, 0.22, 10), carrot, [0, 0.05, 0.4], null, [Math.PI / 2, 0, 0]));
    for (const s of [-1, 1]) {
      const arm = mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.4, 6), twig, [s * 0.45, -0.15, 0], null, [0, 0, s * -1.0]);
      arm.add(mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.12, 5), twig, [s * 0.04, 0.17, 0], null, [0, 0, s * 0.7]));
      g.add(arm);
    }
    return g;
  },
  pumpkin() {
    const g = new THREE.Group();
    const skin = std(0xe8700e, { roughness: 0.55 }), stem = lam(0x4a6a20), leaf = lam(0x3a7a28);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      g.add(mesh(SPH, skin, [Math.sin(a) * 0.26, -0.42, Math.cos(a) * 0.24], [0.24, 0.4, 0.24], [0, a, 0]));
    }
    g.add(mesh(SPH, skin, [0, -0.42, 0], [0.42, 0.4, 0.4]));
    // Carved face that glows from a candle inside.
    const fire = new THREE.MeshBasicMaterial({ color: 0xffb020, fog: false });
    const tri = (x, y, s, flip = 1) => {
      const m = mesh(new THREE.CircleGeometry(s, 3), fire, [x, y, 0.535], null, [0, 0, flip > 0 ? Math.PI / 2 : -Math.PI / 2]);
      g.add(m);
    };
    tri(-0.13, -0.3, 0.075); tri(0.13, -0.3, 0.075); tri(0, -0.4, 0.04, -1);
    const mouth = new THREE.Shape();
    mouth.moveTo(-0.2, 0); mouth.quadraticCurveTo(0, -0.17, 0.2, 0);
    for (let k = 4; k >= 0; k--) mouth.lineTo(-0.2 + k * 0.1, k % 2 ? -0.03 : -0.08 + (k === 2 ? -0.03 : 0));
    const mm = mesh(new THREE.ShapeGeometry(mouth), fire, [0, -0.48, 0.52]);
    mm.scale.y = -1;
    g.add(mm);
    const candle = sprite(0xff9020, 0.9, 0.35);
    candle.position.set(0, -0.42, 0.45);
    g.add(candle);
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8), stem, [0.12, -0.04, -0.12], null, [0.3, 0, -0.4]));
    for (const s of [-1, 1]) g.add(mesh(SPH, leaf, [s * 0.2, -0.04, -0.05], [0.14, 0.02, 0.08], [0, s * 0.6, s * 0.3]));
    animate(candle, (t) => {
      const f = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 4.3);
      fire.color.setRGB(1, 0.7 * f, 0.12 * f);
      candle.material.opacity = 0.25 + 0.15 * f;
    });
    return g;
  },
  astronaut() {
    const g = new THREE.Group();
    const suit = std(0xf2f2f0, { roughness: 0.7 }), grey = std(0x9a9ea4, { roughness: 0.5, metalness: 0.4 }), blue = lam(0x2848a0);
    g.add(mesh(SPH, suit, [0, -0.3, 0], [0.31, 0.4, 0.27]));
    for (const y of [-0.55, -0.1]) g.add(mesh(new THREE.TorusGeometry(0.29, 0.025, 6, 24), grey, [0, y, 0], [1, 0.9, 1], [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.22, 0.05, 10, 28), grey, [0, -0.02, 0.04], null, [Math.PI / 2, 0, 0]));
    // Chest control box with blinking lights.
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.13, 0.06), grey, [0, -0.2, 0.27]));
    const lights = [0xff3030, 0x30ff60, 0xffd030].map((c, k) => {
      const m = new THREE.MeshBasicMaterial({ color: c, fog: false });
      g.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), m, [-0.05 + k * 0.05, -0.18, 0.305]));
      return { m, c: new THREE.Color(c), k };
    });
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.06, 0.01), blue, [0.17, -0.1, 0.24], null, [0, 0.5, 0]));
    // Life-support backpack.
    g.add(mesh(new THREE.BoxGeometry(0.4, 0.5, 0.18), suit, [0, -0.28, -0.32]));
    for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 12), grey, [s * 0.1, -0.28, -0.43]));
    // Glass bubble helmet.
    const glass = new THREE.MeshStandardMaterial({ color: 0xc8e0ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false });
    const helmet = mesh(new THREE.SphereGeometry(0.31, 28, 20), glass, [0, 0.13, 0.07]);
    g.add(helmet);
    g.add(mesh(new THREE.SphereGeometry(0.3, 20, 12, Math.PI * 0.75, Math.PI * 0.5, 0.3, 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }), [0, 0.13, 0.07]));
    animate(helmet, (t) => { for (const l of lights) l.m.color.copy(l.c).multiplyScalar(Math.sin(t * 3 + l.k * 2) > 0 ? 1 : 0.2); });
    return g;
  },
  knight() {
    const g = new THREE.Group();
    const steel = std(0xc8ccd4, { metalness: 0.45, roughness: 0.3 }), darkSteel = std(0x6a6e76, { metalness: 0.45, roughness: 0.4 }), red = lam(0xa01020), gold = std(0xe0b040, { metalness: 0.45, roughness: 0.3 });
    g.add(mesh(SPH, steel, [0, -0.28, 0.01], [0.3, 0.38, 0.26]));
    for (let k = 0; k < 4; k++) g.add(mesh(new THREE.TorusGeometry(0.27 - k * 0.012, 0.018, 6, 24), darkSteel, [0, -0.48 - k * 0.07, 0], [1, 0.9, 1], [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.BoxGeometry(0.04, 0.36, 0.02), gold, [0, -0.25, 0.27]));          // cross on the chest
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.04, 0.02), gold, [0, -0.17, 0.265]));
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel, [s * 0.28, -0.04, 0], [0.15, 0.11, 0.15], [0, 0, s * -0.4]));
      g.add(mesh(SPH, gold, [s * 0.36, 0.0, 0], [0.025, 0.025, 0.025]));
    }
    // Open-faced helmet with a red plume.
    const helmet = mesh(new THREE.SphereGeometry(0.26, 24, 16, Math.PI * 0.5 + 0.75, Math.PI * 2 - 1.5, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.45, roughness: 0.3, side: THREE.DoubleSide }), [0, 0.13, 0.06]);
    g.add(helmet);
    g.add(mesh(new THREE.TorusGeometry(0.255, 0.02, 6, 28, Math.PI * 1.1), gold, [0, 0.16, 0.06], null, [Math.PI / 2, 0, Math.PI * 0.95]));
    g.add(mesh(new THREE.BoxGeometry(0.035, 0.1, 0.14), gold, [0, 0.4, 0.02]));
    for (let k = 0; k < 7; k++) g.add(mesh(SPH, red, [0, 0.46 + Math.sin(k * 0.45) * 0.08, 0.1 - k * 0.07], [0.04, 0.07, 0.05], [0.5 + k * 0.15, 0, 0]));
    return g;
  },
  dino() {
    const g = new THREE.Group();
    const green = lam(0x3aa040), belly = lam(0xc8e070), spike = lam(0xf0a020), tooth = lam(0xffffff), blk = lam(0x080808);
    g.add(mesh(SPH, green, [0, -0.3, 0], [0.31, 0.4, 0.27]));
    g.add(mesh(SPH, belly, [0, -0.32, 0.12], [0.22, 0.3, 0.17]));
    // Hood: a dino head over yours, with eyes on top and teeth round your face.
    g.add(mesh(new THREE.SphereGeometry(0.26, 24, 16, Math.PI * 0.5 + 0.8, Math.PI * 2 - 1.6, 0, Math.PI * 0.7), new THREE.MeshLambertMaterial({ color: 0x3aa040, side: THREE.DoubleSide }), [0, 0.12, 0.05]));
    for (const s of [-1, 1]) {
      g.add(mesh(SPH, tooth, [s * 0.09, 0.36, 0.12], [0.06, 0.06, 0.05]));
      g.add(mesh(SPH, blk, [s * 0.09, 0.37, 0.165], [0.028, 0.034, 0.02]));
    }
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * 0.5 - 0.75 + (k / 8) * 1.5;   // arc over the face
      g.add(mesh(new THREE.ConeGeometry(0.022, 0.06, 6), tooth, [Math.cos(a) * 0.2, 0.12 + Math.sin(a) * 0.2 - 0.02, 0.27], null, [Math.PI, 0, 0]));
    }
    // Spikes down the back and a tail.
    for (let k = 0; k < 8; k++) {
      const u = k / 7, ang = 0.7 - u * 2.4;
      const r = k < 2 ? 0.28 : 0.3;
      const y = k < 2 ? 0.2 + 0.18 * (1 - u * 4) : -0.3 + 0.38 * Math.sin(ang + 0.6);
      const z = k < 2 ? -0.15 - u * 0.4 : -0.27 * Math.cos(ang + 0.6) - 0.02;
      g.add(mesh(new THREE.ConeGeometry(0.045, 0.12, 6), spike, [0, y, z], null, [-0.9 - u * 0.6, 0, 0]));
      void r;
    }
    const tail = new THREE.Group();
    tail.position.set(0, -0.6, -0.2);
    g.add(tail);
    let p = new THREE.Vector3(), r = 0.12;
    for (let k = 0; k < 5; k++) {
      const q = p.clone().add(new THREE.Vector3(0, -0.04, -0.13));
      const c = mesh(new THREE.CylinderGeometry(r * 0.8, r, 0.15, 10), green, [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], null, [Math.PI / 2 + 0.3, 0, 0]);
      tail.add(c);
      tail.add(mesh(new THREE.ConeGeometry(0.03, 0.07, 6), spike, [q.x, q.y + r * 0.85, q.z], null, [-1.2, 0, 0]));
      p = q; r *= 0.8;
    }
    animate(tail, (t) => { tail.rotation.y = Math.sin(t * 2.2) * 0.35; });
    return g;
  },
};
