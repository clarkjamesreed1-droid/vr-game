// HUSH: deadly toys in the factory hall (build 47).
//  - HYDRAULIC PRESS: press the big red button on the yellow step. The alarm
//    flashes for 2.5 s, then the ram slams down onto the bed. Anyone standing
//    on the bed gets crushed (blood stays on the bed). Then it slowly rises.
//  - FURNACE: the firebox mouth is now big enough to walk into. Step into
//    the fire and you burn up.
// You respawn at the hall spawn after a few seconds (see main.js).
// Everything is in the hub's frame (hub-local metres).
import * as THREE from '../lib/three/three.module.js';

// Press (hub-local).
export const PRESS = { x0: -15, x1: -12, z0: 4, z1: 8, bed: 1.4, up: 4.6, h: 1.0, cross: 6.2 };
export const PRESS_BUTTON = new THREE.Vector3(-10.95, 2.2, 6);
export const WARN_TIME = 2.5, SLAM_TIME = 0.22, HOLD_TIME = 1.2, RISE_TIME = 2.6;
// Firebox (hub-local): walk in past x0 and you burn.
export const FIREBOX = { x0: -12.75, x1: -15.2, z0: -7.2, z1: -4.8, top: 2.3 };

// Where the bottom of the ram is, t seconds after the button (null = idle).
export function ramBottom(t) {
  const { bed, up } = PRESS;
  if (t == null || t < WARN_TIME) return up;
  t -= WARN_TIME;
  if (t < SLAM_TIME) return up - (up - bed) * (t / SLAM_TIME) ** 2;   // accelerates down
  t -= SLAM_TIME;
  if (t < HOLD_TIME) return bed;
  t -= HOLD_TIME;
  if (t < RISE_TIME) return bed + (up - bed) * (t / RISE_TIME);
  return up;
}
export const PRESS_CYCLE = WARN_TIME + SLAM_TIME + HOLD_TIME + RISE_TIME;
// Is a head (hub-local) crushed by a ram whose bottom is at `bottom`?
export function crushes(head, bottom) {
  const m = 0.05;
  return head.x > PRESS.x0 - m && head.x < PRESS.x1 + m && head.z > PRESS.z0 - m && head.z < PRESS.z1 + m &&
    head.y > PRESS.bed && head.y + 0.22 > bottom;
}
export function inFire(head) {
  return head.x < FIREBOX.x0 && head.x > FIREBOX.x1 - 0.3 && head.z > FIREBOX.z0 && head.z < FIREBOX.z1 && head.y < FIREBOX.top + 0.2;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let _soft;
const soft = () => (_soft ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}));
const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

