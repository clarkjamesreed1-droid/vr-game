// HUSH: turns a text map (see src/maps/) into 3D geometry + colliders.
import * as THREE from '../lib/three/three.module.js';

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
  const rows = def.layout.trim().split('\n').map((r) => r.trimEnd());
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

export function buildMap(scene, def) {
  const { rows, w, h } = parseLayout(def);
  const cs = def.cellSize;
  const WH = def.wallHeight;
  const ox = -(w * cs) / 2; // centre the map on the origin
  const oz = -(h * cs) / 2;
  const cellX = (x) => ox + (x + 0.5) * cs;
  const cellZ = (y) => oz + (y + 0.5) * cs;

  const colliders = [];
  const boxes = { wall: [], crate: [], ledge: [] };
  const addBox = (kind, x0, y0, z0, x1, y1, z1) => {
    colliders.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
    boxes[kind].push([x0, y0, z0, x1, y1, z1]);
  };

  const spawns = [];
  const scrollSpots = [];
  let exit = null;
  let gateCell = null;

  for (let y = 0; y < h; y++) {
    // Merge runs of wall cells in a row into one long box.
    let x = 0;
    while (x < w) {
      if (rows[y][x] === '#') {
        let x2 = x;
        while (x2 + 1 < w && rows[y][x2 + 1] === '#') x2++;
        // One collider for the whole run, but one visual block per cell so
        // the wallpaper texture isn't stretched.
        colliders.push({ min: new THREE.Vector3(ox + x * cs, 0, oz + y * cs), max: new THREE.Vector3(ox + (x2 + 1) * cs, WH, oz + (y + 1) * cs) });
        for (let k = x; k <= x2; k++) boxes.wall.push([ox + k * cs, 0, oz + y * cs, ox + (k + 1) * cs, WH, oz + (y + 1) * cs]);
        x = x2 + 1;
        continue;
      }
      const ch = rows[y][x];
      const px = cellX(x), pz = cellZ(y);
      if (ch === 'P') spawns.push(new THREE.Vector3(px, 0, pz));
      if (ch === 'S') exit = new THREE.Vector3(px, 0, pz);
      if (ch === 'G') gateCell = { x, y, pos: new THREE.Vector3(px, 0, pz) };
      if (ch === 's') scrollSpots.push({ pos: new THREE.Vector3(px, 0, pz), high: false });
      if (ch === 'h') {
        const m = 0.15;
        addBox('ledge', ox + x * cs + m, 0, oz + y * cs + m, ox + (x + 1) * cs - m, def.ledgeHeight, oz + (y + 1) * cs - m);
        scrollSpots.push({ pos: new THREE.Vector3(px, def.ledgeHeight, pz), high: true });
      }
      if (ch === 'b') {
        const m = 0.3;
        addBox('crate', ox + x * cs + m, 0, oz + y * cs + m, ox + (x + 1) * cs - m, def.crateHeight, oz + (y + 1) * cs - m);
      }
      x++;
    }
  }

  // Floor + ceiling (one box each).
  const W = w * cs, D = h * cs;
  addFloorCeiling();
  function addFloorCeiling() {
    colliders.push({ min: new THREE.Vector3(ox, -1, oz), max: new THREE.Vector3(ox + W, 0, oz + D) });
    colliders.push({ min: new THREE.Vector3(ox, WH, oz), max: new THREE.Vector3(ox + W, WH + 0.5, oz + D) });
    const carpet = noiseTexture('#8a7b3c', ['#5e5226', '#a3934f', '#3f3718'], 128);
    carpet.repeat.set(W / 2, D / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: carpet }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(ox + W / 2, 0, oz + D / 2);
    scene.add(floor);
    const tiles = noiseTexture('#d9d3b3', ['#b8b090', '#eeeadc'], 128, 2);
    tiles.repeat.set(W / cs, D / cs);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: tiles }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(ox + W / 2, WH, oz + D / 2);
    scene.add(ceil);
  }

  // Walls, crates, ledges as instanced boxes (one draw call per kind).
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const wallTex = noiseTexture('#c9b65e', ['#a8963f', '#e0cf7c', '#8c7d36'], 128, 4);
  const mats = {
    wall: new THREE.MeshLambertMaterial({ map: wallTex }),
    crate: new THREE.MeshLambertMaterial({ color: C.crate }),
    ledge: new THREE.MeshLambertMaterial({ color: C.ledge }),
  };
  const m4 = new THREE.Matrix4();
  for (const kind of Object.keys(boxes)) {
    const list = boxes[kind];
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(unit, mats[kind], list.length);
    list.forEach(([x0, y0, z0, x1, y1, z1], i) => {
      m4.compose(
        new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
        new THREE.Quaternion(),
        new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0),
      );
      inst.setMatrixAt(i, m4);
    });
    scene.add(inst);
  }

  // Ceiling light panels on a grid over open floor.
  const panelMat = new THREE.MeshBasicMaterial({ color: C.lightOn });
  const panelSpots = [];
  for (let y = 1; y < h - 1; y += 3) {
    for (let x = 1; x < w - 1; x += 3) {
      if (rows[y][x] !== '#') panelSpots.push([cellX(x), cellZ(y)]);
    }
  }
  const panels = new THREE.InstancedMesh(unit, panelMat, panelSpots.length);
  panelSpots.forEach(([px, pz], i) => {
    m4.compose(new THREE.Vector3(px, WH - 0.02, pz), new THREE.Quaternion(), new THREE.Vector3(1.2, 0.03, 0.6));
    panels.setMatrixAt(i, m4);
  });
  scene.add(panels);

  // The escape gate: a huge barred gate in the outer wall with a corridor
  // to daylight behind it. It rumbles open when all scrolls are found.
  const gate = buildGate(scene, colliders, gateCell, { w, h, cs, WH });

  // Lighting + fog.
  const hemi = new THREE.HemisphereLight(0xfff3c4, 0x4a4020, 2.0);
  const ambient = new THREE.AmbientLight(0xfff0c0, 0.45);
  scene.add(hemi, ambient);
  const fogColor = new THREE.Color(0x15120a);
  scene.background = fogColor.clone();
  scene.fog = new THREE.Fog(fogColor, 3, 16);

  let mode = 'normal'; // normal | alarm | dark
  let nextFlicker = 4;
  let flickerUntil = 0;
  const red = new THREE.Color(C.alarm);
  const warm = new THREE.Color(0xfff3c4);

  function tick(t) {
    let k = 1;
    if (t > nextFlicker) {
      flickerUntil = t + 0.15 + Math.random() * 0.7;
      nextFlicker = t + 5 + Math.random() * 10;
    }
    if (t < flickerUntil) k = Math.random() > 0.5 ? 1 : 0.2;
    if (mode === 'alarm') {
      const pulse = 0.55 + 0.45 * Math.sin(t * 6);
      hemi.color.copy(red); ambient.color.copy(red);
      hemi.intensity = 1.6 * pulse; ambient.intensity = 0.3 * pulse;
      panelMat.color.setHex(C.alarm).multiplyScalar(0.4 + 0.6 * pulse);
      scene.fog.color.setHex(0x1a0505);
    } else {
      const dark = mode === 'dark' ? 0.15 : 1;
      hemi.color.copy(warm); ambient.color.setHex(0xfff0c0);
      hemi.intensity = 2.0 * k * dark; ambient.intensity = 0.45 * k * dark;
      panelMat.color.setHex(k * dark > 0.5 ? C.lightOn : C.lightOff);
      scene.fog.color.copy(fogColor);
    }
    scene.background.copy(scene.fog.color);
    gate.tick(t, mode);
  }

  return {
    colliders,
    spawns,
    scrollSpots,
    exit,              // monster spawn
    monsterSpawn: exit,
    gate,
    tick,
    setMode(m) {
      mode = m;
      if (m === 'alarm') gate.open();
      if (m === 'normal') gate.close();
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
