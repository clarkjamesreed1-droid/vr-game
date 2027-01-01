// HUSH: the ITEM SHOP, a room off the front wall of the factory hall.
// Every accessory stands on a little mannequin on a shelf, with a price tag
// and a button. Touch a mannequin to TRY the item on (see it in the magic
// mirror), press its button to BUY it (or, once it's yours, to put it on /
// take it off).
//
// Built in its own frame like the monster room: doorway at z = 0, the room
// goes towards +z, the magic mirror is in the back wall.
import * as THREE from '../lib/three/three.module.js';
import { ITEMS, coins, isOwned, wearing, dressModel, dailyShop, priceOf } from './accessories.js';

const HW = 5.6, D = 12.5, H = 3.4, T = 0.2, DOOR = 1.8, DOOR_H = 3.0;
const SHELF_Y = 1.0, SHELF_D = 0.45;
const MIRROR_W = 1.7, MIRROR_Y0 = 0.1, MIRROR_Y1 = 2.75;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { m, c, tex };
}

export function buildShop(parent, parentOrigin, colliders, { at, rotY, open = false }, { makeModel }) {
  const c0 = colliders.length;
  const group = new THREE.Group();
  group.position.copy(at);
  group.rotation.y = rotY;
  parent.add(group);
  group.updateMatrix();
  const toWorld = new THREE.Matrix4().makeTranslation(parentOrigin.x, parentOrigin.y, parentOrigin.z).multiply(group.matrix);
  const solid = (x0, y0, z0, x1, y1, z1) => {
    const a = V(x0, y0, z0).applyMatrix4(toWorld), b = V(x1, y1, z1).applyMatrix4(toWorld);
    colliders.push({ min: a.clone().min(b), max: a.clone().max(b) });
  };
  const box = (x0, y0, z0, x1, y1, z1, mat, isSolid = true) => {
    if (isSolid) solid(x0, y0, z0, x1, y1, z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
    return m;
  };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const wall = L(0x3a2c4a), floor = L(0x2a2228), trim = L(0xd0a030), wood = L(0x6a4a2a), dark = L(0x0c0a10);

  // ---- Shell (back wall has a hole for the mirror) ----------------------------
  box(-HW, -1, 0, HW, 0, D, floor);
  box(-HW, H, 0, HW, H + 0.2, D, wall);
  box(-HW - T, 0, D, -MIRROR_W, H, D + T, wall);
  box(MIRROR_W, 0, D, HW + T, H, D + T, wall);
  box(-MIRROR_W, 0, D, MIRROR_W, MIRROR_Y0, D + T, wall);
  box(-MIRROR_W, MIRROR_Y1, D, MIRROR_W, H, D + T, wall);
  box(-HW - T, 0, 0, -HW, H, D, wall);
  box(HW, 0, 0, HW + T, H, D, wall);
  box(-HW - T, 0, 0, -DOOR, H, 0.2, wall);
  box(DOOR, 0, 0, HW + T, H, 0.2, wall);
  box(-DOOR, DOOR_H, 0, DOOR, H, 0.2, wall);
  let SHELL = group.children.length;   // walls/floor/ceiling so far; the rest is 'content'
  // Build 163: an OPEN shop (no ceiling, side or front walls: it stands right in the lobby). The back
  // wall with the magic mirror stays; the dark 'reflection' room behind it is made solid.
  if (open) {
    for (const i of [10, 9, 8, 7, 6, 1]) { group.remove(group.children[i]); colliders.splice(c0 + i, 1); }
    SHELL -= 6;
    solid(-HW - 0.1, 0, D, HW + 0.1, H + 0.2, 2 * D + 0.1);
  }
  // Gold frame around the mirror; invisible glass you can't walk through.
  box(-MIRROR_W - 0.12, MIRROR_Y0 - 0.1, D - 0.06, -MIRROR_W, MIRROR_Y1 + 0.12, D, trim, false);
  box(MIRROR_W, MIRROR_Y0 - 0.1, D - 0.06, MIRROR_W + 0.12, MIRROR_Y1 + 0.12, D, trim, false);
  box(-MIRROR_W - 0.12, MIRROR_Y1, D - 0.06, MIRROR_W + 0.12, MIRROR_Y1 + 0.12, D, trim, false);
  box(-MIRROR_W - 0.12, MIRROR_Y0 - 0.1, D - 0.06, MIRROR_W + 0.12, MIRROR_Y0, D, trim, false);
  solid(-MIRROR_W, MIRROR_Y0, D - 0.05, MIRROR_W, MIRROR_Y1, D + 0.05);
  // The "reflection" room behind the glass: dark, with a copy of the floor.
  box(-HW, -1, D + T, HW, 0, 2 * D, floor, false);
  box(-HW, H, D + T, HW, H + 0.2, 2 * D, dark, false);
  box(-HW, 0, 2 * D, HW, H, 2 * D + 0.1, dark, false);
  box(-HW - 0.1, 0, D, -HW, H, 2 * D, dark, false);
  box(HW, 0, D, HW + 0.1, H, 2 * D, dark, false);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2 * MIRROR_W, MIRROR_Y1 - MIRROR_Y0), new THREE.MeshBasicMaterial({ color: 0xa0b8e0, transparent: true, opacity: 0.1, depthWrite: false }));
  glass.position.set(0, (MIRROR_Y0 + MIRROR_Y1) / 2, D - 0.01); glass.rotation.y = Math.PI;
  group.add(glass);
  const behind = new THREE.PointLight(0xfff0e0, 6, 8, 1.2);
  behind.position.set(0, 2.6, D + 2);
  group.add(behind);
  for (const z of [3, 9]) {
    const l = new THREE.PointLight(0xffe8c0, 10, 13, 1.2);
    l.position.set(0, H - 0.3, z);
    group.add(l);
    box(-0.8, H - 0.06, z - 0.1, 0.8, H, z + 0.1, new THREE.MeshBasicMaterial({ color: 0xfff4d0 }), false);
  }

  // Signs: over the door outside, and over the mirror inside (with coins).
  const out = canvasPlane(2.2, 0.45, 512);
  out.m.position.set(0, DOOR_H + 0.3, -0.01); out.m.rotation.y = Math.PI;
  group.add(out.m);
  {
    const g = out.c.getContext('2d');
    g.fillStyle = '#1a1028'; g.fillRect(0, 0, out.c.width, out.c.height);
    g.strokeStyle = '#d0a030'; g.lineWidth = 8; g.strokeRect(4, 4, out.c.width - 8, out.c.height - 8);
    g.fillStyle = '#ffd040'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ITEM SHOP', out.c.width / 2, out.c.height / 2);
    out.tex.needsUpdate = true;
  }
  const head = canvasPlane(3.4, 0.55, 1024);
  head.m.position.set(0, 3.05, D - 0.02); head.m.rotation.y = Math.PI;
  group.add(head.m);

  // ---- Shelves -------------------------------------------------------------------
  // Hats along one side wall; face stuff and then the costumes along the
  // other; back stuff on the back wall either side of the mirror.
  const spots = [];
  const today = dailyShop();   // build 135: the stock changes every day; what you own always stays
  const of = (slot) => ITEMS.filter((i) => i.slot === slot && (today.ids.has(i.id) || isOwned(i.id)));
  const hats = of('hat'), left = [...of('face'), ...of('suit')], backs = of('back');
  const step = (n) => Math.min(0.95, (D - 1.6) / Math.max(1, n - 1)); // spread along the wall
  hats.forEach((it, k) => spots.push({ it, p: V(HW, 0, 1.2 + k * step(hats.length)), n: V(-1, 0, 0) }));
  left.forEach((it, k) => spots.push({ it, p: V(-HW, 0, 1.2 + k * step(left.length)), n: V(1, 0, 0) }));
  const perSide = Math.ceil(backs.length / 2);
  backs.forEach((it, k) => spots.push({ it, p: V(k < perSide ? 2.35 + k * 0.85 : -2.35 - (k - perSide) * 0.85, 0, D), n: V(0, 0, -1) }));
  const skinMat = L(0xb8b0a8), poleMat = L(0x404040);
  const displays = spots.map(({ it, p, n }) => {
    const side = V(-n.z, 0, n.x);                 // along the wall
    const c = p.clone().addScaledVector(n, SHELF_D / 2); // middle of the shelf
    const half = (v, a, b) => [Math.min(v - a, v + a), Math.max(v - a, v + a)];
    const [x0, x1] = n.x ? half(c.x, SHELF_D / 2) : half(c.x, 0.4);
    const [z0, z1] = n.x ? half(c.z, 0.4) : half(c.z, SHELF_D / 2);
    box(x0, SHELF_Y - 0.06, z0, x1, SHELF_Y, z1, wood);
    // Mannequin: a pole, a small torso and a head, facing the room.
    const man = new THREE.Group();
    man.position.copy(c).addScaledVector(n, -0.05).setY(SHELF_Y);
    man.rotation.y = Math.atan2(n.x, n.z);
    group.add(man);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 6), poleMat); pole.position.y = 0.06;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 12), poleMat); base.position.y = 0.015;
    const body = new THREE.Group(); body.position.y = 0.1;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.3, 12), skinMat); torso.scale.z = 0.7; torso.position.y = 0.17;
    const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.08, 8), skinMat); neckM.position.y = 0.35;
    body.add(torso, neckM);
    const headG = new THREE.Group(); headG.position.y = 0.53;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), skinMat);
    headG.add(skull);
    man.add(pole, base, body, headG);
    const model = { slots: { head: headG, hc: V(0, 0, 0), hr: 0.09, body, neck: V(0, 0.34, 0), sw: 0.15 } };
    dressModel(model, { [it.slot]: it.id });
    // Price tag on the shelf front; button on the shelf top beside the mannequin.
    const tag = canvasPlane(0.62, 0.3, 512);
    tag.m.position.copy(p).addScaledVector(n, SHELF_D + 0.005).setY(SHELF_Y - 0.2);
    tag.m.rotation.y = Math.atan2(n.x, n.z);
    group.add(tag.m);
    const btnMat = L(0xc02020, { emissive: 0x300808 });
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.05, 16), btnMat);
    btn.position.copy(p).addScaledVector(n, SHELF_D - 0.12).addScaledVector(side, 0.28).setY(SHELF_Y + 0.025);
    group.add(btn);
    return { it, man, headG, tag, btn, btnMat, state: '', base: man.rotation.y, down: false, touchAt: man.position.clone().setY(SHELF_Y + 0.48) };
  });

  function drawTag(d, w) {
    const price = priceOf(d.it.id, today), deal = today.deal?.id === d.it.id;
    const own = isOwned(d.it.id), on = w[d.it.slot] === d.it.id, rich = coins() >= price;
    const key = `${own}|${on}|${rich}`;
    if (key === d.state) return;
    d.state = key;
    const g = d.tag.c.getContext('2d'), W = d.tag.c.width, Hh = d.tag.c.height;
    g.fillStyle = on ? '#0a2a10' : '#140c1c'; g.fillRect(0, 0, W, Hh);
    g.strokeStyle = on ? '#40ff60' : own ? '#80a0ff' : '#d0a030'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, Hh - 8);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff0d0'; let f = 52; do { g.font = `bold ${f}px sans-serif`; f -= 2; } while (g.measureText(d.it.name).width > W - 30);
    g.fillText(d.it.name, W / 2, 56);
    if (on) { g.fillStyle = '#60ff80'; g.font = 'bold 40px sans-serif'; g.fillText('WEARING', W / 2, 125); g.font = '26px sans-serif'; g.fillStyle = '#c0e0c0'; g.fillText('button: take it off', W / 2, 185); }
    else if (own) { g.fillStyle = '#a0c0ff'; g.font = 'bold 40px sans-serif'; g.fillText('YOURS', W / 2, 125); g.font = '26px sans-serif'; g.fillStyle = '#c0d0f0'; g.fillText('button: put it on', W / 2, 185); }
    else {
      g.fillStyle = rich ? '#ffd040' : '#ff6050'; g.font = 'bold 44px sans-serif'; g.fillText(deal ? `DEAL! ${price} COINS` : `${price} COINS`, W / 2, 125);
      if (deal) { g.fillStyle = '#ff60c0'; g.font = 'bold 24px sans-serif'; g.fillText(`TODAY ONLY · was ${d.it.price}`, W / 2, 158); }
      g.font = '26px sans-serif'; g.fillStyle = '#e0d0c0'; g.fillText(rich ? 'button: BUY  ·  touch: try on' : 'not enough coins  ·  touch: try on', W / 2, 185);
    }
    d.tag.tex.needsUpdate = true;
    d.btnMat.color.setHex(on ? 0x20c040 : own ? 0x3060e0 : rich ? 0xc02020 : 0x505050);
    d.btnMat.emissive.setHex(on ? 0x0a4010 : own ? 0x081840 : rich ? 0x300808 : 0x000000);
  }
  let headKey = '';
  function drawHeader() {
    const k = String(coins());
    if (k === headKey) return;
    headKey = k;
    const g = head.c.getContext('2d'), W = head.c.width, Hh = head.c.height;
    g.fillStyle = '#140c1c'; g.fillRect(0, 0, W, Hh);
    g.strokeStyle = '#d0a030'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, Hh - 8);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffd040'; g.font = 'bold 60px sans-serif'; g.fillText(`ITEM SHOP  ·  YOUR COINS: ${coins()}`, W / 2, Hh / 2 - 22);
    const dn = today.deal && ITEMS.find((i) => i.id === today.deal.id)?.name;
    g.fillStyle = '#d0c0e0'; g.font = '30px sans-serif'; g.fillText(`NEW STOCK EVERY DAY${dn ? `  ·  TODAY'S DEAL: ${dn} ${today.deal.price} coins` : ''}`, W / 2, Hh / 2 + 42);
    head.tex.needsUpdate = true;
  }

  // ---- Magic mirror: your reflection, wearing what you wear (or try on) ----------
  let mirror = null, mirrorColor = -1, tryOn = null;
  const inv = new THREE.Matrix4();
  const _l = V(0, 0, 0), _h = V(0, 0, 0), _fwd = V(0, 0, 0), _root = V(0, 0, 0);
  const lastOn = [false, false], lastTouch = [null, null];
  const MONKEY_HEAD = V(0, 1.1, 0.06);
  const toLocal = (w, out) => out.copy(w).applyMatrix4(inv);
  const reflect = (v) => v.set(v.x, v.y, 2 * D - v.z);

  // Everything but the shell goes in one group that is hidden when you're far
  // from the shop (you can only see in through the door anyway; build 58).
  const content = new THREE.Group();
  for (const c of group.children.slice(SHELL)) content.add(c);
  group.add(content);
  return {
    group, content,
    refresh() {
      drawHeader();
      const w = wearing();
      for (const d of displays) drawTag(d, w);
    },
    // Is a world point inside the shop?
    contains(p) { toLocal(p, _l); return _l.x > -HW && _l.x < HW && _l.z > 0 && _l.z < D && _l.y > -1 && _l.y < H; },
    get tryOn() { return tryOn; },
    // me: { head (world), hands [world|null], yaw, color, size }.
    // Returns { type: 'try'|'press', item, hand } or null.
    update(dt, me, t) {
      inv.copy(toWorld).invert();
      let ev = null;
      const inside = this.contains(me.head);
      // Mannequins are only drawn when you are in the shop or near its door (build 58).
      toLocal(me.head, _l);
      const near = inside || (_l.z > -22 && _l.z < D + 4 && Math.abs(_l.x) < HW + 18);   // (build 163: the shop is open: seen from further)
      this.near = near;
      content.visible = near;
      for (const d of displays) { d.down = false; d.man.visible = near; }
      for (let i = 0; i < 2; i++) {
        const h = me.hands[i];
        let on = null, touch = null;
        if (h && inside) {
          toLocal(h, _l);
          for (const d of displays) {
            if (Math.hypot(_l.x - d.btn.position.x, _l.z - d.btn.position.z) < 0.09 && _l.y > SHELF_Y - 0.03 && _l.y < SHELF_Y + 0.12) { on = d; d.down = true; }
            if (_l.distanceTo(d.touchAt) < 0.22) touch = d;
          }
        }
        if (on && !lastOn[i]) ev = { type: 'press', item: on.it, hand: i };
        else if (touch && touch !== lastTouch[i] && !on) ev = { type: 'try', item: touch.it, hand: i };
        lastOn[i] = !!on; lastTouch[i] = touch;
      }
      if (ev?.type === 'try') tryOn = ev.item;
      if (!inside) tryOn = null;
      for (const d of displays) {
        d.man.rotation.y = d.base + Math.sin(t * 0.7 + d.man.position.z + d.man.position.x) * 0.6;
        d.btn.position.y = SHELF_Y + 0.025 - (d.down ? 0.015 : 0);
      }
      // Reflection.
      if (inside) {
        if (!mirror || mirrorColor !== me.color) {
          if (mirror) group.remove(mirror.root);
          mirror = makeModel(me.color, me.size);
          mirror.addTo(group);
          mirrorColor = me.color;
        }
        const w = wearing();
        if (tryOn) w[tryOn.slot] = tryOn.id;
        w.creator = !!me.creator && !(tryOn && tryOn.slot === 'hat');   // the developer's CREATOR cone
        dressModel(mirror, w);
        mirror.root.visible = true;
        reflect(toLocal(me.head, _h));
        _fwd.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)).transformDirection(inv).setY(0);
        _fwd.z = -_fwd.z; _fwd.normalize();
        const off = MONKEY_HEAD.clone().multiplyScalar(me.size);
        _root.copy(_h).addScaledVector(_fwd, -off.z); _root.y -= off.y;
        mirror.update(dt, _root, _fwd, 0, 'walk');
        // Mirror image: your right hand shows up on the reflection's left side.
        const hands = [me.hands[1], me.hands[0]].map((h) => (h ? reflect(toLocal(h, V(0, 0, 0))).applyMatrix4(toWorld) : null));
        group.updateMatrixWorld(true);
        mirror.reach(hands);
      } else if (mirror) mirror.root.visible = false;
      return ev;
    },
  };
}
