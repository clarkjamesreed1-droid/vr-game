// HUSH: PARTY MODE (build 56), a developer power. The maker pokes PARTY on
// the wrist menu and the hub's hall becomes a disco for everyone in the hub:
// coloured lights sweep around, a spinning mirror ball comes down from the
// ceiling with beams of light, party music plays (made in the game, see
// audio.js), confetti rains down and balloons float around (punch them!).
// The maker's game sends "party on" every 2 s; the others switch it off if
// that stops for 6 s (or when the maker switches it off).
import * as THREE from '../lib/three/three.module.js';

const CONFETTI = 360, BALLOONS = 10;
const HALL = { x0: -15.5, x1: 15.5, z0: -13.5, z1: 13.5, top: 8.6 };
const BALL_UP = 8.4, BALL_DOWN = 6.2;
const COLORS = [0xff3060, 0x30d0ff, 0xffe040, 0x70ff60, 0xc060ff, 0xff9020];

export function buildParty(group, O, { scene, sound }) {
  const root = new THREE.Group();
  root.visible = false;
  group.add(root);
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);

  // Mirror ball on a chain, with light beams.
  const ballG = new THREE.Group(); ballG.position.set(0, BALL_UP, 0); root.add(ballG);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), new THREE.MeshPhongMaterial({ color: 0xc8d0d8, specular: 0xffffff, shininess: 120, flatShading: true, emissive: 0x303840 }));
  ballG.add(ball);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3, 5), new THREE.MeshLambertMaterial({ color: 0x555555 }));
  chain.position.y = 1.5 + 0.5; ballG.add(chain);
  const beams = new THREE.Group(); ballG.add(beams);
  for (let i = 0; i < 10; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 9, 10, 1, true), new THREE.MeshBasicMaterial({ color: COLORS[i % COLORS.length], transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    cone.geometry.translate(0, -4.5, 0); // tip at the ball
    cone.rotation.set(0.5 + (i % 3) * 0.35, (i / 10) * Math.PI * 2, 0, 'YXZ');
    beams.add(cone);
  }
  // Two coloured lights circling the hall (only added while the party is on).
  const lights = [new THREE.PointLight(0xff3060, 0, 22, 1.2), new THREE.PointLight(0x30d0ff, 0, 22, 1.2)];

  // Confetti.
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.035), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI);
  conf.frustumCulled = false;
  const bits = [];
  const col = new THREE.Color();
  for (let i = 0; i < CONFETTI; i++) {
    bits.push({ p: new THREE.Vector3(HALL.x0 + Math.random() * (HALL.x1 - HALL.x0), Math.random() * HALL.top, HALL.z0 + Math.random() * (HALL.z1 - HALL.z0)), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), spin: 2 + Math.random() * 6, fall: 0.5 + Math.random() * 0.6, sway: Math.random() * 6 });
    conf.setColorAt(i, col.setHex(COLORS[i % COLORS.length]));
  }
  root.add(conf);
  // Balloons (world space, so hands can punch them).
  const balloons = [];
  for (let i = 0; i < BALLOONS; i++) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshPhongMaterial({ color: COLORS[i % COLORS.length], shininess: 80, specular: 0x666666 }));
    b.scale.y = 1.2; g.add(b);
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 6), b.material); knot.position.y = -0.36; knot.rotation.x = Math.PI; g.add(knot);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.9, 3), new THREE.MeshBasicMaterial({ color: 0xeeeeee })); str.position.y = -0.85; g.add(str);
    g.visible = false;
    scene.add(g);
    const home = W(-9 + (i % 5) * 4.5, 1.6 + Math.random() * 1.5, -6 + Math.floor(i / 5) * 8);
    balloons.push({ g, pos: home.clone(), vel: new THREE.Vector3(), r: 0.3, bob: Math.random() * 6 });
  }

  const st = { on: false, mine: false, lastMsg: 0, sendT: 0, drop: 0 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3();
  const prevHand = [null, null];

  function setOn(on, mine = false) {
    if (on === st.on) { if (on && mine) st.mine = true; return; }
    st.on = on; st.mine = on && mine;
    root.visible = on;
    for (const b of balloons) b.g.visible = on;
    for (const l of lights) { if (on) scene.add(l); else scene.remove(l); }
    if (on) { st.drop = 0; sound.startParty?.(); } else sound.stopParty?.();
  }

  return {
    st, balloons, beams, ball: ballG,
    get on() { return st.on; },
    setOn,
    // The maker's game sent party on/off.
    onMessage(m, t) { if (m.on) { setOn(true, false); st.lastMsg = t; } else if (!st.mine) setOn(false); },

    // s: { dt, t, inHub, hands: [world pos | null], send(msg) }
    update(s) {
      if (st.on && !s.inHub) { setOn(false); return; }
      if (st.on && !st.mine && s.t - st.lastMsg > 6) setOn(false);
      if (st.mine && st.on) { st.sendT -= s.dt; if (st.sendT <= 0) { st.sendT = 2; s.send?.({ t: 'hf', k: 'party', on: 1 }); } }
      if (!st.on) return;
      const t = s.t;
      st.drop = Math.min(1, st.drop + s.dt / 3);
      ballG.position.y = BALL_UP + (BALL_DOWN - BALL_UP) * (1 - (1 - st.drop) ** 2);
      ball.rotation.y += s.dt * 0.8; beams.rotation.y += s.dt * 0.8;
      lights.forEach((l, i) => {
        const a = t * (0.7 + i * 0.3) + i * Math.PI;
        l.position.copy(W(Math.cos(a) * 9, 4.5, Math.sin(a) * 8));
        l.color.setHex(COLORS[(Math.floor(t * 2) + i * 3) % COLORS.length]);
        l.intensity = 6;
      });
      // Confetti falls, sways and spins; back to the top when it lands.
      for (let i = 0; i < CONFETTI; i++) {
        const c = bits[i];
        c.p.y -= c.fall * s.dt;
        c.p.x += Math.sin(t * 1.5 + c.sway) * 0.3 * s.dt;
        if (c.p.y < 0.02) { c.p.y = HALL.top; }
        c.r.x += c.spin * s.dt; c.r.y += c.spin * 0.7 * s.dt;
        m4.compose(c.p, q.setFromEuler(c.r), one);
        conf.setMatrixAt(i, m4);
      }
      conf.instanceMatrix.needsUpdate = true;
      // Balloons: float gently, get punched by hands.
      for (let h = 0; h < 2; h++) {
        const hp = s.hands[h];
        if (!hp) { prevHand[h] = null; continue; }
        const hv = prevHand[h] && s.dt > 0 ? _v.copy(hp).sub(prevHand[h]).divideScalar(s.dt) : _v.set(0, 0, 0);
        prevHand[h] = hp.clone();
        for (const b of balloons) {
          const d = b.pos.distanceTo(hp);
          if (d < b.r + 0.1 && hv.length() > 0.5) {
            b.vel.addScaledVector(hv, 0.9).add(_v.copy(b.pos).sub(hp).normalize().multiplyScalar(0.5));
            b.vel.clampLength(0, 8);
            sound.beep(180 + Math.random() * 60, 0.06, 0.06, 'sine');
          }
        }
      }
      for (const b of balloons) {
        b.vel.y += (Math.sin(t * 0.8 + b.bob) * 0.15 + 0.05) * s.dt;
        b.vel.multiplyScalar(Math.exp(-s.dt * 0.9));
        b.pos.addScaledVector(b.vel, s.dt);
        const l = _v.copy(b.pos).sub(O);
        if (l.y < 0.9) { b.pos.y = O.y + 0.9; b.vel.y = Math.abs(b.vel.y) * 0.6; }
        if (l.y > HALL.top - 0.4) { b.pos.y = O.y + HALL.top - 0.4; b.vel.y = -Math.abs(b.vel.y) * 0.6; }
        if (l.x < HALL.x0 || l.x > HALL.x1) { b.pos.x = O.x + THREE.MathUtils.clamp(l.x, HALL.x0, HALL.x1); b.vel.x *= -0.6; }
        if (l.z < HALL.z0 || l.z > HALL.z1) { b.pos.z = O.z + THREE.MathUtils.clamp(l.z, HALL.z0, HALL.z1); b.vel.z *= -0.6; }
        b.g.position.copy(b.pos);
        b.g.rotation.z = Math.sin(t + b.bob) * 0.12;
      }
    },
  };
}
