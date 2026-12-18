// HUSH Hotel: hide & seek in a sunny seaside hotel (not creepy at all).
//
// Flow:  wait (15 s in the lobby; poke NORMAL or INFECTION on the desk; walk
//        out through the red door to leave)  ->  hide (20 s: the seeker counts
//        behind the desk with a blindfold, the hiders turn into furniture and
//        run off to hide)  ->  seek (3 minutes)  ->  over  ->  wait again.
//
// The SEEKER has a pump shotgun (TRIGGER shoots, GRIP pumps). Shooting a real
// piece of furniture costs 10 health; at 0 the seeker is out (NORMAL) or
// stunned for 5 s (INFECTION). Shooting a hider gives health back.
// HIDERS look like a lamp, a chair, a palm... (A/X picks another one) and can
// walk around: every 10 m you move earns a coin. Shot in NORMAL mode: you
// become a ghost and fly around. Shot in INFECTION: you become a seeker too.
// Hiders win if anyone is still hiding when the time runs out (or every
// seeker is out); seekers win when nobody is left.
//
// Solo: 50/50 you hide from the bellhop (an AI seeker with a gun), or you
// seek 4 AI hiders.
//
// Multiplayer: like the Forest. The first player in the lobby LEADS the game
// (picks the seeker, keeps the time, decides when it ends); everyone in the
// lobby before the countdown ends plays. Hits are sent to everyone.
import * as THREE from '../../lib/three/three.module.js';
import { Walker } from '../ai.js';
import { Shotgun, shotgunHit, makeShotgunModel } from '../survival/shotgun.js';
import { seeded } from '../disguise.js';
import { HOTEL_PROPS, HOTEL_DECOYS, makeHotelProp, placeHotelDecoys } from './hotelprops.js';
import { floorCells, INDOOR_ROWS } from './hotelmap.js';
import { SLIDE_SPEED, BOARD_BOUNCE } from './hotelextras.js';

export const WAIT_TIME = 15;
export const HIDE_TIME = 20;
export const SEEK_TIME = 180;
export const SOLO_SEEK_TIME = 150;
export const MAX_CREW = 8;
export const SEEKER_HP = 100;
export const MISS_COST = 10;      // shooting real furniture
export const HIT_GAIN = 15;       // shooting a hider
export const HIT_COINS = 5;
export const METERS_PER_COIN = 10;
export const BEST_MOVER_COINS = 10;
export const STUN_TIME = 5;       // infection: a seeker out of health
export const TURN_FREEZE = 3;     // infection: you were just shot and turned
export const AI_HIDERS = 4;
// Taunts: a hider presses B/Y for a silly noise from their furniture. It pays
// coins but tells everyone (and the bellhop) where you are.
export const TAUNT_COINS = 3;
export const TAUNT_COOLDOWN = 15;
export const TAUNTS = ['SQUEAK', 'HONK', 'FART', 'QUACK', 'BOING'];
const OVER_TIME = 9;
const WATER_Y = -0.15;            // the pool's water surface
const DOOR_OPEN_TIME = 6;         // the painting swings shut again after this
const SYNC_EVERY = 1;
const BOT_SPEED = 2.4;
const BOT_SHOOT_RANGE = 6;
const BOT_AIM = 0.9;
const MOVED_RECENT = 2.5;         // s: the bellhop notices you moved this recently
const STILL_SPEED = 0.6;          // m/s: slower than this counts as still

// Coins for how far a hider moved.
export const moveCoins = (m) => Math.floor(Math.max(0, m) / METERS_PER_COIN);
// Who wins (null = not over yet). roles: Map id -> hider | seeker | ghost | out.
export function hotelResult(roles, timeLeft, mode) {
  const vals = [...roles.values()];
  if (!vals.includes('hider')) return 'seekers';
  if (timeLeft <= 0) return 'hiders';
  if (mode === 'normal' && !vals.includes('seeker')) return 'hiders';
  if (mode === 'infection' && !vals.includes('seeker') && !vals.includes('out')) return 'hiders';
  return null;
}
// What a shot hider becomes.
export const shotRole = (mode) => (mode === 'infection' ? 'seeker' : 'ghost');

// host: scene, camera, hud, sound, loco, pulse, pulseBoth, world (buildHotel),
//   goHub(), earnCoins(n, why), challenge(ev), makeBellhop() -> model,
//   remoteTarget(id) -> { pos, radius } | null,
//   mp: { on, id, send, name, players } (optional)
export class Hotel {
  constructor(host) {
    this.h = host;
    this.w = host.world;
    this.phase = 'off';
    this.mode = 'solo';           // solo | leader | follower
    this.gameMode = 'normal';     // normal | infection
    this.rid = '';
    this.crew = [];
    this.roles = new Map();
    this.timers = [];
    this.wins = parseInt(localStorage.getItem('hush.hotelWins'), 10) || 0;
    this.gun = new Shotgun(host.scene);
    this.hp = SEEKER_HP;
    this.stunT = 0;
    this.frozenT = 0;
    this.dist = 0;
    this.propIndex = -1;
    this.myProp = null;
    this.decoys = null;
    this.aiHiders = [];
    this.bot = null;
    this.fx = [];
    this.lastHead = null;
    this.movedAt = -99;
    this.time = 0;
    this.pressed = [false, false];
    // The seeker's blindfold while counting.
    this.blind = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
    this.blind.renderOrder = 999; this.blind.visible = false;
    host.camera.add(this.blind);
  }

  get active() { return this.phase !== 'off'; }
  get allowRespawn() { return this.phase === 'wait' || this.phase === 'over'; }
  get mp() { return this.h.mp?.on() ? this.h.mp : null; }
  get myId() { return this.h.mp?.id() || 'me'; }
  get place() { return this.phase === 'wait' ? 'wait' : 'run'; }
  get role() { return this.roles.get(this.myId) || null; }
  get playing() { return this.phase === 'hide' || this.phase === 'seek'; }
  get ghost() { return this.playing && this.role === 'ghost'; }
  get hasGun() { return this.playing && this.role === 'seeker'; }
  get disguised() { return this.playing && this.role === 'hider'; }
  // Can't move: counting with the blindfold, stunned, or just turned.
  get frozen() { return (this.phase === 'hide' && this.role === 'seeker') || this.stunT > 0 || this.frozenT > 0; }
  get leads() { return this.mode !== 'follower'; }
  send(msg) { this.mp?.send({ ...msg, rid: this.rid }); }
  name(id) { return id === this.myId ? 'YOU' : (this.h.mp?.name?.(id) || (String(id).startsWith('ai') ? 'A HIDER' : 'A PLAYER')); }

