// HUSH: wet, bloody insides for when the monster tears a survivor apart:
// intestines, heart, liver, stomach, kidneys, lungs, ribs and spine, and the
// cut faces of a torn body (skin, fat, muscle, bone, windpipe, arteries).
// Glossy Phong materials with painted canvas textures (veins, fibres,
// mottling) and lumpy, uneven shapes so they look like real wet tissue.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---- Painted textures ----------------------------------------------------------
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
const rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
// Soft spots of colour all over (mottling).
function mottle(g, S, n, [r, gg, b], amax, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * S, y = Math.random() * S, rr = rnd(rmin, rmax);
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, rgba(r, gg, b, Math.random() * amax)); gr.addColorStop(1, rgba(r, gg, b, 0));
    g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
}
// Branching blood vessels.
function veins(g, S, n, color, width) {
  g.strokeStyle = color; g.lineCap = 'round';
  const branch = (x, y, a, w, depth) => {
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
    const len = rnd(10, 30) * (S / 256);
    for (let k = 0; k < 4; k++) { a += rnd(-0.5, 0.5); x += Math.cos(a) * len / 4; y += Math.sin(a) * len / 4; g.lineTo(x, y); }
    g.stroke();
    if (depth > 0 && w > 0.5) { branch(x, y, a + rnd(0.3, 0.8), w * 0.7, depth - 1); branch(x, y, a - rnd(0.3, 0.8), w * 0.7, depth - 1); }
  };
  for (let i = 0; i < n; i++) branch(Math.random() * S, Math.random() * S, Math.random() * 6.3, width, 4);
}
// Muscle fibres: fine streaks in one direction.
function fibres(g, S, n, dark, light) {
  for (let i = 0; i < n; i++) {
    const y = Math.random() * S, x = Math.random() * S, len = rnd(20, 90);
    g.strokeStyle = Math.random() < 0.5 ? dark : light; g.lineWidth = rnd(0.6, 2);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y + rnd(-4, 4), x + len, y + rnd(-3, 3)); g.stroke();
  }
}

