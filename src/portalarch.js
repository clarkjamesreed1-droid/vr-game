// HUSH: a stone portal arch (build 61): old stone blocks with glowing runes
// around a rippling, glowing liquid surface in the mode's colour.
// The arch stands on y = 0, centred on x = 0, facing +z. Opening: 2.2 m wide, 2.9 m tall.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

const RUNES = ['\u16A0', '\u16A2', '\u16A6', '\u16A8', '\u16B1', '\u16B2', '\u16B7', '\u16B9', '\u16BA', '\u16BE', '\u16C1', '\u16C3', '\u16C7', '\u16C8', '\u16C9', '\u16CA'];
export const ARCH = { w: 2.2, straight: 1.8, r: 1.1 };

// Shared between all arches (made once).
let shared = null;
function sharedStuff() {
  if (shared) return shared;
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const stoneMap = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#5a5650'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 700; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 2 + Math.random() * 6); }
    // cracks and moss
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2;
    for (let k = 0; k < 5; k++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(40,70,30,${Math.random() * 0.35})`; g.beginPath(); g.arc(Math.random() * w, h - Math.random() * 60, 4 + Math.random() * 10, 0, 7); g.fill(); }
  });
  stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping;
  const runeMap = tex(512, 512, (g) => {
    g.fillStyle = '#fff'; g.font = 'bold 96px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    RUNES.forEach((r, i) => g.fillText(r, (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 68));
  });
  shared = { stone: new THREE.MeshLambertMaterial({ map: stoneMap }), runeMap };
  return shared;
}

// Where the blocks go: up each side, round the top.
export function archBlocks() {
  const out = [], R = ARCH.r + 0.27, side = ARCH.w / 2 + 0.27;
  for (let i = 0; i < 3; i++) { out.push([-side, 0.3 + i * 0.6, 0]); out.push([side, 0.3 + i * 0.6, 0]); }
  const n = 7;
  for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / (n - 1)); out.push([Math.cos(a) * R, ARCH.straight + Math.sin(a) * R, a - Math.PI / 2]); }
  return out;
}

export function makeArch(color) {
  const S = sharedStuff();
  const col = new THREE.Color(color);
  const group = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const blocks = archBlocks();
  // stones (one mesh)
  const stones = blocks.map(([x, y, rz], i) => {
    const g = new THREE.BoxGeometry(0.54 + (i % 3) * 0.03, 0.56, 0.5);
    g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, 0.15), q.setFromEuler(e.set(0, 0, rz + (i % 2 ? 0.03 : -0.03))), one));
    return g.toNonIndexed();
  });
  group.add(new THREE.Mesh(mergeGeometries(stones), S.stone));
  // runes on the stones (one mesh, one glowing material)
  const runes = blocks.map(([x, y, rz], i) => {
    const g = new THREE.PlaneGeometry(0.34, 0.34);
    const k = (i * 5 + Math.floor(color % 7)) % RUNES.length, u0 = (k % 4) / 4, v0 = 1 - (Math.floor(k / 4) + 1) / 4;
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) / 4, v0 + uv.getY(j) / 4);
    g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, 0.405), q.setFromEuler(e.set(0, 0, rz)), one));
    return g;
  });
  const runeMat = new THREE.MeshBasicMaterial({ map: S.runeMap, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  group.add(new THREE.Mesh(mergeGeometries(runes), runeMat));
  // the rippling surface
  const shape = new THREE.Shape();
  const hw = ARCH.w / 2;
  shape.moveTo(-hw, 0); shape.lineTo(-hw, ARCH.straight); shape.absarc(0, ARCH.straight, ARCH.r, Math.PI, 0, true); shape.lineTo(hw, 0); shape.lineTo(-hw, 0);
  const geo = new THREE.ShapeGeometry(shape, 24);
  const pa = geo.attributes.position, uv = new Float32Array(pa.count * 2), top = ARCH.straight + ARCH.r;
  for (let i = 0; i < pa.count; i++) { uv[i * 2] = (pa.getX(i) + hw) / ARCH.w; uv[i * 2 + 1] = pa.getY(i) / top; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const surfMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { t: { value: 0 }, col: { value: col } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t; uniform vec3 col; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - vec2(0.5, 0.45)) * vec2(1.0, 1.4);
        float r = length(p);
        float wv = sin(r * 40.0 - t * 4.0) * 0.5 + 0.5;
        float wv2 = sin((vUv.x + vUv.y) * 25.0 + t * 2.0) * 0.5 + 0.5;
        float edge = smoothstep(0.0, 0.06, min(min(vUv.x, 1.0 - vUv.x), vUv.y));
        vec3 c = col * (0.35 + 0.5 * wv * wv2) + vec3(1.0) * pow(wv * wv2, 8.0) * 0.6 + col * (1.0 - edge) * 0.8;
        gl_FragColor = vec4(c, 0.93);
      }`,
  });
  const surf = new THREE.Mesh(geo, surfMat); surf.position.z = 0.06; group.add(surf);
  return {
    group,
    tick(t, phase = 0) {
      surfMat.uniforms.t.value = t + phase;
      runeMat.opacity = 0.6 + 0.4 * Math.sin(t * 2 + phase);
    },
  };
}
