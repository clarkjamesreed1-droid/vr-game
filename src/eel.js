// HUSH: THE EEL (build 125), the monster of the Flooded Caves.
// A huge black eel, about 7 m long, that swims through the flooded tunnels in
// 3D. It sees movement: thrash about (swim fast) near it and it comes for you.
// It hears your pickaxe from far away, and feels you when you're close. It
// won't go near the light under the water hole. Caught: it drags you off, you
// drop half your ore and wake up in the camp.
import * as THREE from '../lib/three/three.module.js';
import { N4 } from './salvage.js';
import { lifelike } from './lifelike.js';
import { mergeGeometries } from '../lib/three/BufferGeometryUtils.js';

export const EEL = { wander: 1.5, search: 2.3, hunt: 3.0, feel: 6, see: 16, hearHit: 22, catch: 1.05, lose: 26, safe: 9 };
const SEGS = 22, SEG_LEN = 0.32;

export function makeEel() {
  const root = new THREE.Group();
  const skinC = (() => {   // dark slimy skin: blotches and a paler belly line
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#1a2018'; g.fillRect(0, 0, 256, 128);
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '40,52,30' : '8,10,8'},${0.3 + Math.random() * 0.4})`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 128, 2 + Math.random() * 9, 1 + Math.random() * 4, Math.random() * 3, 0, 7); g.fill(); }
    const gr = g.createLinearGradient(0, 80, 0, 128); gr.addColorStop(0, 'rgba(90,96,70,0)'); gr.addColorStop(1, 'rgba(120,124,90,0.7)'); g.fillStyle = gr; g.fillRect(0, 80, 256, 48);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const skin = new THREE.MeshPhongMaterial({ map: skinC, color: 0xe0e8c8, specular: 0x6a8a7a, shininess: 70 });
  const finMat = new THREE.MeshPhongMaterial({ color: 0x3a4a34, specular: 0x406050, shininess: 40, side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x40f0d0 });
  const tooth = new THREE.MeshLambertMaterial({ color: 0xe8e4d0 });
  const gum = new THREE.MeshLambertMaterial({ color: 0x5a1418 });
  // The body: a chain of segments, thickest a third of the way back.
  const segs = [];
  const segGeo = new THREE.SphereGeometry(1, 14, 10);
  const spotGeo = new THREE.SphereGeometry(0.022, 6, 4);
  const finGeo = (() => { const g = new THREE.PlaneGeometry(SEG_LEN * 1.15, 1, 1, 1); g.translate(0, 0.5, 0); g.rotateY(Math.PI / 2); return g; })();
  for (let k = 0; k < SEGS; k++) {
    const t = k / (SEGS - 1), r = 0.08 + 0.24 * Math.sin(Math.min(1, t * 1.6 + 0.15) * Math.PI) * (1 - t * 0.55) + (k < 2 ? 0.04 : 0);
    const g = new THREE.Group();
    const m = new THREE.Mesh(segGeo, skin); m.scale.set(r, r * 1.08, Math.max(SEG_LEN * 1.25, r * 1.7)); g.add(m);   // (they overlap: one smooth body)
    if (k > 1) {   // a ribbon fin along the back and under the tail
      const f = new THREE.Mesh(finGeo, finMat); f.scale.set(1, 0.05 + t * 0.13, 1); f.position.y = r * 0.85; g.add(f);
      if (t > 0.45) { const f2 = f.clone(); f2.rotation.z = Math.PI; f2.position.y = -r * 0.85; g.add(f2); }
    }
    if (k > 2 && k % 2 === 0 && t < 0.9) for (const s of [-1, 1]) {   // glowing spots down its sides: you see it coming (sometimes)
      const sp = new THREE.Mesh(spotGeo, glowMat); sp.position.set(s * r * 0.93, r * 0.15, 0); g.add(sp);
    }
    root.add(g); segs.push({ g, r, pos: new THREE.Vector3() });
  }
  // The head: long, flat skull, milky eyes, a jaw full of needles.
  const head = new THREE.Group(); segs[0].g.add(head);
  const skull = new THREE.Mesh(segGeo, skin); skull.scale.set(0.26, 0.2, 0.5); skull.position.set(0, 0.03, 0.28); head.add(skull);
  const snout = new THREE.Mesh(segGeo, skin); snout.scale.set(0.17, 0.12, 0.3); snout.position.set(0, 0.0, 0.68); head.add(snout);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshPhongMaterial({ color: 0xd8e0d0, emissive: 0x303a30, shininess: 120 }));
    eye.position.set(s * 0.17, 0.1, 0.5); head.add(eye);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8, 0, Math.PI * 2, 0, 1.1), skin); lid.position.copy(eye.position); lid.rotation.x = -0.5; head.add(lid);
    const gill = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.03), gum); gill.position.set(s * 0.25, 0, 0.0); head.add(gill);
  }
  const upperTeeth = new THREE.Group(); head.add(upperTeeth);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.06, 0.15); head.add(jaw);
  const jawM = new THREE.Mesh(segGeo, skin); jawM.scale.set(0.2, 0.07, 0.58); jawM.position.set(0, -0.04, 0.42); jaw.add(jawM);
  const mouth = new THREE.Mesh(segGeo, gum); mouth.scale.set(0.17, 0.05, 0.5); mouth.position.set(0, 0.0, 0.42); jaw.add(mouth);
  const toothG = new THREE.ConeGeometry(0.012, 0.09, 4);
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) {
    const z = 0.32 + k * 0.06, x = s * (0.15 - k * 0.011);
    const up = new THREE.Mesh(toothG, tooth); up.position.set(x, -0.06, z); up.rotation.x = Math.PI; upperTeeth.add(up);
    const lo = new THREE.Mesh(toothG, tooth); lo.position.set(x * 0.95, 0.03, z + 0.03 - 0.15); jaw.add(lo);
  }
  const fang = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.16, 5), tooth); fang.position.set(0, -0.08, 0.84); fang.rotation.x = Math.PI + 0.3; head.add(fang);
  const pec = []; for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.14, 8, -0.8, 1.6), finMat); f.position.set(s * 0.26, -0.04, -0.05); f.rotation.y = s * 1.2; segs[1].g.add(f); pec.push(f); }
  // For the Quest: draw the whole eel in about a dozen calls. The head's and
  // jaw's pieces are merged by material; the body's pieces become one
  // instanced mesh per kind (body, fins, spots), moved every frame by sync().
  mergeByMat(upperTeeth); mergeByMat(jaw); mergeByMat(head);
  const slots = new Map();
  segs.forEach((sg, k) => {
    for (const m of [...sg.g.children]) {
      if (!m.isMesh || pec.includes(m)) continue;
      m.updateMatrix();
      const key = m.geometry.uuid + m.material.uuid;
      if (!slots.has(key)) slots.set(key, { geo: m.geometry, mat: m.material, list: [] });
      slots.get(key).list.push({ k, local: m.matrix.clone() });
      sg.g.remove(m);
    }
  });
  const parts = [...slots.values()].map((sl) => { const im = new THREE.InstancedMesh(sl.geo, sl.mat, sl.list.length); root.add(im); return { im, list: sl.list }; });
  const tmp = new THREE.Matrix4();
  const sync = () => {
    for (const sg of segs) sg.g.updateMatrix();
    for (const P of parts) { P.list.forEach((e, i) => { tmp.multiplyMatrices(segs[e.k].g.matrix, e.local); P.im.setMatrixAt(i, tmp); }); P.im.instanceMatrix.needsUpdate = true; }
  };
  lifelike(root);
  root.traverse((o) => { o.frustumCulled = false; });
  return { root, segs, head, jaw, pec, sync };
}
// Bake a group's meshes into one mesh per material.
function mergeByMat(group) {
  const byMat = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh) continue;
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push(g.index ? g.toNonIndexed() : g);
    group.remove(m);
  }
  for (const [mat, list] of byMat) group.add(new THREE.Mesh(mergeGeometries(list), mat));
}

// It swims through the open cells of the cave grid, at any height.
export class Eel {
  constructor(F, model, ceilAt, entry) {
    this.F = F; this.m = model; this.ceilAt = ceilAt; this.entry = entry;   // entry: world x/z of the water hole's light (it stays away)
    this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1);
    this.mode = 'wander'; this.target = null; this.path = []; this.repath = 0; this.stun = 0; this.t = 0; this.y = 2; this.wantY = 2; this.hum = 1;
    const N = F.open.length; this.prev = new Int32Array(N); this.queue = new Int32Array(N);
  }
  ok(i, j) {
    const F = this.F, W = F.fw, H = F.open.length / W;
    if (i < 0 || j < 0 || i >= W || j >= H) return false;
    if (!F.open[F.id(i, j)]) return false;
    return Math.hypot(F.ox + i + 0.5 - this.entry.x, F.oz + j + 0.5 - this.entry.z) > EEL.safe;
  }
  cell(p) { return [Math.floor(p.x - this.F.ox), Math.floor(p.z - this.F.oz)]; }
  ceilHere(p) { const [i, j] = this.cell(p); return this.ceilAt(i, j); }
  spawnFar(from) {
    const F = this.F, W = F.fw, H = F.open.length / W;
    for (let t = 0; t < 600; t++) {
      const i = Math.floor(Math.random() * W), j = Math.floor(Math.random() * H);
      if (!this.ok(i, j) || F.sd[F.id(i, j)] < 2) continue;
      const x = F.ox + i + 0.5, z = F.oz + j + 0.5;
      if (from && Math.hypot(x - from.x, z - from.z) < 50) continue;
      this.y = 2; this.pos.set(x, this.y, z); this.path = []; this.mode = 'wander'; this.target = null;
      for (const s of this.m.segs) s.pos.copy(this.pos).z -= 0.01 * this.m.segs.indexOf(s);
      return;
    }
  }
  findPath(to, cap = 30000) {
    const F = this.F, W = F.fw;
    const [si, sj] = this.cell(this.pos), [ti, tj] = this.cell(to);
    if (!this.ok(ti, tj) || !this.ok(si, sj)) return [];
    const prev = this.prev, q = this.queue; prev.fill(-1);
    const s = F.id(si, sj), goal = F.id(ti, tj);
    let h = 0, n = 0; q[n++] = s; prev[s] = s;
    while (h < n && n < cap) {
      const c = q[h++]; if (c === goal) break;
      const i = c % W, j = (c - i) / W;
      for (const [di, dj] of N4) { const i2 = i + di, j2 = j + dj; if (!this.ok(i2, j2)) continue; const k = F.id(i2, j2); if (prev[k] < 0) { prev[k] = c; q[n++] = k; } }
    }
    if (prev[goal] < 0) return [];
    const out = []; for (let c = goal; c !== s; c = prev[c]) { const i = c % W; out.push(new THREE.Vector3(F.ox + i + 0.5, 0, F.oz + (c - i) / W + 0.5)); }
    out.reverse();
    return out.filter((_, k) => k % 3 === 2 || k === out.length - 1);
  }
  hear(p, radius) {
    if (this.stun > 0 || this.mode === 'hunt' || this.pos.distanceTo(p) > radius) return;
    this.mode = 'search'; this.target = p.clone(); this.path = this.findPath(p); this.searchT = 12; this.wantY = p.y;
  }
  // head: your head (world). playerSpeed: how fast you're swimming. safe: in the light / just caught.
  update(dt, head, playerSpeed, safe) {
    this.t += dt;
    if (this.stun > 0) { this.stun -= dt; this.animate(dt, 0.4); return null; }
    const d = this.pos.distanceTo(head);
    const inLight = Math.hypot(head.x - this.entry.x, head.z - this.entry.z) < EEL.safe - 1;
    if (!safe && !inLight && (d < EEL.feel || (playerSpeed > 1.8 && d < EEL.see))) { if (this.mode !== 'hunt') { this.mode = 'hunt'; this.repath = 0; this.hum = 0; } }
    if (this.mode === 'hunt' && (safe || inLight || d > EEL.lose)) { this.mode = 'search'; this.target = head.clone(); this.searchT = 6; this.path = this.findPath(head); }
    let speed = EEL.wander;
    if (this.mode === 'hunt') {
      speed = EEL.hunt; this.wantY = head.y - 0.1;
      if ((this.repath -= dt) <= 0) { this.repath = 0.45; this.path = this.findPath(head); }
      if (d < EEL.catch) return 'caught';
    } else if (this.mode === 'search') {
      speed = EEL.search;
      if ((this.searchT -= dt) <= 0 || !this.path.length) { this.mode = 'wander'; this.path = []; }
    } else if (!this.path.length) {
      for (let t = 0; t < 20 && !this.path.length; t++) {
        const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 30, p = this.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
        const [i, j] = this.cell(p); if (this.ok(i, j)) this.path = this.findPath(p, 8000);
      }
      this.wantY = 0.8 + Math.random() * 4;
    }
    // Swim: along the path (x/z), drifting to the height it wants.
    const want = new THREE.Vector3();
    if (this.path.length) {
      const goal = this.path[0]; want.set(goal.x - this.pos.x, 0, goal.z - this.pos.z);
      if (want.length() < 0.5) this.path.shift();
    } else if (this.mode === 'hunt') want.set(head.x - this.pos.x, 0, head.z - this.pos.z);
    const top = this.ceilHere(this.pos) - 0.6;
    this.y = THREE.MathUtils.clamp(this.wantY, 0.45, Math.max(0.5, top));
    want.y = (this.y - this.pos.y) * (this.mode === 'hunt' ? 1.6 : 0.6);
    if (this.mode === 'hunt' && d < 3) want.copy(head).sub(this.pos);   // the lunge
    let moved = 0;
    if (want.lengthSq() > 1e-4) {
      want.normalize();
      this.dir.lerp(want, Math.min(1, dt * (this.mode === 'hunt' ? 5 : 2.5))).normalize();
      const sp = speed * (this.mode === 'hunt' && d < 3 ? 1.35 : 1);
      this.pos.addScaledVector(this.dir, sp * dt); moved = sp;
      this.pos.y = THREE.MathUtils.clamp(this.pos.y, 0.4, Math.max(0.45, top));
    }
    this.animate(dt, moved);
    return d;
  }
  animate(dt, speed) {
    const S = this.m.segs;
    // The head weaves side to side; the body follows like a rope, so the wave runs down it.
    const side = new THREE.Vector3(-this.dir.z, 0, this.dir.x).normalize();
    const wav = Math.sin(this.t * (2 + speed * 1.2)) * 0.18 * Math.min(1, 0.3 + speed / 2);
    S[0].pos.copy(this.pos).addScaledVector(side, wav);
    for (let k = 1; k < S.length; k++) {
      const a = S[k - 1].pos, b = S[k].pos, L = b.distanceTo(a);
      if (L > SEG_LEN) b.sub(a).multiplyScalar(SEG_LEN / L).add(a);
      if (b.y < 0.15 + S[k].r) b.y = 0.15 + S[k].r;
    }
    for (let k = 0; k < S.length; k++) {
      const g = S[k].g; g.position.copy(S[k].pos);
      const ahead = k === 0 ? S[0].pos.clone().add(this.dir) : S[k - 1].pos;
      if (ahead.distanceToSquared(g.position) > 1e-6) g.lookAt(ahead);
    }
    this.m.sync();
    const open = this.mode === 'hunt' ? 0.55 + Math.sin(this.t * 7) * 0.15 : 0.08 + Math.sin(this.t * 1.3) * 0.05;
    this.m.jaw.rotation.x += (open - this.m.jaw.rotation.x) * Math.min(1, dt * 8);
    this.m.pec.forEach((f, i) => { f.rotation.x = Math.sin(this.t * 6 + i) * 0.4; });
  }
}
