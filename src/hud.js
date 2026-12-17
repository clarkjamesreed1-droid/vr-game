// HUSH: wrist display (scrolls + timer) and big announcement text.
import * as THREE from '../lib/three/three.module.js';

function textPanel(w, h, px = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.round(px * (h / w));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = 10;
  let last = '';
  mesh.draw = (lines, color = '#f2e6b0', bg = 'rgba(10,8,4,0.75)') => {
    const key = lines.join('|') + color + bg;
    if (key === last) return;
    last = key;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, canvas.width, canvas.height); }
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lh = canvas.height / lines.length;
    lines.forEach((line, i) => {
      let size = Math.floor(lh * 0.72);
      do { g.font = `bold ${size}px sans-serif`; size -= 2; } while (g.measureText(line).width > canvas.width * 0.94 && size > 8);
      g.fillText(line, canvas.width / 2, lh * (i + 0.5));
    });
    tex.needsUpdate = true;
  };
  return mesh;
}

export class Hud {
  constructor(scene, camera) {
    // Wrist display: floats just above the left hand, facing your eyes.
    this.wrist = textPanel(0.16, 0.08, 256);
    this.wrist.visible = false;
    scene.add(this.wrist);
    // Announcements: fixed in front of your eyes for a few seconds.
    this.banner = textPanel(1.4, 0.35, 1024);
    this.banner.position.set(0, 0.05, -1.5);
    this.banner.visible = false;
    camera.add(this.banner);
    this.bannerUntil = 0;
    // Small pop-up under the banner (coins earned...).
    this.toastPanel = textPanel(0.6, 0.12, 512);
    this.toastPanel.position.set(0, -0.27, -1.5);
    this.toastPanel.visible = false;
    camera.add(this.toastPanel);
    this.toastUntil = 0;
    this.now = 0;
  }

  toast(text, seconds = 2.5, color = '#ffd040') {
    this.toastPanel.draw([text], color, 'rgba(0,0,0,0.55)');
    this.toastPanel.visible = true;
    this.toastUntil = this.now + seconds;
  }

  announce(lines, seconds = 3, color = '#f2e6b0') {
    this.banner.draw(Array.isArray(lines) ? lines : [lines], color, 'rgba(0,0,0,0.6)');
    this.banner.visible = true;
    this.bannerUntil = this.now + seconds;
  }

  update(t, leftHandPos, headPos, lines, color) {
    this.now = t;
    if (this.banner.visible && t > this.bannerUntil) this.banner.visible = false;
    if (this.toastPanel.visible && t > this.toastUntil) this.toastPanel.visible = false;
    if (!leftHandPos || !lines) { this.wrist.visible = false; return; }
    this.wrist.visible = true;
    this.wrist.position.copy(leftHandPos);
    this.wrist.position.y += 0.13;
    this.wrist.lookAt(headPos);
    this.wrist.draw(lines, color);
  }
}
