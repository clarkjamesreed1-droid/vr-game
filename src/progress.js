// HUSH: levels, XP, salvage parts and gear upgrades (build 88).
// Saved on the headset (localStorage), like escapes and coins.
//
//   XP     comes from salvage you bank at the workbench (and a little from
//          escaping a round). It only goes up; it sets your LEVEL.
//   PARTS  are what you salvaged, by rarity. You spend them on upgrades.
//   LEVEL  gives perks (see PERKS), unlocks monsters (monsters.js `lvl`) and
//          shows on your name tag (bronze at 10, silver at 20, gold at 30).

export const RARITIES = ['common', 'uncommon', 'rare', 'core'];
export const PART_XP = { common: 5, uncommon: 15, rare: 40, core: 120 };
export const ESCAPE_XP = 25;
export const MAX_LEVEL = 100;   // build 95: The Deep (the mines) opens at level 100

// XP needed to go from `level` to `level + 1`: quick at first, a grind later.
export function xpToNext(level) {
  if (level <= 5) return 150;
  if (level <= 10) return 450;
  if (level <= 20) return 1200;
  if (level <= 30) return 2700;
  return 3500;   // build 95: levels 31-100 (the deeper mines pay much more)
}
// Total XP -> { level, into (XP into this level), need (XP for the next) }.
export function levelFromXp(xp) {
  let level = 1, left = Math.max(0, xp | 0);
  while (level < MAX_LEVEL && left >= xpToNext(level)) { left -= xpToNext(level); level++; }
  return { level, into: left, need: level >= MAX_LEVEL ? 0 : xpToNext(level) };
}
export const xpForLevel = (level) => { let x = 0; for (let l = 1; l < level; l++) x += xpToNext(l); return x; };

// Perks you get by leveling (you keep them).
export const PERKS = [
  { level: 2, id: 'sight', name: 'PART SIGHT', text: 'See salvage parts through walls when close' },
  { level: 3, id: 'bag1', name: 'BIGGER BAG', text: 'Carry 4 more parts' },
  { level: 4, id: 'quiet', name: 'SOFT HANDS', text: 'Smashing is 20% quieter' },
  { level: 5, id: 'tv', name: 'TVS & VENDING', text: 'Tougher junk with better parts' },
  { level: 6, id: 'heart', name: 'HEARTBEAT', text: 'Feel a heartbeat when a monster is near' },
  { level: 8, id: 'back', name: 'THE BACK LOT', text: 'Darker junk at the back: rarer parts, louder' },
  { level: 9, id: 'second', name: 'SECOND CHANCE', text: 'Once per trip: break free when caught' },
  { level: 10, id: 'crowbar', name: 'CROWBAR', text: 'Every hit does double damage' },
  { level: 12, id: 'bag2', name: 'EVEN BIGGER BAG', text: 'Carry 4 more parts' },
  { level: 15, id: 'safes', name: 'SAFES', text: 'Safes: very rare parts, very loud. Sanity never drops below 25' },
];
export const perksAt = (level) => PERKS.filter((p) => p.level <= level);
export const hasPerk = (level, id) => PERKS.some((p) => p.id === id && p.level <= level);
export const nameplateTier = (level) => (level >= 30 ? 'gold' : level >= 20 ? 'silver' : level >= 10 ? 'bronze' : null);
export const TIER_COLOR = { bronze: '#d08a40', silver: '#d8e0ec', gold: '#ffc830' };

// Gear you upgrade at the workbench with parts (5 tiers each).
export const GEAR = [
  { id: 'bag', name: 'POCKETS', text: '+2 parts carried per tier' },
  { id: 'pack', name: 'BACKPACK', text: 'Holds 1 more ore per level (level 1 is free: 2 ores)', shop: true },   // build 95: bought with coins at the shop
  { id: 'gloves', name: 'GLOVES', text: 'Hit harder: break junk faster' },
  { id: 'boots', name: 'BOOTS', text: 'Quieter: smashing fills the noise meter slower' },
  { id: 'heart', name: 'HEART', text: 'Sanity drains 10% slower per tier' },
];
export const MAX_TIER = 5;
// Parts to go from tier t-1 to tier t.
export function tierCost(t) {
  return { common: 8 * t, uncommon: 3 * t, rare: Math.max(0, t - 2) * 2, core: t === MAX_TIER ? 1 : 0 };
}

