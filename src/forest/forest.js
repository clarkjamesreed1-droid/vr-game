// HUSH Forest: the game logic.
//
// Flow:  camp (the hunt starts in 15 s; walk back through the red door to
//        leave)  ->  hunt  ->  over (win or lose)  ->  back to camp.
//
// The hunt: one AI monster (the STALKER) roams the forest. It's blind: it
// finds you only by SOUND, your voice (the headset microphone) and your steps.
// The faster you move and the louder you talk, the further away it hears you;
// freeze and stay silent and it walks right past. When it hears you it charges
// on all fours, really fast. Touch = dead (climb a tree: it can't reach you up
// there, but it still hears you talk). The campers find 3 keys (glowing, with
// a beam of light above each),
// unlock the cage in the RANGER JAIL, and the prisoner follows the nearest
// camper. Get the prisoner out through the FOREST ROAD gate: everyone wins.
// Lose if every camper is caught, or if it gets the prisoner.
//
// Multiplayer: like Extreme Survival. The first player at camp LEADS the hunt
// (runs the monster and the prisoner and sends where they are 10 times a
// second); everyone at camp before the countdown ends comes along. Players
// tell the leader when they pick up a key, open the cage or die.
import * as THREE from '../../lib/three/three.module.js';
import { Walker } from '../ai.js';
import { makeStalker } from './stalker.js';
import { makeKey, pickKeyCells } from './forestmap.js';

export const CAMP_TIME = 15;      // countdown at camp before the hunt
export const MAX_CREW = 6;
export const KEYS_NEEDED = 3;
const RELEASE_TIME = 8;           // the monster waits this long at the start
export const STALK_SPEED = 2.88;  // m/s wandering (+20% in build 46)
export const CHASE_SPEED = 6.24;  // m/s charging (really fast; +20% in build 46)
// Hearing: it finds you ONLY by sound. Standing still and silent, it walks
// right past you (unless it bumps into you).
export const BUMP = 1.5;          // m: it notices you this close no matter what
export const QUIET_SPEED = 0.35;  // m/s: slower than this makes no sound
export const STEP_RANGE = 5;      // m of hearing per m/s you move (1 m/s -> 5 m)
export const STEP_MAX = 22;       // m: running flat out
export const VOICE_MIN = 6;       // m: a quiet word
export const VOICE_MAX = 36;      // m: a scream
// How far away it can hear someone (spd m/s, voice 0..1, up a tree?).
export function hearRange(spd, voice = 0, up = false) {
  const steps = up || spd < QUIET_SPEED ? 0 : Math.min(STEP_MAX, spd * STEP_RANGE);
  const talk = voice > 0.02 ? VOICE_MIN + (VOICE_MAX - VOICE_MIN) * voice : 0;
  return Math.max(steps, talk, up ? 0 : BUMP);
}
const TREE_SAFE = 2.6;            // your head this high above it: out of reach
const SEARCH_TIME = 5;            // looks around where it lost you
const PRISONER_SPEED = 3.3;
const SYNC_EVERY = 0.1;
const OVER_TIME = 8;

// host: scene, camera, hud, sound, loco, pulse, pulseBoth, world (buildForest),
//   setFog, jumpScare(after, skin), goHub(), earnCoins(n, why), handRadius(),
//   makePrisoner() -> model, mp: { on, id, send, name, players() } (optional)
export class Forest {
  constructor(host) {
    this.h = host;
    this.w = host.world;
    this.phase = 'off';
    this.mode = 'solo';
    this.rid = '';
    this.crew = [];
    this.dead = false;
    this.wins = parseInt(localStorage.getItem('hush.forestWins'), 10) || 0;
    this.keys = [];               // [{ i, pos, mesh, taken }]
    this.monster = null;
    this.prisoner = null;
    this.timers = [];
    this.preyPrev = new Map();
    // A head torch: it shines wherever you look (it's dark out there).
    this.torch = new THREE.SpotLight(0xfff2d8, 0, 20, 0.45, 0.6, 1.3);
    this.torch.visible = false;
    this.torch.position.set(0, 0.06, -0.05);
    this.torch.target.position.set(0, -0.6, -5);   // aimed a little down, at the path
    host.camera.add(this.torch, this.torch.target);
    // Beams of light over the keys / the jail / the gate (so you can find them).
    this.beams = [];
    // How much noise you make: your voice (microphone) and your steps.
    this.voice = 0;
    this.mySpd = 0;
    this.lastHead = null;
  }