let M = null;
export function organMats() {
  if (M) return M;
  const wet = (opts) => new THREE.MeshPhongMaterial({ specular: 0x775555, shininess: 80, ...opts });
  const tex = {
    // Raw muscle: dark red with fibres and pale streaks of fat.
    flesh: canvasTex(256, (g, S) => {
      g.fillStyle = '#6e0c0e'; g.fillRect(0, 0, S, S);
      fibres(g, S, 500, 'rgba(40,0,2,0.5)', 'rgba(170,40,40,0.35)');
      for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(230,200,150,0.35)'; g.lineWidth = rnd(1, 3); g.beginPath(); const y = Math.random() * S; g.moveTo(0, y); g.bezierCurveTo(S / 3, y + rnd(-20, 20), S * 2 / 3, y + rnd(-20, 20), S, y); g.stroke(); }
      mottle(g, S, 40, [30, 0, 0], 0.5, 8, 30);
    }),
    // Intestines: salmon pink, small red vessels, slightly darker folds.
    gut: canvasTex(256, (g, S) => {
      g.fillStyle = '#c87a72'; g.fillRect(0, 0, S, S);
      mottle(g, S, 60, [150, 60, 60], 0.35, 10, 35);
      mottle(g, S, 30, [230, 170, 140], 0.3, 8, 25);
      veins(g, S, 14, 'rgba(120,10,20,0.55)', 1.8);
      for (let y = 0; y < S; y += 16) { g.fillStyle = 'rgba(90,30,30,0.12)'; g.fillRect(0, y, S, 4); }
    }, 2),
    heart: canvasTex(256, (g, S) => {
      g.fillStyle = '#5e0a10'; g.fillRect(0, 0, S, S);
      mottle(g, S, 50, [120, 20, 30], 0.4, 10, 40);
      mottle(g, S, 25, [210, 180, 110], 0.5, 6, 18);  // patches of fat
      veins(g, S, 8, 'rgba(40,10,60,0.7)', 3);         // coronary vessels
      veins(g, S, 6, 'rgba(170,30,30,0.6)', 2);
    }),
    liver: canvasTex(256, (g, S) => {
      g.fillStyle = '#4a0f0c'; g.fillRect(0, 0, S, S);
      mottle(g, S, 120, [90, 25, 20], 0.35, 4, 14);
      mottle(g, S, 40, [25, 4, 4], 0.5, 6, 22);
    }),
    // Lungs: spongy pink-grey with dark speckles.
    lung: canvasTex(256, (g, S) => {
      g.fillStyle = '#c48a8a'; g.fillRect(0, 0, S, S);
      mottle(g, S, 140, [120, 70, 80], 0.4, 3, 12);
      for (let i = 0; i < 700; i++) { g.fillStyle = rgba(60, 40, 50, Math.random() * 0.5); g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5); }
      veins(g, S, 10, 'rgba(90,30,60,0.45)', 1.5);
    }),
    stomach: canvasTex(256, (g, S) => {
      g.fillStyle = '#c99088'; g.fillRect(0, 0, S, S);
      mottle(g, S, 50, [170, 90, 90], 0.35, 10, 30);
      veins(g, S, 12, 'rgba(130,20,40,0.55)', 2.2);
    }),
    kidney: canvasTex(128, (g, S) => {
      g.fillStyle = '#5a1614'; g.fillRect(0, 0, S, S);
      mottle(g, S, 40, [110, 40, 30], 0.4, 4, 14);
    }),
    // Bone: off-white, a little porous and blood-stained.
    bone: canvasTex(128, (g, S) => {
      g.fillStyle = '#e2d6bc'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 400; i++) { g.fillStyle = rgba(150, 130, 100, Math.random() * 0.4); g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5); }
      mottle(g, S, 10, [120, 10, 10], 0.5, 5, 18);
    }),
    fat: canvasTex(128, (g, S) => {
      g.fillStyle = '#e0c07a'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 90; i++) { g.strokeStyle = rgba(190, 150, 80, 0.5); g.lineWidth = 1; g.beginPath(); g.arc(Math.random() * S, Math.random() * S, rnd(3, 8), 0, 6.3); g.stroke(); }
    }),
  };
  M = {
    // Blood: deep, dark and glossy; pools are almost black-red.
    blood: wet({ color: 0x780006, emissive: 0x140000, specular: 0x996666, shininess: 120 }),
    pool: wet({ color: 0x3e0003, emissive: 0x070000, specular: 0xaa7777, shininess: 160 }),
    flesh: wet({ map: tex.flesh, bumpMap: tex.flesh, bumpScale: 1.5, color: 0xffffff }),
    gut: wet({ map: tex.gut, bumpMap: tex.gut, bumpScale: 1, shininess: 90 }),
    heart: wet({ map: tex.heart, bumpMap: tex.heart, bumpScale: 1 }),
    liver: wet({ map: tex.liver, shininess: 110 }),
    stomach: wet({ map: tex.stomach, bumpMap: tex.stomach, bumpScale: 1 }),
    kidney: wet({ map: tex.kidney, shininess: 100 }),
    lung: wet({ map: tex.lung, bumpMap: tex.lung, bumpScale: 2, shininess: 35, specular: 0x553333 }),
    bone: new THREE.MeshPhongMaterial({ map: tex.bone, specular: 0x333333, shininess: 30 }),
    fat: wet({ map: tex.fat, shininess: 60 }),
    vein: wet({ color: 0x3a1450, shininess: 90 }),       // big veins: dark purple-blue
    artery: wet({ color: 0x8a1010, shininess: 90 }),     // big arteries: red
    cartilage: wet({ color: 0xd8d0c8, shininess: 60 }),  // windpipe rings
  };
  return M;
}

