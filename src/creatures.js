// HUSH: creature models with procedural animation.
//  - Pale monster: gaunt grey humanoid, TOP HALF ONLY, sunken glowing eyes,
//    gaping toothed jaw, very long clawed arms it drags itself along with.
//  - Survivor: dark gorilla-like body built from separable parts (head,
//    upper body, lower body) so the monster can tear it apart.
//  - Claw hand: what your own hands look like when you are the monster.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { organMats, ribsAndSpine, hangingSpine, gutDangle, gutCoil } from './organs.js';

const UP = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _a = new THREE.Vector3();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A cylinder we can stretch between two points (in its parent's space).
function limb(mat, r0, r1, seg = 7) {
  const geo = new THREE.CylinderGeometry(r1, r0, 1, seg);
  geo.translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, mat);
  m.span = (from, to) => {
    _a.subVectors(to, from);
    const len = _a.length() || 1e-3;
    m.position.copy(from);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(UP, _a.divideScalar(len));
  };
  return m;
}

// Pale skin with faint darker streaks (wrinkles / ribs).
function skinTexture(ribs) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#9a96a0'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(40,35,50,${Math.random() * 0.15})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 6 + Math.random() * 18);
  }
  if (ribs) {
    g.strokeStyle = 'rgba(30,25,40,0.55)'; g.lineWidth = 3;
    for (let k = 0; k < 6; k++) {
      const y = 30 + k * 12;
      g.beginPath(); g.moveTo(10, y + 8); g.quadraticCurveTo(64, y - 6, 118, y + 8); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const PALE = 0xa6a2ac;
let _paleMat, _paleRibMat, _clawMat, _darkMat, _eyeMat, _toothMat;
function mats() {
  if (_paleMat) return;
  _paleMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: skinTexture(false) });
  _paleRibMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: skinTexture(true) });
  _clawMat = new THREE.MeshLambertMaterial({ color: 0x18161a });
  _darkMat = new THREE.MeshBasicMaterial({ color: 0x050405 });
  _eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  _toothMat = new THREE.MeshLambertMaterial({ color: 0xd8d2c0 });
}

// A long-fingered clawed hand. Fingers point along -Z (like a controller).
export function makeClawHand(scale = 1) {
  mats();
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.09), _paleMat);
  g.add(palm);
  const finger = (x, len, angle, curl) => {
    const f = limb(_paleMat, 0.011, 0.008, 5);
    const base = V(x, 0, -0.04);
    const tip = V(x + Math.sin(angle) * len, -curl, -0.04 - Math.cos(angle) * len);
    f.span(base, tip);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.045, 5), _clawMat);
    claw.position.copy(tip).add(V(Math.sin(angle) * 0.02, -0.01, -0.02));
    claw.rotation.x = -Math.PI / 2 - 0.4;
    g.add(f, claw);
  };
  finger(-0.03, 0.14, -0.15, 0.03);
  finger(-0.01, 0.16, -0.05, 0.03);
  finger(0.012, 0.16, 0.05, 0.03);
  finger(0.032, 0.13, 0.15, 0.03);
  finger(0.045, 0.08, 1.0, 0.0); // thumb
  g.scale.setScalar(scale);
  return g;
}

// ---- Monkey look -------------------------------------------------------------
// Black low-poly fur cracked with glowing purple veins, a pale grey mask
// face with slanted eye holes and glowing white eyes, pale ear discs and
// chest patch, and a faint purple aura of rising embers.
const MONKEY = { mask: 0xb9b3be, socket: 0x050407 };

// Colours you can pick at the computer: fur colour + glowing crack colour.
export const MONKEY_COLORS = [
  { name: 'SHADOW', fur: '#16121c', crack: '#b45cff' },
  { name: 'CRIMSON', fur: '#4a0c0c', crack: '#ff6a3a' },
  { name: 'OCEAN', fur: '#0e2448', crack: '#4ae0ff' },
  { name: 'TOXIC', fur: '#16380f', crack: '#b6ff3a' },
  { name: 'GOLD', fur: '#5a3e0c', crack: '#fff07a' },
  { name: 'BUBBLEGUM', fur: '#6a2050', crack: '#ff8ae0' },
  { name: 'GHOST', fur: '#77778a', crack: '#ffffff' },
  { name: 'EMBER', fur: '#2a1a12', crack: '#ff9a20' },
];
export const colorIndex = (i) => ((Number(i) % MONKEY_COLORS.length) + MONKEY_COLORS.length) % MONKEY_COLORS.length || 0;

