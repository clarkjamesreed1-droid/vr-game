// HUSH: sanity and hallucinations (build 74).
//
// In every mode where you run from something you have SANITY (0-100, shown on
// your walkie-talkie's screen). It drains while you are alone (no friend
// within 6 m) and faster when a monster is near; it comes back while you stay
// close to a friend. The lower it gets, the more your own headset lies to you.
// Nothing here is real and nobody else sees or hears it:
//   stage 1 (below 70): footsteps behind you, whispers in your ear
//   stage 2 (below 40): + a shadow figure at the end of a hallway (it's gone
//                        when you look at it or get close), doors slamming,
//                        your heartbeat, the edges of your view go dark
//   stage 3 (below 15): + writing on the walls, the figure CHARGES you, fake
//                        voices on your walkie-talkie
import * as THREE from '../lib/three/three.module.js';

export const SANITY = {
  max: 100,
  alone: 0.55,      // per second, alone
  friends: 2.0,     // per second back, with a friend near you
  near: 2.5,        // extra per second at the monster's feet (less further away)
  friendR: 6,       // m: a friend this close counts
  monsterR: 14,     // m: a monster this close drains you
};

// One step of sanity. ctx: { friends: number of friends near you, monsterDist: m (Infinity = none) }.
export function sanityStep(s, dt, { friends = 0, monsterDist = Infinity } = {}) {
  let d = friends > 0 ? SANITY.friends : -SANITY.alone;
  if (monsterDist < SANITY.monsterR) d -= SANITY.near * (1 - monsterDist / SANITY.monsterR);
  return Math.min(SANITY.max, Math.max(0, s + d * dt));
}

export const sanityStage = (s) => (s >= 70 ? 0 : s >= 40 ? 1 : s >= 15 ? 2 : 3);

// Average seconds between events, per stage [0, 1, 2, 3] (0 = never).
export const EVERY = {
  steps:   [0, 16, 11, 8],
  whisper: [0, 26, 16, 10],
  figure:  [0, 0, 22, 14],
  slam:    [0, 0, 24, 15],
  writing: [0, 0, 0, 20],
  charge:  [0, 0, 0, 24],
  radio:   [0, 0, 0, 22],
};

// Ray from `o` along unit `d` (up to `max` m) against axis-aligned boxes.
// Returns { dist, normal } of the first hit, or null.
export function rayBoxes(o, d, max, boxes) {
  let best = max, nrm = null;
  for (const b of boxes) {
    let t0 = 0, t1 = best, axis = -1, sign = 0;
    let ok = true;
    for (let a = 0; a < 3; a++) {
      const k = a === 0 ? 'x' : a === 1 ? 'y' : 'z';
      const od = d[k], oo = o[k], lo = b.min[k], hi = b.max[k];
      if (Math.abs(od) < 1e-9) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
      let ta = (lo - oo) / od, tb = (hi - oo) / od, s = -1;
      if (ta > tb) { const q = ta; ta = tb; tb = q; s = 1; }
      if (ta > t0) { t0 = ta; axis = a; sign = s; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) { ok = false; break; }
    }
    if (!ok || axis < 0 || t0 >= best) continue;
    best = t0;
    nrm = new THREE.Vector3(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0);
  }
  return nrm ? { dist: best, normal: nrm } : null;
}

// The shadow figure: a tall, thin, black shape with two white eyes.
export function makeShadowFigure() {
  const g = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: 0x020203, transparent: true, opacity: 1 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 1 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 1.55, 8), dark); body.position.y = 0.95; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), dark); head.scale.set(1, 1.25, 1); head.position.y = 1.9; g.add(head);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 1.15, 6), dark);
    arm.position.set(0.2 * s, 1.15, 0); arm.rotation.z = 0.12 * s; g.add(arm);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eye); e.position.set(0.055 * s, 1.93, -0.13); g.add(e);
  }
  g.userData.mats = [dark, eye];
  g.setOpacity = (o) => { for (const m of g.userData.mats) m.opacity = o; };
  return g;
}

// Red writing on a wall.
const WORDS = ['IT HEARS YOU', 'BEHIND YOU', "DON'T TALK", 'TURN AROUND', 'HUSH', 'NO WAY OUT', "IT'S HERE", 'STAY QUIET'];
function writingMesh(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(120,0,0,0.92)';
  g.font = 'bold 74px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 82);
  // drips
  for (let i = 0; i < 14; i++) { const x = 40 + Math.random() * 432, w = 3 + Math.random() * 4; g.fillRect(x, 100, w, 20 + Math.random() * 70); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.675), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  return m;
}

