// HUSH: Valentine's Day decorations (build 162, the player's idea): used in the new spawn
// lobby and the Be The Monster lobby. Hearts, heart balloons, roses, string lights,
// potted plants, couches, rugs and signs. Everything is built in the given group's
// local metres; solid things push { min, max } world boxes (origin O) into colliders.
import * as THREE from '../lib/three/three.module.js';

export const PINK = 0xf4a6c6, HOT = 0xe8407a, RED = 0xd01838, ROSE = 0xb0102c, CREAM = 0xfff0f4, LILAC = 0xc8a0e8;

export function heartShape(s = 1) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.9 * s);
  sh.bezierCurveTo(-0.15 * s, -0.55 * s, -1.0 * s, -0.35 * s, -1.0 * s, 0.2 * s);
  sh.bezierCurveTo(-1.0 * s, 0.75 * s, -0.35 * s, 0.95 * s, 0, 0.5 * s);
  sh.bezierCurveTo(0.35 * s, 0.95 * s, 1.0 * s, 0.75 * s, 1.0 * s, 0.2 * s);
  sh.bezierCurveTo(1.0 * s, -0.35 * s, 0.15 * s, -0.55 * s, 0, -0.9 * s);
  return sh;
}
const heartGeos = new Map();
export function heartGeo(s = 1, depth = 0.2) {
  const k = s + ':' + depth;
  if (!heartGeos.has(k)) { const g = new THREE.ExtrudeGeometry(heartShape(s), { depth, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: s * 0.08, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -depth / 2); heartGeos.set(k, g); }
  return heartGeos.get(k);
}
const mats = new Map();
export const lam = (c, emissive = 0) => { const k = c + ':' + emissive; if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color: c, emissive })); return mats.get(k); };
export const glow = (c) => { const k = 'g' + c; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: c })); return mats.get(k); };

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat);
  return t;
}
const drawHeart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + 0.9 * s); g.bezierCurveTo(x - 0.15 * s, y + 0.55 * s, x - s, y + 0.35 * s, x - s, y - 0.2 * s); g.bezierCurveTo(x - s, y - 0.75 * s, x - 0.35 * s, y - 0.95 * s, x, y - 0.5 * s); g.bezierCurveTo(x + 0.35 * s, y - 0.95 * s, x + s, y - 0.75 * s, x + s, y - 0.2 * s); g.bezierCurveTo(x + s, y + 0.35 * s, x + 0.15 * s, y + 0.55 * s, x, y + 0.9 * s); g.fill(); };
export { drawHeart };

// Build 162: the walls are just one plain colour: red (the player asked: no pattern).
export const WALL_RED = '#c41a34';
export const wallpaper = (repeat = [6, 1]) => canvasTex(16, 16, (g, w, h) => { g.fillStyle = WALL_RED; g.fillRect(0, 0, w, h); }, repeat);
// Cream and pink checked floor tiles.
export const tiles = (repeat) => canvasTex(128, 128, (g, w, h) => {
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#f6d6e2' : '#fff6f8'; g.fillRect(i * 64, j * 64, 64, 64); }
  g.strokeStyle = 'rgba(200,140,170,0.5)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64); g.strokeRect(64, 0, 64, 64); g.strokeRect(0, 64, 64, 64);
  g.fillStyle = '#f2a0c0'; drawHeart(g, 96, 30, 9); drawHeart(g, 32, 94, 9);
}, repeat);

export function signTex(text, { bg = '#ffffff', fg = '#d01838', border = '#e8407a', w = 512, h = 160, hearts = true } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
    if (hearts) { g.fillStyle = border || fg; drawHeart(g, 34, h / 2, 14); drawHeart(g, w - 34, h / 2, 14); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n');
    let s = 90; do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (Math.max(...lines.map((l) => g.measureText(l).width)) > w - (hearts ? 110 : 40) || s * lines.length > h * 0.8);
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * s * 1.1));
  });
}

