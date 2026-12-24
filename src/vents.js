// HUSH: THE VENTS, a minigame in the factory hall (build 46).
// Tiny vent grates sit low on the hall walls. Touch one and you crawl into a
// maze of metal air ducts. Find the 3 glowing orbs (new spots every time),
// then get out through the EXIT vent, which only opens once you have all 3.
// The grate you came in by takes you back out early (no reward).
// Best time is saved on the headset; escaping pays 5 coins.
//
// Everything is built in the hub's frame (hub-local metres), far behind the
// item shop, and its walls go into the hub's collider list.
import * as THREE from '../lib/three/three.module.js';
import { HALL } from './hall.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

export const ORBS_NEEDED = 3;
export const VENT_COINS = 5;
const ROOMS = 8;                 // maze is ROOMS x ROOMS junctions
export const VENT_N = ROOMS * 2 + 1;
const CS = 1.6, VH = 1.9;        // duct width, duct height (m)
const VO = new THREE.Vector3(-14, 0, 60); // hub-local corner of the maze
// Grates in the hall (hub-local): position on the wall + the way it faces.
export const VENT_ENTRANCES = [
  { p: new THREE.Vector3(HALL.x0 + 0.02, 0.32, -1), n: new THREE.Vector3(1, 0, 0) },   // left wall
  { p: new THREE.Vector3(HALL.x1 - 0.02, 0.32, -4), n: new THREE.Vector3(-1, 0, 0) },   // right wall
  { p: new THREE.Vector3(8, 0.32, HALL.z0 + 0.02), n: new THREE.Vector3(0, 0, 1) },    // back wall
  { p: new THREE.Vector3(14, 0.32, HALL.z1 - 0.02), n: new THREE.Vector3(0, 0, -1) },    // front wall
];

// ---- Maze ------------------------------------------------------------------------
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
// Rows of '#' (duct wall) and '.' (duct). Seeded, so everyone has the same vents.
export function ventMaze(seed = 46) {
  const r = rng(seed), N = VENT_N;
  const g = Array.from({ length: N }, () => Array(N).fill('#'));
  const stack = [[0, 0]], seen = new Set(['0,0']);
  g[1][1] = '.';
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [x + dx, z + dz]).filter(([a, b]) => a >= 0 && b >= 0 && a < ROOMS && b < ROOMS && !seen.has(a + ',' + b));
    if (!nb.length) { stack.pop(); continue; }
    const [nx, nz] = nb[Math.floor(r() * nb.length)];
    seen.add(nx + ',' + nz);
    g[z + nz + 1][x + nx + 1] = '.';
    g[nz * 2 + 1][nx * 2 + 1] = '.';
    stack.push([nx, nz]);
  }
  // A few extra openings so it isn't one long corridor.
  for (let k = 0; k < 10; k++) {
    const x = 1 + Math.floor(r() * (N - 2)), z = 1 + Math.floor(r() * (N - 2));
    if (g[z][x] === '#' && ((x % 2 === 1 && z % 2 === 0) || (x % 2 === 0 && z % 2 === 1))) g[z][x] = '.';
  }
  return g.map((row) => row.join(''));
}
export const VENT_START = [1, VENT_N - 2];   // cell next to the way in
export const VENT_EXIT = [VENT_N - 2, 1];    // cell next to the exit, far corner
// Dead ends (cells with only one open neighbour), excluding start and exit.
export function deadEnds(rows) {
  const out = [];
  for (let z = 1; z < rows.length - 1; z++) for (let x = 1; x < rows[0].length - 1; x++) {
    if (rows[z][x] !== '.') continue;
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => rows[z + dz][x + dx] === '.').length;
    const key = x + ',' + z;
    if (open === 1 && key !== VENT_START.join() && key !== VENT_EXIT.join()) out.push([x, z]);
  }
  return out;
}
// Steps between cells through the ducts (from one cell to all).
export function ductDistances(rows, from) {
  const d = new Map([[from.join(), 0]]), q = [from];
  while (q.length) {
    const [x, z] = q.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (x + dx) + ',' + (z + dz);
      if (rows[z + dz]?.[x + dx] === '.' && !d.has(k)) { d.set(k, d.get(x + ',' + z) + 1); q.push([x + dx, z + dz]); }
    }
  }
  return d;
}
// Pick 3 orb cells: dead ends far from the start, spread apart.
export function pickOrbs(rows, rand = Math.random) {
  const dist = ductDistances(rows, VENT_START);
  let ends = deadEnds(rows).filter((c) => (dist.get(c.join()) || 0) >= 6);
  const picked = [];
  while (picked.length < ORBS_NEEDED && ends.length) {
    const c = ends[Math.floor(rand() * ends.length)];
    picked.push(c);
    ends = ends.filter((e) => Math.abs(e[0] - c[0]) + Math.abs(e[1] - c[1]) >= 6);
    if (!ends.length && picked.length < ORBS_NEEDED) ends = deadEnds(rows).filter((e) => !picked.some((p) => p.join() === e.join()));
  }
  return picked;
}

