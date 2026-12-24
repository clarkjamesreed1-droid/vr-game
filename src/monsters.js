// HUSH: the monster ladder for Be the Monster. Each level is a different
// monster with its own ability, unlocked by escaping as a survivor.
// Saved on the headset (localStorage): how many times you escaped, and which
// monster you picked.
// Build 97: a monster unlocks once you have BOTH its escapes (`need`) AND its
// level (`lvl`) - not whichever comes first any more.
import { progress } from './progress.js';
export const MONSTER_SKINS = [
  { id: 'pale', level: 1, name: 'THE PALE ONE', need: 0, ability: 'No special ability', speed: 1, seeDark: false },
  { id: 'hag', level: 2, name: 'THE BOG HAG', need: 20, lvl: 3, ability: '+15% speed', speed: 1.15, seeDark: false },
  { id: 'watcher', level: 3, name: 'THE WATCHER', need: 40, lvl: 6, ability: 'Guitar smash (Y): pancakes the survivor in front of you. Sees in the dark', speed: 1, seeDark: true, smash: true },
  { id: 'hollow', level: 4, name: 'THE HOLLOW', need: 60, lvl: 9, ability: 'Trident: stab to impale. Scream (Y): freezes survivors nearby', speed: 1, seeDark: false, scream: true },
  { id: 'shade', level: 5, name: 'THE SHADE', need: 80, lvl: 12, ability: 'Shadow walk (Y): invisible for 6 seconds', speed: 1, seeDark: false, shadow: true },
  { id: 'screecher', level: 6, name: 'THE SCREECHER', need: 100, lvl: 15, ability: "Screech (Y): blurs everyone's vision for 6 seconds", speed: 1, seeDark: false, screech: true },
  { id: 'lurker', level: 7, name: 'THE LURKER', need: 150, lvl: 20, ability: 'Teleport (Y): vanish and reappear at a random spot', speed: 1, seeDark: false, teleport: true },
  { id: 'weaver', level: 8, name: 'THE WEAVER', need: 200, lvl: 25, ability: 'Web (Y): traps the survivor in front of you (no aiming)', speed: 1, seeDark: false, web: true },
  { id: 'scrapper', level: 9, name: 'THE SCRAPPER', need: 250, lvl: 30, ability: 'Junk throw (Y): pins the survivor in front of you under scrap', speed: 1, seeDark: false, web: true, junk: true },
];
const KEY_ESC = 'hush.escapes', KEY_SKIN = 'hush.monster';
const store = typeof localStorage !== 'undefined' ? localStorage : new Map();
const get = (k) => (store.getItem ? store.getItem(k) : store.get(k));
const set = (k, v) => (store.setItem ? store.setItem(k, String(v)) : store.set(k, String(v)));

export const skinById = (id) => MONSTER_SKINS.find((s) => s.id === id) || MONSTER_SKINS[0];
export const escapes = () => Math.max(0, parseInt(get(KEY_ESC) || '0', 10) || 0);
export const isUnlocked = (skin, esc = escapes(), lvl = progress.level) => esc >= skin.need && lvl >= (skin.lvl ?? 1);
// One more escape. Returns the monsters this escape unlocked (usually none).
export function addEscape() {
  const before = escapes(), lvl = progress.level;
  set(KEY_ESC, before + 1);
  return MONSTER_SKINS.filter((s) => s.need === before + 1 && lvl >= (s.lvl ?? 1));   // (only if you already have the level)
}
export function setEscapes(n) { set(KEY_ESC, Math.max(0, n | 0)); }
// Your monster: the one you picked, if it's unlocked (else the pale one).
export function mySkin() {
  const s = skinById(get(KEY_SKIN) || 'pale');
  return isUnlocked(s) ? s : MONSTER_SKINS[0];
}
// Pick a monster. Returns false if it's still locked.
export function selectSkin(id) {
  const s = skinById(id);
  if (!isUnlocked(s)) return false;
  set(KEY_SKIN, s.id);
  return true;
}
// Monsters a new level just unlocked (you already had the escapes).
export const unlockedByLevel = (lvl, esc = escapes()) => MONSTER_SKINS.filter((s) => s.lvl === lvl && esc >= s.need);
