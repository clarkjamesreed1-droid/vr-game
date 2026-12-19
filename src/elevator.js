// HUSH: THE HAUNTED ELEVATOR (build 60). 25 floors, a minigame on each one,
// against the clock. Beat a floor: walk back into the elevator and it takes
// you up. Run out of time (or everyone gets caught): the elevator drops you
// ONE floor. Reach floor 25 and beat it to win. Friends ride together: if
// anyone finishes the floor's goal, everyone goes up.
// Your best floor is saved (and goes on the board).
//
// Multiplayer: like the lab, the player with the smallest id LEADS (runs the
// floor: its timer, monsters, buttons...) and sends it 10 times a second;
// everyone else tells the leader what they touched.
import * as THREE from '../lib/three/three.module.js';
import { rng } from './lab.js';
import { FLOORS, KINDS, ROOM, TOP } from './elevfloors.js';

export const ELEV_ORIGIN = new THREE.Vector3(0, 0, 600);
export const RIDE_TIME = 4, OPEN_TIME = 2.5, WON_TIME = 12, FAIL_TIME = 2.5, TOP_TIME = 12;
export const FLOOR_COINS = 1, TOP_COINS = 40;
const CAR = { x0: -1.3, x1: 1.3, z0: -1.3, z1: 1.3, h: 3.0 }, DOOR_W = 0.8, DOOR_H = 2.3;
export const inCar = (p) => p.x > CAR.x0 && p.x < CAR.x1 && p.z > CAR.z0 + 0.05 && p.z < CAR.z1;
const GO_BTN = [1.2, 1.0, -0.45], EXIT_BTN = [1.2, 1.0, 0.15];

// Pure: what the leader does with the elevator each frame (no drawing).
// players: [{ id, head (local) }]. Returns events for the caller.
export function stepElevator(S, dt, players, kindStep) {
  const ev = [];
  S.tl -= dt;
  if (S.st === 'ride' && S.tl <= 0) {
    S.fl = S.to;
    if (S.fl <= 0) { S.st = 'lobby'; S.fl = 0; S.tl = 0; ev.push('lobby'); }
    else { S.att++; S.seed = Math.floor(Math.random() * 2 ** 31); S.g = freshFloor(S.fl, S.seed); S.st = 'open'; S.tl = OPEN_TIME; ev.push('arrive'); }
  } else if (S.st === 'open' && S.tl <= 0) {
    S.st = 'play'; S.tl = FLOORS[S.fl - 1].time;
  } else if (S.st === 'play') {
    const F = FLOORS[S.fl - 1], K = KINDS[F.kind];
    kindStep?.(S.g, dt);
    const inside = players.filter((p) => !S.g.out[p.id]);
    if (S.g.win || (S.tl <= 0 && K.timeWin && !S.g.fail && inside.length)) { S.g.win = 1; S.st = 'won'; S.tl = WON_TIME; S.wonAt = 0; ev.push('won'); }
    else if (S.g.fail || S.tl <= 0 || (players.length && !inside.length)) { S.why = S.g.fail ? 'wrong' : S.tl <= 0 ? 'time' : 'out'; S.st = 'fail'; S.tl = FAIL_TIME; ev.push('fail'); }
  } else if (S.st === 'won') {
    S.wonAt = (S.wonAt || 0) + dt;
    const allIn = players.length && players.every((p) => inCar(p.head));
    if (S.tl <= 0 || (allIn && S.wonAt > 1.2)) {
      if (S.fl >= TOP) { S.st = 'top'; S.tl = TOP_TIME; ev.push('top'); }
      else { S.st = 'ride'; S.to = S.fl + 1; S.tl = RIDE_TIME; ev.push('up'); }
    }
  } else if (S.st === 'fail' && S.tl <= 0) {
    S.st = 'ride'; S.to = Math.max(1, S.fl - 1); S.tl = RIDE_TIME; ev.push('down');
  } else if (S.st === 'top' && S.tl <= 0) {
    S.st = 'ride'; S.to = 0; S.tl = RIDE_TIME + 2; ev.push('home');
  }
  return ev;
}
export function freshFloor(n, seed) {
  const F = FLOORS[n - 1];
  return { ...KINDS[F.kind].init(rng(seed), F.p), win: 0, fail: 0, out: {} };
}
export const freshState = () => ({ st: 'lobby', fl: 0, to: 0, tl: 0, att: 0, seed: 0, g: null });

