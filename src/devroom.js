// HUSH: the SECRET DEVELOPER ROOM (build 66). Behind the front wall of the
// main hall, right of the item shop. From the hall it is just wall, with a
// very faint gold handprint on it. Only the game's maker can open it: touch
// the handprint and the wall slides up. (Anyone else gets ACCESS DENIED.)
//
// Inside:
//  - the TROPHY WALL: a trophy for every game mode, gold when you have done
//    it, with your best score on its plaque; your coins and escapes on a big
//    sign;
//  - the CONTROL DESK: big buttons that work on the whole hall for everyone
//    there: DISCO, BLACKOUT, COIN RAIN, MONSTER, TINY (everyone tiny 30 s).
//
// Built in hub-local metres (origin = HUB_ORIGIN) inside the hub group.
import * as THREE from '../lib/three/three.module.js';
import { DEV_DOOR_X } from './hub.js';

export const ROOM = { x0: 4, x1: 14, z0: 14.4, z1: 23, h: 4.2 };
export const DOOR = { x: DEV_DOOR_X, w: 1.6, h: 2.5, z: 14.2 };
export const OPEN_TIME = 6;           // the door stays up this long
export const BUTTONS = ['disco', 'blackout', 'coins', 'monster', 'tiny'];
export const BUTTON_LABEL = { disco: 'DISCO', blackout: 'BLACKOUT', coins: 'COIN RAIN', monster: 'MONSTER', tiny: 'TINY' };
export const BUTTON_COLOR = { disco: 0xff40c0, blackout: 0x202020, coins: 0xffc020, monster: 0xd01010, tiny: 0x30c0ff };
// The trophies: [id, label]. Each is "done" when info[id] is truthy.
export const TROPHIES = [
  ['escapes', 'BE THE MONSTER'], ['lab', 'ESCAPE THE LAB'], ['elev', 'HAUNTED ELEVATOR'],
  ['mvm', 'MONSTER VS MONSTER'], ['grav', 'GRAVITY TAG'], ['race', 'OBSTACLE RACE'],
  ['hoops', 'HEAD HOOPS'], ['range', 'TARGET RANGE'], ['cannon', 'MONKEY CANNON'],
];