export function buildHazards(group, O, colliders, { sound = null, send = null } = {}) {
  const W = (x, y, z) => new THREE.Vector3(O.x + x, O.y + y, O.z + z);
  const local = (v, out = new THREE.Vector3()) => out.set(v.x - O.x, v.y - O.y, v.z - O.z);

  // ---- Press ram ------------------------------------------------------------------
  const rustTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#6b3a1c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '30,15,8' : '150,80,40'},${Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 2 + Math.random() * 4); }
    g.fillStyle = '#1a1a1a'; g.fillRect(0, h - 22, w, 22);                // dark strike plate
    g.fillStyle = '#e8c020';
    for (let x = -h; x < w; x += 28) { g.beginPath(); g.moveTo(x, h - 22); g.lineTo(x + 14, h - 22); g.lineTo(x + 36, h); g.lineTo(x + 22, h); g.fill(); } // hazard stripes
  });
  const ram = new THREE.Mesh(new THREE.BoxGeometry(PRESS.x1 - PRESS.x0, PRESS.h, PRESS.z1 - PRESS.z0), new THREE.MeshLambertMaterial({ map: rustTex }));
  group.add(ram);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 16), new THREE.MeshLambertMaterial({ color: 0xb8bcc0, emissive: 0x202020 }));
  group.add(rod);
  const ramBox = { min: W(PRESS.x0, PRESS.up, PRESS.z0), max: W(PRESS.x1, PRESS.up + PRESS.h, PRESS.z1) };
  colliders.push(ramBox);
  const setRam = (bottom) => {
    ram.position.set((PRESS.x0 + PRESS.x1) / 2, bottom + PRESS.h / 2, (PRESS.z0 + PRESS.z1) / 2);
    const top = bottom + PRESS.h, len = PRESS.cross - top;
    rod.visible = len > 0.01;
    rod.scale.y = Math.max(0.01, len); rod.position.set(ram.position.x, top + len / 2, ram.position.z);
    ramBox.min.y = O.y + bottom; ramBox.max.y = O.y + top;
  };
  setRam(PRESS.up);

  // Red button on the yellow step, and a sign.
  const btnMat = new THREE.MeshLambertMaterial({ color: 0xd01010, emissive: 0x400404 });
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.07, 18), btnMat);
  btn.position.copy(PRESS_BUTTON).setY(PRESS_BUTTON.y + 0.035);
  const btnBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.04, 18), new THREE.MeshLambertMaterial({ color: 0x222222 }));
  btnBase.position.copy(PRESS_BUTTON).setY(PRESS_BUTTON.y + 0.02);
  group.add(btnBase, btn);
  const signTex = canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#e8c020'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111'; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffd030'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('DANGER: PRESS', w / 2, 58);
    g.fillStyle = '#ff5040'; g.font = 'bold 34px sans-serif'; g.fillText('red button = SLAM', w / 2, 116);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.375), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(-10.68, 2.75, 6); sign.rotation.y = Math.PI / 2;
  group.add(sign);
  // Warning lamps on the crosshead.
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x401000 });
  const lamps = [[-11.05, 4.2], [-11.05, 7.8]].map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), lampMat);
    m.position.set(x, 6.55, z);
    group.add(m);
    return m;
  });
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: 0xff8000, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  lampGlow.scale.setScalar(3.5); lampGlow.position.set(-11.2, 6.55, 6);
  group.add(lampGlow);
  void lamps;

  // ---- Firebox fire -------------------------------------------------------------------
  const coalTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#1a0805'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 4 + Math.random() * 10;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, Math.random() < 0.6 ? '#ffb040' : '#ff5010'); gr.addColorStop(1, 'rgba(60,10,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const coals = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.3), new THREE.MeshBasicMaterial({ map: coalTex }));
  coals.rotation.x = -Math.PI / 2; coals.position.set(-13.95, 0.02, -6);
  group.add(coals);
  const flames = [];
  const outer = glowMat(0xff4a10, 0.55), inner = glowMat(0xffc040, 0.75);
  for (let k = 0; k < 11; k++) {
    const f = new THREE.Group();
    f.position.set(-15 + Math.random() * 2.1, 0, -7 + Math.random() * 2.0);
    const s = 0.7 + Math.random() * 0.7;
    f.add(new THREE.Mesh(new THREE.ConeGeometry(0.3 * s, 1.6 * s, 10, 1, true), outer).translateY(0.8 * s));
    f.add(new THREE.Mesh(new THREE.ConeGeometry(0.15 * s, 1.0 * s, 8, 1, true), inner).translateY(0.5 * s));
    group.add(f);
    flames.push({ f, ph: Math.random() * 10, s });
  }
  const fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: 0xff7020, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  fireGlow.scale.set(4, 3, 1); fireGlow.position.set(-13.4, 1.2, -6);
  group.add(fireGlow);
  const fireSign = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), new THREE.MeshBasicMaterial({ map: canvasTex(512, 154, (g, w, h) => {
    g.fillStyle = '#e8c020'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ff7030'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOT! KEEP OUT', w / 2, h / 2);
  }) }));
  fireSign.position.set(-12.47, 2.65, -6); fireSign.rotation.y = Math.PI / 2;
  group.add(fireSign);
  // Ash and sparks when somebody burns.
  const ash = [];
  for (let k = 0; k < 24; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: k % 3 ? 0x555048 : 0xff8030, transparent: true, opacity: 0, depthWrite: false, blending: k % 3 ? THREE.NormalBlending : THREE.AdditiveBlending }));
    s.scale.setScalar(0.25);
    group.add(s);
    ash.push({ s, v: new THREE.Vector3(), life: 0 });
  }
  let flare = 0;

  // ---- State --------------------------------------------------------------------------
  let t0 = null, clock = 0, lastPress = false, beepAt = 0, slammed = false;
  const _h = new THREE.Vector3(), _l = new THREE.Vector3();
  const api = {
    get pressT() { return t0 == null ? null : clock - t0; },
    get ramBottom() { return ramBottom(this.pressT); },
    // Start the press (local: you pressed it, so tell the others).
    press(localPress = true) {
      if (t0 != null && clock - t0 < PRESS_CYCLE) return false;
      t0 = clock; slammed = false; beepAt = 0;
      if (localPress) send?.({ t: 'hf', k: 'press' });
      return true;
    },
    // Burn effect at a world point (yours or another player's).
    burnFx(at) {
      flare = 1;
      const p = local(at);
      for (const a of ash) {
        a.s.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4));
        a.v.set((Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 1.4, (Math.random() - 0.5) * 0.8);
        a.life = 1.5 + Math.random() * 1.5;
      }
      sound?.whoosh();
    },
    // head: world; hands: [world|null]. Returns 'crush' | 'burn' | null.
    update(dt, t, head, hands, alive = true) {
      clock += dt;
      // Button.
      let down = false;
      for (const h of hands) if (h) {
        local(h, _l);
        if (Math.hypot(_l.x - PRESS_BUTTON.x, _l.z - PRESS_BUTTON.z) < 0.14 && _l.y > PRESS_BUTTON.y - 0.04 && _l.y < PRESS_BUTTON.y + 0.18) down = true;
      }
      if (down && !lastPress && this.press()) sound?.beep(220, 0.15, 0.2, 'square');
      lastPress = down;
      btn.position.y = PRESS_BUTTON.y + 0.035 - (down ? 0.03 : 0);
      // Ram.
      const pt = this.pressT;
      if (pt != null && pt > PRESS_CYCLE) t0 = null;
      const bottom = ramBottom(pt);
      setRam(bottom);
      const warn = pt != null && pt < WARN_TIME;
      const on = warn && Math.sin(pt * 16) > 0;
      lampMat.color.setHex(on ? 0xffa000 : 0x401000);
      lampGlow.material.opacity = on ? 0.8 : 0;
      btnMat.emissive.setHex(pt == null ? 0x400404 : 0x100000);
      if (warn && pt >= beepAt) { sound?.beep(880, 0.12, 0.18, 'square'); beepAt += 0.35; }
      if (pt != null && !slammed && pt > WARN_TIME + SLAM_TIME) { slammed = true; sound?.bang(W(-13.5, 1.5, 6), 1); }
      // Fire.
      for (const { f, ph, s } of flames) {
        const n = 0.8 + 0.3 * Math.sin(t * 8 + ph) + 0.12 * Math.sin(t * 19 + ph * 3) + flare * 0.8;
        f.scale.set(1, n, 1);
        f.rotation.z = Math.sin(t * 4 + ph) * 0.12; void s;
      }
      fireGlow.material.opacity = 0.4 + 0.1 * Math.sin(t * 11) + flare * 0.5;
      flare = Math.max(0, flare - dt * 0.6);
      for (const a of ash) {
        if (a.life <= 0) { a.s.material.opacity = 0; continue; }
        a.life -= dt;
        a.s.position.addScaledVector(a.v, dt);
        a.s.material.opacity = Math.min(1, a.life) * 0.8;
      }
      // Deaths.
      if (!alive || !head) return null;
      local(head, _h);
      if (crushes(_h, bottom) && pt != null && pt >= WARN_TIME) return 'crush';
      if (inFire(_h)) return 'burn';
      return null;
    },
  };
  return api;
}
