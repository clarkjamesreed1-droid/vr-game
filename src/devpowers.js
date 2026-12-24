// HUSH: developer powers (build 55). Only for the game's maker (see dev.js).
// Raise your LEFT hand in front of your face: a small gold menu shows above
// your wrist. Poke its buttons with your RIGHT hand:
//  - FLY: no gravity. Hold a GRIP button and you fly the way that hand
//    points (both grips: faster). Let go and you hover. Walls still stop you.
//  - PARTY (build 56; anywhere since build 58): disco lights, mirror ball,
//    music, confetti and balloons around you, for everyone in the same place
//    (party.js).
//  - MONSTER (anywhere since build 58): a monster appears in front of you and
//    chases whoever is closest. If it catches you it throws you across the
//    room (nobody dies). Everyone in the same place sees it (the maker's game
//    runs it and sends where it is). Poke again to make it go away.
//  - CONE (build 63): put the gold CREATOR cone on your head / take it off.
//    Remembered on the headset. Everyone sees it (accessories.js).
import * as THREE from '../lib/three/three.module.js';
import { HALL, GROW } from './hall.js';

export const FLY_SPEED = 7;
export const MONSTER_SPEED = 3.2;
export const CATCH_DIST = 1.0;

// Hub-local walkable areas for the monster: the hall, the warehouse, and the
// doorway between them.
const AREAS = [
  { x0: HALL.x0 + 0.6, x1: HALL.x1 - 0.4, z0: HALL.z0 + 0.6, z1: HALL.z1 - 0.6 },
  { x0: HALL.x1 - 0.6, x1: HALL.x1 + 1.2, z0: -10.2, z1: -7.8 },
  { x0: 16.9 + GROW.x, x1: 49.4 + GROW.x, z0: -35.4, z1: -3.1 },
];
const DOOR = new THREE.Vector3(HALL.x1 + 0.3, 0, -9);
export const inAreas = (x, z) => AREAS.some((a) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1);
const areaOf = (x, z) => (x > HALL.x1 + 0.2 ? 'wh' : 'hall');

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

