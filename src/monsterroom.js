// HUSH: the MONSTER SELECT room (one off the hub, one off the Be the Monster
// lobby). Each monster stands on a slowly turning pedestal with a sign: its
// level, name, ability, and how many escapes unlock it. Poke the big button
// in front of a pedestal to pick that monster. Locked ones stand in a cage
// (you can still see exactly what they look like) and their sign says how
// many more escapes you need.
//
// Built in its own frame: the doorway is at z = 0 (x -1..1), the room goes
// towards +z. Placed in a parent group (hub/lobby) at `at` (parent-local)
// turned by rotY (a multiple of 90 degrees, so colliders stay boxes).
import * as THREE from '../lib/three/three.module.js';
import { MONSTER_SKINS, isUnlocked } from './monsters.js';
import { progress } from './progress.js';
import { makeMonsterModel } from './creatures.js';

const SLOT_GAP = 2.3;
const HW = ((MONSTER_SKINS.length - 1) / 2) * SLOT_GAP + 1.6, DEPTH = 6.5, H = 4.2, T = 0.2, DOOR = 1.8, DOOR_H = 3.3;
const PED_Z = 4.4, BTN_Z = 3.45, BTN_Y = 1.0;
// Level 1 on your left as you walk in, one pedestal per monster.
const SLOT_X = MONSTER_SKINS.map((_, i) => ((MONSTER_SKINS.length - 1) / 2 - i) * SLOT_GAP);
const MODEL_SIZE = { watcher: 0.68, screecher: 0.72, lurker: 0.66, weaver: 0.5 };

function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { m, c, tex };
}

