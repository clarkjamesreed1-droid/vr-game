// HUSH: accessories (hats, face stuff, back/neck stuff) and the coins that
// buy them. Coins: 3 per scroll you find, 5 per escape, 5 per kill as the
// monster. Saved on the headset (localStorage), like monster unlocks.
//
// Every character model has `slots` (see creatures.js):
//   head  - the head group, hc = head centre in it, hr = head radius
//   body  - the body group, neck = neck point in it, sw = shoulder half-width
// Hat and face items are built for a head of radius 1 at the origin facing
// +z; back items for a survivor-sized body (neck at the origin, shoulders
// 0.3 m to each side, back at z = -0.25) and scaled to fit.
import * as THREE from '../lib/three/three.module.js';
import { EXTRA_ITEMS, EXTRA_BUILD } from './costumes.js';

export const ITEMS = [
  { id: 'party', slot: 'hat', name: 'PARTY HAT', price: 10 },
  { id: 'beanie', slot: 'hat', name: 'BEANIE', price: 15 },
  { id: 'cowboy', slot: 'hat', name: 'COWBOY HAT', price: 30 },
  { id: 'tophat', slot: 'hat', name: 'TOP HAT', price: 35 },
  { id: 'propeller', slot: 'hat', name: 'PROPELLER CAP', price: 50 },
  { id: 'crown', slot: 'hat', name: 'CROWN', price: 100 },
  { id: 'mustache', slot: 'face', name: 'MUSTACHE', price: 10 },
  { id: 'nose', slot: 'face', name: 'CLOWN NOSE', price: 15 },
  { id: 'shades', slot: 'face', name: 'SUNGLASSES', price: 20 },
  { id: 'patch', slot: 'face', name: 'EYE PATCH', price: 20 },
  { id: 'hockey', slot: 'face', name: 'HOCKEY MASK', price: 45 },
  { id: 'scarf', slot: 'back', name: 'SCARF', price: 15 },
  { id: 'backpack', slot: 'back', name: 'BACKPACK', price: 25 },
  { id: 'chain', slot: 'back', name: 'GOLD CHAIN', price: 40 },
  { id: 'cape', slot: 'back', name: 'CAPE', price: 50 },
  { id: 'wings', slot: 'back', name: 'ANGEL WINGS', price: 100 },
  ...EXTRA_ITEMS,   // funny hats, glowing things and costumes (costumes.js)
];
// 'suit' = a costume over your whole body (Christmas tree, snowman...).
export const SLOTS = ['hat', 'face', 'back', 'suit'];
export const COINS = { scroll: 3, escape: 5, kill: 5 };
export const itemById = (id) => ITEMS.find((i) => i.id === id) || null;

// ---- Saved state -------------------------------------------------------------
const store = typeof localStorage !== 'undefined' ? localStorage : new Map();
const get = (k) => (store.getItem ? store.getItem(k) : store.get(k));
const set = (k, v) => (store.setItem ? store.setItem(k, String(v)) : store.set(k, String(v)));
const json = (k, d) => { try { return JSON.parse(get(k)) ?? d; } catch { return d; } };

export const coins = () => Math.max(0, parseInt(get('hush.coins') || '0', 10) || 0);
export function addCoins(n) { set('hush.coins', coins() + n); return coins(); }
export function setCoins(n) { set('hush.coins', Math.max(0, n | 0)); }
export const owned = () => new Set(json('hush.owned', []).filter((id) => itemById(id)));
export const isOwned = (id) => owned().has(id);