  // ---- Phases -------------------------------------------------------------------
  enter() {
    this.w.group.visible = true;
    this.enterWait(true);
  }

  enterWait(first = false) {
    this.clearGame();
    this.phase = 'wait';
    this.mode = 'solo'; this.rid = ''; this.crew = []; this.roles = new Map();
    this.waitT = WAIT_TIME;
    this.formT = 0;
    this.joiners = new Set([this.myId]);
    this.teleport(this.w.spawns[Math.floor(Math.random() * this.w.spawns.length)]);
    const f = this.forming && performance.now() - this.forming.at < 1500 ? this.forming : null;
    if (f && this.mp) this.follow(f);
    else if (this.mp) { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.leader = this.myId; }
    this.w.setMode(this.gameMode);
    if (first) this.h.hud.announce(['HOTEL SEASHELL', 'HIDE & SEEK · poke NORMAL or INFECTION on the desk', 'Hide as furniture. The seeker has a gun.'], 6, '#ffd56a');
  }

  follow(f) {
    this.mode = 'follower'; this.rid = f.rid; this.leader = f.leader; this.waitT = f.left;
    if (f.mode) { this.gameMode = f.mode; this.w.setMode(f.mode); }
    this.send({ t: 'ho_join' });
  }

  setGameMode(id) {
    if (this.phase !== 'wait' || id === this.gameMode) return;
    this.gameMode = id;
    this.w.setMode(id);
    this.h.sound.beep(id === 'infection' ? 520 : 780, 0.08, 0.12);
    if (this.leads) this.formT = 0;          // tell everyone right away
    else this.send({ t: 'ho_mode', m: id });
  }

  // seekers: ids; seed: where the furniture goes; solo: 'hider' | 'seeker'.
  startGame(crew, seekers, seed, gameMode, solo = null) {
    this.clearGame();
    this.crew = crew;
    this.gameMode = gameMode;
    this.w.setMode(gameMode);
    this.seed = seed;
    this.solo = solo;
    this.phase = 'hide';
    this.phaseT = HIDE_TIME;
    this.seekLen = solo ? SOLO_SEEK_TIME : SEEK_TIME;
    this.time = 0;
    this.ended = false;
    this.syncT = 0;
    this.dists = new Map();
    this.roles = new Map(crew.map((id) => [id, seekers.includes(id) ? 'seeker' : 'hider']));
    const rnd = seeded(seed);
    const cells = floorCells(this.w.rows).filter(([x, y]) => !(y >= 9 && y <= 14 && x >= 10 && x <= 19 && y <= 10));
    this.decoys = placeHotelDecoys(this.h.scene, cells, this.w.grid, seed, HOTEL_DECOYS);
    this.decoyHp = this.decoys.props.map(() => 0);
    this.hp = SEEKER_HP; this.stunT = 0; this.frozenT = 0; this.dist = 0; this.tauntT = 0; this.taunts = 0;
    this.gun.reset();
    if (solo === 'seeker') {
      // 4 AI hiders, dressed as furniture, somewhere in the hotel.
      const used = new Set(this.decoys.props.map((p) => this.w.grid.cellOf(p.home).slice(0, 2).join(',')));
      const free = cells.filter(([x, y]) => !used.has(`${x},${y}`));
      for (let i = 0; i < AI_HIDERS && free.length; i++) {
        const [x, y] = free.splice(Math.floor(rnd() * free.length), 1)[0];
        const model = makeHotelProp(Math.floor(rnd() * HOTEL_PROPS.length));
        const pos = this.w.grid.center(x, y, 0, new THREE.Vector3());
        model.addTo(this.h.scene);
        const id = `ai${i}`;
        this.roles.set(id, 'hider');
        this.aiHiders.push({ id, model, ai: new Walker(this.w.grid, pos, 1.3), goal: null, waitT: 8 + rnd() * 10, tauntT: 25 + rnd() * 30, heading: new THREE.Vector3(0, 0, 1) });
      }
    }
    if (solo === 'hider') {
      // The bellhop counts behind the desk, then comes looking (with a gun).
      this.roles.set('bot', 'seeker');
      const model = this.h.makeBellhop();
      model.addTo(this.h.scene);
      const gun = makeShotgunModel();
      gun.rotation.y = Math.PI;
      gun.position.set(0.22, 0.95, 0.25);
      model.root.add(gun);
      this.bot = { model, gun, ai: new Walker(this.w.grid, this.w.seekerSpot, BOT_SPEED), state: 'count', target: null, t: 0, hp: SEEKER_HP, heading: new THREE.Vector3(0, 0, -1) };
    }
    if (this.role === 'seeker') {
      this.teleport(this.w.seekerSpot);
      this.h.hud.announce(['YOU ARE THE SEEKER', 'Counting to 20... no peeking!', 'Then shoot the hiders (TRIGGER · GRIP pumps)'], 5, '#ff9040');
    } else {
      this.setProp(Math.floor(rnd() * HOTEL_PROPS.length) + (crew.indexOf(this.myId) % HOTEL_PROPS.length));
      const who = solo ? 'THE BELLHOP' : this.name(seekers[0]);
      this.h.hud.announce(['HIDE!', `You look like: ${HOTEL_PROPS[this.propIndex].name.toUpperCase()} (A/X changes it)`, `${who} is counting to 20`], 5, '#60e0ff');
    }
    this.h.sound.gong?.(0.4);
  }

  startSeek() {
    this.phase = 'seek';
    this.phaseT = this.seekLen;
    if (this.role === 'seeker') { this.h.hud.announce(['READY OR NOT...', 'Real furniture costs you 10 health', 'Find who MOVES'], 4, '#ff9040'); this.h.sound.chime(); }
    else if (this.role === 'hider') this.h.hud.announce(['HERE THEY COME', 'Freeze, or sneak away', `Every ${METERS_PER_COIN} m you move = 1 coin`], 4, '#60e0ff');
    if (this.bot) this.bot.state = 'pick';
  }

