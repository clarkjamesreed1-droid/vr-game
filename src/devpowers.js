// HUSH: developer powers (build 55). Only for the game's maker (see dev.js).
// Raise your LEFT hand in front of your face: a small gold menu shows above
// your wrist. Poke its buttons with your RIGHT hand:
//  - FLY: no gravity. Hold a GRIP button and you fly the way that hand
//    points (both grips: faster). Let go and you hover. Walls still stop you.
//  - PARTY (hub only, build 56): disco lights, mirror ball, music, confetti
//    and balloons in the hall for everyone in the hub (party.js).
//  - MONSTER (hub only): a monster appears in the hall and chases whoever is
//    closest. If it catches you it throws you across the room (nobody dies).
//    Everyone in the hub sees it (the maker's game runs it and sends where
//    it is). Poke again to make it go away.
import * as THREE from '../lib/three/three.module.js';

export const FLY_SPEED = 7;
export const MONSTER_SPEED = 3.2;
export const CATCH_DIST = 1.0;

// Hub-local walkable areas for the monster: the hall, the warehouse, and the
// doorway between them.
const AREAS = [
  { x0: -15.4, x1: 15.6, z0: -13.4, z1: 13.4 },
  { x0: 15.4, x1: 17.2, z0: -10.2, z1: -7.8 },
  { x0: 16.9, x1: 49.4, z0: -35.4, z1: -3.1 },
];
const DOOR = new THREE.Vector3(16.3, 0, -9);
export const inAreas = (x, z) => AREAS.some((a) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1);
const areaOf = (x, z) => (x > 16.2 ? 'wh' : 'hall');

// Direction to fly in: the hands whose grip is held, pointing from the head.
export function flyWant(headLocal, handLocals, grips, out = new THREE.Vector3()) {
  out.set(0, 0, 0);
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const h = handLocals[i];
    if (!h || !grips[i]) continue;
    const d = h.clone().sub(headLocal);
    d.y += 0.25; // hands hang low: aim a bit higher than the hand
    if (d.lengthSq() < 1e-4) continue;
    out.add(d.normalize()); n++;
  }
  if (n) out.normalize().multiplyScalar(FLY_SPEED * (n === 2 ? 1.6 : 1));
  return out;
}

// One step of the chasing monster (hub-local x/z). Returns the new position.
export function chaseStep(pos, target, dt, speed = MONSTER_SPEED) {
  let goal = target;
  if (areaOf(pos.x, pos.z) !== areaOf(target.x, target.z) && Math.abs(pos.z - DOOR.z) + Math.abs(pos.x - DOOR.x) > 0.6) goal = DOOR;
  const d = new THREE.Vector3(goal.x - pos.x, 0, goal.z - pos.z);
  const len = d.length();
  if (len < 1e-3) return pos.clone();
  d.multiplyScalar(Math.min(len, speed * dt) / len);
  const next = pos.clone().add(d);
  if (inAreas(next.x, next.z)) return next;
  if (inAreas(next.x, pos.z)) return new THREE.Vector3(next.x, 0, pos.z);   // slide along a wall
  if (inAreas(pos.x, next.z)) return new THREE.Vector3(pos.x, 0, next.z);
  return pos.clone();
}

function menuMesh() {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.11), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  m.renderOrder = 20;
  m.draw = (fly, monster, party, hubOk) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 768, 256);
    g.fillStyle = 'rgba(30,20,0,0.85)'; g.beginPath(); g.roundRect(4, 4, 760, 248, 30); g.fill();
    g.strokeStyle = '#ffc830'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#ffc830'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('\u2605 DEVELOPER \u2605', 384, 38);
    const btn = (x, label, on, ok = true) => {
      g.fillStyle = !ok ? '#333' : on ? '#30c050' : '#602020';
      g.beginPath(); g.roundRect(x - 110, 80, 220, 150, 24); g.fill();
      g.fillStyle = ok ? '#fff' : '#777'; g.font = 'bold 44px sans-serif'; g.fillText(label, x, 135);
      g.font = 'bold 30px sans-serif'; g.fillText(!ok ? 'hub only' : on ? 'ON' : 'OFF', x, 190);
    };
    btn(128, 'FLY', fly); btn(384, 'MONSTER', monster, hubOk); btn(640, 'PARTY', party, hubOk);
    tex.needsUpdate = true;
  };
  return m;
}