// ---- The world: the car and the room ------------------------------------------------
function canvasPlane(w, h, px = 512, opts = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.max(8, Math.round(px * h / w));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.ctx = c.getContext('2d'); m.c = c; m.tex = tex;
  m.draw = (text, color = opts.color || '#fff', bg = opts.bg) => {
    const g = m.ctx; g.clearRect(0, 0, c.width, c.height);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = c.height * 0.75; g.font = `bold ${size}px sans-serif`;
    while (g.measureText(text).width > c.width * 0.92 && size > 8) { size *= 0.9; g.font = `bold ${size}px sans-serif`; }
    g.fillText(text, c.width / 2, c.height / 2 + 2);
    tex.needsUpdate = true;
  };
  return m;
}

export function buildElevator(scene) {
  const O = ELEV_ORIGIN;
  const group = new THREE.Group(); group.position.copy(O); group.visible = false; scene.add(group);
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const colliders = [];
  const solid = (x0, y0, z0, x1, y1, z1) => { const c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; colliders.push(c); return c; };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return m; };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => { const c = isSolid ? solid(x0, y0, z0, x1, y1, z1) : null; if (mat) add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return c; };

  // The car: dark wood, brass, a flickering bulb.
  const wood = L(0x3a2216), brass = L(0xa08040), carpet = L(0x4a0c10), steel = L(0x707880);
  box(CAR.x0 - 0.15, -0.3, CAR.z0 - 0.15, CAR.x1 + 0.15, 0, CAR.z1 + 0.15, carpet);
  box(CAR.x0 - 0.15, CAR.h, CAR.z0 - 0.15, CAR.x1 + 0.15, CAR.h + 0.15, CAR.z1 + 0.15, wood);
  box(CAR.x0 - 0.15, 0, CAR.z0, CAR.x0, CAR.h, CAR.z1, wood);
  box(CAR.x1, 0, CAR.z0, CAR.x1 + 0.15, CAR.h, CAR.z1, wood);
  box(CAR.x0, 0, CAR.z1, CAR.x1, CAR.h, CAR.z1 + 0.15, wood);
  // front wall with the door
  box(CAR.x0 - 0.15, 0, CAR.z0 - 0.15, -DOOR_W, CAR.h, CAR.z0, steel);
  box(DOOR_W, 0, CAR.z0 - 0.15, CAR.x1 + 0.15, CAR.h, CAR.z0, steel);
  box(-DOOR_W, DOOR_H, CAR.z0 - 0.15, DOOR_W, CAR.h, CAR.z0, steel);
  // brass handrail and a mirror
  box(CAR.x0 + 0.02, 0.85, -1.0, CAR.x0 + 0.06, 0.9, 1.0, brass, false);
  box(-1.0, 0.85, CAR.z1 - 0.06, 1.0, 0.9, CAR.z1 - 0.02, brass, false);
  const mirror = add(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshPhongMaterial({ color: 0x404850, shininess: 120, specular: 0x888888 }), 0, 1.7, CAR.z1 - 0.01);
  mirror.rotation.y = Math.PI;
  // the doors (slide apart)
  const doorMat = L(0x9098a0);
  const doors = [-1, 1].map((s) => add(new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.06), doorMat, s * DOOR_W / 2, DOOR_H / 2, CAR.z0 - 0.07));
  const doorCol = solid(-DOOR_W, 0, CAR.z0 - 0.12, DOOR_W, DOOR_H, CAR.z0 - 0.02);
  // panel: display + GO + EXIT
  box(CAR.x1 - 0.04, 0.7, -0.75, CAR.x1, 1.95, 0.45, brass, false);
  const display = canvasPlane(0.6, 0.36, 256); display.position.set(CAR.x1 - 0.05, 1.6, -0.15); display.rotation.y = -Math.PI / 2; group.add(display);
  const goBtn = add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20), new THREE.MeshBasicMaterial({ color: 0x30ff60 }), ...GO_BTN); goBtn.rotation.z = Math.PI / 2;
  const exitBtn = add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20), new THREE.MeshBasicMaterial({ color: 0xff3030 }), ...EXIT_BTN); exitBtn.rotation.z = Math.PI / 2;
  for (const [txt, b, col] of [['GO UP', GO_BTN, '#60ff90'], ['EXIT', EXIT_BTN, '#ff6060']]) {
    const s = canvasPlane(0.3, 0.08, 128); s.draw(txt, col); s.position.set(CAR.x1 - 0.05, b[1] + 0.16, b[2]); s.rotation.y = -Math.PI / 2; group.add(s);
  }
  // the floor number over the door (inside, and outside in the room)
  const overIn = canvasPlane(0.7, 0.3, 256); overIn.position.set(0, 2.62, CAR.z0 + 0.01); group.add(overIn);
  const overOut = canvasPlane(0.7, 0.3, 256); overOut.position.set(0, 2.62, CAR.z0 - 0.16); overOut.rotation.y = Math.PI; group.add(overOut);
  const bulb = new THREE.PointLight(0xffd8a0, 2.2, 6, 1.5); bulb.position.set(0, 2.7, 0); group.add(bulb);
  add(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe8b0 }), 0, 2.92, 0);

  // The room (walls change colour per floor; the floor can be taken away).
  const wallMat = L(0x6a7a6a), floorMat = L(0x5a5a50), ceilMat = L(0x1a1a1a);
  const R = ROOM;
  box(R.x0 - 0.3, 0, R.z0, R.x0, R.h, R.z1, wallMat);
  box(R.x1, 0, R.z0, R.x1 + 0.3, R.h, R.z1, wallMat);
  box(R.x0 - 0.3, 0, R.z0 - 0.3, R.x1 + 0.3, R.h, R.z0, wallMat);
  box(R.x0, 0, R.z1 - 0.15, CAR.x0 - 0.15, R.h, R.z1, wallMat);
  box(CAR.x1 + 0.15, 0, R.z1 - 0.15, R.x1, R.h, R.z1, wallMat);
  box(CAR.x0 - 0.15, CAR.h + 0.15, R.z1 - 0.15, CAR.x1 + 0.15, R.h, R.z1, wallMat);
  box(R.x0, R.h, R.z0, R.x1, R.h + 0.3, R.z1, ceilMat);
  const floorMesh = add(new THREE.BoxGeometry(R.x1 - R.x0, 0.3, R.z1 - R.z0), floorMat, 0, -0.15, (R.z0 + R.z1) / 2);
  const floorCol = solid(R.x0, -0.3, R.z0, R.x1, 0, R.z1);
  // grime on the walls
  const grime = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false });
  for (let k = 0; k < 14; k++) { const m = add(new THREE.PlaneGeometry(0.6 + Math.random(), 0.8 + Math.random() * 2), grime, k % 2 ? R.x1 - 0.01 : R.x0 + 0.01, 1 + Math.random() * 3, R.z0 + 2 + Math.random() * 13); m.rotation.y = k % 2 ? -Math.PI / 2 : Math.PI / 2; }
  const roomLight = new THREE.PointLight(0xd8ffd0, 30, 30, 1.6); roomLight.position.set(0, R.h - 0.6, -9); group.add(roomLight);
  const amb = new THREE.HemisphereLight(0x8090a0, 0x201010, 0.6); group.add(amb);
  const title = canvasPlane(9, 1.1, 900); title.position.set(0, 4.4, R.z0 + 0.02); group.add(title);

  const floorGroup = new THREE.Group(); group.add(floorGroup);
  return { O, W, group, colliders, doors, doorCol, display, overIn, overOut, bulb, wallMat, floorMat, floorMesh, floorCol, roomLight, amb, title, floorGroup, goBtn, exitBtn, mirror };
}

