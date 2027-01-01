// HUSH: THE GAUNTLET (build 162, the player's drawing): an obstacle course through the door in
// the back (north) wall of the spawn lobby. Over a pit of pink goo:
//   1. stepping stones,   2. a balance beam with two swinging heart hammers,
//   3. bobbing platforms, 4. a climbing wall up to the FINISH.
// Fall in the goo or get hit by a hammer: back to the last checkpoint. A timer runs from the
// start line to the finish; finishing pays coins (more for a new best time).
// Built in hub-local metres (origin O) inside the hub group.
import * as THREE from '../lib/three/three.module.js';
import { decorator, lam, glow, wallpaper, RED, HOT, PINK, CREAM } from './valentine.js';

export const G = { x0: -9, x1: 9, z0: -137, z1: -62.4, h: 13 };
const START_Z = -70, FINISH_Z = -131, TOP = 6;
const CHECKPOINTS = [[-66, -62.4, -70], [-88, -86, -90], [-104, -102, -106], [-123, -121, -125.2]];   // [spawn z, z from, z to]
export const GAUNTLET_COINS = 3, GAUNTLET_BEST_COINS = 5;

export function buildGauntlet(group, O, colliders, host) {
  const D = decorator(group, O, colliders);
  const { box, mesh } = D;
  const wall = new THREE.MeshLambertMaterial({ map: wallpaper([8, 1.6]) });
  const stone = lam(0xffffff), stoneTop = lam(RED), beamM = lam(HOT), dark = lam(0x5a2a3a);
  // ---- Room ----
  // (build 163: it's OPEN, right on the lobby floor: no walls or roof, just a trench of goo with
  // red sides that you look down into from the lobby floor either side)
  box(G.x0 - 0.3, -3.6, G.z0, G.x0, 0, START_Z, wall); box(G.x1, -3.6, G.z0, G.x1 + 0.3, 0, START_Z, wall);
  box(G.x0 - 0.3, -3.6, G.z0 - 0.3, G.x1 + 0.3, 0, G.z0, wall);
  for (const x of [G.x0 - 0.15, G.x1 + 0.15]) box(x - 0.15, 0, G.z0, x + 0.15, 0.5, START_Z, lam(0xffffff));   // a low white rim to stop you walking in by accident
  // the goo pit under everything, and a floor under the goo to land on
  box(G.x0, -3.6, G.z0, G.x1, -3.0, START_Z, dark);
  const goo = new THREE.Mesh(new THREE.PlaneGeometry(G.x1 - G.x0, START_Z - G.z0), new THREE.MeshPhongMaterial({ color: 0xff5aa8, emissive: 0x501030, shininess: 90, transparent: true, opacity: 0.92 }));
  goo.rotation.x = -Math.PI / 2; goo.position.set(0, -2.5, (START_Z + G.z0) / 2); group.add(goo);
  // ---- Start pad ----
  box(G.x0, -1, START_Z, G.x1, 0, G.z1, lam(0xfff0f4));
  box(G.x0, 0, START_Z - 0.01, G.x1, 0.02, START_Z + 0.35, glow(0xffffff), false);                  // start line
  for (let x = G.x0; x < G.x1; x += 0.7) box(x, 0.021, START_Z, x + 0.35, 0.025, START_Z + 0.35, glow(0x1a1a1a), false);
  D.arch(0, G.z1 + 0.5, 10, 7.5);
  D.sign('THE GAUNTLET', 7, 1.4, 0, 8.6, G.z1 + 0.5, 0, { fg: '#ffffff', bg: '#d01838', border: '#ffd0e0' });
  const platform = (z0, z1, x0 = -3.5, x1 = 3.5, y = 0) => { box(x0, y - 3, z1, x1, y - 0.2, z0, stone); box(x0, y - 0.2, z1, x1, y, z0, stoneTop); };
  // ---- 1: stepping stones ----
  const stones = [[-1.5, -71.6], [1.2, -74.3], [-0.9, -77.0], [1.6, -79.7], [-1.3, -82.4], [0.4, -85.0]];
  for (const [x, z] of stones) { box(x - 0.75, -3, z - 0.75, x + 0.75, -0.2, z + 0.75, stone); const top = box(x - 0.78, -0.2, z - 0.78, x + 0.78, 0, z + 0.78, stoneTop); D.heart(x, 0.02, z, 0.45, HOT).rotation.x = -Math.PI / 2; }
  platform(CHECKPOINTS[1][1], CHECKPOINTS[1][2]);
  // ---- 2: balance beam and two swinging heart hammers ----
  box(-0.3, -3, -102, 0.3, -0.15, -90, stone); box(-0.32, -0.15, -102, 0.32, 0, -90, beamM);
  const hammers = [];
  for (const [z, ph] of [[-94, 0], [-98, Math.PI]]) {
    const piv = new THREE.Group(); piv.position.set(0, 8, z); group.add(piv);
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.4, 6), lam(0xdddddd), 0, -3.2, 0, piv);
    const head = D.heart(0, -6.8, 0, 0.75, RED, 0, 0x300008); piv.add(head);
    mesh(new THREE.BoxGeometry(18, 0.3, 0.3), lam(0xffffff), 0, 8.1, z);
    hammers.push({ piv, ph, head });
  }
  platform(CHECKPOINTS[2][1], CHECKPOINTS[2][2]);
  // ---- 3: bobbing platforms ----
  const bobbers = [];
  for (const [x, z, ph] of [[-1.2, -107.6, 0], [1.2, -111, 1.6], [-1.0, -114.4, 3.2], [1.0, -117.8, 4.8]]) {
    const top = box(x - 1.05, -0.25, z - 1.05, x + 1.05, 0, z + 1.05, stoneTop);
    const col = colliders[colliders.length - 1];
    const under = mesh(new THREE.BoxGeometry(1.9, 0.5, 1.9), stone, x, -0.5, z);
    bobbers.push({ top, under, col, ph, x, z });
  }
  platform(CHECKPOINTS[3][1], CHECKPOINTS[3][2]);
  // ---- 4: the climbing wall, up to the finish ----
  const WZ = -125.2;
  box(-4.5, 0, WZ - 0.4, 4.5, TOP, WZ, lam(0xf7bcd4));
  const holdCols = [RED, 0xffd040, 0x40b0ff, 0x50d060, HOT, 0xa060ff];
  for (let i = 0; i < 46; i++) { const x = -4 + ((i * 37) % 80) / 10, y = 0.45 + ((i * 53) % 55) / 10; if (y > TOP - 0.2) continue; box(x - 0.18, y - 0.07, WZ, x + 0.18, y + 0.07, WZ + 0.2, lam(holdCols[i % holdCols.length])); }
  box(-4.5, TOP - 0.3, -137, 4.5, TOP, WZ - 0.4, lam(0xfff0f4));                                      // the top
  box(-4.5, TOP - 0.3 - 2.7, -137, 4.5, TOP - 0.3, WZ - 0.4, stone, false);
  box(-4.5, TOP, WZ - 0.42, 4.5, TOP + 0.15, WZ - 0.3, lam(0xffd040), false);                         // a lip to grab
  // FINISH arch and a golden heart
  D.arch(0, FINISH_Z, 6, 4.5).position.y = TOP;
  D.sign('FINISH', 3.2, 0.8, 0, TOP + 4.9, FINISH_Z, 0, { fg: '#ffffff', bg: '#d01838', border: '#ffd040' });
  const trophy = D.heart(0, TOP + 1.6, -135, 0.6, 0xffc830, 0, 0x5a3800);
  // a pad that takes you back to the lobby
  const PAD = { x: 0, z: -135.8 };
  mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 24), glow(0xff80b0), PAD.x, TOP + 0.03, PAD.z);
  D.sign('BACK TO LOBBY', 2, 0.45, 0, TOP + 0.9, -136.95, 0, { fg: '#d01838' });
  // signs for each part
  D.sign('1  STEPPING STONES', 3, 0.5, G.x0 - 0.35, 1.2, -78, Math.PI / 2);
  D.sign('2  DODGE THE HAMMERS', 3, 0.5, G.x0 - 0.35, 1.2, -96, Math.PI / 2);
  D.sign('3  BOUNCY HOPS', 3, 0.5, G.x0 - 0.35, 1.2, -112, Math.PI / 2);
  D.sign('4  CLIMB!', 3, 0.5, G.x0 - 0.35, 1.2, -123, Math.PI / 2);
  for (const [, z0] of CHECKPOINTS.slice(1)) D.sign('CHECKPOINT', 1.8, 0.4, G.x1 - 0.02, 1.5, z0 - 2, -Math.PI / 2, { fg: '#ffffff', bg: '#e8407a', border: '#ffffff' });
  // decorations
  for (let z = -66; z > -136; z -= 7) { D.balloon(G.x0 + 0.8, 5 + (z % 3), z, z % 2 ? RED : HOT); D.balloon(G.x1 - 0.8, 5.5 - (z % 3), z - 3, z % 2 ? PINK : RED); }
  for (let z = -64; z > -136; z -= 10) D.lights(new THREE.Vector3(G.x0, 13.6, z), new THREE.Vector3(G.x1, 13.6, z - 4), 18, 1.2);
  for (const z of [-75, -100, -125]) { const l = new THREE.PointLight(0xffc8dc, 2.2, 30, 1.2); l.position.set(0, 10, z); group.add(l); }
  // the timer board by the start
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 256;
  const btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace;
  const board = mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshBasicMaterial({ map: btex }), G.x1 - 0.6, 2.4, -66); board.rotation.y = -Math.PI / 2;
  box(G.x1 - 0.55, 0, -66.1, G.x1 - 0.45, 3.2, -65.9, lam(0xffffff));   // its post
  let best = parseFloat(localStorage.getItem('hush-gauntlet-best')) || 0;
  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  const draw = (time) => {
    const g = bc.getContext('2d');
    g.fillStyle = '#fff0f4'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#e8407a'; g.lineWidth = 12; g.strokeRect(6, 6, 500, 244);
    g.fillStyle = '#d01838'; g.textAlign = 'center'; g.font = 'bold 44px sans-serif'; g.fillText('THE GAUNTLET', 256, 62);
    g.font = 'bold 64px monospace'; g.fillStyle = '#2a1020'; g.fillText(time == null ? '-:--.-' : fmt(time), 256, 145);
    g.font = 'bold 34px sans-serif'; g.fillStyle = '#b0285a'; g.fillText(best ? 'BEST ' + fmt(best) : 'NO BEST TIME YET', 256, 215);
    btex.needsUpdate = true;
  };
  draw(null);

  let cp = 0, running = false, time = 0, drawT = 0, done = false;
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const back = (why) => { const z = CHECKPOINTS[cp][0]; host.teleport(W(0, 0, z)); host.sound?.whoosh?.(); host.pulse?.(0, 0.6, 150); host.pulse?.(1, 0.6, 150); host.toast?.(why); };
  return {
    group, G,
    // head: world head position; hands: world hand positions (or null). Call only in the hub.
    update(dt, t, head, hands) {
      // moving parts
      for (const h of hammers) h.piv.rotation.z = Math.sin(t * 1.5 + h.ph) * 1.05;
      for (const b of bobbers) { const y = Math.sin(t * 1.2 + b.ph) * 0.85; b.top.position.y = y - 0.125; b.under.position.y = y - 0.5; b.col.min.y = O.y + y - 0.25; b.col.max.y = O.y + y; }
      trophy.rotation.y = t * 1.5;
      const lx = head.x - O.x, ly = head.y - O.y, lz = head.z - O.z;
      if (lz > G.z1 || lx < G.x0 || lx > G.x1) { if (running) { running = false; draw(null); } return; }
      // checkpoints
      for (let i = CHECKPOINTS.length - 1; i > cp; i--) { const [, a, b] = CHECKPOINTS[i]; if (lz < a && lz > b && ly > -0.5) { cp = i; host.sound?.beep?.(1200, 0.08, 0.06); host.toast?.('CHECKPOINT ' + i); break; } }
      if (!running && !done && lz < START_Z && lz > START_Z - 2 && ly > -0.5) { running = true; time = 0; cp = 0; host.sound?.beep?.(880, 0.1, 0.08); }
      if (lz > START_Z + 0.5) { done = false; if (cp !== 0 && !running) cp = 0; }
      if (running) { time += dt; drawT -= dt; if (drawT <= 0) { drawT = 0.2; draw(time); } }
      // fell in the goo
      if (ly < -1.3) { back('SPLAT! Back to the checkpoint'); return; }
      // hammers
      const pts = [head, ...(hands || []).filter(Boolean)];
      for (const h of hammers) { const hp = h.head.getWorldPosition(_v); if (pts.some((p) => p.distanceTo(hp) < 0.95)) { host.sound?.thud?.(); back('BONK! A hammer got you'); return; } }
      // the finish
      if (running && lz < FINISH_Z && ly > TOP - 0.5) {
        running = false; done = true;
        const isBest = !best || time < best;
        if (isBest) { best = time; localStorage.setItem('hush-gauntlet-best', String(best)); }
        draw(time);
        host.earn?.(GAUNTLET_COINS + (isBest ? GAUNTLET_BEST_COINS : 0), isBest ? 'GAUNTLET BEST TIME' : 'GAUNTLET');
        host.announce?.(['YOU BEAT THE GAUNTLET!', 'Time ' + fmt(time) + (isBest ? '  NEW BEST!' : '')], 4, '#ff4080');
        host.sound?.chime?.();
      }
      // back to the lobby
      if (ly > TOP - 0.5 && Math.hypot(lx - PAD.x, lz - PAD.z) < 0.8) { cp = 0; done = false; host.teleport(W(0, 0, G.z1 + 4)); host.sound?.whoosh?.(); }
    },
  };
}
const _v = new THREE.Vector3();
