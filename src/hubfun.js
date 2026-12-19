// HUSH: things to play with in the factory hall (the room you start in).
//  - Bowling lane (with bumpers) on the right of the spawn: 2 bowling balls
//    on the rack, 10 pins, a sign that counts the pins you knock down.
//  - A big gong on the left: smack it with your hand. Everyone hears it.
//  - A bin of 6 bouncy balls just in front of you: grab (trigger), throw.
//  - The furnace burns anything thrown into its glowing mouth (whoosh!);
//    the ball comes back where it started.
import * as THREE from '../lib/three/three.module.js';

// Hub-local positions (metres).
const LANE_X = 5.6, LANE_W = 1.06, FOUL_Z = 7.2, HEAD_PIN_Z = -0.4, PIT_Z = -1.9;
const PIN_R = 0.06, PIN_H = 0.38;
const GONG = new THREE.Vector3(-4.5, 1.75, 3), GONG_R = 0.7;
const BIN = { x0: -2.3, x1: -1.3, z0: 4.6, z1: 5.6, h: 0.55 };
const FURNACE = { x: -12.48, y: 1.0, z: -6, w: 1.6, h: 1.1 };

function sign(w, h, px) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.draw = (lines, fg = '#f2e6b0') => {
    const g = c.getContext('2d');
    g.fillStyle = '#141414'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#9a8020'; g.lineWidth = 10; g.strokeRect(5, 5, c.width - 10, c.height - 10);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => { g.font = `bold ${i ? px * 0.7 : px}px sans-serif`; g.fillText(t, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * px * 1.05); });
    tex.needsUpdate = true;
  };
  return m;
}

function pinMesh() {
  const pts = [[0, 0], [0.035, 0], [0.055, 0.06], [0.06, 0.13], [0.045, 0.21], [0.025, 0.26], [0.028, 0.31], [0.033, 0.35], [0.02, 0.38], [0, 0.385]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 12), new THREE.MeshLambertMaterial({ color: 0xf4f0e8 })));
  for (const y of [0.255, 0.285]) {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.012, 12), new THREE.MeshLambertMaterial({ color: 0xc01818 }));
    stripe.position.y = y;
    g.add(stripe);
  }
  return g;
}

