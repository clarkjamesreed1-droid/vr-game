// HUSH: turns a text map (see src/maps/) into 3D geometry + colliders.
import * as THREE from '../lib/three/three.module.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';
import { buildGadgets } from './gadgets.js';

const C = {
  wall: 0xc9b65e,
  carpet: 0x8a7b3c,
  ceiling: 0xd9d3b3,
  crate: 0x7a6a3a,
  ledge: 0xa89650,
  lightOn: 0xfff6d0,
  lightOff: 0x4a4636,
  alarm: 0xff2a1a,
};

// Parse the text layout into rows of characters.
export function parseLayout(def) {
  const rows = (def.floors ? def.floors[def.base || 0] : def.layout).trim().split('\n').map((r) => r.trimEnd());
  return { rows, w: rows[0].length, h: rows.length };
}

// Canvas textures so surfaces aren't flat colour (cheap, no image files).
function noiseTexture(base, speckle, size = 128, lines = 0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 6; i++) {
    g.fillStyle = speckle[i % speckle.length];
    g.globalAlpha = 0.08 + Math.random() * 0.12;
    g.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  g.globalAlpha = 0.25;
  g.strokeStyle = '#000';
  for (let i = 0; i < lines; i++) {
    const x = ((i + 0.5) * size) / lines;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Colours / textures per map style.
const STYLES = {
  backrooms: {
    wall: () => noiseTexture('#c9b65e', ['#a8963f', '#e0cf7c', '#8c7d36'], 128, 4),
    floor: () => noiseTexture('#8a7b3c', ['#5e5226', '#a3934f', '#3f3718'], 128),
    ceiling: () => noiseTexture('#d9d3b3', ['#b8b090', '#eeeadc'], 128, 2),
    crate: C.crate, ledge: C.ledge, slab: 0xd9d3b3,
    light: 0xfff3c4, ambient: 0xfff0c0, fog: 0x15120a, panel: C.lightOn,
  },
  hospital: {
    wall: () => tiles('#9fb3a8', '#7d8f85', true),
    floor: () => tiles('#8d9490', '#5d6460', false),
    ceiling: () => tiles('#a9ada4', '#6e7268', false),
    crate: 0x7d8582, ledge: 0x5f6a66, slab: 0x8d9490,
    light: 0xd4eee4, ambient: 0xb8d0c8, fog: 0x080b0a, panel: 0xdff3ea,
  },
  scrap: {   // build 88/89: the Junkyard (walls of piled-up junk, dirt, a cave roof far above)
    wall: () => planks('#6a5a44', '#4a3e2e'),    // build 91: only the station's shack walls are drawn
    floor: () => forestFloor(),
    ceiling: () => nightSky(),
    crate: 0x7a5030, ledge: 0x5a5e66, slab: 0x4a4a48,
    light: 0x8ea0b8, ambient: 0x6a7a90, fog: 0x030504, panel: 0x000000, noPanels: true,
    lit: true, darkFog: true, ceilLift: 40, lightMul: 0.4,   // build 94: a big forest at night (moonlight; use your headlight)
  },
  mine: {   // build 95: the Starter Mine (warm lamplit rock, like a real old mine)
    wall: () => mineRock(),
    floor: () => mineFloor(),
    ceiling: () => caveRoof(),
    crate: 0x7a5030, ledge: 0x5a4a3a, slab: 0x3a2a1e,
    light: 0xffc080, ambient: 0x806050, fog: 0x050302, panel: 0x000000, noPanels: true,
    lit: true, darkFog: true, lightMul: 0.12,   // build 96: dark, so the ore glows (use your headlight)
  },
  workshop: {
    wall: () => planks('#6a2a1a', '#4a1a10'),
    floor: () => planks('#7a5530', '#5a3a1a', true),
    ceiling: () => planks('#4a3018', '#3a2410', true),
    crate: 0xb02020, ledge: 0x6a4420, slab: 0x5a3a1a,
    light: 0xffe2b0, ambient: 0xffd8a8, fog: 0x120a06, panel: 0xffd890,
  },
  labyrinth: {
    wall: () => stoneBlocks(),
    floor: () => flagstones(),
    ceiling: () => nightSky(),
    crate: 0x6a6258, ledge: 0x5a5248, slab: 0x5a5248,
    light: 0xd8b890, ambient: 0x7a8494, fog: 0x06070a, panel: 0x000000, noPanels: true,
  },
  school: {   // build 93: the abandoned school (lockers, peeling paint, dirty tiles)
    wall: () => schoolWall(),
    floor: () => schoolFloor(),
    ceiling: () => tiles('#a9ada4', '#6e7268', false),
    crate: 0x6a5a40, ledge: 0x7a7a72, slab: 0x8a8a80, slabPlain: true,
    light: 0xc8d4dc, ambient: 0x8a96a0, fog: 0x040505, panel: 0xc8d8e8,
    lit: true, darkFog: true, lightMul: 0.42,   // build 95: darker (half the lights are dead)
  },
  playplace: {
    wall: () => muralWall(),
    floor: () => playMat(),
    ceiling: () => skyCeiling(),
    crate: 0xe0503a, ledge: 0xf0b830, slab: 0x4a8ad0, slabPlain: true,   // balconies: plain blue (a tiled texture stretches on long slabs)
    light: 0xfff6e8, ambient: 0xf0f0ff, fog: 0x0b0d12, panel: 0xffffff,
    lit: true,   // build 84: the lights are ON (bright haze, not black); they still flicker
  },
  theater: {   // build 124: the old movie theater
    wall: () => velvetWall(),
    floor: () => theaterCarpet(),
    ceiling: () => tiles('#1a1418', '#0e0a0c', false),
    crate: 0x5a2a18, ledge: 0x4a0e12, slab: 0x3a1a1a,
    light: 0xffc890, ambient: 0x7a5a60, fog: 0x0a0406, panel: 0x4a3020, lightMul: 0.8,   // dim house lights
  },
  hschool: {   // build 148: the Haunted School (a Be the Monster map; not the build 93 salvage school)
    wall: () => hsWall(),
    floor: () => hsLinoleum(),
    ceiling: () => hsCeiling(),
    crate: 0x8a8478, ledge: 0x4a3420, slab: 0x8a8478,
    light: 0xe4eedc, ambient: 0xb8c4b4, fog: 0x07090a, panel: 0xe8f4e4,
  },
  circus: {
    wall: () => circusCanvas(),
    floor: () => sawdust(),
    ceiling: () => circusCanvas(true),
    crate: 0xc8a020, ledge: 0x6a2a1a, slab: 0x5a3a1a,
    light: 0xffd0a0, ambient: 0xd8a080, fog: 0x10060a, panel: 0xffb060,
  },
};

// Haunted School (build 148): painted cinder blocks, mint green below and cream above,
// with a dark stripe between; scuffs and grime low down.
function hsWall() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#d8d2b8'; g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#7a9a84'; g.fillRect(0, 150, 128, 106);
  g.fillStyle = '#3a4a40'; g.fillRect(0, 144, 128, 8);
  g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 2;
  for (let r = 0; r < 16; r++) { const y = r * 16; g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); for (let x = (r % 2) * 32; x < 128; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } }
  for (let k = 0; k < 50; k++) { g.fillStyle = `rgba(30,25,15,${Math.random() * 0.15})`; g.fillRect(Math.random() * 128, 180 + Math.random() * 76, 4 + Math.random() * 14, 2 + Math.random() * 4); }
  const gr = g.createLinearGradient(0, 200, 0, 256); gr.addColorStop(0, 'rgba(20,15,5,0)'); gr.addColorStop(1, 'rgba(20,15,5,0.4)'); g.fillStyle = gr; g.fillRect(0, 200, 128, 56);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Checkered linoleum, worn and dirty.
function hsLinoleum() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#8a8470' : '#c8c0a4'; g.fillRect(x * 32, y * 32, 32, 32); }
  for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.12})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(40,30,15,0.18)'; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 8 + Math.random() * 14, 5 + Math.random() * 8, Math.random() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Dropped-ceiling tiles with water stains.
