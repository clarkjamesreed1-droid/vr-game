// HUSH Hotel: the props a hider can become, and the real ones (decoys) that
// look exactly the same. Each works like a player model: update / addTo /
// removeFrom (plus center(), radius and height for shooting).
import * as THREE from '../../lib/three/three.module.js';
import { seeded } from '../disguise.js';

export const HOTEL_PROPS = [
  { id: 'lamp', name: 'FLOOR LAMP', radius: 0.3 },
  { id: 'armchair', name: 'ARMCHAIR', radius: 0.5 },
  { id: 'palm', name: 'POTTED PALM', radius: 0.4 },
  { id: 'suitcase', name: 'SUITCASE', radius: 0.4 },
  { id: 'vase', name: 'BIG VASE', radius: 0.35 },
  { id: 'ball', name: 'BEACH BALL', radius: 0.35 },
  { id: 'cart', name: 'LUGGAGE CART', radius: 0.6 },
];
export const HOTEL_DECOYS = 64;

const mats = {};
const mat = (k, make) => mats[k] || (mats[k] = make());
const std = (color, rough = 0.7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const cols = ['#ff4a4a', '#ffffff', '#3a8aff', '#ffffff', '#ffd23a', '#ffffff'];
  cols.forEach((col, i) => { g.fillStyle = col; g.fillRect((i * 256) / 6, 0, 256 / 6 + 1, 128); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function build(id) {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const gold = mat('gold', () => std(0xd8b048, 0.35, 0.6));
  if (id === 'lamp') {
    add(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 16), gold, 0, 0.02, 0);
    add(new THREE.CylinderGeometry(0.02, 0.02, 1.45, 8), gold, 0, 0.74, 0);
    add(new THREE.CylinderGeometry(0.17, 0.27, 0.34, 18, 1, true), mat('shade', () => new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd890, emissiveIntensity: 0.5, side: THREE.DoubleSide })), 0, 1.5, 0);
  } else if (id === 'armchair') {
    const fab = mat('chair', () => std(0xd06a4a, 0.9)), leg = mat('leg', () => std(0x5a3a22));
    add(new THREE.BoxGeometry(0.85, 0.3, 0.8), fab, 0, 0.35, 0);
    add(new THREE.BoxGeometry(0.85, 0.6, 0.18), fab, 0, 0.75, -0.33);
    add(new THREE.BoxGeometry(0.16, 0.25, 0.8), fab, -0.36, 0.62, 0);
    add(new THREE.BoxGeometry(0.16, 0.25, 0.8), fab, 0.36, 0.62, 0);
    for (const [x, z] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) add(new THREE.CylinderGeometry(0.03, 0.025, 0.2, 6), leg, x, 0.1, z);
  } else if (id === 'palm') {
    const pot = mat('pot', () => std(0xf2f2ee, 0.5)), leaf = mat('leaf', () => new THREE.MeshStandardMaterial({ color: 0x3aa04a, roughness: 0.8, side: THREE.DoubleSide }));
    add(new THREE.CylinderGeometry(0.25, 0.19, 0.45, 16), pot, 0, 0.22, 0);
    add(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 6), mat('stem', () => std(0x8a6a3a)), 0, 0.8, 0);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const l = add(new THREE.PlaneGeometry(0.75, 0.2), leaf, Math.cos(a) * 0.3, 1.15, Math.sin(a) * 0.3);
      l.rotation.set(-Math.PI / 2 + 0.5, -a, 0);
    }
  } else if (id === 'suitcase') {
    const shell = mat('case', () => std(0x2a9ad8, 0.4, 0.1));
    add(new THREE.BoxGeometry(0.5, 0.72, 0.28), shell, 0, 0.42, 0);
    add(new THREE.BoxGeometry(0.52, 0.04, 0.3), mat('rim', () => std(0x1a5a80)), 0, 0.42, 0);
    add(new THREE.BoxGeometry(0.03, 0.3, 0.03), gold, -0.12, 0.93, 0);
    add(new THREE.BoxGeometry(0.03, 0.3, 0.03), gold, 0.12, 0.93, 0);
    add(new THREE.BoxGeometry(0.27, 0.03, 0.03), gold, 0, 1.08, 0);
    for (const x of [-0.2, 0.2]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), mat('wheel', () => std(0x222222)), x, 0.03, 0.1).rotation.z = Math.PI / 2;
  } else if (id === 'vase') {
    const pts = [[0.12, 0], [0.26, 0.15], [0.3, 0.4], [0.22, 0.7], [0.12, 0.85], [0.16, 0.95]].map(([r, y]) => new THREE.Vector2(r, y));
    add(new THREE.LatheGeometry(pts, 18), mat('vase', () => std(0x2b5fbf, 0.3, 0.1)), 0, 0, 0);
    add(new THREE.TorusGeometry(0.27, 0.025, 6, 20).rotateX(Math.PI / 2), gold, 0, 0.42, 0);
  } else if (id === 'ball') {
    add(new THREE.SphereGeometry(0.33, 20, 14), mat('ball', () => new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.4 })), 0, 0.33, 0);
  } else {
    const red = mat('carpet', () => std(0xb02a2a, 0.9));
    add(new THREE.BoxGeometry(1.0, 0.06, 0.55), red, 0, 0.18, 0);
    for (const x of [-0.45, 0.45]) {
      add(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), gold, x, 0.9, 0);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mat('wheel', () => std(0x222222)), x, 0.05, 0.22).rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mat('wheel', () => std(0x222222)), x, 0.05, -0.22).rotation.z = Math.PI / 2;
    }
    add(new THREE.TorusGeometry(0.45, 0.02, 6, 20, Math.PI), gold, 0, 1.6, 0);
    add(new THREE.BoxGeometry(0.45, 0.35, 0.3), mat('bag', () => std(0x8a5a2a)), -0.15, 0.4, 0);
  }
  return g;
}

