// HUSH: synthesized sounds (no audio files): light hum, alarm siren, chimes.
// The siren is positioned at the exit, so you can follow it by ear.
import * as THREE from '../lib/three/three.module.js';

export class Sound {
  constructor(camera, scene) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    this.ctx = this.listener.context;
    this.scene = scene;
    this.siren = null;
    this.hum = null;
  }

  resume() {
    if (this.ctx.state !== 'running') this.ctx.resume();
    if (!this.hum) this.startHum();
  }

  // Fluorescent-light buzz, very quiet.
  startHum() {
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 60;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 300;
    const g = this.ctx.createGain();
    g.gain.value = 0.012;
    o.connect(f).connect(g).connect(this.listener.getInput());
    o.start();
    this.hum = { o, g };
  }

  beep(freq = 660, dur = 0.12, vol = 0.15, type = 'square') {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.listener.getInput());
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  chime() {
    [784, 1046, 1318].forEach((f, i) => setTimeout(() => this.beep(f, 0.25, 0.12, 'triangle'), i * 90));
  }

  sting(lose) {
    const notes = lose ? [220, 185, 147, 110] : [523, 659, 784, 1046];
    notes.forEach((f, i) => setTimeout(() => this.beep(f, 0.4, 0.15, lose ? 'sawtooth' : 'triangle'), i * 160));
  }

  // Looping skittering-legs sound attached to a creature (louder up close).
  attachSkitter(object3D) {
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, sr, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < 26; i++) {
      const at = Math.floor(Math.random() * (sr - 400));
      const amp = 0.3 + Math.random() * 0.7;
      for (let k = 0; k < 300; k++) d[at + k] += (Math.random() * 2 - 1) * amp * Math.exp(-k / 40);
    }
    const audio = new THREE.PositionalAudio(this.listener);
    audio.setBuffer(buf);
    audio.setLoop(true);
    audio.setRefDistance(1.5);
    audio.setRolloffFactor(1.4);
    audio.setVolume(0);
    object3D.add(audio);
    audio.play();
    return audio;
  }

  // Build 104: a chainsaw engine on an object (positional). Returns { set(level 0..1), stop() }:
  // 0 = idling (a low putter), 1 = revving (a loud angry buzz).
  attachChainsaw(object3D) {
    const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
    const shaper = c.createWaveShaper(); const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 4); } shaper.curve = curve;
    const lfo = c.createOscillator(), lfoGain = c.createGain(); lfo.frequency.value = 9; lfoGain.gain.value = 6; lfo.connect(lfoGain); lfoGain.connect(o1.frequency);
    const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900;
    const mix = c.createGain(); mix.gain.value = 0.5;
    o1.connect(shaper); o2.connect(shaper); shaper.connect(filt); filt.connect(mix);
    const audio = new THREE.PositionalAudio(this.listener);
    audio.setNodeSource(mix); audio.setRefDistance(1.2); audio.setRolloffFactor(1.6); audio.setVolume(0);
    object3D.add(audio);
    o1.start(); o2.start(); lfo.start();
    let lvl = -1;
    return {
      audio,
      set(level, on = true) {
        if (Math.abs(level - lvl) < 0.02 && on) return; lvl = level;
        const t = c.currentTime;
        o1.frequency.setTargetAtTime(48 + level * 95, t, 0.08); o2.frequency.setTargetAtTime(96 + level * 190, t, 0.08);
        filt.frequency.setTargetAtTime(700 + level * 2400, t, 0.08);
        lfo.frequency.setTargetAtTime(9 + level * 20, t, 0.1);
        audio.setVolume(on ? 0.25 + level * 0.55 : 0);
      },
      stop() { audio.setVolume(0); try { o1.stop(); o2.stop(); lfo.stop(); } catch (e) { /* already stopped */ } object3D.remove(audio); },
    };
  }

  // Death scream: noise burst + falling howl.
  // Jump-scare scream: a loud, shrieking, high-pitched howl (about 1.6 s).
  // Several detuned saw waves with a fast wobble, a pitch that climbs then
  // cracks, a hiss of noise and some distortion. Goes straight to your ears
  // (not positional) and through a limiter so it's loud but not clipped.
  // Build 137b (catch scare): everything goes quiet (duck), a wet breath right in your ear,
  // then later your heartbeat slows and stops (flatline).
  duck(v, ramp = 0.06) {
    const g = this.listener.gain.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + ramp);
  }
  breath() {   // bypasses the duck: straight to the speakers
    const ctx = this.ctx, t = ctx.currentTime, D = 0.55, sr = ctx.sampleRate;
    const buf = ctx.createBuffer(2, Math.ceil(sr * D), sr);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (c ? 0.55 : 1); }   // louder on the left: it's beside you
    const n = ctx.createBufferSource(); n.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(500, t); bp.frequency.linearRampToValueAtTime(1100, t + D * 0.6); bp.frequency.linearRampToValueAtTime(700, t + D);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + D * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + D);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(55, t + D);   // low growl under it
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.18, t + D * 0.6); og.gain.exponentialRampToValueAtTime(0.0001, t + D);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    n.connect(bp).connect(g).connect(ctx.destination); o.connect(lp).connect(og).connect(ctx.destination);
    n.start(t); o.start(t); o.stop(t + D + 0.05);
  }
  flatline() {
    const ctx = this.ctx, t0 = ctx.currentTime, out = this.listener.getInput();
    const thump = (t, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.16); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3); };
    let t = t0 + 0.1;
    for (const [gap, v] of [[0.55, 0.9], [0.75, 0.7], [1.05, 0.45]]) { thump(t, v); thump(t + 0.2, v * 0.6); t += gap; }   // slowing heartbeat
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 1000;   // ...then the long beep
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.03); g.gain.setValueAtTime(0.07, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(g).connect(out); o.start(t); o.stop(t + 2.3);
  }

  scream() {
    const ctx = this.ctx, t = ctx.currentTime, D = 1.6;
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -6; out.ratio.value = 12; out.attack.value = 0.002; out.release.value = 0.1;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(1.0, t + 0.02);
    master.gain.setValueAtTime(1.0, t + D - 0.35);
    master.gain.exponentialRampToValueAtTime(0.0001, t + D);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; curve[i] = Math.tanh(x * 4); }
    shaper.curve = curve;
    shaper.connect(master).connect(out).connect(this.listener.getInput());
    // Wobble shared by the voices (a frantic, warbling shriek).
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(18, t); lfo.frequency.linearRampToValueAtTime(34, t + D);
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 90;
    lfo.connect(lfoAmt);
    for (const [base, vol] of [[1250, 0.35], [1890, 0.3], [2600, 0.22], [940, 0.25]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 0.75, t);
      o.frequency.exponentialRampToValueAtTime(base * 1.25, t + 0.25);   // rising shriek
      o.frequency.exponentialRampToValueAtTime(base * 1.05, t + 0.9);
      o.frequency.exponentialRampToValueAtTime(base * 1.4, t + D);       // voice cracks upward
      o.detune.value = (Math.random() - 0.5) * 40;
      lfoAmt.connect(o.frequency);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = base * 1.3; bp.Q.value = 0.8;
      const g = ctx.createGain(); g.gain.value = vol;
      o.connect(bp).connect(g).connect(shaper);
      o.start(t); o.stop(t + D + 0.05);
    }
    // Breathy hiss.
    const sr = ctx.sampleRate, buf = ctx.createBuffer(1, Math.ceil(sr * D), sr), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = buf;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
    const ng = ctx.createGain(); ng.gain.value = 0.35;
    n.connect(hp).connect(ng).connect(shaper);
    n.start(t);
    lfo.start(t); lfo.stop(t + D + 0.05);
    // A low thump at the very start.
    const k = ctx.createOscillator(); k.type = 'sine';
    k.frequency.setValueAtTime(120, t); k.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    const kg = ctx.createGain(); kg.gain.setValueAtTime(0.9, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    k.connect(kg).connect(out);
    k.start(t); k.stop(t + 0.35);
  }

  screech() {
    const t = this.ctx.currentTime;
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, sr, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < sr; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.25));
    const n = this.ctx.createBufferSource();
    n.buffer = buf;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(80, t + 1.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    n.connect(g); o.connect(g);
    g.connect(this.listener.getInput());
    n.start(t); o.start(t); o.stop(t + 1.4);
  }

  // Shotgun blast: a loud noise burst with a deep boom, fading out (echo-ish).
  bang(at = null, vol = 1) {
    const t = this.ctx.currentTime, sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.9);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.exp(-i / (sr * 0.05)) + 0.25 * Math.exp(-i / (sr * 0.35)));
    const n = this.ctx.createBufferSource();
    n.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.5);
    const o = this.ctx.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.3);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(1.0 * vol, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    const g = this.ctx.createGain();
    g.gain.value = 1.3 * vol;
    const out = at ? this.positional(at) : this.listener.getInput();
    n.connect(lp); lp.connect(g); g.connect(out);
    o.connect(og); og.connect(out);
    n.start(t); o.start(t); o.stop(t + 0.4);
  }

  // Pump-action "chk-chk".
  pump() {
    const t = this.ctx.currentTime;
    for (const [dt, f] of [[0, 1800], [0.16, 1300]]) {
      const sr = this.ctx.sampleRate, len = Math.floor(sr * 0.05);
      const buf = this.ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.008));
      const n = this.ctx.createBufferSource();
      n.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 3;
      const g = this.ctx.createGain(); g.gain.value = 1.6;
      n.connect(bp); bp.connect(g); g.connect(this.listener.getInput());
      n.start(t + dt);
    }
  }

  // Hotel hide & seek taunts: silly noises from a hider's furniture.
  // kind: 0 squeak, 1 honk, 2 fart, 3 quack, 4 boing.
  taunt(kind, at = null) {
    const c = this.ctx, t = c.currentTime;
    const out = at ? this.positional(at, 4) : this.listener.getInput();
    const g = c.createGain(); g.connect(out);
    const o = c.createOscillator();
    const env = (peak, len) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.02); g.gain.setValueAtTime(peak, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
    if (kind === 0) {          // rubber-duck squeak: two quick rising chirps
      o.type = 'square';
      o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(2200, t + 0.12);
      o.frequency.setValueAtTime(1000, t + 0.16); o.frequency.exponentialRampToValueAtTime(2600, t + 0.3);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 2;
      o.connect(f).connect(g); env(0.5, 0.34); o.start(t); o.stop(t + 0.36);
    } else if (kind === 1) {   // clown horn: honk-honk
      o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      o.connect(f).connect(g);
      for (const [a, b] of [[0, 0.18], [0.26, 0.5]]) { g.gain.setValueAtTime(0.0001, t + a); g.gain.exponentialRampToValueAtTime(0.5, t + a + 0.02); g.gain.setValueAtTime(0.5, t + b - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + b); }
      o.frequency.setValueAtTime(300, t + 0.26);
      o.start(t); o.stop(t + 0.52);
    } else if (kind === 2) {   // whoopee cushion: a low wobbling buzz
      o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(55, t + 0.7);
      const lfo = c.createOscillator(); lfo.frequency.value = 22; const lg = c.createGain(); lg.gain.value = 25;
      lfo.connect(lg).connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
      o.connect(f).connect(g); env(0.8, 0.75); o.start(t); lfo.start(t); o.stop(t + 0.77); lfo.stop(t + 0.77);
    } else if (kind === 3) {   // quack: nasal, dropping pitch
      o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(330, t + 0.22);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 4;
      o.connect(f).connect(g); env(0.9, 0.24); o.start(t); o.stop(t + 0.26);
    } else {                   // boing: a spring wobbling down
      o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(600, t + 0.08); o.frequency.exponentialRampToValueAtTime(140, t + 0.6);
      const lfo = c.createOscillator(); lfo.frequency.value = 14; const lg = c.createGain(); lg.gain.value = 40;
      lfo.connect(lg).connect(o.frequency);
      o.connect(g); env(0.6, 0.65); o.start(t); lfo.start(t); o.stop(t + 0.67); lfo.stop(t + 0.67);
    }
  }

  // Whooshing down the water slide (or the laundry chute): rushing water / air.
  slide(dur = 3) {
    const c = this.ctx, t = c.currentTime, sr = c.sampleRate, len = Math.floor(sr * (dur + 0.3));
    const buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource(); n.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(500, t); bp.frequency.linearRampToValueAtTime(1600, t + dur * 0.5); bp.frequency.linearRampToValueAtTime(800, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.3); g.gain.setValueAtTime(0.35, t + dur - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.2);
    n.connect(bp).connect(g).connect(this.listener.getInput());
    n.start(t); n.stop(t + dur + 0.3);
  }

  // Jumping into the pool. big: a cannonball.
  splash(at = null, big = false) {
    const c = this.ctx, t = c.currentTime, sr = c.sampleRate, L = big ? 1.4 : 0.8, len = Math.floor(sr * L);
    const buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const k = i / sr;
      // A hard slap, then bubbly fizz that dies away.
      d[i] = (Math.random() * 2 - 1) * (Math.exp(-k / 0.04) * 1.2 + Math.exp(-k / (L * 0.35)) * 0.5 * (0.6 + 0.4 * Math.sin(k * 90 + Math.random())));
    }
    const n = c.createBufferSource(); n.buffer = buf;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(big ? 4000 : 6000, t); lp.frequency.exponentialRampToValueAtTime(900, t + L);
    const g = c.createGain(); g.gain.value = big ? 1.6 : 1.0;
    const out = at ? this.positional(at, big ? 8 : 5) : this.listener.getInput();
    n.connect(lp).connect(g).connect(out);
    n.start(t);
  }

  // A one-off sound placed in the world (for other players' shots).
  positional(at, ref = 3) {
    const holder = new THREE.Object3D();
    holder.position.copy(at);
    this.scene.add(holder);
    const p = new THREE.PositionalAudio(this.listener);
    p.setRefDistance(ref);
    holder.add(p);
    setTimeout(() => this.scene.remove(holder), 2000);
    return p.getOutput();
  }

  // Loud looping alarm beeps on an object (the noise maker). setVolume(0) = quiet.
  attachBeeper(object3D) {
    const sr = this.ctx.sampleRate, len = sr; // 1 s loop: three fast chirps
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (const start of [0, 0.18, 0.36]) {
      const a = Math.floor(start * sr), n = Math.floor(0.12 * sr);
      for (let i = 0; i < n; i++) {
        const f = 1500 + 900 * (i / n);
        d[a + i] = Math.sign(Math.sin(2 * Math.PI * f * (i / sr))) * 0.6 * Math.min(1, (n - i) / 400);
      }
    }
    const audio = new THREE.PositionalAudio(this.listener);
    audio.setBuffer(buf);
    audio.setLoop(true);
    audio.setRefDistance(4);
    audio.setRolloffFactor(1.0);
    audio.setVolume(0);
    object3D.add(audio);
    audio.play();
    return audio;
  }

  // A short wet squelch (picking up an organ, build 64).
  squelch(vol = 0.6) {
    const t = this.ctx.currentTime, sr = this.ctx.sampleRate, len = Math.floor(sr * 0.22);
    const buf = this.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.06));
    const n = this.ctx.createBufferSource(); n.buffer = buf;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3;
    bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(250, t + 0.2);
    const g = this.ctx.createGain(); g.gain.value = vol;
    n.connect(bp).connect(g).connect(this.listener.getInput());
    n.start(t);
  }

  // Wet tearing / squelching when a body is ripped apart.
  rip() {
    const t = this.ctx.currentTime;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.9);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let crackle = 0;
    for (let i = 0; i < len; i++) {
      if (Math.random() < 0.004) crackle = 1;            // fibres snapping
      crackle *= 0.995;
      const env = Math.exp(-i / (sr * 0.35));
      d[i] = (Math.random() * 2 - 1) * env * (0.35 + crackle);
    }
    const n = this.ctx.createBufferSource();
    n.buffer = buf;
    const bp = this.ctx.createBiquadFilter();             // wet, mid-heavy
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, t);
    bp.frequency.exponentialRampToValueAtTime(380, t + 0.8);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.value = 1.4;
    // A deep squelchy thump underneath.
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.35);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.6, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    n.connect(bp); bp.connect(g); g.connect(this.listener.getInput());
    o.connect(og); og.connect(this.listener.getInput());
    n.start(t); o.start(t); o.stop(t + 0.5);
  }

  // Low growl when the monster is released.
  // A big gong: low partials with a long ringing decay. vol 0..1.
  gong(vol = 1) {
    const t = this.ctx.currentTime;
    for (const [f, a, d] of [[82, 0.35, 6], [131, 0.2, 5], [197, 0.14, 4], [263, 0.08, 3], [349, 0.05, 2.2], [523, 0.03, 1.4]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 1.01, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 1.5);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(a * vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(this.listener.getInput());
      o.start(t); o.stop(t + d + 0.1);
    }
  }

  // Whoosh of flames (filtered noise).
  whoosh() {
    const sr = this.ctx.sampleRate, t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, sr, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(300, t);
    f.frequency.linearRampToValueAtTime(1800, t + 0.25);
    f.frequency.linearRampToValueAtTime(200, t + 1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1);
    src.connect(f).connect(g).connect(this.listener.getInput());
    src.start(t); src.stop(t + 1);
  }

  // A ghost's BOO: a low wavering moan from a point (positional).
  moan(at = null) {
    const ctx = this.ctx, t = ctx.currentTime, D = 1.8;
    const out = at ? this.positional(at) : this.listener.getInput();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
    g.gain.setValueAtTime(0.5, t + D - 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + D);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(900, t + 0.6);
    f.frequency.linearRampToValueAtTime(400, t + D);
    for (const [base, type] of [[180, 'sawtooth'], [271, 'triangle']]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(base, t);
      o.frequency.linearRampToValueAtTime(base * 1.5, t + 0.7);
      o.frequency.linearRampToValueAtTime(base * 0.8, t + D);
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 6; lg.gain.value = base * 0.04;
      lfo.connect(lg).connect(o.frequency);
      o.connect(f);
      o.start(t); o.stop(t + D); lfo.start(t); lfo.stop(t + D);
    }
    f.connect(g).connect(out);
  }

  // Lights buzzing and popping (a ghost's FLICKER).
  buzz() {
    const ctx = this.ctx, t = ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), s = t + i * 0.26 + Math.random() * 0.08;
      o.type = 'square'; o.frequency.value = 100 + Math.random() * 20;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.12, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.15);
      o.connect(g).connect(this.listener.getInput());
      o.start(s); o.stop(s + 0.16);
    }
  }

  // The Screecher: a long, piercing, wavering high-pitched screech.
  highScreech(D = 2.4) {
    const ctx = this.ctx, t = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(0.55, t + 0.05);
    master.gain.setValueAtTime(0.55, t + D - 0.5);
    master.gain.exponentialRampToValueAtTime(0.0001, t + D);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) { const x = (i / 255.5) - 1; curve[i] = Math.tanh(x * 3); }
    shaper.curve = curve;
    shaper.connect(master).connect(this.listener.getInput());
    for (const [f0, type] of [[2900, 'sawtooth'], [3700, 'square'], [4600, 'sawtooth'], [2200, 'triangle']]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0 * 0.7, t);
      o.frequency.exponentialRampToValueAtTime(f0, t + 0.15);
      o.frequency.setValueAtTime(f0, t + D - 0.6);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + D);
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 9 + Math.random() * 6; depth.gain.value = f0 * 0.04;
      lfo.connect(depth).connect(o.frequency);
      const g = ctx.createGain(); g.gain.value = 0.22;
      o.connect(g).connect(shaper);
      o.start(t); o.stop(t + D); lfo.start(t); lfo.stop(t + D);
    }
  }

  // The Shade fades out of (or back into) sight.
  shadowFade(out = true) {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(out ? 320 : 70, t);
    o.frequency.exponentialRampToValueAtTime(out ? 60 : 300, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    o.connect(g).connect(this.listener.getInput());
    o.start(t); o.stop(t + 1);
    this.whoosh();
  }

  // Pins knocked over (a short clatter).
  clatter(n = 5) {
    for (let i = 0; i < n; i++) setTimeout(() => this.beep(900 + Math.random() * 900, 0.06, 0.06, 'square'), i * 35 + Math.random() * 30);
  }

  growl() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t);
    o.frequency.linearRampToValueAtTime(45, t + 1.5);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 18;
    const lg = this.ctx.createGain();
    lg.gain.value = 15;
    lfo.connect(lg).connect(o.frequency);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    o.connect(g).connect(this.listener.getInput());
    o.start(t); lfo.start(t); o.stop(t + 1.7); lfo.stop(t + 1.7);
  }

  // Wailing siren placed at `pos` in the world.
  startSiren(pos) {
    this.stopSiren();
    const audio = new THREE.PositionalAudio(this.listener);
    audio.setRefDistance(3);
    audio.setRolloffFactor(0.6);
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 700;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.8;
    const depth = this.ctx.createGain();
    depth.gain.value = 250;
    lfo.connect(depth).connect(o.frequency);
    const g = this.ctx.createGain();
    g.gain.value = 0.25;
    o.connect(g);
    audio.setNodeSource(g);
    const holder = new THREE.Object3D();
    holder.position.copy(pos).setY(2);
    holder.add(audio);
    this.scene.add(holder);
    o.start(); lfo.start();
    this.siren = { o, lfo, holder };
  }

  stopSiren() {
    if (!this.siren) return;
    this.siren.o.stop(); this.siren.lfo.stop();
    this.scene.remove(this.siren.holder);
    this.siren = null;
  }

  // Party music (build 56): a made-up dance loop at 124 BPM, all synthesized:
  // kick drum, off-beat hi-hats, a bouncing bass line and chord stabs.
  startParty() {
    if (this.party) return;
    const ctx = this.ctx, out = ctx.createGain();
    out.gain.value = 0.32;
    out.connect(this.listener.getInput());
    const sr = ctx.sampleRate, noise = ctx.createBuffer(1, sr * 0.1, sr);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const beat = 60 / 124, step = beat / 4;
    const bass = [45, 45, 57, 45, 43, 43, 55, 43, 41, 41, 53, 41, 43, 43, 55, 47]; // midi notes, one per 8th
    const chords = [[57, 60, 64], [55, 59, 62], [53, 57, 60], [55, 59, 62]];
    const hz = (n) => 440 * 2 ** ((n - 69) / 12);
    const p = { out, next: ctx.currentTime + 0.1, n: 0 };
    const kick = (t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3); };
    const hat = (t, v) => { const b = ctx.createBufferSource(); b.buffer = noise; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); b.connect(f).connect(g).connect(out); b.start(t); b.stop(t + 0.06); };
    const tone = (t, f, dur, type, v, cut) => { const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(fl).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02); };
    p.timer = setInterval(() => {
      while (p.next < ctx.currentTime + 0.25) {
        const t = p.next, k = p.n % 16, bar = Math.floor(p.n / 16) % 4;
        if (k % 4 === 0) kick(t);
        if (k % 4 === 2) hat(t, 0.25); else if (k % 2 === 1) hat(t, 0.08);
        if (k % 2 === 0) tone(t, hz(bass[(bar * 4 + k / 2) % 16]), step * 1.6, 'sawtooth', 0.22, 600);
        if (k === 2 || k === 10 || k === 14) for (const n of chords[bar]) tone(t, hz(n), step * 1.5, 'square', 0.045, 2200);
        p.n++; p.next += step;
      }
    }, 50);
    this.party = p;
  }

  stopParty() {
    if (!this.party) return;
    clearInterval(this.party.timer);
    const g = this.party.out.gain; g.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    const out = this.party.out; setTimeout(() => out.disconnect(), 1500);
    this.party = null;
  }

  // CHASE MUSIC (build 134): a pounding heartbeat, a low pulsing drone and shrieking strings,
  // all synthesized. setChase(level 0..1) fades it in and out; at 0 for a while it stops.
  // Build 139: LAST SURVIVOR music. A deep, uneasy drone with a slow ticking clock and a lone
  // high note now and then. level 0..1 (fades in and out).
  setLast(level) {
    const ctx = this.ctx;
    if (level > 0 && !this.last) {
      const out = ctx.createGain(); out.gain.value = 0; out.connect(this.listener.getInput());
      const L = { out, oscs: [], next: ctx.currentTime + 0.2, n: 0 };
      for (const [f, type, v] of [[36.7, 'sawtooth', 0.12], [37.3, 'sawtooth', 0.1], [55, 'triangle', 0.08], [77.8, 'sine', 0.05]]) {   // D1 beating against itself + a sour tritone above
        const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
        o.type = type; o.frequency.value = f; g.gain.value = v; lp.type = 'lowpass'; lp.frequency.value = 260;
        o.connect(lp).connect(g).connect(out); o.start(); L.oscs.push(o);
      }
      L.timer = setInterval(() => {
        while (L.next < ctx.currentTime + 0.3) {
          const t = L.next, o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'square'; o.frequency.value = L.n % 2 ? 1800 : 1500;   // tick... tock
          g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03);
          o.connect(g).connect(out); o.start(t); o.stop(t + 0.04);
          if (L.n % 8 === 4) {   // a lone, cold high note
            const b = ctx.createOscillator(), bg = ctx.createGain(); b.type = 'sine'; b.frequency.value = [622, 587, 659, 554][(L.n / 8 | 0) % 4];
            bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.06, t + 0.05); bg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
            b.connect(bg).connect(out); b.start(t); b.stop(t + 2.5);
          }
          L.n++; L.next += 0.9;
        }
      }, 100);
      this.last = L;
    }
    const L = this.last;
    if (!L || (level <= 0 && L.stopT)) return;   // (already fading out)
    const t = ctx.currentTime;
    L.out.gain.cancelScheduledValues(t); L.out.gain.setTargetAtTime(level * 0.9, t, 0.6);
    clearTimeout(L.stopT); L.stopT = null;
    if (level <= 0) L.stopT = setTimeout(() => { clearInterval(L.timer); for (const o of L.oscs) o.stop(); L.out.disconnect(); if (this.last === L) this.last = null; }, 3000);
  }

  setChase(level) {
    if (level > 0 && !this.chase) {
      const ctx = this.ctx, out = ctx.createGain();
      out.gain.value = 0; out.connect(this.listener.getInput());
      const c = { out, next: ctx.currentTime + 0.05, n: 0, level: 0 };
      const hz = (n) => 440 * 2 ** ((n - 69) / 12);
      const thump = (t, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.14); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(g).connect(out); o.start(t); o.stop(t + 0.25); };
      const tone = (t, f, dur, type, v, cut) => { const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(fl).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02); };
      const bass = [33, 33, 33, 34, 33, 33, 36, 34];   // a menacing low riff, one per beat
      const shriek = [81, 82, 81, 85];
      c.timer = setInterval(() => {
        const beat = 60 / (150 + 30 * c.level), step = beat / 4;   // faster the closer it gets
        while (c.next < ctx.currentTime + 0.25) {
          const t = c.next, k = c.n % 16, bar = Math.floor(c.n / 16);
          if (k === 0 || k === 3 || k === 8 || k === 11) thump(t, k % 8 === 0 ? 1 : 0.6);   // lub-dub heartbeat
          if (k % 4 === 0) tone(t, hz(bass[(bar * 4 + k / 4) % 8]), beat * 0.95, 'sawtooth', 0.28, 420);
          if (k % 2 === 1) tone(t, hz(57 + (k % 4 === 1 ? 0 : 1)), step * 0.9, 'square', 0.03, 1600);   // ticking ostinato
          if (c.level > 0.55 && k % 8 === 4) tone(t, hz(shriek[bar % 4]), beat * 1.8, 'sawtooth', 0.05 * c.level, 5000);   // strings when it's close
          c.n++; c.next += step;
        }
      }, 50);
      this.chase = c;
    }
    const c = this.chase;
    if (!c || Math.abs(level - c.level) < 0.02 && (level > 0) === (c.level > 0)) return;   // (called every frame)
    const was = c.level; c.level = level;
    c.out.gain.setTargetAtTime(level > 0 ? 0.22 + 0.2 * level : 0, this.ctx.currentTime, level > 0 ? 0.15 : 1.2);
    if (level > 0) clearTimeout(c.stopT);
    else if (was > 0) c.stopT = setTimeout(() => { if (this.chase !== c || c.level > 0) return; clearInterval(c.timer); c.out.disconnect(); this.chase = null; }, 5000);
  }

}
