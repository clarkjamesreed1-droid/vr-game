// HUSH: a zipline in the factory hall, from the catwalk (by the MONSTER
// SELECT door) down across the hall. Grab the handle (trigger or grip) and
// hold on: you whizz down the cable; let go to drop (you keep your speed).
// The handle slides back up to the catwalk on its own.
import * as THREE from '../lib/three/three.module.js';
import { HALL } from './hall.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// group/O: the hub group and its world origin. top/bottom: hub-local cable ends.
export function buildZipline(group, O, { top, bottom, sound, pulse }) {
  const steel = new THREE.MeshLambertMaterial({ color: 0x3a3c3d });
  const yellow = new THREE.MeshLambertMaterial({ color: 0xd0a020 });
  const red = new THREE.MeshLambertMaterial({ color: 0xc02020, emissive: 0x200404 });
  const dir = bottom.clone().sub(top), len = dir.length();
  dir.divideScalar(len);
  // Cable and the two posts holding it.
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 6), steel);
  cable.position.copy(top).add(bottom).multiplyScalar(0.5);
  cable.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
  group.add(cable);
  for (const [p, h] of [[top, top.y], [bottom, bottom.y + 0.6]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, h, 8), yellow);
    post.position.set(p.x, h / 2 + (p === top ? 0 : 0), p.z);
    group.add(post);
  }
  // Handle: a trolley on the cable with a red T-bar hanging under it.
  const handle = new THREE.Group();
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), steel);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6), steel);
  rod.position.y = -0.22;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 10), red);
  bar.rotation.z = Math.PI / 2; bar.position.y = -0.4;
  handle.add(trolley, rod, bar);
  handle.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI / 2;
  group.add(handle);
  // Sign on the catwalk.
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#1a1406'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#d0a020'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 152);
  g.fillStyle = '#ffd040'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 64px sans-serif'; g.fillText('ZIPLINE', 256, 58);
  g.font = '30px sans-serif'; g.fillText('grab the red bar and hold on!', 256, 118);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.375), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(HALL.x1 - 0.05, top.y + 0.2, top.z - 1.0);   // on the hall's right wall, over the catwalk
  sign.rotation.y = -Math.PI / 2;
  group.add(sign);

  const HANG = 0.45;                    // bar is this far under the cable
  const MAX_SPEED = 9, BACK_SPEED = 2.2;
  let s = 0, speed = 0, rider = -1;     // s: metres from the top; rider: which hand holds it
  const offset = V(0, 0, 0), barLocal = V(0, 0, 0), barWorld = V(0, 0, 0);
  const slope = -dir.y;                 // sin of the cable's slope
  let wasDown = [false, false], whirr = 0;
  const place = () => { handle.position.copy(top).addScaledVector(dir, s); };
  place();

  return {
    get riding() { return rider >= 0; },
    get s() { return s; }, get speed() { return speed; },
    handleWorld() { return barWorld.copy(handle.position).add(V(0, -0.4, 0)).add(O); },
    // hands: [{pos, grab}|null] (world). rig: loco.rig. Returns
    //   { rig: Vector3 } while riding (where the rig must go this frame),
    //   { release: Vector3 } the frame you let go (your velocity), or null.
    update(dt, hands, rig) {
      barWorld.copy(handle.position).add(V(0, -0.4, 0)).add(O);
      let out = null;
      if (rider < 0) {
        for (let i = 0; i < 2; i++) {
          const h = hands[i];
          const down = !!h?.grab;
          if (h && down && !wasDown[i] && h.pos.distanceTo(barWorld) < 0.25) {
            rider = i;
            offset.copy(h.pos).sub(rig);     // keep this hand on the bar
            pulse?.(i, 0.6, 80);
          }
          wasDown[i] = down;
        }
        // Empty: roll back up to the catwalk.
        if (rider < 0 && s > 0) { s = Math.max(0, s - BACK_SPEED * dt); place(); }
        if (rider < 0) return null;
      }
      const h = hands[rider];
      if (!h || !h.grab) {
        const v = dir.clone().multiplyScalar(speed);
        wasDown[rider] = false;
        rider = -1;
        speed = 0;
        return { release: v };
      }
      speed = Math.min(MAX_SPEED, Math.max(speed, 1.5) + (9.8 * slope * 1.6 - 0.2) * dt); // a little push to get going
      s += speed * dt;
      if (s >= len - 0.3) {
        if (speed > 1) { pulse?.(rider, 1, 150); sound?.beep(160, 0.15, 0.2, 'square'); }
        s = len - 0.3; speed = 0;
      }
      place();
      if ((whirr -= dt) <= 0 && speed > 1) { whirr = 0.12; sound?.beep(700 + speed * 90, 0.07, 0.03, 'sawtooth'); pulse?.(rider, 0.15 + speed * 0.03, 40); }
      barWorld.copy(handle.position).add(V(0, -0.4, 0)).add(O);
      out = { rig: barWorld.clone().sub(offset) };
      return out;
    },
  };
}