// ---- Textures -----------------------------------------------------------------------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// Galvanised duct metal: panels with seams, rivets, dust and rust streaks.
const ductTex = () => canvasTex(256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, '#8a9096'); gr.addColorStop(0.5, '#a2a8ae'); gr.addColorStop(1, '#7c8288');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { // spangle of galvanised steel
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,44,50'},${Math.random() * 0.08})`;
    const s = 4 + Math.random() * 14; g.fillRect(Math.random() * w, Math.random() * h, s, s * 0.6);
  }
  g.fillStyle = 'rgba(30,32,36,0.7)';
  for (const y of [0, 128]) g.fillRect(0, y, w, 5);       // seams
  g.fillRect(0, 0, 4, h);
  g.fillStyle = 'rgba(40,40,40,0.8)';
  for (const y of [10, 138]) for (let x = 12; x < w; x += 24) { g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 6; i++) { // dust and rust streaks running down
    const x = Math.random() * w;
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, 'rgba(90,60,30,0)'); s.addColorStop(0.5, `rgba(${Math.random() < 0.5 ? '110,70,30' : '50,48,44'},0.3)`); s.addColorStop(1, 'rgba(90,60,30,0)');
    g.fillStyle = s; g.fillRect(x, 0, 3 + Math.random() * 8, h);
  }
});
const floorTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#5a5e62'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,155,160,0.55)'; g.lineWidth = 4;
  for (let i = -h; i < w; i += 16) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } // tread ribs
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(20,18,16,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
});
// Slatted grille, lit from behind.
const grilleTex = (lit) => canvasTex(128, 96, (g, w, h) => {
  g.fillStyle = lit ? '#fff4d0' : '#050505'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a3e42';
  for (let y = 0; y < h; y += 12) g.fillRect(0, y, w, 6);
  g.strokeStyle = '#2a2c30'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
});
let _glowTex;
function glowTex() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (_glowTex = new THREE.CanvasTexture(c));
}
const glowSprite = (color, size, opacity = 0.8) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
};

