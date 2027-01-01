// HUSH: a CELLO you can play, in the lobby (build 163, the player's idea).
//  - Grab the BOW off its stand (grip or trigger) and rub it across the strings (side to side):
//    the faster you bow, the louder. How high up the strings you bow picks the string
//    (lowest = C, then G, D, and the top one A).
//  - Touch the NECK (the black fingerboard) with your other hand for higher notes: the
//    closer to the body, the higher (up to an octave).
//  - No bow? Flick a hand through the strings to PLUCK them.
// Let go of the bow and it goes back on its stand. Built in hub-local metres (origin O).
import * as THREE from '../lib/three/three.module.js';

const FREQ = [65.41, 98.0, 146.83, 220.0];        // C2 G2 D3 A3
const ZONE = { x: 0.2, y0: 0.4, y1: 0.66, z0: 0.02, z1: 0.36 };   // where you bow (cello-local)
const NECK = { x: 0.13, y0: 0.74, y1: 1.38, z0: -0.06, z1: 0.3 };

export function buildCello(group, O, { sound, pulse = () => {}, at, ry = 0 }) {
  const root = new THREE.Group(); root.position.set(at.x, 0, at.z); root.rotation.y = ry; group.add(root);
  const add = (geo, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const wood = new THREE.MeshPhongMaterial({ color: 0x8a3a12, shininess: 70, specular: 0x553322 }), dark = new THREE.MeshPhongMaterial({ color: 0x120c0a, shininess: 40 });
  const light = new THREE.MeshLambertMaterial({ color: 0xd8b080 }), silver = new THREE.MeshPhongMaterial({ color: 0xd0d0d0, shininess: 90 });
  // body: lower and upper bouts and a waist, with ribs (a lathe seen from the front)
  const prof = [[0, 0.16], [0.2, 0.18], [0.26, 0.28], [0.27, 0.42], [0.24, 0.55], [0.17, 0.62], [0.16, 0.66], [0.19, 0.72], [0.22, 0.8], [0.2, 0.9], [0.12, 0.96], [0, 0.98]];
  const shape = new THREE.Shape(); prof.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y))); for (let i = prof.length - 1; i >= 0; i--) shape.lineTo(-prof[i][0], prof[i][1]);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 6 }); bodyGeo.translate(0, 0, -0.1);
  add(bodyGeo, wood, 0, 0, 0);
  for (const sx of [-1, 1]) { const f = add(new THREE.BoxGeometry(0.014, 0.13, 0.01), dark, sx * 0.09, 0.52, 0.135); f.rotation.z = sx * 0.12; }   // f-holes
  add(new THREE.CylinderGeometry(0.008, 0.004, 0.18, 6), silver, 0, 0.08, 0);                   // endpin
  add(new THREE.BoxGeometry(0.07, 0.18, 0.02), dark, 0, 0.3, 0.135);                             // tailpiece
  add(new THREE.BoxGeometry(0.12, 0.05, 0.015), light, 0, 0.47, 0.145);                          // bridge
  add(new THREE.BoxGeometry(0.075, 0.66, 0.025), dark, 0, 1.06, 0.14);                           // fingerboard
  add(new THREE.BoxGeometry(0.06, 0.55, 0.05), wood, 0, 1.12, 0.1);                              // neck
  add(new THREE.BoxGeometry(0.06, 0.14, 0.06), wood, 0, 1.44, 0.1);                              // peg box
  const scroll = add(new THREE.TorusGeometry(0.035, 0.018, 8, 16), wood, 0, 1.54, 0.1); scroll.rotation.y = Math.PI / 2;
  for (const [sx, y] of [[-1, 1.41], [1, 1.41], [-1, 1.47], [1, 1.47]]) { const p = add(new THREE.CylinderGeometry(0.008, 0.012, 0.09, 6), dark, sx * 0.06, y, 0.1); p.rotation.z = Math.PI / 2; }
  const strings = [];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.02, s = add(new THREE.CylinderGeometry(0.0022, 0.0022, 1.0, 4), new THREE.MeshBasicMaterial({ color: 0xcfc8b8 }), x, 0.9, 0.155);
    strings.push(s);
  }
  // a stand ring round the waist, and a little wooden chair behind it
  const standM = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
  const ring = add(new THREE.TorusGeometry(0.2, 0.012, 6, 20), standM, 0, 0.62, 0); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 0.6, 1);
  for (const a of [0.5, 2.6, 4.7]) { const l = add(new THREE.CylinderGeometry(0.01, 0.01, 0.66, 5), standM, Math.cos(a) * 0.2, 0.31, Math.sin(a) * 0.13); l.rotation.z = Math.cos(a) * 0.15; }
  // the bow, resting on a hook beside it
  const bow = new THREE.Group(); root.add(bow);
  { const stick = add(new THREE.CylinderGeometry(0.006, 0.008, 0.72, 6), dark, 0, 0, 0, bow); stick.rotation.z = Math.PI / 2; stick.position.set(0.34, 0.02, 0);
    const hair = add(new THREE.BoxGeometry(0.66, 0.002, 0.01), new THREE.MeshBasicMaterial({ color: 0xf4efe0 }), 0.36, -0.008, 0, bow);
    add(new THREE.BoxGeometry(0.06, 0.035, 0.02), dark, 0.02, 0.0, 0, bow);                       // frog (where you hold it)
    add(new THREE.BoxGeometry(0.02, 0.03, 0.015), silver, 0.7, 0.0, 0, bow); }                    // tip
  const REST = { p: new THREE.Vector3(0.38, 0.95, -0.02), r: new THREE.Euler(0, 0, -1.3) };
  const hook = add(new THREE.BoxGeometry(0.02, 0.95, 0.02), standM, 0.38, 0.475, -0.02); hook.position.x = 0.4;
  const sign = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#fff0f4'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#e8407a'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246);
    g.fillStyle = '#d01838'; g.textAlign = 'center'; g.font = 'bold 56px sans-serif'; g.fillText('CELLO', 256, 66);
    g.fillStyle = '#2a1020'; g.font = '27px sans-serif';
    ['Grab the bow, rub it across the strings', 'Higher up = higher string', 'Touch the neck for higher notes', 'No bow? Flick the strings to pluck'].forEach((t, i) => g.fillText(t, 256, 112 + i * 36));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const sg = add(new THREE.PlaneGeometry(0.8, 0.4), new THREE.MeshBasicMaterial({ map: sign }), -0.65, 1.1, 0.1); sg.rotation.y = 0.35;
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 5), standM, -0.65, 0.45, 0.08);

  // ---- sound: one bowed voice per string, and plucks ----
  let voices = null, out = null;
  const setup = () => {
    const ctx = sound.ctx; const pa = new THREE.PositionalAudio(sound.listener); pa.setRefDistance(2.5); root.add(pa); pa.position.set(0, 0.6, 0.2);
    out = ctx.createGain(); out.gain.value = 0.9; out.connect(pa.getOutput());
    voices = FREQ.map((f) => {
      const g = ctx.createGain(); g.gain.value = 0;
      const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = f * 9; filt.Q.value = 0.9;
      const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 280; body.gain.value = 5; body.Q.value = 1;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = o2.type = 'sawtooth'; o1.frequency.value = f; o2.frequency.value = f; o2.detune.value = 7;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.value = 9; lfo.connect(lg); lg.connect(o1.detune); lg.connect(o2.detune);
      o1.connect(filt); o2.connect(filt); filt.connect(body); body.connect(g); g.connect(out); o1.start(); o2.start(); lfo.start();
      return { g, o1, o2, filt, f };
    });
  };
  const pitch = (i, semis) => FREQ[i] * Math.pow(2, semis / 12);
  const pluck = (i, semis, vol) => {
    const ctx = sound.ctx, o = ctx.createOscillator(), g = ctx.createGain(), filt = ctx.createBiquadFilter(), t0 = ctx.currentTime, f = pitch(i, semis);
    o.type = 'triangle'; o.frequency.value = f; filt.type = 'lowpass'; filt.frequency.value = f * 6;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.4);
    o.connect(filt); filt.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 1.5);
  };

  let held = -1, wasIn = [false, false], prevGrip = [false, false];
  const prev = [new THREE.Vector3(), new THREE.Vector3()], hasPrev = [false, false];
  const inv = new THREE.Matrix4(), lp = new THREE.Vector3(), wp = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  const toLocal = (p) => lp.copy(p).applyMatrix4(inv);
  const inBox = (l, b) => Math.abs(l.x) < b.x && l.y > b.y0 && l.y < b.y1 && l.z > b.z0 && l.z < b.z1;
  const restBow = () => { bow.position.copy(REST.p); bow.rotation.copy(REST.r); if (bow.parent !== root) root.add(bow); };
  restBow();
  return {
    root,
    get held() { return held; },
    // hands: [{ pos (world), quat (world, the controller's), grip (bool) } | null, ...]
    update(dt, hands) {
      if (!voices && sound.ctx) setup();
      root.updateMatrixWorld(); inv.copy(root.matrixWorld).invert();
      // grab / let go of the bow
      hands.forEach((h, i) => {
        const g = !!h?.grip;
        if (h && g && !prevGrip[i] && held < 0) { bow.getWorldPosition(wp); const bp = wp.clone(); if (bp.distanceTo(h.pos) < 0.3 || toLocal(h.pos).distanceTo(REST.p) < 0.35) { held = i; pulse(i, 0.4, 60); } }
        if (held === i && (!h || !g)) { held = -1; restBow(); }
        prevGrip[i] = g;
      });
      if (held >= 0 && hands[held]) {   // the bow sits in your hand, the stick pointing out sideways
        const h = hands[held];
        toLocal(h.pos); bow.position.copy(lp);
        tmpQ.copy(root.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(h.quat ?? new THREE.Quaternion());
        bow.quaternion.copy(tmpQ);
      }
      // which note does the other hand finger on the neck?
      let semis = 0;
      hands.forEach((h, i) => { if (!h || i === held) return; const l = toLocal(h.pos); if (inBox(l, NECK)) semis = Math.round((NECK.y1 - l.y) / (NECK.y1 - NECK.y0) * 12); });
      // bowing (with the bow) and plucking (without)
      const level = [0, 0, 0, 0];
      hands.forEach((h, i) => {
        if (!h) { hasPrev[i] = false; wasIn[i] = false; return; }
        const l = toLocal(h.pos).clone(), v = hasPrev[i] ? l.clone().sub(prev[i]).divideScalar(Math.max(dt, 1e-3)) : new THREE.Vector3();
        prev[i].copy(l); hasPrev[i] = true;
        const inside = inBox(l, ZONE), str = Math.max(0, Math.min(3, Math.floor((l.y - ZONE.y0) / ((ZONE.y1 - ZONE.y0) / 4))));
        if (i === held && inside) { const sp = Math.hypot(v.x, v.z); if (sp > 0.08) { level[str] = Math.max(level[str], Math.min(0.32, 0.06 + sp * 0.22)); if (Math.random() < 0.3) pulse(i, 0.12, 20); } }
        else if (i !== held && inside && !wasIn[i] && v.length() > 0.4 && voices) { pluck(str, semis, Math.min(0.5, 0.15 + v.length() * 0.15)); pulse(i, 0.5, 40); strings[str].scale.x = 3; }
        wasIn[i] = inside;
      });
      if (voices) {
        const t = sound.ctx.currentTime;
        voices.forEach((vo, i) => { const f = pitch(i, semis); vo.o1.frequency.setTargetAtTime(f, t, 0.02); vo.o2.frequency.setTargetAtTime(f, t, 0.02); vo.filt.frequency.setTargetAtTime(f * 9, t, 0.05); vo.g.gain.setTargetAtTime(level[i], t, level[i] > vo.g.gain.value ? 0.04 : 0.12); });
      }
      strings.forEach((s, i) => { const k = level[i] > 0 ? 2 + Math.random() : Math.max(1, s.scale.x - dt * 6); s.scale.x = s.scale.z = k; });
    },
  };
}