  clearGame() {
    this.decoys?.remove(); this.decoys = null;
    for (const a of this.aiHiders) a.model.removeFrom(this.h.scene);
    this.aiHiders = [];
    if (this.bot) { this.bot.model.removeFrom(this.h.scene); this.bot = null; }
    this.setProp(-1);
    this.gun.visible = false;
    this.blind.visible = false;
    for (const f of this.fx) { this.h.scene.remove(f.obj); f.obj.geometry.dispose(); }
    this.fx = [];
    this.timers = [];
    this.stunT = 0; this.frozenT = 0;
    this.ride = null;
  }

  leave() {
    if (this.phase === 'wait' && this.mode === 'leader') this.send({ t: 'ho_cancel' });
    else if (this.playing) this.send({ t: 'ho_quit' });
    this.clearGame();
    this.phase = 'off';
    this.roles = new Map();
    this.w.group.visible = false;
  }

  teleport(p) {
    const { loco } = this.h;
    loco.setSpawn(p.clone().setY(p.y - 0.7));
    loco.respawn();
    loco.velocity.set(0, 0, 0);
  }

  // Your own disguise (-1: none).
  setProp(i) {
    if (this.myProp) { this.myProp.removeFrom(this.h.scene); this.myProp = null; }
    if (i < 0) { this.propIndex = -1; return; }
    this.propIndex = ((i % HOTEL_PROPS.length) + HOTEL_PROPS.length) % HOTEL_PROPS.length;
    this.myProp = makeHotelProp(this.propIndex);
    this.myProp.addTo(this.h.scene);
  }

  // ---- Shots and hits -----------------------------------------------------------------
  // Everyone runs this for every hit (the shooter, the one shot, and the rest).
  hiderShot(id, by) {
    if (this.roles.get(id) !== 'hider' || !this.playing) return;
    const now = this.solo ? 'ghost' : shotRole(this.gameMode);
    this.roles.set(id, now);
    const ai = this.aiHiders.find((a) => a.id === id);
    if (ai) { this.burst(ai.model.center(), 0xffd040); ai.model.removeFrom(this.h.scene); this.aiHiders = this.aiHiders.filter((a) => a !== ai); }
    if (by === this.myId) {
      this.hp = Math.min(SEEKER_HP, this.hp + HIT_GAIN);
      this.h.earnCoins(HIT_COINS, 'GOT ONE');
      this.h.challenge?.('hotelshot');
      this.h.sound.chime();
    }
    if (id === this.myId) {
      const center = this.myProp?.center() || this.h.loco.rig.position.clone();
      this.burst(center, 0xff60c0);
      this.setProp(-1);
      if (now === 'ghost') this.h.hud.announce(['YOU GOT SHOT!', 'You are a ghost now. Fly with your hand', 'Watch the others hide'], 4, '#c0c8ff');
      else {
        this.hp = SEEKER_HP; this.frozenT = TURN_FREEZE; this.gun.reset();
        this.h.hud.announce(['YOU GOT SHOT!', 'You are a SEEKER now', 'Get the gun ready...'], 4, '#60ff80');
      }
      this.h.pulseBoth(1, 300);
    } else if (by !== this.myId) {
      const left = [...this.roles.values()].filter((r) => r === 'hider').length;
      this.h.hud.announce([`${this.name(id)} WAS FOUND`, `${left} still hiding`], 2.5, '#ffd56a');
    }
    this.checkEnd();
  }

  seekerOut(id) {
    if (this.roles.get(id) !== 'seeker') return;
    this.roles.set(id, 'out');
    if (id !== this.myId) this.h.hud.announce([`${this.name(id)} IS OUT`, 'Out of health'], 2.5, '#ffd56a');
    this.checkEnd();
  }

  // You shot real furniture.
  missed() {
    this.hp = Math.max(0, this.hp - MISS_COST);
    this.h.sound.beep(180, 0.15, 0.14, 'square');
    this.h.pulse(1, 0.8, 120);
    if (this.hp > 0) return;
    if (this.gameMode === 'infection' && !this.solo) {
      this.stunT = STUN_TIME; this.hp = SEEKER_HP;
      this.h.hud.announce(['OUT OF HEALTH!', `Stunned for ${STUN_TIME} s`], 3, '#ff5040');
      return;
    }
    this.roles.set(this.myId, 'out');
    this.send({ t: 'ho_out' });
    this.gun.visible = false;
    this.h.hud.announce(['OUT OF HEALTH!', 'Too much furniture shot', 'Watch the rest'], 4, '#ff5040');
    this.checkEnd();
  }

  checkEnd() {
    if (!this.leads || this.ended || !this.playing) return;
    const res = hotelResult(this.roles, this.phase === 'seek' ? this.phaseT : 1, this.solo ? 'normal' : this.gameMode);
    if (res) this.end(res);
  }

  end(winner) {
    if (this.ended) return;
    this.ended = true;
    this.send({ t: 'ho_end', w: winner });
    this.gameOver(winner);
  }

  gameOver(winner) {
    if (!this.playing) return;
    const wasRole = this.role;
    const hidOk = this.dist > 0 || wasRole === 'hider' || wasRole === 'ghost';
    this.phase = 'over';
    this.overT = OVER_TIME;
    this.gun.visible = false;
    this.blind.visible = false;
    this.setProp(-1);
    this.stunT = 0; this.frozenT = 0;
    const mine = (winner === 'hiders' && wasRole === 'hider') || (winner === 'seekers' && (wasRole === 'seeker' || wasRole === 'out'));
    const coins = moveCoins(this.dist);
    const lines = [winner === 'hiders' ? 'THE HIDERS WIN!' : 'THE SEEKERS WIN!'];
    lines.push(mine ? 'You won!' : (winner === 'hiders' ? 'Someone stayed hidden' : 'Everyone was found'));
    if (hidOk) lines.push(`You moved ${Math.round(this.dist)} m: +${coins} coins`);
    if (mine) {
      this.wins++;
      localStorage.setItem('hush.hotelWins', String(this.wins));
      this.h.challenge?.('hotelwin');
      this.h.sound.chime(); this.h.pulseBoth(0.8, 300);
    } else this.h.sound.beep(220, 0.3, 0.12, 'triangle');
    this.h.hud.announce(lines, 6, mine ? '#60ff80' : '#ffd56a');
    if (coins > 0) this.h.earnCoins(coins, 'STEPS');
    if (this.dist >= 100) this.h.challenge?.('hotelwalk');
    // Who moved the most? Everyone tells everyone.
    if (hidOk) { this.dists.set(this.myId, this.dist); this.send({ t: 'ho_dist', d: Math.round(this.dist) }); }
    if (this.mp && this.crew.length > 1) setTimer(this, 2.5, () => this.bestMover());
  }

