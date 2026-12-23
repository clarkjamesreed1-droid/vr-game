// HUSH: the lobby. Old wallpaper, a wall of vote posters you poke with your
// hand, and a header showing what's being voted on. Built far away from the
// maps (x = +200 m) in the same scene, so travelling there is a teleport.
import * as THREE from '../lib/three/three.module.js';
import { cutWall, addView } from './hangout.js';
import { placeProps, mergeByMaterial } from './map.js';
import { buildTerminal } from './terminal.js';

export const LOBBY_ORIGIN = new THREE.Vector3(200, 0, 0);
export const MONSTER_DOOR_Z = -5; // doorway in the west wall
const HALF = 14;      // build 112: room is 28 x 28 m (3x the floor of the 16 x 16 m one)
export const LOBBY_HALF = HALF;
export const LOBBY_GROW = HALF - 8;   // how far each wall moved out in build 112 (things on a wall move with it)
const E = LOBBY_GROW;
// Build 114: a wall splits the lobby into two rooms (posters north, the door
// to the hub south): a big open doorway, and a window you can smash through.
export const DIVIDER_Z = 3, DIVIDER_T = 0.3;
export const LOBBY_DOORWAY = { x0: -8.5, x1: -3.5, y1: 6 };
export const LOBBY_GLASS = { x0: 4.5, x1: 7.5, y0: 0.9, y1: 3.0 };
// Build 116: a huge jagged hole in the poster room's floor. Where it leads is
// still to be decided: for now you fall into the dark and land back here.
export const HOLE_C = { x: 6.5, z: -7 }, HOLE_DEPTH = 30;
const HOLE_R = [1, 0.9, 1.06, 0.84, 1.0, 1.1, 0.88, 1.03, 0.79, 0.98, 1.07, 0.86, 1.0, 0.93, 1.12, 0.85, 1.01, 0.95, 1.05, 0.89];
export const HOLE_POLY = HOLE_R.map((r, k) => { const a = (k / HOLE_R.length) * Math.PI * 2; return [HOLE_C.x + Math.cos(a) * 3.3 * r * 1.15, HOLE_C.z + Math.sin(a) * 3.1 * r]; });
export function inHolePoly(x, z) {
  let inside = false;
  for (let i = 0, j = HOLE_POLY.length - 1; i < HOLE_POLY.length; j = i++) {
    const [xi, zi] = HOLE_POLY[i], [xj, zj] = HOLE_POLY[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export const MONSTER_ROOM = { at: new THREE.Vector3(-HALF - 0.3, 0, MONSTER_DOOR_Z), rotY: -Math.PI / 2 };
const HEIGHT = 9;     // build 113: a high ceiling (was 4.5 m)
export const LOBBY_HEIGHT = HEIGHT;
const T = 0.3;        // wall thickness
export const POSTER_W = 1.2, POSTER_H = 1.65, POSTER_Y = 1.25;   // (the escape lobby's posters)
// Build 113: the vote posters here are 5 times bigger (5x the area), bottom
// edge low enough to poke.
const BIG = Math.sqrt(5), BP_W = POSTER_W * BIG, BP_H = POSTER_H * BIG, BP_Y = 0.2 + BP_H / 2, BP_GAP = BP_W + 0.35;
const SLOT_X = [-3.2, -1.6, 0, 1.6, 3.2];   // up to 5 posters (spread out to fit how many there are)

const V2 = (x, y) => new THREE.Vector2(x, y);

// The rough rock shaft under the hole, getting darker the deeper it goes,
// with broken floorboards hanging over the edge.
function buildHoleShaft(group) {
  const N = HOLE_POLY.length, rings = [0, -1, -2.5, -5, -9, -15, -22, -HOLE_DEPTH];
  let r = 4242; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const pos = [], col = [], uv = [], idx = [];
  rings.forEach((y, ri) => {
    const dark = Math.pow(Math.max(0, 1 - (-y) / 5), 1.6);   // black a few metres down: it looks bottomless
    for (let k = 0; k <= N; k++) {
      const [px, pz] = HOLE_POLY[k % N], dx = px - HOLE_C.x, dz = pz - HOLE_C.z, len = Math.hypot(dx, dz);
      const j = ri === 0 || k === N ? 0 : (rnd() - 0.4) * 0.5;   // bumpy rock (never inside the edge at the top)
      const kk = k === N ? 0 : j;
      pos.push(px + (dx / len) * kk, y, pz + (dz / len) * kk);
      const c = 0.9 * dark; col.push(c, c, c);
      uv.push(k / N * 8, -y / 3);
    }
  });
  const W = N + 1;
  for (let ri = 0; ri < rings.length - 1; ri++) for (let k = 0; k < N; k++) {
    const a = ri * W + k, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const rockTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#3a3634'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { const v = 30 + Math.random() * 50; g.fillStyle = `rgba(${v},${v - 4},${v - 8},0.6)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 1 + Math.random() * 4); }
    g.strokeStyle = 'rgba(10,8,8,0.6)'; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 30; y += Math.random() * 20; g.lineTo(x, y); } g.stroke(); }
  }).tex;
  rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping;
  group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: rockTex, vertexColors: true, side: THREE.DoubleSide })));
  // Pitch black at the bottom.
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(6, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  bottom.rotation.x = -Math.PI / 2; bottom.position.set(HOLE_C.x, -HOLE_DEPTH + 0.5, HOLE_C.z); group.add(bottom);
  // The broken edge: snapped floorboards hanging down into the hole, and a
  // torn dark lip of the floor's underside.
  const tmp = new THREE.Group();
  const board = new THREE.MeshLambertMaterial({ color: 0x2e2f31 }), under = new THREE.MeshLambertMaterial({ color: 0x1a1612 });
  for (let k = 0; k < N; k++) {
    const [ax, az] = HOLE_POLY[k], [bx, bz] = HOLE_POLY[(k + 1) % N];
    const len = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.25, 0.06), under);   // the cut edge of the floor
    lip.position.set(mx, -0.13, mz); lip.rotation.y = -Math.atan2(bz - az, bx - ax); tmp.add(lip);
    if (k % 3 === 0) {   // a snapped board bent down over the edge
      const ox = HOLE_C.x - mx, oz = HOLE_C.z - mz, ol = Math.hypot(ox, oz);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.9).translate(0, 0, 0.45), board);
      b.position.set(mx, -0.02, mz); b.rotation.order = 'YXZ'; b.rotation.y = Math.atan2(ox / ol, oz / ol); b.rotation.x = 0.6 + rnd() * 0.6;
      tmp.add(b);
    }
  }
  mergeByMaterial(tmp, group);
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, canvas: c };
}

