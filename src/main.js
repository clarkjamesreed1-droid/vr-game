// HUSH: entry point. Sets up the VR scene and runs the game loop.
//
// URL options:  ?map=test        movement test room (no round)
//               ?role=monster    force your role (or ?role=survivor; host only in multiplayer)
//               ?peer=host:port  use a local PeerJS server (tests)
// Multiplayer: HOST / JOIN with a 4-letter code on the page before ENTER VR (see net.js).
// Flow: factory hub -> Be the Monster lobby (vote map -> mode -> theme) -> round -> lobby.
//       factory hub -> blast door -> subway station -> train -> item room -> hospital (Extreme Survival).
import * as THREE from '../lib/three/three.module.js';
import { VRButton } from '../lib/three/VRButton.js';
import { Locomotion, extendArms } from './locomotion.js';
import { buildWorld, makeSign } from './world.js';
import { buildMap, makeLighting } from './map.js';
import backrooms1 from './maps/backrooms1.js';
import workshop from './maps/workshop.js';
import hospital from './maps/hospital.js';
import { buildStation } from './survival/station.js';
import { buildItemRoom } from './survival/itemroom.js';
import { Survival } from './survival/survival.js';
import { Round, pickScrollSpots, formatTime, scrollsNeeded, ROUND_SECONDS } from './round.js';
import { Scrolls } from './scrolls.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { buildLobby } from './lobby.js';
import { VoteCycle, PHASES } from './vote.js';
import { Net } from './net.js';
import { buildHub } from './hub.js';
import { Grid, gridFromDef, MonsterAI, SurvivorAI, MONSTER_RELEASE_DELAY } from './ai.js';
import { makePaleMonster, makeSurvivor, makeClawHand, makeMonkeyHand, monkeyMaterials, pulseMonkeyGlow, MONKEY_COLORS, colorIndex } from './creatures.js';
import { Gore } from './gore.js';

export const BUILD = 'Extreme Survival - build 20';

const params = new URLSearchParams(location.search);
const TEST_ROOM = params.get('map') === 'test';
const FORCE_ROLE = params.get('role'); // 'monster' | 'survivor' | null (50/50)

// Body size: survivors are a bit small, the monster is big (you too, when you
// play it). Scales your view height, reach and body.
const SIZE = { survivor: 0.95, monster: 1.25 };
// Your profile (set at the computers): name tag + monkey colour.
let myName = (localStorage.getItem('hush.name') || '').slice(0, 10);
let myColor = colorIndex(localStorage.getItem('hush.color') || 0);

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
// Maps: all built at load (far apart); only the one being played is shown.
const MAPS = { backrooms1, workshop, hospital };
const lighting = TEST_ROOM ? null : makeLighting(scene);
const worlds = TEST_ROOM ? {} : Object.fromEntries(Object.entries(MAPS).map(([id, def]) => [id, buildMap(scene, def, lighting)]));
const grids = TEST_ROOM ? {} : Object.fromEntries(Object.entries(MAPS).map(([id, def]) => [id, new Grid(gridFromDef(def))]));
let world = TEST_ROOM ? buildWorld(scene) : worlds.backrooms1;
let grid = TEST_ROOM ? null : grids.backrooms1;
function allColliders() {
  return [...Object.values(worlds).flatMap((w) => w.colliders), ...(lobby?.colliders || []), ...(hub?.colliders || []), ...(station?.colliders || []), ...(itemRoom?.colliders || [])];
}
// Switch to a map (or null: none shown, for the hub and lobby).
function useMap(id) {
  if (id) { world = worlds[id] || worlds.backrooms1; grid = grids[id] || grids.backrooms1; }
  for (const w of Object.values(worlds)) w.root.visible = !!id && w === world;
}
const lobby = TEST_ROOM ? null : buildLobby(scene);
const station = TEST_ROOM ? null : buildStation(scene);
const itemRoom = TEST_ROOM ? null : buildItemRoom(scene);
// Only drawn during Extreme Survival (their lights would slow down everything else).
function showSurvivalPlaces(on) { if (station) { station.group.visible = on; itemRoom.group.visible = on; } }
showSurvivalPlaces(false);
// Draw only the place you're in: 'hub' | 'lobby' | null (a map / survival).
function showPlace(where) {
  if (hub) hub.group.visible = where === 'hub';
  if (lobby) lobby.group.visible = where === 'lobby';
}
const hub = TEST_ROOM ? null : buildHub(scene, [
  { id: 'btm', label: 'BE THE MONSTER', x: 0, color: 0xb01010 },
]);
const saved = parseFloat(localStorage.getItem('hush.bodyLength'));
let baseBodyLength = Number.isFinite(saved) ? saved : 0.75; // before body size is applied
const loco = new Locomotion(
  lobby ? allColliders() : world.colliders,
  Number.isFinite(saved) ? { bodyLength: saved } : {},
);
const SPAWN_DROP = -0.7; // start slightly above the floor and settle
const DROP = new THREE.Vector3(0, SPAWN_DROP, 0);
const spawnPoint = () => {
  const list = world.spawns || [world.spawn];
  return list[Math.floor(Math.random() * list.length)].clone();
};
const randomSpawn = () => spawnPoint().add(DROP);
loco.setSpawn(randomSpawn());

