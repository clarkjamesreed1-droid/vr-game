// HUSH: entry point. Sets up the VR scene and runs the game loop.
//
// URL options:  ?map=test        movement test room (no round)
//               ?role=monster    force your solo role (or ?role=survivor)
// Flow: factory hub -> Be the Monster lobby (vote map -> mode -> theme) -> round -> lobby.
import * as THREE from '../lib/three/three.module.js';
import { VRButton } from '../lib/three/VRButton.js';
import { Locomotion, extendArms } from './locomotion.js';
import { buildWorld, makeSign } from './world.js';
import { buildMap } from './map.js';
import backrooms1 from './maps/backrooms1.js';
import { Round, pickScrollSpots, formatTime } from './round.js';
import { Scrolls } from './scrolls.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { buildLobby } from './lobby.js';
import { VoteCycle } from './vote.js';
import { buildHub } from './hub.js';
import { Grid, gridFromDef, MonsterAI, SurvivorAI, MONSTER_RELEASE_DELAY } from './ai.js';
import { makePaleMonster, makeSurvivor, makeClawHand, makeMonkeyHand, monkeyMaterials, pulseMonkeyGlow } from './creatures.js';
import { Gore } from './gore.js';

export const BUILD = 'Shadow monkey - build 10';

const params = new URLSearchParams(location.search);
const TEST_ROOM = params.get('map') === 'test';
const FORCE_ROLE = params.get('role'); // 'monster' | 'survivor' | null (50/50)

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 80);
camera.position.set(0, 1.6, 0); // only used outside VR; the headset drives it in VR
const rig = new THREE.Group();   // moving this moves the player
rig.add(camera);
scene.add(rig);

// ---- World -----------------------------------------------------------------
const world = TEST_ROOM ? buildWorld(scene) : buildMap(scene, backrooms1);
const lobby = TEST_ROOM ? null : buildLobby(scene);
const hub = TEST_ROOM ? null : buildHub(scene, [
  { id: 'btm', label: 'BE THE MONSTER', x: 0, color: 0xb01010 },
]);
const saved = parseFloat(localStorage.getItem('hush.bodyLength'));
const loco = new Locomotion(
  lobby ? [...world.colliders, ...lobby.colliders, ...hub.colliders] : world.colliders,
  Number.isFinite(saved) ? { bodyLength: saved } : {},
);
const SPAWN_DROP = -0.7; // start slightly above the floor and settle
const randomSpawn = () => {
  const list = world.spawns || [world.spawn];
  return list[Math.floor(Math.random() * list.length)].clone().setY(SPAWN_DROP);
};
loco.setSpawn(randomSpawn());

const hud = new Hud(scene, camera);
const sound = new Sound(camera, scene);
const scrolls = TEST_ROOM ? null : new Scrolls(scene, world.colliders);
// Solo play: you are the only real player, so there is 1 survivor (you or the AI).
const round = TEST_ROOM ? null : new Round(1);
const grid = TEST_ROOM ? null : new Grid(gridFromDef(backrooms1));
const vote = TEST_ROOM ? null : new VoteCycle();
let gameState = 'idle'; // idle (not in VR) | hub | lobby | round
let myVote = -1;
let roundSetup = null;
let role = 'survivor';       // your role this round: 'survivor' | 'monster'
let monsters = [];           // AI monsters: { ai, model, skitter }
let bot = null;              // AI survivor: { ai, model }
let releaseIn = 0;           // seconds until the monster is let loose
let frozenAt = null;         // player held in place (monster waiting to be released)

// Red flash when you die (a sphere around your head).
const deathFx = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0x8a0000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, fog: false }),
);
deathFx.renderOrder = 20;
camera.add(deathFx);
let deathFade = 0;
let killHow = '';            // 'head' | 'half' | 'touch'
const gore = TEST_ROOM ? null : new Gore(scene, world.colliders);

// Grabbing (when you are the monster).
const RIP_DISTANCE = 0.35;   // pull a part this far from where you grabbed it
const grab = { hold: -1, pull: -1, part: null, grabPoint: new THREE.Vector3(), carried: [] };
const lastGrab = [false, false];
const lastHandPos = [new THREE.Vector3(), new THREE.Vector3()];
const handVel = [new THREE.Vector3(), new THREE.Vector3()];
const handQuats = [new THREE.Quaternion(), new THREE.Quaternion()];