// The elevator doors in the hub (steel, slide open when you come close).
export function decorateHubDoor(hubGroup, x, z) {
  const g = new THREE.Group(); g.position.set(x - 0.06, 0, z); g.rotation.y = -Math.PI / 2; hubGroup.add(g);
  const steel = new THREE.MeshLambertMaterial({ color: 0x8a9098 }), dark = new THREE.MeshLambertMaterial({ color: 0x303438 });
  const frame = (w, h, px, py) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), dark); m.position.set(px, py, 0); g.add(m); };
  frame(0.25, 3.2, -1.15, 1.6); frame(0.25, 3.2, 1.15, 1.6); frame(2.55, 0.25, 0, 3.1);
  const doors = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.95, 0.05), steel); m.position.set(s * 0.5, 1.48, 0.04); g.add(m); return m; });
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 3), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
  arrow.position.set(-2.15, 1.35, 0.06); g.add(arrow);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.03), dark); plate.position.set(-2.15, 1.3, 0.03); g.add(plate);
  let open = 0;
  return {
    update(dt, headLocalDist, t) {
      const want = headLocalDist < 3.2 ? 1 : 0;
      open += (want - open) * Math.min(1, dt * 3);
      doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (0.5 + open * 0.95); });
      arrow.material.color.setHex(Math.sin(t * 3) > 0 ? 0xff3020 : 0x401008);
    },
  };
}