// ---- Build ----------------------------------------------------------------------------
// group: the hub group (hub-local frame). O: hub origin (world). colliders: the hub's list.
export function buildVents(group, O, colliders, { sound = null, pulse = null } = {}) {
  const rows = ventMaze();
  const N = VENT_N;
  const root = new THREE.Group();
  group.add(root);
  const cellPos = (x, z, y = 0) => new THREE.Vector3(VO.x + (x + 0.5) * CS, y, VO.z + (z + 0.5) * CS);
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });

  // Duct walls, floor and roof. Lit by their own faint glow (no extra lights,
  // which keeps the headset fast), plus bright grilles in the roof.
  const wallT = ductTex(), fT = floorTex();
  const wallMat = new THREE.MeshLambertMaterial({ map: wallT, emissive: 0xffffff, emissiveMap: wallT, emissiveIntensity: 0.12 });
  const floorMat = new THREE.MeshLambertMaterial({ map: fT, emissive: 0xffffff, emissiveMap: fT, emissiveIntensity: 0.1 });
  fT.repeat.set(N, N);
  const geos = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    if (rows[z][x] !== '#') continue;
    const x0 = VO.x + x * CS, z0 = VO.z + z * CS;
    solid(x0, 0, z0, x0 + CS, VH, z0 + CS);
    // Only walls that touch a duct need drawing.
    const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => rows[z + dz]?.[x + dx] === '.');
    if (touches) geos.push(new THREE.BoxGeometry(CS, VH, CS).translate(x0 + CS / 2, VH / 2, z0 + CS / 2));
  }
  root.add(new THREE.Mesh(mergeGeometries(geos), wallMat));
  const W = N * CS;
  solid(VO.x, -1, VO.z, VO.x + W, 0, VO.z + W);
  solid(VO.x, VH, VO.z, VO.x + W, VH + 0.5, VO.z + W);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, W), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(VO.x + W / 2, 0.001, VO.z + W / 2);
  const roofT = ductTex(); roofT.repeat.set(N, N);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshLambertMaterial({ map: roofT, emissive: 0xffffff, emissiveMap: roofT, emissiveIntensity: 0.09 }));
  roof.rotation.x = Math.PI / 2; roof.position.set(VO.x + W / 2, VH - 0.001, VO.z + W / 2);
  root.add(floor, roof);

  // Lit grilles in the roof every few cells, with a soft glow under them.
  const r = rng(7);
  const lit = new THREE.MeshBasicMaterial({ map: grilleTex(true) });
  const grilleGeo = [];
  for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
    if (rows[z][x] !== '.' || r() > 0.22) continue;
    const p = cellPos(x, z, VH - 0.005);
    grilleGeo.push(new THREE.PlaneGeometry(0.8, 0.6).rotateX(Math.PI / 2).translate(p.x, p.y, p.z));
    const s = glowSprite(0xffe8b0, 2.2, 0.3);
    s.position.copy(p).setY(VH - 0.3);
    root.add(s);
  }
  if (grilleGeo.length) root.add(new THREE.Mesh(mergeGeometries(grilleGeo), lit));

  // Spinning fans behind grilles at some dead ends (just for looks).
  const fans = [];
  const fanMat = new THREE.MeshLambertMaterial({ color: 0x2a2c30, emissive: 0x101010 });
  for (const [x, z] of deadEnds(rows).filter(() => r() < 0.35).slice(0, 6)) {
    const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) => rows[z + dz][x + dx] === '#' && rows[z - dz]?.[x - dx] === '.');
    if (!dir) continue;
    const p = cellPos(x, z, VH / 2).add(new THREE.Vector3(dir[0], 0, dir[1]).multiplyScalar(CS / 2 - 0.02));
    const fan = new THREE.Group();
    fan.position.copy(p);
    fan.lookAt(p.clone().sub(new THREE.Vector3(dir[0], 0, dir[1])));
    fan.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 24), fanMat));
    const blades = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.02), fanMat);
      b.position.set(Math.cos(k * Math.PI / 2) * 0.27, Math.sin(k * Math.PI / 2) * 0.27, -0.05);
      b.rotation.z = k * Math.PI / 2 - Math.PI / 2; b.rotation.y = 0.4;
      blades.add(b);
    }
    blades.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2), fanMat));
    fan.add(blades);
    const back = glowSprite(0xa0c8ff, 1.2, 0.25); back.position.z = -0.3;
    fan.add(back);
    root.add(fan);
    fans.push(blades);
  }

  // A grate in a duct's end wall (start = way back out, exit = escape).
  const ductGrate = (cell, label, color) => {
    const [x, z] = cell;
    const dir = [[-1, 0], [1, 0], [0, 1], [0, -1]].find(([dx, dz]) => { const c = rows[z + dz]?.[x + dx]; return c === '#' && (x + dx === 0 || z + dz === 0 || x + dx === N - 1 || z + dz === N - 1); });
    const n = new THREE.Vector3(dir[0], 0, dir[1]);
    const p = cellPos(x, z, 0.75).addScaledVector(n, CS / 2 - 0.01);
    const g = new THREE.Group();
    g.position.copy(p);
    g.lookAt(p.clone().sub(n));
    const mat = new THREE.MeshBasicMaterial({ map: grilleTex(false), color: 0xffffff });
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), mat));
    const lamp = new THREE.MeshBasicMaterial({ color });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), lamp); bulb.position.set(0, 0.55, 0.03);
    const halo = glowSprite(color, 0.7, 0.7); halo.position.copy(bulb.position);
    g.add(bulb, halo);
    const sign = document.createElement('canvas'); sign.width = 256; sign.height = 64;
    const st = new THREE.CanvasTexture(sign); st.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshBasicMaterial({ map: st, transparent: true }));
    sm.position.set(0, 0.8, 0.01);
    g.add(sm);
    const draw = (text, col) => {
      const c = sign.getContext('2d');
      c.clearRect(0, 0, 256, 64); c.fillStyle = 'rgba(10,10,12,0.85)'; c.fillRect(0, 0, 256, 64);
      c.fillStyle = col; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 34);
      st.needsUpdate = true;
    };
    draw(label, '#' + new THREE.Color(color).getHexString());
    root.add(g);
    return { g, lamp, halo, draw, at: p.clone() };
  };
  const startGrate = ductGrate(VENT_START, 'WAY OUT', 0x60a0ff);
  const exitGrate = ductGrate(VENT_EXIT, 'EXIT  0/3', 0xff3020);

  // Orbs.
  const ORB_COLS = [0x40e0ff, 0xd060ff, 0xffd040];
  const orbs = ORB_COLS.map((c) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 2), new THREE.MeshBasicMaterial({ color: c }));
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    m.add(inner, glowSprite(c, 1.1, 0.75));
    m.visible = false;
    root.add(m);
    return { m, cell: null, taken: false, home: new THREE.Vector3() };
  });

  // Grates in the hall: tiny, low on the walls, with a small green light.
  const hallGrates = VENT_ENTRANCES.map(({ p, n }) => {
    const g = new THREE.Group();
    g.position.copy(p);
    g.lookAt(p.clone().add(n));
    const frame = new THREE.MeshLambertMaterial({ color: 0x55595e });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.04), frame));
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.46), new THREE.MeshBasicMaterial({ map: grilleTex(false) }));
    hole.position.z = 0.025;
    g.add(hole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x40ff60 }));
    lamp.position.set(0.32, 0.33, 0.03);
    const halo = glowSprite(0x40ff60, 0.25, 0.8); halo.position.copy(lamp.position);
    g.add(lamp, halo);
    const label = document.createElement('canvas'); label.width = 256; label.height = 48;
    const lc = label.getContext('2d');
    lc.fillStyle = '#e8e0b0'; lc.font = 'bold 26px sans-serif'; lc.textAlign = 'center'; lc.textBaseline = 'middle'; lc.fillText('VENTS · find 3 orbs', 128, 24);
    const lt = new THREE.CanvasTexture(label); lt.colorSpace = THREE.SRGBColorSpace;
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.13), new THREE.MeshBasicMaterial({ map: lt, transparent: true }));
    lm.position.set(0, 0.4, 0.03);
    g.add(lm);
    group.add(g);
    return { g, halo, at: p.clone(), n: n.clone() };
  });

  // ---- State -----------------------------------------------------------------------
  const best = () => { try { return +localStorage.getItem('hush.ventsBest') || 0; } catch { return 0; } };
  const setBest = (s) => { try { localStorage.setItem('hush.ventsBest', String(s)); } catch { /* no storage */ } };
  const world = (v) => v.clone().add(O);
  const local = (v, out = new THREE.Vector3()) => out.copy(v).sub(O);
  const _l = new THREE.Vector3(), _h = new THREE.Vector3();
  const api = {
    rows, active: false, time: 0, found: 0, from: 0, cool: 0, orbs, startGrate, exitGrate, hallGrates,
    // World position to stand at when you crawl in (and the way to face).
    startSpot() { return world(cellPos(...VENT_START, 0)); },
    // World spot in the hall in front of grate i.
    hallSpot(i) { const e = VENT_ENTRANCES[i]; return world(e.p.clone().addScaledVector(e.n, 0.9).setY(0)); },
    // Start a run: new orb spots.
    enter(i = 0, rand = Math.random) {
      this.active = true; this.time = 0; this.found = 0; this.from = i;
      pickOrbs(rows, rand).forEach((c, k) => {
        const o = orbs[k];
        o.cell = c; o.taken = false; o.m.visible = true;
        o.home.copy(cellPos(c[0], c[1], 0.9));
        o.m.position.copy(o.home);
      });
      this.refreshExit();
    },
    leave(cool = 2) { this.active = false; this.cool = cool; for (const o of orbs) o.m.visible = false; },
    get open() { return this.found >= ORBS_NEEDED; },
    refreshExit() {
      const open = this.open;
      exitGrate.lamp.color.setHex(open ? 0x40ff60 : 0xff3020);
      exitGrate.halo.material.color.setHex(open ? 0x40ff60 : 0xff3020);
      exitGrate.draw(open ? 'EXIT OPEN!' : `EXIT  ${this.found}/${ORBS_NEEDED}`, open ? '#60ff80' : '#ff6050');
    },
    wrist() { return this.active ? [`VENTS  ORBS ${this.found}/${ORBS_NEEDED}`, fmt(this.time)] : null; },
    best,
    // head: world, hands: [world|null]. Returns an event or null:
    //   { type: 'enter', i } in the hall; in the vents { type: 'orb', n },
    //   { type: 'out' } (way back), { type: 'escaped', time, best, newBest }.
    update(dt, head, hands, t) {
      for (const f of fans) f.rotation.z += dt * 9;
      for (const g of hallGrates) g.halo.material.opacity = 0.5 + 0.4 * Math.sin(t * 3);
      const near = (p, d) => local(head, _h).distanceTo(p) < d || hands.some((h) => h && local(h, _l).distanceTo(p) < d * 0.6);
      if (!this.active) {
        if ((this.cool -= dt) > 0) return null;
        for (let i = 0; i < hallGrates.length; i++) if (near(hallGrates[i].at, 0.6)) return { type: 'enter', i };
        return null;
      }
      this.time += dt;
      for (const o of orbs) {
        if (o.taken) continue;
        o.m.position.y = o.home.y + Math.sin(t * 2 + o.home.x) * 0.08;
        o.m.rotation.y += dt * 1.5;
        if (near(o.m.position, 0.55)) {
          o.taken = true; o.m.visible = false; this.found++;
          this.refreshExit();
          return { type: 'orb', n: this.found };
        }
      }
      exitGrate.halo.material.opacity = this.open ? 0.6 + 0.35 * Math.sin(t * 6) : 0.5;
      if (near(startGrate.at, 0.6)) { this.leave(); return { type: 'out' }; }
      if (this.open && near(exitGrate.at, 0.6)) {
        const time = this.time, b = best(), newBest = !b || time < b;
        if (newBest) setBest(time);
        this.leave();
        return { type: 'escaped', time, best: newBest ? time : b, newBest };
      }
      return null;
    },
  };
  void sound; void pulse;
  return api;
}
export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
