// Build 122: the devil's red trident (level 4, THE HOLLOW). Held in the right
// hand like the chainsaw. Stab a survivor with the prongs to impale them.
// The handle runs along +Y from the grip (y = 0): a short butt below the
// hand, the long shaft above it, then three barbed prongs at the end.
import * as THREE from '../lib/three/three.module.js';

export const TRI_LEN = 1.45;      // grip to the tips of the prongs
export const TRI_PRONGS = 1.12;   // where the prongs start
let _mats = null;
function mats() {
  if (!_mats) _mats = {
    red: new THREE.MeshPhongMaterial({ color: 0xe01414, emissive: 0x600000, shininess: 70, specular: 0x884444 }),
    dark: new THREE.MeshPhongMaterial({ color: 0x5a0606, shininess: 30 }),
    blood: new THREE.MeshPhongMaterial({ color: 0x3a0002, shininess: 90, specular: 0x552222 }),
  };
  return _mats;
}
export function makeTrident() {
  const M = mats();
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 1.4, 8), M.red);
  shaft.position.y = 0.4; g.add(shaft);                      // -0.3 .. 1.1
  for (const y of [-0.05, 0.08]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8), M.dark); w.position.y = y; g.add(w); }   // grip wraps
  const butt = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 8), M.red); butt.rotation.x = Math.PI; butt.position.y = -0.33; g.add(butt);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.03), M.red); bar.position.y = TRI_PRONGS; g.add(bar);
  for (const x of [-1, 0, 1]) {
    const len = x ? 0.24 : 0.33;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, len, 6), M.red);
    p.position.set(x * 0.09, TRI_PRONGS + len / 2, 0); g.add(p);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.09, 4), M.red);
    tip.position.set(x * 0.09, TRI_PRONGS + len + 0.04, 0); g.add(tip);
    const barb = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4), M.red);   // a barb hooking back
    barb.position.set(x * 0.09 + (x || 1) * 0.022, TRI_PRONGS + len - 0.01, 0); barb.rotation.z = (x || 1) * 2.6; g.add(barb);
    const drip = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5), M.blood); drip.scale.set(0.013, 0.04, 0.013); drip.position.set(x * 0.09, TRI_PRONGS + len * 0.6, 0.006); g.add(drip);
  }
  g.userData.run = () => {};
  return g;
}
