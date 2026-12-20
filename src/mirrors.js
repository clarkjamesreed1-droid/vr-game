// HUSH: haunted mirrors (build 74).
//
// Old mirrors hang on the walls of every map where you run from something.
// Walk up to one and it really reflects: the room, your friends, the monster,
// and you (a copy of your monkey that only mirrors can see).
// But mirrors lie. Sometimes, when you look into one:
//   - a shadow figure stands right BEHIND you. Turn around: nothing there.
//     (It only exists in the mirror.)
//   - your reflection stops moving for a few seconds, and then catches up.
// The lower your sanity, the more often it happens. And sometimes the thing
// behind you in the mirror is the real monster.
//
// Only the mirror you are looking at (nearest, in front of you, within 6 m) is
// drawn for real, at 512x512, once per frame from the middle of your head.
import * as THREE from '../lib/three/three.module.js';
import { makeShadowFigure, sanityStage } from './sanity.js';

export const SELF_LAYER = 6;       // your reflection (only mirrors see it)
export const HAUNT_LAYER = 5;      // things that are only in the mirror
export const MIRROR = { w: 0.7, h: 1.3, bottom: 0.55, range: 6, gap: 12, count: 10 };

// Seeded random numbers (the same mirrors for everyone in the same map).
export function seeded(key) {
  let h = 1779033703 ^ String(key).length;
  for (const ch of String(key)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inside = (p, boxes, pad = 0) => {
  for (const b of boxes) {
    if (p.x > b.min.x - pad && p.x < b.max.x + pad && p.y > b.min.y - pad && p.y < b.max.y + pad && p.z > b.min.z - pad && p.z < b.max.z + pad) return true;
  }
  return false;
};

// Places for mirrors: the sides of tall walls, with open floor in front of
// them and room for the whole mirror. Returns [{ pos (centre of the glass,
// on the wall), normal (out of the wall), floorY }].
export function findMirrorSpots(boxes, key, opts = {}) {
  const o = { ...MIRROR, ...opts };
  const rnd = seeded(key);
  const tall = boxes.filter((b) => b.max.y - b.min.y >= o.bottom + o.h + 0.25);
  const out = [];
  if (!tall.length) return out;
  const p = new THREE.Vector3();
  for (let tries = 0; tries < 500 && out.length < o.count; tries++) {
    const b = tall[Math.floor(rnd() * tall.length)];
    const face = Math.floor(rnd() * 4);              // -x, +x, -z, +z
    const alongX = face >= 2;
    const lo = alongX ? b.min.x : b.min.z, hi = alongX ? b.max.x : b.max.z;
    if (hi - lo < o.w + 0.3) continue;
    const u = lo + o.w / 2 + 0.15 + rnd() * (hi - lo - o.w - 0.3);
    const n = new THREE.Vector3(face === 0 ? -1 : face === 1 ? 1 : 0, 0, face === 2 ? -1 : face === 3 ? 1 : 0);
    const wallAt = face === 0 ? b.min.x : face === 1 ? b.max.x : face === 2 ? b.min.z : b.max.z;
    const floorY = b.min.y;
    const pos = alongX ? new THREE.Vector3(u, floorY + o.bottom + o.h / 2, wallAt) : new THREE.Vector3(wallAt, floorY + o.bottom + o.h / 2, u);
    // open space in front of the whole mirror, and a floor to stand on
    let ok = true;
    for (const s of [-0.45, 0, 0.45]) for (const [dy, out2] of [[-0.9, 0.06], [0, 0.06], [0.55, 0.06], [-0.9, 0.9], [0.2, 0.9]]) {
      p.copy(pos).addScaledVector(n, out2);
      if (alongX) p.x += s * o.w; else p.z += s * o.w;
      p.y += dy;
      if (inside(p, boxes)) { ok = false; break; }
    }
    if (!ok) continue;
    // nothing standing a little further out either (a gap you'd squeeze into)
    p.copy(pos).addScaledVector(n, 1.6); p.y = floorY + 1.2;
    if (inside(p, boxes)) continue;
    if (out.some((q) => q.pos.distanceTo(pos) < o.gap)) continue;
    out.push({ pos, normal: n, floorY });
  }
  return out;
}

function dirtTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 128, y = Math.random() * 128, r = 1 + Math.random() * 7;
    g.fillStyle = `rgba(${40 + Math.random() * 30},${30 + Math.random() * 20},20,${0.08 + Math.random() * 0.25})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // a crack
  g.strokeStyle = 'rgba(220,220,220,0.35)'; g.lineWidth = 1;
  g.beginPath(); let x = 20 + Math.random() * 88, y = 0; g.moveTo(x, y);
  while (y < 128) { x += (Math.random() - 0.5) * 18; y += 6 + Math.random() * 10; g.lineTo(x, y); }
  g.stroke();
  // dark edges
  const gr = g.createRadialGradient(64, 64, 30, 64, 64, 92);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,8,6,0.75)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  return t;
}

function setLayer(obj, layer) { obj.traverse((o) => o.layers.set(layer)); }

const _wp = new THREE.Vector3(), _n = new THREE.Vector3(), _cam = new THREE.Vector3(), _view = new THREE.Vector3(),
  _look = new THREE.Vector3(), _target = new THREE.Vector3(), _rot = new THREE.Matrix4(), _plane = new THREE.Plane(),
  _clip = new THREE.Vector4(), _q = new THREE.Vector4(), _v = new THREE.Vector3();

export class Mirrors {
  // host: { scene, makeSelf(): model, dressSelf(model) }
  constructor(host) {
    this.h = host;
    this.group = new THREE.Group();
    host.scene.add(this.group);
    this.list = [];
    this.key = '';
    this.rt = new THREE.WebGLRenderTarget(512, 512, { samples: 0 });
    this.tm = new THREE.Matrix4();
    this.vc = new THREE.PerspectiveCamera();
    this.vc.layers.enable(SELF_LAYER); this.vc.layers.enable(HAUNT_LAYER);
    this.frameMat = new THREE.MeshLambertMaterial({ color: 0x3a2412 });
    this.dullMat = new THREE.MeshLambertMaterial({ color: 0x2c3236, emissive: 0x06080a });
    this.liveMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: this.rt.texture }, textureMatrix: { value: this.tm }, dirt: { value: dirtTexture() }, tint: { value: new THREE.Color(0.8, 0.84, 0.86) } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUvP; varying vec2 vUv; void main(){ vUv = uv; vUvP = textureMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform sampler2D dirt; uniform vec3 tint; varying vec4 vUvP; varying vec2 vUv;\nvoid main(){ vec4 c = texture2DProj(tDiffuse, vUvP); vec4 d = texture2D(dirt, vUv); vec3 col = mix(c.rgb * tint, d.rgb * 0.2, d.a); gl_FragColor = vec4(col, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    this.active = null;
    this.self = null; this.selfColor = -1; this.dressT = 0;
    this.haunt = makeShadowFigure();
    setLayer(this.haunt, HAUNT_LAYER);
    this.haunt.visible = false;
    host.scene.add(this.haunt);
    this.hauntState = null;       // { kind: 'behind'|'freeze', life }
    this.cool = 8;
    this.lastActive = null;
  }

  clear() {
    for (const m of this.list) this.group.remove(m.group);
    this.list = []; this.active = null; this.key = '';
    this.endHaunt();
  }

  // Hang mirrors for this place (only rebuilt when the key changes).
  build(boxes, key) {
    if (key === this.key) return;
    this.clear();
    this.key = key;
    for (const s of findMirrorSpots(boxes, key)) {
      const g = new THREE.Group();
      g.position.copy(s.pos).addScaledVector(s.normal, 0.03);
      g.lookAt(g.position.clone().add(s.normal));
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(MIRROR.w, MIRROR.h), this.dullMat);
      glass.position.z = 0.012;
      g.add(glass);
      const t = 0.07;
      for (const [w, h, x, y] of [[MIRROR.w + 2 * t, t, 0, MIRROR.h / 2 + t / 2], [MIRROR.w + 2 * t, t, 0, -MIRROR.h / 2 - t / 2], [t, MIRROR.h, -MIRROR.w / 2 - t / 2, 0], [t, MIRROR.h, MIRROR.w / 2 + t / 2, 0]]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), this.frameMat);
        f.position.set(x, y, 0); g.add(f);
      }
      this.group.add(g);
      this.list.push({ group: g, glass, pos: s.pos.clone(), normal: s.normal.clone() });
    }
  }

  endHaunt() {
    this.haunt.visible = false;
    this.hauntState = null;
  }

  // me: { on, head, yaw, size, look (unit), hands: [Vector3|null], speed, sanity, color, real: [Vector3] (real monsters) }
  update(dt, me) {
    this.cool = Math.max(0, this.cool - dt);
    if (!me.on || !this.list.length) { this.setActive(null); if (this.self) this.self.root.visible = false; this.endHaunt(); return; }
    // the mirror you're looking at
    let best = null, bd = MIRROR.range;
    for (const m of this.list) {
      _v.subVectors(me.head, m.pos);
      const d = _v.length();
      if (d > bd || _v.dot(m.normal) < 0.15) continue;
      _v.multiplyScalar(-1 / d);                   // head -> mirror
      if (_v.x * me.look.x + _v.y * me.look.y + _v.z * me.look.z < 0.1) continue;
      bd = d; best = m;
    }
    this.setActive(best);
    // Your reflection.
    if (!this.self || this.selfColor !== me.color) {
      if (this.self) this.self.removeFrom(this.h.scene);
      this.self = this.h.makeSelf();
      this.self.addTo(this.h.scene);
      this.selfColor = me.color;
      this.dressT = 0;
    }
    if ((this.dressT -= dt) <= 0) { this.dressT = 2; this.h.dressSelf?.(this.self); setLayer(this.self.root, SELF_LAYER); }
    this.self.root.visible = !!best;
    const frozen = this.hauntState?.kind === 'freeze';
    if (best && !frozen) {
      const fwd = _v.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw));
      const root = new THREE.Vector3(me.head.x, me.head.y - 1.1 * me.size, me.head.z).addScaledVector(fwd, -0.06 * me.size);
      this.self.root.scale.setScalar(me.size);
      this.self.update(dt, root, fwd.clone(), me.speed || 0, 'walk');
      this.self.root.updateMatrixWorld(true);
      this.self.reach?.(me.hands);
    }
    // Haunting.
    if (best && best !== this.lastActive && !this.hauntState && this.cool <= 0 && bd < 4) {
      const chance = 0.12 + 0.22 * sanityStage(me.sanity ?? 100);
      if (Math.random() < chance) this.startHaunt(Math.random() < 0.65 ? 'behind' : 'freeze', best, me);
      else this.cool = 6;
    }
    this.lastActive = best;
    const hs = this.hauntState;
    if (hs) {
      hs.life -= dt;
      if (hs.kind === 'behind') {
        // stays right behind you until you turn round to look (then: nothing)
        const m = hs.mirror;
        _v.subVectors(me.head, m.pos).setY(0).normalize();
        this.haunt.position.set(me.head.x + _v.x * 0.9 * me.size, me.head.y - 1.6 * me.size, me.head.z + _v.z * 0.9 * me.size);
        this.haunt.rotation.y = Math.atan2(-_v.x, -_v.z) + Math.PI;
        const facingMirror = -(_v.x * me.look.x + _v.z * me.look.z);
        if (facingMirror < 0.2 || hs.life <= 0 || best !== m) { this.endHaunt(); this.cool = 20; }
      } else if (hs.life <= 0) { this.endHaunt(); this.cool = 15; }
    }
  }

  startHaunt(kind, mirror, me) {
    this.hauntState = { kind, life: kind === 'behind' ? 8 : 2.5 + Math.random() * 1.5, mirror };
    if (kind === 'behind') { this.haunt.scale.setScalar(me.size); this.haunt.setOpacity(1); this.haunt.visible = true; }
  }

  setActive(m) {
    if (m === this.active) return;
    if (this.active) this.active.glass.material = this.dullMat;
    this.active = m;
    if (m) m.glass.material = this.liveMat;
  }

  // Draw the active mirror's reflection (call just before rendering the frame).
  render(renderer, scene, camera) {
    const m = this.active;
    if (!m) return;
    const glass = m.glass, vc = this.vc;
    glass.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);
    _wp.setFromMatrixPosition(glass.matrixWorld);
    _rot.extractRotation(glass.matrixWorld);
    _n.set(0, 0, 1).applyMatrix4(_rot);
    _cam.setFromMatrixPosition(camera.matrixWorld);
    _view.subVectors(_wp, _cam);
    if (_view.dot(_n) > 0) return;
    _view.reflect(_n).negate().add(_wp);
    _rot.extractRotation(camera.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(_cam);
    _target.subVectors(_wp, _look).reflect(_n).negate().add(_wp);
    vc.position.copy(_view);
    vc.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_n);
    vc.lookAt(_target);
    vc.near = 0.05; vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    this.tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.tm.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse).multiply(glass.matrixWorld);
    // oblique near plane: nothing behind the mirror shows up in it
    _plane.setFromNormalAndCoplanarPoint(_n, _wp).applyMatrix4(vc.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const pm = vc.projectionMatrix.elements;
    _q.set((Math.sign(_clip.x) + pm[8]) / pm[0], (Math.sign(_clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
    _clip.multiplyScalar(2 / _clip.dot(_q));
    pm[2] = _clip.x; pm[6] = _clip.y; pm[10] = _clip.z + 1 - 0.003; pm[14] = _clip.w;
    vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
    glass.visible = false;
    const xr = renderer.xr.enabled, sh = renderer.shadowMap.autoUpdate, rt0 = renderer.getRenderTarget();
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, vc);
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = sh;
    renderer.setRenderTarget(rt0);
    glass.visible = true;
  }
}