const _monkeyMats = new Map();
export function monkeyMaterials(ci = 0) {
  ci = colorIndex(ci);
  if (_monkeyMats.has(ci)) return _monkeyMats.get(ci);
  const col = MONKEY_COLORS[ci];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = col.fur; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { // subtle fur grain
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.12})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1, 3 + Math.random() * 5);
  }
  // Glowing cracks: jagged branching lines, drawn on both the colour map and
  // the emissive map (so only the cracks glow).
  const ec = document.createElement('canvas');
  ec.width = ec.height = 256;
  const eg = ec.getContext('2d');
  eg.fillStyle = '#000'; eg.fillRect(0, 0, 256, 256);
  const paths = [];
  for (let i = 0; i < 7; i++) {
    let x = Math.random() * 256, y = Math.random() * 256;
    const pts = [[x, y, false]];
    for (let k = 0; k < 7; k++) {
      x += (Math.random() - 0.5) * 50; y += 12 + Math.random() * 25;
      pts.push([x, y, false]);
      if (Math.random() < 0.3) pts.push([x + (Math.random() - 0.5) * 40, y + Math.random() * 20, true]);
    }
    paths.push({ pts, w: 2 + Math.random() * 2.5 });
  }
  for (const ctx of [g, eg]) {
    ctx.strokeStyle = col.crack; ctx.lineCap = 'round'; ctx.shadowColor = col.crack; ctx.shadowBlur = 6;
    for (const { pts, w } of paths) {
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      let last = pts[0];
      for (const p of pts.slice(1)) {
        if (p[2]) { ctx.lineTo(p[0], p[1]); ctx.moveTo(last[0], last[1]); } // branch, then back
        else { ctx.lineTo(p[0], p[1]); last = p; }
      }
      ctx.stroke();
    }
  }
  const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const mats = {
    fur: new THREE.MeshLambertMaterial({ map: tex(c), emissive: 0xffffff, emissiveMap: tex(ec), emissiveIntensity: 1.2, flatShading: true }),
    mask: new THREE.MeshLambertMaterial({ color: MONKEY.mask, flatShading: true }),
    socket: new THREE.MeshBasicMaterial({ color: MONKEY.socket }),
    eye: new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }),
    crack: new THREE.Color(col.crack),
  };
  _monkeyMats.set(ci, mats);
  return mats;
}

// Make the glowing cracks pulse (call once per frame).
export function pulseMonkeyGlow(t) {
  for (const m of _monkeyMats.values()) m.fur.emissiveIntensity = 1.0 + 0.45 * Math.sin(t * 2.2) + 0.15 * Math.sin(t * 7.3);
}

// Purple embers drifting up around a body.
const _emberTex = (() => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
})();
export function makeAura(count = 36, radius = 0.4, height = 1.0, base = 0.3, color = 0xb070ff) {
  const pos = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const reset = (i) => {
    const a = Math.random() * Math.PI * 2, r = radius * (0.5 + Math.random() * 0.6);
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = base + Math.random() * height * 0.5; pos[i * 3 + 2] = Math.sin(a) * r;
    life[i] = Math.random();
  };
  for (let i = 0; i < count; i++) reset(i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.06, map: _emberTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color,
  }));
  pts.frustumCulled = false;
  pts.tick = (dt) => {
    for (let i = 0; i < count; i++) {
      life[i] += dt * 0.6;
      pos[i * 3 + 1] += dt * 0.35;
      pos[i * 3] += Math.sin(life[i] * 6 + i) * dt * 0.05;
      if (life[i] > 1 || pos[i * 3 + 1] > base + height) reset(i);
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}

// A monkey hand: three jointed fingers and a thumb, a pale palm pad and
// finger pads, knuckles on the back, a fur cuff at the wrist.
// Built in the controller's grip frame (WebXR gripSpace): the arm comes in
// along +Y, open fingers point along -Y, the thumb is on the -Z side and the
// palm faces the other hand (side = 1: right hand, palm towards -X;
// side = -1: left hand, palm towards +X).
export function makeMonkeyHand(scale = 1, ci = 0, side = 1) {
  const { fur, mask: pad } = monkeyMaterials(ci);
  const g = new THREE.Group();
  const P = (x, y, z) => V(x * side, y, z);   // mirror across the palm for the left hand
  const palmOut = P(-1, 0, 0);                 // direction the palm faces
  const ball = (r, at, mat = fur) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat); m.position.copy(at); g.add(m); return m; };

  // Palm: a rounded slab, with a pale pad on the palm side.
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), fur);
  palm.scale.set(0.019, 0.048, 0.04);
  g.add(palm);
  const palmPad = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), pad);
  palmPad.scale.set(0.008, 0.034, 0.029);
  palmPad.position.copy(P(-0.013, -0.004, 0.002));
  g.add(palmPad);
  // Fur cuff at the wrist.
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.027, 0.04, 9), fur);
  cuff.scale.set(0.75, 1, 1.1);
  cuff.position.set(0, 0.062, 0);
  g.add(cuff);

  // A finger: segments that bend towards the palm at each joint.
  const digit = (base, dir, lens, r0, bend) => {
    let at = base.clone(), d = dir.clone().normalize(), r = r0;
    ball(r * 1.02, at); // knuckle
    lens.forEach((len, k) => {
      d.addScaledVector(palmOut, bend).normalize();      // curl in a little
      const to = at.clone().addScaledVector(d, len);
      const seg = limb(fur, r, r * 0.86, 7);
      seg.span(at, to);
      g.add(seg);
      r *= 0.86;
      if (k < lens.length - 1) ball(r * 1.06, to);       // joint
      else { ball(r * 1.05, to); ball(r * 0.85, to.clone().addScaledVector(palmOut, r * 0.5), pad); } // tip + pad
      at = to;
    });
  };
  // Index (near the thumb), middle (longest), ring.
  digit(P(-0.002, -0.044, -0.024), V(0, -1, -0.1), [0.054, 0.041, 0.032], 0.0115, 0.18);
  digit(P(-0.002, -0.048, 0.0), V(0, -1, 0), [0.058, 0.044, 0.034], 0.012, 0.18);
  digit(P(-0.002, -0.044, 0.024), V(0, -1, 0.12), [0.051, 0.039, 0.03], 0.011, 0.18);
  // Thumb: from the side of the palm, out and forward.
  digit(P(-0.006, -0.004, -0.035), P(-0.35, -0.7, -0.62), [0.04, 0.034], 0.012, 0.12);

  g.scale.setScalar(scale);
  return g;
}
// ---- Pale monster (top half only) -----------------------------------------
// Emaciated upper body built along an ARCHED spine: vertebrae and shoulder
// blades poke through the skin, ribs show on the sides, the belly is sunken.
// Long bony skull with a mouth that hangs far down, sunken glowing eyes.

