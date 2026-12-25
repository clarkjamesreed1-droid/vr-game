// HUSH: THE PIT BEASTS (build 131). Down in the Circus's ring pit, a scarred old LION and a
// huge BEAR fight each other, over and over: they circle, charge, rear up and slash, then
// back off and circle again. They pay no attention to anyone: not survivors, not the
// monster. Their fight runs on the wall clock, so every player sees the same fight without
// sending anything. Each one is solid (a box that moves with it), so you bump into them.
import * as THREE from '../lib/three/three.module.js';

export const FIGHT = { period: 7, circleR: 2.3, clashR: 0.85 };

// Where the fight is at time t (seconds): angle of the line between them, half-distance, rear-up (0..1).
export function fightAt(t) {
  const u = ((t % FIGHT.period) + FIGHT.period) % FIGHT.period / FIGHT.period;
  const ang = t * 0.33;
  const e = (k) => k * k * (3 - 2 * k);
  let half = FIGHT.circleR, rear = 0, phase = 'circle';
  if (u >= 0.5 && u < 0.62) { half = FIGHT.circleR + (FIGHT.clashR - FIGHT.circleR) * e((u - 0.5) / 0.12); phase = 'charge'; }
  else if (u >= 0.62 && u < 0.8) { half = FIGHT.clashR; rear = Math.sin(((u - 0.62) / 0.18) * Math.PI); phase = 'clash'; }
  else if (u >= 0.8) { half = FIGHT.clashR + (FIGHT.circleR - FIGHT.clashR) * e((u - 0.8) / 0.2); phase = 'back'; }
  return { ang, half, rear, phase, u };
}

function lambert(c) { return new THREE.MeshLambertMaterial({ color: c }); }

// A four-legged animal made of simple shapes. kind: 'lion' | 'bear'.
function makeBeast(kind) {
  const lion = kind === 'lion';
  const fur = lambert(lion ? 0xb8893a : 0x4a3020), dark = lambert(lion ? 0x6a3c14 : 0x2a1a10);
  const pale = lambert(lion ? 0xd8b070 : 0x6a4a30), eye = new THREE.MeshBasicMaterial({ color: lion ? 0xffd040 : 0xff6020 });
  const claw = lambert(0xe8e0d0);
  const root = new THREE.Group();          // on the ground, facing +z
  const body = new THREE.Group();          // pivots at the hips (rears up)
  const L = lion ? 1.5 : 1.6, Hh = lion ? 0.85 : 0.95;
  body.position.set(0, Hh, -L * 0.35);
  root.add(body);
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), fur);
  torso.scale.set(lion ? 0.85 : 1.15, lion ? 0.8 : 1.0, L * 0.95); torso.position.set(0, 0.05, L * 0.4); body.add(torso);
  // head
  const head = new THREE.Group(); head.position.set(0, 0.32, L * 0.85); body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(lion ? 0.3 : 0.33, 12, 9), fur); head.add(skull);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(lion ? 0.26 : 0.28, 0.2, 0.3), pale); snout.position.set(0, -0.08, 0.28); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dark); nose.position.set(0, -0.02, 0.44); head.add(nose);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eye); e.position.set(s * 0.13, 0.08, 0.24); head.add(e);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(lion ? 0.08 : 0.1, 8, 6), dark); ear.position.set(s * 0.2, 0.25, -0.02); head.add(ear);
  }
  // open jaw with teeth
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(lion ? 0.22 : 0.24, 0.06, 0.26), dark); jaw.position.set(0, -0.2, 0.25); head.add(jaw);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 5), claw); f.rotation.x = Math.PI; f.position.set(s * 0.08, -0.15, 0.4); head.add(f); }
  if (lion) {
    const mane = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 9), dark); mane.scale.set(1.05, 1.05, 0.7); mane.position.set(0, 0, -0.12); head.add(mane);
    // old scars
    for (const k of [0, 1, 2]) { const sc = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.02), lambert(0xd0c0b0)); sc.rotation.z = 0.5; sc.position.set(0.2 + k * 0.05, 0.1, 0.12); skull.add(sc); }
  } else {
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), fur); hump.position.set(0, 0.35, L * 0.55); body.add(hump);
  }
  // legs: [x, z along body, front?]; front legs hang from the body (they paw when it rears)
  const legs = [];
  for (const [sx, front] of [[-1, true], [1, true], [-1, false], [1, false]]) {
    const pivot = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(lion ? 0.09 : 0.12, lion ? 0.08 : 0.11, Hh, 8), fur);
    leg.position.y = -Hh / 2; pivot.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(lion ? 0.11 : 0.14, 8, 6), pale); paw.scale.y = 0.6; paw.position.set(0, -Hh, 0.04); pivot.add(paw);
    for (const k of [-1, 0, 1]) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 4), claw); cl.rotation.x = Math.PI / 2; cl.position.set(k * 0.05, -Hh, 0.14); pivot.add(cl); }
    if (front) { pivot.position.set(sx * (lion ? 0.26 : 0.34), 0, L * 0.72); body.add(pivot); }
    else { pivot.position.set(sx * (lion ? 0.26 : 0.34), Hh, 0); root.add(pivot); }
    legs.push({ pivot, front, sx });
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, lion ? 0.9 : 0.25, 6), fur);
  tail.geometry.translate(0, -(lion ? 0.45 : 0.12), 0);
  const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0.1, -0.05); tailPivot.add(tail); body.add(tailPivot);
  if (lion) { const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), dark); tuft.position.y = -0.9; tail.add(tuft); }
  return { root, body, head, jaw, legs, tailPivot, L, Hh };
}

