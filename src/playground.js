// HUSH: THE PLAY WAREHOUSE (build 55), through the door in the hall's right
// wall (under the catwalk). Three games, each with a best score kept on the
// headset (and sent to the online board once it is set up, see scores.js):
//  - HEAD HOOPS: grab a torn-off monkey head from the bin (trigger) and throw
//    it through the hoop. Baskets in a row count; every 5 in a row pays 2 coins.
//  - TARGET RANGE: grab the shotgun off the counter (trigger), press the red
//    START button, and shoot the sliding targets for 45 seconds. Far targets
//    are worth more. Pump it after every shot (squeeze GRIP and let go).
//  - OBSTACLE RACE: step on the green START platform and go: jump the blocks
//    over the lava, ride the moving floor, cross the bridge under two swinging
//    blades, climb the wall to the gold FINISH. Touch the lava or get hit by a
//    blade and you go back to the last checkpoint (the clock keeps running).
// Everything is in the hub's frame (hub-local metres); the walls go into the
// hub's collider list.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { makeShotgunModel } from './survival/shotgun.js';
import { GAMES, localBest, saveBest } from './scores.js';

import { PLAY_DOOR_Z } from './hub.js';
export const WH = { x0: 16.4, x1: 50, z0: -36, z1: -2.6, h: 10 }; // (the monster room's side wall is just past z -2.4)
const T = 0.3;
// Head hoops.
export const HOOP = { x: 23.5, y: 2.6, z: -3.35, r: 0.38 };  // (lower than a real hoop: you're a small monkey)
const BIN = { x0: 22.9, x1: 24.1, z0: -7.6, z1: -6.6, h: 0.55 };
export const HOOP_COINS = 2;                          // every 5 in a row
const HEAD_R = 0.18;
// Target range.
const COUNTER = { x0: 17, x1: 25.5, z0: -13.6, z1: -13.2, top: 0.6 };
export const GUN_HOME = new THREE.Vector3(21.2, COUNTER.top + 0.06, -13.4);
export const RANGE_BUTTON = new THREE.Vector3(19, COUNTER.top + 0.08, -13.4);
export const RANGE_TIME = 45;
export const RANGE_STAND = { x0: 16.4, x1: 25.8, z0: -14, z1: -10.2 };
const TARGETS = [
  { z: -18, y: 1.2, r: 0.42, speed: 0.6 }, { z: -21, y: 2.1, r: 0.42, speed: 0.9 },
  { z: -24, y: 1.4, r: 0.45, speed: 1.2 }, { z: -27, y: 2.3, r: 0.48, speed: 0.8 },
  { z: -30, y: 1.6, r: 0.5, speed: 1.5 }, { z: -33, y: 2.6, r: 0.55, speed: 1.1 },
];
export const targetPoints = (z) => 1 + Math.floor((COUNTER.z0 - z) / 5);
// Obstacle race (tops of the platforms; the floor under them is lava).
export const LAVA = { x0: 27, x1: 49.8, z0: -35.8, z1: -2.8 };
export const RACE = {
  start: { x0: 27, x1: 31, z0: -7, z1: -3, top: 1.0 },
  finish: { x0: 27, x1: 31, z0: -31, z1: -27, top: 3.2 },
  mover: { x0: 42.5, x1: 44.5, len: 2, zA: -8, zB: -13, top: 1.0, period: 8 },
  blades: [{ x: 38.5, period: 2.6, phase: 0 }, { x: 34.5, period: 3.1, phase: 1.7 }],
  bladePivotY: 5.4, bladeIn: 2.5, bladeOut: 4.4,
  checkpoints: [
    { x0: 27, x1: 31, z0: -7, z1: -3, top: 1.0 },      // start
    { x0: 41, x1: 46, z0: -7, z1: -3, top: 1.0 },
    { x0: 41, x1: 46, z0: -17, z1: -14, top: 1.0 },
    { x0: 27, x1: 31, z0: -19, z1: -13, top: 1.0 },
  ],
};
export const RACE_COINS = 3, RACE_BEST_COINS = 5;
const inBox = (b, x, z, m = 0) => x >= b.x0 - m && x <= b.x1 + m && z >= b.z0 - m && z <= b.z1 + m;

// Moving floor: centre z at time t (back and forth with a pause at each end).
export function moverZ(t) {
  const { zA, zB, period } = RACE.mover;
  const u = (t % period) / period;                    // 0..1
  const k = u < 0.15 ? 0 : u < 0.5 ? (u - 0.15) / 0.35 : u < 0.65 ? 1 : 1 - (u - 0.65) / 0.35;
  const s = k * k * (3 - 2 * k);                       // smooth start and stop
  return zA + (zB - zA) * s;
}
// Swinging blade angle (radians; 0 = hanging straight down).
export const bladeAngle = (b, t) => 1.05 * Math.sin((t / b.period) * Math.PI * 2 + b.phase);
// Is a point (hub-local) hit by a blade?
export function bladeHits(b, t, p) {
  if (Math.abs(p.x - b.x) > 0.75) return false;
  const a = bladeAngle(b, t);
  const dy = -Math.cos(a), dz = Math.sin(a);
  const py = p.y - RACE.bladePivotY, pz = p.z - -15.5;
  const along = Math.max(RACE.bladeIn, Math.min(RACE.bladeOut, py * dy + pz * dz));
  return Math.hypot(py - dy * along, pz - dz * along) < 0.4;
}