  get active() { return this.phase !== 'off'; }
  get allowRespawn() { return this.phase === 'camp'; }
  get mp() { return this.h.mp?.on() ? this.h.mp : null; }
  get myId() { return this.h.mp?.id() || 'me'; }
  get place() { return this.phase === 'camp' ? 'camp' : 'run'; }
  get keyCount() { return this.keys.filter((k) => k.taken).length; }
  send(msg) { this.mp?.send({ ...msg, rid: this.rid }); }

  // ---- Phases -------------------------------------------------------------------
  enter() {
    this.w.group.visible = true;
    const mic = this.h.mic;
    if (mic && mic.state !== 'on') mic.start().then(() => {
      if (mic.state !== 'on' && this.active) this.h.hud.announce(['NO MICROPHONE', 'It can only hear your footsteps', 'Allow the mic on the page before ENTER VR'], 4, '#ffb040');
    });
    this.torch.visible = true;
    this.enterCamp(true);
  }

  enterCamp(first = false) {
    this.clearRun();
    this.phase = 'camp';
    this.mode = 'solo'; this.rid = ''; this.crew = []; this.dead = false;
    this.campT = CAMP_TIME;
    this.formT = 0;
    this.joiners = new Set([this.myId]);
    this.w.openCage(false); this.w.openGate(false); this.w.setKeysIn(0);
    this.h.setFog(3, 16);   // you can barely see (like the Be the Monster maps)
    this.teleport(this.w.spawns[Math.floor(Math.random() * this.w.spawns.length)]);
    // Join a hunt that's about to start, or start the countdown for one.
    const f = this.forming && performance.now() - this.forming.at < 1500 ? this.forming : null;
    if (f && this.mp) this.follow(f);
    else if (this.mp) { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.leader = this.myId; }
    if (first) this.h.hud.announce(['THE FOREST', 'Find 3 keys · free the prisoner · bring them to the road', 'It is blind. It HEARS you: talking and walking. Hush.'], 6, '#b8e0a0');
  }

  follow(f) {
    this.mode = 'follower'; this.rid = f.rid; this.leader = f.leader; this.campT = f.left;
    this.send({ t: 'fo_join' });
  }

  // keyCells: where the 3 keys are, [[x, y], ...] grid cells (the leader picks).
  startHunt(keyCells) {
    this.phase = 'run';
    this.time = 0;
    this.dead = false;
    this.release = RELEASE_TIME;
    this.syncT = 0;
    this.timers = [];
    this.alive = new Map(this.crew.map((id) => [id, true]));
    this.preyPrev = new Map();
    this.opened = false;
    this.ended = false;
    this.lastTouch = [-1, -1];
    this.h.setFog(2.5, 14);
    // Keys.
    // No beams: the keys only glow faintly. Search the forest.
    this.keys = keyCells.map((cell, i) => {
      const pos = this.w.keyPos(cell);
      const mesh = makeKey();
      mesh.position.copy(pos);
      this.h.scene.add(mesh);
      return { i, pos, mesh, taken: false };
    });
    // The monster (everyone draws it; the leader moves it).
    const model = makeStalker(1);
    model.addTo(this.h.scene);
    this.monster = {
      model, ai: new Walker(this.w.grid, this.w.monsterSpawn, 1), goal: this.w.monsterSpawn.clone(),
      heading: new THREE.Vector3(0, 0, 1), state: 'wait', target: null, lastSeen: null, searchT: 0, wander: null, hunting: null,
      growlT: 0, step: this.h.sound.attachSkitter?.(model.root),
    };
    // The prisoner, locked in the cage.
    const pm = this.h.makePrisoner();
    pm.addTo(this.h.scene);
    this.prisoner = { model: pm, ai: new Walker(this.w.grid, this.w.cage.prisonerPos, PRISONER_SPEED), goal: this.w.cage.prisonerPos.clone(), heading: new THREE.Vector3(0, 0, 1), state: 'caged', follow: null };
    this.prisoner.ai.heading.set(0, 0, 1);
    this.h.hud.announce(['THE HUNT BEGINS', '3 keys are hidden somewhere in the forest', 'Look for a faint golden glow. Walk slowly. Whisper.'], 6, '#ffd060');
    this.h.sound.growl?.();
  }

