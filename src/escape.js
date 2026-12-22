// HUSH: ESCAPE THE MONSTERS (build 71). One hub portal for every mode where
// you can only run from AI monsters (nobody plays the monster):
// the Forest, Escape the Carnival and (build 72) Escape Grandma's House.
//
// Flow:  stand in the portal -> 10 s countdown (friends who step in come
//        along, 4 players max) -> the VOTE ROOM: poke a poster (10 s) ->
//        everyone in the group goes to the winning mode together.
//
// Multiplayer: everyone standing in the portal says so ({t:'eb', k:'in'}).
// The group is the first 4 ids in order; the smallest one LEADS: it sends the
// countdown and then 'go' with the group. In the vote room every player sends
// their vote to everyone; the leader runs the clock and sends the pick.
// If the leader's message never comes, you go on your own after 2 s.
// (Field `f` is the sender id from the network layer, so it isn't used here.)
import * as THREE from '../lib/three/three.module.js';
import { makePoster, POSTER_W, POSTER_H, POSTER_Y } from './lobby.js';

export const ESC_ORIGIN = new THREE.Vector3(-400, 0, -1000);
export const BOARD_TIME = 10, VOTE_TIME = 10, PICK_SHOW = 2.5, MAX_GROUP = 4;
const SEEN_FOR = 1.5;     // a boarder counts this long after their last 'in'
const LATE = 2;           // no word from the leader this long after 0: go anyway
export const ESC_MODES = [
  { id: 'forest', label: 'THE FOREST', icon: 'forest' },
  { id: 'carn', label: 'THE CARNIVAL', icon: 'carnival' },
  { id: 'granny', label: "GRANDMA'S HOUSE", icon: 'granny' },
  { id: 'nvac', label: 'NO VACANCY', icon: 'nvac' },   // build 100: hide in wardrobes and under beds
];

// ---- Pure helpers (unit-tested) ---------------------------------------------------
// The group: boarders in id order, at most MAX_GROUP.
export function groupOf(ids, max = MAX_GROUP) { return [...new Set(ids)].sort().slice(0, max); }
// Votes from the group only: [count per mode].
export function tally(votes, group, n = ESC_MODES.length) {
  const c = new Array(n).fill(0);
  for (const [id, o] of votes) if (group.includes(id) && o >= 0 && o < n) c[o]++;
  return c;
}
// Most votes wins; a tie (or no votes) is random among the top.
export function winnerOf(counts, random = Math.random) {
  const max = Math.max(...counts);
  const top = counts.map((n, i) => (n === max ? i : -1)).filter((i) => i >= 0);
  return top[Math.min(top.length - 1, Math.floor(random() * top.length))];
}

// ---- Drawing helpers ------------------------------------------------------------------
function canvasPlane(w, h, px = 512) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  let key = '';
  m.text = (lines, colors = []) => {
    const k = lines.join('|');
    if (k === key) return; key = k;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(10,4,4,0.85)'; g.fillRect(0, 0, c.width, c.height);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const rows = lines.length;
    lines.forEach((t, i) => {
      const big = i === 0 ? 1 : 0.6;
      let size = Math.round(c.height / rows * 0.62 * big);
      do { g.font = `bold ${size}px sans-serif`; size -= 2; } while (g.measureText(t).width > c.width - 24 && size > 8);
      g.fillStyle = colors[i] || '#f2e6b0';
      g.fillText(t, c.width / 2, c.height * (i + 0.5) / rows);
    });
    tex.needsUpdate = true;
  };
  return m;
}

// The countdown sign and a glowing floor patch in front of the hub portal.
// (x, z): the portal in the hub group's local space; it faces +z.
export function buildBoardSpot(hubGroup, x, z) {
  const glowM = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.35, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), glowM);
  glow.rotation.x = -Math.PI / 2; glow.position.set(x, 0.02, z + 0.95);
  const sign = canvasPlane(2.2, 0.75);
  sign.position.set(x, 4.75, z + 0.06);
  sign.text(['STAND IN THE PORTAL', 'Wait 10 s · up to 4 players'], ['#ff8060', '#f2e6b0']);
  hubGroup.add(glow, sign);
  return {
    glowM, sign,
    tick(t, on) { glowM.opacity = on ? 0.55 + 0.25 * Math.sin(t * 8) : 0.25 + 0.1 * Math.sin(t * 2); },
  };
}

