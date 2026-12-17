// HUSH Extreme Survival: the game logic.
//
// Flow:  station (step into a train)  ->  boarding (10 s, step out to cancel)
//        ->  items (30 s to poke an item on the poster)  ->  run (survive!)
//        ->  over (score)  ->  back to the station.
//
// In the hospital, monsters hunt you. Throw rocks and crowbars to hurt them.
// Every kill: the dead monster comes back AND a new, stronger one joins, so
// the horde keeps growing. Your score is how long you last (and your kills).
import * as THREE from '../../lib/three/three.module.js';
import { MonsterAI } from '../ai.js';
import { makePaleMonster } from '../creatures.js';
import { makeCrawler } from './crawler.js';
import { Throwables } from './throwables.js';
import { ITEMS } from './itemroom.js';

export const BOARD_TIME = 10;
export const ITEM_TIME = 30;
const RELEASE_TIME = 4;          // seconds before the first monster moves
const RESPAWN_DELAY = 3;         // a killed monster comes back after this
const DIE_TIME = 1.6;            // collapse animation

// Monster levels. Past the last entry, the last type repeats, tougher each time.
export const LEVELS = [
  { name: 'THE PALE ONE', hp: 100, speed: 1.0, make: () => makePaleMonster(1.25), height: 0.85, touch: 0.25 },
  { name: 'THE CRAWLER', hp: 150, speed: 1.15, make: () => makeCrawler(1.1), height: 0.7, touch: 0.3 },
];
export function levelStats(level) {
  const base = LEVELS[Math.min(level, LEVELS.length) - 1];
  const extra = Math.max(0, level - LEVELS.length);
  return { ...base, hp: base.hp + extra * 50, speed: base.speed + extra * 0.08, level };
}

