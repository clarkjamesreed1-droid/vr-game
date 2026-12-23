// HUSH: a huge jagged hole in a floor (build 116, the player's drawing).
// Where it leads isn't decided yet. buildFloorHole() replaces a plain floor
// slab: it draws the floor with the hole cut out, adds collision that matches
// it (you can stand right at the edge, and fall only where it looks open), and
// a rough rock shaft that fades to pitch black, with snapped boards on the rim.
import * as THREE from '../lib/three/three.module.js';
import { mergeByMaterial } from './map.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const R = [1, 0.9, 1.06, 0.84, 1.0, 1.1, 0.88, 1.03, 0.79, 0.98, 1.07, 0.86, 1.0, 0.93, 1.12, 0.85, 1.01, 0.95, 1.05, 0.89];

// group: parent (local coords, at world O). colliders: { min, max } world boxes.
// floor: { x0, x1, z0, z1, mat (a map in metres: ShapeGeometry UVs are metres) }.
// hole: { x, z, rx, rz } centre and radii. depth: how far down the shaft goes.
export function buildFloorHole(group, colliders, O, floor, hole, depth = 30) {
  const poly = R.map((r, k) => { const a = (k / R.length) * Math.PI * 2; return [hole.x + Math.cos(a) * hole.rx * r, hole.z + Math.sin(a) * hole.rz * r]; });
  const inPoly = (x, z) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });

  // The floor with the hole cut out (shape is in (x, -z), turned flat).
  const shape = new THREE.Shape([V2(floor.x0, -floor.z1), V2(floor.x1, -floor.z1), V2(floor.x1, -floor.z0), V2(floor.x0, -floor.z0)]);
  shape.holes.push(new THREE.Path(poly.map(([x, z]) => V2(x, -z)).reverse()));
  const fl = new THREE.Mesh(new THREE.ShapeGeometry(shape), floor.mat);
  fl.rotation.x = -Math.PI / 2;
  group.add(fl);
  // Collision: slabs round the hole's box, and inside it 0.3 m cells (joined
  // into runs) where the floor is solid. Those reach all the way down, so they
  // are the shaft's walls as well.
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const CELL = 0.3, bx0 = Math.min(...xs) - CELL, bx1 = Math.max(...xs) + CELL, bz0 = Math.min(...zs) - CELL, bz1 = Math.max(...zs) + CELL;
  solid(floor.x0, -1, floor.z0, floor.x1, 0, bz0); solid(floor.x0, -1, bz1, floor.x1, 0, floor.z1);
  solid(floor.x0, -1, bz0, bx0, 0, bz1); solid(bx1, -1, bz0, floor.x1, 0, bz1);
  const nx = Math.ceil((bx1 - bx0) / CELL), nz = Math.ceil((bz1 - bz0) / CELL);
  for (let j = 0; j < nz; j++) {
    const z0 = bz0 + j * CELL, z1 = Math.min(bz1, z0 + CELL);
    let run = -1;
    for (let i = 0; i <= nx; i++) {
      const isSolid = i < nx && !inPoly(bx0 + (i + 0.5) * CELL, (z0 + z1) / 2);
      if (isSolid && run < 0) run = i;
      if (!isSolid && run >= 0) { solid(bx0 + run * CELL, -depth - 2, z0, Math.min(bx1, bx0 + i * CELL), 0, z1); run = -1; }
    }
  }
  buildShaft(group, poly, hole, depth);

  return {
    poly,
    inHole: (lx, lz) => inPoly(lx, lz),
    // Fallen far enough down it? (world head position)
    fellIn(head) { return head.y < O.y - 18 && inPoly(head.x - O.x, head.z - O.z) || (head.y < O.y - depth && Math.abs(head.x - O.x - hole.x) < hole.rx * 2 && Math.abs(head.z - O.z - hole.z) < hole.rz * 2); },
  };
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildShaft(group, poly, hole, depth) {
  const N = poly.length, rings = [0, -1, -2.5, -5, -9, -15, -22, -depth];
  let r = 4242; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const pos = [], col = [], uv = [], idx = [];
  rings.forEach((y, ri) => {
    const dark = Math.pow(Math.max(0, 1 - (-y) / 5), 1.6);   // black a few metres down: it looks bottomless
    for (let k = 0; k <= N; k++) {
      const [px, pz] = poly[k % N], dx = px - hole.x, dz = pz - hole.z, len = Math.hypot(dx, dz);
      const j = ri === 0 || k === N ? 0 : (rnd() - 0.4) * 0.5;   // bumpy rock (never inside the edge at the top)
      pos.push(px + (dx / len) * j, y, pz + (dz / len) * j);
      const c = 0.9 * dark; col.push(c, c, c);
      uv.push((k / N) * 8, -y / 3);
    }
  });
  const W = N + 1;
  for (let ri = 0; ri < rings.length - 1; ri++) for (let k = 0; k < N; k++) {
    const a = ri * W + k, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const rockTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#3a3634'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { const v = 30 + Math.random() * 50; g.fillStyle = `rgba(${v},${v - 4},${v - 8},0.6)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 1 + Math.random() * 4); }
    g.strokeStyle = 'rgba(10,8,8,0.6)'; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 30; y += Math.random() * 20; g.lineTo(x, y); } g.stroke(); }
  });
  rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping;
  group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: rockTex, vertexColors: true, side: THREE.DoubleSide })));
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(Math.max(hole.rx, hole.rz) * 2, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  bottom.rotation.x = -Math.PI / 2; bottom.position.set(hole.x, -depth + 0.5, hole.z); group.add(bottom);
  // The broken edge: the cut lip of the floor, and snapped boards bent down into it.
  const tmp = new THREE.Group();
  const board = new THREE.MeshLambertMaterial({ color: 0x2e2f31 }), under = new THREE.MeshLambertMaterial({ color: 0x1a1612 });
  for (let k = 0; k < N; k++) {
    const [ax, az] = poly[k], [bx, bz] = poly[(k + 1) % N];
    const len = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.25, 0.06), under);
    lip.position.set(mx, -0.13, mz); lip.rotation.y = -Math.atan2(bz - az, bx - ax); tmp.add(lip);
    if (k % 3 === 0) {
      const ox = hole.x - mx, oz = hole.z - mz, ol = Math.hypot(ox, oz);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.9).translate(0, 0, 0.45), board);
      b.position.set(mx, -0.02, mz); b.rotation.order = 'YXZ'; b.rotation.y = Math.atan2(ox / ol, oz / ol); b.rotation.x = 0.6 + rnd() * 0.6;
      tmp.add(b);
    }
  }
  mergeByMaterial(tmp, group);
}