// ---- Drawing helpers for the floors ------------------------------------------------
function makeBuilder(world, h) {
  const grp = world.floorGroup, W = world.W;
  const cols = [], models = [], mats = new Map();
  const B = {
    group: grp, W, colliders: cols, scene: h.scene,
    mat(c) { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); },
    basic(c) { const k = `b${c}`; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: c })); return mats.get(k); },
    glowMat(c) { return new THREE.MeshBasicMaterial({ color: c }); },
    beam(c) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.15, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); },
    mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); grp.add(m); return m; },
    box(x0, y0, z0, x1, y1, z1, color, isSolid = true) {
      let c = null;
      if (isSolid) { c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; cols.push(c); }
      if (color != null) B.mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), typeof color === 'number' ? B.mat(color) : color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      return c;
    },
    crate(x0, z0, x1, z1, hgt) {
      B.box(x0, 0, z0, x1, hgt, z1, 0x5a4026);
      B.mesh(new THREE.BoxGeometry(x1 - x0 + 0.02, 0.08, z1 - z0 + 0.02), B.mat(0x3e2c1a), (x0 + x1) / 2, hgt * 0.5, (z0 + z1) / 2);
    },
    label(text, w, hh, o = {}) { const m = canvasPlane(w, hh, Math.round(Math.min(1024, w * 400)), o); grp.add(m); if (text) m.draw(text, o.color, o.bg); return m; },
    monster(look, size) { const m = h.makeMonster(look, size); m.addTo(h.scene); models.push(m); return m; },
    item(kind) { const m = makeItem(kind); grp.add(m); return m; },
    chest(x, z) {
      B.box(x - 0.4, 0, z - 0.3, x + 0.4, 0.45, z + 0.3, 0x5a3a1a);
      const lid = new THREE.Group(); lid.position.set(x, 0.45, z - 0.3); grp.add(lid);
      const lm = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.64), B.mat(0x6a4a22)); lm.position.set(0, 0.05, 0.32); lid.add(lm);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.1), B.mat(0xa08040)); band.position.set(0, 0.07, 0.32); lid.add(band);
      return { open(o) { lid.rotation.x += ((o ? -1.9 : 0) - lid.rotation.x) * 0.2; } };
    },
    doll(height) { const d = makeDoll(height); grp.add(d); return d; },
    ghost() { const gh = makeGhost(); grp.add(gh); return gh; },
    lava() {
      const m = B.mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color: 0xff4010 }), 0, -3, -9.3); m.rotation.x = -Math.PI / 2;
      const l = new THREE.PointLight(0xff5010, 20, 16, 1.5); l.position.set(0, -1.5, -9.3); grp.add(l);
    },
    pit() { const m = B.mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color: 0x020202 }), 0, -9, -9.3); m.rotation.x = -Math.PI / 2; },
    redLight(ph) { world.roomLight.color.setHex(ph === 2 ? 0xff1010 : ph === 1 ? (Math.floor(performance.now() / 200) % 2 ? 0xff3010 : 0x401008) : world.themeLight); },
    dispose() {
      for (const m of models) m.removeFrom(h.scene);
      grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material?.map) o.material.map.dispose(); });
      grp.clear();
    },
  };
  return B;
}

