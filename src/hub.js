// HUSH: main hub, an abandoned factory. Players spawn here and walk through
// a doorway portal to enter a game mode's lobby. Built at x = -200 m in the
// same scene. Each portal: { id, label, x } along the back wall.
import * as THREE from '../lib/three/three.module.js';

export const HUB_ORIGIN = new THREE.Vector3(-200, 0, 0);
const W = 9;      // half width (18 m)
const D = 7;      // half depth (14 m)
const HGT = 6;    // tall industrial ceiling
const T = 0.4;

function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  return t;
}

const speckle = (g, w, h, n, colors) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    g.globalAlpha = 0.1 + Math.random() * 0.25;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 4);
  }
  g.globalAlpha = 1;
};

// Grimy concrete floor with cracks and oil stains.
const concrete = () => tex(256, 256, (g, w, h) => {
  g.fillStyle = '#5a5852'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 1500, ['#3d3b36', '#6e6b62', '#2a2824']);
  g.strokeStyle = 'rgba(20,18,15,0.6)'; g.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    let x = Math.random() * w, y = Math.random() * h;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const gr = g.createRadialGradient(0, 0, 2, 0, 0, 35);
    gr.addColorStop(0, 'rgba(10,10,8,0.5)'); gr.addColorStop(1, 'rgba(10,10,8,0)');
    g.save(); g.translate(Math.random() * w, Math.random() * h); g.fillStyle = gr; g.fillRect(-35, -35, 70, 70); g.restore();
  }
}, [6, 5]);

// Rusty corrugated metal walls.
const corrugated = () => tex(256, 256, (g, w, h) => {
  for (let x = 0; x < w; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, '#4a4f50'); grd.addColorStop(0.5, '#6b7070'); grd.addColorStop(1, '#3e4243');
    g.fillStyle = grd; g.fillRect(x, 0, 16, h);
  }
  for (let i = 0; i < 25; i++) { // rust streaks
    const x = Math.random() * w, y = Math.random() * h * 0.6;
    const grd = g.createLinearGradient(0, y, 0, y + 120);
    grd.addColorStop(0, 'rgba(120,55,20,0.6)'); grd.addColorStop(1, 'rgba(120,55,20,0)');
    g.fillStyle = grd; g.fillRect(x, y, 4 + Math.random() * 10, 120);
  }
  speckle(g, w, h, 600, ['#6a3a18', '#2a2a28']);
}, [6, 2]);

const rustMetal = (color) => new THREE.MeshLambertMaterial({ color });

