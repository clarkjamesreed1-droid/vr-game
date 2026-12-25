// HIDE & SEEK theme: survivors can turn into a barrel, crate, chair, bin or
// plant (A/X; press again to change; B/Y to turn back). The map is full of
// real props that look exactly the same, so the monster has to work out
// which ones are people. A monster's touch knocks a disguise off.
import * as THREE from '../lib/three/three.module.js';

export const PROPS = [
  { id: 'barrel', name: 'BARREL' },
  { id: 'crate', name: 'CRATE' },
  { id: 'chair', name: 'CHAIR' },
  { id: 'bin', name: 'TRASH CAN' },
  { id: 'plant', name: 'POT PLANT' },
];
export const DECOYS = 34;            // real props sprinkled around the map
export const REVEAL_RANGE = 0.6;     // monster hand to prop centre
export const REVEAL_STUN = 1.2;      // seconds stuck after being found
export const DISGUISE_COOLDOWN = 6;  // after being found
export const STILL_SPEED = 0.6;      // m/s: slower than this and the AI loses you

// Small seeded random numbers, so every player gets the same decoys.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mats = {};
function mat(key, make) { return mats[key] || (mats[key] = make()); }
const std = (color, rough = 0.85, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

function woodTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#9a6a38'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,35,15,${0.1 + Math.random() * 0.2})`; g.fillRect(0, Math.random() * 128, 128, 1 + Math.random() * 2); }
  g.fillStyle = '#5a3a1a'; for (const y of [0, 42, 85]) g.fillRect(0, y, 128, 3);
  g.strokeStyle = '#5a3a1a'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120);
  g.beginPath(); g.moveTo(8, 8); g.lineTo(120, 120); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function build(id) {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  if (id === 'barrel') {
    const blue = mat('barrel', () => std(0x2a5a9a, 0.55, 0.3)), ring = mat('ring', () => std(0x22262a, 0.5, 0.6));
    add(new THREE.CylinderGeometry(0.29, 0.29, 0.9, 18), blue, 0, 0.45, 0);
    for (const y of [0.12, 0.45, 0.78]) add(new THREE.TorusGeometry(0.295, 0.018, 6, 20), ring, 0, y, 0).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 18), ring, 0, 0.9, 0);
  } else if (id === 'crate') {
    const wood = mat('crate', () => new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.9 }));
    add(new THREE.BoxGeometry(0.7, 0.7, 0.7), wood, 0, 0.35, 0);
  } else if (id === 'chair') {
    const seat = mat('seat', () => std(0x1c1c20, 0.7)), steel = mat('steel', () => std(0x6a6c70, 0.4, 0.7));
    add(new THREE.BoxGeometry(0.5, 0.08, 0.48), seat, 0, 0.5, 0);
    add(new THREE.BoxGeometry(0.48, 0.55, 0.07), seat, 0, 0.84, 0.21).rotation.x = -0.12;
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), steel, 0, 0.27, 0);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const leg = add(new THREE.BoxGeometry(0.3, 0.03, 0.04), steel, Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15);
      leg.rotation.y = -a;
    }
  } else if (id === 'bin') {
    const grey = mat('bin', () => std(0x5a6a5a, 0.6, 0.4)), lid = mat('lid', () => std(0x3a4a3a, 0.6, 0.4));
    add(new THREE.CylinderGeometry(0.26, 0.21, 0.8, 16), grey, 0, 0.4, 0);
    add(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 16), lid, 0, 0.83, 0);
    add(new THREE.BoxGeometry(0.14, 0.04, 0.04), lid, 0, 0.88, 0);
  } else {
    const pot = mat('pot', () => std(0xa0522d, 0.9)), leaf = mat('leaf', () => std(0x2f7a2a, 0.8)), soil = mat('soil', () => std(0x2a1a0e, 1));
    add(new THREE.CylinderGeometry(0.22, 0.16, 0.4, 14), pot, 0, 0.2, 0);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 14), soil, 0, 0.39, 0);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4, h = 0.5 + (k % 3) * 0.15;
      const l = add(new THREE.ConeGeometry(0.07, h, 5), leaf, Math.cos(a) * 0.06, 0.4 + h / 2, Math.sin(a) * 0.06);
      l.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
    }
  }
  return g;
}

// A prop that can stand in for a player model (same calls as the others).
export function makeProp(index) {
  const p = PROPS[((index % PROPS.length) + PROPS.length) % PROPS.length];
  const root = build(p.id);
  let wobble = 0;
  const height = new THREE.Box3().setFromObject(root).max.y;
  return {
    root, isProp: true, propId: p.id, size: 1, radius: 0.35, height,
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
    // pos: floor point; fwd: facing.
    update(dt, pos, fwd) {
      root.position.copy(pos);
      if (fwd) root.rotation.y = Math.atan2(fwd.x, fwd.z);
      if (wobble > 0) { wobble = Math.max(0, wobble - dt); root.rotation.z = Math.sin(wobble * 30) * wobble * 0.3; } else root.rotation.z = 0;
    },
    bump() { wobble = 0.6; },
    reach() {}, fist() {},
    center(out = new THREE.Vector3()) { return out.copy(root.position).setY(root.position.y + 0.45); },
  };
}

// Real props on random floor cells (ground floor, not stairs), the same for
// everyone with the same seed.
export function placeDecoys(scene, grid, seed, count = DECOYS) {
  const rnd = seeded(seed);
  const props = [];
  const used = new Set();
  const c = new THREE.Vector3();
  for (let tries = 0; tries < count * 40 && props.length < count; tries++) {
    const x = Math.floor(rnd() * grid.w), y = Math.floor(rnd() * grid.h);
    const key = x + ',' + y;
    if (used.has(key) || !grid.walkable(x, y) || grid.stairOf(x, y)) continue;
    used.add(key);
    const kind = Math.floor(rnd() * PROPS.length), yaw = rnd() * Math.PI * 2;
    const ox = (rnd() - 0.5) * grid.cs * 0.5, oz = (rnd() - 0.5) * grid.cs * 0.5;
    grid.center(x, y, undefined, c);
    const p = makeProp(kind);
    p.update(0, new THREE.Vector3(c.x + ox, c.y, c.z + oz), new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)));
    p.addTo(scene);
    props.push(p);
  }
  return {
    props,
    remove() { for (const p of props) p.removeFrom(scene); props.length = 0; },
    update(dt) { for (const p of props) p.update(dt, p.root.position, null); },
    // A hand bumped a real prop: it wobbles. Returns the prop or null.
    bumpAt(pt, range = 0.5) {
      const tmp = new THREE.Vector3();
      for (const p of props) if (p.center(tmp).distanceTo(pt) < range) { p.bump(); return p; }
      return null;
    },
  };
}