// ---- Cut faces of a torn body ------------------------------------------------------
// A painted cross-section for a stump, looking straight at the cut, front
// (chest/face side) at the top of the picture: fur skin, yellow fat, red
// muscle, and what runs through there (spine, windpipe, arteries...).
const _sections = {};
export function crossSectionMat(kind, furHex = 0x111018) {
  const key = kind + furHex;
  if (_sections[key]) return _sections[key];
  const fur = '#' + new THREE.Color(furHex).getHexString();
  const map = canvasTex(256, (g, S) => {
    const c = S / 2;
    const ring = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(c, c, r, 0, 6.3); g.fill(); };
    const at = (x, y, r, fill, stroke = null, w = 0) => { g.fillStyle = fill; g.beginPath(); g.arc(c + x * c, c + y * c, r * c, 0, 6.3); g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = w * c; g.stroke(); } };
    if (kind.startsWith('cheese')) {   // build 140: the cut face of a survivor is solid string cheese
      ring(c, fur); ring(c * 0.93, '#f5b322'); mottle(g, S, 40, [255, 220, 100], 0.5, 6, 30); mottle(g, S, 25, [200, 110, 0], 0.35, 6, 22);
      for (let i = 0; i < 160; i++) { const r = rnd(0.05, 0.9) * c, a0 = rnd(0, 6.3); g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,235,150,0.6)' : 'rgba(190,105,0,0.35)'; g.lineWidth = rnd(0.6, 2); g.beginPath(); g.arc(c, c, r, a0, a0 + rnd(0.3, 1.6)); g.stroke(); }
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,245,190,0.5)'; g.fillRect(c + rnd(-0.8, 0.8) * c, c + rnd(-0.8, 0.8) * c, 2, 2); }
      return;
    }
    ring(c, fur);                         // skin + fur
    ring(c * 0.93, '#d9b56a');            // fat
    ring(c * 0.85, '#7a1012');            // muscle
    fibres(g, S, 260, 'rgba(40,0,2,0.45)', 'rgba(170,40,40,0.3)');
    mottle(g, S, 30, [30, 0, 0], 0.5, 8, 30);
    g.save(); g.globalCompositeOperation = 'destination-in'; ring(c * 0.85, '#000'); g.restore();
    // (destination-in cut everything outside the muscle; put the outer rings back)
    g.save(); g.globalCompositeOperation = 'destination-over'; ring(c * 0.93, '#d9b56a'); ring(c, fur); g.restore();
    if (kind === 'waist') {
      // Belly cavity full of gut loops at the front, spine at the back.
      g.fillStyle = '#3a0206'; g.beginPath(); g.ellipse(c, c * 0.8, c * 0.62, c * 0.5, 0, 0, 6.3); g.fill();
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * 6.3, d = Math.random() * 0.45;
        at(Math.cos(a) * d * 1.2, -0.4 + Math.sin(a) * d * 0.9, rnd(0.08, 0.13), '#c98078', 'rgba(110,40,40,0.8)', 0.015);
      }
      at(0, 0.55, 0.17, '#e4d8bc', '#b8a888', 0.03);      // vertebra
      at(0, 0.55, 0.07, '#d89a8a');                        // spinal cord
      at(-0.13, 0.32, 0.07, '#8a0c0c', '#4a0000', 0.02);   // aorta
      at(0.15, 0.33, 0.06, '#3a1450');                     // vena cava
      for (const x of [-0.35, 0.35]) at(x, 0.5, 0.13, '#8a1a1a'); // back muscles
    } else if (kind === 'neck') {
      at(0, -0.45, 0.2, '#d8d0c8', '#bdb2a6', 0.04);       // windpipe (cartilage ring)
      at(0, -0.45, 0.12, '#1a0002');                       // ...and its hole
      at(0, -0.12, 0.1, '#c47a72');                        // gullet
      at(0, 0.42, 0.2, '#e4d8bc', '#b8a888', 0.03);        // neck bone
      at(0, 0.42, 0.08, '#d89a8a');                        // spinal cord
      for (const x of [-1, 1]) { at(x * 0.36, -0.2, 0.08, '#9a0c0c', '#4a0000', 0.02); at(x * 0.5, -0.12, 0.09, '#3a1450'); } // arteries, veins
    } else { // 'arm'
      at(0, 0, 0.28, '#e4d8bc', '#b8a888', 0.04);          // bone
      at(0, 0, 0.13, '#8a2a1a');                           // marrow
      at(0.4, -0.2, 0.07, '#9a0c0c'); at(0.45, 0.05, 0.07, '#3a1450');
    }
    mottle(g, S, 14, [110, 0, 0], 0.6, 6, 26);              // smeared blood
  });
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  _sections[key] = kind.startsWith('cheese') ? new THREE.MeshPhongMaterial({ map, bumpMap: map, bumpScale: 0.6, specular: 0xfff0c0, shininess: 110 }) : new THREE.MeshPhongMaterial({ map, bumpMap: map, bumpScale: 1.5, specular: 0x886666, shininess: 90 });
  return _sections[key];
}

