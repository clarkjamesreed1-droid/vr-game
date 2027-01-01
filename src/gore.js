// HUSH: gore when the monster tears a survivor apart.
//  - Torn-off parts and spilled organs fall, tumble and bounce.
//  - Blood: wet red droplets (one instanced mesh, cheap even with hundreds)
//    that splat flat where they land and STAY for the rest of the round
//    (a second instanced mesh); spreading pools on the floor;
//    arterial spurts that pump from stumps; drips that leave a trail.
//  - Tethers: a stretchy string of intestines between two torn halves that
//    sags, then snaps with a spray when pulled too far.
import * as THREE from '../lib/three/three.module.js';
import { organMats, makeOrgan, stringCheese, cheeseMats } from './organs.js';

// Everything stays until the round is over (clear()); these caps are only
// a safety net far beyond what one round makes.
const MAX_DROPS = 600;     // in the air at once
const MAX_SPLATS = 8000;   // landed on the floor (stay for the round)
const MAX_POOLS = 300;
const MAX_PIECES = 500;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _c = new THREE.Color();

// A splatter picture: an uneven blob with a few satellite droplets and
// streaks thrown off one side (white on transparent; the colour comes from
// the material and each splat's own shade).
function splatTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  const blob = (x, y, r, n = 9) => {
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, rr = r * (0.75 + Math.random() * 0.4);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.quadraticCurveTo(x + Math.cos(a - 0.3) * rr * 1.15, y + Math.sin(a - 0.3) * rr * 1.15, px, py);
    }
    g.fill();
  };
  blob(64, 64, 30, 11);
  // streaks and droplets flung outwards, mostly to the +x side
  for (let i = 0; i < 14; i++) {
    const a = (Math.random() - 0.5) * (i < 9 ? 1.6 : 6.3), d = 32 + Math.random() * 26;
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d;
    g.lineWidth = 2 + Math.random() * 4; g.strokeStyle = '#fff'; g.lineCap = 'round';
    if (i < 6) { g.beginPath(); g.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20); g.lineTo(x, y); g.stroke(); }
    blob(x, y, 2 + Math.random() * 5, 6);
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

// A pool: darker, thicker middle with a thin glossy edge.
function poolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#5a5a5a'); gr.addColorStop(0.7, '#8a8a8a'); gr.addColorStop(0.92, '#ffffff'); gr.addColorStop(1, '#ffffff');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(40,40,40,${Math.random() * 0.25})`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 14, 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let _poolMat = null;
function poolMat() {
  if (!_poolMat) { _poolMat = organMats().pool.clone(); _poolMat.color.setHex(0x5a0004); _poolMat.map = poolTexture(); }
  return _poolMat;
}

// Irregular blob outline for a pool of blood.
function poolGeometry() {
  // Smooth wobbly outline: a few random waves around a circle.
  const waves = [1, 2, 3, 5].map((k) => [k, Math.random() * 0.18 / k ** 0.5, Math.random() * 6]);
  const pts = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    let r = 0.85;
    for (const [k, amp, ph] of waves) r += Math.sin(a * k + ph) * amp;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  g.rotateX(-Math.PI / 2);
  return g;
}