  bestMover() {
    let best = null, bd = 0;
    for (const [id, d] of this.dists) if (d > bd) { bd = d; best = id; }
    if (!best || bd < 1) return;
    if (best === this.myId) { this.h.earnCoins(BEST_MOVER_COINS, 'MOST STEPS'); this.h.hud.announce(['MOST STEPS: YOU!', `${Math.round(bd)} m · +${BEST_MOVER_COINS} coins`], 4, '#60ff80'); }
    else this.h.hud.announce([`MOST STEPS: ${this.name(best)}`, `${Math.round(bd)} m`], 4, '#ffd56a');
  }

  // ---- Network ------------------------------------------------------------------
  onMessage(m) {
    if (m.t === 'ho_form') {
      this.forming = { rid: m.rid, leader: m.f, left: m.left, mode: m.m, at: performance.now() };
      if (this.phase !== 'wait') return;
      if (this.mode === 'leader' && m.rid !== this.rid && String(m.f) < String(this.myId)) { this.send({ t: 'ho_cancel' }); this.follow(this.forming); }
      else if (this.mode === 'solo') this.follow(this.forming);
      else if (this.mode === 'follower' && this.rid === m.rid) { this.waitT = m.left; if (m.m && m.m !== this.gameMode) { this.gameMode = m.m; this.w.setMode(m.m); } }
      return;
    }
    // Anyone in the hotel (any game): the painting door and splashes.
    if (m.t === 'ho_door') { this.setDoor(!!m.o, false); return; }
    if (m.t === 'ho_splash') { if (this.active) this.splash(new THREE.Vector3(m.p[0], WATER_Y, m.p[1]), !!m.b, false); return; }
    if (m.t === 'ho_cancel') {
      if (this.forming?.rid === m.rid) this.forming = null;
      if (this.phase === 'wait' && this.mode === 'follower' && this.rid === m.rid) { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.leader = this.myId; this.joiners = new Set([this.myId]); }
      return;
    }
    if (!this.rid || m.rid !== this.rid) return;
    switch (m.t) {
      case 'ho_join': if (this.mode === 'leader' && this.phase === 'wait') this.joiners.add(m.f); break;
      case 'ho_unjoin': this.joiners?.delete(m.f); break;
      case 'ho_mode': if (this.mode === 'leader' && this.phase === 'wait' && (m.m === 'normal' || m.m === 'infection')) { this.gameMode = m.m; this.w.setMode(m.m); this.formT = 0; } break;
      case 'ho_go':
        if (this.mode !== 'follower' || this.phase !== 'wait') return;
        if (m.crew.includes(this.myId)) this.startGame(m.crew, m.seekers, m.seed, m.mode);
        else { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.joiners = new Set([this.myId]); this.waitT = WAIT_TIME; this.h.hud.announce(['THAT GAME IS FULL', 'You lead the next one'], 3, '#ffb040'); }
        break;
      case 'ho_sync':
        if (this.leads || !this.playing) return;
        if (m.p === 'seek' && this.phase === 'hide') this.startSeek();
        this.phaseT = m.T;
        break;
      case 'ho_hit': this.hiderShot(m.v, m.f); break;
      case 'ho_out': this.seekerOut(m.f); break;
      case 'ho_quit': this.playerLeft(m.f); break;
      case 'ho_shot': this.tracer(new THREE.Vector3(...m.o), new THREE.Vector3(...m.e)); this.h.sound.bang?.(new THREE.Vector3(...m.o), 0.7); break;
      case 'ho_pop': this.decoys?.props[m.i]?.hop(); break;
      case 'ho_end': if (!this.leads) this.gameOver(m.w); break;
      case 'ho_dist': this.dists?.set(m.f, m.d); break;
      case 'ho_taunt': {
        const at = this.h.remoteTaunt?.(m.f);
        if (at) this.h.sound.taunt?.(m.k % TAUNTS.length, at);
        break;
      }
    }
  }

  playerLeft(id) {
    this.joiners?.delete(id);
    if (this.forming?.leader === id) this.forming = null;
    if (this.playing && this.roles.has(id)) { this.roles.delete(id); this.crew = this.crew.filter((c) => c !== id); }
    if (this.mode === 'follower' && this.leader === id) {
      if (this.phase === 'wait') { this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.leader = this.myId; this.joiners = new Set([this.myId]); }
      else {
        // The next one in the crew keeps the time now.
        const next = this.crew.filter((c) => this.roles.has(c)).sort()[0];
        if (next === this.myId) this.mode = 'leader';
        this.leader = next;
      }
    }
    this.checkEnd();
  }