export function buildHubFun(group, O, colliders, { sound, pulse, scene, send = null }) {
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const L = (p) => new THREE.Vector3(p.x - O.x, p.y - O.y, p.z - O.z);
  const addBox = (x0, y0, z0, x1, y1, z1, mat, solid = true) => {
    if (solid) colliders.push({ min: W(x0, y0, z0), max: W(x1, y1, z1) });
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
    return m;
  };
  const steel = new THREE.MeshLambertMaterial({ color: 0x3a3c3d });
  const yellow = new THREE.MeshLambertMaterial({ color: 0x9a8020 });

  // ---- Bowling lane -----------------------------------------------------------------
  const x0 = LANE_X - LANE_W / 2, x1 = LANE_X + LANE_W / 2;
  addBox(x0, 0, PIT_Z, x1, 0.012, FOUL_Z + 0.4, new THREE.MeshLambertMaterial({ color: 0xb98a4e }), false); // lane boards
  addBox(LANE_X - 0.01, 0.012, FOUL_Z, LANE_X + 0.01, 0.014, FOUL_Z + 0.02, steel, false);
  addBox(x0 - 0.02, 0.0125, FOUL_Z - 0.01, x1 + 0.02, 0.014, FOUL_Z + 0.01, new THREE.MeshBasicMaterial({ color: 0xd02020 }), false); // foul line
  for (const x of [x0 - 0.1, x1]) addBox(x, 0, PIT_Z, x + 0.1, 0.13, FOUL_Z, yellow); // bumpers
  addBox(x0 - 0.1, 0, PIT_Z - 0.25, x1 + 0.1, 0.9, PIT_Z, steel);                     // back of the pit
  addBox(x0 - 0.1, 0.9, PIT_Z - 0.25, x1 + 0.1, 1.2, PIT_Z - 0.05, steel, false);
  // Arrows on the lane.
  for (let i = -2; i <= 2; i++) {
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 3), new THREE.MeshBasicMaterial({ color: 0x5a3010 }));
    a.rotation.x = -Math.PI / 2; a.position.set(LANE_X + i * 0.17, 0.014, 4.5 - Math.abs(i) * 0.12);
    a.scale.y = 0.05;
    group.add(a);
  }
  const score = sign(1.6, 0.6, 74);
  score.position.set(LANE_X, 1.9, PIT_Z + 0.01);
  group.add(score);
  score.draw(['BOWLING', 'Grab a ball (trigger) and roll it!']);
  // Rack with the balls (next to the foul line).
  addBox(x1 + 0.25, 0, FOUL_Z - 0.2, x1 + 0.75, 0.75, FOUL_Z + 0.4, steel);
  const pinSpots = [];
  for (let row = 0; row < 4; row++) for (let k = 0; k <= row; k++) pinSpots.push(new THREE.Vector3(LANE_X + (k - row / 2) * 0.3, 0.012, HEAD_PIN_Z - row * 0.26));
  const pins = pinSpots.map((home) => {
    const mesh = pinMesh();
    group.add(mesh);
    mesh.position.copy(home);
    return { mesh, home, up: true, fall: 0, dir: new THREE.Vector3(), knocked: false };
  });
  let frame = { down: 0, rolled: false, settle: -1, best: 0 };

  // ---- Balls ---------------------------------------------------------------------------
  const balls = [];
  const addBall = (r, color, home, kind) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshPhongMaterial({ color, shininess: kind === 'bowl' ? 90 : 20 }));
    if (kind === 'bowl') for (const [dx, dy] of [[-0.025, 0.02], [0.025, 0.02], [0, -0.025]]) {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.012, 8), new THREE.MeshBasicMaterial({ color: 0x050505 }));
      hole.position.set(dx, dy, r * 0.99); mesh.add(hole);
    }
    scene.add(mesh);
    const b = { mesh, r, kind, home: W(home.x, home.y, home.z), pos: W(home.x, home.y, home.z), vel: new THREE.Vector3(), held: -1, bounce: kind === 'bowl' ? 0.15 : 0.75, grip: kind === 'bowl' ? 0.999 : 0.985 };
    balls.push(b);
    return b;
  };
  addBall(0.11, 0x1838a0, new THREE.Vector3(x1 + 0.4, 0.86, FOUL_Z - 0.05), 'bowl');
  addBall(0.11, 0x8a1020, new THREE.Vector3(x1 + 0.6, 0.86, FOUL_Z + 0.25), 'bowl');
  // The bin of bouncy balls.
  addBox(BIN.x0, 0, BIN.z0, BIN.x1, 0.05, BIN.z1, yellow);
  addBox(BIN.x0, 0, BIN.z0, BIN.x0 + 0.05, BIN.h, BIN.z1, yellow);
  addBox(BIN.x1 - 0.05, 0, BIN.z0, BIN.x1, BIN.h, BIN.z1, yellow);
  addBox(BIN.x0, 0, BIN.z0, BIN.x1, BIN.h, BIN.z0 + 0.05, yellow);
  addBox(BIN.x0, 0, BIN.z1 - 0.05, BIN.x1, BIN.h, BIN.z1, yellow);
  const binSign = sign(0.8, 0.24, 70);
  binSign.draw(['THROW ME!']);
  binSign.position.set((BIN.x0 + BIN.x1) / 2, BIN.h + 0.25, BIN.z1 + 0.01);
  group.add(binSign);
  [0xe03030, 0x30b040, 0x3070e0, 0xe0c020, 0xc040c0, 0xf07020].forEach((c, i) => addBall(0.1, c, new THREE.Vector3(BIN.x0 + 0.27 + (i % 3) * 0.23, 0.17 + Math.floor(i / 3) * 0.21, BIN.z0 + 0.35 + (i % 2) * 0.3), 'bouncy'));

  // ---- Gong -----------------------------------------------------------------------------
  addBox(GONG.x - 1.0, 0, GONG.z - 0.08, GONG.x - 0.88, 2.7, GONG.z + 0.08, new THREE.MeshLambertMaterial({ color: 0x5a1a14 }));
  addBox(GONG.x + 0.88, 0, GONG.z - 0.08, GONG.x + 1.0, 2.7, GONG.z + 0.08, new THREE.MeshLambertMaterial({ color: 0x5a1a14 }));
  addBox(GONG.x - 1.1, 2.7, GONG.z - 0.1, GONG.x + 1.1, 2.86, GONG.z + 0.1, new THREE.MeshLambertMaterial({ color: 0x5a1a14 }), false);
  const gongPivot = new THREE.Group();
  gongPivot.position.set(GONG.x, 2.7, GONG.z);
  group.add(gongPivot);
  const bronze = new THREE.MeshPhongMaterial({ color: 0xb08030, emissive: 0x000000, shininess: 80, specular: 0x886633 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(GONG_R, GONG_R, 0.04, 32), bronze);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = GONG.y - 2.7;
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bronze);
  boss.rotation.x = Math.PI / 2; boss.position.set(0, GONG.y - 2.7, 0.02);
  for (const dx of [-0.45, 0.45]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 5), new THREE.MeshLambertMaterial({ color: 0x302010 }));
    rope.position.set(dx, -0.2, 0); gongPivot.add(rope);
  }
  gongPivot.add(disc, boss);
  const gongSign = sign(0.9, 0.22, 70);
  gongSign.draw(['HIT THE GONG']);
  gongSign.position.set(GONG.x, 0.5, GONG.z + 0.09);
  group.add(gongSign);
  const gongSwing = { a: 0, v: 0, glow: 0 };

  // ---- Furnace burst ---------------------------------------------------------------------
  const burst = new THREE.PointLight(0xff7020, 0, 14, 1.5);
  burst.position.set(FURNACE.x + 0.8, FURNACE.y + 0.3, FURNACE.z);
  burst.visible = false; // only while the fire bursts (build 58: an off light still costs)
  group.add(burst);
  const flames = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  flames.rotation.z = -Math.PI / 2;
  flames.position.set(FURNACE.x + 0.6, FURNACE.y, FURNACE.z);
  group.add(flames);
  let burstT = -1;
  const burns = { count: 0 };

  // ---- Interaction ----------------------------------------------------------------------
  const prev = [null, null], hv = [new THREE.Vector3(), new THREE.Vector3()];
  const lastTrig = [false, false], gongCool = [0, 0];
  const _t = new THREE.Vector3();

  function hitGong(strength, local = true) {
    gongSwing.v -= 0.6 * strength; // pushed away from you
    gongSwing.glow = Math.min(1, 0.4 + strength * 0.4);
    sound.gong(Math.min(1, 0.35 + strength * 0.4));
    if (local) send?.({ t: 'hf', k: 'gong', s: +strength.toFixed(2) });
  }
  function furnaceBurst(local = true) {
    burstT = 0;
    sound.whoosh();
    burns.count++;
    if (local) send?.({ t: 'hf', k: 'fire' });
  }
  function resetPins() {
    for (const p of pins) { p.up = true; p.fall = 0; p.knocked = false; p.mesh.position.copy(p.home); p.mesh.rotation.set(0, 0, 0); }
    frame.down = 0; frame.rolled = false; frame.settle = -1;
  }
  function knock(p, dir) {
    if (!p.up) return;
    p.up = false; p.knocked = true;
    p.dir.copy(dir).setY(0).normalize();
    if (p.dir.lengthSq() === 0) p.dir.set(0, 0, -1);
  }

  function step(b, dt) {
    b.vel.y -= 9.8 * dt;
    const steps = Math.max(1, Math.ceil(b.vel.length() * dt / 0.05));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      b.pos.addScaledVector(b.vel, sdt);
      for (const c of colliders) {
        if (b.pos.x < c.min.x - b.r || b.pos.x > c.max.x + b.r || b.pos.z < c.min.z - b.r || b.pos.z > c.max.z + b.r || b.pos.y < c.min.y - b.r || b.pos.y > c.max.y + b.r) continue;
        _t.set(Math.min(Math.max(b.pos.x, c.min.x), c.max.x), Math.min(Math.max(b.pos.y, c.min.y), c.max.y), Math.min(Math.max(b.pos.z, c.min.z), c.max.z));
        const d = b.pos.clone().sub(_t);
        const len = d.length();
        if (len >= b.r || len === 0) continue;
        const n = d.divideScalar(len);
        b.pos.addScaledVector(n, b.r - len);
        const into = b.vel.dot(n);
        if (into < 0) {
          b.vel.addScaledVector(n, -into * (1 + b.bounce));
          if (-into > 1.2) sound.beep(b.kind === 'bowl' ? 90 : 150 + Math.random() * 30, 0.06, Math.min(0.15, -into * 0.03), 'sine');
          if (n.y > 0.7) { b.vel.x *= b.grip; b.vel.z *= b.grip; }
        }
      }
    }
    // Pins.
    if (b.kind === 'bowl' || b.vel.length() > 2) {
      const l = L(b.pos);
      for (const p of pins) {
        if (!p.up || l.y > PIN_H + b.r) continue;
        const dx = p.home.x - l.x, dz = p.home.z - l.z;
        if (Math.hypot(dx, dz) < b.r + PIN_R) {
          knock(p, _t.set(dx, 0, dz).normalize().add(b.vel.clone().normalize()));
          if (b.kind === 'bowl') b.vel.multiplyScalar(0.92); else b.vel.multiplyScalar(-0.3);
          sound.clatter(3);
        }
      }
      if (b.kind === 'bowl' && Math.abs(l.x - LANE_X) < LANE_W && l.z < FOUL_Z && l.z > PIT_Z && b.vel.z < -0.5) frame.rolled = true;
    }
    // Into the furnace?
    const lf = L(b.pos);
    if (lf.x < FURNACE.x + 0.25 && Math.abs(lf.z - FURNACE.z) < FURNACE.w / 2 && Math.abs(lf.y - FURNACE.y) < FURNACE.h / 2 + 0.1) {
      furnaceBurst();
      b.pos.copy(b.home); b.vel.set(0, 0, 0);
    }
    if (b.pos.y < -3) { b.pos.copy(b.home); b.vel.set(0, 0, 0); }
  }

  return {
    pins, balls, burns,
    get pinsDown() { return pins.filter((p) => !p.up).length; },
    get best() { return frame.best; },
    get gongSwing() { return gongSwing.a; },
    hitGong, resetPins,
    onMessage(m) {
      if (m.k === 'gong') hitGong(Math.min(2, +m.s || 1), false);
      if (m.k === 'fire') furnaceBurst(false);
    },

    // hands: [{ pos (world), trigger } | null]
    update(dt, hands) {
      for (let i = 0; i < 2; i++) {
        const h = hands[i];
        if (!h) { for (const b of balls) if (b.held === i) b.held = -1; prev[i] = null; lastTrig[i] = false; continue; }
        if (prev[i] && dt > 0 && prev[i].distanceTo(h.pos) < 0.5) hv[i].lerp(h.pos.clone().sub(prev[i]).divideScalar(dt), 0.5);
        else hv[i].set(0, 0, 0);
        prev[i] = h.pos.clone();
        const down = h.trigger && !lastTrig[i], up = !h.trigger && lastTrig[i];
        lastTrig[i] = h.trigger;
        if (down && !balls.some((b) => b.held === i)) {
          const b = balls.filter((x) => x.held < 0).sort((a, c) => a.pos.distanceTo(h.pos) - c.pos.distanceTo(h.pos))[0];
          if (b && b.pos.distanceTo(h.pos) < b.r + 0.22) { b.held = i; pulse(i, 0.4, 40); }
        }
        for (const b of balls) if (b.held === i) {
          b.pos.copy(h.pos);
          if (up) { b.held = -1; b.vel.copy(hv[i]).multiplyScalar(b.kind === 'bowl' ? 1.0 : 1.1).clampLength(0, 14); }
        }
        // Gong: hit it with a hand moving into it.
        gongCool[i] = Math.max(0, gongCool[i] - dt);
        const l = L(h.pos);
        const disc = new THREE.Vector3(GONG.x, GONG.y, GONG.z + Math.sin(gongSwing.a) * (2.7 - GONG.y));
        if (gongCool[i] <= 0 && Math.abs(l.z - disc.z) < 0.12 && Math.hypot(l.x - disc.x, l.y - disc.y) < GONG_R) {
          const speed = Math.abs(hv[i].z);
          if (speed > 0.6) {
            hitGong(Math.min(2, speed / 2.5));
            pulse(i, Math.min(1, speed / 3), 120);
            gongCool[i] = 0.4;
          }
        }
      }
      for (const b of balls) {
        if (b.held < 0) step(b, dt);
        b.mesh.position.copy(b.pos);
        if (b.held < 0) { b.mesh.rotation.x -= b.vel.z * dt / b.r; b.mesh.rotation.z += b.vel.x * dt / b.r; }
      }
      // Pins fall over, and knock their neighbours.
      for (const p of pins) {
        if (p.up || p.fall >= 1) continue;
        const was = p.fall;
        p.fall = Math.min(1, p.fall + dt * 3.2);
        const ang = p.fall * p.fall * Math.PI / 2;
        p.mesh.position.copy(p.home).addScaledVector(p.dir, Math.sin(ang) * 0.06);
        p.mesh.quaternion.setFromAxisAngle(_t.set(-p.dir.z, 0, p.dir.x), -ang);
        if (was < 0.5 && p.fall >= 0.5) {
          for (const q of pins) {
            if (!q.up) continue;
            const d = q.home.clone().sub(p.home);
            if (d.length() < 0.36 && d.normalize().dot(p.dir) > 0.35 && Math.random() < 0.6) knock(q, p.dir.clone().add(d).multiplyScalar(0.5));
          }
        }
      }
      // Count the pins once the ball is done.
      const down = pins.filter((p) => !p.up).length;
      if (frame.rolled && frame.settle < 0) {
        const busy = balls.some((b) => b.kind === 'bowl' && b.held < 0 && L(b.pos).z > PIT_Z + 0.2 && L(b.pos).z < FOUL_Z && Math.abs(L(b.pos).x - LANE_X) < LANE_W && b.vel.length() > 0.3);
        if (!busy) frame.settle = 1.5;
      }
      if (frame.settle > 0) {
        frame.settle -= dt;
        if (frame.settle <= 0) {
          frame.best = Math.max(frame.best, down);
          const strike = down === 10;
          score.draw(strike ? ['STRIKE!!', 'All 10 pins!'] : [`${down} PIN${down === 1 ? '' : 'S'}`, `Best: ${frame.best}`], strike ? '#ffd040' : '#f2e6b0');
          if (strike) sound.chime(); else sound.beep(520, 0.15, 0.1, 'triangle');
          // The bowling balls come back to the rack; pins are set up again.
          for (const b of balls) if (b.kind === 'bowl' && b.held < 0 && (L(b.pos).z < FOUL_Z - 0.3 || b.pos.y < 0)) { b.pos.copy(b.home); b.vel.set(0, 0, 0); }
          frame.settle = -2; // waiting to reset
          setTimeout(() => resetPins(), 2500);
        }
      }
      frame.down = down;
      // Gong swings and glows.
      gongSwing.v -= 9.8 / 1.0 * Math.sin(gongSwing.a) * dt;
      gongSwing.v *= Math.exp(-dt * 0.8);
      gongSwing.a = Math.max(-0.5, Math.min(0.5, gongSwing.a + gongSwing.v * dt));
      gongPivot.rotation.x = -gongSwing.a;
      gongSwing.glow = Math.max(0, gongSwing.glow - dt * 0.4);
      bronze.emissive.setRGB(gongSwing.glow * 0.4, gongSwing.glow * 0.25, 0);
      // Furnace flames.
      if (burstT >= 0) {
        burstT += dt;
        const k = Math.max(0, 1 - burstT / 1.2);
        burst.intensity = 25 * k * (0.7 + Math.random() * 0.3);
        burst.visible = true;
        flames.material.opacity = 0.85 * k;
        flames.scale.set(1 + burstT, 1 + burstT * 1.5, 1 + burstT);
        if (burstT > 1.2) { burstT = -1; burst.visible = false; burst.intensity = 0; }
      }
    },
  };
}