// Anywhere else: is a monster standing at (x, y, z) clear of the walls?
export function clearAt(x, y, z, boxes, r = 0.35) {
  for (const c of boxes) {
    if (c.max.y <= y + 0.45 || c.min.y >= y + 1.6) continue;   // under its knees (floors, steps) or over its head
    if (x > c.min.x - r && x < c.max.x + r && z > c.min.z - r && z < c.max.z + r) return false;
  }
  return true;
}
// The ground under (x, z), up to a knee-high step above y.
export function groundAt(x, y, z, boxes) {
  let top = -Infinity;
  for (const c of boxes) if (x >= c.min.x && x <= c.max.x && z >= c.min.z && z <= c.max.z && c.max.y <= y + 0.45) top = Math.max(top, c.max.y);
  return top === -Infinity ? y : top;
}
// One step of the chasing monster anywhere (world coords): straight at you,
// sliding along walls. phase: walk through walls (when it has been stuck).
export function wanderStep(pos, target, dt, boxes, phase = false, speed = MONSTER_SPEED) {
  const d = new THREE.Vector3(target.x - pos.x, 0, target.z - pos.z);
  const len = d.length();
  if (len < 1e-3) return pos.clone();
  d.multiplyScalar(Math.min(len, speed * dt) / len);
  const tries = phase ? [[d.x, d.z]] : [[d.x, d.z], [d.x, 0], [0, d.z]];
  for (const [dx, dz] of tries) {
    if (Math.abs(dx) + Math.abs(dz) < 1e-6) continue;
    const x = pos.x + dx, z = pos.z + dz;
    if (!phase && !clearAt(x, pos.y, z, boxes)) continue;
    const y = groundAt(x, phase ? Math.max(pos.y, target.y) : pos.y, z, boxes);
    return new THREE.Vector3(x, y, z);
  }
  return pos.clone();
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
  c.width = 1024; c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  m.renderOrder = 20;
  m.draw = (fly, monster, party, cone) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 256);
    g.fillStyle = 'rgba(30,20,0,0.85)'; g.beginPath(); g.roundRect(4, 4, 1016, 248, 30); g.fill();
    g.strokeStyle = '#ffc830'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#ffc830'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('\u2605 DEVELOPER \u2605', 512, 38);
    const btn = (x, label, on) => {
      g.fillStyle = on ? '#30c050' : '#602020';
      g.beginPath(); g.roundRect(x - 110, 80, 220, 150, 24); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.fillText(label, x, 135);
      g.font = 'bold 30px sans-serif'; g.fillText(on ? 'ON' : 'OFF', x, 190);
    };
    btn(128, 'FLY', fly); btn(384, 'MONSTER', monster); btn(640, 'PARTY', party); btn(896, 'CONE', cone);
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
  const store = typeof localStorage !== 'undefined' ? localStorage : null;
  const state = { fly: false, monster: false, cone: store ? store.getItem('hush.cone') !== '0' : true, cool: 0, armed: true, drawn: '' };
  const btnL = new THREE.Vector3(-0.165, -0.01, 0), btnR = new THREE.Vector3(-0.055, -0.01, 0), btnP = new THREE.Vector3(0.055, -0.01, 0), btnC = new THREE.Vector3(0.165, -0.01, 0);
  const _c = new THREE.Vector3();
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  // The monster (ours, or one another player's game sends). pos is in world
  // coords; place is the game state it lives in ('hub', 'hotel', 'round' ...).
  let mon = null; // { model, pos, shown, yaw, pause, sendT, lastMsg, mine, moving, place, stuck, phase }

  function removeMonster(send = true) {
    if (!mon) return;
    mon.model.removeFrom(scene);
    if (mon.mine && send) opts.send?.({ t: 'dm', off: 1 });
    mon = null;
    state.monster = false;
  }
  function makeMon(at, place, mine) {
    const m = { model: opts.makeMonster(), pos: at.clone(), shown: at.clone(), yaw: 0, pause: mine ? 1.5 : 0, sendT: 0, lastMsg: 0, mine, moving: false, place, stuck: 0, phase: 0 };
    m.model.addTo(scene);
    sound.growl();
    return m;
  }
  // at: world point on the ground (hub-local x/z also accepted for old callers when place is 'hub' and at.y is 0)
  function spawnMonster(at, place = 'hub') {
    removeMonster(false);
    const w = place === 'hub' && Math.abs(at.x) < 60 && Math.abs(at.z) < 60 ? new THREE.Vector3(O.x + at.x, O.y, O.z + at.z) : at.clone();
    mon = makeMon(w, place, true);
    state.monster = true;
  }

  return {
    menu, state,
    get monster() { return mon; },
    removeMonster, spawnMonster,

    // s: { dt, t, isDev, place (game state), boxes (colliders here), left, right (world hand pos | null), head (world),
    //      players: [{ id, head (world) }] (everyone in the same place, you included) }
    // Returns { toggled: 'fly' | 'monster' | 'party' | 'cone' | null, caught }.
    update(s) {
      const out = { toggled: null };
      const place = s.place ?? (s.inHub ? 'hub' : 'other');
      const boxes = s.boxes || [];
      state.cool = Math.max(0, state.cool - s.dt);
      if (mon && mon.place !== place) removeMonster();
      // The wrist menu.
      const k = s.scale || 1;   // bigger body (monster): longer reach
      const show = s.isDev && s.left && s.head && s.left.distanceTo(s.head) < 0.65 * k && s.left.y > s.head.y - 0.45 * k;
      menu.visible = !!show;
      if (show) {
        // above the wrist display (timers etc. sit right on the wrist)
        menu.position.copy(s.left).add(_a.set(0, 0.24, 0));
        menu.lookAt(s.head);
        const key = `${state.fly}|${state.monster}|${s.party}|${state.cone}`;
        if (key !== state.drawn) { state.drawn = key; menu.draw(state.fly, state.monster, !!s.party, state.cone); }
        if (s.right) {
          menu.updateMatrixWorld();
          const dL = s.right.distanceTo(_a.copy(btnL).applyMatrix4(menu.matrixWorld));
          const dR = s.right.distanceTo(_b.copy(btnR).applyMatrix4(menu.matrixWorld));
          const dP = s.right.distanceTo(_c.copy(btnP).applyMatrix4(menu.matrixWorld));
          const dC = s.right.distanceTo(_c.copy(btnC).applyMatrix4(menu.matrixWorld));
          if (Math.min(dL, dR, dP, dC) > 0.07) state.armed = true;
          if (state.armed && state.cool <= 0) {
            if (dL < 0.05) { state.fly = !state.fly; out.toggled = 'fly'; }
            else if (dR < 0.05) {
              if (state.monster) removeMonster();
              else {
                // Appear a few metres in front of you (if there's room; else right here).
                const f = new THREE.Vector3(s.head.x - s.left.x, 0, s.head.z - s.left.z).normalize().multiplyScalar(-4);
                const feet = new THREE.Vector3(s.head.x, groundAt(s.head.x, s.head.y - 0.4, s.head.z, boxes), s.head.z);
                let at = feet.clone().add(f);
                if (place === 'hub') { if (!inAreas(at.x - O.x, at.z - O.z)) at = feet; }
                else if (!clearAt(at.x, feet.y, at.z, boxes)) at = feet;
                at.y = groundAt(at.x, feet.y, at.z, boxes);
                removeMonster(false);
                mon = makeMon(at, place, true);
                state.monster = true;
              }
              out.toggled = 'monster';
            }
            else if (dP < 0.05) out.toggled = 'party';
            else if (dC < 0.05) { state.cone = !state.cone; store?.setItem('hush.cone', state.cone ? '1' : '0'); out.toggled = 'cone'; }
            if (out.toggled) { state.cool = 0.6; state.armed = false; state.drawn = ''; sound.beep(out.toggled === 'fly' ? 880 : out.toggled === 'party' ? 660 : out.toggled === 'cone' ? 990 : 440, 0.1, 0.1, 'triangle'); }
          }
        }
      }
      // Our monster's brain: chase the closest player.
      if (mon?.mine) {
        mon.pause = Math.max(0, mon.pause - s.dt);
        let best = null, bd = 1e9;
        for (const p of s.players) {
          if (place === 'hub' && !inAreas(p.head.x - O.x, p.head.z - O.z)) continue;
          const d = Math.hypot(p.head.x - mon.pos.x, p.head.z - mon.pos.z);
          if (d < bd) { bd = d; best = p.head; }
        }
        mon.moving = false;
        if (best && mon.pause <= 0) {
          if (bd < CATCH_DIST && best.y - mon.pos.y < 3.2) { mon.pause = 2.5; sound.growl(); }
          else {
            let next;
            if (place === 'hub') {
              const l = chaseStep(new THREE.Vector3(mon.pos.x - O.x, 0, mon.pos.z - O.z), new THREE.Vector3(best.x - O.x, 0, best.z - O.z), s.dt);
              next = new THREE.Vector3(O.x + l.x, O.y, O.z + l.z);
            } else {
              const tgt = new THREE.Vector3(best.x, best.y - 0.8, best.z);
              next = wanderStep(mon.pos, tgt, s.dt, boxes, mon.phase > 0);
              // Stuck behind a wall for a while: it walks through walls for a moment.
              const moved = Math.hypot(next.x - mon.pos.x, next.z - mon.pos.z);
              mon.phase = Math.max(0, mon.phase - s.dt);
              if (moved < MONSTER_SPEED * s.dt * 0.3) { mon.stuck += s.dt; if (mon.stuck > 1.5) { mon.phase = 1.2; mon.stuck = 0; } } else mon.stuck = 0;
            }
            if (next.distanceToSquared(mon.pos) > 1e-8) mon.yaw = Math.atan2(next.x - mon.pos.x, next.z - mon.pos.z);
            mon.moving = Math.hypot(next.x - mon.pos.x, next.z - mon.pos.z) > 1e-4;
            mon.pos.copy(next);
          }
        }
        mon.sendT -= s.dt;
        if (mon.sendT <= 0) { mon.sendT = 0.1; opts.send?.({ t: 'dm', pl: place, p: [+mon.pos.x.toFixed(2), +mon.pos.y.toFixed(2), +mon.pos.z.toFixed(2)], y: +mon.yaw.toFixed(2), m: mon.moving ? 1 : 0 }); }
      } else if (mon && s.t - mon.lastMsg > 3) removeMonster(false); // the maker's monster stopped coming
      // Draw it (smoothed) and see if it got you.
      let caught = false;
      if (mon) {
        mon.shown.lerp(mon.pos, 1 - Math.exp(-s.dt * 12));
        const fwd = _b.set(Math.sin(mon.yaw), 0, Math.cos(mon.yaw));
        mon.model.update(s.dt, mon.shown, fwd, mon.moving ? MONSTER_SPEED : 0);
        if (s.head && Math.hypot(s.head.x - mon.shown.x, s.head.z - mon.shown.z) < CATCH_DIST && s.head.y - mon.shown.y < 3.2 && s.head.y - mon.shown.y > -1) caught = true;
      }
      out.caught = caught;
      return out;
    },

    // Another player's game sent where its monster is ({ t:'dm', pl, p:[x,y,z], y, m } or { off }).
    onMessage(m, t, place) {
      if (m.off) { if (mon && !mon.mine) removeMonster(false); return; }
      if (!Array.isArray(m.p) || m.p.length < 3 || m.pl !== place) return;
      if (mon?.mine) return; // ours wins
      const at = new THREE.Vector3(+m.p[0] || 0, +m.p[1] || 0, +m.p[2] || 0);
      if (!mon) mon = makeMon(at, place, false);
      mon.pos.copy(at); mon.yaw = +m.y || 0; mon.moving = !!m.m; mon.lastMsg = t;
    },
  };
}