// Dark edges of your view (a sphere around your head, see-through in the middle).
function makeVignette() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    uniforms: { amt: { value: 0 }, pulse: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float amt; uniform float pulse; varying vec3 vDir; void main(){ float c = clamp(-vDir.z, 0.0, 1.0); float e = smoothstep(0.98, 0.55, c); float a = e * amt * (0.85 + 0.15 * pulse); gl_FragColor = vec4(0.05 * pulse, 0.0, 0.0, a); }',
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), mat);
  m.renderOrder = 18; m.frustumCulled = false; m.visible = false;
  return m;
}

// ---- Sounds (all synthesized, all only in your headset) ----------------------------------
function noiseBuf(ctx, sec) {
  const sr = ctx.sampleRate, len = Math.floor(sr * sec), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function thud(sound, at, t, vol = 0.5) {
  const ctx = sound.ctx, n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx, 0.12);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  n.connect(lp).connect(g).connect(at ? sound.positional(at, 2) : sound.listener.getInput());
  n.start(t);
}
function whisperSound(sound, at) {
  const ctx = sound.ctx, t = ctx.currentTime, D = 1.6;
  const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx, D);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
  for (let s = 0; s < D; s += 0.14) bp.frequency.setValueAtTime(1800 + Math.random() * 3200, t + s);
  const g = ctx.createGain(); g.gain.value = 0;
  for (let s = 0; s < D - 0.15; s += 0.28) { g.gain.setValueAtTime(0.0, t + s); g.gain.linearRampToValueAtTime(0.5 + Math.random() * 0.4, t + s + 0.08); g.gain.linearRampToValueAtTime(0.05, t + s + 0.24); }
  g.gain.linearRampToValueAtTime(0, t + D);
  n.connect(bp).connect(g).connect(sound.positional(at, 0.6));
  n.start(t);
}
function heartbeat(sound, vol) {
  const t = sound.ctx.currentTime;
  for (const [dt, v] of [[0, 1], [0.22, 0.7]]) {
    const ctx = sound.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(70, t + dt); o.frequency.exponentialRampToValueAtTime(40, t + dt + 0.15);
    g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.5 * vol * v, t + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.18);
    o.connect(g).connect(sound.listener.getInput()); o.start(t + dt); o.stop(t + dt + 0.2);
  }
}

const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();

export class Hallucinations {
  // host: { scene, camera, sound, radioFake(): plays a fake call on your radio (if you have one) }
  constructor(host) {
    this.h = host;
    this.figure = makeShadowFigure();
    this.figure.visible = false;
    host.scene.add(this.figure);
    this.vig = makeVignette();
    host.camera.add(this.vig);
    this.writing = null;
    this.reset();
  }

  reset() {
    this.timers = Object.fromEntries(Object.keys(EVERY).map((k) => [k, 6 + Math.random() * 8]));
    this.fig = null;           // { kind: 'stand'|'charge', life, looked }
    this.figure.visible = false;
    if (this.writing) { this.writing.parent?.remove(this.writing); this.writing = null; }
    this.beatT = 0;
    this.vig.visible = false;
    this.vigAmt = 0;
  }

  // A spot on open floor `dist` m away, within `cone` radians of where you look,
  // that you can see from your head. Returns a Vector3 (feet) or null.
  spotAhead(me, dist, cone) {
    for (let tries = 0; tries < 16; tries++) {
      const a = me.yaw + (Math.random() * 2 - 1) * cone * (tries < 8 ? 1 : 2);
      _d.set(-Math.sin(a), 0, -Math.cos(a));
      const hit = rayBoxes(me.head, _d, dist + 0.6, me.boxes);
      const far = hit ? hit.dist - 0.6 : dist;
      if (far < Math.min(dist * 0.6, 4)) continue;
      _p.copy(me.head).addScaledVector(_d, far);
      // something to stand on (or the ground of this level)
      const down = rayBoxes(_p, _q.set(0, -1, 0), 4, me.boxes);
      const floorY = down ? _p.y - down.dist : me.head.y - 1.6 * me.size;
      if (Math.abs(floorY - (me.head.y - 1.6 * me.size)) > 1.2) continue;   // not another floor
      return new THREE.Vector3(_p.x, floorY, _p.z);
    }
    return null;
  }

  // me: { on, sanity, head, yaw, size, boxes, look: unit Vector3 }
  update(dt, t, me) {
    if (!me.on) { if (this.vig.visible || this.fig || this.writing) this.reset(); return; }
    const st = sanityStage(me.sanity);
    // Vignette + heartbeat from stage 2.
    const want = st >= 3 ? 0.62 : st >= 2 ? 0.3 : 0;
    this.vigAmt += (want - this.vigAmt) * Math.min(1, dt * 0.8);
    this.vig.visible = this.vigAmt > 0.01;
    this.vig.material.uniforms.amt.value = this.vigAmt;
    if (st >= 2) {
      const period = st >= 3 ? 0.62 : 0.85;
      this.beatT -= dt;
      if (this.beatT <= 0) { this.beatT = period; heartbeat(this.h.sound, st >= 3 ? 0.9 : 0.5); }
      this.vig.material.uniforms.pulse.value = Math.max(0, 1 - (period - this.beatT) * 4);
    }
    // Random events.
    for (const k of Object.keys(EVERY)) {
      const every = EVERY[k][st];
      if (!every) continue;
      this.timers[k] -= dt;
      if (this.timers[k] > 0) continue;
      this.timers[k] = every * (0.6 + Math.random() * 0.8);
      this.fire(k, me);
    }
    this.updateFigure(dt, me);
    if (this.writing) {
      this.writing.userData.life -= dt;
      const l = this.writing.userData.life;
      this.writing.material.opacity = Math.min(1, l / 1.5);
      if (l <= 0) { this.writing.parent?.remove(this.writing); this.writing = null; }
    }
  }

