// HUSH: walkie-talkies (build 74).
//
// In every mode where you run from something, a walkie-talkie hangs on your
// LEFT hip. Reach down to it and hold GRIP to take it; let go of GRIP and it
// goes back on your hip. While you hold it:
//   TRIGGER (hold) = talk. Everyone on the same CHANNEL hears you, anywhere
//                    on the map, through their own radio (crackly radio voice).
//   A / X          = change channel (1-4), so you only talk to certain players.
// The catch: radios make noise. When someone talks, your voice AND every radio
// on that channel play out loud: the AI monsters hear them (they come to
// look), and a player monster near a radio hears the voice coming out of it.
// The little screen on the radio shows the channel and your SANITY.
import * as THREE from '../lib/three/three.module.js';

export const CHANNELS = 4;
export const SPEAKER_RANGE = 12;   // m: players hear somebody else's radio this far away
export const AI_RANGE = 20;        // m: AI monsters hear a radio (or someone talking into one) this far
export const GRAB_RANGE = 0.2;     // m: how close your hand must be to your hip to take the radio
export const HIP = { side: -0.2, down: 0.78, fwd: 0.06 };   // left hip, from the head (m, at size 1)

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Where your left hip is (for the radio), from your head and which way you face.
export function hipPos(head, yaw, size = 1, out = V(0, 0, 0)) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  // facing -Z at yaw 0; right is +X
  const fx = -s, fz = -c, rx = c, rz = -s;
  return out.set(
    head.x + (rx * HIP.side + fx * HIP.fwd) * size,
    head.y - HIP.down * size,
    head.z + (rz * HIP.side + fz * HIP.fwd) * size,
  );
}

// Noise the AI monsters can hear: every radio on a channel someone is talking
// on (loud), and the talker themself (their voice). people: [{ id, pos (radio
// / hip), head, ch, tx }]. Returns [{ id, pos, loud }].
export function radioNoises(people) {
  const out = [];
  for (const t of people) {
    if (!t.tx || !t.ch) continue;
    out.push({ id: t.id, pos: t.head || t.pos, loud: 0.7 });
    for (const r of people) if (r !== t && r.ch === t.ch) out.push({ id: r.id, pos: r.pos, loud: 0.9 });
  }
  return out;
}

// How *you* hear one talker's radio voice: through your own radio (you are on
// their channel), through the nearest other radio on that channel that is in
// earshot (`at`, with a volume), or not at all.
// me: { id, pos, ch } (ch 0 = no radio, e.g. the monster); talker: { id, ch, tx };
// radios: [{ id, pos, ch }] (everyone else's radios).
export function radioRoute(me, talker, radios) {
  if (!talker.tx || !talker.ch) return { mine: false, at: null, vol: 0 };
  if (me.ch && me.ch === talker.ch && me.id !== talker.id) return { mine: true, at: null, vol: 1 };
  let at = null, best = SPEAKER_RANGE;
  for (const r of radios) {
    if (r.id === talker.id || r.ch !== talker.ch) continue;
    const d = r.pos.distanceTo(me.pos);
    if (d < best) { best = d; at = r.pos; }
  }
  if (!at) return { mine: false, at: null, vol: 0 };
  const k = 1 - best / SPEAKER_RANGE;
  return { mine: false, at, vol: Math.max(0.08, k * k) };
}

// ---- Sounds -------------------------------------------------------------------------
// The "kshhk" a radio makes when someone starts or stops talking.
export function squelch(sound, at = null, vol = 0.35) {
  const ctx = sound.ctx, t = ctx.currentTime, sr = ctx.sampleRate, len = Math.floor(sr * 0.16);
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (i < sr * 0.12 ? 1 : Math.exp(-(i - sr * 0.12) / (sr * 0.01)));
  const n = ctx.createBufferSource(); n.buffer = buf;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.9;
  const g = ctx.createGain(); g.gain.value = vol;
  n.connect(bp).connect(g).connect(at ? sound.positional(at, 1.5) : sound.listener.getInput());
  n.start(t);
}