if (TEST_ROOM) {
  const sign = makeSign([
    'HUSH - movement test room',
    'Push and pull the floor and walls with your hands to move.',
    'Slap down + throw your arms up to jump.',
    'Recalibrate hand height: arms hang relaxed, then',
    'press BOTH thumbsticks in and hold 2 seconds.',
    'Press A or X to respawn.',
    BUILD,
  ], 1.8, 0.9);
  sign.position.set(0, 1.0, -1.2);
  scene.add(sign);
}

// ---- Controllers -----------------------------------------------------------
// Slot 0 = left hand, slot 1 = right hand (whatever order the headset reports).
const sources = [null, null];
const grips = [0, 1].map((i) => {
  const grip = renderer.xr.getControllerGrip(i);
  grip.addEventListener('connected', (e) => {
    grip.userData.slot = e.data.handedness === 'right' ? 1 : 0;
    sources[grip.userData.slot] = e.data;
  });
  grip.addEventListener('disconnected', () => {
    if (grip.userData.slot !== undefined) sources[grip.userData.slot] = null;
    grip.userData.slot = undefined;
  });
  rig.add(grip);
  return grip;
});

// Player body visuals: dark hands + arms reaching from the shoulders.
const monsterArmMat = new THREE.MeshLambertMaterial({ color: 0xa6a2ac });
const monkeyArmMat = monkeyMaterials().fur; // black fur with glowing purple cracks
const handMeshes = [0, 1].map(() => {
  const m = makeMonkeyHand(1.25);
  m.visible = false;
  scene.add(m);
  return m;
});
const clawHands = [0, 1].map(() => {
  const c = makeClawHand(1.15);
  c.visible = false;
  scene.add(c);
  return c;
});
const armGeo = new THREE.CylinderGeometry(0.035, 0.045, 1, 10);
armGeo.translate(0, 0.5, 0); // pivot at the shoulder end
const armMeshes = [0, 1].map(() => {
  const m = new THREE.Mesh(armGeo, monkeyArmMat);
  m.visible = false;
  scene.add(m);
  return m;
});

function pulse(slot, strength, ms) {
  const act = sources[slot]?.gamepad?.hapticActuators?.[0];
  if (act?.pulse) act.pulse(Math.min(1, strength), ms);
}
const pulseBoth = (s, ms) => { pulse(0, s, ms); pulse(1, s, ms); };
// Test hook: automated checks can fake controllers outside VR (players never use this).
let debugInput = null; // { hands: [Vector3|null, Vector3|null] (rig-local), buttons: [[...bools], [...bools]] }
function pressed(slot, button) {
  if (debugInput) return !!debugInput.buttons?.[slot]?.[button];
  return !!sources[slot]?.gamepad?.buttons?.[button]?.pressed;
}
const BTN = { trigger: 0, grip: 1, stick: 3, ax: 4 };

// ---- Round flow --------------------------------------------------------------
function clearAI() {
  for (const m of monsters) { m.skitter?.stop(); m.model.removeFrom(scene); }
  monsters = [];
  if (bot) bot.model.removeFrom(scene);
  bot = null;
  for (const c of grab.carried) scene.remove(c.obj);
  grab.carried = []; grab.hold = grab.pull = -1; grab.part = null;
  gore?.clear();
  frozenAt = null;
  setPlayerLook('survivor');
}

let playerLook = 'survivor';
function setPlayerLook(r) {
  playerLook = r;
  for (const m of armMeshes) m.material = r === 'monster' ? monsterArmMat : monkeyArmMat;
}

function goHub() {
  clearAI();
  gameState = 'hub';
  world.setMode('normal');
  sound.stopSiren();
  scrolls.clear();
  loco.setSpawn(hub.spawn.clone().setY(SPAWN_DROP));
  hud.announce(['HUSH', 'Walk through a doorway to pick a game mode'], 4);
}