export class Gore {
  constructor(scene, colliders) {
    this.scene = scene;
    this.colliders = colliders;
    this.pieces = [];   // { obj, vel, spin, resting, lift, bleed }
    this.pools = [];    // { mesh, size, grow }
    this.drips = [];    // { obj, offset, until, next, rate }
    this.spurts = [];   // { obj, offset, dir, until, next, k }
    this.tethers = [];  // { a, offA, b, offB, maxLen, mesh }
    this.held = new Set(); // organs in someone's hand right now (not falling)
    const M = organMats();
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M.blood, MAX_DROPS);
    this.drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.drops.frustumCulled = false;
    this.drops.count = 0;
    scene.add(this.drops);
    this.drop_ = []; // flying: { pos, vel, size }
    this.next = 0;
    // Landed splats: written once, kept until clear().
    const splatGeo = new THREE.PlaneGeometry(2, 2);
    splatGeo.rotateX(-Math.PI / 2);
    const splatMat = M.blood.clone();
    splatMat.color.setHex(0xffffff);
    splatMat.emissive.setHex(0x000000);
    splatMat.map = null;
    splatMat.alphaMap = splatTexture();
    splatMat.transparent = true;
    splatMat.alphaTest = 0.4;
    splatMat.depthWrite = false;
    this.splats = new THREE.InstancedMesh(splatGeo, splatMat, MAX_SPLATS);
    this.splats.setColorAt(0, new THREE.Color()); // turns on per-splat shades
    this.splats.frustumCulled = false;
    this.splats.count = 0;
    this.splatNext = 0;
    scene.add(this.splats);
  }

  floorUnder(p) {
    let top = 0;
    for (const b of this.colliders) {
      if (p.x >= b.min.x && p.x <= b.max.x && p.z >= b.min.z && p.z <= b.max.z && b.max.y <= p.y + 0.05) top = Math.max(top, b.max.y);
    }
    return top;
  }

  // Let go of a body part or organ: it falls and tumbles (and bleeds).
  drop(obj, vel = new THREE.Vector3(), lift = 0.05, bleed = true) {
    if (obj.parent !== this.scene) this.scene.attach(obj);
    if (this.pieces.length >= MAX_PIECES) {
      const old = this.pieces.find((p) => p.organ);
      if (old) { this.scene.remove(old.obj); this.pieces.splice(this.pieces.indexOf(old), 1); }
    }
    this.pieces.push({
      obj, vel: vel.clone(), resting: false, lift, bleed, organ: false,
      spin: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6),
    });
    return this.pieces[this.pieces.length - 1];
  }

  // Something swept through: knock loose pieces near `at` flying (ghosts).
  // Returns how many it hit.
  knock(at, vel, radius = 0.35) {
    let n = 0;
    for (const p of this.pieces) {
      if (p.obj.parent !== this.scene || p.obj.position.distanceTo(at) > radius) continue;
      p.resting = false;
      p.vel.copy(vel).multiplyScalar(0.9).y += 1.6;
      p.spin.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      n++;
    }
    return n;
  }

  // Burst of blood droplets from a world point. dir: main direction (optional).
  splash(at, count = 18, speed = 2, dir = null, spread = 1) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5), Math.random() * 0.8 + 0.2, (Math.random() - 0.5)).normalize();
      if (dir) v.multiplyScalar(spread).add(dir).normalize();
      v.multiplyScalar(speed * (0.4 + Math.random()));
      this.addDrop(at, v, 0.007 + Math.random() * 0.016);
    }
  }

  addDrop(at, vel, size) {
    const d = { pos: at.clone(), vel, size, landed: false };
    if (this.drop_.length < MAX_DROPS) this.drop_.push(d);
    else { this.drop_[this.next] = d; this.next = (this.next + 1) % MAX_DROPS; } // reuse the oldest
  }

  // A pool of blood spreading on the floor under a point.
  pool(at, size = 0.4, seconds = 3) {
    if (this.pools.length >= MAX_POOLS) { const old = this.pools.shift(); this.scene.remove(old.mesh); old.mesh.geometry.dispose(); }
    const mesh = new THREE.Mesh(poolGeometry(), poolMat());
    mesh.position.set(at.x, this.floorUnder(at) + 0.004 + (this.pools.length % 12) * 0.0005, at.z);
    mesh.rotation.y = Math.random() * 6;
    mesh.scale.setScalar(0.01);
    this.scene.add(mesh);
    this.pools.push({ mesh, size, grow: 0, rate: 1 / seconds });
  }

  // Keep dripping from an object (a stump, a torn part) for a while.
  drip(obj, offset, seconds = 4, rate = 0.08) {
    this.drips.push({ obj, offset: offset.clone(), until: seconds, next: 0, rate });
  }

  // Arterial spurts: pumps of blood out of a stump, getting weaker.
  // offset/dir are in obj's local space.
  spurt(obj, offset, dir, seconds = 4) {
    this.spurts.push({ obj, offset: offset.clone(), dir: dir.clone().normalize(), until: seconds, total: seconds, next: 0 });
  }

  // Spill organs out of a wound at a world point, thrown along `dir`.
  spill(at, dir, kinds) {
    for (const kind of kinds) {
      const o = stringCheese(kind === 'meat' ? 0.7 + Math.random() * 0.3 : 1 + Math.random() * 0.4, 3);   // (build 140: players are full of melted cheese)
      o.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.12));
      o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.scene.add(o);
      const v = dir.clone().multiplyScalar(0.4 + Math.random() * 0.8)
        .add(new THREE.Vector3((Math.random() - 0.5) * 1.1, Math.random() * 0.8, (Math.random() - 0.5) * 1.1));
      const p = this.drop(o, v, 0.03, true);
      p.organ = true;
    }
  }

  // Pick up (build 64): the closest loose organ within r of a hand, taken out
  // of the falling/resting pieces so the hand can carry it. Returns { obj, lift } | null.
  takeOrgan(at, r = 0.16) {
    let best = null, bd = r;
    for (const p of this.pieces) {
      if (!p.organ || p.obj.parent !== this.scene) continue;
      const d = p.obj.position.distanceTo(at);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    this.pieces.splice(this.pieces.indexOf(best), 1);
    best.obj.userData.restY = undefined;
    this.held.add(best.obj);
    return { obj: best.obj, lift: best.lift };
  }
  // Let go of a carried organ: it falls (or flies, if thrown).
  release(obj, vel, lift = 0.03) {
    this.held.delete(obj);
    if (obj.parent !== this.scene) return;
    const p = this.drop(obj, vel.clone().clampLength(0, 7), lift, true);
    p.organ = true;
  }
  // Squeeze an organ until it pops: a blood explosion, little scraps of
  // meat, blood running down from where it was, a pool below. obj (optional)
  // is the organ that pops; it is gone afterwards.
  burst(at, obj = null) {
    if (obj) { this.held.delete(obj); this.scene.remove(obj); const i = this.pieces.findIndex((p) => p.obj === obj); if (i >= 0) this.pieces.splice(i, 1); }
    this.splash(at, 150, 3.4, null);                                    // everywhere
    this.splash(at, 40, 1.6, new THREE.Vector3(0, -1, 0), 0.9);        // pouring out of your fist
    for (let i = 0; i < 3; i++) {
      const o = stringCheese(0.4 + Math.random() * 0.25, 1);
      o.position.copy(at); o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.scene.add(o);
      const p = this.drop(o, new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3), 0.015, true);
      p.organ = true;
    }
    this.pool(at, 0.35 + Math.random() * 0.15, 2.5);
  }
  // Pop the loose organ nearest a point (another player squeezed it).
  burstNear(at, r = 0.5) {
    let best = null, bd = r;
    for (const p of this.pieces) { if (!p.organ) continue; const d = p.obj.position.distanceTo(at); if (d < bd) { bd = d; best = p; } }
    this.burst(at, best?.obj || null);
  }

  // A stretchy string of guts between two objects (offsets in their local
  // space). It sags, and snaps with a spray when longer than maxLen.
  tether(a, offA, b, offB, maxLen = 1.1) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), cheeseMats().cheese);   // (build 140) a stretchy string of melted cheese
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.tethers.push({ a, offA: offA.clone(), b, offB: offB.clone(), maxLen, mesh, wob: Math.random() * 6 });
  }

  // Rip a survivor model apart (part: 'head' | 'lower') with all the gore:
  // a burst of blood, pumping spurts, organs spilling out, strings of guts
  // between the halves, drips and a pool. Returns the torn-off piece.
  tear(m, part) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    // Measure where the wound is before the part comes off.
    const neck = m.worldPoint('chest').add(V(0, 0.2 * m.size, 0));
    const waist = m.worldPoint('hips').add(V(0, 0.1 * m.size, 0));
    const piece = m.detach(part, this.scene);
    if (part === 'head') {
      this.splash(neck, 70, 2.8, V(0, 1, 0), 0.8);
      this.spurt(m.parts.upper, V(0, 1.02, 0.03), V(0, 1, 0.15), 6);    // neck pumps blood upwards
      const tip = piece.userData.spineTip;                               // head drips from the end of the spine
      if (tip) this.drip(tip, V(0, -0.03, 0), 10, 0.05); else this.drip(piece, V(0, -0.2, 0), 8, 0.05);
      this.tether(m.parts.upper, V(0, 1.0, 0.05), piece, V(0.02, -0.12, 0.02), 0.55); // windpipe
      this.spill(neck, V(0, 0.5, 0), ['meat', 'meat', 'meat']);
    } else {
      this.splash(waist, 110, 3, null);
      this.spurt(m.parts.upper, V(0, 0.7, 0), V(0, -1, 0.3), 6);        // upper half pours from the bottom
      this.spurt(piece, V(0, 0.72, 0), V(0, 1, 0.2), 4);                // lower half sprays upwards
      this.drip(m.parts.upper, V(0.05, 0.4, 0.06), 10, 0.04);           // from the hanging guts
      this.drip(piece, V(0, 0.55, 0), 8, 0.06);
      this.tether(m.parts.upper, V(0.04, 0.68, 0.05), piece, V(0.03, 0.74, 0.04), 1.3);
      this.tether(m.parts.upper, V(-0.06, 0.68, 0), piece, V(-0.05, 0.74, 0.02), 0.8);
      this.spill(waist, V(0, 0.4, 0), ['guts', 'guts', 'guts', 'liver', 'stomach', 'heart', 'lung', 'kidney', 'kidney', 'meat', 'meat', 'meat']);
    }
    this.pool(part === 'head' ? neck : waist, part === 'head' ? 0.45 : 0.75, 6);
    return piece;
  }

  update(dt) {
    // Falling pieces.
    for (const p of this.pieces) {
      if (p.resting) continue;
      p.obj.userData.restY = undefined; // moving (a spine hanging off it swings freely)
      p.vel.y -= 9.8 * dt;
      p.obj.position.addScaledVector(p.vel, dt);
      p.obj.rotation.x += p.spin.x * dt; p.obj.rotation.y += p.spin.y * dt; p.obj.rotation.z += p.spin.z * dt;
      const floor = this.floorUnder(p.obj.position) + p.lift;
      if (p.obj.position.y < floor) {
        p.obj.position.y = floor;
        const hard = Math.abs(p.vel.y);
        if (p.bleed && hard > 1.2) { this.splash(p.obj.position, p.organ ? 5 : 10, 0.9 + hard * 0.15); }
        if (hard < 0.8) {
          p.resting = true;
          p.obj.userData.restY = floor - p.lift; // lying here: a hanging spine lies down on this floor
          if (p.bleed) this.pool(p.obj.position, p.organ ? 0.12 : 0.3, p.organ ? 2 : 5);
          continue;
        }
        p.vel.y *= p.organ ? -0.15 : -0.25; p.vel.x *= 0.5; p.vel.z *= 0.5; p.spin.multiplyScalar(0.5);
      }
    }

    // Droplets: fly, then become a splat on the floor (which stays).
    let landed = false;
    for (const d of this.drop_) {
      d.vel.y -= 9.8 * dt;
      d.pos.addScaledVector(d.vel, dt);
      const floor = this.floorUnder(d.pos);
      if (d.pos.y <= floor + 0.003) {
        d.landed = landed = true;
        d.pos.y = floor + 0.002 + (this.splatNext % 7) * 0.0002;
        // Droplets landing at a slant smear out along the way they were going.
        const hs = Math.hypot(d.vel.x, d.vel.z);
        const stretch = 1 + Math.min(2.2, hs * 0.5 / Math.max(0.5, -d.vel.y));
        _q.setFromAxisAngle(_up, hs > 0.05 ? Math.atan2(-d.vel.z, d.vel.x) : Math.random() * 6.3);
        _s.set(d.size * 1.9 * stretch, 1, d.size * 1.9 / Math.sqrt(stretch));
        _m.compose(d.pos, _q, _s);
        this.splats.setMatrixAt(this.splatNext, _m);
        // Each splat a slightly different red (fresh and bright to dark and dried).
        _c.setRGB(0.28 + Math.random() * 0.32, 0.0, 0.01 * Math.random());
        this.splats.setColorAt(this.splatNext, _c);
        this.splatNext = (this.splatNext + 1) % MAX_SPLATS;
        this.splats.count = Math.max(this.splats.count, this.splatNext || MAX_SPLATS);
      }
    }
    if (landed) {
      this.drop_ = this.drop_.filter((d) => !d.landed);
      this.next = 0;
      this.splats.instanceMatrix.needsUpdate = true;
      this.splats.instanceColor.needsUpdate = true;
    }
    this.drops.count = this.drop_.length;
    this.drop_.forEach((d, i) => {
      const sp = d.vel.length();
      const st = 1 + Math.min(2, sp * 0.35);
      if (sp > 0.01) _q.setFromUnitVectors(_up, _dir.copy(d.vel).divideScalar(sp)); else _q.identity();
      _s.set(d.size, d.size * st, d.size);
      _m.compose(d.pos, _q, _s);
      this.drops.setMatrixAt(i, _m);
    });
    this.drops.instanceMatrix.needsUpdate = true;

    // Pools spread out.
    for (const pl of this.pools) {
      if (pl.grow >= 1) continue;
      pl.grow = Math.min(1, pl.grow + dt * pl.rate);
      pl.mesh.scale.setScalar(pl.size * (1 - (1 - pl.grow) ** 2));
    }

    // Drips (a trail while a part is carried).
    for (const d of this.drips) {
      d.until -= dt; d.next -= dt;
      if (d.until > 0 && d.next <= 0) {
        d.next = d.rate * (0.6 + Math.random() * 0.8);
        d.obj.updateMatrixWorld(true);
        _p.copy(d.offset).applyMatrix4(d.obj.matrixWorld);
        this.addDrop(_p, new THREE.Vector3((Math.random() - 0.5) * 0.2, -0.2, (Math.random() - 0.5) * 0.2), 0.008 + Math.random() * 0.01);
      }
    }
    this.drips = this.drips.filter((d) => d.until > 0 && d.obj.parent);

    // Spurts: a pump every ~0.35 s, weaker over time.
    for (const s of this.spurts) {
      s.until -= dt; s.next -= dt;
      if (s.until > 0 && s.next <= 0) {
        s.next = 0.32 + Math.random() * 0.1;
        const strength = Math.max(0.25, s.until / s.total);
        s.obj.updateMatrixWorld(true);
        _p.copy(s.offset).applyMatrix4(s.obj.matrixWorld);
        s.obj.getWorldQuaternion(_q);
        const dir = s.dir.clone().applyQuaternion(_q);
        for (let i = 0; i < 9; i++) {
          const v = dir.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35)).normalize()
            .multiplyScalar((1.2 + Math.random() * 1.3) * (0.5 + strength));
          this.addDrop(_p, v, 0.008 + Math.random() * 0.012);
        }
      }
    }
    this.spurts = this.spurts.filter((s) => s.until > 0 && s.obj.parent);

    // Gut tethers: rebuild the sagging tube; snap when overstretched.
    this.tethers = this.tethers.filter((t) => {
      if (!t.a.parent || !t.b.parent) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); return false; }
      t.a.updateMatrixWorld(true); t.b.updateMatrixWorld(true);
      const pa = t.offA.clone().applyMatrix4(t.a.matrixWorld), pb = t.offB.clone().applyMatrix4(t.b.matrixWorld);
      const len = pa.distanceTo(pb);
      if (len > t.maxLen) {
        const mid = pa.clone().lerp(pb, 0.5);
        this.splash(mid, 26, 2);
        this.drip(t.a, t.offA, 2.5, 0.05); this.drip(t.b, t.offB, 2.5, 0.05);
        this.scene.remove(t.mesh); t.mesh.geometry.dispose();
        return false;
      }
      t.wob += dt * 5;
      const sag = Math.max(0.03, (t.maxLen - len) * 0.45);
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const k = i / 8;
        const p = pa.clone().lerp(pb, k);
        p.y -= Math.sin(k * Math.PI) * sag;
        p.x += Math.sin(k * 9 + t.wob) * 0.015 * Math.sin(k * Math.PI);
        p.z += Math.cos(k * 7 + t.wob) * 0.015 * Math.sin(k * Math.PI);
        pts.push(p);
      }
      t.mesh.geometry.dispose();
      t.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016 * Math.max(0.55, 1 - len / (t.maxLen * 2)), 6, false);
      return true;
    });
  }

  clear() {
    for (const p of this.pieces) this.scene.remove(p.obj);
    for (const o of this.held) this.scene.remove(o);
    this.held.clear();
    for (const pl of this.pools) { this.scene.remove(pl.mesh); pl.mesh.geometry.dispose(); }
    for (const t of this.tethers) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); }
    this.pieces = []; this.pools = []; this.drips = []; this.spurts = []; this.tethers = [];
    this.drop_ = []; this.next = 0; this.drops.count = 0;
    this.splats.count = 0; this.splatNext = 0;
  }
}
