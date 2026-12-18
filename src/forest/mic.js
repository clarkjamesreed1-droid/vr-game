// HUSH Forest: how loud you are talking, from the headset microphone.
// level: 0 (silent) .. 1 (shouting), smoothed. Nothing is recorded. The
// stream is also used for voice chat with players near you (src/voice.js).
export class Mic {
  constructor(ctx) {
    this.ctx = ctx;           // the game's AudioContext (already running in VR)
    this.level = 0;
    this.state = 'off';       // off | asking | on | denied | none
    this.stream = null;
    this.buf = null;
  }

  async start() {
    if (this.state === 'on' || this.state === 'asking') return;
    if (!navigator.mediaDevices?.getUserMedia || !this.ctx) { this.state = 'none'; return; }
    this.state = 'asking';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
      this.stream = stream;   // also sent to nearby players as voice chat (src/voice.js)
      const src = this.ctx.createMediaStreamSource(stream);
      this.an = this.ctx.createAnalyser();
      this.an.fftSize = 1024;
      src.connect(this.an);    // analysed only, never played back
      this.buf = new Float32Array(this.an.fftSize);
      this.state = 'on';
      localStorage.setItem('hush.mic', '1');
    } catch {
      this.state = 'denied';
    }
  }

  update(dt) {
    if (this.state !== 'on') { this.level = 0; return 0; }
    this.an.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) sum += this.buf[i] * this.buf[i];
    const db = 10 * Math.log10(sum / this.buf.length + 1e-12);
    const now = micLevel(db);
    // Rises at once, fades over about half a second.
    this.level = now > this.level ? now : Math.max(now, this.level - dt * 2);
    return this.level;
  }
}

// Loudness in dB -> 0..1: below -50 dB is silence (breathing, room noise),
// -15 dB and up is shouting.
export function micLevel(db) {
  return Math.min(1, Math.max(0, (db + 50) / 35));
}