function goLobby() {
  clearAI();
  gameState = 'lobby';
  vote.reset();
  myVote = -1;
  world.setMode('normal');
  sound.stopSiren();
  scrolls.clear();
  loco.setSpawn(lobby.spawn.clone().setY(SPAWN_DROP));
  hud.announce(['LOBBY', 'Poke a poster on the wall to vote'], 4);
}

function startRound(setup) {
  clearAI();
  roundSetup = setup;
  round.reset(1, setup.theme.id);
  gameState = 'round';
  world.setMode('normal');
  sound.stopSiren();
  releaseIn = MONSTER_RELEASE_DELAY;
  // Only one real player in the lobby: 50/50 monster or survivor.
  role = FORCE_ROLE === 'monster' || FORCE_ROLE === 'survivor' ? FORCE_ROLE : (Math.random() < 0.5 ? 'monster' : 'survivor');
  setPlayerLook(role);

  if (role === 'survivor') {
    loco.setSpawn(randomSpawn());
    const count = setup.mode.id === 'two' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const start = world.exit.clone().add(new THREE.Vector3(i ? 0.8 : 0, 0, 0));
      const model = makePaleMonster();
      model.addTo(scene);
      monsters.push({ ai: new MonsterAI(grid, start), model, skitter: sound.attachSkitter(model.root) });
    }
    if (round.theme === 'locate') scrolls.spawn(pickScrollSpots(world.scrollSpots, round.needed));
    else scrolls.clear();
    const goal = round.theme === 'locate' ? `Find ${round.needed} scrolls, then escape` : 'Survive for 2:30';
    hud.announce(['YOU ARE A SURVIVOR', goal, 'DO NOT let the monster touch you'], 5, '#f2e6b0');
  } else {
    // You are the monster: start at the monster spawn, held until released.
    loco.setSpawn(world.exit.clone().setY(SPAWN_DROP));
    frozenAt = loco.rig.clone();
    const model = makeSurvivor();
    model.addTo(scene);
    bot = { ai: new SurvivorAI(grid, randomSpawn().setY(0)), model, held: false, stun: 0 };
    // The AI can't climb, so its scrolls are on the floor.
    if (round.theme === 'locate') scrolls.spawn(pickScrollSpots(world.scrollSpots.filter((sp) => !sp.high), round.needed));
    else scrolls.clear();
    hud.announce(['YOU ARE THE MONSTER', 'Grab the survivor (trigger), pull off', 'its head or rip it in half with your other hand'], 6, '#ff5040');
  }
}
const COUNTDOWN_PLUS_RELEASE = () => Math.ceil(round.countdown + releaseIn);

// Monster caught the survivor (you, or the AI).
function killSurvivor(how = 'touch') {
  const ev = round.killed();
  if (!ev.length) return;
  killHow = how;
  if (role === 'survivor') {
    sound.screech();
    pulseBoth(1, 600);
    deathFade = 1;
    loco.velocity.set(0, 0, 0);
  } else {
    sound.screech();
    pulseBoth(1, 300);
    bot = null; // its body is now in your hands (see grab.carried)
  }
  handleEvents(ev);
}

function handleVoteEvents(events) {
  for (const e of events) {
    if (e.type === 'phase') { myVote = -1; sound.beep(440, 0.15, 0.1); }
    if (e.type === 'decided') sound.beep(660, 0.12, 0.1);
    if (e.type === 'result') { lobby.showResult(e.result); sound.chime(); }
    if (e.type === 'start') startRound(e.result);
  }
}

