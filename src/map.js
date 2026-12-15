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

  // Exit marker at the monster's spawn: dim until the alarm, then pulsing.
  const exitGroup = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x401010, transparent: true, opacity: 0.8 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  exitGroup.add(ring);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x40ff60, transparent: true, opacity: 0, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, WH, 24, 1, true), beamMat);
  beam.position.y = WH / 2;
  exitGroup.add(beam);
  exitGroup.position.copy(exit);
  scene.add(exitGroup);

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
      ringMat.color.setHex(0x40ff60);
      beamMat.opacity = 0.15 + 0.15 * pulse;
      scene.fog.color.setHex(0x1a0505);
    } else {
      const dark = mode === 'dark' ? 0.15 : 1;
      hemi.color.copy(warm); ambient.color.setHex(0xfff0c0);
      hemi.intensity = 2.0 * k * dark; ambient.intensity = 0.45 * k * dark;
      panelMat.color.setHex(k * dark > 0.5 ? C.lightOn : C.lightOff);
      ringMat.color.setHex(0x401010);
      beamMat.opacity = 0;
      scene.fog.color.copy(fogColor);
    }
    scene.background.copy(scene.fog.color);
  }

  return {
    colliders,
    spawns,
    scrollSpots,
    exit,
    tick,
    setMode(m) { mode = m; },
  };
}