export const formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// host: what the game provides:
//   scene, camera, hud, sound, loco, pulse(slot, s, ms), pulseBoth(s, ms),
//   station, itemRoom, world (the hospital), grid, setFog(near, far),
//   useHospital(on), jumpScare(level), goHub(), handRadius()
export class Survival {
  constructor(host) {
    this.h = host;
    this.phase = 'off';
    this.monsters = [];
    this.throwables = new Throwables(host.scene);
    this.item = -1;
    this.medkitUsed = false;
    this.kills = 0;
    this.time = 0;
    this.best = parseFloat(localStorage.getItem('hush.survivalBest')) || 0;
    this.lastPoke = [-1, -1];
    // Full-screen fade (black) in front of the camera.
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, fog: false }));
    this.fade.position.z = -0.12;
    this.fade.renderOrder = 20;
    this.fade.visible = false;
    host.camera.add(this.fade);
    this.fadeTo = 0;
  }

  get active() { return this.phase !== 'off'; }
  get allowRespawn() { return this.phase === 'station'; }

  // ---- Phases -------------------------------------------------------------------
  enterStation() {
    this.clearRun();
    this.phase = 'station';
    this.show('station');
    this.boardT = 0; this.train = -1; this.doors = 0;
    for (const i of [0, 1]) { this.h.station.setDoors(i, 0); this.h.station.setBoard(i, null); }
    this.h.useHospital(false);
    this.h.setFog(6, 34);
    this.teleport(this.h.station.spawn);
    this.fade.material.opacity = 1; this.fadeTo = 0;
    this.h.hud.announce(['ABANDONED SUBWAY', 'Step into a train to start EXTREME SURVIVAL', 'Exit stairs behind you go back'], 5, '#f2e6b0');
  }

  enterItems() {
    this.phase = 'items';
    this.show('items');
    this.itemT = ITEM_TIME;
    this.item = -1;
    this.teleport(this.h.itemRoom.spawn);
    this.h.setFog(20, 60);
    this.fade.material.opacity = 1; this.fadeTo = 0;
    this.h.itemRoom.draw(-1, ITEM_TIME);
    this.h.sound.chime();
    this.h.hud.announce(['CHOOSE ONE ITEM', 'Poke it on the giant poster', `${ITEM_TIME} seconds`], 4, '#a0c8f0');
  }

  startRun() {
    this.phase = 'run';
    this.show('run');
    this.time = 0;
    this.kills = 0;
    this.nextLevel = 2;
    this.medkitUsed = false;
    this.release = RELEASE_TIME;
    this.spareT = 20;
    this.h.useHospital(true);
    this.h.setFog(2.5, 15);
    const w = this.h.world;
    const start = w.spawns[Math.floor(Math.random() * w.spawns.length)];
    this.teleport(start);
    this.fade.material.opacity = 1; this.fadeTo = 0;
    // Rocks and crowbars.
    this.throwables.clear();
    for (const sp of w.pickupSpots) this.throwables.add(sp.kind, sp.pos);
    // The first monster: level 1, as far away as possible (but on your floor).
    this.spawnMonster(1, start);
    const it = ITEMS[this.item];
    this.h.hud.announce(['SURVIVE', it ? `You brought: ${it.name}` : 'You brought nothing', 'Throw rocks and crowbars (trigger, swing, let go)'], 5, '#ff5040');
    this.h.sound.growl();
  }

  gameOver() {
    this.phase = 'over';
    this.overT = 7;
    const newBest = this.time > this.best;
    if (newBest) { this.best = this.time; localStorage.setItem('hush.survivalBest', String(this.best)); }
    this.h.loco.velocity.set(0, 0, 0);
    this.result = ['YOU DIED', `You lasted ${formatTime(this.time)}  ·  ${this.kills} kill${this.kills === 1 ? '' : 's'}`, newBest ? 'NEW BEST TIME!' : `Best: ${formatTime(this.best)}`];
    this.h.jumpScare(() => this.h.hud.announce(this.result, 5.5, '#ff3030'));
  }

  leave() { this.clearRun(); this.phase = 'off'; this.fade.visible = false; this.h.useHospital(false); this.show('off'); }

  // Only draw the place you're in (lights elsewhere would cost frame rate).
  show(where) {
    this.h.station.group.visible = where === 'station';
    this.h.itemRoom.group.visible = where === 'items';
  }

  clearRun() {
    for (const m of this.monsters) { m.skitter?.stop(); m.model.removeFrom(this.h.scene); this.h.scene.remove(m.bar); }
    this.monsters = [];
    this.throwables.clear();
  }

  teleport(p) {
    const { loco } = this.h;
    loco.setSpawn(p.clone().setY(p.y - 0.7));
    loco.respawn();
    loco.velocity.set(0, 0, 0);
  }

  // ---- Monsters ---------------------------------------------------------------
  // Spawn a monster of a level at a monster spawn far from `awayFrom`.
  spawnMonster(level, awayFrom) {
    const w = this.h.world, stats = levelStats(level);
    const spots = w.monsterSpawns.length ? w.monsterSpawns : [w.monsterSpawn];
    // Prefer spawns on your floor, far from you.
    const score = (p) => p.distanceTo(awayFrom) - Math.abs(p.y - awayFrom.y) * 6 + Math.random() * 4;
    const sorted = [...spots].sort((a, b) => score(b) - score(a));
    const pos = sorted[Math.min(sorted.length - 1, Math.floor(Math.random() * 2))].clone();
    const model = stats.make();
    model.addTo(this.h.scene);
    const bar = healthBar();
    this.h.scene.add(bar);
    const m = {
      level, stats, hp: stats.hp, model, bar, barT: 0,
      ai: new MonsterAI(this.h.grid, pos),
      stagger: 0, dieT: -1, flinch: 0,
      skitter: this.h.sound.attachSkitter(model.root),
    };
    this.monsters.push(m);
    return m;
  }

  hurt(m, dmg, dir) {
    if (m.dieT >= 0) return;
    m.hp -= dmg;
    m.barT = 3;
    m.stagger = 0.55;
    m.flinch = 1;
    m.ai.pos.addScaledVector(dir, 0.25); // knocked back a little
    this.h.sound.beep(140, 0.12, 0.25, 'sawtooth');
    if (m.hp <= 0) {
      m.hp = 0;
      m.dieT = 0;
      this.kills++;
      this.h.sound.screech();
      this.h.pulseBoth(0.8, 200);
      const name = levelStats(this.nextLevel).name;
      this.h.hud.announce([`KILL #${this.kills}!`, 'It is coming back...', `...and ${name} is coming too`], 4, '#60ff80');
      // It comes back, and a stronger one joins.
      const lvl = m.level;
      const where = this.h.loco.rig.clone();
      setTimeoutGame(this, RESPAWN_DELAY, () => { if (this.phase === 'run') this.spawnMonster(lvl, where); });
      const next = this.nextLevel++;
      setTimeoutGame(this, RESPAWN_DELAY + 1.5, () => { if (this.phase === 'run') { this.spawnMonster(next, where); this.h.sound.growl(); } });
    } else {
      this.h.sound.growl();
    }
  }

  // ---- Every frame ----------------------------------------------------------------
  // ctx: { dt, t, head (world), hands: [{pos, trigger}|null] }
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
      if (this.train < 0 && tr >= 0) {
        this.train = tr; this.boardT = BOARD_TIME;
        this.h.sound.beep(880, 0.2, 0.15);
        hud.announce(['ALL ABOARD', `Leaving in ${BOARD_TIME} seconds`, 'Step out to change your mind'], 3, '#ffb040');
      } else if (this.train >= 0 && tr < 0 && this.boardT > 0) {
        station.setBoard(this.train, null);
        this.train = -1;
        hud.announce('You stepped off the train', 2);
      }
      if (this.train >= 0) {
        const before = Math.ceil(this.boardT);
        this.boardT -= dt;
        if (Math.ceil(this.boardT) !== before && this.boardT > 0) this.h.sound.beep(this.boardT < 3.5 ? 990 : 660, 0.1, 0.12);
        station.setBoard(this.train, this.boardT > 0 ? String(Math.ceil(this.boardT)) : 'GO');
        if (this.boardT <= 0) {
          // Doors slam, lights out, then the item room.
          this.doors = Math.min(1, this.doors + dt * 2.5);
          station.setDoors(this.train, this.doors);
          if (this.doors >= 1 && this.fadeTo === 0) { this.fadeTo = 1; this.h.sound.beep(90, 0.5, 0.3, 'sawtooth'); this.h.pulseBoth(0.6, 300); }
          if (fm.opacity >= 0.99) this.enterItems();
        }
        return [this.boardT > 0 ? 'DEPARTING IN' : 'DOORS CLOSING', this.boardT > 0 ? String(Math.ceil(this.boardT)) : '!', '#ffb040'];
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
      if (this.itemT <= 0 && fm.opacity >= 0.99) this.startRun();
      return [this.item >= 0 ? ITEMS[this.item].name : 'CHOOSE ITEM', String(Math.max(0, Math.ceil(this.itemT))), '#a0c8f0'];
    }

    if (this.phase === 'run' || this.phase === 'over') {
      const live = this.phase === 'run';
      if (live) this.time += dt;
      if (this.release > 0) {
        this.release -= dt;
        if (this.release <= 0) { hud.announce(['IT IS AWAKE', 'RUN'], 2.5, '#ff3030'); this.h.sound.growl(); }
      }
      // Monsters get faster the longer you last.
      const ramp = 1 + Math.min(0.6, this.time / 240);
      const targets = [];
      for (const m of this.monsters) {
        const awake = live && this.release <= 0;
        if (m.dieT >= 0) {
          m.dieT += dt;
          const k = Math.min(1, m.dieT / DIE_TIME);
          m.model.root.rotation.z = k * 1.4;
          m.model.root.position.y = m.ai.pos.y - k * 0.3;
          m.ai.moving = 0;
          if (m.skitter) m.skitter.setVolume(0);
          continue;
        }
        if (m.stagger > 0) { m.stagger -= dt; m.ai.moving = 0; }
        else if (awake) m.ai.update(dt, head, m.stats.speed * ramp);
        else m.ai.moving = 0;
        m.model.update(dt, m.ai.pos, m.ai.heading, m.ai.moving);
        // Flinch: rear back when hit.
        m.flinch = Math.max(0, m.flinch - dt * 3);
        m.model.root.rotation.x = -m.flinch * 0.35;
        if (m.skitter) m.skitter.setVolume(Math.min(1, m.ai.moving / 2) * 0.9);
        const centre = m.ai.pos.clone().setY(m.ai.pos.y + m.stats.height * m.model.size);
        targets.push({ pos: centre, radius: m.model.radius * 0.9, ref: m });
        // Health bar over its head (shown for a bit after a hit).
        m.barT -= dt;
        m.bar.visible = m.barT > 0;
        if (m.bar.visible) { m.bar.position.copy(centre).setY(centre.y + 0.9); m.bar.setFill(m.hp / m.stats.hp); }
        // Touch = death (unless your med kit saves you).
        if (live && awake) {
          const r = m.model.radius + m.stats.touch;
          const touchHead = Math.hypot(head.x - m.ai.pos.x, head.z - m.ai.pos.z) < r && Math.abs(head.y - (m.ai.pos.y + 0.8)) < 1.6;
          const touchHand = hands.some((hd) => hd && hd.pos.distanceTo(centre) < m.model.radius * 0.9);
          if (touchHead || touchHand) this.caught(m, head);
        }
      }
      // Remove fully collapsed monsters.
      for (const m of this.monsters.filter((x) => x.dieT >= DIE_TIME + 1)) {
        m.skitter?.stop(); m.model.removeFrom(this.h.scene); this.h.scene.remove(m.bar);
      }
      this.monsters = this.monsters.filter((x) => x.dieT < DIE_TIME + 1);

      // Throwing.
      const power = ITEMS[this.item]?.id === 'strong' ? 2 : 1;
      const hits = this.throwables.update(dt, live ? hands : [null, null], this.h.world.colliders, targets, {
        power, haptic: pulse, onThrow: () => this.h.sound.beep(300, 0.05, 0.05, 'triangle'),
      });
      for (const hit of hits) this.hurt(hit.ref, hit.damage, hit.dir);
      // A fresh rock now and then, so you never run out.
      this.spareT -= dt;
      if (live && this.spareT <= 0) {
        this.spareT = 15;
        const spots = this.h.world.pickupSpots.filter((s) => !this.throwables.near(s.pos));
        if (spots.length) this.throwables.add('rock', spots[Math.floor(Math.random() * spots.length)].pos);
      }

      if (this.phase === 'over') {
        this.overT -= dt;
        if (this.overT <= 0) this.enterStation();
        return ['YOU LASTED', formatTime(this.time), '#ff6050'];
      }
      const n = this.monsters.filter((m) => m.dieT < 0).length;
      const kit = ITEMS[this.item]?.id === 'medkit' && !this.medkitUsed ? ' +KIT' : '';
      return [`ALIVE ${formatTime(this.time)}`, `KILLS ${this.kills} · ${n} HUNTING${kit}`, this.release > 0 ? '#f2e6b0' : '#ff6050'];
    }
    return null;
  }

  caught(m, head) {
    if (ITEMS[this.item]?.id === 'medkit' && !this.medkitUsed) {
      // The med kit saves you once: the monster is thrown back and stunned.
      this.medkitUsed = true;
      m.stagger = 2.5;
      m.flinch = 1;
      const away = m.ai.pos.clone().sub(head).setY(0).normalize();
      m.ai.pos.addScaledVector(away, 1.2);
      this.h.sound.chime();
      this.h.pulseBoth(1, 300);
      this.h.hud.announce(['MED KIT USED!', 'It saved you once. RUN!'], 3, '#60ff80');
      return;
    }
    this.gameOver();
  }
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
