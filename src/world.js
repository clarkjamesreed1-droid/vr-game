// HUSH: movement test room, styled after the yellow "Backrooms" office look.
// Every solid object is an axis-aligned box: it gets a mesh AND a collider.
import * as THREE from '../lib/three/three.module.js';

const WALL = 0xc8b560;    // yellow wallpaper
const CARPET = 0x8b7d3e;  // damp carpet
const CEIL = 0xd8d2b0;
const PROP = 0x9c8a4a;

export function buildWorld(scene) {
  const colliders = [];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mats = new Map();
  const mat = (color) => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color }));
    return mats.get(color);
  };

  // Box from min corner to max corner.
  function block(x0, y0, z0, x1, y1, z1, color = PROP, solid = true) {
    const m = new THREE.Mesh(geo, mat(color));
    m.scale.set(x1 - x0, y1 - y0, z1 - z0);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    scene.add(m);
    if (solid) colliders.push({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) });
    return m;
  }

  const S = 12;   // room half-size (24 x 24 m)
  const H = 3.2;  // ceiling height
  block(-S, -1, -S, S, 0, S, CARPET);          // floor
  block(-S, H, -S, S, H + 0.5, S, CEIL);       // ceiling
  block(-S - 0.5, 0, -S, -S, H, S, WALL);      // walls
  block(S, 0, -S, S + 0.5, H, S, WALL);
  block(-S, 0, -S - 0.5, S, H, -S, WALL);
  block(-S, 0, S, S, H, S + 0.5, WALL);

  // A few Backrooms-style partition walls to bounce around.
  block(-6, 0, -3, -5.7, H, 4, WALL);
  block(5.7, 0, -6, 6, H, 2, WALL);
  block(-2, 0, 6, 8, H, 6.3, WALL);

  // Practice course: steps of increasing height (in front of spawn).
  [0.3, 0.6, 0.9, 1.2, 1.5].forEach((h, i) => block(-3 + i * 1.3, 0, -6, -1.9 + i * 1.3, h, -4.8));
  // High ledge to climb onto.
  block(-11.9, 0, -11.9, -7, 2.0, -8);
  // Pillars to swing around.
  block(2.5, 0, 0, 3.1, H, 0.6);
  block(-3.1, 0, 1.5, -2.5, H, 2.1);
  // Low tunnel to crawl under.
  block(7, 0.9, 7, 11.9, 1.1, 11.9);
  block(7, 0, 6.3, 7.2, 0.9, 11.9);

  // Fluorescent ceiling panels (glowing; no real lights = fast on Quest).
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xfff6d0 });
  const panels = [];
  for (let x = -9; x <= 9; x += 6) {
    for (let z = -9; z <= 9; z += 6) {
      const p = new THREE.Mesh(geo, panelMat);
      p.scale.set(1.2, 0.04, 0.6);
      p.position.set(x, H - 0.02, z);
      scene.add(p);
      panels.push(p);
    }
  }

  // Lighting: cheap ambient + hemisphere, tinted yellow; plus fog for dread.
  const hemi = new THREE.HemisphereLight(0xfff3c4, 0x4a4020, 2.2);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xfff0c0, 0.5);
  scene.add(ambient);
  scene.background = new THREE.Color(0x1a1608);
  scene.fog = new THREE.Fog(0x1a1608, 4, 22);

  // Flicker: every so often the lights stutter.
  let nextFlicker = 3;
  let flickerUntil = 0;
  function tick(t) {
    let on = true;
    if (t > nextFlicker) {
      flickerUntil = t + 0.2 + Math.random() * 0.6;
      nextFlicker = t + 4 + Math.random() * 8;
    }
    if (t < flickerUntil) on = Math.random() > 0.5;
    const k = on ? 1 : 0.25;
    hemi.intensity = 2.2 * k;
    ambient.intensity = 0.5 * k;
    panelMat.color.setHex(on ? 0xfff6d0 : 0x555040);
  }

  return { colliders, spawn: new THREE.Vector3(0, 0.3, 2), tick };
}

// A flat sign with text, drawn on a canvas.
export function makeSign(lines, width = 1.6, height = 0.8) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * (height / width));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  mesh.setText = (ls) => {
    const g = canvas.getContext('2d');
    g.fillStyle = '#111';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#f2e6b0';
    const lineH = canvas.height / (ls.length + 0.6);
    ls.forEach((line, i) => {
      let size = Math.floor(lineH * (i === 0 ? 0.85 : 0.7));
      do {
        g.font = `${i === 0 ? 'bold ' : ''}${size}px sans-serif`;
        size -= 2;
      } while (g.measureText(line).width > canvas.width - 60 && size > 10);
      g.fillText(line, 30, lineH * (i + 1));
    });
    tex.needsUpdate = true;
  };
  mesh.setText(lines);
  return mesh;
}