// Small things to touch.
function makeItem(kind) {
  const g = new THREE.Group();
  const glow = (c) => new THREE.MeshBasicMaterial({ color: c });
  const halo = (c, r = 0.22) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(m); };
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  if (kind === 'candle') {
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 10), new THREE.MeshLambertMaterial({ color: 0xe8e0c8 }), 0, 0.11, 0);
    const flame = add(new THREE.ConeGeometry(0.035, 0.1, 8), glow(0xffb030), 0, 0.28, 0);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending })); h.position.y = 0.28; g.add(h);
    g.light = (on) => { flame.visible = h.visible = !!on; };
  } else if (kind === 'eye') {
    add(new THREE.SphereGeometry(0.1, 16, 12), glow(0xf0f0e8));
    add(new THREE.SphereGeometry(0.05, 12, 8), glow(0x30a0ff), 0, 0, 0.07);
    add(new THREE.SphereGeometry(0.025, 8, 6), glow(0x000000), 0, 0, 0.1);
    halo(0x80c0ff);
  } else if (kind === 'heart') {
    const m = new THREE.MeshLambertMaterial({ color: 0xa01020, emissive: 0x400008 });
    add(new THREE.SphereGeometry(0.08, 12, 8), m, -0.05, 0.03, 0); add(new THREE.SphereGeometry(0.08, 12, 8), m, 0.05, 0.03, 0);
    const c = add(new THREE.ConeGeometry(0.11, 0.16, 12), m, 0, -0.07, 0); c.rotation.x = Math.PI;
    halo(0xff3040);
  } else if (kind === 'key') {
    const gold = glow(0xffd040);
    const ring = add(new THREE.TorusGeometry(0.06, 0.02, 8, 16), gold, 0, 0.1, 0); void ring;
    add(new THREE.BoxGeometry(0.03, 0.2, 0.03), gold, 0, -0.02, 0);
    add(new THREE.BoxGeometry(0.07, 0.03, 0.03), gold, 0.035, -0.1, 0); add(new THREE.BoxGeometry(0.05, 0.03, 0.03), gold, 0.025, -0.05, 0);
    halo(0xffd040, 0.25);
  } else if (kind === 'skull') {
    const bone = new THREE.MeshLambertMaterial({ color: 0xe0d8c0 });
    add(new THREE.SphereGeometry(0.4, 16, 12), bone);
    for (const x of [-0.14, 0.14]) add(new THREE.SphereGeometry(0.1, 10, 8), glow(0x000000), x, 0.06, 0.32);
    add(new THREE.ConeGeometry(0.05, 0.1, 3), glow(0x000000), 0, -0.08, 0.37);
  } else if (kind === 'head') {
    const skin = new THREE.MeshLambertMaterial({ color: 0xc8b8a8 });
    add(new THREE.SphereGeometry(0.17, 14, 10), skin);
    for (const x of [-0.06, 0.06]) add(new THREE.SphereGeometry(0.035, 8, 6), glow(0x000000), x, 0.03, 0.15);
    add(new THREE.SphereGeometry(0.04, 8, 6), glow(0x200000), 0, -0.07, 0.15);
    const hair = add(new THREE.SphereGeometry(0.175, 14, 8, 0, Math.PI * 2, 0, 1.2), new THREE.MeshLambertMaterial({ color: 0x1a1210 }), 0, 0.02, -0.01); void hair;
  } else if (kind === 'bell') {
    const gold = new THREE.MeshLambertMaterial({ color: 0xc0a040, emissive: 0x302000 });
    const b = add(new THREE.CylinderGeometry(0.06, 0.16, 0.2, 16, 1, true), gold, 0, 0, 0); b.material.side = THREE.DoubleSide;
    add(new THREE.SphereGeometry(0.04, 8, 6), gold, 0, -0.1, 0);
    halo(0xffe060, 0.3);
  } else if (kind === 'meat') {
    const m = new THREE.MeshLambertMaterial({ color: 0x8a1a1a });
    const c = add(new THREE.IcosahedronGeometry(0.12, 0), m); c.scale.set(1.3, 0.8, 1);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), new THREE.MeshLambertMaterial({ color: 0xe8e0d0 }), 0.12, 0, 0).rotation.z = Math.PI / 2;
  }
  return g;
}
// A creepy giant doll: dress, pale head, black button eyes, stitched grin. Faces +z.
function makeDoll(height) {
  const g = new THREE.Group(), s = height / 2.4;
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x * s, y * s, z * s); m.scale.setScalar(s); g.add(m); return m; };
  const dress = new THREE.MeshLambertMaterial({ color: 0x5a1020 }), skin = new THREE.MeshLambertMaterial({ color: 0xe8dcd0 }), black = new THREE.MeshBasicMaterial({ color: 0x050505 }), hair = new THREE.MeshLambertMaterial({ color: 0x2a1408 });
  add(new THREE.ConeGeometry(0.55, 1.3, 16), dress, 0, 0.65, 0);
  add(new THREE.CylinderGeometry(0.16, 0.2, 0.4, 12), dress, 0, 1.45, 0);
  add(new THREE.SphereGeometry(0.42, 18, 14), skin, 0, 1.95, 0);
  add(new THREE.SphereGeometry(0.44, 18, 10, 0, Math.PI * 2, 0, 1.3), hair, 0, 2.0, -0.04);
  for (const x of [-0.14, 0.14]) add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), black, x, 2.0, 0.39).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.3, 0.02, 0.02), black, 0, 1.78, 0.4);
  for (let k = -2; k <= 2; k++) add(new THREE.BoxGeometry(0.012, 0.06, 0.012), black, k * 0.06, 1.78, 0.41);
  for (const x of [-0.3, 0.3]) { const a = add(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), skin, x, 1.15, 0.05); a.rotation.z = x > 0 ? 0.15 : -0.15; }
  return g;
}
function makeGhost() {
  const g = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.1, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xe8f0ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  g.add(sheet);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), sheet.material); head.position.y = 0.45; g.add(head);
  for (const x of [-0.09, 0.09]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x000000 })); e.position.set(x, 0.5, 0.24); g.add(e); }
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x000000 })); m.position.set(0, 0.35, 0.25); m.scale.y = 1.6; g.add(m);
  return g;
}