// A short garbled "voice" through the radio that nobody really said (a
// hallucination at low sanity): murmuring formants under static.
export function fakeVoice(sound, dur = 1.8) {
  const ctx = sound.ctx, t = ctx.currentTime, out = sound.listener.getInput();
  const g = ctx.createGain(); g.gain.value = 0.0001;
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.08);
  g.gain.setValueAtTime(0.22, t + dur - 0.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.1;
  const o = ctx.createOscillator(); o.type = 'sawtooth';
  // a sing-song "help me" pitch contour, random each time
  const p0 = 150 + Math.random() * 60;
  o.frequency.setValueAtTime(p0, t);
  for (let k = 1; k <= 6; k++) o.frequency.linearRampToValueAtTime(p0 * (0.8 + Math.random() * 0.5), t + (dur * k) / 6);
  // syllables: the formant filter jumps around 4-5 times a second
  const f2 = ctx.createBiquadFilter(); f2.type = 'peaking'; f2.Q.value = 4; f2.gain.value = 18;
  for (let s = 0; s < dur; s += 0.2) f2.frequency.setValueAtTime(500 + Math.random() * 1800, t + s);
  const am = ctx.createGain(); am.gain.value = 0;
  for (let s = 0; s < dur; s += 0.2) { am.gain.setValueAtTime(0.1, t + s); am.gain.linearRampToValueAtTime(1, t + s + 0.06); am.gain.linearRampToValueAtTime(0.2, t + s + 0.18); }
  o.connect(f2).connect(am).connect(bp).connect(g).connect(out);
  // static under it
  const sr = ctx.sampleRate, len = Math.floor(sr * dur), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.25;
  const n = ctx.createBufferSource(); n.buffer = buf; n.connect(bp);
  o.start(t); o.stop(t + dur); n.start(t);
}

// ---- The radio you carry ------------------------------------------------------------
function makeModel() {
  const g = new THREE.Group();
  const body = new THREE.MeshLambertMaterial({ color: 0x1d2024 });
  const trim = new THREE.MeshLambertMaterial({ color: 0xe0a020 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.035), body);
  g.add(box);
  const grill = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.004), new THREE.MeshLambertMaterial({ color: 0x0b0c0e }));
  grill.position.set(0, -0.035, 0.019); g.add(grill);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.09, 6), body);
  ant.position.set(0.018, 0.105, 0); g.add(ant);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 10), trim);
  knob.position.set(-0.017, 0.072, 0); g.add(knob);
  const ptt = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.04, 0.02), trim);
  ptt.position.set(-0.033, 0.015, 0); g.add(ptt);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: 0x300000 }));
  lamp.position.set(0.02, 0.06, 0.018); g.add(lamp);
  // little screen: CH n + sanity bar
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.034), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  screen.position.set(0, 0.022, 0.0181); g.add(screen);
  return { g, lamp, cv, tex };
}

export class Radio {
  constructor({ scene, sound, store = null }) {
    this.sound = sound;
    this.store = store;
    this.ch = Math.min(CHANNELS, Math.max(1, +(store?.get('hush.radio.ch')) || 1));
    this.held = -1;        // which hand holds it (-1: on your hip)
    this.tx = false;       // talking (trigger held)
    this.on = false;
    this.m = makeModel();
    this.m.g.visible = false;
    scene.add(this.m.g);
    this.lastGrip = [false, false];
    this.lastAx = [false, false];
    this.hip = V(0, 0, 0);
    this.drawn = '';
    this.sanity = 100;
    this.rx = 0;           // > 0 while you are receiving somebody (screen shows RX)
  }

  get pos() { return this.held >= 0 ? this.m.g.position : this.hip; }