const hud = new Hud(scene, camera);
const sound = new Sound(camera, scene);
const scrolls = TEST_ROOM ? null : new Scrolls(scene, allColliders());
// Solo play: you are the only real player, so there is 1 survivor (you or the AI).
const round = TEST_ROOM ? null : new Round(1);
const vote = TEST_ROOM ? null : new VoteCycle();
let gameState = 'idle'; // idle (not in VR) | hub | lobby | round
let myVote = -1;
let roundSetup = null;
let role = 'survivor';       // your role this round: 'survivor' | 'monster'
let monsters = [];           // AI monsters: { ai, model, skitter }
let bot = null;              // AI survivor: { ai, model }
let releaseIn = 0;           // seconds until the monster is let loose
let frozenAt = null;         // player held in place (monster waiting to be released)

// ---- Multiplayer (you + one friend) -------------------------------------------
const net = new Net();
// The other player, as we last heard from them. Shaped like the AI survivor
// (model / held / stun / ai.pos) so the monster can grab them the same way.
const remote = {
  state: 'idle', look: 'survivor', yaw: 0, seen: false, dead: false, held: false, stun: 0,
  head: new THREE.Vector3(), shownHead: new THREE.Vector3(),
  hands: [null, null], handV: [new THREE.Vector3(), new THREE.Vector3()], shownHands: [new THREE.Vector3(), new THREE.Vector3()],
  heldAt: null, heldAtV: new THREE.Vector3(), speed: 0, lastPoseAt: 0,
  model: null, modelLook: '', ai: { pos: new THREE.Vector3() }, color: 0, name: '', tag: null, tagKey: '',
};
let beingHeld = false;       // the monster (your friend) is carrying you
let guestVote = null;        // vote state from the host: { phase, counts, timeLeft, done }
let poseTimer = 0, voteSync = 0;
const mpOn = () => net.connected;

function dropRemoteModel() {
  if (remote.model && !grab.carried.some((c) => c.obj === remote.model.root)) remote.model.removeFrom(scene);
  remote.model = null;
}

net.on('status', ({ status, message }) => {
  const el = document.getElementById('mpStatus');
  if (!el) return;
  el.textContent = status === 'waiting' && !message.startsWith('Friend') ? net.code : message || (status === 'off' ? 'Playing solo' : status);
  el.className = status === 'waiting' ? 'big' : '';
  if (status === 'waiting') el.title = 'Tell your friend this code';
});
net.on('open', () => {
  hud.announce(['FRIEND CONNECTED', net.isHost ? 'You are the host' : 'Vote on the lobby posters together'], 4, '#60ff80');
  sound.chime();
});
net.on('close', () => {
  hud.announce(['YOUR FRIEND LEFT'], 4, '#ff5040');
  remote.seen = false;
  beingHeld = false;
  dropRemoteModel();
  if (gameState === 'round' && !bot && !monsters.length) goLobby();
});
net.on('pose', (m) => {
  const now = performance.now();
  const prev = remote.head.clone();
  remote.state = m.s; remote.look = m.k; remote.yaw = m.y; remote.color = colorIndex(m.c || 0); remote.name = String(m.n || '').slice(0, 10);
  remote.head.fromArray(m.h);
  remote.hands = m.a.map((a, i) => (a ? remote.handV[i].fromArray(a) : null));
  remote.heldAt = m.hp ? remote.heldAtV.fromArray(m.hp) : null;
  const gap = Math.max(0.02, (now - remote.lastPoseAt) / 1000);
  remote.speed += (Math.min(4, Math.hypot(remote.head.x - prev.x, remote.head.z - prev.z) / gap) - remote.speed) * 0.3;
  remote.lastPoseAt = now;
  if (!remote.seen) { remote.shownHead.copy(remote.head); remote.hands.forEach((h, i) => h && remote.shownHands[i].copy(h)); }
  remote.seen = true;
});
// Voting: the host runs the vote; the guest sends pokes and shows what the host sends.
net.on('vote', (m) => { if (net.isHost) vote.vote('friend', m.i); });
net.on('vstate', (m) => { guestVote = { phase: PHASES[m.pi], counts: m.c, timeLeft: m.tl, done: m.done }; });
net.on('vev', (m) => {
  if (m.type === 'phase') { myVote = -1; sound.beep(440, 0.15, 0.1); }
  if (m.type === 'result') { lobby.showResult(m.result); sound.chime(); }
});
net.on('start', (m) => startRound(m.setup, { role: m.role, spots: m.spots }));
// Round events from the other player.
net.on('scroll', (m) => {
  const it = scrolls.items[m.i];
  if (it && it.state !== 'gone') scrolls.take(it);
  if (gameState === 'round') handleEvents(round.collectScroll());
});
net.on('escaped', () => { if (gameState === 'round') handleEvents(round.escaped()); });
net.on('grabbed', () => {
  if (gameState !== 'round' || role !== 'survivor') return;
  beingHeld = true;
  jumpScare();
});
net.on('dropped', () => { beingHeld = false; loco.velocity.set(0, 0, 0); });
net.on('killed', (m) => {
  if (gameState !== 'round' || role !== 'survivor') return;
  beingHeld = false;
  killSurvivor(m.how);
});