  // ---- Effects ------------------------------------------------------------------------
  burst(at, color) {
    const n = 60, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = [];
    const c = new THREE.Color(), palette = [color, 0xffffff, 0x40c0ff, 0xff4060, 0x60ff60, 0xffd040];
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      c.setHex(palette[i % palette.length]); col.set([c.r, c.g, c.b], i * 3);
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 4));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const obj = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true }));
    this.h.scene.add(obj);
    this.fx.push({ obj, vel, life: 1.8, kind: 'burst' });
    this.h.sound.beep(880, 0.08, 0.1, 'triangle');
  }

  tracer(a, b) {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const obj = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.9 }));
    this.h.scene.add(obj);
    this.fx.push({ obj, life: 0.18, kind: 'line' });
  }

  updateFx(dt) {
    for (const f of this.fx) {
      f.life -= dt;
      if (f.kind === 'burst') {
        const p = f.obj.geometry.attributes.position;
        f.vel.forEach((v, i) => { v.y -= 6 * dt; p.setXYZ(i, p.getX(i) + v.x * dt, Math.max(f.floor ?? this.w.floorAt({ x: p.getX(i), z: p.getZ(i) }), p.getY(i) + v.y * dt), p.getZ(i) + v.z * dt); });
        p.needsUpdate = true;
        f.obj.material.opacity = Math.min(1, f.life);
      } else if (f.kind === 'ring') {
        const k = 1 - f.life / f.max;
        f.obj.scale.setScalar(0.2 + k * f.grow * 2);
        f.obj.material.opacity = 0.7 * (1 - k);
      } else f.obj.material.opacity = Math.max(0, f.life / 0.18);
    }
    const dead = this.fx.filter((f) => f.life <= 0);
    for (const f of dead) { this.h.scene.remove(f.obj); f.obj.geometry.dispose(); }
    this.fx = this.fx.filter((f) => f.life > 0);
  }

  // Is there a wall between a and b?
  blocked(a, b) {
    const dir = b.clone().sub(a); const len = dir.length(); dir.normalize();
    const ray = new THREE.Ray(a.clone(), dir);
    const hit = new THREE.Vector3(), box = new THREE.Box3();
    for (const c of this.w.colliders) {
      box.min.copy(c.min); box.max.copy(c.max);
      if (ray.intersectBox(box, hit) && hit.distanceTo(a) < len - 0.3) return true;
    }
    return false;
  }

  // ---- Every frame ------------------------------------------------------------------
  // ctx: { dt, t, head, hands: [{ pos, trigger, grip, quat, ax, by } | null] }
  update({ dt, t, head, hands, btn = null }) {
    this.btn = btn;
    runTimers(this, dt);
    this.w.tick(t, dt);
    this.updateFx(dt);
    // How far you walked (teleports don't count).
    let spd = 0;
    if (this.lastHead && dt > 0) {
      const step = Math.hypot(head.x - this.lastHead.x, head.z - this.lastHead.z);
      if (step < 2) { spd = step / dt; if (this.disguised) this.dist += step; }
    }
    if (spd > STILL_SPEED) this.movedAt = this.time;
    this.lastHead = head.clone();
    this.time += dt;
    this.stunT = Math.max(0, this.stunT - dt);
    this.frozenT = Math.max(0, this.frozenT - dt);
    if (this.frozen) this.h.loco.velocity.set(0, 0, 0);
    this.updateExtras(dt, head, hands);

    if (this.phase === 'wait' || this.phase === 'over') {
      if (this.w.atExit(head)) { this.h.goHub(); return null; }
    }
    if (this.phase === 'wait') return this.updateWait(dt, hands);
    if (this.phase === 'over') {
      this.overT -= dt;
      if (this.overT <= 0) { this.enterWait(); return null; }
      this.w.drawBoard(['HIDE & SEEK', 'GAME OVER', 'Next game soon...']);
      return ['GAME OVER', `Hotel wins: ${this.wins}`, '#ffd56a'];
    }
    if (this.playing) return this.updatePlay(dt, head, hands);
    return null;
  }

  updateWait(dt, hands) {
    // Poke a mode button on the desk.
    for (let i = 0; i < 2; i++) {
      const hp = hands[i]?.pos;
      const on = this.w.buttons.find((b) => hp && hp.distanceTo(b.pos) < 0.17);
      if (on && !this.pressed[i]) { this.setGameMode(on.id); this.h.pulse(i, 0.6, 40); }
      this.pressed[i] = !!on;
    }
    const before = Math.ceil(this.waitT);
    this.waitT -= dt;
    if (this.mode === 'follower') this.waitT = Math.max(0.05, this.waitT);
    if (this.mode === 'leader' && (this.formT -= dt) <= 0) { this.formT = 0.4; this.send({ t: 'ho_form', left: Math.max(0, this.waitT), m: this.gameMode }); }
    if (Math.ceil(this.waitT) !== before && this.waitT > 0 && this.waitT < 5.5) this.h.sound.beep(this.waitT < 3.5 ? 990 : 660, 0.1, 0.12);
    const n = this.mode === 'leader' ? this.joiners.size : 0;
    this.w.drawBoard(['HIDE & SEEK', `MODE: ${this.gameMode.toUpperCase()}`, `STARTS IN ${Math.max(0, Math.ceil(this.waitT))}`, n > 1 ? `${n} PLAYERS` : (this.mp ? 'WAITING FOR PLAYERS' : 'SOLO GAME'), this.gameMode === 'infection' ? 'Shot hiders become seekers' : 'Shot hiders become ghosts']);
    if (this.waitT <= 0 && this.mode !== 'follower') {
      const crew = this.mode === 'leader' ? [...this.joiners].slice(0, MAX_CREW) : [this.myId];
      const seed = Math.floor(Math.random() * 1e9);
      if (crew.length > 1) {
        const seekers = [crew[Math.floor(Math.random() * crew.length)]];
        this.send({ t: 'ho_go', crew, seekers, seed, mode: this.gameMode });
        this.startGame(crew, seekers, seed, this.gameMode);
      } else {
        const solo = Math.random() < 0.5 ? 'hider' : 'seeker';
        this.startGame([this.myId], solo === 'seeker' ? [this.myId] : [], seed, this.gameMode, solo);
      }
      return null;
    }
    return [n > 1 ? `${n} PLAYERS · STARTS IN` : 'HIDE & SEEK IN', String(Math.max(0, Math.ceil(this.waitT))), '#ffd56a'];
  }

  updatePlay(dt, head, hands) {
    const hiding = this.phase === 'hide';
    this.phaseT -= dt;
    // The leader keeps the time.
    if (this.leads) {
      if (hiding && this.phaseT <= 0) { this.startSeek(); this.syncT = 0; }
      if ((this.syncT -= dt) <= 0) { this.syncT = SYNC_EVERY; this.send({ t: 'ho_sync', p: this.phase, T: +this.phaseT.toFixed(2) }); }
      if (!hiding && this.phaseT <= 0) this.checkEnd();
    } else if (!hiding && this.phaseT < -4) this.gameOver('hiders');   // the leader vanished
    if (hiding && Math.ceil(this.phaseT) !== Math.ceil(this.phaseT + dt) && this.phaseT < 5.5 && this.phaseT > 0) this.h.sound.beep(this.phaseT < 3.5 ? 990 : 660, 0.1, 0.12);
    if (!this.playing) return null;

    let role = this.role;
    this.blind.visible = hiding && role === 'seeker';
    if (this.blind.visible) this.teleportHold(this.w.seekerSpot, head);

    // Your disguise follows you (squashed under your eyes so you can see out).
    if (role === 'hider') {
      if (!this.myProp) this.setProp(Math.floor(Math.random() * HOTEL_PROPS.length));
      const by = this.btn ? this.btn.ax : (!!hands[0]?.ax || !!hands[1]?.ax);
      if (by && !this.lastAx) { this.setProp(this.propIndex + 1); this.h.sound.beep(600, 0.05, 0.08); }
      this.lastAx = by;
      // B/Y: taunt.
      const tb = this.btn ? this.btn.by : (!!hands[0]?.by || !!hands[1]?.by);
      this.tauntT = Math.max(0, this.tauntT - dt);
      if (tb && !this.lastBy) {
        if (this.tauntT <= 0) this.taunt();
        else this.h.hud.announce(`TAUNT READY IN ${Math.ceil(this.tauntT)} s`, 1.2, '#60e0ff');
      }
      this.lastBy = tb;
      const floor = this.w.floorAt(head);
      const room = Math.max(0.3, head.y - floor - 0.3);
      this.myProp.root.scale.set(1, Math.min(1, room / this.myProp.height), 1);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.h.camera.getWorldQuaternion(new THREE.Quaternion())).setY(0);
      this.myProp.update(dt, new THREE.Vector3(head.x, floor, head.z), fwd.lengthSq() > 1e-4 ? fwd.normalize().negate() : null);
    }

    // The gun.
    if (role === 'seeker' && !hiding && this.stunT <= 0 && this.frozenT <= 0) this.updateGun(dt, hands);
    else this.gun.update(dt, null);

    this.decoys?.update(dt);
    this.updateAiHiders(dt);
    this.updateBot(dt, head);

    // The board and your wrist (you may have just been shot, or the game ended).
    if (!this.playing) return null;
    role = this.role;
    const left = [...this.roles.values()].filter((r) => r === 'hider').length;
    const clock = fmt(Math.max(0, this.phaseT));
    this.w.drawBoard(['HIDE & SEEK', hiding ? 'HIDING TIME' : `${left} STILL HIDING`, hiding ? `SEEKER COMES IN ${Math.ceil(Math.max(0, this.phaseT))}` : `TIME ${clock}`, `MODE: ${this.solo ? 'SOLO' : this.gameMode.toUpperCase()}`]);
    if (hiding && role === 'seeker') return ['COUNTING... NO PEEKING', String(Math.ceil(Math.max(0, this.phaseT))), '#ff9040'];
    if (role === 'seeker') {
      if (this.frozenT > 0) return ['YOU ARE A SEEKER NOW', `Gun ready in ${Math.ceil(this.frozenT)}`, '#60ff80'];
      if (this.stunT > 0) return ['STUNNED', `${Math.ceil(this.stunT)}`, '#ff5040'];
      if (this.gun.needsPump) return ['PUMP! (GRIP)', `HEALTH ${this.hp} · ${left} HIDING · ${clock}`, '#ffb040'];
      return [`HEALTH ${this.hp} · ${left} HIDING`, clock, this.hp <= 30 ? '#ff5040' : '#ff9040'];
    }
    if (role === 'hider') return [`${HOTEL_PROPS[this.propIndex].name.toUpperCase()} · ${Math.round(this.dist)} m (+${moveCoins(this.dist)})`, `${hiding ? `HIDE! ${Math.ceil(this.phaseT)}` : `${left} HIDING · ${clock}`} · ${this.tauntT > 0 ? `TAUNT ${Math.ceil(this.tauntT)}` : 'TAUNT: B/Y'}`, '#60e0ff'];
    if (role === 'ghost') return ['GHOST - WATCHING', `${left} HIDING · ${clock}`, '#c0c8ff'];
    return ['OUT - WATCHING', `${left} HIDING · ${clock}`, '#ffd56a'];
  }

  // Keep the counting seeker in place.
  teleportHold(spot, head) {
    if (Math.hypot(head.x - spot.x, head.z - spot.z) > 0.6) this.teleport(spot);
  }

  updateGun(dt, hands) {
    const shot = this.gun.update(dt, hands[1], {
      onFire: () => { this.h.sound.bang?.(); this.h.pulse(1, 1, 140); },
      onPump: () => { this.h.sound.pump?.(); this.h.pulse(1, 0.5, 50); },
      onClick: () => { this.h.sound.beep(200, 0.04, 0.1, 'square'); this.h.hud.announce('PUMP IT: squeeze GRIP and let go', 1.5, '#ffb040'); },
    });
    if (!shot) return;
    const targets = [];
    this.decoys?.props.forEach((p, i) => targets.push({ pos: p.center(), radius: p.radius, ref: { kind: 'decoy', i } }));
    for (const a of this.aiHiders) targets.push({ pos: a.model.center(), radius: a.model.radius, ref: { kind: 'hider', id: a.id } });
    for (const [id, r] of this.roles) {
      if (r !== 'hider' || id === this.myId || id.startsWith?.('ai')) continue;
      const tg = this.h.remoteTarget?.(id);
      if (tg) targets.push({ pos: tg.pos, radius: tg.radius, ref: { kind: 'hider', id } });
    }
    const hit = shotgunHit(shot, targets, (a, b) => this.blocked(a, b));
    const end = hit ? hit.pos.clone() : shot.origin.clone().addScaledVector(shot.dir, 20);
    this.tracer(shot.origin, end);
    const r2 = (v) => Math.round(v * 100) / 100;
    this.send({ t: 'ho_shot', o: shot.origin.toArray().map(r2), e: end.toArray().map(r2) });
    if (!hit) return;
    if (hit.ref.kind === 'decoy') {
      this.decoys.props[hit.ref.i].hop();
      this.send({ t: 'ho_pop', i: hit.ref.i });
      this.missed();
    } else {
      this.send({ t: 'ho_hit', v: hit.ref.id });
      this.hiderShot(hit.ref.id, this.myId);
    }
  }

  // Solo: AI hiders stand still, and now and then sneak somewhere else.
  // ---- The fun extras (slide, diving board, splashes, secret spots) -----------------------------
  // Underwater (in the pool with your head under the surface)?
  get underwater() { return this.active && !!this.lastHead && this.lastHead.y < WATER_Y && this.w.inPool(this.lastHead); }

  setDoor(open, tell = true) {
    const p = this.w.extras.painting;
    p.target = open ? 1 : 0;
    this.doorT = open ? DOOR_OPEN_TIME : 0;
    this.h.sound.beep(open ? 300 : 200, 0.15, 0.08, 'triangle');
    if (tell) this.send({ t: 'ho_door', o: open ? 1 : 0 });
  }

  // Main calls this every frame right after moving you: while you ride the
  // slide it says where your body goes (and nothing else moves you).
  rideStep(dt, headLocal) {
    const r = this.ride;
    if (!r) return null;
    const sl = this.w.extras.slide;
    r.u = Math.min(1, r.u + (SLIDE_SPEED * dt) / sl.length);
    const p = sl.curve.getPointAt(r.u);
    if (r.u >= 1) {
      // Out of the tube: fly on into the pool.
      this.ride = null;
      const dir = sl.curve.getTangentAt(1).multiplyScalar(SLIDE_SPEED * 0.8);
      this.h.loco.velocity.copy(dir);
      return null;
    }
    return p.sub(headLocal).add(new THREE.Vector3(0, 0.15, 0));
  }

  updateExtras(dt, head, hands) {
    const x = this.w.extras, loco = this.h.loco;
    const able = this.active && !this.frozen && !this.ghost;
    // The painting door: touch it to open or close.
    x.painting.update(dt);
    if (this.doorT > 0 && (this.doorT -= dt) <= 0) this.setDoor(false);
    const touch = hands.some((h) => h && x.painting.touched(h.pos));
    if (touch && !this.lastDoorTouch && able) { this.setDoor(x.painting.target < 0.5); this.h.pulseBoth(0.4, 60); }
    this.lastDoorTouch = touch;
    if ((this.hopT = Math.max(0, (this.hopT || 0) - dt)) > 0 || !able || this.ride) { this.lastY = head.y; return; }
    // The laundry chute: in you go, down to the basement.
    const near = (p, r) => p.distanceTo(x.chute.pos) < r;
    if (near(head, 0.6) || hands.some((h) => h && near(h.pos, 0.35))) {
      this.teleport(x.basement.land.clone().add(new THREE.Vector3(-1.3, 0.4, 0)));   // beside the towel pile
      this.hopT = 1.5;
      this.h.sound.slide?.(0.8);
      this.h.hud.announce(['WHEEEE...', 'Down the laundry chute!', 'STAFF STAIRS (green door) take you back up'], 3, '#60e0ff');
      return;
    }
    // The staff stairs, back up to the restaurant.
    if (x.basement.atStairs(head)) { this.teleport(x.basement.upTo); this.hopT = 1.5; this.h.sound.beep(500, 0.1, 0.1); return; }
    // The water slide: step into the tube at the top of the tower.
    const sl = x.slide;
    if (Math.hypot(head.x - sl.entry.x, head.z - sl.entry.z) < 0.55 && head.y > sl.top && head.y < sl.top + 1.8) {
      this.ride = { u: 0 };
      this.h.sound.slide?.(sl.length / SLIDE_SPEED);
      this.h.pulseBoth(0.3, 300);
      this.h.challenge?.('slide');
      return;
    }
    // The diving board bounces you up off its end.
    const b = x.board;
    if (loco.grounded && head.x > b.x0 && head.x < b.x1 && head.z > b.z0 && head.z < b.z1 && head.y > b.y && head.y < b.y + 1.7) {
      loco.velocity.set(2.2, BOARD_BOUNCE, 0);
      this.hopT = 0.4;
      this.h.sound.taunt?.(4);
      this.h.pulseBoth(0.6, 80);
    }
    // Into the pool: SPLASH (everyone hears it).
    if (this.lastY !== undefined && this.lastY > WATER_Y && head.y <= WATER_Y && this.w.inPool(head) && dt > 0) {
      const speed = (this.lastY - head.y) / dt;
      if (speed > 1) {
        const big = speed > 4.5;
        this.splash(new THREE.Vector3(head.x, WATER_Y, head.z), big, true);
        const bt = this.bot;
        if (bt && this.phase === 'seek' && this.role === 'hider' && bt.state !== 'aim' && bt.state !== 'count') { bt.target = { me: true, pos: head.clone().setY(0) }; bt.state = 'walk'; bt.t = 10; }
      }
    }
    this.lastY = head.y;
  }

  splash(at, big, mine) {
    this.h.sound.splash?.(at, big);
    if (mine) { this.send({ t: 'ho_splash', p: [+at.x.toFixed(2), +at.z.toFixed(2)], b: big ? 1 : 0 }); this.h.pulseBoth(big ? 0.9 : 0.5, 200); }
    // Droplets.
    const n = big ? 90 : 45, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      const a = Math.random() * Math.PI * 2, r = Math.random() * (big ? 2.2 : 1.3);
      vel.push(new THREE.Vector3(Math.cos(a) * r, (big ? 3.5 : 2.2) + Math.random() * (big ? 3 : 1.5), Math.sin(a) * r));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const obj = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, color: 0xe8f8ff, transparent: true }));
    this.h.scene.add(obj);
    this.fx.push({ obj, vel, life: 1.4, kind: 'burst', floor: WATER_Y });
    // Ripples spreading on the water.
    for (let k = 0; k < (big ? 3 : 2); k++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(at.x, WATER_Y + 0.02, at.z);
      this.h.scene.add(ring);
      this.fx.push({ obj: ring, life: 1.6 + k * 0.4, max: 1.6 + k * 0.4, kind: 'ring', grow: (big ? 2.4 : 1.6) - k * 0.4 });
    }
  }

  // You (a hider) make a silly noise. Coins, but everyone hears where you are.
  taunt() {
    const k = Math.floor(Math.random() * TAUNTS.length);
    const at = this.myProp ? this.myProp.center() : this.h.loco.rig.clone();
    this.h.sound.taunt?.(k, at);
    this.myProp?.hop();
    this.tauntT = TAUNT_COOLDOWN;
    this.taunts++;
    this.h.earnCoins(TAUNT_COINS, TAUNTS[k]);
    this.h.pulseBoth(0.5, 120);
    this.h.challenge?.('taunt');
    this.send({ t: 'ho_taunt', k });
    // The bellhop heard that.
    const b = this.bot;
    if (b && this.phase === 'seek' && b.state !== 'aim' && b.state !== 'count') { b.target = { me: true, pos: at.clone() }; b.state = 'walk'; b.t = 10; }
  }

  updateAiHiders(dt) {
    for (const a of this.aiHiders) {
      if (this.phase === 'seek' || this.phase === 'hide') {
        if (!a.goal && (a.waitT -= dt) <= 0) {
          const cells = floorCells(this.w.rows);
          const here = this.w.grid.cellOf(a.ai.pos);
          const near = cells.filter(([x, y]) => Math.abs(x - here[0]) + Math.abs(y - here[1]) <= 5 && Math.abs(x - here[0]) + Math.abs(y - here[1]) >= 2);
          if (near.length) { const [x, y] = near[Math.floor(Math.random() * near.length)]; a.goal = this.w.grid.center(x, y, 0, new THREE.Vector3()); }
          a.waitT = 14 + Math.random() * 16;
        }
        if (a.goal) {
          const before = a.ai.pos.clone();
          const left = a.ai.moveTo(a.goal, dt);
          const mv = a.ai.pos.clone().sub(before).setY(0);
          if (mv.lengthSq() > 1e-6) a.heading.copy(mv.normalize());
          if (left < 0.3) a.goal = null;
        }
      }
      // Now and then an AI hider taunts too (that's your clue).
      if (this.phase === 'seek' && (a.tauntT -= dt) <= 0) {
        a.tauntT = 25 + Math.random() * 30;
        a.model.hop();
        this.h.sound.taunt?.(Math.floor(Math.random() * TAUNTS.length), a.model.center());
      }
      a.model.update(dt, new THREE.Vector3(a.ai.pos.x, 0, a.ai.pos.z), a.goal ? a.heading : null);
    }
  }

  // Solo: the bellhop seeker.
  updateBot(dt, head) {
    const b = this.bot;
    if (!b) return;
    const pos = b.ai.pos;
    const eye = pos.clone().setY(1.1);
    const meHiding = this.role === 'hider';
    const myCenter = this.myProp ? this.myProp.center() : head.clone();
    b.t -= dt;
    let moving = 0;
    if (b.state === 'count') { b.heading.set(0, 0, -1); }
    else if (b.state === 'pick') {
      // Pick something to check: you (much more likely if you just moved) or furniture.
      const opts = [];
      if (meHiding) {
        const seen = myCenter.distanceTo(eye) < 14 && !this.blocked(eye, myCenter);
        const moved = this.time - this.movedAt < MOVED_RECENT;
        opts.push({ w: moved ? (seen ? 14 : 5) : 0.9, me: true, pos: myCenter.clone() });
      }
      this.decoys?.props.forEach((p, i) => { const c = p.center(); const d = c.distanceTo(eye); if (d < 14) opts.push({ w: 1 / (1 + d * 0.3), i, pos: c }); });
      const sum = opts.reduce((s, o) => s + o.w, 0);
      let r = Math.random() * sum;
      b.target = opts.find((o) => (r -= o.w) <= 0) || opts[0] || null;
      b.state = b.target ? 'walk' : 'pick';
      b.t = 9;
    } else if (b.state === 'walk') {
      const tp = b.target.me ? myCenter : b.target.pos;
      if (b.target.me) b.target.pos.copy(tp);
      const close = tp.distanceTo(eye) < BOT_SHOOT_RANGE && !this.blocked(eye, tp);
      if (close || b.t <= 0) { b.state = close ? 'aim' : 'pick'; b.t = BOT_AIM; b.aimAt = tp.clone(); if (close) this.h.sound.pump?.(); }
      else {
        const before = pos.clone();
        b.ai.moveTo(tp, dt);
        const mv = pos.clone().sub(before).setY(0);
        moving = mv.length() / Math.max(dt, 1e-3);
        if (mv.lengthSq() > 1e-6) b.heading.copy(mv.normalize());
      }
    } else if (b.state === 'aim') {
      const to = b.aimAt.clone().sub(pos).setY(0);
      if (to.lengthSq() > 1e-4) b.heading.copy(to.normalize());
      if (b.t <= 0) {
        // BANG. You dodge if you moved away from where it aimed.
        const muzzle = eye.clone().addScaledVector(b.heading, 0.6);
        this.tracer(muzzle, b.aimAt);
        this.h.sound.bang?.(muzzle, 1);
        if (b.target.me) {
          if (meHiding && myCenter.distanceTo(b.aimAt) < 1.0 && !this.blocked(eye, myCenter)) this.hiderShot(this.myId, 'bot');
          else this.h.hud.announce(['MISSED YOU!', 'Keep moving... or freeze'], 1.5, '#60e0ff');
        } else if (b.target.i !== undefined) {
          this.decoys?.props[b.target.i]?.hop();
          b.hp -= MISS_COST;
          if (b.hp <= 0 && this.roles.get('bot') === 'seeker') { this.h.hud.announce(['THE BELLHOP IS OUT', 'Too much furniture shot'], 3, '#60ff80'); this.seekerOut('bot'); }
        }
        b.state = 'rest'; b.t = 1.3;
      }
    } else if (b.state === 'rest' && b.t <= 0) b.state = 'pick';
    b.model.update(dt, pos, b.heading, moving, 'walk');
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