// ---- The game -------------------------------------------------------------------
// h: { hud, sound, scene, pulse(i,s,ms), earn(n, why), teleport(worldPoint), goHub(), send(msg), myId(),
//      players() -> [{ id, head }], setBoxes(list), setFog(near, far), makeMonster(look, size), caughtFx(), onBest(floor) }
export class Elevator {
  constructor(world, h) {
    this.w = world; this.h = h;
    this.active = false;
    this.S = freshState();
    this.key = ''; this.B = null; this.v = null;
    this.sendT = 0; this.lastSt = ''; this.doorOpen = 0;
    this.counters = {};
    this.best = 0;
  }
  get myId() { return this.h.myId?.() || 'me'; }
  get leader() { return [this.myId, ...(this.h.players?.() || []).map((p) => p.id)].sort()[0]; }
  get isLeader() { return this.leader === this.myId; }
  get floor() { return this.S.fl ? FLOORS[this.S.fl - 1] : null; }

  enter() {
    this.active = true; this.w.group.visible = true;
    this.S = freshState(); this.lastSt = ''; this.key = '__';
    this.enterAt = performance.now();
    this.joining = (this.h.players?.() || []).length > 0;
    if (this.joining) this.ask({ k: 'hello' });
    this.toCar();
    this.h.hud.announce(['THE HAUNTED ELEVATOR', '25 floors · a game on each · beat the clock', 'Press GO UP inside (EXIT to leave)'], 6, '#ff6040');
  }
  leave() {
    this.active = false; this.w.group.visible = false;
    this.clearFloor();
  }
  toCar() {
    const k = (this.h.players?.() || []).length ? (this.myId.charCodeAt(0) % 3) - 1 : 0;
    this.h.teleport(this.w.W(k * 0.6, 0, 0.4));
  }

  // ---- Messages ----
  ask(a) {
    a.w = this.myId;
    if (this.isLeader && !this.joining) this.handle(a, this.myId);
    else this.h.send?.({ t: 'el', a, to: this.leader });
  }
  onMessage(m) {
    if (!this.active) return;
    if (m.s) {
      if (m.w === this.myId || (this.isLeader && !this.joining && m.w > this.myId)) return;
      this.S = m.s; this.joining = false; this.lastSnap = performance.now();
      return;
    }
    if (m.a && this.isLeader && !this.joining) this.handle(m.a, String(m.a.w || ''));
  }
  handle(a, who) {
    const S = this.S;
    if (a.k === 'hello') { this.sendT = 0; return; }
    if (a.k === 'go') { if (S.st === 'lobby') { S.st = 'ride'; S.to = 1; S.tl = RIDE_TIME; } return; }
    if (S.st !== 'play' || !S.g) return;
    if (a.k === 'out') { S.g.out[who] = 1; return; }
    const F = this.floor;
    KINDS[F.kind].act(S.g, a, who, F.p);
    this.sendT = 0;
  }

