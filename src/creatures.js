// HUSH: creature models with procedural animation.
//  - Pale monster: gaunt grey humanoid, TOP HALF ONLY, sunken glowing eyes,
//    gaping toothed jaw, very long clawed arms it drags itself along with.
//  - Survivor: dark gorilla-like body built from separable parts (head,
//    upper body, lower body) so the monster can tear it apart.
//  - Claw hand: what your own hands look like when you are the monster.
import { makeTrident } from './trident.js';
import { lifelike } from './lifelike.js';
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { organMats, ribsAndSpine, hangingSpine, gutDangle, gutCoil, crossSectionMat, stringCheese, cheeseMats, cheeseDangle, cheeseCoil, cheeseBundle, cheeseString } from './organs.js';
import { makeMinotaur } from './minotaur.js';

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

// Build 110: a soft, round arm: like limb() but plump in the middle and
// rounded off at both ends (a lathe along +y, stretched by span()).
function roundLimb(mat, r0, r1, seg = 20) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const y = i / 16, r = (r0 + (r1 - r0) * y) * (1 + 0.18 * Math.sin(Math.PI * y)) * Math.pow(Math.sin(Math.PI * Math.min(1, Math.min(y, 1 - y) * 6 + 0.12) / 2), 0.5);
    pts.push(new THREE.Vector2(r, y));
  }
  pts[0].x = 0.0001; pts[16].x = 0.0001;
  const geo = new THREE.LatheGeometry(pts, seg);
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
const _paleMatShared = () => _paleMat;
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
export function makeClawHand(scale = 1, skinMat = null) {
  mats();
  const g = new THREE.Group();
  const _paleMat = skinMat || _paleMatShared();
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
export const MONKEY_COLORS = [   // build 147: natural animal fur colours (crack = a light tint, used for name tags)
  { name: 'GREY', fur: '#7d7a76', crack: '#d8d4ce' },
  { name: 'CHARCOAL', fur: '#3a3735', crack: '#b8b2ac' },
  { name: 'BROWN', fur: '#5e4632', crack: '#d8c0a4' },
  { name: 'RUSSET', fur: '#7a4528', crack: '#e8b890' },
  { name: 'TAN', fur: '#a08462', crack: '#f0dcc0' },
  { name: 'GINGER', fur: '#84522c', crack: '#f4c490' },
  { name: 'CREAM', fur: '#cdc2ac', crack: '#fff4de' },
  { name: 'BLACK', fur: '#1f1d1c', crack: '#a8a4a0' },
]
export const colorIndex = (i) => ((Number(i) % MONKEY_COLORS.length) + MONKEY_COLORS.length) % MONKEY_COLORS.length || 0;
// Build 137: LOBBY LOOKS. A glow colour (0 = your colour's own) and a fur pattern, picked for
// free at the lobby computer. A "look code" packs them with the colour:
//   code = colour + 8 * (glow + 9 * pattern)
// so anything that only needs the colour (colorIndex) still works on a look code.
export const GLOWS = [
  { name: 'MATCHING', hex: null }, { name: 'RED', hex: '#ff3030' }, { name: 'ORANGE', hex: '#ff9a20' }, { name: 'YELLOW', hex: '#fff07a' },
  { name: 'LIME', hex: '#b6ff3a' }, { name: 'CYAN', hex: '#4ae0ff' }, { name: 'BLUE', hex: '#4a6aff' }, { name: 'PURPLE', hex: '#b45cff' }, { name: 'WHITE', hex: '#ffffff' },
];
export const PATTERNS = ['CRACKS', 'STRIPES', 'SPOTS', 'PATCHES'];
export const lookCode = (color, glow = 0, pattern = 0) => colorIndex(color) + 8 * ((glow % GLOWS.length) + GLOWS.length * (pattern % PATTERNS.length));
export function lookParts(code) {
  const c = Math.max(0, Math.floor(Number(code) || 0)), f = Math.floor(c / 8);
  return { color: colorIndex(c), glow: f % GLOWS.length, pattern: Math.floor(f / GLOWS.length) % PATTERNS.length };
}

const _monkeyMats = new Map();
// Pale face skin: soft blotchy tone, tiny pores and fine wrinkles (colour +
// bump map), slightly glossy like real skin.
let _skin = null;
function skinMaterial() {
  if (_skin) return _skin;
  const S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = b.height = S;
  const h = b.getContext('2d');
  g.fillStyle = '#d4cfcc'; g.fillRect(0, 0, S, S);   // (build 144: paler)
  h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { // blotches (warmer and cooler patches)
    const x = Math.random() * S, y = Math.random() * S, r = 10 + Math.random() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, Math.random() < 0.5 ? 'rgba(200,150,160,0.18)' : 'rgba(140,140,170,0.14)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2600; i++) { // pores
    const x = Math.random() * S, y = Math.random() * S;
    g.fillStyle = `rgba(80,60,70,${0.05 + Math.random() * 0.12})`; g.fillRect(x, y, 1, 1);
    h.fillStyle = 'rgba(0,0,0,0.5)'; h.fillRect(x, y, 1, 1);
  }
  h.strokeStyle = 'rgba(0,0,0,0.25)'; h.lineWidth = 0.7;
  for (let i = 0; i < 90; i++) { // fine wrinkles
    const x = Math.random() * S, y = Math.random() * S;
    h.beginPath(); h.moveTo(x, y); h.quadraticCurveTo(x + 6, y + (Math.random() - 0.5) * 4, x + 10 + Math.random() * 10, y + (Math.random() - 0.5) * 3); h.stroke();
  }
  const t = (cv, srgb) => { const x = new THREE.CanvasTexture(cv); if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  // build 144: SPECKLED, like felt or stone: lots of little grey speckles and tiny pits
  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 0.6 + Math.random() * (Math.random() < 0.15 ? 2.4 : 1.2);
    g.fillStyle = `rgba(${70 + Math.random() * 40},${66 + Math.random() * 40},${72 + Math.random() * 40},${0.35 + Math.random() * 0.45})`;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    h.fillStyle = 'rgba(0,0,0,0.6)'; h.beginPath(); h.arc(x, y, r * 0.9, 0, 7); h.fill();
  }
  _skin = new THREE.MeshStandardMaterial({ map: t(c, true), bumpMap: t(b), bumpScale: 1.6, roughness: 0.85, metalness: 0 });
  return _skin;
}

let _lemurIris = null;
function lemurIris() { return (_lemurIris ||= irisMaterial(0xf59a1a)); }
// An eye's iris: radial fibres in the player's glow colour, darker rim.
function irisMaterial(hex) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const col = new THREE.Color(hex);
  const rgb = (k) => `rgb(${(col.r * 255 * k) | 0},${(col.g * 255 * k) | 0},${(col.b * 255 * k) | 0})`;
  const gr = g.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
  gr.addColorStop(0, rgb(1)); gr.addColorStop(0.7, rgb(0.6)); gr.addColorStop(0.92, rgb(0.25)); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) {
    const a = Math.random() * Math.PI * 2, r0 = 12 + Math.random() * 10, r1 = 36 + Math.random() * 26;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.3)';
    g.lineWidth = 0.6 + Math.random();
    g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
    g.lineTo(S / 2 + Math.cos(a) * r1, S / 2 + Math.sin(a) * r1); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.1, fog: false });   // (build 143: no glow)
}

// Build 144: PLUSH FUR. A soft, fuzzy glow of lighter fur round the edges of the body, where
// you look across the fur (like a soft toy), added in the shader (costs almost nothing).
function plush(mat, furHex) {
  const fuzz = new THREE.Color(furHex).lerp(new THREE.Color(0xffffff), 0.45).multiplyScalar(0.55);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFuzz = { value: fuzz };
    sh.fragmentShader = 'uniform vec3 uFuzz;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
      'float fz = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n outgoingLight += uFuzz * pow(fz, 1.8);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'plush';
  return mat;
}
// Build 145: REAL 3D FUR. Each furry part gets FUR_LAYERS see-through "shells" drawn just outside
// it, each pushed a little further out along the surface. A noise texture cuts each shell to dots
// that get sparser towards the tips, so you see thousands of little fur strands standing up.
// Only drawn on monkeys near you (see furShellsNear in main.js).
export const FUR_LAYERS = 6, FUR_LEN = 0.022;
let _furNoise = null;
function furNoise() {
  if (_furNoise) return _furNoise;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = Math.random() ** 0.8 * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return (_furNoise = t);
}
const _shellMats = new Map();
function shellMats(fur, len = FUR_LEN) {
  const key = fur.uuid + '|' + len;
  if (_shellMats.has(key)) return _shellMats.get(key);
  const list = [];
  for (let k = 1; k <= FUR_LAYERS; k++) {
    const h = k / FUR_LAYERS;
    const m = new THREE.MeshStandardMaterial({ map: fur.map, roughness: 1, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uLayer = { value: h }; sh.uniforms.uLen = { value: len }; sh.uniforms.uNoise = { value: furNoise() };
      sh.vertexShader = 'uniform float uLayer; uniform float uLen;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n mvPosition.xyz += normalize(transformedNormal) * uLen * uLayer; mvPosition.y -= uLen * uLayer * uLayer * 0.35;\n gl_Position = projectionMatrix * mvPosition;');
      sh.fragmentShader = 'uniform float uLayer; uniform sampler2D uNoise;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n float fn = texture2D(uNoise, vMapUv * vec2(18.0, 18.0)).r / 255.0 * 255.0;\n if (fn < uLayer * 0.92 + 0.05) discard;\n diffuseColor.rgb *= 0.55 + 0.6 * uLayer;');
    };
    m.customProgramCacheKey = () => 'furshell';
    list.push(m);
  }
  _shellMats.set(key, list);
  return list;
}
// Give a furry mesh its fur shells (children, so they follow every move and stretch it makes).
function addFur(mesh, fur, shells, len = FUR_LEN) {
  for (const m of shellMats(fur, len)) { const s = new THREE.Mesh(mesh.geometry, m); s.userData.furShell = true; mesh.add(s); shells.push(s); }
}
// Build 146: THE LEMUR. White fur (face, belly, tail rings) and black (snout, eye patches).
let _lemur = null;
function lemurMats() {
  if (_lemur) return _lemur;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#e9e5de'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8000; i++) { const x = Math.random() * 256, y = Math.random() * 256, l = 3 + Math.random() * 7, a = Math.PI / 2 + (Math.random() - 0.5) * 2.2; g.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,85,80'},${0.05 + Math.random() * 0.15})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _lemur = {
    white: plush(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: 1 }), 0xe9e5de),
    black: new THREE.MeshStandardMaterial({ color: 0x141214, roughness: 0.55 }),
    nose: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.2 }),
    iris: null,
  };
  return _lemur;
}
export function monkeyMaterials(code = 0) {
  const L = lookParts(code), key = lookCode(L.color, L.glow, L.pattern), ci = L.color;
  if (_monkeyMats.has(key)) return _monkeyMats.get(key);
  const base = MONKEY_COLORS[ci], col = { ...base, crack: GLOWS[L.glow].hex || base.crack };
  // build 147: patterns are painted in a darker shade of your own fur, so they blend in
  const mark = '#' + new THREE.Color(base.fur).multiplyScalar(0.5).getHexString();
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = col.fur; g.fillRect(0, 0, 256, 256);
  // Fur: thousands of short, slightly curved strands in lighter and darker
  // tones, mostly running downwards, plus a matching height map for bumps.
  const bc = document.createElement('canvas');
  bc.width = bc.height = 256;
  const bg = bc.getContext('2d');
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {   // build 144: plush, fluffy fur: more strands, going every which way
    const x = Math.random() * 256, y = Math.random() * 256, len = 3 + Math.random() * 8;
    const a = Math.PI / 2 + (Math.random() - 0.5) * 2.2, bend = (Math.random() - 0.5) * 5;
    const light = Math.random() < 0.45;
    const ex = x + Math.cos(a) * len + bend, ey = y + Math.sin(a) * len;
    g.strokeStyle = `rgba(${light ? '255,255,255' : '0,0,0'},${0.04 + Math.random() * 0.14})`;
    g.lineWidth = 0.6 + Math.random() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + bend, y + len / 2, ex, ey); g.stroke();
    bg.strokeStyle = light ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)';
    bg.lineWidth = 0.8;
    bg.beginPath(); bg.moveTo(x, y); bg.quadraticCurveTo(x + bend, y + len / 2, ex, ey); bg.stroke();
  }
  // Glowing cracks: jagged branching lines, drawn on both the colour map and
  // the emissive map (so only the cracks glow).
  const ec = document.createElement('canvas');
  ec.width = ec.height = 256;
  const eg = ec.getContext('2d');
  eg.fillStyle = '#000'; eg.fillRect(0, 0, 256, 256);
  if (L.pattern === 0) {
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
      ctx.strokeStyle = mark; ctx.lineCap = 'round'; ctx.shadowBlur = 0;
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
  } else {
    // Build 137 patterns, glowing like the cracks (drawn on the colour and the glow map).
    for (const ctx of [g, eg]) { ctx.strokeStyle = ctx.fillStyle = mark; ctx.shadowBlur = 0; ctx.lineCap = 'round'; }
    if (L.pattern === 1) {   // STRIPES: jagged tiger stripes running round the body
      for (let i = 0; i < 9; i++) {
        const y0 = (i + Math.random() * 0.4) * 28, w = 3 + Math.random() * 4, pts = [];
        for (let x = -10; x <= 266; x += 16) pts.push([x, y0 + (Math.random() - 0.5) * 14]);
        for (const ctx of [g, eg]) { ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
      }
    } else if (L.pattern === 2) {   // SPOTS: glowing rings and dots
      for (let i = 0; i < 26; i++) {
        const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 11, ring = Math.random() < 0.6;
        for (const ctx of [g, eg]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (ring) { ctx.lineWidth = 2 + Math.random() * 2; ctx.stroke(); } else ctx.fill(); }
      }
    } else {   // PATCHES: big lighter patches of fur with thin glowing edges
      for (let i = 0; i < 9; i++) {
        const x = Math.random() * 256, y = Math.random() * 256, r = 18 + Math.random() * 30, pts = [];
        for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, rr = r * (0.7 + Math.random() * 0.5); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
        const path = (ctx) => { ctx.beginPath(); pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); };
        g.save(); g.shadowBlur = 0; g.fillStyle = 'rgba(0,0,0,0.16)'; path(g); g.fill(); g.restore();
        for (const ctx of [g, eg]) { ctx.lineWidth = 2; path(ctx); ctx.stroke(); }
      }
    }
  }
  const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const mats = {
    fur: plush(new THREE.MeshStandardMaterial({ map: tex(c), bumpMap: tex(bc), bumpScale: 3.2, roughness: 1, metalness: 0,
      emissive: 0x000000 }), col.fur),   // build 143: no glow on the players (the cracks/patterns are plain markings now)
    mask: skinMaterial(),
    socket: new THREE.MeshBasicMaterial({ color: MONKEY.socket }),
    // build 142: glossy dark glass eyes that catch the light (our own look: a thin ring of your glow colour stays)
    eye: new THREE.MeshPhongMaterial({ color: 0x0b0b12, specular: 0xffffff, shininess: 220, emissive: 0x050508 }),
    rim: new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.85 }),
    iris: irisMaterial(col.crack),
    lip: new THREE.MeshStandardMaterial({ color: 0x4a2a30, roughness: 0.35 }),
    earIn: new THREE.MeshStandardMaterial({ color: 0x9a7080, roughness: 0.6 }),
    shine: new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }),
    crack: new THREE.Color(col.crack),
  };
  _monkeyMats.set(key, mats);
  return mats;
}

