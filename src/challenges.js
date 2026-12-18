// Daily challenges: 3 goals a day (the same for everyone on the same date),
// each paying coins once. Progress is saved on this headset and starts over
// at midnight. The board on the hall's back wall shows them.
import * as THREE from '../lib/three/three.module.js';

export const POOL = [
  { id: 'rounds', text: 'Play 3 Be the Monster rounds', goal: 3, coins: 15, ev: 'round' },
  { id: 'escape', text: 'Escape through the gate 2 times', goal: 2, coins: 25, ev: 'escape' },
  { id: 'scrolls', text: 'Collect 6 scrolls or keys', goal: 6, coins: 20, ev: 'scroll' },
  { id: 'catch', text: 'Catch 3 survivors as the monster', goal: 3, coins: 25, ev: 'kill' },
  { id: 'survive', text: 'Survive or escape a round', goal: 1, coins: 20, ev: 'win' },
  { id: 'squish', text: 'Get squished in the press 3 times', goal: 3, coins: 15, ev: 'squish' },
  { id: 'burn', text: 'Walk into the furnace 2 times', goal: 2, coins: 10, ev: 'burn' },
  { id: 'vents', text: 'Escape the Vents with all 3 orbs', goal: 1, coins: 20, ev: 'vents' },
  { id: 'boo', text: 'BOO 3 times as a ghost', goal: 3, coins: 15, ev: 'boo' },
  { id: 'flicker', text: 'Flicker the lights 2 times as a ghost', goal: 2, coins: 10, ev: 'flicker' },
  { id: 'hotelshot', text: 'Shoot 3 hiders at the hotel', goal: 3, coins: 20, ev: 'hotelshot' },
  { id: 'hotelwin', text: 'Win a hotel hide & seek game', goal: 1, coins: 20, ev: 'hotelwin' },
  { id: 'taunt', text: 'Taunt 5 times as a hotel hider', goal: 5, coins: 15, ev: 'taunt' },
  { id: 'slide', text: 'Go down the hotel water slide 3 times', goal: 3, coins: 10, ev: 'slide' },
  { id: 'hotelwalk', text: 'Sneak 100 m as a hider in one game', goal: 1, coins: 15, ev: 'hotelwalk' },
  { id: 'infect', text: 'Infect 2 players', goal: 2, coins: 25, ev: 'infect' },
  { id: 'notinfected', text: 'Win Infection without being infected', goal: 1, coins: 30, ev: 'infectwin' },
  { id: 'buy', text: 'Buy something in the item shop', goal: 1, coins: 10, ev: 'buy' },
];
export const PER_DAY = 3;
export const ALL_DONE_BONUS = 25;

export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Same 3 challenges for a given date (a simple hash of the date picks them).
export function picksFor(key) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const order = POOL.map((c, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    const j = h % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, PER_DAY).map((i) => POOL[i]);
}

// store: { get(key), set(key, value) } (localStorage in the game).
export class Daily {
  constructor(store, now = () => new Date()) {
    this.store = store;
    this.now = now;
    this.load();
  }

  load() {
    const key = dateKey(this.now());
    let s = null;
    try { s = JSON.parse(this.store.get('hush.daily') || 'null'); } catch { s = null; }
    if (!s || s.date !== key) s = { date: key, progress: {}, done: {}, bonus: false };
    this.state = s;
    this.list = picksFor(key);
  }

  save() { this.store.set('hush.daily', JSON.stringify(this.state)); }

  // Something happened. Returns [{ challenge, coins }] newly finished (plus
  // the all-done bonus as { bonus: true, coins }).
  track(ev, n = 1) {
    if (dateKey(this.now()) !== this.state.date) this.load(); // a new day
    const out = [];
    for (const c of this.list) {
      if (c.ev !== ev || this.state.done[c.id]) continue;
      const p = Math.min(c.goal, (this.state.progress[c.id] || 0) + n);
      this.state.progress[c.id] = p;
      if (p >= c.goal) { this.state.done[c.id] = true; out.push({ challenge: c, coins: c.coins }); }
    }
    if (out.length && !this.state.bonus && this.list.every((c) => this.state.done[c.id])) {
      this.state.bonus = true;
      out.push({ bonus: true, coins: ALL_DONE_BONUS });
    }
    if (out.length || this.list.some((c) => c.ev === ev)) this.save();
    return out;
  }

  rows() {
    return this.list.map((c) => ({ text: c.text, coins: c.coins, have: this.state.progress[c.id] || 0, goal: c.goal, done: !!this.state.done[c.id] }));
  }
}

// The board: a framed panel that redraws when progress changes.
export function makeBoard(width = 3.2, height = 1.9) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = Math.round(1024 * height / width);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, height + 0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0x3a2a14, roughness: 0.8 }));
  frame.position.z = -0.03;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex }));
  group.add(frame, face);
  group.draw = (rows, until) => {
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    g.fillStyle = '#141008'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffd040'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center';
    g.fillText('DAILY CHALLENGES', W / 2, 78);
    g.fillStyle = '#a09070'; g.font = '30px sans-serif';
    g.fillText(`New ones in ${until} · finish all 3 for +${ALL_DONE_BONUS} bonus`, W / 2, 122);
    g.textAlign = 'left';
    rows.forEach((r, i) => {
      const y = 170 + i * 135;
      g.fillStyle = r.done ? '#1c3a1c' : '#2a2214'; g.fillRect(30, y, W - 60, 115);
      g.fillStyle = r.done ? '#60ff80' : '#f2e6b0'; g.font = 'bold 40px sans-serif';
      let s = 40; while (g.measureText(r.text).width > W - 320 && s > 22) { s -= 2; g.font = `bold ${s}px sans-serif`; }
      g.fillText((r.done ? '✔ ' : '') + r.text, 50, y + 50);
      // Progress bar.
      g.fillStyle = '#000'; g.fillRect(50, y + 72, W - 380, 24);
      g.fillStyle = r.done ? '#60ff80' : '#ffb020'; g.fillRect(50, y + 72, (W - 380) * Math.min(1, r.have / r.goal), 24);
      g.fillStyle = '#f2e6b0'; g.font = 'bold 34px sans-serif';
      g.fillText(`${r.have}/${r.goal}`, W - 315, y + 95);
      g.fillStyle = '#ffd040'; g.textAlign = 'right';
      g.fillText(r.done ? 'PAID' : `+${r.coins}`, W - 50, y + 50);
      g.textAlign = 'left';
    });
    tex.needsUpdate = true;
  };
  return group;
}

// "5h 12m" until the next midnight.
export function untilMidnight(d = new Date()) {
  const m = new Date(d); m.setHours(24, 0, 0, 0);
  const mins = Math.max(0, Math.round((m - d) / 60000));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}