// The computers (hub + lobby). Pages: CODE (HOST, or type a friend's code and
// JOIN), NAME (your name tag) and COLOR (your monkey colour).
let typedCode = '';
let termPage = 'code';
let termNote = '', termNoteTime = 0;
const note = (text) => { termNote = text; termNoteTime = 2.5; };
function terminalKey(k) {
  if (k === 'CODE' || k === 'NAME') { termPage = k.toLowerCase(); return; }
  if (k === 'COLOR') {
    if (termPage === 'color') setMyColor(myColor + 1);
    termPage = 'color';
    return;
  }
  if (k === 'HOST') { typedCode = ''; termPage = 'code'; net.host(); return; }
  if (k === 'JOIN') {
    termPage = 'code';
    if (typedCode.length === 4) net.join(typedCode);
    else note('Type all 4 letters first');
    return;
  }
  if (k === 'LEAVE') { typedCode = ''; net.leave(); return; }
  if (termPage === 'name') {
    if (k === 'DEL') myName = myName.slice(0, -1);
    else if (myName.length < 10) myName += k;
    localStorage.setItem('hush.name', myName);
    return;
  }
  if (termPage === 'color') { note('Press COLOR for the next colour, CODE or NAME to switch'); return; }
  if (k === 'DEL') typedCode = typedCode.slice(0, -1);
  else if (k === 'I' || k === 'O') note('Room codes never use I or O');
  else if (typedCode.length < 4) typedCode += k;
}
function setMyColor(c) {
  myColor = colorIndex(c);
  localStorage.setItem('hush.color', String(myColor));
  setPlayerLook(playerLook); // repaint your own arms + hands
}
function drawTerminal(T, dt) {
  const typed = (typedCode + '____').slice(0, 4).split('').join(' ');
  const st = net.status;
  if (termNoteTime > 0) T.show(termPage === 'code' ? 'CALL A FRIEND' : 'HUSH COMPUTER', termPage === 'name' ? (myName || '_') : typed, termNote, '#ffd060');
  else if (termPage === 'name') T.show('YOUR NAME TAG', myName || '_', 'Type your name (DEL erases). Your friend sees it above your head.');
  else if (termPage === 'color') {
    const c = MONKEY_COLORS[myColor];
    T.show(`YOUR COLOR ${myColor + 1}/${MONKEY_COLORS.length}`, c.name, 'Press COLOR again for the next one', '#60ff80', c.crack);
  }
  else if (st === 'waiting') T.show('YOUR ROOM CODE', net.code, net.message.startsWith('Friend') ? 'Your friend left. Waiting for them...' : 'Tell your friend this code. Waiting...');
  else if (st === 'connected') T.show('CONNECTED', net.code, `${net.message} Press LEAVE to play solo.`);
  else if (st === 'connecting') T.show(net.isHost ? 'MAKING A ROOM' : 'CALLING...', net.isHost ? '. . .' : typed, net.message, '#ffd060');
  else if (st === 'error') T.show('CALL A FRIEND', typed, `${net.message}. Check the code and JOIN again.`, '#ff6050');
  else T.show('CALL A FRIEND', typed, 'Type a friend\'s code + JOIN, or HOST. NAME / COLOR below.', '#60ff80');
}

// Host: start a 2-player round (one monster, one survivor).
function hostStartRound(setup) {
  const mine = FORCE_ROLE === 'monster' || FORCE_ROLE === 'survivor' ? FORCE_ROLE : (Math.random() < 0.5 ? 'monster' : 'survivor');
  const theirs = mine === 'monster' ? 'survivor' : 'monster';
  useMap(setup.map.id);
  const spots = setup.theme.id === 'locate'
    ? pickScrollSpots(world.scrollSpots, scrollsNeeded(1)).map((sp) => world.scrollSpots.indexOf(sp))
    : [];
  net.send({ t: 'start', setup, role: theirs, spots });
  startRound(setup, { role: mine, spots });
}

// Draw the other player where they are (smoothed between network updates).
const PALE_HEAD = new THREE.Vector3(0, 0.66, 0.4).multiplyScalar(SIZE.monster), MONKEY_HEAD = new THREE.Vector3(0, 1.1, 0.06).multiplyScalar(SIZE.survivor);

// Name tag floating above the other player's head.
function makeNameTag() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
  sprite.scale.set(0.8, 0.2, 1);
  sprite.renderOrder = 5;
  sprite.draw = (name, color) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath(); g.roundRect(8, 14, 496, 100, 30); g.fill();
    g.strokeStyle = color; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let f = 72; do { g.font = `bold ${f}px sans-serif`; f -= 4; } while (g.measureText(name).width > 460);
    g.fillText(name, 256, 66);
    tex.needsUpdate = true;
  };
  scene.add(sprite);
  return sprite;
}
const _fwd = new THREE.Vector3(), _rootPos = new THREE.Vector3();
function updateRemote(dt) {
  const show = mpOn() && remote.seen && remote.state !== 'idle' && !remote.dead;
  if (remote.held) { if (remote.tag) remote.tag.visible = false; remote.model?.update(dt, remote.ai.pos, _fwd, 0, 'held'); return; }
  const lookKey = remote.look === 'monster' ? 'monster' : `survivor:${remote.color}`;
  if (remote.model && (!show || remote.modelLook !== lookKey)) dropRemoteModel();
  if (!remote.tag) remote.tag = makeNameTag();
  remote.tag.visible = show;
  if (!show) return;
  if (!remote.model) {
    remote.model = remote.look === 'monster' ? makePaleMonster(SIZE.monster) : makeSurvivor(remote.color, SIZE.survivor);
    remote.modelLook = lookKey;
    remote.model.addTo(scene);
  }
  const tagKey = `${remote.name}|${remote.color}`;
  if (tagKey !== remote.tagKey) { remote.tagKey = tagKey; remote.tag.draw(remote.name || 'PLAYER', MONKEY_COLORS[remote.color].crack); }
  const k = 1 - Math.exp(-dt * 14);
  remote.shownHead.lerp(remote.head, k);
  const hands = remote.hands.map((h, i) => (h ? remote.shownHands[i].lerp(h, k) : null));
  _fwd.set(-Math.sin(remote.yaw), 0, -Math.cos(remote.yaw));
  const off = remote.look === 'monster' ? PALE_HEAD : MONKEY_HEAD;
  _rootPos.copy(remote.shownHead).addScaledVector(_fwd, -off.z);
  _rootPos.y -= off.y;
  remote.model.update(dt, _rootPos, _fwd, remote.speed, 'walk');
  remote.model.reach(hands);
  remote.ai.pos.set(_rootPos.x, 0, _rootPos.z);
  remote.tag.position.copy(remote.shownHead).y += remote.look === 'monster' ? 0.55 : 0.35;
}