// ---- DAILY SHOP (build 135) ---------------------------------------------------
// The shop's stock changes every day (the same for every player: picked from the UTC date).
// About 3 in 5 of each kind of item are on sale (at least 2 a kind), and one of them is
// TODAY'S DEAL at 30% off. Items you already own are always on the shelves to wear.
export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export function dailyShop(day = dayKey()) {
  let h = 2166136261; for (const ch of 'shop:' + day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const R = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const ids = new Set();
  for (const s of SLOTS) {
    const all = ITEMS.filter((i) => i.slot === s).map((i) => i.id);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    all.slice(0, Math.max(Math.min(2, all.length), Math.round(all.length * 0.6))).forEach((id) => ids.add(id));
  }
  const list = [...ids], dealId = list[Math.floor(R() * list.length)];
  return { day, ids, deal: dealId ? { id: dealId, price: Math.max(1, Math.round(itemById(dealId).price * 0.7)) } : null };
}
// What an item costs today.
export function priceOf(id, shop = dailyShop()) { return shop.deal?.id === id ? shop.deal.price : itemById(id)?.price ?? 0; }
// What you wear: { hat, face, back } (item ids or null). Only owned items.
export function wearing() {
  const w = json('hush.wear', {}), o = owned(), out = {};
  for (const s of SLOTS) out[s] = w[s] && o.has(w[s]) && itemById(w[s])?.slot === s ? w[s] : null;
  return out;
}
export function setWearing(w) { set('hush.wear', JSON.stringify(w)); }
// Buy an item (and put it on). Returns 'bought' | 'owned' | 'poor'.
export function buy(id) {
  const it = itemById(id);
  if (!it) return 'poor';
  if (isOwned(id)) return 'owned';
  const price = priceOf(id);
  if (coins() < price) return 'poor';
  setCoins(coins() - price);
  set('hush.owned', JSON.stringify([...owned(), id]));
  const w = wearing(); w[it.slot] = id; setWearing(w);
  return 'bought';
}
// Put an owned item on, or take it off if it's already on. Returns true if now worn.
export function toggleWear(id) {
  const it = itemById(id);
  if (!it || !isOwned(id)) return false;
  const w = wearing();
  w[it.slot] = w[it.slot] === id ? null : id;
  setWearing(w);
  return w[it.slot] === id;
}
// Compact form for the network: [hat, face, back, suit] ids ('' for none).
export const wearList = (w = wearing()) => SLOTS.map((s) => w[s] || '');
export const wearFromList = (l) => {
  const out = {};
  SLOTS.forEach((s, i) => { const it = itemById(Array.isArray(l) ? l[i] : null); out[s] = it && it.slot === s ? it.id : null; });
  return out;
};

// ---- Models -------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const matCache = new Map();
const mat = (color, opts = {}) => {
  const k = color + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshLambertMaterial({ color, ...opts }));
  return matCache.get(k);
};
const sphere = new THREE.SphereGeometry(1, 16, 12);
function mesh(geo, m, p = [0, 0, 0], s = null, r = null) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...p);
  if (s) o.scale.set(...s);
  if (r) o.rotation.set(...r);
  return o;
}
function stripes(colors, n = 8) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(0, (i * 64) / n, 64, 64 / n + 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let _partyTex, _scarfTex;

const BUILD = {
  party() {
    _partyTex ||= stripes(['#ff4080', '#ffe040', '#40c0ff', '#60ff80'], 8);
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(0.45, 1.1, 16), new THREE.MeshLambertMaterial({ map: _partyTex }), [0, 1.3, 0]));
    g.add(mesh(sphere, mat(0xffffff), [0, 1.88, 0], [0.14, 0.14, 0.14]));
    g.rotation.z = 0.15;
    return g;
  },
  beanie() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(1.04, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x2a60c0), [0, 0.25, 0], [1, 0.85, 1]));
    g.add(mesh(new THREE.TorusGeometry(0.98, 0.14, 8, 24), mat(0x1a4090), [0, 0.3, 0], null, [Math.PI / 2, 0, 0]));
    g.add(mesh(sphere, mat(0xf0f0f0), [0, 1.15, 0], [0.25, 0.25, 0.25]));
    return g;
  },
  cowboy() {
    const g = new THREE.Group(), m = mat(0x7a4a22), band = mat(0x2a1a0e);
    g.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.06, 24), m, [0, 0.72, 0], [1, 1, 0.85]));
    g.add(mesh(new THREE.TorusGeometry(1.65, 0.08, 6, 24), m, [0, 0.8, 0], [1, 0.85, 1], [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.75, 0.88, 0.75, 16), m, [0, 1.1, 0], [1, 1, 0.85]));
    g.add(mesh(new THREE.CylinderGeometry(0.89, 0.89, 0.14, 16), band, [0, 0.82, 0], [1, 1, 0.86]));
    g.add(mesh(sphere, m, [0, 1.45, 0], [0.7, 0.15, 0.6]));
    return g;
  },
  tophat() {
    const g = new THREE.Group(), m = mat(0x141414);
    g.add(mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.06, 24), m, [0, 0.78, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.8, 0.75, 1.3, 20), m, [0, 1.45, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.77, 0.77, 0.2, 20), mat(0xa01818), [0, 0.95, 0]));
    g.rotation.z = -0.08;
    return g;
  },
  propeller() {
    const g = new THREE.Group();
    const cols = [0xe03030, 0xf0d020, 0x3060e0, 0x30b040];
    for (let k = 0; k < 4; k++) g.add(mesh(new THREE.SphereGeometry(1.03, 8, 8, (k * Math.PI) / 2, Math.PI / 2, 0, Math.PI / 2), mat(cols[k]), [0, 0.2, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 16, 1, false, -Math.PI / 2, Math.PI), mat(0xe03030), [0, 0.25, 0.55], [1, 1, 1], [0.15, 0, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6), mat(0x808080), [0, 1.35, 0]));
    const prop = new THREE.Group();
    prop.position.set(0, 1.55, 0);
    for (const s of [-1, 1]) prop.add(mesh(new THREE.BoxGeometry(1.4, 0.04, 0.22), mat(s > 0 ? 0xf0d020 : 0x3060e0), [s * 0.7, 0, 0], null, [s * 0.3, 0, 0]));
    const hub = mesh(sphere, mat(0xe03030), [0, 0, 0], [0.12, 0.12, 0.12]);
    hub.onBeforeRender = () => { prop.rotation.y = performance.now() * 0.012; };
    prop.add(hub);
    g.add(prop);
    return g;
  },
  crown() {
    const g = new THREE.Group(), gold = mat(0xe0b020, { emissive: 0x3a2800 });
    g.add(mesh(new THREE.CylinderGeometry(0.8, 0.72, 0.45, 20, 1, true), new THREE.MeshLambertMaterial({ color: 0xe0b020, emissive: 0x3a2800, side: THREE.DoubleSide }), [0, 0.95, 0]));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(0.14, 0.4, 4), gold, [Math.sin(a) * 0.78, 1.36, Math.cos(a) * 0.78]));
      g.add(mesh(sphere, gold, [Math.sin(a) * 0.78, 1.58, Math.cos(a) * 0.78], [0.07, 0.07, 0.07]));
      g.add(mesh(sphere, mat([0xd01020, 0x2050e0, 0x20b040][k % 3], { emissive: 0x200000 }), [Math.sin(a) * 0.8, 0.95, Math.cos(a) * 0.8], [0.1, 0.1, 0.06], [0, a, 0]));
    }
    g.rotation.z = 0.1;
    return g;
  },
  mustache() {
    const g = new THREE.Group(), m = mat(0x2a1608);
    for (const s of [-1, 1]) {
      g.add(mesh(sphere, m, [s * 0.2, -0.3, 1.12], [0.24, 0.09, 0.08], [0, 0, s * -0.2]));
      g.add(mesh(new THREE.TorusGeometry(0.1, 0.045, 6, 10, Math.PI), m, [s * 0.44, -0.27, 1.06], null, [0, 0, s > 0 ? 0 : Math.PI]));
    }
    return g;
  },
  nose() {
    const g = new THREE.Group();
    g.add(mesh(sphere, mat(0xe01818, { emissive: 0x300000 }), [0, -0.1, 1.22], [0.22, 0.22, 0.22]));
    return g;
  },
  shades() {
    const g = new THREE.Group(), lens = mat(0x0a0a0c), frame = mat(0x202020);
    for (const s of [-1, 1]) {
      g.add(mesh(sphere, lens, [s * 0.36, 0.2, 1.12], [0.3, 0.2, 0.05]));
      g.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 1.0), frame, [s * 0.68, 0.25, 0.65], null, [0, s * 0.1, 0]));
    }
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), frame, [0, 0.27, 1.15]));
    return g;
  },
  patch() {
    const g = new THREE.Group(), m = mat(0x101010);
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14), m, [0.34, 0.2, 1.12], null, [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.TorusGeometry(1.05, 0.03, 4, 32), m, [0, 0.3, 0], [1, 1, 1], [Math.PI / 2 - 0.35, 0.25, 0]));
    return g;
  },
  hockey() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(1, 16, 12, -Math.PI / 2, Math.PI, 0, Math.PI), mat(0xe8e4d8), [0, 0, 0.35], [0.98, 1.15, 0.85], [0, 0, 0]));
    for (const s of [-1, 1]) g.add(mesh(sphere, mat(0x080808), [s * 0.34, 0.2, 1.13], [0.2, 0.13, 0.05], [0, 0, s * 0.3]));
    for (let k = 0; k < 6; k++) g.add(mesh(sphere, mat(0x080808), [((k % 3) - 1) * 0.16, -0.38 - Math.floor(k / 3) * 0.14, 1.12], [0.04, 0.04, 0.03]));
    for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.08, 0.6, 0.04), mat(0xc01818), [s * 0.55, 0.45, 0.95], null, [0.3, 0, s * -0.3]));
    return g;
  },
  scarf() {
    _scarfTex ||= stripes(['#c02020', '#f0f0f0'], 10);
    const m = new THREE.MeshLambertMaterial({ map: _scarfTex });
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(0.15, 0.06, 8, 18), m, [0, -0.04, 0.02], [1, 1, 1], [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.28, 0.04), m, [0.07, -0.18, 0.2], null, [0.2, 0, 0.1]));
    return g;
  },
  backpack() {
    const g = new THREE.Group(), m = mat(0x4a6a2a), dark = mat(0x2a3a18);
    g.add(mesh(new THREE.BoxGeometry(0.4, 0.46, 0.2), m, [0, -0.22, -0.34]));
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.18, 0.06), dark, [0, -0.32, -0.46]));
    for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.17, 0.02, 4, 12, Math.PI), dark, [s * 0.13, -0.1, -0.1], null, [0, Math.PI / 2, Math.PI / 2]));
    return g;
  },
  chain() {
    const g = new THREE.Group(), gold = mat(0xe0b020, { emissive: 0x3a2800 });
    g.add(mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 24), gold, [0, -0.2, 0.1], null, [Math.PI / 2 - 0.7, 0, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14), gold, [0, -0.33, 0.25], null, [Math.PI / 2 - 0.25, 0, 0]));
    return g;
  },
  cape() {
    const g = new THREE.Group();
    const cloth = new THREE.MeshLambertMaterial({ color: 0xa01020, side: THREE.DoubleSide });
    const c = mesh(new THREE.CylinderGeometry(0.3, 0.45, 0.85, 14, 1, true, Math.PI / 2 + 0.25, Math.PI - 0.5), cloth, [0, -0.42, -0.04]);
    g.add(c);
    g.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 16, Math.PI), mat(0xe0b020), [0, -0.02, 0], null, [Math.PI / 2, 0, Math.PI]));
    c.onBeforeRender = () => { c.rotation.x = 0.12 + Math.sin(performance.now() * 0.002) * 0.05; };
    return g;
  },
  wings() {
    const g = new THREE.Group(), m = mat(0xf4f4f8, { emissive: 0x202028 });
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(s * 0.1, -0.15, -0.3);
      w.rotation.set(0, s * -0.5, s * -0.3);
      for (let k = 0; k < 5; k++) w.add(mesh(sphere, m, [s * (0.12 + k * 0.1), 0.12 - k * 0.07, 0], [0.12, 0.3 - k * 0.03, 0.025], [0, 0, s * (0.3 + k * 0.15)]));
      g.add(w);
      w.children[0].onBeforeRender = () => { w.rotation.y = s * (-0.5 + Math.sin(performance.now() * 0.003) * 0.12); };
    }
    return g;
  },
};
Object.assign(BUILD, EXTRA_BUILD);