function hsCeiling() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#b8b4a4'; g.fillRect(0, 0, 64, 64);
  for (let k = 0; k < 300; k++) { g.fillStyle = `rgba(80,70,60,${Math.random() * 0.2})`; g.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); }
  g.strokeStyle = '#6a665a'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 64);
  if (Math.random() < 0.6) { g.fillStyle = 'rgba(120,90,40,0.25)'; g.beginPath(); g.ellipse(20 + Math.random() * 24, 20 + Math.random() * 24, 10, 7, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Playplace: faded foam play-mat squares (red, blue, yellow, green), dirty and worn.
function playMat() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const cols = ['#8a3a30', '#2e4a7a', '#9a8030', '#2e6a40'];
  for (let i = 0; i < 4; i++) { g.fillStyle = cols[(i + (i >> 1)) % 4]; g.fillRect((i % 2) * 64, (i >> 1) * 64, 64, 64); }
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke();
  for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(20,16,10,${0.05 + Math.random() * 0.15})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(15,10,5,0.25)'; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 5 + Math.random() * 14, 3 + Math.random() * 8, Math.random() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Playplace walls: grey painted blocks with a faded rainbow stripe and a few scribbles.
function muralWall() {
  // Build 84: soft-play padding, big bright panels in primary colours with
  // white seams (it used to be grey brick, which read as the Backrooms).
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const cols = ['#e8402e', '#f4c020', '#2e7ae0', '#30b050'];
  for (let i = 0; i < 4; i++) {
    g.fillStyle = cols[i]; g.fillRect(i * 64, 0, 64, 128);
    const gr = g.createLinearGradient(i * 64, 0, i * 64 + 64, 0);   // puffy padding
    gr.addColorStop(0, 'rgba(0,0,0,0.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)');
    g.fillStyle = gr; g.fillRect(i * 64, 0, 64, 128);
  }
  g.fillStyle = '#f4f4f0';
  for (let i = 0; i <= 4; i++) g.fillRect(i * 64 - 2, 0, 4, 128);    // seams
  g.fillRect(0, 98, 256, 5);                                          // kick strip
  for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(20 + k * 44, 30 + (k % 2) * 22, 7, 0, 7); g.fill(); }   // stars-ish dots
  for (let k = 0; k < 200; k++) { g.fillStyle = `rgba(30,20,10,${0.03 + Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Build 89: a wall of piled-up junk: car doors and panels, tyres, pipes, crates.
function junkPile() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2a241e'; g.fillRect(0, 0, 256, 256);
  const cols = ['#7a3a2a', '#3a5a7a', '#4a6a3a', '#8a7a50', '#6a6a6a', '#8a4a20', '#5a3a5a', '#a09070'];
  const wrapDraw = (fn) => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
  for (let k = 0; k < 150; k++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = Math.random();
    const col = cols[Math.floor(Math.random() * cols.length)];
    wrapDraw(() => {
      g.save(); g.translate(x, y); g.rotate((Math.random() - 0.5) * 1.2); g.scale(0.6, 0.6);
      if (r < 0.45) {        // a car door / metal panel
        const w = 30 + Math.random() * 50, h = 16 + Math.random() * 30;
        g.fillStyle = col; g.fillRect(-w / 2, -h / 2, w, h);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-w / 2, h / 2 - 4, w, 4);
        g.fillStyle = 'rgba(150,70,30,0.5)'; g.fillRect(-w / 2 + Math.random() * w * 0.6, -h / 2, w * 0.3, h * 0.4);
        if (Math.random() < 0.4) { g.fillStyle = 'rgba(160,200,220,0.35)'; g.fillRect(-w / 4, -h / 2 + 3, w / 2, h / 3); }
      } else if (r < 0.7) {  // a tyre
        const rr = 10 + Math.random() * 12;
        g.fillStyle = '#141210'; g.beginPath(); g.arc(0, 0, rr, 0, 7); g.fill();
        g.fillStyle = '#3a3630'; g.beginPath(); g.arc(0, 0, rr * 0.5, 0, 7); g.fill();
        g.fillStyle = '#0c0a08'; g.beginPath(); g.arc(0, 0, rr * 0.3, 0, 7); g.fill();
      } else if (r < 0.85) { // a pipe
        g.fillStyle = '#5a5048'; g.fillRect(-40, -4, 80, 8); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(-40, -4, 80, 2);
      } else {               // a wooden crate side
        g.fillStyle = '#7a5a34'; g.fillRect(-14, -14, 28, 28); g.strokeStyle = '#4a3418'; g.lineWidth = 3; g.strokeRect(-14, -14, 28, 28); g.beginPath(); g.moveTo(-14, -14); g.lineTo(14, 14); g.stroke();
      }
      g.restore();
    });
  }
  for (let k = 0; k < 600; k++) { g.fillStyle = `rgba(20,14,8,${Math.random() * 0.3})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Build 93: a school hallway wall: a row of lockers, peeling paint above.
function schoolWall() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#b8b098'; g.fillRect(0, 0, 256, 256);                 // old cream paint
  for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(120,110,80,${0.1 + Math.random() * 0.2})`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 90, 6 + Math.random() * 20, 4 + Math.random() * 12, 0, 0, 7); g.fill(); }
  for (let k = 0; k < 12; k++) { g.fillStyle = 'rgba(90,80,60,0.25)'; g.fillRect(Math.random() * 256, 0, 3 + Math.random() * 4, 30 + Math.random() * 60); }   // water stains
  g.fillStyle = '#4a6a5a'; g.fillRect(0, 92, 256, 8);                    // stripe
  const cols = ['#3a5a7a', '#36567a', '#40607e', '#7a3a32'];
  for (let k = 0; k < 8; k++) {                                          // lockers
    const x = k * 32;
    g.fillStyle = cols[k % 5 === 3 ? 3 : k % 3]; g.fillRect(x + 1, 100, 30, 156);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, 100, 1, 156);
    for (let v = 0; v < 4; v++) g.fillRect(x + 8, 108 + v * 5, 16, 2);  // vents
    g.fillStyle = '#c0c0b8'; g.fillRect(x + 24, 170, 3, 14);             // handle
    if (Math.random() < 0.3) { g.fillStyle = 'rgba(150,80,40,0.5)'; g.fillRect(x + 4, 200 + Math.random() * 40, 22, 6 + Math.random() * 10); }   // rust
    if (Math.random() < 0.15) { g.fillStyle = '#1a1a1a'; g.fillRect(x + 2, 102, 28, 152); g.fillStyle = cols[k % 3]; g.fillRect(x + 1, 100, 6, 156); }   // a door hanging open
  }
  g.strokeStyle = 'rgba(200,40,40,0.6)'; g.lineWidth = 3;               // scribbles
  for (let k = 0; k < 3; k++) { g.beginPath(); let x = Math.random() * 200, y = 20 + Math.random() * 60; g.moveTo(x, y); for (let n = 0; n < 6; n++) { x += 6 + Math.random() * 8; y += (Math.random() - 0.5) * 14; g.lineTo(x, y); } g.stroke(); }
  for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(30,25,15,${Math.random() * 0.2})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Build 93: dirty school floor tiles (white and grey checks, grime).
function schoolFloor() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#8a8a80' : '#c8c4b4'; g.fillRect(x * 32, y * 32, 32, 32); }
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,50,30,${0.1 + Math.random() * 0.25})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 14, 2 + Math.random() * 9, Math.random() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(40,35,25,0.5)'; g.lineWidth = 1;
  for (let k = 0; k < 6; k++) { g.beginPath(); let x = Math.random() * 128, y = Math.random() * 128; g.moveTo(x, y); for (let n = 0; n < 4; n++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Build 91: forest floor: dirt, fallen leaves, moss and twigs.
function forestFloor() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3e3424'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${60 + Math.random() * 30},${90 + Math.random() * 40},${40 + Math.random() * 20},${0.3 + Math.random() * 0.4})`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 26, 6 + Math.random() * 18, Math.random() * 3, 0, 7); g.fill(); }   // moss
  const leaf = ['#7a4a1e', '#8a5a24', '#5a3a1a', '#9a6a2a', '#6a4a2a', '#4a3a20'];
  for (let k = 0; k < 900; k++) { g.fillStyle = leaf[k % leaf.length]; g.save(); g.translate(Math.random() * 256, Math.random() * 256); g.rotate(Math.random() * 6.28); g.beginPath(); g.ellipse(0, 0, 2 + Math.random() * 3, 1 + Math.random() * 1.5, 0, 0, 7); g.fill(); g.restore(); }
  g.strokeStyle = 'rgba(40,28,16,0.8)'; g.lineWidth = 1.5;
  for (let k = 0; k < 40; k++) { const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 6.28, l = 6 + Math.random() * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Build 89: the cave roof over the junkyard, far up in the dark.
// Build 95: mine rock (orange-brown, cracked) and a wet dirt floor.
export function mineRock() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5c4636'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 260; k++) { const v = Math.random(); g.fillStyle = v < 0.4 ? `rgba(130,90,60,${0.25 + Math.random() * 0.4})` : v < 0.8 ? `rgba(40,20,10,${0.2 + Math.random() * 0.4})` : `rgba(170,130,96,${0.15 + Math.random() * 0.25})`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 26, 2 + Math.random() * 12, Math.random() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(20,10,4,0.7)'; g.lineWidth = 2;
  for (let k = 0; k < 18; k++) { let x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (Math.random() - 0.5) * 50; y += Math.random() * 30; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function mineFloor() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2e2018'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 500; k++) { const v = Math.random(); g.fillStyle = v < 0.5 ? `rgba(80,52,34,${0.3 + Math.random() * 0.5})` : v < 0.85 ? `rgba(14,10,8,${0.3 + Math.random() * 0.5})` : `rgba(130,90,60,${0.3 + Math.random() * 0.4})`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 6, 1 + Math.random() * 4, Math.random() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function caveRoof() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0c0a09'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(40,34,28,${0.3 + Math.random() * 0.5})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 10, 2 + Math.random() * 6, Math.random() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Build 88: corrugated metal sheets, rusting at the seams and bottom.
function rustWall() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let x = 0; x < 128; x++) { const k = 0.5 + 0.5 * Math.sin(x / 128 * Math.PI * 16); g.fillStyle = `rgb(${92 + k * 30},${90 + k * 26},${84 + k * 22})`; g.fillRect(x, 0, 1, 128); }
  for (let k = 0; k < 45; k++) { g.fillStyle = `rgba(${110 + Math.random() * 50},${50 + Math.random() * 25},20,${0.1 + Math.random() * 0.22})`; const y = Math.random() < 0.75 ? 100 + Math.random() * 28 : Math.random() * 128; g.beginPath(); g.ellipse(Math.random() * 128, y, 1 + Math.random() * 4, 1 + Math.random() * 6, 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(30,26,20,0.5)'; g.fillRect(0, 62, 128, 3);
  for (let x = 6; x < 128; x += 20) { g.fillStyle = '#3a3630'; g.fillRect(x, 58, 3, 3); g.fillRect(x, 66, 3, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// The Playplace ceiling: painted sky with clouds.
function skyCeiling() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8cc8f0'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(255,255,255,0.9)'; const x = Math.random() * 128, y = Math.random() * 128; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + j * 9 - 14, y + (j % 2) * 4, 10, 7, 0, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Circus tent canvas: dirty red and cream stripes (darker for the roof).
function circusCanvas(roof = false) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? (roof ? '#3a2a20' : '#d8c8a0') : (roof ? '#4a0c0c' : '#9a1414'); g.fillRect(i * 32, 0, 32, 256); }
  for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(20,10,5,${0.08 + Math.random() * 0.2})`; g.fillRect(Math.random() * 128, Math.random() * 256, 2 + Math.random() * 6, 4 + Math.random() * 30); }
  const gr = g.createLinearGradient(0, 180, 0, 256); gr.addColorStop(0, 'rgba(30,15,5,0)'); gr.addColorStop(1, 'rgba(30,15,5,0.55)'); g.fillStyle = gr; g.fillRect(0, 180, 128, 76);   // grime low down
  for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,0,0,0.5)'; const x = Math.random() * 128, y = 150 + Math.random() * 90; g.beginPath(); g.ellipse(x, y, 3 + Math.random() * 7, 2 + Math.random() * 4, 0, 0, 7); g.fill(); g.fillRect(x - 1, y, 2, 10 + Math.random() * 25); }   // blood
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Theater (build 124): dark red velvet wall panels with gold trim, worn and stained.
function velvetWall() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3a0a10'; g.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 4) { g.fillStyle = `rgba(${x % 8 ? 20 : 70},0,${x % 8 ? 4 : 10},0.35)`; g.fillRect(x, 0, 2, 256); }   // velvet folds
  g.strokeStyle = '#8a6a2a'; g.lineWidth = 3; g.strokeRect(10, 20, 108, 150);   // a gold-trimmed panel
  g.fillStyle = '#2a1a12'; g.fillRect(0, 190, 128, 66);                          // wood wainscot low down
  g.fillStyle = '#8a6a2a'; g.fillRect(0, 186, 128, 4);
  for (let k = 0; k < 50; k++) { g.fillStyle = `rgba(10,4,4,${0.1 + Math.random() * 0.25})`; g.fillRect(Math.random() * 128, Math.random() * 256, 2 + Math.random() * 5, 3 + Math.random() * 20); }
  for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(70,0,0,0.6)'; const x = Math.random() * 128, y = 140 + Math.random() * 90; g.beginPath(); g.ellipse(x, y, 3 + Math.random() * 6, 2 + Math.random() * 4, 0, 0, 7); g.fill(); g.fillRect(x - 1, y, 2, 10 + Math.random() * 25); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Theater carpet: the classic busy pattern (red, gold and teal shapes), with popcorn and stains.
function theaterCarpet() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#3a0c18'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 32 + 16, y = j * 32 + 16;
    g.strokeStyle = (i + j) % 2 ? '#8a6a20' : '#1a5a5a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 11, y); g.lineTo(x, y + 11); g.lineTo(x - 11, y); g.closePath(); g.stroke();
    g.fillStyle = '#b08a30'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
  }
  for (let k = 0; k < 300; k++) { g.fillStyle = `rgba(10,4,6,${0.08 + Math.random() * 0.2})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  for (let k = 0; k < 5; k++) { g.fillStyle = '#e8dcb0'; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 1.5, 0, 7); g.fill(); }   // spilled popcorn
  for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(20,0,0,0.4)'; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 10, 4 + Math.random() * 6, Math.random() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// The film on a theater screen: an old black-and-white horror movie, a figure
// in a doorway at the end of a long hall (drawn once; scratches and flicker
// are animated in decorateTheater's tick).
function filmFrame(k) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), W = 512, H = 256;
  const gr = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 300); gr.addColorStop(0, '#9a9a90'); gr.addColorStop(1, '#151512'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (k === 0) {   // a long hallway with a figure at the end
    g.fillStyle = '#2a2a26'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W / 2 - 40, H / 2 - 50); g.lineTo(W / 2 - 40, H / 2 + 50); g.lineTo(0, H); g.fill();
    g.beginPath(); g.moveTo(W, 0); g.lineTo(W / 2 + 40, H / 2 - 50); g.lineTo(W / 2 + 40, H / 2 + 50); g.lineTo(W, H); g.fill();
    g.fillStyle = '#d8d8cc'; g.fillRect(W / 2 - 40, H / 2 - 50, 80, 100);
    g.fillStyle = '#050505'; g.fillRect(W / 2 - 7, H / 2 - 26, 14, 70); g.beginPath(); g.arc(W / 2, H / 2 - 32, 9, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(W / 2 - 5, H / 2 - 34, 3, 2); g.fillRect(W / 2 + 2, H / 2 - 34, 3, 2);
  } else {         // a huge grinning face filling the screen
    g.fillStyle = '#d0d0c4'; g.beginPath(); g.ellipse(W / 2, H / 2 + 10, 110, 130, 0, 0, 7); g.fill();
    g.fillStyle = '#050505'; for (const x of [-45, 45]) { g.beginPath(); g.ellipse(W / 2 + x, H / 2 - 20, 22, 28, 0, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(W / 2, H / 2 + 60, 70, 30, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#e8e8e0'; for (let i = 0; i < 9; i++) g.fillRect(W / 2 - 62 + i * 14, H / 2 + 60, 8, 12);
  }
  g.font = 'bold 22px serif'; g.fillStyle = 'rgba(240,240,230,0.85)'; g.textAlign = 'center'; g.fillText(k === 0 ? 'DON\'T TURN AROUND' : 'IT SEES YOU IN THE DARK', W / 2, H - 16);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Sawdust on the floor, with straw and dark stains.
function sawdust() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8a6a3a'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 500; k++) { g.fillStyle = ['#a8844a', '#6a4e26', '#c09a5a', '#5a3e1a'][k % 4]; g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(60,0,0,0.35)'; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 12, 4 + Math.random() * 8, Math.random() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Labyrinth stone: big rough blocks, dark mortar, moss low down, damp
// streaks running down, a few cracks. One texture covers one 2.4 x 6 m wall.
function stoneBlocks() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2620'; g.fillRect(0, 0, 128, 320);
  const rows = 10, bh = 320 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? -22 : 0;
    for (let x = off; x < 128; x += 44) {
      const v = 70 + Math.random() * 30;
      g.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
      g.fillRect(x + 2, r * bh + 2, 40, bh - 4);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '160,150,130'},${Math.random() * 0.18})`; g.fillRect(x + 2 + Math.random() * 38, r * bh + 2 + Math.random() * (bh - 6), 2 + Math.random() * 4, 2); }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 2, r * bh + bh - 6, 40, 4);      // shadowed lower edge
      g.fillStyle = 'rgba(255,240,210,0.08)'; g.fillRect(x + 2, r * bh + 2, 40, 3);  // lit upper edge
    }
  }
  for (let i = 0; i < 14; i++) { // damp streaks
    const x = Math.random() * 128, y = Math.random() * 120;
    const gr = g.createLinearGradient(0, y, 0, y + 160);
    gr.addColorStop(0, 'rgba(10,12,8,0.35)'); gr.addColorStop(1, 'rgba(10,12,8,0)');
    g.fillStyle = gr; g.fillRect(x, y, 3 + Math.random() * 5, 160);
  }
  for (let i = 0; i < 260; i++) { // moss, thickest near the floor
    const y = 320 - Math.pow(Math.random(), 2.2) * 200;
    g.fillStyle = `rgba(${40 + Math.random() * 30},${70 + Math.random() * 40},${20 + Math.random() * 20},${0.25 + Math.random() * 0.35})`;
    g.beginPath(); g.arc(Math.random() * 128, y, 1 + Math.random() * 3, 0, 6.3); g.fill();
  }
  g.strokeStyle = 'rgba(10,8,6,0.7)'; g.lineWidth = 1;
  for (let i = 0; i < 4; i++) { let x = Math.random() * 128, y = Math.random() * 320; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 16; y += Math.random() * 14; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Worn flagstones with sand and dirt in the cracks.
function flagstones() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3a3026'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) for (let x = (y / 64) % 2 ? -32 : 0; x < 256; x += 64) {
    const v = 75 + Math.random() * 25;
    g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
    g.beginPath(); g.moveTo(x + 4 + Math.random() * 3, y + 3); g.lineTo(x + 60, y + 4 + Math.random() * 3); g.lineTo(x + 61 - Math.random() * 3, y + 60); g.lineTo(x + 3, y + 61 - Math.random() * 3); g.fill();
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '170,155,120'},${Math.random() * 0.15})`; g.fillRect(x + 4 + Math.random() * 56, y + 4 + Math.random() * 56, 2, 2); }
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(150,125,85,${Math.random() * 0.35})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1); } // sand
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Above the maze: a black night sky with a few stars.
function nightSky() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#030408'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(220,225,255,${0.3 + Math.random() * 0.6})`; g.fillRect(Math.random() * 128, Math.random() * 128, 1, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Grimy hospital tiles: square tiles, cracks, dirt, rust and old blood.
function tiles(base, grout, wall) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(x, y, 32, 32);
    if (!wall && (x + y) % 64 === 0) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, y, 32, 32); }
  }
  g.fillStyle = grout;
  for (let i = 0; i <= 128; i += 32) { g.fillRect(i - 1, 0, 2, 128); g.fillRect(0, i - 1, 128, 2); }
  g.strokeStyle = 'rgba(20,20,20,0.5)'; g.lineWidth = 1;
  for (let i = 0; i < 5; i++) { // cracks
    let x = Math.random() * 128, y = Math.random() * 128;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(40,35,20,${Math.random() * 0.2})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 4, 2 + Math.random() * 4); }
  if (wall) { // grime rising from the floor and rust drips
    const grd = g.createLinearGradient(0, 128, 0, 60);
    grd.addColorStop(0, 'rgba(30,25,15,0.55)'); grd.addColorStop(1, 'rgba(30,25,15,0)');
    g.fillStyle = grd; g.fillRect(0, 60, 128, 68);
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(90,40,15,0.35)'; g.fillRect(Math.random() * 128, 0, 2, 20 + Math.random() * 60); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Wooden planks (workshop walls/floors), with a candy-cane stripe on walls.
function planks(base, dark, floor = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) {
    g.fillStyle = dark; g.fillRect(x, 0, 2, 128);
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; g.fillRect(x + 2, 0, 14, 128);
  }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * 128, Math.random() * 128, 1, 6); }
  if (!floor) {
    for (let x = -128; x < 256; x += 16) { // candy-cane trim along the bottom
      g.fillStyle = (x / 16) % 2 ? '#e8e0d8' : '#c01818';
      g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 16, 128); g.lineTo(x + 26, 112); g.lineTo(x + 10, 112); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Lights and fog shared by every map (the active map drives them).
export function makeLighting(scene) {
  const hemi = new THREE.HemisphereLight(0xfff3c4, 0x4a4020, 2.0);
  const ambient = new THREE.AmbientLight(0xfff0c0, 0.45);
  scene.add(hemi, ambient);
  const fogColor = new THREE.Color(0x15120a);
  scene.background = fogColor.clone();
  scene.fog = new THREE.Fog(fogColor, 3, 16);
  return { hemi, ambient };
}

// '~' stairwell holes and '@' (outside the building) get no upper-floor slab.
const NO_SLAB = '~@%';
const STAIR = { '^': [0, -1], v: [0, 1], '<': [-1, 0], '>': [1, 0] };

// Build 136: BAKED LIGHTING, worked out once when the map loads (like a lightmap in a game
// engine). For every spot of floor (4 per cell) it adds up the light from each ceiling lamp it
// can see (walls block it), falling off with distance. Then, per floor: a dark layer over the
// floor and up the walls where little light reaches, a matching one on the ceiling, and a
// warm glow pooled under the lamps. 3 draw calls a floor, nothing to work out while you play.
const _lastFog = new THREE.Color(0x200404);
export const BAKE = { R: 4, sigma: 1.9, reach: 7, dark: 0.68, ceilDark: 0.5, glow: 0.24 };
export function bakeLight(levels, lamps, { ox, oz, cs, FH, w, h }) {
  const R = BAKE.R, W = w * R, H = h * R, out = [];
  const blocks = (G, x, y) => { const c = G[y]?.[x]; return c === undefined || '#wW@%'.includes(c); };
  levels.forEach((G, l) => {
    const L = new Float32Array(W * H), mine = lamps.filter((p) => Math.round((p[1] - 0.3) / FH - 0.5) === l);
    const lc = mine.map(([x, , z]) => [(x - ox) / cs, (z - oz) / cs]);   // lamp position in cells
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const cx = (i + 0.5) / R, cy = (j + 0.5) / R;
      if (blocks(G, Math.floor(cx), Math.floor(cy))) continue;
      let sum = 0;
      for (const [lx, ly] of lc) {
        const dx = lx - cx, dy = ly - cy, d = Math.hypot(dx, dy) * cs;
        if (d > BAKE.reach) continue;
        const n = Math.ceil(Math.hypot(dx, dy) * 3); let ok = true;
        for (let k = 1; k < n && ok; k++) if (blocks(G, Math.floor(cx + dx * k / n), Math.floor(cy + dy * k / n))) ok = false;
        if (ok) sum += Math.exp(-((d / BAKE.sigma) ** 2));
      }
      L[j * W + i] = sum;
    }
    out.push(L);
  });
  return { R, W, H, levels: out };
}
function bakeLighting(root, levels, lamps, { ox, oz, cs, FH, w, h, warm }) {
  const B = bakeLight(levels, lamps, { ox, oz, cs, FH, w, h }), { R, W, H } = B;
  const Wm = w * cs, Dm = h * cs, uvAt = (x, z) => [(x - ox) / Wm, 1 - (z - oz) / Dm];
  const col = new THREE.Color(warm);
  const tex = (fill) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), img = g.createImageData(W, H);
    for (let k = 0; k < W * H; k++) { const [r, gg, b, a] = fill(k); img.data.set([r, gg, b, a], k * 4); }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const open = (c) => c && !'#wW@%~v^<>'.includes(c);
  levels.forEach((G, l) => {
    const L = B.levels[l], up = levels[l + 1], y0 = l * FH, y1 = y0 + FH;
    const cellOf = (k) => [Math.floor((k % W) / R), Math.floor(Math.floor(k / W) / R)];
    const darkA = (v) => Math.round(255 * BAKE.dark * Math.max(0, 1 - Math.min(1, v * 1.15)) ** 1.3);
    const floorT = tex((k) => { const [x, y] = cellOf(k); return open(G[y]?.[x]) ? [0, 0, 0, darkA(L[k])] : [0, 0, 0, 0]; });
    const ceilT = tex((k) => { const [x, y] = cellOf(k); const roof = !up || !'~v^<>'.includes(up[y]?.[x]); return open(G[y]?.[x]) && roof ? [0, 0, 0, Math.round(darkA(L[k]) * BAKE.ceilDark / BAKE.dark)] : [0, 0, 0, 0]; });
    const glowT = tex((k) => { const [x, y] = cellOf(k); const e = Math.max(0, Math.min(1, (L[k] - 0.6) / 0.4)); return open(G[y]?.[x]) ? [col.r * 255, col.g * 255, col.b * 255, Math.round(255 * BAKE.glow * e * e)] : [0, 0, 0, 0]; });
    // floor + every wall face around this floor (the wall takes the light of the floor in front of it)
    const pos = [], uv = [];
    const quad = (a, b, c, d, ua, ub) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...ua, ...ub, ...ub, ...ua, ...ub, ...ua); };
    const fy = y0 + 0.003;
    pos.push(ox, fy, oz, ox + Wm, fy, oz, ox + Wm, fy, oz + Dm, ox, fy, oz, ox + Wm, fy, oz + Dm, ox, fy, oz + Dm);
    for (const [x, z] of [[ox, oz], [ox + Wm, oz], [ox + Wm, oz + Dm], [ox, oz], [ox + Wm, oz + Dm], [ox, oz + Dm]]) uv.push(...uvAt(x, z));
    const wall = (x, y) => { const c = G[y]?.[x]; return c === undefined || '#wW@'.includes(c); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!open(G[y][x])) continue;
      const x0 = ox + x * cs, z0 = oz + y * cs, x1 = x0 + cs, z1 = z0 + cs, e = 0.004, k = 0.08;
      if (wall(x + 1, y)) quad([x1 - e, y0, z0], [x1 - e, y0, z1], [x1 - e, y1, z1], [x1 - e, y1, z0], uvAt(x1 - k, z0), uvAt(x1 - k, z1));
      if (wall(x - 1, y)) quad([x0 + e, y0, z0], [x0 + e, y0, z1], [x0 + e, y1, z1], [x0 + e, y1, z0], uvAt(x0 + k, z0), uvAt(x0 + k, z1));
      if (wall(x, y + 1)) quad([x0, y0, z1 - e], [x1, y0, z1 - e], [x1, y1, z1 - e], [x0, y1, z1 - e], uvAt(x0, z1 - k), uvAt(x1, z1 - k));
      if (wall(x, y - 1)) quad([x0, y0, z0 + e], [x1, y0, z0 + e], [x1, y1, z0 + e], [x0, y1, z0 + e], uvAt(x0, z0 + k), uvAt(x1, z0 + k));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const layer = (g, t, extra = {}) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...extra })); m.renderOrder = 1; m.name = 'bakedLight'; root.add(m); return m; };
    layer(geo, floorT);
    const flat = (yy) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([ox, yy, oz, ox + Wm, yy, oz, ox + Wm, yy, oz + Dm, ox, yy, oz, ox + Wm, yy, oz + Dm, ox, yy, oz + Dm], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], 2)); return g; };
    layer(flat(y1 - 0.004), ceilT);
    layer(flat(y0 + 0.005), glowT, { blending: THREE.AdditiveBlending });
  });
}

// Build 135: soft contact shadows (fake ambient occlusion) along every wall's foot and top:
// a dark-to-clear strip on the floor and up the wall, and on the ceiling and down the wall.
// All in one mesh with one gradient texture, so it costs a single draw call.
let shadeTex = null;
function buildCornerShade(root, levels, { cellX, cellZ, cs, FH }) {
  if (!shadeTex) {
    // alpha = (dark in the corner, fading away from it: v) x (fading out past a wall's end: u < 0.5)
    const N = 64, c = document.createElement('canvas'); c.width = N; c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i / (N - 1), v = j / (N - 1), e = Math.min(1, u * 2), ss = e * e * (3 - 2 * e);
      const o = (j * N + i) * 4; img.data[o + 1] = Math.round(255 * 0.42 * (1 - v) ** 2.4 * ss); img.data[o + 3] = 255;   // (alphaMap reads green)
    }
    g.putImageData(img, 0, 0);
    shadeTex = new THREE.CanvasTexture(c);
  }
  const S = 0.5, SW = 0.38, E = 0.006, pos = [], uv = [];
  // a-b: the dark edge (in the corner), d-c: the clear edge. ua/ub: u at a and b (1 = full, 0 = faded out).
  const quad = (a, b, c, d, ua = 1, ub = 1) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(ua, 0, ub, 0, ub, 1, ua, 0, ub, 1, ua, 1); };
  const wallAt = (G, x, y) => { const c = G[y]?.[x]; return c === undefined || '#wW@'.includes(c); };
  const open = (c) => c && !'#wW@~v^<>'.includes(c);
  levels.forEach((G, l) => {
    const y0 = l * FH, y1 = y0 + FH, up = levels[l + 1];
    for (let y = 0; y < G.length; y++) for (let x = 0; x < G[y].length; x++) {
      if (!open(G[y][x])) continue;
      const px = cellX(x), pz = cellZ(y), h = cs / 2;
      const roof = !up || !'~v^<>'.includes(up[y]?.[x]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!wallAt(G, x + dx, y + dy)) continue;
        const ix = -dx, iz = -dy, tx = dy ? 1 : 0, tz = dx ? 1 : 0;   // into the room; along the wall
        const fx = px + dx * h, fz = pz + dy * h;
        const ax = fx - tx * h, az = fz - tz * h, bx = fx + tx * h, bz = fz + tz * h;
        const ox = ix * E, oz = iz * E;
        const strip = (yy, depth, sgn) => {   // flat strip at height yy, reaching `depth` into the room
          const P = (X, Z, k) => [X + ix * k, yy + sgn * E, Z + iz * k];
          quad(P(ax, az, E), P(bx, bz, E), P(bx, bz, depth), P(ax, az, depth));
          // the wall ends here (an outside corner): fade the shadow out round it
          for (const [t, ex, ez] of [[-1, ax, az], [1, bx, bz]]) {
            if (wallAt(G, x + dx + t * tx, y + dy + t * tz) || wallAt(G, x + t * tx, y + t * tz)) continue;
            const qx = ex + t * tx * depth, qz = ez + t * tz * depth;
            quad(P(ex, ez, E), P(qx, qz, E), P(qx, qz, depth), P(ex, ez, depth), 1, 0);
          }
        };
        strip(y0, S, 1);
        quad([ax + ox, y0, az + oz], [bx + ox, y0, bz + oz], [bx + ox, y0 + SW, bz + oz], [ax + ox, y0 + SW, az + oz]);
        if (roof) {
          strip(y1, S * 0.8, -1);
          quad([ax + ox, y1, az + oz], [bx + ox, y1, bz + oz], [bx + ox, y1 - SW, bz + oz], [ax + ox, y1 - SW, az + oz]);
        }
      }
    }
  });
  if (!pos.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x000000, map: null, alphaMap: shadeTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  mesh.renderOrder = 1; mesh.name = 'cornerShade';
  root.add(mesh);
}