const _arr = (v) => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
function sendPose(dt, headWorld, yaw) {
  if (!mpOn() || (poseTimer -= dt) > 0) return;
  poseTimer = 0.05; // 20 times a second
  const held = remote.held && remote.model && grab.hold >= 0;
  net.send({
    t: 'pose', s: gameState, k: playerLook, c: myColor, n: myName, h: _arr(headWorld), y: +yaw.toFixed(3),
    a: [0, 1].map((i) => (handLocals[i] ? _arr(loco.hands[i].visual) : null)),
    hp: held ? _arr(remote.model.worldPoint('head')) : null,
  });
}

// Red flash when you die (a sphere around your head).
const deathFx = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0x8a0000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, fog: false }),
);
deathFx.renderOrder = 20;
camera.add(deathFx);
let deathFade = 0;
let killHow = '';            // 'head' | 'half' | 'touch'
const gore = TEST_ROOM ? null : new Gore(scene, allColliders());

// ---- Jump scare -------------------------------------------------------------------
// When the monster gets you: its face lunges into your view, shaking, with
// strobing light and a loud, high-pitched scream, then cut to black.
// Built up front (hidden) so it doesn't stutter when it happens.
const SCARE_TIME = 1.8;
const scare = { t: -1, done: false, after: null, model: TEST_ROOM ? null : makePaleMonster(1) };
const scareLight = new THREE.PointLight(0xffffff, 0, 3);
scareLight.position.set(0, 0.25, 0.1);
camera.add(scareLight);
if (scare.model) { scare.model.root.visible = false; camera.add(scare.model.root); }
const _scarePos = new THREE.Vector3(), _scareHead = new THREE.Vector3(0, 0, 1); // facing you
const _claw = [new THREE.Vector3(), new THREE.Vector3()];
function jumpScare(after = null) {
  if (!scare.model || scare.t >= 0 || scare.done) { after?.(); return; }
  scare.after = after;
  scare.done = true; // once per round
  scare.t = 0;
  scare.model.root.visible = true;
  sound.scream();
  pulseBoth(1, 1600);
}
function updateScare(dt) {
  if (scare.t < 0) return false;
  scare.t += dt;
  const t = scare.t, m = scare.model;
  // Lunge in fast, then hold right in your face, shaking violently.
  const d = t < 0.15 ? 1.7 - 1.3 * (t / 0.15) ** 2 : 0.4 + Math.sin(t * 11) * 0.03;
  const shake = t > 0.1 && t < 1.45 ? 0.04 : 0.005;
  // Root placed so the monster's eyes are right in front of yours.
  _scarePos.set((Math.random() - 0.5) * shake, -0.68 + (Math.random() - 0.5) * shake, -d - 0.4);
  hud.banner.visible = false;
  m.update(dt * 4, _scarePos, _scareHead, 3);
  m.root.rotation.z = (Math.random() - 0.5) * shake * 4;
  // Claws reach for both sides of your head.
  _claw[0].set(-0.3, -0.05, -0.3); _claw[1].set(0.3, -0.05, -0.3);
  m.reach(_claw.map((c) => camera.localToWorld(c.clone())));
  // Strobe light + red flashes, then black.
  const strobe = Math.floor(t * 16) % 2 === 0;
  scareLight.intensity = t < 1.45 ? (strobe ? 6 : 0.6) : 0;
  if (t < 1.45) { deathFx.material.color.setHex(0x8a0000); deathFx.material.opacity = t > 0.15 && !strobe ? 0.35 : 0; }
  else { deathFx.material.color.setHex(0x000000); deathFx.material.opacity = 1; m.root.visible = false; }
  if (t > SCARE_TIME) {
    scare.t = -1;
    m.root.visible = false;
    scareLight.intensity = 0;
    deathFx.material.color.setHex(0x8a0000);
    deathFade = 1;
    scare.after?.();
    scare.after = null;
  }
  return true;
}