// Make the glowing cracks pulse (call once per frame).
export function pulseMonkeyGlow(t) {
  // build 143: the players don't glow any more (kept so callers still work)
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
// Grey skin for fingers and palms, smudged with dried blood.
let _handSkin;
function handSkin() {
  if (_handSkin) return _handSkin;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#9a979d'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,55,60' : '220,218,224'},${Math.random() * 0.1})`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 4, 0, Math.PI * 2); g.fill(); }
  // A few soft, dark blood smears.
  for (let i = 0; i < 3; i++) {
    const x = Math.random() * 128, y = Math.random() * 128, r = 10 + Math.random() * 10;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(110,8,10,0.85)'); grad.addColorStop(0.6, 'rgba(120,12,14,0.5)'); grad.addColorStop(1, 'rgba(120,12,14,0)');
    g.fillStyle = grad;
    g.save(); g.translate(x, y); g.rotate(Math.random() * 3); g.scale(1, 0.45); g.translate(-x, -y);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _handSkin = new THREE.MeshLambertMaterial({ map: t });
  return _handSkin;
}

export function makeMonkeyHand(scale = 1, ci = 0, side = 1) {
  const { fur } = monkeyMaterials(ci);
  const skin = handSkin();
  const g = new THREE.Group();
  const P = (x, y, z) => V(x * side, y, z);   // mirror across the palm for the left hand
  const palmOut = P(-1, 0, 0);                 // direction the palm faces
  const ball = (r, at, mat = skin) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat); m.position.copy(at); g.add(m); return m; };
  // A smooth rounded segment between two points.
  const capsule = (a, b, r, mat = skin) => {
    const d = b.clone().sub(a), len = d.length();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len), 4, 10), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, d.divideScalar(len || 1));
    g.add(m);
    return m;
  };

  // Palm: a rounded slab, fur on the back, grey skin on the palm side.
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), fur);
  palm.scale.set(0.02, 0.05, 0.042);
  g.add(palm);
  const palmPad = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin);
  palmPad.scale.set(0.012, 0.046, 0.039);
  palmPad.position.copy(P(-0.01, -0.003, 0.001));
  g.add(palmPad);
  // Fur cuff at the wrist.
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.045, 12), fur);
  cuff.scale.set(0.75, 1, 1.1);
  cuff.position.set(0, 0.062, 0);
  g.add(cuff);

  // A finger: smooth grey segments that curl towards the palm. Every knuckle
  // is a joint, so the hand can close into a fist (setCurl).
  const joints = [];
  const digit = (base, dir, lens, r0, bend, fist) => {
    let parent = g, at = base.clone(), d = dir.clone().normalize(), r = r0;
    ball(r * 1.05, at);
    lens.forEach((len, k) => {
      d.addScaledVector(palmOut, bend).normalize();
      const joint = new THREE.Group();
      joint.position.copy(at);
      parent.add(joint);
      // Each knuckle bends the finger towards the palm.
      joints.push({ joint, axis: d.clone().cross(palmOut).normalize(), max: fist[k] });
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len), 4, 10), skin);
      seg.position.copy(d).multiplyScalar(len / 2);
      seg.quaternion.setFromUnitVectors(UP, d);
      joint.add(seg);
      parent = joint;
      at = d.clone().multiplyScalar(len);   // next knuckle, in this joint's space
      r *= 0.92;
    });
  };
  // Two thick fingers and a thick thumb (3 in all, cartoon-style).
  const FIST = [1.45, 1.6, 1.2];
  digit(P(-0.002, -0.046, -0.016), V(0, -1, -0.06), [0.05, 0.039, 0.03], 0.019, 0.18, FIST);
  digit(P(-0.002, -0.046, 0.019), V(0, -1, 0.08), [0.048, 0.037, 0.029], 0.0185, 0.18, FIST);
  // Thumb: from the side of the palm, out and forward; it folds over the fingers.
  digit(P(-0.006, -0.004, -0.036), P(-0.35, -0.7, -0.62), [0.038, 0.032], 0.019, 0.12, [0.7, 0.8]);
  // 0 = open hand, 1 = tight fist.
  g.curl = 0;
  g.setCurl = (v) => {
    v = Math.max(0, Math.min(1, v));
    if (Math.abs(v - g.curl) < 0.002) return;
    g.curl = v;
    for (const j of joints) j.joint.quaternion.setFromAxisAngle(j.axis, j.max * v);
  };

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

// Build 106: the Pale One's new look (from the player's concept art): a
// smooth grey crawling bust, no legs, a bald round head with tall red pointed
// ears, no eyes, a huge grin of sharp teeth, and blood that gets thicker down
// the arms until the big clawed hands are all red. Low-poly, blotchy texture.
let _bloodMats;
// Build 109: more lifelike. Smooth 256 px painted skin (soft mottling, faint
// veins, smeared blood) instead of blocky pixels, wet shiny wounds.
function paintSkin(g, W, H, base, bloodAmount, rnd) {
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const soft = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (let k = 0; k < 260; k++) soft(rnd() * W, rnd() * H, 6 + rnd() * 30, rnd() < 0.5 ? '40,44,42' : '150,155,150', 0.12);   // uneven skin
  for (let k = 0; k < 1800; k++) { g.fillStyle = `rgba(30,30,30,${rnd() * 0.12})`; g.fillRect(rnd() * W, rnd() * H, 1, 1); }      // pores
  g.lineWidth = 1.2;
  for (let k = 0; k < 10; k++) {   // veins
    let x = rnd() * W, y = rnd() * H; g.strokeStyle = 'rgba(60,40,70,0.22)'; g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 9; i++) { x += (rnd() - 0.5) * 26; y += rnd() * 20; g.lineTo(x, y); } g.stroke();
  }
  for (let k = 0; k < 40 * bloodAmount; k++) {   // smeared, dried and fresh blood
    const x = rnd() * W, y = rnd() * H, r = 8 + rnd() * 34;
    soft(x, y, r, rnd() < 0.5 ? '110,10,16' : '70,6,10', 0.5 + rnd() * 0.4);
    if (rnd() < 0.5) { g.strokeStyle = `rgba(90,8,12,${0.4 + rnd() * 0.4})`; g.lineWidth = 2 + rnd() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 8, y + 20 + rnd() * 50); g.stroke(); }   // runs
  }
}
const seeded = (seed) => { let r = seed; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; };
function canvasTexMap(W, H, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  draw(c.getContext('2d'), W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; else t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function bloodMats() {
  if (_bloodMats) return _bloodMats;
  const skinTex = (amount, base, seed) => canvasTexMap(256, 256, (g, W, H) => paintSkin(g, W, H, base, amount, seeded(seed)));
  const M = (map, shine = 8) => new THREE.MeshPhongMaterial({ map, shininess: shine, specular: 0x1a1a1a });
  _bloodMats = {
    skin: M(skinTex(0.5, '#6c716c', 7)),
    stained: M(skinTex(2.2, '#646964', 19), 18),
    red: M(skinTex(3, '#4e0a10', 31), 30),
    gum: new THREE.MeshPhongMaterial({ color: 0x4a0a0e, shininess: 40 }),
    flesh: new THREE.MeshPhongMaterial({ color: 0x8a1e2a, shininess: 60, specular: 0x552222 }),    // raw, wet wound edges
    flesh2: new THREE.MeshPhongMaterial({ color: 0xb04050, shininess: 50, specular: 0x552222 }),   // torn pink tissue
    hole: new THREE.MeshPhongMaterial({ color: 0x1e0204, emissive: 0x0e0002, shininess: 90, specular: 0x441111 }),
    soak: new THREE.MeshPhongMaterial({ color: 0x4a060a, shininess: 70, specular: 0x331111 }),     // blood soaked round a wound
    bone: new THREE.MeshPhongMaterial({ color: 0xd8ccb4, shininess: 20 }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x140406 }),
    tooth: new THREE.MeshPhongMaterial({ color: 0xe8d8c4, shininess: 60 }),
  };
  return _bloodMats;
}

// An open wound on a surface: a raw flesh rim, a dark hole, sometimes bone
// showing, and blood running down. pos/normal in the parent's space; len
// along `along`. Adds plain meshes so a merge (mergeStatic) can join them.
function addWound(parent, B, pos, normal, along, len, wid, rnd, drip = true, opts = {}) {
  const n = normal.clone().normalize(), a = along.clone().addScaledVector(n, -along.dot(n)).normalize();
  const b = new THREE.Vector3().crossVectors(a, n);   // (b, a, n) must be right-handed
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b, a, n));
  const blob = new THREE.IcosahedronGeometry(1, 1);
  const put = (mat, geo, off, sx, sy, sz, da = 0, db = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(pos).addScaledVector(n, off).addScaledVector(a, da).addScaledVector(b, db); m.quaternion.copy(q); m.scale.set(sx, sy, sz); parent.add(m); return m; };
  if (opts.soak) put(B.soak, blob, -0.008, wid * 1.8, len * 1.3, 0.016);           // blood soaked into the skin around it
  // Torn, swollen edges: a few lumps of raw flesh round the opening.
  for (let k = 0; k < 6; k++) { const ang = (k / 6) * Math.PI * 2; put(k % 2 ? B.flesh : B.flesh2, blob, -0.004, wid * (0.35 + rnd() * 0.2), len * (0.3 + rnd() * 0.15), 0.022, Math.sin(ang) * len * 0.62, Math.cos(ang) * wid * 0.62); }
  put(B.flesh, blob, -0.006, wid, len, 0.02);
  put(B.hole, blob, 0.002, wid * 0.62, len * 0.85, 0.016);                         // the deep wet opening
  if (opts.ribs) for (let k = 0; k < opts.ribs; k++) put(B.bone, new THREE.CylinderGeometry(1, 1, 1, 8), 0.01, 0.009, wid * 1.3, 0.009, (k - (opts.ribs - 1) / 2) * len * 0.42 / opts.ribs * 2.2).rotateZ(Math.PI / 2);   // ribs across the hole
  else if (opts.bone || rnd() < 0.35) put(B.bone, blob, 0.01, wid * (opts.bone ? 0.3 : 0.16), len * (opts.bone ? 0.6 : 0.45), 0.012);   // bone showing through   // bone showing through
  if (drip) for (let k = 0; k < 2; k++) put(B.soak, blob, -0.006, wid * (0.18 + rnd() * 0.12), len * (0.4 + rnd() * 0.3), 0.012, -len * (0.9 + rnd() * 0.2), (rnd() - 0.5) * wid);   // blood running down
}

