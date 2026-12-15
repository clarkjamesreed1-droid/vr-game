// HUSH: entry point. Sets up the VR scene and runs the game loop.
//
// URL options:  ?map=test   movement test room (no round)
//               ?players=N  pretend N players are in the room (default 6)
import * as THREE from '../lib/three/three.module.js';
import { VRButton } from '../lib/three/VRButton.js';
import { Locomotion } from './locomotion.js';
import { buildWorld, makeSign } from './world.js';
import { buildMap } from './map.js';
import backrooms1 from './maps/backrooms1.js';
import { Round, pickScrollSpots, formatTime } from './round.js';
import { Scrolls } from './scrolls.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';

export const BUILD = 'M2 Backrooms round - build 3';

const params = new URLSearchParams(location.search);
const TEST_ROOM = params.get('map') === 'test';
const PLAYERS = Math.min(20, Math.max(2, parseInt(params.get('players') || '6', 10) || 6));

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
const saved = parseFloat(localStorage.getItem('hush.bodyLength'));
const loco = new Locomotion(world.colliders, Number.isFinite(saved) ? { bodyLength: saved } : {});
const SPAWN_DROP = -0.7; // start slightly above the floor and settle
const randomSpawn = () => {
  const list = world.spawns || [world.spawn];
  return list[Math.floor(Math.random() * list.length)].clone().setY(SPAWN_DROP);
};
loco.setSpawn(randomSpawn());

const hud = new Hud(scene, camera);
const sound = new Sound(camera, scene);
const scrolls = TEST_ROOM ? null : new Scrolls(scene, world.colliders);
const round = TEST_ROOM ? null : new Round(PLAYERS - 1); // one player is the monster
let roundActive = false;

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
const handMat = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
const armMat = new THREE.MeshLambertMaterial({ color: 0x3a3a3a });
const handMeshes = [0, 1].map(() => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), handMat);
  m.visible = false;
  scene.add(m);
  return m;
});
const armGeo = new THREE.CylinderGeometry(0.035, 0.045, 1, 10);
armGeo.translate(0, 0.5, 0); // pivot at the shoulder end
const armMeshes = [0, 1].map(() => {
  const m = new THREE.Mesh(armGeo, armMat);
  m.visible = false;
  scene.add(m);
  return m;
});

function pulse(slot, strength, ms) {
  const act = sources[slot]?.gamepad?.hapticActuators?.[0];
  if (act?.pulse) act.pulse(Math.min(1, strength), ms);
}
const pulseBoth = (s, ms) => { pulse(0, s, ms); pulse(1, s, ms); };
function pressed(slot, button) {
  return !!sources[slot]?.gamepad?.buttons?.[button]?.pressed;
}
const BTN = { trigger: 0, grip: 1, stick: 3, ax: 4 };

// ---- Round flow --------------------------------------------------------------
function startRound() {
  round.reset();
  roundActive = true;
  world.setMode('normal');
  sound.stopSiren();
  loco.setSpawn(randomSpawn());
  scrolls.spawn(pickScrollSpots(world.scrollSpots, round.needed));
  hud.announce(['GET READY', `${PLAYERS} players: find ${round.needed} scrolls`], 4);
}

function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'tick': sound.beep(520, 0.1, 0.1); break;
      case 'start':
        sound.beep(880, 0.3, 0.15);
        hud.announce([`FIND ${round.needed} SCROLLS`, 'Grab with trigger, hold for 3 seconds'], 4);
        break;
      case 'scroll':
        sound.chime();
        hud.announce(`SCROLL ${e.found} / ${e.needed}`, 2);
        break;
      case 'alarm':
        world.setMode('alarm');
        sound.startSiren(world.exit);
        pulseBoth(1, 400);
        hud.announce(['ALARM!', "ESCAPE AT THE MONSTER'S SPAWN", 'Follow the siren'], 5, '#ff5040');
        break;
      case 'won':
        sound.stopSiren();
        world.setMode('normal');
        sound.sting(false);
        hud.announce(['YOU ESCAPED!', 'Survivors win'], 6, '#60ff80');
        break;
      case 'lost':
        sound.stopSiren();
        world.setMode('dark');
        sound.sting(true);
        hud.announce(["TIME'S UP", 'THE MONSTER WINS'], 6, '#ff5040');
        break;
      case 'reset':
        startRound();
        break;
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
let calibrateHeld = 0;
let respawnLatch = false;

function frame(time) {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  const t = timer.getElapsed();
  const inVR = renderer.xr.isPresenting;
  if (inVR) renderer.xr.updateCamera(camera);

  headLocal.copy(camera.position);
  handLocals[0] = handLocals[1] = null;
  if (inVR) {
    for (const g of grips) {
      if (g.userData.slot !== undefined) handLocals[g.userData.slot] = g.position.clone();
    }
  }

  loco.update(dt, headLocal, handLocals);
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
      const len = loco.calibrate(headLocal, handLocals);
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

  // Round logic.
  let wristLines = null, wristColor = '#f2e6b0';
  if (round && roundActive) {
    handleEvents(round.update(dt));
    const hands = [0, 1].map((i) => {
      if (!handLocals[i]) return null;
      const trig = pressed(i, BTN.trigger);
      const down = trig && !lastTrigger[i];
      lastTrigger[i] = trig;
      return { pos: loco.hands[i].visual, trigger: trig, triggerDown: down };
    });
    scrolls.update(dt, hands, {
      canCollect: round.state === 'collect',
      onCollect: () => handleEvents(round.collectScroll()),
      haptic: pulse,
    });
    if (round.state === 'escape') {
      const dx = headWorld.x - world.exit.x, dz = headWorld.z - world.exit.z;
      if (dx * dx + dz * dz < 0.95 * 0.95) handleEvents(round.escaped());
    }
    if (round.state === 'countdown') wristLines = ['GET READY', String(Math.ceil(round.countdown))];
    else if (round.state === 'collect') wristLines = [`SCROLLS ${round.found}/${round.needed}`, formatTime(round.timeLeft)];
    else if (round.state === 'escape') { wristLines = ['ESCAPE!', formatTime(round.timeLeft)]; wristColor = '#ff6050'; }
  }

  // Draw hands and arms.
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  for (let i = 0; i < 2; i++) {
    const h = loco.hands[i];
    const visible = !!handLocals[i];
    handMeshes[i].visible = armMeshes[i].visible = visible;
    if (!visible) continue;
    handMeshes[i].position.copy(h.visual);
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

  hud.update(t, handLocals[0] ? loco.hands[0].visual : null, headWorld, wristLines, wristColor);
  world.tick(t);
  renderer.render(scene, camera);
}

renderer.xr.addEventListener('sessionstart', () => {
  renderer.xr.setFoveation(1);
  sound.resume();
  if (round) startRound();
  else loco.respawn();
});
renderer.xr.addEventListener('sessionend', () => {
  roundActive = false;
  sound.stopSiren();
});
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Debug hooks (used by automated checks; harmless for players).
window.__hush = { loco, scene, BUILD, round, scrolls, world, startRound, handleEvents };
