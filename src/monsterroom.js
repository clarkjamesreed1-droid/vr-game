// HUSH: the MONSTER SELECT room (one off the hub, one off the Be the Monster
// lobby). Each monster stands on a slowly turning pedestal with a sign: its
// level, name, ability, and how many escapes unlock it. Poke the big button
// in front of a pedestal to pick that monster. Locked ones are black shadows.
//
// Built in its own frame: the doorway is at z = 0 (x -1..1), the room goes
// towards +z. Placed in a parent group (hub/lobby) at `at` (parent-local)
// turned by rotY (a multiple of 90 degrees, so colliders stay boxes).
import * as THREE from '../lib/three/three.module.js';
import { MONSTER_SKINS, isUnlocked } from './monsters.js';
import { makeMonsterModel } from './creatures.js';

const HW = 4.8, DEPTH = 6.5, H = 3.4, T = 0.2, DOOR = 1.1, DOOR_H = 2.7;
const PED_Z = 4.4, BTN_Z = 3.45, BTN_Y = 1.0;
const SLOT_X = [3.45, 1.15, -1.15, -3.45]; // level 1 on your left as you walk in

function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { m, c, tex };
}

export function buildMonsterRoom(parent, parentOrigin, colliders, { at, rotY }) {
  const group = new THREE.Group();
  group.position.copy(at);
  group.rotation.y = rotY;
  parent.add(group);
  group.updateMatrix();
  // Room-local box -> world collider (parent is not rotated).
  const toWorld = new THREE.Matrix4().makeTranslation(parentOrigin.x, parentOrigin.y, parentOrigin.z).multiply(group.matrix);
  const solid = (x0, y0, z0, x1, y1, z1) => {
    const a = new THREE.Vector3(x0, y0, z0).applyMatrix4(toWorld), b = new THREE.Vector3(x1, y1, z1).applyMatrix4(toWorld);
    colliders.push({ min: a.clone().min(b), max: a.clone().max(b) });
  };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
    return m;
  };
  const wall = new THREE.MeshLambertMaterial({ color: 0x2a1418 });
  const trim = new THREE.MeshLambertMaterial({ color: 0x5a1010 });
  const floor = new THREE.MeshLambertMaterial({ color: 0x1a1414 });
  const stone = new THREE.MeshLambertMaterial({ color: 0x3a3438 });
  box(-HW, -1, 0, HW, 0, DEPTH, floor);
  box(-HW, H, 0, HW, H + 0.2, DEPTH, wall);
  box(-HW - T, 0, DEPTH, HW + T, H, DEPTH + T, wall);       // back
  box(-HW - T, 0, 0, -HW, H, DEPTH, wall);                  // sides
  box(HW, 0, 0, HW + T, H, DEPTH, wall);
  box(-HW - T, 0, 0, -DOOR, H, 0.2, wall);                  // front, beside the door
  box(DOOR, 0, 0, HW + T, H, 0.2, wall);
  box(-DOOR, DOOR_H, 0, DOOR, H, 0.2, wall);
  box(-HW, 0, DEPTH - 0.02, HW, 0.15, DEPTH, trim, false);  // skirting
  // Red light, plus a lamp over each pedestal.
  const light = new THREE.PointLight(0xff5040, 6, 12, 1.2);
  light.position.set(0, H - 0.4, DEPTH / 2);
  group.add(light);

  // Header over the door (inside) and a sign over the door (outside).
  const head = canvasPlane(3.2, 0.5, 1024);
  head.m.position.set(0, 3.0, DEPTH - 0.01); head.m.rotation.y = Math.PI;
  group.add(head.m);
  const out = canvasPlane(2.2, 0.45, 512);
  out.m.position.set(0, DOOR_H + 0.3, -0.01); out.m.rotation.y = Math.PI;
  group.add(out.m);
  {
    const g = out.c.getContext('2d');
    g.fillStyle = '#1a0606'; g.fillRect(0, 0, out.c.width, out.c.height);
    g.strokeStyle = '#c02020'; g.lineWidth = 8; g.strokeRect(4, 4, out.c.width - 8, out.c.height - 8);
    g.fillStyle = '#ff5040'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MONSTER SELECT', out.c.width / 2, out.c.height / 2);
    out.tex.needsUpdate = true;
  }

  const black = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const slots = MONSTER_SKINS.map((skin, i) => {
    const x = SLOT_X[i];
    box(x - 0.55, 0, PED_Z - 0.55, x + 0.55, 0.5, PED_Z + 0.55, stone);
    const turn = new THREE.Group();
    turn.position.set(x, 0.5, PED_Z);
    group.add(turn);
    const model = makeMonsterModel(skin.id, skin.id === 'watcher' ? 0.68 : 0.9);
    model.addTo(turn);
    // Keep the real materials, so locked ones can be shown as a shadow.
    const meshes = [];
    model.root.traverse((o) => { if (o.isMesh) meshes.push([o, o.material]); });
    const lamp = new THREE.SpotLight(0xfff0e0, 0, 4, 0.5, 0.6, 1);
    lamp.position.set(x, H - 0.1, PED_Z - 0.4);
    lamp.target = turn;
    group.add(lamp);
    // Sign on the back wall.
    const sign = canvasPlane(2.05, 1.15, 512);
    sign.m.position.set(x, 2.15, DEPTH - 0.01); sign.m.rotation.y = Math.PI;
    group.add(sign.m);
    // Select button on a post in front of the pedestal.
    box(x - 0.07, 0, BTN_Z - 0.07, x + 0.07, BTN_Y - 0.04, BTN_Z + 0.07, stone);
    const btnMat = new THREE.MeshLambertMaterial({ color: 0x404040, emissive: 0x000000 });
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.07, 20), btnMat);
    btn.position.set(x, BTN_Y, BTN_Z);
    group.add(btn);
    return { skin, x, turn, model, meshes, sign, btn, btnMat, lamp, state: '' };
  });

  function drawSign(s, esc, selected) {
    const unlocked = isUnlocked(s.skin, esc);
    const state = `${unlocked}|${selected}|${esc}`;
    if (state === s.state) return;
    s.state = state;
    const g = s.sign.c.getContext('2d'), W = s.sign.c.width, Hh = s.sign.c.height;
    g.fillStyle = selected ? '#0a2a10' : '#140808'; g.fillRect(0, 0, W, Hh);
    g.strokeStyle = selected ? '#40ff60' : unlocked ? '#c09040' : '#602020'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, Hh - 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#c0a080'; g.font = 'bold 34px sans-serif'; g.fillText(`LEVEL ${s.skin.level}`, W / 2, 44);
    g.fillStyle = unlocked ? '#ffe0c0' : '#806060'; g.font = 'bold 52px sans-serif'; g.fillText(unlocked ? s.skin.name : '? ? ?', W / 2, 100);
    g.fillStyle = '#ff8060'; let f = 34; do { g.font = `${f}px sans-serif`; f -= 2; } while (g.measureText(s.skin.ability).width > W - 30); g.fillText(s.skin.ability, W / 2, 158);
    g.font = 'bold 34px sans-serif';
    if (selected) { g.fillStyle = '#60ff80'; g.fillText('SELECTED', W / 2, 222); }
    else if (unlocked) { g.fillStyle = '#f2e6b0'; g.fillText('PRESS THE BUTTON', W / 2, 222); }
    else { g.fillStyle = '#ff4040'; g.font = 'bold 30px sans-serif'; g.fillText(`LOCKED: escape ${s.skin.need} times (${esc}/${s.skin.need})`, W / 2, 222); }
    s.sign.tex.needsUpdate = true;
    for (const [m, mat] of s.meshes) m.material = unlocked ? mat : black;
    s.btnMat.color.setHex(selected ? 0x20c040 : unlocked ? 0xc02020 : 0x303030);
    s.btnMat.emissive.setHex(selected ? 0x0a4010 : unlocked ? 0x300808 : 0x000000);
    s.lamp.intensity = unlocked ? 8 : 1.5;
  }
  let headKey = '';
  function drawHeader(esc) {
    if (headKey === String(esc)) return;
    headKey = String(esc);
    const g = head.c.getContext('2d'), W = head.c.width, Hh = head.c.height;
    g.fillStyle = '#120606'; g.fillRect(0, 0, W, Hh);
    g.fillStyle = '#ff5040'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 46px sans-serif';
    g.fillText(`MONSTER SELECT  ·  YOUR ESCAPES: ${esc}`, W / 2, Hh / 2 - 10);
    g.fillStyle = '#c08070'; g.font = '34px sans-serif';
    g.fillText('Escape as a survivor to unlock new monsters', W / 2, Hh / 2 + 52);
    head.tex.needsUpdate = true;
  }

  const lastOn = [false, false];
  const _l = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const _heading = new THREE.Vector3(0, 0, -1);
  return {
    group, slots,
    // Redraw signs for this many escapes / this selected monster.
    refresh(esc, selectedId) {
      drawHeader(esc);
      for (const s of slots) drawSign(s, esc, s.skin.id === selectedId);
    },
    // hands: world positions (or null). Returns the skin a hand just pressed.
    update(dt, hands, t) {
      let pressed = null;
      inv.copy(toWorld).invert();
      for (let i = 0; i < 2; i++) {
        const h = hands[i];
        let on = null;
        if (h) {
          _l.copy(h).applyMatrix4(inv);
          for (const s of slots) if (Math.hypot(_l.x - s.x, _l.z - BTN_Z) < 0.15 && _l.y > BTN_Y - 0.06 && _l.y < BTN_Y + 0.14) on = s;
        }
        if (on && !lastOn[i]) pressed = { skin: on.skin, hand: i };
        lastOn[i] = !!on;
      }
      for (const s of slots) {
        s.turn.rotation.y = t * 0.4 + s.x;
        s.model.update(dt * 0.6, new THREE.Vector3(), _heading, 0);
        s.btn.position.y = BTN_Y - (lastOn.some(Boolean) && Math.abs(_l.x - s.x) < 0.2 ? 0.02 : 0);
      }
      return pressed;
    },
  };
}
