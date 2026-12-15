// HUSH: entry point. Sets up the VR scene and runs the game loop.
import * as THREE from '../lib/three/three.module.js';
import { VRButton } from '../lib/three/VRButton.js';
import { Locomotion } from './locomotion.js';
import { buildWorld, makeSign } from './world.js';

export const BUILD = 'M1 movement test - build 1';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 60);
camera.position.set(0, 1.6, 0); // only used outside VR; the headset drives it in VR
const rig = new THREE.Group();   // moving this moves the player
rig.add(camera);
scene.add(rig);

const world = buildWorld(scene);
const saved = parseFloat(localStorage.getItem('hush.bodyLength'));
const loco = new Locomotion(world.colliders, Number.isFinite(saved) ? { bodyLength: saved } : {});
loco.setSpawn(world.spawn.clone().setY(-0.7));

const HELP = [
  'HUSH - movement test',
  'Push and pull the floor and walls with your hands to move.',
  'Slap down + throw your arms up to jump.',
  'Hands feel too high/low? Let arms hang relaxed and',
  'hold BOTH triggers for 2 seconds to recalibrate.',
  'Press A or X to respawn.',
  BUILD,
];
const sign = makeSign(HELP, 1.8, 0.9);
sign.position.set(0, 1.0, -1.2);
scene.add(sign);

// ---- Controllers -----------------------------------------------------------
// Slot 0 = left hand, slot 1 = right hand (whatever order the headset reports).
const sources = [null, null];
const grips = [0, 1].map((i) => {
  const grip = renderer.xr.getControllerGrip(i);
  grip.addEventListener('connected', (e) => {
    grip.userData.slot = e.data.handedness === 'right' ? 1 : 0;
    grip.userData.source = e.data;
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

function pressed(slot, button) {
  return !!sources[slot]?.gamepad?.buttons?.[button]?.pressed;
}

// ---- Game loop -------------------------------------------------------------
const timer = new THREE.Timer();
const headLocal = new THREE.Vector3();
const handLocals = [null, null];
const tmp = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
let calibrateHeld = 0;
let respawnLatch = false;

function frame(time) {
  timer.update(time);
  const dt = timer.getDelta();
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

  // Haptic "slap" when a hand hits a surface.
  loco.hands.forEach((h, i) => {
    if (h.justTouched) pulse(i, 0.15 + h.impactSpeed / 4, 25);
  });

  // Recalibrate: hold both triggers for 2 s.
  if (pressed(0, 0) && pressed(1, 0)) {
    calibrateHeld += dt;
    if (calibrateHeld > 2) {
      const len = loco.calibrate(headLocal, handLocals);
      localStorage.setItem('hush.bodyLength', String(len));
      pulse(0, 0.8, 150); pulse(1, 0.8, 150);
      sign.setText([...HELP.slice(0, -1), `Calibrated! Body length ${len.toFixed(2)} m`, BUILD]);
      calibrateHeld = -1e9; // wait for release
    }
  } else {
    calibrateHeld = 0;
  }

  // Respawn: A (right) or X (left) = button 4.
  const respawnNow = pressed(0, 4) || pressed(1, 4);
  if (respawnNow && !respawnLatch) loco.respawn();
  respawnLatch = respawnNow;

  // Draw hands and arms.
  const headWorld = loco.rig.clone().add(headLocal);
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

  world.tick(t);
  renderer.render(scene, camera);
}

renderer.xr.addEventListener('sessionstart', () => {
  renderer.xr.setFoveation(1);
  loco.respawn();
});
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.__hush = { loco, scene, BUILD }; // for debugging
