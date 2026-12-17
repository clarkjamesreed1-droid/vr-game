// HUSH: the monster ladder for Be the Monster. Each level is a different
// monster with its own ability, unlocked by escaping as a survivor.
// Saved on the headset (localStorage): how many times you escaped, and which
// monster you picked.
export const MONSTER_SKINS = [
  { id: 'pale', level: 1, name: 'THE PALE ONE', need: 0, ability: 'No special ability', speed: 1, seeDark: false },
  { id: 'hag', level: 2, name: 'THE BOG HAG', need: 20, ability: '+15% speed', speed: 1.15, seeDark: false },
  { id: 'watcher', level: 3, name: 'THE WATCHER', need: 40, ability: 'Immune to lights out', speed: 1, seeDark: true },
  { id: 'hollow', level: 4, name: 'THE HOLLOW', need: 60, ability: 'Scream (A/X): freezes survivors nearby', speed: 1, seeDark: false, scream: true },
  { id: 'shade', level: 5, name: 'THE SHADE', need: 80, ability: 'Shadow walk (A/X): invisible for 6 seconds', speed: 1, seeDark: false, shadow: true },
  { id: 'screecher', level: 6, name: 'THE SCREECHER', need: 100, ability: "Screech (A/X): blurs everyone's vision for 6 seconds", speed: 1, seeDark: false, screech: true },
  { id: 'lurker', level: 7, name: 'THE LURKER', need: 150, ability: 'Teleport (A/X): vanish and reappear at a random spot', speed: 1, seeDark: false, teleport: true },
  { id: 'weaver', level: 8, name: 'THE WEAVER', need: 200, ability: 'Web (A/X): traps the survivor in front of you (no aiming)', speed: 1, seeDark: false, web: true },
];
const KEY_ESC = 'hush.escapes', KEY_SKIN = 'hush.monster';
const store = typeof localStorage !== 'undefined' ? localStorage : new Map();
const get = (k) => (store.getItem ? store.getItem(k) : store.get(k));
const set = (k, v) => (store.setItem ? store.setItem(k, String(v)) : store.set(k, String(v)));

export const skinById = (id) => MONSTER_SKINS.find((s) => s.id === id) || MONSTER_SKINS[0];
export const escapes = () => Math.max(0, parseInt(get(KEY_ESC) || '0', 10) || 0);
export const isUnlocked = (skin, esc = escapes()) => esc >= skin.need;
// One more escape. Returns the monsters this escape unlocked (usually none).
export function addEscape() {
  const before = escapes();
  set(KEY_ESC, before + 1);
  return MONSTER_SKINS.filter((s) => s.need === before + 1);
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