// Realistic-ish skin: mottled grey with faint veins, plus a bump map so the
// surface catches the light unevenly.
let _realSkin;
function realSkin() {
  if (_realSkin) return _realSkin;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#a19ca6'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { // mottling
    const v = Math.random();
    g.fillStyle = v < 0.5 ? `rgba(70,62,80,${Math.random() * 0.12})` : `rgba(210,205,215,${Math.random() * 0.1})`;
    const r = 2 + Math.random() * 8;
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(70,60,95,0.28)'; g.lineWidth = 1.2; // veins
  for (let i = 0; i < 14; i++) {
    let x = Math.random() * 256, y = Math.random() * 256;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 30; y += Math.random() * 22; g.lineTo(x, y); }
    g.stroke();
  }
  g.strokeStyle = 'rgba(40,35,50,0.25)'; g.lineWidth = 1; // wrinkles / sinew
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 6, y + 10 + Math.random() * 20); g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  _realSkin = new THREE.MeshLambertMaterial({ color: 0xffffff, map, bumpMap: bump, bumpScale: 2.5 });
  return _realSkin;
}

// Merge a group's static meshes into one mesh per material (far fewer draw
// calls, which matters on Quest).
function mergeStatic(group) {
  group.updateMatrix();
  const byMat = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh) continue;
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const geo = g.index ? g.toNonIndexed() : g;
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push(geo);
    group.remove(m);
  }
  for (const [mat, list] of byMat) group.add(new THREE.Mesh(mergeGeometries(list), mat));
}