// ---- Shapes ---------------------------------------------------------------------
// A lumpy, organic blob: a sphere pushed in and out a little everywhere.
function lumpy(mat, sx, sy, sz, wob = 0.08, shape = null) {
  const geo = new THREE.SphereGeometry(1, 20, 14);
  const p = geo.attributes.position, v = new THREE.Vector3();
  const ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1 + wob * (Math.sin(v.x * 3 + ph[0]) * Math.sin(v.y * 4 + ph[1]) + 0.5 * Math.sin(v.z * 5 + ph[2]));
    if (shape) k *= shape(v);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

// A squishy tube along points (intestines, windpipe, spinal cord).
// bumps > 0 gives it bulges along its length (like real bowel).
export function tube(points, radius, mat, segs = null, bumps = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const tub = segs || points.length * 8, rad = 8;
  const geo = new THREE.TubeGeometry(curve, tub, radius, rad, false);
  if (bumps > 0) {
    const p = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= tub; i++) {
      const t = i / tub;
      curve.getPointAt(t, c);
      const k = 1 + bumps * Math.pow(Math.abs(Math.sin(t * tub * 0.45)), 2) - bumps * 0.5;
      for (let j = 0; j <= rad; j++) {
        const n = i * (rad + 1) + j;
        v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c);
        p.setXYZ(n, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
  }
  return new THREE.Mesh(geo, mat);
}

// A loose coil of intestines (random wiggly loops), centred on the origin.
export function gutCoil(size = 1, loops = 3) {
  const pts = [];
  let a = Math.random() * 6;
  for (let i = 0; i <= loops * 7; i++) {
    a += 0.8 + Math.random() * 0.5;
    const r = (0.05 + Math.random() * 0.035) * size;
    pts.push(V(Math.cos(a) * r, (Math.random() - 0.5) * 0.05 * size, Math.sin(a) * r));
  }
  const g = new THREE.Group();
  g.add(tube(pts, 0.017 * size, organMats().gut, null, 0.18));
  return g;
}

// Intestines hanging down from a point (dangle length in metres).
export function gutDangle(length = 0.4, size = 1) {
  const pts = [V(0, 0, 0)];
  let x = 0, z = 0;
  for (let y = 0.04; y <= length; y += 0.04) {
    x += (Math.random() - 0.5) * 0.06; z += (Math.random() - 0.5) * 0.06;
    pts.push(V(x * size, -y * size, z * size));
  }
  // loop back up a little at the bottom
  pts.push(V((x + 0.05) * size, -(length - 0.04) * size, (z + 0.02) * size));
  pts.push(V((x + 0.07) * size, -(length - 0.1) * size, (z - 0.01) * size));
  return tube(pts, 0.017 * size, organMats().gut, null, 0.18);
}

// Loose organs that spill out and tumble.
export function makeOrgan(kind, size = 1) {
  const m = organMats();
  const g = new THREE.Group();
  if (kind === 'heart') {
    // Rounded at the top, tapering to a tilted point, with a cap of fat and
    // the big vessels torn off at the top.
    const h = lumpy(m.heart, 0.05, 0.065, 0.045, 0.05, (v) => (v.y < 0 ? 1 - 0.45 * -v.y : 1));
    h.rotation.z = 0.35; g.add(h);
    const fat = lumpy(m.fat, 0.045, 0.02, 0.04, 0.15); fat.position.set(-0.008, 0.045, 0); g.add(fat);
    g.add(tube([V(0, 0.04, 0), V(0.005, 0.085, 0.005), V(0.03, 0.1, 0), V(0.05, 0.085, -0.005)], 0.013, m.artery));  // aorta arch
    g.add(tube([V(0.015, 0.035, 0.02), V(0.02, 0.075, 0.03), V(0.0, 0.09, 0.03)], 0.011, m.vein));                    // pulmonary trunk
    g.add(tube([V(-0.03, 0.03, -0.01), V(-0.035, 0.08, -0.01)], 0.012, m.vein));                                      // vena cava
  } else if (kind === 'liver') {
    // A big wedge: a thick right lobe tapering into a thin left lobe; a green gallbladder.
    g.add(lumpy(m.liver, 0.1, 0.04, 0.065, 0.06, (v) => 1 - 0.35 * Math.max(0, v.x)));
    const lobe = lumpy(m.liver, 0.06, 0.022, 0.045, 0.06); lobe.position.set(0.09, 0.008, 0.01); g.add(lobe);
    const gall = lumpy(new THREE.MeshPhongMaterial({ color: 0x4a6a2a, specular: 0x667755, shininess: 90 }), 0.014, 0.012, 0.024, 0.05);
    gall.position.set(-0.02, -0.035, 0.03); g.add(gall);
  } else if (kind === 'stomach') {
    // A J-shaped bag: wide at the top, narrowing at the bottom bend.
    const path = [V(-0.05, 0.07, 0), V(-0.035, 0.03, 0.005), V(-0.01, -0.02, 0), V(0.03, -0.035, 0), V(0.06, -0.015, 0)];
    const s = tube(path, 0.04, m.stomach, 30);
    const p = s.geometry.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    const curve = new THREE.CatmullRomCurve3(path);
    for (let i = 0; i <= 30; i++) {
      curve.getPointAt(i / 30, c);
      const k = 0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, (i / 30) * 1.2)) - (i / 30) * 0.35;
      for (let j = 0; j <= 8; j++) { const n = i * 9 + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); }
    }
    s.geometry.computeVertexNormals();
    g.add(s);
    g.add(tube([V(-0.05, 0.07, 0), V(-0.06, 0.11, 0.01), V(-0.055, 0.14, 0)], 0.009, m.gut));       // gullet
    g.add(tube([V(0.06, -0.015, 0), V(0.08, 0.0, 0.01), V(0.09, 0.03, 0)], 0.012, m.gut, null, 0.2)); // first bit of gut
  } else if (kind === 'kidney') {
    // Bean shaped, with a dent where the vessels and the ureter come out, in a little fat.
    g.add(lumpy(m.kidney, 0.03, 0.05, 0.022, 0.03, (v) => (v.x > 0.4 && Math.abs(v.y) < 0.5 ? 0.75 : 1)));
    g.add(tube([V(0.02, 0, 0), V(0.045, -0.02, 0.005), V(0.05, -0.09, 0)], 0.004, m.cartilage)); // ureter
    g.add(tube([V(0.02, 0.01, 0), V(0.05, 0.02, 0)], 0.006, m.artery));
    const fat = lumpy(m.fat, 0.018, 0.02, 0.016, 0.2); fat.position.set(0.0, 0.05, 0); g.add(fat);
  } else if (kind === 'lung') {
    // Half a cone: rounded outside, flat inside, with the windpipe branch and its rings.
    g.add(lumpy(m.lung, 0.05, 0.1, 0.05, 0.04, (v) => (v.x > 0 ? 0.55 : 1) * (v.y > 0 ? 1 - 0.35 * v.y : 1)));
    g.add(tube([V(0.0, 0.03, 0), V(0.015, 0.09, 0), V(0.03, 0.14, 0)], 0.011, m.cartilage));
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0025, 5, 10), m.cartilage);
      r.position.set(0.012 + i * 0.005, 0.07 + i * 0.018, 0); r.rotation.x = Math.PI / 2; g.add(r);
    }
  } else if (kind === 'meat') {
    // A torn chunk: muscle with a strip of fat and skin on one side.
    const a = lumpy(m.flesh, rnd(0.025, 0.05), rnd(0.02, 0.035), rnd(0.025, 0.045), 0.25);
    g.add(a);
    if (Math.random() < 0.6) { const f = lumpy(m.fat, 0.03, 0.008, 0.03, 0.3); f.position.y = 0.022; g.add(f); }
  } else { // 'guts'
    g.add(gutCoil(1.1, 2 + Math.floor(Math.random() * 2)));
  }
  g.scale.setScalar(size);
  return g;
}

