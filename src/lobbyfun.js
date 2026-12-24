// HUSH: things to play with in the lobby while the vote runs.
//  - Basketball hoop on the east wall + 3 bouncy balls (grab with the
//    trigger, throw by letting go), with a basket counter on the backboard.
//  - A giant xylophone: poke the bars to play notes.
//  - A punching bag hanging from the ceiling: hit it and it swings.
//  - A big red DO NOT PRESS button: the lights go red, something growls...
//    and the pale monster pops up from behind the couch.
// Notes and the button are heard/seen by everyone in the lobby (net events).
import { LOBBY_GROW as E, LOBBY_HEIGHT, LOBBY_GLASS, DIVIDER_Z, DIVIDER_T } from './lobby.js';
import * as THREE from '../lib/three/three.module.js';
import { makeMonsterModel } from './creatures.js';

const BALL_R = 0.12;
const RIM_R = 0.24, RIM_TUBE = 0.015;
const NOTES = [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5, 1174.7, 1318.5]; // C major pentatonic-ish, two octaves
const BAR_COLORS = [0xe03030, 0xe07a20, 0xe0c020, 0x50c030, 0x20a0d0, 0x3050e0, 0x8040d0, 0xd040a0];

function label(text, w, h, px, bg = '#111', fg = '#f2e6b0') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.draw = (t) => {
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = fg; g.font = `bold ${px}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    String(t).split('\n').forEach((line, i, all) => g.fillText(line, c.width / 2, c.height / 2 + (i - (all.length - 1) / 2) * px * 1.1));
    tex.needsUpdate = true;
  };
  m.draw(text);
  return m;
}

// group: the lobby group (local coords, origin O in the world). colliders:
// the lobby's colliders (balls bounce off them; new furniture is added).
export function buildLobbyFun(group, O, colliders, { sound, pulse, scene, send = null }) {
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const addBox = (x0, y0, z0, x1, y1, z1, mat) => {
    colliders.push({ min: W(x0, y0, z0), max: W(x1, y1, z1) });
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
    return m;
  };
  const wood = new THREE.MeshLambertMaterial({ color: 0x6a4a2a });
  const metal = new THREE.MeshLambertMaterial({ color: 0x55585c });

  // ---- Basketball hoop (east wall) -------------------------------------------------
  const HOOP = W(7.42 + E, 3.05, -1.5); // rim centre
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 1.6), new THREE.MeshLambertMaterial({ color: 0xf0f0f0 }));
  board.position.set(7.93 + E, 3.4, -1.5);
  group.add(board);
  colliders.push({ min: W(7.9 + E, 2.875, -2.3), max: W(7.96 + E, 3.925, -0.7) });
  const square = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.42, 0.56), new THREE.MeshBasicMaterial({ color: 0xd03020 }));
  square.position.set(7.9 + E, 3.28, -1.5);
  group.add(square);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM_R, RIM_TUBE, 8, 24), new THREE.MeshLambertMaterial({ color: 0xff6a10, emissive: 0x401000 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(7.42 + E, 3.05, -1.5);
  group.add(rim);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(RIM_R, RIM_R * 0.6, 0.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6 }));
  net.position.set(7.42 + E, 2.83, -1.5);
  group.add(net);
  const score = label('BASKETS: 0', 0.9, 0.22, 64);
  score.position.set(7.9 + E, 4.08, -1.5);
  score.rotation.y = -Math.PI / 2;
  group.add(score);
  let baskets = 0;

  const ballMat = new THREE.MeshLambertMaterial({ color: 0xe0661a });
  const seamMat = new THREE.MeshBasicMaterial({ color: 0x201008 });
  const balls = [0, 1, 2].map((i) => {
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 16, 12), ballMat));
    for (const r of [0, Math.PI / 2]) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(BALL_R * 1.005, 0.004, 4, 24), seamMat);
      seam.rotation.y = r;
      mesh.add(seam);
    }
    scene.add(mesh);
    const home = W(5.6 + E + i * 0.35, BALL_R, -1.0 - i * 0.3);
    return { mesh, home, pos: home.clone(), vel: new THREE.Vector3(), held: -1, above: false };
  });

  // ---- Xylophone (south-west) -----------------------------------------------------
  addBox(-4.6, 0, 5.2, -2.4, 0.85, 5.9, wood);
  const bars = NOTES.map((_, i) => {
    const len = 0.55 - i * 0.03;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, len), new THREE.MeshLambertMaterial({ color: BAR_COLORS[i], emissive: 0x000000 }));
    bar.position.set(-4.45 + i * 0.26, 0.89, 5.55);
    group.add(bar);
    return { mesh: bar, x: -4.45 + i * 0.26, len, glow: 0 };
  });
  const xyl = label('POKE THE BARS', 1.2, 0.2, 56);
  xyl.position.set(-3.5, 1.25, 5.92);
  xyl.rotation.y = Math.PI;
  group.add(xyl);

  // ---- Punching bag (north-west) --------------------------------------------------
  const BAG_PIVOT = W(-4.8, 4.5, -4.6);
  const ROPE = 2.1, BAG_H = 1.0, BAG_RAD = 0.22;
  const bagGroup = new THREE.Group();
  bagGroup.position.set(-4.8, 4.5, -4.6);
  group.add(bagGroup);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, ROPE - BAG_H / 2, 5), metal);
  rope.position.y = -(ROPE - BAG_H / 2) / 2;
  const bag = new THREE.Mesh(new THREE.CylinderGeometry(BAG_RAD, BAG_RAD, BAG_H, 14), new THREE.MeshLambertMaterial({ color: 0x8a1a14 }));
  bag.position.y = -ROPE;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(BAG_RAD * 1.02, BAG_RAD * 1.02, 0.08, 14), new THREE.MeshLambertMaterial({ color: 0x1a1a1a }));
  band.position.y = -ROPE + 0.2;
  bagGroup.add(rope, bag, band);
  { // Build 113: the ceiling is higher, so a chain holds the bag's hook up from it.
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, LOBBY_HEIGHT - BAG_PIVOT.y + O.y, 5), metal);
    chain.position.set(-4.8, (LOBBY_HEIGHT + BAG_PIVOT.y - O.y) / 2, -4.6);
    group.add(chain); }
  const swing = { ax: 0, az: 0, vx: 0, vz: 0 }; // tilt angles (rad) and their speeds

  // ---- DO NOT PRESS button (south-west corner) ------------------------------------
  addBox(-6.8, 0, 6.0, -6.3, 1.0, 6.5, metal);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.08, 20), new THREE.MeshLambertMaterial({ color: 0xd01010, emissive: 0x300000 }));
  button.position.set(-6.55, 1.04, 6.25);
  group.add(button);
  const warn = label('DO NOT\nPRESS', 0.5, 0.36, 96, '#ffd000', '#000');
  warn.position.set(-6.55, 0.6, 5.99);
  warn.rotation.y = Math.PI;
  group.add(warn);
  const redLight = new THREE.PointLight(0xff1a00, 0, 34, 1);
  redLight.position.set(0, 3.8, 0);
  group.add(redLight);
  const peek = makeMonsterModel('pale', 1.8);
  peek.root.visible = false;
  group.add(peek.root);
  const peekHome = new THREE.Vector3(-7.4 - E, -1.6, 0); // hidden behind the couch
  let scareT = -1, buttonCooldown = 0;

  // ---- Build 114: the window in the middle wall. Jump (or punch) through it and it
  // shatters; 25 s later the pieces fly back up and it's whole again.
  const G = LOBBY_GLASS, GW = G.x1 - G.x0, GH = G.y1 - G.y0, GZ = DIVIDER_Z;
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x8aa8d0, emissive: 0x0c1626, specular: 0xffffff, shininess: 100, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(GW - 0.12, GH - 0.1), glassMat);
  pane.position.set((G.x0 + G.x1) / 2, G.y0 + GH / 2, GZ); pane.renderOrder = 2;
  group.add(pane);
  const glassBox = { min: W(G.x0, G.y0, GZ - DIVIDER_T / 2), max: W(G.x1, G.y1, GZ + DIVIDER_T / 2) };
  colliders.push(glassBox);
  // The pane cut into triangles; each one remembers its place.
  const shardMat = glassMat.clone(); shardMat.opacity = 0.5;
  const shards = [];
  { const NX = 6, NY = 4, cw = (GW - 0.12) / NX, ch = (GH - 0.1) / NY, x0 = G.x0 + 0.06, y0 = G.y0 + 0.05;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const jx = (k) => (k > 0 && k < NX ? (Math.sin(k * 7.3 + j) * 0.25) * cw : 0), jy = (k) => (k > 0 && k < NY ? (Math.cos(k * 5.1 + i) * 0.25) * ch : 0);
      const A = [x0 + i * cw + jx(i), y0 + j * ch + jy(j)], B = [x0 + (i + 1) * cw + jx(i + 1), y0 + j * ch + jy(j)];
      const C = [x0 + (i + 1) * cw + jx(i + 1), y0 + (j + 1) * ch + jy(j + 1)], D = [x0 + i * cw + jx(i), y0 + (j + 1) * ch + jy(j + 1)];
      for (const tri of [[A, B, C], [A, C, D]]) {
        const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap(([x, y]) => [x - cx, y - cy, 0]), 3)); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, shardMat); m.visible = false; m.renderOrder = 2; group.add(m);
        shards.push({ m, home: new THREE.Vector3(cx, cy, GZ), vel: new THREE.Vector3(), spin: new THREE.Vector3(), from: new THREE.Vector3(), fromQ: new THREE.Quaternion(), rest: false });
      }
    } }
  let glassT = -1;   // seconds since it broke (-1 = whole)
  const REFORM = 25, FLY = 1.4;
  function shatter(dir, local = true) {
    if (glassT >= 0) return;
    glassT = 0;
    pane.visible = false;
    const i = colliders.indexOf(glassBox); if (i >= 0) colliders.splice(i, 1);
    for (const sh of shards) {
      sh.m.visible = true; sh.m.position.copy(sh.home); sh.m.rotation.set(0, 0, 0); sh.rest = false;
      sh.vel.set((Math.random() - 0.5) * 2.5, Math.random() * 2, dir * (1.5 + Math.random() * 3));
      sh.spin.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
    }
    sound.bang(W(pane.position.x, pane.position.y, pane.position.z), 0.8);
    sound.clatter(14);
    for (let k = 0; k < 6; k++) setTimeout(() => sound.beep(2400 + Math.random() * 2400, 0.08, 0.05, 'triangle'), 40 + k * 70 + Math.random() * 60);
    if (local) send?.({ t: 'lf', k: 'glass', d: dir });
  }
  function updateGlass(dt, head) {
    if (glassT < 0) return;
    glassT += dt;
    const flyStart = REFORM - FLY;
    if (glassT < flyStart) {
      for (const sh of shards) {
        if (sh.rest) continue;
        sh.vel.y -= 9.8 * dt;
        sh.m.position.addScaledVector(sh.vel, dt);
        sh.m.rotation.x += sh.spin.x * dt; sh.m.rotation.y += sh.spin.y * dt; sh.m.rotation.z += sh.spin.z * dt;
        if (sh.m.position.y < 0.02) { sh.m.position.y = 0.02; sh.m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); sh.rest = true; }   // lies flat on the floor
      }
      return;
    }
    // Don't seal anyone inside it: wait while a head is in the window.
    if (head && Math.abs(head.z - GZ) < 0.5 && head.x > G.x0 - 0.3 && head.x < G.x1 + 0.3 && head.y < G.y1 + 0.5) { glassT = Math.min(glassT, flyStart + 0.01); return; }
    if (glassT - dt < flyStart || !shards[0].started) for (const sh of shards) { sh.from.copy(sh.m.position); sh.fromQ.copy(sh.m.quaternion); sh.started = true; }
    const k = Math.min(1, (glassT - flyStart) / FLY), e = k * k * (3 - 2 * k);
    for (const sh of shards) { sh.m.position.lerpVectors(sh.from, sh.home, e); sh.m.quaternion.slerpQuaternions(sh.fromQ, _idQ, e); }
    if (k >= 1) {
      glassT = -1;
      for (const sh of shards) { sh.m.visible = false; sh.started = false; }
      pane.visible = true;
      if (!colliders.includes(glassBox)) colliders.push(glassBox);
      sound.beep(1800, 0.3, 0.06, 'sine'); sound.beep(2700, 0.4, 0.04, 'sine');
    }
  }

  // ---- Interaction -----------------------------------------------------------------
  const prev = [null, null], hv = [new THREE.Vector3(), new THREE.Vector3()];
  const lastTrig = [false, false], lastBar = [-1, -1], bagCool = [0, 0];
  let lastButton = [false, false];
  const toLocal = (p) => new THREE.Vector3(p.x - O.x, p.y - O.y, p.z - O.z);

  function playNote(i, local = true) {
    bars[i].glow = 1;
    sound.beep(NOTES[i], 0.5, 0.18, 'sine');
    sound.beep(NOTES[i] * 2, 0.25, 0.05, 'triangle');
    if (local) send?.({ t: 'lf', k: 'note', i });
  }
  function pressButton(local = true) {
    if (buttonCooldown > 0) return;
    buttonCooldown = 6;
    scareT = 0;
    sound.growl();
    sound.screech();
    if (local) send?.({ t: 'lf', k: 'button' });
  }

  function ballPhysics(b, dt) {
    b.vel.y -= 9.8 * dt;
    const steps = Math.max(1, Math.ceil(b.vel.length() * dt / 0.05));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      const wasAbove = b.pos.y > HOOP.y;
      b.pos.addScaledVector(b.vel, sdt);
      // Bounce off boxes.
      for (const c of colliders) {
        const q = new THREE.Vector3(
          Math.min(Math.max(b.pos.x, c.min.x), c.max.x),
          Math.min(Math.max(b.pos.y, c.min.y), c.max.y),
          Math.min(Math.max(b.pos.z, c.min.z), c.max.z));
        const d = b.pos.clone().sub(q);
        const len = d.length();
        if (len >= BALL_R || len === 0) continue;
        const n = d.divideScalar(len);
        b.pos.addScaledVector(n, BALL_R - len);
        const into = b.vel.dot(n);
        if (into < 0) {
          b.vel.addScaledVector(n, -into * 1.72); // bouncy (restitution ~0.72)
          if (-into > 1.2) sound.beep(140 + Math.random() * 30, 0.05, Math.min(0.15, -into * 0.03), 'sine');
          if (n.y > 0.7) { b.vel.x *= 0.985; b.vel.z *= 0.985; }
        }
      }
      // Bounce off the rim (a ring).
      const rel = b.pos.clone().sub(HOOP);
      const flat = new THREE.Vector3(rel.x, 0, rel.z);
      const onRing = HOOP.clone().add(flat.lengthSq() > 1e-6 ? flat.setLength(RIM_R) : new THREE.Vector3(RIM_R, 0, 0));
      const dr = b.pos.clone().sub(onRing);
      if (dr.length() < BALL_R + RIM_TUBE) {
        const n = dr.normalize();
        b.pos.copy(onRing).addScaledVector(n, BALL_R + RIM_TUBE);
        const into = b.vel.dot(n);
        if (into < 0) b.vel.addScaledVector(n, -into * 1.6);
        sound.beep(900, 0.04, 0.06, 'square');
      }
      // Through the hoop (top to bottom, inside the rim)?
      const inside = Math.hypot(b.pos.x - HOOP.x, b.pos.z - HOOP.z) < RIM_R - BALL_R * 0.4;
      if (wasAbove && b.pos.y <= HOOP.y && inside && b.vel.y < 0) {
        baskets++;
        score.draw(`BASKETS: ${baskets}`);
        sound.chime();
        net.scale.y = 0.6;
      }
    }
    if (b.pos.y < -5) { b.pos.copy(b.home); b.vel.set(0, 0, 0); }
  }

  return {
    get baskets() { return baskets; },
    balls, bars, swing,
    playNote, pressButton,
    get scaring() { return scareT >= 0; },
    // A note / the button from another player.
    onMessage(m) { if (m.k === 'note' && bars[m.i]) playNote(m.i, false); if (m.k === 'button') pressButton(false); if (m.k === 'glass') shatter(m.d > 0 ? 1 : -1, false); },
    shatter, get glassBroken() { return glassT >= 0; },

    // hands: [{ pos (world), trigger } | null]
    // me: { head (world), vel (world m/s) } for the window.
    update(dt, hands, t, me = null) {
      buttonCooldown = Math.max(0, buttonCooldown - dt);
      const headL = me?.head ? toLocal(me.head) : null;
      if (glassT < 0 && headL && me.vel) {
        // Jumping at the window: close to it, in front of it, and moving at it fast.
        const toward = headL.z < GZ ? me.vel.z : -me.vel.z;
        if (Math.abs(headL.z - GZ) < 0.75 && headL.x > G.x0 - 0.15 && headL.x < G.x1 + 0.15 && headL.y > G.y0 - 0.2 && headL.y < G.y1 + 0.9 && toward > 2.0) shatter(headL.z < GZ ? 1 : -1);
      }
      updateGlass(dt, headL);
      for (let i = 0; i < 2; i++) {
        const h = hands[i];
        if (!h) { prev[i] = null; lastTrig[i] = false; lastBar[i] = -1; lastButton[i] = false; continue; }
        if (prev[i] && dt > 0 && prev[i].distanceTo(h.pos) < 0.5) hv[i].lerp(h.pos.clone().sub(prev[i]).divideScalar(dt), 0.5); else hv[i].set(0, 0, 0);
        prev[i] = h.pos.clone();
        { const l = toLocal(h.pos), toward = l.z < GZ ? hv[i].z : -hv[i].z;   // or punch it hard
          if (glassT < 0 && Math.abs(l.z - GZ) < 0.25 && l.x > G.x0 && l.x < G.x1 && l.y > G.y0 && l.y < G.y1 && toward > 3.5) { shatter(l.z < GZ ? 1 : -1); pulse?.(i, 1, 120); } }
        const L = toLocal(h.pos);
        // Balls: grab / throw.
        const down = h.trigger && !lastTrig[i], up = !h.trigger && lastTrig[i];
        lastTrig[i] = h.trigger;
        if (down && !balls.some((b) => b.held === i)) {
          const b = balls.filter((x) => x.held < 0).sort((a, c) => a.pos.distanceTo(h.pos) - c.pos.distanceTo(h.pos))[0];
          if (b && b.pos.distanceTo(h.pos) < 0.32) { b.held = i; pulse(i, 0.4, 40); }
        }
        for (const b of balls) if (b.held === i) {
          b.pos.copy(h.pos);
          if (up) { b.held = -1; b.vel.copy(hv[i]).multiplyScalar(1.1); if (b.vel.length() > 14) b.vel.setLength(14); }
        }
        // Xylophone: poke a bar.
        let bar = -1;
        bars.forEach((br, k) => { if (Math.abs(L.x - br.x) < 0.12 && Math.abs(L.z - 5.55) < br.len / 2 + 0.03 && L.y > 0.84 && L.y < 0.97) bar = k; });
        if (bar >= 0 && bar !== lastBar[i]) { playNote(bar); pulse(i, 0.5, 30); }
        lastBar[i] = bar;
        // Punching bag: hit it.
        bagCool[i] = Math.max(0, bagCool[i] - dt);
        bag.getWorldPosition(_bp);
        if (bagCool[i] <= 0 && Math.hypot(h.pos.x - _bp.x, h.pos.z - _bp.z) < BAG_RAD + 0.08 && Math.abs(h.pos.y - _bp.y) < BAG_H / 2 + 0.05) {
          const push = hv[i].clone().setY(0);
          if (push.length() > 0.6) {
            swing.vx += push.x * 0.45 / ROPE; swing.vz += push.z * 0.45 / ROPE;
            bagCool[i] = 0.35;
            sound.beep(70, 0.15, Math.min(0.3, push.length() * 0.06), 'sine');
            pulse(i, Math.min(1, push.length() / 4), 60);
          }
        }
        // The button.
        const onBtn = Math.hypot(L.x + 6.55, L.z - 6.25) < 0.16 && L.y < 1.14 && L.y > 0.95;
        if (onBtn && !lastButton[i]) { pressButton(); pulse(i, 1, 200); }
        lastButton[i] = onBtn;
      }
      for (const b of balls) { if (b.held < 0) ballPhysics(b, dt); b.mesh.position.copy(b.pos); if (b.held < 0) b.mesh.rotation.z -= b.vel.x * dt / BALL_R; }
      net.scale.y += (1 - net.scale.y) * Math.min(1, dt * 6);
      // Bag: a damped pendulum.
      const g = 9.8 / ROPE;
      swing.vx += -g * swing.ax * dt; swing.vz += -g * swing.az * dt;
      swing.vx *= Math.exp(-dt * 0.6); swing.vz *= Math.exp(-dt * 0.6);
      swing.ax += swing.vx * dt; swing.az += swing.vz * dt;
      const amp = Math.hypot(swing.ax, swing.az);
      if (amp > 0.7) { swing.ax *= 0.7 / amp; swing.az *= 0.7 / amp; swing.vx *= 0.5; swing.vz *= 0.5; }
      bagGroup.rotation.set(-swing.az, 0, swing.ax);
      // Bars glow when played.
      for (const br of bars) { br.glow = Math.max(0, br.glow - dt * 3); br.mesh.material.emissive.setScalar(br.glow * 0.5); br.mesh.position.y = 0.89 - br.glow * 0.01; }
      // The button's scare: red flicker, the monster rises from behind the couch.
      button.position.y = 1.04 - (buttonCooldown > 5.7 ? 0.03 : 0);
      if (scareT >= 0) {
        scareT += dt;
        redLight.intensity = scareT < 3 ? (Math.random() < 0.7 ? 12 : 1) : 0;
        const up = scareT < 0.4 ? scareT / 0.4 : scareT < 2.4 ? 1 : Math.max(0, 1 - (scareT - 2.4) / 0.5);
        peek.root.visible = up > 0;
        peek.update(dt * 3, peekHome.clone().setY(-1.6 + up * 1.55), new THREE.Vector3(1, 0, 0), 2);
        if (scareT > 3) { scareT = -1; redLight.intensity = 0; peek.root.visible = false; }
      }
      void t;
    },
  };
}
const _bp = new THREE.Vector3();
const _idQ = new THREE.Quaternion();