// The vote room: a dark concrete room with 4 posters and a door back to the hub.
const HALF = 5, HEIGHT = 4;
export function buildEscapeRoom(scene) {
  const O = ESC_ORIGIN;
  const group = new THREE.Group(); group.position.copy(O); group.visible = false; scene.add(group);
  const colliders = [];
  const box = (x0, y0, z0, x1, y1, z1, mat) => {
    colliders.push({ min: new THREE.Vector3(O.x + x0, O.y + y0, O.z + z0), max: new THREE.Vector3(O.x + x1, O.y + y1, O.z + z1) });
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); group.add(m);
  };
  const wall = new THREE.MeshLambertMaterial({ color: 0x5a4c44 });
  const T = 0.3;
  box(-HALF, -1, -HALF, HALF, 0, HALF, new THREE.MeshLambertMaterial({ color: 0x2a2420 }));
  box(-HALF, HEIGHT, -HALF, HALF, HEIGHT + 0.3, HALF, new THREE.MeshLambertMaterial({ color: 0x1a1614 }));
  box(-HALF - T, 0, -HALF - T, HALF + T, HEIGHT, -HALF, wall);
  box(-HALF - T, 0, HALF, HALF + T, HEIGHT, HALF + T, wall);
  box(-HALF - T, 0, -HALF, -HALF, HEIGHT, HALF, wall);
  box(HALF, 0, -HALF, HALF + T, HEIGHT, HALF, wall);
  // Blood smears and scratch marks on the walls.
  const smear = new THREE.MeshBasicMaterial({ color: 0x4a0606 });
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2 + Math.random() * 0.6, 0.05 + Math.random() * 0.5), smear);
    const side = i % 3;
    if (side === 0) { m.position.set(-HALF + 0.02, 0.4 + Math.random() * 2, -3 + Math.random() * 6); m.rotation.y = Math.PI / 2; }
    else if (side === 1) { m.position.set(HALF - 0.02, 0.4 + Math.random() * 2, -3 + Math.random() * 6); m.rotation.y = -Math.PI / 2; }
    else { m.position.set(-4 + Math.random() * 8, 0.2 + Math.random() * 0.6, HALF - 0.02); m.rotation.y = Math.PI; }
    m.rotation.z = Math.random() * 3; group.add(m);
  }
  const light = new THREE.PointLight(0xff5040, 3, 16); light.position.set(0, HEIGHT - 0.6, 0); group.add(light);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff8070 }));
  bulb.position.copy(light.position); group.add(bulb);
  group.add(new THREE.AmbientLight(0x806060, 2.2));
  const posterLight = new THREE.PointLight(0xffd0b0, 6, 9); posterLight.position.set(0, 3.2, -HALF + 2.2); group.add(posterLight);

  const wallZ = -HALF + 0.01;
  const posters = ESC_MODES.map((_, i) => {
    const p = makePoster();
    p.material.emissive.setHex(0xb0a090); // lit up: the room is dark
    p.position.set((i - (ESC_MODES.length - 1) / 2) * 1.6, POSTER_Y, wallZ);
    group.add(p);
    return p;
  });
  const header = canvasPlane(5, 0.9);
  header.position.set(0, 2.75, wallZ + 0.01); group.add(header);
  // Door back to the hub (south wall).
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.3), new THREE.MeshBasicMaterial({ color: 0x406080, transparent: true, opacity: 0.7 }));
  exit.position.set(0, 1.15, HALF - 0.02); exit.rotation.y = Math.PI; group.add(exit);
  const exitSign = canvasPlane(1.6, 0.4, 256);
  exitSign.position.set(0, 2.55, HALF - 0.03); exitSign.rotation.y = Math.PI; exitSign.text(['BACK TO HUB']); group.add(exitSign);

  let flick = 0;
  return {
    group, colliders, posters, header,
    spot(i) { return new THREE.Vector3(O.x + (i - 1.5) * 1.3, 0, O.z + 1.5); },
    showVotes(counts, mine) {
      posters.forEach((p, i) => {
        const key = `${counts[i]}|${mine === i}`;
        if (p.userData.key !== key) { p.userData.key = key; p.draw(ESC_MODES[i], counts[i], mine === i); }
      });
    },
    atExit(head) { return Math.abs(head.x - O.x) < 0.7 && head.z > O.z + HALF - 0.5; },
    posterAt(hand, r) {
      const lx = hand.x - O.x, ly = hand.y - O.y, lz = hand.z - O.z;
      if (lz > -HALF + r + 0.05) return -1;
      for (let i = 0; i < posters.length; i++) {
        if (Math.abs(lx - posters[i].position.x) < POSTER_W / 2 && Math.abs(ly - POSTER_Y) < POSTER_H / 2) return i;
      }
      return -1;
    },
    tick(dt) { flick -= dt; if (flick < 0) { flick = 0.1 + Math.random() * 2; light.intensity = Math.random() < 0.15 ? 0.6 : 3; } },
  };
}