export function buildMap(scene, def, lighting) {
  const levels = (def.floors || [def.layout]).map((t) => t.trim().split('\n').map((r) => r.trimEnd()));
  const rows = levels[0];
  const w = rows[0].length, h = rows.length;
  const cs = def.cellSize;
  const FH = def.floorHeight || def.wallHeight; // height of one floor
  const TOP = FH * levels.length;               // roof
  const style = STYLES[def.style || 'backrooms'];
  const origin = def.origin || { x: 0, z: 0 };
  // Centre the map on its origin. def.pad (build 131: an atrium wing was added round the map):
  // the map's own cells keep exactly their old place, the wing sticks out beside them.
  const pad = def.pad || { x0: 0, y0: 0, w0: w, h0: h };
  const ox = origin.x - (pad.w0 / 2 + pad.x0) * cs;
  const oz = origin.z - (pad.h0 / 2 + pad.y0) * cs;
  const cellX = (x) => ox + (x + 0.5) * cs;
  const cellZ = (y) => oz + (y + 0.5) * cs;
  // Build 129: def.base = how many floors are BELOW the main floor (the Backrooms' sunken atrium).
  // Everything is built as if level 0 were at y 0, inside a group lowered by YB, then the
  // colliders and spots are lowered too, so the main floor ends up at y 0 like every other map.
  const BASE = def.base || 0, YB = -BASE * FH;
  const outer = new THREE.Group();
  scene.add(outer);
  const root = new THREE.Group();
  root.position.y = YB;
  outer.add(root);

  const colliders = [];
  const boxes = { wall: [], crate: [], ledge: [], slab: [], tree: [], cover: [] };
  const addBox = (kind, x0, y0, z0, x1, y1, z1, solid = true) => {
    if (solid) colliders.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
    boxes[kind].push([x0, y0, z0, x1, y1, z1]);
  };

  const spawns = [];
  const scrollSpots = [];
  const monsterSpawns = [];   // every 'S'
  const pickupSpots = [];     // 'r' rock, 'c' crowbar (Extreme Survival)
  let exit = null;
  let gateCell = null;
  const stairCells = [];
  const feats = [];   // build 101: windows, sofas, arcades, pillars, plants, low walls, skylights

  const rampGeos = [];   // smooth ramps and what holds them up (def.rampStairs), one mesh
  levels.forEach((lrows, l) => {
    const y0 = l * FH;
    for (let y = 0; y < h; y++) {
      // Merge runs of wall cells in a row into one long collider, but one
      // visual block per cell so the texture isn't stretched.
      let x = 0;
      while (x < w) {
        if (lrows[y][x] === '#') {
          let x2 = x;
          while (x2 + 1 < w && lrows[y][x2 + 1] === '#') x2++;
          colliders.push({ min: new THREE.Vector3(ox + x * cs, y0, oz + y * cs), max: new THREE.Vector3(ox + (x2 + 1) * cs, y0 + FH, oz + (y + 1) * cs) });
          // def.wallMesh(x, y): draw this wall cell? (the Junkyard draws its own wrecks and trees: build 91)
          for (let k = x; k <= x2; k++) {
            if (def.wallMesh && !def.wallMesh(k, y)) continue;
            // Build 130: on maps with floors below (the sunken atrium), a wall stacked through several
            // floors is drawn as ONE tall block, so a tall room has no seams where the floors would be.
            if (BASE && levels[l - 1]?.[y][k] === '#') continue;
            let n = 1; while (BASE && levels[l + n]?.[y][k] === '#') n++;
            boxes.wall.push([ox + k * cs, y0, oz + y * cs, ox + (k + 1) * cs, y0 + FH * n, oz + (y + 1) * cs]);
          }
          x = x2 + 1;
          continue;
        }
        const ch = lrows[y][x];
        const px = cellX(x), pz = cellZ(y);
        if (ch === 'Q') {
          // Build 132: under a ramp (or its landing): solid to the floor above, the ramp's own colour.
          colliders.push({ min: new THREE.Vector3(ox + x * cs, y0, oz + y * cs), max: new THREE.Vector3(ox + (x + 1) * cs, y0 + FH, oz + (y + 1) * cs) });
          const q = new THREE.BoxGeometry(cs, FH - 0.2, cs); q.translate(px, y0 + (FH - 0.2) / 2, pz); rampGeos.push(q);
        }
        if (ch === 'D') {   // build 148: a school desk (decorateHauntedSchool draws it and its chair)
          colliders.push({ min: new THREE.Vector3(px - 0.5, y0, pz - 0.32), max: new THREE.Vector3(px + 0.5, y0 + 0.75, pz + 0.32) });
        }
        if (ch === 'w' || ch === 'W') {
          // A window: solid like a wall, drawn as wall below the sill and above the top, glass between (buildFeatures).
          colliders.push({ min: new THREE.Vector3(ox + x * cs, y0, oz + y * cs), max: new THREE.Vector3(ox + (x + 1) * cs, y0 + FH, oz + (y + 1) * cs) });
          boxes.wall.push([ox + x * cs, y0, oz + y * cs, ox + (x + 1) * cs, y0 + WINDOW_SILL, oz + (y + 1) * cs]);
          if (FH > WINDOW_TOP) boxes.wall.push([ox + x * cs, y0 + WINDOW_TOP, oz + y * cs, ox + (x + 1) * cs, y0 + FH, oz + (y + 1) * cs]);
        }
        if ('wWoal=pkdm'.includes(ch)) feats.push({ ch, x, y, l });
        if (ch === 'P') spawns.push(new THREE.Vector3(px, y0, pz));
        if (ch === 'S') { exit = new THREE.Vector3(px, y0, pz); monsterSpawns.push(exit.clone()); }
        if (ch === 'r' || ch === 'c') pickupSpots.push({ pos: new THREE.Vector3(px, y0, pz), kind: ch === 'r' ? 'rock' : 'crowbar' });
        if (ch === 'G') gateCell = { x, y, pos: new THREE.Vector3(px, y0, pz) };
        if (ch === 's') scrollSpots.push({ pos: new THREE.Vector3(px, y0, pz), high: false });
        if (ch === 'h') {
          const m = 0.15;
          addBox('ledge', ox + x * cs + m, y0, oz + y * cs + m, ox + (x + 1) * cs - m, y0 + def.ledgeHeight, oz + (y + 1) * cs - m);
          scrollSpots.push({ pos: new THREE.Vector3(px, y0 + def.ledgeHeight, pz), high: true });
        }
        if (ch === 'b') {
          const m = 0.3;
          addBox('crate', ox + x * cs + m, y0, oz + y * cs + m, ox + (x + 1) * cs - m, y0 + def.crateHeight, oz + (y + 1) * cs - m);
        }
        if (ch === 'T') { // Christmas tree: a stack of cones, one tall box to climb
          addBox('tree', px - 0.45, y0, pz - 0.45, px + 0.45, y0 + 2.4, pz + 0.45, true);
        }
        if (STAIR[ch] && l < levels.length - 1) stairCells.push({ x, y, l, dir: STAIR[ch], ch });
        x++;
      }
    }
    // Upper floors: '%' is a sealed ceiling over the floor below (one tile per
    // cell so the ceiling texture looks right from underneath).
    if (l > 0) {
      for (let y = 0; y < h; y++) {
        let x = 0;
        while (x < w) {
          if (lrows[y][x] !== '%') { x++; continue; }
          let x2 = x;
          while (x2 + 1 < w && lrows[y][x2 + 1] === '%') x2++;
          colliders.push({ min: new THREE.Vector3(ox + x * cs, y0 - 0.2, oz + y * cs), max: new THREE.Vector3(ox + (x2 + 1) * cs, y0, oz + (y + 1) * cs) });
          for (let k = x; k <= x2; k++) boxes.cover.push([ox + k * cs, y0 - 0.2, oz + y * cs, ox + (k + 1) * cs, y0, oz + (y + 1) * cs]);
          x = x2 + 1;
        }
      }
    }
    // Upper floors: a slab under every cell except the stairwell holes.
    if (l > 0) {
      for (let y = 0; y < h; y++) {
        let x = 0;
        while (x < w) {
          // (build 130: and none inside a wall standing on a wall: it showed through as dark bands)
          const noSlab = (k) => NO_SLAB.includes(lrows[y][k]) || (lrows[y][k] === '#' && levels[l - 1][y][k] === '#');
          if (noSlab(x)) { x++; continue; }
          let x2 = x;
          while (x2 + 1 < w && !noSlab(x2 + 1)) x2++;
          addBox('slab', ox + x * cs, y0 - 0.2, oz + y * cs, ox + (x2 + 1) * cs, y0, oz + (y + 1) * cs);
          x = x2 + 1;
        }
      }
    }
  });

  // Staircases: solid steps, two per cell, rising one floor over the run.
  const runs = new Map();
  for (const c of stairCells) {
    // Find the bottom of this cell's run and its index.
    const rows = levels[c.l];
    let k = 0;
    while (rows[c.y - c.dir[1] * (k + 1)]?.[c.x - c.dir[0] * (k + 1)] === c.ch) k++;
    let n = k + 1;
    while (rows[c.y + c.dir[1] * (n - k)]?.[c.x + c.dir[0] * (n - k)] === c.ch) n++;
    if (def.rampStairs) {
      // Build 129: a smooth ramp (drawn as a slope, collision as thin slices just under it).
      const x0 = ox + c.x * cs, z0 = oz + c.y * cs, K = 10, base = c.l * FH;
      for (let j = 0; j < K; j++) {
        const a0 = j / K, a1 = (j + 1) / K, top = base + FH * (k + (a0 + a1) / 2) / n;
        const sx0 = c.dir[0] ? x0 + cs * (c.dir[0] > 0 ? a0 : 1 - a1) : x0, sx1 = c.dir[0] ? x0 + cs * (c.dir[0] > 0 ? a1 : 1 - a0) : x0 + cs;
        const sz0 = c.dir[1] ? z0 + cs * (c.dir[1] > 0 ? a0 : 1 - a1) : z0, sz1 = c.dir[1] ? z0 + cs * (c.dir[1] > 0 ? a1 : 1 - a0) : z0 + cs;
        colliders.push({ min: new THREE.Vector3(sx0, base, sz0), max: new THREE.Vector3(sx1, top, sz1) });
      }
      const g = new THREE.BoxGeometry(cs, 1, cs), P = g.attributes.position;
      const h0 = FH * k / n, h1 = FH * (k + 1) / n;
      for (let i = 0; i < P.count; i++) {
        if (P.getY(i) < 0) { P.setY(i, 0); continue; }
        const u = c.dir[0] ? (c.dir[0] > 0 ? P.getX(i) + 0.5 * cs : 0.5 * cs - P.getX(i)) / cs : (c.dir[1] > 0 ? P.getZ(i) + 0.5 * cs : 0.5 * cs - P.getZ(i)) / cs;
        P.setY(i, h0 + (h1 - h0) * u);
      }
      g.computeVertexNormals();
      g.translate(x0 + cs / 2, base, z0 + cs / 2);
      rampGeos.push(g);
      runs.set(`${c.x},${c.y},${c.l}`, n);
      continue;
    }
    for (let half = 0; half < 2; half++) {
      const step = k * 2 + half + 1, steps = n * 2;
      const top = (FH * step) / steps;
      // Sub-rectangle of the cell for this half (the half nearer the top is higher).
      let x0 = ox + c.x * cs, x1 = x0 + cs, z0 = oz + c.y * cs, z1 = z0 + cs;
      const hcs = cs / 2;
      if (c.dir[0] > 0) { x0 += half * hcs; x1 = x0 + hcs; }
      if (c.dir[0] < 0) { x1 -= half * hcs; x0 = x1 - hcs; }
      if (c.dir[1] > 0) { z0 += half * hcs; z1 = z0 + hcs; }
      if (c.dir[1] < 0) { z1 -= half * hcs; z0 = z1 - hcs; }
      addBox('ledge', x0, c.l * FH, z0, x1, c.l * FH + top, z1);
    }
    runs.set(`${c.x},${c.y},${c.l}`, n);
  }

  // Build 94: soft shadows on the floor along the bottom of every wall (fake
  // ambient occlusion: it makes walls look like they stand on the floor).
  {
    const pos = [], uv = [], D = Math.min(0.8, cs * 0.4);
    const solidAt = (lr, x, y) => lr[y]?.[x] === '#';
    levels.forEach((lr, l) => {
      const y0 = l * FH + 0.012;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const ch = lr[y][x];
        if ('#@%~'.includes(ch) || STAIR[ch]) continue;
        const x0 = ox + x * cs, x1 = x0 + cs, z0 = oz + y * cs, z1 = z0 + cs;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!solidAt(lr, x + dx, y + dy) || (def.wallMesh && !def.wallMesh(x + dx, y + dy))) continue;
          // Corners of the strip: a (wall side, start), b (wall side, end), c/d (away from the wall).
          let a, b, c, d;
          if (dx === 1) { a = [x1, z0]; b = [x1, z1]; c = [x1 - D, z1]; d = [x1 - D, z0]; }
          if (dx === -1) { a = [x0, z1]; b = [x0, z0]; c = [x0 + D, z0]; d = [x0 + D, z1]; }
          if (dy === 1) { a = [x1, z1]; b = [x0, z1]; c = [x0, z1 - D]; d = [x1, z1 - D]; }
          if (dy === -1) { a = [x0, z0]; b = [x1, z0]; c = [x1, z0 + D]; d = [x0, z0 + D]; }
          for (const [p, v] of [[a, 0], [b, 0], [c, 1], [a, 0], [c, 1], [d, 1]]) { pos.push(p[0], y0, p[1]); uv.push(0, v); }
        }
      }
    });
    if (pos.length) {
      const c = document.createElement('canvas'); c.width = 4; c.height = 64;
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgba(0,0,0,0.6)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
      const tex = new THREE.CanvasTexture(c); tex.flipY = false;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      const ao = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, fog: true }));
      ao.renderOrder = 1;
      root.add(ao);
    }
  }

  // Floor + roof.
  const W = w * cs, D = h * cs;
  colliders.push({ min: new THREE.Vector3(ox, -1, oz), max: new THREE.Vector3(ox + W, 0, oz + D) });
  colliders.push({ min: new THREE.Vector3(ox, TOP, oz), max: new THREE.Vector3(ox + W, TOP + 0.5, oz + D) });
  const floorTex = style.floor();
  floorTex.repeat.set(W / 2, D / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(ox + W / 2, 0, oz + D / 2);
  root.add(floor);
  const ceilTex = style.ceiling();
  ceilTex.repeat.set(W / cs, D / cs);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: ceilTex }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(ox + W / 2, TOP + (style.ceilLift || 0), oz + D / 2);
  root.add(ceil);

  // Walls, crates, ledges, slabs, trees as instanced boxes (one draw call per kind).
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const wallTex = style.wall();
  const slabTex = style.floor();
  const mats = {
    wall: new THREE.MeshLambertMaterial({ map: wallTex }),
    crate: new THREE.MeshLambertMaterial({ color: style.crate }),
    ledge: new THREE.MeshLambertMaterial({ color: style.ledge }),
    slab: style.slabPlain ? new THREE.MeshLambertMaterial({ color: style.slab }) : new THREE.MeshLambertMaterial({ map: slabTex }),
    cover: new THREE.MeshLambertMaterial({ map: style.ceiling() }),
    tree: new THREE.MeshLambertMaterial({ color: 0x2a1a0a }),
  };
  const m4 = new THREE.Matrix4();
  for (const kind of Object.keys(boxes)) {
    const list = boxes[kind];
    if (!list.length || kind === 'tree') continue;
    const inst = new THREE.InstancedMesh(unit, mats[kind], list.length);
    list.forEach(([x0, y0, z0, x1, y1, z1], i) => {
      m4.compose(
        new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
        new THREE.Quaternion(),
        new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0),
      );
      inst.setMatrixAt(i, m4);
    });
    root.add(inst);
  }
  if (rampGeos.length) {
    const rt = style.floor(); rt.repeat.set(1, 1);
    root.add(new THREE.Mesh(mergeGeometries(rampGeos), new THREE.MeshLambertMaterial({ map: rt, bumpMap: rt, bumpScale: 1.2 })));
  }
  // Build 135 (MORE LIFELIKE): the surfaces' own patterns double as bump maps, so walls, floors
  // and ceilings catch the light with little bumps and grooves instead of looking flat...
  for (const [mt, k] of [[floor.material, 1.4], [ceil.material, 0.8], [mats.wall, 1.6], [mats.slab, 1.2], [mats.cover, 0.8]]) if (mt.map) { mt.bumpMap = mt.map; mt.bumpScale = k; mt.needsUpdate = true; }
  // ...and every corner where a wall meets the floor or the ceiling gets a soft shadow.
  buildCornerShade(root, levels, { cellX, cellZ, cs, FH });
  if (def.style === 'workshop') decorateWorkshop(root, boxes, def);
  if (def.style === 'hospital') decorateHospital(root, boxes, levels, { cellX, cellZ, FH, cs, def });
  // The map's own decorations see only the map's own cells on its main floor (not a wing).
  const mainG = BASE ? new THREE.Group() : root; if (BASE) outer.add(mainG);
  const own = levels[BASE].slice(pad.y0, pad.y0 + pad.h0).map((r) => r.slice(pad.x0, pad.x0 + pad.w0));
  const ownX = (x) => cellX(x + pad.x0), ownZ = (y) => cellZ(y + pad.y0);
  const deco = def.style === 'labyrinth' ? decorateLabyrinth(mainG, own, { cellX: ownX, cellZ: ownZ, cs, WH: FH }) : null;
  if (def.style === 'circus') decorateCircus(mainG, own, { cellX: ownX, cellZ: ownZ, cs, WH: FH });
  const theaterDeco = def.style === 'theater' ? decorateTheater(mainG, own, { cellX: ownX, cellZ: ownZ, cs, WH: FH }) : null;
  if (def.style === 'hschool') decorateHauntedSchool(mainG, colliders, own, boxes, { cellX: ownX, cellZ: ownZ, cs, WH: FH, def });
  if (def.style === 'playplace') decoratePlayplace(mainG, own, { cellX: ownX, cellZ: ownZ, cs });
  if (!def.style || def.style === 'backrooms') decorateBackrooms(root, colliders, levels, { cellX, cellZ, FH, cs, seed: def.name || 'backrooms' });
  buildFeatures(root, feats, levels, { cellX, cellZ, cs, FH, TOP, colliders, style, styleName: def.style || 'backrooms', ox, oz, w, h });

  // Ceiling light panels on a grid over open floor, on every floor.
  const panelMat = new THREE.MeshBasicMaterial({ color: style.panel });
  const panelSpots = [];
  levels.forEach((lrows, l) => {
    const yTop = (l + 1) * FH - (l < levels.length - 1 ? 0.22 : 0.02);
    for (let y = 1; y < h - 1; y += 3) {
      for (let x = 1; x < w - 1; x += 3) {
        if (!'#@%wWk'.includes(lrows[y][x]) && levels[l + 1]?.[y][x] !== '~') panelSpots.push([cellX(x), yTop, cellZ(y)]);
      }
    }
  });
  if (style.noPanels) panelSpots.length = 0;
  const panels = new THREE.InstancedMesh(unit, panelMat, panelSpots.length);
  panelSpots.forEach(([px, py, pz], i) => {
    m4.compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion(), new THREE.Vector3(1.2, 0.03, 0.6));
    panels.setMatrixAt(i, m4);
  });
  root.add(panels);
  // Build 136: BAKED LIGHTING from those panels (pools of light, darker away from the lamps, shadows behind walls).
  if (panelSpots.length && !def.noBake) bakeLighting(root, levels, panelSpots, { ox, oz, cs, FH, w, h, warm: style.light });

  // The escape gate: a huge barred gate in the outer wall with a corridor
  // to daylight behind it. It rumbles open when all scrolls are found.
  const gate = gateCell ? buildGate(root, colliders, gateCell, { w, h, cs, WH: FH })
    : { pos: new THREE.Vector3(), isOpen: false, tick() {}, open() {}, close() {}, isPast: () => false };

  const { hemi, ambient } = lighting;
  const fogColor = new THREE.Color(style.fog);
  let mode = 'normal'; // normal | alarm | dark
  let blackout = false; // lights fully off (every minute or so)
  let last = 0;           // build 139: LAST SURVIVOR, the lights fade to a slow-pulsing blood red (0..1)
  let dim = false;      // build 86 DARK theme: a lit style (the Playplace) goes dark too
  let bright = false;   // build 81 NORMAL LIGHTING: steady, brighter lights and a light haze instead of black
  const brightFog = new THREE.Color(style.light).multiplyScalar(0.32);
  let nextFlicker = 4;
  let flickerUntil = 0;
  const red = new THREE.Color(C.alarm);
  const warm = new THREE.Color(style.light);

  // def.flicker (the Playplace): flicker more often, and only dim (you still
  // see what's right in front of you, the fog closes in while it's dim).
  const FL = def.flicker || { every: [5, 15], len: [0.15, 0.85], dip: 0.2 };
  let fogFar = 0;
  function tick(t) {
    let k = 1;
    if (t > nextFlicker) {
      flickerUntil = t + FL.len[0] + Math.random() * (FL.len[1] - FL.len[0]);
      nextFlicker = t + FL.every[0] + Math.random() * (FL.every[1] - FL.every[0]);
    }
    const lit = bright || (style.lit && !dim);
    if (t < flickerUntil && !bright) k = Math.random() > 0.5 ? 1 : FL.dip;
    if (def.flicker?.fogFar && outer.visible) {
      if (k < 1) { if (!fogFar) fogFar = scene.fog.far; scene.fog.far = def.flicker.fogFar; }
      else if (fogFar) { scene.fog.far = fogFar; fogFar = 0; }
    }
    if (blackout) {
      hemi.intensity = 0; ambient.intensity = 0;
      panelMat.color.setHex(0x000000);
      scene.fog.color.setHex(0x000000);
    } else if (mode === 'alarm') {
      const pulse = 0.55 + 0.45 * Math.sin(t * 6);
      hemi.color.copy(red); ambient.color.copy(red);
      hemi.intensity = 1.6 * pulse; ambient.intensity = 0.3 * pulse;
      panelMat.color.setHex(C.alarm).multiplyScalar(0.4 + 0.6 * pulse);
      scene.fog.color.setHex(0x1a0505);
    } else {
      const dark = mode === 'dark' ? 0.15 : 1;
      hemi.color.copy(warm); ambient.color.setHex(style.ambient);
      const lm = style.lightMul ?? 1;   // build 94: some places are just darker (the forest at night)
      hemi.intensity = 2.0 * k * dark * (lit ? 1.35 : 1) * lm; ambient.intensity = 0.45 * k * dark * (lit ? 2 : 1) * lm;
      panelMat.color.setHex(k * dark > 0.5 ? (style.noPanels && bright ? 0xfff0d0 : style.panel) : C.lightOff);
      if (lit && !style.darkFog) scene.fog.color.copy(brightFog).multiplyScalar(k * dark); else scene.fog.color.copy(fogColor);
      if (last > 0) {   // build 139: blend towards a dim, slowly breathing red
        const pulse = 0.8 + 0.2 * Math.sin(t * 1.6), a = last;
        hemi.color.lerp(red, a); ambient.color.lerp(red, a * 0.9);
        hemi.intensity *= 1 - a * (0.3 - 0.15 * pulse); ambient.intensity *= 1 - a * 0.35;
        panelMat.color.lerp(red, a * 0.8).multiplyScalar(1 - a * 0.3 * (1 - pulse));
        scene.fog.color.lerp(_lastFog, a * 0.8);
      }
    }
    scene.background.copy(scene.fog.color);
    gate.tick(t, mode);
    deco?.tick(t, (bright ? 1 : k) * (mode === 'dark' ? 0.15 : 1) * (blackout ? 0 : 1));
    theaterDeco?.tick(t, blackout ? 0.25 : 1);   // the films keep playing (dimly) even in a blackout
  }

  if (YB) {
    for (const c of colliders) { c.min.y += YB; c.max.y += YB; }
    const vs = new Set([...spawns, ...monsterSpawns, exit, gateCell?.pos, gate.pos, ...scrollSpots.map((s) => s.pos), ...pickupSpots.map((s) => s.pos)].filter(Boolean));
    for (const v of vs) v.y += YB;
  }

  // Build 131: LEDGES in the tall sunken rooms (atriums), sticking out of the walls and the giant
  // pillars (build 132: fewer and bigger, platforms to stand on). Each is a
  // plank on a dark bracket; collision is exactly the plank.
  const ledgeCount = BASE ? buildWallLedges(outer, levels, { BASE, FH, cs, cellX, cellZ, colliders, color: style.ledge }) : 0;

  // Build 127: bounce pads, vents and moving floors (gadgets.js), on the main floor.
  const gadgets = buildGadgets(outer, def, levels, { cellX, cellZ, cs, colliders });

  return {
    def,
    gadgets,
    root: outer,
    colliders,
    spawns,
    scrollSpots,
    exit,              // monster spawn
    monsterSpawn: exit,
    monsterSpawns,
    pickupSpots,
    gate,
    floorHeight: FH,
    ledgeCount,
    tick,
    setMode(m) {
      mode = m;
      if (m === 'alarm') gate.open();
      if (m === 'normal') { gate.close(); blackout = false; }
    },
    setBlackout(on) { blackout = on; },
    setLast(v) { last = Math.max(0, Math.min(1, v)); },
    setBright(on) { bright = !!on; },
    setDim(on) { dim = !!on; },
    get blackout() { return blackout; },
  };
}

