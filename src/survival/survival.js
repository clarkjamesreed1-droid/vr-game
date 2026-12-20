// HUSH Extreme Survival: the game logic.
//
// Flow:  station (step into a train)  ->  boarding (10 s, step out to cancel)
//        ->  items (30 s to poke an item on the poster)  ->  run (survive!)
//        ->  over (score)  ->  back to the station.
//
// In the hospital, monsters hunt you. Throw rocks and crowbars to hurt them,
// or bring the shotgun. The noise maker lures them away. Every kill: the dead
// monster comes back AND a new, stronger one joins, so the horde keeps
// growing. Your score is how long you last (and the kills).
//
// Multiplayer (up to 5 in one run): the first player to step into a train
// LEADS the run; everyone else who boards before it leaves comes along. The
// leader's game runs the monsters and sends where they are 10 times a second;
// everyone else draws them, checks if they got caught, and sends their hits
// to the leader. Dead players watch until the whole team is dead.
import * as THREE from '../../lib/three/three.module.js';
import { MonsterAI } from '../ai.js';
import { makePaleMonster } from '../creatures.js';
import { makeCrawler } from './crawler.js';
import { makeGut, makeManyEyed, makeSwallower } from './beasts.js';
import hospitalDef from '../maps/hospital.js';
import { Throwables } from './throwables.js';
import { Shotgun, shotgunHit, gunDamage, gunLevel } from './shotgun.js';
import { ITEMS } from './itemroom.js';

export const BOARD_TIME = 10;
export const ITEM_TIME = 30;
export const MAX_CREW = 5;        // players in one run
const RELEASE_TIME = 4;           // seconds before the first monster moves
const RESPAWN_DELAY = 3;          // a killed monster comes back after this
const DIE_TIME = 1.6;             // collapse animation
const EXTRA_ROCKS = 70;           // scattered around the hospital on top of the map's own
const SPARE_ROCK_EVERY = 6;       // seconds: a fresh rock appears somewhere
const MAX_ROCKS = 80;
const NOISE_TIME = 8;             // seconds the noise maker beeps
const NOISE_RECHARGE = 6;         // seconds after it stops before it can go again
const SYNC_EVERY = 0.1;           // leader sends monsters this often

// Monster levels. Past the last entry the types repeat, tougher and faster
// each time round.
//   gait 'burst': waddles slowly, then sprints (The Gut)
//   sight: only fast while its big eye can see you (The Many-Eyed)
//   hearing: hunts by sound only; tongue: grabs you from this far (The Swallower)
export const LEVELS = [
  { name: 'THE PALE ONE', hp: 100, speed: 1.0, make: () => makePaleMonster(1.25), height: 0.85, touch: 0.25 },
  { name: 'THE CRAWLER', hp: 150, speed: 1.15, make: () => makeCrawler(1.1), height: 0.7, touch: 0.3 },
  { name: 'THE GUT', hp: 200, speed: 1.2, make: () => makeGut(1), height: 1.35, touch: 0.3, gait: 'burst' },
  { name: 'THE MANY-EYED', hp: 250, speed: 1.25, make: () => makeManyEyed(1), height: 1.0, touch: 0.3, sight: true },
  { name: 'THE SWALLOWER', hp: 300, speed: 1.3, make: () => makeSwallower(1), height: 0.68, touch: 0.3, hearing: true, tongue: 2.6 },
];
export function levelStats(level) {
  const n = LEVELS.length;
  const base = LEVELS[(level - 1) % n];
  const round = Math.floor((level - 1) / n);
  return { ...base, hp: base.hp + round * 150, speed: base.speed + round * 0.15, level };
}
export const FLOOR_NAMES = hospitalDef.floorNames || [];
const SIGHT_RANGE = 14;   // the Many-Eyed sees this far (same floor, no wall between)
const RADIO_HEAR = 20;    // m: a walkie-talkie (or someone talking into one) is heard this far (build 74)
const HEAR_NEAR = 5;      // the Swallower always hears you this close...
const HEAR_RUN = 20;      // ...and hears you moving fast (> RUN_SPEED) this far
const RUN_SPEED = 1.6;    // m/s
const LASH_TIME = 0.7;    // seconds a tongue lash takes (out and back)
const MAX_SCORES = 10;

// High scores (saved on the headset): best runs, longest first.
export function loadScores() {
  try { const l = JSON.parse(localStorage.getItem('hush.survivalScores') || '[]'); return Array.isArray(l) ? l : []; } catch { return []; }
}
export function addScore(list, run) {
  const out = [...list, run].sort((a, b) => b.t - a.t).slice(0, MAX_SCORES);
  return { list: out, rank: out.indexOf(run) };
}

export const formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const itemId = (i) => ITEMS[i]?.id || null;

