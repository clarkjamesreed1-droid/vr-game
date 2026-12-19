// HUSH: the FREE CANNON in the main hall (build 58). Like the monkey cannon
// in its own hall, but this one turns all the way round: step on its glowing
// pad, look anywhere (up to nearly straight up) and pull a TRIGGER to be shot
// that way across the hub. No target and no score, just flying. B or Y gets
// you off. Everything is in the hub's frame (hub-local metres).
import * as THREE from '../lib/three/three.module.js';
import { barrelDir } from './cannon.js';

export const FREE_PIVOT = new THREE.Vector3(10.2, 1.3, 3.0); // in the open (build 62: it used to sit inside the steel pillar at x 8, z 0)
export const FREE_PAD = { x: 10.2, z: 5.5, r: 0.7 };
export const FREE_SPEED = 14;
export const FREE_PITCH_MIN = 0.05, FREE_PITCH_MAX = 1.25;
const FLY_MAX = 6;

// Aim from where you look: any direction round, pitch kept between flat-ish and nearly up.
export function freeAim(look) {
  const yaw = Math.atan2(-look.x, -look.z);
  const pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(look.y, -1, 1)), FREE_PITCH_MIN, FREE_PITCH_MAX);
  return { yaw, pitch };
}
// Turn a toward b the short way round.
const turnTo = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };

