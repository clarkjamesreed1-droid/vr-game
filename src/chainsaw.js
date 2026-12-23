// HUSH (build 104): the monster's CHAINSAW. An original chunky saw: orange
// body, a top handle, a long bar with a chain that runs when it revs.
// The bar points along +y (like the clown's knife), so a hand holds it with
// rotateX(-PI/2) and the bar sticks straight out of the fist.
import * as THREE from '../lib/three/three.module.js';

export const SAW_LEN = 0.78;   // from the hand to the tip of the bar

function chainTex() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 16, 128);
  for (let y = 0; y < 128; y += 8) { g.fillStyle = '#8a8a8a'; g.fillRect(2, y, 12, 4); g.fillStyle = '#c8c8c8'; g.fillRect(10, y, 5, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 4);
  return t;
}

export function makeChainsaw() {
  const g = new THREE.Group();
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const orange = L({ color: 0xd86a10 }), black = L({ color: 0x1a1a1c }), steel = L({ color: 0x9aa0a6, emissive: 0x202428 }), blood = L({ color: 0x5a0000 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  // The engine block behind the fist, the grip in the fist, a top handle.
  box(0.11, 0.2, 0.17, orange, 0, -0.12, 0.02);
  box(0.115, 0.06, 0.12, black, 0, -0.24, 0.02);              // the back with the pull cord
  box(0.03, 0.12, 0.035, black, 0, -0.01, 0.0);              // the grip
  box(0.025, 0.025, 0.16, black, 0, 0.0, 0.11);              // top handle (a loop over the body)
  box(0.025, 0.12, 0.025, black, 0, -0.06, 0.18);
  box(0.06, 0.03, 0.05, orange, 0, 0.03, -0.03);             // where the bar comes out
  // The bar and its chain.
  const bar = box(0.018, SAW_LEN - 0.05, 0.075, steel, 0, 0.05 + (SAW_LEN - 0.05) / 2, -0.03);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0375, 0.018, 14), steel); tip.rotation.z = Math.PI / 2; tip.position.set(0, SAW_LEN, -0.03); g.add(tip);
  const tex = chainTex(), chainMat = new THREE.MeshLambertMaterial({ map: tex });
  for (const z of [0.012, -0.072]) box(0.024, SAW_LEN - 0.05, 0.014, chainMat, 0, 0.05 + (SAW_LEN - 0.05) / 2, z);
  box(0.02, 0.14, 0.05, blood, 0.002, SAW_LEN * 0.7, -0.03);  // old blood on the bar
  box(0.02, 0.06, 0.03, blood, -0.002, SAW_LEN * 0.45, -0.02);
  g.userData.bar = bar;
  // run(dt, speed 0..1): the chain moves and the saw shakes.
  g.userData.run = (dt, speed) => { tex.offset.y -= dt * (1.5 + speed * 9); g.userData.shake = speed; };
  return g;
}