export function buildMonsterRoom(parent, parentOrigin, colliders, { at, rotY, open = false }) {
  const c0 = colliders.length;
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
  let SHELL = group.children.length;   // walls/floor/ceiling so far; the rest is 'content'
  // Build 163: OPEN (in the lobby): no ceiling, side or front walls; the back wall stays behind the monsters.
  if (open) wall.color.setHex(0x151515);   // build 164: the lobby's black
  if (open) { for (const i of [6, 5, 4, 3, 1]) { group.remove(group.children[i]); colliders.splice(c0 + i, 1); } SHELL -= 5; }
  else box(-DOOR, DOOR_H, 0, DOOR, H, 0.2, wall);
  box(-HW, 0, DEPTH - 0.02, HW, 0.15, DEPTH, trim, false);  // skirting
  // A red light and two warm lamps (few lights: cheap on the headset).
  const light = new THREE.PointLight(0xff5040, 6, 12, 1.2);
  light.position.set(0, H - 0.4, DEPTH / 2);
  group.add(light);
  for (const x of [-HW / 2, HW / 2]) {
    const lamp = new THREE.PointLight(0xfff0e0, 9, 9, 1.2);
    lamp.position.set(x, H - 0.5, PED_Z - 0.8);
    group.add(lamp);
  }

  // Header over the door (inside) and a sign over the door (outside).
  const head = canvasPlane(4.4, 0.55, 1024);
  head.m.position.set(0, 3.78, DEPTH - 0.01); head.m.rotation.y = Math.PI;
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

  const barMat = new THREE.MeshLambertMaterial({ color: 0x6a6460 });
  const barGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
  const slots = MONSTER_SKINS.map((skin, i) => {
    const x = SLOT_X[i];
    box(x - 0.55, 0, PED_Z - 0.55, x + 0.55, 0.5, PED_Z + 0.55, stone);
    const turn = new THREE.Group();
    turn.position.set(x, 0.5, PED_Z);
    group.add(turn);
    const model = makeMonsterModel(skin.id, MODEL_SIZE[skin.id] || 0.9);
    model.addTo(turn);
    // A cage of bars around the locked ones (the monster is still in plain view).
    const cage = new THREE.Group();
    cage.position.set(x, 0.5, PED_Z);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.scale.y = 2.4; bar.position.set(Math.cos(a) * 0.62, 1.2, Math.sin(a) * 0.62);
      cage.add(bar);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 6, 24), barMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 2.4;
    cage.add(ring);
    group.add(cage);
    // Sign on the back wall.
    const sign = canvasPlane(2.1, 1.3, 512);
    sign.m.position.set(x, 2.75, DEPTH - 0.01); sign.m.rotation.y = Math.PI;
    group.add(sign.m);
    // The same sign again, close up on the button post, tilted up so you
    // can read it standing right there.
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.384), sign.m.material);
    plaque.position.set(x, 0.66, BTN_Z - 0.1);
    plaque.rotation.set(-0.55, Math.PI, 0, 'YXZ');
    group.add(plaque);
    box(x - 0.33, 0.44, BTN_Z - 0.09, x + 0.33, 0.47, BTN_Z - 0.05, stone, false); // little ledge under it
    // Select button on a post in front of the pedestal.
    box(x - 0.07, 0, BTN_Z - 0.07, x + 0.07, BTN_Y - 0.04, BTN_Z + 0.07, stone);
    const btnMat = new THREE.MeshLambertMaterial({ color: 0x404040, emissive: 0x000000 });
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.07, 20), btnMat);
    btn.position.set(x, BTN_Y, BTN_Z);
    group.add(btn);
    return { skin, x, turn, model, cage, sign, btn, btnMat, state: '' };
  });

  function drawSign(s, esc, selected) {
    const unlocked = isUnlocked(s.skin, esc);
    const state = `${unlocked}|${selected}|${esc}|${progress.level}`;
    if (state === s.state) return;
    s.state = state;
    const g = s.sign.c.getContext('2d'), W = s.sign.c.width, Hh = s.sign.c.height;
    g.fillStyle = selected ? '#0a2a10' : '#140808'; g.fillRect(0, 0, W, Hh);
    g.strokeStyle = selected ? '#40ff60' : unlocked ? '#c09040' : '#802020'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, Hh - 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const fit = (text, size, bold = '') => { let f = size; do { g.font = `${bold}${f}px sans-serif`; f -= 2; } while (g.measureText(text).width > W - 34 && f > 12); };
    g.fillStyle = '#c0a080'; g.font = 'bold 32px sans-serif'; g.fillText(`LEVEL ${s.skin.level}`, W / 2, 40);
    g.fillStyle = '#ffe0c0'; fit(s.skin.name, 54, 'bold '); g.fillText(s.skin.name, W / 2, 92);
    // The ability, on up to two lines.
    g.fillStyle = '#ffb070'; g.font = 'bold 26px sans-serif'; g.fillText('ABILITY', W / 2, 140);
    const words = s.skin.ability.split(' ');
    let lines = [s.skin.ability];
    g.font = '30px sans-serif';
    if (g.measureText(s.skin.ability).width > W - 34) {
      let best = 1, bestW = 1e9;
      for (let k = 1; k < words.length; k++) {
        const w = Math.max(g.measureText(words.slice(0, k).join(' ')).width, g.measureText(words.slice(k).join(' ')).width);
        if (w < bestW) { bestW = w; best = k; }
      }
      lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    }
    g.fillStyle = '#ff8060';
    lines.forEach((l, k) => { fit(l, 30); g.fillText(l, W / 2, (lines.length === 1 ? 182 : 176) + k * 33); });
    if (selected) { g.fillStyle = '#60ff80'; g.font = 'bold 38px sans-serif'; g.fillText('SELECTED', W / 2, 262); }
    else if (unlocked) { g.fillStyle = '#f2e6b0'; g.font = 'bold 36px sans-serif'; g.fillText('PRESS THE BUTTON', W / 2, 262); }
    else {
      const more = Math.max(0, s.skin.need - esc), lv = s.skin.lvl ?? 1;
      g.fillStyle = '#ff4040'; g.font = 'bold 30px sans-serif';
      // Build 97: escapes AND a level, both.
      const need = [more ? `${more} MORE ESCAPE${more === 1 ? '' : 'S'}` : '', progress.level < lv ? `LEVEL ${lv}` : ''].filter(Boolean).join(' + ');
      fit(`LOCKED: ${need}`, 30); g.fillText(`LOCKED: ${need}`, W / 2, 250);
      // Progress bar.
      const bx = 40, bw = W - 80, by = 280, bh = 22;
      g.fillStyle = '#301010'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = '#c03030'; g.fillRect(bx, by, bw * Math.min(1, s.skin.need ? esc / s.skin.need : 1, progress.level / (s.skin.lvl ?? 1)), bh);   // the one you're furthest from
      g.strokeStyle = '#802020'; g.lineWidth = 3; g.strokeRect(bx, by, bw, bh);
      g.fillStyle = '#ffd0c0'; g.font = 'bold 18px sans-serif'; g.fillText(`${Math.min(esc, s.skin.need)} / ${s.skin.need} escapes  ·  level ${Math.min(progress.level, s.skin.lvl ?? 1)} / ${s.skin.lvl ?? 1}`, W / 2, by + bh / 2 + 1);
    }
    s.sign.tex.needsUpdate = true;
    s.cage.visible = !unlocked;
    s.btnMat.color.setHex(selected ? 0x20c040 : unlocked ? 0xc02020 : 0x303030);
    s.btnMat.emissive.setHex(selected ? 0x0a4010 : unlocked ? 0x300808 : 0x000000);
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
    g.fillText('Escape as a survivor, or level up in the Salvage Maze, to unlock monsters', W / 2, Hh / 2 + 52);
    head.tex.needsUpdate = true;
  }

  const lastOn = [false, false];
  const _l = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const _heading = new THREE.Vector3(0, 0, -1);
  // Everything but the shell goes in one group that is hidden when you're far
  // from the room (you can only see in through the door anyway; build 58).
  const content = new THREE.Group();
  for (const c of group.children.slice(SHELL)) content.add(c);
  group.add(content);
  return {
    group, slots, content,
    // Redraw signs for this many escapes / this selected monster.
    refresh(esc, selectedId) {
      drawHeader(esc);
      for (const s of slots) drawSign(s, esc, s.skin.id === selectedId);
    },
    // hands: world positions (or null). Returns the skin a hand just pressed.
    // head (world, optional): the monsters are only drawn when you are in the
    // room or near its door (they cost a lot of draw calls; build 58).
    update(dt, hands, t, head = null) {
      let pressed = null;
      inv.copy(toWorld).invert();
      let near = true;
      if (head) { _l.copy(head).applyMatrix4(inv); near = _l.z > -9 && _l.z < DEPTH + 1 && Math.abs(_l.x) < HW + 8; }
      this.near = near;
      content.visible = near;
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
        s.turn.visible = near;
        if (!near) continue;
        s.turn.rotation.y = t * 0.4 + s.x;
        s.model.update(dt * 0.6, new THREE.Vector3(), _heading, 0);
        s.btn.position.y = BTN_Y - (lastOn.some(Boolean) && Math.abs(_l.x - s.x) < 0.2 ? 0.02 : 0);
      }
      return pressed;
    },
  };
}