export function makePaleMonster(size = 1) {
  mats();
  const skin = realSkin();
  const bone = new THREE.MeshLambertMaterial({ color: 0xc4bfc6, bumpMap: skin.bumpMap, bumpScale: 1.5 });
  const shadow = new THREE.MeshLambertMaterial({ color: 0x4a4450 });
  const root = new THREE.Group();   // floor position + facing
  root.scale.setScalar(size);
  const body = new THREE.Group();   // lunges/bobs while crawling
  root.add(body);
  const bodyStatic = new THREE.Group(); // merged after building
  body.add(bodyStatic);

  // Arched spine: torn waist (back, low) -> hump -> shoulders -> neck (forward, low).
  const spine = new THREE.CatmullRomCurve3([
    V(0, 0.34, -0.36), V(0, 0.6, -0.3), V(0, 0.82, -0.1), V(0, 0.8, 0.08), V(0, 0.72, 0.2),
  ]);
  const frame = (t) => {
    const p = spine.getPoint(t), tan = spine.getTangent(t).normalize();
    const side = V(1, 0, 0);
    const back = new THREE.Vector3().crossVectors(tan, side).normalize(); // points up/out of the back
    return { p, tan, back, side };
  };
  const orientTo = (m, dir) => m.quaternion.setFromUnitVectors(UP, dir);

  // Torso: overlapping ellipsoids along the spine. Narrow and bony.
  const torsoR = (t) => {
    if (t < 0.25) return [0.085, 0.075];            // sunken, starved waist
    if (t < 0.45) return [0.1 + (t - 0.25) * 0.25, 0.08];
    if (t < 0.8) return [0.15, 0.1];                // ribcage
    return [0.13, 0.085];                           // shoulders
  };
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  for (let k = 0; k <= 26; k++) {
    const t = (k / 26) * 0.88;
    const { p, tan } = frame(t);
    const [rx, rz] = torsoR(t);
    const seg = new THREE.Mesh(sphere, skin);
    seg.scale.set(rx, 0.085, rz);
    seg.position.copy(p).addScaledVector(frame(t).back, -0.03);
    orientTo(seg, tan);
    bodyStatic.add(seg);
  }

  // Spine poking out: sharp vertebrae all along the arch.
  for (let k = 0; k <= 16; k++) {
    const t = 0.04 + (k / 16) * 0.86;
    const { p, back } = frame(t);
    const v = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06 + Math.sin(t * Math.PI) * 0.03, 6), bone);
    v.position.copy(p).addScaledVector(back, 0.075);
    orientTo(v, back);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), bone);
    knob.position.copy(p).addScaledVector(back, 0.06);
    bodyStatic.add(v, knob);
  }

  // Ribs: thin arcs wrapping the sides and belly (gap at the spine).
  const ribGeo = new THREE.TorusGeometry(1, 0.075, 5, 18, Math.PI * 1.6);
  for (let k = 0; k < 7; k++) {
    const t = 0.42 + k * 0.05;
    const { p, tan, back, side } = frame(t);
    const rib = new THREE.Mesh(ribGeo, bone);
    rib.position.copy(p).addScaledVector(back, -0.03);
    rib.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, back, tan));
    rib.rotateZ(Math.PI / 2 + Math.PI * 0.2); // start just past the spine, wrap round
    rib.scale.set(0.152, 0.104, 0.12);
    bodyStatic.add(rib);
  }

  // Shoulder blades jutting out of the back.
  for (const x of [-1, 1]) {
    const { p, back } = frame(0.66);
    const blade = new THREE.Mesh(sphere, bone);
    blade.scale.set(0.06, 0.015, 0.08);
    blade.position.copy(p).addScaledVector(back, 0.06).add(V(x * 0.09, 0, 0));
    orientTo(blade, back);
    blade.rotateZ(x * 0.35);
    bodyStatic.add(blade);
  }
  // Collarbones.
  const sh = [-1, 1].map((x) => frame(0.86).p.clone().add(V(x * 0.16, 0.0, 0.02)));
  for (const x of [-1, 1]) {
    const c = limb(bone, 0.012, 0.01, 5);
    c.span(frame(0.9).p.clone().add(V(0, -0.03, 0.05)), sh[x < 0 ? 0 : 1]);
    bodyStatic.add(c);
  }

  // Torn-off waist: ragged skin strips and sinew hanging down.
  const waist = frame(0.02);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.14 + Math.random() * 0.14, 4), k % 3 ? skin : shadow);
    strip.position.copy(waist.p).add(V(Math.cos(a) * 0.08, -0.06, Math.sin(a) * 0.07));
    strip.rotation.x = Math.PI + (Math.random() - 0.5) * 0.4;
    bodyStatic.add(strip);
  }

  mergeStatic(bodyStatic);

  // Neck: thin, with tendons.
  const neckBase = frame(0.95).p.clone();
  const head = new THREE.Group();
  head.position.set(0, 0.66, 0.4);
  body.add(head);
  const neck = limb(skin, 0.035, 0.028);
  const tendons = [-1, 1].map(() => limb(bone, 0.009, 0.007, 4));
  body.add(neck, ...tendons);

  // Head: long narrow skull, cheekbones, sunken cheeks, nose slits.
  const skull = new THREE.Mesh(sphere, skin);
  skull.scale.set(0.095, 0.115, 0.125);
  skull.position.set(0, 0.03, -0.02);
  const cheekL = new THREE.Mesh(sphere, bone), cheekR = new THREE.Mesh(sphere, bone);
  for (const [c, x] of [[cheekL, -0.06], [cheekR, 0.06]]) { c.scale.set(0.025, 0.02, 0.03); c.position.set(x, -0.02, 0.08); }
  const brow = new THREE.Mesh(sphere, bone);
  brow.scale.set(0.085, 0.022, 0.035);
  brow.position.set(0, 0.055, 0.085);
  head.add(skull, cheekL, cheekR, brow);
  for (const x of [-0.04, 0.04]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), _darkMat);
    socket.scale.set(1, 0.9, 0.5);
    socket.position.set(x, 0.022, 0.1);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), _eyeMat);
    eye.position.set(x, 0.02, 0.113);
    const sunk = new THREE.Mesh(sphere, shadow); // hollow cheek
    sunk.scale.set(0.02, 0.03, 0.01);
    sunk.position.set(x * 1.3, -0.06, 0.085);
    head.add(socket, eye, sunk);
  }
  for (const x of [-0.008, 0.008]) {
    const slit = new THREE.Mesh(sphere, _darkMat);
    slit.scale.set(0.005, 0.016, 0.006);
    slit.position.set(x, -0.015, 0.122);
    head.add(slit);
  }

  // Mouth: a long dark gape that hangs far down past the chin.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.05, 0.08);
  head.add(jaw);
  const gums = new THREE.Mesh(sphere, new THREE.MeshLambertMaterial({ color: 0x2a1a1e }));
  gums.scale.set(0.036, 0.142, 0.03);
  gums.position.set(0, -0.12, 0.018);
  const mouth = new THREE.Mesh(sphere, _darkMat);
  mouth.scale.set(0.027, 0.13, 0.03);
  mouth.position.set(0, -0.12, 0.024);
  const lip = gums;
  const chin = new THREE.Mesh(sphere, bone);
  chin.scale.set(0.04, 0.02, 0.03);
  chin.position.set(0, -0.275, 0.0);
  const jawL = limb(bone, 0.01, 0.009, 5), jawR = limb(bone, 0.01, 0.009, 5);
  jawL.span(V(-0.07, 0.02, -0.04), V(-0.03, -0.27, 0.0));
  jawR.span(V(0.07, 0.02, -0.04), V(0.03, -0.27, 0.0));
  jaw.add(mouth, lip, chin, jawL, jawR);
  for (let k = 0; k < 14; k++) {
    const top = k < 7;
    const i = k % 7;
    const x = (i - 3) * 0.011;
    const len = 0.025 + (i === 1 || i === 5 ? 0.02 : 0) + Math.random() * 0.01;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.0045, len, 4), _toothMat);
    const edge = Math.sqrt(Math.max(0, 1 - (x / 0.04) ** 2));
    tooth.position.set(x * 0.85, top ? -0.12 + 0.135 * edge - len / 2 + 0.01 : -0.12 - 0.135 * edge + len / 2 - 0.01, 0.04);
    if (top) tooth.rotation.x = Math.PI;
    jaw.add(tooth);
  }

  mergeStatic(head);
  mergeStatic(jaw);

  // Arms: long, sinewy, knobby elbows, big clawed hands.
  const arms = [-1, 1].map((side) => {
    const upper = limb(skin, 0.038, 0.026);
    const fore = limb(skin, 0.026, 0.02);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.033, 8, 6), bone);
    const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), bone);
    const hand = makeClawHand(1.6);
    mergeStatic(hand);
    root.add(upper, fore, elbow, wrist, hand);
    return { side, upper, fore, elbow, wrist, hand };
  });

  let t = 0;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0);
  return {
    root,
    radius: 0.6 * size,
    size,
    update(dt, pos, heading, speed) {
      t += dt * (1.2 + speed * 2.2);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      body.position.z = Math.sin(t * 2) * 0.06 * moving;                      // lunge
      body.position.y = Math.abs(Math.sin(t)) * 0.04 * moving;
      body.scale.y = 1 + Math.sin(t * 0.9) * 0.015;                           // ragged breathing
      head.rotation.z = Math.sin(t * 0.7) * 0.18 + (Math.random() < 0.02 ? 0.25 : 0); // twitch
      head.rotation.x = -0.15 + Math.sin(t * 0.5) * 0.08;
      jaw.scale.y = 1 + 0.2 * Math.max(0, Math.sin(t * 1.1));                 // gape
      const nb = neckBase.clone().add(body.position);
      const hb = head.position.clone().add(body.position).add(V(0, -0.02, -0.08));
      neck.span(nb, hb);
      tendons[0].span(nb.clone().add(V(-0.03, 0, 0)), hb.clone().add(V(-0.03, -0.04, 0.02)));
      tendons[1].span(nb.clone().add(V(0.03, 0, 0)), hb.clone().add(V(0.03, -0.04, 0.02)));
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        const reach = (Math.sin(ph) + 1) / 2;
        const lift = Math.max(0, Math.cos(ph)) * 0.25 * moving;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        wr.set(A.side * 0.4, 0.04 + lift, 0.25 + reach * 0.9 * moving + (1 - moving) * 0.45);
        el.set(A.side * 0.52, 0.66 + lift * 0.5, (shW.z + wr.z) / 2 - 0.15);  // elbows jut up and out
        A.upper.span(shW, el);
        A.fore.span(el, wr);
        A.elbow.position.copy(el);
        A.wrist.position.copy(wr);
        A.hand.position.copy(wr);
        A.hand.rotation.set(0.2 - lift, Math.PI + A.side * 0.25, 0);
      }
    },
    // Put the hands where a real player's hands are (world positions or null).
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 0 : 1];
        if (!hw) continue;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        wr.copy(hw).applyMatrix4(inv);
        el.addVectors(shW, wr).multiplyScalar(0.5).add(V(A.side * 0.14, 0.16, -0.08));
        A.upper.span(shW, el);
        A.fore.span(el, wr);
        A.elbow.position.copy(el);
        A.wrist.position.copy(wr);
        A.hand.position.copy(wr);
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// ---- Survivor (tearable) -------------------------------------------------
export function makeSurvivor(ci = 0, size = 1) {
  const root = new THREE.Group();
  root.scale.setScalar(size);
  // Black, low-poly, legless monkey with glowing purple cracks, a pale grey
  // mask face with slanted eye holes and glowing white eyes, pale ear discs
  // and chest patch, and purple embers drifting up around it.
  const M = monkeyMaterials(ci);
  const fur = M.fur;
  const pale = M.mask;
  const blob = (detail = 1) => new THREE.IcosahedronGeometry(1, detail);
  const gore = organMats().flesh;

  // Rest positions (root space).
  const HEAD = V(0, 1.1, 0.06), CHEST = V(0, 0.84, 0), HIPS = V(0, 0.6, 0), NECK = V(0, 1.0, 0.03);

  const upper = new THREE.Group();
  const lower = new THREE.Group();
  const head = new THREE.Group();
  root.add(upper, lower, head);

  const chest = new THREE.Mesh(blob(), fur);
  chest.scale.set(0.3, 0.26, 0.25);
  chest.position.copy(CHEST);
  upper.add(chest);
  // Pale shield-shaped chest patch: wide top tapering to a point.
  const patch = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.03, 0.26, 6, 1), pale);
  patch.scale.set(1, 1, 0.35);
  patch.position.set(0, 0.82, 0.215);
  patch.rotation.x = -0.12;
  upper.add(patch);
  const neck = limb(fur, 0.09, 0.08, 6);
  upper.add(neck);
  const aura = makeAura(40, 0.42, 1.0, 0.35, M.crack);
  upper.add(aura);

  // No legs: the body just ends in a rounded bottom (it floats on its arms).
  const bottom = new THREE.Mesh(blob(), fur);
  bottom.scale.set(0.25, 0.17, 0.22);
  bottom.position.copy(HIPS);
  lower.add(bottom);

  // Head: faceted black skull with a pale skull-like face plate.
  const skull = new THREE.Mesh(blob(), fur);
  skull.scale.set(0.18, 0.165, 0.17);
  const maskTop = new THREE.Mesh(blob(1), pale); // wide brow/cheek part
  maskTop.scale.set(0.15, 0.085, 0.06);
  maskTop.position.set(0, 0.02, 0.13);
  const maskJaw = new THREE.Mesh(blob(1), pale); // narrower snout/jaw
  maskJaw.scale.set(0.09, 0.07, 0.06);
  maskJaw.position.set(0, -0.065, 0.145);
  head.add(skull, maskTop, maskJaw);
  for (const x of [-1, 1]) {
    // Big slanted eye holes (outer corners raised) with glowing eyes inside.
    const hole = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), M.socket);
    hole.scale.set(0.045, 0.03, 0.02);
    hole.position.set(x * 0.058, 0.03, 0.182);
    hole.rotation.set(0, x * 0.35, x * 0.45);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), M.eye);
    eye.scale.set(0.026, 0.014, 0.01);
    eye.position.set(x * 0.06, 0.03, 0.195);
    eye.rotation.copy(hole.rotation);
    // Nostril slits.
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), M.socket);
    nostril.scale.set(0.006, 0.012, 0.006);
    nostril.position.set(x * 0.018, -0.045, 0.2);
    // Pale round ear discs.
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 8), pale);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(x * 0.185, 0.02, 0);
    head.add(hole, eye, nostril, ear);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.007, 0.01), M.socket);
  mouth.position.set(0, -0.095, 0.2);
  head.add(mouth);
  head.position.copy(HEAD);

  // Hands are built in the grip frame (fingers along -Y, palm sideways);
  // turn them so the palm faces down and the fingers point forward.
  const handTurn = (side) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    V(0, side, 0), V(0, 0, -1), V(-side, 0, 0)));
  const arms = [-1, 1].map((side) => {
    const a = limb(fur, 0.075, 0.055, 6);
    const hand = makeMonkeyHand(1.8, ci, side);
    upper.add(a, hand);
    // Bloody shoulder stump, shown when the arm is ripped off.
    const stump = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), gore);
    stump.scale.set(0.07, 0.07, 0.07);
    stump.position.set(side * 0.31, 0.97, 0.04);
    stump.visible = false;
    upper.add(stump);
    return { side, a, hand, turn: handTurn(side), color: ci, handColor: ci, stump };
  });
  const _tilt = new THREE.Quaternion();

  // Gore stumps, shown once a part is torn off.
  const neckStump = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), gore);
  neckStump.rotation.x = -Math.PI / 2; neckStump.position.copy(NECK).add(V(0, 0.02, 0)); neckStump.visible = false;
  upper.add(neckStump);
  const headStump = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), gore);
  headStump.rotation.x = Math.PI / 2; headStump.position.set(0, -0.15, 0); headStump.visible = false;
  head.add(headStump);
  const waistTop = new THREE.Mesh(new THREE.CircleGeometry(0.24, 14), gore);
  waistTop.rotation.x = Math.PI / 2; waistTop.position.set(0, 0.71, 0); waistTop.visible = false;
  upper.add(waistTop);
  const waistBottom = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), gore);
  waistBottom.rotation.x = -Math.PI / 2; waistBottom.position.set(0, 0.71, 0); waistBottom.visible = false;
  lower.add(waistBottom);

  // Raw flesh stretching between the halves while they're pulled apart.
  const waistFlesh = limb(gore, 0.17, 0.17, 10);
  waistFlesh.visible = false;
  upper.add(waistFlesh);
  // Insides, built when a part is torn off (see detach).
  const insides = [];
  const addInside = (parent, obj, at) => { obj.position.copy(at); parent.add(obj); insides.push(obj); };

  let t = 0;
  const sh = V(0, 0, 0), hd = V(0, 0, 0);
  const torn = { head: false, lower: false };

  const self = {
    root,
    radius: 0.35 * size,
    size,
    torn,
    parts: { head, upper, lower },
    rest: { head: HEAD, chest: CHEST, hips: HIPS },

    // World position of a body point: 'head' | 'chest' | 'hips'.
    worldPoint(name, out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      if (name === 'head') return head.getWorldPosition(out);
      if (name === 'hips') return out.copy(HIPS).add(lower.position).applyMatrix4(root.matrixWorld);
      return out.copy(CHEST).applyMatrix4(root.matrixWorld);
    },

    // mode: 'walk' | 'collect' | 'held'
    update(dt, pos, heading, speed, mode = 'walk') {
      t += dt * (mode === 'held' ? 9 : 1.5 + speed * 2.5);
      if (mode !== 'held') {
        root.position.copy(pos);
        root.rotation.set(0, heading.lengthSq() > 0 ? Math.atan2(heading.x, heading.z) : root.rotation.y, 0);
      }
      const moving = mode === 'walk' ? Math.min(1, speed / 1.5) : 0;
      if (!torn.head) neck.span(NECK.clone().setY(0.95), head.position.clone().add(V(0, -0.1, 0)));
      else neck.span(NECK.clone().setY(0.95), NECK);
      // Body bobs as the arms swing it along (no legs).
      const bob = mode === 'walk' ? Math.abs(Math.sin(t)) * 0.06 * moving : 0;
      upper.position.y = bob; if (!torn.lower) lower.position.y = bob;
      if (!torn.head && mode !== 'held') head.position.y = HEAD.y + bob;
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        sh.set(A.side * 0.31, 0.97, 0.04);
        if (mode === 'collect') hd.set(A.side * 0.15, 0.75 + Math.sin(t * 6) * 0.03, 0.4);
        else if (mode === 'held') hd.set(A.side * 0.5, 0.9 + Math.sin(ph * 1.7) * 0.25, 0.2 + Math.cos(ph) * 0.2); // flailing
        else hd.set(A.side * 0.4, 0.07 + Math.max(0, Math.cos(ph)) * 0.25 * moving, 0.35 + Math.sin(ph) * 0.45 * moving);
        A.a.span(sh, hd);
        A.hand.position.copy(hd);
        // Palm down, fingers forward; tipped down when walking, up when grabbing.
        _tilt.setFromAxisAngle(_xAxis, mode === 'walk' ? 0.5 : -0.4);
        A.hand.quaternion.copy(_tilt).multiply(A.turn);
      }
      aura.tick(dt);
    },

    // Put the hands where a real player's hands are (world positions or null).
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 0 : 1];
        if (!hw) continue;
        sh.set(A.side * 0.31, 0.97, 0.04).add(upper.position);
        hd.copy(hw).applyMatrix4(inv);
        A.a.span(sh, hd);
        A.hand.position.copy(hd);
      }
    },

    // Hang the survivor from a hand at its chest; it wriggles.
    setHeld(handWorld, yaw) {
      // Wriggle around the point you're holding (its chest), not its feet.
      root.rotation.set(Math.sin(t * 0.8) * 0.15, yaw, Math.sin(t * 1.1) * 0.18);
      root.updateMatrix();
      const chestOffset = CHEST.clone().multiplyScalar(size).applyQuaternion(root.quaternion);
      root.position.copy(handWorld).sub(chestOffset);
    },

    // Pull a part ('head' | 'lower') toward a hand. Returns how far it's
    // stretched (m). The part follows the hand partway; the neck stretches.
    pull(name, handWorld, grabWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      const hl = handWorld.clone().applyMatrix4(inv);
      const gl = grabWorld.clone().applyMatrix4(inv);
      const d = hl.sub(gl);
      const stretch = d.length();
      if (name === 'head') head.position.copy(HEAD).addScaledVector(d, 0.85);
      else {
        lower.position.copy(d).multiplyScalar(0.6);
        // Flesh stretches (thinner as it stretches) between the halves.
        waistFlesh.visible = lower.position.length() > 0.03;
        waistFlesh.span(V(0, 0.73, 0), lower.position.clone().add(V(0, 0.69, 0)));
        const thin = Math.max(0.35, 1 - lower.position.length() * 2.2);
        waistFlesh.scale.x = waistFlesh.scale.z = thin;
      }
      return stretch;
    },

    resetPull() {
      head.position.copy(HEAD);
      lower.position.set(0, 0, 0);
      waistFlesh.visible = false;
    },

    // Tear a part off: it moves into the scene (keeping its world pose).
    detach(name, scene) {
      root.updateMatrixWorld(true);
      if (name === 'head') {
        torn.head = true;
        neckStump.visible = headStump.visible = true;
        // Spine and windpipe hanging out of the head; a bone stub and shreds at the neck.
        addInside(head, hangingSpine(6, 1), V(0, -0.14, -0.01));
        const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.05, 7), organMats().bone);
        addInside(upper, stub, NECK.clone().add(V(0, 0.03, -0.01)));
        for (let i = 0; i < 4; i++) {
          const shred = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), gore);
          shred.scale.set(0.02, 0.035, 0.02);
          addInside(upper, shred, NECK.clone().add(V((Math.random() - 0.5) * 0.09, 0.025, (Math.random() - 0.5) * 0.08)));
        }
        scene.attach(head);
        return head;
      }
      torn.lower = true;
      waistTop.visible = waistBottom.visible = true;
      waistFlesh.visible = false;
      // Upper half: ribs and spine showing, guts hanging out.
      addInside(upper, ribsAndSpine(0.21), V(0, 0.705, 0));
      addInside(upper, gutDangle(0.38), V(0.05, 0.7, 0.06));
      addInside(upper, gutDangle(0.26), V(-0.07, 0.7, 0.02));
      // Lower half: a coil of guts bulging out of the top, one loop spilling over the edge.
      const coil = gutCoil(1.4, 3);
      addInside(lower, coil, V(0, 0.73, 0));
      addInside(lower, gutDangle(0.2), V(0.2, 0.73, 0.06)); // spilling over the edge
      scene.attach(lower);
      return lower;
    },

    // Arms: k = 0 left, 1 right. ci = colour of the arm on that shoulder, or
    // -1 when it has been ripped off.
    armColor(k) { return arms[k].color; },
    setArm(k, c) {
      const A = arms[k];
      if (c >= 0 && c !== A.handColor) { // an arm of another colour
        const hand = makeMonkeyHand(1.8, c, A.side);
        hand.position.copy(A.hand.position); hand.quaternion.copy(A.hand.quaternion);
        upper.remove(A.hand); upper.add(hand); A.hand = hand; A.handColor = c;
        A.a.material = c === ci ? fur : monkeyMaterials(c).fur;
      }
      A.color = c;
      A.a.visible = A.hand.visible = c >= 0;
      A.stump.visible = c < 0;
    },
    armHandWorld(k, out = new THREE.Vector3()) { return arms[k].hand.getWorldPosition(out); },
    shoulderWorld(k, out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return out.set(arms[k].side * 0.31, 0.97, 0.04).add(upper.position).applyMatrix4(root.matrixWorld);
    },

    addTo(scene) { scene.add(root); },
    removeFrom(scene) {
      scene.remove(root);
      if (head.parent === scene) scene.remove(head);
      if (lower.parent === scene) scene.remove(lower);
    },
  };
  return self;
}

// A ripped-off monkey arm (for carrying around and putting back on).
// Origin at the middle of the arm; the torn shoulder end is +Y, the hand -Y.
export function makeLooseArm(ci = 0, size = 1) {
  const g = new THREE.Group();
  const M = monkeyMaterials(ci);
  const a = limb(M.fur, 0.075, 0.055, 6);
  a.span(V(0, 0.42, 0), V(0, -0.36, 0));
  const hand = makeMonkeyHand(1.8, ci, 1);
  hand.position.set(0, -0.38, 0);
  const flesh = organMats();
  const stump = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), flesh.flesh);
  stump.rotation.x = -Math.PI / 2; stump.position.y = 0.425;
  const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.06, 7), flesh.bone);
  bone.position.y = 0.45;
  g.add(a, hand, stump, bone);
  g.scale.setScalar(size);
  g.userData.color = ci;
  return g;
}