function signCanvas(w, h, px = 512) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.draw = (lines, fg = '#f2e6b0', bg = '#141414', border = '#9a8020') => {
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(5, 5, c.width - 10, c.height - 10);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length, step = (c.height - 30) / n;
    lines.forEach((t, i) => {
      let s = Math.min(step * (i ? 0.62 : 0.8), 80);
      do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (g.measureText(t).width > c.width - 40 && s > 10);
      g.fillText(t, c.width / 2, 15 + step * (i + 0.5));
    });
    tex.needsUpdate = true;
  };
  return m;
}

// opts: { scene, sound, pulse(i, s, ms), makeHead(i) -> Object3D, earn(n, why),
//         announce(lines, secs, color), teleport(worldPos), name() }
export function buildPlayground(group, O, colliders, opts) {
  const { scene, sound, pulse = () => {}, earn = () => {}, announce = () => {}, teleport = () => {} } = opts;
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const L = (p) => new THREE.Vector3(p.x - O.x, p.y - O.y, p.z - O.z);
  const own = [];   // our colliders (the heads bounce off these)
  const pending = new Map();
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const solid = (x0, y0, z0, x1, y1, z1) => { const c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; colliders.push(c); own.push(c); return c; };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    if (mat) place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  const Lm = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const floorMat = Lm(0x4a4a4c), wallMat = Lm(0x3a4048), steel = Lm(0x3a3c3d), yellow = Lm(0x9a8020);
  const wood = Lm(0x6a4a28), red = Lm(0xa01818), white = Lm(0xe8e4dc), green = Lm(0x20a040), gold = Lm(0xd0a020);
  const plat = Lm(0x50565c), stripe = Lm(0xc8a020);
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff4a10 });

  // ---- Shell ----------------------------------------------------------------------
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, h: H } = WH;
  box(X0, -1, Z0, LAVA.x0, 0, Z1, floorMat);
  box(LAVA.x0, -1, Z0, X1, -0.02, Z1, null);                                   // under the lava
  place(new THREE.BoxGeometry(LAVA.x1 - LAVA.x0, 0.04, LAVA.z1 - LAVA.z0), lavaMat, (LAVA.x0 + LAVA.x1) / 2, 0.0, (LAVA.z0 + LAVA.z1) / 2);
  box(LAVA.x0, -1, Z0, X1, 0, LAVA.z0, floorMat);
  const open = !!opts.open;
  if (open) wallMat.color.setHex(0x151515);   // build 164: the lobby's black   // build 163: OPEN (right in the lobby): no roof or walls, just a low wall behind the hoop
  if (!open) { box(X0, H, Z0, X1, H + 0.3, Z1, steel); box(X1, 0, Z0, X1 + T, H, Z1, wallMat); }
  box(X0, 0, Z1, X1, open ? 4 : H, Z1 + T, wallMat);
  // back wall, with a narrow doorway to the MONKEY CANNON hall (cannon.js) at the end of the walkway beside the range
  if (!open) {
  box(X0, 0, Z0 - T, 25.8, H, Z0, wallMat);
  box(27.0, 0, Z0 - T, X1, H, Z0, wallMat);
  box(25.8, 3, Z0 - T, 27.0, H, Z0, wallMat);
  box(16.0, 0, Z0, X0, H, -14, wallMat);                                       // west wall past the hall
  box(16.0, 9, -14, X0, H, Z1, wallMat);                                       // above the hall's wall
  }
  // Lamps along the ceiling (glowing strips) + two lights.
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2d0 });
  if (!open) for (const x of [21, 30, 39, 47]) for (const z of [-8, -20, -31]) place(new THREE.BoxGeometry(1.6, 0.08, 0.3), lampMat, x, H - 0.1, z);
  for (const [x, z] of [[22, -12], [38, -18]]) { const l = new THREE.PointLight(0xfff0d8, 3.2, 30, 1.2); l.position.set(x, H - 1.5, z); group.add(l); }
  const lavaLight = new THREE.PointLight(0xff5010, 2.2, 16, 1.5);
  lavaLight.position.set(38, 1.2, -18); group.add(lavaLight);
  // Big sign over the door inside.
  const title = signCanvas(4.4, 0.9);
  title.position.set(X0 + 0.05, 3.7, PLAY_DOOR_Z); title.rotation.y = Math.PI / 2; group.add(title);
  title.draw(['PLAY WAREHOUSE']);

  // ---- Head hoops --------------------------------------------------------------------
  box(HOOP.x - 0.9, HOOP.y - 0.3, Z1 - 0.35, HOOP.x + 0.9, HOOP.y + 0.9, Z1 - 0.25, white); // backboard
  box(HOOP.x - 0.3, HOOP.y, Z1 - 0.36, HOOP.x + 0.3, HOOP.y + 0.45, Z1 - 0.35, null);
  place(new THREE.BoxGeometry(0.6, 0.04, 0.01), red, HOOP.x, HOOP.y + 0.02, Z1 - 0.362);
  place(new THREE.BoxGeometry(0.6, 0.04, 0.01), red, HOOP.x, HOOP.y + 0.43, Z1 - 0.362);
  for (const s of [-1, 1]) place(new THREE.BoxGeometry(0.04, 0.45, 0.01), red, HOOP.x + s * 0.3, HOOP.y + 0.225, Z1 - 0.362);
  place(new THREE.TorusGeometry(HOOP.r, 0.02, 8, 28), new THREE.MeshLambertMaterial({ color: 0xff6010 }), HOOP.x, HOOP.y, HOOP.z, Math.PI / 2);
  place(new THREE.BoxGeometry(0.06, 0.05, 0.45), steel, HOOP.x, HOOP.y, Z1 - 0.48);
  // Net: lines from the rim down to a smaller ring.
  const netPts = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, b = a + Math.PI / 12;
    netPts.push(HOOP.x + Math.cos(a) * HOOP.r, HOOP.y, HOOP.z + Math.sin(a) * HOOP.r, HOOP.x + Math.cos(b) * HOOP.r * 0.6, HOOP.y - 0.42, HOOP.z + Math.sin(b) * HOOP.r * 0.6);
    netPts.push(HOOP.x + Math.cos(a) * HOOP.r, HOOP.y, HOOP.z + Math.sin(a) * HOOP.r, HOOP.x + Math.cos(a - Math.PI / 12) * HOOP.r * 0.6, HOOP.y - 0.42, HOOP.z + Math.sin(a - Math.PI / 12) * HOOP.r * 0.6);
  }
  const netGeo = new THREE.BufferGeometry(); netGeo.setAttribute('position', new THREE.Float32BufferAttribute(netPts, 3));
  group.add(new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({ color: 0xf0f0f0 })));
  // The bin of heads and a throw line.
  box(BIN.x0, 0, BIN.z0, BIN.x1, 0.05, BIN.z1, wood);
  box(BIN.x0, 0, BIN.z0, BIN.x0 + 0.05, BIN.h, BIN.z1, wood);
  box(BIN.x1 - 0.05, 0, BIN.z0, BIN.x1, BIN.h, BIN.z1, wood);
  box(BIN.x0, 0, BIN.z0, BIN.x1, BIN.h, BIN.z0 + 0.05, wood);
  box(BIN.x0, 0, BIN.z1 - 0.05, BIN.x1, BIN.h, BIN.z1, wood);
  place(new THREE.BoxGeometry(3, 0.012, 0.08), stripe, HOOP.x, 0.006, -6.2);
  const hoopSign = signCanvas(2.0, 0.8);
  hoopSign.position.set(HOOP.x, HOOP.y + 1.55, Z1 - 0.26); hoopSign.rotation.y = Math.PI; group.add(hoopSign);

  const heads = [];
  for (let i = 0; i < 4; i++) {
    const obj = opts.makeHead ? opts.makeHead(i) : new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 16, 12), Lm(0x222222));
    if (obj.parent !== scene) scene.add(obj);
    obj.rotation.set(0, Math.PI, 0);
    const home = W(BIN.x0 + 0.33 + (i % 2) * 0.54, 0.05 + HEAD_R, BIN.z0 + 0.3 + Math.floor(i / 2) * 0.42);
    heads.push({ obj, home, pos: home.clone(), vel: new THREE.Vector3(), held: -1, shot: false, rest: 0, spin: new THREE.Vector3() });
  }
  const hoops = { streak: 0, best: localBest('hoops') || 0 };
  const drawHoops = (msg) => hoopSign.draw(msg || ['HEAD HOOPS', `In a row: ${hoops.streak}   Best: ${hoops.best}`, 'Grab a head from the bin (trigger), throw it in!']);
  drawHoops();

  // ---- Target range --------------------------------------------------------------------
  box(COUNTER.x0, 0, COUNTER.z0, COUNTER.x1, COUNTER.top, COUNTER.z1, wood);
  box(25.5, 0, Z0, 25.8, 3, COUNTER.z1, wallMat);                                 // range | race
  for (const t of TARGETS) {                                                      // rails
    place(new THREE.BoxGeometry(7.2, 0.06, 0.06), steel, 21.25, t.y + t.r + 0.25, t.z);
  }
  place(new THREE.BoxGeometry(0.5, 0.06, 0.5), red, RANGE_BUTTON.x, COUNTER.top + 0.03, RANGE_BUTTON.z);
  const btnCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.07, 16), new THREE.MeshLambertMaterial({ color: 0xff2020, emissive: 0x400000 }));
  btnCap.position.set(RANGE_BUTTON.x, COUNTER.top + 0.09, RANGE_BUTTON.z); group.add(btnCap);
  const rangeSign2 = signCanvas(3.2, 1.0);                                        // facing the shooters
  rangeSign2.position.set(21.25, 3.4, COUNTER.z0 - 0.06); group.add(rangeSign2);
  const tgMat = [new THREE.MeshLambertMaterial({ color: 0xe02020 }), new THREE.MeshLambertMaterial({ color: 0xf4f0e8 })];
  const targets = TARGETS.map((d, i) => {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const ring = new THREE.Mesh(new THREE.CircleGeometry(d.r * (1 - k * 0.24), 24), tgMat[k % 2]);
      ring.position.z = 0.005 * k; g.add(ring);
    }
    const back = new THREE.Mesh(new THREE.CircleGeometry(d.r, 24), steel); back.rotation.y = Math.PI; g.add(back);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.25, 0.04), steel); pole.position.y = d.r + 0.12; g.add(pole);
    group.add(g);
    return { ...d, g, x: 21.25, phase: i * 1.3, down: 0 };
  });
  const gun = { model: makeShotgunModel(), hand: -1, state: 'ready', lastTrig: false, lastGrip: false, flash: 0, kick: 0, pumpT: 0 };
  scene.add(gun.model);
  const range = { on: false, time: 0, score: 0, best: localBest('range') || 0, btnCool: 0 };
  const drawRange = (msg, fg) => rangeSign2.draw(msg || (range.on ? [`${range.score} PTS`, `${Math.ceil(range.time)} s left`] : ['TARGET RANGE', `Best: ${range.best} pts`, 'Grab the gun (trigger), press START. GRIP = pump']), fg);
  drawRange();

  // ---- Obstacle race --------------------------------------------------------------------
  const top = (x0, z0, x1, z1, y, mat = plat) => { box(x0, y - 0.3, z0, x1, y, z1, mat); box(x0, 0, z0, x1, y - 0.3, z1, null); place(new THREE.BoxGeometry(x1 - x0 - 0.1, y - 0.3, z1 - z0 - 0.1), steel, (x0 + x1) / 2, (y - 0.3) / 2, (z0 + z1) / 2); };
  const S = RACE.start;
  top(S.x0, S.z0, S.x1, S.z1, S.top);
  place(new THREE.BoxGeometry(1.4, 0.01, S.z1 - S.z0 - 0.2), green, S.x1 - 0.8, S.top + 0.006, (S.z0 + S.z1) / 2);
  box(25.8, 0, S.z0, S.x0, 0.5, S.z1, plat);                                     // step up
  top(32.3, -6, 33.8, -4, 1.0);
  top(35.2, -6, 36.7, -4, 1.5);
  top(38.1, -6, 39.6, -4, 1.0);
  top(41, -7, 46, -3, 1.0);
  const M = RACE.mover;
  const moverMesh = new THREE.Mesh(new THREE.BoxGeometry(M.x1 - M.x0, 0.3, M.len), Lm(0x2a70c0));
  group.add(moverMesh);
  const moverCol = solid(M.x0, M.top - 0.3, M.zA - M.len / 2, M.x1, M.top, M.zA + M.len / 2);
  top(41, -17, 46, -14, 1.0);
  top(31, -16, 41, -15, 1.0);
  top(27, -19, 31, -13, 1.0);
  top(27.5, -26, 30.5, -19, 1.0);
  box(27, 0, -27, 31, 3.2, -26, plat);                                           // climbing wall
  box(27.5, 1.55, -26, 30.5, 1.7, -25.65, stripe);                                // ledges
  box(27.5, 2.3, -26, 30.5, 2.45, -25.65, stripe);
  top(27, -31, 31, -27, 3.2);
  place(new THREE.BoxGeometry(3.8, 0.01, 1.8), gold, 29, 3.206, -30);
  [[31, 33, 2.4], [33, 35, 1.6], [35, 37, 0.8]].forEach(([a, b, y]) => box(a, 0, -31, b, y, -28.5, plat)); // way down
  // Checkpoint flags.
  for (const c of RACE.checkpoints.slice(1)) {
    place(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), steel, c.x0 + 0.3, c.top + 0.8, c.z1 - 0.3);
    place(new THREE.BoxGeometry(0.02, 0.35, 0.55), new THREE.MeshLambertMaterial({ color: 0x20c0ff }), c.x0 + 0.3, c.top + 1.4, c.z1 - 0.6);
  }
  // Blades.
  const bladeMat = new THREE.MeshPhongMaterial({ color: 0xb8bcc0, specular: 0xffffff, shininess: 90 });
  const blades = RACE.blades.map((b) => {
    const pivot = new THREE.Group();
    pivot.position.set(b.x, RACE.bladePivotY, -15.5);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, RACE.bladeIn, 0.08), steel); arm.position.y = -RACE.bladeIn / 2;
    const len = RACE.bladeOut - RACE.bladeIn;
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 24, 1, false, Math.PI / 2, Math.PI), bladeMat);
    blade.rotation.z = Math.PI / 2; blade.position.y = -RACE.bladeIn - len / 2; blade.scale.set(1, 1, len / 1.5);
    const bloodM = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.5), new THREE.MeshLambertMaterial({ color: 0x700808 }));
    bloodM.position.y = -RACE.bladeOut + 0.3;
    pivot.add(arm, blade, bloodM);
    group.add(pivot);
    place(new THREE.BoxGeometry(1.6, 0.2, 0.2), steel, b.x, RACE.bladePivotY + 0.1, -15.5);
    return { ...b, pivot };
  });
  const raceSign = signCanvas(3.4, 1.1);
  raceSign.position.set(S.x0 - 0.05, 2.9, -5); raceSign.rotation.y = -Math.PI / 2; group.add(raceSign);
  const race = { state: 'idle', time: 0, cp: 0, best: localBest('race'), hits: 0 };
  const drawRace = (msg, fg) => raceSign.draw(msg || (race.state === 'run' ? [`${race.time.toFixed(1)} s`, `Checkpoint ${race.cp + 1} of 4`] : ['OBSTACLE RACE', race.best ? `Best: ${race.best.toFixed(1)} s` : 'No best time yet', 'Stand on the green START, then go!']), fg);
  drawRace();

  // High-score board (on the wall left of the door as you come in).
  const boardC = document.createElement('canvas'); boardC.width = 1024; boardC.height = 640;
  const boardTex = new THREE.CanvasTexture(boardC); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.5), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(X0 + 0.06, 2.6, -13.2); board.rotation.y = Math.PI / 2; group.add(board);
  // tops: { race: [{ name, score }], ... } from the online board, or null (offline).
  function drawBoard(tops = null) {
    const g = boardC.getContext('2d');
    g.fillStyle = '#0e1620'; g.fillRect(0, 0, 1024, 640);
    g.strokeStyle = '#ffe070'; g.lineWidth = 12; g.strokeRect(6, 6, 1012, 628);
    g.fillStyle = '#ffe070'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 60px sans-serif'; g.fillText(tops ? 'HIGH SCORES (EVERYONE)' : 'YOUR BEST SCORES', 512, 60);
    const ids = Object.keys(GAMES), colW = 1024 / ids.length;
    Object.entries(GAMES).forEach(([id, G], k) => {
      const x = colW * (k + 0.5);
      g.fillStyle = '#9ad0ff'; g.font = `bold ${ids.length > 4 ? 25 : 30}px sans-serif`; g.fillText(G.label, x, 140, colW - 10);
      const rows = tops ? (tops[id] || []) : [{ name: 'YOU', score: localBest(id) }];
      if (!rows.length || rows[0].score == null) { g.fillStyle = '#778'; g.font = '30px sans-serif'; g.fillText('nobody yet', x, 210); }
      rows.slice(0, 5).forEach((r, i) => {
        if (r.score == null) return;
        g.fillStyle = i === 0 ? '#ffd040' : '#f0f0f0'; g.font = `bold ${i === 0 ? 30 : 27}px sans-serif`;
        g.fillText(`${i + 1}. ${r.name}`, x, 205 + i * 84, colW - 14);
        g.font = '28px sans-serif'; g.fillStyle = '#c8c8c8'; g.fillText(G.fmt(r.score), x, 240 + i * 84);
      });
    });
    if (!tops) { g.fillStyle = '#8890a0'; g.font = '28px sans-serif'; g.fillText('The online board for everyone is coming soon', 512, 610); }
    boardTex.needsUpdate = true;
  }
  drawBoard();

  // Merge everything static.
  for (const [mat, geos] of pending) group.add(new THREE.Mesh(mergeGeometries(geos), mat));

  // ---- Physics for the heads -----------------------------------------------------------
  const _t = new THREE.Vector3(), _d = new THREE.Vector3();
  const rimC = W(HOOP.x, HOOP.y, HOOP.z);
  function stepHead(b, dt) {
    const prevY = b.pos.y;
    b.vel.y -= 9.8 * dt;
    const steps = Math.max(1, Math.ceil(b.vel.length() * dt / 0.05));
    const sdt = dt / steps;
    let floorHit = false;
    for (let s = 0; s < steps; s++) {
      b.pos.addScaledVector(b.vel, sdt);
      for (const c of own) {
        if (b.pos.x < c.min.x - HEAD_R || b.pos.x > c.max.x + HEAD_R || b.pos.z < c.min.z - HEAD_R || b.pos.z > c.max.z + HEAD_R || b.pos.y < c.min.y - HEAD_R || b.pos.y > c.max.y + HEAD_R) continue;
        _t.set(Math.min(Math.max(b.pos.x, c.min.x), c.max.x), Math.min(Math.max(b.pos.y, c.min.y), c.max.y), Math.min(Math.max(b.pos.z, c.min.z), c.max.z));
        _d.copy(b.pos).sub(_t);
        const len = _d.length();
        if (len >= HEAD_R || len === 0) continue;
        _d.divideScalar(len);
        b.pos.addScaledVector(_d, HEAD_R - len);
        const into = b.vel.dot(_d);
        if (into < 0) {
          b.vel.addScaledVector(_d, -into * 1.45);
          if (-into > 1.5) sound.beep(110 + Math.random() * 30, 0.07, Math.min(0.12, -into * 0.025), 'sine'); // wet thud
          if (_d.y > 0.7) { b.vel.x *= 0.9; b.vel.z *= 0.9; floorHit = true; b.floorY = c.max.y; }
        }
      }
      // The rim (a ring): bounce off the closest point of it.
      _d.set(b.pos.x - rimC.x, 0, b.pos.z - rimC.z);
      const hd = _d.length();
      if (hd > 1e-4 && Math.abs(hd - HOOP.r) < HEAD_R + 0.03 && Math.abs(b.pos.y - rimC.y) < HEAD_R + 0.03) {
        _t.copy(rimC).addScaledVector(_d.divideScalar(hd), HOOP.r);
        _d.copy(b.pos).sub(_t);
        const len = _d.length();
        if (len < HEAD_R + 0.02 && len > 0) {
          _d.divideScalar(len);
          b.pos.addScaledVector(_d, HEAD_R + 0.02 - len);
          const into = b.vel.dot(_d);
          if (into < 0) { b.vel.addScaledVector(_d, -into * 1.5); sound.beep(300, 0.05, 0.08, 'triangle'); }
        }
      }
    }
    // Through the hoop (going down, inside the ring)?
    const r = Math.hypot(b.pos.x - rimC.x, b.pos.z - rimC.z);
    if (prevY > rimC.y && b.pos.y <= rimC.y && r < HOOP.r - 0.04 && b.vel.y < 0) basket(b);
    if (floorHit && b.shot) { b.shot = false; if (b.pos.y < 0.5) miss(); }
    if (b.pos.y < -3) { b.pos.copy(b.home); b.vel.set(0, 0, 0); }
  }
  function basket(b) {
    b.shot = false;
    hoops.streak++;
    sound.chime(); sound.beep(880, 0.12, 0.1, 'triangle');
    if (hoops.streak > hoops.best) { hoops.best = hoops.streak; saveBest('hoops', hoops.best); opts.onBest?.('hoops', hoops.best); }
    drawHoops(['SWISH!', `${hoops.streak} in a row   Best: ${hoops.best}`, hoops.streak % 5 === 0 ? `+${HOOP_COINS} coins!` : `${5 - (hoops.streak % 5)} more for coins`]);
    if (hoops.streak % 5 === 0) earn(HOOP_COINS, `${hoops.streak} head hoops in a row`);
    opts.onEvent?.('hoop');
  }
  function miss() {
    if (hoops.streak > 0) sound.beep(180, 0.2, 0.08, 'sawtooth');
    hoops.streak = 0;
    drawHoops();
  }

  // ---- Interaction ----------------------------------------------------------------------
  const prev = [null, null], hv = [new THREE.Vector3(), new THREE.Vector3()], lastTrig = [false, false];
  const gunHome = W(GUN_HOME.x, GUN_HOME.y, GUN_HOME.z);
  const btnW = W(RANGE_BUTTON.x, RANGE_BUTTON.y, RANGE_BUTTON.z);
  let raceFlash = 0;
  const _q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, Math.PI / 2));
  function gunToRack() {
    gun.hand = -1; gun.state = 'ready';
    gun.model.position.copy(gunHome); gun.model.quaternion.copy(_q);
  }
  gunToRack();

  function startRange() {
    range.on = true; range.time = RANGE_TIME; range.score = 0;
    for (const tg of targets) tg.down = 0;
    sound.beep(660, 0.15, 0.12); setTimeout(() => sound.beep(990, 0.25, 0.12), 180);
    drawRange();
  }
  function endRange() {
    range.on = false;
    const best = saveBest('range', range.score);
    if (best) { range.best = range.score; opts.onBest?.('range', range.score); }
    const c = Math.floor(range.score / 5);
    if (c > 0) earn(c, `target range ${range.score} pts`);
    sound.chime();
    drawRange([`${range.score} PTS`, best ? 'NEW BEST!' : `Best: ${range.best} pts`, 'Press START to go again'], best ? '#ffd040' : '#f2e6b0');
    opts.onEvent?.('range', range.score);
  }
  function fire(hand) {
    gun.state = 'pump'; gun.flash = 0.08; gun.kick = 1;
    sound.bang(gun.model.position, 0.8);
    pulse(hand.i, 1, 80);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(hand.quat).normalize();
    const origin = hand.pos.clone();
    let best = null, bestT = 40;
    for (const tg of targets) {
      if (tg.down > 0) continue;
      const c = W(tg.x, tg.y, tg.z);
      _t.subVectors(c, origin);
      const along = _t.dot(dir);
      if (along < 0 || along > bestT) continue;
      if (_t.addScaledVector(dir, -along).length() < tg.r + 0.06) { best = tg; bestT = along; }
    }
    if (best) {
      best.down = 1.3;
      const pts = targetPoints(best.z);
      sound.beep(1200, 0.08, 0.1, 'square');
      if (range.on) { range.score += pts; drawRange(); }
      opts.onEvent?.('target');
    }
    return best;
  }

  return {
    heads, targets, gun, hoops, range, race, blades, mover: moverCol, own,
    get gunHand() { return gun.hand; },
    inside(p) { const l = L(p); return l.x > X0 - 0.2 && l.x < X1 && l.z > Z0 && l.z < Z1; },
    startRange, endRange, fire, basket, gunToRack, drawBoard,

    // s: { dt, t, head (world), bodyBottom, hands: [{ i, pos, quat, trigger, grip } | null] }
    // Returns { carry: Vector3 | null } (move the player by this: the moving floor).
    update({ dt, t, head, bodyBottom, hands }) {
      const lh = L(head);
      const out = { carry: null };
      // Moving floor.
      const z = moverZ(t), oldZ = (moverCol.min.z + moverCol.max.z) / 2 - O.z;
      moverCol.min.z = O.z + z - M.len / 2; moverCol.max.z = O.z + z + M.len / 2;
      moverMesh.position.set((M.x0 + M.x1) / 2, M.top - 0.15, z);
      const fb = bodyBottom - O.y;
      if (inBox({ x0: M.x0, x1: M.x1, z0: oldZ - M.len / 2, z1: oldZ + M.len / 2 }, lh.x, lh.z, 0.25) && fb > M.top - 0.25 && fb < M.top + 0.6) out.carry = new THREE.Vector3(0, 0, z - oldZ);
      // Blades.
      for (const b of blades) b.pivot.rotation.x = bladeAngle(b, t);

      // Hands: heads and the gun.
      for (let i = 0; i < 2; i++) {
        const h = hands[i];
        if (!h) { for (const b of heads) if (b.held === i) b.held = -1; if (gun.hand === i) gunToRack(); prev[i] = null; lastTrig[i] = false; continue; }
        if (prev[i] && dt > 0 && prev[i].distanceTo(h.pos) < 0.5) hv[i].lerp(_t.copy(h.pos).sub(prev[i]).divideScalar(dt), 0.5);
        else hv[i].set(0, 0, 0);
        prev[i] = h.pos.clone();
        const down = h.trigger && !lastTrig[i], up = !h.trigger && lastTrig[i];
        lastTrig[i] = h.trigger;
        if (gun.hand === i) {
          // Holding the gun: trigger fires, grip pumps.
          const trigDown = down;
          if (h.grip && !gun.lastGrip && gun.state === 'pump') gun.pumpT = 0.5;
          if (!h.grip && gun.lastGrip && gun.state === 'pump') { gun.state = 'ready'; gun.pumpT = 1; sound.pump(); pulse(i, 0.5, 40); }
          gun.lastGrip = h.grip;
          if (trigDown) { if (gun.state === 'ready') fire(h); else sound.beep(200, 0.04, 0.08, 'square'); }
          gun.model.position.copy(h.pos); gun.model.quaternion.copy(h.quat);
          gun.model.rotateX(gun.kick * 0.5);
          continue;
        }
        if (down && !heads.some((b) => b.held === i)) {
          if (gun.hand < 0 && h.pos.distanceTo(gunHome) < 0.3) { gun.hand = i; gun.lastGrip = h.grip; pulse(i, 0.6, 60); sound.pump(); continue; }
          const b = heads.filter((x) => x.held < 0).sort((a, c) => a.pos.distanceTo(h.pos) - c.pos.distanceTo(h.pos))[0];
          if (b && b.pos.distanceTo(h.pos) < HEAD_R + 0.22) { b.held = i; b.obj.userData.restY = undefined; pulse(i, 0.4, 40); }
        }
        for (const b of heads) if (b.held === i) {
          b.pos.copy(h.pos);
          if (up) { b.held = -1; b.shot = true; b.rest = 0; b.vel.copy(hv[i]).multiplyScalar(1.15).clampLength(0, 14); b.spin.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, 0); }
        }
        // The START button (any free hand).
        if (!range.on && range.btnCool <= 0 && h.pos.distanceTo(btnW) < 0.16) { range.btnCool = 1; pulse(i, 0.6, 60); startRange(); }
      }
      // Start button with the gun hand, too.
      if (gun.hand >= 0 && hands[gun.hand] && !range.on && range.btnCool <= 0 && hands[gun.hand].pos.distanceTo(btnW) < 0.16) { range.btnCool = 1; startRange(); }
      range.btnCool = Math.max(0, range.btnCool - dt);
      btnCap.position.y = COUNTER.top + (range.btnCool > 0.5 ? 0.06 : 0.09);
      // The gun goes back on the counter when you walk away with it.
      if (gun.hand >= 0 && !inBox(RANGE_STAND, lh.x, lh.z, 0.3)) gunToRack();
      gun.flash = Math.max(0, gun.flash - dt); gun.kick = Math.max(0, gun.kick - dt * 6); gun.pumpT = Math.max(0, gun.pumpT - dt * 4);
      const u = gun.model.userData;
      u.flash.visible = gun.flash > 0.03; u.light.intensity = gun.flash > 0 ? 6 * gun.flash / 0.08 : 0; u.light.visible = gun.flash > 0;
      u.pump.position.z = -0.28 + Math.sin(gun.pumpT * Math.PI) * 0.09;

      // Heads fly, rest, roll home.
      for (const b of heads) {
        if (b.held < 0) {
          stepHead(b, dt);
          const still = b.vel.lengthSq() < 0.05;
          b.rest = still ? b.rest + dt : 0;
          if (still && b.floorY !== undefined) b.obj.userData.restY = b.floorY; else b.obj.userData.restY = undefined;
          if (b.rest > 6 && b.pos.distanceTo(b.home) > 0.5) { b.pos.copy(b.home); b.vel.set(0, 0, 0); b.rest = 0; }
          if (!still) { b.obj.rotation.x += b.spin.x * dt; b.obj.rotation.z += b.spin.y * dt; } else b.spin.multiplyScalar(0.9);
        }
        b.obj.position.copy(b.pos);
      }

      // Targets slide and pop.
      for (const tg of targets) {
        tg.x = 21.25 + Math.sin(t * tg.speed + tg.phase) * 3.2;
        if (tg.down > 0) { tg.down -= dt; tg.g.rotation.x = Math.min(Math.PI / 2, (1.3 - tg.down) * 8); }
        else tg.g.rotation.x = 0;
        tg.g.position.set(tg.x, tg.y, tg.z);
      }
      if (range.on) {
        const before = Math.ceil(range.time);
        range.time -= dt;
        if (Math.ceil(range.time) !== before) drawRange();
        if (range.time <= 0) endRange();
      }

      // Race.
      const onStart = inBox(RACE.start, lh.x, lh.z) && fb > RACE.start.top - 0.3;
      const inLava = inBox(LAVA, lh.x, lh.z);
      if (race.state === 'idle' && onStart) { race.state = 'ready'; drawRace(['READY?', 'Leave the platform to start', race.best ? `Best: ${race.best.toFixed(1)} s` : '']); sound.beep(520, 0.1, 0.08); }
      if (race.state === 'ready' && !onStart) {
        if (inLava && fb > 0.4) { race.state = 'run'; race.time = 0; race.cp = 0; race.hits = 0; sound.beep(880, 0.2, 0.12); opts.onEvent?.('racestart'); }
        else { race.state = 'idle'; drawRace(); }
      }
      if (race.state === 'run') {
        race.time += dt;
        RACE.checkpoints.forEach((c, k) => { if (k > race.cp && inBox(c, lh.x, lh.z) && fb > c.top - 0.3) { race.cp = k; sound.beep(990, 0.12, 0.1, 'triangle'); pulse(0, 0.3, 40); pulse(1, 0.3, 40); } });
        raceFlash -= dt;
        if (raceFlash <= 0) { raceFlash = 0.2; drawRace(); }
        let fail = null;
        if (inLava && fb < 0.3) fail = 'lava';
        else for (const b of blades) if (bladeHits(b, t, lh) || bladeHits(b, t, _t.copy(lh).setY(lh.y - 0.5))) fail = 'blade';
        if (!inBox(LAVA, lh.x, lh.z, 1.5) && !onStart) fail = 'left';
        if (fail === 'left') { race.state = 'idle'; drawRace(); }
        else if (fail) {
          race.hits++;
          const c = RACE.checkpoints[race.cp];
          teleport(W((c.x0 + c.x1) / 2, c.top, (c.z0 + c.z1) / 2));
          if (fail === 'lava') { sound.whoosh(); announce(['TOO HOT!', 'Back to the last checkpoint'], 1.5, '#ff6020'); }
          else { sound.rip(); announce(['SLICED!', 'Back to the last checkpoint'], 1.5, '#ff3030'); }
          pulse(0, 1, 200); pulse(1, 1, 200);
        }
        const F = RACE.finish;
        if (inBox(F, lh.x, lh.z) && lh.z < F.z0 + 2.2 && fb > F.top - 0.4) {
          race.state = 'idle';
          const tm = Math.round(race.time * 10) / 10;
          const best = saveBest('race', tm);
          if (best) { race.best = tm; opts.onBest?.('race', tm); }
          earn(RACE_COINS + (best ? RACE_BEST_COINS : 0), best ? 'race: new best time!' : 'finished the race');
          sound.chime();
          drawRace([`${tm.toFixed(1)} s`, best ? 'NEW BEST TIME!' : `Best: ${race.best.toFixed(1)} s`, 'FINISHED!'], best ? '#ffd040' : '#f2e6b0');
          announce(['FINISHED!', `${tm.toFixed(1)} seconds`, best ? 'New best time!' : ''], 3, '#ffd040');
          opts.onEvent?.('racefinish', tm);
        }
      }
      return out;
    },
  };
}
