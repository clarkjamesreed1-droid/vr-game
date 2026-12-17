// HUSH: wet, bloody insides for when the monster tears a survivor apart:
// intestines, heart, liver, stomach, kidneys, lungs, ribs and spine.
// Glossy (Phong) materials so they look wet. Everything is cheap low-poly.
import * as THREE from '../lib/three/three.module.js';

let M = null;
export function organMats() {
  if (M) return M;
  const wet = (color, emissive = 0x000000, shininess = 70) =>
    new THREE.MeshPhongMaterial({ color, emissive, specular: 0x664444, shininess });
  M = {
    blood: wet(0x8c0000, 0x1a0000, 90),        // fresh blood (droplets)
    pool: wet(0x5a0000, 0x0c0000, 110),        // pooled blood on the floor
    flesh: wet(0x9a1c1c, 0x200000),            // raw meat at the tear
    gut: wet(0xc8707a, 0x1a0505, 60),          // intestines (pink)
    heart: wet(0x7a0e12, 0x180000),
    liver: wet(0x4a0c0c, 0x0c0000, 90),
    stomach: wet(0xb0606a, 0x140404),
    kidney: wet(0x6a1a1a, 0x100000),
    lung: wet(0xc8848c, 0x180808, 40),
    bone: new THREE.MeshPhongMaterial({ color: 0xe8dcc4, specular: 0x333333, shininess: 30 }),
  };
  return M;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A squishy tube along points (intestines, windpipe, spinal cord).
export function tube(points, radius, mat, segs = null) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segs || points.length * 6, radius, 7, false), mat);
}

// A loose coil of intestines (random wiggly loops), centred on the origin.
export function gutCoil(size = 1, loops = 3) {
  const pts = [];
  let a = Math.random() * 6;
  for (let i = 0; i <= loops * 6; i++) {
    a += 0.9 + Math.random() * 0.5;
    const r = (0.05 + Math.random() * 0.03) * size;
    pts.push(V(Math.cos(a) * r, (Math.random() - 0.5) * 0.04 * size, Math.sin(a) * r));
  }
  const g = new THREE.Group();
  g.add(tube(pts, 0.017 * size, organMats().gut));
  return g;
}

// Intestines hanging down from a point (dangle length in metres).
export function gutDangle(length = 0.4, size = 1) {
  const pts = [V(0, 0, 0)];
  let x = 0, z = 0;
  for (let y = 0.05; y <= length; y += 0.05) {
    x += (Math.random() - 0.5) * 0.06; z += (Math.random() - 0.5) * 0.06;
    pts.push(V(x * size, -y * size, z * size));
  }
  // loop back up a little at the bottom
  pts.push(V((x + 0.05) * size, -(length - 0.04) * size, (z + 0.02) * size));
  return tube(pts, 0.018 * size, organMats().gut);
}

function blob(mat, sx, sy, sz, detail = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail), mat);
  m.scale.set(sx, sy, sz);
  return m;
}

// Loose organs that spill out and tumble.
export function makeOrgan(kind, size = 1) {
  const m = organMats();
  const g = new THREE.Group();
  if (kind === 'heart') {
    const h = blob(m.heart, 0.05, 0.06, 0.045); h.rotation.z = 0.4; g.add(h);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.05, 7), m.heart); tip.position.set(0.02, -0.06, 0); tip.rotation.z = 0.4 + Math.PI; g.add(tip);
    for (const [x, r] of [[-0.012, 0.012], [0.014, 0.01]]) { // vessels
      const v = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 6), m.flesh); v.position.set(x, 0.06, 0); g.add(v);
    }
  } else if (kind === 'liver') {
    g.add(blob(m.liver, 0.09, 0.035, 0.06));
    const lobe = blob(m.liver, 0.05, 0.03, 0.045); lobe.position.set(0.07, -0.005, 0.01); g.add(lobe);
  } else if (kind === 'stomach') {
    const s = blob(m.stomach, 0.07, 0.05, 0.045); s.rotation.z = -0.5; g.add(s);
    g.add(tube([V(-0.05, 0.03, 0), V(-0.08, 0.07, 0.01), V(-0.06, 0.1, 0)], 0.014, m.gut));
  } else if (kind === 'kidney') {
    const k = blob(m.kidney, 0.035, 0.05, 0.025); g.add(k);
    const dent = blob(m.flesh, 0.012, 0.02, 0.02); dent.position.set(0.03, 0, 0); g.add(dent);
  } else if (kind === 'lung') {
    const l = blob(m.lung, 0.06, 0.1, 0.045); l.position.y = -0.02; g.add(l);
    g.add(tube([V(0, 0.07, 0), V(0.01, 0.11, 0), V(0.03, 0.13, 0)], 0.012, m.bone));
  } else if (kind === 'meat') {
    g.add(blob(m.flesh, 0.03 + Math.random() * 0.03, 0.02 + Math.random() * 0.02, 0.03 + Math.random() * 0.02, 0));
  } else { // 'guts'
    g.add(gutCoil(1.1, 2 + Math.floor(Math.random() * 2)));
  }
  g.scale.setScalar(size);
  return g;
}

// Ribs + spine showing at the torn waist of the upper half (looking down into it).
export function ribsAndSpine(radius = 0.2) {
  const m = organMats();
  const g = new THREE.Group();
  // raw meat filling the cut
  const meat = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.92, 16), m.flesh);
  meat.rotation.x = Math.PI / 2;
  g.add(meat);
  // broken rib ends poking down around the edge
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.85 + (i / 8) * Math.PI * 1.7;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.07 + Math.random() * 0.05, 5), m.bone);
    rib.position.set(Math.sin(a) * radius * 0.8, -0.03, Math.cos(a) * radius * 0.8);
    rib.rotation.set(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4);
    g.add(rib);
  }
  // spine stub sticking out at the back
  for (let k = 0; k < 3; k++) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.025, 7), m.bone);
    v.position.set(0, -0.02 - k * 0.035, -radius * 0.6);
    g.add(v);
  }
  return g;
}

// A spine hanging under a torn-off head (with the spinal cord).
export function hangingSpine(n = 6, size = 1) {
  const m = organMats();
  const g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.024, 7), m.bone);
    v.position.set(Math.sin(k * 0.7) * 0.01, -k * 0.034, 0);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 7), m.flesh);
    disc.position.copy(v.position).add(V(0, -0.017, 0));
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.03), m.bone);
    fin.position.copy(v.position).add(V(0, 0, -0.025));
    g.add(v, disc, fin);
  }
  // bloody flesh shreds around the top
  for (let i = 0; i < 4; i++) {
    const s = blob(m.flesh, 0.025, 0.04, 0.02, 0);
    s.position.set((Math.random() - 0.5) * 0.06, -0.02, (Math.random() - 0.5) * 0.06);
    g.add(s);
  }
  g.add(tube([V(0.02, 0, 0.02), V(0.03, -0.06, 0.03), V(0.025, -0.11, 0.05)], 0.012, m.gut)); // windpipe
  g.scale.setScalar(size);
  return g;
}
