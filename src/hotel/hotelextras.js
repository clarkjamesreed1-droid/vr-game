// HUSH Hotel: the fun extras.
//   * A WATER SLIDE: a tower on the pool deck (climb it), a blue tube that
//     spirals round it and shoots you into the pool.
//   * A DIVING BOARD at the other end of the pool (it bounces you up).
//   * Secret spots: a CLOSET behind a painting (touch the painting to swing it
//     open), a LAUNDRY CHUTE in the guest hallway that drops you into the
//     basement laundry (the STAFF STAIRS door there takes you back up to the
//     restaurant), and a CRAWL SPACE under the restaurant's stage.
// Only builds things: hotel.js runs them.
import * as THREE from '../../lib/three/three.module.js';

export const BASE_Y = -8;           // the basement floor
export const SLIDE_SPEED = 7;       // m/s down the tube
export const BOARD_BOUNCE = 5.5;    // m/s up off the end of the diving board
export const STAGE_H = 1.15;        // the stage (room to crawl under it)

// The grid cells the extras stand on (blocked for the AI and the decoys).
export const EXTRA_CELLS = [[23, 18], [23, 19], [22, 18], [22, 19], [8, 18], [8, 19], [1, 10], [1, 11], [1, 12], [1, 13]];

// ctx: { group, colliders, place, box, boxAt, solid, M, cx, cz, CS, px0, px1, pz0, pz1, signTex }
export function buildExtras(ctx) {
  const { group, colliders, place, box, boxAt, solid, M, cx, cz, CS, px0, px1, pz0, pz1, signTex } = ctx;
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const zc = (pz0 + pz1) / 2;
  const label = (text, w, h, x, y, z, ry, opts) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(text, opts) }));
    m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m;
  };

  // ---- The water slide ---------------------------------------------------------------------------
  const tx = px1 + 5, TOP = 3.6;
  const yellow = L({ color: 0xffc93c }), blue = L({ color: 0x2f9ee8, side: THREE.DoubleSide });
  for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) boxAt(tx + dx, zc + dz, 0.16, 0.16, 0, TOP + 1.1, yellow);
  box(tx - 0.8, TOP - 0.15, zc - 0.8, tx + 0.8, TOP, zc + 0.8, M.white);                 // platform
  for (const [x0, z0, x1, z1] of [[-0.8, -0.8, 0.8, -0.74], [0.74, -0.8, 0.8, 0.8]]) {   // north + east (ladder south, tube west)
    box(tx + x0, TOP + 0.95, zc + z0, tx + x1, TOP + 1.05, zc + z1, yellow, false);         // rail (top bar)
    solid(tx + x0, TOP, zc + z0, tx + x1, TOP + 1.05, zc + z1);
  }
  // Ladder up the south side (the rungs are grabbable).
  for (let y = 0.35; y < TOP; y += 0.35) box(tx - 0.35, y - 0.03, zc + 0.85, tx + 0.35, y + 0.03, zc + 0.95, M.white);
  for (const s of [-0.38, 0.38]) boxAt(tx + s, zc + 0.9, 0.06, 0.08, 0, TOP + 1, M.white, false);
  label('WATER SLIDE', 1.6, 0.4, tx, TOP + 1.45, zc + 0.82, 0, { bg: '#2f9ee8', w: 512, h: 128 });
  // The tube: from the platform, one and a half turns round the tower, into the pool.
  const pts = [new THREE.Vector3(tx - 0.2, TOP + 0.35, zc), new THREE.Vector3(tx - 1.2, TOP + 0.25, zc - 0.2)];
  const R = 2.3, turns = 1.5, N = 16;
  for (let k = 0; k <= N; k++) {
    const f = k / N, a = Math.PI + 0.35 + f * turns * Math.PI * 2;       // starts on the pool side, going round
    pts.push(new THREE.Vector3(tx + Math.cos(a) * R, TOP - 0.2 - f * (TOP - 1.3), zc + Math.sin(a) * R));
  }
  pts.push(new THREE.Vector3(px1 - 0.6, 0.55, zc), new THREE.Vector3(px1 - 2.4, -0.05, zc));
  const slideCurve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(slideCurve, 120, 0.55, 14, false), blue);
  group.add(tube);
  for (let k = 3; k < pts.length - 2; k += 3) {
    const p = pts[k];
    if (Math.hypot(p.x - tx, p.z - zc) > 1.2) place(new THREE.CylinderGeometry(0.07, 0.07, p.y - 0.4, 6), yellow, p.x, (p.y - 0.4) / 2, p.z);
  }
  const slide = { curve: slideCurve, length: slideCurve.getLength(), entry: new THREE.Vector3(tx - 0.4, TOP + 0.6, zc), top: TOP, exit: pts[pts.length - 1].clone() };

  // ---- The diving board ----------------------------------------------------------------------------
  const bx0 = px0 - 1.6, bx1 = px0 + 2.6, BH = 1.0;
  boxAt(px0 - 1.0, zc, 1.2, 0.9, 0, BH - 0.05, M.white);                                  // the stand
  box(px0 - 1.75, 0, zc - 0.35, px0 - 1.6, 0.5, zc + 0.35, M.white);                       // step
  box(bx0, BH - 0.05, zc - 0.3, bx1, BH + 0.03, zc + 0.3, L({ color: 0x3fb7a0 }));          // the board
  label('DIVING BOARD', 1.2, 0.3, px0 - 1.0, 0.55, zc - 0.46, Math.PI, { bg: '#3fb7a0', w: 512, h: 128 });
  const board = { tip: new THREE.Vector3(bx1 - 0.5, BH, zc), x0: bx1 - 1.3, x1: bx1, z0: zc - 0.35, z1: zc + 0.35, y: BH };

  // ---- The closet behind a painting (between rooms 102 and 103) --------------------------------------
  // The wall cell (7, 2) is hollow; its doorway faces room 102 (west).
  const cX = cx(7), cZ = cz(2), half = CS / 2, WH = 4;
  box(cX - half + 0.3, 0, cZ - half, cX + half, WH, cZ - half + 0.25, M.wall);               // north
  box(cX - half + 0.3, 0, cZ + half - 0.25, cX + half, WH, cZ + half, M.wall);               // south
  box(cX + half - 0.25, 0, cZ - half, cX + half, WH, cZ + half, M.wall);                     // east (room 103)
  box(cX - half, 2.2, cZ - half, cX - half + 0.3, WH, cZ + half, M.wall);                    // above the doorway
  box(cX - half + 0.3, 2.9, cZ - half, cX + half, 3.0, cZ + half, M.wall, false);            // closet ceiling
  place(new THREE.SphereGeometry(0.08, 8, 6), M.glow, cX + 0.2, 2.8, cZ);
  boxAt(cX + 0.5, cZ, 0.3, 1.2, 1.6, 1.64, M.wood, false);                                   // a shelf with towels
  for (let k = 0; k < 3; k++) boxAt(cX + 0.5, cZ - 0.4 + k * 0.4, 0.28, 0.3, 1.64, 1.8, L({ color: [0xffffff, 0x9ad0f0, 0xf6c0c8][k] }), false);
  // The painting is the door: a hinged frame with a sunny beach picture.
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 320;
  const g = pc.getContext('2d');
  g.fillStyle = '#9ad6ff'; g.fillRect(0, 0, 256, 190); g.fillStyle = '#1f7fbf'; g.fillRect(0, 150, 256, 60);
  g.fillStyle = '#f0d9a0'; g.fillRect(0, 200, 256, 120); g.fillStyle = '#ffe26a'; g.beginPath(); g.arc(190, 60, 30, 0, 7); g.fill();
  g.fillStyle = '#2f9a3a'; for (let k = 0; k < 6; k++) { g.save(); g.translate(70, 120); g.rotate(-1.2 + k * 0.5); g.fillRect(0, -6, 60, 12); g.restore(); }
  g.fillStyle = '#8a6a42'; g.fillRect(64, 120, 10, 130);
  const pTex = new THREE.CanvasTexture(pc); pTex.colorSpace = THREE.SRGBColorSpace;
  const hinge = new THREE.Group(); hinge.position.set(cX - half + 0.02, 0, cZ - 0.7); group.add(hinge);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 1.4), M.trim); frame.position.set(0, 1.1, 0.7); hinge.add(frame);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshBasicMaterial({ map: pTex }));
  pic.position.set(-0.05, 1.3, 0.7); pic.rotation.y = -Math.PI / 2; hinge.add(pic);
  const doorBox = { min: new THREE.Vector3(cX - half - 0.04, 0, cZ - 0.7), max: new THREE.Vector3(cX - half + 0.06, 2.2, cZ + 0.7) };
  colliders.push(doorBox);
  const doorShut = { min: doorBox.min.clone(), max: doorBox.max.clone() };
  const painting = {
    center: new THREE.Vector3(cX - half - 0.05, 1.3, cZ), inside: new THREE.Vector3(cX + 0.2, 0, cZ),
    open: 0, target: 0,
    // Anyone's hand touching the picture (from either side).
    touched(p) { return Math.abs(p.x - (cX - half)) < 0.25 && Math.abs(p.z - cZ) < 0.75 && p.y > 0.3 && p.y < 2.2; },
    update(dt) {
      this.open += Math.sign(this.target - this.open) * Math.min(Math.abs(this.target - this.open), dt * 2.5);
      hinge.rotation.y = -this.open * 1.6;
      const shut = this.open < 0.3;
      doorBox.min.copy(doorShut.min); doorBox.max.copy(doorShut.max);
      if (!shut) { doorBox.min.y = doorBox.max.y = -500; }
    },
  };

  // ---- The laundry chute (guest hallway) and the basement laundry --------------------------------------
  const hx = cx(7), hz = cz(8) - half;   // on the hallway's south wall
  box(hx - 0.45, 0.35, hz - 0.06, hx + 0.45, 1.15, hz, L({ color: 0xb8bcc4 }), false);
  box(hx - 0.5, 0.3, hz - 0.08, hx + 0.5, 0.35, hz, M.trim, false);
  box(hx - 0.5, 1.15, hz - 0.08, hx + 0.5, 1.2, hz, M.trim, false);
  label('LAUNDRY', 0.8, 0.22, hx, 1.35, hz - 0.03, Math.PI, { bg: '#5a6070', w: 384, h: 100 });
  const chute = { pos: new THREE.Vector3(hx, 0.75, hz - 0.1) };
  // The basement: under the guest rooms.
  const bX0 = cx(1) - half, bX1 = cx(6) + half, bZ0 = cz(1) - half, bZ1 = cz(5) + half, B = BASE_Y, BH2 = 3.2;
  const conc = L({ color: 0xcfd3d8 }), tileB = L({ color: 0xe8eef2 });
  box(bX0, B - 0.2, bZ0, bX1, B, bZ1, tileB);
  box(bX0, B + BH2, bZ0, bX1, B + BH2 + 0.2, bZ1, conc);
  box(bX0 - 0.2, B, bZ0, bX0, B + BH2, bZ1, conc); box(bX1, B, bZ0, bX1 + 0.2, B + BH2, bZ1, conc);
  box(bX0, B, bZ0 - 0.2, bX1, B + BH2, bZ0, conc); box(bX0, B, bZ1, bX1, B + BH2, bZ1 + 0.2, conc);
  const lamp = new THREE.PointLight(0xfff2d8, 3, 16); lamp.position.set((bX0 + bX1) / 2, B + BH2 - 0.4, (bZ0 + bZ1) / 2); group.add(lamp);
  for (const x of [bX0 + 3, bX1 - 3]) place(new THREE.SphereGeometry(0.12, 10, 8), M.glow, x, B + BH2 - 0.15, (bZ0 + bZ1) / 2);
  // Washing machines along the north wall (their drums turn).
  const drums = [];
  for (let k = 0; k < 4; k++) {
    const x = bX0 + 1.2 + k * 1.1;
    boxAt(x, bZ0 + 0.45, 0.9, 0.8, B, B + 0.95, M.white);
    const drum = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), new THREE.MeshPhongMaterial({ color: 0x5a8ab0, shininess: 80 }));
    drum.position.set(x, B + 0.5, bZ0 + 0.86); group.add(drum); drums.push(drum);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 18), L({ color: 0x888888 })); ring.position.copy(drum.position); group.add(ring);
  }
  // Big dryers, towel shelves, laundry carts, a towel pile under the chute.
  for (let k = 0; k < 2; k++) boxAt(bX1 - 0.6, bZ0 + 1.2 + k * 1.3, 1.0, 1.2, B, B + 1.8, L({ color: 0xd8dde2 }));
  for (let s = 0; s < 3; s++) {
    boxAt(bX0 + 0.35, (bZ0 + bZ1) / 2 + 1, 0.6, 2.4, B + 0.5 + s * 0.6, B + 0.55 + s * 0.6, M.wood, false);
    for (let k = 0; k < 4; k++) boxAt(bX0 + 0.35, (bZ0 + bZ1) / 2 + 0.1 + k * 0.6, 0.5, 0.45, B + 0.55 + s * 0.6, B + 0.8 + s * 0.6, L({ color: [0xffffff, 0xf7c4c4, 0xa8d8f0, 0xf4e08a][(k + s) % 4] }), false);
  }
  solid(bX0, B, (bZ0 + bZ1) / 2 - 0.2, bX0 + 0.65, B + 2.2, (bZ0 + bZ1) / 2 + 2.2);
  for (const [x, z] of [[bX0 + 4, bZ1 - 1.5], [bX0 + 6.5, bZ1 - 2.5]]) {
    boxAt(x, z, 0.9, 0.6, B + 0.1, B + 0.85, L({ color: 0x8a96a8 }));
    boxAt(x, z, 0.85, 0.55, B + 0.85, B + 1.05, M.sheet, false);
  }
  const land = new THREE.Vector3(bX1 - 2.6, B, bZ1 - 1.4);
  for (let k = 0; k < 9; k++) place(new THREE.SphereGeometry(0.45, 10, 8), L({ color: [0xffffff, 0xf7c4c4, 0xa8d8f0][k % 3] }), land.x + Math.cos(k * 2.3) * 0.6, B + 0.2 + (k % 3) * 0.12, land.z + Math.sin(k * 2.3) * 0.6);
  place(new THREE.CylinderGeometry(0.5, 0.5, 0.6, 12, 1, true), L({ color: 0xb8bcc4, side: THREE.DoubleSide }), land.x, B + BH2 - 0.1, land.z);
  // The staff stairs (a glowing door): back up to the restaurant.
  const stairs = new THREE.Vector3(bX0 + 0.05, B, bZ1 - 1.0);
  const sd = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), new THREE.MeshBasicMaterial({ color: 0x40c060, transparent: true, opacity: 0.85 }));
  sd.position.set(stairs.x + 0.01, B + 1.1, stairs.z); sd.rotation.y = Math.PI / 2; group.add(sd);
  label('STAFF STAIRS', 1.1, 0.3, stairs.x + 0.02, B + 2.45, stairs.z, Math.PI / 2, { bg: '#206030', w: 512, h: 128 });
  label('LAUNDRY', 1.6, 0.4, (bX0 + bX1) / 2, B + 2.6, bZ1 - 0.02, Math.PI, { bg: '#5a6070', w: 512, h: 128 });
  const basement = {
    land, stairs,
    upTo: new THREE.Vector3(cx(3.5), 0, cz(14)),     // the restaurant, by the glass wall
    contains(p) { return p.y < -3 && p.x > bX0 && p.x < bX1 && p.z > bZ0 && p.z < bZ1; },
    atStairs(head) { return head.y < -3 && Math.abs(head.z - stairs.z) < 0.6 && head.x < stairs.x + 0.6; },
  };

  // ---- The restaurant stage (crawl underneath) ---------------------------------------------------------
  const sx0 = cx(1) - half + 0.05, sx1 = cx(1) + half, sz0 = cz(10) - half, sz1 = cz(13) + half;
  box(sx0, STAGE_H - 0.1, sz0, sx1, STAGE_H, sz1, M.darkWood);                                // stage top
  box(sx0, 0, sz0, sx1, STAGE_H - 0.1, sz0 + 0.1, M.darkWood);                                // closed ends
  box(sx0, 0, sz1 - 0.1, sx1, STAGE_H - 0.1, sz1, M.darkWood);
  const curtain = L({ color: 0xb8202a });
  const gap0 = (sz0 + sz1) / 2 - 0.55, gap1 = (sz0 + sz1) / 2 + 0.55;                     // a slit in the curtain
  box(sx1 - 0.05, 0, sz0, sx1, STAGE_H - 0.1, gap0, curtain);
  box(sx1 - 0.05, 0, gap1, sx1, STAGE_H - 0.1, sz1, curtain);
  for (const z of [gap0 + 0.25, gap1 - 0.25]) place(new THREE.BoxGeometry(0.03, STAGE_H - 0.2, 0.5), curtain, sx1 - 0.02, (STAGE_H - 0.1) / 2, z);  // flaps (you can push through)
  box(sx1, 0, sz1 - 1.0, sx1 + 0.5, STAGE_H * 0.5, sz1 - 0.1, M.darkWood);                 // a step up
  // On top: a microphone and a sign.
  place(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), L({ color: 0x222222 }), cx(1), STAGE_H + 0.7, (sz0 + sz1) / 2);
  place(new THREE.SphereGeometry(0.05, 8, 6), L({ color: 0x333333 }), cx(1), STAGE_H + 1.42, (sz0 + sz1) / 2);
  label('LIVE MUSIC TONIGHT', 1.8, 0.45, sx0 + 0.06, STAGE_H + 1.9, (sz0 + sz1) / 2, Math.PI / 2, { bg: '#b8202a', w: 512, h: 128 });

  let t0 = 0;
  return {
    slide, board, painting, chute, basement,
    tick(dt) { t0 += dt; for (const [k, d] of drums.entries()) d.rotation.z = t0 * (3 + k); },
  };
}