  setChannel(c) {
    this.ch = ((c - 1 + CHANNELS) % CHANNELS) + 1;
    try { this.store?.set('hush.radio.ch', String(this.ch)); } catch { /* no storage */ }
  }

  draw() {
    const key = `${this.ch}|${this.tx}|${this.rx > 0}|${Math.round(this.sanity / 5)}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const { cv, tex } = this.m, g = cv.getContext('2d');
    g.fillStyle = this.tx ? '#3a1a10' : '#1c3a1c'; g.fillRect(0, 0, 128, 96);
    g.fillStyle = this.tx ? '#ff9060' : '#90ff90'; g.font = 'bold 34px monospace'; g.textAlign = 'center';
    g.fillText(`CH ${this.ch}`, 64, 36);
    g.font = 'bold 16px monospace';
    g.fillText(this.tx ? 'TALKING' : this.rx > 0 ? 'RX' : 'A/X: CHANNEL', 64, 58);
    // sanity bar
    g.strokeStyle = g.fillStyle; g.lineWidth = 2; g.strokeRect(10, 70, 108, 16);
    const s = Math.max(0, Math.min(1, this.sanity / 100));
    g.fillStyle = s > 0.7 ? '#90ff90' : s > 0.4 ? '#ffe060' : s > 0.15 ? '#ff9040' : '#ff3030';
    g.fillRect(12, 72, 104 * s, 12);
    tex.needsUpdate = true;
  }

  // me: { on, head, yaw, size, hands: [Vector3|null] (world), quats: [Quaternion], grip, trigger, ax: [bool,bool], sanity, pulse(i,s,ms) }
  // Returns { started, stopped } (you began / stopped talking this frame).
  update(dt, me) {
    const out = { started: false, stopped: false };
    const was = this.tx;
    this.on = !!me.on;
    this.rx = Math.max(0, this.rx - dt);
    if (!this.on) {
      this.m.g.visible = false; this.held = -1; this.tx = false;
      this.lastGrip = [false, false]; this.lastAx = [false, false];
      if (was) out.stopped = true;
      return out;
    }
    this.sanity = me.sanity ?? 100;
    hipPos(me.head, me.yaw, me.size, this.hip);
    const g = this.m.g;
    g.visible = true;
    if (this.held < 0) {
      for (let i = 0; i < 2; i++) {
        const h = me.hands[i];
        if (h && me.grip[i] && !this.lastGrip[i] && h.distanceTo(this.hip) < GRAB_RANGE * (me.size || 1)) {
          this.held = i; me.pulse?.(i, 0.4, 40); break;
        }
      }
    } else if (!me.grip[this.held] || !me.hands[this.held]) {
      this.held = -1; me.pulse?.(0, 0.2, 30);
    }
    if (this.held >= 0) {
      const i = this.held;
      g.position.copy(me.hands[i]);
      g.quaternion.copy(me.quats[i]);
      g.rotateX(-0.5);
      this.tx = !!me.trigger[i];
      if (me.ax[i] && !this.lastAx[i]) { this.setChannel(this.ch + 1); this.sound.beep(1400, 0.05, 0.08); me.pulse?.(i, 0.3, 30); }
    } else {
      this.tx = false;
      g.position.copy(this.hip);
      g.quaternion.setFromEuler(new THREE.Euler(0, me.yaw, 0));
      g.rotateZ(0.12);
    }
    this.lastGrip = [!!me.grip[0], !!me.grip[1]];
    this.lastAx = [!!me.ax[0], !!me.ax[1]];
    this.m.lamp.material.color.setHex(this.tx ? 0xff2010 : this.rx > 0 ? 0x20ff40 : 0x300000);
    if (this.tx && !was) { out.started = true; squelch(this.sound, null, 0.25); if (this.held >= 0) me.pulse?.(this.held, 0.25, 40); }
    if (!this.tx && was) { out.stopped = true; squelch(this.sound, null, 0.2); }
    this.draw();
    return out;
  }
}