// Grabbing (when you are the monster).
const RIP_DISTANCE = 0.35;   // pull a part this far from where you grabbed it
const grab = { hold: -1, pull: -1, part: null, grabPoint: new THREE.Vector3(), carried: [], prey: null };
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
let handMeshes = [null, null]; // your monkey hands (rebuilt when you change colour)
let handColor = -1;
const clawHands = [0, 1].map(() => {
  const c = makeClawHand(1.15);
  c.visible = false;
  scene.add(c);
  return c;
});
const armGeo = new THREE.CylinderGeometry(0.035, 0.045, 1, 10);
armGeo.translate(0, 0.5, 0); // pivot at the shoulder end
const armMeshes = [0, 1].map(() => {
  const m = new THREE.Mesh(armGeo, monsterArmMat);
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
  beingHeld = false;
  scare.done = false;
  for (const sp of [...markers.monster, ...markers.survivor]) sp.visible = false;
  world.setBlackout?.(false);
  remote.dead = remote.held = false;
  if (remote.model && !remote.model.root.parent) remote.model = null; // was torn apart and cleaned up
  dropRemoteModel();
  setPlayerLook('survivor');
}

let playerLook = 'survivor';
let playerSize = 1;
function setPlayerLook(r) {
  playerLook = r;
  const fur = monkeyMaterials(myColor).fur;
  for (const m of armMeshes) m.material = r === 'monster' ? monsterArmMat : fur;
  if (handColor !== myColor) {
    for (const h of handMeshes) if (h) scene.remove(h);
    handMeshes = [0, 1].map(() => { const m = makeMonkeyHand(1.25, myColor); m.visible = false; scene.add(m); return m; });
    handColor = myColor;
  }
  // Body size.
  const s = r === 'monster' ? SIZE.monster : SIZE.survivor;
  playerSize = s;
  rig.scale.setScalar(s);
  loco.cfg.bodyLength = baseBodyLength * s;
  loco.cfg.maxArmLength = 1.8 * s;
  loco.cfg.headRadius = 0.17 * s;
  loco.cfg.bodyRadius = 0.16 * s;
  handMeshes.forEach((h) => h.scale.setScalar(1.25 * s));
  clawHands.forEach((h) => h.scale.setScalar(1.15 * s));
}
setPlayerLook('survivor');

// How far you can see (the hub is huge; the maze is foggy).
function setFog(near, far) { if (scene.fog) { scene.fog.near = near; scene.fog.far = far; } }

function goHub() {
  clearAI();
  if (survival?.active) survival.leave();
  showSurvivalPlaces(false);
  hub?.blastDoor.close();
  gameState = 'hub';
  world.setMode('normal');
  sound.stopSiren();
  scrolls.clear();
  loco.setSpawn(hub.spawn.clone().setY(SPAWN_DROP));
  useMap(null);
  loco.boxes = hub.colliders; // only bump into what's around you (faster)
  showPlace('hub');
  setFog(10, 48);
  hud.announce(['HUSH', 'Go down the tunnel: game modes + the BLAST DOOR', 'Computer behind you: friends, name, colour'], 5);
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
  useMap(null);
  loco.boxes = lobby.colliders;
  showPlace('lobby');
  setFog(6, 32);
  hud.announce(['LOBBY', 'Poke a poster on the wall to vote', 'Computer behind you: friends, name, colour'], 4);
}

// ---- Extreme Survival -------------------------------------------------------------
const survival = TEST_ROOM ? null : new Survival({
  scene, camera, hud, sound, loco, pulse, pulseBoth, station, itemRoom,
  world: worlds.hospital, grid: grids.hospital,
  setFog,
  useHospital(on) { useMap(on ? 'hospital' : null); if (on) world.setMode('normal'); },
  jumpScare(after) { scare.done = false; jumpScare(after); },
  goHub: () => goHub(),
  handRadius: () => loco.cfg.handRadius,
});
function goSurvival() {
  clearAI();
  gameState = 'survival';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = [...station.colliders, ...itemRoom.colliders, ...worlds.hospital.colliders];
  showPlace(null);
  survival.enterStation();
}

function startRound(setup, mp = null) {
  if (!mp && mpOn() && net.isHost) return hostStartRound(setup);
  clearAI();
  world.setMode('normal');
  useMap(setup.map?.id || 'backrooms1');
  loco.boxes = world.colliders;
  showPlace(null);
  roundSetup = setup;
  round.reset(1, setup.theme.id);
  gameState = 'round';
  setFog(3, 16);
  world.setMode('normal');
  sound.stopSiren();
  releaseIn = MONSTER_RELEASE_DELAY;
  if (mp) {
    // Two real players: your friend is the other side. No AI.
    role = mp.role;
    setPlayerLook(role);
    if (round.theme === 'locate') scrolls.spawn(mp.spots.map((i) => world.scrollSpots[i]));
    else scrolls.clear();
    if (role === 'survivor') {
      loco.setSpawn(randomSpawn());
      const goal = round.theme === 'locate' ? `Find ${round.needed} scrolls, then escape` : 'Survive for 2:30';
      hud.announce(['YOU ARE A SURVIVOR', goal, 'Your friend is the MONSTER'], 5, '#f2e6b0');
    } else {
      loco.setSpawn(world.monsterSpawn.clone().add(DROP));
      frozenAt = loco.rig.clone();
      hud.announce(['YOU ARE THE MONSTER', 'Your friend is the survivor', 'Grab them, then rip them apart'], 6, '#ff5040');
    }
    return;
  }
  // Only one real player in the lobby: 50/50 monster or survivor.
  role = FORCE_ROLE === 'monster' || FORCE_ROLE === 'survivor' ? FORCE_ROLE : (Math.random() < 0.5 ? 'monster' : 'survivor');
  setPlayerLook(role);

  if (role === 'survivor') {
    loco.setSpawn(randomSpawn());
    const count = setup.mode.id === 'two' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const start = world.monsterSpawn.clone().add(new THREE.Vector3(i ? 0.8 : 0, 0, 0));
      const model = makePaleMonster(SIZE.monster);
      model.addTo(scene);
      monsters.push({ ai: new MonsterAI(grid, start), model, skitter: sound.attachSkitter(model.root) });
    }
    if (round.theme === 'locate') scrolls.spawn(pickScrollSpots(world.scrollSpots, round.needed));
    else scrolls.clear();
    const goal = round.theme === 'locate' ? `Find ${round.needed} scrolls, then escape` : 'Survive for 2:30';
    hud.announce(['YOU ARE A SURVIVOR', goal, 'DO NOT let the monster touch you'], 5, '#f2e6b0');
  } else {
    // You are the monster: start at the monster spawn, held until released.
    loco.setSpawn(world.monsterSpawn.clone().add(DROP));
    frozenAt = loco.rig.clone();
    const model = makeSurvivor(Math.floor(Math.random() * MONKEY_COLORS.length), SIZE.survivor);
    model.addTo(scene);
    bot = { ai: new SurvivorAI(grid, spawnPoint()), model, held: false, stun: 0 };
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
    jumpScare();
    if (scare.t < 0) deathFade = 1; // (already scared when grabbed)
    loco.velocity.set(0, 0, 0);
  } else {
    sound.screech();
    pulseBoth(1, 300);
    if (grab.prey === remote) {
      remote.dead = true; remote.held = false;
      remote.model = null; // its body is now in your hands (see grab.carried)
      net.send({ t: 'killed', how });
    }
    bot = null; // its body is now in your hands (see grab.carried)
  }
  handleEvents(ev);
}