// opts: { sound, pulse(i, s, ms), announce(lines, secs, color) }
export function buildHubCannon(group, O, colliders, opts) {
  const { sound, pulse = () => {}, announce = () => {} } = opts;
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const Lm = (c) => new THREE.MeshLambertMaterial({ color: c });
  const P = FREE_PIVOT;

  // A round turntable base (solid) with a gold ring.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.6, 24), Lm(0x3a3c3d));
  base.position.set(P.x, 0.3, P.z); group.add(base);
  colliders.push({ min: W(P.x - 0.7, 0, P.z - 0.7), max: W(P.x + 0.7, 0.6, P.z + 0.7) });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.04, 6, 32), Lm(0xc0a020)); ring.rotation.x = Math.PI / 2; ring.position.set(P.x, 0.6, P.z); group.add(ring);
  const yawG = new THREE.Group(); yawG.position.set(P.x, P.y, P.z); group.add(yawG);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 18), Lm(0x5a3a1c)); w.rotation.z = Math.PI / 2; w.position.set(s * 0.6, -0.75, 0); yawG.add(w); }
  const pitchG = new THREE.Group(); yawG.add(pitchG);
  const barrelMat = new THREE.MeshPhongMaterial({ color: 0x8a1818, specular: 0x777777, shininess: 60 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 2.4, 20, 1, true), barrelMat);
  barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.45; pitchG.add(barrel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.06, 8, 20), Lm(0xc0a020)); rim.position.z = -1.65; pitchG.add(rim);
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.28, 18), new THREE.MeshBasicMaterial({ color: 0x050505 })); inside.position.z = -1.55; pitchG.add(inside);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), barrelMat); back.rotation.x = Math.PI / 2; back.position.z = 0.75; pitchG.add(back);
  // stripes so you can see it turn
  for (const z of [-1.1, -0.2]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 6, 20), Lm(0xf0ece4)); st.position.z = z; pitchG.add(st); }
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0, depthWrite: false }));
  flash.position.z = -2.0; pitchG.add(flash);

  const padMat = new THREE.MeshBasicMaterial({ color: 0xff6020, transparent: true, opacity: 0.8 });
  const pad = new THREE.Mesh(new THREE.CircleGeometry(FREE_PAD.r, 32), padMat);
  pad.rotation.x = -Math.PI / 2; pad.position.set(FREE_PAD.x, 0.015, FREE_PAD.z); group.add(pad);
  // a sign on a post by the pad
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#141414'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#ff6020'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246);
  g.fillStyle = '#ffd040'; g.textAlign = 'center'; g.font = 'bold 64px sans-serif'; g.fillText('FREE CANNON', 256, 80);
  g.fillStyle = '#f2e6b0'; g.font = 'bold 34px sans-serif'; g.fillText('Stand on the orange pad', 256, 140); g.fillText('Look anywhere · TRIGGER to fire', 256, 185); g.fillText('B / Y gets off', 256, 228);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(FREE_PAD.x + 1.3, 1.5, FREE_PAD.z); sign.rotation.y = 0; group.add(sign);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), Lm(0x3a3c3d)); post.position.set(FREE_PAD.x + 1.3, 0.6, FREE_PAD.z - 0.02); group.add(post);

  const st = { state: 'idle', aim: { yaw: 0, pitch: 0.5 }, t: 0, padCool: 0, flashT: 0, lastTrig: false };
  const _d = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const seat = () => W(P.x, P.y, P.z).add(new THREE.Vector3(0, 0.95, 0.75).applyAxisAngle(UP, st.aim.yaw));
  const mouth = () => W(P.x, P.y, P.z).addScaledVector(barrelDir(st.aim.yaw, st.aim.pitch, _d), 1.9);

  return {
    st, yawG, pitchG, seat, mouth,
    get state() { return st.state; },
    // s: { dt, head (world), look (world dir), bodyBottom, trigger (any), off (B/Y) }
    // Returns { holdHead, launch: { head, vel }, release }.
    update(s) {
      const out = {};
      const lh = s.head.clone().sub(O);
      st.padCool = Math.max(0, st.padCool - s.dt);
      padMat.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 200);
      const trigDown = s.trigger && !st.lastTrig;
      st.lastTrig = s.trigger;
      if (st.state === 'idle') {
        if (st.padCool <= 0 && Math.hypot(lh.x - FREE_PAD.x, lh.z - FREE_PAD.z) < FREE_PAD.r && lh.y < 2.2) {
          st.state = 'loaded'; st.t = 0; sound.beep(330, 0.15, 0.12, 'triangle'); pulse(0, 0.4, 60); pulse(1, 0.4, 60);
          announce(['LOADED!', 'Look ANYWHERE you want to fly', 'TRIGGER: fire  ·  B/Y: get off'], 3, '#ff8030');
        }
      } else if (st.state === 'loaded') {
        st.t += s.dt;
        st.aim = freeAim(s.look);
        out.holdHead = seat();
        if (s.off) { st.state = 'idle'; st.padCool = 2.5; out.holdHead = W(FREE_PAD.x - 1.4, 1.0, FREE_PAD.z); out.release = true; }
        else if (trigDown && st.t > 0.4) {
          const dir = barrelDir(st.aim.yaw, st.aim.pitch);
          out.launch = { head: mouth().addScaledVector(dir, 0.4), vel: dir.clone().multiplyScalar(FREE_SPEED) };
          st.state = 'fly'; st.t = 0; st.flashT = 0.25;
          sound.bang(mouth(), 1); sound.whoosh();
          pulse(0, 1, 250); pulse(1, 1, 250);
        }
      } else if (st.state === 'fly') {
        st.t += s.dt;
        if (st.t > FLY_MAX || (st.t > 0.5 && s.bodyBottom - O.y < 0.25)) { st.state = 'idle'; st.padCool = 1; }
      }
      // The barrel follows the aim (and slowly turns round on its own when empty, to show it can).
      const target = st.state === 'loaded' ? st.aim : { yaw: st.aim.yaw + s.dt * 0.25, pitch: 0.5 };
      if (st.state !== 'loaded') st.aim.yaw = target.yaw;
      yawG.rotation.y = turnTo(yawG.rotation.y, target.yaw, Math.min(1, s.dt * 8));
      pitchG.rotation.x += (target.pitch - pitchG.rotation.x) * Math.min(1, s.dt * 8);
      st.flashT = Math.max(0, st.flashT - s.dt);
      flash.material.opacity = st.flashT * 3; flash.scale.setScalar(1 + (0.25 - st.flashT) * 6);
      return out;
    },
  };
}