// ---- The CREATOR cone (build 63) --------------------------------------------
// Only the game's maker can wear it (dev wrist menu: CONE). It is not in the
// shop. An upside-down cone balanced point-first on top of the head, with
// CREATOR written round it in gold. Others only see it on a player whose game
// says they are the developer (see main.js).
let _creatorTex;
export function buildCreatorCone() {
  if (!_creatorTex) {
    const c = document.createElement('canvas'); c.width = 1536; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#16100a'; g.fillRect(0, 0, 1536, 256);
    g.fillStyle = '#ffc830'; g.fillRect(0, 0, 1536, 14); g.fillRect(0, 158, 1536, 8);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = '#7a4a00';
    // three times round, so a whole word faces you from any side
    for (let i = 0; i < 3; i++) {
      const x = 256 + i * 512;
      g.font = 'bold 100px sans-serif'; g.strokeText('CREATOR', x, 88); g.fillText('CREATOR', x, 88);
      g.font = 'bold 54px sans-serif'; g.fillText('\u2605', x + 256, 88);
    }
    _creatorTex = new THREE.CanvasTexture(c); _creatorTex.colorSpace = THREE.SRGBColorSpace; _creatorTex.anisotropy = 4;
  }
  const g = new THREE.Group();
  const H = 2.3, R = 1.0;
  // wide end up, point down on the top of the head
  const side = new THREE.Mesh(new THREE.CylinderGeometry(R, 0.06, H, 32, 1, true), new THREE.MeshLambertMaterial({ map: _creatorTex, emissive: 0x2a1c00, side: THREE.DoubleSide }));
  side.position.y = 0.92 + H / 2; g.add(side);
  const lid = new THREE.Mesh(new THREE.CircleGeometry(R, 32), mat(0xffc830, { emissive: 0x4a3000 }));
  lid.rotation.x = -Math.PI / 2; lid.position.y = 0.92 + H; g.add(lid);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.07, 8, 32), mat(0xffd860, { emissive: 0x6a4800 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.92 + H; g.add(rim);
  const tip = new THREE.Mesh(sphere, mat(0xffc830, { emissive: 0x4a3000 })); tip.scale.setScalar(0.1); tip.position.y = 0.95; g.add(tip);
  side.rotation.y = -Math.PI / 3;   // one CREATOR straight over the face
  g.userData.creator = true;
  return g;
}
export const buildItem = (id) => (BUILD[id] ? BUILD[id]() : new THREE.Group());

// Put a set of accessories on a model (no-op if it's already wearing them).
export function dressModel(model, wear) {
  const sl = model?.slots;
  if (!sl) return;
  const key = SLOTS.map((s) => wear?.[s] || '').join('|') + (wear?.creator ? '|C' : '');
  if (model._accKey === key) return;
  for (const o of model._accObjs || []) o.parent?.remove(o);
  model._accObjs = [];
  model._accKey = key;
  if (wear?.creator) {   // the CREATOR cone takes the place of any hat
    const g = buildCreatorCone();
    g.position.copy(sl.hc); g.scale.setScalar(sl.hr); sl.head.add(g);
    model._accObjs.push(g);
  }
  for (const s of SLOTS) {
    const id = wear?.[s];
    if (!id || (s === 'hat' && wear?.creator)) continue;
    const g = buildItem(id);
    if (s === 'back' || s === 'suit') { g.position.copy(sl.neck); g.scale.setScalar(sl.sw / 0.3); sl.body.add(g); }
    else { g.position.copy(sl.hc); g.scale.setScalar(sl.hr); sl.head.add(g); }
    model._accObjs.push(g);
  }
}