  // ---- Every frame ----
  // s: { dt, t, head (world), look (world dir), hands: [{ pos, trigger } | null] } -> wrist lines
  update(s) {
    if (!this.active) return null;
    const w = this.w, S = this.S;
    const L = (p) => p.clone().sub(w.O);
    const head = L(s.head);
    const others = (this.h.players?.() || []).map((p) => ({ id: p.id, head: L(p.head) }));
    const players = [{ id: this.myId, head }, ...others];
    const hands = s.hands.map((hd) => (hd ? { pos: L(hd.pos), trig: hd.trigger } : null));
    const f = { dt: s.dt, t: s.t, me: this.myId, head, look: s.look, hands, players };
    if (this.joining && performance.now() - this.enterAt > 2000) this.joining = false;

    // The leader runs it.
    if (this.isLeader && !this.joining) {
      const F = this.floor, K = F && KINDS[F.kind];
      const ev = stepElevator(S, s.dt, players, K ? (g, dt) => K.step(g, dt, f, F.p) : null);
      void ev;
      this.sendT -= s.dt;
      if (this.sendT <= 0) { this.sendT = 0.1; this.h.send?.({ t: 'el', s: S, w: this.myId }); }
    }

    // The floor's room: build it when we arrive somewhere new.
    const showFloor = ['open', 'play', 'won', 'fail'].includes(S.st) && S.fl > 0 && S.g;
    const key = showFloor ? `${S.fl}:${S.att}` : '';
    if (key !== this.key) { this.key = key; this.clearFloor(); if (key) this.buildFloor(); }

    // Things that happen when the state changes.
    if (S.st !== this.lastSt) { this.onState(S.st, this.lastSt, head); this.lastSt = S.st; }

    // Doors.
    const open = ['open', 'play', 'won'].includes(S.st) ? 1 : 0;
    this.doorOpen = THREE.MathUtils.clamp(this.doorOpen + (open ? 1 : -1) * s.dt * 1.2, 0, 1);
    w.doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (DOOR_W / 2 + this.doorOpen * DOOR_W * 0.95); });
    const closed = this.doorOpen < 0.6;
    w.doorCol.min.y = closed ? w.O.y : -50; w.doorCol.max.y = closed ? w.O.y + DOOR_H : -49;
    // Riding: the car shakes and hums; the bulb flickers.
    w.group.position.set(w.O.x + (S.st === 'ride' ? (Math.random() - 0.5) * 0.012 : 0), w.O.y + (S.st === 'ride' ? (Math.random() - 0.5) * 0.01 : 0), w.O.z);
    w.bulb.intensity = Math.random() < (S.st === 'ride' ? 0.08 : 0.01) ? 0.2 : 2.2;

    // My part of the floor's game.
    const me = this.myId;
    if (S.st === 'play' && this.v && S.g && !S.g.out[me]) {
      const F = this.floor;
      const acts = KINDS[F.kind].local(S.g, f, this.v, F.p) || [];
      for (const a of acts) {
        if (a.k === 'out') { if (this.outSent) continue; this.outSent = true; this.goneOut(); }
        this.ask(a);
      }
    }
    if (this.v && S.g) this.v.update?.(S.g, f);
    this.sounds();

    // Buttons in the car.
    if (inCar(head)) {
      const near = (b) => hands.some((hd) => hd && Math.hypot(hd.pos.x - b[0], hd.pos.y - b[1], hd.pos.z - b[2]) < 0.14);
      if (S.st === 'lobby' && near(GO_BTN) && this.btnOk('go')) { this.ask({ k: 'go' }); this.h.sound.beep?.(880, 0.1, 0.12); }
      if (near(EXIT_BTN) && this.btnOk('exit')) { this.h.goHub(); return null; }
    }
    w.goBtn.material.color.setHex(S.st === 'lobby' ? (Math.sin(s.t * 5) > 0 ? 0x30ff60 : 0x106020) : 0x103010);

    // Displays.
    const shown = S.st === 'ride' ? Math.round(S.fl + (S.to - S.fl) * THREE.MathUtils.clamp(1 - S.tl / RIDE_TIME, 0, 1)) : S.fl;
    const label = shown <= 0 ? 'L' : String(shown);
    const tl = Math.max(0, Math.ceil(S.tl));
    const dkey = `${label}|${S.st}|${tl}`;
    if (dkey !== this.dkey) {
      this.dkey = dkey;
      const arrow = S.st === 'ride' ? (S.to > S.fl ? '\u25B2 ' : S.to < S.fl ? '\u25BC ' : '') : '';
      for (const d of [w.overIn, w.overOut]) d.draw(`${arrow}${label}`, '#ff5030', '#100404');
      w.display.draw(S.st === 'play' ? `${label}  ${tl}s` : S.st === 'lobby' ? 'PRESS GO' : `${arrow}${label}`, '#ff5030', '#100404');
    }

    // Wrist.
    const F = this.floor;
    const line1 = S.st === 'lobby' ? 'HAUNTED ELEVATOR' : `FLOOR ${S.fl || 'L'} / ${TOP}${S.st === 'play' ? `   ${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}` : ''}`;
    const line2 = S.st === 'lobby' ? 'Press GO UP in the elevator'
      : S.st === 'play' ? (S.g?.out[me] ? 'You are OUT - wait in the elevator' : KINDS[F.kind].progress?.(S.g) || F.goal)
      : S.st === 'won' ? 'CLEAR! Get in the elevator' : S.st === 'fail' ? 'FAILED... going down' : S.st === 'ride' ? (S.to > S.fl ? 'Going up...' : 'Going down...') : S.st === 'top' ? 'YOU BEAT THE ELEVATOR!' : (F?.goal || '');
    return [line1, line2, S.st === 'play' && tl <= 10 ? '#ff4030' : '#ffb080'];
  }
  btnOk(k) { this.btnAt = this.btnAt || {}; const now = performance.now(); if (now - (this.btnAt[k] || 0) < 1500) return false; this.btnAt[k] = now; return true; }

  goneOut() {
    this.h.caughtFx?.();
    this.h.hud.announce(['YOU\'RE OUT!', 'Wait in the elevator...', 'Your friends can still win this floor'], 3, '#ff3030');
    setTimeout(() => { if (this.active) this.toCar(); }, 700);
  }

  onState(st, was, head) {
    const S = this.S, hud = this.h.hud, sound = this.h.sound;
    const F = this.floor;
    if (st === 'open' && F) {
      this.outSent = false;
      sound.chime?.();
      hud.announce([`FLOOR ${F.n}: ${F.name}`, F.goal, `${F.time} seconds`], 3.5, '#ffd060');
    }
    if (st === 'won' && F) {
      sound.chime?.();
      hud.announce(F.n >= TOP ? ['FLOOR 25 CLEAR!!!', 'Get in the elevator...'] : ['FLOOR CLEAR!', 'Back in the elevator - going up'], 3, '#60ff90');
      this.h.earn?.(FLOOR_COINS, `Floor ${F.n} clear`);
      if (F.n > this.best) { this.best = F.n; this.h.onBest?.(F.n); }
    }
    if (st === 'fail' && F) {
      this.h.caughtFx?.();
      sound.growl?.();
      const why = S.why === 'wrong' ? 'Wrong!' : S.why === 'out' ? 'Everyone is out!' : "Time's up!";
      hud.announce([why, F.n > 1 ? 'The elevator DROPS a floor...' : 'Try again...'], 2.5, '#ff3030');
    }
    if (st === 'ride') {
      if (!inCar(head)) this.toCar();
      sound.whoosh?.();
    }
    if (st === 'top') {
      sound.gong?.();
      hud.announce(['YOU BEAT THE HAUNTED ELEVATOR!', 'All 25 floors!', `+${TOP_COINS} coins`], 8, '#ffd040');
      this.h.earn?.(TOP_COINS, 'Beat the haunted elevator');
    }
    if (st === 'lobby' && was) { if (!inCar(head)) this.toCar(); }
  }

  // Sounds for what happened on the floor (counters in the state).
  sounds() {
    const g = this.S.g; if (!g) return;
    const s = this.h.sound;
    for (const [k, fn] of [['buzz', () => s.beep?.(110, 0.5, 0.14, 'sawtooth')], ['boo', () => s.growl?.()], ['puff', () => s.whoosh?.()], ['chomp', () => s.growl?.()]]) {
      const n = g[k] || 0, was = this.counters[k] ?? n;
      if (n > was) fn();
      this.counters[k] = n;
    }
    const got = g.got ?? g.hits ?? g.fed ?? g.pos;
    if (got != null && this.lastGot != null && got > this.lastGot) s.beep?.(880, 0.08, 0.1);
    this.lastGot = got;
  }

  buildFloor() {
    const S = this.S, F = this.floor, w = this.w;
    const K = KINDS[F.kind];
    this.counters = {}; this.lastGot = null;
    w.wallMat.color.setHex(F.theme.wall); w.floorMat.color.setHex(F.theme.floor);
    w.themeLight = F.theme.light;
    w.roomLight.color.setHex(F.theme.light);
    w.roomLight.intensity = F.dark ? 9 : 30;
    w.amb.intensity = F.dark ? 0.15 : 0.6;
    this.h.setFog?.(F.dark ? 2.5 : 6, F.dark ? 13 : 34);
    // no floor (lava, the pit)
    w.floorMesh.visible = !K.noFloor;
    w.floorCol.min.y = K.noFloor ? -60 : w.O.y - 0.3; w.floorCol.max.y = K.noFloor ? -59.7 : w.O.y;
    w.title.draw(`FLOOR ${F.n} \u00B7 ${F.name}`, '#c02020');
    this.B = makeBuilder(w, this.h);
    this.v = K.build(this.B, S.g, F.p) || {};
    this.h.setBoxes?.([...w.colliders, ...this.B.colliders]);
  }
  clearFloor() {
    if (this.B) this.B.dispose();
    this.B = null; this.v = null;
    const w = this.w;
    w.floorMesh.visible = true; w.floorCol.min.y = w.O.y - 0.3; w.floorCol.max.y = w.O.y;
    w.roomLight.color.setHex(0xffd8b0); w.roomLight.intensity = 4; w.amb.intensity = 0.3;
    w.title.draw('');
    this.h.setFog?.(3, 20);
    this.h.setBoxes?.(w.colliders);
  }
}