  addBeam(pos, color) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.25, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(pos.x, 24.5, pos.z);   // starts 4.5 m up (above roofs)
    this.h.scene.add(m);
    this.beams.push(m);
    return m;
  }
  removeBeam(b) { if (!b) return; this.h.scene.remove(b); b.geometry.dispose(); this.beams = this.beams.filter((x) => x !== b); }

  clearRun() {
    for (const k of this.keys) { this.h.scene.remove(k.mesh); }
    this.keys = [];
    for (const b of [...this.beams]) this.removeBeam(b);
    if (this.monster) { this.monster.step?.setVolume?.(0); this.monster.model.removeFrom(this.h.scene); this.monster = null; }
    if (this.prisoner) { this.prisoner.model.removeFrom(this.h.scene); this.prisoner = null; }
    this.timers = [];
  }

  leave() {
    if (this.phase === 'camp' && this.mode === 'leader') this.send({ t: 'fo_cancel' });
    this.clearRun();
    this.phase = 'off';
    this.w.group.visible = false;
    this.torch.visible = false;
    this.torch.intensity = 0;
  }

  teleport(p) {
    const { loco } = this.h;
    loco.setSpawn(p.clone().setY(p.y - 0.7));
    loco.respawn();
    loco.velocity.set(0, 0, 0);
  }

  // ---- Winning and losing -----------------------------------------------------------
  die() {
    if (this.dead || this.phase !== 'run') return;
    this.dead = true;
    this.h.loco.velocity.set(0, 0, 0);
    this.send({ t: 'fo_dead' });
    const others = this.crew.length > 1;
    this.h.jumpScare(() => { if (this.phase === 'run' && others) this.h.hud.announce(['IT GOT YOU', 'Watch your team - nobody can see you'], 4, '#ff3030'); }, 'stalker');
    if (this.mode !== 'follower') this.playerDied(this.myId);
  }

  playerDied(id) {
    if (!this.alive?.get(id)) return;
    this.alive.set(id, false);
    if ([...this.alive.values()].some(Boolean)) return;
    this.end(false, 'campers');
  }

  // Leader (or solo): the hunt is over.
  end(win, why) {
    if (this.ended) return;
    this.ended = true;
    this.send({ t: 'fo_end', win: win ? 1 : 0, why });
    this.gameOver(win, why);
  }

  gameOver(win, why) {
    if (this.phase !== 'run') return;
    this.phase = 'over';
    this.overT = OVER_TIME;
    this.h.loco.velocity.set(0, 0, 0);
    if (win) {
      this.wins++;
      localStorage.setItem('hush.forestWins', String(this.wins));
      this.h.openGateCheer?.();
      this.h.sound.chime(); this.h.sound.gong?.(0.5);
      this.h.pulseBoth(0.8, 300);
      this.h.hud.announce(['YOU ESCAPED!', 'The prisoner is free', `Time ${fmt(this.time)}  ·  forest wins: ${this.wins}`], 6, '#60ff80');
      this.h.earnCoins(5, 'RESCUE');
    } else {
      const lines = why === 'prisoner' ? ['IT GOT THE PRISONER', 'Nobody escapes the forest'] : ['EVERYONE WAS CAUGHT', 'The forest keeps its prisoner'];
      const show = () => this.h.hud.announce([...lines, `You lasted ${fmt(this.time)}`], 6, '#ff3030');
      if (this.dead) setTimer(this, 2, show);
      else { this.dead = true; this.h.jumpScare(show, 'stalker'); }
    }
  }

  // ---- Network ------------------------------------------------------------------
  onMessage(m) {
    if (m.t === 'fo_form') {
      if (this.phase !== 'camp') { this.forming = { rid: m.rid, leader: m.f, left: m.left, at: performance.now() }; return; }
      this.forming = { rid: m.rid, leader: m.f, left: m.left, at: performance.now() };
      // Two countdowns at once (you both came back to camp): the lower id leads.
      if (this.mode === 'leader' && m.rid !== this.rid && String(m.f) < String(this.myId)) { this.send({ t: 'fo_cancel' }); this.follow(this.forming); }
      else if (this.mode === 'solo') this.follow(this.forming);
      else if (this.mode === 'follower' && this.rid === m.rid) this.campT = m.left;
      return;
    }
    if (m.t === 'fo_cancel') {
      if (this.forming?.rid === m.rid) this.forming = null;
      if (this.phase === 'camp' && this.mode === 'follower' && this.rid === m.rid) { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.leader = this.myId; this.joiners = new Set([this.myId]); }
      return;
    }
    if (!this.rid || m.rid !== this.rid) return;
    const leads = this.mode !== 'follower';
    switch (m.t) {
      case 'fo_join': if (this.mode === 'leader' && this.phase === 'camp') this.joiners.add(m.f); break;
      case 'fo_unjoin': this.joiners?.delete(m.f); break;
      case 'fo_go':
        if (this.mode !== 'follower' || this.phase !== 'camp') return;
        if (m.crew.includes(this.myId)) { this.crew = m.crew; this.startHunt(m.keys); }
        else { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.joiners = new Set([this.myId]); this.campT = CAMP_TIME; this.h.hud.announce(['THAT HUNT IS FULL', 'You lead the next one'], 3, '#ffb040'); }
        break;
      case 'fo_m': if (!leads && this.phase === 'run') this.applySnapshot(m); break;
      case 'fo_key': if (leads) this.takeKey(m.i, m.f); break;
      case 'fo_open': if (leads) this.openCage(m.f); break;
      case 'fo_dead':
        if (leads) this.playerDied(m.f);
        if (this.phase === 'run' && !this.dead) this.h.hud.announce([`${this.h.mp?.name?.(m.f) || 'A CAMPER'} WAS CAUGHT`, 'Keep quiet...'], 3, '#ff5040');
        break;
      case 'fo_end': if (!leads) this.gameOver(!!m.win, m.why); break;
    }
  }

  playerLeft(id) {
    if (this.mode === 'leader') { this.joiners?.delete(id); if (this.phase === 'run') this.playerDied(id); return; }
    if (this.forming?.leader === id) this.forming = null;
    if (this.mode !== 'follower' || this.leader !== id) return;
    if (this.phase === 'camp') { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.leader = this.myId; this.joiners = new Set([this.myId]); }
    else if (this.phase === 'run') {
      // Carry on alone: you run the monster now.
      this.mode = 'solo'; this.crew = [this.myId]; this.alive = new Map([[this.myId, !this.dead]]);
      this.h.hud.announce(['THE LEADER LEFT', 'You run the hunt now'], 3, '#ffb040');
      if (this.dead) this.end(false, 'campers');
    }
  }

  applySnapshot(m) {
    this.time = m.time;
    const [x, y, z, h, mv] = m.m;
    this.monster.goal.set(x, y, z);
    this.monster.heading.set(Math.sin(h), 0, Math.cos(h));
    this.monster.ai.moving = mv;
    const [px, pz, ph, pmv, ps] = m.p;
    this.prisoner.goal.set(px, 0, pz);
    this.prisoner.heading.set(Math.sin(ph), 0, Math.cos(ph));
    this.prisoner.ai.moving = pmv;
    this.prisoner.state = ['caged', 'free', 'dead', 'out'][ps] || 'caged';
    m.k.forEach((t, i) => { if (t && this.keys[i] && !this.keys[i].taken) this.keyTaken(i, null); });
    if (m.o && !this.opened) this.cageOpened(null);
  }

  // The prisoner lost the camper it follows: put it on an open cell a couple of metres behind them.
  prisonerCatchUp(pr, lead) {
    const g = this.w.grid;
    const back = pr.ai.pos.clone().sub(lead.pos).setY(0);
    if (back.lengthSq() < 1e-4) back.set(0, 0, 1);
    back.setLength(2);
    const spot = lead.pos.clone().add(back).setY(0);
    const [cx, cy, l] = g.nearestWalkable(spot);
    if (!g.walkable(cx, cy, l)) return;
    g.center(cx, cy, l, pr.ai.pos);
    pr.ai.level = l;
    pr.ai.moving = 0;
  }

  // ---- Keys, the cage, the prisoner -----------------------------------------------------
  takeKey(i, by) {
    if (!this.keys[i] || this.keys[i].taken) return;
    this.keyTaken(i, by);
  }

  keyTaken(i, by) {
    const k = this.keys[i];
    k.taken = true;
    this.h.scene.remove(k.mesh);
    const n = this.keyCount;
    this.w.setKeysIn(n);
    const who = by === this.myId ? 'YOU FOUND A KEY' : `${(by && this.h.mp?.name?.(by)) || 'A TEAMMATE'} FOUND A KEY`;
    this.h.sound.chime();
    this.h.hud.announce([who, `${n} of ${KEYS_NEEDED}`, n >= KEYS_NEEDED ? 'Go to the RANGER JAIL (red beam) and touch the lock' : `${KEYS_NEEDED - n} more to find`], 3.5, '#ffd060');
    if (n >= KEYS_NEEDED && !this.jailBeam) this.jailBeam = this.addBeam(this.w.cage.pos, 0xff4030);
  }

  openCage(by) {
    if (this.opened || this.keyCount < KEYS_NEEDED) return;
    this.cageOpened(by);
  }

  cageOpened(by) {
    this.opened = true;
    this.w.openCage(true);
    this.w.openGate(true);
    this.removeBeam(this.jailBeam); this.jailBeam = null;
    this.addBeam(this.w.exitPos, 0x40ff70);
    if (this.prisoner && this.prisoner.state === 'caged') this.prisoner.state = 'free';
    this.h.sound.chime(); this.h.sound.beep?.(220, 0.4, 0.2, 'sawtooth');
    this.h.pulseBoth(0.6, 200);
    this.h.hud.announce(['THE CAGE IS OPEN', 'The prisoner follows the closest camper', 'Bring them to the FOREST ROAD (green beam)'], 5, '#60ff80');
  }

  // ---- The monster's brain (leader) ---------------------------------------------------
  // prey: [{ pos, spd, id }] (campers and the freed prisoner).
  brain(m, dt, prey) {
    let heard = null, best = Infinity;
    for (const p of prey) {
      const d = Math.hypot(p.pos.x - m.ai.pos.x, p.pos.z - m.ai.pos.z);
      const up = p.pos.y - m.ai.pos.y > TREE_SAFE + 1.6;   // up a tree: only your voice gives you away
      if (d < hearRange(p.spd, p.voice || 0, up) && d < best) { best = d; heard = p; }
    }
    if (heard) {
      if (m.state !== 'chase') { this.h.sound.screech?.(); m.growlT = 0; }
      m.state = 'chase'; m.lastSeen = heard.pos.clone(); m.hunting = heard.id;
      return { target: heard.pos, speed: CHASE_SPEED };
    }
    if (m.state === 'chase') { m.state = 'search'; m.searchT = SEARCH_TIME; }
    if (m.state === 'search') {
      const left = Math.hypot(m.lastSeen.x - m.ai.pos.x, m.lastSeen.z - m.ai.pos.z);
      if (left < 1) m.searchT -= dt;
      if (m.searchT > 0) return { target: m.lastSeen, speed: left < 1 ? 0 : CHASE_SPEED * 0.7 };
      m.state = 'stalk'; m.wander = null;
    }
    m.state = 'stalk';
    // Stalk: walk from place to place (often near the keys, the jail and the camp).
    if (!m.wander || Math.hypot(m.wander.x - m.ai.pos.x, m.wander.z - m.ai.pos.z) < 1.5) {
      const spots = [...this.keys.filter((k) => !k.taken).map((k) => k.pos), this.w.cage.outside, ...this.w.spots.map((s) => s.pos), ...this.w.spawns.slice(0, 1)];
      m.wander = spots[Math.floor(Math.random() * spots.length)].clone();
    }
    return { target: m.wander, speed: STALK_SPEED };
  }

  // ---- Every frame ------------------------------------------------------------------
  // ctx: { dt, t, head, hands: [{ pos, trigger, grip, quat } | null] }
  update({ dt, t, head, hands }) {
    runTimers(this, dt);
    this.voice = this.h.mic?.update(dt) || 0;
    if (this.lastHead && dt > 0) {
      const jump = Math.hypot(head.x - this.lastHead.x, head.z - this.lastHead.z);
      const now = jump < 3 ? Math.min(12, jump / dt) : 0;
      this.mySpd += (now - this.mySpd) * Math.min(1, dt * 6);
    }
    this.lastHead = head.clone();
    this.w.tick(t, dt);
    this.torch.intensity = this.phase !== 'off' ? 10 : 0;
    if (this.w.atHubDoor(head)) { this.h.goHub(); return null; }   // (build 74: works during the hunt too)

    if (this.phase === 'camp') {
      const before = Math.ceil(this.campT);
      this.campT -= dt;
      if (this.mode === 'follower') this.campT = Math.max(0.05, this.campT);
      if (this.mode === 'leader' && (this.formT -= dt) <= 0) { this.formT = 0.4; this.send({ t: 'fo_form', left: Math.max(0, this.campT) }); }
      if (Math.ceil(this.campT) !== before && this.campT > 0 && this.campT < 5.5) this.h.sound.beep(this.campT < 3.5 ? 990 : 660, 0.1, 0.12);
      if (this.campT <= 0 && this.mode !== 'follower') {
        this.crew = this.mode === 'leader' ? [...this.joiners].slice(0, MAX_CREW) : [this.myId];
        const keys = pickKeyCells(this.w.rows);
        this.send({ t: 'fo_go', crew: this.crew, keys });
        this.startHunt(keys);
        return null;
      }
      const n = this.mode === 'leader' ? this.joiners.size : 0;
      return [n > 1 ? `${n} CAMPERS · HUNT IN` : 'THE HUNT BEGINS IN', String(Math.max(0, Math.ceil(this.campT))), '#b8e0a0'];
    }
    if (this.phase === 'run' || this.phase === 'over') return this.updateHunt(dt, t, head, hands);
    return null;
  }

  // Your noise on the wrist: NOISE |||.. (how far away it can hear you).
  noiseMeter() {
    const r = hearRange(this.mySpd, this.voice);
    const n = Math.round(Math.min(1, (r - BUMP) / (VOICE_MAX - BUMP)) * 5);
    return `NOISE ${'|'.repeat(n)}${'.'.repeat(5 - n)}`;
  }

  updateHunt(dt, t, head, hands) {
    const live = this.phase === 'run';
    const playing = live && !this.dead;
    const leads = this.mode !== 'follower';
    if (live && leads) this.time += dt;
    const m = this.monster, pr = this.prisoner;
    if (live && this.release > 0) {
      this.release -= dt;
      if (this.release <= 0) { this.h.hud.announce(['IT IS AWAKE', 'Freeze and stay silent and it walks past'], 3, '#ff3030'); this.h.sound.growl?.(); }
    }
    const awake = live && this.release <= 0;
    // Who it can hear: living campers, and the prisoner once free.
    const prey = [];
    if (leads) {
      const add = (id, pos, voice) => {
        const prev = this.preyPrev.get(id);
        const jump = prev ? Math.hypot(pos.x - prev.pos.x, pos.z - prev.pos.z) : 0;
        const now = dt > 0 && jump < 3 ? jump / dt : 0;   // (a teleport isn't a sprint)
        const spd = prev ? prev.spd + (Math.min(now, 12) - prev.spd) * Math.min(1, dt * 6) : 0;
        this.preyPrev.set(id, { pos: pos.clone(), spd });
        prey.push({ id, pos, spd, voice });
      };
      if (!this.dead) add(this.myId, head, this.voice);
      for (const p of this.mp ? this.mp.players() : []) if (this.crew.includes(p.id) && this.alive.get(p.id) && p.head) add(p.id, p.head, p.voice || 0);
      // Walkie-talkies (build 82): every radio playing someone's voice, and the talker.
      for (const n of this.h.radioNoises?.() || []) prey.push({ id: n.id, pos: n.pos, spd: 0, voice: n.loud * 0.45 });
      // The prisoner tiptoes (they make the noise of a slow walk).
      if (pr && pr.state === 'free') { add('prisoner', pr.ai.pos.clone().setY(1.3), 0); prey[prey.length - 1].spd = Math.min(prey[prey.length - 1].spd, 1.2); }
    }

    // The monster.
    if (m) {
      if (leads) {
        if (awake) {
          const { target, speed } = this.brain(m, dt, prey);
          if (speed > 0) m.ai.moveTo(target, dt, speed); else m.ai.moving = 0;
        } else m.ai.moving = 0;
        m.heading.copy(m.ai.heading);
      } else m.ai.pos.lerp(m.goal, 1 - Math.exp(-dt * 12));
      m.model.update(dt, m.ai.pos, m.heading, m.ai.moving);
      m.step?.setVolume?.(Math.min(1, m.ai.moving / 3));
      // Growls now and then while it hunts.
      if (awake && (m.growlT -= dt) <= 0) { m.growlT = 6 + Math.random() * 6; if (head.distanceTo(m.ai.pos) < 22) this.h.sound.growl?.(); }
      // It caught you?
      if (playing && awake) {
        const dx = head.x - m.ai.pos.x, dz = head.z - m.ai.pos.z;
        const reach = head.y - m.ai.pos.y < TREE_SAFE + 1.6;
        const touchHand = hands.some((hd) => hd && Math.hypot(hd.pos.x - m.ai.pos.x, hd.pos.z - m.ai.pos.z) < 0.55 && hd.pos.y - m.ai.pos.y < 2.2);
        if (reach && (Math.hypot(dx, dz) < 0.95 || touchHand)) this.die();
      }
    }

    // The prisoner.
    if (pr) {
      if (leads) {
        if (pr.state === 'free') {
          // Follow the closest living camper (stay a step behind them).
          let lead = null, bd = Infinity;
          for (const p of prey) if (p.id !== 'prisoner') { const d = Math.hypot(p.pos.x - pr.ai.pos.x, p.pos.z - pr.ai.pos.z); if (d < bd) { bd = d; lead = p; } }
          // (Past the gate, off the map: just head for the gate.)
          const aim = lead && this.opened && this.w.atExit(lead.pos) ? this.w.exitPos : lead?.pos;
          if (lead && (bd > 1.6 || aim !== lead.pos)) {
            // Hurry when they've fallen behind.
            pr.ai.moveTo(aim.clone().setY(0), dt, bd > 6 ? 1.4 : 1);
            // No path on the grid (you're standing by a tree, on a log, at the edge): walk straight at you.
            if (pr.ai.moving < 0.05) pr.ai.advance(aim.clone().setY(pr.ai.pos.y), dt, 1);
            // Still stuck, or lost far behind: catch up (appear on the path just behind you).
            pr.checkT = (pr.checkT || 0) + dt;
            if (!pr.checkFrom) pr.checkFrom = pr.ai.pos.clone();
            if (pr.checkT > 2.5) {
              const stuck = Math.hypot(pr.ai.pos.x - pr.checkFrom.x, pr.ai.pos.z - pr.checkFrom.z) < 0.6 && bd > 2.5;
              if ((stuck || bd > 16) && aim === lead.pos) this.prisonerCatchUp(pr, lead);
              pr.checkT = 0; pr.checkFrom.copy(pr.ai.pos);
            }
          } else { pr.ai.moving = 0; pr.checkT = 0; pr.checkFrom = null; }
          if (live && this.w.atExit(pr.ai.pos)) { pr.state = 'out'; this.end(true, 'escaped'); }
          // It got the prisoner.
          if (live && awake && m && Math.hypot(pr.ai.pos.x - m.ai.pos.x, pr.ai.pos.z - m.ai.pos.z) < 0.9) {
            pr.state = 'dead';
            this.h.sound.scream?.();
            this.end(false, 'prisoner');
          }
        } else pr.ai.moving = 0;
        pr.heading.copy(pr.ai.moving > 0.05 ? pr.ai.heading : pr.heading);
      } else pr.ai.pos.lerp(pr.goal, 1 - Math.exp(-dt * 12));
      if (pr.state === 'caged') {
        // Gripping the bars, looking out.
        const c = this.w.cage.pos;
        pr.model.update(dt, pr.ai.pos, pr.heading.set(0, 0, 1), 0);
        const sway = Math.sin(t * 1.3) * 0.05;
        pr.model.reach([new THREE.Vector3(c.x - 0.25, 1.15 + sway, c.z + 0.9), new THREE.Vector3(c.x + 0.25, 1.15 - sway, c.z + 0.9)]);
      } else if (pr.state === 'dead') {
        pr.model.root.visible = false;
      } else {
        pr.model.update(dt, pr.ai.pos, pr.heading, pr.ai.moving);
        pr.model.reach([null, null]);
      }
    }

    // Keys: touch one with a hand (or walk right into it).
    for (const k of this.keys) {
      if (k.taken) continue;
      k.mesh.rotation.y += dt * 1.5;
      k.mesh.position.y = k.pos.y + Math.sin(t * 2 + k.i) * 0.08;
      if (!playing) continue;
      const r = this.h.handRadius() + 0.14;
      const touched = hands.some((hd) => hd && hd.pos.distanceTo(k.mesh.position) < r) || Math.hypot(head.x - k.mesh.position.x, head.z - k.mesh.position.z) < 0.45;
      if (touched) {
        this.h.pulseBoth(0.5, 120);
        if (leads) this.takeKey(this.keys.indexOf(k), this.myId);
        else { this.send({ t: 'fo_key', i: this.keys.indexOf(k) }); this.keyTaken(this.keys.indexOf(k), this.myId); }
      }
    }
    // The lock: touch it with all 3 keys.
    if (playing && !this.opened) {
      const lp = this.w.lockWorld();
      const near = hands.findIndex((hd) => hd && hd.pos.distanceTo(lp) < this.h.handRadius() + 0.18);
      if (near >= 0 && near !== this.lastTouch[near]) {
        if (this.keyCount >= KEYS_NEEDED) {
          if (leads) this.openCage(this.myId);
          else { this.send({ t: 'fo_open' }); this.cageOpened(this.myId); }
        } else { this.h.sound.beep(160, 0.2, 0.15, 'square'); this.h.pulse(near, 0.4, 150); this.h.hud.toast(`LOCKED: you need ${KEYS_NEEDED - this.keyCount} more key${KEYS_NEEDED - this.keyCount === 1 ? '' : 's'}`, 2, '#ffb040'); }
      }
      this.lastTouch = [0, 1].map((i) => (i === near ? near : -1));
    }

    // Leader: tell everyone where things are.
    if (this.mode === 'leader' && live && (this.syncT -= dt) <= 0) {
      this.syncT = SYNC_EVERY;
      const r2 = (v) => Math.round(v * 100) / 100;
      this.send({
        t: 'fo_m', time: r2(this.time), o: this.opened ? 1 : 0,
        m: [r2(m.ai.pos.x), r2(m.ai.pos.y), r2(m.ai.pos.z), r2(Math.atan2(m.heading.x, m.heading.z)), r2(m.ai.moving)],
        p: [r2(pr.ai.pos.x), r2(pr.ai.pos.z), r2(Math.atan2(pr.heading.x, pr.heading.z)), r2(pr.ai.moving), ['caged', 'free', 'dead', 'out'].indexOf(pr.state)],
        k: this.keys.map((k) => (k.taken ? 1 : 0)),
      });
    }

    if (this.phase === 'over') {
      this.overT -= dt;
      if (this.overT <= 0) this.enterCamp();
      return ['HUNT OVER', fmt(this.time), '#b8e0a0'];
    }
    const status = this.opened ? (pr?.state === 'free' ? 'GET THEM TO THE ROAD' : '') : `KEYS ${this.keyCount}/${KEYS_NEEDED}`;
    if (this.dead) return ['CAUGHT - WATCHING', status, '#ff6050'];
    const near = m && m.state === 'chase' && m.hunting === this.myId ? ' · IT HEARS YOU!' : '';
    return [`${status}${near}`, `${this.noiseMeter()} · ${this.release > 0 ? `WAKES IN ${Math.ceil(this.release)}` : fmt(this.time)}`, near ? '#ff3030' : '#b8e0a0'];
  }
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function setTimer(self, delay, fn) { (self.timers ||= []).push({ t: delay, fn }); }
function runTimers(self, dt) {
  if (!self.timers?.length) return;
  for (const tm of self.timers) tm.t -= dt;
  const due = self.timers.filter((tm) => tm.t <= 0);
  self.timers = self.timers.filter((tm) => tm.t > 0);
  for (const tm of due) tm.fn();
}