function handleVoteEvents(events) {
  for (const e of events) {
    if (mpOn() && net.isHost && (e.type === 'phase' || e.type === 'result')) net.send({ t: 'vev', type: e.type, result: e.result });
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
        sound.startSiren(world.gate.pos);
        pulseBoth(1, 400);
        if (role === 'monster') hud.announce(['ALARM! THE GATE IS OPENING', 'The survivor is heading for the EXIT', 'STOP THEM'], 5, '#ff5040');
        else hud.announce(['ALL SCROLLS FOUND!', 'THE BIG GATE IS OPENING', 'Follow the siren to the EXIT'], 5, '#ff5040');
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
        else {
          const died = () => hud.announce(['YOU DIED', 'Back to the lobby...'], 3, '#ff3030');
          if (scare.t >= 0) scare.after = died; else died(); // after the jump scare
        }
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

  // Who can be grabbed: the AI survivor, or your friend.
  const prey = bot || (mpOn() && remote.model && remote.modelLook.startsWith('survivor') && !remote.dead ? remote : null);
  grab.prey = prey;
  if (!prey || !loose) return;
  const m = prey.model;
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;

  if (grab.hold < 0) {
    for (let i = 0; i < 2; i++) {
      if (!down[i]) continue;
      const v = hand(i);
      if (v.distanceTo(m.worldPoint('chest')) < 0.45 || v.distanceTo(m.worldPoint('head')) < 0.3 || v.distanceTo(m.worldPoint('hips')) < 0.35) {
        grab.hold = i;
        prey.held = true;
        if (prey === remote) net.send({ t: 'grabbed' });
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
    prey.held = false;
    prey.stun = 1.2;
    if (prey === remote) net.send({ t: 'dropped' });
    m.resetPull();
    const cell = grid.nearestWalkable(hand(h));
    prey.ai.pos.copy(grid.center(...cell));
    if (prey.ai.level !== undefined) prey.ai.level = cell[2];
    return;
  }
  m.setHeld(hand(h), yaw + Math.PI);
  prey.ai.pos.set(hand(h).x, prey.ai.pos.y, hand(h).z);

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

// ---- Blackouts ------------------------------------------------------------------
// Every minute of a round the lights go out completely for a few seconds.
// In the dark the survivors can see where the monster is, and the monster
// can see the survivors (glowing markers that show through walls).
const BLACKOUT_EVERY = 60, BLACKOUT_LEN = 8;
function markerSprite(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const col = kind === 'monster' ? '255,40,30' : '120,255,140';
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, `rgba(${col},0.95)`); gr.addColorStop(0.35, `rgba(${col},0.5)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#000';
  if (kind === 'monster') { // little skull face
    g.beginPath(); g.arc(50, 56, 9, 0, Math.PI * 2); g.arc(78, 56, 9, 0, Math.PI * 2); g.fill();
    g.fillRect(56, 76, 16, 14);
  } else { // little monkey face
    g.beginPath(); g.arc(64, 64, 20, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(56, 62, 4, 0, Math.PI * 2); g.arc(72, 62, 4, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, fog: false, transparent: true }));
  sp.renderOrder = 30;
  sp.visible = false;
  scene.add(sp);
  return sp;
}
const markers = { monster: [0, 1, 2].map(() => markerSprite('monster')), survivor: [0, 1, 2].map(() => markerSprite('survivor')) };
const _mk = new THREE.Vector3();
function updateBlackout(t, live) {
  const elapsed = ROUND_SECONDS - round.timeLeft;
  const dark = gameState === 'round' && live && elapsed >= BLACKOUT_EVERY && (elapsed % BLACKOUT_EVERY) < BLACKOUT_LEN;
  if (dark !== world.blackout) {
    world.setBlackout(dark);
    if (dark) {
      sound.beep(90, 0.8, 0.25);
      pulseBoth(0.6, 200);
      hud.announce(role === 'monster' ? ['LIGHTS OUT', 'You can see the survivors...'] : ['LIGHTS OUT', 'The monster can see you... and you can see it'], 3, '#ff3030');
    } else sound.beep(600, 0.15, 0.1);
  }
  // Who to mark: the other side.
  const targets = [];
  if (dark) {
    if (role === 'survivor') {
      for (const m of monsters) targets.push(_mk.copy(m.ai.pos).setY(m.ai.pos.y + 1.0 * SIZE.monster).clone());
      if (remote.model && remote.look === 'monster' && !remote.dead) targets.push(remote.shownHead.clone().setY(remote.shownHead.y + 0.3));
    } else {
      if (bot) targets.push(bot.model.worldPoint('head').add(new THREE.Vector3(0, 0.25, 0)));
      if (remote.model && remote.look !== 'monster' && !remote.dead) targets.push(remote.shownHead.clone().setY(remote.shownHead.y + 0.3));
    }
  }
  const list = role === 'survivor' ? markers.monster : markers.survivor;
  for (const sp of [...markers.monster, ...markers.survivor]) sp.visible = false;
  targets.forEach((p, i) => {
    const sp = list[i];
    if (!sp) return;
    sp.visible = true;
    sp.position.copy(p);
    // Big enough to spot from far away (keeps a minimum size on screen).
    const dist = p.distanceTo(camera.getWorldPosition(_mk));
    const s = Math.max(1.2, dist * 0.16) * (1 + 0.1 * Math.sin(t * 6));
    sp.scale.set(s, s, 1);
  });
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
  // Body size: everything you do is scaled (bigger monster, smaller monkey).
  headLocal.multiplyScalar(playerSize);
  if (!debugInput?.raw) handLocals.forEach((h) => h?.multiplyScalar(playerSize));

  loco.update(dt, headLocal, handLocals);
  if (frozenAt) { loco.rig.copy(frozenAt); loco.velocity.set(0, 0, 0); }
  if (beingHeld && remote.heldAt) { loco.rig.copy(remote.heldAt).sub(headLocal); loco.velocity.set(0, 0, 0); }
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
      const len = loco.calibrate(headLocal, handLocals, 0.12 * playerSize);
      baseBodyLength = len / playerSize;
      localStorage.setItem('hush.bodyLength', String(baseBodyLength));
      pulseBoth(0.8, 150);
      hud.announce(['Hand height calibrated', `${len.toFixed(2)} m`], 2);
      calibrateHeld = -1e9; // wait for release
    }
  } else {
    calibrateHeld = 0;
  }

  // Respawn: A (right) or X (left).
  const respawnNow = pressed(0, BTN.ax) || pressed(1, BTN.ax);
  // Respawn only in the hub and lobby (not during a round).
  if (respawnNow && !respawnLatch && gameState !== 'round' && (gameState !== 'survival' || survival.allowRespawn)) loco.respawn();
  respawnLatch = respawnNow;

  // Hub: walk through a portal to enter that mode's lobby.
  let wristLines = null, wristColor = '#f2e6b0';
  if (gameState === 'hub') {
    const portal = hub.portalAt(headWorld);
    if (portal?.id === 'btm') { pulseBoth(0.5, 100); sound.chime(); goLobby(); }
    // The blast door rumbles open when you come close; walk in to go.
    if (hub.nearBlastDoor(headWorld) && !hub.blastDoor.isOpen) { hub.blastDoor.open(); sound.growl(); pulseBoth(0.4, 600); }
    if (hub.inBlastDoorway(headWorld)) { pulseBoth(0.5, 100); goSurvival(); }
  }

  // Extreme Survival runs its own flow (station, train, item room, hospital).
  if (gameState === 'survival') {
    const out = survival.update({
      dt, t, head: headWorld,
      hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: pressed(i, BTN.trigger) } : null)),
    });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }

  // Lobby: vote by poking posters, or leave through the door.
  if (gameState === 'lobby' && lobby.atExit(headWorld)) { pulseBoth(0.5, 100); goHub(); }
  // The vote runs on the host (or on you when solo), even while you wait in
  // the hub for your friend who is in the lobby.
  const hostsVote = !mpOn() || net.isHost;
  if (hostsVote && gameState !== 'round' && (gameState === 'lobby' || (mpOn() && remote.state === 'lobby'))) {
    handleVoteEvents(vote.update(dt));
    if (mpOn() && (voteSync -= dt) <= 0) {
      voteSync = 0.2;
      net.send({ t: 'vstate', pi: vote.phaseIndex, c: vote.counts(), tl: vote.timeLeft, done: vote.done });
    }
  }
  const term = gameState === 'lobby' ? lobby.terminal : gameState === 'hub' ? hub.terminal : null;
  termNoteTime -= dt;
  if (term) {
    for (let i = 0; i < 2; i++) {
      const h = loco.hands[i];
      const k = handLocals[i] ? term.keyAt(h.visual, loco.cfg.handRadius) : null;
      if (k && k !== h.lastKey) { terminalKey(k); term.press(k); pulse(i, 0.5, 40); sound.beep(k.length > 1 ? 660 : 1200, 0.05, 0.1); }
      h.lastKey = k;
    }
    drawTerminal(term, dt);
    term.tick(dt, t);
  }
  const vs = hostsVote ? { phase: vote.phase, counts: vote.counts(), timeLeft: vote.timeLeft, done: vote.done } : guestVote;
  if (gameState === 'lobby' && vs) {
    if (!vs.done) {
      for (let i = 0; i < 2; i++) {
        if (!handLocals[i]) continue;
        const h = loco.hands[i];
        const idx = lobby.posterAt(h.visual, loco.cfg.handRadius);
        const ok = idx >= 0 && idx < vs.phase.options.length && idx !== h.lastPoster && idx !== myVote
          && (hostsVote ? vote.vote('me', idx) : (net.send({ t: 'vote', i: idx }), true));
        if (ok) {
          myVote = idx;
          pulse(i, 0.6, 60);
          sound.beep(990, 0.08, 0.12);
        }
        h.lastPoster = idx;
      }
      lobby.showPhase(vs.phase, vs.counts, myVote, vs.timeLeft);
    }
  }

  updateRemote(dt);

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
    updateBlackout(t, live);

    // AI monsters chase you; touching them (body or hands) kills you.
    for (const m of monsters) {
      if (loose) m.ai.update(dt, headWorld, round.monsterSpeed);
      else m.ai.moving = 0;
      m.model.update(dt, m.ai.pos, m.ai.heading, m.ai.moving);
      if (m.skitter) m.skitter.setVolume(Math.min(1, m.ai.moving / 2) * 0.9);
      if (loose) {
        const touch = (p) => Math.hypot(p.x - m.ai.pos.x, p.z - m.ai.pos.z) < m.model.radius + 0.25 && Math.abs(p.y - (m.ai.pos.y + 0.8)) < 1.6;
        const handTouch = loco.hands.some((h, i) => handLocals[i] && h.visual.distanceTo(_bodyPoint.set(m.ai.pos.x, m.ai.pos.y + 0.65 * SIZE.monster, m.ai.pos.z)) < 0.55 * SIZE.monster);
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
          exit: world.gate.pos, theme: round.theme,
        });
        busy = bot.ai.task === 'collect';
        if (r.collected) { scrolls.take(r.collected); handleEvents(round.collectScroll()); }
        if (round.state === 'escape' && world.gate.isOpen && Math.hypot(bot.ai.pos.x - world.gate.pos.x, bot.ai.pos.z - world.gate.pos.z) < 0.9) handleEvents(round.escaped());
      } else bot.ai.moving = 0;
      bot?.model.update(dt, bot.ai.pos, bot.ai.heading, bot.ai.moving, bot.held ? 'held' : busy ? 'collect' : 'walk');
    }
    if (role === 'monster') updateGrab(dt, loose, headWorld);
    gore.update(dt);

    scrolls.update(dt, role === 'survivor' ? hands : [null, null], {
      canCollect: round.state === 'collect',
      onCollect: (it) => { if (mpOn()) net.send({ t: 'scroll', i: scrolls.items.indexOf(it) }); handleEvents(round.collectScroll()); },
      haptic: pulse,
    });
    if (round.state === 'escape' && role === 'survivor') {
      if (world.gate.isPast(headWorld)) { const ev = round.escaped(); if (ev.length && mpOn()) net.send({ t: 'escaped' }); handleEvents(ev); }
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
    const shoulder = new THREE.Vector3(i === 0 ? -0.18 : 0.18, -0.28, 0).multiplyScalar(playerSize)
      .applyAxisAngle(up, yaw)
      .add(headWorld);
    tmp.subVectors(h.visual, shoulder);
    const len = tmp.length();
    const arm = armMeshes[i];
    arm.position.copy(shoulder);
    arm.scale.set(playerSize, Math.max(len, 0.01), playerSize);
    arm.quaternion.setFromUnitVectors(up, tmp.divideScalar(len || 1));
  }

  sendPose(dt, headWorld, yaw);
  if (!wristLines && net.status === 'waiting') wristLines = ['ROOM CODE', net.code];

  if (deathFade > 0) { deathFade = Math.max(0, deathFade - dt * 0.35); }
  if (!updateScare(dt)) deathFx.material.opacity = deathFade * 0.85;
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

// Multiplayer buttons on the page (before ENTER VR).
document.getElementById('hostBtn')?.addEventListener('click', () => net.host());
document.getElementById('joinBtn')?.addEventListener('click', () => {
  const code = document.getElementById('codeIn').value.trim();
  if (code.length === 4) net.join(code);
  else document.getElementById('mpStatus').textContent = 'Type the 4-letter code first';
});

// Debug hooks (used by automated checks; harmless for players).
window.__hush = { survival, station, itemRoom, goSurvival, setDebugInput(d) { debugInput = d; }, grab, gore, updateGrab, get role() { return role; }, get monsters() { return monsters; }, get bot() { return bot; }, loco, scene, BUILD, round, scrolls, lobby, vote, goHub, goLobby, hub, startRound, handleEvents, get state() { return gameState; }, scare, jumpScare, get world() { return world; }, get grid() { return grid; }, worlds, useMap, markers, terminalKey, get myName() { return myName; }, get myColor() { return myColor; }, get termPage() { return termPage; }, get typedCode() { return typedCode; }, net, remote, get beingHeld() { return beingHeld; } };
