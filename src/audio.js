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
}