// Ribs + spine showing at the torn waist of the upper half (looking up into
// it from below): broken ribs, the spine sticking out, a torn artery and gut.
export function ribsAndSpine(radius = 0.2) {
  const m = organMats();
  const g = new THREE.Group();
  // broken rib ends poking down around the edge (jagged, blood-stained)
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI * 0.85 + (i / 9) * Math.PI * 1.7;
    const len = 0.05 + Math.random() * 0.05;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, len, 5), m.bone);
    rib.position.set(Math.sin(a) * radius * 0.82, -len / 2 + 0.01, Math.cos(a) * radius * 0.7);
    rib.rotation.set(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.02, 4), m.bone); // splintered end
    tip.position.y = -len / 2 - 0.008; tip.rotation.x = Math.PI;
    rib.add(tip);
    g.add(rib);
  }
  // spine stub sticking out at the back: vertebrae, discs and the cord
  for (let k = 0; k < 3; k++) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.021, 0.024, 9), m.bone);
    v.position.set(0, -0.015 - k * 0.032, -radius * 0.55);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.03), m.bone);
    fin.position.set(0, 0, -0.025); v.add(fin);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.007, 9), m.cartilage);
    disc.position.set(0, -0.016, 0); v.add(disc);
    g.add(v);
  }
  g.add(tube([V(0, 0, -radius * 0.62), V(0.005, -0.06, -radius * 0.64), V(0.0, -0.12, -radius * 0.6)], 0.006, m.flesh)); // spinal cord
  g.add(tube([V(-0.03, 0, -radius * 0.3), V(-0.035, -0.04, -radius * 0.28), V(-0.03, -0.07, -radius * 0.25)], 0.012, m.artery)); // torn aorta
  return g;
}

