// HUSH: THE MONKEY CANNON (build 56). A long hall behind the play warehouse
// (through the narrow doorway at the end of the walkway beside the target
// range). Step onto the glowing pad and you're loaded on top of the cannon.
// It aims where you look. Pull a TRIGGER: BOOM, you fly across the hall at
// the giant bullseye on the far wall. Points for how close to the middle you
// splat (100 / 50 / 25 / 10); a bullseye pays 5 coins. B or Y gets you off.
// Everything is in the hub's frame (hub-local metres).
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { localBest, saveBest } from './scores.js';

export const CH = { x0: 16.4, x1: 40, z0: -66, z1: -36.3, h: 12 };   // the hall
export const CANNON_DOOR = { x0: 25.8, x1: 27.0, h: 3 };             // in the warehouse's back wall
export const PIVOT = new THREE.Vector3(26.4, 1.3, -41);
export const PAD = { x: 26.4, z: -38.4, r: 0.7 };
export const BULL = { x: 26.4, y: 4.5 };                              // on the far wall (z = CH.z0)
export const RINGS = [[0.6, 100], [1.3, 50], [2.1, 25], [3.0, 10]];
export const CANNON_SPEED = 17;
export const YAW_MAX = 0.6, PITCH_MIN = 0.05, PITCH_MAX = 0.9;
const STUCK_TIME = 1.4, FLY_MAX = 5;

export function ringScore(x, y) {
  const d = Math.hypot(x - BULL.x, y - BULL.y);
  for (const [r, pts] of RINGS) if (d <= r) return pts;
  return 0;
}
export const cannonCoins = (pts) => (pts >= 100 ? 5 : pts >= 50 ? 2 : pts >= 25 ? 1 : 0);

// Barrel direction for an aim (yaw 0 = straight down the hall, -z).
export function barrelDir(yaw, pitch, out = new THREE.Vector3()) {
  return out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
}
// Aim from where you look (clamped to what the cannon can do).
export function aimFromLook(look) {
  const yaw = THREE.MathUtils.clamp(Math.atan2(-look.x, -look.z), -YAW_MAX, YAW_MAX);
  const pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(look.y, -1, 1)), PITCH_MIN, PITCH_MAX);
  return { yaw, pitch };
}

function signCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.draw = (lines, fg = '#f2e6b0') => {
    const g = c.getContext('2d');
    g.fillStyle = '#141414'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#c03020'; g.lineWidth = 10; g.strokeRect(5, 5, c.width - 10, c.height - 10);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const step = (c.height - 30) / lines.length;
    lines.forEach((t, i) => {
      let s = Math.min(step * (i ? 0.6 : 0.8), 80);
      do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (g.measureText(t).width > c.width - 40 && s > 10);
      g.fillText(t, c.width / 2, 15 + step * (i + 0.5));
    });
    tex.needsUpdate = true;
  };
  return m;
}