// Faded, stained, peeling old wallpaper.
function wallpaper() {
  const { tex } = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, w, h);   // grey (build 113)
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(40,40,40,0.18)'; g.fillRect(x, 0, 10, h); }
    g.fillStyle = 'rgba(190,190,190,0.25)';
    for (let y = 16; y < h; y += 48) for (let x = 21; x < w; x += 32) {
      g.beginPath(); g.ellipse(x, y + ((x / 32) % 2) * 24, 5, 9, 0, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 6; i++) { // water stains
      const gr = g.createRadialGradient(0, 0, 2, 0, 0, 40);
      gr.addColorStop(0, 'rgba(30,30,30,0.3)'); gr.addColorStop(1, 'rgba(30,30,30,0)');
      g.save(); g.translate(Math.random() * w, Math.random() * h); g.scale(1, 1.8);
      g.fillStyle = gr; g.fillRect(-40, -40, 80, 80); g.restore();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function floorTex() {
  const { tex } = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#3c3d3f'; g.fillRect(0, 0, w, h);   // dark grey (build 113)
    g.strokeStyle = 'rgba(15,15,15,0.55)';
    for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(20,20,20,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

// ---- Poster icons -----------------------------------------------------------
// Pale monster face: grey skull, glowing white eyes, gaping toothed mouth.
function paleFace(g, x, y, s) {
  g.fillStyle = '#9a96a0';
  g.beginPath(); g.ellipse(x, y, 42 * s, 58 * s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#050405';
  for (const dx of [-16, 16]) { g.beginPath(); g.ellipse(x + dx * s, y - 14 * s, 11 * s, 9 * s, 0, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.ellipse(x, y + 26 * s, 16 * s, 26 * s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  for (const dx of [-16, 16]) { g.beginPath(); g.arc(x + dx * s, y - 14 * s, 3.5 * s, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#d8d2c0';
  for (let k = -2; k <= 2; k++) {
    g.beginPath(); g.moveTo(x + k * 6 * s - 3 * s, y + 2 * s); g.lineTo(x + k * 6 * s + 3 * s, y + 2 * s); g.lineTo(x + k * 6 * s, y + 12 * s); g.fill();
    g.beginPath(); g.moveTo(x + k * 6 * s - 3 * s, y + 50 * s); g.lineTo(x + k * 6 * s + 3 * s, y + 50 * s); g.lineTo(x + k * 6 * s, y + 40 * s); g.fill();
  }
  // Long clawed fingers gripping the head.
  g.strokeStyle = '#8a8690'; g.lineWidth = 5 * s; g.lineCap = 'round';
  for (const side of [-1, 1]) for (let f = 0; f < 4; f++) {
    g.beginPath(); g.moveTo(x + side * 70 * s, y + 40 * s);
    g.quadraticCurveTo(x + side * 60 * s, y - 30 * s, x + side * (30 + f * 6) * s, y - (50 + f * 8) * s); g.stroke();
  }
}

const ICONS = {
  hall(g, cx, cy) {
    g.fillStyle = '#c9b65e'; g.fillRect(cx - 130, cy - 100, 260, 200);
    g.fillStyle = '#5a4f22'; g.fillRect(cx - 30, cy - 35, 60, 75);
    g.strokeStyle = '#3a3210'; g.lineWidth = 3;
    for (const [x, y] of [[-130, -100], [130, -100], [-130, 100], [130, 100]]) {
      g.beginPath(); g.moveTo(cx + x, cy + y); g.lineTo(cx + Math.sign(x) * 30, cy + (y < 0 ? -35 : 40)); g.stroke();
    }
    g.fillStyle = '#fff6d0'; g.fillRect(cx - 40, cy - 92, 80, 10);
  },
  mimic(g, cx, cy) {
    // Two players that look the same... but one has a grin full of teeth.
    for (const [dx, fake] of [[-62, false], [62, true]]) {
      const x = cx + dx;
      g.fillStyle = '#6a4a30'; g.beginPath(); g.arc(x, cy - 10, 52, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d8b890'; g.beginPath(); g.ellipse(x, cy, 34, 30, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#6a4a30'; g.fillRect(x - 40, cy + 40, 80, 60);
      g.fillStyle = fake ? '#ff2020' : '#1a1410';
      for (const ex of [-14, 14]) { g.beginPath(); g.arc(x + ex, cy - 10, 6, 0, Math.PI * 2); g.fill(); }
      if (fake) {
        g.fillStyle = '#1a0606'; g.beginPath(); g.ellipse(x, cy + 14, 22, 9, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + k * 6 - 3, cy + 7); g.lineTo(x + k * 6 + 3, cy + 7); g.lineTo(x + k * 6, cy + 15); g.fill(); }
      } else { g.strokeStyle = '#1a1410'; g.lineWidth = 3; g.beginPath(); g.arc(x, cy + 6, 10, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    }
    g.fillStyle = '#ff3030'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.fillText('?', cx, cy - 70);
  },
  infection(g, cx, cy) {
    g.fillStyle = '#3cbf3c';
    g.beginPath(); g.arc(cx, cy - 10, 70, 0, Math.PI * 2); g.fill();
    for (const dx of [-40, 0, 35]) { g.fillRect(cx + dx - 8, cy + 30, 16, 50 + (dx === 0 ? 30 : 0)); }
    paleFace(g, cx, cy - 10, 0.75);
  },
  workshop(g, cx, cy) {
    // Little workshop house with a snowy roof, a lit window and a tree.
    g.fillStyle = '#7a2a1a'; g.fillRect(cx - 95, cy - 20, 150, 110);
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(cx - 115, cy - 15); g.lineTo(cx - 20, cy - 95); g.lineTo(cx + 75, cy - 15); g.fill();
    g.fillStyle = '#ffd860'; g.fillRect(cx - 70, cy + 10, 40, 35);
    g.fillStyle = '#3a1a0a'; g.fillRect(cx - 10, cy + 30, 40, 60);
    g.fillStyle = '#1a5a24';
    for (const [w, y] of [[60, 70], [48, 30], [34, -5]]) { g.beginPath(); g.moveTo(cx + 95 - w, cy + y); g.lineTo(cx + 95, cy + y - 55); g.lineTo(cx + 95 + w, cy + y); g.fill(); }
    g.fillStyle = '#ffe060'; g.beginPath(); g.arc(cx + 95, cy - 62, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; for (let i = 0; i < 18; i++) g.fillRect(cx - 120 + ((i * 53) % 240), cy - 110 + ((i * 37) % 200), 4, 4); // snow
  },
  labyrinth(g, cx, cy) {
    // A round stone maze seen from above, with a bull's head in the middle.
    g.fillStyle = '#2a2620'; g.fillRect(cx - 120, cy - 110, 240, 220);
    g.strokeStyle = '#a89a80'; g.lineWidth = 9; g.lineCap = 'butt';
    for (let r = 100, k = 0; r > 25; r -= 22, k++) {
      const gap = 0.5 + k * 1.7;
      g.beginPath(); g.arc(cx, cy, r, gap, gap + Math.PI * 1.75); g.stroke();
    }
    g.fillStyle = '#5a3a22'; g.beginPath(); g.ellipse(cx, cy + 4, 14, 17, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e8dcc0'; g.lineWidth = 4;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 9, cy - 8); g.quadraticCurveTo(cx + s * 30, cy - 10, cx + s * 26, cy - 30); g.stroke(); }
    g.fillStyle = '#ff3010'; for (const s of [-1, 1]) g.fillRect(cx + s * 6 - 2, cy - 2, 4, 4);
  },
  playplace(g, cx, cy) {
    // A play tower with a slide and a balcony, coloured balls, a dark doorway with eyes.
    g.fillStyle = '#20242c'; g.fillRect(cx - 115, cy - 100, 230, 200);
    g.fillStyle = '#3a5a8a'; g.fillRect(cx - 110, cy - 45, 220, 12);                 // balcony
    for (const x of [-60, 60]) { g.fillStyle = '#b8432e'; g.fillRect(cx + x - 6, cy - 33, 12, 113); }   // tower legs
    g.fillStyle = '#c8a030'; g.fillRect(cx - 60, cy - 75, 120, 42);                    // tower top
    g.fillStyle = '#2e6a40'; g.beginPath(); g.moveTo(cx + 60, cy - 40); g.quadraticCurveTo(cx + 105, cy + 10, cx + 110, cy + 80); g.lineTo(cx + 92, cy + 80); g.quadraticCurveTo(cx + 88, cy + 20, cx + 54, cy - 26); g.fill();   // slide
    const cols = ['#a83a30', '#3a5a9a', '#b89a30', '#3a8a50'];
    for (let i = 0; i < 26; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.arc(cx - 105 + ((i * 47) % 210), cy + 70 + ((i * 13) % 22), 8, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#05060a'; g.fillRect(cx - 22, cy - 25, 44, 60);
    g.fillStyle = '#ffffff'; g.fillRect(cx - 12, cy - 6, 6, 4); g.fillRect(cx + 6, cy - 6, 6, 4);
  },
  circus(g, cx, cy) {
    // A striped big top with a flag, and a bloody knife in front of it.
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e8dcc0' : '#b01818'; g.beginPath(); g.moveTo(cx - 110 + i * 27.5, cy + 80); g.lineTo(cx - 110 + (i + 1) * 27.5, cy + 80); g.lineTo(cx - 100 + (i + 1) * 25, cy - 10); g.lineTo(cx - 100 + i * 25, cy - 10); g.fill(); }
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b01818' : '#e8dcc0'; g.beginPath(); g.moveTo(cx - 100 + i * 25, cy - 10); g.lineTo(cx - 100 + (i + 1) * 25, cy - 10); g.lineTo(cx, cy - 85); g.fill(); }
    g.fillStyle = '#1a0a04'; g.beginPath(); g.moveTo(cx - 22, cy + 80); g.lineTo(cx, cy + 20); g.lineTo(cx + 22, cy + 80); g.fill();
    g.strokeStyle = '#3a2a20'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy - 85); g.lineTo(cx, cy - 115); g.stroke();
    g.fillStyle = '#ffd040'; g.beginPath(); g.moveTo(cx, cy - 115); g.lineTo(cx + 30, cy - 106); g.lineTo(cx, cy - 97); g.fill();
    g.save(); g.translate(cx + 80, cy + 40); g.rotate(-0.6);
    g.fillStyle = '#d8dce0'; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.lineTo(8, -70); g.quadraticCurveTo(4, -90, -8, -95); g.fill();
    g.fillStyle = '#8a0000'; g.fillRect(-6, -80, 12, 30);
    g.fillStyle = '#3a2010'; g.fillRect(-7, 0, 14, 34); g.restore();
  },
  forest(g, cx, cy) {
    // Night sky, a moon, black pine trees and two glowing eyes between them.
    g.fillStyle = '#0c1420'; g.fillRect(cx - 115, cy - 95, 230, 190);
    g.fillStyle = '#e8e4c8'; g.beginPath(); g.arc(cx + 60, cy - 55, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#04080a';
    for (const [x, s] of [[-85, 1], [-35, 1.3], [30, 1.15], [85, 0.95]]) {
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(cx + x, cy - 70 * s + k * 35 * s); g.lineTo(cx + x - 30 * s, cy - 20 * s + k * 35 * s); g.lineTo(cx + x + 30 * s, cy - 20 * s + k * 35 * s); g.fill(); }
      g.fillRect(cx + x - 5, cy + 60, 10, 35);
    }
    g.fillStyle = '#ff2a10'; g.fillRect(cx - 6, cy + 40, 6, 5); g.fillRect(cx + 6, cy + 40, 6, 5);
  },
  lab(g, cx, cy) {
    // A cracked glass tank with a pale shape inside, and a green flask.
    g.fillStyle = '#163a2a'; g.fillRect(cx - 90, cy - 90, 110, 180);
    g.strokeStyle = '#8ac0a0'; g.lineWidth = 6; g.strokeRect(cx - 90, cy - 90, 110, 180);
    g.fillStyle = '#d8d4c4'; g.beginPath(); g.ellipse(cx - 35, cy - 30, 22, 28, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(cx - 50, cy - 5, 30, 70);
    g.fillStyle = '#100'; g.fillRect(cx - 45, cy - 36, 7, 7); g.fillRect(cx - 30, cy - 36, 7, 7);
    g.strokeStyle = '#e0f0e8'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 10, cy - 70); g.lineTo(cx - 30, cy - 40); g.lineTo(cx - 15, cy - 20); g.stroke();
    g.fillStyle = '#40e080'; g.beginPath(); g.moveTo(cx + 55, cy - 10); g.lineTo(cx + 95, cy + 80); g.lineTo(cx + 15, cy + 80); g.fill();
    g.fillStyle = '#8ac0a0'; g.fillRect(cx + 45, cy - 50, 20, 42);
  },
  carnival(g, cx, cy) {
    // A ferris wheel against the night, and a clown's red nose.
    g.fillStyle = '#1a0c26'; g.fillRect(cx - 115, cy - 95, 230, 190);
    g.strokeStyle = '#c040ff'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy - 10, 70, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx + Math.cos(a) * 70, cy - 10 + Math.sin(a) * 70); g.stroke(); g.fillStyle = '#ffd040'; g.fillRect(cx + Math.cos(a) * 70 - 6, cy - 10 + Math.sin(a) * 70 - 4, 12, 10); }
    g.strokeStyle = '#806090'; g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx - 45, cy + 92); g.moveTo(cx, cy - 10); g.lineTo(cx + 45, cy + 92); g.stroke();
    g.fillStyle = '#e01010'; g.beginPath(); g.arc(cx + 80, cy + 60, 18, 0, Math.PI * 2); g.fill();
  },
  nvac(g, cx, cy) {
    // A numbered door, and a wardrobe with eyes peeking out between the slats.
    g.fillStyle = '#2a1a10'; g.fillRect(cx - 120, cy - 100, 240, 200);
    g.fillStyle = '#5a3a22'; g.fillRect(cx - 100, cy - 80, 80, 170);
    g.fillStyle = '#e8c070'; g.fillRect(cx - 82, cy - 70, 44, 20); g.fillStyle = '#2a1a10'; g.font = 'bold 18px serif'; g.textAlign = 'center'; g.fillText('042', cx - 60, cy - 54);
    g.fillStyle = '#c8a040'; g.beginPath(); g.arc(cx - 32, cy + 10, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4a2e1a'; g.fillRect(cx + 10, cy - 80, 100, 170);
    g.fillStyle = '#0a0604'; for (let y = cy - 66; y < cy + 80; y += 12) g.fillRect(cx + 18, y, 84, 4);
    g.fillStyle = '#ffffff'; for (const ex of [cx + 48, cx + 72]) { g.beginPath(); g.arc(ex, cy - 30, 4, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ff3020'; g.font = 'bold 22px sans-serif'; g.fillText('NO VACANCY', cx, cy + 108);
  },
  granny(g, cx, cy) {
    // A dark house with one lit window, and grandma's silhouette in it.
    g.fillStyle = '#0c0a10'; g.fillRect(cx - 115, cy - 95, 230, 190);
    g.fillStyle = '#2a2420'; g.fillRect(cx - 80, cy - 20, 160, 110);
    g.fillStyle = '#1a1412'; g.beginPath(); g.moveTo(cx - 95, cy - 20); g.lineTo(cx, cy - 85); g.lineTo(cx + 95, cy - 20); g.fill();
    g.fillStyle = '#e8a040'; g.fillRect(cx - 55, cy + 5, 40, 40);
    g.fillStyle = '#1a0c08'; g.beginPath(); g.arc(cx - 35, cy + 20, 8, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(cx - 35, cy + 11, 5, 0, Math.PI * 2); g.fill(); g.fillRect(cx - 44, cy + 26, 18, 19);
    g.fillStyle = '#ff2010'; g.fillRect(cx - 38, cy + 18, 2, 2); g.fillRect(cx - 33, cy + 18, 2, 2);
    g.fillStyle = '#3a2010'; g.fillRect(cx + 15, cy + 35, 30, 55);
    g.fillStyle = '#c8c0b0'; g.beginPath(); g.arc(cx + 70, cy - 60, 14, 0, Math.PI * 2); g.fill();
  },
  elevator(g, cx, cy) {
    // Elevator doors cracked open on darkness, a red eye, and the floor arrow.
    g.fillStyle = '#5a5a5a'; g.fillRect(cx - 80, cy - 80, 160, 170);
    g.fillStyle = '#080404'; g.fillRect(cx - 18, cy - 70, 36, 160);
    g.fillStyle = '#7a7a7a'; g.fillRect(cx - 76, cy - 70, 58, 160); g.fillRect(cx + 18, cy - 70, 58, 160);
    g.fillStyle = '#ff2010'; g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffb040'; g.beginPath(); g.moveTo(cx, cy - 108); g.lineTo(cx + 16, cy - 88); g.lineTo(cx - 16, cy - 88); g.fill();
  },
  one(g, cx, cy) { paleFace(g, cx, cy, 1.3); },
  two(g, cx, cy) { paleFace(g, cx - 75, cy, 0.85); paleFace(g, cx + 75, cy, 0.85); },
  eye(g, cx, cy) {
    // A big staring eye with motion lines beside it: it sees you when you move.
    g.fillStyle = '#f0ece0'; g.beginPath(); g.ellipse(cx, cy, 95, 55, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b01010'; g.beginPath(); g.arc(cx, cy, 42, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#000000'; g.beginPath(); g.ellipse(cx, cy, 10, 36, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2a1a08'; g.lineWidth = 8; g.beginPath(); g.ellipse(cx, cy, 95, 55, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ffd040'; g.lineWidth = 7;
    for (const dy of [-30, 0, 30]) { g.beginPath(); g.moveTo(cx - 150, cy + dy + 70); g.lineTo(cx - 115, cy + dy + 70); g.stroke(); }
  },
  sun(g, cx, cy) {
    g.fillStyle = '#ffd040'; g.beginPath(); g.arc(cx, cy, 50, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffb020'; g.lineWidth = 10;
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.moveTo(cx + Math.cos(a) * 65, cy + Math.sin(a) * 65); g.lineTo(cx + Math.cos(a) * 95, cy + Math.sin(a) * 95); g.stroke(); }
  },
  moon(g, cx, cy) {
    g.fillStyle = '#1a1c2a'; g.fillRect(cx - 110, cy - 110, 220, 220);
    g.fillStyle = '#e8e4c8'; g.beginPath(); g.arc(cx, cy, 60, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a1c2a'; g.beginPath(); g.arc(cx + 28, cy - 18, 55, 0, Math.PI * 2); g.fill();
  },
  survival(g, cx, cy) {
    g.strokeStyle = '#2a1a08'; g.lineWidth = 10;
    g.beginPath(); g.arc(cx, cy, 80, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 55); g.moveTo(cx, cy); g.lineTo(cx + 40, cy + 15); g.stroke();
  },
  hide(g, cx, cy) {
    // A barrel with a pair of eyes peeking out from under the lid.
    g.fillStyle = '#2a5a9a'; g.fillRect(cx - 60, cy - 70, 120, 160);
    g.fillStyle = '#1a2a3a'; for (const y of [-55, 5, 70]) g.fillRect(cx - 64, cy + y, 128, 10);
    g.fillStyle = '#0a0a0a'; g.fillRect(cx - 58, cy - 88, 116, 16);
    g.fillStyle = '#ffffff';
    for (const dx of [-20, 20]) { g.beginPath(); g.ellipse(cx + dx, cy - 80, 11, 7, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#000000';
    for (const dx of [-17, 23]) { g.beginPath(); g.arc(cx + dx, cy - 79, 4, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#9a6a38'; g.fillRect(cx - 135, cy + 20, 60, 60); g.fillRect(cx + 80, cy + 30, 50, 50); // crates
  },
  scroll(g, cx, cy) {
    g.fillStyle = '#f4ead0'; g.fillRect(cx - 90, cy - 30, 180, 60);
    g.strokeStyle = '#2a1a08'; g.lineWidth = 3; g.strokeRect(cx - 90, cy - 30, 180, 60);
    g.fillStyle = '#7a1010'; g.fillRect(cx - 105, cy - 40, 20, 80); g.fillRect(cx + 85, cy - 40, 20, 80);
    g.fillStyle = '#5a4a2a'; for (let i = 0; i < 3; i++) g.fillRect(cx - 70, cy - 15 + i * 13, 140, 4);
  },
};

export function makePoster(pw = POSTER_W, ph = POSTER_H) {
  const res = pw > POSTER_W * 1.5 ? 2 : 1;   // big posters get a sharper picture
  const { tex, canvas } = canvasTex(400 * res, 550 * res, () => {});
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(pw, ph),
    new THREE.MeshLambertMaterial({ map: tex, emissive: 0x222222, emissiveMap: tex }),
  );
  mesh.draw = (option, votes, mine) => {
    const g = canvas.getContext('2d');
    g.setTransform(res, 0, 0, res, 0, 0);
    const w = 400, h = 550;
    g.fillStyle = '#cfbd8c'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(90,60,20,0.18)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h, 30, 2);
    g.strokeStyle = 'rgba(60,40,10,0.6)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
    ICONS[option.icon]?.(g, w / 2, 210);
    g.fillStyle = '#2a1a08'; g.textAlign = 'center';
    let size = 54;
    do { g.font = `bold ${size}px sans-serif`; size -= 2; } while (g.measureText(option.label).width > w - 30);
    g.fillText(option.label, w / 2, 410);
    g.font = 'bold 40px sans-serif';
    g.fillStyle = '#6a4a18';
    g.fillText(`VOTES: ${votes}`, w / 2, 470);
    if (mine) {
      g.strokeStyle = '#1f9a3a'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
      g.fillStyle = '#1f7a2e'; g.font = 'bold 36px sans-serif'; g.fillText('YOUR VOTE', w / 2, 525);
    }
    tex.needsUpdate = true;
  };
  return mesh;
}

export function buildLobby(scene) {
  const O = LOBBY_ORIGIN;
  const colliders = [];
  const group = new THREE.Group();
  group.position.copy(O);
  scene.add(group);

  const box = (x0, y0, z0, x1, y1, z1, mat) => {
    colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });
    if (!mat) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
  };

  const wallTex = wallpaper();
  wallTex.repeat.set(14, 4.4);
  const wallMat = new THREE.MeshLambertMaterial({ map: wallTex });
  // ---- The floor, with the hole cut out of it (build 116) ----------------------------
  {
    const fTex = floorTex(); fTex.repeat.set(0.25, 0.25);   // shape UVs are in metres
    const shape = new THREE.Shape([V2(-HALF, -HALF), V2(HALF, -HALF), V2(HALF, HALF), V2(-HALF, HALF)]);
    shape.holes.push(new THREE.Path(HOLE_POLY.map(([x, z]) => V2(x, -z))));
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ map: fTex }));
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);
    // Collision: plain slabs round the hole's box, and inside it 0.3 m cells
    // (joined into runs) wherever the floor is solid. Those cells go all the way
    // down, so they are also the walls of the shaft.
    const xs = HOLE_POLY.map((p) => p[0]), zs = HOLE_POLY.map((p) => p[1]);
    const CELL = 0.3, bx0 = Math.min(...xs) - CELL, bx1 = Math.max(...xs) + CELL, bz0 = Math.min(...zs) - CELL, bz1 = Math.max(...zs) + CELL;
    box(-HALF, -1, -HALF, HALF, 0, bz0); box(-HALF, -1, bz1, HALF, 0, HALF);
    box(-HALF, -1, bz0, bx0, 0, bz1); box(bx1, -1, bz0, HALF, 0, bz1);
    const nx = Math.ceil((bx1 - bx0) / CELL), nz = Math.ceil((bz1 - bz0) / CELL);
    for (let j = 0; j < nz; j++) {
      const z0 = bz0 + j * CELL, z1 = Math.min(bz1, z0 + CELL);
      let run = -1;
      for (let i = 0; i <= nx; i++) {
        const solid = i < nx && !inHolePoly(bx0 + (i + 0.5) * CELL, (z0 + z1) / 2);
        if (solid && run < 0) run = i;
        if (!solid && run >= 0) { box(bx0 + run * CELL, -HOLE_DEPTH - 2, z0, Math.min(bx1, bx0 + i * CELL), 0, z1); run = -1; }
      }
    }
    buildHoleShaft(group);
  }
  box(-HALF, HEIGHT, -HALF, HALF, HEIGHT + 0.3, HALF, new THREE.MeshLambertMaterial({ color: 0x5c5c5e }));
  box(-HALF - T, 0, -HALF - T, HALF + T, HEIGHT, -HALF, wallMat); // poster wall (north)
  box(-HALF - T, 0, HALF, HALF + T, HEIGHT, HALF + T, wallMat);
  // West wall, with a doorway to the MONSTER SELECT room (see monsterroom.js).
  box(-HALF - T, 0, -HALF, -HALF, HEIGHT, MONSTER_DOOR_Z - 1.8, wallMat);
  box(-HALF - T, 0, MONSTER_DOOR_Z + 1.8, -HALF, HEIGHT, HALF, wallMat);
  box(-HALF - T, 3.3, MONSTER_DOOR_Z - 1.8, -HALF, HEIGHT, MONSTER_DOOR_Z + 1.8, wallMat);
  // East wall, with two real windows looking out at the night (build 102).
  cutWall(group, (x0, y0, z0, x1, y1, z1) => box(x0, y0, z0, x1, y1, z1, wallMat), (x0, y0, z0, x1, y1, z1) => box(x0, y0, z0, x1, y1, z1, null),
    { axis: 'z', a0: -HALF, a1: HALF, t0: HALF, t1: HALF + T, h: HEIGHT, holes: [{ c: -10.5, w: 1.8, y0: 0.9, y1: 2.6 }, { c: -4.2, w: 1.8, y0: 0.9, y1: 2.6 }, { c: 5.3, w: 1.8, y0: 0.9, y1: 2.6 }, { c: 10.5, w: 1.8, y0: 0.9, y1: 2.6 }] });
  addView(group, { x: HALF + 14, z: 0, ry: -Math.PI / 2, len: 70, y: -3, h: 20 });
  { const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 70), new THREE.MeshBasicMaterial({ color: 0x06070a, fog: false })); ground.rotation.x = -Math.PI / 2; ground.position.set(HALF + 7, -0.05, 0); group.add(ground); }
  // A hangout corner, an arcade pair and plants (build 102).
  placeProps(group, colliders, O, [
    { ch: 'o', x: 5.8 + E, z: 7.2 + E, dir: [0, 1] },
    { ch: 'a', x: 7.6 + E, z: 0.9, dir: [1, 0], cs: 0.8 }, { ch: 'a', x: 7.6 + E, z: 1.8, dir: [1, 0], cs: 0.8 },
    { ch: 'p', x: 7.4 + E, z: -7.4 - E }, { ch: 'p', x: -7.4 - E, z: -7.4 - E }, { ch: 'p', x: 7.5 + E, z: 3.8, cs: 1 },
    { ch: 'p', x: -7.4 - E, z: 7.4 + E }, { ch: 'p', x: 7.4 + E, z: -3 }, { ch: 'p', x: -7.4 - E, z: -8 },
    // Build 112: a second hangout corner and more arcades to fill the bigger room.
    { ch: 'o', x: -9, z: -7.2 - E, dir: [0, -1] },
    { ch: 'a', x: 9.4, z: -7.6 - E, dir: [0, -1], cs: 0.8 }, { ch: 'a', x: 10.4, z: -7.6 - E, dir: [0, -1], cs: 0.8 }, { ch: 'a', x: 11.4, z: -7.6 - E, dir: [0, -1], cs: 0.8 },   // clear of the big posters
  ]);

  // ---- Build 114: the wall between the two rooms --------------------------------
  {
    const z0 = DIVIDER_Z - DIVIDER_T / 2, z1 = DIVIDER_Z + DIVIDER_T / 2, D = LOBBY_DOORWAY, G = LOBBY_GLASS;
    box(-HALF, 0, z0, D.x0, HEIGHT, z1, wallMat);
    box(D.x0, D.y1, z0, D.x1, HEIGHT, z1, wallMat);          // over the doorway (no door)
    box(D.x1, 0, z0, G.x0, HEIGHT, z1, wallMat);
    box(G.x0, 0, z0, G.x1, G.y0, z1, wallMat);               // under the window
    box(G.x0, G.y1, z0, G.x1, HEIGHT, z1, wallMat);          // over it
    box(G.x1, 0, z0, HALF, HEIGHT, z1, wallMat);
    const tmp = new THREE.Group(), trim = new THREE.MeshLambertMaterial({ color: 0x2c2c2e });
    const piece = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trim); m.position.set(x, y, z); tmp.add(m); };
    // A dark frame round the doorway and the window.
    piece(0.2, D.y1, DIVIDER_T + 0.1, D.x0 + 0.1, D.y1 / 2, DIVIDER_Z); piece(0.2, D.y1, DIVIDER_T + 0.1, D.x1 - 0.1, D.y1 / 2, DIVIDER_Z);
    piece(D.x1 - D.x0, 0.2, DIVIDER_T + 0.1, (D.x0 + D.x1) / 2, D.y1 - 0.1, DIVIDER_Z);
    piece(0.12, G.y1 - G.y0, DIVIDER_T + 0.08, G.x0 + 0.06, (G.y0 + G.y1) / 2, DIVIDER_Z); piece(0.12, G.y1 - G.y0, DIVIDER_T + 0.08, G.x1 - 0.06, (G.y0 + G.y1) / 2, DIVIDER_Z);
    piece(G.x1 - G.x0, 0.12, DIVIDER_T + 0.08, (G.x0 + G.x1) / 2, G.y1 - 0.06, DIVIDER_Z);
    piece(G.x1 - G.x0 + 0.2, 0.07, DIVIDER_T + 0.3, (G.x0 + G.x1) / 2, G.y0 + 0.035, DIVIDER_Z);   // sill
    mergeByMaterial(tmp, group);
  }

  // ---- Build 114: lanterns on the walls ------------------------------------------
  {
    const tmp = new THREE.Group();
    const iron = new THREE.MeshLambertMaterial({ color: 0x1c1c1e });
    const flame = new THREE.MeshBasicMaterial({ color: 0xffb453 });
    const glowTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,110,0.9)'); gr.addColorStop(0.35, 'rgba(255,150,60,0.35)'); gr.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }).tex;
    const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    const Y = 2.9;
    const poolTex = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 60, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,80,0.55)'); gr.addColorStop(0.4, 'rgba(255,140,60,0.22)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }).tex;
    const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
    // (x, z) on a wall face, (nx, nz) pointing out into the room.
    const lantern = (x, z, nx, nz) => {
      const at = (d, y) => new THREE.Vector3(x + nx * d, y, z + nz * d);
      const add = (geo, mat, p) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); tmp.add(m); };
      add(new THREE.BoxGeometry(0.12, 0.22, 0.12).translate(0, 0, 0), iron, at(0.04, Y + 0.25));          // wall plate
      add(new THREE.BoxGeometry(nx ? 0.24 : 0.04, 0.04, nz ? 0.24 : 0.04), iron, at(0.15, Y + 0.32));      // arm
      add(new THREE.BoxGeometry(0.2, 0.03, 0.2), iron, at(0.27, Y + 0.19));                                // lantern top
      add(new THREE.ConeGeometry(0.13, 0.1, 4).rotateY(Math.PI / 4), iron, at(0.27, Y + 0.25));            // little roof
      add(new THREE.BoxGeometry(0.2, 0.03, 0.2), iron, at(0.27, Y - 0.12));                                // base
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.BoxGeometry(0.02, 0.3, 0.02), iron, at(0.27, Y + 0.035).add(new THREE.Vector3(dx * 0.09, 0, dz * 0.09)));
      add(new THREE.BoxGeometry(0.15, 0.24, 0.15), flame, at(0.27, Y + 0.035));                           // glowing glass
      const glow = new THREE.Sprite(glowMat); glow.position.copy(at(0.3, Y + 0.03)); glow.scale.setScalar(1.3); group.add(glow);
      // Build 115: warm light spilling on the wall round it.
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), poolMat);
      pool.position.copy(at(0.025, Y - 0.2)); pool.rotation.y = Math.atan2(nx, nz); pool.renderOrder = 1; tmp.add(pool);
    };
    const n = -HALF, s = HALF, w = -HALF, e = HALF, zN = DIVIDER_Z - DIVIDER_T / 2, zS = DIVIDER_Z + DIVIDER_T / 2;
    for (const x of [-12, -9, 9, 12]) lantern(x, n, 0, 1);                 // poster wall (clear of the posters)
    for (const x of [-10, -5, 6.5, 10]) lantern(x, s, 0, -1);              // hub wall
    for (const z of [-11, -1, 6, 11]) lantern(w, z, 1, 0);                 // west (clear of the monster door)
    for (const z of [-7.4, 1.2, 7.9, 12.8]) lantern(e, z, -1, 0);          // east (between the windows)
    for (const x of [-11.5, 0.5, 11]) { lantern(x, zN, 0, -1); lantern(x, zS, 0, 1); }   // both sides of the middle wall
    mergeByMaterial(tmp, group);
    // The lanterns light the rooms: four warm lights at lantern height, two
    // per room (not one per lantern: every light costs on the Quest).
    for (const [lx, lz] of [[-7, -6], [7, -6], [-7, 8.5], [7, 8.5]]) {
      const l = new THREE.PointLight(0xffbe80, 4.2, 20, 1);
      l.position.set(lx, Y + 1.2, lz);
      group.add(l);
    }
  }

  // A single bare bulb.
  for (const bx of [-9, 0, 9]) for (const bz of [-9, 0, 9]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
    bulb.position.set(bx, HEIGHT - 0.6, bz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.55), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    cord.position.set(bx, HEIGHT - 0.28, bz);
    group.add(bulb, cord);
  }
  // Old, dusty furniture to sit on / climb while you wait.
  const fabric = new THREE.MeshLambertMaterial({ color: 0x5a3a2a });
  const oldWood = new THREE.MeshLambertMaterial({ color: 0x4a3420 });
  box(-7.6 - E, 0, -2, -6.8 - E, 0.45, 2, fabric); box(-8 - E, 0, -2, -7.6 - E, 1.0, 2, fabric); // couch
  box(-7.6 - E, 0, -2.3, -6.8 - E, 0.7, -2, fabric); box(-7.6 - E, 0, 2, -6.8 - E, 0.7, 2.3, fabric);
  box(-5.8 - E, 0, -0.6, -4.8 - E, 0.5, 0.6, oldWood);                                      // coffee table
  box(6.2 + E, 0, -6.5 - E, 7.6 + E, 1.8, -5.6 - E, oldWood);                               // bookcase
  box(6.4 + E, 0, 7.6, 7.4 + E, 0.9, 8.6, oldWood); box(6.6 + E, 0.9, 7.8, 7.2 + E, 1.5, 8.4, oldWood);  // stacked boxes

  // Door back to the main hub (south wall).
  const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshBasicMaterial({ color: 0x406080, transparent: true, opacity: 0.7 }));
  exitGlow.position.set(0, 1.2, HALF - 0.02);
  exitGlow.rotation.y = Math.PI;
  group.add(exitGlow);
  const { tex: exitTex } = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d0e0f0'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('BACK TO HUB', w / 2, h / 2);
  });
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: exitTex }));
  exitSign.position.set(0, 2.65, HALF - 0.03);
  exitSign.rotation.y = Math.PI;
  group.add(exitSign);

  // Posters.
  const wallZ = -HALF + 0.01;
  const posters = SLOT_X.map((x) => {
    const p = makePoster(BP_W, BP_H);
    p.position.set(x, BP_Y, wallZ);
    p.visible = false;
    group.add(p);
    return p;
  });

  // Header above the posters.
  const { tex: headTex, canvas: headCanvas } = canvasTex(1024, 220, () => {});
  const header = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.69), new THREE.MeshBasicMaterial({ map: headTex }));
  header.position.set(0, BP_Y + BP_H / 2 + 1.3, wallZ);
  header.scale.setScalar(2.6);
  group.add(header);
  let headerKey = '';
  function drawHeader(title, sub) {
    const key = title + '|' + sub;
    if (key === headerKey) return;
    headerKey = key;
    const g = headCanvas.getContext('2d');
    g.fillStyle = '#120e06'; g.fillRect(0, 0, 1024, 220);
    g.textAlign = 'center';
    g.fillStyle = '#f2e6b0'; g.font = 'bold 96px sans-serif'; g.fillText(title, 512, 105);
    g.fillStyle = '#c0b070'; g.font = '52px sans-serif'; g.fillText(sub, 512, 185);
    headTex.needsUpdate = true;
  }

  let slots = []; // poster index -> option index for the current phase

  // Old computer on a desk against the back wall, right of the door: type a
  // friend's room code to join them, or host your own room.
  const TERM_X = 3;
  const terminal = buildTerminal(group, new THREE.Vector3(TERM_X, 0, HALF), Math.PI);
  colliders.push(terminal.deskCollider());

  return {
    group,
    colliders,
    terminal,
    spawn: new THREE.Vector3(O.x, 0, O.z + 2 - E),   // same distance from the posters as before

    // Show the posters for a vote phase (1-4 options, centred).
    showPhase(phase, counts, myVote, timeLeft, waiting = false) {
      const n = phase.options.length;
      slots = posters.map((_, i) => (i < n ? i : -1));
      posters.forEach((p, i) => {
        const opt = slots[i];
        p.visible = opt >= 0;
        p.position.x = (i - (n - 1) / 2) * BP_GAP;
        if (opt >= 0) {
          const key = `${phase.key}|${opt}|${counts[opt]}|${myVote === opt}`;
          if (p.userData.key !== key) { p.userData.key = key; p.draw(phase.options[opt], counts[opt], myVote === opt); }
        }
      });
      drawHeader(phase.title, waiting ? 'Poke a poster to start the timer' : `Poke a poster to vote   ${Math.max(0, Math.ceil(timeLeft))}`);
    },

    showResult(result) {
      posters.forEach((p) => { p.visible = false; p.userData.key = ''; });
      drawHeader('STARTING...', `${result.map.label} · ${result.mode.label} · ${result.theme.label}`);
    },

    // Fell down the hole far enough? (Where it leads isn't decided yet.)
    fellInHole(headWorld) { return headWorld.y < O.y - 18 && inHolePoly(headWorld.x - O.x, headWorld.z - O.z + 0) || headWorld.y < O.y - HOLE_DEPTH; },

    // Is the player's head in the doorway back to the hub?
    atExit(headWorld) {
      return Math.abs(headWorld.x - O.x) < 0.8 && headWorld.z > O.z + HALF - 0.6;
    },

    // Which poster (option index) is this hand touching? -1 if none.
    posterAt(handWorld, handRadius) {
      const lx = handWorld.x - O.x, ly = handWorld.y - O.y, lz = handWorld.z - O.z;
      if (lz > -HALF + handRadius + 0.05) return -1;
      for (let i = 0; i < posters.length; i++) {
        const p = posters[i];
        if (!p.visible) continue;
        if (Math.abs(lx - p.position.x) < BP_W / 2 && Math.abs(ly - BP_Y) < BP_H / 2) return slots[i];
      }
      return -1;
    },
  };
}
