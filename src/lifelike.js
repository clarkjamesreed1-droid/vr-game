// Build 123: make every monster look more lifelike. One pass over a model's
// materials (shared ones only once) that adds, without changing the look the
// model was designed with:
//  - fine skin detail (pores and wrinkles) as a bump map where there is none,
//  - subsurface-style edge glow: light bleeding red through thin edges, like
//    real skin held up to a light (also keeps the silhouette readable in the dark),
//  - a soft wet sheen where the surface faces you (your headlamp on damp skin),
//  - darker grazing angles, so round shapes read as solid and heavy.
// Glowing (MeshBasic) parts like eyes are left alone.
import * as THREE from '../lib/three/three.module.js';

let _pores = null;
function poreTex() {
  if (_pores) return _pores;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  let s = 1234567; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {   // pores
    const v = rnd() < 0.5 ? 40 : 200, r = 0.6 + rnd() * 1.6;
    g.fillStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.35})`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, r, 0, 7); g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {     // creases and wrinkles
    let x = rnd() * 256, y = rnd() * 256; const a = rnd() * Math.PI;
    g.strokeStyle = `rgba(30,30,30,${0.25 + rnd() * 0.3})`; g.lineWidth = 0.8 + rnd() * 1.4; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += Math.cos(a) * 9 + (rnd() - 0.5) * 6; y += Math.sin(a) * 9 + (rnd() - 0.5) * 6; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 40; i++) {     // soft lumps under the skin
    const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 18, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(220,220,220,0.35)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  _pores = new THREE.CanvasTexture(c);
  _pores.wrapS = _pores.wrapT = THREE.RepeatWrapping;
  _pores.repeat.set(3, 3);
  return _pores;
}

const done = new WeakSet();
const _red = new THREE.Color(0xff3020);
function upgrade(mat) {
  if (done.has(mat)) return;
  done.add(mat);
  if (!(mat.isMeshLambertMaterial || mat.isMeshPhongMaterial)) return;
  if (mat.alphaTest > 0 || mat.alphaMap || mat.transparent) return;   // fur layers, smoke and ghosts stay as they are
  if (!mat.bumpMap) { mat.bumpMap = poreTex(); mat.bumpScale = 0.7; }
  // Edge glow colour: the material's own colour pushed toward blood red.
  const base = mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1);
  const lum = mat.map ? 0.35 : base.getHSL({}).l;
  const rim = base.clone().lerp(_red, 0.45).multiplyScalar(0.05 + lum * 0.35);
  const wet = mat.isMeshPhongMaterial ? 0.03 : 0.05;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    shader.uniforms.uRim = { value: rim };
    shader.uniforms.uWet = { value: wet };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uRim;\nuniform float uWet;\nvoid main() {')
      .replace('#include <opaque_fragment>', `{
        vec3 vd = normalize(vViewPosition);
        float ndv = clamp(abs(dot(normalize(normal), vd)), 0.0, 1.0);
        outgoingLight *= mix(0.62, 1.0, smoothstep(0.0, 0.7, ndv));
        outgoingLight += uRim * pow(1.0 - ndv, 3.0);
        outgoingLight += vec3(uWet) * pow(ndv, 28.0);
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'lifelike1' + (prev ? prev.toString().length : '');
  mat.needsUpdate = true;
}
export function lifelike(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) o.material.forEach(upgrade); else upgrade(o.material);
  });
  return root;
}