// opts: { scene, sound, pulse(i, s, ms), earn(n, why), announce(lines, secs, color), onBest(game, score) }
export function buildCannon(group, O, colliders, opts) {
  const { sound, pulse = () => {}, earn = () => {}, announce = () => {} } = opts;
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const pending = new Map();
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const box = (x0, y0, z0, x1, y1, z1, mat, solid = true) => {
    if (solid) colliders.push({ min: W(x0, y0, z0), max: W(x1, y1, z1) });
    if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  const Lm = (c) => new THREE.MeshLambertMaterial({ color: c });
  const floor = Lm(0x3c4a3c), wall = Lm(0x3a3e44), steel = Lm(0x3a3c3d), red = Lm(0xb02020), white = Lm(0xf0ece4), foam = Lm(0x3070d0);
  const T = 0.3, { x0, x1, z0, z1, h } = CH;

  // Shell (the south wall is the warehouse's north wall, which has the doorway).
  box(x0, -1, z0, x1, 0, z1, floor);
  const open = !!opts.open;
  if (open) wall.color.setHex(0x151515);   // build 164: the lobby's black   // build 163: OPEN (in the lobby): only the far wall with the target
  box(x0, 0, z0 - T, x1, h, z0, wall);
  if (!open) {
  box(x0, h, z0, x1, h + 0.3, z1, steel);
  box(x0 - T, 0, z0, x0, h, z1, wall);
  box(x1, 0, z0, x1 + T, h, z1, wall);
  box(x0, 10, z1, x1, h, z1 + T, wall);                                       // above the warehouse (10 m tall)
  box(x0, 0, z1, CANNON_DOOR.x0, 10, z1 + T, wall);
  box(CANNON_DOOR.x1, 0, z1, x1, 10, z1 + T, wall);
  box(CANNON_DOOR.x0, CANNON_DOOR.h, z1, CANNON_DOOR.x1, 10, z1 + T, wall);
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2d0 });
  if (!open) for (const z of [-40, -48, -56, -63]) for (const x of [21, 28, 35]) place(new THREE.BoxGeometry(1.6, 0.08, 0.3), lampMat, x, h - 0.1, z);
  for (const z of [-40, -51, -61]) { const l = new THREE.PointLight(0xfff0d8, 6, 32, 1.1); l.position.set(26.4, h - 1.5, z); group.add(l); }
  // Foam mats under the target (soft landing, just for looks).
  for (let i = 0; i < 18; i++) place(new THREE.BoxGeometry(0.9, 0.35, 0.9), foam, BULL.x - 4 + (i % 9) * 1, 0.175, z0 + 0.5 + Math.floor(i / 9) * 1, 0, (i * 0.37) % 0.3, 0);

  // The target: rings on the far wall.
  const ringMats = [red, white];
  RINGS.slice().reverse().forEach(([r], k) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), ringMats[k % 2]);
    m.position.set(BULL.x, BULL.y, z0 + 0.01 + k * 0.004); group.add(m);
  });
  const ptsSign = (txt, x, y) => { const s = signCanvas(0.9, 0.35); s.draw([txt]); s.position.set(x, y, z0 + 0.03); group.add(s); };
  RINGS.forEach(([r, pts], i) => ptsSign(String(pts), BULL.x + (i ? (RINGS[i - 1][0] + r) / 2 : 0), BULL.y + (i ? 0 : -0.0) + (i ? 0 : 0)));

  // The pad and the cannon.
  const padMat = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.8 });
  const pad = new THREE.Mesh(new THREE.CircleGeometry(PAD.r, 32), padMat);
  pad.rotation.x = -Math.PI / 2; pad.position.set(PAD.x, 0.015, PAD.z); group.add(pad);
  // base + wheels (static)
  box(PIVOT.x - 0.7, 0, PIVOT.z - 0.7, PIVOT.x + 0.7, 0.6, PIVOT.z + 0.7, steel);
  for (const s of [-1, 1]) place(new THREE.CylinderGeometry(0.55, 0.55, 0.15, 20), Lm(0x5a3a1c), PIVOT.x + s * 0.8, 0.55, PIVOT.z, 0, 0, Math.PI / 2);
  const yawG = new THREE.Group(); yawG.position.copy(PIVOT); group.add(yawG);
  const pitchG = new THREE.Group(); yawG.add(pitchG);
  const barrelMat = new THREE.MeshPhongMaterial({ color: 0x24262a, specular: 0x777777, shininess: 60 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 2.6, 24, 1, true), barrelMat);
  barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.5; pitchG.add(barrel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.06, 8, 24), Lm(0xc0a020)); rim.position.z = -1.8; pitchG.add(rim);
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ color: 0x050505 })); inside.position.z = -1.7; pitchG.add(inside);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), barrelMat); back.rotation.x = Math.PI / 2; back.position.z = 0.8; pitchG.add(back);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0, depthWrite: false }));
  flash.position.z = -2.2; pitchG.add(flash);
  const smoke = [];
  for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshLambertMaterial({ color: 0xbbbbbb, transparent: true, opacity: 0 })); group.add(s); smoke.push({ m: s, v: new THREE.Vector3(), life: 0 }); }

  const sign = signCanvas(3, 1); sign.position.set(PAD.x - 2.6, 2.6, z1 - 0.05); sign.rotation.y = Math.PI; group.add(sign);
  const scoreBoard = signCanvas(3, 1); scoreBoard.position.set(PAD.x + 2.6, 2.6, z1 - 0.05); scoreBoard.rotation.y = Math.PI; group.add(scoreBoard);
  const st = { state: 'idle', aim: { yaw: 0, pitch: 0.6 }, t: 0, last: null, best: localBest('cannon') || 0, padCool: 0, flashT: 0, lastTrig: false };
  sign.draw(['MONKEY CANNON', 'Stand on the glowing pad', 'Look to aim  ·  TRIGGER to fire  ·  B/Y gets off']);
  const drawScore = (msg, fg) => scoreBoard.draw(msg || [st.last == null ? 'NO SHOTS YET' : `LAST: ${st.last} PTS`, `Best: ${st.best} pts`], fg);
  drawScore();

  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  const _d = new THREE.Vector3();
  const seat = () => W(PIVOT.x, PIVOT.y, PIVOT.z).add(new THREE.Vector3(0, 0.95, 0.75).applyAxisAngle(new THREE.Vector3(0, 1, 0), st.aim.yaw));
  const mouth = () => W(PIVOT.x, PIVOT.y, PIVOT.z).addScaledVector(barrelDir(st.aim.yaw, st.aim.pitch, _d), 2.0);

  return {
    st, pitchG, yawG,
    get state() { return st.state; },
    seat, mouth,
    inside(p) { const l = p.clone().sub(O); return l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1; },

    // s: { dt, head (world), look (world dir), bodyBottom, trigger (any), off (B/Y) }
    // Returns { holdHead: world point to keep the head at, launch: { head, vel } }.
    update(s) {
      const out = {};
      const lh = s.head.clone().sub(O);
      st.padCool = Math.max(0, st.padCool - s.dt);
      padMat.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 200);
      const trigDown = s.trigger && !st.lastTrig;
      st.lastTrig = s.trigger;
      if (st.state === 'idle') {
        if (st.padCool <= 0 && Math.hypot(lh.x - PAD.x, lh.z - PAD.z) < PAD.r && lh.y < 2.2) {
          st.state = 'loaded'; st.t = 0; sound.beep(330, 0.15, 0.12, 'triangle'); pulse(0, 0.4, 60); pulse(1, 0.4, 60);
          announce(['LOADED!', 'Look where you want to fly', 'TRIGGER: fire  ·  B/Y: get off'], 3, '#ffb020');
        }
      } else if (st.state === 'loaded') {
        st.t += s.dt;
        st.aim = aimFromLook(s.look);
        out.holdHead = seat();
        if (s.off) { st.state = 'idle'; st.padCool = 2.5; out.holdHead = W(PAD.x + 1.4, 1.0, PAD.z); out.release = true; }
        else if (trigDown && st.t > 0.4) {
          const dir = barrelDir(st.aim.yaw, st.aim.pitch);
          out.launch = { head: mouth().addScaledVector(dir, 0.4), vel: dir.clone().multiplyScalar(CANNON_SPEED) };
          st.state = 'fly'; st.t = 0; st.flashT = 0.25;
          sound.bang(mouth(), 1); sound.whoosh();
          pulse(0, 1, 250); pulse(1, 1, 250);
          for (const p of smoke) { p.m.position.copy(mouth().sub(O)); p.v.copy(dir).multiplyScalar(1 + Math.random() * 2).add(new THREE.Vector3((Math.random() - 0.5), Math.random(), (Math.random() - 0.5))); p.life = 1.5; }
        }
      } else if (st.state === 'fly') {
        st.t += s.dt;
        if (lh.z <= z0 + 0.5) {
          const pts = ringScore(lh.x, lh.y);
          st.state = 'stuck'; st.t = 0; st.stuckAt = W(lh.x, lh.y, z0 + 0.45); st.last = pts;
          sound.rip(); pulse(0, 1, 300); pulse(1, 1, 300);
          const best = pts > 0 && saveBest('cannon', pts);
          if (best) { st.best = pts; opts.onBest?.('cannon', pts); }
          const c = cannonCoins(pts);
          if (c) earn(c, pts >= 100 ? 'cannon BULLSEYE!' : `cannon ${pts} pts`);
          if (pts >= 100) sound.chime();
          announce(pts ? [pts >= 100 ? 'BULLSEYE!!' : 'SPLAT!', `${pts} points`, best ? 'New best!' : ''] : ['SPLAT!', 'Missed the target'], 2.5, pts >= 100 ? '#ffd040' : '#ffb020');
          drawScore(pts >= 100 ? ['BULLSEYE!', `${pts} PTS`, `Best: ${st.best} pts`] : null, pts >= 100 ? '#ffd040' : undefined);
          opts.onEvent?.('cannon', pts);
        } else if (st.t > FLY_MAX || (st.t > 0.5 && s.bodyBottom - O.y < 0.25)) {
          st.state = 'idle'; st.last = 0; st.padCool = 1;
          announce(['MISSED!', 'Aim higher: look up more'], 2, '#ff8040'); drawScore();
          opts.onEvent?.('cannon', 0);
        }
      } else if (st.state === 'stuck') {
        st.t += s.dt;
        out.holdHead = st.stuckAt;
        if (st.t > STUCK_TIME) { st.state = 'idle'; out.release = true; drawScore(); }
      }
      // Barrel follows the aim (back to rest when nobody is in it).
      const target = st.state === 'loaded' ? st.aim : { yaw: 0, pitch: 0.55 };
      yawG.rotation.y += (target.yaw - yawG.rotation.y) * Math.min(1, s.dt * 8);
      pitchG.rotation.x += (target.pitch - pitchG.rotation.x) * Math.min(1, s.dt * 8);
      st.flashT = Math.max(0, st.flashT - s.dt);
      flash.material.opacity = st.flashT * 3; flash.scale.setScalar(1 + (0.25 - st.flashT) * 6);
      for (const p of smoke) {
        if (p.life <= 0) { p.m.material.opacity = 0; continue; }
        p.life -= s.dt; p.m.position.addScaledVector(p.v, s.dt); p.v.multiplyScalar(Math.exp(-s.dt * 1.5));
        p.m.scale.setScalar(1 + (1.5 - p.life) * 1.5); p.m.material.opacity = Math.max(0, p.life / 1.5) * 0.6;
      }
      return out;
    },
  };
}