// Backrooms props: abandoned office junk (office chairs, plastic chairs, some
// knocked over, folding tables, filing cabinets, piles of cardboard boxes,
// water coolers, desks with old monitors, wet-floor signs). Scattered with a
// seeded random so every player sees the same rooms. Only in open cells
// against a wall (never in 1-cell corridors), pushed towards the wall.
// They're solid: you can bump into them and climb on them.
function decorateBackrooms(root, colliders, levels, { cellX, cellZ, FH, cs, seed }) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const mats = {
    metal: L(0x4a4a48), chrome: L(0x9a9a98), fabric: L(0x2c3440), plasticW: L(0xd8d2c0), plasticB: L(0x3a5a8a),
    plasticR: L(0x8a3020), wood: L(0xa08050), card: L(0x9a7a48), tape: L(0xc8b070), cabinet: L(0x8a8878),
    water: new THREE.MeshLambertMaterial({ color: 0x6aa0d0, transparent: true, opacity: 0.7 }), screen: L(0x101814),
    yellow: L(0xe0c020), dark: L(0x202020),
  };
  const geos = new Map();
  // Parts: [material, geometry] in the prop's own space (floor at y = 0, facing +z).
  const B = (m, w, hh, d, x, y, z, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, hh, d); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return [m, g]; };
  const Cy = (m, r0, r1, hh, x, y, z, seg = 8) => { const g = new THREE.CylinderGeometry(r0, r1, hh, seg); g.translate(x, y, z); return [m, g]; };
  const PROPS = {
    officeChair() {
      const p = [Cy('metal', 0.03, 0.03, 0.32, 0, 0.25, 0), B('fabric', 0.5, 0.08, 0.48, 0, 0.45, 0), B('fabric', 0.46, 0.5, 0.07, 0, 0.78, -0.22, -0.08)];
      for (let i = 0; i < 5; i++) { const g = new THREE.BoxGeometry(0.04, 0.035, 0.3); g.translate(0, 0.06, 0.15); g.rotateY(i * Math.PI * 0.4); p.push(['metal', g]); }
      for (const sx of [-1, 1]) p.push(B('metal', 0.04, 0.04, 0.3, sx * 0.25, 0.6, 0));
      return p;
    },
    plasticChair(c) {
      const p = [B(c, 0.44, 0.04, 0.42, 0, 0.44, 0), B(c, 0.42, 0.42, 0.04, 0, 0.7, -0.21, -0.12)];
      for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) p.push(Cy('chrome', 0.014, 0.014, 0.44, x, 0.22, z, 6));
      return p;
    },
    table() {
      const p = [B('wood', 1.3, 0.04, 0.65, 0, 0.73, 0)];
      for (const [x, z] of [[-0.6, -0.28], [0.6, -0.28], [-0.6, 0.28], [0.6, 0.28]]) p.push(Cy('metal', 0.018, 0.018, 0.71, x, 0.355, z, 6));
      return p;
    },
    desk() {
      const p = [B('wood', 1.3, 0.05, 0.7, 0, 0.74, 0), B('wood', 0.04, 0.72, 0.66, -0.62, 0.36, 0), B('wood', 0.42, 0.72, 0.66, 0.42, 0.36, 0),
        B('plasticW', 0.42, 0.36, 0.4, -0.15, 0.95, -0.08), B('screen', 0.34, 0.27, 0.01, -0.15, 0.96, 0.125), B('plasticW', 0.45, 0.03, 0.15, -0.15, 0.78, 0.22)];
      for (let k = 0; k < 3; k++) p.push(B('dark', 0.3, 0.012, 0.01, 0.42, 0.18 + k * 0.22, 0.335));
      return p;
    },
    cabinet() {
      const tall = rnd() < 0.5;
      const hh = tall ? 1.32 : 0.72, n = tall ? 4 : 2;
      const p = [B('cabinet', 0.46, hh, 0.6, 0, hh / 2, 0)];
      for (let k = 0; k < n; k++) { p.push(B('dark', 0.42, 0.01, 0.01, 0, (k + 1) * hh / n - 0.01, 0.305)); p.push(B('chrome', 0.12, 0.025, 0.02, 0, (k + 0.6) * hh / n, 0.31)); }
      if (!tall && rnd() < 0.5) p.push(B('card', 0.36, 0.26, 0.32, 0.02, hh + 0.13, 0)); // a box on top
      return p;
    },
    boxes() {
      const p = [];
      let y = 0;
      const n = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const w = 0.35 + rnd() * 0.25, hh = 0.25 + rnd() * 0.2, d = 0.3 + rnd() * 0.2;
        const x = (rnd() - 0.5) * 0.1 + (k === 0 && n > 1 && rnd() < 0.4 ? 0.45 : 0);
        const g = new THREE.BoxGeometry(w, hh, d); g.rotateY((rnd() - 0.5) * 0.5); g.translate(x, y + hh / 2, 0);
        p.push(['card', g]);
        const t = new THREE.BoxGeometry(0.06, 0.006, d + 0.005); t.translate(0, hh / 2 + 0.002, 0);
        t.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y + hh / 2, 0)); p.push(['tape', t]);
        if (!(k === 0 && x > 0.3)) y += hh;
      }
      return p;
    },
    cooler() {
      return [B('plasticW', 0.32, 0.95, 0.32, 0, 0.475, 0), Cy('water', 0.14, 0.14, 0.42, 0, 1.16, 0, 12), Cy('water', 0.06, 0.14, 0.06, 0, 0.98, 0, 12), B('plasticB', 0.05, 0.04, 0.04, -0.06, 0.75, 0.17), B('plasticR', 0.05, 0.04, 0.04, 0.06, 0.75, 0.17)];
    },
    sign() {
      const p = [];
      for (const s of [-1, 1]) p.push(B('yellow', 0.32, 0.6, 0.02, 0, 0.3, s * 0.1, -s * 0.17));
      p.push(B('dark', 0.2, 0.03, 0.005, 0, 0.42, 0.105, -0.17), B('dark', 0.2, 0.03, 0.005, 0, 0.32, 0.12, -0.17));
      return p;
    },
  };
  // Weighted pick: chairs most often.
  const TABLE = [['officeChair', 5], ['plasticChair', 6], ['table', 2], ['desk', 2], ['cabinet', 3], ['boxes', 4], ['cooler', 1], ['sign', 1]];
  const total = TABLE.reduce((a, [, w]) => a + w, 0);
  const pick = () => { let r = rnd() * total; for (const [k, w] of TABLE) if ((r -= w) < 0) return k; return 'boxes'; };
  const chairColor = () => ['plasticW', 'plasticW', 'plasticB', 'plasticR'][Math.floor(rnd() * 4)];

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), box = new THREE.Box3();
  const place = (parts, x, y, z, ry, tip = 0) => {
    m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(tip, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
    box.makeEmpty();
    for (const [m, g] of parts) {
      g.applyMatrix4(m4);
      g.computeBoundingBox(); box.union(g.boundingBox);
      if (!geos.has(m)) geos.set(m, []);
      geos.get(m).push(g.index ? g.toNonIndexed() : g);
    }
    box.min.y = Math.max(box.min.y, y);
    colliders.push({ min: box.min.clone(), max: box.max.clone() });
  };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  levels.forEach((rows, l) => {
    const y0 = l * FH;
    const at = (x, y) => rows[y]?.[x];
    for (let y = 1; y < rows.length - 1; y++) for (let x = 1; x < rows[y].length - 1; x++) {
      if (at(x, y) !== '.') continue;
      const walls = DIRS.filter(([dx, dy]) => at(x + dx, y + dy) === '#');
      const corridor = (at(x - 1, y) === '#' && at(x + 1, y) === '#') || (at(x, y - 1) === '#' && at(x, y + 1) === '#');
      if (corridor) continue;
      if (walls.length) {
        if (rnd() > 0.11) continue;
        const [dx, dy] = walls[Math.floor(rnd() * walls.length)];
        const side = (rnd() - 0.5) * cs * 0.5;
        const px = cellX(x) + dx * cs * 0.27 + (dy ? side : 0), pz = cellZ(y) + dy * cs * 0.27 + (dx ? side : 0);
        const face = Math.atan2(-dx, -dy) + (rnd() - 0.5) * 0.6; // facing away from the wall
        const kind = pick();
        const parts = kind === 'plasticChair' ? PROPS.plasticChair(chairColor()) : PROPS[kind]();
        const tipped = (kind === 'officeChair' || kind === 'plasticChair') && rnd() < 0.25;
        place(parts, px, y0 + (tipped ? 0.22 : 0), pz, face, tipped ? -Math.PI / 2 : 0);
      } else if (rnd() < 0.025) {
        // A lone chair in the middle of an empty room (creepy).
        const kind = rnd() < 0.5 ? 'officeChair' : 'plasticChair';
        const parts = kind === 'plasticChair' ? PROPS.plasticChair(chairColor()) : PROPS[kind]();
        place(parts, cellX(x) + (rnd() - 0.5) * 0.5, y0, cellZ(y) + (rnd() - 0.5) * 0.5, rnd() * Math.PI * 2);
      }
    }
  });
  for (const [m, list] of geos) root.add(new THREE.Mesh(mergeGeometries(list), mats[m]));
}

// Workshop props: Christmas trees, presents with ribbons, workbenches with toys.
// Hospital props: 'b' cells become old hospital beds (some tipped over), plus
// blood stains and rubble around the collapsed holes.
function decorateHospital(root, boxes, levels, { cellX, cellZ, FH, cs, def }) {
  const metal = new THREE.MeshLambertMaterial({ color: 0x8a8f8c });
  const sheet = new THREE.MeshLambertMaterial({ color: 0xb8b4a6 });
  const stain = new THREE.MeshBasicMaterial({ color: 0x3a0505, transparent: true, opacity: 0.75, depthWrite: false });
  const rubbleMat = new THREE.MeshLambertMaterial({ color: 0x6a6a62 });
  const geos = { metal: [], sheet: [], stain: [], rubble: [], tag: [] };
  const put = (list, geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.rotateX(rx); geo.rotateZ(rz); geo.rotateY(ry); geo.translate(x, y, z);
    list.push(geo.index ? geo.toNonIndexed() : geo);
  };
  let n = 0;
  for (const [x0, y0, z0, x1, y1, z1] of boxes.crate) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = y1;
    const ry = (n++ % 3) * 0.6 - 0.6;
    put(geos.sheet, new THREE.BoxGeometry(0.95, 0.16, 1.9), cx, top + 0.08, cz, 0, ry, 0);      // mattress
    put(geos.metal, new THREE.BoxGeometry(1.0, 0.6, 0.06), cx - Math.sin(ry) * 0.95, top + 0.2, cz - Math.cos(ry) * 0.95, 0, ry, 0); // headboard
    for (const s of [-1, 1]) put(geos.metal, new THREE.BoxGeometry(0.04, 0.04, 1.6), cx + Math.cos(ry) * s * 0.5, top + 0.35, cz - Math.sin(ry) * s * 0.5, 0, ry, 0); // rails
  }
  // The morgue: a body under a sheet on every slab (some sheets bloody), with a toe tag.
  const morgue = (def.floorNames || []).indexOf('MORGUE');
  if (morgue >= 0) {
    for (const [x0, y0, z0, x1, y1, z1] of boxes.ledge) {
      if (Math.abs(y1 - y0 - def.ledgeHeight) > 0.01 || Math.round(y0 / FH) !== morgue) continue;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = y1, ry = (n++ % 2) * Math.PI;
      const along = (d) => [cx + Math.cos(ry) * d, cz - Math.sin(ry) * d];
      const torso = new THREE.CapsuleGeometry(0.17, 0.75, 4, 10); torso.scale(1, 1, 0.6);
      const [bx, bz] = along(0.05);
      put(geos.sheet, torso, bx, top + 0.11, bz, 0, ry, Math.PI / 2);
      const [hx, hz] = along(-0.55);
      put(geos.sheet, new THREE.SphereGeometry(0.13, 10, 8), hx, top + 0.13, hz);        // head
      for (const s of [-1, 1]) {
        const [fx, fz] = along(0.62);
        put(geos.sheet, new THREE.SphereGeometry(0.06, 8, 6), fx - Math.sin(ry) * s * 0.08, top + 0.2, fz - Math.cos(ry) * s * 0.08); // feet
      }
      const [tx, tz] = along(0.72);
      put(geos.tag, new THREE.BoxGeometry(0.02, 0.07, 0.05), tx, top + 0.16, tz, 0, ry, 0);
      if (Math.random() < 0.6) {
        const st = new THREE.CircleGeometry(0.12 + Math.random() * 0.12, 9);
        put(geos.stain, st, bx + (Math.random() - 0.5) * 0.3, top + 0.215, bz + (Math.random() - 0.5) * 0.1, -Math.PI / 2);
      }
    }
  }
  // Blood stains and rubble on every floor.
  levels.forEach((rows, l) => {
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const fy = l * FH + 0.012;
      if (ch === '.' && Math.random() < 0.06) {
        const s = new THREE.CircleGeometry(0.25 + Math.random() * 0.5, 9);
        put(geos.stain, s, cellX(x) + (Math.random() - 0.5) * cs * 0.6, fy, cellZ(y) + (Math.random() - 0.5) * cs * 0.6, -Math.PI / 2);
      }
      if (ch === '~') { // rubble on the floor below the hole
        for (let i = 0; i < 4; i++) {
          const k = 0.12 + Math.random() * 0.25;
          put(geos.rubble, new THREE.DodecahedronGeometry(k, 0), cellX(x) + (Math.random() - 0.5) * cs, (l - 1) * FH + k * 0.5, cellZ(y) + (Math.random() - 0.5) * cs, Math.random() * 3, Math.random() * 3, 0);
        }
      }
    }));
  });
  const merge = (list, mat) => { if (list.length) root.add(new THREE.Mesh(mergeGeometries(list), mat)); };
  merge(geos.metal, metal); merge(geos.sheet, sheet); merge(geos.stain, stain); merge(geos.rubble, rubbleMat);
  merge(geos.tag, new THREE.MeshLambertMaterial({ color: 0xd8c890 }));
}

function decorateWorkshop(root, boxes, def) {
  const treeMat = new THREE.MeshLambertMaterial({ color: 0x1a5a24 });
  const trunk = new THREE.MeshLambertMaterial({ color: 0x4a2a10 });
  const star = new THREE.MeshBasicMaterial({ color: 0xffe060 });
  const bauble = [0xd02020, 0xe0c030, 0x3060e0, 0xe8e8e8].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  for (const [x0, y0, z0, x1, , z1] of boxes.tree) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.4, 6), trunk);
    t.position.set(cx, y0 + 0.2, cz); root.add(t);
    [[0.75, 0.9, 0.65], [0.6, 0.8, 1.25], [0.42, 0.7, 1.8]].forEach(([r, hh, y]) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, hh, 8), treeMat);
      c.position.set(cx, y0 + y, cz); root.add(c);
    });
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), star);
    s.position.set(cx, y0 + 2.3, cz); root.add(s);
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2, y = 0.5 + Math.random() * 1.5, r = 0.72 * (1 - (y - 0.4) / 1.8) + 0.05;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), bauble[i % 4]);
      b.position.set(cx + Math.cos(a) * r, y0 + y, cz + Math.sin(a) * r); root.add(b);
    }
  }
  // Ribbons on presents.
  const ribbon = new THREE.MeshLambertMaterial({ color: 0xf0d040 });
  for (const [x0, y0, z0, x1, y1, z1] of boxes.crate) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.02, y1 - y0 + 0.02, 0.08), ribbon);
    a.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const b = a.clone(); b.scale.set(0.08 / (x1 - x0 + 0.02), 1, (z1 - z0 + 0.02) / 0.08);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 10), ribbon);
    bow.position.set((x0 + x1) / 2, y1 + 0.06, (z0 + z1) / 2);
    root.add(a, b, bow);
  }
  // Toys on the workbenches: a little wooden soldier, a ball and a toy block.
  const toyMats = [0xc02020, 0x2050c0, 0x20a040, 0xe0b020].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  boxes.ledge.forEach(([x0, y0, z0, x1, y1, z1], i) => {
    if (y1 - y0 !== def.ledgeHeight) return; // skip stair steps
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), toyMats[i % 4]);
    ball.position.set(cx - 0.3, y1 + 0.1, cz + 0.2);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), toyMats[(i + 1) % 4]);
    block.position.set(cx + 0.3, y1 + 0.08, cz - 0.25); block.rotation.y = 0.5;
    const soldier = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 8), toyMats[(i + 2) % 4]);
    soldier.position.set(cx + 0.25, y1 + 0.15, cz + 0.3);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), toyMats[1]);
    hat.position.set(cx + 0.25, y1 + 0.35, cz + 0.3);
    root.add(ball, block, soldier, hat);
  });
}