// ---- The logic ------------------------------------------------------------------------
// host: { send(m), myId(), sound, hud, pulse(s, ms), enter() (switch to the vote room),
//         teleport(p), go(modeId), goHub() }
export class EscapeQueue {
  constructor(room, spot, host) {
    this.room = room; this.spotFx = spot; this.h = host;
    this.boarders = new Map();  // id -> seconds since their last 'in'
    this.left = null;           // countdown (null: nobody in the portal)
    this.inPortal = false;
    this.sendT = 0;
    this.phase = 'hub';         // 'hub' | 'vote' | 'pick'
    this.group = [];
    this.votes = new Map();
    this.myVote = -1;
    this.lastPoke = [-1, -1];
  }

  get me() { return this.h.myId(); }
  get leader() { return this.group[0] === this.me; }

  onMessage(m) {
    const from = m.f;
    if (m.t === 'eb') {
      if (m.k === 'in') this.boarders.set(from, 0);
      else if (m.k === 'out') this.boarders.delete(from);
      else if (m.k === 't' && this.inPortal && this.phase === 'hub' && from === this.boardGroup()[0]) this.left = m.left;
      else if (m.k === 'go' && this.phase === 'hub' && Array.isArray(m.group) && m.group.includes(this.me)) this.startVote(m.group);
    } else if (m.t === 'ev') {
      if (!this.group.includes(from)) return;
      if (m.k === 'v') this.votes.set(from, m.o);
      else if (m.k === 'out') { this.group = this.group.filter((id) => id !== from); this.votes.delete(from); }
      else if (m.k === 't' && this.phase === 'vote' && from === this.group[0]) this.left = m.left;
      else if (m.k === 'pick' && this.phase === 'vote') this.pick(m.o);
    }
  }

  boardGroup() { return groupOf([...this.boarders.keys(), ...(this.inPortal ? [this.me] : [])]); }

  // In the hub, every frame. inPortal: is your head in the portal?
  updateHub(dt, t, inPortal) {
    for (const [id, a] of this.boarders) { if (a + dt > SEEN_FOR) this.boarders.delete(id); else this.boarders.set(id, a + dt); }
    if (inPortal !== this.inPortal) {
      this.inPortal = inPortal;
      this.h.send({ t: 'eb', k: inPortal ? 'in' : 'out' });
      this.sendT = 0.5;
      if (inPortal) { this.left = BOARD_TIME; this.h.sound.chime(); this.h.pulse(0.5, 100); }
      else { this.left = null; this.spotFx.sign.text(['STAND IN THE PORTAL', 'Wait 10 s · up to 4 players'], ['#ff8060', '#f2e6b0']); }
    }
    this.spotFx.tick(t, inPortal || this.boarders.size > 0);
    if (!inPortal) {
      if (this.boarders.size) this.spotFx.sign.text([`${this.boarders.size} WAITING`, 'Step in to come along'], ['#ffb040', '#f2e6b0']);
      return null;
    }
    const group = this.boardGroup();
    const mine = group.includes(this.me), lead = group[0] === this.me;
    if ((this.sendT -= dt) <= 0) {
      this.sendT = 0.4;
      this.h.send({ t: 'eb', k: 'in' });
      if (lead) this.h.send({ t: 'eb', k: 't', left: this.left });
    }
    if (!mine) { this.spotFx.sign.text(['FULL', `${MAX_GROUP} players max - wait`], ['#ff6040', '#f2e6b0']); return null; }
    const before = Math.ceil(this.left);
    this.left -= dt;
    if (Math.ceil(this.left) !== before && this.left > 0) {
      this.h.sound.beep(this.left < 3.5 ? 990 : 660, 0.1, 0.12);
      this.h.hud.announce([String(Math.ceil(this.left)), `${group.length}/${MAX_GROUP} players · step out to cancel`], 1.1, '#ff6040');
    }
    this.spotFx.sign.text([this.left > 0 ? String(Math.ceil(this.left)) : 'GO!', `${group.length}/${MAX_GROUP} PLAYERS`], ['#ff5030', '#f2e6b0']);
    if (lead && this.left <= 0) { this.h.send({ t: 'eb', k: 'go', group }); this.startVote(group); return 'vote'; }
    if (!lead && this.left <= -LATE) { this.startVote([this.me]); return 'vote'; }
    return this.phase === 'vote' ? 'vote' : null;
  }