export function makePaleMonster(size = 1) {
  mats();
  const B = bloodMats();
  const skin = B.skin, bone = B.skin;
  const root = new THREE.Group();   // floor position + facing
  root.scale.setScalar(size);
  const body = new THREE.Group();   // lunges/bobs while crawling
  root.add(body);
  const bodyStatic = new THREE.Group(); // merged after building
  body.add(bodyStatic);

  // A gently arched spine: rounded bottom (back, low) -> chest -> shoulders -> neck.
  const spine = new THREE.CatmullRomCurve3([
    V(0, 0.36, -0.3), V(0, 0.56, -0.24), V(0, 0.72, -0.08), V(0, 0.76, 0.08), V(0, 0.72, 0.2),
  ]);
  const frame = (t) => {
    const p = spine.getPoint(t), tan = spine.getTangent(t).normalize();
    const side = V(1, 0, 0);
    const back = new THREE.Vector3().crossVectors(tan, side).normalize();
    return { p, tan, back, side };
  };
  const orientTo = (m, dir) => m.quaternion.setFromUnitVectors(UP, dir);

  // Torso: low-poly ellipsoids, a narrow rounded bottom widening to broad shoulders.
  const torsoR = (t) => {
    if (t < 0.12) return [0.09 + t * 0.4, 0.09];      // the rounded stump at the bottom
    if (t < 0.5) return [0.13 + (t - 0.12) * 0.2, 0.1];
    if (t < 0.82) return [0.2, 0.115];                // chest
    return [0.2 - (t - 0.82) * 0.5, 0.1];             // shoulders into the neck
  };
  const lowSphere = new THREE.IcosahedronGeometry(1, 2);
  // The wounds on the body (decided first so the skin can be painted round them).
  const wrnd = seeded(1234567), torsoWounds = [];
  for (let k = 0; k < 9; k++) torsoWounds.push({ t: 0.18 + wrnd() * 0.66, th: wrnd() * Math.PI * 2, len: 0.06 + wrnd() * 0.06, wid: 0.03 + wrnd() * 0.03, slant: (wrnd() - 0.5) * 1.6 });
  torsoWounds.push({ t: 0.5, th: Math.PI * 1.5, len: 0.15, wid: 0.09, slant: 0, ribs: 4 });   // the belly torn open, ribs showing
  const torsoTex = canvasTexMap(512, 512, (g, W, H) => {
    const rnd = seeded(4242);
    paintSkin(g, W, H, '#6c716c', 1.2, rnd);
    // Blood soaked from the mouth down the throat and chest (the underside, u = 0.75).
    for (let k = 0; k < 60; k++) {
      const v = 1 - rnd() * 0.75, spread = 0.1 + (v - 0.25) * 0.12, u = 0.75 + (rnd() - 0.5) * spread * 2;
      const x = u * W, y = (1 - v) * H, r = 20 + rnd() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${80 + rnd() * 40},6,12,0.75)`); gr.addColorStop(1, 'rgba(80,6,12,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const w of torsoWounds) {   // a dark wet halo round every wound
      const x = ((w.th / (Math.PI * 2)) % 1) * W, y = (1 - w.t / 0.92) * H, r = (w.len + w.wid) * 900;
      for (const dx of [-W, 0, W]) { const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); gr.addColorStop(0, 'rgba(60,4,8,0.9)'); gr.addColorStop(0.6, 'rgba(90,8,14,0.5)'); gr.addColorStop(1, 'rgba(90,8,14,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y - r, r * 2, r * 2); }
    }
  }, false);
  const torsoMat = new THREE.MeshPhongMaterial({ map: torsoTex, shininess: 10, specular: 0x1a1a1a });
  {
    // One smooth body: rings of 10 sides swept along the spine, closed at both ends.
    const N = 24, SIDES = 16, pos = [], uv = [], idx = [];
    for (let k = 0; k <= N; k++) {
      const t = (k / N) * 0.92, { p, tan, back, side } = frame(t);
      const end = Math.min(1, Math.sin(Math.min(1, t / 0.12) * Math.PI / 2) + 0.25);   // round the bottom off
      const [rx, rz] = torsoR(t);
      for (let a = 0; a <= SIDES; a++) {
        const th = (a / SIDES) * Math.PI * 2;
        const q = p.clone().addScaledVector(back, -0.02).addScaledVector(side, Math.cos(th) * rx * end).addScaledVector(back, Math.sin(th) * rz * 1.05 * end);
        pos.push(q.x, q.y, q.z); uv.push(a / SIDES, t / 0.92);
      }
    }
    for (let k = 0; k < N; k++) for (let a = 0; a < SIDES; a++) { const r0 = k * (SIDES + 1) + a, r1 = r0 + SIDES + 1; idx.push(r0, r0 + 1, r1, r0 + 1, r1 + 1, r1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    geo.computeVertexNormals();
    bodyStatic.add(new THREE.Mesh(geo, torsoMat));
    for (const t of [0.0, 0.92]) { const { p, back } = frame(t); const [rx, rz] = torsoR(t); const cap = new THREE.Mesh(lowSphere, skin); cap.scale.set(rx * (t ? 1 : 0.32), 0.06, rz * (t ? 1 : 0.32)); cap.position.copy(p).addScaledVector(back, -0.02); bodyStatic.add(cap); }
  }
  // Round shoulders.
  const sh = [-1, 1].map((x) => frame(0.84).p.clone().add(V(x * 0.21, -0.01, 0.0)));
  for (const p of sh) { const m = new THREE.Mesh(lowSphere, skin); m.scale.setScalar(0.085); m.position.copy(p); bodyStatic.add(m); }
  // Build 108: a bunch of open wounds all over the body (the same ones every time).
  {
    const rnd = seeded(777);
    for (const w of torsoWounds) {
      const { p, tan, back, side } = frame(w.t), [rx, rz] = torsoR(w.t);
      const pos = p.clone().addScaledVector(back, -0.02).addScaledVector(side, Math.cos(w.th) * rx).addScaledVector(back, Math.sin(w.th) * rz * 1.05);
      const nrm = side.clone().multiplyScalar(Math.cos(w.th) / rx).addScaledVector(back, Math.sin(w.th) / rz);
      const slant = tan.clone().applyAxisAngle(nrm.clone().normalize(), w.slant);
      addWound(bodyStatic, B, pos, nrm, slant, w.len, w.wid, rnd, true, { ribs: w.ribs });
    }
    for (const x of [-1, 1]) addWound(bodyStatic, B, sh[x < 0 ? 0 : 1].clone().add(V(0, 0.075, -0.02)), V(x * 0.4, 1, -0.2), V(0, 0, 1), 0.06, 0.035, rnd, true, { soak: true });   // torn shoulders
  }
  mergeStatic(bodyStatic);

  // Neck: short and thick.
  const neckBase = frame(0.95).p.clone();
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.36);
  body.add(head);
  const neck = limb(B.stained, 0.06, 0.055, 12);
  const tendons = [-1, 1].map(() => limb(skin, 0.02, 0.018, 4));
  body.add(neck, ...tendons);

  // Head: a big smooth bald skull, no eyes.
  const skull = new THREE.Mesh(lowSphere, skin);
  skull.scale.set(0.13, 0.15, 0.14);
  skull.position.set(0, 0.04, 0);
  head.add(skull);
  // Tall red pointed ears, sticking up and out like horns.
  for (const x of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), B.red);
    ear.position.set(x * 0.13, 0.13, -0.02);
    ear.rotation.set(-0.15, 0, -x * 0.55);
    ear.scale.set(1, 1, 0.45);
    head.add(ear);
  }

  // A split in the scalp and a gash on the side of the head (build 108).
  { let r = 99; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    addWound(head, B, V(0.03, 0.18, -0.03), V(0.2, 1, -0.2), V(0, 0, 1), 0.09, 0.035, rnd, true, { soak: true });
    addWound(head, B, V(-0.12, 0.05, -0.04), V(-1, 0.2, -0.1), V(0.1, 1, 0.3), 0.07, 0.03, rnd, true, { soak: true }); }
  // The mouth IS the face: one huge grin from ear to ear and from the brow to
  // the chin, packed with two rows of long sharp teeth.
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.0, 0.07);
  head.add(jaw);
  const gums = new THREE.Mesh(lowSphere, B.gum); gums.scale.set(0.13, 0.115, 0.07); gums.position.set(0, 0.02, 0.0);
  const mouth = new THREE.Mesh(lowSphere, B.mouth); mouth.scale.set(0.118, 0.1, 0.07); mouth.position.set(0, 0.02, 0.012);
  const chin = new THREE.Mesh(lowSphere, B.stained); chin.scale.set(0.12, 0.05, 0.08); chin.position.set(0, -0.1, -0.03);
  jaw.add(gums, mouth, chin);
  const lip = gums;
  for (const top of [true, false]) {
    for (let i = 0; i < 13; i++) {
      const u = (i - 6) / 6, x = u * 0.105, len = 0.045 + (1 - Math.abs(u)) * 0.03;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.011, len, 4), B.tooth);
      const edge = Math.sqrt(Math.max(0, 1 - u * u * 0.85));   // the teeth follow the oval of the mouth
      tooth.position.set(x, 0.02 + (top ? 0.095 * edge - len / 2 : -0.095 * edge + len / 2), 0.075 - Math.abs(u) * 0.04);
      if (top) tooth.rotation.x = Math.PI;
      jaw.add(tooth);
    }
  }
  // Blood dripping from the mouth.
  for (const x of [-0.1, 0.09, -0.03]) { const d = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 4), B.red); d.position.set(x, -0.085, 0.05); d.rotation.x = Math.PI; jaw.add(d); }

  mergeStatic(head);
  mergeStatic(jaw);

  // Arms: long, sinewy, knobby elbows, big clawed hands.
  const arms = [-1, 1].map((side) => {
    const upper = limb(skin, 0.055, 0.04, 12);
    const fore = limb(B.stained, 0.042, 0.034, 12);
    const elbow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 2), B.stained);
    const wrist = new THREE.Mesh(new THREE.IcosahedronGeometry(0.038, 2), B.red);
    { let r = 777 + side * 31; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
      for (const [lm, rad, n] of [[upper, 0.05, 2], [fore, 0.04, 2]]) for (let k = 0; k < n; k++) {
        const th = rnd() * Math.PI * 2, y = 0.2 + rnd() * 0.6;
        addWound(lm, B, V(Math.cos(th) * rad, y, Math.sin(th) * rad), V(Math.cos(th), 0, Math.sin(th)), V(0, 1, 0), 0.2, 0.04, rnd, false, { soak: true });   // stretched with the arm
      } }
    const hand = makeClawHand(2.0, B.red);
    hand.traverse((o) => { if (o.isMesh) o.material = B.red; });   // red claws too
    mergeStatic(hand);
    root.add(upper, fore, elbow, wrist, hand);
    return { side, upper, fore, elbow, wrist, hand };
  });

  let t = 0;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0);
  return {
    root,
    slots: { head, hc: V(0, 0.04, 0), hr: 0.15, body, neck: V(0, 0.7, 0.26), sw: 0.24 },
    radius: 0.6 * size,
    size,
    head: V(0, 0.74, 0.36),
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
      jaw.scale.y = 1 + 0.12 * Math.max(0, Math.sin(t * 1.1));                // gape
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
        const hw = handsWorld[A.side < 0 ? 1 : 0];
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
  const gore = cheeseMats().cheese;   // (build 140) torn survivors show melted cheese, not flesh

  // Rest positions (root space).
  const HEAD = V(0, 1.1, 0.06), CHEST = V(0, 0.84, 0), HIPS = V(0, 0.6, 0), NECK = V(0, 1.0, 0.03);

  const upper = new THREE.Group();
  const lower = new THREE.Group();
  const head = new THREE.Group();
  root.add(upper, lower, head);

  // One round body (no separate bottom), split at the waist so it can still
  // be torn in half: the top cap is part of `upper`, the bottom cap of `lower`.
  const BODY_C = V(0, 0.75, 0), BODY_R = V(0.19, 0.3, 0.17);   // build 145: plump and cuddly again (build 109 was 0.15 x 0.3 x 0.13)
  // (Build 80 fix: the body faces +z, so its LEFT is +x. Arm `side` -1 is the left arm
  //  (hand 0) and sits at x = +SH_X; it used to sit on the right, so the arms crossed.)
  const SH_X = 0.205; // shoulder joints, just outside the body (build 145: wider body)
  const split = Math.acos((0.71 - BODY_C.y) / BODY_R.y);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 22, 0, Math.PI * 2, 0, split), fur);
  chest.scale.copy(BODY_R); chest.position.copy(BODY_C);
  upper.add(chest);
  // Pale oval chest patch.
  const patch = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), lemurMats().white);   // build 146: a white furry lemur belly
  patch.scale.set(0.135, 0.165, 0.04);   // a big grey belly patch (build 145: bigger)
  patch.position.set(0, 0.74, 0.168);   // (in front of the 3D fur)
  patch.rotation.x = 0;
  upper.add(patch);
  const neck = limb(fur, 0.15, 0.135, 18);   // build 140: a thick neck (was 0.09 / 0.08)
  upper.add(neck);
  const aura = makeAura(40, 0.34, 1.0, 0.35, M.crack);
  aura.visible = false;   // build 143: no glowing embers round the players
  upper.add(aura);

  // No legs: the round body just ends (it floats on its arms).
  const bottom = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, split, Math.PI - split), fur);
  bottom.scale.copy(BODY_R); bottom.position.copy(BODY_C);
  lower.add(bottom);
  // Build 146: THE LEMUR'S TAIL. A long tail of rings in your fur colour and white, a chain of
  // joints, curling up behind you. It sways gently, and swings side to side as you run (update()).
  const TAIL_N = 14, tailJoints = [], tailBase = [];
  { const tailRoot = new THREE.Group(); tailRoot.position.set(0, 0.5, -0.15); lower.add(tailRoot);
    let par = tailRoot;
    for (let k = 0; k < TAIL_N; k++) {
      const j = new THREE.Group(); j.position.y = k ? 0.072 : 0; par.add(j); par = j;
      const r = 0.046 * (1 - 0.35 * k / TAIL_N);
      const geo = new THREE.CapsuleGeometry(r, 0.045, 4, 12); geo.translate(0, 0.036, 0);
      j.add(new THREE.Mesh(geo, k % 2 ? lemurMats().white : fur));
      tailBase.push(k ? 0.19 : -2.1);   // back and down at the root, then curling up
      j.rotation.x = tailBase[k]; tailJoints.push(j);
    } }
  let tailT = Math.random() * 10;

  // Build 145: LITTLE LEGS. Two short, stubby legs with pale feet under the round body.
  const legs = [-1, 1].map((x) => {
    const leg = roundLimb(fur, 0.07, 0.062);
    leg.span(V(x * 0.085, 0.52, 0.0), V(x * 0.1, 0.34, 0.03));
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), pale);
    foot.scale.set(0.062, 0.036, 0.095); foot.position.set(x * 0.1, 0.325, 0.065);
    lower.add(leg, foot);
    return leg;
  });

  // Head: a round ball with a pale round face plate and two big eyes.
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.175, 40, 28), fur);
  const face = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), pale);
  face.scale.set(0.145, 0.155, 0.072);   // build 110: a taller pale face, down to the chin
  face.position.set(0, -0.025, 0.122);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), pale);
  muzzle.scale.set(0.085, 0.06, 0.05);
  muzzle.position.set(0, -0.065, 0.17);
  head.add(skull, face, muzzle);
  for (const x of [-1, 1]) {
    // Two big eyes: a dark socket, a wet white eyeball, a coloured iris with
    // fibres, a black pupil, a bright wet highlight and a heavy upper lid.
    const hole = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), lemurMats().black);   // build 146 (lemur): a black patch round each eye
    hole.scale.set(0.082, 0.078, 0.016); hole.rotation.z = x * 0.35;   // (build 145b: flatter, the eyes pop out less)
    hole.position.set(x * 0.066, 0.035, 0.172);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), M.eye);
    eye.scale.set(0.058, 0.062, 0.016);   // big round glassy domes, set into the face (build 146: was 0.034 deep)
    eye.position.set(x * 0.066, 0.035, 0.176);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(1, 24), lemurIris());   // build 146: big amber lemur eyes
    iris.scale.set(0.05, 0.054, 1);
    iris.position.set(x * 0.066, 0.035, 0.1925);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(1, 16), M.socket);
    pupil.scale.set(0.024, 0.027, 1);   // a round black pupil in the amber
    pupil.position.set(x * 0.066, 0.035, 0.1935);
    const shine = new THREE.Mesh(new THREE.CircleGeometry(1, 10), M.shine);
    shine.scale.set(0.016, 0.01, 1); shine.rotation.z = 0.5;   // a wide window-like reflection
    shine.position.set(x * 0.066 + 0.016, 0.055, 0.1945);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), pale);
    lid.scale.set(0.046, 0.053, 0.023);
    lid.position.set(x * 0.058, 0.036, 0.183);
    lid.rotation.x = 0.2;
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), M.fur);
    brow.rotation.z = Math.PI / 2 + x * 0.22;
    brow.position.set(x * 0.06, 0.088, 0.178);
    const shine2 = shine.clone(); shine2.scale.setScalar(0.005); shine2.position.set(x * 0.066 - 0.02, 0.02, 0.1945);
    head.add(iris, pupil, shine, shine2);   // no heavy lids or brows: wide-eyed
    // Nostrils.
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), M.socket);
    nostril.scale.set(0.008, 0.011, 0.006);
    nostril.position.set(x * 0.01, -0.05, 0.256);   // (on the tip of the lemur's snout)
    nostril.rotation.z = x * 0.4;
    // Cupped ears: pale outside, pink inside.
    // build 146 (lemur): big furry ears up on the sides of the head, pale inside
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI), fur);
    ear.scale.set(0.07, 0.082, 0.03);
    ear.rotation.set(0, x * Math.PI / 2, x * -0.5);
    ear.position.set(x * 0.15, 0.12, -0.02);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI), lemurMats().white);
    earIn.scale.set(0.05, 0.062, 0.016);
    earIn.rotation.set(0, x * Math.PI / 2, x * -0.5);
    earIn.position.set(x * 0.156, 0.12, -0.02);
    head.add(hole, eye, nostril, ear, earIn);
  }
  // A big open mouth, with a tongue inside (build 110).
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), M.socket);
  mouth.scale.set(0.038, 0.027, 0.016);   // build 145: the open mouth is back (build 146: under the lemur's snout)
  mouth.position.set(0, -0.108, 0.188);
  const lowerLip = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), M.lip);   // the tongue
  lowerLip.scale.set(0.022, 0.009, 0.006);
  lowerLip.position.set(0, -0.116, 0.198);
  head.add(mouth, lowerLip);
  // build 146 (lemur): a white furry face and a black pointed snout with a shiny nose
  face.material = lemurMats().white;
  muzzle.material = lemurMats().black; muzzle.scale.set(0.04, 0.034, 0.06); muzzle.position.set(0, -0.055, 0.19);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), lemurMats().nose); noseTip.scale.set(0.02, 0.015, 0.014); noseTip.position.set(0, -0.045, 0.245);
  head.add(noseTip);
  head.position.copy(HEAD);
  head.scale.setScalar(0.92);   // build 145: a big round plush head (build 141 had made it 0.72)

  // Hands are built in the grip frame (fingers along -Y, palm sideways);
  // turn them so the palm faces down and the fingers point forward.
  const handTurn = (side) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    V(0, side, 0), V(0, 0, -1), V(-side, 0, 0)));
  const arms = [-1, 1].map((side) => {
    const a = roundLimb(fur, 0.078, 0.062);   // build 145: thick, soft plush arms (build 141: 0.046 / 0.036)
    const hand = makeMonkeyHand(1.95, ci, side);   // and big soft hands
    // A round shoulder so the arm grows smoothly out of the body.
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), fur);
    ball.position.set(-side * SH_X, 0.97, 0.04);
    a.userData.ball = ball;
    upper.add(a, hand, ball);
    // Bloody shoulder stump, shown when the arm is ripped off.
    const stump = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), gore);
    stump.scale.set(0.085, 0.085, 0.085);
    stump.position.set(-side * SH_X, 0.97, 0.04);
    stump.visible = false;
    upper.add(stump);
    return { side, a, hand, turn: handTurn(side), color: ci, handColor: ci, stump };
  });
  const _tilt = new THREE.Quaternion();
  // Build 145: real 3D fur on every furry part.
  const furShells = [];
  for (const m of [chest, bottom, skull, ...legs, ...arms.flatMap((A) => [A.a, A.a.userData.ball])]) addFur(m, fur, furShells);
  addFur(patch, patch.material, furShells, 0.012);   // the white belly is furry too

  // Gore stumps, shown once a part is torn off.
  const furHex = new THREE.Color(MONKEY_COLORS[colorIndex(ci)].fur).getHex();
  const neckStump = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), crossSectionMat('cheese-neck', furHex));
  neckStump.rotation.set(-Math.PI / 2, 0, Math.PI); // front of the neck at the top of the picture
  neckStump.position.copy(NECK).add(V(0, 0.02, 0)); neckStump.visible = false;
  upper.add(neckStump);
  const headStump = new THREE.Mesh(new THREE.CircleGeometry(0.135, 24), crossSectionMat('cheese-neck', furHex));
  headStump.rotation.x = Math.PI / 2; headStump.position.set(0, -0.15, 0); headStump.visible = false;
  head.add(headStump);
  const waistTop = new THREE.Mesh(new THREE.CircleGeometry(1, 24), crossSectionMat('cheese-waist', furHex));
  waistTop.scale.set(BODY_R.x * 0.99, BODY_R.z * 0.99, 1);
  waistTop.rotation.x = Math.PI / 2; waistTop.position.set(0, 0.71, 0); waistTop.visible = false;
  upper.add(waistTop);
  const waistBottom = new THREE.Mesh(new THREE.CircleGeometry(1, 24), crossSectionMat('cheese-waist', furHex));
  waistBottom.scale.copy(waistTop.scale);
  waistBottom.rotation.set(-Math.PI / 2, 0, Math.PI); waistBottom.position.set(0, 0.71, 0); waistBottom.visible = false;
  lower.add(waistBottom);

  // Raw flesh stretching between the halves while they're pulled apart.
  const waistFlesh = limb(gore, 0.1, 0.1, 10);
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
    slots: { head, hc: V(0, 0, 0), hr: 0.18, body: upper, neck: V(0, 1.0, 0.0), sw: 0.18 },
    furShells,   // build 145: the 3D fur layers (main.js hides them on monkeys far away)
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
      // build 146: the tail sways gently standing still and swings side to side when running
      tailT += dt * (1.6 + 6 * moving);
      const amp = 0.05 + 0.2 * moving;
      for (let k = 0; k < TAIL_N; k++) {
        const J = tailJoints[k];
        J.rotation.z = Math.sin(tailT - k * 0.45) * amp * (k ? 1 : 1.6);
        J.rotation.x = tailBase[k] + Math.sin(tailT * 0.5 - k * 0.35) * 0.04 * (1 + moving) - (k ? moving * 0.06 : -moving * 0.4);
      }
      if (!torn.head) neck.span(NECK.clone().setY(0.95), head.position.clone().add(V(0, -0.1, 0)));
      else neck.span(NECK.clone().setY(0.95), NECK);
      // Body bobs as the arms swing it along (no legs).
      const bob = mode === 'walk' ? Math.abs(Math.sin(t)) * 0.06 * moving : 0;
      upper.position.y = bob; if (!torn.lower) lower.position.y = bob;
      if (!torn.head && mode !== 'held') head.position.y = HEAD.y + bob;
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        sh.set(-A.side * SH_X, 0.97, 0.04);
        if (mode === 'collect') hd.set(-A.side * 0.15, 0.75 + Math.sin(t * 6) * 0.03, 0.4);
        else if (mode === 'held') hd.set(-A.side * 0.5, 0.9 + Math.sin(ph * 1.7) * 0.25, 0.2 + Math.cos(ph) * 0.2); // flailing
        else hd.set(-A.side * 0.4, 0.07 + Math.max(0, Math.cos(ph)) * 0.25 * moving, 0.35 + Math.sin(ph) * 0.45 * moving);
        A.a.span(sh, hd);
        A.hand.position.copy(hd);
        // Palm down, fingers forward; tipped down when walking, up when grabbing.
        _tilt.setFromAxisAngle(_xAxis, mode === 'walk' ? 0.5 : -0.4);
        A.hand.quaternion.copy(_tilt).multiply(A.turn);
      }
      if (aura.visible) aura.tick(dt);
    },

    // Close the hands into fists: [left, right], 0 = open, 1 = fist.
    fist(vals) {
      for (const A of arms) A.hand.setCurl?.(vals?.[A.side < 0 ? 0 : 1] || 0);
    },

    // Put the hands where a real player's hands are (world positions or null).
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 0 : 1];
        if (!hw) continue;
        sh.set(-A.side * SH_X, 0.97, 0.04).add(upper.position);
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
        // A long spine and windpipe hanging out of the head; a bone stub and shreds at the neck.
        const spine = cheeseString(1);   // (build 140: a long string of melted cheese, not a spine)
        addInside(head, spine, V(0, -0.14, -0.01));
        head.userData.spineTip = spine.userData.tip;
        const stub = stringCheese(0.7, 2);
        addInside(upper, stub, NECK.clone().add(V(0, 0.02, 0)));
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
      addInside(upper, cheeseBundle(0.16), V(0, 0.705, 0));   // (build 140: gooey cheese instead of organs)
      addInside(upper, cheeseDangle(0.38), V(0.05, 0.7, 0.06));
      addInside(upper, cheeseDangle(0.26), V(-0.07, 0.7, 0.02));
      // Lower half: a coil of guts bulging out of the top, one loop spilling over the edge.
      const coil = cheeseCoil(1.4, 3);
      addInside(lower, coil, V(0, 0.73, 0));
      addInside(lower, cheeseDangle(0.2), V(0.2, 0.73, 0.06)); // spilling over the edge
      scene.attach(lower);
      return lower;
    },

    // Arms: k = 0 left, 1 right. ci = colour of the arm on that shoulder, or
    // -1 when it has been ripped off.
    armColor(k) { return arms[k].color; },
    setArm(k, c) {
      const A = arms[k];
      if (c >= 0 && c !== A.handColor) { // an arm of another colour
        const hand = makeMonkeyHand(1.95, c, A.side);
        hand.position.copy(A.hand.position); hand.quaternion.copy(A.hand.quaternion);
        upper.remove(A.hand); upper.add(hand); A.hand = hand; A.handColor = c;
        A.a.material = A.a.userData.ball.material = c === ci ? fur : monkeyMaterials(c).fur;
        for (const m of [A.a, A.a.userData.ball]) { const sm = shellMats(m.material); m.children.filter((k) => k.userData.furShell).forEach((k, i) => { k.material = sm[i]; }); }   // (fur follows the new colour)
      }
      A.color = c;
      A.a.visible = A.hand.visible = A.a.userData.ball.visible = c >= 0;
      A.stump.visible = c < 0;
    },
    armHandWorld(k, out = new THREE.Vector3()) { return arms[k].hand.getWorldPosition(out); },
    shoulderWorld(k, out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return out.set(-arms[k].side * SH_X, 0.97, 0.04).add(upper.position).applyMatrix4(root.matrixWorld);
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
  const a = limb(M.fur, 0.085, 0.066, 10);
  a.span(V(0, 0.42, 0), V(0, -0.36, 0));
  const hand = makeMonkeyHand(1.95, ci, 1);
  hand.position.set(0, -0.38, 0);
  const flesh = organMats();
  const stump = new THREE.Mesh(new THREE.CircleGeometry(0.085, 16), crossSectionMat('cheese-arm', new THREE.Color(MONKEY_COLORS[colorIndex(ci)].fur).getHex()));
  stump.rotation.x = -Math.PI / 2; stump.position.y = 0.425;
  const bone = stringCheese(0.6, 2);   // (build 140) a glob of cheese where the bone was
  bone.position.y = 0.44;
  g.add(a, hand, stump, bone);
  g.scale.setScalar(size);
  g.userData.color = ci;
  return g;
}

// ---- Monster skins (Be the Monster) ----------------------------------------
// Every monster model has the same API as makePaleMonster: root, radius,
// size, head (head position in model space), update(dt, pos, heading, speed),
// reach(handsWorld), addTo(scene), removeFrom(scene).

// Level 2: THE BOG HAG. Hunched, starved, grey-green; a ridge of spikes and
// bony arches along its back, long wet black hair over a huge bloody grin,
// big black eyes, long arms ending in huge webbed claws, bent frog legs.
// Build 118: the level 2 monster's new look (the player's picture): a rotting,
// matted-fur crawler on two long arms. A bone skull for a face with deep
// sockets and two tiny red eyes, a gaping fanged jaw, its chest torn open to
// the ribs, and blood that gets thicker down the arms to bony hands.
function furTex(blood, seed, alpha = false) {
  const rnd = seeded(seed);
  return canvasTexMap(256, 256, (g, W, H) => {
    if (alpha) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } else { g.fillStyle = '#1d1916'; g.fillRect(0, 0, W, H); }
    for (let k = 0; k < (alpha ? 2600 : 3200); k++) {   // short strands of fur
      const x = rnd() * W, y = rnd() * H, l = 4 + rnd() * 9, v = alpha ? 255 : 18 + rnd() * 40;
      g.strokeStyle = alpha ? `rgba(255,255,255,${0.5 + rnd() * 0.5})` : `rgba(${v + 6},${v},${v - 4},0.8)`;
      g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y + l); g.stroke();
    }
    if (alpha) return;
    for (let k = 0; k < 30 * blood; k++) {   // matted with blood
      const x = rnd() * W, y = rnd() * H, r = 8 + rnd() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${55 + rnd() * 30},6,8,0.7)`); gr.addColorStop(1, 'rgba(50,4,6,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}
function boneTex(seed) {
  const rnd = seeded(seed);
  return canvasTexMap(256, 256, (g, W, H) => {
    g.fillStyle = '#c9b796'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 160; k++) { const v = 150 + rnd() * 60; g.fillStyle = `rgba(${v},${v - 14},${v - 40},0.5)`; g.beginPath(); g.arc(rnd() * W, rnd() * H, 3 + rnd() * 10, 0, 7); g.fill(); }
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(40,20,14,${0.4 + rnd() * 0.4})`; g.beginPath(); g.arc(rnd() * W, rnd() * H, 1 + rnd() * 3, 0, 7); g.fill(); }   // pitted
    g.lineWidth = 1.5; for (let k = 0; k < 14; k++) { let x = rnd() * W, y = rnd() * H; g.strokeStyle = 'rgba(30,14,10,0.8)'; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 6; i++) { x += (rnd() - 0.5) * 34; y += (rnd() - 0.5) * 34; g.lineTo(x, y); } g.stroke(); }   // cracks (build 119)
    for (let k = 0; k < 18; k++) { const x = rnd() * W, y = rnd() * H, r = 10 + rnd() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(110,14,14,0.75)'); gr.addColorStop(1, 'rgba(110,14,14,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  });
}

export function makeBogHag(size = 1) {
  mats();
  const B = bloodMats();
  const fur = new THREE.MeshLambertMaterial({ map: furTex(0.5, 11) });
  const furBloody = new THREE.MeshLambertMaterial({ map: furTex(1.6, 12) });
  const handMat = new THREE.MeshPhongMaterial({ map: furTex(3.5, 13), shininess: 25, specular: 0x220a0a });
  const shell = new THREE.MeshLambertMaterial({ map: furTex(0.5, 14), alphaMap: furTex(0, 15, true), alphaTest: 0.5, side: THREE.DoubleSide });   // fuzzy edges
  const shell2 = new THREE.MeshLambertMaterial({ map: furTex(0.5, 17), alphaMap: furTex(0, 18, true), alphaTest: 0.72, side: THREE.DoubleSide });   // build 119: a second, shaggier layer
  const bone = new THREE.MeshLambertMaterial({ map: boneTex(16) });
  const flesh = new THREE.MeshPhongMaterial({ color: 0x5a0a0e, shininess: 60, specular: 0x441111 });
  const hole = new THREE.MeshBasicMaterial({ color: 0x050102 });
  const ember = new THREE.MeshBasicMaterial({ color: 0xff2a10 });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const bodyStatic = new THREE.Group();
  body.add(bodyStatic);

  // Torso: wide shoulders tapering down to a point between the arms (no legs),
  // leaning forward.
  {
    const prof = [];
    for (let i = 0; i <= 14; i++) { const y = i / 14 * 0.7, r = i === 14 ? 0.001 : Math.sin(Math.min(1, y / 0.56) * Math.PI / 2) * (y > 0.56 ? 0.21 * Math.cos((y - 0.56) / 0.14 * Math.PI / 2) : 0.21); prof.push(new THREE.Vector2(Math.max(0.001, r), y)); }   // build 119: taller
    const geo = new THREE.LatheGeometry(prof, 18);
    for (const [mat, sc] of [[fur, 1], [shell, 1.07], [shell2, 1.14]]) {
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(1.3 * sc, 1.0 * sc, 0.85 * sc); m.position.set(0, 0.4, 0.06); m.rotation.x = 0.45;
      bodyStatic.add(m);
    }
    // The chest torn open: raw flesh, ribs and a breastbone.
    const tear = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), flesh);
    tear.scale.set(0.13, 0.22, 0.05); tear.position.set(0, 0.78, 0.3); tear.rotation.x = 0.45; bodyStatic.add(tear);
    for (let k = 0; k < 5; k++) for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.075 - k * 0.006, 0.009, 5, 10, Math.PI * 0.6), bone);
      rib.position.set(side * 0.01, 0.8 - k * 0.05, 0.2 + k * 0.012 - 0.03 * 0); rib.rotation.set(-0.45 - Math.PI / 2 + 0.1, side > 0 ? 0 : Math.PI, side > 0 ? -0.3 : 0.3);
      rib.position.z = 0.33 - k * 0.022; rib.position.y = 0.9 - k * 0.05;
      bodyStatic.add(rib);
    }
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.02), bone);
    sternum.position.set(0, 0.81, 0.345); sternum.rotation.x = 0.45; bodyStatic.add(sternum);
    // Blood soaked down from the jaw over the chest.
    const soak = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), B.soak);
    soak.scale.set(0.1, 0.17, 0.04); soak.position.set(0, 0.96, 0.31); soak.rotation.x = 0.3; bodyStatic.add(soak);
    // Torn holes in the shoulders.
    const rnd = seeded(2024);
    for (const x of [-1, 1]) addWound(bodyStatic, B, V(x * 0.23, 1.02, 0.12), V(x, 0.5, 0.3), V(0, 1, 0), 0.1, 0.055, rnd, true, { soak: true, bone: true });
    for (const x of [-1, 1]) addWound(bodyStatic, B, V(x * 0.2, 0.7, 0.2), V(x, 0, 0.6), V(0, 1, 0.2), 0.08, 0.04, rnd, true, { soak: true });   // rotting patches on the chest sides
    // A hunched, shaggy hump over the shoulders.
    for (const [mat, sc] of [[fur, 1], [shell, 1.07], [shell2, 1.14]]) {
      const hump = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
      hump.scale.set(0.27 * sc, 0.13 * sc, 0.17 * sc); hump.position.set(0, 1.0, 0.06); bodyStatic.add(hump);
    }
    // Tufts of matted fur sticking out over the back and shoulders.
    const tuft = new THREE.ConeGeometry(0.022, 0.09, 4);
    for (let k = 0; k < 46; k++) {
      const a = rnd() * Math.PI * 2, up = rnd();
      const dir = V(Math.cos(a) * (1 - up * 0.5), 0.3 + up * 0.7, Math.sin(a) * 0.6 - 0.3).normalize();
      const m = new THREE.Mesh(tuft, k % 3 ? fur : furBloody);
      m.position.set(dir.x * 0.25, 1.0 + dir.y * 0.11 - 0.02, 0.06 + dir.z * 0.16);
      m.quaternion.setFromUnitVectors(UP, dir.clone().add(V(0, -0.5, 0)).normalize());
      bodyStatic.add(m);
    }
  }
  mergeStatic(bodyStatic);

  // Head: a furry skull wearing a face of bare bone.
  const HEAD = V(0, 1.17, 0.36);
  const head = new THREE.Group();
  head.position.copy(HEAD);
  body.add(head);
  const neck = limb(fur, 0.075, 0.065, 10);
  body.add(neck);
  {
    const sk = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), fur); head.add(sk);
    const skShell = new THREE.Mesh(new THREE.SphereGeometry(0.152, 18, 14), shell); head.add(skShell);
    const skShell2 = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), shell2); head.add(skShell2);
    // Build 119: a bigger, cracked skull face with a heavy brow and cheekbones.
    const face = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 18), bone);
    face.scale.set(0.128, 0.152, 0.085); face.position.set(0, -0.015, 0.08); head.add(face);
    const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), bone);
    brow.scale.set(0.115, 0.03, 0.045); brow.position.set(0, 0.078, 0.13); brow.rotation.x = -0.3; head.add(brow);
    for (const x of [-1, 1]) { const cheek = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), bone); cheek.scale.set(0.04, 0.028, 0.035); cheek.position.set(x * 0.072, -0.03, 0.135); head.add(cheek); }
    for (const x of [-1, 1]) {
      // Deep, uneven sockets: a few dark hollows run together, not a neat circle.
      for (const [dx, dy, sx, sy, sz] of [[0, 0, 0.034, 0.038, 0.03], [x * 0.012, -0.012, 0.026, 0.03, 0.028], [-x * 0.008, 0.014, 0.024, 0.02, 0.026], [x * 0.016, 0.01, 0.018, 0.022, 0.024]]) {
        const sock = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hole);
        sock.scale.set(sx, sy, sz); sock.position.set(x * 0.05 + dx, 0.03 + dy, 0.145); sock.rotation.z = x * 0.4; head.add(sock);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), ember);   // a tiny red light deep inside
      eye.position.set(x * 0.048, 0.026, 0.165); head.add(eye);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI), bone);
      ear.scale.set(0.058, 0.064, 0.025); ear.rotation.y = x * Math.PI / 2; ear.position.set(x * 0.148, 0.02, 0); head.add(ear);
      const earIn = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI), flesh);
      earIn.scale.set(0.04, 0.044, 0.014); earIn.rotation.y = x * Math.PI / 2; earIn.position.set(x * 0.155, 0.02, 0); head.add(earIn);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.03, 3), hole);
    nose.rotation.x = Math.PI; nose.position.set(0, -0.025, 0.163); head.add(nose);
  }
  // The jaw hangs open: a dark throat, long uneven fangs top and bottom.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.085, 0.105);
  head.add(jaw);
  {
    const throat = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hole);
    throat.scale.set(0.068, 0.072, 0.04); throat.position.set(0, -0.01, 0.04); jaw.add(throat);
    const chin = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bone);
    chin.scale.set(0.075, 0.08, 0.06); chin.position.set(0, -0.02, 0.03); jaw.add(chin);
    const rnd = seeded(77);
    for (let k = 0; k < 18; k++) {
      const top = k < 9, i = k % 9, a = (i / 8 - 0.5) * 2.2, len = 0.04 + rnd() * 0.04 + (i === 1 || i === 7 ? 0.025 : 0);   // build 119: longer fangs
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.0065, len, 4), _toothMat);
      fang.position.set(Math.sin(a) * 0.064, top ? 0.045 - len / 2 : -0.068 + len / 2, 0.045 + Math.cos(a) * 0.03);
      if (top) fang.rotation.x = Math.PI;
      jaw.add(fang);
    }
    for (const [x, len] of [[0.02, 0.12], [-0.03, 0.08]]) { const d = limb(B.red, 0.006, 0.002, 5); d.span(V(x, -0.06, 0.07), V(x * 1.2, -0.06 - len, 0.08)); jaw.add(d); }
  }
  mergeStatic(jaw);

  // Arms: long and heavy, the fur matted darker with blood toward big bony hands.
  const sh = [-1, 1].map((x) => V(x * 0.27, 1.02, 0.15));
  const furLimb = (mat, r0, r1) => { const l = limb(mat, r0, r1, 12); for (const [sm, k] of [[shell, 1.14], [shell2, 1.28]]) { const fz = new THREE.Mesh(l.geometry, sm); fz.scale.set(k, 1, k); l.add(fz); } return l; };
  const arms = [-1, 1].map((side) => {
    const upper = furLimb(fur, 0.092, 0.075), fore = furLimb(furBloody, 0.075, 0.06);   // heavier arms
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), furBloody);
    const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), handMat);
    const rnd = seeded(500 + side * 17);
    addWound(upper, B, V(side * 0.085, 0.35, 0.02), V(side, 0, 0.3), V(0, 1, 0), 0.2, 0.055, rnd, false, { soak: true, bone: true });
    addWound(upper, B, V(0, 0.7, 0.08), V(0, 0, 1), V(0, 1, 0), 0.14, 0.045, rnd, false, { soak: true });
    addWound(fore, B, V(0, 0.55, 0.07), V(0, 0, 1), V(0, 1, 0), 0.18, 0.05, rnd, false, { soak: true, bone: true });   // rotted to the bone
    addWound(fore, B, V(side * 0.07, 0.3, 0), V(side, 0, 0), V(0, 1, 0), 0.14, 0.04, rnd, false, { soak: true });
    const hand = makeClawHand(2.8, handMat);   // big, knobbly hands
    for (let k = 0; k < 4; k++) { const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), bone); knuckle.position.set(-0.03 + k * 0.02, 0.012, -0.045); hand.add(knuckle); }
    hand.traverse((o) => { if (o.isMesh) o.material = o.geometry.type === 'ConeGeometry' ? bone : handMat; });   // bony nails
    mergeStatic(hand);
    root.add(upper, fore, elbow, wrist, hand);
    return { side, upper, fore, elbow, wrist, hand };
  });

  let t = 0;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0);
  const setArm = (A, s, w, lift = 0) => {
    el.addVectors(s, w).multiplyScalar(0.5).add(V(A.side * 0.18, 0.18 + lift * 0.3, -0.06));
    A.upper.span(s, el); A.fore.span(el, w);
    A.elbow.position.copy(el); A.wrist.position.copy(w); A.hand.position.copy(w);
  };
  return {
    root,
    slots: { head, hc: V(0, 0.02, 0), hr: 0.16, body, neck: V(0, 1.08, 0.27), sw: 0.28 }, radius: 0.6 * size, size, head: HEAD,
    update(dt, pos, heading, speed) {
      t += dt * (1.3 + speed * 2.4);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      body.position.z = Math.sin(t * 2) * 0.06 * moving;
      body.position.y = Math.abs(Math.sin(t)) * 0.05 * moving;
      body.scale.y = 1 + Math.sin(t * 1.1) * 0.015;                               // heavy breathing
      head.rotation.z = Math.sin(t * 0.6) * 0.15 + (Math.random() < 0.015 ? 0.3 : 0); // a twitch now and then
      head.rotation.x = Math.sin(t * 0.45) * 0.08;
      jaw.rotation.x = 0.1 + 0.12 * Math.max(0, Math.sin(t * 0.9));               // the jaw works
      neck.span(V(0, 1.02, 0.24).add(body.position), head.position.clone().add(body.position).add(V(0, -0.08, -0.05)));
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        const lift = Math.max(0, Math.cos(ph)) * 0.25 * moving;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        wr.set(A.side * 0.47, 0.03 + lift, 0.3 + ((Math.sin(ph) + 1) / 2) * 0.85 * moving + (1 - moving) * 0.45);
        setArm(A, shW, wr, lift);
        A.hand.rotation.set(0.2 - lift, Math.PI + A.side * 0.2, 0);
      }
    },
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 1 : 0];
        if (!hw) continue;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        setArm(A, shW, wr.copy(hw).applyMatrix4(inv));
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

export function makeWatcher(size = 1) {
  // Build 120: the level 3 monster from the player's drawing. A tall, pale
  // body with a long hole through its belly (a little hand grips the edge),
  // a small grinning head on top, and a second, bigger head on a long neck
  // that arches up and over to stare at you: huge dark eyes and a black,
  // square mouth. It walks on two very long arms and drags a smashed guitar.
  mats();
  const sk = realSkin();
  const skin = new THREE.MeshLambertMaterial({ color: 0xd6d1c6, bumpMap: sk.bumpMap, bumpScale: 1.2 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x050404 });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0x7a2a26 });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ring = new THREE.MeshLambertMaterial({ color: 0x6c6760 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x8a4a22 });
  const woodDark = new THREE.MeshLambertMaterial({ color: 0x3a1c0c });
  const metal = new THREE.MeshLambertMaterial({ color: 0xc8c8c0 });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const torso = new THREE.Group();
  body.add(torso);

  // A long body with round shoulders, the bottom a ragged fringe (no legs).
  {
    const prof = [];
    const pts = [[0.0, 0.55], [0.15, 0.57], [0.16, 0.8], [0.17, 1.2], [0.175, 1.48], [0.15, 1.6], [0.09, 1.67], [0.001, 1.69]];
    for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y));
    const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), skin);
    m.scale.set(1, 1, 0.7); torso.add(m);
    const fringe = new THREE.ConeGeometry(0.03, 0.12, 4);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, f = new THREE.Mesh(fringe, skin);
      f.position.set(Math.cos(a) * 0.14, 0.53 - (k % 3) * 0.02, Math.sin(a) * 0.1); f.rotation.x = Math.PI; torso.add(f);
    }
    // The hole through its belly: dark right through (it shows front and back),
    // with a raw red rim.
    const hole = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), dark);
    hole.scale.set(0.065, 0.18, 0.14); hole.position.set(0, 1.08, 0); torso.add(hole);
    for (const z of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.14, 8, 24), rimMat);
      rim.scale.set(0.072, 0.19, 0.06); rim.position.set(0, 1.08, z * 0.108); torso.add(rim);
    }
    // A little hand reaching out of the hole and gripping its edge.
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), skin);
    palm.scale.set(0.025, 0.03, 0.02); palm.position.set(0.05, 1.1, 0.1); torso.add(palm);
    for (let k = 0; k < 3; k++) {
      const f = limb(skin, 0.008, 0.007, 5);
      f.span(V(0.055, 1.1 + (k - 1) * 0.014, 0.11), V(0.09, 1.105 + (k - 1) * 0.016, 0.125)); torso.add(f);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), skin); tip.position.set(0.09, 1.105 + (k - 1) * 0.016, 0.125); torso.add(tip);
    }
    // The small head on top: little round eyes and a wide grin of square teeth.
    const top = new THREE.Group(); top.position.set(-0.07, 1.82, 0.02); torso.add(top);
    const stub = limb(skin, 0.035, 0.03, 8); stub.span(V(-0.04, 1.64, 0), V(-0.07, 1.76, 0.02)); torso.add(stub);
    top.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), skin));
    for (const x of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 5, 12), ring); e.position.set(x * 0.035, 0.025, 0.088); top.add(e);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), dark); pu.position.set(x * 0.035, 0.025, 0.09); top.add(pu);
    }
    const grin = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 0.02), dark); grin.position.set(0.005, -0.035, 0.085); top.add(grin);
    const tooth = new THREE.BoxGeometry(0.011, 0.014, 0.008);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { const t = new THREE.Mesh(tooth, _toothMat); t.position.set(-0.03 + c * 0.013, -0.027 - r * 0.016, 0.096); top.add(t); }
  }
  mergeStatic(torso);

  // The long neck: up out of its shoulder, arching over and down to one side.
  const HEAD = V(0.46, 1.56, 0.32);
  const neckCurve = new THREE.CatmullRomCurve3([V(0.1, 1.6, 0), V(0.16, 1.88, 0.02), V(0.3, 2.04, 0.1), V(0.46, 1.96, 0.22), V(0.48, 1.7, 0.3)]);
  const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 30, 0.05, 10), skin);
  body.add(neckMesh);
  // The big head: huge dark eyes and a black square mouth.
  const head = new THREE.Group();
  head.position.copy(HEAD);
  body.add(head);
  {
    const sk2 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), skin);
    sk2.scale.set(0.15, 0.14, 0.13); head.add(sk2);
    for (const x of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), dark);
      e.scale.set(0.034, x < 0 ? 0.042 : 0.036, 0.02); e.position.set(x * 0.058, 0.035, 0.112); head.add(e);
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.004, 5, 18), ring); o.scale.set(1, 1.15, 1); o.position.set(x * 0.058, 0.035, 0.112); head.add(o);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 5), shine); gl.position.set(x * 0.058 - 0.01, 0.05, 0.13); head.add(gl);
      const bag = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.003, 4, 10, Math.PI * 0.8), ring); bag.rotation.z = Math.PI * 1.1; bag.position.set(x * 0.058, 0.0, 0.118); head.add(bag);   // tired lines under the eyes
    }
  }
  const mouth = new THREE.Group();
  mouth.position.set(-0.01, -0.06, 0.1);
  head.add(mouth);
  {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.085, 0.07), dark); box.rotation.z = 0.08; mouth.add(box);
    for (let c = 0; c < 6; c++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.016, 4), _toothMat); t.rotation.x = Math.PI; t.position.set(-0.038 + c * 0.015, 0.036, 0.036); mouth.add(t); }
  }
  mergeStatic(mouth);

  // Big soft hands with three fat fingers (fingers point along -Z).
  const fatHand = () => {
    const g = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), skin); palm.scale.set(0.05, 0.028, 0.05); g.add(palm);
    for (const [x, len, a] of [[-0.03, 0.09, -0.25], [0, 0.11, 0], [0.03, 0.09, 0.25]]) {
      const tip = V(x + Math.sin(a) * len, -0.01, -0.03 - Math.cos(a) * len);
      const f = limb(skin, 0.016, 0.015, 8); f.span(V(x, 0, -0.03), tip); g.add(f);
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), skin); end.position.copy(tip); g.add(end);
    }
    const th = limb(skin, 0.014, 0.013, 6); th.span(V(0.04, 0, 0), V(0.08, -0.01, -0.03)); g.add(th);
    return g;
  };
  // The smashed guitar: a cracked body with a chunk missing, the neck
  // snapped and hanging, strings dangling loose.
  const guitar = new THREE.Group();
  {
    const neckA = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.3), woodDark); neckA.position.set(0, 0, -0.12); guitar.add(neckA);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.1), woodDark); head.position.set(0, 0, 0.06); guitar.add(head);
    for (let k = 0; k < 6; k++) { const pg = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 5), metal); pg.rotation.z = Math.PI / 2; pg.position.set((k % 2 ? 1 : -1) * 0.045, 0, 0.03 + Math.floor(k / 2) * 0.03); guitar.add(pg); }
    const neckB = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.22), woodDark); neckB.position.set(0.03, -0.04, -0.37); neckB.rotation.set(0.35, 0.25, 0); guitar.add(neckB);   // snapped at an angle
    const bodyG = new THREE.Group(); bodyG.position.set(0.06, -0.12, -0.68); bodyG.rotation.set(0.35, 0.25, 0.1); guitar.add(bodyG);
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.04);
    shape.bezierCurveTo(0.13, -0.06, 0.12, 0.1, 0.07, 0.12); shape.bezierCurveTo(0.05, 0.14, 0.14, 0.2, 0.15, 0.3);
    shape.lineTo(0.09, 0.28); shape.lineTo(0.11, 0.34); shape.lineTo(0.04, 0.31); shape.lineTo(0.02, 0.39);   // the smashed-in chunk
    shape.bezierCurveTo(-0.08, 0.4, -0.18, 0.3, -0.12, 0.16); shape.bezierCurveTo(-0.08, 0.12, -0.16, 0.04, -0.1, -0.02); shape.bezierCurveTo(-0.07, -0.05, -0.03, -0.04, 0, -0.04);
    const gb = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }), wood);
    gb.rotation.x = -Math.PI / 2; gb.position.set(0, -0.035, 0.0); gb.scale.set(1.2, 1.2, 1); bodyG.add(gb);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.04, 14), dark); sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.037, -0.2); bodyG.add(sh);
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.002, 0.2), dark); crack.rotation.y = 0.5; crack.position.set(-0.05, 0.037, -0.12); bodyG.add(crack);
    for (let k = 0; k < 4; k++) { const st = limb(metal, 0.0015, 0.0015, 3); st.span(V(-0.01 + k * 0.007, 0.012, -0.25), V(-0.06 + k * 0.03, -0.12 - k * 0.04, -0.45 + k * 0.02)); guitar.add(st); }   // loose strings
  }
  mergeStatic(guitar);

  const sh = [-1, 1].map((x) => V(x * 0.19, 1.56, 0.02));
  const arms = [-1, 1].map((side) => {
    const upper = limb(skin, 0.05, 0.042, 10), fore = limb(skin, 0.042, 0.036, 10);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skin);
    const hand = fatHand();
    if (side > 0) hand.add(guitar);
    mergeStatic(hand);
    root.add(upper, fore, elbow, hand);
    return { side, upper, fore, elbow, hand };
  });

  let t = 0, smashT = 0;
  const SMASH = 0.9;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0);
  const setArm = (A, s, w) => {
    el.addVectors(s, w).multiplyScalar(0.5).add(V(A.side * 0.12, 0.04, -0.12));
    A.upper.span(s, el); A.fore.span(el, w);
    A.elbow.position.copy(el); A.hand.position.copy(w);
  };
  return {
    root,
    slots: { head, hc: V(0, 0.03, 0), hr: 0.15, body, neck: V(0.47, 1.68, 0.3), sw: 0.24 }, radius: 0.5 * size, size, head: HEAD,
    smash() { smashT = SMASH; },
    update(dt, pos, heading, speed) {
      t += dt * (1 + speed * 2.2);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      // It swings its body between its arms like crutches.
      body.position.y = Math.abs(Math.sin(t)) * 0.06 * moving;
      body.position.z = Math.sin(t * 2) * 0.04 * moving;
      body.rotation.z = Math.sin(t) * 0.05 * moving;
      head.rotation.z = Math.sin(t * 0.4) * 0.2;                         // the big head sways on its neck
      head.rotation.y = Math.sin(t * 0.27) * 0.3;
      mouth.scale.y = 1 + Math.max(0, Math.sin(t * 0.7)) * 0.4;
      if (smashT > 0) smashT = Math.max(0, smashT - dt);
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        if (A.side > 0 && smashT > 0) {
          // Raise the guitar overhead, then bring it down hard in front.
          const p = 1 - smashT / SMASH;
          if (p < 0.45) wr.set(0.25, 1.5 + p / 0.45 * 0.9, 0.1 - p * 0.3);
          else { const q = Math.min(1, (p - 0.45) / 0.2); wr.set(0.2, 2.4 - q * 2.1, -0.03 + q * 0.85); }
          setArm(A, shW, wr);
          A.hand.rotation.set(p < 0.45 ? -2.2 : -2.2 + Math.min(1, (p - 0.45) / 0.2) * 3.4, 0, 0);
          continue;
        }
        const lift = Math.max(0, Math.cos(ph)) * 0.16 * moving;
        wr.set(A.side * 0.36, 0.06 + lift, 0.18 + Math.sin(ph) * 0.35 * moving);
        setArm(A, shW, wr);
        A.hand.rotation.set(0.15, A.side * 0.2, 0);
      }
    },
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 1 : 0];
        if (!hw) continue;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        setArm(A, shW, wr.copy(hw).applyMatrix4(inv));
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// Build a monster by skin id ('pale' | 'hag' | 'watcher' | 'hollow').
export function makeMonsterModel(id, size = 1) {
  const m = makeMonsterModelRaw(id, size);
  lifelike(m.root);   // build 123: skin detail, subsurface edge glow, wet sheen
  return m;
}
function makeMonsterModelRaw(id, size = 1) {
  if (id === 'hag') return makeBogHag(size);
  if (id === 'watcher') return makeWatcher(size);
  if (id === 'hollow') return makeHollow(size);
  if (id === 'shade') return makeShade(size);
  if (id === 'screecher') return makeScreecher(size);
  if (id === 'lurker') return makeLurker(size);
  if (id === 'weaver') return makeWeaver(size);
  if (id === 'minotaur') return makeMinotaur(size);
  if (id === 'scrapper') return makeScrapper(size);
  return makePaleMonster(size);
}

// Build 88: THE SCRAPPER (level 30, salvage only). The pale crawler wearing a
// shell of junk: rusty plates bolted to its back, a TV for a hump, pipes
// sticking out, and a glowing orange core in its chest.
export function makeScrapper(size = 1) {
  const m = makePaleMonster(size);
  const rust = new THREE.MeshLambertMaterial({ color: 0x7a4a2a });
  const steel = new THREE.MeshLambertMaterial({ color: 0x5a5e66 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xff8a20 });
  const junk = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); junk.add(o); return o; };
  add(new THREE.BoxGeometry(0.42, 0.06, 0.5), rust, 0, 0.62, 0.05, 0.25, 0, 0.1);      // back plates
  add(new THREE.BoxGeometry(0.36, 0.06, 0.4), steel, 0.05, 0.6, -0.25, -0.2, 0.3, -0.15);
  add(new THREE.BoxGeometry(0.3, 0.24, 0.26), steel, -0.02, 0.72, -0.05, 0.1, 0.4, 0);   // a TV for a hump
  add(new THREE.PlaneGeometry(0.22, 0.16), new THREE.MeshBasicMaterial({ color: 0x9ab0b8 }), -0.02, 0.72, 0.085, 0.1, 0.4, 0);
  for (const [x, z, r] of [[0.18, 0.1, 0.6], [-0.2, -0.1, -0.5], [0.12, -0.3, 0.9]]) add(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), rust, x, 0.75, z, 0.3, 0, r);   // pipes
  add(new THREE.SphereGeometry(0.07, 10, 8), glow, 0, 0.42, 0.42);                    // the core
  m.root.add(junk);
  return m;
}

// Level 4: THE HOLLOW (build 121, the player's idea): a beaten, abused
// devil with no legs, only arms. Dull red skin covered in bruises and whip
// scars, one horn snapped off, one eye swollen shut, an iron collar and
// shackles with broken chains. It drags itself along on its arms, its body
// ending in a bandaged stump, and still screams (the scream-stun ability).
function devilSkinTex(seed) {
  const rnd = seeded(seed);
  return canvasTexMap(256, 256, (g, W, H) => {
    g.fillStyle = '#561410'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 900; k++) { const v = rnd(); g.fillStyle = `rgba(${60 + v * 70},${12 + v * 14},${10 + v * 10},0.35)`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 3); }
    for (let k = 0; k < 14; k++) {   // bruises: dark purple fading to yellow-green at the edge
      const x = rnd() * W, y = rnd() * H, r = 12 + rnd() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(40,10,40,0.85)'); gr.addColorStop(0.6, 'rgba(70,20,60,0.5)'); gr.addColorStop(0.85, 'rgba(110,100,30,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let k = 0; k < 7; k++) {   // whip scars: raised pale lines with a raw red middle
      const x = rnd() * W, y = rnd() * H, a = (rnd() - 0.5) * 1.2, l = 40 + rnd() * 80;
      const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(150,80,70,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2, (y + y2) / 2 + 8, x2, y2); g.stroke();
      g.strokeStyle = 'rgba(90,4,6,0.85)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2, (y + y2) / 2 + 8, x2, y2); g.stroke();
    }
    for (let k = 0; k < 8; k++) {   // stitched-up cuts
      const x = rnd() * W, y = rnd() * H, l = 20 + rnd() * 25;
      g.strokeStyle = 'rgba(30,6,6,0.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + 3); g.stroke();
      g.strokeStyle = 'rgba(20,16,12,0.9)'; g.lineWidth = 1;
      for (let i = 0; i <= l; i += 5) { g.beginPath(); g.moveTo(x + i, y - 3); g.lineTo(x + i + 1, y + 6); g.stroke(); }
    }
  });
}
export function makeHollow(size = 1) {
  mats();
  const B = bloodMats();
  const skin = new THREE.MeshPhongMaterial({ map: devilSkinTex(66), shininess: 12, specular: 0x220808 });
  const hornMat = new THREE.MeshLambertMaterial({ color: 0x2a221c });
  const iron = new THREE.MeshPhongMaterial({ color: 0x45403a, shininess: 40, specular: 0x555555 });
  const rag = new THREE.MeshLambertMaterial({ color: 0x8a7a62 });
  const swollen = new THREE.MeshPhongMaterial({ color: 0x4a1838, shininess: 50 });
  const eyeY = new THREE.MeshBasicMaterial({ color: 0xffc21a });
  const dark = new THREE.MeshBasicMaterial({ color: 0x080303 });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const bodyStatic = new THREE.Group();
  body.add(bodyStatic);
  const rnd = seeded(4141);

  // Chest and belly, leaning forward, ending in a bandaged stump on the floor.
  {
    const prof = [];
    const pts = [[0.001, 0], [0.11, 0.01], [0.13, 0.08], [0.14, 0.25], [0.19, 0.45], [0.2, 0.53], [0.15, 0.61], [0.06, 0.65], [0.001, 0.655]];
    for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y));
    const torso = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), skin);
    torso.scale.set(1.25, 1, 0.7); torso.position.set(0, 0.2, 0.05); torso.rotation.x = 0.75; bodyStatic.add(torso);
    // Rags wrapped round the stump, stained with old blood.
    for (let k = 0; k < 3; k++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.15 - k * 0.012, 0.03, 6, 16), k === 1 ? B.stained : rag);
      wrap.scale.set(1.15, 0.8, 1); wrap.position.set(0, 0.22 + k * 0.035, 0.04 + k * 0.03); wrap.rotation.x = Math.PI / 2 + 0.75; bodyStatic.add(wrap);
    }
    // A chopped-off tail stub.
    const tail = limb(skin, 0.035, 0.025, 6); tail.span(V(0, 0.2, -0.08), V(0.04, 0.12, -0.26)); bodyStatic.add(tail);
    const tailEnd = new THREE.Mesh(new THREE.CircleGeometry(0.026, 10), B.flesh); tailEnd.position.set(0.04, 0.12, -0.262); tailEnd.lookAt(0.08, 0.04, -0.45); bodyStatic.add(tailEnd);
    // Bony spine ridges down its hunched back.
    for (let k = 0; k < 6; k++) {   // along the back of the leaning torso
      const yl = 0.2 + k * 0.07, rr = (k < 4 ? 0.14 + k * 0.015 : 0.19) * 0.7;
      const r = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.08, 4), hornMat);
      r.position.set(0, 0.2 + 0.73 * yl + 0.68 * rr, 0.05 + 0.68 * yl - 0.73 * rr); r.rotation.x = -0.82; bodyStatic.add(r);
    }
    // Open wounds and lash cuts.
    addWound(bodyStatic, B, V(0.11, 0.45, 0.44), V(0.5, -0.6, 0.7), V(0, 0.73, 0.68), 0.12, 0.04, rnd, true, { soak: true });
    addWound(bodyStatic, B, V(-0.1, 0.36, 0.36), V(-0.5, -0.6, 0.7), V(0.3, 0.73, 0.68), 0.1, 0.035, rnd, true, { soak: true, bone: true });
    addWound(bodyStatic, B, V(0.0, 0.57, 0.23), V(0, 0.68, -0.73), V(1, 0, 0), 0.16, 0.03, rnd, true, { soak: true });   // across the back
    // The iron collar with a broken chain hanging from it.
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 16), iron);
    collar.position.set(0, 0.82, 0.34); collar.rotation.x = Math.PI / 2 - 0.4; bodyStatic.add(collar);
    const link = new THREE.TorusGeometry(0.02, 0.006, 4, 8);
    for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(link, iron); l.position.set(0.01 * Math.sin(k), 0.76 - k * 0.04, 0.42 + k * 0.005); l.rotation.y = k % 2 ? Math.PI / 2 : 0; bodyStatic.add(l); }
  }
  mergeStatic(bodyStatic);

  // The head: horns (one snapped off), pointed ears, a heavy brow, a yellow
  // slit eye and one swollen shut, a split lip and broken teeth.
  const HEAD = V(0, 0.95, 0.44);
  const head = new THREE.Group();
  head.position.copy(HEAD);
  body.add(head);
  const neck = limb(skin, 0.06, 0.055, 10);
  body.add(neck);
  {
    const sk = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), skin); sk.scale.set(0.12, 0.135, 0.13); head.add(sk);
    const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), skin); brow.scale.set(0.11, 0.03, 0.05); brow.position.set(0, 0.04, 0.095); brow.rotation.x = -0.3; head.add(brow);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin); snout.scale.set(0.07, 0.06, 0.06); snout.position.set(0, -0.045, 0.09); head.add(snout);
    for (const x of [-1, 1]) {
      // Horns: curved cones. The left one is snapped off at a jagged stump.
      const broken = x < 0;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.03, broken ? 0.06 : 0.2, 7), hornMat);
      horn.position.set(x * 0.07, broken ? 0.13 : 0.18, -0.01); horn.rotation.set(-0.35, 0, -x * 0.45); head.add(horn);
      if (broken) { const stump = new THREE.Mesh(new THREE.CircleGeometry(0.02, 7), B.bone); stump.position.set(x * 0.085, 0.16, -0.02); stump.rotation.set(-Math.PI / 2 - 0.35, 0, -x * 0.45); head.add(stump); }
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 4), skin); ear.position.set(x * 0.12, 0.02, -0.01); ear.rotation.z = -x * 1.2; head.add(ear);
      if (x > 0) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), eyeY); eye.scale.set(1, 0.7, 0.5); eye.position.set(x * 0.045, 0.012, 0.118); head.add(eye);
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.026, 0.004), dark); slit.position.set(x * 0.045, 0.012, 0.13); head.add(slit);
      } else {
        const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), swollen); lump.scale.set(0.035, 0.03, 0.022); lump.position.set(x * 0.045, 0.01, 0.112); head.add(lump);   // swollen shut
        const shut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.003, 0.004), dark); shut.position.set(x * 0.045, 0.008, 0.134); head.add(shut);
      }
    }
    const cut = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.004), B.red); cut.rotation.z = 0.5; cut.position.set(0.03, 0.06, 0.125); head.add(cut);
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.003, 0.004), dark); st.rotation.z = 0.5 - Math.PI / 2; st.position.set(0.03 - 0.025 * Math.sin(0.5) + i * 0.012 * Math.sin(0.5), 0.06 - 0.018 + i * 0.012, 0.127); head.add(st); }   // stitches over the brow
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 5), hornMat); goatee.rotation.x = Math.PI; goatee.position.set(0, -0.13, 0.08); head.add(goatee);
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, 0.1);
  head.add(jaw);
  {
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), dark); mouth.scale.set(0.05, 0.03, 0.03); mouth.position.set(0, -0.005, 0.03); jaw.add(mouth);
    const lip = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), B.red); lip.scale.set(0.012, 0.008, 0.008); lip.position.set(0.02, -0.032, 0.05); jaw.add(lip);   // split lip
    for (let k = 0; k < 7; k++) {
      if (k === 2 || k === 5) continue;   // knocked-out teeth
      const len = k === 1 || k === 6 ? 0.03 : 0.016 + rnd() * 0.008;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.006, len, 4), _toothMat); f.rotation.x = Math.PI; f.position.set(-0.036 + k * 0.012, 0.016 - len / 2, 0.05); jaw.add(f);
    }
    const drip = limb(B.red, 0.005, 0.002, 4); drip.span(V(0.02, -0.03, 0.05), V(0.024, -0.1, 0.06)); jaw.add(drip);
  }
  mergeStatic(jaw);

  // Arms: big and muscular, the only limbs it has. Shackles on both wrists,
  // broken chains dragging behind, clawed hands.
  const sh = [-1, 1].map((x) => V(x * 0.24, 0.78, 0.28));
  const arms = [-1, 1].map((side) => {
    const upper = limb(skin, 0.075, 0.06, 12), fore = limb(skin, 0.06, 0.05, 12);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), skin);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), skin);
    const r2 = seeded(900 + side);
    addWound(upper, B, V(side * 0.07, 0.4, 0.02), V(side, 0, 0.3), V(0, 1, 0), 0.14, 0.04, r2, false, { soak: true });
    addWound(fore, B, V(0, 0.5, 0.055), V(0, 0, 1), V(0, 1, 0), 0.1, 0.03, r2, false, { soak: true });
    const hand = makeClawHand(2.0, skin);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12, 1, true), iron);
    cuff.material = iron; cuff.rotation.x = Math.PI / 2; cuff.position.set(0, 0.02, 0.06); hand.add(cuff);
    const lk = new THREE.TorusGeometry(0.02, 0.006, 4, 8);
    for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(lk, iron); l.position.set(side * 0.02 * Math.sin(k), -0.01, 0.11 + k * 0.035); l.rotation.set(Math.PI / 2, k % 2 ? Math.PI / 2 : 0, 0); hand.add(l); }
    if (side > 0) {   // build 122: the red trident, pointing ahead out of its right fist
      const tri = makeTrident();
      tri.scale.setScalar(1 / 2.0); tri.rotation.x = -Math.PI / 2; tri.position.set(0, 0.01, 0.12);
      hand.add(tri);
    }
    mergeStatic(hand);
    root.add(upper, fore, elbow, shoulder, hand);
    return { side, upper, fore, elbow, shoulder, hand };
  });

  let t = 0, scream = 0;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0);
  const setArm = (A, s, w) => {
    el.addVectors(s, w).multiplyScalar(0.5).add(V(A.side * 0.2, 0.16, -0.06));
    A.upper.span(s, el); A.fore.span(el, w);
    A.elbow.position.copy(el); A.shoulder.position.copy(s);
    A.hand.position.copy(w);
  };
  return {
    root,
    slots: { head, hc: V(0, 0.05, 0), hr: 0.14, body, neck: V(0, 0.84, 0.36), sw: 0.24 }, radius: 0.6 * size, size, head: HEAD, trident: true,
    // Throw the head back and scream (the scream-stun ability).
    scream() { scream = 1.2; },
    update(dt, pos, heading, speed) {
      t += dt * (1.2 + speed * 2.4);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      scream = Math.max(0, scream - dt);
      const s = Math.min(1, scream * 3);
      // It hauls itself forward with both arms, the stump dragging.
      body.position.y = Math.abs(Math.sin(t)) * 0.05 * moving;
      body.position.z = Math.sin(t * 2) * 0.06 * moving;
      body.rotation.z = Math.sin(t) * 0.05 * moving;
      body.scale.y = 1 + Math.sin(t * 1.3) * 0.015;                     // ragged breathing
      head.rotation.x = -0.1 + Math.sin(t * 0.5) * 0.06 - s * 0.6 + (s > 0 ? (Math.random() - 0.5) * 0.08 : 0);
      head.rotation.z = Math.sin(t * 0.37) * 0.2 * (1 - s) + (Math.random() < 0.012 ? 0.35 : 0);   // a flinch now and then
      jaw.rotation.x = 0.1 + Math.max(0, Math.sin(t * 0.8)) * 0.08 + s * 0.5;
      neck.span(V(0, 0.8, 0.32).add(body.position), head.position.clone().add(body.position).add(V(0, -0.05, -0.06)));
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        const lift = Math.max(0, Math.cos(ph)) * 0.22 * moving;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        wr.set(A.side * 0.44, 0.03 + lift, 0.5 + Math.sin(ph) * 0.4 * moving);
        setArm(A, shW, wr);
        A.hand.rotation.set(0.25 - lift, Math.PI + A.side * 0.3, 0);
      }
    },
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 1 : 0];
        if (!hw) continue;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        setArm(A, shW, wr.copy(hw).applyMatrix4(inv));
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// Level 5: THE SHADE. A drifting figure of black smoke with no legs, just a
// trailing wisp. Its face is a cracked white porcelain mask with two tiny
// pinpoint white eyes. (Shadow walk: it can vanish completely for a while.)
export function makeShade(size = 1) {
  mats();
  const smoke = new THREE.MeshBasicMaterial({ color: 0x08060a, transparent: true, opacity: 0.55, depthWrite: false });
  const core = new THREE.MeshLambertMaterial({ color: 0x0c0a10 });
  const porcelain = new THREE.MeshLambertMaterial({ color: 0xeae6de });
  const crack = new THREE.MeshBasicMaterial({ color: 0x2a2420 });
  const pin = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const sphere = new THREE.SphereGeometry(1, 10, 8);

  // A solid dark core (so it reads in the light) wrapped in drifting puffs.
  const coreGroup = new THREE.Group();
  body.add(coreGroup);
  const chest = new THREE.Mesh(sphere, core);
  chest.scale.set(0.2, 0.26, 0.14); chest.position.set(0, 1.12, 0);
  const waist = new THREE.Mesh(sphere, core);
  waist.scale.set(0.13, 0.22, 0.1); waist.position.set(0, 0.8, -0.02);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6, 8), core);
  tail.rotation.x = Math.PI; tail.position.set(0, 0.42, -0.06);
  coreGroup.add(chest, waist, tail);
  mergeStatic(coreGroup);
  const puffs = [];
  for (let k = 0; k < 26; k++) {
    const y = 0.15 + (k / 26) * 1.25;
    const w = y < 0.6 ? 0.05 + y * 0.12 : y < 1.25 ? 0.15 + Math.sin((y - 0.6) * 3) * 0.06 : 0.14;
    const p = new THREE.Mesh(sphere, smoke);
    const a = k * 2.4;
    p.userData = { a, y, r: w * 0.8, s: w * (0.8 + Math.random() * 0.5), sp: 0.6 + Math.random() * 0.8 };
    body.add(p);
    puffs.push(p);
  }

  // Head: a hood of smoke around a cracked porcelain mask.
  const HEAD = V(0, 1.5, 0.04);
  const head = new THREE.Group();
  head.position.copy(HEAD);
  body.add(head);
  const hood = new THREE.Mesh(sphere, core);
  hood.scale.set(0.13, 0.15, 0.13); hood.position.set(0, 0.02, -0.03);
  const mask = new THREE.Mesh(sphere, porcelain);
  mask.scale.set(0.095, 0.125, 0.06); mask.position.set(0, 0, 0.075);
  head.add(hood, mask);
  for (const x of [-0.036, 0.036]) {
    const socket = new THREE.Mesh(sphere, _darkMat);
    socket.scale.set(0.014, 0.009, 0.008); socket.position.set(x, 0.025, 0.129);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 5), pin);
    eye.position.set(x, 0.025, 0.137);
    head.add(socket, eye);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.003, 0.004), _darkMat);
  mouth.position.set(0, -0.06, 0.13);
  head.add(mouth);
  for (const [x, y, rz, len] of [[0.04, 0.07, 0.5, 0.07], [0.055, 0.03, 1.2, 0.05], [-0.05, -0.05, -0.4, 0.06], [-0.015, 0.09, -0.2, 0.04]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.003, len, 0.003), crack);
    c.position.set(x, y, 0.133 - Math.abs(x) * 0.3); c.rotation.z = rz;
    head.add(c);
  }
  const headPuffs = [];
  for (let k = 0; k < 6; k++) {
    const p = new THREE.Mesh(sphere, smoke);
    p.userData = { a: k * 1.05 };
    head.add(p);
    headPuffs.push(p);
  }

  // Long smoky arms with clawed hands.
  const sh = [-1, 1].map((x) => V(x * 0.2, 1.28, 0.02));
  const arms = [-1, 1].map((side) => {
    const upper = limb(core, 0.035, 0.025), fore = limb(core, 0.025, 0.018);
    const hand = makeClawHand(1.5, core);
    mergeStatic(hand);
    const wisp = new THREE.Mesh(sphere, smoke);
    root.add(upper, fore, hand, wisp);
    return { side, upper, fore, hand, wisp };
  });

  let t = 0;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0);
  const setArm = (A, s, w) => {
    el.addVectors(s, w).multiplyScalar(0.5).add(V(A.side * 0.12, -0.05, -0.08));
    A.upper.span(s, el); A.fore.span(el, w);
    A.hand.position.copy(w);
    A.wisp.position.copy(el); A.wisp.scale.setScalar(0.06 + Math.sin(t * 2 + A.side) * 0.015);
  };
  return {
    root,
    slots: { head, hc: V(0, 0.02, -0.03), hr: 0.13, body, neck: V(0, 1.38, 0.0), sw: 0.2 }, radius: 0.45 * size, size, head: HEAD,
    update(dt, pos, heading, speed) {
      t += dt * (1 + speed);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      // floats; build 79: when it moves it lurches along in steps (bob + sway), clawing forward with its arms
      body.position.y = 0.06 + Math.sin(t * 1.3) * 0.04 + Math.abs(Math.sin(t * 2.2)) * 0.07 * moving;
      body.rotation.x = 0.15 * moving;                        // leans into the drift
      body.rotation.z = Math.sin(t * 2.2) * 0.08 * moving;
      for (const p of puffs) {
        const u = p.userData, a = u.a + t * u.sp;
        p.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * u.sp + u.a) * 0.03, Math.sin(a) * u.r * 0.7 - moving * (1.3 - u.y) * 0.15);
        p.scale.setScalar(u.s * (0.85 + Math.sin(t * 1.7 + u.a) * 0.2));
      }
      for (const p of headPuffs) {
        const a = p.userData.a + t * 0.8;
        p.position.set(Math.cos(a) * 0.12, 0.05 + Math.sin(a * 2) * 0.04, Math.sin(a) * 0.1 - 0.05);
        p.scale.setScalar(0.06 + Math.sin(t + p.userData.a) * 0.015);
      }
      head.rotation.z = Math.sin(t * 0.4) * 0.15;
      head.rotation.y = Math.sin(t * 0.3) * 0.2;
      for (const A of arms) {
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        wr.set(A.side * 0.32, 0.65 + Math.sin(t + A.side) * 0.05, 0.25 + moving * (0.25 + A.side * Math.sin(t * 2.2) * 0.2));
        setArm(A, shW, wr);
        A.hand.rotation.set(0.6, Math.PI + A.side * 0.3, 0);
      }
    },
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 1 : 0];
        if (!hw) continue;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        setArm(A, shW, wr.copy(hw).applyMatrix4(inv));
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// Level 6: THE SCREECHER. Far too tall and far too thin: a black, starved
// biped wearing a long white skull for a face, its mouth stretched open
// around rows of fangs, with arms so long the claws scrape the floor.
// `head` is where the player's eyes go (its chest); `face` is the real face,
// so it towers over everyone.
export function makeScreecher(size = 1) {
  mats();
  const sk = realSkin();
  const skin = new THREE.MeshLambertMaterial({ color: 0x141214, bumpMap: sk.bumpMap, bumpScale: 2 });
  const sinew = new THREE.MeshLambertMaterial({ color: 0x24201f });
  const mask = new THREE.MeshLambertMaterial({ color: 0xe6e0d2, bumpMap: sk.bumpMap, bumpScale: 0.6 });
  const crack = new THREE.MeshBasicMaterial({ color: 0x3a3028 });
  const throat = new THREE.MeshBasicMaterial({ color: 0x120404 });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const torso = new THREE.Group();
  body.add(torso);
  const sphere = new THREE.SphereGeometry(1, 12, 9);

  // A long, thin, slightly hunched spine: hips -> ribs -> shoulders.
  const spine = new THREE.CatmullRomCurve3([V(0, 1.12, -0.02), V(0, 1.35, -0.04), V(0, 1.58, -0.02), V(0, 1.78, 0.04), V(0, 1.9, 0.1)]);
  for (let k = 0; k <= 18; k++) {
    const tt = k / 18, p = spine.getPoint(tt);
    const w = tt < 0.25 ? 0.075 : tt < 0.5 ? 0.06 : tt < 0.85 ? 0.095 : 0.11;
    const seg = new THREE.Mesh(sphere, skin);
    seg.scale.set(w, 0.07, w * 0.7);
    seg.position.copy(p);
    torso.add(seg);
  }
  for (let k = 0; k < 5; k++) {                       // ribs showing through
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 5, 12, Math.PI), sinew);
    r.position.set(0, 1.56 + k * 0.055, 0.02); r.rotation.set(Math.PI / 2, 0, Math.PI);
    torso.add(r);
  }
  const shoulders = new THREE.Mesh(sphere, skin);
  shoulders.scale.set(0.2, 0.05, 0.07); shoulders.position.set(0, 1.86, 0.08);
  torso.add(shoulders);
  mergeStatic(torso);

  // Long skull mask with a stretched, gaping, fanged mouth.
  const FACE = V(0, 2.1, 0.16);
  const head = new THREE.Group();
  head.position.copy(FACE);
  body.add(head);
  const neck = limb(skin, 0.035, 0.03);
  body.add(neck);
  const cranium = new THREE.Mesh(sphere, mask);
  cranium.scale.set(0.12, 0.15, 0.13); cranium.position.set(0, 0.07, -0.02);
  const cheeks = new THREE.Mesh(sphere, mask);
  cheeks.scale.set(0.1, 0.09, 0.1); cheeks.position.set(0, -0.03, 0.02);
  head.add(cranium, cheeks);
  for (const x of [-0.05, 0.05]) {
    const hole = new THREE.Mesh(sphere, _darkMat);
    hole.scale.set(0.038, 0.05, 0.03); hole.position.set(x, 0.05, 0.1);
    head.add(hole);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.035, 3), _darkMat);
  nose.rotation.x = Math.PI; nose.position.set(0, -0.005, 0.118);
  head.add(nose);
  for (const [x, y, rz, len] of [[0.06, 0.15, 0.5, 0.08], [-0.07, 0.12, -0.8, 0.06], [0.02, 0.2, 0.1, 0.05]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.004, len, 0.004), crack);
    c.position.set(x, y, 0.11 - Math.abs(x) * 0.25); c.rotation.z = rz;
    head.add(c);
  }
  mergeStatic(head);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, 0.04);
  head.add(jaw);
  const mouth = new THREE.Mesh(sphere, throat);
  mouth.scale.set(0.06, 0.13, 0.05); mouth.position.set(0, -0.08, 0.06);
  const chin = new THREE.Mesh(sphere, mask);
  chin.scale.set(0.07, 0.025, 0.05); chin.position.set(0, -0.21, 0.05);
  jaw.add(mouth, chin);
  for (const side of [-1, 1]) { const j = limb(mask, 0.012, 0.01, 5); j.span(V(side * 0.075, 0.02, 0), V(side * 0.058, -0.2, 0.05)); jaw.add(j); }
  for (let k = 0; k < 22; k++) {
    const top = k < 11, i = k % 11;
    const a = ((i + 0.5) / 11) * Math.PI;
    const x = Math.cos(a) * 0.056, z = 0.09 + Math.sin(a) * 0.018;
    const len = 0.03 + (i === 2 || i === 8 ? 0.03 : 0) + Math.random() * 0.012;
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.005, len, 4), _toothMat);
    fang.position.set(x, top ? 0.03 - len / 2 : -0.195 + len / 2, z);
    if (top) fang.rotation.x = Math.PI;
    jaw.add(fang);
  }
  mergeStatic(jaw);

  // Arms that hang to the floor, legs like stilts.
  const sh = [-1, 1].map((x) => V(x * 0.19, 1.86, 0.08));
  const arms = [-1, 1].map((side) => {
    const upper = limb(skin, 0.032, 0.024), fore = limb(skin, 0.024, 0.018);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), sinew);
    const hand = makeClawHand(2.3, skin);
    mergeStatic(hand);
    root.add(upper, fore, elbow, hand);
    return { side, upper, fore, elbow, hand };
  });
  const legs = [-1, 1].map((side) => {
    const thigh = limb(skin, 0.045, 0.03), shin = limb(skin, 0.03, 0.02);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), sinew);
    const foot = new THREE.Mesh(sphere, skin);
    foot.scale.set(0.04, 0.025, 0.11);
    root.add(thigh, shin, knee, foot);
    return { side, thigh, shin, knee, foot };
  });

  let t = 0, scream = 0;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0), hip = V(0, 0, 0), kn = V(0, 0, 0), ft = V(0, 0, 0);
  const setArm = (A, s, w) => {
    el.addVectors(s, w).multiplyScalar(0.5).add(V(A.side * 0.1, 0, -0.08));
    A.upper.span(s, el); A.fore.span(el, w);
    A.elbow.position.copy(el);
    A.hand.position.copy(w);
  };
  return {
    root,
    slots: { head, hc: V(0, 0.07, -0.02), hr: 0.13, body, neck: V(0, 1.88, 0.08), sw: 0.19 }, radius: 0.5 * size, size, head: V(0, 1.5, 0.16), face: FACE,
    // Throw the head back and screech (the screech ability).
    scream() { scream = 1.5; },
    update(dt, pos, heading, speed) {
      t += dt * (1 + speed * 1.8);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      scream = Math.max(0, scream - dt);
      const s = Math.min(1, scream * 3);
      body.position.y = Math.abs(Math.sin(t)) * 0.03 * moving;
      head.rotation.x = 0.1 + Math.sin(t * 0.4) * 0.05 - s * 0.6 + (s > 0 ? (Math.random() - 0.5) * 0.1 : 0);
      head.rotation.z = Math.sin(t * 0.3) * 0.2 * (1 - s) + (Math.random() < 0.01 ? 0.5 : 0);
      jaw.rotation.x = 0.2 + Math.max(0, Math.sin(t * 0.7)) * 0.1 + s * 0.5;
      neck.span(V(0, 1.88, 0.1).add(body.position), head.position.clone().add(body.position).add(V(0, -0.08, -0.06)));
      for (const A of arms) {
        const ph = t + (A.side > 0 ? 0 : Math.PI);
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        if (s > 0) wr.set(A.side * 0.7, 2.0, 0.2);           // arms flung up mid-screech
        else wr.set(A.side * 0.3, 0.18 + Math.max(0, Math.sin(ph)) * 0.05 * moving, 0.15 + Math.sin(ph) * 0.25 * moving);
        setArm(A, shW, wr);
        A.hand.rotation.set(s > 0 ? -1.2 : 1.2, Math.PI + A.side * 0.3, 0);
      }
      for (const Lg of legs) {
        const ph = t + (Lg.side > 0 ? Math.PI : 0);
        hip.set(Lg.side * 0.09, 1.12, -0.02).add(body.position);
        ft.set(Lg.side * 0.13, 0.03 + Math.max(0, Math.sin(ph)) * 0.12 * moving, Math.cos(ph) * 0.35 * moving);
        kn.set(Lg.side * 0.12, 0.58, (hip.z + ft.z) / 2 + 0.1);
        Lg.thigh.span(hip, kn); Lg.shin.span(kn, ft);
        Lg.knee.position.copy(kn);
        Lg.foot.position.copy(ft).add(V(0, 0, 0.06));
      }
    },
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 1 : 0];
        if (!hw) continue;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        setArm(A, shW, wr.copy(hw).applyMatrix4(inv));
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// Level 7: THE LURKER. A starved, pale, blotchy thing on all fours, its
// impossibly long, bony limbs splayed out wide like a spider's, its face a
// skull with deep black eye pits and a huge open mouth of crooked teeth.
// (Teleport: it can vanish and reappear somewhere else in the maze.)
let _lurkerMap;
function lurkerMap() {
  if (_lurkerMap) return _lurkerMap;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#c4b4a2'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {               // grubby blotches and bruises
    const v = Math.random();
    g.fillStyle = v < 0.45 ? `rgba(90,70,60,${Math.random() * 0.18})` : v < 0.6 ? `rgba(120,60,70,${Math.random() * 0.12})` : `rgba(235,225,210,${Math.random() * 0.12})`;
    const r = 2 + Math.random() * 10;
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(60,45,40,0.3)'; g.lineWidth = 1;  // sinew lines
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 8, y + 10 + Math.random() * 25); g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  _lurkerMap = { map, bump };
  return _lurkerMap;
}
export function makeLurker(size = 1) {
  mats();
  const lm = lurkerMap();
  const skin = new THREE.MeshLambertMaterial({ color: 0xffffff, map: lm.map, bumpMap: lm.bump, bumpScale: 3 });
  const knob = new THREE.MeshLambertMaterial({ color: 0xa89484, map: lm.map });
  const throat = new THREE.MeshBasicMaterial({ color: 0x240406 });
  const gum = new THREE.MeshLambertMaterial({ color: 0x5a2626 });
  const yellowTooth = new THREE.MeshLambertMaterial({ color: 0xd8c8a0 });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const torso = new THREE.Group();
  body.add(torso);
  const sphere = new THREE.SphereGeometry(1, 12, 9);

  // Body hunched up high between the limbs: hips (back) -> ribs -> shoulders.
  const spine = new THREE.CatmullRomCurve3([V(0, 0.98, -0.32), V(0, 1.08, -0.12), V(0, 1.1, 0.08), V(0, 1.06, 0.26), V(0, 0.98, 0.38)]);
  for (let k = 0; k <= 18; k++) {
    const tt = k / 18, p = spine.getPoint(tt);
    const w = tt < 0.25 ? 0.1 : tt < 0.45 ? 0.08 : tt < 0.85 ? 0.13 : 0.15;
    const seg = new THREE.Mesh(sphere, skin);
    seg.scale.set(w, 0.085, w * 0.8);
    seg.position.copy(p);
    seg.quaternion.setFromUnitVectors(UP, spine.getTangent(tt).normalize());
    torso.add(seg);
  }
  for (let k = 0; k < 10; k++) {                       // knobbly spine
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), knob);
    v.position.copy(spine.getPoint(0.05 + k * 0.09)).add(V(0, 0.085, 0));
    torso.add(v);
  }
  for (const x of [-0.2, 0.2]) {                       // bony shoulder blades
    const sb = new THREE.Mesh(sphere, skin);
    sb.scale.set(0.09, 0.06, 0.1); sb.position.set(x, 1.06, 0.32);
    torso.add(sb);
  }
  mergeStatic(torso);

  // Head: thrust forward and low, a skull under thin skin.
  const HEAD = V(0, 1.0, 0.6);
  const head = new THREE.Group();
  head.position.copy(HEAD);
  body.add(head);
  const neck = limb(skin, 0.06, 0.05);
  body.add(neck);
  const cranium = new THREE.Mesh(sphere, skin);
  cranium.scale.set(0.15, 0.14, 0.15); cranium.position.set(0, 0.06, -0.02);
  const cheeks = new THREE.Mesh(sphere, skin);
  cheeks.scale.set(0.13, 0.09, 0.11); cheeks.position.set(0, -0.03, 0.04);
  head.add(cranium, cheeks);
  for (const x of [-0.062, 0.062]) {                   // deep black eye pits
    const pit = new THREE.Mesh(sphere, _darkMat);
    pit.scale.set(0.046, 0.056, 0.03); pit.position.set(x, 0.035, 0.125);
    const brow = new THREE.Mesh(sphere, skin);
    brow.scale.set(0.058, 0.022, 0.035); brow.position.set(x, 0.1, 0.12); brow.rotation.z = -Math.sign(x) * 0.25;
    head.add(pit, brow);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.045, 3), _darkMat);
  nose.rotation.x = Math.PI; nose.position.set(0, -0.025, 0.15);
  head.add(nose);
  mergeStatic(head);
  // Jaw: a huge mouth, wide open, crooked yellow teeth.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.08, 0.06);
  head.add(jaw);
  const mouth = new THREE.Mesh(sphere, throat);
  mouth.scale.set(0.07, 0.115, 0.05); mouth.position.set(0, -0.075, 0.07);
  const lips = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 6, 18), gum);
  lips.scale.set(1, 1.5, 1); lips.position.set(0, -0.075, 0.1);
  const chin = new THREE.Mesh(sphere, skin);
  chin.scale.set(0.09, 0.035, 0.07); chin.position.set(0, -0.2, 0.06);
  jaw.add(mouth, lips, chin);
  for (let k = 0; k < 26; k++) {
    const top = k < 13, i = k % 13;
    const a = ((i + 0.5) / 13) * Math.PI;
    const x = Math.cos(a) * 0.065, z = 0.1 + Math.sin(a) * 0.015;
    const len = 0.025 + Math.random() * 0.025;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.007, len, 4), yellowTooth);
    tooth.position.set(x, top ? 0.02 - len / 2 : -0.17 + len / 2, z);
    tooth.rotation.set(top ? Math.PI : 0, 0, (Math.random() - 0.5) * 0.4);
    jaw.add(tooth);
  }
  mergeStatic(jaw);

  // Four very long, bony limbs, elbows and knees jutting up and out,
  // hands and feet with long knobbly fingers splayed on the floor.
  const sh = [-1, 1].map((x) => V(x * 0.2, 1.0, 0.34));
  const arms = [-1, 1].map((side) => {
    const upper = limb(skin, 0.06, 0.042, 9), fore = limb(skin, 0.042, 0.028, 9);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), knob);
    const hand = makeClawHand(2.0, skin);
    mergeStatic(hand);
    root.add(upper, fore, elbow, hand);
    return { side, upper, fore, elbow, hand };
  });
  const legs = [-1, 1].map((side) => {
    const thigh = limb(skin, 0.07, 0.048, 9), shin = limb(skin, 0.046, 0.03, 9);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), knob);
    const foot = makeClawHand(1.7, skin);
    mergeStatic(foot);
    root.add(thigh, shin, knee, foot);
    return { side, thigh, shin, knee, foot };
  });

  let t = 0;
  const shW = V(0, 0, 0), el = V(0, 0, 0), wr = V(0, 0, 0), hip = V(0, 0, 0), kn = V(0, 0, 0), ft = V(0, 0, 0);
  const setArm = (A, s, w) => {
    // Elbow sticks up and out, like a spider's leg.
    el.addVectors(s, w).multiplyScalar(0.5).add(V(A.side * 0.12, 0.14, 0.04));
    A.upper.span(s, el); A.fore.span(el, w);
    A.elbow.position.copy(el);
    A.hand.position.copy(w);
  };
  return {
    root,
    slots: { head, hc: V(0, 0.06, -0.02), hr: 0.15, body, neck: V(0, 1.04, 0.3), sw: 0.2 }, radius: 0.7 * size, size, head: HEAD,
    update(dt, pos, heading, speed) {
      t += dt * (1.3 + speed * 2.6);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      body.position.y = Math.abs(Math.sin(t)) * 0.05 * moving;
      body.position.x = Math.sin(t) * 0.03 * moving;
      head.rotation.x = 0.05 + Math.sin(t * 0.5) * 0.05;
      head.rotation.z = Math.sin(t * 0.33) * 0.2 + (Math.random() < 0.012 ? 0.5 : 0);   // jerky twitches
      jaw.rotation.x = 0.25 + Math.max(0, Math.sin(t * 0.6)) * 0.12;
      neck.span(V(0, 1.02, 0.36).add(body.position), head.position.clone().add(body.position).add(V(0, 0, -0.1)));
      for (const A of arms) {
        const ph = t + (A.side > 0 ? Math.PI : 0);
        const lift = Math.max(0, Math.cos(ph)) * 0.25 * moving;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        wr.set(A.side * 0.85, 0.03 + lift, 0.8 + Math.sin(ph) * 0.3 * moving);
        setArm(A, shW, wr);
        A.hand.rotation.set(0.15 - lift, Math.PI + A.side * 0.7, 0);
      }
      for (const Lg of legs) {
        const ph = t + (Lg.side > 0 ? 0 : Math.PI);
        hip.set(Lg.side * 0.14, 0.98, -0.32).add(body.position);
        ft.set(Lg.side * 0.75, 0.03 + Math.max(0, Math.sin(ph)) * 0.12 * moving, -0.7 + Math.cos(ph) * 0.3 * moving);
        kn.set(Lg.side * 0.55, 0.78, (hip.z + ft.z) / 2 - 0.02);
        Lg.thigh.span(hip, kn); Lg.shin.span(kn, ft);
        Lg.knee.position.copy(kn);
        Lg.foot.position.copy(ft);
        Lg.foot.rotation.set(0.15, Math.PI - Lg.side * 0.9, 0);
      }
    },
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const A of arms) {
        const hw = handsWorld[A.side < 0 ? 1 : 0];
        if (!hw) continue;
        shW.copy(sh[A.side < 0 ? 0 : 1]).add(body.position);
        setArm(A, shW, wr.copy(hw).applyMatrix4(inv));
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}

// Level 8: THE WEAVER. A spider the size of a car: a dark, bristly body on
// eight long jointed legs, and a skull-like face with a cluster of glowing
// red eyes over a gaping mouth crammed with fangs. (Web: it spits a web that
// sticks a survivor in front of it to the spot.)
let _hairTex;
function hairTex() {
  if (_hairTex) return _hairTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2018'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = Math.random();
    g.strokeStyle = v < 0.5 ? `rgba(10,6,4,${0.3 + Math.random() * 0.4})` : `rgba(90,70,50,${Math.random() * 0.35})`;
    g.lineWidth = 1;
    const x = Math.random() * 128, y = Math.random() * 128;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y + 4 + Math.random() * 6); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _hairTex = t;
  return t;
}
export function makeWeaver(size = 1) {
  mats();
  const hair = hairTex();
  const skin = new THREE.MeshLambertMaterial({ color: 0xffffff, map: hair, bumpMap: hair, bumpScale: 3 });
  const joint = new THREE.MeshLambertMaterial({ color: 0x1a120c });
  const face = new THREE.MeshLambertMaterial({ color: 0x4a2620, bumpMap: hair, bumpScale: 2 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false });
  const glowRim = new THREE.MeshBasicMaterial({ color: 0x5a0a06, fog: false });
  const throat = new THREE.MeshBasicMaterial({ color: 0x2a0406 });
  const gum = new THREE.MeshLambertMaterial({ color: 0x6a1a1a });
  const fangMat = new THREE.MeshLambertMaterial({ color: 0xe8e0c8 });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  const body = new THREE.Group();
  root.add(body);
  const sphere = new THREE.SphereGeometry(1, 14, 10);

  // Body: front part (legs attach here) and a big bristly abdomen behind.
  const torso = new THREE.Group();
  body.add(torso);
  const thorax = new THREE.Mesh(sphere, skin);
  thorax.scale.set(0.3, 0.2, 0.34); thorax.position.set(0, 1.08, 0.08);
  const waist = new THREE.Mesh(sphere, skin);
  waist.scale.set(0.12, 0.1, 0.14); waist.position.set(0, 1.12, -0.28);
  const abdomen = new THREE.Mesh(sphere, skin);
  abdomen.scale.set(0.46, 0.4, 0.56); abdomen.position.set(0, 1.28, -0.78); abdomen.rotation.x = -0.25;
  torso.add(thorax, waist, abdomen);
  for (let k = 0; k < 90; k++) {                     // bristles
    const onAb = k < 70;
    const u = Math.random() * Math.PI * 2, v = Math.random() * (onAb ? 0.9 : 0.6);
    const n = V(Math.cos(u) * Math.sin(v * Math.PI), Math.cos(v * Math.PI), Math.sin(u) * Math.sin(v * Math.PI));
    if (n.y < -0.3) continue;
    const sc = onAb ? V(0.46, 0.4, 0.56) : V(0.3, 0.2, 0.34);
    const c0 = onAb ? V(0, 1.28, -0.78) : V(0, 1.08, 0.08);
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.08 + Math.random() * 0.06, 3), joint);
    b.position.set(c0.x + n.x * sc.x, c0.y + n.y * sc.y, c0.z + n.z * sc.z);
    b.quaternion.setFromUnitVectors(UP, n.normalize());
    torso.add(b);
  }
  mergeStatic(torso);

  // Face: a skull-like mask, eight glowing red eyes, a mouth full of fangs.
  const HEAD = V(0, 0.98, 0.52);
  const head = new THREE.Group();
  head.position.copy(HEAD);
  body.add(head);
  const skull = new THREE.Mesh(sphere, face);
  skull.scale.set(0.2, 0.19, 0.17); skull.position.set(0, 0.03, -0.04);
  const snout = new THREE.Mesh(sphere, face);
  snout.scale.set(0.16, 0.12, 0.12); snout.position.set(0, -0.06, 0.06);
  head.add(skull, snout);
  for (const [x, y, r] of [[-0.07, 0.07, 0.036], [0.07, 0.07, 0.036], [-0.14, 0.04, 0.02], [0.14, 0.04, 0.02], [-0.035, 0.14, 0.016], [0.035, 0.14, 0.016], [-0.12, 0.12, 0.014], [0.12, 0.12, 0.014]]) {
    const socket = new THREE.Mesh(sphere, glowRim);
    socket.scale.setScalar(r * 1.35); socket.position.set(x, y, 0.13 - Math.abs(x) * 0.35);
    const eye = new THREE.Mesh(sphere, glow);
    eye.scale.setScalar(r); eye.position.set(x, y, 0.14 - Math.abs(x) * 0.35 + r * 0.3);
    head.add(socket, eye);
  }
  mergeStatic(head);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, 0.08);
  head.add(jaw);
  const mouth = new THREE.Mesh(sphere, throat);
  mouth.scale.set(0.11, 0.13, 0.06); mouth.position.set(0, -0.08, 0.06);
  const lips = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 20), gum);
  lips.scale.set(1, 1.3, 1); lips.position.set(0, -0.08, 0.09);
  jaw.add(mouth, lips);
  for (let k = 0; k < 30; k++) {
    const top = k < 15, i = k % 15;
    const a = ((i + 0.5) / 15) * Math.PI;
    const x = Math.cos(a) * 0.095, z = 0.09 + Math.sin(a) * 0.02;
    const len = 0.035 + (i % 4 === 1 ? 0.04 : 0) + Math.random() * 0.02;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.008, len, 4), fangMat);
    f.position.set(x, top ? 0.04 - len / 2 : -0.2 + len / 2, z);
    if (top) f.rotation.x = Math.PI;
    jaw.add(f);
  }
  for (const side of [-1, 1]) {                       // two big hooked fangs
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.14, 5), fangMat);
    f.position.set(side * 0.08, -0.06, 0.13); f.rotation.set(Math.PI - 0.4, 0, side * 0.25);
    jaw.add(f);
  }
  mergeStatic(jaw);

  // Eight legs, knees high above the body, tips planted far out.
  const legs = [];
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
    const a = (0.35 + k * 0.42) * Math.PI / 1.6;     // spread from forward to back
    const hip = V(side * 0.22, 1.05, 0.22 - k * 0.13);
    const out = V(side * Math.sin(a + 0.25), 0, Math.cos(a + 0.25));
    const femur = limb(skin, 0.05, 0.04, 8), tibia = limb(skin, 0.04, 0.022, 8);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), joint);
    root.add(femur, tibia, knee);
    legs.push({ side, k, hip, out, femur, tibia, knee, group: (k + (side > 0 ? 1 : 0)) % 2 });
  }

  let t = 0;
  const hp = V(0, 0, 0), kn = V(0, 0, 0), ft = V(0, 0, 0);
  const setLeg = (L, foot) => {
    hp.copy(L.hip).add(body.position);
    kn.addVectors(hp, foot).multiplyScalar(0.5).addScaledVector(L.out, 0.12);
    kn.y = Math.max(hp.y, foot.y) + 0.7;
    L.femur.span(hp, kn); L.tibia.span(kn, foot);
    L.knee.position.copy(kn);
  };
  return {
    root,
    slots: { head, hc: V(0, 0.03, -0.04), hr: 0.2, body, neck: V(0, 1.2, 0.05), sw: 0.3 }, radius: 0.9 * size, size, head: HEAD,
    // Rear up and spit a web (the web ability).
    scream() { t += 0; body.position.y = 0.15; },
    update(dt, pos, heading, speed) {
      t += dt * (1.5 + speed * 3);
      root.position.copy(pos);
      if (heading.lengthSq() > 0) root.rotation.y = Math.atan2(heading.x, heading.z);
      const moving = Math.min(1, speed / 1.2);
      body.position.y += (Math.abs(Math.sin(t * 2)) * 0.04 * moving - body.position.y) * Math.min(1, dt * 4);
      body.rotation.z = Math.sin(t) * 0.04 * moving;
      head.rotation.x = Math.sin(t * 0.45) * 0.06;
      head.rotation.y = Math.sin(t * 0.3) * 0.12;
      jaw.rotation.x = 0.2 + Math.max(0, Math.sin(t * 0.7)) * 0.15;
      for (const L of legs) {
        const ph = t + L.group * Math.PI;
        const reachOut = 1.15 - Math.abs(L.k - 1.5) * 0.1;
        ft.copy(L.out).multiplyScalar(reachOut).add(V(L.hip.x * 0.5, 0, L.hip.z));
        ft.z += Math.sin(ph) * 0.25 * moving;
        ft.y = 0.02 + Math.max(0, Math.cos(ph)) * 0.18 * moving;
        setLeg(L, ft);
      }
    },
    // The front two legs reach for your hands.
    reach(handsWorld) {
      root.updateMatrixWorld(true);
      const inv = root.matrixWorld.clone().invert();
      for (const L of legs) {
        if (L.k !== 0) continue;
        const hw = handsWorld[L.side < 0 ? 1 : 0];
        if (!hw) continue;
        setLeg(L, ft.copy(hw).applyMatrix4(inv));
      }
    },
    addTo(scene) { scene.add(root); },
    removeFrom(scene) { scene.remove(root); },
  };
}