// Labyrinth: torches in iron brackets on the walls (flickering), bones and
// skulls on the floor, chains hanging from the walls, fallen stones. Placed
// with a seeded random so everyone sees the same maze.
// The Circus: the red ring in the middle of the big top, a tall centre pole,
// circus balls on the pedestals, strings of coloured bulbs across the tent.
// Playplace: faded plastic play balls scattered over the floor (just for looks,
// you walk through them), padded colour bands round the tower's legs.
function decoratePlayplace(root, rows, { cellX, cellZ, cs }) {
  const h = rows.length, w = rows[0].length;
  let seed = 75;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const spots = [];
  for (let i = 0; i < 260; i++) {
    const x = 1 + Math.floor(rnd() * (w - 2)), y = 1 + Math.floor(rnd() * (h - 2));
    if (rows[y][x] !== '.') continue;
    spots.push([cellX(x) + (rnd() - 0.5) * cs * 0.9, cellZ(y) + (rnd() - 0.5) * cs * 0.9]);
  }
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color(), cols = [0xa83a30, 0x3a5a9a, 0xb89a30, 0x3a8a50];
  spots.forEach(([x, z], i) => { balls.setMatrixAt(i, m4.makeTranslation(x, 0.08, z)); balls.setColorAt(i, col.setHex(cols[i % 4])); });
  root.add(balls);
  const pad = new THREE.MeshLambertMaterial({ color: 0xb8432e });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rows[y][x] !== '#' || x === 0 || y === 0 || x === w - 1 || y === h - 1) continue;
    const band = new THREE.Mesh(new THREE.BoxGeometry(cs + 0.06, 0.5, cs + 0.06), pad);
    band.position.set(cellX(x), 0.8, cellZ(y)); root.add(band);
  }
}

// The Theater (build 124): a glowing screen with a horror film at the front of
// each theater, red curtains beside it, seats on every seat row (cushions and
// backs on the low ledges), little aisle lights, an EXIT sign over the door
// between the screens, film posters in the lobby, and a popcorn machine on
// the counter. The films flicker; light from the screens spills into the rooms.
function decorateTheater(root, rows, { cellX, cellZ, cs, WH }) {
  const h = rows.length, w = rows[0].length, c = (w - 1) / 2;
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const screens = [];
  for (const [x0, x1, k] of [[1, c - 1, 0], [c + 1, w - 2, 1]]) {
    const X = (cellX(x0) + cellX(x1)) / 2, Wd = (x1 - x0 + 1) * cs - 1.4, Z = cellZ(0) + cs / 2 + 0.06;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.3, 3.3, 0.08), L({ color: 0x050405 })); frame.position.set(X, 2.85, Z); root.add(frame);
    const mat = new THREE.MeshBasicMaterial({ map: filmFrame(k), fog: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(Wd, 3.0), mat); scr.position.set(X, 2.85, Z + 0.05); root.add(scr);
    for (const sx of [-1, 1]) {   // curtains: red folds hanging beside the screen
      for (let i = 0; i < 5; i++) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, WH - 0.2, 8), L({ color: i % 2 ? 0x6a0a10 : 0x8a1018 }));
        f.position.set(X + sx * (Wd / 2 + 0.15 + i * 0.18), (WH - 0.2) / 2, Z + 0.18); root.add(f);
      }
    }
    const valance = new THREE.Mesh(new THREE.BoxGeometry(Wd + 2.2, 0.6, 0.3), L({ color: 0x7a0c14 })); valance.position.set(X, WH - 0.35, Z + 0.2); root.add(valance);
    const glow = new THREE.PointLight(0xb8c4ff, 6, 18, 1.4); glow.position.set(X, 2.6, Z + 2.5); root.add(glow);
    screens.push({ mat, glow, k });
  }
  // Seats on every seat-row ledge cell: three per cell, cushion and back
  // (the ledge is the solid part; the backs are thin and low).
  const seatMat = L({ color: 0x9a1420 }), armMat = L({ color: 0x1a1214 });
  const cushion = new THREE.BoxGeometry(cs / 3 - 0.08, 0.12, cs * 0.55), back = new THREE.BoxGeometry(cs / 3 - 0.08, 0.5, 0.1), arm = new THREE.BoxGeometry(0.05, 0.18, cs * 0.5);
  const cells = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (rows[y][x] === 'h') cells.push([x, y]);
  const n = cells.length * 3;
  const iC = new THREE.InstancedMesh(cushion, seatMat, n), iB = new THREE.InstancedMesh(back, seatMat, n), iA = new THREE.InstancedMesh(arm, armMat, n + cells.length);
  const m4 = new THREE.Matrix4(); let k = 0, a = 0;
  const top = 0.8;   // the seat row's ledge height (theater.js ledgeHeight)
  for (const [x, y] of cells) {
    const X = cellX(x), Z = cellZ(y);
    for (let i = 0; i < 3; i++) {
      const sx = X - cs / 3 + i * cs / 3;
      iC.setMatrixAt(k, m4.makeTranslation(sx, top + 0.06, Z - 0.05));
      iB.setMatrixAt(k, m4.makeTranslation(sx, top + 0.3, Z + cs * 0.3));   // backs toward the doors (the seats face the screen)
      iA.setMatrixAt(a++, m4.makeTranslation(sx - cs / 6, top + 0.09, Z));
      k++;
    }
    iA.setMatrixAt(a++, m4.makeTranslation(X + cs / 2, top + 0.09, Z));
  }
  root.add(iC, iB, iA);
  // Little lights along the aisles, next to the seat rows.
  const aisle = new THREE.MeshBasicMaterial({ color: 0xffb040 });
  for (const [x, y] of cells) for (const dx of [-1, 1]) if (rows[y][x + dx] === '.') {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), aisle); l.position.set(cellX(x) + dx * (cs / 2 + 0.03), 0.1, cellZ(y)); root.add(l);
  }
  // EXIT sign over the door between the theaters.
  for (let y = 1; y < h - 1; y++) if (rows[y][c] === '.' && rows[y - 1][c] === '#' && y < 6) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 48; const g = cv.getContext('2d');
    g.fillStyle = '#0a2a0a'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#40ff60'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('EXIT', 64, 37);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    for (const sx of [-1, 1]) { const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.26), new THREE.MeshBasicMaterial({ map: tex })); sign.position.set(cellX(c) + sx * (cs / 2 + 0.01), 2.6, cellZ(y)); sign.rotation.y = sx * Math.PI / 2; root.add(sign); }
  }
  // Film posters in lighted frames on the lobby side of the theater wall.
  const titles = ['THE HUSH', 'NO VACANCY', 'BACKROOMS II', 'THE PALE ONE', 'MIDNIGHT SHOW', 'DO NOT ENTER'];
  let p = 0;
  for (let x = 1; x < w - 1; x++) {
    if (rows[13]?.[x] !== '#' || rows[14]?.[x] !== '.' || x % 3) continue;
    const cv = document.createElement('canvas'); cv.width = 96; cv.height = 140; const g = cv.getContext('2d');
    const hue = (p * 53) % 360; g.fillStyle = `hsl(${hue},40%,12%)`; g.fillRect(0, 0, 96, 140);
    g.fillStyle = '#050505'; g.beginPath(); g.ellipse(48, 70, 18, 30, 0, 0, 7); g.fill(); g.fillStyle = '#ff3030'; g.fillRect(40, 58, 4, 3); g.fillRect(52, 58, 4, 3);
    g.fillStyle = '#f0e0c0'; g.font = 'bold 12px serif'; g.textAlign = 'center'; g.fillText(titles[p % titles.length], 48, 128); g.fillText('NOW SHOWING', 48, 16);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 0.05), L({ color: 0x8a6a2a })); frame.position.set(cellX(x), 1.9, cellZ(13) + cs / 2 + 0.03); root.add(frame);
    const post = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.28), new THREE.MeshBasicMaterial({ map: tex })); post.position.set(cellX(x), 1.9, cellZ(13) + cs / 2 + 0.06); root.add(post);
    p++;
  }
  // A popcorn machine on the concession counter.
  let done = false;
  for (let y = 1; y < h - 1 && !done; y++) for (let x = 1; x < w - 1 && !done; x++) if (rows[y][x] === 'b' && rows[y][x + 1] === 'b' && y > 14) {
    const X = cellX(x), Z = cellZ(y), top2 = 1.0;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.5), new THREE.MeshLambertMaterial({ color: 0xffe080, emissive: 0x6a4a10, transparent: true, opacity: 0.75 })); box.position.set(X, top2 + 0.4, Z); root.add(box);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.56), L({ color: 0xb01818 })); roof.position.set(X, top2 + 0.85, Z); root.add(roof);
    const corn = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.42), L({ color: 0xf0e0a0 })); corn.position.set(X, top2 + 0.15, Z); root.add(corn);
    done = true;
  }
  return {
    tick(t, bright) {
      for (const s of screens) {
        const fl = (0.78 + 0.22 * Math.abs(Math.sin(t * 23 + s.k * 3))) * (Math.random() < 0.02 ? 0.4 : 1) * bright;
        s.mat.color.setScalar(fl);
        s.glow.intensity = 6 * fl;
        s.mat.map.offset.x = Math.random() < 0.05 ? (Math.random() - 0.5) * 0.01 : 0;   // the film jumps now and then
      }
    },
  };
}