// Builder bound to one group: every helper returns its object.
export function decorator(group, O, colliders) {
  const solid = (x0, y0, z0, x1, y1, z1) => colliders?.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });
  const mesh = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true, parent = group) => { if (isSolid) solid(x0, y0, z0, x1, y1, z1); return mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, parent); };
  const balloons = [];
  const D = {
    solid, mesh, box, balloons,
    heart(x, y, z, s = 0.5, color = RED, ry = 0, emissive = 0) { const m = mesh(heartGeo(s, s * 0.4), lam(color, emissive), x, y, z); m.rotation.y = ry; return m; },
    sign(text, w, h, x, y, z, ry = 0, opts) { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(text, { w: 1024, h: Math.round(1024 * h / w), ...opts }) }), x, y, z); m.rotation.y = ry; return m; },
    // A heart balloon on a string, bobbing (tick() moves them).
    balloon(x, y, z, color = RED, s = 0.32) {
      const g = new THREE.Group(); g.position.set(x, y, z); group.add(g);
      const b = mesh(heartGeo(s, s * 0.9), new THREE.MeshPhongMaterial({ color, shininess: 80, specular: 0x664455 }), 0, 0, 0, g);
      mesh(new THREE.ConeGeometry(0.03, 0.05, 6), lam(color), 0, -0.9 * s - 0.02, 0, g).rotation.x = Math.PI;
      const len = y - 0.9 * s - 0.05 - 0.9;
      mesh(new THREE.CylinderGeometry(0.004, 0.004, len, 3), lam(0xffffff), 0, -0.9 * s - 0.05 - len / 2, 0, g);
      balloons.push({ g, b, y, ph: Math.random() * 7 });
      return g;
    },
    // A rose bush in a pot.
    roses(x, z, r = 0.45, y = 0) {
      mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.6, 0.5, 12), lam(0xffffff), x, y + 0.25, z);
      solid(x - r * 0.75, y, z - r * 0.75, x + r * 0.75, y + 0.5, z + r * 0.75);
      mesh(new THREE.SphereGeometry(r, 12, 9), lam(0x2e7a3a), x, y + 0.5 + r * 0.7, z).scale.y = 0.85;
      for (let i = 0; i < 9; i++) { const a = i * 2.4, e = 0.3 + (i % 3) * 0.35; mesh(new THREE.SphereGeometry(r * 0.2, 8, 6), lam(i % 4 ? RED : HOT), x + Math.cos(a) * Math.cos(e) * r, y + 0.5 + r * 0.7 + Math.sin(e) * r * 0.85, z + Math.sin(a) * Math.cos(e) * r); }
    },
    // A tall leafy potted plant (casual).
    plant(x, z, h = 1.6, y = 0) {
      mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 12), lam(0xd87a9a), x, y + 0.275, z);
      solid(x - 0.32, y, z - 0.32, x + 0.32, y + 0.55, z + 0.32);
      mesh(new THREE.CylinderGeometry(0.03, 0.04, h * 0.6, 5), lam(0x5a4028), x, y + 0.55 + h * 0.3, z);
      for (let i = 0; i < 7; i++) { const a = i * 0.9, l = mesh(new THREE.SphereGeometry(0.28, 8, 6), lam(i % 2 ? 0x3a8a44 : 0x2c7036), x + Math.cos(a) * 0.22, y + 0.55 + h * (0.45 + (i % 3) * 0.17), z + Math.sin(a) * 0.22); l.scale.set(1, 0.55, 1.6); l.rotation.y = a; }
    },
    // A soft couch, seat height 0.45, facing +z turned ry (0, PI/2, PI, -PI/2).
    couch(x, z, ry = 0, color = HOT, w = 2.2) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; group.add(g);
      const c = lam(color), c2 = lam(new THREE.Color(color).multiplyScalar(0.8).getHex());
      mesh(new THREE.BoxGeometry(w, 0.45, 0.9), c, 0, 0.225, 0, g);
      mesh(new THREE.BoxGeometry(w, 0.6, 0.25), c2, 0, 0.75, -0.33, g);
      for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.22, 0.62, 0.9), c2, sx * (w / 2 - 0.11), 0.31, 0, g);
      for (const sx of [-0.5, 0.5]) { const p = mesh(heartGeo(0.16, 0.1), lam(CREAM), sx * w * 0.5, 0.72, -0.15, g); p.rotation.x = -0.2; }
      const hw = ry % Math.PI === 0 ? w / 2 : 0.45, hd = ry % Math.PI === 0 ? 0.45 : w / 2;
      solid(x - hw, 0, z - hd, x + hw, 0.45, z + hd);
      return g;
    },
    // A round table with a vase of roses.
    table(x, z) {
      mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 20), lam(0xffffff), x, 0.72, z);
      mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.7, 8), lam(0xd0a0b0), x, 0.36, z);
      solid(x - 0.5, 0, z - 0.5, x + 0.5, 0.75, z + 0.5);
      mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.22, 10), new THREE.MeshPhongMaterial({ color: 0xe0f0ff, transparent: true, opacity: 0.6 }), x, 0.86, z);
      for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.045, 8, 6), lam(RED), x + Math.cos(i * 2.1) * 0.04, 1.02 + i * 0.02, z + Math.sin(i * 2.1) * 0.04);
    },
    // A heart-shaped rug, flat on the floor.
    rug(x, z, s = 2, color = HOT, rot = 0) { const m = mesh(new THREE.ShapeGeometry(heartShape(s), 16), lam(color), x, 0.012, z); m.rotation.set(-Math.PI / 2, 0, rot + Math.PI); return m; },
    // Fairy lights hanging in a sag between two points.
    lights(a, b, n = 16, sag = 0.6) {
      const cols = [0xff5a8a, 0xfff0a0, 0xff2050, 0xffffff];
      const pts = []; for (let i = 0; i <= n; i++) { const k = i / n, p = a.clone().lerp(b, k); p.y -= Math.sin(k * Math.PI) * sag; pts.push(p); }
      const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.008, 3), lam(0x2a4a2a)); group.add(wire);
      const geo = new THREE.SphereGeometry(0.045, 6, 4);
      for (let i = 1; i < n; i++) mesh(geo, glow(cols[i % cols.length]), pts[i].x, pts[i].y - 0.05, pts[i].z);
    },
    // A cuddly teddy bear holding a heart.
    teddy(x, y, z, ry = 0, s = 1) {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); group.add(g);
      const fur = lam(0xa8744a), light = lam(0xe0bc98), dark = glow(0x140a08);
      mesh(new THREE.SphereGeometry(0.22, 12, 10), fur, 0, 0.22, 0, g).scale.set(1, 1.1, 0.9);
      mesh(new THREE.SphereGeometry(0.17, 12, 10), fur, 0, 0.52, 0, g);
      for (const sx of [-1, 1]) { mesh(new THREE.SphereGeometry(0.06, 8, 6), fur, sx * 0.12, 0.66, 0, g); mesh(new THREE.SphereGeometry(0.08, 8, 6), fur, sx * 0.15, 0.05, 0.1, g); mesh(new THREE.SphereGeometry(0.07, 8, 6), fur, sx * 0.2, 0.3, 0.1, g); mesh(new THREE.SphereGeometry(0.02, 6, 4), dark, sx * 0.06, 0.56, 0.15, g); }
      mesh(new THREE.SphereGeometry(0.07, 8, 6), light, 0, 0.49, 0.13, g);
      mesh(new THREE.SphereGeometry(0.025, 6, 4), dark, 0, 0.51, 0.2, g);
      mesh(heartGeo(0.12, 0.06), lam(RED), 0, 0.27, 0.2, g);
      return g;
    },
    // A big glowing heart arch over a doorway (w wide, on the plane z, facing ry).
    arch(x, z, w, h, ry = 0) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; group.add(g);
      const n = 16, cy = h - w / 2;
      for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, m = mesh(heartGeo(0.22, 0.12), lam(i % 2 ? RED : HOT, i % 2 ? 0x400010 : 0x400020), Math.cos(a) * w / 2, cy + Math.sin(a) * w / 2, 0, g); m.rotation.z = a - Math.PI / 2; }
      for (const sx of [-1, 1]) for (let y = 0.4; y < h - w / 2; y += 0.55) mesh(heartGeo(0.22, 0.12), lam(y % 1.1 < 0.5 ? HOT : RED, 0x300010), sx * w / 2, y, 0, g);
      return g;
    },
    tick(t) { for (const b of balloons) { b.g.position.y = b.y + Math.sin(t * 1.1 + b.ph) * 0.06; b.b.rotation.y = Math.sin(t * 0.6 + b.ph) * 0.35; } },
  };
  return D;
}