// A long spine hanging under a torn-off head (with the spinal cord).
// Since build 54 it is a chain of vertebrae, each hung from the one above,
// so it curls back a little and swings like a tail. The last link is in
// userData.tip (blood drips from there).
// The spine's one material (colours come from each part's vertex colours).
const BONE_C = new THREE.Color(0xd8ccb0), DISC_C = new THREE.Color(0xc8ccc4), CORD_C = new THREE.Color(0x8a1a1a);
let SPINE_M = null;
const spineMat = () => (SPINE_M ||= new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x444444, shininess: 40 }));
export function hangingSpine(n = 20, size = 1) {
  const m = organMats();
  const g = new THREE.Group();
  const STEP = 0.034;
  const segs = [];
  let parent = g;
  for (let k = 0; k < n; k++) {
    const seg = new THREE.Group();
    seg.position.y = k ? -STEP : 0;
    parent.add(seg); segs.push(seg); parent = seg;
    const w0 = 1 - k / (n * 1.6); // vertebrae get a bit smaller towards the end
    // One mesh per vertebra (bone, the disc under it, side wings, back fin and
    // a piece of spinal cord, coloured per part): far fewer draw calls (build 58).
    const parts = [
      [new THREE.CylinderGeometry(0.019 * w0, 0.02 * w0, 0.024, 9), BONE_C, 0, 0, 0],
      [new THREE.CylinderGeometry(0.016 * w0, 0.016 * w0, 0.008, 9), DISC_C, 0, -0.017, 0],
      [new THREE.BoxGeometry(0.008, 0.016, 0.03 * w0), BONE_C, 0, 0, -0.025 * w0],
      [new THREE.BoxGeometry(0.02 * w0, 0.008, 0.01), BONE_C, -0.022 * w0, 0, -0.008],
      [new THREE.BoxGeometry(0.02 * w0, 0.008, 0.01), BONE_C, 0.022 * w0, 0, -0.008],
      [new THREE.CylinderGeometry(0.006, 0.006, STEP, 6), CORD_C, 0, -STEP / 2, -0.012],
    ].map(([geo, c, x, y, z]) => {
      geo = geo.toNonIndexed(); geo.translate(x, y, z);
      const n3 = geo.attributes.position.count, col = new Float32Array(n3 * 3);
      for (let i = 0; i < n3; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    });
    const v = new THREE.Mesh(mergeGeometries(parts), spineMat());
    parts.forEach((g2) => g2.dispose());
    // bloody bits stuck on here and there
    if (k % 4 === 2) { const b = lumpy(m.flesh, 0.012, 0.02, 0.012, 0.3); b.position.set((Math.random() - 0.5) * 0.03, 0, 0.012); seg.add(b); }
    seg.add(v);
  }
  // a torn, frayed end with the cord hanging out
  const tip = new THREE.Group(); tip.position.y = -STEP; parent.add(tip);
  tip.add(tube([V(0, 0.02, -0.012), V(0.006, -0.02, -0.01), V(-0.004, -0.05, -0.006)], 0.005, m.flesh));
  const blob = lumpy(m.flesh, 0.016, 0.022, 0.016, 0.35); blob.position.y = 0.005; tip.add(blob);
  g.userData.tip = tip;
  // Swing: each link bends back a bit plus a slow wave going down the chain.
  const phase = Math.random() * 6;
  let last = -1;
  const flat = new THREE.Vector3(), aim = new THREE.Vector3(), wp = new THREE.Vector3();
  const pq = new THREE.Quaternion(), aq = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
  segs[0].children[0].onBeforeRender = () => {
    const t = performance.now() / 1000;
    if (t === last) return; last = t;
    const floor = g.parent && g.parent.userData.restY;
    if (floor === undefined) { // hanging: swing
      for (let k = 1; k < segs.length; k++) {
        segs[k].rotation.x = -0.035 + Math.sin(t * 2.2 + phase - k * 0.35) * 0.05;
        if (k === 1) segs[0].rotation.set(0, 0, 0);
        segs[k].rotation.z = Math.sin(t * 1.6 + phase - k * 0.3) * 0.035;
      }
      return;
    }
    // The head is lying on the floor: the spine goes down to the floor and
    // then lies flat along it (with a little wiggle) instead of poking through.
    g.updateWorldMatrix(true, false);
    g.getWorldQuaternion(pq);
    flat.set(0, 0, 1).applyQuaternion(pq); flat.y = 0;
    if (flat.lengthSq() < 1e-4) flat.set(1, 0, 0);
    flat.normalize();
    for (let k = 0; k < segs.length; k++) {
      (k ? segs[k - 1] : g).getWorldQuaternion(pq); // (its matrix is up to date: set in the step before)
      segs[k].updateWorldMatrix(false, false);
      segs[k].getWorldPosition(wp);
      const s = size;
      const high = wp.y - floor - 0.02 * s;
      aim.copy(flat).applyAxisAngle(DOWN, Math.sin(k * 0.45 + phase) * 0.25);
      if (high > 0.005) aim.y = -Math.min(3, high / (STEP * s) * 1.2); // still above the floor: go down
      aim.normalize();
      aq.setFromUnitVectors(DOWN, aim);
      segs[k].quaternion.copy(pq.invert().multiply(aq));
      segs[k].updateMatrixWorld(false);
    }
  };
  // bloody flesh shreds around the top
  for (let i = 0; i < 5; i++) {
    const s = lumpy(m.flesh, 0.025, 0.04, 0.02, 0.3);
    s.position.set((Math.random() - 0.5) * 0.06, -0.02, (Math.random() - 0.5) * 0.06);
    g.add(s);
  }
  // windpipe (with rings), gullet and torn arteries
  g.add(tube([V(0.0, 0, 0.035), V(0.006, -0.06, 0.04), V(0.0, -0.11, 0.055)], 0.011, m.cartilage));
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0025, 5, 10), m.cartilage); r.position.set(0.002, -0.02 - i * 0.022, 0.038 + i * 0.004); r.rotation.x = Math.PI / 2; g.add(r); }
  g.add(tube([V(0.0, 0, 0.012), V(-0.004, -0.05, 0.015), V(0.004, -0.08, 0.02)], 0.008, m.gut));
  for (const s of [-1, 1]) g.add(tube([V(s * 0.03, 0, 0.025), V(s * 0.035, -0.035, 0.03), V(s * 0.03, -0.06, 0.03)], 0.006, m.artery));
  g.scale.setScalar(size);
  return g;
}