// ---- The Haunted School (build 148) --------------------------------------------
// Lockers along the hallways, desks + chairs, chalkboards with creepy writing,
// book spines on the library shelves, a wooden gym floor with hoops,
// cafeteria trays, papers and blood on the floors, a clock and a trophy case.
function decorateHauntedSchool(root, colliders, rows, boxes, { cellX, cellZ, cs, WH, def }) {
  let seed = 82;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const h = rows.length, w = rows[0].length;
  const at = (x, y) => rows[y]?.[x] ?? '#';
  const wall = (x, y) => at(x, y) === '#';
  const hall = (x, y) => ',sP'.includes(at(x, y)) && x >= 19 && x <= 21 || (y >= 15 && y <= 17 && ',sP'.includes(at(x, y)));
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const pending = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const place = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const B = (sx, sy, sz) => new THREE.BoxGeometry(sx, sy, sz);
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });

  // Lockers: on every wall face beside a hallway cell (three per cell), some hanging open.
  const lockerM = [L(0x3a5a8a), L(0x8a2a24), L(0x4a6a4a)], lockerD = L(0x1a1a1c), vent = L(0x2a2a2a);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!hall(x, y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!wall(x + dx, y + dy)) continue;
      if (x + dx === 0 || x + dx === w - 1 || y + dy === 0 || y + dy === h - 1) continue;   // not on the outside walls
      if (x + dx === 22 && y === 28) continue;   // the trophy case goes there
      const mat = lockerM[(x + y) % 3];
      const fx = cellX(x) + dx * (cs / 2 - 0.2), fz = cellZ(y) + dy * (cs / 2 - 0.2);
      const along = dx === 0;   // the wall runs along x
      solid(fx - (along ? cs / 2 : 0.2), 0, fz - (along ? 0.2 : cs / 2), fx + (along ? cs / 2 : 0.2), 1.9, fz + (along ? 0.2 : cs / 2));
      for (let k = 0; k < 3; k++) {
        const u = (k - 1) * cs / 3;
        const lx = fx + (along ? u : 0), lz = fz + (along ? 0 : u);
        place(B(along ? cs / 3 - 0.04 : 0.4, 1.9, along ? 0.4 : cs / 3 - 0.04), mat, lx, 0.95, lz);
        place(B(along ? 0.3 : 0.02, 0.2, along ? 0.02 : 0.3), vent, lx - dx * 0.21, 1.6, lz - dy * 0.21);   // the vents
        if (R() < 0.12) place(B(along ? cs / 3 - 0.06 : 0.03, 1.8, along ? 0.03 : cs / 3 - 0.06), lockerD, lx - dx * 0.21, 0.95, lz - dy * 0.21);   // open and dark inside
      }
    }
  }
  // Desks (with a chair behind each; some pushed crooked).
  const deskTop = L(0x9a7a4a), metal = L(0x3a3c40), seatM = L(0x2a4a7a);
  const desks = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === 'D') desks.push([cellX(x), cellZ(y)]);
  for (const [x, z] of desks) {
    const tw = R() < 0.25 ? (R() - 0.5) * 0.8 : 0;
    place(B(1.0, 0.05, 0.62), deskTop, x, 0.73, z, 0, tw);
    for (const [sx, sz] of [[-0.44, -0.26], [0.44, -0.26], [-0.44, 0.26], [0.44, 0.26]]) place(B(0.04, 0.72, 0.04), metal, x + sx, 0.36, z + sz);
    place(B(0.95, 0.2, 0.02), metal, x, 0.6, z - 0.28, 0, tw);
    const cz = z + 0.6;   // the chair (the board is to the north: -z)
    if (R() < 0.15) { place(B(0.45, 0.04, 0.42), seatM, x + 0.4, 0.05, cz + 0.2, Math.PI / 2 * 0.95, R() * 3); continue; }   // knocked over
    place(B(0.45, 0.04, 0.42), seatM, x, 0.44, cz, 0, tw);
    place(B(0.45, 0.4, 0.04), seatM, x, 0.7, cz + 0.2, 0, tw);
    for (const [sx, sz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) place(B(0.03, 0.44, 0.03), metal, x + sx, 0.22, cz + sz);
  }
  // Library: book spines on both long sides of every shelf.
  const bookM = [L(0x8a2020), L(0x204a8a), L(0x2a6a2a), L(0x8a6a20), L(0x4a2a6a), L(0x6a4a2a)];
  for (const [x0, y0, z0, x1, y1, z1] of boxes.ledge) {
    const rm = def.rooms.find((r) => (r.kind === 'library' || r.kind === 'office') && x0 > cellX(r.x0) - cs && x1 < cellX(r.x1) + cs && z0 > cellZ(r.y0) - cs && z1 < cellZ(r.y1) + cs);
    if (!rm) continue;
    for (const zf of [z0 - 0.02, z1 + 0.02]) for (const yy of [0.35, 0.95, 1.55]) {
      let bx = x0 + 0.03;
      while (bx < x1 - 0.1) { const bw = 0.05 + R() * 0.07, bh = 0.3 + R() * 0.15; place(B(bw, bh, 0.04), bookM[Math.floor(R() * 6)], bx + bw / 2, yy + bh / 2 - 0.15, zf); bx += bw + 0.01; }
    }
  }
  // Chalkboards (with creepy writing) on the north wall of each classroom and the lab.
  for (const r of def.rooms) {
    if (!r.board) continue;
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#1e3a2a'; g.fillRect(0, 0, 512, 192);
    for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(Math.random() * 512, Math.random() * 192, 20 + Math.random() * 60, 6 + Math.random() * 14); }   // old smudges
    g.fillStyle = '#eeeee0'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
    const lines = r.board.split('\n'); lines.forEach((l, i) => g.fillText(l, 256, 80 + i * 54 - (lines.length - 1) * 20));
    g.fillStyle = 'rgba(160,10,10,0.8)'; g.font = 'italic 26px sans-serif'; g.fillText('2 + 2 = 5', 90, 170); g.fillText('help', 440, 40);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), new THREE.MeshLambertMaterial({ map: tex }));
    const mx = (cellX(r.x0) + cellX(r.x1)) / 2;
    board.position.set(mx, 1.7, cellZ(r.y0) - cs / 2 + 0.03); root.add(board);
    place(B(4.4, 0.1, 0.12), L(0x6a4a2a), mx, 0.93, cellZ(r.y0) - cs / 2 + 0.06);   // chalk tray / frame
    place(B(4.4, 0.08, 0.06), L(0x6a4a2a), mx, 2.48, cellZ(r.y0) - cs / 2 + 0.03);
    // a clock above it, stopped at 3:00
    const clock = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), L(0xf0ece0)); clock.position.set(mx + 2.6, 2.6, cellZ(r.y0) - cs / 2 + 0.03); root.add(clock);
    place(B(0.02, 0.16, 0.01), metal, mx + 2.6, 2.66, cellZ(r.y0) - cs / 2 + 0.05); place(B(0.12, 0.02, 0.01), metal, mx + 2.66, 2.6, cellZ(r.y0) - cs / 2 + 0.05);
  }
  // Gym: a wooden floor with court lines, a hoop at each end.
  const gym = def.rooms.find((r) => r.kind === 'gym');
  if (gym) {
    const gx0 = cellX(gym.x0) - cs / 2, gx1 = cellX(gym.x1) + cs / 2, gz0 = cellZ(gym.y0) - cs / 2, gz1 = cellZ(gym.y1) + cs / 2;
    const c = document.createElement('canvas'); c.width = 512; c.height = 384;
    const g = c.getContext('2d');
    for (let y = 0; y < 384; y += 12) { g.fillStyle = ['#b07a3a', '#a06a30', '#b8844a'][(y / 12) % 3]; g.fillRect(0, y, 512, 11); }
    g.strokeStyle = '#f0f0f0'; g.lineWidth = 5; g.strokeRect(30, 30, 452, 324); g.beginPath(); g.moveTo(256, 30); g.lineTo(256, 354); g.stroke();
    g.beginPath(); g.arc(256, 192, 50, 0, 7); g.stroke(); g.strokeStyle = '#c02020'; g.strokeRect(30, 130, 70, 124); g.strokeRect(412, 130, 70, 124);
    for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(90,0,0,0.5)'; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 384, 10 + Math.random() * 20, 6 + Math.random() * 10, Math.random() * 3, 0, 7); g.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0), new THREE.MeshLambertMaterial({ map: tex }));
    fl.rotation.x = -Math.PI / 2; fl.position.set((gx0 + gx1) / 2, 0.01, (gz0 + gz1) / 2); root.add(fl);
    for (const [hx, s] of [[gx0, 1], [gx1, -1]]) {
      const zc = (gz0 + gz1) / 2;
      place(B(0.06, 1.1, 1.8), L(0xf0f0f0), hx + s * 0.05, 2.9, zc);                 // backboard
      place(new THREE.TorusGeometry(0.25, 0.02, 6, 16), L(0xe05010), hx + s * 0.35, 2.6, zc, Math.PI / 2);   // rim
    }
  }
  // Cafeteria: trays, cartons and spilled food on the tables.
  const cafe = def.rooms.find((r) => r.kind === 'cafe');
  const trayM = L(0xa8a090), milkM = L(0xf0f0f0), foodM = [L(0x8a5a20), L(0x6a8a2a), L(0xb03020)];
  for (const [x0, y0, z0, x1, y1, z1] of boxes.crate) {
    if (!cafe || x0 < cellX(cafe.x0) - cs || x1 > cellX(cafe.x1) + cs || z0 < cellZ(cafe.y0) - cs || z1 > cellZ(cafe.y1) + cs) continue;
    if (R() < 0.5) { const x = x0 + R() * (x1 - x0), z = z0 + 0.2 + R() * (z1 - z0 - 0.4); place(B(0.45, 0.03, 0.32), trayM, x, y1 + 0.015, z, 0, R()); place(new THREE.SphereGeometry(0.07, 6, 4), foodM[Math.floor(R() * 3)], x + 0.08, y1 + 0.06, z); }
    if (R() < 0.4) place(B(0.07, 0.12, 0.07), milkM, x0 + R() * (x1 - x0), y1 + 0.06, z0 + 0.3, 0, 0, R() < 0.3 ? Math.PI / 2 : 0);
  }
  // Papers, blood and a few fallen books all over the floor; a trophy case in the middle hallway.
  const paper = L(0xecece0), blood = new THREE.MeshBasicMaterial({ color: 0x4a0606, transparent: true, opacity: 0.8 });
  for (let k = 0; k < 160; k++) {
    const x = 1 + Math.floor(R() * (w - 2)), y = 1 + Math.floor(R() * (h - 2));
    if (!'.,sP'.includes(at(x, y))) continue;
    const px = cellX(x) + (R() - 0.5) * cs * 0.8, pz = cellZ(y) + (R() - 0.5) * cs * 0.8;
    if (k % 4 === 0) place(new THREE.CircleGeometry(0.2 + R() * 0.4, 10), blood, px, 0.012, pz, -Math.PI / 2);
    else place(B(0.21, 0.004, 0.29), paper, px, 0.006, pz, 0, R() * 3);
  }
  const caseX = cellX(22) - cs / 2 + 0.01;   // on the east wall of the middle hallway, by the gym door
  const glass = new THREE.MeshLambertMaterial({ color: 0x9ab8c8, transparent: true, opacity: 0.3 });
  place(B(0.02, 1.2, 1.6), glass, caseX - 0.32, 1.5, cellZ(28)); place(B(0.3, 0.05, 1.6), L(0x5a3a1a), caseX - 0.16, 0.9, cellZ(28));
  for (let k = 0; k < 4; k++) place(new THREE.CylinderGeometry(0.05, 0.08, 0.3, 8), L(0xd8b030, { emissive: 0x302000 }), caseX - 0.15, 1.08, cellZ(28) - 0.6 + k * 0.4);
  solid(caseX - 0.33, 0, cellZ(28) - 0.8, caseX, 2.1, cellZ(28) + 0.8);
  // Writing on the walls.
  for (const [x, y, txt, dz] of [[20, 13, 'RUN', 0], [2, 16, 'NO ESCAPE', 0], [58, 16, 'IT WALKS THE HALLS', 0]]) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const g = c.getContext('2d'); g.fillStyle = 'rgba(120,8,8,0.9)'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(txt, 128, 64);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.68), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    // on the nearest wall: west/east ends of the main hallway, the north end of the middle one
    if (x === 2) { m.position.set(cellX(1) - cs / 2 + 0.02, 2.3, cellZ(y)); m.rotation.y = Math.PI / 2; }
    else if (x === 58) { m.position.set(cellX(59) + cs / 2 - 0.02, 2.3, cellZ(y)); m.rotation.y = -Math.PI / 2; }
    else { m.position.set(cellX(x), 2.5, cellZ(1) - cs / 2 + 0.02); }
    root.add(m);
  }
  // ---- Build 159: the new rooms ----
  const cellsIn = (kind, ch) => { const out = []; for (const r of def.rooms.filter((q) => q.kind === kind)) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (at(x, y) === ch) out.push([x, y]); return out; };
  const roomOf = (kind) => def.rooms.find((r) => r.kind === kind);
  const CH_ = def.crateHeight, LH = def.ledgeHeight;
  const canvasMat = (w2, h2, draw, basic = false) => { const c = document.createElement('canvas'); c.width = w2; c.height = h2; draw(c.getContext('2d'), w2, h2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return basic ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshLambertMaterial({ map: t }); };
  const sign = (txt, x, y, z, ry, w2 = 2.4, bg = '#1a2a1e', fg = '#e8f0d8') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, w2 * 0.28), canvasMat(512, 144, (g, W2, H2) => { g.fillStyle = bg; g.fillRect(0, 0, W2, H2); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, W2 - 10, H2 - 10); g.fillStyle = fg; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.fillText(txt, W2 / 2, 92); })); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); };
  const northWall = (r) => cellZ(r.y0) - cs / 2 + 0.03, midX = (r) => (cellX(r.x0) + cellX(r.x1)) / 2;
  const cover = (cells, mat, hgt, pad = 0.01) => { for (const [x, y] of cells) place(B(cs + pad, hgt + pad, cs + pad), mat, cellX(x), hgt / 2, cellZ(y)); };
  const white = L(0xeceae4), black = L(0x141416), redM = L(0x8a1418), steel = L(0x8a9094);
  // MUSIC: the piano (black, lid up, keys), music stands by the risers, a drum kit.
  const music = roomOf('music');
  if (music) {
    const pc = cellsIn('music', 'b').filter(([, y]) => y === 2), px0 = cellX(Math.min(...pc.map((c) => c[0]))) - cs / 2, px1 = cellX(Math.max(...pc.map((c) => c[0]))) + cs / 2, pz = cellZ(2);
    place(B(px1 - px0 + 0.02, CH_ + 0.2, cs * 0.8), black, (px0 + px1) / 2, (CH_ + 0.2) / 2, pz);
    place(B(px1 - px0 - 0.2, 0.04, 0.3), white, (px0 + px1) / 2, CH_ + 0.05, pz + cs * 0.4 + 0.12);
    for (let k = 0; k < 22; k++) place(B(0.05, 0.05, 0.18), black, px0 + 0.2 + k * (px1 - px0 - 0.4) / 22, CH_ + 0.09, pz + cs * 0.4 + 0.08);
    place(B(px1 - px0, 0.03, cs * 0.75), black, (px0 + px1) / 2, CH_ + 0.75, pz - 0.2, -0.6);
    for (const [x, y] of [[43, 4], [45, 4], [47, 4], [43, 7], [46, 7]]) { place(B(0.03, 1.1, 0.03), steel, cellX(x), 0.55, cellZ(y)); place(B(0.45, 0.3, 0.02), steel, cellX(x), 1.15, cellZ(y), -0.3); }
    const dx = cellX(42), dz = cellZ(2);
    for (const [ox, oz, r, hh] of [[0, 0, 0.32, 0.45], [0.55, 0.1, 0.2, 0.6], [-0.5, 0.2, 0.2, 0.6], [0.3, -0.45, 0.18, 0.75]]) place(new THREE.CylinderGeometry(r, r, 0.25, 14), ox === 0 ? redM : white, dx + ox, hh, dz + oz, ox === 0 ? Math.PI / 2 : 0);
    place(new THREE.CylinderGeometry(0.3, 0.3, 0.01, 14), L(0xc8a040), dx - 0.2, 1.1, dz - 0.5);
  }
  // ART: easels with creepy paintings, paint splats, paint pots on the shelves.
  const art = roomOf('art');
  if (art) {
    const faces = ['eyes', 'smile', 'figure', 'hand'];
    [[52, 3], [55, 3], [58, 4], [54, 7], [58, 10], [55, 11]].forEach(([x, y], i) => {
      const ex = cellX(x), ez = cellZ(y), kind = faces[i % 4];
      for (const [a, b] of [[-0.3, 0.2], [0.3, 0.2], [0, -0.3]]) place(B(0.04, 1.7, 0.04), L(0x7a5a34), ex + a, 0.85, ez + b, b < 0 ? 0.2 : -0.15);
      const pm = canvasMat(256, 256, (g) => { g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#111';
        if (kind === 'eyes') { for (const [cx2, cy2] of [[80, 110], [176, 110]]) { g.beginPath(); g.ellipse(cx2, cy2, 40, 26, 0, 0, 7); g.fill(); g.fillStyle = '#c00'; g.beginPath(); g.arc(cx2, cy2, 12, 0, 7); g.fill(); g.fillStyle = '#111'; } }
        else if (kind === 'smile') { g.lineWidth = 10; g.strokeStyle = '#111'; g.beginPath(); g.arc(128, 100, 90, 0.2, Math.PI - 0.2); g.stroke(); for (let k = 0; k < 9; k++) g.fillRect(60 + k * 16, 170, 8, 24); }
        else if (kind === 'figure') { g.fillRect(110, 60, 36, 150); g.beginPath(); g.arc(128, 50, 28, 0, 7); g.fill(); g.fillRect(70, 90, 116, 14); g.fillStyle = '#fff'; g.fillRect(116, 44, 8, 6); g.fillRect(134, 44, 8, 6); }
        else { g.fillStyle = '#7a0a0a'; for (let k = 0; k < 5; k++) { g.save(); g.translate(128, 170); g.rotate(-0.8 + k * 0.4); g.fillRect(-10, -150, 20, 110); g.restore(); } g.beginPath(); g.arc(128, 170, 60, 0, 7); g.fill(); }
        g.fillStyle = '#7a0a0a'; g.font = 'bold 22px sans-serif'; g.fillText(['I SEE YOU', 'SMILE', 'IT', 'HELP'][i % 4], 20, 240); });
      const canvas2 = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), pm); canvas2.position.set(ex, 1.35, ez + 0.23); canvas2.rotation.x = -0.15; root.add(canvas2);
    });
    const paintC = [0xd02020, 0x2060d0, 0xf0c020, 0x20a040, 0x9030c0];
    for (let k = 0; k < 30; k++) { const x = art.x0 + R() * (art.x1 - art.x0), y = art.y0 + R() * (art.y1 - art.y0); place(new THREE.CircleGeometry(0.1 + R() * 0.25, 8), new THREE.MeshBasicMaterial({ color: paintC[k % 5] }), cellX(0) + x * cs, 0.013, cellZ(0) + y * cs, -Math.PI / 2); }
    for (const [x, y] of cellsIn('art', 'h')) for (let k = 0; k < 4; k++) place(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8), L(paintC[(x + k) % 5]), cellX(x) - 0.6 + k * 0.4, LH + 0.09, cellZ(y));
  }
  // AUDITORIUM: red seat backs on the rows, velvet curtains and a banner over the stage.
  const stage = roomOf('stage');
  if (stage) {
    const seatM = L(0x7a1a1e);
    for (const [x, y] of cellsIn('stage', 'b')) {
      if (x >= 56) continue;
      for (const o of [-0.5, 0.5]) { place(B(0.08, 0.55, 0.8), seatM, cellX(x) - 0.75, CH_ + 0.28, cellZ(y) + o * cs * 0.5); place(B(0.7, 0.08, 0.8), seatM, cellX(x) - 0.2, CH_ + 0.04, cellZ(y) + o * cs * 0.5); }
    }
    const sx = cellX(59) + cs / 2 - 0.08, sz0 = cellZ(20) - cs / 2, sz1 = cellZ(30) + cs / 2, curtain = L(0x8a0a14), gold = L(0xc89a30);
    for (let z = sz0; z < sz1; z += 0.5) place(B(0.12, WH, 0.5), curtain, sx - (Math.round(z * 2) % 2) * 0.06, WH / 2, z + 0.25);
    for (const zz of [sz0 + 1.2, sz1 - 1.2]) place(B(1.4, WH - 0.6, 1.6), curtain, cellX(55) + cs / 2 + 0.7, (WH - 0.6) / 2 + 0.3, zz);
    place(B(4.2, 0.35, sz1 - sz0), curtain, cellX(57) + 0.3, WH - 0.2, (sz0 + sz1) / 2);
    place(B(0.1, 0.1, sz1 - sz0), gold, cellX(55) + cs / 2 + 0.05, CH_ + 0.05, (sz0 + sz1) / 2);
    sign('SPRING SHOW', sx - 0.15, WH - 0.85, (sz0 + sz1) / 2, -Math.PI / 2, 3.2, '#3a0a0e', '#f0d080');
    const mic = cellZ(25); place(B(0.03, 1.5, 0.03), steel, cellX(57), CH_ + 0.75, mic); place(new THREE.SphereGeometry(0.06, 8, 6), black, cellX(57), CH_ + 1.55, mic);
  }
  // BATHROOMS: tiled stall partitions, toilets in the stalls, sinks with a mirror over them.
  const bath = roomOf('bath');
  if (bath) {
    const tileM = L(0x8ab0b8), porc = L(0xf2f2ee);
    cover(cellsIn('bath', 'h'), tileM, LH + 0.02);
    for (const x of [3, 5, 7]) { const tx = cellX(x), tz = cellZ(34) - 0.2; place(B(0.42, 0.42, 0.55), porc, tx, 0.21, tz); place(B(0.44, 0.5, 0.2), porc, tx, 0.65, tz - 0.4); place(new THREE.TorusGeometry(0.17, 0.04, 6, 14), porc, tx, 0.44, tz + 0.05, Math.PI / 2); }
    for (let x = 2; x <= 7; x++) { place(new THREE.CylinderGeometry(0.28, 0.2, 0.14, 12), porc, cellX(x), CH_ + 0.07, cellZ(44) + 0.15); place(B(0.04, 0.2, 0.04), steel, cellX(x), CH_ + 0.12, cellZ(44) + 0.55); }
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(cellX(7) - cellX(2) + cs, 1.1), canvasMat(1024, 160, (g, W2, H2) => { const gr = g.createLinearGradient(0, 0, W2, H2); gr.addColorStop(0, '#b8c4c8'); gr.addColorStop(1, '#6a7880'); g.fillStyle = gr; g.fillRect(0, 0, W2, H2); g.fillStyle = 'rgba(140,6,6,0.9)'; g.font = 'bold 70px sans-serif'; g.textAlign = 'center'; g.fillText('IT IS BEHIND YOU', W2 / 2, 105); }));
    mirror.position.set((cellX(2) + cellX(7)) / 2, 1.75, cellZ(45) + cs / 2 - 0.03); mirror.rotation.y = Math.PI; root.add(mirror);
    sign('RESTROOM', midX(bath), 2.6, northWall(bath) + 0.01, 0, 1.8);
  }
  // NURSE: beds with sheets and pillows, a curtain, the medicine cabinet, a red cross.
  const nurse = roomOf('nurse');
  if (nurse) {
    const sheet = L(0xe8ecee), pillow = L(0xf8f8f8), medM = L(0xf0f0f0);
    const beds = cellsIn('nurse', 'b');
    for (const [x, y] of beds) { if (beds.some(([a, b]) => a === x - 1 && b === y)) continue; const bx = cellX(x) + cs / 2; place(B(cs * 2 - 0.1, 0.18, cs * 0.75), sheet, bx, CH_ + 0.09, cellZ(y)); place(B(0.5, 0.14, cs * 0.55), pillow, bx - cs + 0.4, CH_ + 0.25, cellZ(y)); if (R() < 0.5) place(new THREE.CircleGeometry(0.2, 10), new THREE.MeshBasicMaterial({ color: 0x5a0808 }), bx + 0.3, CH_ + 0.19, cellZ(y), -Math.PI / 2); }
    cover(cellsIn('nurse', 'h'), medM, LH + 0.02);
    for (const [x, y] of cellsIn('nurse', 'h')) { place(B(0.5, 0.15, 0.02), redM, cellX(x), 1.4, cellZ(y) + cs / 2 + 0.02); place(B(0.15, 0.5, 0.02), redM, cellX(x), 1.4, cellZ(y) + cs / 2 + 0.02); }
    sign("NURSE", midX(nurse), 2.6, northWall(nurse) + 0.01, 0, 1.6, '#f0f0f0', '#b01010');
  }
  // PRINCIPAL'S OFFICE: a dark desk with a lamp and a name plate, a big chair, a rug.
  const office = roomOf('office');
  if (office) {
    const dk = cellsIn('office', 'b'), dx0 = cellX(Math.min(...dk.map((c) => c[0]))) - cs / 2, dx1 = cellX(Math.max(...dk.map((c) => c[0]))) + cs / 2, dz = cellZ(dk[0][1]);
    place(B(dx1 - dx0 + 0.1, 0.06, cs + 0.1), L(0x3a2414), (dx0 + dx1) / 2, CH_ + 0.03, dz);
    place(new THREE.CylinderGeometry(0.1, 0.14, 0.05, 10), L(0x2a5a2a), dx1 - 0.5, CH_ + 0.08, dz - 0.3); place(B(0.03, 0.4, 0.03), L(0xc8a040), dx1 - 0.5, CH_ + 0.3, dz - 0.3); place(new THREE.ConeGeometry(0.18, 0.2, 10, 1, true), L(0x2a6a2a, { side: THREE.DoubleSide }), dx1 - 0.5, CH_ + 0.55, dz - 0.3);
    place(B(0.5, 0.12, 0.04), L(0xc8a040), (dx0 + dx1) / 2, CH_ + 0.12, dz + cs / 2 - 0.1);
    place(B(0.7, 0.08, 0.7), black, (dx0 + dx1) / 2, 0.5, dz - cs); place(B(0.7, 1.0, 0.1), black, (dx0 + dx1) / 2, 1.0, dz - cs - 0.35);
    place(B(5, 0.01, 4), L(0x5a1a1a), (dx0 + dx1) / 2, 0.011, dz + 1);
    sign("PRINCIPAL", midX(office), 2.75, northWall(office) + 0.01, 0, 1.8, '#2a1a0e', '#e0c080');
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), canvasMat(128, 160, (g) => { g.fillStyle = '#c8b890'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#222'; g.beginPath(); g.arc(64, 60, 30, 0, 7); g.fill(); g.fillRect(24, 95, 80, 65); g.fillStyle = '#fff'; g.fillRect(50, 55, 8, 5); g.fillRect(70, 55, 8, 5); g.strokeStyle = '#5a3a1a'; g.lineWidth = 10; g.strokeRect(0, 0, 128, 160); }));
    frame.position.set(cellX(office.x1) + cs / 2 - 0.03, 1.8, cellZ(39)); frame.rotation.y = -Math.PI / 2; root.add(frame);
  }
  // TEACHERS' LOUNGE: a couch, a coffee table with mugs, the fridge, a noticeboard.
  const lounge = roomOf('lounge');
  if (lounge) {
    const couch = L(0x5a6a3a);
    const cc = cellsIn('lounge', 'b').filter(([, y]) => y === 44), cx0 = cellX(Math.min(...cc.map((c) => c[0]))) - cs / 2, cx1 = cellX(Math.max(...cc.map((c) => c[0]))) + cs / 2, cz = cellZ(44);
    place(B(cx1 - cx0, 0.2, cs * 0.8), couch, (cx0 + cx1) / 2, CH_ + 0.05, cz); place(B(cx1 - cx0, 0.7, 0.3), couch, (cx0 + cx1) / 2, CH_ + 0.35, cz + cs * 0.4); for (const xx of [cx0 + 0.15, cx1 - 0.15]) place(B(0.3, 0.45, cs * 0.8), couch, xx, CH_ + 0.2, cz);
    for (const [x, y] of cellsIn('lounge', 'b').filter(([, y2]) => y2 === 39)) for (let k = 0; k < 2; k++) place(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), k ? L(0xe0e0e0) : redM, cellX(x) + (k - 0.5) * 0.6, CH_ + 0.05, cellZ(y) + (R() - 0.5) * 0.6);
    cover(cellsIn('lounge', 'h'), L(0xe8e8e4), LH + 0.02);
    for (const [x, y] of cellsIn('lounge', 'h')) place(B(0.05, 0.5, 0.05), steel, cellX(x) + 0.6, 1.2, cellZ(y) + cs / 2 + 0.05);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), canvasMat(360, 220, (g) => { g.fillStyle = '#a07848'; g.fillRect(0, 0, 360, 220); const notes = ['STAFF MEETING\nCANCELLED', 'WHO TOOK\nMY LUNCH', 'DO NOT GO\nTO THE GYM\nAFTER DARK', 'MISSING:\nMR. HALE']; notes.forEach((n, i) => { g.fillStyle = ['#f0e890', '#f0f0f0', '#f8c0c0', '#f0f0f0'][i]; const x = 20 + (i % 2) * 170, y = 15 + Math.floor(i / 2) * 105; g.fillRect(x, y, 150, 92); g.fillStyle = '#222'; g.font = 'bold 18px sans-serif'; n.split('\n').forEach((l, j) => g.fillText(l, x + 8, y + 26 + j * 22)); }); }));
    board.position.set(midX(lounge), 1.7, northWall(lounge)); root.add(board);
  }
  // COMPUTER LAB: an old monitor on every desk; some screens glow with messages.
  const comp = roomOf('computer');
  if (comp) {
    const caseM = L(0xc8c0a8), screens = ['HELP', 'RUN', ':)', 'IT SEES', 'ERROR', '', 'BEHIND', '404'].map((t2) => canvasMat(128, 96, (g) => { g.fillStyle = t2 ? '#0a2a10' : '#050805'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#40ff60'; g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.fillText(t2, 64, 58); }, true));
    let k = 0;
    for (const [x, y] of cellsIn('computer', 'D')) {
      const mx = cellX(x), mz = cellZ(y) - 0.1;
      place(B(0.5, 0.42, 0.42), caseM, mx, 0.97, mz); place(B(0.55, 0.03, 0.2), caseM, mx, 0.77, mz + 0.35);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), screens[k++ % screens.length]); sc.position.set(mx, 0.99, mz + 0.215); root.add(sc);
    }
  }
  // JANITOR'S CLOSET: metal shelves of bottles and boxes, a mop and bucket, a dim bulb.
  const jan = roomOf('janitor');
  if (jan) {
    cover(cellsIn('janitor', 'h'), L(0x6a7074), LH + 0.02);
    const bottle = [L(0x2a6ad0), L(0xe0d020), L(0xe04040), L(0xf0f0f0)];
    for (const [x, y] of cellsIn('janitor', 'h')) for (let k = 0; k < 3; k++) place(new THREE.CylinderGeometry(0.07, 0.08, 0.3, 8), bottle[(x + y + k) % 4], cellX(x) - 0.5 + k * 0.5, LH + 0.17, cellZ(y) + (R() - 0.5) * 0.6);
    const bx = cellX(57), bz = cellZ(41);
    place(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 12), L(0xd0b020), bx, 0.2, bz); place(B(0.03, 1.4, 0.03), L(0x8a6a44), bx + 0.1, 0.9, bz, 0, 0, 0.25); place(B(0.3, 0.1, 0.12), L(0xd8d0c0), bx + 0.27, 0.15, bz, 0, 0, 0.25);
    place(new THREE.CircleGeometry(0.6, 12), new THREE.MeshBasicMaterial({ color: 0x3a3a2a, transparent: true, opacity: 0.5 }), bx - 0.3, 0.012, bz + 0.5, -Math.PI / 2);
    sign('STAFF ONLY', midX(jan), 2.6, northWall(jan) + 0.01, 0, 1.6, '#1a1a1a', '#e0c020');
  }
  // Room signs for the new rooms with a door to the main hallway.
  sign('MUSIC', cellX(45), 2.9, cellZ(14) + cs / 2 + 0.03, 0, 1.4); sign('ART', cellX(55), 2.9, cellZ(14) + cs / 2 + 0.03, 0, 1.4);
  sign('AUDITORIUM', cellX(48), 2.9, cellZ(18) - cs / 2 - 0.03, Math.PI, 2.0);

  for (const [mat, geos] of pending) root.add(new THREE.Mesh(mergeGeometries(geos), mat));
}