  startVote(group) {
    this.group = group.slice(0, MAX_GROUP);
    this.phase = 'vote'; this.left = VOTE_TIME; this.votes = new Map(); this.myVote = -1; this.sendT = 0;
    this.inPortal = false; this.boarders.clear();
    this.spotFx.sign.text(['STAND IN THE PORTAL', 'Wait 10 s · up to 4 players'], ['#ff8060', '#f2e6b0']);
    this.h.enter();
    this.room.group.visible = true;
    this.room.posters.forEach((p) => { p.userData.key = ''; });
    this.h.teleport(this.room.spot(Math.max(0, this.group.indexOf(this.me))));
    this.h.hud.announce(['ESCAPE THE MONSTERS', 'Poke a poster to vote', `${this.group.length} player${this.group.length > 1 ? 's' : ''} in your group`], 4, '#ff8060');
  }

  pick(o) {
    if (this.phase !== 'vote') return;
    this.phase = 'pick'; this.picked = o; this.left = PICK_SHOW;
    this.room.header.text([ESC_MODES[o].label, 'GET READY...'], ['#ff5030', '#f2e6b0']);
    this.h.sound.chime();
  }

  // In the vote room, every frame. hands: [{pos, r}|null]. head: world.
  updateVote(dt, hands, head) {
    this.room.tick(dt);
    if (this.room.atExit(head)) { this.h.send({ t: 'ev', k: 'out' }); this.leave(); this.h.goHub(); return; }
    if (this.phase === 'pick') {
      if ((this.left -= dt) <= 0) { const id = ESC_MODES[this.picked].id; this.leave(); this.h.go(id); }
      return;
    }
    hands.forEach((hd, i) => {
      if (!hd) return;
      const idx = this.room.posterAt(hd.pos, hd.r);
      if (idx >= 0 && idx !== this.lastPoke[i] && idx !== this.myVote) {
        this.myVote = idx; this.votes.set(this.me, idx);
        this.h.send({ t: 'ev', k: 'v', o: idx });
        this.h.pulse(0.6, 60); this.h.sound.beep(990, 0.08, 0.12);
      }
      this.lastPoke[i] = idx;
    });
    // Everyone repeats their vote now and then (a lost message isn't lost for long).
    if ((this.sendT -= dt) <= 0) {
      this.sendT = 0.5;
      if (this.myVote >= 0) this.h.send({ t: 'ev', k: 'v', o: this.myVote });
      if (this.leader) this.h.send({ t: 'ev', k: 't', left: this.left });
    }
    this.left -= dt;
    const counts = tally(this.votes, this.group);
    this.room.showVotes(counts, this.myVote);
    this.room.header.text(['VOTE: ESCAPE', `Poke a poster   ${Math.max(0, Math.ceil(this.left))}`], ['#ff5030', '#f2e6b0']);
    // Everyone voted: no need to wait the whole 10 s.
    const all = this.group.every((id) => this.votes.has(id));
    if (this.leader && (this.left <= 0 || (all && this.left < VOTE_TIME - 2))) {
      const o = winnerOf(counts);
      this.h.send({ t: 'ev', k: 'pick', o });
      this.pick(o);
    } else if (!this.leader && this.left <= -LATE) this.pick(winnerOf(counts));
  }

  leave() {
    this.phase = 'hub'; this.group = []; this.votes = new Map(); this.left = null; this.inPortal = false;
    this.room.group.visible = false;
  }
}
