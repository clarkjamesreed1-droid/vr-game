// HUSH Extreme Survival: the item room. After the train, everyone lands in a
// clean, brightly lit room (strange after the dark station) with ONE giant
// poster on the wall. Poke an item on the poster to bring it; you have 30
// seconds. Each player picks their own.
import * as THREE from '../../lib/three/three.module.js';

export const ITEMROOM_ORIGIN = new THREE.Vector3(0, 0, -400);
const HALF = 6, HEIGHT = 4.6;
const POSTER_W = 11.4, POSTER_H = 4.3, POSTER_Y = 2.45, PANEL_TOP = 0.64; // fraction of the poster for the panels

export const ITEMS = [
  { id: 'medkit', name: 'MED KIT', lines: ['Survive ONE hit.', 'Used up after that.'], color: '#d02020' },
  { id: 'noise', name: 'NOISE MAKER', lines: ['Throw it: every monster', 'chases the sound.'], color: '#e0a020', soon: true },
  { id: 'strong', name: 'STRONG ARM', lines: ['Your throws hit', 'TWICE as hard.'], color: '#30a0e0' },
  { id: 'shotgun', name: 'SHOTGUN', lines: ['25 damage a shot.', 'Pump to reload.'], color: '#a0a0a0', soon: true },
];

// Simple icons drawn on the poster.
function drawIcon(g, id, cx, cy, s) {
  g.save(); g.translate(cx, cy); g.scale(s, s);
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (id === 'medkit') {
    g.fillStyle = '#f2f2ee'; g.fillRect(-60, -42, 120, 84);
    g.fillStyle = '#c81a1a'; g.fillRect(-14, -32, 28, 64); g.fillRect(-32, -14, 64, 28);
    g.strokeStyle = '#555'; g.lineWidth = 5; g.strokeRect(-60, -42, 120, 84); g.strokeRect(-20, -56, 40, 14);
  } else if (id === 'noise') {
    g.fillStyle = '#d8a020'; g.beginPath(); g.arc(0, 4, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(0, 4, 34, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, -20); g.moveTo(0, 4); g.lineTo(16, 12); g.stroke();
    g.fillStyle = '#d8a020'; for (const s2 of [-1, 1]) { g.beginPath(); g.arc(s2 * 34, -38, 15, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#e0a020'; g.lineWidth = 5; for (const r of [62, 78]) { g.beginPath(); g.arc(0, 4, r, -0.6, 0.6); g.stroke(); g.beginPath(); g.arc(0, 4, r, Math.PI - 0.6, Math.PI + 0.6); g.stroke(); }
  } else if (id === 'strong') {
    g.fillStyle = '#e0b090'; g.strokeStyle = '#6a4030'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-60, 40); g.lineTo(-10, 40); g.quadraticCurveTo(40, 40, 36, -6); g.lineTo(30, -40); g.quadraticCurveTo(18, -58, 8, -40);
    g.lineTo(10, -10); g.quadraticCurveTo(-10, -30, -30, 0); g.lineTo(-60, 10); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#30a0e0'; g.font = 'bold 40px Arial'; g.fillText('x2', 50, -40);
  } else if (id === 'shotgun') {
    g.fillStyle = '#3a3a3a'; g.fillRect(-80, -12, 120, 14); g.fillRect(-80, 4, 100, 8);
    g.fillStyle = '#6a3a1a'; g.beginPath(); g.moveTo(40, -14); g.lineTo(84, -6); g.lineTo(86, 26); g.lineTo(66, 28); g.lineTo(40, 10); g.closePath(); g.fill();
    g.fillStyle = '#5a3218'; g.fillRect(-50, 8, 44, 14);
  }
  g.restore();
}

export function buildItemRoom(scene) {
  const O = ITEMROOM_ORIGIN;
  const group = new THREE.Group();
  group.position.copy(O);
  scene.add(group);
  const colliders = [];
  const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
  };
  // Clean, bright, well kept: white walls, polished floor, a strip of blue.
  const wall = new THREE.MeshLambertMaterial({ color: 0xeef0ec, emissive: 0x2a2c2a });
  const floor = new THREE.MeshLambertMaterial({ color: 0xc8ccc8, emissive: 0x1a1c1a });
  const trim = new THREE.MeshLambertMaterial({ color: 0x2a6ab0 });
  box(-HALF, -1, -HALF, HALF, 0, HALF, floor);
  box(-HALF, HEIGHT, -HALF, HALF, HEIGHT + 0.3, HALF, wall);
  box(-HALF - 0.3, 0, -HALF - 0.3, HALF + 0.3, HEIGHT, -HALF, wall);
  box(-HALF - 0.3, 0, HALF, HALF + 0.3, HEIGHT, HALF + 0.3, wall);
  box(-HALF - 0.3, 0, -HALF, -HALF, HEIGHT, HALF, wall);
  box(HALF, 0, -HALF, HALF + 0.3, HEIGHT, HALF, wall);
  for (const [x0, z0, x1, z1] of [[-HALF, HALF - 0.05, HALF, HALF], [-HALF, -HALF, -HALF + 0.05, HALF], [HALF - 0.05, -HALF, HALF, HALF]]) box(x0, 0.9, z0, x1, 1.05, z1, trim, false);
  // Bright ceiling panels + lights.
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const x of [-3, 0, 3]) for (const z of [-3, 0, 3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.7), panelMat); p.position.set(x, HEIGHT - 0.02, z); group.add(p); }
  for (const [x, z] of [[-2.5, -1], [2.5, -1], [0, 3]]) { const l = new THREE.PointLight(0xffffff, 6, 16); l.position.set(x, HEIGHT - 0.6, z); group.add(l); }

  // The giant poster.
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = Math.round(2048 * POSTER_H / POSTER_W);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(POSTER_W, POSTER_H), new THREE.MeshBasicMaterial({ map: tex }));
  poster.position.set(0, POSTER_Y, -HALF + 0.03);
  group.add(poster);
  const frame = new THREE.MeshLambertMaterial({ color: 0x222222 });
  box(-POSTER_W / 2 - 0.1, POSTER_Y - POSTER_H / 2 - 0.1, -HALF, POSTER_W / 2 + 0.1, POSTER_Y + POSTER_H / 2 + 0.1, -HALF + 0.02, frame, false);

  let lastKey = '';
  function draw(myPick, timeLeft) {
    const key = `${myPick}|${Math.ceil(timeLeft)}`;
    if (key === lastKey) return;
    lastKey = key;
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    g.fillStyle = '#101418'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 92px Arial'; g.fillText('CHOOSE ONE ITEM TO BRING', W / 2, 90);
    g.font = 'bold 56px Arial'; g.fillStyle = timeLeft < 10 ? '#ff5040' : '#a0c8f0';
    g.fillText(`Poke it with your hand   ·   ${Math.max(0, Math.ceil(timeLeft))} s`, W / 2, 178);
    const top = H * (1 - PANEL_TOP), pw = W / ITEMS.length;
    ITEMS.forEach((it, i) => {
      const x0 = i * pw + 18, w = pw - 36, y0 = top, h = H - top - 24;
      const picked = myPick === i;
      g.fillStyle = picked ? '#1e3a24' : '#1c2228'; g.fillRect(x0, y0, w, h);
      g.lineWidth = picked ? 16 : 6; g.strokeStyle = picked ? '#60ff80' : it.color; g.strokeRect(x0, y0, w, h);
      drawIcon(g, it.id, x0 + w / 2, y0 + h * 0.33, 1.5);
      g.fillStyle = '#f2f2ee'; g.font = 'bold 64px Arial'; g.fillText(it.name, x0 + w / 2, y0 + h * 0.62);
      g.font = 'bold 40px Arial'; g.fillStyle = '#c8d0d8';
      it.lines.forEach((l, k) => g.fillText(l, x0 + w / 2, y0 + h * 0.76 + k * 46));
      if (picked) { g.fillStyle = '#60ff80'; g.font = 'bold 40px Arial'; g.fillText('✓ YOUR PICK', x0 + w / 2, y0 + 32); }
      if (it.soon) { g.fillStyle = '#ffb040'; g.font = 'bold 32px Arial'; g.fillText('(works in the next update)', x0 + w / 2, y0 + h - 30); }
    });
    tex.needsUpdate = true;
  }
  draw(-1, 30);

  return {
    group,
    colliders,
    spawn: new THREE.Vector3(O.x, 0, O.z - 1.5),
    draw,
    // Which item (index) is this hand poking? -1 if none.
    itemAt(hand, handRadius) {
      const lx = hand.x - O.x, ly = hand.y - O.y, lz = hand.z - O.z;
      if (lz > -HALF + handRadius + 0.06) return -1;
      const u = (lx + POSTER_W / 2) / POSTER_W, v = (POSTER_Y + POSTER_H / 2 - ly) / POSTER_H;
      if (u < 0 || u > 1 || v < 1 - PANEL_TOP || v > 1) return -1;
      return Math.min(ITEMS.length - 1, Math.floor(u * ITEMS.length));
    },
  };
}
