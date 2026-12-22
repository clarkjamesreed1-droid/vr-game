// HUSH (build 102): real windows in hand-built walls (the hub, the lobby).
// cutWall() draws a straight wall with rectangular holes, and puts glass,
// a frame and a sill in each hole. The glass is solid (a collider fills the
// hole), so what you see is what you bump into. addView() puts a painted
// night scene outside, past the fog.
import * as THREE from '../lib/three/three.module.js';
import { paintView, mergeByMaterial } from './map.js';

// box(x0, y0, z0, x1, y1, z1) draws one wall piece (and its collider) in local coords.
// axis 'x': the wall runs along x at z0..z1 (thickness); 'z': along z at x0..x1.
// holes: [{ c: centre along the wall, w: width, y0: sill, y1: top }]
export function cutWall(group, box, solid, { axis, a0, a1, t0, t1, h, holes }) {
  const B = (a, b, y0, y1) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; if (axis === 'x') box(a, y0, t0, b, y1, t1); else box(t0, y0, a, t1, y1, b); };
  const hs = [...holes].sort((p, q) => p.c - q.c);
  let a = a0;
  for (const o of hs) { B(a, o.c - o.w / 2, 0, h); B(o.c - o.w / 2, o.c + o.w / 2, 0, o.y0); B(o.c - o.w / 2, o.c + o.w / 2, o.y1, h); a = o.c + o.w / 2; }
  B(a, a1, 0, h);
  const frame = new THREE.MeshLambertMaterial({ color: 0x2a2420 }), sill = new THREE.MeshLambertMaterial({ color: 0x4a3020 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x6080b0, emissive: 0x0a1428, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const tm = (t0 + t1) / 2, depth = Math.abs(t1 - t0), tmp = new THREE.Group();
  const add = (geo, mat, along, y, across = 0) => { const m = new THREE.Mesh(geo, mat); if (axis === 'x') m.position.set(along, y, tm + across); else { m.position.set(tm + across, y, along); m.rotation.y = Math.PI / 2; } tmp.add(m); return m; };
  for (const o of hs) {
    const gh = o.y1 - o.y0, gy = o.y0 + gh / 2;
    add(new THREE.PlaneGeometry(o.w, gh), glass, o.c, gy).renderOrder = 2;
    const bars = Math.max(1, Math.round(o.w / 0.8));
    for (let i = 0; i <= bars; i++) add(new THREE.BoxGeometry(i === 0 || i === bars ? 0.1 : 0.05, gh, depth * 0.5), frame, o.c - o.w / 2 + (o.w * i) / bars, gy);
    add(new THREE.BoxGeometry(o.w, 0.05, depth * 0.5), frame, o.c, o.y0 + gh * 0.55);
    add(new THREE.BoxGeometry(o.w + 0.1, 0.06, depth + 0.5), sill, o.c, o.y0 + 0.03);   // a deep sill: lean on it
    if (axis === 'x') solid(o.c - o.w / 2, o.y0, t0, o.c + o.w / 2, o.y1, t1); else solid(t0, o.y0, o.c - o.w / 2, t1, o.y1, o.c + o.w / 2);
  }
  mergeByMaterial(tmp, group);
}

// A big painted night scene facing back toward the room (not fogged).
// (x, z): its centre; ry: its rotation; len: width; y: the bottom.
export function addView(group, { x, z, ry, len, y = -2, h = 22, style = 'backrooms', moon = true }) {
  const t = paintView(style, moon); t.repeat.x = Math.max(1, Math.round(len / 60));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshBasicMaterial({ map: t, fog: false }));
  m.position.set(x, y + h / 2, z); m.rotation.y = ry; group.add(m);
  return m;
}