// opts: { scene, sound, makeMonster() -> model, send(msg), O (hub origin) }
export function buildDevPowers(opts) {
  const { scene, sound, O } = opts;
  const menu = menuMesh();
  menu.visible = false;
  scene.add(menu);
  const state = { fly: false, monster: false, cool: 0, armed: true, drawn: '' };
  const btnL = new THREE.Vector3(-0.11, -0.01, 0), btnR = new THREE.Vector3(0, -0.01, 0), btnP = new THREE.Vector3(0.11, -0.01, 0);
  const _c = new THREE.Vector3();
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  // The monster (ours, or one another player's game sends).
  let mon = null; // { model, pos (hub-local), shown (world), yaw, target, pause, sendT, lastMsg, mine }

  function removeMonster(send = true) {
    if (!mon) return;
    mon.model.removeFrom(scene);
    if (mon.mine && send) opts.send?.({ t: 'hf', k: 'dm', off: 1 });
    mon = null;
    state.monster = false;
  }
  function spawnMonster(at) {
    removeMonster(false);
    mon = { model: opts.makeMonster(), pos: at.clone(), shown: new THREE.Vector3(O.x + at.x, O.y, O.z + at.z), yaw: 0, target: null, pause: 1.5, sendT: 0, lastMsg: 0, mine: true, moving: false };
    mon.model.addTo(scene);
    sound.growl();
    state.monster = true;
  }

  return {
    menu, state,
    get monster() { return mon; },
    removeMonster, spawnMonster,

    // s: { dt, t, isDev, inHub, left, right (world hand pos | null), head (world), myId,
    //      players: [{ id, head (world) }] (everyone in the hub, you included) }
    // Returns { toggled: 'fly' | 'monster' | null }.
    update(s) {
      const out = { toggled: null };
      state.cool = Math.max(0, state.cool - s.dt);
      if (!s.inHub && mon) removeMonster();
      // The wrist menu.
      const show = s.isDev && s.left && s.head && s.left.distanceTo(s.head) < 0.65 && s.left.y > s.head.y - 0.45;
      menu.visible = !!show;
      if (show) {
        menu.position.copy(s.left).add(_a.set(0, 0.13, 0));
        menu.lookAt(s.head);
        const key = `${state.fly}|${state.monster}|${s.party}|${s.inHub}`;
        if (key !== state.drawn) { state.drawn = key; menu.draw(state.fly, state.monster, !!s.party, s.inHub); }
        if (s.right) {
          menu.updateMatrixWorld();
          const dL = s.right.distanceTo(_a.copy(btnL).applyMatrix4(menu.matrixWorld));
          const dR = s.right.distanceTo(_b.copy(btnR).applyMatrix4(menu.matrixWorld));
          const dP = s.right.distanceTo(_c.copy(btnP).applyMatrix4(menu.matrixWorld));
          if (Math.min(dL, dR, dP) > 0.07) state.armed = true;
          if (state.armed && state.cool <= 0) {
            if (dL < 0.05) { state.fly = !state.fly; out.toggled = 'fly'; }
            else if (dR < 0.05 && s.inHub) {
              if (state.monster) removeMonster();
              else {
                // Appear a few metres in front of you (inside the hub).
                const l = new THREE.Vector3(s.head.x - O.x, 0, s.head.z - O.z);
                const f = new THREE.Vector3(s.head.x - s.left.x, 0, s.head.z - s.left.z).normalize().multiplyScalar(-4);
                const at = l.clone().add(f);
                spawnMonster(inAreas(at.x, at.z) ? at : l);
              }
              out.toggled = 'monster';
            }
            else if (dP < 0.05 && s.inHub) out.toggled = 'party';
            if (out.toggled) { state.cool = 0.6; state.armed = false; state.drawn = ''; sound.beep(out.toggled === 'fly' ? 880 : out.toggled === 'party' ? 660 : 440, 0.1, 0.1, 'triangle'); }
          }
        }
      }
      // Our monster's brain: chase the closest player.
      if (mon?.mine) {
        mon.pause = Math.max(0, mon.pause - s.dt);
        let best = null, bd = 1e9;
        for (const p of s.players) {
          const lx = p.head.x - O.x, lz = p.head.z - O.z;
          if (!inAreas(lx, lz)) continue;
          const d = Math.hypot(lx - mon.pos.x, lz - mon.pos.z);
          if (d < bd) { bd = d; best = { id: p.id, x: lx, z: lz, y: p.head.y - O.y }; }
        }
        mon.moving = false;
        if (best && mon.pause <= 0) {
          if (bd < CATCH_DIST && best.y < 3.2) { mon.pause = 2.5; sound.growl(); }
          else {
            const next = chaseStep(mon.pos, new THREE.Vector3(best.x, 0, best.z), s.dt);
            if (next.distanceToSquared(mon.pos) > 1e-8) mon.yaw = Math.atan2(next.x - mon.pos.x, next.z - mon.pos.z);
            mon.moving = next.distanceTo(mon.pos) > 1e-4;
            mon.pos.copy(next);
          }
        }
        mon.sendT -= s.dt;
        if (mon.sendT <= 0) { mon.sendT = 0.1; opts.send?.({ t: 'hf', k: 'dm', p: [+mon.pos.x.toFixed(2), +mon.pos.z.toFixed(2)], y: +mon.yaw.toFixed(2), m: mon.moving ? 1 : 0 }); }
      } else if (mon && s.t - mon.lastMsg > 3) removeMonster(false); // the maker's monster stopped coming
      // Draw it (smoothed) and see if it got you.
      let caught = false;
      if (mon) {
        const target = _a.set(O.x + mon.pos.x, O.y, O.z + mon.pos.z);
        mon.shown.lerp(target, 1 - Math.exp(-s.dt * 12));
        const fwd = _b.set(Math.sin(mon.yaw), 0, Math.cos(mon.yaw));
        mon.model.update(s.dt, mon.shown, fwd, mon.moving);
        if (s.head && Math.hypot(s.head.x - mon.shown.x, s.head.z - mon.shown.z) < CATCH_DIST && s.head.y - O.y < 3.2) caught = true;
      }
      out.caught = caught;
      return out;
    },

    // Another player's game sent where its monster is.
    onMessage(m, t) {
      if (m.off) { if (mon && !mon.mine) removeMonster(false); return; }
      if (!Array.isArray(m.p)) return;
      if (mon?.mine) return; // ours wins
      if (!mon) {
        mon = { model: opts.makeMonster(), pos: new THREE.Vector3(m.p[0], 0, m.p[1]), shown: new THREE.Vector3(O.x + m.p[0], O.y, O.z + m.p[1]), yaw: 0, mine: false, lastMsg: t, moving: false };
        mon.model.addTo(scene);
        sound.growl();
      }
      mon.pos.set(+m.p[0] || 0, 0, +m.p[1] || 0); mon.yaw = +m.y || 0; mon.moving = !!m.m; mon.lastMsg = t;
    },
  };
}
