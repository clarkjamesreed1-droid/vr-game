// HUSH: the old computers (hub + lobby). A green CRT screen and a chunky
// keyboard you poke with your hand. Pages: CODE (HOST a room, or type a
// friend's 4-letter code and JOIN), NAME (your name tag) and COLOR.
import * as THREE from '../lib/three/three.module.js';

export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O (codes never use them)
const KEY = 0.085, PITCH = 0.1, COLS = 9;
const ROWS = [
  'ABCDEFGHI'.split('').map((k) => ({ k, w: 1 })),
  'JKLMNOPQR'.split('').map((k) => ({ k, w: 1 })),
  [...'STUVWXYZ'.split('').map((k) => ({ k, w: 1 })), { k: 'DEL', w: 1 }],
  [{ k: 'HOST', w: 3 }, { k: 'JOIN', w: 3 }, { k: 'LEAVE', w: 3 }],
  [{ k: 'CODE', w: 3 }, { k: 'NAME', w: 3 }, { k: 'COLOR', w: 3 }],
];
const ACTION_COLORS = { DEL: '#6a4a00', HOST: '#1a6020', JOIN: '#1a4a8a', LEAVE: '#a02010', CODE: '#203040', NAME: '#203040', COLOR: '#602080' };

function keyTexture(label, color, w) {
  const c = document.createElement('canvas');
  c.width = w > 1 ? 384 : 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#d9d2bc'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(80,60,20,0.25)'; g.fillRect(0, c.height - 18, c.width, 18); // grime
  g.fillStyle = color || '#1a1408';
  g.font = `bold ${label.length > 1 ? (w > 1 ? 64 : 44) : 84}px monospace`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// parent: group to build in; at: local position (floor, back of the desk);
// rotY: which way it faces (local +Z faces the player).
export function buildTerminal(parent, at, rotY) {
  const root = new THREE.Group();
  root.position.copy(at);
  root.rotation.y = rotY;
  parent.add(root);

  const wood = new THREE.MeshLambertMaterial({ color: 0x4a3418 });
  const beige = new THREE.MeshLambertMaterial({ color: 0xb8ae8c });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1c1a14 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); root.add(m); return m; };

  // Desk (1.0 wide, 0.6 deep, top at 0.5 m).
  add(new THREE.BoxGeometry(1.1, 0.05, 0.62), wood, 0, 0.5, 0.31);
  for (const x of [-0.5, 0.5]) for (const z of [0.05, 0.57]) add(new THREE.BoxGeometry(0.05, 0.5, 0.05), wood, x, 0.25, z);

  // CRT monitor.
  add(new THREE.BoxGeometry(0.62, 0.5, 0.42), beige, 0, 0.84, 0.2);
  add(new THREE.BoxGeometry(0.4, 0.34, 0.2), beige, 0, 0.82, 0.0); // tube back
  add(new THREE.BoxGeometry(0.2, 0.06, 0.2), beige, 0, 0.555, 0.2);
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512; screenCanvas.height = 360;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = add(new THREE.PlaneGeometry(0.52, 0.38), new THREE.MeshBasicMaterial({ map: screenTex }), 0, 0.85, 0.412);
  screen.renderOrder = 1;
  const glow = new THREE.PointLight(0x60ff80, 0.25, 1.6);
  glow.position.set(0, 0.85, 0.7);
  root.add(glow);

  // Keyboard: a slanted board at the front edge of the desk.
  const kb = new THREE.Group();
  kb.position.set(0, 0.6, 0.72);
  kb.rotation.x = -0.95; // top leans away from you (about 35 degrees from flat)
  root.add(kb);
  const boardH = ROWS.length * PITCH + 0.04;
  const board = new THREE.Mesh(new THREE.BoxGeometry(COLS * PITCH + 0.06, boardH, 0.04), dark);
  board.position.z = -0.02;
  kb.add(board);
  const keys = [];
  ROWS.forEach((row, r) => {
    let col = 0;
    for (const { k, w } of row) {
      const width = KEY + (w - 1) * PITCH;
      const x = (col + w / 2 - COLS / 2) * PITCH;
      const y = ((ROWS.length - 1) / 2 - r) * PITCH;
      const top = new THREE.MeshLambertMaterial({ map: keyTexture(k, ACTION_COLORS[k], w) });
      const side = new THREE.MeshLambertMaterial({ color: 0xa89f84 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, KEY, 0.03), [side, side, side, side, top, side]);
      mesh.position.set(x, y, 0.015);
      kb.add(mesh);
      keys.push({ k, x, y, w: width, mesh, down: 0 });
      col += w;
    }
  });
  const inv = new THREE.Matrix4();
  const p = new THREE.Vector3();

  let screenKey = '';
  return {
    // Floor-space box for the desk so you can't walk through it (lobby-local).


    // Which key is this hand pushing into? null if none.
    keyAt(handWorld, handRadius) {
      kb.updateMatrixWorld(true);
      inv.copy(kb.matrixWorld).invert();
      p.copy(handWorld).applyMatrix4(inv);
      if (p.z < -0.08 || p.z > 0.03 + handRadius) return null;
      for (const key of keys) {
        if (Math.abs(p.x - key.x) < key.w / 2 + 0.008 && Math.abs(p.y - key.y) < KEY / 2 + 0.008) return key.k;
      }
      return null;
    },

    // World-space box around the desk, so you can't walk through it.
    deskCollider() {
      root.updateWorldMatrix(true, false);
      const b = new THREE.Box3(new THREE.Vector3(-0.55, 0, 0), new THREE.Vector3(0.55, 0.52, 0.62)).applyMatrix4(root.matrixWorld);
      return { min: b.min, max: b.max };
    },

    // World position of a key's top (used by automated checks).
    keyWorld(k) {
      const key = keys.find((x) => x.k === k);
      kb.updateMatrixWorld(true);
      return new THREE.Vector3(key.x, key.y, 0.03).applyMatrix4(kb.matrixWorld);
    },

    press(k) {
      const key = keys.find((x) => x.k === k);
      if (key) key.down = 0.15;
    },

    // lines: [title, big middle line, status]; color for the status line.
    // swatch: optional CSS colour drawn as a big block (COLOR page).
    show(title, big, status, statusColor = '#60ff80', swatch = null) {
      const sk = [title, big, status, statusColor, swatch].join('|');
      if (sk === screenKey) return;
      screenKey = sk;
      const g = screenCanvas.getContext('2d');
      g.fillStyle = '#031208'; g.fillRect(0, 0, 512, 360);
      g.textAlign = 'center';
      g.fillStyle = '#60ff80'; g.font = 'bold 40px monospace'; g.fillText(title, 256, 62);
      if (swatch) { g.fillStyle = swatch; g.fillRect(56, 92, 400, 130); g.strokeStyle = '#60ff80'; g.lineWidth = 4; g.strokeRect(56, 92, 400, 130); g.fillStyle = '#000'; g.font = 'bold 56px monospace'; g.fillText(big, 256, 176); }
      else { let f = 96; do { g.font = `bold ${f}px monospace`; f -= 4; } while (g.measureText(big).width > 480); g.fillText(big, 256, 190); }
      g.fillStyle = statusColor; g.font = 'bold 28px monospace';
      const words = status.split(' ');
      let line = '', y = 268;
      for (const w of words) { // wrap
        if (g.measureText(line + w).width > 470) { g.fillText(line.trim(), 256, y); line = ''; y += 34; }
        line += w + ' ';
      }
      g.fillText(line.trim(), 256, y);
      g.fillStyle = 'rgba(0,0,0,0.25)'; // scanlines
      for (let s = 0; s < 360; s += 4) g.fillRect(0, s, 512, 2);
      screenTex.needsUpdate = true;
    },

    tick(dt, t) {
      for (const key of keys) {
        key.down = Math.max(0, key.down - dt);
        key.mesh.position.z = key.down > 0 ? 0.0 : 0.015;
      }
      glow.intensity = 0.25 + Math.sin(t * 50) * 0.02;
    },
  };
}