function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'tick': sound.beep(520, 0.1, 0.1); break;
      case 'start':
        sound.beep(880, 0.3, 0.15);
        if (role === 'monster') hud.announce(['THE SURVIVOR IS RUNNING', `You are released in ${Math.ceil(releaseIn)} seconds`], 3, '#ff5040');
        else if (round.theme === 'locate') hud.announce([`FIND ${round.needed} SCROLLS`, 'Grab with trigger, hold for 3 seconds'], 4);
        else hud.announce(['SURVIVE!', 'Stay alive until the timer runs out'], 4);
        break;
      case 'survived':
        sound.sting(false);
        if (role === 'monster') hud.announce(["TIME'S UP", 'The survivor lived. You lose.'], 6, '#ff5040');
        else hud.announce(['YOU SURVIVED!', 'Survivors win'], 6, '#60ff80');
        break;
      case 'scroll':
        sound.chime();
        hud.announce(role === 'monster' ? `THE SURVIVOR FOUND A SCROLL (${e.found} / ${e.needed})` : `SCROLL ${e.found} / ${e.needed}`, 2);
        break;
      case 'alarm':
        world.setMode('alarm');
        sound.startSiren(world.exit);
        pulseBoth(1, 400);
        if (role === 'monster') hud.announce(['ALARM!', 'The survivor is heading for your spawn', 'STOP THEM'], 5, '#ff5040');
        else hud.announce(['ALARM!', "ESCAPE AT THE MONSTER'S SPAWN", 'Follow the siren'], 5, '#ff5040');
        break;
      case 'won':
        sound.stopSiren();
        world.setMode('normal');
        sound.sting(false);
        if (role === 'monster') { hud.announce(['THE SURVIVOR ESCAPED', 'You lose'], 6, '#ff5040'); if (bot) { bot.model.removeFrom(scene); bot = null; } }
        else hud.announce(['YOU ESCAPED!', 'Survivors win'], 6, '#60ff80');
        break;
      case 'lost':
        sound.stopSiren();
        world.setMode('dark');
        sound.sting(true);
        if (role === 'monster') hud.announce(["TIME'S UP", 'THE MONSTER WINS', 'They never found the scrolls'], 6, '#60ff80');
        else hud.announce(["TIME'S UP", 'THE MONSTER WINS'], 6, '#ff5040');
        break;
      case 'killed':
        sound.stopSiren();
        world.setMode('dark');
        if (role === 'monster') hud.announce([killHow === 'head' ? 'YOU TORE THEIR HEAD OFF' : killHow === 'half' ? 'YOU RIPPED THEM IN HALF' : 'YOU CAUGHT THEM', 'THE MONSTER WINS'], 4, '#60ff80');
        else hud.announce(['YOU DIED', 'Back to the lobby...'], 4, '#ff3030');
        break;
      case 'over':
        goLobby();
        break;
    }
  }
}

// ---- Grab, carry and tear (you are the monster) ------------------------------
const grabPressed = (i) => pressed(i, BTN.trigger) || pressed(i, BTN.grip);

