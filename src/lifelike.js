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

// Build 136: SHORT FUR and BLOOD. Fine short strands drawn into the bump map (on top of
// the pores), and a splatter mask: dark wet blood sprayed and dripped over the skin.
let _fur = null;
function furTex() {
  if (_fur) return _fur;
  const base = poreTex().image, c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.drawImage(base, 0, 0);
  let s = 7654321; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {   // short hairs, mostly lying the same way, a few stray
    const x = rnd() * 256, y = rnd() * 256, a = Math.PI / 2 + (rnd() - 0.5) * (rnd() < 0.9 ? 0.5 : 2.4), L = 2.5 + rnd() * 4;
    const v = rnd() < 0.5 ? 60 + rnd() * 40 : 170 + rnd() * 50;
    g.strokeStyle = `rgba(${v},${v},${v},${0.35 + rnd() * 0.4})`; g.lineWidth = 0.6 + rnd() * 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
  }
  _fur = new THREE.CanvasTexture(c);
  _fur.wrapS = _fur.wrapT = THREE.RepeatWrapping;
  _fur.repeat.set(3, 3);
  return _fur;
}
let _blood = null;
function bloodTex() {   // alpha = how bloody (0 clean .. 1 soaked); colour unused
  if (_blood) return _blood;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  let s = 24681357; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const blot = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.7, `rgba(255,255,255,${a * 0.8})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (let i = 0; i < 14; i++) {   // splashes: a blob, a spray of droplets and drips running down
    const x = rnd() * N, y = rnd() * N, r = 10 + rnd() * 34;
    blot(x, y, r, 0.9);
    for (let k = 0; k < 26; k++) { const a = rnd() * 7, d = r * (1 + rnd() * 2.6); blot(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + rnd() * 5 * (1 - d / (r * 3.6)), 0.85); }
    for (let k = 0; k < 4; k++) {
      let dx = x + (rnd() - 0.5) * r * 1.4, dy = y; const len = 20 + rnd() * 70, wd = 2 + rnd() * 3;
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = wd; g.lineCap = 'round';
      g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx + (rnd() - 0.5) * 4, dy + len); g.stroke(); blot(dx, dy + len, wd * 1.3, 0.9);
    }
  }
  for (let i = 0; i < 60; i++) blot(rnd() * N, rnd() * N, 1 + rnd() * 3, 0.7);   // stray specks
  // copy the white into alpha with a dark colour (straight alpha)
  const img = g.getImageData(0, 0, N, N);
  for (let k = 0; k < N * N; k++) { const a = img.data[k * 4 + 3] * (img.data[k * 4] / 255); img.data.set([255, 255, 255, a], k * 4); }
  g.putImageData(img, 0, 0);
  _blood = new THREE.CanvasTexture(c);
  _blood.wrapS = _blood.wrapT = THREE.RepeatWrapping;
  return _blood;
}

const done = new WeakSet();
const _red = new THREE.Color(0xff3020);
function upgrade(mat) {
  if (done.has(mat)) return;
  done.add(mat);
  if (!(mat.isMeshLambertMaterial || mat.isMeshPhongMaterial)) return;
  if (mat.alphaTest > 0 || mat.alphaMap || mat.transparent) return;   // fur layers, smoke and ghosts stay as they are
  if (!mat.bumpMap) { mat.bumpMap = furTex(); mat.bumpScale = 1.6; }   // build 136: short fur (and pores)
  // Build 136: blood splatter. Untextured parts get the splatter as their map; textured parts
  // keep their texture and get the splatter on top through a second sampler.
  const own = !!mat.map;
  // Edge glow colour: the material's own colour pushed toward blood red.
  const base = mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1);
  const lum = own ? 0.35 : base.getHSL({}).l;
  if (!own) mat.map = bloodTex();
  const rim = base.clone().lerp(_red, 0.45).multiplyScalar(0.05 + lum * 0.35);
  const wet = mat.isMeshPhongMaterial ? 0.03 : 0.05;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    shader.uniforms.uRim = { value: rim };
    shader.uniforms.uWet = { value: wet };
    shader.uniforms.uFur = { value: base.clone().multiplyScalar(own ? 0.1 : 0.4) };   // (textured parts: their colour is white, so keep the sheen faint)
    if (own) shader.uniforms.uBlood = { value: bloodTex() };
    const fs = shader.fragmentShader.replace('#include <map_fragment>', `${own ? '#include <map_fragment>' : ''}
      {
        float bl = texture2D(${own ? 'uBlood' : 'map'}, vMapUv * 1.3).a;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.015, 0.01), bl * 0.92);
        bloodWet = bl;
      }`).replace('void main() {', `${own ? 'uniform sampler2D uBlood;\n' : ''}float bloodWet = 0.0;\nvoid main() {`);
    shader.fragmentShader = fs
      .replace('void main() {', 'uniform vec3 uRim;\nuniform float uWet;\nuniform vec3 uFur;\nvoid main() {')
      .replace('#include <opaque_fragment>', `{
        vec3 vd = normalize(vViewPosition);
        float ndv = clamp(abs(dot(normalize(normal), vd)), 0.0, 1.0);
        outgoingLight *= mix(0.62, 1.0, smoothstep(0.0, 0.7, ndv));
        outgoingLight += uRim * pow(1.0 - ndv, 3.0);
        outgoingLight += vec3(uWet) * pow(ndv, 28.0);
        outgoingLight += uFur * pow(1.0 - ndv, 1.6);              // short fur: soft fuzzy sheen at the edges
        outgoingLight += vec3(0.16, 0.02, 0.02) * bloodWet * pow(ndv, 18.0);   // wet blood glints
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'lifelike2' + (own ? 'o' : 'b') + (prev ? prev.toString().length : '');
  mat.needsUpdate = true;
}
export function lifelike(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) o.material.forEach(upgrade); else upgrade(o.material);
  });
  return root;
}