export function buildHub(scene, portalDefs) {
  const O = HUB_ORIGIN;
  const colliders = [];
  const group = new THREE.Group();
  group.position.copy(O);
  scene.add(group);

  const box = (x0, y0, z0, x1, y1, z1, mat, solid = true) => {
    if (solid) colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });
    if (!mat) return null;
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
    return m;
  };

  const wallMat = new THREE.MeshLambertMaterial({ map: corrugated() });
  const steel = rustMetal(0x3a3c3d);
  const rust = rustMetal(0x6b3a1c);
  const yellow = rustMetal(0x9a8020);

  // Shell.
  box(-W, -1, -D, W, 0, D, new THREE.MeshLambertMaterial({ map: concrete() }));
  box(-W, HGT, -D, W, HGT + 0.3, D, rustMetal(0x1c1d1e));
  box(-W - T, 0, -D - T, W + T, HGT, -D, wallMat); // back wall (portals)
  box(-W - T, 0, D, W + T, HGT, D + T, wallMat);
  box(-W - T, 0, -D, -W, HGT, D, wallMat);
  box(W, 0, -D, W + T, HGT, D, wallMat);

  // Steel columns + roof trusses.
  for (const x of [-4.5, 4.5]) for (const z of [-3.5, 3.5]) box(x - 0.2, 0, z - 0.2, x + 0.2, HGT, z + 0.2, steel);
  for (const z of [-3.5, 3.5]) box(-W, HGT - 0.5, z - 0.15, W, HGT - 0.2, z + 0.15, steel, false);

  // Old machinery to climb on.
  box(-8.5, 0, 2, -5.5, 1.4, 5.5, steel);          // big press base
  box(-8, 1.4, 2.5, -6, 3.2, 4.5, rust);           // press body
  box(5, 0, 3, 8.5, 0.9, 4.2, yellow);             // conveyor
  for (let x = 5.3; x < 8.5; x += 0.5) box(x, 0.9, 3.05, x + 0.08, 0.95, 4.15, steel, false); // rollers
  box(6.5, 0, 5.2, 8.5, 1.8, 6.8, rust);           // crates stack
  box(7, 1.8, 5.5, 8.2, 2.8, 6.5, rust);
  box(-2.5, 0, 4.5, -1.3, 1.2, 5.7, rustMetal(0x2a4a2a)); // barrels (boxy)
  box(-1.1, 0, 4.7, -0.1, 1.2, 5.7, rustMetal(0x4a2a1a));

  // Pipes along the walls (decor).
  const pipeMat = rustMetal(0x5a4a3a);
  for (const [y, z] of [[4.2, -D + 0.25], [4.6, -D + 0.25], [3.5, D - 0.25]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2 * W, 10), pipeMat);
    p.rotation.z = Math.PI / 2;
    p.position.set(0, y, z);
    group.add(p);
  }

  // Hanging industrial lamps (glowing, no real light = cheap).
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd890 });
  const lamps = [];
  for (const x of [-6, 0, 6]) for (const z of [-2, 2]) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 12, 1, true), steel);
    shade.position.set(x, HGT - 1.6, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lampMat);
    bulb.position.set(x, HGT - 1.75, z);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.45), steel);
    cord.position.set(x, HGT - 0.73, z);
    group.add(shade, bulb, cord);
    lamps.push(bulb);
  }

  // Portals in the back wall: a doorway with a glowing doorframe + sign.
  const portals = portalDefs.map((def) => {
    const x = def.x;
    box(x - 1.3, 0, -D, x - 1.0, 3.0, -D + 0.3, yellow, false);
    box(x + 1.0, 0, -D, x + 1.3, 3.0, -D + 0.3, yellow, false);
    box(x - 1.3, 3.0, -D, x + 1.3, 3.3, -D + 0.3, yellow, false);
    const glowMat = new THREE.MeshBasicMaterial({ color: def.color ?? 0xb01010, transparent: true, opacity: 0.85 });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), glowMat);
    glow.position.set(x, 1.5, -D + 0.02);
    group.add(glow);
    const sign = tex(512, 160, (g, w, h) => {
      g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#9a8020'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#f0e0b0'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let s = 70; do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (g.measureText(def.label).width > w - 40);
      g.fillText(def.label, w / 2, h / 2);
    });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshBasicMaterial({ map: sign }));
    signMesh.position.set(x, 3.8, -D + 0.05);
    group.add(signMesh);
    return { ...def, glowMat, world: new THREE.Vector3(O.x + x, 0, O.z - D) };
  });

  // Hub title on the opposite wall.
  const title = tex(1024, 256, (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c03020'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 180px sans-serif'; g.fillText('H U S H', w / 2, h / 2);
  });
  const titleMesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: title, transparent: true }));
  titleMesh.position.set(0, 3.8, D - 0.05);
  titleMesh.rotation.y = Math.PI;
  group.add(titleMesh);

  let flickerUntil = 0, next = 3;
  return {
    colliders,
    spawn: new THREE.Vector3(O.x, 0, O.z + 2),
    portals,
    tick(t) {
      for (const p of portals) p.glowMat.opacity = 0.6 + 0.25 * Math.sin(t * 2 + p.x);
      if (t > next) { flickerUntil = t + 0.8; next = t + 3 + Math.random() * 6; }
      lampMat.color.setHex(t < flickerUntil && Math.random() > 0.5 ? 0x504030 : 0xffd890);
    },
    // Which portal (if any) is the player's head inside?
    portalAt(headWorld) {
      for (const p of portals) {
        if (Math.abs(headWorld.x - p.world.x) < 1.0 && headWorld.z < p.world.z + 0.6) return p;
      }
      return null;
    },
  };
}