// host: what the game provides:
//   scene, camera, hud, sound, loco, pulse(slot, s, ms), pulseBoth(s, ms),
//   station, itemRoom, world (the hospital), grid, setFog(near, far),
//   useHospital(on), jumpScare(after), goHub(), handRadius(),
//   mp: { on(), id(), send(msg), players() -> [{ id, name, head, alive }] } (multiplayer; optional)
export class Survival {
  constructor(host) {
    this.h = host;
    this.phase = 'off';
    this.monsters = [];
    this.throwables = new Throwables(host.scene);
    this.shotgun = new Shotgun(host.scene);
    this.item = -1;
    this.medkitUsed = false;
    this.kills = 0;
    this.time = 0;
    this.best = parseFloat(localStorage.getItem('hush.survivalBest')) || 0;
    this.scores = loadScores();
    host.station.setScores?.(this.scores);
    this.floor = 0; this.topFloor = 0; this.seenFloors = new Set();
    this.preyPrev = new Map();
    this.lastPoke = [-1, -1];
    this.mode = 'solo';          // solo | leader | follower
    this.rid = '';               // run id (multiplayer)
    this.crew = [];              // player ids in this run (you included)
    this.dead = false;           // you died (multiplayer: now watching)
    this.noises = [];            // active noise makers: { pos, until }
    this.nextId = 1;
    // Full-screen fade (black) in front of the camera.
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, fog: false }));
    this.fade.position.z = -0.12;
    this.fade.renderOrder = 20;
    this.fade.visible = false;
    host.camera.add(this.fade);
    this.fadeTo = 0;
    // Every walkable hospital cell (not stairs): where extra rocks can go.
    this.rockCells = [];
    const g = host.grid;
    if (g) g.levels.forEach((rows, l) => rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (g.walkable(x, y, l) && !g.stairOf(x, y, l) && ch === '.') this.rockCells.push(g.center(x, y, l));
    })));
  }

  get active() { return this.phase !== 'off'; }
  get allowRespawn() { return this.phase === 'station'; }
  get mp() { return this.h.mp?.on() ? this.h.mp : null; }
  get myId() { return this.h.mp?.id() || 'me'; }
  // Where you are, for other players: station | items | run
  get place() { return this.phase === 'over' ? 'run' : this.phase; }
  send(msg) { this.mp?.send({ ...msg, rid: this.rid }); }

  // ---- Phases -------------------------------------------------------------------
  enterStation() {
    this.clearRun();
    this.phase = 'station';
    this.mode = 'solo'; this.rid = ''; this.crew = []; this.forming = null;
    this.show('station');
    this.boardT = 0; this.train = -1; this.doors = 0;
    for (const i of [0, 1]) { this.h.station.setDoors(i, 0); this.h.station.setBoard(i, null); }
    this.h.useHospital(false);
    this.h.setFog(6, 34);
    this.teleport(this.h.station.spawn);
    this.fade.material.opacity = 1; this.fadeTo = 0;
    this.h.hud.announce(['ABANDONED SUBWAY', 'Step into a train to start EXTREME SURVIVAL', `Friends who board too come along (up to ${MAX_CREW})`], 5, '#f2e6b0');
  }

  enterItems() {
    this.phase = 'items';
    this.show('items');
    this.itemT = ITEM_TIME;
    this.waitStart = 0;
    this.item = -1;
    this.teleport(this.h.itemRoom.spawn);
    this.h.setFog(20, 60);
    this.fade.material.opacity = 1; this.fadeTo = 0;
    this.h.itemRoom.draw(-1, ITEM_TIME);
    this.h.sound.chime();
    const who = this.crew.length > 1 ? `${this.crew.length} players: everyone picks their own` : 'Poke it on the giant poster';
    this.h.hud.announce(['CHOOSE ONE ITEM', who, `${ITEM_TIME} seconds`], 4, '#a0c8f0');
  }

  // spawnIndex: which player spawn the crew starts at (the leader picks).
  startRun(spawnIndex = null) {
    this.phase = 'run';
    this.show('run');
    this.time = 0;
    this.kills = 0;
    this.nextLevel = 2;
    this.medkitUsed = false;
    this.dead = false;
    this.deadAt = 0;
    this.release = RELEASE_TIME;
    this.spareT = SPARE_ROCK_EVERY;
    this.syncT = 0;
    this.noises = [];
    this.timers = [];
    this.alive = new Map(this.crew.map((id) => [id, true]));
    this.floor = -1; this.topFloor = 0; this.seenFloors = new Set();
    this.preyPrev = new Map();
    this.results = new Map();
    this.h.useHospital(true);
    this.h.setFog(2.5, 15);
    const w = this.h.world;
    const si = spawnIndex ?? Math.floor(Math.random() * w.spawns.length);
    this.spawnIndex = si;
    const start = w.spawns[si % w.spawns.length].clone();
    // Spread the crew out a little around the spawn.
    const k = Math.max(0, this.crew.indexOf(this.myId));
    start.x += (k % 3 - 1) * 0.7; start.z += (Math.floor(k / 3)) * 0.7;
    this.teleport(start);
    this.fade.material.opacity = 1; this.fadeTo = 0;
    // Rocks and crowbars: the map's spots plus lots of extra rocks lying around.
    this.throwables.clear();
    for (const sp of w.pickupSpots) this.throwables.add(sp.kind, sp.pos);
    const cells = [...this.rockCells].sort(() => Math.random() - 0.5);
    for (const c of cells.slice(0, EXTRA_ROCKS)) this.throwables.add('rock', c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)));
    // Your item.
    this.shotgun.reset();
    this.noiseItem = null;
    this.noiseReadyAt = 0;
    if (itemId(this.item) === 'noise') {
      this.noiseItem = this.throwables.add('noise', start.clone().add(new THREE.Vector3(0.35, 0, -0.35)));
      this.beeper = this.beeper || this.h.sound.attachBeeper?.(new THREE.Object3D());
      if (this.beeper) { this.beeper.parent?.remove(this.beeper); this.noiseItem.mesh.add(this.beeper); this.beeper.setVolume(0); }
    }
    // The first monster: level 1, as far away as possible (on your floor).
    if (this.mode !== 'follower') this.spawnMonster(1, start);
    const it = ITEMS[this.item];
    const how = { shotgun: 'Right hand: TRIGGER shoots, GRIP pumps', noise: 'Grab it at your feet, throw it, they chase it', medkit: 'It saves you from one hit', strong: 'Your throws hit twice as hard' }[it?.id] || 'Throw rocks and crowbars (trigger, swing, let go)';
    this.h.hud.announce(['SURVIVE', it ? `You brought: ${it.name}` : 'You brought nothing', how], 5, '#ff5040');
    this.h.sound.growl();
  }

  // You died (solo: game over; multiplayer: you watch until the team is gone).
  die() {
    if (this.dead) return;
    this.dead = true;
    this.deadAt = this.time;
    this.h.loco.velocity.set(0, 0, 0);
    if (this.mode === 'solo') return this.gameOver();
    this.h.jumpScare(() => { if (this.phase === 'run') this.h.hud.announce(['YOU DIED', `You lasted ${formatTime(this.deadAt)}`, 'Watch your team - nobody can see you'], 4, '#ff3030'); });
    this.send({ t: 'sv_dead', time: this.time });
    if (this.mode === 'leader') this.playerDied(this.myId, this.time);
  }

  // Leader: a player is dead. When nobody is left, the run ends for everyone.
  playerDied(id, time) {
    if (!this.alive.get(id)) return;
    this.alive.set(id, false);
    this.results.set(id, time);
    if ([...this.alive.values()].some(Boolean)) return;
    const results = this.crew.map((pid) => [pid, this.results.get(pid) ?? this.time]);
    this.send({ t: 'sv_end', results, kills: this.kills });
    this.gameOver(results);
  }

  gameOver(results = null) {
    if (this.phase !== 'run') return;
    const wasDead = this.dead;
    this.phase = 'over';
    this.overT = 7;
    const mine = this.dead ? this.deadAt : this.time;
    const newBest = mine > this.best;
    if (newBest) { this.best = mine; localStorage.setItem('hush.survivalBest', String(this.best)); }
    const run = { t: Math.round(mine * 10) / 10, k: this.kills, f: this.topFloor + 1, n: this.crew.length || 1, d: Date.now() };
    const { list, rank } = addScore(this.scores, run);
    this.scores = list;
    try { localStorage.setItem('hush.survivalScores', JSON.stringify(list)); } catch { /* storage full */ }
    this.h.station.setScores?.(list, rank);
    const floorLine = `Highest floor: ${this.topFloor + 1} (${FLOOR_NAMES[this.topFloor] || ''})`;
    this.h.loco.velocity.set(0, 0, 0);
    if (results && this.crew.length > 1) {
      const team = Math.max(...results.map((r) => r[1]));
      this.result = ['THE TEAM IS DEAD', `Team lasted ${formatTime(team)}  ·  ${this.kills} kill${this.kills === 1 ? '' : 's'}`, `You: ${formatTime(mine)}${newBest ? '  (NEW BEST!)' : rank >= 0 ? `  (#${rank + 1} on the board)` : ''}`, floorLine];
    } else {
      this.result = ['YOU DIED', `You lasted ${formatTime(mine)}  ·  ${this.kills} kill${this.kills === 1 ? '' : 's'}`, newBest ? 'NEW BEST TIME!' : rank >= 0 ? `#${rank + 1} on the high-score board` : `Best: ${formatTime(this.best)}`, floorLine];
    }
    if (wasDead) setTimeoutGame(this, 1.9, () => this.h.hud.announce(this.result, 5.5, '#ff3030')); // after any jump scare
    else { this.dead = true; this.h.jumpScare(() => this.h.hud.announce(this.result, 5.5, '#ff3030')); }
  }

  leave() {
    if (this.phase === 'station' && this.train >= 0) this.stepOff();
    this.clearRun(); this.phase = 'off'; this.fade.visible = false; this.h.useHospital(false); this.show('off');
  }

  // Only draw the place you're in (lights elsewhere would cost frame rate).
  show(where) {
    this.h.station.group.visible = where === 'station';
    this.h.itemRoom.group.visible = where === 'items';
  }

  clearRun() {
    for (const m of this.monsters) this.removeMonster(m);
    this.monsters = [];
    this.throwables.clear();
    this.shotgun.visible = false;
    this.noises = [];
    this.timers = [];
    if (this.beeper) this.beeper.setVolume(0);
  }

  teleport(p) {
    const { loco } = this.h;
    loco.setSpawn(p.clone().setY(p.y - 0.7));
    loco.respawn();
    loco.velocity.set(0, 0, 0);
  }

  // ---- Monsters ---------------------------------------------------------------
  makeMonster(id, level, pos) {
    const stats = levelStats(level);
    const model = stats.make();
    model.addTo(this.h.scene);
    const bar = healthBar();
    this.h.scene.add(bar);
    const m = {
      id, level, stats, hp: stats.hp, model, bar, barT: 0,
      ai: new MonsterAI(this.h.grid, pos),
      stagger: 0, dieT: -1, flinch: 0,
      skitter: this.h.sound.attachSkitter(model.root),
      goal: pos.clone(), heading: new THREE.Vector3(0, 0, 1),
      alert: 0, lash: 0, lashCd: 0, gaitT: Math.random() * 3, seeT: 0, sees: false, heard: null, wander: null,
    };
    this.monsters.push(m);
    return m;
  }

  removeMonster(m) { m.skitter?.stop(); m.model.removeFrom(this.h.scene); this.h.scene.remove(m.bar); }

  // Leader/solo: spawn a monster of a level at a monster spawn far from `awayFrom`.
  spawnMonster(level, awayFrom) {
    const w = this.h.world;
    const spots = w.monsterSpawns.length ? w.monsterSpawns : [w.monsterSpawn];
    // Prefer spawns on your floor, far from you.
    const score = (p) => p.distanceTo(awayFrom) - Math.abs(p.y - awayFrom.y) * 6 + Math.random() * 4;
    const sorted = [...spots].sort((a, b) => score(b) - score(a));
    const pos = sorted[Math.min(sorted.length - 1, Math.floor(Math.random() * 2))].clone();
    return this.makeMonster(this.nextId++, level, pos);
  }

  // Damage a monster. Followers send it to the leader (and flinch it locally).
  hurt(m, dmg, dir, by = this.myId) {
    if (m.dieT >= 0) return;
    if (this.mode === 'follower') {
      this.send({ t: 'sv_hit', id: m.id, dmg, dx: +dir.x.toFixed(2), dz: +dir.z.toFixed(2) });
      m.barT = 3; m.flinch = 1;
      m.bar.setFill(Math.max(0, m.hp - dmg) / m.stats.hp);
      this.h.sound.beep(140, 0.12, 0.25, 'sawtooth');
      return;
    }
    m.hp -= dmg;
    m.barT = 3;
    m.stagger = 0.55;
    m.flinch = 1;
    m.ai.pos.addScaledVector(dir, 0.25); // knocked back a little
    if (by === this.myId) this.h.sound.beep(140, 0.12, 0.25, 'sawtooth');
    if (m.hp <= 0) {
      m.hp = 0;
      m.dieT = 0;
      this.kills++;
      const next = this.nextLevel++;
      const name = levelStats(next).name;
      this.killAnnounce(next, by);
      this.send({ t: 'sv_kill', kills: this.kills, by, next });
      // It comes back, and a stronger one joins.
      const lvl = m.level;
      const where = m.ai.pos.clone();
      setTimeoutGame(this, RESPAWN_DELAY, () => { if (this.phase === 'run') this.spawnMonster(lvl, where); });
      setTimeoutGame(this, RESPAWN_DELAY + 1.5, () => { if (this.phase === 'run') { this.spawnMonster(next, where); this.h.sound.growl(); } });
      void name;
    } else {
      this.h.sound.growl();
    }
  }

  killAnnounce(next, by) {
    this.h.sound.screech();
    if (by === this.myId) this.h.pulseBoth(0.8, 200);
    const who = by === this.myId ? `KILL #${this.kills}!` : `${this.h.mp?.name?.(by) || 'A TEAMMATE'} GOT A KILL (#${this.kills})`;
    const up = itemId(this.item) === 'shotgun' && this.kills % 2 === 0 ? `GUN LEVEL ${gunLevel(this.kills)}! ${Math.round(gunDamage(this.kills))} damage a shot` : null;
    this.h.hud.announce([who, up || 'It is coming back...', `...and ${levelStats(next).name} is coming too`], 4, '#60ff80');
    if (up) this.h.sound.chime();
  }

  // ---- Network messages (main.js passes them in) ----------------------------------
  onMessage(m) {
    const me = this.myId;
    // Station: a run is forming / leaving.
    if (m.t === 'sv_form') {
      if (this.phase !== 'station' || this.mode === 'leader') return;
      this.forming = { rid: m.rid, leader: m.f, left: m.left, at: performance.now() };
      if (this.mode === 'follower' && this.rid === m.rid) this.boardT = m.left;
      return;
    }
    if (m.t === 'sv_cancel') {
      if (this.forming?.rid === m.rid) this.forming = null;
      if (this.phase === 'station' && this.mode === 'follower' && this.rid === m.rid) {
        this.mode = 'solo'; this.rid = ''; this.train = -1; // re-forms next frame if still aboard
        this.h.station.setBoard(0, null); this.h.station.setBoard(1, null);
      }
      return;
    }
    if (m.rid !== this.rid || !this.rid) return;
    switch (m.t) {
      case 'sv_join': if (this.mode === 'leader' && this.phase === 'station') this.boarders.add(m.f); break;
      case 'sv_unjoin': if (this.mode === 'leader') this.boarders.delete(m.f); break;
      case 'sv_go':
        if (this.phase !== 'station' || this.mode !== 'follower') return;
        if (m.crew.includes(me)) { this.crew = m.crew; this.boardT = 0; }
        else { this.mode = 'solo'; this.rid = ''; this.train = -1; this.h.hud.announce(['THAT TRAIN IS FULL', `${MAX_CREW} players max - wait for the next one`], 3, '#ffb040'); }
        break;
      case 'sv_start':
        if (this.mode !== 'follower' || this.phase !== 'items') return;
        this.crew = m.crew;
        this.startRun(m.spawn);
        break;
      case 'sv_m': if (this.mode === 'follower' && this.phase === 'run') this.applySnapshot(m.m, m.time, m.kills); break;
      case 'sv_kill': if (this.mode === 'follower' && this.phase === 'run') { this.kills = m.kills; this.killAnnounce(m.next, m.by); } break;
      case 'sv_hit': if (this.mode === 'leader') { const mo = this.monsters.find((x) => x.id === m.id); if (mo) this.hurt(mo, m.dmg, new THREE.Vector3(m.dx, 0, m.dz), m.f); } break;
      case 'sv_stun': if (this.mode === 'leader') { const mo = this.monsters.find((x) => x.id === m.id); if (mo) { mo.stagger = 2.5; mo.flinch = 1; mo.ai.pos.add(new THREE.Vector3(m.dx, 0, m.dz).multiplyScalar(1.2)); } } break;
      case 'sv_noise': this.noises.push({ pos: new THREE.Vector3(m.x, m.y, m.z), until: this.time + m.dur }); break;
      case 'sv_shot': this.h.sound.bang?.(new THREE.Vector3(m.x, m.y, m.z), 0.8); break;
      case 'sv_dead':
        if (this.mode === 'leader') this.playerDied(m.f, m.time);
        if (this.phase === 'run' && !this.dead) this.h.hud.announce([`${this.h.mp?.name?.(m.f) || 'A TEAMMATE'} DIED`, 'Keep going!'], 3, '#ff5040');
        break;
      case 'sv_end': if (this.mode === 'follower') { this.kills = m.kills; this.gameOver(m.results); } break;
    }
  }

  // A player left the room.
  playerLeft(id) {
    if (this.mode === 'leader') {
      this.boarders?.delete(id);
      if (this.phase === 'run' && this.alive.has(id)) this.playerDied(id, this.time);
      return;
    }
    if (this.mode === 'follower' && this.forming?.leader === id) this.forming = null;
    if (this.mode !== 'follower' || this.leader !== id) return;
    // Our leader is gone.
    if (this.phase === 'station') { this.mode = 'solo'; this.rid = ''; this.train = -1; }
    else if (this.phase === 'items') { this.mode = 'solo'; this.crew = [this.myId]; this.h.hud.announce(['THE LEADER LEFT', 'You will play this one solo'], 3, '#ffb040'); }
    else if (this.phase === 'run') { this.h.hud.announce(['THE LEADER LEFT', 'This run is over'], 3, '#ff5040'); this.dead = true; this.gameOver(); }
  }

  // Follower: the leader says where the monsters are.
  applySnapshot(list, time, kills) {
    this.time = time; this.kills = kills;
    const seen = new Set();
    for (const [id, level, x, y, z, h, mv, hp, dieT, flinch, alert = 0, lash = 0] of list) {
      seen.add(id);
      let m = this.monsters.find((q) => q.id === id);
      if (!m) { m = this.makeMonster(id, level, new THREE.Vector3(x, y, z)); this.h.sound.growl(); }
      m.goal.set(x, y, z);
      m.heading.set(Math.sin(h), 0, Math.cos(h));
      m.ai.moving = mv;
      if (hp < m.hp) { m.barT = 3; }
      m.hp = hp;
      if (dieT >= 0 && m.dieT < 0) { m.dieT = dieT; }
      m.netFlinch = flinch;
      m.alert = alert; m.lash = lash;
    }
    for (const m of this.monsters.filter((q) => !seen.has(q.id))) this.removeMonster(m);
    this.monsters = this.monsters.filter((q) => seen.has(q.id));
  }

  // ---- Station: boarding, alone or together --------------------------------------------
  stepOff() {
    if (this.mode === 'leader') this.send({ t: 'sv_cancel' });
    else if (this.mode === 'follower') this.send({ t: 'sv_unjoin' });
    this.mode = 'solo'; this.rid = '';
  }

  boardTrain(tr) {
    this.train = tr;
    const f = this.forming && performance.now() - this.forming.at < 1500 && this.forming.left > 0.3 ? this.forming : null;
    if (f && this.mp) {
      // Join the run that's already forming.
      this.mode = 'follower'; this.rid = f.rid; this.leader = f.leader; this.boardT = f.left;
      this.send({ t: 'sv_join' });
      this.h.hud.announce(['ALL ABOARD', 'Joining the run that is leaving', 'Step out to change your mind'], 3, '#ffb040');
    } else {
      this.boardT = BOARD_TIME;
      if (this.mp) {
        this.mode = 'leader'; this.rid = `${this.myId}-${Date.now()}`; this.leader = this.myId;
        this.boarders = new Set([this.myId]);
        this.formT = 0;
      }
      this.h.hud.announce(['ALL ABOARD', `Leaving in ${BOARD_TIME} seconds`, this.mp ? 'Friends: get on now to come along' : 'Step out to change your mind'], 3, '#ffb040');
    }
    this.h.sound.beep(880, 0.2, 0.15);
  }

  // ---- Every frame ----------------------------------------------------------------
  // ctx: { dt, t, head (world), hands: [{pos, trigger, grip, quat}|null] }
  // Returns wrist lines + colour, or null.
  update({ dt, t, head, hands }) {
    const { station, itemRoom, hud, pulse } = this.h;
    // Fade in/out.
    const fm = this.fade.material;
    fm.opacity += Math.sign(this.fadeTo - fm.opacity) * Math.min(Math.abs(this.fadeTo - fm.opacity), dt * 1.6);
    this.fade.visible = fm.opacity > 0.01;
    runTimers(this, dt);

    if (this.phase === 'station') {
      station.tick(t);
      if (station.atExit(head)) { this.h.goHub(); return null; }
      const tr = station.trainAt(head);
      const leaving = this.train >= 0 && this.boardT <= 0;
      if (this.train < 0 && tr >= 0) this.boardTrain(tr);
      else if (this.train >= 0 && tr < 0 && !leaving) {
        station.setBoard(this.train, null);
        this.train = -1;
        this.stepOff();
        hud.announce('You stepped off the train', 2);
      }
      // A run is forming: show it on the boards so others know to get on.
      if (this.train < 0 && this.forming && performance.now() - this.forming.at < 1500) {
        for (const i of [0, 1]) station.setBoard(i, `${Math.ceil(this.forming.left)}`);
      } else if (this.train < 0) { station.setBoard(0, null); station.setBoard(1, null); }
      if (this.train >= 0) {
        const before = Math.ceil(this.boardT);
        if (this.mode !== 'follower' || this.boardT <= 0) this.boardT -= dt; // followers follow the leader's clock
        else this.boardT = Math.max(0.01, this.boardT - dt);
        if (this.mode === 'leader' && this.boardT > 0 && (this.formT -= dt) <= 0) { this.formT = 0.4; this.send({ t: 'sv_form', left: this.boardT }); }
        if (this.mode === 'leader' && this.boardT <= 0 && !this.crew.length) {
          this.crew = [...this.boarders].slice(0, MAX_CREW);
          this.send({ t: 'sv_go', crew: this.crew });
        }
        if (this.mode === 'solo' && !this.crew.length && this.boardT <= 0) this.crew = [this.myId];
        if (Math.ceil(this.boardT) !== before && this.boardT > 0) this.h.sound.beep(this.boardT < 3.5 ? 990 : 660, 0.1, 0.12);
        station.setBoard(this.train, this.boardT > 0 ? String(Math.ceil(this.boardT)) : 'GO');
        if (this.boardT <= 0) {
          // Doors slam, lights out, then the item room.
          this.doors = Math.min(1, this.doors + dt * 2.5);
          station.setDoors(this.train, this.doors);
          if (this.doors >= 1 && this.fadeTo === 0) { this.fadeTo = 1; this.h.sound.beep(90, 0.5, 0.3, 'sawtooth'); this.h.pulseBoth(0.6, 300); }
          if (fm.opacity >= 0.99) this.enterItems();
        }
        const n = this.mode === 'leader' ? this.boarders.size : 0;
        return [this.boardT > 0 ? (n > 1 ? `${n} ABOARD · LEAVING` : 'DEPARTING IN') : 'DOORS CLOSING', this.boardT > 0 ? String(Math.ceil(this.boardT)) : '!', '#ffb040'];
      }
      return null;
    }

    if (this.phase === 'items') {
      this.itemT -= dt;
      for (let i = 0; i < 2; i++) {
        const k = hands[i] ? itemRoom.itemAt(hands[i].pos, this.h.handRadius()) : -1;
        if (k >= 0 && k !== this.lastPoke[i] && k !== this.item) {
          this.item = k;
          pulse(i, 0.6, 60);
          this.h.sound.beep(990, 0.08, 0.12);
        }
        this.lastPoke[i] = k;
      }
      itemRoom.draw(this.item, this.itemT);
      if (this.itemT <= 0 && this.fadeTo === 0) this.fadeTo = 1;
      if (this.itemT <= 0 && fm.opacity >= 0.99) {
        if (this.mode === 'leader') {
          const spawn = Math.floor(Math.random() * this.h.world.spawns.length);
          this.send({ t: 'sv_start', crew: this.crew, spawn });
          this.startRun(spawn);
        } else if (this.mode === 'follower') {
          // Wait (in the dark) for the leader to start; don't wait forever.
          this.waitStart += dt;
          if (this.waitStart > 6) { this.mode = 'solo'; this.crew = [this.myId]; this.startRun(); }
        } else this.startRun();
      }
      return [this.item >= 0 ? ITEMS[this.item].name : 'CHOOSE ITEM', String(Math.max(0, Math.ceil(this.itemT))), '#a0c8f0'];
    }

    if (this.phase === 'run' || this.phase === 'over') return this.updateRun(dt, head, hands);
    return null;
  }

  updateRun(dt, head, hands) {
    const { hud, pulse } = this.h;
    const live = this.phase === 'run';
    const playing = live && !this.dead;
    const leads = this.mode !== 'follower';
    if (live && leads) this.time += dt;
    if (this.release > 0) {
      this.release -= dt;
      if (this.release <= 0) { hud.announce(['IT IS AWAKE', 'RUN'], 2.5, '#ff3030'); this.h.sound.growl(); }
    }
    // Who the monsters hunt: living players (you and your team), or a noise maker.
    this.noises = this.noises.filter((n) => n.until > this.time);
    const prey = [], preySpd = [];
    if (leads) {
      const add = (id, pos) => {
        const prev = this.preyPrev.get(id);
        const now = prev && dt > 0 ? Math.hypot(pos.x - prev.pos.x, pos.z - prev.pos.z) / dt : 0;
        const spd = prev ? prev.spd + (Math.min(now, 12) - prev.spd) * Math.min(1, dt * 6) : 0; // smoothed
        this.preyPrev.set(id, { pos: pos.clone(), spd });
        prey.push(pos); preySpd.push(spd);
      };
      if (!this.dead) add(this.myId, head);
      for (const p of this.h.mp?.on() ? this.h.mp.players() : []) {
        if (this.crew.includes(p.id) && this.alive.get(p.id) && p.head) add(p.id, p.head);
      }
    }
    // Which floor you're on (announce each new one).
    if (playing) this.trackFloor(head);
    // Monsters get faster the longer you last.
    const ramp = 1 + Math.min(0.6, this.time / 240);
    const targets = [];
    for (const m of this.monsters) {
      const awake = live && this.release <= 0;
      if (m.dieT >= 0) {
        m.dieT += dt;
        const k = Math.min(1, m.dieT / DIE_TIME);
        if (!leads) m.ai.pos.lerp(m.goal, 0.2);
        m.model.root.rotation.z = k * 1.4;
        m.model.root.position.y = m.ai.pos.y - k * 0.3;
        m.ai.moving = 0;
        if (m.skitter) m.skitter.setVolume(0);
        continue;
      }
      if (leads) {
        if (m.stagger > 0) { m.stagger -= dt; m.ai.moving = 0; }
        else if (awake) {
          const { target, mult } = this.brain(m, dt, prey, preySpd, head);
          m.ai.update(dt, target, m.stats.speed * ramp * mult);
        } else m.ai.moving = 0;
        if (m.stats.tongue) this.updateLash(m, dt, awake, prey);
        m.model.update(dt, m.ai.pos, m.ai.heading, m.ai.moving);
        m.heading.copy(m.ai.heading);
      } else {
        // Follower: glide towards where the leader says it is.
        m.ai.pos.lerp(m.goal, 1 - Math.exp(-dt * 12));
        m.model.update(dt, m.ai.pos, m.heading, m.ai.moving);
        m.flinch = Math.max(m.flinch, m.netFlinch || 0);
      }
      // Flinch: rear back when hit.
      m.flinch = Math.max(0, m.flinch - dt * 3);
      m.model.root.rotation.x = -m.flinch * 0.35;
      m.model.setAlert?.(m.alert);
      m.model.lash?.(m.lash);
      if (m.skitter) m.skitter.setVolume(Math.min(1, m.ai.moving / 2) * 0.9);
      const centre = m.ai.pos.clone().setY(m.ai.pos.y + m.stats.height * m.model.size);
      targets.push({ pos: centre, radius: m.model.radius * 0.9, ref: m });
      // Health bar over its head (shown for a bit after a hit).
      m.barT -= dt;
      m.bar.visible = m.barT > 0;
      if (m.bar.visible) { m.bar.position.copy(centre).setY(centre.y + 0.9); if (leads || m.hp >= 0) m.bar.setFill(m.hp / m.stats.hp); }
      // Touch = death (unless your med kit saves you).
      if (playing && awake) {
        const r = m.model.radius + m.stats.touch;
        const touchHead = Math.hypot(head.x - m.ai.pos.x, head.z - m.ai.pos.z) < r && Math.abs(head.y - (m.ai.pos.y + 0.8)) < 1.6;
        const touchHand = hands.some((hd) => hd && hd.pos.distanceTo(centre) < m.model.radius * 0.9);
        // The Swallower's tongue reaches you while it's lashing out in front of it.
        let tongued = false;
        if (m.stats.tongue && m.lash > 0.2 && m.lash < 0.75) {
          const dx = head.x - m.ai.pos.x, dz = head.z - m.ai.pos.z, d = Math.hypot(dx, dz);
          const fwd = (dx * m.heading.x + dz * m.heading.z) / Math.max(0.01, d * Math.hypot(m.heading.x, m.heading.z));
          tongued = d < m.stats.tongue && fwd > 0.75 && Math.abs(head.y - (m.ai.pos.y + 0.7)) < 1.3;
        }
        if (touchHead || touchHand || tongued) this.caught(m, head);
      }
    }
    // Remove fully collapsed monsters (followers: the leader's list decides).
    if (leads) {
      for (const m of this.monsters.filter((x) => x.dieT >= DIE_TIME + 1)) this.removeMonster(m);
      this.monsters = this.monsters.filter((x) => x.dieT < DIE_TIME + 1);
    }
    // Leader: tell everyone where the monsters are.
    if (this.mode === 'leader' && (this.syncT -= dt) <= 0) {
      this.syncT = SYNC_EVERY;
      const r2 = (v) => Math.round(v * 100) / 100;
      this.send({
        t: 'sv_m', time: r2(this.time), kills: this.kills,
        m: this.monsters.map((m) => [m.id, m.level, r2(m.ai.pos.x), r2(m.ai.pos.y), r2(m.ai.pos.z), r2(Math.atan2(m.ai.heading.x, m.ai.heading.z)), r2(m.ai.moving), m.hp, m.dieT >= 0 ? r2(m.dieT) : -1, r2(m.flinch), r2(m.alert), r2(m.lash)]),
      });
    }

    // Your item: the shotgun takes the right hand.
    const gun = itemId(this.item) === 'shotgun' && playing;
    const throwHands = gun ? [hands[0], null] : hands;
    if (gun) {
      const shot = this.shotgun.update(dt, hands[1], {
        onFire: (s) => { this.h.sound.bang?.(); pulse(1, 1, 140); this.send({ t: 'sv_shot', x: +s.origin.x.toFixed(2), y: +s.origin.y.toFixed(2), z: +s.origin.z.toFixed(2) }); },
        onPump: () => { this.h.sound.pump?.(); pulse(1, 0.5, 50); },
        onClick: () => { this.h.sound.beep(200, 0.04, 0.1, 'square'); hud.announce('PUMP IT: squeeze GRIP and let go', 1.5, '#ffb040'); },
      });
      if (shot) {
        const hit = shotgunHit(shot, targets, (a, b) => this.blocked(a, b));
        if (hit) this.hurt(hit.ref, gunDamage(this.kills), shot.dir.clone().setY(0).normalize());
      }
    } else this.shotgun.update(dt, null);

    // Throwing (rocks, crowbars and the noise maker).
    const power = itemId(this.item) === 'strong' ? 2 : 1;
    const hits = this.throwables.update(dt, playing ? throwHands : [null, null], this.h.world.colliders, targets, {
      power, haptic: pulse, onThrow: () => this.h.sound.beep(300, 0.05, 0.05, 'triangle'),
      onLand: (it) => { if (it.kind === 'noise') this.noiseLanded(it); },
    });
    for (const hit of hits) if (hit.damage > 0) this.hurt(hit.ref, hit.damage, hit.dir);
    this.updateNoiseMaker();

    // A fresh rock now and then, so you never run out.
    this.spareT -= dt;
    if (live && this.spareT <= 0) {
      this.spareT = SPARE_ROCK_EVERY;
      if (this.throwables.items.length < MAX_ROCKS) {
        const near = this.rockCells.filter((c) => Math.abs(c.y - head.y) < 2.5 && c.distanceTo(head) < 14 && !this.throwables.near(c));
        const pool = near.length ? near : this.rockCells;
        if (pool.length) this.throwables.add('rock', pool[Math.floor(Math.random() * pool.length)]);
      }
    }

    if (this.phase === 'over') {
      this.overT -= dt;
      if (this.overT <= 0) this.enterStation();
      return ['YOU LASTED', formatTime(this.dead ? this.deadAt : this.time), '#ff6050'];
    }
    const n = this.monsters.filter((m) => m.dieT < 0).length;
    if (this.dead) return ['DEAD - WATCHING', `${formatTime(this.time)} · ${n} HUNTING`, '#ff6050'];
    if (gun && this.shotgun.needsPump) return ['PUMP! (GRIP)', `KILLS ${this.kills} · ${n} HUNTING`, '#ffb040'];
    const gl = gun ? ` · GUN LV${gunLevel(this.kills)}` : '';
    const kit = itemId(this.item) === 'medkit' && !this.medkitUsed ? ' +KIT' : '';
    const nz = this.noiseItem ? (this.noiseUntil > this.time ? ' · BEEPING' : this.time < this.noiseReadyAt ? ' · NOISE...' : ' · NOISE OK') : '';
    return [`ALIVE ${formatTime(this.time)} · FLOOR ${Math.max(0, this.floor) + 1}`, `KILLS ${this.kills} · ${n} HUNTING${kit}${nz}${gl}`, this.release > 0 ? '#f2e6b0' : '#ff6050'];
  }

  // Leader: where a monster goes and how fast (a multiple of its speed).
  brain(m, dt, prey, preySpd, head) {
    const pos = m.ai.pos;
    const noise = nearest(this.noises.map((n) => n.pos), pos, m.stats.hearing ? 45 : 30)
      || nearest((this.h.radioNoises?.() || []).map((n) => n.pos), pos, RADIO_HEAR);   // walkie-talkies (build 74)
    let target = noise || nearest(prey, pos) || head, mult = 1;
    m.alert = 0;
    if (m.stats.gait === 'burst') {               // waddle 2.4 s, sprint 1.2 s
      m.gaitT += dt;
      const sprint = m.gaitT % 3.6 > 2.4;
      mult = sprint ? 1.6 : 0.65;
      m.alert = sprint ? 1 : 0;
    }
    if (m.stats.sight) {                          // fast only while its big eye sees you
      if ((m.seeT -= dt) <= 0) {
        m.seeT = 0.3;
        const p = nearest(prey, pos);
        const eye = pos.clone().setY(pos.y + 1.1);
        m.sees = !!p && p.distanceTo(pos) < SIGHT_RANGE && Math.abs(p.y - pos.y - 1.2) < 2 && !this.blocked(eye, p);
      }
      mult = m.sees ? 1.3 : 0.7;
      m.alert = m.sees ? 1 : 0;
    }
    if (m.stats.hearing && !noise) {              // hunts by sound only
      let heard = null, hd = Infinity;
      prey.forEach((p, i) => {
        const d = p.distanceTo(pos);
        if ((d < HEAR_NEAR || (d < HEAR_RUN && preySpd[i] > RUN_SPEED)) && d < hd) { hd = d; heard = p; }
      });
      if (heard) { m.heard = heard.clone(); m.wander = null; }
      if (!heard && m.heard && m.heard.distanceTo(pos) < 1.5) m.heard = null;   // got there: nothing
      m.alert = m.heard ? 1 : 0;
      if (heard || m.heard) target = heard || m.heard;
      else {
        if (!m.wander || m.wander.distanceTo(pos) < 1.5) {
          const same = this.rockCells.filter((c) => Math.abs(c.y - pos.y) < 1);
          const pool = same.length ? same : this.rockCells;
          m.wander = pool[Math.floor(Math.random() * pool.length)]?.clone() || head.clone();
        }
        target = m.wander;
        mult = 0.55;
      }
    }
    return { target, mult };
  }

  // Leader: the Swallower's tongue lashes out at prey just in front of it.
  updateLash(m, dt, awake, prey) {
    m.lashCd = Math.max(0, m.lashCd - dt);
    if (m.lash > 0) { m.lash += dt / LASH_TIME; if (m.lash >= 1) m.lash = 0; return; }
    if (!awake || m.lashCd > 0 || m.stagger > 0) return;
    const p = nearest(prey, m.ai.pos, m.stats.tongue + 0.3);
    if (!p || Math.abs(p.y - m.ai.pos.y - 1.2) > 1.6) return;
    m.lash = 0.001;
    m.lashCd = 2.2;
    this.h.sound.beep?.(70, 0.25, 0.3, 'sawtooth');
  }

  // Which floor of the hospital you're on; a new one is announced once.
  trackFloor(head) {
    const g = this.h.grid;
    if (!g) return;
    const fl = g.cellOf(head)[2];
    if (fl === this.floor) return;
    this.floor = fl;
    this.topFloor = Math.max(this.topFloor, fl);
    if (this.seenFloors.has(fl)) return;
    this.seenFloors.add(fl);
    if (this.time > 1) this.h.hud.announce([`FLOOR ${fl + 1}`, FLOOR_NAMES[fl] || ''], 2.5, '#c8d8e0');
  }

  // The noise maker hit the ground: it beeps and every monster goes for it.
  noiseLanded(it) {
    if (this.time < this.noiseReadyAt) { this.h.hud.announce(['NOISE MAKER IS RECHARGING', `${Math.ceil(this.noiseReadyAt - this.time)} s`], 1.5, '#ffb040'); return; }
    this.noiseUntil = this.time + NOISE_TIME;
    this.noiseReadyAt = this.noiseUntil + NOISE_RECHARGE;
    this.noises.push({ pos: it.pos.clone(), until: this.noiseUntil, mine: true });
    this.send({ t: 'sv_noise', x: +it.pos.x.toFixed(2), y: +it.pos.y.toFixed(2), z: +it.pos.z.toFixed(2), dur: NOISE_TIME });
    this.h.hud.announce(['BEEP BEEP BEEP', 'The monsters are going for the noise!'], 2.5, '#e0a020');
  }

  updateNoiseMaker() {
    const it = this.noiseItem;
    if (!it) return;
    const on = this.noiseUntil > this.time && it.held < 0;
    if (!on && this.noises.some((n) => n.mine)) this.noises = this.noises.filter((n) => !n.mine);
    if (on) { const n = this.noises.find((q) => q.mine); if (n) n.pos.copy(it.pos); }
    this.beeper?.setVolume(on ? 1.6 : 0);
    const lamp = it.mesh.userData.lamp;
    const blink = on && Math.floor(this.time * 6) % 2 === 0;
    lamp.material.color.setHex(blink ? 0xff3010 : this.time >= this.noiseReadyAt ? 0x20ff40 : 0x401000);
  }

  // Is there a wall between a and b (for shotgun shots)?
  blocked(a, b) {
    const ray = new THREE.Ray(a.clone(), b.clone().sub(a).normalize());
    const len = a.distanceTo(b);
    const hit = new THREE.Vector3(), box = new THREE.Box3();
    for (const c of this.h.world.colliders) {
      box.min.copy(c.min); box.max.copy(c.max);
      if (ray.intersectBox(box, hit) && hit.distanceTo(a) < len - 0.3) return true;
    }
    return false;
  }

  caught(m, head) {
    if (itemId(this.item) === 'medkit' && !this.medkitUsed) {
      // The med kit saves you once: the monster is thrown back and stunned.
      this.medkitUsed = true;
      m.stagger = 2.5;
      m.flinch = 1;
      const away = m.ai.pos.clone().sub(head).setY(0).normalize();
      if (this.mode === 'follower') this.send({ t: 'sv_stun', id: m.id, dx: +away.x.toFixed(2), dz: +away.z.toFixed(2) });
      else m.ai.pos.addScaledVector(away, 1.2);
      this.h.sound.chime();
      this.h.pulseBoth(1, 300);
      this.h.hud.announce(['MED KIT USED!', 'It saved you once. RUN!'], 3, '#60ff80');
      return;
    }
    this.die();
  }
}

function nearest(points, from, maxDist = Infinity) {
  let best = null, bd = maxDist;
  for (const p of points) { const d = p.distanceTo(from); if (d < bd) { bd = d; best = p; } }
  return best;
}

// Timers that run on game time (so they pause with the game, unlike setTimeout).
function setTimeoutGame(self, delay, fn) { (self.timers ||= []).push({ t: delay, fn }); }
function runTimers(self, dt) {
  if (!self.timers?.length) return;
  for (const tm of self.timers) tm.t -= dt;
  const due = self.timers.filter((tm) => tm.t <= 0);
  self.timers = self.timers.filter((tm) => tm.t > 0);
  for (const tm of due) tm.fn();
}

// A little health bar that always faces you (one sprite, redrawn on change).
function healthBar() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 16;
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false, transparent: true }));
  sp.scale.set(0.8, 0.1, 1);
  sp.renderOrder = 9;
  sp.visible = false;
  let last = -1;
  sp.setFill = (k) => {
    const q = Math.round(k * 50);
    if (q === last) return;
    last = q;
    const g = c.getContext('2d');
    g.fillStyle = '#200000'; g.fillRect(0, 0, 128, 16);
    g.fillStyle = k > 0.5 ? '#ff2a1a' : k > 0.25 ? '#ff8a1a' : '#ffe01a';
    g.fillRect(3, 3, Math.max(0, 122 * k), 10);
    tex.needsUpdate = true;
  };
  return sp;
}