function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { m, c, tex, g: c.getContext('2d') };
}
function handprint(color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.beginPath(); g.ellipse(64, 82, 26, 30, 0, 0, 7); g.fill();
  for (const [x, y, a] of [[34, 44, -0.35], [52, 30, -0.1], [72, 28, 0.08], [90, 38, 0.3]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 8, 22, 0, 0, 7); g.fill(); g.restore(); }
  g.save(); g.translate(98, 82); g.rotate(0.9); g.beginPath(); g.ellipse(0, 0, 8, 18, 0, 0, 7); g.fill(); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function trophyGeo() {
  const pts = [[0.0, 0], [0.11, 0], [0.11, 0.03], [0.04, 0.05], [0.03, 0.14], [0.02, 0.16], [0.05, 0.19], [0.12, 0.26], [0.13, 0.38], [0.12, 0.4]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
}

// opts: { wallMat (the hall's wall, so the door looks like wall) }
export function buildDevRoom(group, O, colliders, opts = {}) {
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const solid = (x0, y0, z0, x1, y1, z1) => { const c = { min: W(x0, y0, z0), max: W(x1, y1, z1) }; colliders.push(c); return c; };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); room.add(m); return m;
  };
  const room = new THREE.Group(); group.add(room);
  const { x0, x1, z0, z1, h } = ROOM;
  const wall = L(0x24142e), gold = L(0xd8a820, { emissive: 0x3a2800 }), dark = L(0x0c0810), trim = L(0x6a4ab0);
  // floor: black and gold checks
  const fc = document.createElement('canvas'); fc.width = fc.height = 64;
  const fg = fc.getContext('2d'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { fg.fillStyle = (i + j) % 2 ? '#14101a' : '#6a5018'; fg.fillRect(i * 32, j * 32, 32, 32); }
  const ft = new THREE.CanvasTexture(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(5, 4); ft.colorSpace = THREE.SRGBColorSpace;
  box(x0, -1, z0, x1, 0, z1, L(0xffffff, { map: ft }));
  box(x0, h, z0, x1, h + 0.2, z1, dark);
  box(x0 - 0.2, 0, z0, x0, h, z1, wall);
  box(x1, 0, z0, x1 + 0.2, h, z1, wall);
  box(x0 - 0.2, 0, z1, x1 + 0.2, h, z1 + 0.2, wall);
  // gold trim lines
  for (const y of [0.05, h - 0.1]) { box(x0, y, z1 - 0.04, x1, y + 0.06, z1, gold, false); box(x0, y, z0 + 0.4, x0 + 0.04, y + 0.06, z1, gold, false); box(x1 - 0.04, y, z0 + 0.4, x1, y + 0.06, z1, gold, false); }
  // a golden star on the ceiling
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.35 : 0.8, a = (i / 10) * Math.PI * 2 + Math.PI / 2; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) star.lineTo(px, py); else star.moveTo(px, py); }
  const starM = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: 0xffd040, side: THREE.DoubleSide }));
  starM.rotation.x = Math.PI / 2; starM.position.set((x0 + x1) / 2, h - 0.01, (z0 + z1) / 2); room.add(starM);
  const lamp = new THREE.PointLight(0xffd890, 2.4, 14, 1.2); lamp.position.set((x0 + x1) / 2, h - 0.4, (z0 + z1) / 2); room.add(lamp);

  // ---- The door: a slab of hall wall that slides up ----
  const doorMat = opts.wallMat || L(0x5a5852);
  const door = new THREE.Mesh(new THREE.BoxGeometry(DOOR.w - 0.02, DOOR.h, 0.36), doorMat);   // a little thinner than the wall: it slides up inside it
  door.position.set(DOOR.x, DOOR.h / 2, DOOR.z); room.add(door);
  const doorCol = solid(DOOR.x - DOOR.w / 2, 0, 14, DOOR.x + DOOR.w / 2, DOOR.h, 14.4);
  const home = { min: doorCol.min.clone(), max: doorCol.max.clone() };
  // a faint handprint on the hall side, a bright one inside
  const printOut = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: handprint('#e8c040'), transparent: true, opacity: 0.18, depthWrite: false }));
  printOut.position.set(0.35, 1.3 - DOOR.h / 2, -0.185); printOut.rotation.y = Math.PI; door.add(printOut);
  const printIn = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: handprint('#ffd040'), transparent: true, opacity: 0.85, depthWrite: false }));
  printIn.position.set(DOOR.x + 1.3, 1.3, 14.62); room.add(printIn);
  box(DOOR.x + 1.05, 1.05, 14.4, DOOR.x + 1.55, 1.55, 14.6, dark, false);   // a plate behind the inside print
  // the inner side of the front wall (the hall wall is only 0.4 thick)
  box(x0, 0, 14.4, DOOR.x - 0.8, h, 14.6, wall); box(DOOR.x + 0.8, 0, 14.4, x1, h, 14.6, wall); box(DOOR.x - 0.8, DOOR.h, 14.4, DOOR.x + 0.8, h, 14.6, wall);

  // ---- The trophy wall (back wall) ----
  const sign = canvasPlane(4.6, 0.7, 1024);
  sign.m.position.set((x0 + x1) / 2, 3.55, z1 - 0.03); sign.m.rotation.y = Math.PI; room.add(sign.m);
  const shelfM = L(0x3a2410);
  const cupGeo = trophyGeo();
  const trophies = TROPHIES.map(([id, label], k) => {
    const col = k % 3, row = Math.floor(k / 3);
    const x = 7.2 + col * 2.4, y = 0.95 + (2 - row) * 0.85;
    box(x - 0.8, y - 0.06, z1 - 0.45, x + 0.8, y, z1, shelfM, false);
    const cup = new THREE.Mesh(cupGeo, L(0x404040)); cup.position.set(x, y, z1 - 0.25); room.add(cup);
    const plaque = canvasPlane(1.1, 0.22, 384);
    plaque.m.position.set(x, y - 0.16, z1 - 0.46); plaque.m.rotation.y = Math.PI; room.add(plaque.m);
    return { id, label, cup, plaque };
  });
  const goldCup = L(0xffc830, { emissive: 0x6a4800 }), greyCup = L(0x3a3a3e);

  // ---- The control desk (left wall) ----
  box(x0, 0, 16, x0 + 0.9, 1.0, 22, dark);
  box(x0, 1.0, 16, x0 + 0.95, 1.06, 22, gold, false);
  const deskSign = canvasPlane(4.2, 0.5, 1024);
  deskSign.g.fillStyle = '#100818'; deskSign.g.fillRect(0, 0, 1024, 122); deskSign.g.fillStyle = '#ffd040'; deskSign.g.font = 'bold 78px sans-serif'; deskSign.g.textAlign = 'center'; deskSign.g.fillText('CONTROL DESK', 512, 88); deskSign.tex.needsUpdate = true;
  deskSign.m.position.set(x0 + 0.03, 2.4, 19); deskSign.m.rotation.y = Math.PI / 2; room.add(deskSign.m);
  const buttons = BUTTONS.map((k, i) => {
    const z = 16.7 + i * 1.15;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 24), dark); base.position.set(x0 + 0.5, 1.1, z); room.add(base);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 24), new THREE.MeshLambertMaterial({ color: BUTTON_COLOR[k], emissive: BUTTON_COLOR[k], emissiveIntensity: 0.35 }));
    cap.position.set(x0 + 0.5, 1.17, z); room.add(cap);
    const lab = canvasPlane(0.9, 0.22, 320);
    lab.g.fillStyle = '#100818'; lab.g.fillRect(0, 0, 320, 78); lab.g.fillStyle = '#fff'; lab.g.font = 'bold 44px sans-serif'; lab.g.textAlign = 'center'; lab.g.fillText(BUTTON_LABEL[k], 160, 56); lab.tex.needsUpdate = true;
    lab.m.position.set(x0 + 0.03, 1.55, z); lab.m.rotation.y = Math.PI / 2; room.add(lab.m);
    return { k, cap, top: W(x0 + 0.5, 1.21, z), latch: false, down: 0 };
  });

  // ---- Coin rain (in the hall; each player collects their own) ----
  const coinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.025, 18);
  const coinMat = new THREE.MeshLambertMaterial({ color: 0xffc830, emissive: 0x6a4800 });
  let coins = [];   // { m, v, landed, t }

  const st = { open: 0, openT: 0, drawnKey: '' };
  return {
    room, door, buttons, trophies, st, printOut,
    get coins() { return coins; },
    // In the hall, the outside handprint (world coords).
    printWorld: () => W(DOOR.x + 0.35, 1.3, 13.8),
    insidePrintWorld: () => W(DOOR.x + 1.3, 1.3, 14.62),
    inside: (p) => { const x = p.x - O.x, z = p.z - O.z; return x > x0 && x < x1 && z > 14.4 && z < z1; },
    open() { st.openT = OPEN_TIME; },
    // info: { escapes, lab, elev, mvm, grav, race, hoops, range, cannon (numbers or null), coins, name, fmt: { id -> text } }
    drawTrophies(info) {
      const key = JSON.stringify(info);
      if (key === st.drawnKey) return;
      st.drawnKey = key;
      for (const t of trophies) {
        const v = info[t.id], done = !!v;
        t.cup.material = done ? goldCup : greyCup;
        const g = t.plaque.g, w = t.plaque.c.width, hh = t.plaque.c.height;
        g.fillStyle = done ? '#2a1c06' : '#141418'; g.fillRect(0, 0, w, hh);
        g.strokeStyle = done ? '#ffd040' : '#555'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, hh - 4);
        g.textAlign = 'center'; g.fillStyle = done ? '#ffd040' : '#888';
        g.font = 'bold 22px sans-serif'; g.fillText(t.label, w / 2, 28);
        g.font = 'bold 26px sans-serif'; g.fillStyle = done ? '#ffffff' : '#666'; g.fillText(done ? (info.fmt?.[t.id] || String(v)) : 'not yet', w / 2, 62);
        t.plaque.tex.needsUpdate = true;
      }
      const g = sign.g, w = sign.c.width, hh = sign.c.height;
      g.fillStyle = '#100818'; g.fillRect(0, 0, w, hh);
      g.strokeStyle = '#ffd040'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, hh - 8);
      g.textAlign = 'center'; g.fillStyle = '#ffd040'; g.font = 'bold 60px sans-serif';
      g.fillText(`\u2605 ${info.name || 'CREATOR'}'S ROOM \u2605`, w / 2, 70);
      g.font = 'bold 40px sans-serif'; g.fillStyle = '#fff';
      g.fillText(`${info.coins} COINS  \u00b7  ${TROPHIES.filter(([id]) => info[id]).length}/${TROPHIES.length} TROPHIES`, w / 2, 130);
      sign.tex.needsUpdate = true;
    },
    // Rain coins down over the hall around a point (hub-local x, z).
    rain(n = 24) {
      for (const c of coins) group.remove(c.m);
      coins = [];
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(coinGeo, coinMat);
        m.position.set((Math.random() - 0.5) * 24, 8 + Math.random() * 4, (Math.random() - 0.5) * 20);
        m.rotation.set(Math.random() * 3, 0, Math.random() * 3);
        group.add(m);
        coins.push({ m, v: -1 - Math.random() * 2, landed: false, t: 30 });
      }
    },
    // s: { dt, t, isDev, hands: [world | null], head (world), floorAt(localPos) -> y }
    // Returns { open: 'me' | 'denied' | null, press: button key | null, picked: n }.
    update(s) {
      const out = { open: null, press: null, picked: 0 };
      // The door.
      const touch = (p) => s.hands.some((hp) => hp && hp.distanceTo(p) < 0.16);
      if (st.openT <= 0 && touch(this.printWorld())) {
        if (s.isDev) { st.openT = OPEN_TIME; out.open = 'me'; }
        else if (performance.now() - (st.deniedAt || 0) > 1500) { st.deniedAt = performance.now(); out.open = 'denied'; }
      }
      // inside: the gold handprint opens it for anyone (nobody gets locked in)
      if (st.openT <= 0 && touch(this.insidePrintWorld())) { st.openT = OPEN_TIME; out.open = 'inside'; }
      if (st.openT > 0) {
        // keep it open while someone stands in the doorway
        const hx = s.head.x - O.x, hz = s.head.z - O.z;
        if (Math.abs(hx - DOOR.x) < 1 && hz > 13.2 && hz < 15.4) st.openT = Math.max(st.openT, 1);
        st.openT -= s.dt;
      }
      const want = st.openT > 0 ? 1 : 0;
      st.open += Math.sign(want - st.open) * Math.min(Math.abs(want - st.open), s.dt * 1.2);
      const lift = st.open * (DOOR.h - 0.05);
      door.position.y = DOOR.h / 2 + lift;
      doorCol.min.y = home.min.y + lift; doorCol.max.y = home.max.y + lift;
      printOut.material.opacity = s.isDev ? 0.35 + 0.15 * Math.sin(s.t * 3) : 0.14;

      // Buttons (anyone inside can press them, only the maker's game acts on them).
      for (const b of buttons) {
        const pressed = s.hands.some((hp) => hp && hp.distanceTo(b.top) < 0.12 && hp.y < b.top.y + 0.06);
        b.down += ((pressed ? 1 : 0) - b.down) * Math.min(1, s.dt * 20);
        b.cap.position.y = 1.17 - b.down * 0.05;
        if (pressed && !b.latch) { b.latch = true; out.press = b.k; }
        if (!pressed && b.down < 0.2) b.latch = false;
      }

      // Coins: fall, land, spin, get picked up.
      for (const c of coins) {
        c.t -= s.dt;
        if (!c.landed) {
          c.v -= 9.8 * s.dt; c.m.position.y += c.v * s.dt; c.m.rotation.x += s.dt * 5;
          const fy = s.floorAt(c.m.position) + 0.12;
          if (c.m.position.y <= fy) { c.m.position.y = fy; c.landed = true; c.m.rotation.set(Math.PI / 2, 0, 0); }
        } else c.m.rotation.z += s.dt * 3;
        const wp = W(c.m.position.x, c.m.position.y, c.m.position.z);
        if (s.hands.some((hp) => hp && hp.distanceTo(wp) < 0.25) || (s.head && Math.hypot(s.head.x - wp.x, s.head.z - wp.z) < 0.35 && s.head.y - wp.y < 1.9)) { c.t = -1; out.picked++; }
      }
      const gone = coins.filter((c) => c.t <= 0);
      for (const c of gone) group.remove(c.m);
      if (gone.length) coins = coins.filter((c) => c.t > 0);
      return out;
    },
  };
}