function updateGrab(dt, loose, headWorld) {
  const down = [false, false];
  for (let i = 0; i < 2; i++) {
    const p = !!handLocals[i] && grabPressed(i);
    down[i] = p && !lastGrab[i];
    lastGrab[i] = p;
    const v = loco.hands[i].visual;
    handVel[i].subVectors(v, lastHandPos[i]).divideScalar(Math.max(dt, 1e-3));
    lastHandPos[i].copy(v);
  }
  const hand = (i) => loco.hands[i].visual;

  // Torn parts (and bodies) stay in your hand until you let go.
  grab.carried = grab.carried.filter((c) => {
    if (!handLocals[c.hand] || !grabPressed(c.hand)) {
      gore.drop(c.obj, handVel[c.hand].clone().clampLength(0, 6), c.lift);
      return false;
    }
    c.obj.position.copy(hand(c.hand)).add(c.offset);
    return true;
  });

  if (!bot || !loose) return;
  const m = bot.model;
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;

  if (grab.hold < 0) {
    for (let i = 0; i < 2; i++) {
      if (!down[i]) continue;
      const v = hand(i);
      if (v.distanceTo(m.worldPoint('chest')) < 0.45 || v.distanceTo(m.worldPoint('head')) < 0.3 || v.distanceTo(m.worldPoint('hips')) < 0.35) {
        grab.hold = i;
        bot.held = true;
        pulse(i, 0.9, 120);
        sound.growl();
        hud.announce(['GOT THEM', 'Other hand: grab the HEAD or HIPS and pull'], 3, '#ff5040');
        break;
      }
    }
    return;
  }

  const h = grab.hold, j = 1 - h;
  if (!handLocals[h] || !grabPressed(h)) {
    // Dropped: it falls where you let go, dazed for a moment, then runs.
    grab.hold = grab.pull = -1;
    bot.held = false;
    bot.stun = 1.2;
    m.resetPull();
    const [cx, cy] = grid.nearestWalkable(hand(h));
    bot.ai.pos.copy(grid.center(cx, cy));
    return;
  }
  m.setHeld(hand(h), yaw + Math.PI);
  bot.ai.pos.set(hand(h).x, 0, hand(h).z);

  if (grab.pull < 0 && down[j]) {
    const v = hand(j);
    if (v.distanceTo(m.worldPoint('head')) < 0.35) grab.part = 'head';
    else if (v.distanceTo(m.worldPoint('hips')) < 0.38) grab.part = 'lower';
    else grab.part = null;
    if (grab.part) { grab.pull = j; grab.grabPoint.copy(v); pulse(j, 0.6, 60); }
  }
  if (grab.pull >= 0) {
    if (!handLocals[j] || !grabPressed(j)) { grab.pull = -1; m.resetPull(); return; }
    const stretch = m.pull(grab.part, hand(j), grab.grabPoint);
    pulse(j, Math.min(1, 0.2 + stretch * 2), 20);
    pulse(h, Math.min(1, stretch * 1.5), 20);
    if (stretch > RIP_DISTANCE) {
      const part = grab.part;
      const piece = m.detach(part, scene);
      const at = piece.getWorldPosition(new THREE.Vector3());
      gore.splash(at, 30, 2.2);
      gore.drip(m.parts.upper, part === 'head' ? new THREE.Vector3(0, 1.0, 0.04) : new THREE.Vector3(0, 0.62, 0), 5);
      gore.drip(piece, new THREE.Vector3(0, part === 'head' ? -0.15 : 0.6, 0), 4);
      grab.carried.push({ obj: piece, hand: j, offset: piece.position.clone().sub(hand(j)), lift: part === 'head' ? 0.15 : 0.02 });
      grab.carried.push({ obj: m.root, hand: h, offset: m.root.position.clone().sub(hand(h)), lift: 0.02 });
      grab.hold = grab.pull = -1;
      pulseBoth(1, 400);
      killSurvivor(part === 'head' ? 'head' : 'half');
    }
  }
}

// ---- Game loop -------------------------------------------------------------
const timer = new THREE.Timer();
const headLocal = new THREE.Vector3();
const handLocals = [null, null];
const tmp = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const lastTrigger = [false, false];
const _bodyPoint = new THREE.Vector3();
let calibrateHeld = 0;
let respawnLatch = false;