function decorateCircus(root, rows, { cellX, cellZ, cs, WH }) {
  const h = rows.length, w = rows[0].length, cx = (w - 1) / 2, cy = (h - 1) / 2;
  const X = cellX(cx), Z = cellZ(cy);
  const sc = (w - 1) / 38;   // build 85: the tent shrank with the map (was 39 cells wide)
  const ringR = Math.max(2.5, 3.1 * sc) * cs;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.22, 8, 48), new THREE.MeshLambertMaterial({ color: 0xb01818 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(X, 0.2, Z); root.add(ring);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(ringR, 40), new THREE.MeshLambertMaterial({ color: 0x6a4a28 }));
  sand.rotation.x = -Math.PI / 2; sand.position.set(X, 0.01, Z); root.add(sand);
  // Build 131: the middle of the ring is a pit now (no ring or sand over the hole).
  if (rows[Math.round(cy)]?.[Math.round(cx)] === '~') { root.remove(ring); root.remove(sand); }
  const ballCols = [0xd02020, 0x2050d0, 0xe0c020, 0x20a040];
  let k = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (rows[y][x] !== 'b' || Math.hypot(x - cx, y - cy) > 11 * sc) continue;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), new THREE.MeshLambertMaterial({ color: ballCols[k++ % 4] }));
    ball.position.set(cellX(x), 0.9 + 0.35, cellZ(y)); root.add(ball);
  }
  // strings of bulbs from the edge of the tent up toward the middle
  const bulbs = [], cols = [0xffd040, 0xff4060, 0x40c0ff, 0x60ff80];
  for (let a = 0; a < 12; a++) {
    const ang = a / 12 * Math.PI * 2, R0 = 11 * sc * cs;
    for (let i = 1; i < 18; i++) { const f = i / 18; bulbs.push([X + Math.cos(ang) * R0 * (1 - f), WH - 0.4 - Math.sin(f * Math.PI) * 0.7, Z + Math.sin(ang) * R0 * (1 - f)]); }
  }
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  bulbs.forEach(([x, y, z], i) => { inst.setMatrixAt(i, m4.makeTranslation(x, y, z)); inst.setColorAt(i, col.setHex(cols[i % 4])); });
  root.add(inst);
}

function decorateLabyrinth(root, rows, { cellX, cellZ, cs, WH }) {
  let seed = 99;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const h = rows.length, w = rows[0].length;
  const open = (x, y) => rows[y]?.[x] && rows[y][x] !== '#';
  const iron = new THREE.MeshLambertMaterial({ color: 0x2a2826 });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xcfc4a4 });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x5a544a });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a30 });
  const glowC = document.createElement('canvas'); glowC.width = glowC.height = 64;
  const gg = glowC.getContext('2d'); const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,190,110,0.9)'); gr.addColorStop(0.35, 'rgba(255,140,60,0.3)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
  gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
  const glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const parts = { iron: [], bone: [], stone: [], flame: [] };
  const put = (list, geo, x, y, z, rx = 0, ry = 0, rz = 0) => { geo.rotateX(rx); geo.rotateZ(rz); geo.rotateY(ry); geo.translate(x, y, z); list.push(geo.index ? geo.toNonIndexed() : geo); };
  const glows = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!open(x, y)) continue;
    const px = cellX(x), pz = cellZ(y);
    const walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !open(x + dx, y + dy));
    // Torch on a wall (about one cell in 7 that has a wall).
    if (walls.length && R() < 0.14) {
      const [dx, dy] = walls[Math.floor(R() * walls.length)];
      const wx = px + dx * (cs / 2 - 0.12), wz = pz + dy * (cs / 2 - 0.12), ty = 2.2;
      put(parts.iron, new THREE.BoxGeometry(0.06, 0.06, 0.25), wx - dx * 0.08, ty - 0.1, wz - dy * 0.08, 0, Math.atan2(dx, dy), 0);
      put(parts.iron, new THREE.CylinderGeometry(0.05, 0.03, 0.12, 6), wx - dx * 0.2, ty, wz - dy * 0.2);
      put(parts.flame, new THREE.ConeGeometry(0.06, 0.2, 6), wx - dx * 0.2, ty + 0.15, wz - dy * 0.2);
      const glow = new THREE.Sprite(glowMat);
      glow.position.set(wx - dx * 0.2, ty + 0.15, wz - dy * 0.2);
      glow.scale.setScalar(1.3);
      root.add(glow); glows.push(glow);
    }
    // Hanging chains.
    if (walls.length && R() < 0.04) {
      const [dx, dy] = walls[0];
      const wx = px + dx * (cs / 2 - 0.05), wz = pz + dy * (cs / 2 - 0.05);
      for (let k = 0; k < 10; k++) put(parts.iron, new THREE.TorusGeometry(0.035, 0.01, 4, 8), wx, 3.2 - k * 0.07, wz, 0, k % 2 ? Math.PI / 2 : 0, 0);
    }
    // Bones and skulls (earlier victims).
    if (R() < 0.08) {
      const bx = px + (R() - 0.5) * cs * 0.7, bz = pz + (R() - 0.5) * cs * 0.7;
      if (R() < 0.4) {
        const sk = new THREE.SphereGeometry(0.1, 10, 8); sk.scale(1, 0.85, 1.15);
        put(parts.bone, sk, bx, 0.08, bz, 0, R() * 6, 0.3);
        put(parts.bone, new THREE.BoxGeometry(0.1, 0.04, 0.08), bx, 0.03, bz + 0.09, 0, 0, 0);
      }
      for (let i = 0; i < 3; i++) put(parts.bone, new THREE.CylinderGeometry(0.018, 0.018, 0.35 + R() * 0.15, 6), bx + (R() - 0.5) * 0.4, 0.02, bz + (R() - 0.5) * 0.4, Math.PI / 2, R() * 6, 0);
    }
    // Fallen stones.
    if (R() < 0.05) for (let i = 0; i < 3; i++) put(parts.stone, new THREE.DodecahedronGeometry(0.1 + R() * 0.15, 0), px + (R() - 0.5) * cs * 0.6, 0.06, pz + (R() - 0.5) * cs * 0.6, R(), R(), R());
  }
  const mats = { iron, bone: boneMat, stone: stoneMat, flame: flameMat };
  for (const k of Object.keys(parts)) if (parts[k].length) root.add(new THREE.Mesh(mergeGeometries(parts[k]), mats[k]));
  return {
    tick(t, k) {
      const f = 0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.1);
      flameMat.color.setRGB(1 * k, 0.54 * f * k, 0.19 * f * k);
      glowMat.opacity = 0.75 * f * k;
    },
  };
}

// ---- Escape gate ---------------------------------------------------------------
function hazardTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#d8b018'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#161410';
  for (let k = -128; k < 256; k += 40) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 20, 0); g.lineTo(k + 148, 128); g.lineTo(k + 128, 128); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function buildGate(scene, colliders, cell, { w, h, cs, WH }) {
  const out = cell.y === h - 1 ? new THREE.Vector3(0, 0, 1) : cell.y === 0 ? new THREE.Vector3(0, 0, -1)
    : cell.x === 0 ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(1, 0, 0);
  const root = new THREE.Group(); // local +Z = outward, x = across the opening
  root.position.copy(cell.pos);
  root.rotation.y = Math.atan2(out.x, out.z);
  scene.add(root);
  root.updateMatrixWorld(true);
  const solid = (x0, y0, z0, x1, y1, z1) => {
    const b = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)).applyMatrix4(root.matrixWorld);
    const c = { min: b.min, max: b.max };
    colliders.push(c);
    return c;
  };
  const add = (geo, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const half = cs / 2;
  const hazard = new THREE.MeshLambertMaterial({ map: hazardTexture() });
  const steel = new THREE.MeshLambertMaterial({ color: 0x3a3836 });
  const rust = new THREE.MeshLambertMaterial({ color: 0x5a3018 });

  // Hazard-striped frame sticking out into the room.
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.35, WH, 0.5), hazard, sx * (half + 0.05), WH / 2, -half - 0.1);
  add(new THREE.BoxGeometry(cs + 0.8, 0.45, 0.5), hazard, 0, WH - 0.22, -half - 0.1);
  for (const sx of [-1, 1]) solid(sx * half - 0.13 + (sx > 0 ? 0 : -0.1), 0, -half - 0.35, sx * half + 0.13 + (sx > 0 ? 0.1 : 0), WH, -half + 0.15);
  // Red warning lamps + EXIT sign above.
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x400808 });
  for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.11, 10, 8), lampMat, sx * (half - 0.15), WH - 0.55, -half - 0.38);
  const sc = document.createElement('canvas');
  sc.width = 256; sc.height = 96;
  const sg = sc.getContext('2d');
  sg.fillStyle = '#0a2a10'; sg.fillRect(0, 0, 256, 96);
  sg.fillStyle = '#50ff70'; sg.font = 'bold 72px sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('EXIT', 128, 52);
  const signTex = new THREE.CanvasTexture(sc); signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = add(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshBasicMaterial({ map: signTex }), 0, WH - 0.62, -half - 0.36);
  sign.rotation.y = Math.PI;

  // The gate itself: thick bars + cross beams, slides up into the ceiling.
  const gate = new THREE.Group();
  gate.position.z = 0;
  root.add(gate);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const x = -half + 0.08 + (i * (cs - 0.16)) / (n - 1);
    add(new THREE.CylinderGeometry(0.045, 0.045, WH, 8), rust, x, WH / 2, 0, gate);
    add(new THREE.ConeGeometry(0.06, 0.16, 8), rust, x, 0.02, 0, gate).rotation.x = Math.PI; // spikes at the bottom
  }
  for (const y of [0.5, 1.5, 2.5]) add(new THREE.BoxGeometry(cs, 0.12, 0.12), steel, 0, y, 0, gate);
  const gateCollider = solid(-half, 0, -0.12, half, WH, 0.12);
  const closedBox = { min: gateCollider.min.clone(), max: gateCollider.max.clone() };

  // Corridor to daylight behind the gate (3 cells long).
  const L = cs * 3;
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x6a6450 });
  add(new THREE.BoxGeometry(cs, 0.1, L), new THREE.MeshLambertMaterial({ color: 0x4a4436 }), 0, -0.05, half + L / 2);
  add(new THREE.BoxGeometry(cs, 0.1, L), wallMat, 0, WH + 0.05, half + L / 2);
  solid(-half, -1, half, half, 0, half + L);
  solid(-half, WH, half, half, WH + 0.5, half + L);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.2, WH, L), wallMat, sx * (half + 0.1), WH / 2, half + L / 2);
    solid(sx > 0 ? half : -half - 0.2, 0, half, sx > 0 ? half + 0.2 : -half, WH, half + L);
  }
  solid(-half, 0, half + L, half, WH, half + L + 0.2);
  const daylight = new THREE.MeshBasicMaterial({ color: 0x222222, fog: false });
  add(new THREE.PlaneGeometry(cs, WH), daylight, 0, WH / 2, half + L - 0.01).rotation.y = Math.PI;

  let opening = false, lift = 0, openedAt = -1;
  return {
    pos: cell.pos.clone(),
    out,
    get isOpen() { return lift > 1.9; },
    open() { opening = true; },
    close() {
      opening = false; lift = 0; openedAt = -1; gate.position.y = 0;
      gateCollider.min.copy(closedBox.min); gateCollider.max.copy(closedBox.max);
    },
    // Has this point gone through the open gate (into the corridor)?
    isPast(p) {
      const dx = p.x - cell.pos.x, dz = p.z - cell.pos.z;
      const along = dx * out.x + dz * out.z, across = Math.abs(dx * out.z - dz * out.x);
      return lift > 1.9 && along > 0.25 && across < half + 0.3;
    },
    tick(t, mode) {
      if (opening) { // slow, heavy start; fully open after about 5 s
        if (openedAt < 0) openedAt = t;
        const e = t - openedAt;
        lift = Math.min(WH - 0.25, 0.06 * e * e + 0.15 * e);
      }
      gate.position.y = lift + (opening && lift < WH - 0.25 ? Math.sin(t * 40) * 0.01 : 0);
      if (lift > 1.9) { gateCollider.min.y = -100; gateCollider.max.y = -99; } // open: walk through
      const on = mode === 'alarm' && Math.sin(t * 8) > 0;
      lampMat.color.setHex(on ? 0xff2010 : 0x400808);
      daylight.color.setHex(opening ? 0xfff8e0 : 0x222222);
    },
  };
}

