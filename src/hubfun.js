// HUSH: things to play with in the factory hall (the room you start in).
// (Build 104: the bowling lane and the gong were taken out.)
//  - A bin of 6 bouncy balls just in front of you: grab (trigger), throw.
//  - The furnace burns anything thrown into its glowing mouth (whoosh!);
//    the ball comes back where it started.
import * as THREE from '../lib/three/three.module.js';
import { GROW } from './hall.js';

// Hub-local positions (metres).
const BIN = { x0: -2.3, x1: -1.3, z0: 4.6, z1: 5.6, h: 0.55 };
const FURNACE = { x: -12.48 - GROW.x, y: -99,   // (build 162: no furnace in the new lobby)
  z: -6, w: 1.6, h: 1.1 };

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
  const lastTrig = [false, false];
  const _t = new THREE.Vector3();

  function furnaceBurst(local = true) {
    burstT = 0;
    sound.whoosh();
    burns.count++;
    if (local) send?.({ t: 'hf', k: 'fire' });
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
    // Into the furnace?
    const lf = L(b.pos);
    if (lf.x < FURNACE.x + 0.25 && Math.abs(lf.z - FURNACE.z) < FURNACE.w / 2 && Math.abs(lf.y - FURNACE.y) < FURNACE.h / 2 + 0.1) {
      furnaceBurst();
      b.pos.copy(b.home); b.vel.set(0, 0, 0);
    }
    if (b.pos.y < -3) { b.pos.copy(b.home); b.vel.set(0, 0, 0); }
  }

  return {
    balls, burns,
    onMessage(m) {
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
          if (up) { b.held = -1; b.vel.copy(hv[i]).multiplyScalar(1.1).clampLength(0, 14); }
        }
      }
      for (const b of balls) {
        if (b.held < 0) step(b, dt);
        b.mesh.position.copy(b.pos);
        if (b.held < 0) { b.mesh.rotation.x -= b.vel.z * dt / b.r; b.mesh.rotation.z += b.vel.x * dt / b.r; }
      }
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