export function makeHotelProp(index) {
  const n = HOTEL_PROPS.length;
  const p = HOTEL_PROPS[((index % n) + n) % n];
  const root = build(p.id);
  const height = new THREE.Box3().setFromObject(root).max.y;
  let hop = 0, spin = 0;
  return {
    root, isProp: true, propId: p.id, name: p.name, size: 1, radius: p.radius, height,
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
    update(dt, pos, fwd) {
      root.position.copy(pos);
      if (fwd) root.rotation.y = Math.atan2(fwd.x, fwd.z);
      if (hop > 0) { hop = Math.max(0, hop - dt); root.position.y += Math.sin((1 - hop / 0.5) * Math.PI) * 0.35; root.rotation.y += spin * dt; }
    },
    hop() { hop = 0.5; spin = (Math.random() - 0.5) * 12; },
    reach() {}, fist() {},
    center(out = new THREE.Vector3()) { return out.copy(root.position).setY(root.position.y + height * 0.5); },
  };
}

// Real props spread over the hotel's floor (the same for everyone with the seed).
export function placeHotelDecoys(scene, cells, grid, seed, count = HOTEL_DECOYS) {
  const rnd = seeded(seed);
  const pool = cells.slice();
  const props = [];
  const c = new THREE.Vector3();
  while (props.length < count && pool.length) {
    const [x, y] = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    const kind = Math.floor(rnd() * HOTEL_PROPS.length), yaw = rnd() * Math.PI * 2;
    grid.center(x, y, 0, c);
    const p = makeHotelProp(kind);
    p.update(0, new THREE.Vector3(c.x + (rnd() - 0.5) * 0.8, 0, c.z + (rnd() - 0.5) * 0.8), new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)));
    p.addTo(scene);
    p.home = p.root.position.clone();
    props.push(p);
  }
  return {
    props,
    remove() { for (const p of props) p.removeFrom(scene); props.length = 0; },
    update(dt) { for (const p of props) p.update(dt, p.home, null); },
  };
}