// ---- Build 101: more creative maps --------------------------------------------------
// New layout characters (all solid ones are BLOCKED for the AI, see ai.js):
//   w  window in an inside wall (see into the next room; glass, so you can't go through)
//   W  window in the outer wall, looking out at the night outside the building
//   o  hangout corner: a sofa against the wall, a coffee table, a rug and a lamp
//   a  arcade machine against the wall (glowing screen)
//   l  pillar from floor to ceiling        p  big plant in a pot
//   =  low wall (1 m): see over it, climb over it
//   k  skylight in the roof: moonlight shines down (walkable floor)
export const WINDOW_SILL = 0.9, WINDOW_TOP = 2.3;
const WALLISH = '#wWG';
const FEATURE_COLORS = {
  backrooms: { sofa: 0x7a6a3a, rug: 0x5a4a2a, accent: 0xc0a050 },
  workshop: { sofa: 0x8a1a1a, rug: 0x2a4a2a, accent: 0xd0a040 },
  circus: { sofa: 0x5a2a7a, rug: 0x7a1a2a, accent: 0xf0c040 },
  theater: { sofa: 0x6a1018, rug: 0x3a0c18, accent: 0xd0a040 },
  hschool: { sofa: 0x4a5a3a, rug: 0x3a3a2a, accent: 0xc0a040 },
  playplace: { sofa: 0x2a8a8a, rug: 0x3a5aa0, accent: 0xff6040 },
  labyrinth: { sofa: 0x6a6258, rug: 0x3a3028, accent: 0x9a8a60 },
  hospital: { sofa: 0x3a5a6a, rug: 0x2a3a3a, accent: 0x90a0a0 },
};
// Night outside the windows: sky, stars, a moon on one side, and something on the horizon.
export function paintView(style, withMoon) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512;
  const g = c.getContext('2d'), W = c.width, H = c.height;
  const sky = g.createLinearGradient(0, 0, 0, H);
  const top = style === 'workshop' ? '#060a18' : style === 'circus' ? '#0c0618' : '#03040a';
  const hor = style === 'workshop' ? '#2a3858' : style === 'circus' ? '#3a1838' : style === 'playplace' ? '#2a2018' : '#141c34';
  sky.addColorStop(0, top); sky.addColorStop(0.7, hor); sky.addColorStop(1, hor); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(255,255,240,${0.3 + Math.random() * 0.7})`; const s = Math.random() < 0.08 ? 2 : 1; g.fillRect(Math.random() * W, Math.random() * H * 0.6, s, s); }
  if (withMoon) {
    const mx = W * 0.62, my = H * 0.4, gr = g.createRadialGradient(mx, my, 10, mx, my, 120);
    gr.addColorStop(0, 'rgba(220,230,255,0.5)'); gr.addColorStop(1, 'rgba(220,230,255,0)'); g.fillStyle = gr; g.fillRect(mx - 130, my - 130, 260, 260);
    g.fillStyle = '#eef0f8'; g.beginPath(); g.arc(mx, my, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(150,160,190,0.5)'; for (const [dx, dy, r] of [[-10, -6, 7], [8, 10, 5], [12, -12, 4]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, Math.PI * 2); g.fill(); }
  }
  // Far hills.
  const hills = (y, amp, col, seed) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 16) g.lineTo(x, y - Math.abs(Math.sin(x * 0.004 + seed) * amp + Math.sin(x * 0.011 + seed * 2) * amp * 0.4)); g.lineTo(W, H); g.fill(); };
  hills(H * 0.72, 40, style === 'workshop' ? '#1a2238' : '#0a0c14', 1);
  if (style === 'labyrinth') { g.fillStyle = '#0c0e18'; g.beginPath(); g.moveTo(0, H * 0.75); for (let x = 0; x <= W; x += 60) g.lineTo(x + 30, H * (0.35 + Math.random() * 0.2)), g.lineTo(x + 60, H * 0.72); g.lineTo(W, H); g.lineTo(0, H); g.fill(); }
  hills(H * 0.82, 25, style === 'workshop' ? '#c8d0e0' : '#050608', 4);   // the near ground (snow in the workshop)
  // Things on the horizon.
  const tree = (x, y, s, col) => { g.fillStyle = col; if (style === 'workshop') { for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x - s * (0.5 - k * 0.12), y - k * s * 0.5); g.lineTo(x, y - s * (0.9 + k * 0.5)); g.lineTo(x + s * (0.5 - k * 0.12), y - k * s * 0.5); g.fill(); } } else { g.fillRect(x - 2, y - s * 1.6, 4, s * 1.6); g.strokeStyle = col; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); const yy = y - s * (0.6 + k * 0.2); g.moveTo(x, yy); g.lineTo(x + (k % 2 ? 1 : -1) * s * 0.5, yy - s * 0.3); g.stroke(); } } };
  if (style === 'circus') {   // a far-off carnival: a ferris wheel and little lights
    const fx = W * 0.25, fy = H * 0.6; g.strokeStyle = '#2a1830'; g.lineWidth = 3; g.beginPath(); g.arc(fx, fy, 70, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + Math.cos(a) * 70, fy + Math.sin(a) * 70); g.stroke(); g.fillStyle = ['#ff4060', '#ffd040', '#40c0ff'][k % 3]; g.fillRect(fx + Math.cos(a) * 70 - 3, fy + Math.sin(a) * 70 - 3, 6, 6); }
  }
  if (style === 'playplace' || style === 'backrooms' || !style) {   // an empty town: dark blocks with a few lit windows, streetlights
    for (let x = 0; x < W; x += 50 + Math.random() * 80) { const bw = 30 + Math.random() * 60, bh = 30 + Math.random() * 90, by = H * 0.8; g.fillStyle = '#07080c'; g.fillRect(x, by - bh, bw, bh); for (let k = 0; k < 6; k++) if (Math.random() < 0.3) { g.fillStyle = Math.random() < 0.5 ? '#c8a050' : '#506080'; g.fillRect(x + 4 + Math.random() * (bw - 10), by - bh + 6 + Math.random() * (bh - 14), 4, 5); } }
    for (let x = 30; x < W; x += 140) { const gr = g.createRadialGradient(x, H * 0.8, 1, x, H * 0.8, 18); gr.addColorStop(0, 'rgba(255,190,110,0.8)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = gr; g.fillRect(x - 18, H * 0.8 - 18, 36, 36); }
  }
  for (let x = 0; x < W; x += 24 + Math.random() * 60) tree(x, H * (0.84 + Math.random() * 0.06), 14 + Math.random() * 22, style === 'workshop' ? '#0a1a14' : '#030304');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}
let _glow = null;
const glowTex = () => _glow ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const ARCADE_GAMES = ['MONKEY RUN', 'GHOST GOLF', 'HUSH INVADERS', 'BANANA BLAST', 'NIGHT SHIFT', 'CRATE CLIMB'];
function arcadeScreen(k) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const g = c.getContext('2d'), hue = (k * 67) % 360;
  g.fillStyle = `hsl(${hue},60%,12%)`; g.fillRect(0, 0, 128, 96);
  g.fillStyle = `hsl(${hue},90%,60%)`; g.font = 'bold 13px monospace'; g.textAlign = 'center'; g.fillText(ARCADE_GAMES[k % ARCADE_GAMES.length], 64, 18);
  for (let i = 0; i < 14; i++) { g.fillStyle = `hsl(${(hue + i * 30) % 360},90%,60%)`; g.fillRect(8 + (i * 37) % 108, 30 + (i * 23) % 50, 6, 6); }
  g.fillStyle = '#fff'; g.fillText('INSERT COIN', 64, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Build every new piece for one map. feats: [{ ch, x, y, l }]. Adds colliders.
function buildFeatures(root, feats, levels, ctx) {
  const { cellX, cellZ, cs, FH, TOP, colliders, style, styleName, ox, oz, w, h } = ctx;
  if (!feats.length) return;
  const col = FEATURE_COLORS[styleName] || FEATURE_COLORS.backrooms;
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const mats = {
    frame: L({ color: 0x2a2420 }), sofa: L({ color: col.sofa }), rug: L({ color: col.rug }), wood: L({ color: 0x4a3020 }),
    pillar: L({ color: style.ledge ?? 0x8a8070 }), pot: L({ color: 0x7a4a30 }), leaf: L({ color: 0x2a5a28, flatShading: true }),
    low: L({ color: style.crate ?? 0x8a7a60 }), metal: L({ color: 0x1a1a1e }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffd8a0 }),
    sheet: L({ color: 0xd8d0b8 }), blanket: L({ color: col.sofa }), skin: L({ color: 0xd8cfc0 }),
  };
  const lists = {};
  const put = (mat, geo, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(sx, sy, sz));
    const gg = geo.clone().applyMatrix4(m); (lists[mat.id] ||= []).push(gg.index ? gg.toNonIndexed() : gg);
  };
  const unit = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), sph = new THREE.IcosahedronGeometry(1, 0);
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(Math.min(x0, x1), y0, Math.min(z0, z1)), max: new THREE.Vector3(Math.max(x0, x1), y1, Math.max(z0, z1)) });
  const at = (lr, x, y) => lr[y]?.[x];
  // Which neighbour is a wall (for things that stand against one): [dx, dy] or null.
  const wallDir = (lr, x, y) => [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([dx, dy]) => WALLISH.includes(at(lr, x + dx, y + dy) || '#')) || null;
  const glass = new THREE.MeshPhongMaterial({ color: 0x8ab0d0, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const glassOut = new THREE.MeshPhongMaterial({ color: 0x6080b0, emissive: 0x0a1428, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const additive = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  let anyOuter = false, arcadeN = 0;
  for (const f of feats) {
    const lr = levels[f.l], y0 = f.l * FH, cx = cellX(f.x), cz = cellZ(f.y);
    if (f.ch === 'w' || f.ch === 'W') {
      // The glass and its frame in the middle of the wall cell (the wall above and below is drawn with the other walls).
      const border = f.y === 0 || f.y === h - 1 ? 'x' : f.x === 0 || f.x === w - 1 ? 'z' : null;
      const alongX = border ? border === 'x' : WALLISH.includes(at(lr, f.x - 1, f.y) || '') || WALLISH.includes(at(lr, f.x + 1, f.y) || '');
      const ry = alongX ? 0 : Math.PI / 2, gh = WINDOW_TOP - WINDOW_SILL, gy = y0 + WINDOW_SILL + gh / 2;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(cs, gh), f.ch === 'W' ? glassOut : glass); m.position.set(cx, gy, cz); m.rotation.y = ry; m.renderOrder = 2; root.add(m);
      const fx = (a, b) => (alongX ? [a, b] : [b, a]);
      for (const s of [-1, 1]) { const [px, pz] = fx(s * (cs / 2 - 0.04), 0); put(mats.frame, unit, cx + px, gy, cz + pz, ry, 0.08, gh, 0.12); }
      put(mats.frame, unit, cx, gy, cz, ry, 0.05, gh, 0.08); put(mats.frame, unit, cx, gy, cz, ry, cs, 0.05, 0.08);     // the cross
      put(mats.frame, unit, cx, y0 + WINDOW_TOP - 0.03, cz, ry, cs, 0.06, 0.14);
      put(mats.wood, unit, cx, y0 + WINDOW_SILL + 0.02, cz, ry, cs, 0.05, cs * 1.05);   // a deep sill both sides (lean on it)
      if (f.ch === 'W') anyOuter = true;
    } else if (f.ch === 'o') {
      const d = wallDir(lr, f.x, f.y) || [0, -1], ry = Math.atan2(d[0], d[1]);   // the sofa's back is toward d
      const ax = -d[1], az = d[0];                                                // along the sofa
      const sw = Math.min(1.5, cs * 0.88), back = cs / 2 - 0.12, seat = cs / 2 - 0.42;
      const P = (along, out) => [cx + d[0] * out + ax * along, cz + d[1] * out + az * along];
      let [px, pz] = P(0, seat); put(mats.sofa, unit, px, y0 + 0.22, pz, ry, sw, 0.44, 0.62);
      [px, pz] = P(0, back); put(mats.sofa, unit, px, y0 + 0.5, pz, ry, sw, 0.9, 0.2);
      for (const s of [-1, 1]) { [px, pz] = P(s * (sw / 2 - 0.08), seat + 0.05); put(mats.sofa, unit, px, y0 + 0.36, pz, ry, 0.16, 0.6, 0.72); }
      for (const s of [-0.25, 0.25]) { [px, pz] = P(s * sw, seat); put(mats.sofa, unit, px, y0 + 0.5, pz, ry, sw * 0.46, 0.1, 0.55); }   // cushions
      const [c0x, c0z] = P(-sw / 2, back + 0.1), [c1x, c1z] = P(sw / 2, seat - 0.31);
      solid(c0x, y0, c0z, c1x, y0 + 0.5, c1z);
      const [b0x, b0z] = P(-sw / 2, back + 0.1), [b1x, b1z] = P(sw / 2, back - 0.1); solid(b0x, y0, b0z, b1x, y0 + 0.95, b1z);
      [px, pz] = P(0, -0.25); put(mats.wood, unit, px, y0 + 0.38, pz, ry, 0.7, 0.05, 0.42);
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const [qx, qz] = P(s * 0.3, -0.25 + t * 0.17); put(mats.wood, unit, qx, y0 + 0.18, qz, ry, 0.04, 0.36, 0.04); }
      const [t0x, t0z] = P(-0.35, -0.04), [t1x, t1z] = P(0.35, -0.46); solid(t0x, y0, t0z, t1x, y0 + 0.4, t1z);
      [px, pz] = P(0, 0); put(mats.rug, unit, px, y0 + 0.008, pz, ry, cs * 0.95, 0.01, cs * 0.9);
      // A floor lamp at one end of the sofa.
      [px, pz] = P(sw / 2 + 0.05 > cs / 2 - 0.15 ? cs / 2 - 0.15 : sw / 2 + 0.05, back - 0.05);
      put(mats.metal, cyl, px, y0 + 0.75, pz, 0, 0.02, 1.5, 0.02); put(mats.glow, new THREE.CylinderGeometry(0.12, 0.2, 0.25, 10, 1, true), px, y0 + 1.55, pz);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc080, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(px, y0 + 1.55, pz); s.scale.setScalar(1.1); root.add(s);
    } else if (f.ch === 'a') {
      const d = wallDir(lr, f.x, f.y) || [0, -1], ry = Math.atan2(d[0], d[1]);
      const bx = cx + d[0] * (cs / 2 - 0.38), bz = cz + d[1] * (cs / 2 - 0.38);
      put(mats.metal, unit, bx, y0 + 0.88, bz, ry, 0.72, 1.76, 0.66);
      put(mats.metal, unit, bx - d[0] * 0.3, y0 + 0.95, bz - d[1] * 0.3, ry, 0.72, 0.08, 0.3);   // the control panel
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.42), new THREE.MeshBasicMaterial({ map: arcadeScreen(arcadeN++) }));
      scr.position.set(bx - d[0] * 0.335, y0 + 1.3, bz - d[1] * 0.335); scr.rotation.set(0, ry + Math.PI, 0); scr.rotateX(-0.15); root.add(scr);
      const mq = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL((arcadeN * 0.19) % 1, 0.9, 0.55) }));
      mq.position.set(bx - d[0] * 0.335, y0 + 1.66, bz - d[1] * 0.335); mq.rotation.y = ry + Math.PI; root.add(mq);
      for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: [0xff3030, 0x30ff60, 0x3080ff, 0xffe030][k] })); b.position.set(bx - d[0] * 0.38 + -d[1] * (k - 1.5) * 0.12, y0 + 1.0, bz - d[1] * 0.38 + d[0] * (k - 1.5) * 0.12); root.add(b); }
      solid(bx - 0.4, y0, bz - 0.4, bx + 0.4, y0 + 1.76, bz + 0.4);
    } else if (f.ch === 'l') {
      const r = Math.min(0.36, cs * 0.22);
      put(mats.pillar, cyl, cx, y0 + FH / 2, cz, 0, r, FH, r);
      put(mats.pillar, unit, cx, y0 + 0.12, cz, 0, r * 2.6, 0.24, r * 2.6); put(mats.pillar, unit, cx, y0 + FH - 0.15, cz, 0, r * 2.6, 0.3, r * 2.6);
      solid(cx - r * 1.3, y0, cz - r * 1.3, cx + r * 1.3, y0 + FH, cz + r * 1.3);
    } else if (f.ch === 'd') {
      // Build 103: a bed, headboard against the wall (lie on it, climb on it, hide behind it).
      const d = wallDir(lr, f.x, f.y) || [0, -1], ry = Math.atan2(d[0], d[1]);
      const ax = -d[1], az = d[0], bw = Math.min(1.2, cs * 0.75), bl = Math.min(2.0, cs * 1.2), head = cs / 2 - 0.06;
      const P = (along, out) => [cx + d[0] * out + ax * along, cz + d[1] * out + az * along];
      const mid = head - bl / 2;
      let [px, pz] = P(0, mid); put(mats.wood, unit, px, y0 + 0.16, pz, ry, bw, 0.32, bl);
      put(mats.sheet, unit, px, y0 + 0.42, pz, ry, bw - 0.06, 0.2, bl - 0.06);
      [px, pz] = P(0, mid - 0.25); put(mats.blanket, unit, px, y0 + 0.54, pz, ry, bw - 0.02, 0.06, bl * 0.62);   // the blanket over the foot end
      [px, pz] = P(0, head - 0.3); put(mats.sheet, unit, px, y0 + 0.58, pz, ry, bw * 0.7, 0.12, 0.34);        // the pillow
      [px, pz] = P(0, head - 0.03); put(mats.wood, unit, px, y0 + 0.5, pz, ry, bw + 0.1, 1.0, 0.07);           // headboard
      const [a0x, a0z] = P(-bw / 2, head), [a1x, a1z] = P(bw / 2, head - bl); solid(a0x, y0, a0z, a1x, y0 + 0.55, a1z);
    } else if (f.ch === 'm') {
      // Build 103: a shop mannequin on a stand, facing a random way. Some have lost their head.
      const r = Math.sin(f.x * 12.9898 + f.y * 78.233 + f.l * 3.1) * 43758.5453, rnd = r - Math.floor(r), ry = rnd * Math.PI * 2;
      const Q = (a, b) => [cx + Math.cos(ry) * a + Math.sin(ry) * b, cz - Math.sin(ry) * a + Math.cos(ry) * b];
      put(mats.metal, cyl, cx, y0 + 0.02, cz, 0, 0.25, 0.04, 0.25); put(mats.metal, cyl, cx, y0 + 0.45, cz, 0, 0.025, 0.85, 0.025);
      put(mats.skin, unit, cx, y0 + 1.25, cz, ry, 0.4, 0.62, 0.22);                       // torso
      put(mats.skin, unit, cx, y0 + 0.88, cz, ry, 0.34, 0.16, 0.2);                       // hips
      for (const sd of [-1, 1]) {
        let [px, pz] = Q(sd * 0.1, 0); put(mats.skin, unit, px, y0 + 0.5, pz, ry, 0.12, 0.62, 0.13);       // legs
        [px, pz] = Q(sd * 0.26, sd * rnd * 0.06); put(mats.skin, unit, px, y0 + 1.18, pz, ry, 0.09, 0.6, 0.1, sd * (0.1 + rnd * 0.3));   // arms
      }
      if (rnd > 0.25) { put(mats.skin, cyl, cx, y0 + 1.6, cz, 0, 0.05, 0.1, 0.05); put(mats.skin, sph, cx, y0 + 1.76, cz, ry, 0.12, 0.15, 0.13); }   // neck and a blank face
      solid(cx - 0.25, y0, cz - 0.25, cx + 0.25, y0 + 1.9, cz + 0.25);
    } else if (f.ch === 'p') {
      put(mats.pot, new THREE.CylinderGeometry(0.34, 0.26, 0.6, 12), cx, y0 + 0.3, cz);
      for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.1 + (k % 3) * 0.12; put(mats.leaf, sph, cx + Math.cos(a) * r, y0 + 0.8 + (k % 4) * 0.22, cz + Math.sin(a) * r, a, 0.22, 0.32, 0.22); }
      solid(cx - 0.36, y0, cz - 0.36, cx + 0.36, y0 + 0.62, cz + 0.36);
    } else if (f.ch === '=') {
      const alongX = '=#wW'.includes(at(lr, f.x - 1, f.y) || '.') || '=#wW'.includes(at(lr, f.x + 1, f.y) || '.') || !('=#wW'.includes(at(lr, f.x, f.y - 1) || '.') || '=#wW'.includes(at(lr, f.x, f.y + 1) || '.'));
      const sx = alongX ? cs : 0.24, sz = alongX ? 0.24 : cs;
      put(mats.low, unit, cx, y0 + 0.5, cz, 0, sx, 1.0, sz); put(mats.wood, unit, cx, y0 + 1.03, cz, 0, sx + 0.04, 0.07, sz + 0.06);
      solid(cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + 1.06, cz + sz / 2);
    } else if (f.ch === 'k') {
      if (f.l !== levels.length - 1) continue;   // only under the roof
      const s = cs * 0.8, yT = TOP - 0.01;
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: 0x1a2a50, fog: false })); sky.rotation.x = Math.PI / 2; sky.position.set(cx, yT, cz); root.add(sky);
      put(mats.frame, unit, cx, yT - 0.04, cz, 0, s, 0.06, 0.06); put(mats.frame, unit, cx, yT - 0.04, cz, 0, 0.06, 0.06, s);
      for (const sgn of [-1, 1]) { put(mats.frame, unit, cx + sgn * s / 2, yT - 0.05, cz, 0, 0.1, 0.1, s + 0.1); put(mats.frame, unit, cx, yT - 0.05, cz + sgn * s / 2, 0, s + 0.1, 0.1, 0.1); }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.45, s * 0.7, TOP - y0, 12, 1, true), additive(0x6080c0, 0.05)); beam.position.set(cx, y0 + (TOP - y0) / 2, cz); root.add(beam);
      const patch = new THREE.Mesh(new THREE.CircleGeometry(s * 0.7, 16), additive(0x6080c0, 0.12)); patch.rotation.x = -Math.PI / 2; patch.position.set(cx, y0 + 0.015, cz); root.add(patch);
    }
  }
  for (const [mat, list] of Object.entries(lists)) root.add(new THREE.Mesh(mergeGeometries(list), Object.values(mats).find((m) => String(m.id) === mat) || mats.frame));
  // The world outside the outer windows.
  if (anyOuter) {
    const W2 = w * cs, D2 = h * cs, G = 9, HT = 16, y = -1.5;   // the horizon about eye height
    const sides = [[ox + W2 / 2, oz - G, 0, W2 + 2 * G, true], [ox + W2 / 2, oz + D2 + G, Math.PI, W2 + 2 * G, false], [ox - G, oz + D2 / 2, Math.PI / 2, D2 + 2 * G, false], [ox + W2 + G, oz + D2 / 2, -Math.PI / 2, D2 + 2 * G, false]];
    for (const [x, z, ry, len, moon] of sides) {
      const t = paintView(styleName, moon); t.repeat.x = Math.max(1, Math.round(len / 60));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, HT), new THREE.MeshBasicMaterial({ map: t, fog: false })); m.position.set(x, y + HT / 2, z); m.rotation.y = ry; root.add(m);
      // Tall buildings (the hospital): plain night sky above the painting, so upper floors don't look out at nothing.
      const upper = levels.length * FH + 15 - HT;
      if (upper > 0) { const u = new THREE.Mesh(new THREE.PlaneGeometry(len, upper), new THREE.MeshBasicMaterial({ color: styleName === 'workshop' ? 0x060a18 : styleName === 'circus' ? 0x0c0618 : 0x03040a, fog: false })); u.position.set(x, y + HT + upper / 2, z); u.rotation.y = ry; root.add(u); }
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W2 + 2 * G, D2 + 2 * G), new THREE.MeshBasicMaterial({ color: styleName === 'workshop' ? 0x8a90a0 : 0x06070a, fog: false })); ground.rotation.x = -Math.PI / 2; ground.position.set(ox + W2 / 2, -0.05, oz + D2 / 2); root.add(ground);
  }
}

// Build 102: the same props for hand-built places (the hub, the lobby).
// items: [{ ch: 'o' | 'a' | 'l' | 'p', x, z, dir: [dx, dz] (toward the wall behind it), cs }] in the group's
// local coordinates; O is the group's world position (colliders are in world space).
export function placeProps(root, colliders, O, items, styleName = 'backrooms') {
  const style = { ledge: 0x8a8070, crate: 0x8a7a60 };
  const tmp = new THREE.Group();
  for (const it of items) {
    const cs = it.cs || 1.6, [dx, dz] = it.dir || [0, -1];
    const lr = ['...', '...', '...'].map((r) => [...r]); lr[1 + dz][1 + dx] = '#';
    const local = [];
    buildFeatures(tmp, [{ ch: it.ch, x: 1, y: 1, l: 0 }], [lr], {
      cellX: (i) => it.x + (i - 1) * cs, cellZ: (j) => it.z + (j - 1) * cs, cs, FH: 0, TOP: 0, colliders: local,
      style, styleName, ox: 0, oz: 0, w: 3, h: 3,
    });
    for (const c of local) { c.min.add(O); c.max.add(O); colliders.push(c); }
  }
  mergeByMaterial(tmp, root);
}
// Merge plain meshes that look the same into one (fewer draw calls); others are moved as they are.
export function mergeByMaterial(from, to) {
  const groups = new Map();
  for (const m of [...from.children]) {
    const mat = m.material;
    if (!m.isMesh || mat.map || mat.transparent || m.renderOrder) { to.add(m); continue; }
    const key = `${mat.type}|${mat.color.getHex()}|${mat.flatShading ? 1 : 0}`;
    m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix);
    const e = groups.get(key) || { mat, list: [] }; e.list.push(g.index ? g.toNonIndexed() : g); groups.set(key, e);
  }
  for (const { mat, list } of groups.values()) to.add(new THREE.Mesh(mergeGeometries(list.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; })), mat));
}

// Build 131: ledges on walls and pillars round tall open rooms (see buildMap).
function buildWallLedges(group, levels, { BASE, FH, cs, cellX, cellZ, colliders, color }) {
  const L0 = levels[0], h = L0.length, w = L0[0].length;
  const floorCh = '.sbh';
  const stacked = (x, y) => { for (let l = 0; l <= BASE; l++) if (levels[l]?.[y]?.[x] !== '#') return false; return true; };
  const plank = [], bracket = [];
  const box = (list, x0, y0, z0, x1, y1, z1) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); list.push(g);
    if (list === bracket) colliders.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
  };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!floorCh.includes(L0[y][x]) || levels[1][y][x] !== '~') continue;
    let top = levels.length;
    for (let l = 1; l < levels.length; l++) if (levels[l][y][x] !== '~') { top = l; break; }
    const floorY = -BASE * FH, ceilY = (top - BASE) * FH;
    DIRS.forEach(([dx, dy], di) => {
      if (!stacked(x + dx, y + dy)) return;
      // Build 132: FEWER, BIGGER ledges: a wide platform you can stand on, on about one wall
      // cell in four, two or three of them up the wall at most.
      if ((x * 5 + y * 7 + di * 3) % 4 !== 0) return;
      const cxw = cellX(x) + dx * cs / 2, czw = cellZ(y) + dy * cs / 2;
      const D = Math.min(1.1, cs * 0.62), Wd = cs - 0.15, T = 0.3;
      for (let hy = floorY + 1.5 + 0.8 * ((x + y) % 2); hy < ceilY - 1.6; hy += 2.4) {
        let x0, x1, z0, z1;
        if (dx) { x0 = dx > 0 ? cxw - D : cxw; x1 = x0 + D; z0 = czw - Wd / 2; z1 = z0 + Wd; }
        else { z0 = dy > 0 ? czw - D : czw; z1 = z0 + D; x0 = cxw - Wd / 2; x1 = x0 + Wd; }
        box(plank, x0, hy - T, z0, x1, hy, z1);
        colliders.push({ min: new THREE.Vector3(x0, hy - T, z0), max: new THREE.Vector3(x1, hy, z1) });
        // Two sturdy brackets under it, against the wall (solid too).
        for (const k of [0.2, 0.8]) {
          if (dx) { const bz = z0 + (z1 - z0) * k; box(bracket, dx > 0 ? cxw - D * 0.6 : cxw, hy - T - 0.35, bz - 0.04, dx > 0 ? cxw : cxw + D * 0.6, hy - T, bz + 0.04); }
          else { const bx = x0 + (x1 - x0) * k; box(bracket, bx - 0.04, hy - T - 0.35, dy > 0 ? czw - D * 0.6 : czw, bx + 0.04, hy - T, dy > 0 ? czw : czw + D * 0.6); }
        }
        n++;
      }
    });
  }
  if (plank.length) group.add(new THREE.Mesh(mergeGeometries(plank), new THREE.MeshLambertMaterial({ color: color ?? 0x8a7a5a })));
  if (bracket.length) group.add(new THREE.Mesh(mergeGeometries(bracket), new THREE.MeshLambertMaterial({ color: new THREE.Color(color ?? 0x8a7a5a).multiplyScalar(0.6) })));
  return n;
}