// Build the two beasts in the pit. pit: { x, z, floorY } in world units.
export function buildPitBeasts(group, pit, colliders) {
  const beasts = ['lion', 'bear'].map((k) => {
    const b = makeBeast(k);
    group.add(b.root);
    const col = { min: new THREE.Vector3(), max: new THREE.Vector3() };
    colliders?.push(col);
    return { ...b, kind: k, col, last: new THREE.Vector3(), stride: 0 };
  });
  // Dust kicked up when they clash.
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xa08060, transparent: true, opacity: 0.5, depthWrite: false });
  const dust = [...Array(14)].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 4), dustMat); m.visible = false; group.add(m); return { m, v: new THREE.Vector3(), t: 9 }; });
  let lastPhase = '';
  const v = new THREE.Vector3();
  return {
    beasts,
    // t: wall-clock seconds (same for everyone). Returns 'clash' on the frame they hit.
    update(dt, t) {
      const f = fightAt(t);
      const dx = Math.cos(f.ang), dz = Math.sin(f.ang);
      let event = null;
      beasts.forEach((b, i) => {
        const s = i ? -1 : 1;
        const x = pit.x + dx * f.half * s, z = pit.z + dz * f.half * s;
        // While circling they edge sideways round each other; always face each other.
        b.root.position.set(x, pit.floorY, z);
        b.root.rotation.y = Math.atan2(-dx * s, -dz * s);
        const moved = v.set(x, 0, z).distanceTo(b.last); b.last.set(x, 0, z);
        b.stride += moved * 4 + dt * (f.phase === 'circle' ? 1.5 : 0);
        const swing = Math.sin(b.stride * 3) * (f.rear > 0.05 ? 0.1 : 0.55);
        b.body.rotation.x = -f.rear * 1.05;                         // rear up on the hind legs
        b.body.position.y = b.Hh + f.rear * 0.15;
        b.legs.forEach((l, k) => {
          const ph = (k % 2 ? 1 : -1) * (l.front ? 1 : -1);
          l.pivot.rotation.x = l.front && f.rear > 0.05 ? -0.8 + Math.sin(t * 14 + k) * 0.9 : swing * ph;   // slash with the front paws
        });
        b.head.rotation.x = f.phase === 'charge' ? 0.3 : -f.rear * 0.3 + Math.sin(t * 2 + i) * 0.05;
        b.jaw.position.y = -0.2 - (f.phase === 'clash' || f.phase === 'charge' ? 0.08 + Math.sin(t * 18) * 0.03 : 0.02);
        b.tailPivot.rotation.x = 0.6 + Math.sin(t * 3 + i * 2) * 0.35;
        b.tailPivot.rotation.z = Math.sin(t * 2.2 + i) * 0.4;
        // Solid: a box round its body (taller when it rears up).
        const r = b.kind === 'bear' ? 0.75 : 0.65;
        b.col.min.set(x - r, pit.floorY, z - r); b.col.max.set(x + r, pit.floorY + 1.3 + f.rear * 0.9, z + r);
      });
      if (f.phase === 'clash' && lastPhase !== 'clash') {
        event = 'clash';
        for (const d of dust) { d.t = 0; d.m.position.set(pit.x + (Math.random() - 0.5), pit.floorY + 0.2, pit.z + (Math.random() - 0.5)); d.v.set((Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3); d.m.visible = true; }
      }
      if (f.phase === 'charge' && lastPhase !== 'charge') event = 'charge';
      lastPhase = f.phase;
      for (const d of dust) {
        if (d.t > 1.2) { d.m.visible = false; continue; }
        d.t += dt; d.m.position.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-2 * dt)); d.m.scale.setScalar(1 + d.t * 2);
      }
      dustMat.opacity = 0.45;
      return event;
    },
  };
}
