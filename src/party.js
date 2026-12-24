// HUSH: PARTY MODE (build 56), a developer power. The maker pokes PARTY on
// the wrist menu and the hub's hall becomes a disco for everyone in the hub
// (since build 58 it works anywhere: in other places the disco is set up
// around the maker, under the ceiling there, for everyone in that place):
// coloured lights sweep around, a spinning mirror ball comes down from the
// ceiling with beams of light, party music plays (made in the game, see
// audio.js), confetti rains down and balloons float around (punch them!).
// The maker's game sends "party on" every 2 s; the others switch it off if
// that stops for 6 s (or when the maker switches it off).
import * as THREE from '../lib/three/three.module.js';

const CONFETTI = 360, BALLOONS = 10;
import { HALL as H } from './hall.js';
const HALL = { x0: H.x0 + 0.5, x1: H.x1 - 0.5, z0: H.z0 + 0.5, z1: H.z1 - 0.5, top: H.h - 0.4 };
// Where the party is: the hub hall, or a 16 m square around a point elsewhere.
export function partyArea(place, top) {
  if (place === 'hub') return { ...HALL };
  const t = Math.max(2.4, Math.min(8.6, top || 8.6));
  return { x0: -8, x1: 8, z0: -8, z1: 8, top: t };
}
export const ballHeights = (top) => ({ up: top - 0.2, down: Math.max(Math.min(top - 0.2, 2.3), top - 2.4) });
const COLORS = [0xff3060, 0x30d0ff, 0xffe040, 0x70ff60, 0xc060ff, 0xff9020];

export function buildParty(group, O, { scene, sound }) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const A = new THREE.Vector3().copy(O);   // the party's middle, on the floor (world)
  let AREA = { ...HALL }, BALL_UP = 8.4, BALL_DOWN = 6.2;
  const W = (x, y, z) => new THREE.Vector3(A.x + x, A.y + y, A.z + z);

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
    balloons.push({ g, pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0.3, bob: Math.random() * 6, i });
  }

  const st = { on: false, mine: false, lastMsg: 0, sendT: 0, drop: 0, place: 'hub', top: 8.6 };
  // Set the party up in a place (hub: the hall; elsewhere: around 'at').
  function placeAt(place, at, top) {
    AREA = partyArea(place, top);
    A.copy(place === 'hub' ? O : at);
    const b = ballHeights(AREA.top); BALL_UP = b.up; BALL_DOWN = b.down;
    st.place = place; st.top = AREA.top;
    root.position.copy(A);
    beams.scale.setScalar(Math.min(1, AREA.top / 8.6) * 0.6 + 0.4);
    for (const c of bits) c.p.set(AREA.x0 + Math.random() * (AREA.x1 - AREA.x0), Math.random() * AREA.top, AREA.z0 + Math.random() * (AREA.z1 - AREA.z0));
    const sx = (AREA.x1 - AREA.x0) * 0.6, sz = (AREA.z1 - AREA.z0) * 0.6;
    for (const b of balloons) { b.pos.copy(W(-sx / 2 + (b.i % 5) * sx / 4, Math.min(AREA.top - 0.5, 1.2 + Math.random() * 1.5), -sz / 4 + Math.floor(b.i / 5) * sz / 2)); b.vel.set(0, 0, 0); }
  }
  placeAt('hub', O, 8.6);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3();
  const prevHand = [null, null];

  // where: { place, at (world floor point), top } (omit for the hub hall)
  function setOn(on, mine = false, where = null) {
    if (on && where && (where.place !== st.place || (where.place !== 'hub' && where.at && where.at.distanceTo(A) > 0.5))) placeAt(where.place, where.at, where.top);
    else if (on && !where && st.place !== 'hub') placeAt('hub', O, 8.6);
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
    get place() { return st.place; },
    get middle() { return A; },
    setOn,
    // The maker's game sent party on/off ({ t:'party', on, pl, a:[x,y,z], top }).
    onMessage(m, t, place) {
      if (m.on) {
        if (m.pl !== place) return;
        if (st.on && st.mine) return;   // ours wins
        const at = Array.isArray(m.a) ? new THREE.Vector3(+m.a[0] || 0, +m.a[1] || 0, +m.a[2] || 0) : O.clone();
        setOn(true, false, { place: m.pl, at, top: +m.top || 8.6 }); st.lastMsg = t;
      } else if (!st.mine) setOn(false);
    },

    // s: { dt, t, place (game state now), hands: [world pos | null], send(msg) }
    update(s) {
      const place = s.place ?? (s.inHub ? 'hub' : 'other');
      if (st.on && place !== st.place) { if (st.mine) s.send?.({ t: 'party', on: 0 }); setOn(false); return; }
      if (st.on && !st.mine && s.t - st.lastMsg > 6) setOn(false);
      if (st.mine && st.on) { st.sendT -= s.dt; if (st.sendT <= 0) { st.sendT = 2; s.send?.({ t: 'party', on: 1, pl: st.place, a: [+A.x.toFixed(2), +A.y.toFixed(2), +A.z.toFixed(2)], top: +st.top.toFixed(2) }); } }
      if (!st.on) return;
      const t = s.t;
      st.drop = Math.min(1, st.drop + s.dt / 3);
      ballG.position.y = BALL_UP + (BALL_DOWN - BALL_UP) * (1 - (1 - st.drop) ** 2);
      ball.rotation.y += s.dt * 0.8; beams.rotation.y += s.dt * 0.8;
      lights.forEach((l, i) => {
        const a = t * (0.7 + i * 0.3) + i * Math.PI;
        l.position.copy(W(Math.cos(a) * (AREA.x1 - AREA.x0) * 0.29, Math.min(4.5, AREA.top - 0.4), Math.sin(a) * (AREA.z1 - AREA.z0) * 0.29));
        l.color.setHex(COLORS[(Math.floor(t * 2) + i * 3) % COLORS.length]);
        l.intensity = 6;
      });
      // Confetti falls, sways and spins; back to the top when it lands.
      for (let i = 0; i < CONFETTI; i++) {
        const c = bits[i];
        c.p.y -= c.fall * s.dt;
        c.p.x += Math.sin(t * 1.5 + c.sway) * 0.3 * s.dt;
        if (c.p.y < 0.02) { c.p.y = AREA.top; }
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
        const l = _v.copy(b.pos).sub(A);
        if (l.y < 0.9) { b.pos.y = A.y + 0.9; b.vel.y = Math.abs(b.vel.y) * 0.6; }
        if (l.y > AREA.top - 0.4) { b.pos.y = A.y + AREA.top - 0.4; b.vel.y = -Math.abs(b.vel.y) * 0.6; }
        if (l.x < AREA.x0 || l.x > AREA.x1) { b.pos.x = A.x + THREE.MathUtils.clamp(l.x, AREA.x0, AREA.x1); b.vel.x *= -0.6; }
        if (l.z < AREA.z0 || l.z > AREA.z1) { b.pos.z = A.z + THREE.MathUtils.clamp(l.z, AREA.z0, AREA.z1); b.vel.z *= -0.6; }
        b.g.position.copy(b.pos);
        b.g.rotation.z = Math.sin(t + b.bob) * 0.12;
      }
    },
  };
}