const store = typeof localStorage !== 'undefined' ? localStorage : new Map();
const get = (k) => (store.getItem ? store.getItem(k) : store.get(k));
const set = (k, v) => (store.setItem ? store.setItem(k, String(v)) : store.set(k, String(v)));
const KEY = 'hush.salvage';

function load() {
  try {
    const d = JSON.parse(get(KEY) || '{}');
    return {
      xp: Math.max(0, d.xp | 0),
      parts: Object.fromEntries(RARITIES.map((r) => [r, Math.max(0, d.parts?.[r] | 0)])),
      gear: Object.fromEntries(GEAR.map((g) => [g.id, Math.min(MAX_TIER, Math.max(0, d.gear?.[g.id] | 0))])),
      items: { immunity: Math.max(0, d.items?.immunity | 0), magnet: d.items?.magnet ? 1 : 0 },
    };
  } catch { return { xp: 0, parts: Object.fromEntries(RARITIES.map((r) => [r, 0])), gear: Object.fromEntries(GEAR.map((g) => [g.id, 0])), items: { immunity: 0, magnet: 0 } }; }
}
let state = load();
const save = () => set(KEY, JSON.stringify(state));

export const progress = {
  get xp() { return state.xp; },
  get level() { return levelFromXp(state.xp).level; },
  get parts() { return { ...state.parts }; },
  tier: (id) => state.gear[id] || 0,
  // Add XP. Returns the levels gained (with the perks each one gave).
  addXp(n) {
    const before = this.level;
    state.xp += Math.max(0, n | 0); save();
    const after = this.level, ups = [];
    for (let l = before + 1; l <= after; l++) ups.push({ level: l, perks: PERKS.filter((p) => p.level === l) });
    return ups;
  },
  // Bank a bag of parts: { common: 3, rare: 1, ... } -> { xp, ups }.
  bank(bag) {
    let xp = 0;
    for (const r of RARITIES) { const n = Math.max(0, bag[r] | 0); state.parts[r] += n; xp += n * PART_XP[r]; }
    save();
    return { xp, ups: this.addXp(xp) };
  },
  canUpgrade(id) {
    const t = this.tier(id) + 1;
    if (t > MAX_TIER) return false;
    const c = tierCost(t);
    return RARITIES.every((r) => state.parts[r] >= c[r]);
  },
  upgrade(id) {
    if (!this.canUpgrade(id)) return false;
    const c = tierCost(this.tier(id) + 1);
    for (const r of RARITIES) state.parts[r] -= c[r];
    state.gear[id]++; save();
    return true;
  },
  // Bag size: 8, +4 at level 3 and 12, +2 per BAG tier.
  bagSize() { const l = this.level; return 8 + (hasPerk(l, 'bag1') ? 4 : 0) + (hasPerk(l, 'bag2') ? 4 : 0) + 2 * this.tier('bag'); },
  // Build 92: boxes the backpack holds: 2 with the free level 1 pack, +1 per upgrade.
  packSize() { return 2 + this.tier('pack'); },
  hitPower() { return (hasPerk(this.level, 'crowbar') ? 2 : 1) * (1 + 0.25 * this.tier('gloves')); },
  noiseMul() { return (hasPerk(this.level, 'quiet') ? 0.8 : 1) * (1 - 0.1 * this.tier('boots')); },
  sanityDrainMul() { return 1 - 0.1 * this.tier('heart'); },
  sanityFloor() { return hasPerk(this.level, 'safes') ? 25 : 0; },
  // For tests / the dev room.
  // Build 95: things from the coin shop.
  get immunity() { return state.items.immunity; },
  get magnet() { return !!state.items.magnet; },
  addImmunity(n = 1) { state.items.immunity += n; save(); },
  useImmunity() { if (state.items.immunity <= 0) return false; state.items.immunity--; save(); return true; },
  setMagnet() { state.items.magnet = 1; save(); },
  raiseTier(id) { if (this.tier(id) >= MAX_TIER) return false; state.gear[id]++; save(); return true; },
  reset(d = {}) { state = { xp: 0, parts: Object.fromEntries(RARITIES.map((r) => [r, 0])), gear: Object.fromEntries(GEAR.map((g) => [g.id, 0])), items: { immunity: 0, magnet: 0 }, ...d }; save(); },
};