function frame(time) {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  const t = timer.getElapsed();
  pulseMonkeyGlow(t);
  const inVR = renderer.xr.isPresenting;
  if (inVR) renderer.xr.updateCamera(camera);

  headLocal.copy(camera.position);
  handLocals[0] = handLocals[1] = null;
  if (!inVR && debugInput) {
    debugInput.hands.forEach((h, i) => { handLocals[i] = h ? h.clone() : null; });
  }
  if (inVR) {
    for (const g of grips) {
      if (g.userData.slot !== undefined) { handLocals[g.userData.slot] = g.position.clone(); handQuats[g.userData.slot].copy(g.quaternion); }
    }
  }

  // Long arms: stretch hand positions out from the shoulders.
  const headYaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  if (!debugInput?.raw) {
    const longArms = extendArms(headLocal, headYaw, handLocals);
    handLocals[0] = longArms[0]; handLocals[1] = longArms[1];
  }

  loco.update(dt, headLocal, handLocals);
  if (frozenAt) { loco.rig.copy(frozenAt); loco.velocity.set(0, 0, 0); }
  rig.position.copy(loco.rig);
  const headWorld = loco.rig.clone().add(headLocal);

  // Haptic "slap" when a hand hits a surface.
  loco.hands.forEach((h, i) => {
    if (h.justTouched) pulse(i, 0.15 + h.impactSpeed / 4, 25);
  });

  // Recalibrate hand height: press both thumbsticks in and hold 2 s.
  if (pressed(0, BTN.stick) && pressed(1, BTN.stick)) {
    calibrateHeld += dt;
    if (calibrateHeld > 2) {
      const len = loco.calibrate(headLocal, handLocals, 0.12);
      localStorage.setItem('hush.bodyLength', String(len));
      pulseBoth(0.8, 150);
      hud.announce(['Hand height calibrated', `${len.toFixed(2)} m`], 2);
      calibrateHeld = -1e9; // wait for release
    }
  } else {
    calibrateHeld = 0;
  }

  // Respawn: A (right) or X (left).
  const respawnNow = pressed(0, BTN.ax) || pressed(1, BTN.ax);
  if (respawnNow && !respawnLatch) loco.respawn();
  respawnLatch = respawnNow;

  // Hub: walk through a portal to enter that mode's lobby.
  let wristLines = null, wristColor = '#f2e6b0';
  if (gameState === 'hub') {
    const portal = hub.portalAt(headWorld);
    if (portal?.id === 'btm') { pulseBoth(0.5, 100); sound.chime(); goLobby(); }
  }

  // Lobby: vote by poking posters, or leave through the door.
  if (gameState === 'lobby' && lobby.atExit(headWorld)) { pulseBoth(0.5, 100); goHub(); }
  if (gameState === 'lobby') {
    handleVoteEvents(vote.update(dt));
    if (!vote.done) {
      for (let i = 0; i < 2; i++) {
        if (!handLocals[i]) continue;
        const h = loco.hands[i];
        const idx = lobby.posterAt(h.visual, loco.cfg.handRadius);
        if (idx >= 0 && idx !== h.lastPoster && idx !== myVote && vote.vote('me', idx)) {
          myVote = idx;
          pulse(i, 0.6, 60);
          sound.beep(990, 0.08, 0.12);
        }
        h.lastPoster = idx;
      }
      lobby.showPhase(vote.phase, vote.counts(), myVote, vote.timeLeft);
    }
  }

  // Round logic.
  if (gameState === 'round') {
    handleEvents(round.update(dt));
    const hands = [0, 1].map((i) => {
      if (!handLocals[i]) return null;
      const trig = pressed(i, BTN.trigger);
      const down = trig && !lastTrigger[i];
      lastTrigger[i] = trig;
      return { pos: loco.hands[i].visual, trigger: trig, triggerDown: down };
    });
    const live = ['collect', 'escape', 'survive'].includes(round.state);
    if (live && releaseIn > 0) {
      releaseIn -= dt;
      if (releaseIn <= 0) {
        frozenAt = null;
        sound.growl();
        pulseBoth(0.8, 300);
        hud.announce(role === 'monster' ? ['HUNT!', 'Find the survivor and grab them'] : ['THE MONSTER IS LOOSE'], 3, '#ff3030');
      }
    }
    const loose = live && releaseIn <= 0;

    // AI monsters chase you; touching them (body or hands) kills you.
    for (const m of monsters) {
      if (loose) m.ai.update(dt, headWorld, round.monsterSpeed);
      else m.ai.moving = 0;
      m.model.update(dt, m.ai.pos, m.ai.heading, m.ai.moving);
      if (m.skitter) m.skitter.setVolume(Math.min(1, m.ai.moving / 2) * 0.9);
      if (loose) {
        const touch = (p) => Math.hypot(p.x - m.ai.pos.x, p.z - m.ai.pos.z) < m.model.radius + 0.25 && p.y - loco.rig.y < 4;
        const handTouch = loco.hands.some((h, i) => handLocals[i] && h.visual.distanceTo(_bodyPoint.set(m.ai.pos.x, 0.65, m.ai.pos.z)) < 0.55);
        if (touch(headWorld) || handTouch) killSurvivor('touch');
      }
    }

    // AI survivor: collects scrolls, flees, escapes. Grab it to kill it.
    if (bot) {
      let busy = false;
      if (bot.stun > 0) { bot.stun -= dt; bot.ai.moving = 0; }
      else if (live && !bot.held) {
        const r = bot.ai.update(dt, {
          monster: headWorld, scrolls: scrolls.available(), alarm: round.state === 'escape',
          exit: world.exit, theme: round.theme,
        });
        busy = bot.ai.task === 'collect';
        if (r.collected) { scrolls.take(r.collected); handleEvents(round.collectScroll()); }
        if (round.state === 'escape' && Math.hypot(bot.ai.pos.x - world.exit.x, bot.ai.pos.z - world.exit.z) < 0.9) handleEvents(round.escaped());
      } else bot.ai.moving = 0;
      bot?.model.update(dt, bot.ai.pos, bot.ai.heading, bot.ai.moving, bot.held ? 'held' : busy ? 'collect' : 'walk');
    }
    if (role === 'monster') updateGrab(dt, loose, headWorld);
    gore.update(dt);

    scrolls.update(dt, role === 'survivor' ? hands : [null, null], {
      canCollect: round.state === 'collect',
      onCollect: () => handleEvents(round.collectScroll()),
      haptic: pulse,
    });
    if (round.state === 'escape' && role === 'survivor') {
      const dx = headWorld.x - world.exit.x, dz = headWorld.z - world.exit.z;
      if (dx * dx + dz * dz < 0.95 * 0.95) handleEvents(round.escaped());
    }
    if (round.state === 'countdown') wristLines = [role === 'monster' ? 'YOU ARE THE MONSTER' : 'GET READY', String(Math.ceil(round.countdown))];
    else if (role === 'monster' && releaseIn > 0 && live) { wristLines = ['RELEASED IN', String(Math.ceil(releaseIn))]; wristColor = '#ff6050'; }
    else if (role === 'monster' && live) { wristLines = [round.theme === 'locate' ? `HUNT  ${round.found}/${round.needed}` : 'HUNT', formatTime(round.timeLeft)]; wristColor = '#ff6050'; }
    else if (round.state === 'collect') wristLines = [`SCROLLS ${round.found}/${round.needed}`, formatTime(round.timeLeft)];
    else if (round.state === 'escape') { wristLines = ['ESCAPE!', formatTime(round.timeLeft)]; wristColor = '#ff6050'; }
    else if (round.state === 'survive') wristLines = ['SURVIVE', formatTime(round.timeLeft)];
  }

  // Draw hands and arms.
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  for (let i = 0; i < 2; i++) {
    const h = loco.hands[i];
    const visible = !!handLocals[i];
    armMeshes[i].visible = visible;
    handMeshes[i].visible = visible && playerLook !== 'monster';
    clawHands[i].visible = visible && playerLook === 'monster';
    if (!visible) continue;
    handMeshes[i].position.copy(h.visual);
    handMeshes[i].quaternion.copy(handQuats[i]);
    clawHands[i].position.copy(h.visual);
    clawHands[i].quaternion.copy(handQuats[i]);
    const shoulder = new THREE.Vector3(i === 0 ? -0.18 : 0.18, -0.28, 0)
      .applyAxisAngle(up, yaw)
      .add(headWorld);
    tmp.subVectors(h.visual, shoulder);
    const len = tmp.length();
    const arm = armMeshes[i];
    arm.position.copy(shoulder);
    arm.scale.set(1, Math.max(len, 0.01), 1);
    arm.quaternion.setFromUnitVectors(up, tmp.divideScalar(len || 1));
  }

  if (deathFade > 0) { deathFade = Math.max(0, deathFade - dt * 0.35); }
  deathFx.material.opacity = deathFade * 0.85;
  hud.update(t, handLocals[0] ? loco.hands[0].visual : null, headWorld, wristLines, wristColor);
  world.tick(t);
  hub?.tick(t);
  renderer.render(scene, camera);
}

renderer.xr.addEventListener('sessionstart', () => {
  renderer.xr.setFoveation(1);
  sound.resume();
  if (hub) goHub();
  else loco.respawn();
});
renderer.xr.addEventListener('sessionend', () => {
  gameState = 'idle';
  sound.stopSiren();
});
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Debug hooks (used by automated checks; harmless for players).
window.__hush = { setDebugInput(d) { debugInput = d; }, grab, gore, updateGrab, get role() { return role; }, get monsters() { return monsters; }, get bot() { return bot; }, loco, scene, BUILD, round, scrolls, world, lobby, vote, goHub, goLobby, hub, startRound, handleEvents, get state() { return gameState; } };