  fire(kind, me) {
    const s = this.h.sound, back = _d.set(Math.sin(me.yaw), 0, Math.cos(me.yaw));
    if (kind === 'steps') {
      // 4-6 steps walking up behind you
      const n = 4 + Math.floor(Math.random() * 3), t0 = s.ctx.currentTime;
      const side = (Math.random() - 0.5) * 2;
      for (let i = 0; i < n; i++) {
        const dist = 5 - i * 0.6;
        const at = me.head.clone().addScaledVector(back, dist).add(new THREE.Vector3(Math.cos(me.yaw) * side, -1.5 * me.size, -Math.sin(me.yaw) * side));
        thud(s, at, t0 + i * 0.45, 0.35 + i * 0.05);
      }
    } else if (kind === 'whisper') {
      const side = Math.random() < 0.5 ? -1 : 1;
      whisperSound(s, me.head.clone().add(new THREE.Vector3(Math.cos(me.yaw) * 0.35 * side, 0, -Math.sin(me.yaw) * 0.35 * side)).addScaledVector(back, 0.15));
    } else if (kind === 'slam') {
      const a = me.yaw + Math.PI * (Math.random() * 2 - 1);
      s.bang(me.head.clone().add(new THREE.Vector3(-Math.sin(a) * 9, 0, -Math.cos(a) * 9)), 0.45);
    } else if (kind === 'figure' || kind === 'charge') {
      if (this.fig) return;
      const at = this.spotAhead(me, kind === 'charge' ? 10 : 7 + Math.random() * 6, kind === 'charge' ? 0.3 : 0.6);
      if (!at) { this.timers[kind] = 3; return; }
      this.figure.position.copy(at);
      this.figure.scale.setScalar(me.size);
      this.figure.setOpacity(1);
      this.figure.visible = true;
      this.fig = { kind: kind === 'charge' ? 'charge' : 'stand', life: kind === 'charge' ? 4 : 6, looked: 0, fade: -1 };
      if (kind === 'charge') s.screech?.();
    } else if (kind === 'writing') {
      if (this.writing) return;
      const look = me.look.clone().setY(0).normalize();
      const hit = rayBoxes(me.head, look, 6, me.boxes);
      if (!hit || hit.dist < 1.2 || Math.abs(hit.normal.y) > 0.5) { this.timers.writing = 3; return; }
      const m = writingMesh(WORDS[Math.floor(Math.random() * WORDS.length)]);
      m.position.copy(me.head).addScaledVector(look, hit.dist - 0.02);
      m.position.y = me.head.y - 0.15 * me.size;
      m.lookAt(m.position.clone().add(hit.normal));
      m.userData.life = 7;
      this.h.scene.add(m);
      this.writing = m;
    } else if (kind === 'radio') {
      this.h.radioFake?.();
    }
  }

  updateFigure(dt, me) {
    const f = this.fig, g = this.figure;
    if (!f) return;
    // face you
    g.rotation.y = Math.atan2(me.head.x - g.position.x, me.head.z - g.position.z) + Math.PI;
    _d.set(g.position.x - me.head.x, 0, g.position.z - me.head.z);
    const dist = _d.length();
    f.life -= dt;
    if (f.fade >= 0) {
      f.fade -= dt;
      g.setOpacity(Math.max(0, f.fade / 0.35));
      if (f.fade <= 0) { g.visible = false; this.fig = null; }
      return;
    }
    if (f.kind === 'charge') {
      const step = Math.min(dist, 7.5 * me.size * dt);
      g.position.addScaledVector(_d.normalize(), -step);
      if (dist < 0.9 * me.size || f.life <= 0) { this.h.sound.whoosh?.(); this.h.pulse?.(0.8, 120); f.fade = 0.15; }
      return;
    }
    // standing: it goes when you stare at it, walk up to it, or after a while
    const lookDot = me.look.x * (_d.x / dist) + me.look.z * (_d.z / dist);
    if (lookDot > 0.97) f.looked += dt;
    if (f.looked > 0.7 || dist < 4 * me.size || f.life <= 0) { f.fade = 0.35; if (f.looked > 0.7) this.h.sound.whoosh?.(); }
  }
}