// ---- Build 140: STRING CHEESE insides for the players ---------------------------------
// Survivors aren't full of organs any more: they're full of stringy, slimy, melted yellow cheese.
// Globs of it, gooey strings dangling out of torn halves, a long stretched string out of a torn-off head.
let CM = null;
export function cheeseMats() {
  if (CM) return CM;
  // melted yellow cheese: glossy, slimy, with darker orange streaks and little bubbles
  const t = canvasTex(256, (g, S) => {
    g.fillStyle = '#f7b928'; g.fillRect(0, 0, S, S);
    mottle(g, S, 60, [255, 214, 90], 0.5, 8, 34);
    mottle(g, S, 40, [214, 120, 10], 0.35, 6, 26);
    for (let i = 0; i < 220; i++) { const x = Math.random() * S; g.strokeStyle = Math.random() < 0.5 ? rgba(255, 230, 130, rnd(0.2, 0.5)) : rgba(190, 110, 0, rnd(0.15, 0.35)); g.lineWidth = rnd(0.6, 2.4); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-8, 8), S * 0.33, x + rnd(-8, 8), S * 0.66, x + rnd(-6, 6), S); g.stroke(); }
    for (let i = 0; i < 90; i++) { const x = Math.random() * S, y = Math.random() * S, r = rnd(1, 4); g.fillStyle = rgba(255, 245, 190, 0.5); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  }, 1);
  CM = {
    cheese: new THREE.MeshPhongMaterial({ map: t, bumpMap: t, bumpScale: 0.6, color: 0xffffff, specular: 0xfff0c0, shininess: 110, emissive: 0x2a1200 }),
  };
  return CM;
}
// A slimy glob of melted cheese with gooey strings drooping off it.
export function stringCheese(size = 1, peel = 3) {
  const m = cheeseMats(), g = new THREE.Group();
  const R = 0.03 * size;
  g.add(lumpy(m.cheese, R * 1.3, R, R * 1.1, 0.3));
  for (let i = 0; i < peel + 1; i++) {   // strings of goo stretching down and out
    const a = Math.random() * Math.PI * 2, out = V(Math.cos(a), 0, Math.sin(a));
    const top = out.clone().multiplyScalar(R * 0.9), len = rnd(0.05, 0.14) * size;
    const mid = top.clone().addScaledVector(out, len * 0.35).add(V(0, -len * 0.4, 0));
    const end = top.clone().addScaledVector(out, len * 0.45).add(V(0, -len, 0));
    g.add(tube([top, mid, end], R * rnd(0.12, 0.22), m.cheese));
    const drop = lumpy(m.cheese, R * 0.25, R * 0.35, R * 0.25, 0.2); drop.position.copy(end); g.add(drop);   // a drip at the end
  }
  g.userData.cheese = true;
  return g;
}
// A pulled string of cheese hanging down, splitting into thinner strings at the end.
export function cheeseDangle(length = 0.4, size = 1) {
  const m = cheeseMats(), g = new THREE.Group();
  const pts = []; let x = 0, z = 0;
  for (let i = 0; i <= 6; i++) { pts.push(V(x, -length * i / 6, z)); x += rnd(-0.015, 0.015) * size; z += rnd(-0.015, 0.015) * size; }
  g.add(tube(pts, 0.011 * size, m.cheese, null, 0.25));
  const e = pts[pts.length - 1];
  for (let k = 0; k < 3; k++) g.add(tube([e.clone().add(V(0, 0.02, 0)), e.clone().add(V(rnd(-0.02, 0.02), -0.03, rnd(-0.02, 0.02))), e.clone().add(V(rnd(-0.03, 0.03), -rnd(0.05, 0.09), rnd(-0.03, 0.03)))], 0.003 * size, m.cheese));
  return g;
}
// A tangle of peeled cheese strings bulging out of a torn lower half.
export function cheeseCoil(size = 1, loops = 3) {
  const g = new THREE.Group(), m = cheeseMats();
  for (let s = 0; s < 3; s++) {
    const pts = []; let a = Math.random() * 6;
    for (let i = 0; i <= loops * 6; i++) { a += 0.9 + Math.random() * 0.5; const r = (0.04 + Math.random() * 0.03) * size; pts.push(V(Math.cos(a) * r, (Math.random() - 0.2) * 0.05 * size, Math.sin(a) * r)); }
    g.add(tube(pts, 0.009 * size, m.cheese, null, 0.2));
  }
  for (let i = 0; i < 3; i++) { const st = stringCheese(0.8 * size, 2); st.position.set(rnd(-0.04, 0.04) * size, 0.02, rnd(-0.04, 0.04) * size); st.rotation.set(rnd(-0.5, 0.5), rnd(0, 6), rnd(-0.5, 0.5)); g.add(st); }
  return g;
}
// The inside of a torn upper half: packed with cheese globs.
export function cheeseBundle(radius = 0.16) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, r = i ? radius * 0.45 : 0;
    const st = stringCheese(1.1, i % 2 ? 2 : 1);
    st.position.set(Math.cos(a) * r, -0.02, Math.sin(a) * r); st.rotation.set(rnd(-0.15, 0.15), rnd(0, 6), rnd(-0.15, 0.15));
    g.add(st);
  }
  return g;
}
// Out of a torn-off head: one long pulled string of cheese with a blob on the end (userData.tip, like hangingSpine).
export function cheeseString(size = 1) {
  const m = cheeseMats(), g = new THREE.Group();
  const d = cheeseDangle(0.55 * size, size); g.add(d);
  const tip = new THREE.Group(); tip.position.y = -0.55 * size; g.add(tip);
  const blob = lumpy(m.cheese, 0.018, 0.024, 0.018, 0.3); tip.add(blob);
  g.userData.tip = tip;
  return g;
}
