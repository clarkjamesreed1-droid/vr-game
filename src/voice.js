// HUSH: voice chat with the players near you.
//
// Everyone in the room calls everyone else directly (WebRTC audio, PeerJS
// calls; the player with the smaller id makes the call). You hear a player
// only when you're in the same place (the same rules as seeing them: hub,
// lobby, the same round, the same hotel game...). Their voice comes from
// their head, gets quieter with distance and is silent past 20 m.
// Your voice is only sent if you allowed the mic (the ALLOW MIC button on the
// page). Click the LEFT thumbstick to mute / unmute yourself.
import * as THREE from '../lib/three/three.module.js';

export const VOICE_RANGE = 20;    // m: further than this, silent
export const VOICE_FULL = 1.5;    // m: full volume this close
export const VOICE_BOOST = 1.8;   // the mic has no auto gain: a little louder

// How loud a voice is at this distance (0..1): full close up, fading to 0 at the range.
export function voiceVolume(dist) {
  if (!(dist >= 0) || dist >= VOICE_RANGE) return 0;
  if (dist <= VOICE_FULL) return 1;
  const k = 1 - (dist - VOICE_FULL) / (VOICE_RANGE - VOICE_FULL);
  return k * k;   // drops off faster than a straight line, like a real voice
}

// A soft clipping curve: the walkie-talkie's cheap little speaker.
let _curve = null;
function radioCurve() {
  if (_curve) return _curve;
  _curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = (i / 255) * 2 - 1; _curve[i] = Math.tanh(x * 3) / Math.tanh(3); }
  return _curve;
}

// Who makes the call between two players (so there's only one call per pair).
export const iCall = (me, other) => String(me) < String(other);

export class Voice {
  // net: Net, mic: Mic, listener: THREE.AudioListener, scene
  constructor({ net, mic, listener, scene }) {
    this.net = net; this.mic = mic; this.listener = listener; this.scene = scene;
    this.ctx = listener.context;
    this.calls = new Map();     // player id -> { call, audio, el, stream }
    this.muted = false;
    this.silent = null;         // a silent stream to send while you have no mic
    this.sentTrack = null;
    this.syncT = 0;
    net.on('call', (call) => this.answer(call));
  }

  // What you send: your mic, or silence (so you can still hear others).
  // (A copy of the mic, so muting your voice doesn't stop the Forest
  // monster hearing you.)
  myStream() {
    if (this.mic.stream) {
      if (this.voiceSrc !== this.mic.stream) { this.voiceSrc = this.mic.stream; this.voiceStream = this.mic.stream.clone(); this.setMuted(this.muted); }
      return this.voiceStream;
    }
    if (!this.silent) this.silent = this.ctx.createMediaStreamDestination().stream;
    return this.silent;
  }

  get talking() { return !!this.mic.stream && !this.muted; }

  setMuted(m) {
    this.muted = m;
    for (const t of this.voiceStream?.getAudioTracks() || []) t.enabled = !m;
  }

  answer(call) {
    const old = this.calls.get(call.peer);
    if (old && old.call !== call) this.drop(call.peer);
    call.answer(this.myStream());
    this.track(call);
  }

  track(call) {
    const entry = { call, audio: null, el: null, stream: null };
    this.calls.set(call.peer, entry);
    call.on('stream', (stream) => {
      if (this.calls.get(call.peer) !== entry || entry.stream) return;
      entry.stream = stream;
      // Chrome only plays a WebRTC stream through Web Audio while an
      // <audio> element holds it too (muted: the sound goes through 3D audio).
      const el = new Audio(); el.muted = true; el.srcObject = stream; el.play?.().catch(() => {});
      entry.el = el;
      const audio = new THREE.PositionalAudio(this.listener);
      audio.setMediaStreamSource(stream);
      audio.setDistanceModel('linear');
      audio.setRefDistance(VOICE_FULL);
      audio.setMaxDistance(VOICE_RANGE);
      audio.setRolloffFactor(0);           // our own volume curve (voiceVolume)
      audio.setVolume(0);
      this.scene.add(audio);
      entry.audio = audio;
      // The same voice coming out of a walkie-talkie (build 82): thin and
      // crackly (band-pass + a little distortion), from a radio, not a head.
      try {
        const radio = new THREE.PositionalAudio(this.listener);
        radio.setMediaStreamSource(stream);
        radio.setDistanceModel('linear');
        radio.setRefDistance(1);
        radio.setMaxDistance(1000);
        radio.setRolloffFactor(0);         // volume set by hand (radioRoute)
        const ctx = this.ctx;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 450;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
        const ws = ctx.createWaveShaper(); ws.curve = radioCurve(); ws.oversample = 'none';
        radio.setFilters([hp, lp, ws]);
        radio.setVolume(0);
        this.scene.add(radio);
        entry.radio = radio;
      } catch { /* no radio sound: still fine */ }
    });
    const gone = () => { if (this.calls.get(call.peer) === entry) this.drop(call.peer); };
    call.on('close', gone);
    call.on('error', gone);
  }

  drop(id) {
    const e = this.calls.get(id);
    if (!e) return;
    this.calls.delete(id);
    try { e.call.close(); } catch { /* already closed */ }
    if (e.audio) { try { e.audio.disconnect(); } catch { /* not connected */ } this.scene.remove(e.audio); }
    if (e.radio) { try { e.radio.disconnect(); } catch { /* not connected */ } this.scene.remove(e.radio); }
    if (e.el) { e.el.srcObject = null; }
  }

  dropAll() { for (const id of [...this.calls.keys()]) this.drop(id); }

  // Every frame. players: [{ id, head: Vector3, hear: bool, radio?: { mine, at, vol } }];
  // me: your head. radio (build 82): how you hear that player's walkie-talkie
  // (see radioRoute in radio.js): through your own radio, or a nearby one.
  update(dt, players, me) {
    const net = this.net;
    if (!net.peer || !net.connected) { if (this.calls.size) this.dropAll(); return; }
    // Make missing calls, hang up on players who left (twice a second).
    if ((this.syncT -= dt) <= 0) {
      this.syncT = 0.5;
      const others = net.others;
      for (const id of [...this.calls.keys()]) if (!others.includes(id)) this.drop(id);
      for (const id of others) {
        if (this.calls.has(id) || !iCall(net.id, id)) continue;
        try { const call = net.peer.call(id, this.myStream()); if (call) this.track(call); } catch { /* try again later */ }
      }
      // You allowed the mic after the calls started: send it now.
      const want = this.myStream().getAudioTracks()[0] || null;
      if (want && want !== this.sentTrack) {
        this.sentTrack = want;
        for (const e of this.calls.values()) {
          const s = e.call.peerConnection?.getSenders?.().find((x) => x.track?.kind === 'audio' || x.track === null);
          s?.replaceTrack(want).catch(() => {});
        }
      }
    }
    // Volume and where each voice comes from.
    for (const p of players) {
      const e = this.calls.get(p.id);
      if (!e?.audio) continue;
      e.audio.position.copy(p.head);
      const v = p.hear ? voiceVolume(p.head.distanceTo(me)) : 0;
      e.volume = v;
      e.audio.setVolume(v * VOICE_BOOST);
      if (e.radio) {
        const r = p.hear ? p.radio : null;
        if (r?.mine) { e.radio.position.copy(me); e.radio.setVolume(1.3 * VOICE_BOOST); }
        else if (r?.at) { e.radio.position.copy(r.at); e.radio.setVolume(r.vol * VOICE_BOOST); }
        else e.radio.setVolume(0);
      }
    }
  }
}
