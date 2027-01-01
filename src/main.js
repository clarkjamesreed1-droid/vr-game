// HUSH: entry point. Sets up the VR scene and runs the game loop.
//
// URL options:  ?map=test        movement test room (no round)
//               ?role=monster    force your role (or ?role=survivor; host only in multiplayer)
//               ?peer=host:port  use a local PeerJS server (tests)
// Multiplayer: HOST / JOIN with a 4-letter code on the page before ENTER VR (see net.js).
// Flow: factory hub -> Be the Monster lobby (vote map -> mode -> theme) -> round -> lobby.
//       factory hub -> blast door -> subway station -> train -> item room -> hospital (Extreme Survival).
import { checkDev } from './dev.js';
import { buildPlayground } from './playground.js';
import { buildCannon } from './cannon.js';
import { buildHubCannon } from './hubcannon.js';
import { buildParty } from './party.js';
import { buildDevPowers, flyWant } from './devpowers.js';
import { GAMES as SCORE_GAMES, boardOnline, submitScore, topScores, saveBest, localBest } from './scores.js';
import { makeOrgan } from './organs.js';
import * as THREE from '../lib/three/three.module.js';
import { VRButton } from '../lib/three/VRButton.js';
import { Locomotion, extendArms } from './locomotion.js';
import { buildWorld, makeSign } from './world.js';
import { buildMap, makeLighting } from './map.js';
import backrooms1 from './maps/backrooms1.js';
import workshop from './maps/workshop.js';
import { nudge } from './maps/nudge.js';
import hospital from './maps/hospital.js';
import labyrinth from './maps/labyrinth.js';
import circus from './maps/circus.js';
import playplace from './maps/playplace.js';
import theater from './maps/theater.js';
import hauntedschool from './maps/hauntedschool.js';
import { buildStation } from './survival/station.js';
import { buildItemRoom } from './survival/itemroom.js';
import { Survival } from './survival/survival.js';
import { buildForest } from './forest/forestmap.js';
import { Forest } from './forest/forest.js';
import { makeStalker } from './forest/stalker.js';
import { Mic } from './forest/mic.js';
import { Voice } from './voice.js';
import { Radio, radioNoises as listRadioNoises, radioRoute, hipPos, squelch as radioSquelch, fakeVoice } from './radio.js';
import { SANITY, sanityStep, Hallucinations } from './sanity.js';
import { Mirrors } from './mirrors.js';
import { buildHotel, SKY as HOTEL_SKY } from './hotel/hotelmap.js';
import { Hotel } from './hotel/hotel.js';
import { makeHotelProp } from './hotel/hotelprops.js';
import { buildLab, Lab } from './lab.js';
import { buildMvm, Mvm } from './mvm.js';
import { buildGravTag, GravTag, DRIFT } from './gravtag.js';
import { buildPaintball, Paintball, makeMarkerModel } from './paintball.js';
import { buildCarnival, Carnival, makeKnife } from './carnival.js';
import { buildEscapeRoom, buildBoardSpot, EscapeQueue } from './escape.js';
import { buildGrandmaHouse, GRANDMA_LEVEL } from './grandma.js';
import { NoVacancy } from './novacancy.js';
import { buildUpdateBoard } from './updates.js';
import { buildDevRoom } from './devroom.js';
import { buildElevator, Elevator, decorateHubDoor } from './elevator.js';
import { makeShotgunModel } from './survival/shotgun.js';
import { makeChainsaw, SAW_LEN } from './chainsaw.js';
import { makeTrident, TRI_LEN, TRI_PRONGS } from './trident.js';
import { Round, pickScrollSpots, formatTime, scrollsNeeded, ROUND_SECONDS } from './round.js';
import { assignRoles } from './roles.js';
import { Scrolls } from './scrolls.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { buildLobby, LOBBY_ORIGIN, MONSTER_ROOM as LOBBY_MONSTER_ROOM } from './lobby.js';
import { buildMonsterRoom } from './monsterroom.js';
import { MONSTER_SKINS, skinById, escapes, addEscape, setEscapes, mySkin, selectSkin, isUnlocked, unlockedByLevel } from './monsters.js';
import { progress, ESCAPE_XP, nameplateTier, TIER_COLOR } from './progress.js';
import { buildLift, Lift } from './salvage.js';
import { buildMine, Mine, mineSave } from './mine.js';
import { buildOcean, Ocean, packValue, PACK_SIZE } from './ocean.js';
import { buildLobbyFun } from './lobbyfun.js';
import { buildHubFun } from './hubfun.js';
import { VoteCycle, PHASES } from './vote.js';
import { Net, MAX_PLAYERS } from './net.js';
import { buildHub, HUB_ORIGIN, MONSTER_ROOM as HUB_MONSTER_ROOM, SHOP_ROOM, DEV_FRAME, CANNON_FRAME, FUN_FRAME } from './hub.js';
import { buildGauntlet } from './gauntlet.js';
import { buildCello } from './cello.js';
import { HALL, GROW } from './hall.js';
import { buildShop } from './shop.js';
import { buildZipline } from './zipline.js';
import { buildHazards } from './hazards.js';
import { PROPS, placeDecoys, makeProp, REVEAL_RANGE, REVEAL_STUN, DISGUISE_COOLDOWN, STILL_SPEED } from './disguise.js';
import { Daily, makeBoard, untilMidnight, dateKey } from './challenges.js';
import { GHOST, ghostFly, ghostify, ghostShimmer, makeGhostPowers, flickerDark } from './ghost.js';
import { buildVents, VENT_COINS, ORBS_NEEDED, fmt as ventTime } from './vents.js';
import { COINS, coins, addCoins, setCoins, buy, toggleWear, wearing, wearList, wearFromList, dressModel, isOwned, priceOf } from './accessories.js';
import { Grid, gridFromDef, MonsterAI, SurvivorAI, MONSTER_RELEASE_DELAY } from './ai.js';
import { makePaleMonster, makeMonsterModel, makeSurvivor, makeClawHand, makeMonkeyHand, makeLooseArm, monkeyMaterials, pulseMonkeyGlow, MONKEY_COLORS, colorIndex, GLOWS, PATTERNS, lookCode } from './creatures.js';
import { Gore } from './gore.js';
import { Arms } from './arms.js';

export const BUILD = 'All in the lobby - build 163';
{ const el = document.getElementById('intro'); if (el) el.insertAdjacentHTML('beforeend', `<div id="buildTag" style="margin-top:10px;opacity:.7">${BUILD}</div>`); }   // check the page isn't an old cached copy

const params = new URLSearchParams(location.search);
const TEST_ROOM = params.get('map') === 'test';
const FORCE_ROLE = params.get('role'); // 'monster' | 'survivor' | null (50/50)

// Body size: survivors are a bit small, the monster is big (you too, when you
// play it). Scales your view height, reach and body.
const SIZE = { survivor: 0.95, monster: 1.5 };   // build 136: monsters bigger (was 1.25)
// Your profile (set at the computers): name tag + monkey colour.
let myName = (localStorage.getItem('hush.name') || '').slice(0, 10);
let myColor = colorIndex(localStorage.getItem('hush.color') || 0);
// Build 137: lobby looks (free): glow colour and fur pattern. myFeat = glow + 9 * pattern (sent as 'lk').
let myGlow = (parseInt(localStorage.getItem('hush.glow') || '0', 10) || 0) % GLOWS.length;
let myPattern = (parseInt(localStorage.getItem('hush.pattern') || '0', 10) || 0) % PATTERNS.length;
const myFeat = () => myGlow + GLOWS.length * myPattern;
const myCode = () => lookCode(myColor, myGlow, myPattern);
const codeOf = (who) => (who.color | 0) + 8 * (who.feat | 0);   // a player's full look code
// Developer name tag: only for the game's maker (see dev.js).
let isDev = false;
checkDev(params).then((v) => {
  isDev = v;
  // don't leave the secret code showing in the address bar
  if (params.has('dev')) { const u = new URL(location.href); u.searchParams.delete('dev'); history.replaceState(null, '', u); }
}).catch(() => {});

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
// Build 94: filmic colour (softer highlights, richer darks) for a more lifelike look.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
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
// Build 89: HEADLIGHT. A lamp on your head, everywhere in the game; Y (left
// controller) turns it on and off (except where Y already does something:
// monster abilities, ghost boo, disguises, the hotel). Saved on the headset.
const headLamp = new THREE.SpotLight(0xfff2dc, 0, 24, 0.5, 0.45, 1.1);
headLamp.position.set(0, 0.05, 0);
headLamp.target.position.set(0, -0.15, -1);
camera.add(headLamp, headLamp.target);
let headLampOn = (() => { try { return localStorage.getItem('hush.headlamp') === '1'; } catch { return false; } })(), headLampLatch = false;

// ---- World -----------------------------------------------------------------
// Maps: all built at load (far apart); only the one being played is shown.
// Build 135: every map is a MINUSCULE amount different (a few crates/scrolls shifted, a rail or two opened), see maps/nudge.js.
// St. Ash Hospital is left exactly as it is (Extreme Survival is built on its layout).
const MAPS = Object.fromEntries(Object.entries({ backrooms1, workshop, hospital, labyrinth, circus, playplace, theater, hauntedschool }).map(([id, d]) => [id, id === 'hospital' ? d : nudge(d, 'build135')]));
const lighting = TEST_ROOM ? null : makeLighting(scene);
const worlds = TEST_ROOM ? {} : Object.fromEntries(Object.entries(MAPS).map(([id, def]) => [id, buildMap(scene, def, lighting)]));
const grids = TEST_ROOM ? {} : Object.fromEntries(Object.entries(MAPS).map(([id, def]) => [id, new Grid(gridFromDef(def))]));
let world = TEST_ROOM ? buildWorld(scene) : worlds.backrooms1;
let grid = TEST_ROOM ? null : grids.backrooms1;
function allColliders() {
  return [...Object.values(worlds).flatMap((w) => w.colliders), ...(lobby?.colliders || []), ...(hub?.colliders || []), ...(station?.colliders || []), ...(itemRoom?.colliders || [])];
}
// Switch to a map (or null: none shown, for the hub and lobby).
// Map rules (the Labyrinth: keys instead of scrolls, always "find them, then
// escape", and the monster is a giant Minotaur).
const inRoundMap = () => (gameState === 'round' ? world.def || {} : {});
const ITEM = () => (inRoundMap().keys ? { one: 'KEY', many: 'KEYS' } : { one: 'SCROLL', many: 'SCROLLS' });
const monsterSize = () => inRoundMap().monsterSize || SIZE.monster;
const monsterLookFor = (skin) => inRoundMap().monsterLook || skin || 'pale';
function mapRules(setup) {
  const def = MAPS[setup.map?.id];
  return def?.keys ? { ...setup, theme: { id: 'locate', label: 'FIND THE KEYS', icon: 'scroll', extra: setup.theme?.id } } : setup;
}
// Build 81 themes (also kept on the Labyrinth, where the theme becomes "find the keys").
const themeOn = (id) => gameState === 'round' && (round.theme === id || roundSetup?.theme?.extra === id);
const litRound = () => gameState === 'round' && !themeOn('dark');   // build 86: rounds are lit unless the DARK theme won
const seesRound = () => themeOn('sees');                      // IT SEES YOU
// IT SEES YOU: is this survivor hidden from the monster (standing still)?
// A short grace keeps them from flickering in and out.
function stillHidden(o, speed, dt) {
  if (speed > STILL_SPEED) o.seenT = 0.35; else o.seenT = Math.max(0, (o.seenT || 0) - dt);
  return o.seenT <= 0;
}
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
  // Build 71/72: the Forest, the Carnival and Grandma's House all go through this one (escape.js).
  { id: 'esc', label: 'ESCAPE THE MONSTERS', x: 0, color: 0x8a30ff },
  // Build 73: the spot right of the blast door gets covered when the door rolls open,
  // so ESCAPE THE MONSTERS is left of it and BE THE MONSTER is on the front wall, by the tunnel.
  { id: 'btm', label: 'BE THE MONSTER', color: 0xb01010, wall: 'left', z: -38, y: 32, scale: 2.5 },   // build 152: a GIANT portal (just smaller than the blast door)   // build 152: the HIGHEST ledge (level 5)
  // Build 151: the portals up the walls sit on ledges at 3 heights (bounce up on the giant trampoline).
  { id: 'hotel', label: 'HOTEL HIDE & SEEK', color: 0x2a8ad0, wall: 'left', z: -38, y: 8 },
  { id: 'elev', label: 'HAUNTED ELEVATOR', color: 0x200808, wall: 'right', z: -38, y: 8, bare: true },
  // Build 79: these four moved up to FLOOR 2 (stairs in the left wall).
  { id: 'lab', label: 'ESCAPE THE LAB', color: 0x30c080, wall: 'left', z: -33.5, y: 16 },
  { id: 'mvm', label: 'MONSTER VS MONSTER', color: 0xc03060, wall: 'right', z: -33.5, y: 16 },
  { id: 'grav', label: 'GRAVITY TAG', color: 0x5a50ff, wall: 'left', z: -42.5, y: 24 },
  { id: 'pb', label: 'PAINTBALL WARS', color: 0xe0a020, wall: 'right', z: -42.5, y: 24 },
  // (Build 93: the salvage places are no longer a portal: walk down the
  // school hallway off the hall's left wall.)
]);
// The forest (its own mode: campers vs one AI monster). Hidden until you go in.
const forestWorld = TEST_ROOM ? null : buildForest(scene);
// The hotel (hide & seek with a gun, by the sea). Hidden until you go in.
const hotelWorld = TEST_ROOM ? null : buildHotel(scene);
// The escape-room lab (3 rooms of puzzles, a monster asleep in a cage). Hidden until you go in.
const labWorld = TEST_ROOM ? null : buildLab(scene, { makeMonster: () => makeMonsterModel('pale', 1), makeOrgan });
// Monster vs Monster: the red/blue arena (hidden until you go in).
const mvmWorld = TEST_ROOM ? null : buildMvm(scene);
// The haunted elevator: the car and its room (hidden until you go in), and its doors in the hub.
const elevWorld = TEST_ROOM ? null : buildElevator(scene);
const elevHubDoor = hub && !TEST_ROOM ? decorateHubDoor(hub.group, 9, -38) : null;
// Gravity Tag: the zero-gravity space station hall (hidden until you go in).
const gravWorld = TEST_ROOM ? null : buildGravTag(scene);
// Paintball Wars: the junkyard with two forts (hidden until you go in).
const pbWorld = TEST_ROOM ? null : buildPaintball(scene);
const carnWorld = TEST_ROOM ? null : buildCarnival(scene);
const grannyWorld = TEST_ROOM ? null : buildGrandmaHouse(scene);
// Escape the Monsters: the vote room, and the countdown spot at the hub portal.
const escRoom = TEST_ROOM ? null : buildEscapeRoom(scene);
let hubStairWait = 0;
// Build 151: the giant trampoline (m/s up: first bounce, extra each bounce, most).
const TRAMP_MIN = 7, TRAMP_GAIN = 4.5, TRAMP_MAX = 31;   // (build 161: up to the dark opening at 44 m, in about 7 bounces)   // (build 154: up to the dark opening at 29 m)   // (build 152: higher max, for level 5; build 153: builds up about twice as fast)
let trampFall = 0, trampCool = 0;
const escPortal = hub?.portals.find((p) => p.id === 'esc');
const escSpot = escPortal ? buildBoardSpot(hub.group, escPortal.x, escPortal.world.z - HUB_ORIGIN.z) : null;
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
// Microphone loudness (the Forest monster hears you talk).
const mic = new Mic(sound.ctx);
// MONSTER SELECT rooms, off the hub and off the Be the Monster lobby.
const monsterRooms = TEST_ROOM ? [] : [
  { place: 'hub', room: buildMonsterRoom(hub.group, HUB_ORIGIN, hub.colliders, HUB_MONSTER_ROOM) },
  { place: 'lobby', room: buildMonsterRoom(lobby.group, LOBBY_ORIGIN, lobby.colliders, LOBBY_MONSTER_ROOM) },
];
// Zipline from the catwalk (by the MONSTER SELECT door) down across the hall.
const zip = false && hub && !TEST_ROOM ? buildZipline(hub.group, HUB_ORIGIN, { top: new THREE.Vector3(14.3 + GROW.x, 5.5, 3.2), bottom: new THREE.Vector3(15, 2.5, 6), sound, pulse: (i, s, ms) => pulse(i, s, ms) }) : null;
// ITEM SHOP off the factory hall: accessories bought with coins.
// The secret developer room behind the hall's front wall (build 66).
const updateBoard = hub && !TEST_ROOM ? buildUpdateBoard(hub.group, HUB_ORIGIN, { x: 9.3, y: 5.4, wallZ: HALL.z1 - 0.07 }) : null;
// Build 126: the hall got bigger (hall.js). The rooms through its doors were
// built for the old hall, so each is built in a frame moved out with its wall.
const hubFrame = (dx, dz) => {
  if (!hub) return null;
  const g = new THREE.Group(); g.position.set(dx, 0, dz); hub.group.add(g);
  return { g, O: HUB_ORIGIN.clone().add(new THREE.Vector3(dx, 0, dz)) };
};
const WING = hubFrame(GROW.x, 0), LEFT = hubFrame(-GROW.x, 0);
// Build 162: the new lobby: the developer room, the free cannon and the ball bin moved (hub.js frames).
const DEV = hubFrame(DEV_FRAME.x, DEV_FRAME.z), CANNON_AT = hubFrame(CANNON_FRAME.x, CANNON_FRAME.z), FUN_AT = hubFrame(FUN_FRAME.x, FUN_FRAME.z);
const devRoom = hub && !TEST_ROOM ? buildDevRoom(DEV.g, DEV.O, hub.colliders, { wallMat: hub.wallMat }) : null;
const shop = hub && !TEST_ROOM ? buildShop(hub.group, HUB_ORIGIN, hub.colliders, SHOP_ROOM, { makeModel: (c, sz) => makeSurvivor(c, sz) }) : null;
shop?.refresh();
// Coins: 3 per scroll, 5 per escape, 5 per kill as the monster.
function earnCoins(n, why) {
  addCoins(n);
  shop?.refresh();
  hud.toast(`+${n} COINS (${why})  ·  ${coins()} total`);
  sound.beep(1320, 0.08, 0.08); setTimeout(() => sound.beep(1760, 0.1, 0.08), 90);
}
// Daily challenges: the board on the hall's back wall; coins when you finish one.
const daily = new Daily({ get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) });
const dailyBoard = hub ? makeBoard() : null;
if (dailyBoard) { dailyBoard.position.set(-10.2, 2.4, HALL.z1 - 0.07); dailyBoard.rotation.y = Math.PI; hub.group.add(dailyBoard); }
function drawBoard() {
  if (dateKey() !== daily.state.date) daily.load(); // midnight: new challenges
  dailyBoard?.draw(daily.rows(), untilMidnight());
}
drawBoard();
setInterval(drawBoard, 60000); // the countdown to new challenges
function challenge(ev, n = 1) {
  const done = daily.track(ev, n);
  done.forEach((r, k) => setTimeout(() => {
    earnCoins(r.coins, r.bonus ? 'ALL DAILY CHALLENGES' : 'DAILY CHALLENGE');
    hud.announce(r.bonus ? ['ALL 3 DAILY CHALLENGES DONE!', `+${r.coins} bonus coins`, 'Come back tomorrow for new ones'] : ['CHALLENGE COMPLETE!', r.challenge.text, `+${r.coins} coins`], 4, '#ffd040');
    sound.chime();
  }, 1500 + k * 4200));
  if (done.length || daily.list.some((c) => c.ev === ev)) drawBoard();
}
// The press and the furnace in the hall: you can kill yourself in them.
// Blood and guts stay; you respawn at the hall spawn after 3 seconds.
let hubDeath = null; // { t, rig }
function hubGore(how, at) {
  if (!gore) return;
  if (how === 'crush') {
    gore.splash(at, 170, 3.6, null);
    // Keep the puddles on top of the press bed (hub-local x -15.5..-11 before the hall grew, z 3..9) so none hang off its edge.
    const O = HUB_ORIGIN;
    for (let k = 0; k < 4; k++) {
      const size = 0.4 + Math.random() * 0.3, m = size * 1.1;
      const px = THREE.MathUtils.clamp(at.x + (Math.random() - 0.5) * 0.9, O.x - GROW.x - 15.5 + m, O.x - GROW.x - 11 - m);
      const pz = THREE.MathUtils.clamp(at.z + (Math.random() - 0.5) * 0.9, O.z + 3 + m, O.z + 9 - m);
      gore.pool(new THREE.Vector3(px, at.y, pz), size, 2 + k);
    }
    gore.spill(at, new THREE.Vector3(0, 0.1, 0), ['guts', 'guts', 'meat', 'meat', 'meat', 'heart', 'liver', 'kidney', 'lung']);
    sound.rip();
  } else hazards?.burnFx(at);
}
function hubDie(how, headWorld) {
  if (hubDeath) return;
  hubDeath = { t: 3, rig: loco.rig.clone() };
  challenge(how === 'burn' ? 'burn' : 'squish');
  hubGore(how, headWorld.clone());
  sound.scream();
  pulseBoth(1, 500);
  deathFx.material.color.setHex(how === 'burn' ? 0xff4a00 : 0x8a0000);
  deathFade = 1;
  hud.announce(how === 'burn' ? ['YOU BURNED UP!', 'You walked into the furnace', 'Back in 3 seconds'] : ['SQUISHED!', 'The press got you', 'Back in 3 seconds'], 3, '#ff4030');
  if (mpOn()) net.send({ t: 'hf', k: 'die', how, p: _arr(headWorld) });
}
function updateHazards(dt, t, headWorld) {
  if (!hazards) return;
  const hands = [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null));
  const how = hazards.update(dt, t, headWorld, hands, !hubDeath && !vents?.active);
  if (how) hubDie(how, headWorld);
  if (hubDeath) {
    hubDeath.t -= dt;
    loco.rig.copy(hubDeath.rig); loco.velocity.set(0, 0, 0);
    rig.position.copy(loco.rig);
    if (hubDeath.t <= 0) {
      hubDeath = null;
      loco.setSpawn(hub.spawn.clone().setY(SPAWN_DROP));
      rig.position.copy(loco.rig);
      hud.announce(['BACK AGAIN', 'Try not to do that'], 2);
    }
  }
}
// The vents minigame: crawl in through a tiny grate in the hall.
function ventJump(p) {
  loco.setSpawn(new THREE.Vector3(p.x, SPAWN_DROP, p.z));
  rig.position.copy(loco.rig);
}
function ventsBackToHall() {
  ventJump(vents.hallSpot(vents.from));
  loco.spawn.copy(hub.spawn).setY(SPAWN_DROP); // falling off things puts you back at the normal spawn
}
function updateVents(dt, t, headWorld) {
  if (!vents) return;
  const ev = vents.update(dt, headWorld, [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null)), t);
  if (!ev) return;
  if (ev.type === 'enter') {
    vents.enter(ev.i);
    ventJump(vents.startSpot());
    sound.chime(); pulseBoth(0.4, 150);
    const b = vents.best();
    hud.announce(['THE VENTS', `Find the ${ORBS_NEEDED} glowing orbs, then get out the EXIT vent`, b ? `Best time: ${ventTime(b)}` : 'Blue grate behind you: way back out'], 5, '#60e0ff');
  } else if (ev.type === 'orb') {
    sound.chime(); pulseBoth(0.5, 120);
    hud.announce([`ORB ${ev.n}/${ORBS_NEEDED}`, ev.n >= ORBS_NEEDED ? 'The EXIT vent is open! (green light)' : 'Keep looking'], 2.5, '#60e0ff');
  } else if (ev.type === 'out') {
    ventsBackToHall();
    hud.announce(['OUT OF THE VENTS', 'Come back any time'], 2.5);
  } else if (ev.type === 'escaped') {
    ventsBackToHall();
    sound.chime(); pulseBoth(0.6, 300);
    hud.announce(['YOU ESCAPED THE VENTS!', `Time ${ventTime(ev.time)}`, ev.newBest ? 'NEW BEST TIME!' : `Best: ${ventTime(ev.best)}`], 5, '#60ff80');
    earnCoins(VENT_COINS, 'vents');
    challenge('vents');
  }
}
function updateShop(dt, t, headWorld) {
  if (!shop) return;
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  const ev = shop.update(dt, { head: headWorld, hands: [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null)), yaw, color: myColor, size: SIZE.survivor, creator: isDev && devPowers.state.cone }, t);
  if (!ev) return;
  const it = ev.item;
  if (ev.type === 'try') {
    pulse(ev.hand, 0.3, 60);
    hud.toast(isOwned(it.id) ? `${it.name}: yours (button to wear it)` : `TRYING ON: ${it.name}  ·  ${priceOf(it.id)} coins`, 2.5, '#e0d0ff');
    return;
  }
  if (isOwned(it.id)) {
    const on = toggleWear(it.id);
    sound.chime(); pulse(ev.hand, 0.6, 100);
    hud.toast(on ? `WEARING: ${it.name}` : `TOOK OFF: ${it.name}`, 2, on ? '#60ff80' : '#c0c0c0');
  } else {
    const r = buy(it.id);
    if (r === 'bought') { challenge('buy'); sound.chime(); sound.gong?.(0.3); pulse(ev.hand, 1, 200); hud.announce(['BOUGHT!', it.name, `${coins()} coins left`], 3, '#ffd040'); }
    else { sound.beep(140, 0.3, 0.2, 'sawtooth'); pulse(ev.hand, 0.3, 300); hud.toast(`NOT ENOUGH COINS: need ${priceOf(it.id) - coins()} more`, 2.5, '#ff6050'); }
  }
  shop.refresh();
}
function refreshMonsterRooms() { for (const { room } of monsterRooms) room.refresh(escapes(), mySkin().id); }
refreshMonsterRooms();
const hazards = false && hub && !TEST_ROOM ? buildHazards(LEFT.g, LEFT.O, hub.colliders, { sound, send: (m) => { if (mpOn()) net.send(m); } }) : null;
const vents = false && hub && !TEST_ROOM ? buildVents(hub.group, HUB_ORIGIN, hub.colliders) : null;
const hubFun = hub ? buildHubFun(FUN_AT.g, FUN_AT.O, hub.colliders, { sound, pulse: (i, s, ms) => pulse(i, s, ms), scene, send: (m) => { if (mpOn()) net.send(m); } }) : null;
// The play warehouse (head hoops, target range, obstacle race), through the
// door in the hall's right wall.
const play = hub && !TEST_ROOM ? buildPlayground(WING.g, WING.O, hub.colliders, {
  open: true, scene, sound, pulse: (i, s, ms) => pulse(i, s, ms),
  makeHead: (i) => { const s = makeSurvivor([0, 3, 5, 7][i] % MONKEY_COLORS.length, 1); s.root.updateMatrixWorld(true); return s.detach('head', scene); },
  earn: (n, why) => earnCoins(n, why),
  announce: (lines, secs, color) => hud.announce(lines, secs, color),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP + 0.15, p.z)); loco.spawn.copy(hub.spawn).setY(SPAWN_DROP); rig.position.copy(loco.rig); },
  onBest: (game, score) => { if (boardOnline()) submitScore(game, myName, score).then(() => refreshBoard()).catch(() => {}); else play?.drawBoard(); },
}) : null;
// The monkey cannon (a hall behind the play warehouse).
const cannon = hub && !TEST_ROOM ? buildCannon(WING.g, WING.O, hub.colliders, {
  open: true, scene, sound, pulse: (i, s, ms) => pulse(i, s, ms),
  earn: (n, why) => earnCoins(n, why),
  announce: (lines, secs, color) => hud.announce(lines, secs, color),
  onBest: (game, score) => { if (boardOnline()) submitScore(game, myName, score).then(() => refreshBoard()).catch(() => {}); else play?.drawBoard(); },
}) : null;
// The free cannon in the main hall (turns all the way round; build 58).
const freeCannon = hub && !TEST_ROOM ? buildHubCannon(CANNON_AT.g, CANNON_AT.O, hub.colliders, {
  sound, pulse: (i, s, ms) => pulse(i, s, ms), announce: (lines, secs, color) => hud.announce(lines, secs, color),
}) : null;
// Build 162: THE GAUNTLET, the obstacle course through the lobby's back door.
const gauntlet = hub && !TEST_ROOM ? buildGauntlet(hub.group, HUB_ORIGIN, hub.colliders, {
  sound, pulse: (i, s, ms) => pulse(i, s, ms), earn: (n, why) => earnCoins(n, why), toast: (m) => hud.toast(m),
  announce: (lines, secs, color) => hud.announce(lines, secs, color),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP + 0.15, p.z)); loco.spawn.copy(hub.spawn).setY(SPAWN_DROP); loco.velocity.set(0, 0, 0); rig.position.copy(loco.rig); },
}) : null;
// Build 163: a cello you can play, in the lobby (front left, by the lounge).
const cello = hub && !TEST_ROOM ? buildCello(hub.group, HUB_ORIGIN, { sound, pulse: (i, s, ms) => pulse(i, s, ms), at: { x: -12, z: 26.5 }, ry: 0 }) : null;
// Party mode (a developer power): disco in the hall for everyone in the hub.
const party = hub && !TEST_ROOM ? buildParty(hub.group, HUB_ORIGIN, { scene, sound }) : null;
// The online high-score board (once Firebase is set up in scores.js).
let boardAt = -1e9;
function refreshBoard() {
  if (!play || !boardOnline()) return;
  boardAt = performance.now();
  Promise.all(Object.keys(SCORE_GAMES).map((g) => topScores(g).catch(() => []))).then((lists) => {
    const tops = {}; Object.keys(SCORE_GAMES).forEach((g, i) => { tops[g] = lists[i]; });
    play.drawBoard(tops);
  });
}
// Developer powers (wrist menu: fly, a monster in the hub). Only for the maker.
const devPowers = buildDevPowers({
  scene, sound, O: HUB_ORIGIN,
  makeMonster: () => makeMonsterModel('pale', 1),
  send: (m) => { if (mpOn()) net.send(m); },
});
let devCatchCool = 0;
const _devFly = new THREE.Vector3();
const lobbyFun = lobby ? buildLobbyFun(lobby.group, LOBBY_ORIGIN, lobby.colliders, { sound, pulse: (i, s, ms) => pulse(i, s, ms), scene, send: (m) => { if (mpOn()) net.send(m); } }) : null;
const scrolls = TEST_ROOM ? null : new Scrolls(scene, allColliders());
// Solo play: you are the only real player, so there is 1 survivor (you or the AI).
const round = TEST_ROOM ? null : new Round(1);
const vote = TEST_ROOM ? null : new VoteCycle();
let gameState = 'idle'; // idle (not in VR) | hub | lobby | round
let myVote = -1;
let roundSetup = null;
// INFECTION mode: a monster's touch turns a survivor into another monster.
// Humans still alive when the round ends get a big coin prize.
let infection = false;
const INFECT_COINS = 40;
const INFECT_FREEZE = 2.5; // seconds you're stuck while you turn
// HIDE & SEEK theme: survivors turn into props among real decoy props.
let hideMode = false;
let decoys = null;
let disguise = -1;           // index into PROPS, -1 = yourself
// Build 99, MIMIC mode: the monster can copy any player (or turn into a prop).
let mimic = false, mimicOf = null, mimicIdx = -1, mimicCool = 0;
const mimicLatch = { on: false, off: false };
const MIMIC_TOUCH = 0.45, MIMIC_STUN = 2.5, MIMIC_COOLDOWN = 8;
// Build 127: the Mimic starts hidden among the survivors, looking like itself, and
// TRANSFORMS (B/Y) into the monster: MIMIC_TF seconds of shaking and growing.
const MIMIC_TF = 1.4;
const TF_GLOW_GEO = new THREE.SphereGeometry(1, 16, 12);
let mimicTf = 0;
let disguiseCool = 0;
let myProp = null;            // your own prop (you see it at your feet)
const disguiseLatch = { on: false, off: false };
let mySpeed = 0;             // how fast you're moving (smoothed, m/s)
const lastRigPos = new THREE.Vector3();
let role = 'survivor';       // your role this round: 'survivor' | 'monster'
let monsters = [];           // AI monsters: { ai, model, skitter }
let bot = null;              // AI survivor: { ai, model }
let releaseIn = 0;           // seconds until the monster is let loose
let hotelHold = null;
let frozenAt = null;         // player held in place (monster waiting to be released)

// ---- Multiplayer (up to 10 players, see net.js) ----------------------------------
const net = new Net();
// Voice chat with the players near you (needs the mic; left thumbstick click mutes).
const voice = new Voice({ net, mic, listener: sound.listener, scene });
// Build 82, in every mode where you run from something: a walkie-talkie on
// your hip, SANITY (drains when you're alone; hallucinations when it's low),
// and haunted mirrors on the walls. See radio.js, sanity.js, mirrors.js.
const radio = new Radio({ scene, sound, store: { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) } });
let sanity = 100, sanityKey = '', radioNoiseList = [], mirrorsFor = null;
const hallu = new Hallucinations({ scene, camera, sound, pulse: (s, ms) => pulseBoth(s, ms), radioFake: () => radioFakeCall() });
const mirrors = new Mirrors({ scene, makeSelf: () => makeSurvivor(myCode(), SIZE.survivor), dressSelf: (m) => { try { dressModel(m, wearing()); } catch { /* not dressed */ } } });
// The other players, as we last heard from them (id -> remote). Each is shaped
// like the AI survivor (model / held / stun / ai.pos) so the monster can grab
// them the same way.
const remotes = new Map();
function getRemote(id) {
  let r = remotes.get(id);
  if (!r) {
    r = {
      id, state: 'idle', look: 'survivor', yaw: 0, seen: false, dead: false, out: false, held: false, heldBy: null, stun: 0,
      head: new THREE.Vector3(), shownHead: new THREE.Vector3(),
      hands: [null, null], handV: [new THREE.Vector3(), new THREE.Vector3()], shownHands: [new THREE.Vector3(), new THREE.Vector3()],
      heldAt: null, heldAtV: new THREE.Vector3(), heldVictim: null, speed: 0, lastPoseAt: 0,
      model: null, modelLook: '', ai: { pos: new THREE.Vector3() }, color: 0, name: '', tag: null, tagKey: '',
    };
    remotes.set(id, r);
  }
  return r;
}
const remoteName = (id) => (remotes.get(id)?.name || 'A PLAYER');
let beingHeldBy = null;      // id of the monster player carrying you
let roundPlayers = null;     // multiplayer round: id -> 'monster' | 'survivor' (you included)
let myDead = false;          // you died this round (now watching)
let myOut = false;           // you escaped this round
let guestVote = null;        // vote state from the host: { phase, counts, timeLeft, done }
let poseTimer = 0, voteSync = 0;
const mpOn = () => net.connected;

function dropRemoteModel(r) {
  if (r.model && !grab.carried.some((c) => c.obj === r.model.root)) r.model.removeFrom(scene);
  r.model = null;
}
function removeRemote(id) {
  const r = remotes.get(id);
  if (!r) return;
  if (r.knifeModel) scene.remove(r.knifeModel);
  if (grab.prey === r) { grab.hold = grab.pull = -1; grab.prey = null; }
  if (beingHeldBy === id) beingHeldBy = null;
  dropRemoteModel(r);
  if (r.tag) scene.remove(r.tag);
  if (r.lamp) scene.remove(r.lamp);
  if (r.gunModel) scene.remove(r.gunModel);
  remotes.delete(id);
}

// You're always in a room: your own private one (opened when the game loads),
// or a friend's after JOIN. Problems: go back to / reopen your own room.
let homeTimer = null;
function backToMyRoom() {
  typedCode = '';
  if (!net.isHost || net.status === 'error' || net.status === 'off') net.host();
}
net.on('status', ({ status, message }) => {
  if (status === 'error') {
    clearTimeout(homeTimer);
    homeTimer = setTimeout(() => { if (net.status === 'error') net.host(); }, net.isHost ? 10000 : 4000);
  }
  const el = document.getElementById('mpStatus');
  if (!el) return;
  el.textContent = status === 'waiting' ? net.code
    : status === 'connected' && net.isHost ? `${net.code}  ·  ${message}`
    : status === 'connected' ? `In room ${net.code}  ·  ${message}`
    : message || status;
  el.className = status === 'waiting' || (status === 'connected' && net.isHost) ? 'big' : '';
  const back = document.getElementById('myRoomBtn');
  if (back) back.style.display = net.isHost ? 'none' : '';
});
net.on('open', () => {
  if (net.isHost) return; // the host hears about each player in 'join'
  hud.announce(['CONNECTED', `${net.count} of ${MAX_PLAYERS} players in the room`, 'Vote on the lobby posters together'], 4, '#60ff80');
  sound.chime();
});
net.on('join', () => {
  hud.announce(['A PLAYER JOINED', `${net.count} of ${MAX_PLAYERS} players`], 3, '#60ff80');
  sound.chime();
});
net.on('leave', ({ f }) => {
  const name = remoteName(f);
  const r = remotes.get(f);
  removeRemote(f);
  survival?.playerLeft(f);
  forest?.playerLeft(f);
  hotel?.playerLeft(f);
  arms.playerLeft(f);
  hud.announce([`${name} LEFT`, `${net.count} of ${MAX_PLAYERS} players`], 3, '#ff5040');
  playerLeftRound(f, r);
});
// You lost the connection (or left): everyone else is gone.
net.on('close', () => {
  const inMpRound = gameState === 'round' && roundPlayers;
  for (const id of [...remotes.keys()]) removeRemote(id);
  beingHeldBy = null;
  if (!net.isHost) hud.announce(['LEFT THE ROOM', 'Back to your own room'], 4, '#ff5040');
  if (inMpRound) goLobby();
});
net.on('pose', (m) => {
  const now = performance.now();
  const r = getRemote(m.f);
  const prev = r.head.clone();
  r.ko = !!m.ko; r.hb = Number.isFinite(m.hb) ? m.hb : 100;
  r.state = m.s; r.look = m.k; r.yaw = m.y; r.color = colorIndex(m.c || 0); r.feat = Math.max(0, Math.min(35, m.lk | 0)); r.name = String(m.n || '').slice(0, 10); r.dev = !!m.dv; r.lvl = Math.max(1, Math.min(30, m.lv | 0 || 1)); r.hl = !!m.hl;
  if (m.s === 'round' || m.s === 'survival' || m.s === 'forest' || m.s === 'hotel') { r.dead = !!m.d; r.out = !!m.o; }
  else { r.dead = false; r.out = false; }   // (build 160: someone who died in a round stayed hidden in the lobby afterwards)
  r.ghost = !!m.g && (m.s === 'round' || m.s === 'hotel');
  r.hprop = m.s === 'hotel' && Number.isInteger(m.hz) ? m.hz : -1;
  r.gun = (m.s === 'hotel' || m.s === 'pb') && !!m.gn;
  r.pbTeam = m.s === 'pb' ? pb?.st.ro[m.f]?.tm || '' : '';
  r.disguise = m.s === 'round' && Number.isInteger(m.dz) && !(r.revealUntil > now) ? m.dz : -1;
  r.mimicOf = m.s === 'round' && m.k === 'monster' && typeof m.mo === 'string' && !(r.revealUntil > now) ? m.mo : null;
  r.sp = m.sp; r.rid = m.rid; r.voice = +m.vo || 0;
  r.radioCh = Math.max(0, Math.min(4, Math.floor(+m.rc || 0))); r.radioTx = !!m.rt && r.radioCh > 0;
  r.skin = skinById(m.ms).id;
  r.ac = wearFromList(m.ac);
  r.tiny = !!m.tn;
  r.ac.creator = r.dev && !!m.cr;   // the CREATOR cone: developer only
  r.fist = Array.isArray(m.fi) ? m.fi.map((v) => Math.max(0, Math.min(1, +v || 0))) : null;
  const iv = !!m.iv && m.k === 'monster';
  if (iv !== !!r.iv && m.s === 'round' && gameState === 'round') sound.shadowFade(iv);
  r.iv = iv;
  r.arms = Array.isArray(m.ar) ? m.ar.map((c) => (c >= 0 ? colorIndex(c) : -1)) : null;
  r.head.fromArray(m.h);
  r.hands = m.a.map((a, i) => (a ? r.handV[i].fromArray(a) : null));
  r.heldAt = m.hp ? r.heldAtV.fromArray(m.hp) : null;
  r.heldVictim = m.hv || null;
  const gap = Math.max(0.02, (now - r.lastPoseAt) / 1000);
  r.speed += (Math.min(4, Math.hypot(r.head.x - prev.x, r.head.z - prev.z) / gap) - r.speed) * 0.3;
  r.lastPoseAt = now;
  if (!r.seen) { r.shownHead.copy(r.head); r.hands.forEach((h, i) => h && r.shownHands[i].copy(h)); }
  r.seen = true;
});
// Voting: the host runs the vote; guests send pokes and show what the host sends.
// Developer monster and party (anywhere since build 58): only for players in the same place.
net.on('dm', (m) => { if (m.off || remotes.get(m.f)?.state === gameState) devPowers.onMessage(m, performance.now() / 1000, gameState); });
net.on('party', (m) => { if (!m.on || remotes.get(m.f)?.state === gameState) party?.onMessage(m, performance.now() / 1000, gameState); });
// The ceiling right above a point (for the party's mirror ball); 8.6 m if open sky.
function ceilingAbove(p) {
  let top = Infinity;
  for (const c of loco.boxes) if (p.x >= c.min.x && p.x <= c.max.x && p.z >= c.min.z && p.z <= c.max.z && c.min.y > p.y) top = Math.min(top, c.min.y);
  return top === Infinity ? 8.6 : top;
}
net.on('hf', (m) => {
  if (gameState !== 'hub' || remotes.get(m.f)?.state !== 'hub') return;
  if (m.k === 'press') hazards?.press(false);

  else if (m.k === 'die' && Array.isArray(m.p)) hubGore(m.how === 'burn' ? 'burn' : 'crush', new THREE.Vector3().fromArray(m.p));
  else hubFun?.onMessage(m);
});
net.on('mn', (m) => { if (gameState === 'mine' && mine && remotes.get(m.f)?.state === 'mine') mine.onNet(m); });   // build 95: someone broke an ore vein
net.on('lf', (m) => { if (gameState === 'lobby' && lobbyFun && remotes.get(m.f)?.state === 'lobby') lobbyFun.onMessage(m); });
net.on('vote', (m) => { if (net.isHost) vote.vote(m.f, m.i); });
net.on('vstate', (m) => {
  let phase = PHASES[m.pi];
  if (m.pi === 0 && Array.isArray(m.o)) { vote.setMapChoices(m.o); phase = vote.mapPhase; }   // build 124: the host's 3 random maps
  guestVote = { phase, counts: m.c, timeLeft: m.tl, done: m.done, waiting: !!m.w };
});
net.on('vev', (m) => {
  if (m.type === 'phase') { myVote = -1; sound.beep(440, 0.15, 0.1); }
  if (m.type === 'result') { lobby.showResult(m.result); sound.chime(); }
});
net.on('start', (m) => {
  if (gameState !== 'lobby') return; // only players waiting in the lobby play
  if (m.solo) startRound(m.setup, null, true);
  else startRound(m.setup, { roles: m.roles, spots: m.spots });
});
// Round events from other players (only from players in this round).
const inMyRound = (m) => gameState === 'round' && roundPlayers?.has(m.f);
// The Hollow (level 4) screamed: survivors close by freeze for a moment.
const SCREAM_RANGE = 8, SCREAM_STUN = 2, SCREAM_COOLDOWN = 30;
let stunT = 0, screamCooldown = 0, screamLatch = false;
net.on('scream', (m) => {
  if (!inMyRound(m)) return;
  remotes.get(m.f)?.model?.scream?.();
  sound.scream();
  if (role !== 'survivor' || myDead || myOut) return;
  const head = loco.rig.clone().add(headLocal);
  if (head.distanceTo(_V(...m.p)) < SCREAM_RANGE) frozenByScream();
});
function frozenByScream(time = SCREAM_STUN, lines = ['THE SCREAM FROZE YOU', "You can't move!"]) {
  stunT = Math.max(stunT, time);
  frozenAt = loco.rig.clone();
  loco.velocity.set(0, 0, 0);
  pulseBoth(1, 600);
  hud.announce(lines, time, '#ff3030');
}
function doScream(headWorld) {
  screamCooldown = SCREAM_COOLDOWN;
  sound.scream();
  pulseBoth(1, 400);
  if (mpOn() && roundPlayers) net.send({ t: 'scream', p: _arr(headWorld) });
  if (bot && bot.ai.pos.distanceTo(headWorld) < SCREAM_RANGE + 1) bot.stun = Math.max(bot.stun, SCREAM_STUN);
}
// The Shade (level 5): shadow walk, invisible for a while.
const SHADOW_TIME = 6, SHADOW_COOLDOWN = 30;
let shadowT = 0;
const shadowFrom = new THREE.Vector3(); // where it vanished (the bot loses track)
function doShadowWalk(headWorld) {
  screamCooldown = SHADOW_COOLDOWN;
  shadowT = SHADOW_TIME;
  shadowFrom.copy(headWorld);
  sound.shadowFade(true);
  pulseBoth(0.6, 300);
  hud.announce(['SHADOW WALK', "You're invisible!"], 2, '#b080ff');
}
// The Screecher (level 6): a screech that blurs every survivor's vision.
const SCREECH_BLUR = 6, SCREECH_COOLDOWN = 30;
net.on('screech', (m) => {
  if (!inMyRound(m)) return;
  remotes.get(m.f)?.model?.scream?.();
  sound.highScreech();
  if (role !== 'survivor' || myDead || myOut) return;
  startBlur();
});
function doScreech() {
  screamCooldown = SCREECH_COOLDOWN;
  sound.highScreech();
  pulseBoth(1, 500);
  if (mpOn() && roundPlayers) net.send({ t: 'screech' });
  if (bot) bot.stun = Math.max(bot.stun, 1.5);
}
// The Lurker (level 7): teleport to a random spot in the maze (never right
// on top of a survivor, and always well away from where it was).
const TELEPORT_COOLDOWN = 30;
function teleportSpot(from) {
  const people = [];
  for (const r of remotes.values()) if (r.model && r.look !== 'monster' && !r.dead && !r.out) people.push(r.shownHead);
  if (bot && !bot.held) people.push(bot.ai.pos);
  const c = new THREE.Vector3();
  let best = null, bestD = -1;
  for (let tries = 0; tries < 300; tries++) {
    const l = Math.floor(Math.random() * grid.levels.length);
    const x = Math.floor(Math.random() * grid.w), y = Math.floor(Math.random() * grid.h);
    if (!grid.walkable(x, y, l) || grid.stairOf(x, y, l)) continue;
    grid.center(x, y, l, c);
    if (world.gate?.isPast?.(_V(c.x, c.y + 1.5, c.z))) continue;
    const far = Math.hypot(c.x - from.x, c.z - from.z) + Math.abs(c.y - from.y) * 3;
    const nearest = Math.min(99, ...people.map((p) => Math.hypot(p.x - c.x, p.z - c.z) + Math.abs(p.y - c.y) * 3));
    if (far > 10 && nearest > 5) return c;
    if (far > 10 && nearest > bestD) { bestD = nearest; best = c.clone(); }
  }
  return best;
}
function doTeleport(headWorld) {
  const to = teleportSpot(headWorld);
  if (!to) return;
  screamCooldown = TELEPORT_COOLDOWN;
  const from = headWorld.clone();
  loco.rig.set(to.x - headLocal.x, to.y + SPAWN_DROP, to.z - headLocal.z);
  loco.velocity.set(0, 0, 0);
  loco.history.length = 0;
  for (const h of loco.hands) { h.contact = false; h.tracked = false; }
  sound.shadowFade(false);
  pulseBoth(1, 300);
  deathFx.material.color.setHex(0x000000); deathFade = 0.6;
  hud.announce(['TELEPORTED!'], 1.5, '#c0a0ff');
  if (mpOn() && roundPlayers) net.send({ t: 'tp', a: _arr(from), b: _arr(to) });
}
net.on('tp', (m) => {
  if (!inMyRound(m)) return;
  const head = loco.rig.clone().add(headLocal);
  if (head.distanceTo(_V(...m.a)) < 12) sound.shadowFade(true);
  if (head.distanceTo(_V(...m.b)) < 12) setTimeout(() => sound.shadowFade(false), 150);
  const r = remotes.get(m.f);
  if (r) r.snap = true;
});
// The Weaver (level 8): spits a web at the survivor in front of it (no
// aiming: the nearest survivor it can see, roughly ahead) and sticks them to
// the spot for a few seconds.
const WEB_TIME = 5, WEB_COOLDOWN = 30, WEB_RANGE = 14, WEB_CONE = Math.cos(THREE.MathUtils.degToRad(40));
const webMat = new THREE.MeshBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.8, depthWrite: false });
const webFx = [];
function canSee(a, b) {
  const n = Math.ceil(a.distanceTo(b) / 0.3), p = new THREE.Vector3();
  for (let k = 1; k < n; k++) {
    p.lerpVectors(a, b, k / n);
    const c = grid.cellOf(p.clone().setY(p.y - 1.4));
    if (!grid.walkable(...c)) return false;
  }
  return true;
}
function webTarget(headWorld, range = WEB_RANGE, cone = WEB_CONE) {
  const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  const cands = [];
  for (const r of remotes.values()) if (r.model && r.look !== 'monster' && !r.dead && !r.out && roundPlayers?.has(r.id)) cands.push({ id: r.id, p: r.shownHead });
  if (bot && !bot.held) cands.push({ id: 'bot', p: bot.model.worldPoint('head') });
  let best = null, bestD = range;
  for (const c of cands) {
    const d = _webTmp.subVectors(c.p, headWorld).setY(0);
    const dist = d.length();
    if (dist > bestD || dist < 0.01 || d.normalize().dot(fwd) < cone || !canSee(headWorld, c.p)) continue;
    best = c; bestD = dist;
  }
  return best;
}
const _webTmp = new THREE.Vector3();
// Where a webbed player is now (null: it's me, so cover my eyes instead).
function webbedPos(id) {
  if (id === net.id) return null;
  if (id === 'bot') return bot ? bot.model.worldPoint('head') : null;
  return remotes.get(id)?.shownHead || null;
}
function showWeb(from, id) {
  const group = new THREE.Group();
  const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5).translate(0, 0.5, 0), webMat);
  group.add(strand);
  const cocoon = new THREE.Group();
  for (let k = 0; k < 7; k++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38 + Math.sin(k) * 0.06, 0.012, 4, 20), webMat);
    ring.position.y = -0.2 - k * 0.22; ring.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 0);
    cocoon.add(ring);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.6, 3), webMat);
    st.position.set(Math.cos(a) * 0.36, -0.9, Math.sin(a) * 0.36); st.rotation.z = (Math.random() - 0.5) * 0.3;
    cocoon.add(st);
  }
  group.add(cocoon);
  scene.add(group);
  webFx.push({ group, strand, cocoon, from: from.clone(), id, t: 0 });
  sound.whoosh();
}
const webEyes = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ map: (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(240,240,240,0.85)'; g.lineWidth = 2;
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 200, 128 + Math.sin(a) * 200); g.stroke(); }
  for (let r = 14; r < 190; r += 16 + r * 0.12) { g.beginPath(); for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI * 2; g[k ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2);
  return tex;
})(), side: THREE.BackSide, transparent: true, opacity: 0.7, depthTest: false, depthWrite: false, fog: false }));
webEyes.renderOrder = 18; webEyes.visible = false;
camera.add(webEyes);
const _webA = new THREE.Vector3();
function updateWebs(dt) {
  for (let i = webFx.length - 1; i >= 0; i--) {
    const w = webFx[i];
    w.t += dt;
    const at = webbedPos(w.id);
    const strandOn = w.t < 0.8 && at;
    w.strand.visible = !!strandOn;
    if (strandOn) {
      const tip = _webA.lerpVectors(w.from, at, Math.min(1, w.t / 0.15));
      w.strand.position.copy(w.from);
      const d = tip.clone().sub(w.from), len = d.length() || 0.01;
      w.strand.scale.set(1, len, 1);
      w.strand.quaternion.setFromUnitVectors(_up, d.divideScalar(len));
    }
    w.cocoon.visible = !!at && w.t > 0.15;
    if (at) w.cocoon.position.copy(at).y += 0.15;
    if (w.t > WEB_TIME) { scene.remove(w.group); webFx.splice(i, 1); }
  }
  const mine = webFx.some((w) => w.id === net.id && w.t > 0.15);
  webEyes.visible = mine && role === 'survivor';
}
const _up = new THREE.Vector3(0, 1, 0);
function clearWebs() { for (const w of webFx) scene.remove(w.group); webFx.length = 0; webEyes.visible = false; clearFlat(); }
// The Watcher (level 3, build 120): it smashes the survivor right in front of
// it with its broken guitar and squashes them flat like a pancake for a while.
const SMASH_TIME = 4, SMASH_COOLDOWN = 20, SMASH_RANGE = 2.6, SMASH_CONE = Math.cos(THREE.MathUtils.degToRad(55));
const flatFx = new Map();   // player id ('bot' for the AI) -> seconds since smashed
let myFlatK = 0;            // how flat I am right now (0..1)
function flatRoot(id) { return id === 'bot' ? bot?.model?.root : id === net.id ? null : remotes.get(id)?.model?.root; }
function flatten(id) { flatFx.set(id, 0); sound.bang(); sound.clatter(); }
function updateFlat(dt) {
  myFlatK = 0;
  for (const [id, t0] of flatFx) {
    const t = t0 + dt, root = flatRoot(id);
    const k = t > SMASH_TIME ? 0 : Math.min(1, t / 0.08, (SMASH_TIME - t) / 0.4);
    if (root) root.scale.set(1 + 0.7 * k, 1 - 0.88 * k, 1 + 0.7 * k);
    if (id === net.id) myFlatK = k;
    if (t > SMASH_TIME) flatFx.delete(id); else flatFx.set(id, t);
  }
}
function clearFlat() { for (const id of flatFx.keys()) flatRoot(id)?.scale.set(1, 1, 1); flatFx.clear(); myFlatK = 0; }
function doSmash(headWorld) {
  const tg = webTarget(headWorld, SMASH_RANGE, SMASH_CONE);
  screamCooldown = tg ? SMASH_COOLDOWN : 2;
  pulseBoth(1, 350);
  sound.whoosh();
  if (mpOn() && roundPlayers) net.send({ t: 'smash', v: tg ? tg.id : '', p: _arr(headWorld) });
  if (!tg) { hud.announce(['MISSED!', 'Get right up close and face them'], 1.5, '#ff6050'); return; }
  flatten(tg.id);
  if (tg.id === 'bot') bot.stun = Math.max(bot.stun, SMASH_TIME);
  hud.announce(['SMASHED FLAT!', tg.id === 'bot' ? 'Pancaked the survivor' : `Pancaked ${remoteName(tg.id)}`], 2, '#ff6050');
}
net.on('smash', (m) => {
  if (!inMyRound(m)) return;
  remotes.get(m.f)?.model?.smash?.();
  if (!m.v) { sound.whoosh(); return; }
  flatten(m.v);
  if (m.v === net.id && role === 'survivor' && !myDead && !myOut) frozenByScream(SMASH_TIME, ['SMASHED FLAT!', 'You got pancaked by a guitar!']);
});
function doWeb(headWorld) {
  const tg = webTarget(headWorld);
  if (!tg) { hud.announce(['NO ONE IN FRONT', 'Face a survivor you can see'], 1.5, '#ff6050'); screamCooldown = 1; return; }
  screamCooldown = WEB_COOLDOWN;
  pulseBoth(1, 300);
  showWeb(headWorld, tg.id);
  if (tg.id === 'bot') bot.stun = Math.max(bot.stun, WEB_TIME);
  else if (mpOn()) net.send({ t: 'web', v: tg.id, p: _arr(headWorld) });
  hud.announce(['WEBBED!', tg.id === 'bot' ? 'Got the survivor' : remoteName(tg.id)], 2, '#ff6050');
}
net.on('web', (m) => {
  if (!inMyRound(m)) return;
  showWeb(_V(...m.p), m.v);
  if (m.v === net.id && role === 'survivor' && !myDead && !myOut) frozenByScream(WEB_TIME, ['WEBBED!', "You're stuck to the spot!"]);
});
for (const type of ['la', 'arm', 'barm']) {
  net.on(type, (m) => {
    if (!inMyRound(m)) return;
    const res = arms.onMessage(m, net.id, (id, k) => remotes.get(id)?.model?.shoulderWorld?.(k));
    if (res === 'got') { pulseBoth(0.8, 200); hud.announce([`${remoteName(m.f)} GAVE YOU AN ARM`], 3, '#60ff80'); }
  });
}
net.on('scroll', (m) => {
  if (!inMyRound(m)) return;
  const it = scrolls.items[m.i];
  if (it && it.state !== 'gone') scrolls.take(it);
  handleEvents(round.collectScroll());
});
net.on('escaped', (m) => {
  if (!inMyRound(m)) return;
  const r = getRemote(m.f);
  if (r.out) return;
  r.out = true;
  const ev = round.escaped();
  if (ev.length && !ev.some((e) => e.type === 'won')) hud.announce([`${remoteName(m.f)} ESCAPED`, `${round.alive} still inside`], 3, '#60ff80');
  handleEvents(ev);
});
net.on('grabbed', (m) => {
  if (!inMyRound(m)) return;
  if (m.v === net.id) {
    if (role !== 'survivor' || myDead || myOut) return;
    beingHeldBy = m.f;
    scareSkin = monsterLookFor(remotes.get(m.f)?.skin);
    jumpScare();
  } else getRemote(m.v).heldBy = m.f;
});
net.on('dropped', (m) => {
  if (m.v === net.id) { if (beingHeldBy === m.f) { beingHeldBy = null; loco.velocity.set(0, 0, 0); } }
  else if (remotes.has(m.v)) getRemote(m.v).heldBy = null;
});
net.on('punch', (m) => { if (m.v === net.id && inMyRound(m)) takePunch(m); });
net.on('killed', (m) => {
  if (!inMyRound(m)) return;
  if (m.v === net.id) {
    if (role !== 'survivor') return;
    beingHeldBy = null;
    scareSkin = monsterLookFor(remotes.get(m.f)?.skin);
    killSurvivor(m.how);
    return;
  }
  const r = getRemote(m.v);
  if (r.dead) return;
  // You're watching: the body is torn apart where it is and falls.
  if (r.model && (m.how === 'head' || m.how === 'half') && !r.model.torn.head && !r.model.torn.lower) {
    const piece = tearApart(r.model, m.how === 'head' ? 'head' : 'lower');
    gore.drop(piece, _V((Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2), m.how === 'head' ? 0.15 : 0.02);
    gore.drop(r.model.root, _V(0, 0.5, 0), 0.02);
    arms.addBody(m.v, r.model);
    r.model = null; // now belongs to the gore (cleared after the round)
  }
  if (r.model && m.how === 'impale') { dropDamage(r); arms.addBody(m.v, r.model); impaledRemote(r); r.model = null; }
  if (r.model && m.how === 'beaten') { dropDamage(r); arms.addBody(m.v, r.model); gore.drop(r.model.root, _V(0, 0.4, 0), 0.02); r.model = null; }
  r.dead = true; r.heldBy = null;
  const ev = round.killed();
  if (ev.length === 1) hud.announce([`${remoteName(m.v)} WAS KILLED`, `${round.alive} survivor${round.alive === 1 ? '' : 's'} left`], 3, '#ff5040');
  handleEvents(ev);
});

// A player left in the middle of a round.
function playerLeftRound(id, r) {
  if (gameState !== 'round' || !roundPlayers?.has(id)) return;
  const was = roundPlayers.get(id);
  roundPlayers.delete(id);
  const left = [...roundPlayers.values()];
  if (!left.includes('monster')) {
    hud.announce(['THE MONSTER LEFT', 'Back to the lobby'], 4, '#ff5040');
    goLobby();
    return;
  }
  if (!left.includes('survivor')) {
    hud.announce(['EVERYONE ELSE LEFT', 'Back to the lobby'], 4, '#ff5040');
    goLobby();
    return;
  }
  if (was === 'survivor' && !(r?.dead || r?.out)) handleEvents(round.left());
}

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
  if (k === 'JOIN') {
    termPage = 'code';
    if (typedCode.length === 4) net.join(typedCode);
    else note('Type all 4 letters first');
    return;
  }
  if (k === 'MY ROOM') { termPage = 'code'; backToMyRoom(); return; }
  if (termPage === 'name') {
    if (k === 'DEL') myName = myName.slice(0, -1);
    else if (myName.length < 10) myName += k;
    localStorage.setItem('hush.name', myName);
    return;
  }
  if (termPage === 'color') {   // build 137: G = next glow colour, P = next fur pattern
    if (false && k === 'G') { myGlow = (myGlow + 1) % GLOWS.length; localStorage.setItem('hush.glow', String(myGlow)); setPlayerLook(playerLook); return; }
    if (k === 'P') { myPattern = (myPattern + 1) % PATTERNS.length; localStorage.setItem('hush.pattern', String(myPattern)); setPlayerLook(playerLook); return; }
    note('COLOR: next fur colour  ·  P: next pattern'); return;
  }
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
  else if (termPage === 'name') T.show(isDev ? 'YOUR NAME TAG \u2605 DEVELOPER' : 'YOUR NAME TAG', myName || '_', isDev ? 'Type your name (DEL erases). Others see it with a gold DEVELOPER label.' : 'Type your name (DEL erases). Other players see it above your head.');
  else if (termPage === 'color') {
    const c = MONKEY_COLORS[myColor], gl = GLOWS[myGlow];
    T.show(`YOUR LOOK  ·  ${PATTERNS[myPattern]} PATTERN`, c.name, 'COLOR: next fur colour  ·  P: next pattern', '#60ff80', c.crack);
  }
  else if (typedCode) T.show('JOIN A FRIEND', typed, 'Type their 4 letters, then press JOIN.', '#60ff80');
  else if (st === 'waiting') T.show('YOUR PRIVATE ROOM', net.code, `Friends join with this code (up to ${MAX_PLAYERS}). Or type a friend's code + JOIN.`);
  else if (st === 'connected' && net.isHost) T.show('YOUR ROOM', net.code, `${net.count} of ${MAX_PLAYERS} players. Type a code + JOIN to go to another room.`);
  else if (st === 'connected') T.show(`IN ROOM ${net.code}`, `${net.count}/${MAX_PLAYERS}`, 'Press MY ROOM to go back to your own room.');
  else if (st === 'connecting') T.show(net.isHost ? 'OPENING YOUR ROOM' : 'CALLING...', net.isHost ? '. . .' : typed, net.message, '#ffd060');
  else if (st === 'error') T.show('NO CONNECTION', typed, net.isHost ? `${net.message}. Trying again soon...` : `${net.message}. Back to your room in a moment.`, '#ff6050');
  else T.show('YOUR PRIVATE ROOM', '. . .', 'Opening your room...', '#60ff80');
}

// Host: start a round for everyone waiting in the lobby (you too, if you're there).
// One player is the monster (two for "Two monsters" with 3+ players), the rest survive.
function hostStartRound(setup) {
  setup = { ...setup, seed: Math.floor(Math.random() * 1e9) }; // same decoy props for everyone
  const players = [...(gameState === 'lobby' ? [net.id] : []), ...[...remotes.values()].filter((r) => r.state === 'lobby').map((r) => r.id)];
  if (players.length <= 1) {
    // Nobody to play with: a solo round against the AI.
    if (players[0] === net.id) startRound(setup, null, true);
    else if (players[0]) net.sendTo(players[0], { t: 'start', setup, solo: true });
    return;
  }
  const roles = assignRoles(players, setup.mode?.id, { force: FORCE_ROLE, me: net.id });
  const survivors = Object.values(roles).filter((r) => r === 'survivor').length;
  const w = worlds[setup.map?.id] || worlds.backrooms1;
  const spots = setup.theme.id === 'locate'
    ? pickScrollSpots(w.scrollSpots, scrollsNeeded(survivors)).map((sp) => w.scrollSpots.indexOf(sp))
    : [];
  for (const id of players) if (id !== net.id) net.sendTo(id, { t: 'start', setup, roles, spots });
  if (roles[net.id]) startRound(setup, { roles, spots });
}

// Draw the other player where they are (smoothed between network updates).
const PALE_HEAD = new THREE.Vector3(0, 0.74, 0.36).multiplyScalar(SIZE.monster), MONKEY_HEAD = new THREE.Vector3(0, 1.1, 0.06).multiplyScalar(SIZE.survivor);

// Another player's headlight (build 89).
const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff4c0 });
const lampBeamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
function makeRemoteLamp() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), lampGlowMat));
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5, 20, 1, true).translate(0, -2.5, 0).rotateX(-Math.PI / 2 + 0.03), lampBeamMat);
  beam.rotation.x = Math.PI; g.add(beam);
  scene.add(g);
  return g;
}
// Name tag floating above the other player's head.
function makeNameTag() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
  sprite.scale.set(0.8, 0.2, 1);
  sprite.renderOrder = 5;
  sprite.draw = (name, color, dev = false, lvl = 1) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    // Build 88: the salvage level on top; the border goes bronze/silver/gold at 10/20/30.
    const tier = nameplateTier(lvl), top = dev || lvl > 1;
    g.fillStyle = dev ? 'rgba(40,25,0,0.75)' : 'rgba(0,0,0,0.55)';
    g.beginPath(); g.roundRect(8, 14, 496, 100, 30); g.fill();
    g.strokeStyle = dev ? '#ffc830' : tier ? TIER_COLOR[tier] : color; g.lineWidth = dev || tier ? 9 : 6; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (top) {
      g.fillStyle = dev ? '#ffc830' : tier ? TIER_COLOR[tier] : '#d0c8b0'; g.font = 'bold 30px sans-serif';
      g.fillText(dev ? `\u2605 DEVELOPER \u2605${lvl > 1 ? `  LV ${lvl}` : ''}` : `LEVEL ${lvl}`, 256, 38);
    }
    g.fillStyle = '#ffffff';
    let f = top ? 54 : 72; do { g.font = `bold ${f}px sans-serif`; f -= 4; } while (g.measureText(name).width > 460);
    g.fillText(name, 256, top ? 82 : 66);
    tex.needsUpdate = true;
  };
  scene.add(sprite);
  return sprite;
}
const _fwd = new THREE.Vector3(), _rootPos = new THREE.Vector3(), _off = new THREE.Vector3();
function updateRemotes(dt) {
  for (const r of remotes.values()) updateRemote(r, dt);
}
function updateRemote(remote, dt) {
  if (remote.hpBar) remote.hpBar.visible = false;
  // Only draw players in the same place as you (in Extreme Survival: the
  // same room, and in the hospital only your own crew).
  const sameSurvival = gameState !== 'survival' || (remote.sp === survival.place && (survival.place !== 'run' || (survival.rid && remote.rid === survival.rid)));
  const sameForest = gameState !== 'forest' || (remote.sp === forest.place && (forest.place !== 'run' || (forest.rid && remote.rid === forest.rid)));
  const sameHotel = gameState !== 'hotel' || (remote.sp === hotel.place && (hotel.place !== 'run' || (hotel.rid && remote.rid === hotel.rid)));
  const sameInn = gameState !== 'nvac' || remote.rid === nv?.seed;
  const show = mpOn() && remote.seen && remote.state === gameState && sameSurvival && sameForest && sameHotel && sameInn && gameState !== 'idle' && (!remote.dead || remote.ghost) && !(gameState === 'carn' && carn?.isClown(remote.id)) && !(gameState === 'granny' && granny?.isClown(remote.id));
  updateRemoteGun(remote, show && remote.gun);
  // MIMIC: a monster copying a player looks exactly like them (colour, name, level, arms, hats).
  const copy = remote.mimicOf && !(remote.disguise >= 0) ? (remote.mimicOf === net.id ? { color: myColor, feat: myFeat(), name: myName, dev: isDev, lvl: progress.level, arms: arms.mine, ac: wearFromList(wearList()) } : remotes.get(remote.mimicOf)) : null;
  const asMonster = remote.look === 'monster' && !copy;
  updateRemoteKnife(remote, show && knifeMap() && asMonster && !remote.dead);
  updateRemoteSaw(remote, show && sawRound() && asMonster && !remote.dead && remote.state === 'round' && !remote.model?.trident, dt);
  remote.hear = show;   // voice chat: only players you can see (same place)
  if (remote.held) { if (remote.tag) remote.tag.visible = false; remote.model?.update(dt, remote.ai.pos, _fwd, 0, 'held'); return; }
  const lookKey = (remote.ghost ? `ghost:${remote.color}` : remote.hprop >= 0 ? `hprop:${remote.hprop}` : remote.disguise >= 0 ? `prop:${remote.disguise}` : copy ? `survivor:${codeOf(copy)}` : remote.look === 'monster' ? `monster:${monsterLookFor(remote.skin)}:${monsterSize()}` : `survivor:${codeOf(remote)}`) + (remote.tiny ? ':tiny' : '');
  if (remote.model && (!show || remote.modelLook !== lookKey)) dropRemoteModel(remote);
  if (!remote.tag) remote.tag = makeNameTag();
  remote.tag.visible = show && !remote.iv && !(remote.disguise >= 0) && !(remote.hprop >= 0);
  if (remote.lamp && !show) remote.lamp.visible = false;
  if (!show) return;
  if (!remote.model) {
    remote.model = remote.hprop >= 0 ? makeHotelProp(remote.hprop) : remote.disguise >= 0 ? makeProp(remote.disguise) : remote.ghost ? ghostify(makeSurvivor(codeOf(remote), SIZE.survivor)) : copy ? makeSurvivor(codeOf(copy), SIZE.survivor) : remote.look === 'monster' ? makeMonsterModel(monsterLookFor(remote.skin), monsterSize() * (remote.tiny ? TINY : 1)) : makeSurvivor(codeOf(remote), SIZE.survivor * (remote.tiny ? TINY : 1));
    remote.modelLook = lookKey;
    remote.model.addTo(scene);
  }
  const who = copy || remote;
  const tagKey = `${who.name}|${who.color}|${who.dev}|${who.lvl}`;
  if (tagKey !== remote.tagKey) { remote.tagKey = tagKey; remote.tag.draw(who.name || 'PLAYER', MONKEY_COLORS[who.color].crack, who.dev, who.lvl); }
  const k = 1 - Math.exp(-dt * 14);
  // A teleport (or any big jump): appear there at once, don't slide.
  if (remote.snap || remote.shownHead.distanceTo(remote.head) > 4) { remote.shownHead.copy(remote.head); remote.hands.forEach((h, i) => h && remote.shownHands[i].copy(h)); remote.snap = false; }
  remote.shownHead.lerp(remote.head, k);
  const hands = remote.hands.map((h, i) => (h ? remote.shownHands[i].lerp(h, k) : null));
  _fwd.set(-Math.sin(remote.yaw), 0, -Math.cos(remote.yaw));
  // Their headlight: a glowing lamp and a faint beam (no real light: too many lights would be slow).
  if (remote.hl && !remote.lamp) remote.lamp = makeRemoteLamp();
  if (remote.lamp) {
    remote.lamp.visible = remote.hl && show;
    remote.lamp.position.copy(remote.shownHead).addScaledVector(_fwd, 0.1).setY(remote.shownHead.y + 0.08);
    remote.lamp.rotation.set(0, remote.yaw, 0);
  }
  if (remote.model.isProp) {
    _rootPos.copy(remote.shownHead); _rootPos.y = gameState === 'hotel' ? hotelWorld.floorAt(remote.shownHead) : gore.floorUnder(remote.shownHead);
    if (gameState === 'hotel') { const room = Math.max(0.3, remote.shownHead.y - _rootPos.y - 0.3); remote.model.root.scale.set(1, Math.min(1, room / remote.model.height), 1); }
    remote.model.update(dt, _rootPos, _fwd);
    remote.ai.pos.set(_rootPos.x, 0, _rootPos.z);
    return;
  }
  const off = asMonster ? _off.copy(remote.model.head || PALE_HEAD).multiplyScalar(remote.model.size || SIZE.monster) : remote.tiny ? _off.copy(MONKEY_HEAD).multiplyScalar(TINY) : MONKEY_HEAD;
  _rootPos.copy(remote.shownHead).addScaledVector(_fwd, -off.z);
  _rootPos.y -= off.y;
  remote.model.update(dt, _rootPos, _fwd, remote.speed, 'walk');
  const fs = remote.model.furShells;   // build 145: 3D fur only on monkeys within 7 m (it's a lot of drawing)
  if (fs?.length) { const near = remote.shownHead.distanceToSquared(camera.getWorldPosition(_camW)) < 49; if (fs[0].visible !== near) for (const x of fs) x.visible = near; }
  tilt(remote.model.root, remote.ko ? -1.35 : 0);   // knocked down (build 104)
  showDamage(remote, remote.model, gameState === 'round' && !remote.dead ? remote.hb ?? 100 : 100, _V(remote.shownHead.x, remote.shownHead.y + (asMonster ? 0.45 : 0.27), remote.shownHead.z));   // build 105
  if (remote.model.setArm && !remote.ghost) {
    const ar = copy ? (copy.arms || [codeOf(copy), codeOf(copy)]) : remote.state === 'round' && remote.arms ? remote.arms : [codeOf(remote), codeOf(remote)];
    for (const k of [0, 1]) if (remote.model.armColor(k) !== ar[k]) remote.model.setArm(k, ar[k]);
  }
  remote.model.reach(hands);
  remote.model.fist?.(remote.fist);
  // MIMIC transforming (build 127): the disguise shudders and swells before it bursts.
  if (remote.tfUntil > performance.now()) {
    const u = (performance.now() - remote.tfAt) / (remote.tfUntil - remote.tfAt), j = 0.03 + 0.09 * u;
    remote.model.root.position.x += (Math.random() - 0.5) * j; remote.model.root.position.z += (Math.random() - 0.5) * j;
    if (remote.tfModel !== remote.model) { remote.tfModel = remote.model; remote.tfBase = remote.model.root.scale.clone(); }
    const sw = 1 + 0.9 * Math.pow(u, 1.5) + Math.sin(u * 50) * 0.08 * u, b = remote.tfBase;
    remote.model.root.scale.set(b.x * sw * (1 - 0.12 * u), b.y * sw * (1 + 0.2 * u), b.z * sw * (1 - 0.12 * u));
    remote.model.root.rotation.z = Math.sin(u * 60) * 0.14 * u;
    // a red glow swelling round it
    if (!remote.tfFx) { remote.tfFx = new THREE.Mesh(TF_GLOW_GEO, new THREE.MeshBasicMaterial({ color: 0xc00808, transparent: true, opacity: 0, depthWrite: false, fog: false })); scene.add(remote.tfFx); }
    remote.tfFx.position.copy(remote.shownHead).y -= 0.3;
    remote.tfFx.scale.setScalar(0.5 + 0.9 * u + Math.sin(u * 40) * 0.06);
    remote.tfFx.material.opacity = 0.12 + 0.38 * u * (0.75 + 0.25 * Math.sin(u * 70));
  } else if (remote.tfModel) {
    if (remote.tfModel === remote.model) { remote.model.root.scale.copy(remote.tfBase); remote.model.root.rotation.z = 0; }
    remote.tfModel = null;
    if (remote.tfFx) { scene.remove(remote.tfFx); remote.tfFx.material.dispose(); remote.tfFx = null; }
  }
  if (remote.ghost) ghostShimmer(remote.model, performance.now() / 1000, remote.color);
  else dressModel(remote.model, copy ? copy.ac : remote.ac);
  remote.model.root.visible = !remote.iv; // the Shade's shadow walk
  // IT SEES YOU: as the monster, a survivor standing still is invisible to you (and so is their name tag).
  if (seesRound() && role === 'monster' && remote.look !== 'monster' && !remote.dead && stillHidden(remote, remote.speed || 0, dt)) { remote.model.root.visible = false; if (remote.tag) remote.tag.visible = false; }
  remote.ai.pos.set(_rootPos.x, 0, _rootPos.z);
  remote.tag.position.copy(remote.shownHead).y += asMonster ? 0.55 + (remote.model.face ? (remote.model.face.y - remote.model.head.y) * (remote.model.size || SIZE.monster) : 0) + (remote.model.size > SIZE.monster ? 0.4 : 0) : 0.35;
  if ((copy ? copy.ac : remote.ac)?.creator) remote.tag.position.y += asMonster ? 0.8 : 0.5;   // name tag above the CREATOR cone
}

const _arr = (v) => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
function sendPose(dt, headWorld, yaw) {
  if (!mpOn() || (poseTimer -= dt) > 0) return;
  poseTimer = 0.05; // 20 times a second
  const p = grab.prey;
  const held = p?.id && p.held && p.model && grab.hold >= 0;
  net.send({
    t: 'pose', s: gameState, k: playerLook, c: myColor, lk: myFeat() || undefined, n: myName, h: _arr(headWorld), y: +yaw.toFixed(3),
    a: [0, 1].map((i) => (handLocals[i] ? _arr(loco.hands[i].visual) : null)),
    hp: held ? _arr(p.model.worldPoint('head')) : null, hv: held ? p.id : null,
    d: myDead || (gameState === 'survival' && survival.dead) || (gameState === 'forest' && forest.dead) ? 1 : 0, o: myOut ? 1 : 0, g: isGhost() ? 1 : undefined, hz: gameState === 'hotel' && hotel.disguised ? hotel.propIndex : undefined, gn: (gameState === 'hotel' && hotel.hasGun && hotel.stunT <= 0 && hotel.frozenT <= 0) || (gameState === 'pb' && pb.gun.model.visible) ? 1 : undefined, dz: disguise >= 0 && gameState === 'round' ? disguise : undefined, mo: mimicOf && gameState === 'round' && role === 'monster' ? mimicOf : undefined,
    ko: koT > 0 ? 1 : undefined, hb: gameState === 'round' && myHp < 100 ? Math.max(0, Math.round(myHp)) : undefined,
    fi: fistCurl[0] > 0.05 || fistCurl[1] > 0.05 ? fistCurl.map((v) => +v.toFixed(2)) : undefined,
    ar: gameState === 'round' ? arms.mine : undefined, ms: mySkin().id, iv: shadowT > 0 ? 1 : undefined, dv: isDev ? 1 : undefined, lv: progress.level, hl: headLampOn ? 1 : undefined, cr: isDev && devPowers.state.cone ? 1 : undefined, tn: tinyNow ? 1 : undefined, ac: wearList(),
    sp: gameState === 'survival' ? survival.place : gameState === 'forest' ? forest.place : gameState === 'hotel' ? hotel.place : undefined,
    rid: gameState === 'survival' ? survival.rid : gameState === 'forest' ? forest.rid : gameState === 'hotel' ? hotel.rid : gameState === 'nvac' ? nv?.seed : undefined,
    vo: gameState === 'forest' && forest.voice > 0.02 ? +forest.voice.toFixed(2) : undefined,
    rc: radio.on ? radio.ch : undefined, rt: radio.on && radio.tx ? 1 : undefined,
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
// The developer's BLACKOUT button (build 66): the hall goes almost pitch black.
const blackFx = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, fog: false }));
blackFx.renderOrder = 19; camera.add(blackFx);
// Ghost mode (dead in a round): fly, flicker the lights, BOO, knock things.
const ghostPowers = makeGhostPowers();
const ghostVel = new THREE.Vector3();
const ghostLast = [new THREE.Vector3(), new THREE.Vector3()];
let ghostKnockSent = 0;
let flickerAt = -99;
const isGhost = () => (gameState === 'round' && myDead) || (gameState === 'hotel' && hotel.ghost);
const flickFx = new THREE.Mesh(
  new THREE.SphereGeometry(0.28, 12, 8),
  new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }),
);
flickFx.renderOrder = 19;
flickFx.visible = false;
camera.add(flickFx);
function startFlicker() {
  flickerAt = timer.getElapsed();
  sound.buzz();
}
function updateGhost(dt, headWorld) {
  const use = ghostPowers.update(dt, {
    flicker: pressed(0, BTN.ax) || pressed(1, BTN.ax),
    boo: pressed(0, BTN.by) || pressed(1, BTN.by),
  });
  for (const k of use) {
    if (k === 'flicker') startFlicker();
    else sound.moan(headWorld.clone());
    challenge(k);
    pulseBoth(0.3, 80);
    if (mpOn()) net.send({ t: 'gh', k, p: _arr(headWorld) });
  }
  // Swing a hand through a body part or organ: it goes flying.
  ghostKnockSent = Math.max(0, ghostKnockSent - dt);
  for (let i = 0; i < 2; i++) {
    const h = loco.hands[i].visual;
    if (!handLocals[i]) { ghostLast[i].copy(h); continue; }
    const v = h.clone().sub(ghostLast[i]).divideScalar(Math.max(dt, 1e-3));
    ghostLast[i].copy(h);
    if (v.length() < GHOST.knockSpeed || v.length() > 20) continue;
    if (gore.knock(h, v, GHOST.knockRadius)) {
      pulse(i, 0.4, 30);
      if (mpOn() && ghostKnockSent <= 0) { ghostKnockSent = 0.15; net.send({ t: 'gh', k: 'knock', p: _arr(h), v: _arr(v) }); }
    }
  }
}
net.on('gh', (m) => {
  if (gameState !== 'round' || remotes.get(m.f)?.state !== 'round' || !Array.isArray(m.p)) return;
  const p = new THREE.Vector3().fromArray(m.p);
  if (m.k === 'flicker') startFlicker();
  else if (m.k === 'boo') {
    sound.moan(p);
    const me = loco.rig.clone().add(headLocal);
    if (!myDead && me.distanceTo(p) < GHOST.chillRange) { pulseBoth(0.8, 500); hud.announce(['A COLD CHILL...', 'Something is right next to you'], 2, '#bfe6ff'); }
  } else if (m.k === 'knock' && Array.isArray(m.v)) gore.knock(p, new THREE.Vector3().fromArray(m.v), GHOST.knockRadius);
});
// The Screecher's screech: your vision smears and washes out for a while
// (a smudgy layer over your eyes plus thick fog; cheap on the headset).
function smearTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(150,150,158,0.55)'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 140; k++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 10 + Math.random() * 40;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.15 + Math.random() * 0.3, v = Math.random() < 0.5 ? 200 : 60;
    grd.addColorStop(0, `rgba(${v},${v},${v + 8},${a})`); grd.addColorStop(1, `rgba(${v},${v},${v + 8},0)`);
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(x, y, r * 2.5, r * 0.6, Math.random() * 3, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const blurFx = [0.2, 0.24].map((r, i) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ map: smearTexture(), side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  m.renderOrder = 19 - i; m.visible = false;
  camera.add(m);
  return m;
});
let blurT = 0, blurSaved = null;
const BLUR_GREY = new THREE.Color(0x7a7a80);
function startBlur() {
  if (!blurSaved && scene.fog) blurSaved = { near: scene.fog.near, far: scene.fog.far, color: scene.fog.color.clone() };
  blurT = SCREECH_BLUR;
  pulseBoth(1, 800);
  hud.announce(['THE SCREECH!', "You can't see!"], 2, '#c0c0d0');
}
function endBlur() {
  blurT = 0;
  for (const m of blurFx) m.visible = false;
  if (blurSaved && scene.fog) { scene.fog.near = blurSaved.near; scene.fog.far = blurSaved.far; scene.fog.color.copy(blurSaved.color); }
  blurSaved = null;
}
function updateBlur(dt, t) {
  if (blurT <= 0) return;
  if ((blurT -= dt) <= 0) { endBlur(); return; }
  // Strongest at first, clearing up over the last second and a half.
  const k = Math.min(1, blurT / 1.5, (SCREECH_BLUR - blurT) / 0.2);
  blurFx.forEach((m, i) => {
    m.visible = true;
    m.material.opacity = k * (0.75 + Math.sin(t * (7 + i * 3)) * 0.12);
    m.rotation.set(Math.sin(t * 0.9 + i) * 0.3, t * (i ? -0.5 : 0.4), Math.sin(t * 1.3) * 0.2);
  });
  if (scene.fog && blurSaved) {
    scene.fog.near = THREE.MathUtils.lerp(blurSaved.near, 0.2, k);
    scene.fog.far = THREE.MathUtils.lerp(blurSaved.far, 3.5, k);
    scene.fog.color.copy(blurSaved.color).lerp(BLUR_GREY, k);
  }
}
let killHow = '';            // 'head' | 'half' | 'touch'
const gore = TEST_ROOM ? null : new Gore(scene, allColliders());
// Survivors can rip their own arms off, carry arms around and put them on (arms.js).
const arms = new Arms({
  scene, gore, sound,
  makeArm: (c) => makeLooseArm(c, SIZE.survivor),
  send: (m) => { if (mpOn() && roundPlayers) net.send(m); },
  onChange: () => applyMyArms(),
});

// ---- Jump scare -------------------------------------------------------------------
// When the monster gets you: its face lunges into your view, shaking, with
// strobing light and a loud, high-pitched scream, then cut to black.
// Built up front (hidden) so it doesn't stutter when it happens.
const SCARE_TIME = 1.8;
// Build 137b: a scarier catch. PRE: the world goes silent and dark and something breathes in
// your ear. Then the lunge (as before). Then it bites: blood splatters across your view and drips
// down while your heartbeat slows and stops. AFTER: extra time for that ending.
const SCARE_PRE = 0.55, SCARE_AFTER = 1.4;
const scareBlood = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const shape = (x, y, r, n = 28, wob = 0.22) => { g.beginPath(); for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, rr = r * (1 - wob / 2 + Math.random() * wob); k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + rr, y); } g.closePath(); };
  // a wet blood drop: dark rim, redder middle, a little shine
  const drop = (x, y, r, shine = false) => {
    const gr = g.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r * 1.1);
    gr.addColorStop(0, 'rgba(150,4,4,0.97)'); gr.addColorStop(0.7, 'rgba(105,0,0,0.97)'); gr.addColorStop(1, 'rgba(45,0,0,0.98)');
    g.fillStyle = gr; shape(x, y, r); g.fill();
    if (shine) { g.fillStyle = 'rgba(255,190,190,0.3)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.18, r * 0.09, -0.6, 0, 7); g.fill(); }
  };
  const drip = (x, y, w, len) => {
    const gr = g.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, 'rgba(50,0,0,0.97)'); gr.addColorStop(0.45, 'rgba(130,2,2,0.97)'); gr.addColorStop(1, 'rgba(50,0,0,0.97)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x - w * 0.3, y + len * 0.6, x - w * 0.22, y + len); g.lineTo(x + w * 0.22, y + len); g.quadraticCurveTo(x + w * 0.3, y + len * 0.6, x + w / 2, y); g.fill();
    drop(x, y + len, w * 0.55);   // the bead at the end
  };
  for (let i = 0; i < 9; i++) {
    const x = 50 + Math.random() * 412, y = 30 + Math.random() * 280, r = 16 + Math.random() * 36;
    for (let k = 0; k < 3; k++) { const dx = x + (Math.random() - 0.5) * r * 1.2, w = 4 + Math.random() * 7; drip(dx, y, w, 50 + Math.random() * 190); }   // drips run down
    for (let k = 0; k < 5; k++) { const a = Math.random() * 7, d = r * (0.45 + Math.random() * 0.4); drop(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.35 + Math.random() * 0.3)); }   // lumpy edge
    drop(x, y, r, true);
    for (let k = 0; k < 18; k++) { const a = Math.random() * 7, d = r * (1.3 + Math.random() * 2.2); drop(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + Math.random() * 4.5); }   // spray
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  m.renderOrder = 21; m.visible = false; m.position.z = -0.2;   // in front of the black/red sphere
  camera.add(m);
  return m;
})();
const scare = { t: -1, done: false, after: null, model: TEST_ROOM ? null : makeMonsterModel('pale', 1), models: {} };
const scareLight = new THREE.PointLight(0xffffff, 0, 3);
scareLight.visible = false; // only during a jump scare (every light costs on every surface)
scareLight.position.set(0, 0.25, 0.1);
camera.add(scareLight);
if (scare.model) { scare.model.root.visible = false; camera.add(scare.model.root); scare.models.pale = scare.model; }
let scareSkin = 'pale'; // the monster that got you (its face is the jump scare)
const _scarePos = new THREE.Vector3(), _scareHead = new THREE.Vector3(0, 0, 1); // facing you
const _claw = [new THREE.Vector3(), new THREE.Vector3()];
function jumpScare(after = null) {
  if (!scare.model || scare.t >= 0 || scare.done) { after?.(); return; }
  if (!scare.models[scareSkin]) { const m = scareSkin === 'stalker' ? makeStalker(1) : makeMonsterModel(scareSkin, 1); m.root.visible = false; camera.add(m.root); scare.models[scareSkin] = m; }
  scare.model = scare.models[scareSkin];
  scare.after = after;
  scare.done = true; // once per round
  scare.t = 0;
  scare.model.root.visible = false;   // (build 137b) appears after the silence
  scare.lunged = scare.bit = false;
  sound.duck(0.06, 0.15); sound.breath();
  pulseBoth(0.15, 120);
}
function updateScare(dt) {
  if (scare.t < 0) return false;
  scare.t += dt;
  const m = scare.model;
  hud.banner.visible = false;
  if (scare.t < SCARE_PRE) {   // the silence: fade to near black, nothing to see yet
    deathFx.material.color.setHex(0x000000); deathFx.material.opacity = Math.min(0.92, scare.t / SCARE_PRE * 1.4);
    return true;
  }
  const t = scare.t - SCARE_PRE;
  if (!scare.lunged) { scare.lunged = true; m.root.visible = true; sound.duck(1, 0.02); sound.scream(); pulseBoth(1, 1600); }
  if (t > 1.15 && !scare.bit) {   // the bite
    scare.bit = true; scareBlood.visible = true; scareBlood.position.y = 0; scareBlood.rotation.z = (Math.random() - 0.5) * 0.6;
    sound.squelch(1); pulseBoth(1, 250); sound.flatline();
  }
  if (scare.bit) {
    const b = t - 1.15;
    scareBlood.material.opacity = b < 0.05 ? 1 : Math.max(0, 1 - Math.max(0, b - 1.6) / 0.6);
    scareBlood.position.y = -Math.min(0.12, b * b * 0.03);   // slides slowly down as it drips
    scareBlood.scale.y = 1 + Math.min(0.5, b * 0.18);
  }
  // Lunge in fast, then hold right in your face, shaking violently.
  const d = t < 0.15 ? 1.7 - 1.3 * (t / 0.15) ** 2 : 0.4 + Math.sin(t * 11) * 0.03;
  const shake = t > 0.1 && t < 1.45 ? 0.04 : 0.005;
  // Root placed so the monster's eyes are right in front of yours.
  _scarePos.set((Math.random() - 0.5) * shake, -((m.face || m.head)?.y ?? 0.68) - 0.02 + (Math.random() - 0.5) * shake, -d - ((m.face || m.head)?.z ?? 0.4));
  m.update(dt * 4, _scarePos, _scareHead, 3);
  m.root.rotation.z = (Math.random() - 0.5) * shake * 4;
  // Claws reach for both sides of your head.
  _claw[0].set(-0.3, -0.05, -0.3); _claw[1].set(0.3, -0.05, -0.3);
  m.reach(_claw.map((c) => camera.localToWorld(c.clone())));
  // Strobe light + red flashes, then black.
  const strobe = Math.floor(t * 16) % 2 === 0;
  scareLight.intensity = t < 1.45 ? (strobe ? 6 : 0.6) : 0;
  scareLight.visible = scareLight.intensity > 0;
  if (t < 1.45) { deathFx.material.color.setHex(0x8a0000); deathFx.material.opacity = t > 0.15 && !strobe ? 0.35 : 0; }
  else { deathFx.material.color.setHex(0x000000); deathFx.material.opacity = 1; m.root.visible = false; }
  if (t > SCARE_TIME + SCARE_AFTER) {
    scare.t = -1;
    m.root.visible = false;
    scareBlood.visible = false; scareBlood.material.opacity = 0; scareBlood.scale.y = 1;
    sound.duck(1, 0.3);
    scareLight.intensity = 0; scareLight.visible = false;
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

// Pointing rays (where the controller points: used to aim the shotgun).
const rayQuats = [new THREE.Quaternion(), new THREE.Quaternion()];
const rays = [0, 1].map((i) => {
  const c = renderer.xr.getController(i);
  c.addEventListener('connected', (e) => { c.userData.slot = e.data.handedness === 'right' ? 1 : 0; });
  c.addEventListener('disconnected', () => { c.userData.slot = undefined; });
  rig.add(c);
  return c;
});
function aimQuat(i) {
  if (!renderer.xr.isPresenting) return camera.quaternion; // testing outside VR: aim where you look
  for (const c of rays) if (c.userData.slot === i) return rayQuats[i].copy(c.quaternion);
  return handQuats[i];
}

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
const armGeo = new THREE.CylinderGeometry(0.026, 0.033, 1, 10);
const SURV_ARM = 1.2, SURV_HAND = 1.35;   // build 145: thick plush arms and big soft hands (build 141: 0.72 / 1.0)
armGeo.translate(0, 0.5, 0); // pivot at the shoulder end
const armMeshes = [0, 1].map(() => {
  const m = new THREE.Mesh(armGeo, monsterArmMat);
  m.visible = false;
  scene.add(m);
  return m;
});

// Your shoulder (world), from your head and which way you face.
function myShoulder(i, headWorld, yaw) {
  return new THREE.Vector3(i === 0 ? -0.18 : 0.18, -0.28, 0).multiplyScalar(playerSize).applyAxisAngle(up, yaw).add(headWorld);
}
// MONSTER SELECT: press a pedestal's button to pick that monster.
// Hub lights that only matter in one part of the hub (build 58, less lag):
// every switched-on light costs on every lit surface, so the warehouse and
// cannon hall lights only shine while you're over that side of the hall, and
// the shop's / monster room's lights while you're in or near them.
let zoneLights = null;
function updateZoneLights(head) {
  if (!hub) return;
  if (!zoneLights) {
    zoneLights = { wing: [], shop: [], mroom: [] };
    const hubRoom = monsterRooms.find((m) => m.place === 'hub')?.room;
    const under = (o, g) => { for (let p = o; p; p = p.parent) if (p === g) return true; return false; };
    hub.group.traverse((o) => {
      if (!o.isLight || o.isAmbientLight || o.isHemisphereLight) return;
      if (shop && under(o, shop.group)) zoneLights.shop.push(o);
      else if (hubRoom && under(o, hubRoom.group)) zoneLights.mroom.push(o);
      else if (under(o, WING.g)) zoneLights.wing.push(o);
    });
  }
  const lx = head.x - HUB_ORIGIN.x;
  const hubRoom = monsterRooms.find((m) => m.place === 'hub')?.room;
  for (const l of zoneLights.wing) l.visible = lx > 22;   // (build 163: the play area is open, on the right of the lobby)
  // The warehouse's heads are lots of little meshes: only drawn from near the warehouse (or if one is out in the hall).
  if (play) for (const hd of play.heads) hd.obj.visible = true;
  for (const l of zoneLights.shop) l.visible = !!shop?.near;
  for (const l of zoneLights.mroom) l.visible = hubRoom?.near !== false;
}
function updateMonsterRoom(place, dt, t, head = null) {
  const r = monsterRooms.find((m) => m.place === place)?.room;
  if (!r) return;
  const p = r.update(dt, [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null)), t, head);
  if (!p) return;
  if (selectSkin(p.skin.id)) {
    refreshMonsterRooms();
    sound.chime(); sound.growl();
    pulse(p.hand, 0.8, 120);
    hud.announce([`LEVEL ${p.skin.level}: ${p.skin.name}`, p.skin.ability, 'You\'ll be this monster in Be the Monster'], 4, '#ff5040');
  } else {
    sound.beep(140, 0.3, 0.2, 'sawtooth');
    pulse(p.hand, 0.3, 300);
    const more = Math.max(0, p.skin.need - escapes()), lv = p.skin.lvl ?? 1;
    const need = [more ? `${more} MORE ESCAPE${more === 1 ? '' : 'S'}` : '', progress.level < lv ? `LEVEL ${lv}` : ''].filter(Boolean).join(' AND ');
    hud.announce([`LOCKED: ${p.skin.name}`, p.skin.ability, `NEEDS ${need}`], 4, '#ff3030');
  }
}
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
const BTN = { trigger: 0, grip: 1, stick: 3, ax: 4, by: 5 };
// How far a trigger is pulled (0..1): your fingers close into a fist with it.
function triggerValue(slot) {
  if (debugInput) return debugInput.buttons?.[slot]?.[BTN.trigger] ? 1 : 0;
  const b = sources[slot]?.gamepad?.buttons?.[BTN.trigger];
  return b ? Math.max(b.value || 0, b.pressed ? 1 : 0) : 0;
}
const fistCurl = [0, 0];

// ---- Round flow --------------------------------------------------------------
function clearAI() {
  chaseLevel = 0; chaseWas = false; sound.setChase?.(0);   // (build 134) stop the chase music
  if (rs.board) { rs.board.parent?.remove(rs.board); rs.board = null; }   // (build 137) results board
  endReplay(); replay.buf = []; clearLastSurvivor();   // (build 139)
  chaseFx.visible = false;
  stunT = 0; screamCooldown = 0; shadowT = 0;
  clearWebs();
  endBlur();
  scareSkin = 'pale';
  arms.reset(myColor);
  for (const m of monsters) { m.skitter?.stop(); m.sawSnd?.stop(); dropDamage(m); m.model.removeFrom(scene); }
  if (bot) dropDamage(bot);
  for (const r of remotes.values()) dropDamage(r);
  myHp = 100; koT = 0;
  monsters = [];
  if (bot) bot.model.removeFrom(scene);
  bot = null;
  for (const c of grab.carried) scene.remove(c.obj);
  grab.carried = []; grab.hold = grab.pull = -1; grab.part = null;
  gore?.clear();
  frozenAt = null;
  beingHeldBy = null;
  roundPlayers = null;
  myDead = myOut = false;
  decoys?.remove(); decoys = null; disguise = -1; mimicOf = null; mimicIdx = -1; mimicCool = 0; mimicTf = 0; if (myProp) { myProp.removeFrom(scene); myProp = null; } disguiseCool = 0; hideMode = false;
  ghostPowers.reset(); ghostVel.set(0, 0, 0); flickerAt = -99;
  scare.done = false;
  for (const sp of [...markers.monster, ...markers.survivor]) sp.visible = false;
  world.setBlackout?.(false); blackoutNow = false;
  for (const r of remotes.values()) {
    r.dead = r.held = r.out = r.ghost = false; r.heldBy = null;
    if (r.model && !r.model.root.parent) r.model = null; // was torn apart and cleaned up
    dropRemoteModel(r);
  }
  setPlayerLook('survivor');
}

let playerLook = 'survivor';
let playerSize = 1;
// The developer's TINY button (build 66): everyone in the hall shrinks for 30 s.
const TINY = 0.4;
let tinyUntil = 0, tinyNow = false, blackoutUntil = 0;
// Wins in team modes, for the developer room's trophies.
const addWin = (mode) => localStorage.setItem(`hush.wins.${mode}`, String((parseInt(localStorage.getItem(`hush.wins.${mode}`) || '0', 10) || 0) + 1));
const winsOf = (mode) => parseInt(localStorage.getItem(`hush.wins.${mode}`) || '0', 10) || 0;
function setPlayerLook(r) {
  playerLook = r;
  const fur = monkeyMaterials(myCode()).fur;
  for (const m of armMeshes) m.material = r === 'monster' ? monsterArmMat : fur;
  if (handColor !== myCode()) {
    for (const h of handMeshes) if (h) scene.remove(h);
    handMeshes = [0, 1].map((i) => { const m = makeMonkeyHand(SURV_HAND, myCode(), i ? 1 : -1); m.visible = false; scene.add(m); return m; });
    handColor = myCode();
    handMeshColor[0] = handMeshColor[1] = myCode();
  }
  // Body size.
  const s = (r === 'monster' ? monsterSize() : SIZE.survivor) * (tinyNow ? TINY : 1);
  playerSize = s;
  rig.scale.setScalar(s);
  loco.cfg.bodyLength = baseBodyLength * s;
  loco.cfg.maxArmLength = 1.8 * s;
  loco.cfg.headRadius = 0.17 * s;
  loco.cfg.bodyRadius = 0.16 * s;
  handMeshes.forEach((h) => h.scale.setScalar(SURV_HAND * s));
  clawHands.forEach((h) => h.scale.setScalar(1.15 * s));
  loco.cfg.moveBoost = r === 'monster' ? mySkin().speed : 1;
  applyMyArms();
}
// Your arms can be other colours (an arm someone gave you, see arms.js).
const handMeshColor = [-1, -1];
function applyMyArms() {
  if (playerLook === 'monster' || !handMeshes[0]) return;
  for (const i of [0, 1]) {
    const c = gameState === 'round' && arms.mine[i] >= 0 ? arms.mine[i] : myCode();
    armMeshes[i].material = monkeyMaterials(c).fur;
    if (handMeshColor[i] === c) continue;
    scene.remove(handMeshes[i]);
    handMeshes[i] = makeMonkeyHand(SURV_HAND, c, i ? 1 : -1);
    handMeshes[i].scale.setScalar(SURV_HAND * playerSize);
    handMeshes[i].visible = false;
    scene.add(handMeshes[i]);
    handMeshColor[i] = c;
  }
}
setPlayerLook('survivor');

// How far you can see (the hub is huge; the maze is foggy).
function setFog(near, far) { if (scene.fog) { scene.fog.near = near; scene.fog.far = far; } }

function goHub(quiet = false) {
  clearAI();
  ocean?.leave();   // build 155
  if (oceanFar != null) { camera.far = oceanFar; camera.updateProjectionMatrix(); oceanFar = null; }
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();
  leaveMvm();
  showSurvivalPlaces(false);
  hub?.blastDoor.close();
  if (gameState === 'evote') escQ?.leave();
  gameState = 'hub';
  world.setMode('normal');
  sound.stopSiren();
  scrolls.clear();
  loco.setSpawn(hub.spawn.clone().setY(SPAWN_DROP));
  useMap(null);
  loco.boxes = hub.colliders; // only bump into what's around you (faster)
  showPlace('hub');
  setFog(50, 240);   // (build 162/163: the new lobby is very big)
  if (!quiet) hud.announce(['HUSH', 'The trampoline tower takes you to the portals', 'Computer on your right: friends, name, colour'], 5);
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
  radioNoises: () => radioNoiseList,
  world: worlds.hospital, grid: grids.hospital,
  setFog,
  useHospital(on) { useMap(on ? 'hospital' : null); if (on) world.setMode('normal'); },
  jumpScare(after, skin) { scare.done = false; if (skin) scareSkin = skin; jumpScare(after); },
  goHub: () => goHub(),
  handRadius: () => loco.cfg.handRadius,
  // Multiplayer runs (see survival.js): talk to the other players in the room.
  mp: {
    on: () => mpOn(),
    id: () => net.id,
    send: (m) => net.send(m),
    name: (id) => remoteName(id),
    players: () => [...remotes.values()].filter((r) => r.state === 'survival' && !r.dead).map((r) => ({ id: r.id, name: r.name, head: r.head })),
  },
});
for (const t of ['sv_form', 'sv_cancel', 'sv_join', 'sv_unjoin', 'sv_go', 'sv_start', 'sv_m', 'sv_kill', 'sv_hit', 'sv_stun', 'sv_noise', 'sv_shot', 'sv_dead', 'sv_end']) {
  net.on(t, (m) => survival?.onMessage(m));
}
// ---- The Hotel (hide & seek) ----------------------------------------------------------
const hotel = TEST_ROOM ? null : new Hotel({
  scene, camera, hud, sound, loco, pulse, pulseBoth, world: hotelWorld,
  goHub: () => goHub(),
  earnCoins: (n, why) => earnCoins(n, why),
  challenge: (ev) => challenge(ev),
  makeBellhop: () => makeSurvivor(2, SIZE.survivor),
  // Another hider taunted: wiggle their furniture; where the noise comes from.
  remoteTaunt: (id) => {
    const r = remotes.get(id);
    if (!r?.model?.isProp || r.state !== 'hotel' || !r.hear) return null;
    r.model.hop?.();
    return r.model.center();
  },
  // Where another hider's disguise is (for the seeker's shots).
  remoteTarget: (id) => {
    const r = remotes.get(id);
    if (!r?.model?.isProp || r.state !== 'hotel') return null;
    return { pos: r.model.center(), radius: r.model.radius };
  },
  mp: {
    on: () => mpOn(),
    id: () => net.id,
    send: (m) => net.send(m),
    name: (id) => remoteName(id),
    players: () => [...remotes.values()].filter((r) => r.state === 'hotel').map((r) => ({ id: r.id, name: r.name, head: r.head })),
  },
});
for (const t of ['ho_form', 'ho_cancel', 'ho_join', 'ho_unjoin', 'ho_go', 'ho_mode', 'ho_sync', 'ho_hit', 'ho_out', 'ho_quit', 'ho_shot', 'ho_pop', 'ho_end', 'ho_dist', 'ho_taunt', 'ho_door', 'ho_splash']) {
  net.on(t, (m) => hotel?.onMessage(m));
}
let hotelSaved = null;
function goHotel() {
  clearAI();
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveLab();
  leaveMvm();
  showSurvivalPlaces(false);
  gameState = 'hotel';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = hotelWorld.colliders;
  showPlace(null);
  // See all the way to the sea.
  if (!hotelSaved) hotelSaved = { far: camera.far, near: scene.fog.near, ffar: scene.fog.far };
  camera.far = 900; camera.updateProjectionMatrix();
  setFog(80, 800);
  // Calmer movement for hide & seek (build 58): each pull moves you a bit
  // less and throws are gentler, so small arm moves don't send you flying.
  if (!hotelMove) hotelMove = { moveBoost: loco.cfg.moveBoost, jumpMultiplier: loco.cfg.jumpMultiplier, maxJumpSpeed: loco.cfg.maxJumpSpeed };
  hotel.enter();
  Object.assign(loco.cfg, HOTEL_MOVE);
}
// Hotel movement settings (see goHotel).
const HOTEL_MOVE = { moveBoost: 0.8, jumpMultiplier: 1.0, maxJumpSpeed: 5.5 };
let hotelMove = null;
function leaveHotel() {
  if (!hotel?.active) return;
  hotel.leave();
  if (hotelMove) { Object.assign(loco.cfg, hotelMove); hotelMove = null; }
  if (hotelSaved) { camera.far = hotelSaved.far; camera.updateProjectionMatrix(); setFog(hotelSaved.near, hotelSaved.ffar); hotelSaved = null; }
}
// ---- Escape the lab ------------------------------------------------------------------
const lab = TEST_ROOM ? null : new Lab(labWorld, {
  hud, sound, scene, pulse: (i, s, ms) => pulse(i, s, ms),
  earn: (n, why) => earnCoins(n, why),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP, p.z)); loco.respawn(); },
  goHub: () => goHub(),
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
  labPlayers: () => (mpOn() ? [...remotes.values()].filter((r) => r.state === 'lab' && r.seen).map((r) => ({ id: r.id, head: r.head })) : []),
  onEscape: (secs) => {
    if (!saveBest('lab', secs)) return;
    hud.toast(`NEW BEST TIME: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
    if (boardOnline()) submitScore('lab', myName, secs).then(() => refreshBoard()).catch(() => {}); else play?.drawBoard();
  },
  jumpScare: () => { scare.done = false; jumpScare(); },
});
net.on('lab', (m) => lab?.onMessage(m));
let labSaved = null;
function goLab() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  showSurvivalPlaces(false);
  leaveMvm();
  gameState = 'lab';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = labWorld.colliders;
  showPlace(null);
  if (!labSaved) labSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  setFog(3, 26); scene.fog.color.setHex(0x040806); scene.background.copy(scene.fog.color);
  lab.enter();
}
function leaveLab() {
  leaveSalv();
  leaveMvm();
  if (!lab?.active) return;
  lab.leave();
  if (labSaved) { setFog(labSaved.near, labSaved.ffar); scene.fog.color.setHex(labSaved.color); scene.background.copy(scene.fog.color); labSaved = null; }
}
// ---- The Mines (build 95; replaces the salvage school + Junkyard) -------------
// The rusty elevator at the end of the hub's long hallway goes down to the
// Starter Mine. Everyone in the mine sees each other (gameState 'mine').
// Build 155: THE OCEAN (down the dark opening in the game modes room).
const oceanWorld = TEST_ROOM ? null : buildOcean(scene);
const ocean = TEST_ROOM ? null : new Ocean(oceanWorld, {
  loco, sound, hud,
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y, p.z)); loco.respawn(); rig.position.copy(loco.rig); },
  splash: (vy) => { sound.whoosh(); pulseBoth(Math.min(1, 0.3 + Math.abs(vy) / 20), 200); },
  pulse: (i, a, ms) => pulse(i, a, ms),
  earn: (n, why) => earnCoins(n, why),   // build 160: the recycler on the raft
  bite: () => { sound.growl(); pulseBoth(1, 500); deathFx.material.color.setHex(0x8a0000); deathFade = 0.8; },   // build 161: the shark
});
let oceanGrip = [false, false], recyclerNear = false, oceanFar = null;
function goOcean() {
  clearAI(); vents?.leave(0);
  gameState = 'ocean';
  sound.stopSiren(); scrolls.clear(); useMap(null); showPlace(null);
  loco.boxes = oceanWorld.colliders;
  if (oceanFar == null) { oceanFar = camera.far; camera.far = 2200; camera.updateProjectionMatrix(); }   // (build 158: so you can see the mountains, the moon and the stars)
  ocean.enter();
  hud.announce(['THE OCEAN', ocean.worn ? `Backpack: ${ocean.pack.length}/${PACK_SIZE}. The deeper, the better the trash.` : 'Swim with your arms. Grab the backpack on the raft, then pick up trash.'], 5, '#60d0ff');
}
const mineWorld = TEST_ROOM ? null : buildMine(scene, lighting);
const waterWorld = TEST_ROOM ? null : buildMine(scene, lighting, true);   // build 125: the Flooded Caves (level 20+, through the water hole)
let mineFogColor = null;
const mine = TEST_ROOM ? null : new Mine(mineWorld, {
  sound, hud,
  pulseBoth: (s, ms) => pulseBoth(s, ms),
  teleport: (p) => { frozenAt = null; stunT = 0; loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP, p.z)); loco.respawn(); rig.position.copy(loco.rig); },
  spawnAt: (p) => loco.spawn.set(p.x, p.y + SPAWN_DROP, p.z),   // (doesn't move you)
  moveBy: (dy) => shiftPlayer(0, dy, 0),   // ride the elevator
  shift: (dx, dy, dz) => shiftPlayer(dx, dy, dz),   // ride the minecart
  caughtFx: () => { sound.growl(); pulseBoth(1, 500); deathFx.material.color.setHex(0x8a0000); deathFade = 0.6; },
  onAway: () => backToHubLift(),
  coins: () => coins(),
  spendCoins: (n) => { if (coins() < n) return false; setCoins(coins() - n); shop?.refresh(); return true; },
  earnCoins: (n, why) => earnCoins(n, why),
  onLevelUp: (ups) => levelUp(ups),
  send: (m) => { if (mpOn()) net.send(m); },
  // Under the water: thick blue-green murk (and you swim: see SWIM below).
  setWater: (on) => {
    if (on) { if (mineFogColor == null) mineFogColor = scene.fog.color.getHex(); setFog(...waterWorld.def.fog); scene.fog.color.setHex(waterWorld.def.fogColor); }
    else { setFog(...mineWorld.def.fog); if (mineFogColor != null) scene.fog.color.setHex(mineFogColor); mineFogColor = null; }
    scene.background.copy(scene.fog.color);
    swimPrev[0] = swimPrev[1] = null;
  },
}, waterWorld);
// ---- Swimming (build 125, the Flooded Caves) -----------------------------------
// No gravity to speak of (you sink very slowly) and the water slows you down.
// Pull the water with your arms: every hand moving through the water pushes
// you the other way, like a real swimming stroke. Hands can still push off
// the walls and the bottom. Like real water, the push grows with the square of
// your hand's speed: a fast pull moves you far, bringing your arms back slowly
// hardly pulls you back at all.
const SWIM = { sink: 0.35, drag: 1.25, push: 1.8, min: 0.45, max: 4.6 };
// Build 158: the ocean swims much easier: less drag, a stronger pull, even slow strokes count, a higher top speed.
// Build 160: and like real swimming, PULLING the water back pushes you forward hard, while bringing
// your arms forward again (the recovery) hardly pushes you back at all (recover: 0.12 of the push).
// Build 161: the ocean swims LIKE WALKING: push the water back with your arms exactly like pushing off the
// ground, and your body moves with your hand (1 to 1, a bit boosted), then glides on. Reaching forward again does nothing.
const OCEAN_SWIM = { sink: 0.12, drag: 0.9, max: 9, walk: 1.6 };
// Walking-style swimming: each hand's movement (minus any part going the way you face: that's reaching forward)
// is the speed the water pushes you at, the opposite way. Your speed is raised to at least that (never lowered),
// so a stroke moves you just like a push off the ground and you keep gliding between strokes.
function swimWalk(dt, handLocals, S) {
  const f = _swimF.set(0, 0, -1).applyAxisAngle(_swimUp, new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y);
  handLocals.forEach((h, i) => {
    if (!h) { swimPrev[i] = null; return; }
    const prev = swimPrev[i];
    if (prev && !loco.hands[i].contact) {
      const v = _swimV.copy(h).sub(prev).divideScalar(Math.max(dt, 1e-4));
      if (v.length() < 10) {
        const along = v.dot(f); if (along > 0) v.addScaledVector(f, -along);   // reaching forward: no push
        const push = v.multiplyScalar(-S.walk), sp = push.length();
        if (sp > 0.25) { const dir = push.divideScalar(sp), cur = loco.velocity.dot(dir); if (sp > cur) loco.velocity.addScaledVector(dir, (sp - cur) * Math.min(1, dt * 14)); }
      }
    }
    swimPrev[i] = h.clone();
  });
  if (loco.velocity.length() > S.max) loco.velocity.setLength(S.max);
}
const _swimV = new THREE.Vector3();
const swimPrev = [null, null], _swimF = new THREE.Vector3(), _swimUp = new THREE.Vector3(0, 1, 0);
function swimStroke(dt, handLocals, S = SWIM) {
  if (S.walk) return swimWalk(dt, handLocals, S);
  handLocals.forEach((h, i) => {
    if (!h) { swimPrev[i] = null; return; }
    const prev = swimPrev[i];
    if (prev && !loco.hands[i].contact) {
      const v = h.clone().sub(prev).divideScalar(Math.max(dt, 1e-4));
      const sp = v.length();
      if (sp > S.min && sp < 12) {
        if (S.recover != null) {   // the part of the hand's movement that goes the way you're facing is the recovery
          const f = _swimF.set(0, 0, -1).applyAxisAngle(_swimUp, new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y);
          const along = v.dot(f);
          if (along > 0) v.addScaledVector(f, -along * (1 - S.recover));
        }
        loco.velocity.addScaledVector(v, -S.push * sp * dt);
      }
    }
    swimPrev[i] = h.clone();
  });
  if (loco.velocity.length() > S.max) loco.velocity.setLength(S.max);
}
// The rusty elevator at the end of the hub's hallway (build 93).
const hubLiftE = false && hub && !TEST_ROOM ? buildLift(   // build 154: no hallway elevator (the caves are down the dark shaft)
  hub.group, { x: hub.schoolLift.x, z: hub.schoolLift.z, dir: [-1, 0], awayY: -10, inText: 'ELEVATOR: STAND INSIDE TO GO DOWN', offset: HUB_ORIGIN }) : null;
const hubLift = hubLiftE ? new Lift(hubLiftE, { sound, pulseBoth: (a, b) => pulseBoth(a, b), moveBy: (dy) => shiftPlayer(0, dy, 0) }) : null;
function backToHubLift() {
  leaveSalv(); goHub(true);   // (build 154: the elevator up from the mines brings you back to the hub spawn)
  hud.announce(['GOING UP...', 'Back to the hub'], 4, '#60ff90');
}
// Move the player (and anything their hands hold on to) without a fade.
function shiftPlayer(dx, dy, dz) { const v = new THREE.Vector3(dx, dy, dz); loco.rig.add(v); for (const h of loco.hands) if (h.contact) h.anchor.add(v); rig.position.copy(loco.rig); }
let mineSaved = null, hubLiftNear = false;
function goMine(fall = false) {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();
  showSurvivalPlaces(false);
  gameState = 'mine';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  world = mineWorld.map; grid = null;   // so its lights tick
  showPlace(null);
  if (!mineSaved) mineSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  setFog(...mineWorld.def.fog);
  loco.boxes = mineWorld.colliders();
  mine.enter(fall);
  if (fall) { loco.velocity.set(0, -14, 0); hud.announce(['THE CAVES', 'You fell a long, long way down...'], 4, '#ffb060'); }
}
// (Called whenever you go somewhere else.)
function leaveSalv() {
  if (!mine?.active) return;
  mine.leave();
  world = worlds.backrooms1; grid = grids.backrooms1;
  if (mineSaved) { setFog(mineSaved.near, mineSaved.ffar); scene.fog.color.setHex(mineSaved.color); scene.background.copy(scene.fog.color); mineSaved = null; }
}
// Level ups (salvage XP, escapes): perks and monsters it unlocked.
function levelUp(ups) {
  const last = ups[ups.length - 1];
  const perks = ups.flatMap((u) => u.perks);
  const mons = ups.flatMap((u) => unlockedByLevel(u.level));
  sound.chime(); setTimeout(() => sound.chime(), 250); pulseBoth(1, 300);
  hud.announce([`LEVEL UP! LEVEL ${last.level}`, ...perks.slice(0, 2).map((p) => `NEW PERK: ${p.name}`)], 5, '#ffd020');
  if (mons.length) setTimeout(() => hud.announce(['NEW MONSTER UNLOCKED!', `${mons[0].name}`, mons[0].ability], 6, '#ff5040'), 5200);
  refreshMonsterRooms();
}

// ---- Monster vs Monster ------------------------------------------------------------
const mvm = TEST_ROOM ? null : new Mvm(mvmWorld, {
  hud, sound, scene, pulse: (i, s, ms) => pulse(i, s, ms),
  earn: (n, why) => earnCoins(n, why),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP, p.z)); loco.respawn(); },
  goHub: () => goHub(),
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
  players: () => (mpOn() ? [...remotes.values()].filter((r) => r.state === 'mvm' && r.seen).map((r) => ({ id: r.id, head: r.head })) : []),
  setLook: (l) => setPlayerLook(l),
  makeSurvivor: (ci) => makeSurvivor(ci, SIZE.survivor),
  makeMonster: (look) => makeMonsterModel(look, SIZE.monster),
  // caught: a growl, a rumble and a quick red flash (not the full jump scare: it happens a lot here)
  caughtFx: () => { sound.growl(); pulseBoth(1, 500); deathFx.material.color.setHex(0x8a0000); deathFade = 0.5; },
  onEvent: (ev) => { if (ev === 'win') addWin('mvm'); },
});
net.on('mv', (m) => mvm?.onMessage(m));
let mvmSaved = null;
function goMvm() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();
  showSurvivalPlaces(false);
  leaveElev();
  gameState = 'mvm';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = mvmWorld.colliders;
  showPlace(null);
  if (!mvmSaved) mvmSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  setFog(4, 30); scene.fog.color.setHex(0x0a0608); scene.background.copy(scene.fog.color);
  mvm.enter();
}
function leaveMvm() {
  leaveElev();
  if (!mvm?.active) return;
  mvm.leave();
  if (mvmSaved) { setFog(mvmSaved.near, mvmSaved.ffar); scene.fog.color.setHex(mvmSaved.color); scene.background.copy(scene.fog.color); mvmSaved = null; }
}
// ---- The haunted elevator ----------------------------------------------------------
const elev = TEST_ROOM ? null : new Elevator(elevWorld, {
  hud, sound, scene, pulse: (i, s, ms) => pulse(i, s, ms),
  earn: (n, why) => earnCoins(n, why),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP, p.z)); loco.respawn(); },
  goHub: () => goHub(),
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
  players: () => (mpOn() ? [...remotes.values()].filter((r) => r.state === 'elev' && r.seen).map((r) => ({ id: r.id, head: r.head })) : []),
  setBoxes: (b) => { if (gameState === 'elev') loco.boxes = b; },
  setFog: (n, f) => { if (gameState === 'elev') setFog(n, f); },
  makeMonster: (look, size) => makeMonsterModel(look, size),
  caughtFx: () => { sound.growl(); pulseBoth(1, 500); deathFx.material.color.setHex(0x8a0000); deathFade = 0.5; },
  onBest: (fl) => {
    if (!saveBest('elev', fl)) return;
    hud.toast(`NEW BEST: FLOOR ${fl}`);
    if (boardOnline()) submitScore('elev', myName, fl).then(() => refreshBoard()).catch(() => {}); else play?.drawBoard();
  },
});
net.on('el', (m) => elev?.onMessage(m));
let elevSaved = null;
function goElev() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();
  showSurvivalPlaces(false);
  gameState = 'elev';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = elevWorld.colliders;
  showPlace(null);
  if (!elevSaved) elevSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  scene.fog.color.setHex(0x050303); scene.background.copy(scene.fog.color);
  elev.enter();
}
function leaveElev() {
  leaveGrav();
  if (!elev?.active) return;
  elev.leave();
  if (elevSaved) { setFog(elevSaved.near, elevSaved.ffar); scene.fog.color.setHex(elevSaved.color); scene.background.copy(scene.fog.color); elevSaved = null; }
}
// ---- Gravity Tag (no gravity, always infection) -------------------------------------
const grav = TEST_ROOM ? null : new GravTag(gravWorld, {
  hud, sound, scene, pulse: (i, s, ms) => pulse(i, s, ms),
  earn: (n, why) => earnCoins(n, why),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y - 1.5, p.z)); loco.respawn(); },
  goHub: () => goHub(),
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
  players: () => (mpOn() ? [...remotes.values()].filter((r) => r.state === 'grav' && r.seen).map((r) => ({ id: r.id, head: r.head })) : []),
  setLook: (l) => setPlayerLook(l),
  // monsters push off a bit harder (they have to catch up)
  setMonsterMove: (on) => { loco.cfg.jumpMultiplier = on ? 1.45 : 1.25; loco.cfg.maxJumpSpeed = on ? 8.5 : 7.5; },
  makeSurvivor: (ci) => makeSurvivor(ci, SIZE.survivor),
  makeMonster: () => makeMonsterModel('pale', SIZE.monster),
  caughtFx: () => { sound.growl(); pulseBoth(1, 500); deathFx.material.color.setHex(0x8a0000); deathFade = 0.5; },
  onEvent: (ev) => { if (ev === 'win') addWin('grav'); },
});
net.on('gv', (m) => grav?.onMessage(m));
let gravSaved = null, gravStill = 0;
function goGrav() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();     // (also leaves Monster vs Monster, the elevator and Gravity Tag)
  showSurvivalPlaces(false);
  gameState = 'grav';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = gravWorld.colliders;
  showPlace(null);
  if (!gravSaved) gravSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex(), jm: loco.cfg.jumpMultiplier, js: loco.cfg.maxJumpSpeed };
  setFog(8, 55); scene.fog.color.setHex(0x05070c); scene.background.copy(scene.fog.color);
  grav.enter();
}
function leaveGrav() {
  leavePb();
  if (!grav?.active) return;
  grav.leave();
  loco.cfg.gravity = 9.8; loco.cfg.airDrag = 0; loco.cfg.minDrift = 0;
  if (gravSaved) { setFog(gravSaved.near, gravSaved.ffar); scene.fog.color.setHex(gravSaved.color); scene.background.copy(scene.fog.color); loco.cfg.jumpMultiplier = gravSaved.jm; loco.cfg.maxJumpSpeed = gravSaved.js; gravSaved = null; }
}
// ---- Paintball Wars (red vs blue, paintball guns with a real scope) ---------------
const pb = TEST_ROOM ? null : new Paintball(pbWorld, {
  hud, sound, scene, renderer, pulse: (i, s, ms) => pulse(i, s, ms),
  earn: (n, why) => earnCoins(n, why),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP, p.z)); loco.respawn(); },
  goHub: () => goHub(),
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
  players: () => (mpOn() ? [...remotes.values()].filter((r) => r.state === 'pb' && r.seen).map((r) => ({ id: r.id, head: r.head })) : []),
  makeSurvivor: (ci) => makeSurvivor(ci, SIZE.survivor),
  // hit: a splash of the other team's paint over your eyes
  splatFx: (hex) => { sound.beep(180, 0.12, 0.15, 'sawtooth'); pulseBoth(0.8, 200); deathFx.material.color.setHex(hex); deathFade = 0.45; },
  onEvent: (ev) => { if (ev === 'win') addWin('pb'); },
});
net.on('pb', (m) => pb?.onMessage(m));
let pbSaved = null;
function goPb() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();     // (also leaves Monster vs Monster, the elevator, Gravity Tag and Paintball)
  showSurvivalPlaces(false);
  gameState = 'pb';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = pbWorld.colliders;
  showPlace(null);
  if (!pbSaved) pbSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  setFog(40, 130); scene.fog.color.setHex(0xa8d4f4); scene.background.copy(scene.fog.color);   // build 80: a blue sky
  pb.enter();
}
function leavePb() {
  leaveCarn();
  if (!pb?.active) return;
  pb.leave();
  if (pbSaved) { setFog(pbSaved.near, pbSaved.ffar); scene.fog.color.setHex(pbSaved.color); scene.background.copy(scene.fog.color); pbSaved = null; }
}
// ---- Escape the Carnival (tickets, an original creepy clown, cages + levers) ----------
// The carnival and grandma's house run the same game (carnival.js); this is what they get from us.
const carnHost = (state, win) => ({
  hud, sound, scene, pulse: (i, s, ms) => pulse(i, s, ms),
  radioNoises: () => radioNoiseList,
  earn: (n, why) => earnCoins(n, why),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP, p.z)); loco.respawn(); },
  goHub: () => goHub(),
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
  players: () => (mpOn() ? [...remotes.values()].filter((r) => r.state === state && r.seen).map((r) => ({ id: r.id, head: r.head, yaw: r.yaw })) : []),
  setLook: (l) => setPlayerLook(l),
  setBoxes: (b) => { loco.boxes = b; },
  makeSurvivor: (ci) => makeSurvivor(ci, SIZE.survivor),
  caughtFx: () => { sound.growl(); pulseBoth(1, 700); deathFx.material.color.setHex(0x8a0000); deathFade = 0.9; },
  colorOf: (id) => (id === (net.id || 'me') ? myColor : remotes.get(id)?.color),
  // The clown's knife: the body is cut apart where they were caught and stays there
  // (blood, guts, a pool) until the next round.
  cutUp: (at, yaw, color, mine) => {
    if (!gore) return;
    const body = makeSurvivor(color ?? 0, SIZE.survivor);
    body.addTo(scene);
    body.update(0.016, at, _V(Math.sin(yaw), 0, Math.cos(yaw)), 0, 'walk');
    const piece = gore.tear(body, Math.random() < 0.5 ? 'head' : 'lower');
    gore.drop(piece, _V((Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2), 0.1);
    gore.drop(body.root, _V(-Math.sin(yaw) * 0.8, 0.4, -Math.cos(yaw) * 0.8), 0.02);
    const chest = at.clone().setY(at.y + 1.0);
    for (let k = 0; k < 3; k++) setTimeout(() => gore.splash(chest, 45, 2.6, _V(-Math.sin(yaw + (k - 1) * 0.6), 0.3, -Math.cos(yaw + (k - 1) * 0.6)), 0.6), k * 130);   // three slashes
    gore.pool(at.clone().add(_V(Math.random() - 0.5, 0, Math.random() - 0.5)), 0.6, 4);
    if (mine) { gore.splash(loco.rig.clone().add(headLocal), 60, 1.8, null); }
  },
  clearGore: () => gore?.clear(),
  onEvent: (ev) => { if (ev === 'win') addWin(win); },
});
const carn = TEST_ROOM ? null : new Carnival(carnWorld, carnHost('carn', 'carn'));
const granny = TEST_ROOM ? null : new Carnival(grannyWorld, carnHost('granny', 'granny'), GRANDMA_LEVEL);
net.on('cv', (m) => carn?.onMessage(m));
net.on('gm', (m) => granny?.onMessage(m));
let carnSaved = null;
function goCarn() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();     // (also leaves every other mode)
  showSurvivalPlaces(false);
  gameState = 'carn';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = carnWorld.colliders;
  showPlace(null);
  if (!carnSaved) carnSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  setFog(1, 10); scene.fog.color.setHex(0x1a0c26); scene.background.copy(scene.fog.color);
  carn.enter();
}
function leaveCarn() {
  leaveGranny();
  if (!carn?.active) return;
  carn.leave();
  setPlayerLook('survivor');
  if (carnSaved) { setFog(carnSaved.near, carnSaved.ffar); scene.fog.color.setHex(carnSaved.color); scene.background.copy(scene.fog.color); carnSaved = null; }
}
// Escape Grandma's House (grandma.js): the carnival's game in an old dark house.
let grannySaved = null;
function goGranny() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();     // (also leaves every other mode)
  showSurvivalPlaces(false);
  gameState = 'granny';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = grannyWorld.colliders;
  showPlace(null);
  if (!grannySaved) grannySaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  setFog(1, 12); scene.fog.color.setHex(0x0c0806); scene.background.copy(scene.fog.color);
  granny.enter();
}
function leaveGranny() {
  leaveNv();
  if (!granny?.active) return;
  granny.leave();
  setPlayerLook('survivor');
  if (grannySaved) { setFog(grannySaved.near, grannySaved.ffar); scene.fog.color.setHex(grannySaved.color); scene.background.copy(scene.fog.color); grannySaved = null; }
}
// ---- NO VACANCY (build 100): door to door through a creepy inn, hide from the Howl ----
const nv = TEST_ROOM ? null : new NoVacancy(scene, {
  sound, hud, pulseBoth: (s, ms) => pulseBoth(s, ms),
  teleport: (p) => { frozenAt = null; stunT = 0; loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP, p.z)); loco.respawn(); rig.position.copy(loco.rig); },
  setSpawn: (p) => loco.spawn.set(p.x, p.y + SPAWN_DROP, p.z),
  freeze: (p) => { frozenAt = p ? p.clone() : null; stunT = 0; if (p) { loco.rig.copy(p); loco.velocity.set(0, 0, 0); rig.position.copy(loco.rig); } },
  headHeight: () => headLocal.y,
  caughtFx: () => { sound.growl(); pulseBoth(1, 600); deathFx.material.color.setHex(0x8a0000); deathFade = 0.9; },
  earnCoins: (n, why) => earnCoins(n, why),
  addXp: (n) => { const ups = progress.addXp(n); if (ups.length) levelUp(ups); },
  goHub: () => goHub(),
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
});
net.on('nv', (m) => nv?.onNet(m));
let nvSaved = null;
function goNv() {
  clearAI();
  vents?.leave(0);
  if (survival?.active) survival.leave();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();     // (also leaves every other mode)
  showSurvivalPlaces(false);
  gameState = 'nvac';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  showPlace(null);
  if (!nvSaved) nvSaved = { near: scene.fog.near, ffar: scene.fog.far, color: scene.fog.color.getHex() };
  setFog(2, 16); scene.fog.color.setHex(0x0a0706); scene.background.copy(scene.fog.color);
  nv.enter();
  loco.boxes = nv.colliders();
}
function leaveNv() {
  if (!nv?.active) return;
  nv.leave();
  frozenAt = null;
  if (nvSaved) { setFog(nvSaved.near, nvSaved.ffar); scene.fog.color.setHex(nvSaved.color); scene.background.copy(scene.fog.color); nvSaved = null; }
}
// Another player's gun in their right hand (the hotel seeker, or a paintball gun).
function updateRemoteGun(remote, on) {
  if (!on) { if (remote.gunModel) remote.gunModel.visible = false; return; }
  const kind = remote.state === 'pb' ? `pb:${remote.pbTeam || ''}` : 'shotgun';
  if (remote.gunModel && remote.gunKind !== kind) { scene.remove(remote.gunModel); remote.gunModel = null; }
  if (!remote.gunModel) { remote.gunModel = kind === 'shotgun' ? makeShotgunModel() : makeMarkerModel(remote.pbTeam === 'b' ? 0x2a6aff : 0xff2a2a); remote.gunKind = kind; scene.add(remote.gunModel); }
  const h = remote.shownHands?.[1] || remote.shownHead;
  remote.gunModel.visible = true;
  remote.gunModel.position.copy(h);
  remote.gunModel.rotation.set(0, remote.yaw || 0, 0);
}

// ---- The Forest ---------------------------------------------------------------------
const forest = TEST_ROOM ? null : new Forest({
  scene, camera, hud, sound, loco, pulse, pulseBoth, world: forestWorld, mic,
  radioNoises: () => radioNoiseList,
  setFog,
  jumpScare(after, skin) { scare.done = false; if (skin) scareSkin = skin; jumpScare(after); },
  goHub: () => goHub(),
  earnCoins: (n, why) => earnCoins(n, why),
  handRadius: () => loco.cfg.handRadius,
  makePrisoner: () => makeSurvivor(Math.floor(Math.random() * MONKEY_COLORS.length), SIZE.survivor),
  mp: {
    on: () => mpOn(),
    id: () => net.id,
    send: (m) => net.send(m),
    name: (id) => remoteName(id),
    players: () => [...remotes.values()].filter((r) => r.state === 'forest' && !r.dead).map((r) => ({ id: r.id, name: r.name, head: r.head, voice: r.voice || 0 })),
  },
});
for (const t of ['fo_form', 'fo_cancel', 'fo_join', 'fo_unjoin', 'fo_go', 'fo_m', 'fo_key', 'fo_open', 'fo_dead', 'fo_end']) {
  net.on(t, (m) => forest?.onMessage(m));
}
function goForest() {
  clearAI();
  if (survival?.active) survival.leave();
  leaveHotel();
  leaveLab();
  leaveMvm();
  showSurvivalPlaces(false);
  gameState = 'forest';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = forestWorld.colliders;
  showPlace(null);
  forest.enter();
}
// ---- Escape the Monsters (one portal -> 10 s -> vote room -> the mode) ---------------
const escQ = TEST_ROOM ? null : new EscapeQueue(escRoom, escSpot, {
  send: (m) => { if (mpOn()) net.send(m); },
  myId: () => net.id || 'me',
  sound, hud,
  pulse: (s, ms) => pulseBoth(s, ms),
  enter: () => goEscRoom(),
  teleport: (p) => { loco.setSpawn(new THREE.Vector3(p.x, SPAWN_DROP, p.z)); rig.position.copy(loco.rig); },
  go: (id) => ({ forest: goForest, carn: goCarn, granny: goGranny, nvac: goNv })[id]?.(),
  goHub: () => goHub(),
});
net.on('eb', (m) => { if (gameState === 'hub' || gameState === 'evote') escQ?.onMessage(m); });
net.on('ev', (m) => { if (gameState === 'evote') escQ?.onMessage(m); });
function goEscRoom() {
  clearAI();
  vents?.leave(0);
  gameState = 'evote';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = escRoom.colliders;
  showPlace(null);
  setFog(9, 30);
}
function goSurvival() {
  clearAI();
  if (forest?.active) forest.leave();
  leaveHotel();
  leaveLab();
  leaveMvm();
  gameState = 'survival';
  sound.stopSiren();
  scrolls.clear();
  useMap(null);
  loco.boxes = [...station.colliders, ...itemRoom.colliders, ...worlds.hospital.colliders];
  showPlace(null);
  survival.enterStation();
}

// mp: { roles: {id: role}, spots } for a multiplayer round. local: play solo
// even though you're connected (nobody else in the lobby).
function startRound(setup, mp = null, local = false) {
  resetRoundStats();   // build 137
  setup = mapRules(setup);
  if (!mp && !local && mpOn() && net.isHost) return hostStartRound(setup);
  clearAI();
  world.setMode('normal');
  useMap(setup.map?.id || 'backrooms1');
  loco.boxes = world.colliders;
  showPlace(null);
  roundSetup = setup;
  infection = !!mp && setup.mode?.id === 'infection';
  hideMode = setup.theme?.id === 'hide';
  mimic = !!mp && setup.mode?.id === 'mimic';
  mimicOf = null; mimicIdx = -1; mimicCool = 0;
  challenge('round');
  const survivorCount = mp ? Object.values(mp.roles).filter((r) => r === 'survivor').length : 1;
  round.reset(survivorCount, setup.theme.id);
  if ((hideMode || mimic) && grid) decoys = placeDecoys(scene, grid, setup.seed ?? Math.floor(Math.random() * 1e9));
  gameState = 'round';
  setFog(...(world.def?.fog || [3, 16]));   // the Playplace sees further (build 83)
  for (const w of Object.values(worlds)) { w.setBright?.(false); w.setDim?.(false); }
  if (!litRound()) { world.setDim?.(true); if (world.def?.fog) setFog(5, 18); }           // DARK: the old dark round (the Playplace too)
  else if (!world.def?.flicker) { setFog(30, 110); world.setBright?.(true); }             // normal lighting: see right down the halls (the Playplace keeps its flicker)
  world.setMode('normal');
  sound.stopSiren();
  releaseIn = MONSTER_RELEASE_DELAY;
  if (mp) {
    // Real players on both sides. No AI.
    roundPlayers = new Map(Object.entries(mp.roles));
    role = mp.roles[net.id];
    setPlayerLook(role);
    if (round.theme === 'locate') scrolls.spawn(mp.spots.map((i) => world.scrollSpots[i]), world.def.keys ? 'key' : 'scroll');
    else scrolls.clear();
    const monsterIds = [...roundPlayers].filter(([, r]) => r === 'monster').map(([id]) => id);
    const names = (ids) => ids.map((id) => (id === net.id ? 'YOU' : remoteName(id))).join(' + ');
    if (role === 'survivor') {
      loco.setSpawn(randomSpawn());
      const goal = round.theme === 'locate' ? `Find ${round.needed} ${ITEM().many.toLowerCase()}, then escape` : round.theme === 'hide' ? 'HIDE! A/X turns you into a prop' : 'Survive for 2:30';
      if (infection) hud.announce(['INFECTION!', `${names(monsterIds)} is infected`, 'One touch and you turn into a monster', `Last humans standing win ${INFECT_COINS} coins`], 6, '#8aff60');
      else if (mimic) hud.announce(['MIMIC!', 'One of you is secretly the monster', 'It can look like ANY of you, or a prop', "Touch someone you don't trust:", 'if it is the Mimic, it is stunned. RUN!'], 7, '#ff8040');
      else hud.announce(['YOU ARE A SURVIVOR', goal, seesRound() ? "IT SEES YOU: freeze and it can't see you" : `${monsterIds.length > 1 ? 'MONSTERS' : 'MONSTER'}: ${names(monsterIds)}`], 5, '#f2e6b0');
    } else {
      const k = monsterIds.indexOf(net.id);
      if (mimic) {
        // Build 127: the Mimic starts with the survivors, looking just like itself. Nobody knows.
        loco.setSpawn(randomSpawn());
        mimicOf = net.id; mimicIdx = 0; mimicTf = 0;
        setPlayerLook('survivor');
        hud.announce(['YOU ARE THE MIMIC', 'You look like yourself. Nobody knows!', 'B/Y: TRANSFORM into the monster and grab them', 'A/X: copy someone else (or a prop)', 'If they touch you first, you are stunned'], 8, '#ff8040');
      } else {
        loco.setSpawn(world.monsterSpawn.clone().add(DROP).add(new THREE.Vector3(k * 1.2, 0, 0)));
        frozenAt = loco.rig.clone();
      }
      if (mimic) { /* announced above */ }
      else if (infection) hud.announce(['YOU ARE PATIENT ZERO', `${survivorCount} survivor${survivorCount === 1 ? '' : 's'} to infect`, 'Just TOUCH them with a hand'], 6, '#8aff60');
      else hud.announce(['YOU ARE THE MONSTER', `${survivorCount} survivor${survivorCount === 1 ? '' : 's'} to catch`, seesRound() ? 'IT SEES YOU: you only see them when they MOVE' : 'Grab them, then rip them apart'], 6, '#ff5040');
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
      const model = world.def.monsterLook ? makeMonsterModel(world.def.monsterLook, monsterSize()) : makeMonsterModel('pale', SIZE.monster);
      if (world.def.monsterLook) scareSkin = world.def.monsterLook;
      model.addTo(scene);
      monsters.push({ ai: new MonsterAI(grid, start), model, skitter: sound.attachSkitter(model.root) });
      giveAISaw(monsters[monsters.length - 1]);
    }
    if (round.theme === 'locate') scrolls.spawn(pickScrollSpots(world.scrollSpots, round.needed), world.def.keys ? 'key' : 'scroll');
    else scrolls.clear();
    const goal = round.theme === 'locate' ? `Find ${round.needed} ${ITEM().many.toLowerCase()}, then escape` : round.theme === 'hide' ? 'HIDE! A/X turns you into a prop' : 'Survive for 2:30';
    hud.announce(['YOU ARE A SURVIVOR', goal, seesRound() ? 'IT SEES YOU: stand still and it loses you' : 'DO NOT let the monster touch you'], 5, '#f2e6b0');
  } else {
    // You are the monster: start at the monster spawn, held until released.
    loco.setSpawn(world.monsterSpawn.clone().add(DROP));
    frozenAt = loco.rig.clone();
    const model = makeSurvivor(Math.floor(Math.random() * MONKEY_COLORS.length), SIZE.survivor);
    model.addTo(scene);
    bot = { ai: new SurvivorAI(grid, spawnPoint()), model, held: false, stun: 0 };
    // The AI can't climb, so its scrolls are on the floor.
    if (round.theme === 'locate') scrolls.spawn(pickScrollSpots(world.scrollSpots.filter((sp) => !sp.high), round.needed), world.def.keys ? 'key' : 'scroll');
    else scrolls.clear();
    hud.announce(seesRound() ? ['YOU ARE THE MONSTER', 'IT SEES YOU: the survivor is invisible', 'when it stands still. Watch for movement'] : ['YOU ARE THE MONSTER', 'Grab the survivor (trigger), pull off', 'its head or rip it in half with your other hand'], 6, '#ff5040');
  }
}
const COUNTDOWN_PLUS_RELEASE = () => Math.ceil(round.countdown + releaseIn);

// A monster caught a survivor. You're the survivor: victim is null. You're
// the monster: victim is who you killed (the AI survivor or another player).
let iJustDied = false;
function killSurvivor(how = 'touch', victim = null) {
  if (role === 'survivor') {
    if (myDead || myOut) return;
    const ev = round.killed();
    if (!ev.length) return;
    myDead = true;
    beingHeldBy = null;
    killHow = how;
    leaveMyBody(how);
    startReplayAfterScare();   // build 139
    if (how !== 'beaten') jumpScare();
    if (scare.t < 0) deathFade = 1; // (already scared when grabbed)
    loco.velocity.set(0, 0, 0);
    if (ev.length === 1) { // others are still alive: watch them
      const msg = () => hud.announce(['YOU ARE A GHOST', 'Hold a trigger to fly where you point', 'A/X: flicker the lights · B/Y: BOO', 'Swing through body parts to knock them'], 6, '#bfe6ff');
      if (scare.t >= 0) scare.after = msg; else msg();
    }
    iJustDied = true;
    handleEvents(ev);
    iJustDied = false;
    return;
  }
  dropDamage(victim || bot);   // its health bar and bruises go with it (build 105)
  const ev = round.killed();
  if (!ev.length) return;
  earnCoins(COINS.kill, 'KILL'); rs.kills++;
  challenge('kill');
  killHow = how;
  sound.screech();
  pulseBoth(1, 300);
  if (victim?.id) {
    victim.dead = true; victim.held = false;
    arms.addBody(victim.id, victim.model);
    victim.model = null; // its body is now in your hands (see grab.carried)
    net.send({ t: 'killed', v: victim.id, how });
  } else bot = null; // its body is now in your hands (see grab.carried)
  if (ev.length === 1) hud.announce(['GOT ONE!', `${round.alive} survivor${round.alive === 1 ? '' : 's'} left`], 3, '#ff5040');
  handleEvents(ev);
}

// Torn apart by a monster player: your own body (torn the same way) stays
// where you died, so you see it while you watch the rest of the round.
function leaveMyBody(how) {
  if (how !== 'head' && how !== 'half' && how !== 'beaten' && how !== 'impale') return;
  const body = makeSurvivor(myCode(), SIZE.survivor);
  body.addTo(scene);
  for (const k of [0, 1]) body.setArm(k, arms.mine[k]);
  arms.addBody(net.id || 'me', body);
  const p = loco.rig.clone().add(headLocal);
  p.y = gore.floorUnder(p);
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  body.update(0.016, p, _V(-Math.sin(yaw), 0, -Math.cos(yaw)), 0, 'walk');
  if (how === 'beaten' || how === 'impale') { gore.drop(body.root, _V(0, how === 'impale' ? 1.2 : 0.3, 0), 0.02); return; }   // beaten / impaled: the whole body falls
  const piece = gore.tear(body, how === 'head' ? 'head' : 'lower');
  gore.drop(piece, _V((Math.random() - 0.5) * 1.5, 1.2, (Math.random() - 0.5) * 1.5), how === 'head' ? 0.15 : 0.02);
  gore.drop(body.root, _V(0, 0.3, 0), 0.02);
}

// You went through the open gate.
function iEscaped() {
  if (myOut || myDead) return;
  const ev = round.escaped();
  if (!ev.length) return;
  myOut = true;
  if (mpOn() && roundPlayers) net.send({ t: 'escaped' });
  // Count it: escapes unlock new monsters.
  const unlocked = addEscape();
  earnCoins(COINS.escape, 'ESCAPED');
  const xpUps = progress.addXp(ESCAPE_XP);   // build 88: escapes give a little XP too
  if (xpUps.length) setTimeout(() => levelUp(xpUps), 3000);
  challenge('escape');
  refreshMonsterRooms();
  if (unlocked.length) setTimeout(() => hud.announce(['NEW MONSTER UNLOCKED!', `LEVEL ${unlocked[0].level}: ${unlocked[0].name}`, unlocked[0].ability], 6, '#ff5040'), 5200);
  if (!ev.some((e) => e.type === 'won')) hud.announce(['YOU ESCAPED!', `Waiting for ${round.alive} more...`], 5, '#60ff80');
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

// Disguises: A/X = become a prop (again = the next prop), B/Y = turn back.
function updateDisguise(dt, live) {
  decoys?.update(dt);
  disguiseCool = Math.max(0, disguiseCool - dt);
  const me = role === 'survivor' && !myDead && !myOut && live;
  const on = pressed(0, BTN.ax) || pressed(1, BTN.ax), off = pressed(0, BTN.by) || pressed(1, BTN.by);
  if (me) {
    if (on && !disguiseLatch.on) {
      if (disguiseCool > 0) hud.announce([`DISGUISE IN ${Math.ceil(disguiseCool)}s`], 1, '#ff6050');
      else {
        if (disguise < 0) challenge('disguise');
        disguise = disguise < 0 ? Math.floor(Math.random() * PROPS.length) : (disguise + 1) % PROPS.length;
        hud.announce([`YOU ARE A ${PROPS[disguise].name}`, 'Stand still! Moving gives you away', 'A/X: change · B/Y: turn back'], 3, '#f2e6b0');
        sound.whoosh(); pulseBoth(0.4, 80);
      }
    }
    if (off && !disguiseLatch.off && disguise >= 0) { disguise = -1; hud.announce(['YOU TURNED BACK'], 1.5, '#f2e6b0'); }
  } else if (!(mimic && role === 'monster')) disguise = -1;
  disguiseLatch.on = on; disguiseLatch.off = off;
  // You see your own prop around your feet.
  if (myProp && myProp.idx !== disguise) { myProp.removeFrom(scene); myProp = null; }
  if (!myProp && disguise >= 0) { myProp = makeProp(disguise); myProp.idx = disguise; myProp.addTo(scene); }
  if (myProp) {
    const head = loco.rig.clone().add(headLocal);
    const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
    const floor = gore.floorUnder(head);
    myProp.update(dt, head.clone().setY(floor), _V(-Math.sin(yaw), 0, -Math.cos(yaw)));
    // Keep it below your eyes, or you'd be looking at the inside of it.
    myProp.root.scale.set(1, Math.max(0.2, Math.min(1, (head.y - floor - 0.3) / myProp.height)), 1);
  }
  // The monster pokes props: real ones wobble, a disguised player is found.
  if (role !== 'monster' || !live) return;
  const c = new THREE.Vector3();
  for (let i = 0; i < 2; i++) {
    if (!handLocals[i]) continue;
    const hp = loco.hands[i].visual;
    for (const r of remotes.values()) {
      if (!(r.disguise >= 0) || !r.model?.isProp || r.model.center(c).distanceTo(hp) > REVEAL_RANGE) continue;
      net.send({ t: 'reveal', v: r.id });
      r.disguise = -1; r.revealUntil = performance.now() + 700;
      sound.growl(); pulse(i, 1, 200);
      hud.announce(['FOUND ONE!', `It was ${remoteName(r.id)}`], 2, '#ff5040');
    }
    decoys?.bumpAt(hp);
  }
}
net.on('reveal', (m) => {
  if (!inMyRound(m)) return;
  if (m.v === net.id) {
    if (disguise < 0) return;
    disguise = -1; disguiseCool = DISGUISE_COOLDOWN;
    frozenAt = loco.rig.clone(); stunT = REVEAL_STUN;
    sound.screech(); pulseBoth(1, 300);
    hud.announce(['FOUND YOU!', 'RUN!'], 2, '#ff3030');
  } else {
    const r = remotes.get(m.v);
    if (r) { r.disguise = -1; r.revealUntil = performance.now() + 700; }
  }
});
// ---- MIMIC mode (build 99) -----------------------------------------------
const mimicDisguised = () => mimic && role === 'monster' && (!!mimicOf || disguise >= 0);
function mimicTurnBack(loud) {
  if (!mimicDisguised()) return;
  mimicOf = null; disguise = -1; mimicIdx = -1; mimicTf = 0;
  if (playerLook !== 'monster') setPlayerLook('monster');
  if (loud) { net.send({ t: 'mimback' }); sound.growl(); pulseBoth(0.8, 200); }
}
// The transformation: frozen to the spot, shaking and growing from your own size
// to the monster's, then a burst into your real form (everyone sees it: 'mimtf').
function startMimicTf() {
  mimicTf = MIMIC_TF;
  frozenAt = loco.rig.clone();
  net.send({ t: 'mimtf' });
  sound.moan(); sound.slide(MIMIC_TF * 0.9);
  hud.announce(['TRANSFORMING...'], MIMIC_TF, '#ff5040');
}
function updateMimicTf(dt) {
  if (mimicTf <= 0) return;
  mimicTf = Math.max(0, mimicTf - dt);
  const u = 1 - mimicTf / MIMIC_TF, e = u * u * (3 - 2 * u);
  // grow from survivor size to monster size (with a shudder), the body sinking into it
  const s = THREE.MathUtils.lerp(SIZE.survivor, monsterSize(), e) * (1 + Math.sin(u * 40) * 0.025 * u) * (tinyNow ? TINY : 1);
  rig.scale.setScalar(s); playerSize = s; loco.cfg.bodyLength = baseBodyLength * s;
  if (Math.random() < dt * 14) pulse(Math.random() < 0.5 ? 0 : 1, 0.3 + 0.7 * u, 40);
  if (mimicTf > 0) return;
  mimicTurnBack(true);
  frozenAt = null;
  sound.screech(); pulseBoth(1, 350);
  if (!blurSaved && scene.fog) blurSaved = { near: scene.fog.near, far: scene.fog.far, color: scene.fog.color.clone() };
  blurT = 0.6;    // a quick smear as you burst out
  screamLatch = true;
  hud.announce(['REAL FORM', 'GRAB THEM!'], 1.8, '#ff3030');
}
function updateMimic(dt, live) {
  if (!mimic) return;
  mimicCool = Math.max(0, mimicCool - dt);
  if (role === 'monster') {
    const on = pressed(0, BTN.ax) || pressed(1, BTN.ax), off = pressed(0, BTN.by) || pressed(1, BTN.by);
    if (!live || myDead) { mimicTurnBack(false); mimicLatch.on = on; mimicLatch.off = off; return; }
    // The forms: every survivor still alive, then every prop.
    const forms = [{ id: net.id }];   // build 127: yourself first (how you start)
    for (const [id, r] of roundPlayers || []) if (r === 'survivor' && remotes.get(id) && !remotes.get(id).dead && !remotes.get(id).out) forms.push({ id });
    for (let k = 0; k < PROPS.length; k++) forms.push({ prop: k });
    updateMimicTf(dt);
    if (mimicTf > 0) { mimicLatch.on = on; mimicLatch.off = off; return; }
    if (on && !mimicLatch.on) {
      if (mimicCool > 0) hud.announce([`DISGUISE IN ${Math.ceil(mimicCool)}s`], 1, '#ff6050');
      else if (forms.length) {
        mimicIdx = (mimicIdx + 1) % forms.length;
        const f = forms[mimicIdx];
        mimicOf = f.id || null; disguise = f.prop ?? -1;
        setPlayerLook(mimicOf ? 'survivor' : 'monster');
        hud.announce(mimicOf ? [mimicOf === net.id ? 'YOU LOOK LIKE YOURSELF' : `YOU LOOK LIKE ${remoteName(mimicOf)}`, 'Act normal...', 'B/Y: TRANSFORM and GRAB'] : [`YOU ARE A ${PROPS[disguise].name}`, 'Stand still!', 'B/Y: TRANSFORM and GRAB'], 2.5, '#ff8040');
        sound.whoosh(); pulseBoth(0.4, 80);
      }
    }
    if (off && !mimicLatch.off && mimicDisguised()) {
      if (releaseIn > 0) hud.announce([`YOU CAN TRANSFORM IN ${Math.ceil(releaseIn)}s`, 'Blend in...'], 1.2, '#ff6050');
      else startMimicTf();
    }
    // The player you copied is gone (caught, out or left): turn back.
    if (mimicOf && !forms.some((f) => f.id === mimicOf)) mimicTurnBack(true);
    mimicLatch.on = on; mimicLatch.off = off;
    return;
  }
  // Survivors: touch someone you suspect. If it's the Mimic, it's stunned and shown.
  if (role !== 'survivor' || myDead || myOut) return;
  const c = new THREE.Vector3();
  for (let i = 0; i < 2; i++) {
    if (!handLocals[i]) continue;
    const hp = loco.hands[i].visual;
    decoys?.bumpAt(hp);
    for (const r of remotes.values()) {
      if (!r.model || roundPlayers?.get(r.id) !== 'monster' || !(r.mimicOf || r.disguise >= 0)) continue;
      const at = r.model.isProp ? r.model.center(c) : c.copy(r.shownHead).setY(r.shownHead.y - 0.35);
      if (at.distanceTo(hp) > (r.model.isProp ? REVEAL_RANGE : MIMIC_TOUCH)) continue;
      net.send({ t: 'unmask', v: r.id });
      r.mimicOf = null; r.disguise = -1; r.revealUntil = performance.now() + 900;
      sound.screech(); pulse(i, 1, 300);
      hud.announce(['IT WAS THE MIMIC!', 'It is stunned. RUN!'], 2.5, '#ff3030');
    }
  }
}
net.on('unmask', (m) => {
  if (!inMyRound(m)) return;
  if (m.v === net.id) {
    if (!mimicDisguised()) return;
    mimicTurnBack(false); mimicCool = MIMIC_COOLDOWN;   // (also ends a transformation)
    frozenAt = loco.rig.clone(); stunT = MIMIC_STUN;
    sound.screech(); pulseBoth(1, 400);
    hud.announce(['FOUND OUT!', `${remoteName(m.f)} touched you`, `Stunned for ${MIMIC_STUN} seconds`], 2.5, '#ff3030');
  } else {
    const r = remotes.get(m.v);
    if (r) { r.mimicOf = null; r.disguise = -1; r.revealUntil = performance.now() + 900; r.tfUntil = 0; }
    if (role === 'survivor') hud.announce([`${remoteName(m.f)} FOUND THE MIMIC!`, 'RUN!'], 2, '#ff3030');
  }
});
// The Mimic turned back into its real form: everyone near hears it.
net.on('mimtf', (m) => {
  if (!inMyRound(m)) return;
  const r = remotes.get(m.f);
  if (r) { r.tfAt = performance.now(); r.tfUntil = r.tfAt + MIMIC_TF * 1000; }
  if (r && r.head.distanceTo(loco.rig.clone().add(headLocal)) < 18) sound.moan(r.head);
});
net.on('mimback', (m) => {
  if (!inMyRound(m)) return;
  const r = remotes.get(m.f);
  // Build 127: it bursts out of its disguise.
  if (r && r.tfUntil) { r.tfUntil = 0; gore.splash(r.shownHead.clone(), 60, 3, null); gore.splash(r.shownHead.clone().setY(r.shownHead.y - 0.4), 40, 2, null); sound.screech(); }
  if (r && r.head.distanceTo(loco.rig.clone().add(headLocal)) < 14) { sound.growl(); hud.announce(['YOU HEAR SOMETHING CHANGE...'], 1.5, '#ff5040'); }
});
// An AI monster can't tell a still prop from a real one: it wanders between
// the props until you move (or it bumps right into you).
// CHASE AND RUN (build 134). The monster STALKS the map (creeping, drifting your way) until
// it SPOTS you (it can see you, or it hears you close by or running near it). Then it ROARS
// and a CHASE starts: it charges, faster and faster; chase music pounds and you get a burst
// of adrenaline (bigger arm-swing steps). Break its line of sight for a few seconds and it
// LOSES you: it runs to where it last saw you and searches around there, then goes back to
// stalking. It never forgets you for long: after a while out of sight it picks up your scent.
const CHASE = {
  see: 18, hear: 6, hearRun: 12, runSpeed: 3.2,   // spotting distances (m); you're 'running' above this speed (m/s)
  lose: 4.5, search: 7, scent: 28,                 // seconds out of sight before it loses you / searches / smells you
  stalk: 0.8, charge: 1.12, chargeMax: 1.32, ramp: 8,   // its speed while stalking / when a chase starts / after `ramp` s
  adrenaline: 1.22,                                // your step size while being chased
};
let chaseLevel = 0, chaseWas = false, chaseBeat = 0;
function nearCell(p, r) {
  for (let k = 0; k < 30; k++) {
    const a = Math.random() * Math.PI * 2, d = r * (0.3 + Math.random() * 0.7);
    const c = grid.cellOf(new THREE.Vector3(p.x + Math.cos(a) * d, p.y - 1.4, p.z + Math.sin(a) * d));
    if (grid.walkable(...c)) return grid.center(...c);
  }
  return randomSpawn();
}
function spots(m, headWorld) {
  const eye = _V(m.ai.pos.x, m.ai.pos.y + 1.6, m.ai.pos.z);
  const d = Math.hypot(headWorld.x - eye.x, headWorld.z - eye.z) + Math.max(0, Math.abs(headWorld.y - eye.y) - 2) * 3;
  if (d < CHASE.hear) return true;
  if (d < CHASE.hearRun && mySpeed > CHASE.runSpeed) return true;
  return d < CHASE.see && canSee(eye, headWorld);
}
function chaseTarget(m, headWorld, dt) {
  const c = m.ch || (m.ch = { mode: 'stalk', t: 0, unseen: 0, last: null, to: null, toT: 0 });
  const seen = role !== 'monster' && !myOut && spots(m, headWorld);
  c.t += dt;
  if (seen) {
    if (c.mode !== 'chase') { c.mode = 'chase'; c.t = 0; c.roar = true; }
    c.unseen = 0; c.last = headWorld.clone();
  } else c.unseen += dt;
  if (c.mode === 'chase' && c.unseen > CHASE.lose) { c.mode = 'search'; c.t = 0; c.to = c.last; c.toT = 0; }
  if (c.mode === 'search' && c.t > CHASE.search + 4) { c.mode = 'stalk'; c.t = 0; c.to = null; }
  if (c.mode === 'stalk' && c.unseen > CHASE.scent) { c.mode = 'search'; c.t = 0; c.unseen = CHASE.lose; c.to = nearCell(headWorld, 6); c.toT = 6; }   // it smells you
  const far = (p) => !p || Math.hypot(m.ai.pos.x - p.x, m.ai.pos.z - p.z) < 1;
  if (c.mode === 'chase') {
    const u = Math.min(1, c.t / CHASE.ramp);
    m.spdMul = CHASE.charge + (CHASE.chargeMax - CHASE.charge) * u;
    // still heading for where you were last seen (or heard) for a moment after you vanish
    return c.unseen > 0 ? c.last : headWorld;
  }
  if (c.mode === 'search') {
    m.spdMul = 1;
    c.toT -= dt;
    if (far(c.to) || c.toT < 0) { c.to = nearCell(c.last || headWorld, 7); c.toT = 5; }   // look around where it lost you
    return c.to;
  }
  // stalk: creep about, drifting towards you
  m.spdMul = CHASE.stalk;
  c.toT -= dt;
  if (far(c.to) || c.toT < 0) { c.to = Math.random() < 0.6 ? nearCell(headWorld, 14) : randomSpawn(); c.toT = 9; }
  return c.to;
}
// Every frame in a round: music, adrenaline, the RUN! warning and the heartbeat in your hands.
function updateChase(dt, headWorld, loose) {
  let lvl = 0, roar = false;
  if (loose && !hideMode && !seesRound() && role === 'survivor' && !myOut) for (const m of monsters) {
    const c = m.ch; if (!c || m.stun > 0) continue;
    if (c.roar) { roar = true; c.roar = false; }
    if (c.mode === 'chase') { const d = Math.hypot(headWorld.x - m.ai.pos.x, headWorld.z - m.ai.pos.z); lvl = Math.max(lvl, 0.35 + 0.65 * Math.max(0, 1 - d / CHASE.see)); }
    else if (c.mode === 'search') lvl = Math.max(lvl, 0.15);
  }
  chaseLevel += (lvl - chaseLevel) * Math.min(1, dt * (lvl > chaseLevel ? 6 : 1.2));
  if (chaseLevel < 0.03 && lvl === 0) chaseLevel = 0;
  sound.setChase?.(chaseLevel);
  const chased = lvl >= 0.35;
  if (roar) { sound.growl(); pulseBoth(1, 400); if (!chaseWas) hud.announce(['RUN!', "It's seen you"], 1.6, '#ff2020'); }
  if (role === 'survivor') loco.cfg.moveBoost = chased ? CHASE.adrenaline : 1;
  if (chased) { chaseBeat -= dt; if (chaseBeat <= 0) { pulseBoth(0.25 + 0.5 * chaseLevel, 60); chaseBeat = 0.75 - 0.35 * chaseLevel; } }
  // Build 137: count chases, track the closest call, reward escaping one.
  if (!myDead && !myOut && !['won', 'lost', 'countdown'].includes(round.state)) rs.alive += dt;
  if (chased) {
    if (!chaseWas) rs.chases++;
    for (const m of monsters) if (m.ch?.mode === 'chase') rs.chaseMin = Math.min(rs.chaseMin, Math.hypot(headWorld.x - m.ai.pos.x, headWorld.z - m.ai.pos.z));
  }
  if (chaseWas && !chased && lvl > 0 && !myDead) {
    rs.escaped++; rs.closest = Math.min(rs.closest, rs.chaseMin);
    if (rs.chaseMin < 3) { earnCoins(2, 'CLOSE CALL'); hud.announce(['CLOSE CALL!', `It was ${rs.chaseMin.toFixed(1)} m away. You lost it`], 2.2, '#ffd040'); sound.chime(); }
    else hud.announce(['YOU LOST IT', 'Keep moving. It\'s searching'], 2, '#ffb040');
    rs.chaseMin = Infinity;
  }
  chaseWas = chased;
  // red pulse round the edges of your view, beating with the heartbeat (no shaking: VR sickness)
  const beat = Math.pow(Math.max(0, Math.sin(performance.now() / 1000 * Math.PI * (1.6 + chaseLevel * 1.4))), 6);
  chaseFx.material.opacity = chaseLevel > 0.3 ? Math.min(0.75, (chaseLevel - 0.3) * (0.7 + 0.6 * beat)) : 0;
  chaseFx.visible = chaseFx.material.opacity > 0.01;
}

// ---- Build 137: ROUND STATS and the RESULTS BOARD (Be The Monster) -------------------------
const rs = { alive: 0, t0: 0, scrolls: 0, chases: 0, escaped: 0, closest: Infinity, chaseMin: Infinity, kills: 0, coins0: 0, board: null };
function resetRoundStats() {
  endReplay?.(); replay.buf = []; clearLastSurvivor();
  if (rs.board) { rs.board.parent?.remove(rs.board); rs.board = null; }
  Object.assign(rs, { alive: 0, t0: performance.now() / 1000, scrolls: 0, chases: 0, escaped: 0, closest: Infinity, chaseMin: Infinity, kills: 0, coins0: coins() });
}
const chaseFx = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 40, 128, 128, 128);
  gr.addColorStop(0, 'rgba(160,0,0,0)'); gr.addColorStop(0.55, 'rgba(160,0,0,0.25)'); gr.addColorStop(1, 'rgba(120,0,0,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  m.position.z = -0.3; m.renderOrder = 18; m.visible = false; camera.add(m);
  return m;
})();
function showResults(headWorld) {
  if (rs.board || !['won', 'lost'].includes(round.state) || hideMode || replay.pending || replay.panel) return;
  const won = round.state === 'won', mon = role === 'monster';
  const title = mon ? (won ? 'THEY GOT AWAY' : 'YOU WIN!') : won ? (myOut ? 'YOU ESCAPED!' : myDead ? 'YOUR TEAM WON' : 'YOU SURVIVED!') : 'THE MONSTER WINS';
  const good = mon ? !won : won;
  const secs = Math.round(rs.alive), time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const rows = mon
    ? [['ROUND TIME', time], ['SURVIVORS CAUGHT', String(rs.kills)], ['COINS EARNED', `+${Math.max(0, coins() - rs.coins0)}`]]
    : [['TIME ALIVE', time], [`${ITEM().many.toUpperCase()} FOUND`, String(rs.scrolls)], ['CHASES', `${rs.chases}  (escaped ${rs.escaped})`],
      ['CLOSEST CALL', Number.isFinite(rs.closest) ? `${rs.closest.toFixed(1)} m` : '-'], ['COINS EARNED', `+${Math.max(0, coins() - rs.coins0)}`]];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 680;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(12,6,14,0.92)'; g.fillRect(0, 0, 1024, 680);
  g.strokeStyle = good ? '#60ff80' : '#ff4040'; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 670);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = good ? '#60ff80' : '#ff5050'; g.font = 'bold 92px sans-serif'; g.fillText(title, 512, 95);
  g.font = '34px sans-serif'; g.fillStyle = '#c8b8d8'; g.fillText(MAP_NAME(), 512, 165);
  rows.forEach(([k, v], i) => {
    const y = 250 + i * 80;
    g.textAlign = 'left'; g.fillStyle = '#e8dcc8'; g.font = 'bold 44px sans-serif'; g.fillText(k, 90, y);
    g.textAlign = 'right'; g.fillStyle = '#ffd040'; g.fillText(v, 934, y);
  });
  g.textAlign = 'center'; g.font = '28px sans-serif'; g.fillStyle = '#a090b0'; g.fillText('Back to the lobby in a moment', 512, 645);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  board.renderOrder = 17;
  const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  board.position.copy(headWorld).addScaledVector(fwd, 1.8); board.position.y = headWorld.y;
  board.lookAt(headWorld.x, headWorld.y, headWorld.z);
  scene.add(board); rs.board = board;
  if (good) sound.chime(); else sound.sting?.(true);
}
const MAP_NAME = () => (world?.def?.name || '').toUpperCase();

// ---- Build 139: LAST SURVIVOR ---------------------------------------------------------------
// With 2+ survivors at the start, when only one is left the lights fade to a slow-pulsing blood
// red and the chase music gives way to a lonely drone with a ticking clock (for everyone).
const lastS = { on: false, k: 0 };
function updateLastSurvivor(dt, live) {
  const on = live && !infection && !hideMode && round.survivors > 1 && round.alive === 1;
  if (on && !lastS.on) {
    const meLast = role === 'survivor' && !myDead && !myOut;
    hud.announce(meLast ? ["YOU'RE THE LAST ONE LEFT", 'Everyone else is gone', 'It\'s just you and it now'] : role === 'monster' ? ['ONE LEFT', 'Finish it'] : ['ONE SURVIVOR LEFT', 'Help them: flicker the lights, BOO the monster'], 4, '#ff3030');
    sound.gong?.(0.6); pulseBoth(0.5, 500);
  }
  lastS.on = on;
  lastS.k += ((on ? 1 : 0) - lastS.k) * Math.min(1, dt * (on ? 0.7 : 2));
  if (!on && lastS.k < 0.01) lastS.k = 0;
  world?.setLast?.(lastS.k);
  sound.setLast?.(on ? 1 : 0);
}
function clearLastSurvivor() { lastS.on = false; lastS.k = 0; world?.setLast?.(0); sound.setLast?.(0); }

// ---- Build 139: DEATH REPLAY -----------------------------------------------------------------
// The last 2.5 s before you're caught are recorded (your head, hands and where the monster's
// eyes were). After the catch scare, a screen appears in front of you and plays it back in slow
// motion from the monster's eyes: your own monkey running, and it closing in.
const REPLAY_LEN = 2.5, REPLAY_SPEED = 0.65, _rpDir = new THREE.Vector3();
const replay = { buf: [], acc: 0, pending: null, panel: null, t: 0, cam: null, rt: null, body: null };
function killerEyes(head) {   // the nearest monster's eyes, AI or player
  let best = null, bd = 18;
  for (const m of monsters) {
    const d = Math.hypot(m.ai.pos.x - head.x, m.ai.pos.z - head.z);
    if (d < bd) { bd = d; best = _V(m.ai.pos.x, m.ai.pos.y + 1.05 * (m.model.size || SIZE.monster), m.ai.pos.z); }
  }
  for (const r of remotes.values()) if (r.look === 'monster' && r.model && !r.dead) {
    const d = Math.hypot(r.shownHead.x - head.x, r.shownHead.z - head.z);
    if (d < bd) { bd = d; best = r.shownHead.clone(); }
  }
  return best;
}
function recordReplay(dt, head) {
  if (role !== 'survivor' || myDead || myOut || !['survive', 'collect', 'escape'].includes(round.state)) return;
  replay.acc += dt;
  if (replay.acc < 0.05) return;
  replay.acc = 0;
  const eye = killerEyes(head);
  const dir = camera.getWorldDirection(_rpDir);
  replay.buf.push({ head: head.clone(), yaw: Math.atan2(-dir.x, -dir.z), hands: [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual.clone() : null)), eye, speed: mySpeed || 0 });
  if (replay.buf.length > REPLAY_LEN / 0.05) replay.buf.shift();
}
function startReplayAfterScare() {   // called when you die
  const frames = replay.buf.filter((f) => f.eye);
  replay.buf = [];
  if (frames.length < 10 || hideMode) return;
  replay.pending = frames;
  round.endTimer = Math.max(round.endTimer, 9);   // (keeps the round open long enough to watch it)
}
function updateReplay(dt, head) {
  if (replay.pending && scare.t < 0) {
    const frames = replay.pending; replay.pending = null;
    if (!replay.rt) {
      replay.rt = new THREE.WebGLRenderTarget(640, 400);
      replay.cam = new THREE.PerspectiveCamera(70, 1.6, 0.05, 60);
    }
    const c = document.createElement('canvas'); c.width = 640; c.height = 96;
    const g = c.getContext('2d'); g.fillStyle = '#120608'; g.fillRect(0, 0, 640, 96);
    g.fillStyle = '#ff4040'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u25CF REPLAY: HOW IT GOT YOU', 320, 50);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.18), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshBasicMaterial({ map: replay.rt.texture, transparent: true, depthTest: false, fog: false, toneMapped: false }));
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 1.03), new THREE.MeshBasicMaterial({ color: 0x2a0808, transparent: true, depthTest: false, fog: false }));
    label.position.y = 0.46; frame.position.set(0, 0.05, -0.002);
    for (const [o, ro] of [[frame, 22], [screen, 23], [label, 23]]) o.renderOrder = ro;   // above the death fade and blood
    const panel = new THREE.Group(); panel.add(frame, screen, label);
    const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    panel.position.copy(head).addScaledVector(fwd, 1.6); panel.lookAt(head.x, panel.position.y, head.z);
    scene.add(panel);
    replay.body = makeSurvivor(myCode(), SIZE.survivor); replay.body.addTo(scene); replay.body.root.visible = false;   // only drawn into the replay
    replay.frames = frames; replay.panel = panel; replay.t = 0;
  }
  if (!replay.panel) return;
  replay.t += dt * REPLAY_SPEED;
  const F = replay.frames, total = (F.length - 1) * 0.05;
  const u = Math.min(replay.t, total) / 0.05, i = Math.min(F.length - 2, Math.floor(u)), f = u - i, A = F[i], B = F[i + 1];
  const hd = A.head.clone().lerp(B.head, f), eye = A.eye.clone().lerp(B.eye, f), yaw = A.yaw + (B.yaw - A.yaw) * f;
  _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  const root = hd.clone().addScaledVector(_fwd, -MONKEY_HEAD.z); root.y -= MONKEY_HEAD.y;
  replay.body.update(dt * REPLAY_SPEED, root, _fwd.clone(), A.speed, 'walk');
  replay.body.reach?.(A.hands.map((h, k) => (h && B.hands[k] ? h.clone().lerp(B.hands[k], f) : null)));
  // the monster's eyes, with a slight hungry sway, staring at you; a red flash at the end
  replay.cam.position.copy(eye).add(_V(Math.sin(replay.t * 9) * 0.03, Math.sin(replay.t * 13) * 0.02, 0));
  replay.cam.lookAt(hd.x, hd.y - 0.1, hd.z);
  const dist = eye.distanceTo(hd);   // zoom like a lens so you always fill the shot
  replay.cam.fov = Math.max(22, Math.min(70, 2 * Math.atan(1.0 / Math.max(0.3, dist)) * 180 / Math.PI)); replay.cam.updateProjectionMatrix();
  replay.panel.children[1].material.color.setRGB(1, replay.t > total - 0.15 ? 0.3 : 1, replay.t > total - 0.15 ? 0.3 : 1);
  if (replay.t > total + 1.2) endReplay();
}
function renderReplay() {
  if (!replay.panel) return;
  const hidden = [];
  for (const m of monsters) if (m.model.root.visible) { m.model.root.visible = false; hidden.push(m.model.root); }   // (it's right where the camera is)
  for (const r of remotes.values()) if (r.look === 'monster' && r.model?.root.visible) { r.model.root.visible = false; hidden.push(r.model.root); }
  replay.panel.visible = false; replay.body.root.visible = true;
  const bloodWas = scareBlood.visible; scareBlood.visible = false;
  const xr = renderer.xr.enabled, rt0 = renderer.getRenderTarget();
  renderer.xr.enabled = false; renderer.setRenderTarget(replay.rt); renderer.render(scene, replay.cam);
  renderer.xr.enabled = xr; renderer.setRenderTarget(rt0);
  replay.panel.visible = true; replay.body.root.visible = false; scareBlood.visible = bloodWas;
  for (const o of hidden) o.visible = true;
}
function endReplay() {
  replay.pending = null;
  if (replay.panel) { scene.remove(replay.panel); replay.panel = null; }
  if (replay.body) { replay.body.root.parent?.remove(replay.body.root); replay.body = null; }
}

function aiTarget(m, headWorld, dt) {
  // IT SEES YOU: it goes where it last saw you move, then wanders until you move again.
  if (seesRound()) {
    if (mySpeed > STILL_SPEED) { m.lastSeen = headWorld.clone(); m.wanderTo = null; return headWorld; }
    if (m.lastSeen && Math.hypot(m.ai.pos.x - m.lastSeen.x, m.ai.pos.z - m.lastSeen.z) > 0.8) return m.lastSeen;
    m.lastSeen = null;
    m.wanderT = (m.wanderT || 0) - dt;
    if (!m.wanderTo || m.wanderT < 0 || Math.hypot(m.ai.pos.x - m.wanderTo.x, m.ai.pos.z - m.wanderTo.z) < 1) { m.wanderTo = randomSpawn(); m.wanderT = 7; }
    return m.wanderTo;
  }
  if (!hideMode) return chaseTarget(m, headWorld, dt);
  if (disguise < 0 || mySpeed > STILL_SPEED) { m.wanderTo = null; return headWorld; }
  m.wanderT = (m.wanderT || 0) - dt;
  if (!m.wanderTo || m.wanderT < 0 || Math.hypot(m.ai.pos.x - m.wanderTo.x, m.ai.pos.z - m.wanderTo.z) < 1) {
    const ps = decoys?.props;
    m.wanderTo = ps?.length ? ps[Math.floor(Math.random() * ps.length)].root.position.clone() : headWorld.clone();
    m.wanderT = 8;
  }
  return m.wanderTo;
}

function onInfected(id, by) {
  if (!infection || gameState !== 'round' || roundPlayers?.get(id) !== 'survivor') return;
  roundPlayers.set(id, 'monster');
  const ev = round.killed().filter((e) => e.type !== 'died');
  if (by === net.id) { earnCoins(COINS.kill, 'INFECTED'); sound.growl(); challenge('infect'); challenge('kill'); }
  if (id === net.id) {
    role = 'monster';
    setPlayerLook('monster');
    beingHeldBy = null;
    frozenAt = loco.rig.clone(); stunT = INFECT_FREEZE;
    deathFx.material.color.setHex(0x2f8a00); deathFade = 1;
    sound.growl(); pulseBoth(1, 600);
    if (!ev.length) hud.announce(['YOU WERE INFECTED!', "You're a monster now", 'TOUCH the survivors to infect them'], 5, '#8aff60');
  } else {
    const r = remotes.get(id);
    if (r) r.heldBy = null;
    if (!ev.length) {
      const last = role === 'survivor' && !myOut && round.alive === 1;
      hud.announce(last ? ['YOU ARE THE LAST HUMAN!', `${remoteName(id)} was infected`, 'Hide. Run. Survive.'] : [`${remoteName(id)} WAS INFECTED`, `${round.alive} human${round.alive === 1 ? '' : 's'} left`], 3, '#8aff60');
    }
  }
  handleEvents(ev);
}
net.on('infect', (m) => { if (inMyRound(m)) onInfected(m.v, m.f); });

function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'tick': sound.beep(520, 0.1, 0.1); break;
      case 'start':
        sound.beep(880, 0.3, 0.15);
        if (role === 'monster') hud.announce(['THE SURVIVOR IS RUNNING', `You are released in ${Math.ceil(releaseIn)} seconds`], 3, '#ff5040');
        else if (round.theme === 'locate') hud.announce([`FIND ${round.needed} ${ITEM().many}`, 'Grab with trigger, hold for 3 seconds'], 4);
        else hud.announce(['SURVIVE!', 'Stay alive until the timer runs out'], 4);
        break;
      case 'survived':
        sound.sting(false);
        if (role === 'monster') hud.announce(["TIME'S UP", infection ? `${round.alive} human${round.alive === 1 ? '' : 's'} survived` : 'The survivor lived. You lose.'], 6, '#ff5040');
        else hud.announce(['YOU SURVIVED!', 'Survivors win'], 6, '#60ff80');
        if (infection && role === 'survivor' && !myDead) { earnCoins(INFECT_COINS, 'NOT INFECTED'); challenge('infectwin'); }
        if (role === 'survivor' && !myDead) challenge('win');
        break;
      case 'scroll':
        sound.chime();
        hud.announce(role === 'monster' ? `THE SURVIVOR FOUND A ${ITEM().one} (${e.found} / ${e.needed})` : `${ITEM().one} ${e.found} / ${e.needed}`, 2);
        break;
      case 'alarm':
        world.setMode('alarm');
        sound.startSiren(world.gate.pos);
        pulseBoth(1, 400);
        if (role === 'monster') hud.announce(['ALARM! THE GATE IS OPENING', 'The survivor is heading for the EXIT', 'STOP THEM'], 5, '#ff5040');
        else hud.announce([`ALL ${ITEM().many} FOUND!`, 'THE BIG GATE IS OPENING', 'Follow the siren to the EXIT'], 5, '#ff5040');
        break;
      case 'won':
        sound.stopSiren();
        world.setMode('normal');
        sound.sting(false);
        if (role === 'monster') { hud.announce([round.out > 1 ? `${round.out} SURVIVORS ESCAPED` : 'THE SURVIVOR ESCAPED', 'You lose'], 6, '#ff5040'); if (bot) { bot.model.removeFrom(scene); bot = null; } }
        else hud.announce([myOut ? 'YOU ESCAPED!' : 'A SURVIVOR ESCAPED', 'Survivors win'], 6, '#60ff80');
        if (infection && role === 'survivor' && !myDead) { earnCoins(INFECT_COINS, 'NOT INFECTED'); challenge('infectwin'); }
        if (role === 'survivor' && !myDead) challenge('win');
        break;
      case 'lost':
        sound.stopSiren();
        world.setMode('dark');
        sound.sting(true);
        if (role === 'monster') hud.announce(["TIME'S UP", 'THE MONSTER WINS', `They never found the ${ITEM().many.toLowerCase()}`], 6, '#60ff80');
        else hud.announce(["TIME'S UP", 'THE MONSTER WINS'], 6, '#ff5040');
        break;
      case 'killed':
        sound.stopSiren();
        world.setMode('dark');
        if (infection) hud.announce(['EVERYONE IS INFECTED', 'THE MONSTERS WIN'], 4, '#8aff60');
        else if (role === 'monster') hud.announce([round.survivors > 1 ? 'NOBODY LEFT ALIVE' : killHow === 'head' ? 'YOU TORE THEIR HEAD OFF' : killHow === 'half' ? 'YOU RIPPED THEM IN HALF' : 'YOU CAUGHT THEM', 'THE MONSTER WINS'], 4, '#60ff80');
        else if (iJustDied) {
          const died = () => hud.announce(['YOU DIED', 'Back to the lobby...'], 3, '#ff3030');
          if (scare.t >= 0) scare.after = died; else died(); // after the jump scare
        } else hud.announce(['EVERYONE IS DEAD', 'THE MONSTER WINS'], 4, '#ff3030');
        break;
      case 'over':
        goLobby();
        break;
    }
  }
}

// ---- The secret developer room (build 66) -------------------------------------
function trophyInfo() {
  const f = (g) => { const v = localBest(g); return v == null ? null : v; };
  const info = { escapes: escapes(), lab: f('lab'), elev: f('elev'), mvm: winsOf('mvm'), grav: winsOf('grav'), race: f('race'), hoops: f('hoops'), range: f('range'), cannon: f('cannon'), coins: coins(), name: (myName || 'CREATOR').toUpperCase() };
  info.fmt = { escapes: `${info.escapes} escapes`, mvm: `${info.mvm} wins`, grav: `${info.grav} wins` };
  for (const g of ['lab', 'elev', 'race', 'hoops', 'range', 'cannon']) if (info[g] != null) info.fmt[g] = 'best ' + SCORE_GAMES[g].fmt(info[g]);
  return info;
}
// A control-desk button. mine: I pressed it (then everyone in the hall gets it too).
function devButton(k, mine) {
  if (k === 'disco' && mine && party) {
    const on = !party.on;
    party.setOn(on, true, on ? { place: 'hub' } : null);
    if (!on && mpOn()) net.send({ t: 'party', on: 0 });
    hud.announce(on ? ['PARTY TIME!', 'Everyone in the hall can see it'] : ['PARTY OVER'], 2, '#ff60c0');
  } else if (k === 'monster' && mine) {
    if (devPowers.state.monster) { devPowers.removeMonster(); hud.announce(['MONSTER GONE'], 2, '#ffc830'); }
    else { devPowers.spawnMonster(new THREE.Vector3(0, 0, 0), 'hub'); hud.announce(['MONSTER RELEASED IN THE HALL', 'It chases whoever is closest'], 3, '#ff4040'); }
  } else if (k === 'blackout') {
    blackoutUntil = performance.now() + 15000;
    sound.buzz?.(); hud.announce(['BLACKOUT!'], 2, '#ff3030');
  } else if (k === 'coins') {
    devRoom.rain(24);
    sound.chime(); hud.announce(['IT\'S RAINING COINS!', 'Grab them in the hall'], 3, '#ffd040');
  } else if (k === 'tiny') {
    tinyUntil = performance.now() + 30000;
    hud.announce(['EVERYONE IS TINY!', 'for 30 seconds'], 3, '#60d0ff');
  }
  if (mine && mpOn() && ['blackout', 'coins', 'tiny'].includes(k)) net.send({ t: 'db', k });
}
net.on('db', (m) => { const r = remotes.get(m.f); if (r?.dev && r.state === 'hub' && gameState === 'hub' && devRoom) devButton(String(m.k), false); });
net.on('dd', (m) => { const r = remotes.get(m.f); if (devRoom && (r?.dev || m.in)) devRoom.open(); });
function updateDevRoom(dt, t, headWorld) {
  if (!devRoom) return;
  const hands = [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null));
  const out = devRoom.update({ dt, t, isDev, hands, head: headWorld, floorAt: (lp) => gore.floorUnder(lp.clone().add(DEV.O).setY(lp.y + 0.5)) - DEV.O.y });
  if (out.open === 'me' || out.open === 'inside') {
    if (mpOn()) net.send({ t: 'dd', in: out.open === 'inside' ? 1 : undefined });
    if (out.open === 'me') { devRoom.drawTrophies(trophyInfo()); sound.gong?.(0.4); pulseBoth(0.6, 300); hud.announce(['\u2605 WELCOME, CREATOR \u2605', 'Your secret room'], 3, '#ffd040'); }
  }
  if (out.open === 'denied') { sound.beep(110, 0.4, 0.2, 'sawtooth'); pulseBoth(0.8, 200); hud.announce(['ACCESS DENIED', 'Only the CREATOR can open this'], 2, '#ff3030'); }
  if (out.press) {
    if (isDev) { devButton(out.press, true); pulseBoth(0.7, 120); }
    else hud.toast('These buttons only work for the CREATOR', 2, '#ff6060');
  }
  if (out.picked) { addCoins(out.picked); shop?.refresh(); hud.toast(`+${out.picked} COIN${out.picked > 1 ? 'S' : ''}  \u00b7  ${coins()} total`, 1.5, '#ffd040'); sound.beep(1320, 0.06, 0.08); }
  if (devRoom.inside(headWorld) && isDev) devRoom.drawTrophies(trophyInfo());
}

// ---- Pick up organs and squeeze them till they pop (build 64) ----------------
// Anyone, anywhere there are loose organs (the press in the hall, a round
// after someone was torn apart): GRIP next to an organ picks it up; pull the
// TRIGGER (make a fist) while holding it, or squash it with your other hand,
// and it bursts in a blood explosion. Let go of GRIP to drop or throw it.
const organHeld = [null, null];   // { obj, lift } per hand
const organLast = [{ g: false, t: false, p: new THREE.Vector3(), v: new THREE.Vector3() }, { g: false, t: false, p: new THREE.Vector3(), v: new THREE.Vector3() }];
let organTipShown = false;
function popOrgan(i, at, obj) {
  gore.burst(at, obj);
  sound.rip(); sound.squelch(1);
  pulse(i, 1, 250); if (organHeld[1 - i] && !organHeld[1 - i].obj.parent) organHeld[1 - i] = null;
  if (mpOn()) net.send({ t: 'sq', s: gameState, p: _arr(at) });
}
function updateOrgans(dt, canHold) {
  if (!gore) return;
  for (let i = 0; i < 2; i++) {
    const L = organLast[i], on = !!handLocals[i];
    const g = on && pressed(i, BTN.grip), tr = on && triggerValue(i) > 0.75;
    const gDown = g && !L.g, tDown = tr && !L.t;
    L.g = g; L.t = tr;
    const hp = loco.hands[i].visual;
    L.v.subVectors(hp, L.p).divideScalar(Math.max(dt, 1e-3)); L.p.copy(hp);
    const h = organHeld[i];
    if (h) {
      if (h.obj.parent !== scene) { organHeld[i] = null; continue; }   // gone (round over)
      // squashed with the other hand?
      const other = handLocals[1 - i] ? loco.hands[1 - i].visual : null;
      if (tDown || (other && other.distanceTo(hp) < 0.09 && L.v.distanceTo(organLast[1 - i].v) > 0.6)) { organHeld[i] = null; popOrgan(i, hp.clone(), h.obj); continue; }
      if (!g || !canHold) { gore.release(h.obj, L.v, h.lift); organHeld[i] = null; continue; }
      h.obj.position.copy(hp);
      h.obj.rotation.y += dt * 0.3;
    } else if (gDown && canHold && grab.hold !== i && !grab.carried.some((c) => c.hand === i)) {
      const got = gore.takeOrgan(hp, 0.24);
      if (!got) continue;
      organHeld[i] = got;
      sound.squelch(0.6); pulse(i, 0.5, 80);
      if (!organTipShown) { organTipShown = true; hud.toast('SQUEEZE the TRIGGER (make a fist) to pop it!', 3, '#ff5050'); }
    }
  }
}
net.on('sq', (m) => {
  if (!gore || m.s !== gameState || remotes.get(m.f)?.state !== gameState || !Array.isArray(m.p)) return;
  gore.burstNear(new THREE.Vector3().fromArray(m.p));
  sound.squelch(0.8);
});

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

  if (!loose) return;
  const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  if (!infection && grab.hold < 0 && (knifeSlash() || sawCut())) return;

  if (infection && grab.hold < 0) {
    // Infection: a touch from either hand is enough (no grabbing, no ripping).
    for (const r of remotes.values()) {
      if (!r.model || r.dead || r.out || roundPlayers?.get(r.id) !== 'survivor' || !r.modelLook.startsWith('survivor')) continue;
      const m = r.model;
      const hit = [0, 1].some((i) => handLocals[i] && (hand(i).distanceTo(m.worldPoint('chest')) < 0.4 || hand(i).distanceTo(m.worldPoint('head')) < 0.28 || hand(i).distanceTo(m.worldPoint('hips')) < 0.32));
      if (!hit) continue;
      net.send({ t: 'infect', v: r.id });
      onInfected(r.id, net.id);
      pulseBoth(0.9, 150);
      break;
    }
    return;
  }
  if (grab.hold < 0) {
    // Who can be grabbed: the AI survivor, or survivor players (alive, inside,
    // not already in another monster's hands).
    const prey = [bot, ...[...remotes.values()].filter((r) => r.model && r.modelLook.startsWith('survivor') && !r.dead && !r.out && !r.heldBy && (!roundPlayers || roundPlayers.get(r.id) === 'survivor'))].filter(Boolean);
    for (let i = 0; i < 2; i++) {
      if (!down[i] || organHeld[i]) continue;
      const v = hand(i);
      const p = prey.find(({ model: m }) => v.distanceTo(m.worldPoint('chest')) < 0.45 || v.distanceTo(m.worldPoint('head')) < 0.3 || v.distanceTo(m.worldPoint('hips')) < 0.35);
      if (!p) continue;
      grab.hold = i;
      grab.prey = p;
      p.held = true;
      if (p.id) net.send({ t: 'grabbed', v: p.id });
      pulse(i, 0.9, 120);
      sound.growl();
      hud.announce(['GOT THEM', 'Other hand: grab the HEAD or HIPS and pull'], 3, '#ff5040');
      break;
    }
    return;
  }
  const prey = grab.prey;
  if (!prey?.model) { grab.hold = grab.pull = -1; grab.prey = null; return; }
  const m = prey.model;

  const h = grab.hold, j = 1 - h;
  if (!handLocals[h] || !grabPressed(h)) {
    // Dropped: it falls where you let go, dazed for a moment, then runs.
    grab.hold = grab.pull = -1;
    prey.held = false;
    prey.stun = 1.2;
    grab.prey = null;
    if (prey.id) net.send({ t: 'dropped', v: prey.id });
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
      const piece = tearApart(m, part);
      grab.carried.push({ obj: piece, hand: j, offset: piece.position.clone().sub(hand(j)), lift: part === 'head' ? 0.15 : 0.02 });
      grab.carried.push({ obj: m.root, hand: h, offset: m.root.position.clone().sub(hand(h)), lift: 0.02 });
      grab.hold = grab.pull = -1;
      pulseBoth(1, 400);
      grab.prey = null;
      killSurvivor(part === 'head' ? 'head' : 'half', prey);
    }
  }
}

// ---- The monster's KNIFE (maps with knife: true, like the Circus) ------------
// Held in the right hand. Swing it into a survivor (the blade has to be moving
// fast) and they are cut apart on the spot.
const KNIFE_SWING = 1.3;   // m/s the hand must be moving
let myKnife = null, knifeCool = 0;
const knifeMap = () => gameState === 'round' && !!inRoundMap().knife;
function updateMyKnife(dt) {
  knifeCool = Math.max(0, knifeCool - dt);
  const on = knifeMap() && role === 'monster' && !!handLocals[1] && !myDead;
  if (!on) { if (myKnife) myKnife.visible = false; return; }
  if (!myKnife) { myKnife = makeKnife(); myKnife.scale.setScalar(1.4); scene.add(myKnife); }
  myKnife.visible = true;
  myKnife.position.copy(loco.hands[1].visual);
  myKnife.quaternion.copy(aimQuat(1));
  myKnife.rotateX(-Math.PI / 2);   // blade forward, out of the fist
}
function knifeSlash() {
  if (!knifeMap() || !myKnife?.visible || knifeCool > 0 || handVel[1].length() < KNIFE_SWING) return false;
  myKnife.updateMatrixWorld();
  const base = loco.hands[1].visual.clone();
  const tip = new THREE.Vector3(0, 0.55, 0).applyMatrix4(myKnife.matrixWorld);   // blade tip (knife space +y)
  const seg = new THREE.Line3(base, tip), q = new THREE.Vector3();
  const near = (p, r) => { seg.closestPointToPoint(p, true, q); return q.distanceTo(p) < r; };
  const prey = [bot, ...[...remotes.values()].filter((r) => r.model && r.modelLook.startsWith('survivor') && !r.dead && !r.out && (!roundPlayers || roundPlayers.get(r.id) === 'survivor'))].filter((p) => p?.model);
  for (const p of prey) {
    const m = p.model;
    if (!(near(m.worldPoint('chest'), 0.32) || near(m.worldPoint('head'), 0.26) || near(m.worldPoint('hips'), 0.3))) continue;
    knifeCool = 0.6;
    const part = Math.random() < 0.5 ? 'head' : 'lower';
    const chest = m.worldPoint('chest');
    const dir = handVel[1].clone().setY(0).normalize();
    gore.splash(chest, 90, 3.2, dir, 0.7);                               // the slash sprays across
    setTimeout(() => gore.splash(chest, 50, 2.2, dir.clone().negate(), 0.9), 120);
    const piece = tearApart(m, part);
    gore.drop(piece, dir.clone().multiplyScalar(1.5).add(_V(0, 1.4, 0)), part === 'head' ? 0.15 : 0.02);
    gore.drop(m.root, dir.clone().multiplyScalar(0.8).add(_V(0, 0.3, 0)), 0.02);
    gore.pool(chest.clone().setY(chest.y - 1), 0.7, 4);
    if (p.held) p.held = false;
    pulse(1, 1, 250); pulseBoth(0.8, 300);
    [0, 110, 230].forEach((d, k) => setTimeout(() => sound.beep(950 - k * 180, 0.06, 0.12, 'sawtooth'), d));
    hud.toast('SLASHED!', 1.5, '#ff3030');
    killSurvivor(part === 'head' ? 'head' : 'half', p.id ? p : bot);
    return true;
  }
  return false;
}
// Other monsters' knives (where their right hand is).
function updateRemoteKnife(remote, on) {
  if (!on) { if (remote.knifeModel) remote.knifeModel.visible = false; return; }
  if (!remote.knifeModel) { remote.knifeModel = makeKnife(); remote.knifeModel.scale.setScalar(1.4); scene.add(remote.knifeModel); }
  const h = remote.shownHands?.[1] || remote.shownHead;
  remote.knifeModel.visible = true;
  remote.knifeModel.position.copy(h);
  remote.knifeModel.rotation.set(-1.1, remote.yaw || 0, 0, 'YXZ');   // pointing forward and up
}

// ---- Build 104: the monster's CHAINSAW (every Be the Monster map without the knife) ----
// Held in the right hand. Right trigger revs it (louder, faster chain).
// Touch a survivor with the bar while it revs (or swing it into them) and
// they're cut in half. The AI monster carries one too.
const SAW_SWING = 1.0;
let mySaw = null, mySawSnd = null, sawCool = 0;
let myTrident = null;   // build 122 (made on first use)
const sawRound = () => gameState === 'round' && !knifeMap() && !infection && !mimic;
function updateMySaw(dt) {
  sawCool = Math.max(0, sawCool - dt);
  const on = sawRound() && role === 'monster' && !!handLocals[1] && !myDead && !mimicDisguised();
  // Build 122: the devil (level 4) holds its red trident instead of a chainsaw.
  const tri = on && mySkin().id === 'hollow';
  if (tri && !myTrident) { myTrident = makeTrident(); scene.add(myTrident); }
  if (myTrident) myTrident.visible = tri;
  if (tri) {
    if (mySaw) { mySaw.visible = false; mySawSnd?.set(0, false); }
    myTrident.position.copy(loco.hands[1].visual);
    myTrident.quaternion.copy(aimQuat(1));
    myTrident.rotateX(-Math.PI / 2);   // prongs forward, out of the fist
    return;
  }
  if (!on) { if (mySaw) { mySaw.visible = false; mySawSnd?.set(0, false); } return; }
  if (!mySaw) { mySaw = makeChainsaw(); scene.add(mySaw); mySawSnd = sound.attachChainsaw(mySaw); }
  const rev = pressed(1, BTN.trigger) ? 1 : 0;
  mySaw.visible = true;
  mySaw.position.copy(loco.hands[1].visual);
  mySaw.quaternion.copy(aimQuat(1));
  mySaw.rotateX(-Math.PI / 2);   // the bar forward, out of the fist
  if (rev) mySaw.position.add(_V((Math.random() - 0.5) * 0.006, (Math.random() - 0.5) * 0.006, (Math.random() - 0.5) * 0.006));
  mySaw.userData.run(dt, rev);
  mySawSnd.set(rev);
  if (rev) pulse(1, 0.25, 30);
}
// Stab a survivor with the trident's prongs (a quick thrust) to impale them.
const STAB_SPEED = 1.3;
function tridentStab() {
  if (!sawRound() || !myTrident?.visible || sawCool > 0) return false;
  if (handVel[1].length() < STAB_SPEED) return false;
  myTrident.updateMatrixWorld();
  const base = _V(0, TRI_PRONGS - 0.1, 0).applyMatrix4(myTrident.matrixWorld), tip = _V(0, TRI_LEN, 0).applyMatrix4(myTrident.matrixWorld);
  const seg = new THREE.Line3(base, tip), q = new THREE.Vector3();
  const near = (p, r) => { seg.closestPointToPoint(p, true, q); return q.distanceTo(p) < r; };
  const prey = [bot, ...[...remotes.values()].filter((r) => r.model && r.modelLook.startsWith('survivor') && !r.dead && !r.out && (!roundPlayers || roundPlayers.get(r.id) === 'survivor'))].filter((p) => p?.model);
  for (const p of prey) {
    const m = p.model;
    if (!(near(m.worldPoint('chest'), 0.28) || near(m.worldPoint('head'), 0.22) || near(m.worldPoint('hips'), 0.26))) continue;
    sawCool = 1;
    impaleFx(m, tip.clone().sub(base).normalize());
    if (p.held) { p.held = false; if (grab.prey === p) { grab.hold = grab.pull = -1; grab.prey = null; } }
    pulse(1, 1, 400); pulseBoth(0.8, 300);
    hud.toast('IMPALED!', 1.5, '#ff3030');
    dropDamage(p);
    killSurvivor('impale', p.id ? p : bot);
    return true;
  }
  return false;
}
// The body is run through: blood out of the front and the back, it's lifted
// on the prongs and then slides off.
function impaleFx(m, dir) {
  const chest = m.worldPoint('chest');
  sound.squelch(); sound.rip();
  for (let k = 0; k < 4; k++) setTimeout(() => { gore.splash(chest, 50, 3, _V(dir.x, 0.3, dir.z), 0.5); gore.splash(chest, 30, 2, _V(-dir.x, 0.2, -dir.z), 0.4); }, k * 100);
  gore.drop(m.root, _V(dir.x * 0.8, 1.6, dir.z * 0.8), 0.02);
  gore.pool(chest.clone().setY(chest.y - 1), 0.7, 4);
}
// The impaled body you see when someone else did it.
function impaledRemote(r) {
  if (!r.model) return;
  const yaw = r.yaw || 0;
  impaleFx(r.model, _V(Math.sin(yaw), 0, Math.cos(yaw)));
}
function sawCut() {
  if (tridentStab()) return true;
  if (!sawRound() || !mySaw?.visible || sawCool > 0) return false;
  const rev = pressed(1, BTN.trigger);
  if (!rev && handVel[1].length() < SAW_SWING) return false;
  mySaw.updateMatrixWorld();
  const base = _V(0, 0.05, 0).applyMatrix4(mySaw.matrixWorld), tip = _V(0, SAW_LEN, 0).applyMatrix4(mySaw.matrixWorld);
  const seg = new THREE.Line3(base, tip), q = new THREE.Vector3();
  const near = (p, r) => { seg.closestPointToPoint(p, true, q); return q.distanceTo(p) < r; };
  const prey = [bot, ...[...remotes.values()].filter((r) => r.model && r.modelLook.startsWith('survivor') && !r.dead && !r.out && (!roundPlayers || roundPlayers.get(r.id) === 'survivor'))].filter((p) => p?.model);
  for (const p of prey) {
    const m = p.model;
    if (!(near(m.worldPoint('chest'), 0.3) || near(m.worldPoint('head'), 0.24) || near(m.worldPoint('hips'), 0.28))) continue;
    sawCool = 0.8;
    const chest = m.worldPoint('chest'), dir = tip.clone().sub(base).setY(0).normalize();
    for (let k = 0; k < 4; k++) setTimeout(() => gore.splash(chest, 60, 3, _V(dir.x + (Math.random() - 0.5), 0.4, dir.z + (Math.random() - 0.5)), 0.6), k * 90);
    const piece = tearApart(m, 'lower');
    gore.drop(piece, dir.clone().multiplyScalar(1.2).add(_V(0, 1.0, 0)), 0.02);
    gore.drop(m.root, dir.clone().multiplyScalar(0.6).add(_V(0, 0.3, 0)), 0.02);
    gore.pool(chest.clone().setY(chest.y - 1), 0.8, 4);
    if (p.held) { p.held = false; if (grab.prey === p) { grab.hold = grab.pull = -1; grab.prey = null; } }
    pulse(1, 1, 400); pulseBoth(0.8, 300);
    hud.toast('CHAINSAWED!', 1.5, '#ff3030');
    dropDamage(p);
    killSurvivor('half', p.id ? p : bot);
    return true;
  }
  return false;
}
// Other monster players' chainsaws (in their right hand, pointing forward).
function updateRemoteSaw(remote, on, dt) {
  if (!on) { if (remote.sawModel) remote.sawModel.visible = false; remote.sawSnd?.set(0, false); return; }
  if (!remote.sawModel) { remote.sawModel = makeChainsaw(); scene.add(remote.sawModel); remote.sawSnd = sound.attachChainsaw(remote.sawModel); }
  const h = remote.shownHands?.[1] || remote.shownHead;
  remote.sawModel.visible = true;
  remote.sawModel.position.copy(h);
  remote.sawModel.rotation.set(-1.25, remote.yaw || 0, 0, 'YXZ');
  remote.sawModel.userData.run(dt, remote.fist?.[1] > 0.5 ? 1 : 0);
  remote.sawSnd.set(remote.fist?.[1] > 0.5 ? 1 : 0);
}
// The AI monster's chainsaw: in its right hand, held out in front.
function giveAISaw(m) {
  if (inRoundMap().knife || m.model.trident) return;   // the devil has its trident
  const saw = makeChainsaw(), sz = m.model.size || SIZE.monster;
  const holder = new THREE.Group(); holder.add(saw);
  saw.scale.setScalar(1.3 * Math.max(0.8, sz / SIZE.monster));
  saw.rotation.x = -Math.PI / 2 - 0.25;   // bar forward, tip a bit up
  holder.position.set(-0.32 * sz, 0.5 * sz, 0.28 * sz);
  m.model.root.add(holder);
  m.saw = saw; m.sawSnd = sound.attachChainsaw(saw);
}

// ---- Build 104: PUNCHES (Be the Monster rounds) -----------------------------
// Swing a hand fast into anyone: the AI monster, the AI survivor or another
// player. They're knocked back and lose health; at 0 they're KNOCKED DOWN
// for a few seconds (then back to full). Only the monster kills.
const PUNCH_SPEED = 2.6, PUNCH_DMG = 25, KO_TIME = 4, AI_KO_TIME = 6;
let myHp = 100, hpQuiet = 0, koT = 0;
const punchVel = [new THREE.Vector3(), new THREE.Vector3()], punchLast = [new THREE.Vector3(), new THREE.Vector3()], punchCool = [0, 0];
const tilt = (root, t) => { if (!root) return; root.rotation.order = 'YXZ'; root.rotation.x = t; };
function punchFx(at, i) { sound.beep(140, 0.08, 0.25, 'square'); sound.beep(80, 0.12, 0.2, 'sine'); pulse(i, 1, 120); gore?.splash(at, 6, 1.2, null, 0.3); }
function hitAI(who, dmg, isMonster) {
  who.hp = (who.hp ?? 100) - dmg;
  if (who.hp <= 0 && !isMonster && who === bot) {
    // Four punches: the AI survivor is dead (build 105). Its body falls where it stood.
    const model = bot.model; dropDamage(bot);
    gore.drop(model.root, _V(0, 0.4, 0), 0.02);
    hud.toast('BEATEN TO DEATH!', 1.5, '#ff3030');
    killSurvivor('beaten', null);
    return;
  }
  if (who.hp <= 0) {
    who.hp = 100; who.stun = isMonster ? AI_KO_TIME : 5; who.ko = who.stun;
    hud.announce([isMonster ? 'MONSTER KNOCKED DOWN!' : 'KNOCKED DOWN!', isMonster ? 'RUN!' : 'Get it!'], 2.5, '#ffd040');
    if (isMonster) sound.growl();
  } else { who.stun = Math.max(who.stun || 0, isMonster ? 1.2 : 1.5); hud.toast(`HIT! ${who.hp} HP`, 1, '#ffd040'); }
}
function updatePunch(dt, headWorld) {
  for (let i = 0; i < 2; i++) {
    punchCool[i] = Math.max(0, punchCool[i] - dt);
    if (!handLocals[i]) continue;
    const h = loco.hands[i].visual;
    punchVel[i].subVectors(h, punchLast[i]).divideScalar(Math.max(dt, 1e-3)); punchLast[i].copy(h);
    if (punchVel[i].length() > 20) punchVel[i].set(0, 0, 0);   // a teleport, not a punch
    if (myDead || myOut || koT > 0 || punchCool[i] > 0 || punchVel[i].length() < PUNCH_SPEED) continue;
    if (scrolls.heldBy[i] || grab.hold === i || organHeld[i] || (i === 1 && mySaw?.visible)) continue;
    const dir = punchVel[i].clone().normalize();
    let hit = false;
    // The AI monster (you're a survivor).
    for (const m of monsters) {
      const sz = m.model.size || SIZE.monster;
      if (h.distanceTo(_bodyPoint.set(m.ai.pos.x, m.ai.pos.y + 0.65 * sz, m.ai.pos.z)) > 0.6 * sz) continue;
      hitAI(m, PUNCH_DMG, true); punchFx(h, i); hit = true; break;
    }
    // The AI survivor (you're the monster).
    if (!hit && bot?.model && !bot.held && h.distanceTo(bot.model.worldPoint('chest')) < 0.45) { hitAI(bot, PUNCH_DMG, false); punchFx(h, i); hit = true; }
    // Other players in this round.
    if (!hit) for (const r of remotes.values()) {
      if (!r.model || r.dead || r.out || r.ghost || gameState !== 'round' || !roundPlayers?.has(r.id) || !r.shownHead) continue;
      const top = r.shownHead, bottom = _V(top.x, top.y - (r.look === 'monster' ? 1.4 : 0.9), top.z);
      const q = new THREE.Line3(top, bottom).closestPointToPoint(h, true, new THREE.Vector3());
      if (q.distanceTo(h) > (r.look === 'monster' ? 0.45 : 0.32)) continue;
      net.send({ t: 'punch', v: r.id, d: PUNCH_DMG, k: _arr(dir) });
      punchFx(h, i); hud.toast(`HIT ${remoteName(r.id)}!`, 1, '#ffd040'); hit = true; break;
    }
    if (hit) punchCool[i] = 0.4;
  }
  if (koT > 0 && (koT -= dt) <= 0) { koT = 0; hud.toast('BACK UP!', 1.2, '#8aff60'); }
}
// Build 105: damage you can SEE. Bruises and blood on the body (one per
// punch taken) and a health bar over the head, for players and the AI.
const _bruise = new THREE.MeshLambertMaterial({ color: 0x8a0a10, emissive: 0x3a0004 }), _bruiseGeo = new THREE.SphereGeometry(0.075, 8, 6);
function showDamage(holder, model, hp, top) {
  const root = model?.root;
  if (holder.marksRoot !== root) { for (const k of holder.marks || []) k.removeFromParent(); holder.marks = []; holder.marksRoot = root; }
  const want = !root || hp >= 100 ? 0 : Math.min(3, Math.ceil((100 - hp) / 25));
  if (holder.marks.length < want) {
    root.updateMatrixWorld(true);
    const chest = model.worldPoint ? root.worldToLocal(model.worldPoint('chest')) : _V(0, 0.65 * (model.size || 1), 0);
    while (holder.marks.length < want) {
      const k = holder.marks.length, a = k * 2.3 + 0.6, mk = new THREE.Mesh(_bruiseGeo, _bruise);
      const r = 0.19 * (model.size && model.size > 1.2 ? model.size / 1.6 : 1);
      mk.position.set(chest.x + Math.sin(a) * r, chest.y + (k - 1) * 0.1, chest.z + Math.cos(a) * r);
      mk.scale.set(1.2, 0.9, 1.2); root.add(mk); holder.marks.push(mk);
    }
  }
  while (holder.marks.length > want) holder.marks.pop().removeFromParent();
  // The health bar.
  const on = !!top && hp < 100 && hp > 0;
  if (!on) { if (holder.hpBar) holder.hpBar.visible = false; return; }
  if (!holder.hpBar) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 20;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    holder.hpBar = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false, toneMapped: false }));
    holder.hpBar.scale.set(0.5, 0.08, 1); holder.hpBar.renderOrder = 15; holder.hpBar.userData = { c, tex, hp: -1 };
    scene.add(holder.hpBar);
  }
  const b = holder.hpBar, u = b.userData, v = Math.round(hp);
  if (u.hp !== v) {
    const g = u.c.getContext('2d'); u.hp = v;
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 20);
    g.fillStyle = v > 50 ? '#40d040' : v > 25 ? '#e0c020' : '#e02020'; g.fillRect(3, 3, 122 * v / 100, 14);
    u.tex.needsUpdate = true;
  }
  b.visible = true; b.position.copy(top);
}
function dropDamage(holder) { if (holder?.hpBar) { scene.remove(holder.hpBar); holder.hpBar = null; } for (const k of holder?.marks || []) k.removeFromParent(); if (holder) holder.marks = []; }

// Someone punched you.
function takePunch(m) {
  if (gameState !== 'round' || myDead || myOut || koT > 0) return;
  const dir = Array.isArray(m.k) ? new THREE.Vector3().fromArray(m.k) : new THREE.Vector3();
  myHp -= Math.min(50, Math.max(0, +m.d || PUNCH_DMG)); hpQuiet = 0;
  pulseBoth(1, 200);
  deathFx.material.color.setHex(0x8a0000); deathFade = Math.max(deathFade, 0.45);
  sound.beep(120, 0.1, 0.25, 'square');
  if (myHp <= 0 && role === 'survivor') {
    // Four punches: you're dead (build 105).
    myHp = 0;
    hud.announce(['BEATEN TO DEATH', `${remoteName(m.f) || 'Someone'} got you`], 3, '#ff3030');
    if (mpOn()) net.send({ t: 'killed', v: net.id, how: 'beaten' });
    killSurvivor('beaten');
  } else if (myHp <= 0) {
    // The monster can't die: it's knocked down instead.
    myHp = 100; koT = KO_TIME;
    frozenAt = loco.rig.clone(); stunT = KO_TIME;
    deathFx.material.color.setHex(0x000000); deathFade = 0.85;
    hud.announce(['KNOCKED DOWN!', `${remoteName(m.f) || 'Someone'} got you`, `Up in ${KO_TIME} seconds`], KO_TIME, '#ff8040');
  } else {
    loco.velocity.addScaledVector(dir.setY(0), 3.5); loco.velocity.y += 2.2;   // knocked back off your feet
    hud.toast(`OW! ${Math.ceil(myHp)} HP`, 1.2, '#ff8040');
  }
}

// Rip a survivor model apart (gore.js does the blood and organs).
const _V = (x, y, z) => new THREE.Vector3(x, y, z);
const _camW = new THREE.Vector3();
function tearApart(m, part) {
  sound.rip();
  return gore.tear(m, part);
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
const markers = { monster: [...Array(MAX_PLAYERS)].map(() => markerSprite('monster')), survivor: [...Array(MAX_PLAYERS)].map(() => markerSprite('survivor')) };
const _mk = new THREE.Vector3();
let blackoutNow = false;
function updateBlackout(t, live) {
  const elapsed = ROUND_SECONDS - round.timeLeft;
  const dark = gameState === 'round' && live && !litRound() && !world.def?.noBlackout && elapsed >= BLACKOUT_EVERY && (elapsed % BLACKOUT_EVERY) < BLACKOUT_LEN;
  // The Watcher (level 3) is immune to lights out: the lights stay on for you.
  const immune = role === 'monster' && mySkin().seeDark;
  if (dark !== blackoutNow) {
    blackoutNow = dark;
    world.setBlackout(dark && !immune);
    if (dark) {
      sound.beep(90, 0.8, 0.25);
      pulseBoth(0.6, 200);
      hud.announce(role === 'monster' ? ['LIGHTS OUT', immune ? 'Not for you: you see in the dark' : 'You can see the survivors...'] : ['LIGHTS OUT', 'The monster can see you... and you can see it'], 3, '#ff3030');
    } else sound.beep(600, 0.15, 0.1);
  }
  // Who to mark: the other side.
  const targets = [];
  if (dark) {
    if (role === 'survivor') {
      for (const m of monsters) targets.push(_mk.copy(m.ai.pos).setY(m.ai.pos.y + 1.0 * m.model.size).clone());
      for (const r of remotes.values()) if (r.model && r.look === 'monster' && !r.dead && !r.iv) targets.push(r.shownHead.clone().setY(r.shownHead.y + 0.3));
    } else {
      if (bot && bot.model.root?.visible !== false) targets.push(bot.model.worldPoint('head').add(new THREE.Vector3(0, 0.25, 0)));
      for (const r of remotes.values()) if (r.model && r.look !== 'monster' && !r.dead && !r.out && !(r.disguise >= 0) && r.model.root.visible) targets.push(r.shownHead.clone().setY(r.shownHead.y + 0.3));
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
let muteStick = -1;           // how long the left thumbstick has been held in (-1: not)
let respawnLatch = false;

// ---- Build 82: walkie-talkies, sanity + hallucinations, haunted mirrors ----------------
// Modes where you run from something. Returns a key for the stretch of play
// you're in (sanity starts again at 100 when it changes), or null.
const RUN_STATES = new Set(['round', 'survival', 'forest', 'carn', 'granny', 'lab', 'elev']);
function runPhase() {
  if (!RUN_STATES.has(gameState)) return null;
  if (gameState === 'round') return role === 'survivor' && !myDead ? 'round' : null;
  if (gameState === 'survival') return survival && survival.phase === 'run' && !survival.dead ? 'survival' : null;
  if (gameState === 'forest') return forest && forest.phase !== 'camp' && !forest.dead ? 'forest' : null;
  if (gameState === 'carn' || gameState === 'granny') { const c = gameState === 'carn' ? carn : granny; return c ? `${gameState}:${c.st.ph === 'play' ? 'p' : 'w'}` : null; }
  return gameState;
}
// Where the monsters are (for sanity), in the mode you're in.
function monsterSpots() {
  const out = [];
  try {
    if (gameState === 'round') {
      for (const m of monsters) out.push(m.model?.root?.position || m.ai.pos);
      for (const r of remotes.values()) if (r.seen && r.state === 'round' && roundPlayers?.get(r.id) === 'monster') out.push(r.head);
    } else if (gameState === 'survival') {
      for (const m of survival.monsters) if (!(m.dieT >= 0)) out.push(m.model?.root?.position || m.ai.pos);
    } else if (gameState === 'forest') {
      const m = forest.monster; if (m) out.push(m.model?.root?.position || m.ai.pos);
    } else if (gameState === 'carn' || gameState === 'granny') {
      const c = gameState === 'carn' ? carn : granny;
      for (const [id, r] of Object.entries(c.st.ro)) {
        if (r.rl !== 'c') continue;
        const b = c.bots.get(id);
        if (b) out.push(b.shown); else if (remotes.get(id)) out.push(remotes.get(id).head);
      }
    } else if (gameState === 'lab' && lab.mon) out.push(lab.mon.shown);
  } catch { /* a mode without monsters right now */ }
  return out;
}
// A button, unless that hand is holding the walkie-talkie (then it's the radio's).
function freeBtn(i, b) { return pressed(i, b) && radio.held !== i; }
// Low sanity: a call on your radio that nobody made.
function radioFakeCall() {
  if (!radio.on) return;
  radioSquelch(sound, null, 0.3); radio.rx = 2.6;
  setTimeout(() => fakeVoice(sound, 1.5 + Math.random()), 180);
  setTimeout(() => radioSquelch(sound, null, 0.22), 2400);
}
const _fearLook = new THREE.Vector3();
function updateFear(dt, t, headWorld, yaw) {
  const key = runPhase(), on = !!key;
  if ((key || '') !== sanityKey) { sanityKey = key || ''; sanity = 100; hallu.reset(); }
  const look = _fearLook.set(0, 0, -1).applyQuaternion(camera.quaternion);
  if (on) {
    let friends = 0, md = Infinity;
    for (const r of remotes.values()) {
      if (!r.hear || !r.seen || r.state !== gameState || r.dead) continue;
      if (gameState === 'round' && roundPlayers?.get(r.id) === 'monster') continue;
      if (r.head.distanceTo(headWorld) < SANITY.friendR) friends++;
    }
    for (const p of monsterSpots()) md = Math.min(md, Math.hypot(p.x - headWorld.x, p.z - headWorld.z) + Math.max(0, Math.abs(p.y - headWorld.y) - 2) * 3);
    const sNext = sanityStep(sanity, dt, { friends, monsterDist: md });
    sanity = sNext < sanity ? sanity - (sanity - sNext) * progress.sanityDrainMul() : sNext;
    sanity = Math.max(sanity, progress.sanityFloor());   // build 88: HEART upgrades drain slower, level 15 keeps a floor
  }
  const hands = [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null));
  radio.update(dt, {
    on, head: headWorld, yaw, size: playerSize, hands, quats: handQuats, sanity,
    grip: [pressed(0, BTN.grip), pressed(1, BTN.grip)], trigger: [pressed(0, BTN.trigger), pressed(1, BTN.trigger)], ax: [pressed(0, BTN.ax), pressed(1, BTN.ax)],
    pulse: (i, s, ms) => pulse(i, s, ms),
  });
  hallu.update(dt, t, { on, sanity, head: headWorld, yaw, size: playerSize, boxes: loco.boxes, look });
  // Mirrors: hung once per map (the same spots for everyone in it).
  if (!RUN_STATES.has(gameState)) { if (mirrorsFor) { mirrors.clear(); mirrorsFor = null; } }
  else if ((on || gameState === 'round') && (!mirrorsFor || mirrorsFor.state !== gameState || Math.abs(mirrorsFor.n - loco.boxes.length) > mirrorsFor.n * 0.2)) {
    mirrorsFor = { state: gameState, n: loco.boxes.length };
    mirrors.build(loco.boxes, `${gameState}:${loco.boxes.length}`);
  }
  mirrors.update(dt, { on, head: headWorld, yaw, size: playerSize, look, hands, speed: mySpeed, sanity, color: myColor });
  // Radios in this place: who hears whom, and the noise the AI monsters hear.
  const me = { id: net.id || 'me', pos: headWorld, ch: on ? radio.ch : 0 };
  const radios = [];
  for (const r of remotes.values()) {
    if (!r.hear || r.state !== gameState || !r.radioCh) continue;
    r.radioPos = hipPos(r.head, r.yaw || 0, 1, r.radioPos || new THREE.Vector3());
    radios.push({ id: r.id, pos: r.radioPos, head: r.head, ch: r.radioCh, tx: !!r.radioTx });
  }
  const people = on ? [{ id: me.id, pos: radio.pos.clone(), head: headWorld.clone(), ch: radio.ch, tx: radio.tx }, ...radios] : radios;
  radioNoiseList = listRadioNoises(people);
  for (const r of remotes.values()) {
    const live = r.hear && r.state === gameState && r.radioCh > 0;
    const route = live ? radioRoute(me, { id: r.id, ch: r.radioCh, tx: r.radioTx }, radios) : null;
    r.radioRoute = route && (route.mine || route.at) ? route : null;
    const tx = !!(live && r.radioTx);
    if (tx !== !!r.lastRadioTx) {
      // the "kshhk" when they start / stop talking, out of whichever radio you hear
      const rr = live ? radioRoute(me, { id: r.id, ch: r.radioCh, tx: true }, radios) : null;
      if (rr?.mine) radioSquelch(sound, null, tx ? 0.3 : 0.22);
      else if (rr?.at) radioSquelch(sound, rr.at, (tx ? 0.3 : 0.22) * rr.vol * 2);
    }
    r.lastRadioTx = tx;
    if (r.radioRoute?.mine) radio.rx = 0.3;
  }
}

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

  // A ripped-off arm can't do anything.
  if (gameState === 'round') for (let i = 0; i < 2; i++) if (!arms.has(i)) handLocals[i] = null;
  // Long arms: stretch hand positions out from the shoulders.
  const headYaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
  if (!debugInput?.raw) {
    const longArms = extendArms(headLocal, headYaw, handLocals);
    handLocals[0] = longArms[0]; handLocals[1] = longArms[1];
  }
  // Body size: everything you do is scaled (bigger monster, smaller monkey).
  headLocal.multiplyScalar(playerSize);
  if (!debugInput?.raw) handLocals.forEach((h) => h?.multiplyScalar(playerSize));

  if (isGhost()) {
    ghostFly(loco.rig, ghostVel, dt, headLocal, handLocals, [triggerValue(0), triggerValue(1)]);
    loco.velocity.set(0, 0, 0);
    loco.hands.forEach((h, i) => {
      h.contact = false; h.justTouched = false; h.tracked = !!handLocals[i];
      if (handLocals[i]) h.visual.copy(loco.rig).add(handLocals[i]);
      h.last.copy(h.visual);
    });
  } else {
    // Developer fly mode: no gravity; hold GRIP to fly where that hand points.
    const flying = isDev && devPowers.state.fly;
    const zeroG = gameState === 'grav';
    const inOcean = gameState === 'ocean' && ocean?.swim;
    const swimming = ((gameState === 'mine' && mine?.inWater) || inOcean) && !flying;   // (build 155: the ocean too)
    const SW = inOcean ? OCEAN_SWIM : SWIM;
    loco.cfg.gravity = flying || zeroG ? 0 : swimming ? SW.sink : 9.8;
    loco.cfg.airDrag = zeroG && !flying ? DRIFT.drag : swimming ? SW.drag : 0;
    loco.cfg.minDrift = zeroG && !flying ? DRIFT.min : 0;
    if (swimming) swimStroke(dt, handLocals, SW);
    if (flying) {
      flyWant(headLocal, handLocals, [pressed(0, BTN.grip), pressed(1, BTN.grip)], _devFly);
      if (_devFly.lengthSq() > 0) loco.velocity.lerp(_devFly, 1 - Math.exp(-4 * dt));
      else loco.velocity.multiplyScalar(Math.exp(-3 * dt)); // hover
    }
    loco.update(dt, headLocal, handLocals);
  }
  if (frozenAt) { loco.rig.copy(frozenAt); loco.velocity.set(0, 0, 0); }
  // Riding the hotel's water slide: the slide moves you.
  if (gameState === 'hotel') { const rr = hotel.rideStep(dt, headLocal); if (rr) { loco.rig.copy(rr); loco.velocity.set(0, 0, 0); } }
  if (gameState === 'hotel' && hotel.frozen) { if (!hotelHold) hotelHold = loco.rig.clone(); loco.rig.copy(hotelHold); loco.velocity.set(0, 0, 0); } else hotelHold = null;
  const holder = beingHeldBy && remotes.get(beingHeldBy);
  if (holder?.heldAt) { loco.rig.copy(holder.heldAt).sub(headLocal); loco.velocity.set(0, 0, 0); }
  rig.position.copy(loco.rig);
  if (myFlatK > 0) rig.position.y -= myFlatK * Math.max(0, headLocal.y - 0.3);   // squashed flat: your view drops to the floor
  const headWorld = loco.rig.clone().add(headLocal);
  mySpeed += (Math.min(10, lastRigPos.distanceTo(loco.rig) / Math.max(dt, 1e-3)) - mySpeed) * 0.15;
  lastRigPos.copy(loco.rig);

  // Haptic "slap" when a hand hits a surface.
  loco.hands.forEach((h, i) => {
    if (h.justTouched) pulse(i, 0.15 + h.impactSpeed / 4, 25);
  });

  // Mute / unmute your voice: a short click of the LEFT thumbstick on its own.
  if (pressed(0, BTN.stick)) { if (muteStick >= 0) muteStick += dt; else muteStick = 0; if (pressed(1, BTN.stick)) muteStick = 99; }
  else if (muteStick >= 0) {
    if (muteStick < 0.6) {
      if (!mic.stream) hud.announce(['NO MIC', 'Tap ALLOW MIC on the page before ENTER VR', 'You can still hear players near you'], 3, '#ffb040');
      else { voice.setMuted(!voice.muted); hud.announce(voice.muted ? ['MIC MUTED', 'Nobody can hear you · click again to talk'] : ['MIC ON', 'Players near you can hear you'], 2, voice.muted ? '#ff6050' : '#60ff80'); }
      pulse(0, 0.4, 40);
    }
    muteStick = -1;
  }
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
  // HEADLIGHT toggle (Y), unless Y is busy here.
  const yBusy = (gameState === 'round' && (role === 'monster' || myDead || hideMode)) || gameState === 'hotel';
  const yNow = pressed(0, BTN.by);
  if (yNow && !headLampLatch && !yBusy) {
    headLampOn = !headLampOn;
    try { localStorage.setItem('hush.headlamp', headLampOn ? '1' : '0'); } catch { /* private mode */ }
    sound.beep(headLampOn ? 1200 : 700, 0.05, 0.1); pulse(0, 0.3, 40);
    hud.toast?.(headLampOn ? 'HEADLIGHT ON' : 'HEADLIGHT OFF', 1, '#fff2c0');
  }
  headLampLatch = yNow;
  headLamp.intensity = headLampOn ? 9 : 0;
  const respawnNow = pressed(0, BTN.ax) || pressed(1, BTN.ax);
  // Respawn only in the hub and lobby (not during a round).
  if (respawnNow && !respawnLatch && radio.held < 0 && gameState !== 'round' && (gameState !== 'survival' || survival.allowRespawn) && (gameState !== 'forest' || forest.allowRespawn) && (gameState !== 'hotel' || hotel.allowRespawn) && gameState !== 'mine' && gameState !== 'nvac') loco.respawn();
  respawnLatch = respawnNow;

  // Hub: walk through a portal to enter that mode's lobby.
  let wristLines = null, wristColor = '#f2e6b0';
  if (gameState === 'hub') {
    const portal = hub.portalAt(headWorld);
    if (portal?.id === 'btm') { pulseBoth(0.5, 100); sound.chime(); goLobby(); }
    if (portal?.id === 'forest') { pulseBoth(0.5, 100); sound.chime(); goForest(); }
    if (portal?.id === 'hotel') { pulseBoth(0.5, 100); sound.chime(); goHotel(); }
    if (portal?.id === 'lab') { pulseBoth(0.5, 100); sound.chime(); goLab(); }
    if (portal?.id === 'mvm') { pulseBoth(0.5, 100); sound.chime(); goMvm(); }
    if (portal?.id === 'elev') { pulseBoth(0.5, 100); sound.chime(); goElev(); }
    if (portal?.id === 'grav') { pulseBoth(0.5, 100); sound.chime(); goGrav(); }
    if (portal?.id === 'pb') { pulseBoth(0.5, 100); sound.chime(); goPb(); }
    if (portal?.id === 'carn') { pulseBoth(0.5, 100); sound.chime(); goCarn(); }
    // Build 154: fell down the dark shaft: into the caves (the Mines), still falling.
    if (hub.fellInPit(headWorld)) { sound.whoosh(); pulseBoth(0.9, 250); goOcean(); }   // (build 155: the ocean, not the caves)
    // Build 155: THE RECYCLER: walk up to it with ocean trash in your backpack and it pays you.
    { const near = Math.hypot(headWorld.x - hub.recycler.x, headWorld.z - hub.recycler.z) < 2.2;
      if (near && !recyclerNear) { const r = ocean?.sell(); if (r) { sound.chime(); pulseBoth(0.6, 200); earnCoins(r.coins, 'OCEAN TRASH'); hud.announce(['RECYCLED!', `${r.n} things for ${r.coins} coins`], 4, '#80ff90'); } else hud.toast('RECYCLER: bring trash from the ocean (the dark opening at the top of the game modes room)', 4, '#80ff90'); }
      recyclerNear = near; }
    // Build 151: THE GIANT TRAMPOLINE. Land on the mat and it throws you back up, a bit higher each
    // bounce (up to about 15 m), so you can reach the portal ledges. Walk off onto the rim to stop.
    if (loco.velocity.y < 0) trampFall = -loco.velocity.y;
    trampCool = Math.max(0, trampCool - dt);
    if (hub.onTramp(headWorld) && trampCool <= 0 && loco.velocity.y <= 1 && headWorld.y - hub.group.position.y < (loco.cfg.bodyLength ?? 0.75) + 0.5) {
      const vy = Math.min(TRAMP_MAX, Math.max(TRAMP_MIN, trampFall + TRAMP_GAIN));
      for (const h of loco.hands) h.contact = false;
      loco.grounded = false; loco.velocity.y = vy; trampFall = 0; trampCool = 0.3;
      hub.bounceFx(headWorld, vy / TRAMP_MAX + 0.3);
      sound.beep(140 + vy * 14, 0.12, 0.22, 'sine'); setTimeout(() => sound.beep(260 + vy * 24, 0.2, 0.15, 'triangle'), 50);
      pulseBoth(0.3 + 0.5 * vy / TRAMP_MAX, 80);
      if (vy >= TRAMP_MAX - 0.01) hud.toast('MAX BOUNCE!');
    }
    // Build 79: the stairs between the two floors of the modes room.
    const stair = hub.stairAt(headWorld);
    if (stair && t > (hubStairWait || 0)) {
      hubStairWait = t + 1.2;
      const p = hub.stairLanding(stair === 'up' ? 2 : 1);
      loco.setSpawn(new THREE.Vector3(p.x, p.y + SPAWN_DROP + 0.15, p.z)); loco.spawn.copy(hub.spawn).setY(SPAWN_DROP); rig.position.copy(loco.rig);
      sound.chime(); pulseBoth(0.3, 120);
      hud.announce([stair === 'up' ? 'FLOOR 2' : 'FLOOR 1'], 1.5, '#f0d070');
    }
    // ESCAPE THE MONSTERS: stand in the portal for 10 s (friends who step in come along).
    if (escQ && escPortal) {
      const inEsc = !hub.onFloor2(headWorld) && Math.abs(headWorld.x - escPortal.world.x) < 1.1 && headWorld.z < escPortal.world.z + 1.8 && headWorld.z > escPortal.world.z - 1;
      escQ.updateHub(dt, t, inEsc);
    }
    // The blast door rumbles open when you come close; walk in to go.
    if (hub.nearBlastDoor(headWorld) && !hub.blastDoor.isOpen) { hub.blastDoor.open(); sound.growl(); pulseBoth(0.4, 600); }
    if (hub.inBlastDoorway(headWorld)) { pulseBoth(0.5, 100); goSurvival(); }
    // Toys: bowling, gong, bouncy balls, the furnace.
    updateMonsterRoom('hub', dt, t, headWorld);
    updateShop(dt, t, headWorld);
    updateZoneLights(headWorld);
    if (zip) {
      const z = zip.update(dt, [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, grab: grabPressed(i) } : null)), loco.rig);
      if (z?.rig) { loco.rig.copy(z.rig); loco.velocity.set(0, 0, 0); for (const h of loco.hands) h.contact = false; rig.position.copy(loco.rig); }
      else if (z?.release) loco.velocity.copy(z.release);
    }
    hubFun?.update(dt, [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: pressed(i, BTN.trigger) } : null)));
    cello?.update(dt, [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, quat: aimQuat(i), grip: grabPressed(i) } : null)));
    gauntlet?.update(dt, performance.now() / 1000, headWorld, [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null)));   // build 162
    if (play) {
      const pr = play.update({
        dt, t: performance.now() / 1000, head: headWorld, bodyBottom: headWorld.y - loco.cfg.bodyLength,
        hands: [0, 1].map((i) => (handLocals[i] ? { i, pos: loco.hands[i].visual, quat: aimQuat(i), trigger: pressed(i, BTN.trigger), grip: pressed(i, BTN.grip) } : null)),
      });
      if (pr.carry) { loco.rig.add(pr.carry); for (const h of loco.hands) if (h.contact) h.anchor.add(pr.carry); rig.position.copy(loco.rig); }
      if (boardOnline() && performance.now() - boardAt > 60000 && play.inside(headWorld)) refreshBoard();
    }
    for (const cn of [cannon, freeCannon]) {
      if (!cn) continue;
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const cr = cn.update({
        dt, head: headWorld, look, bodyBottom: headWorld.y - loco.cfg.bodyLength,
        trigger: pressed(0, BTN.trigger) || pressed(1, BTN.trigger), off: pressed(0, BTN.by) || pressed(1, BTN.by),
      });
      const place = (head) => { loco.rig.copy(head).sub(headLocal); for (const h of loco.hands) h.contact = false; rig.position.copy(loco.rig); };
      if (cr.launch) { place(cr.launch.head); loco.velocity.copy(cr.launch.vel); loco.history.length = 0; }
      else if (cr.holdHead) { place(cr.holdHead); loco.velocity.set(0, 0, 0); }
    }
    updateVents(dt, t, headWorld);
    updateHazards(dt, t, headWorld);
    updateOrgans(dt, !hubDeath);
    updateDevRoom(dt, t, headWorld);
    if (updateBoard?.update([0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null)))) { sound.beep(880, 0.05, 0.08); pulseBoth(0.3, 40); }
    gore?.update(dt);
  }

  // Extreme Survival runs its own flow (station, train, item room, hospital).
  if (gameState === 'survival') {
    const out = survival.update({
      dt, t, head: headWorld,
      hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: freeBtn(i, BTN.trigger), grip: freeBtn(i, BTN.grip), quat: aimQuat(i) } : null)),
    });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }

  // The Forest: camp, the hunt, the escape.
  if (gameState === 'forest') {
    const out = forest.update({
      dt, t, head: headWorld,
      hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: freeBtn(i, BTN.trigger), grip: freeBtn(i, BTN.grip), quat: aimQuat(i) } : null)),
    });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }

  // The Hotel: hide & seek.
  if (gameState === 'hotel') {
    const out = hotel.update({
      dt, t, head: headWorld,
      btn: { ax: pressed(0, BTN.ax) || pressed(1, BTN.ax), by: pressed(0, BTN.by) || pressed(1, BTN.by) },
      hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: pressed(i, BTN.trigger), grip: pressed(i, BTN.grip), ax: pressed(i, BTN.ax), by: pressed(i, BTN.by), quat: aimQuat(i) } : null)),
    });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }

  // Escape the lab.
  if (gameState === 'lab') {
    const out = lab.update({ dt, t, head: headWorld, hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: freeBtn(i, BTN.trigger) || freeBtn(i, BTN.grip) } : null)) });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }

  // Developer buttons: TINY and BLACKOUT only last while you're in the hall.
  {
    const now = performance.now();
    const tiny = gameState === 'hub' && now < tinyUntil;
    if (tiny !== tinyNow) { tinyNow = tiny; setPlayerLook(playerLook); if (!tiny && gameState === 'hub') hud.toast('Back to normal size', 2); }
    const dark = gameState === 'hub' && now < blackoutUntil;
    blackFx.material.opacity = dark ? (Math.random() < 0.02 ? 0.8 : 0.95) : 0;
    blackFx.visible = dark;
  }
  // The haunted elevator (its doors in the hub open as you come close).
  if (gameState === 'hub' && elevHubDoor) elevHubDoor.update(dt, Math.hypot(headWorld.x - (HUB_ORIGIN.x + 9), headWorld.z - (HUB_ORIGIN.z - 38)), t);
  if (gameState === 'elev') {
    const out = elev.update({ dt, t, head: headWorld, look: camera.getWorldDirection(new THREE.Vector3()), hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: freeBtn(i, BTN.trigger) } : null)) });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }
  // Gravity Tag.
  if (gameState === 'grav') {
    const out = grav.update({ dt, t, head: headWorld, hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual } : null)) });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
    // Stopped dead in the middle of nowhere (a very gentle push-off)? Drift to the nearest thing.
    if (gameState === 'grav' && !loco.anyContact && loco.velocity.length() < 0.3 && !(isDev && devPowers.state.fly)) {
      gravStill += dt;
      if (gravStill > 2) {
        gravStill = 0;
        let best = null, bd = 1e9;
        for (const c of loco.boxes) { const q = headWorld.clone().clamp(c.min, c.max); const d = q.distanceTo(headWorld); if (d < bd) { bd = d; best = q; } }
        if (best && bd > 1.7) { loco.velocity.copy(best.sub(headWorld).setLength(1.2)); hud.toast('Drifting to the nearest thing...', 2, '#a0c8ff'); }
      }
    } else gravStill = 0;
  }
  // Build 155: THE OCEAN.
  if (gameState === 'ocean' && ocean) {
    const hands = [0, 1].map((i) => { if (!handLocals[i]) return null; const g = pressed(i, BTN.grip) || pressed(i, BTN.trigger), d = g && !oceanGrip[i]; oceanGrip[i] = g; return { pos: loco.hands[i].visual, grip: g, gripDown: d, ax: pressed(i, BTN.ax) }; });
    if (ocean.update(dt, t, headWorld, hands) === 'home') {
      goHub(true);
      hud.announce(['BACK IN THE HUB', ocean.pack.length ? `Take your ${ocean.pack.length} things (worth ${packValue(ocean.pack)}) to the RECYCLER by the item shop` : 'Nothing in your backpack this time'], 5, '#80ff90');
    }
  }
  // The Salvage Maze.
  // Build 93: the rusty elevator at the end of the school hallway (hub).
  if (gameState === 'hub' && hubLift) {
    const E = hubLiftE, near = Math.hypot(headWorld.x - E.x, headWorld.z - E.z) < 8;
    if (near || hubLift.busy) {
      loco.boxes = [...hub.colliders, ...E.boxes()];
      const r = hubLift.update(dt, headWorld, 4);
      if (r === 'leaving') hud.announce(['GOING DOWN THE MINESHAFT...', 'To the Starter Mine'], 4, '#ffb060');
      if (r === 'away') goMine();
      if (r === 'arrived') loco.spawn.copy(hub.spawn).setY(SPAWN_DROP);   // respawns go to the hub as usual again (without moving you)
    } else if (loco.boxes !== hub.colliders && !hubLift.busy && hubLiftNear) loco.boxes = hub.colliders;
    hubLiftNear = near;
  }
  // The Mines (build 95).
  if (gameState === 'mine' && mine) {
    loco.boxes = mine.colliders(headWorld);
    const out = mine.update({ dt, t, head: headWorld, scene, hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, quat: aimQuat(i).clone(), grip: pressed(i, BTN.grip), ax: pressed(i, BTN.ax) } : null)) });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }
  // Paintball Wars.
  if (gameState === 'pb') {
    const out = pb.update({ dt, t, head: headWorld, hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, quat: aimQuat(i), trigger: pressed(i, BTN.trigger) } : null)) });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }
  updateMyKnife(dt);   // the monster's knife (Circus map)
  updateMySaw(dt);     // the monster's chainsaw (build 104)
  // Escape the Carnival.
  if (gameState === 'carn' || gameState === 'granny') {
    const out = (gameState === 'carn' ? carn : granny).update({ dt, t, head: headWorld, hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, quat: aimQuat(i) } : null)) });
    gore.update(dt);
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }
  // NO VACANCY.
  if (gameState === 'nvac' && nv) {
    loco.boxes = nv.colliders();
    const out = nv.update({ dt, t, head: headWorld, btnAx: pressed(0, BTN.ax) || pressed(1, BTN.ax), hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: pressed(i, BTN.trigger) } : null)) });
    if (out) { wristLines = out; wristColor = nv.hidden ? '#e8c070' : '#ff8060'; }
  }
  // Monster vs Monster.
  if (gameState === 'mvm') {
    const out = mvm.update({ dt, t, head: headWorld, hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual } : null)) });
    if (out) { wristLines = out.slice(0, 2); wristColor = out[2]; }
  }

  if (gameState === 'lobby') updateMonsterRoom('lobby', dt, t, headWorld);
  // Lobby toys: balls, hoop, xylophone, punching bag, DO NOT PRESS.
  if (gameState === 'lobby' && lobbyFun) {
    lobbyFun.update(dt, [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, trigger: pressed(i, BTN.trigger) } : null)), t, { head: headWorld, vel: loco.velocity });
  }
  // Lobby: vote by poking posters, or leave through the door.
  if (gameState === 'lobby' && lobby.atExit(headWorld)) { pulseBoth(0.5, 100); goHub(); }
  // The hole in the hub floor (build 116): where it goes is still to be decided, so for now you land back at the hub spawn.
  if (gameState === 'hub' && hub?.hole?.fellIn(headWorld)) { sound.whoosh(); pulseBoth(0.9, 250); goOcean(); }   // build 162: the hole in the lobby floor drops you into the ocean
  if (gameState === 'evote' && escQ) escQ.updateVote(dt, [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, r: loco.cfg.handRadius } : null)), headWorld);
  // The vote runs on the host (or on you when solo), even while you wait in
  // the hub for friends who are in the lobby.
  const hostsVote = !mpOn() || net.isHost;
  if (hostsVote && gameState !== 'round' && (gameState === 'lobby' || (mpOn() && [...remotes.values()].some((r) => r.state === 'lobby')))) {
    handleVoteEvents(vote.update(dt));
    if (mpOn() && (voteSync -= dt) <= 0) {
      voteSync = 0.2;
      net.send({ t: 'vstate', pi: vote.phaseIndex, c: vote.counts(), tl: vote.timeLeft, done: vote.done, w: vote.armed ? 0 : 1, o: vote.phaseIndex === 0 ? vote.mapPhase.options.map((o) => o.id) : undefined });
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
  const vs = hostsVote ? { phase: vote.phase, counts: vote.counts(), timeLeft: vote.timeLeft, done: vote.done, waiting: !vote.armed } : guestVote;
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
      lobby.showPhase(vs.phase, vs.counts, myVote, vs.timeLeft, vs.waiting);
    }
  }

  updateRemotes(dt);
  updateFear(dt, t, headWorld, headYaw);
  voice.update(dt, [...remotes.values()].map((r) => ({ id: r.id, head: r.shownHead || r.head, hear: !!r.hear, radio: r.radioRoute })), headWorld);
  // Developer powers: the wrist menu, and the hub monster (anyone can be caught by it).
  {
    const dv = devPowers.update({
      dt, t: performance.now() / 1000, isDev, place: gameState, boxes: loco.boxes, scale: playerSize,
      left: handLocals[0] ? loco.hands[0].visual : null, right: handLocals[1] ? loco.hands[1].visual : null, head: headWorld, party: party?.on,
      players: [{ id: 'me', head: headWorld }, ...[...remotes.values()].filter((r) => r.seen && r.state === gameState && !r.dead).map((r) => ({ id: r.id, head: r.head }))],
    });
    if (dv.toggled === 'cone') hud.announce(devPowers.state.cone ? ['CREATOR CONE ON', 'Everyone can see it'] : ['CREATOR CONE OFF'], 2, '#ffc830');
    if (dv.toggled === 'fly') hud.announce(devPowers.state.fly ? ['FLY ON', 'Hold GRIP and point where to go', 'Let go to hover'] : ['FLY OFF'], 2, '#ffc830');
    if (dv.toggled === 'party' && party) {
      const on = !party.on;
      if (on && gameState !== 'hub') {
        // Set it up around you, on the floor under you, below the ceiling here.
        const floor = new THREE.Vector3(headWorld.x, headWorld.y - 0.3, headWorld.z);
        let fy = -Infinity;
        for (const c of loco.boxes) if (floor.x >= c.min.x && floor.x <= c.max.x && floor.z >= c.min.z && floor.z <= c.max.z && c.max.y <= floor.y) fy = Math.max(fy, c.max.y);
        floor.y = fy === -Infinity ? loco.rig.y - SPAWN_DROP : fy;
        party.setOn(true, true, { place: gameState, at: floor, top: ceilingAbove(headWorld) - floor.y });
      } else party.setOn(on, true, on ? { place: 'hub' } : null);
      if (!on && mpOn()) net.send({ t: 'party', on: 0 });
      hud.announce(on ? ['PARTY TIME!', 'Everyone here can see and hear it'] : ['PARTY OVER'], 2, '#ff60c0');
    }
    party?.update({ dt, t: performance.now() / 1000, place: gameState, hands: [0, 1].map((i) => (handLocals[i] ? loco.hands[i].visual : null)), send: (m) => { if (mpOn()) net.send(m); } });
    if (dv.toggled === 'monster') hud.announce(devPowers.state.monster ? ['MONSTER RELEASED', 'It chases whoever is closest'] : ['MONSTER GONE'], 2, '#ffc830');
    devCatchCool = Math.max(0, devCatchCool - dt);
    if (dv.caught && devCatchCool <= 0 && !hubDeath) {
      devCatchCool = 3;
      const m = devPowers.monster.shown;
      const away = new THREE.Vector3(headWorld.x - m.x, 0, headWorld.z - m.z);
      if (away.lengthSq() < 1e-4) away.set(1, 0, 0);
      away.normalize();
      // the hub hall is big: across the room; anywhere else (tight rooms, exits): mostly up
      const side = gameState === 'hub' ? 6 : 1.5;
      loco.velocity.set(away.x * side, gameState === 'hub' ? 5.5 : 6, away.z * side);
      for (const h of loco.hands) h.contact = false;
      sound.scream(); pulseBoth(1, 300);
      hud.announce(['THE MONSTER GOT YOU!', 'Run!'], 2, '#ff4030');
    }
  }

  // Round logic.
  // Frozen (a scream, a web, junk) outside a round: let go after a moment too
  // (build 94 fix: in the school and the Junkyard it never let go).
  if (gameState !== 'round' && stunT > 0 && (stunT -= dt) <= 0) frozenAt = null;
  if (gameState === 'round') {
    handleEvents(round.update(dt));
    // Build 127: bounce pads, vents (survivors only) and moving floors (gadgets.js).
    world.gadgets?.update(dt, t, {
      head: headWorld, floorY: world.root.position.y, loco, alive: !myDead && !myOut && !frozenAt,
      survivor: role === 'survivor',
      onBeast: (ev, at, dist) => { if (dist > 26) return; if (ev === 'charge') sound.growl(); else sound.bang(new THREE.Vector3(at.x, at.floorY + 1, at.z), 0.6); },   // build 131: the pit beasts
      onPad: () => { sound.beep(220, 0.08, 0.2, 'triangle'); setTimeout(() => sound.beep(520, 0.18, 0.16, 'triangle'), 40); pulseBoth(0.7, 90); },
      onVent: () => { sound.whoosh(); pulseBoth(0.4, 200); },
      tooBig: () => hud.announce(['TOO BIG FOR THE VENT', 'Only survivors fit. Wait for them at the other end!'], 2.5, '#ff5040'),
    });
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
        hud.announce(role === 'monster' ? (mimic ? ['YOU CAN TRANSFORM NOW', 'B/Y: turn into the monster and grab them'] : ['HUNT!', 'Find the survivor and grab them']) : mimic ? ['THE MIMIC CAN TRANSFORM NOW', 'Trust nobody'] : ['THE MONSTER IS LOOSE'], 3, '#ff3030');
      }
    }
    const loose = live && releaseIn <= 0;
    updateBlackout(t, live);
    updateChase(dt, headWorld, loose);
    updateLastSurvivor(dt, live);   // build 139
    recordReplay(dt, headWorld);    // build 139
    updateReplay(dt, headWorld);
    showResults(headWorld);
    if (live && !infection) updatePunch(dt, headWorld);

    // AI monsters chase you; touching them (body or hands) kills you.
    for (const m of monsters) {
      if (m.stun > 0) { m.stun -= dt; m.ai.moving = 0; }   // punched (build 104)
      else if (loose) { m.spdMul = 1; const tg = aiTarget(m, headWorld, dt); m.ai.update(dt, tg, round.monsterSpeed * m.spdMul); }
      else m.ai.moving = 0;
      m.model.update(dt, m.ai.pos, m.ai.heading, m.ai.moving);
      if (m.ko > 0) m.ko = Math.max(0, m.ko - dt);
      tilt(m.model.root, m.ko > 0 ? -1.4 * Math.min(1, m.ko * 2) : m.stun > 0 ? -0.35 : 0);
      showDamage(m, m.model, m.hp ?? 100, m.ko > 0 ? null : _V(m.ai.pos.x, m.ai.pos.y + (m.model.height || 2.2 * (m.model.size || 1)) + 0.25, m.ai.pos.z));
      if (m.saw) { const near = Math.hypot(headWorld.x - m.ai.pos.x, headWorld.z - m.ai.pos.z); const rev = loose && !(m.stun > 0) && near < 5 ? 1 : 0; m.saw.userData.run(dt, rev); m.sawSnd.set(rev, live); }
      if (m.skitter) m.skitter.setVolume(Math.min(1, m.ai.moving / 2) * 0.9);
      if (loose) {
        const big = m.model.size / SIZE.monster;   // the Minotaur is a giant
        const touch = (p) => Math.hypot(p.x - m.ai.pos.x, p.z - m.ai.pos.z) < m.model.radius + 0.25 && Math.abs(p.y - (m.ai.pos.y + 0.8 * big)) < 1.6 * big;
        const handTouch = loco.hands.some((h, i) => handLocals[i] && h.visual.distanceTo(_bodyPoint.set(m.ai.pos.x, m.ai.pos.y + 0.65 * m.model.size, m.ai.pos.z)) < 0.55 * m.model.size);
        if (!myDead && !(m.stun > 0) && (touch(headWorld) || (handTouch && !punchCool.some((c) => c > 0)))) killSurvivor(m.saw ? 'half' : m.model.trident ? 'impale' : 'touch');
      }
    }

    // AI survivor: collects scrolls, flees, escapes. Grab it to kill it.
    if (bot) {
      let busy = false;
      if (bot.stun > 0) { bot.stun -= dt; bot.ai.moving = 0; }
      else if (live && !bot.held && seesRound() && role === 'monster' && (() => { const d = Math.hypot(bot.ai.pos.x - headWorld.x, bot.ai.pos.z - headWorld.z); return d < 7 && d > 2.2; })()) bot.ai.moving = 0;   // IT SEES YOU: it freezes when you come near (and runs if you get too close)
      else if (live && !bot.held) {
        const r = bot.ai.update(dt, {
          monster: shadowT > 0 ? shadowFrom : headWorld, scrolls: scrolls.available(), alarm: round.state === 'escape',
          exit: world.gate.pos, theme: round.theme,
        });
        busy = bot.ai.task === 'collect';
        if (r.collected) { scrolls.take(r.collected); handleEvents(round.collectScroll()); }
        if (round.state === 'escape' && world.gate.isOpen && Math.hypot(bot.ai.pos.x - world.gate.pos.x, bot.ai.pos.z - world.gate.pos.z) < 0.9) handleEvents(round.escaped());
      } else bot.ai.moving = 0;
      bot?.model.update(dt, bot.ai.pos, bot.ai.heading, bot.ai.moving, bot.held ? 'held' : busy ? 'collect' : 'walk');
      if (bot) { if (bot.ko > 0) bot.ko = Math.max(0, bot.ko - dt); if (!bot.held) tilt(bot.model.root, bot.ko > 0 ? -1.4 : 0); showDamage(bot, bot.model, bot.hp ?? 100, bot.held ? null : bot.model.worldPoint('head').add(_V(0, 0.3, 0))); }
      // IT SEES YOU: you (the monster) can't see it while it stands still (unless you're holding it)
      if (bot?.model.root) bot.model.root.visible = !(seesRound() && role === 'monster' && !bot.held && stillHidden(bot, bot.ai.moving || 0, dt));
    }
    if (role === 'monster') updateMimic(dt, live);   // it can pick a disguise while it waits to be let out
    else if (mimic && live) updateMimic(dt, live);
    if (role === 'monster') updateGrab(dt, loose && !mimicDisguised(), headWorld);
    // Frozen by a scream: let go after a moment.
    if (stunT > 0 && (stunT -= dt) <= 0) frozenAt = null;
    // Monster abilities: the Y button.
    // The Shade's shadow walk and the Screecher's screech use the same button.
    screamCooldown = Math.max(0, screamCooldown - dt);
    if (shadowT > 0 && (shadowT -= dt) <= 0) { shadowT = 0; sound.shadowFade(false); hud.announce(['VISIBLE AGAIN'], 1.5, '#b080ff'); }
    const screamBtn = pressed(0, BTN.by); // Y (left controller): monster ability
    if (role === 'monster' && loose && screamBtn && !screamLatch && screamCooldown <= 0 && !mimicDisguised()) {
      const sk = mySkin();
      if (sk.scream) doScream(headWorld);
      else if (sk.shadow) doShadowWalk(headWorld);
      else if (sk.screech) doScreech();
      else if (sk.teleport) doTeleport(headWorld);
      else if (sk.web) doWeb(headWorld);
      else if (sk.smash) doSmash(headWorld);
    }
    screamLatch = screamBtn;
    updateOrgans(dt, !myDead && !isGhost());
    gore.update(dt);

    const playing = role === 'survivor' && !myDead && !myOut;
    if (isGhost() && live) updateGhost(dt, headWorld);
    if (hideMode) updateDisguise(dt, live);
    scrolls.update(dt, playing ? hands : [null, null], {
      canCollect: round.state === 'collect',
      onCollect: (it) => { rs.scrolls++; if (mpOn()) net.send({ t: 'scroll', i: scrolls.items.indexOf(it) }); earnCoins(COINS.scroll, ITEM().one); challenge('scroll'); handleEvents(round.collectScroll()); },
      haptic: pulse,
    });
    if (round.state === 'escape' && playing && world.gate.isPast(headWorld)) iEscaped();
    if (round.state === 'countdown') wristLines = [role === 'monster' ? 'YOU ARE THE MONSTER' : 'GET READY', String(Math.ceil(round.countdown))];
    else if (role === 'monster' && releaseIn > 0 && live) { wristLines = ['RELEASED IN', String(Math.ceil(releaseIn))]; wristColor = '#ff6050'; }
    else if (role === 'monster' && live) {
      const sk = mySkin(), ab = sk.scream ? 'SCREAM' : sk.shadow ? 'SHADOW' : sk.screech ? 'SCREECH' : sk.teleport ? 'TELEPORT' : sk.web ? 'WEB' : sk.smash ? 'SMASH' : '';
      const scr = !ab ? '' : shadowT > 0 ? `  ·  INVISIBLE ${Math.ceil(shadowT)}s` : screamCooldown > 0 ? `  ·  ${ab} ${Math.ceil(screamCooldown)}s` : `  ·  ${ab}: Y`;
      wristLines = [(round.theme === 'locate' ? `HUNT  ${round.found}/${round.needed}` : 'HUNT') + scr, formatTime(round.timeLeft)]; wristColor = '#ff6050';
      if (mimic) wristLines[0] = mimicTf > 0 ? 'TRANSFORMING...' : mimicOf === net.id ? 'YOU LOOK LIKE YOU · B/Y = TRANSFORM' : mimicOf ? `YOU LOOK LIKE ${remoteName(mimicOf)}` : disguise >= 0 ? `YOU ARE A ${PROPS[disguise].name}` : mimicCool > 0 ? `MIMIC IN ${Math.ceil(mimicCool)}s` : 'HUNT · A/X = DISGUISE';
    }
    else if (myDead && live) { wristLines = [`GHOST · ${round.alive} alive · ${formatTime(round.timeLeft)}`, ghostPowers.wrist()]; wristColor = '#bfe6ff'; }
    else if (myOut && live) { wristLines = ['ESCAPED!', `${round.alive} still inside`]; wristColor = '#60ff80'; }
    else if (round.state === 'collect') wristLines = [`${ITEM().many} ${round.found}/${round.needed}`, formatTime(round.timeLeft)];
    else if (round.state === 'escape') { wristLines = ['ESCAPE!', formatTime(round.timeLeft)]; wristColor = '#ff6050'; }
    else if (round.state === 'survive') wristLines = [hideMode ? (disguise >= 0 ? `HIDING: ${PROPS[disguise].name}` : 'HIDE · A/X = PROP') : 'SURVIVE', formatTime(round.timeLeft)];

    // Arms: rip yours off, pick arms up, put them on (yours or a friend's).
    const armLines = arms.update(dt, {
      active: playing,
      hands: [0, 1].map((i) => (handLocals[i] ? { pos: loco.hands[i].visual, quat: handQuats[i], trigger: pressed(i, BTN.trigger), busy: !!scrolls.heldBy[i] } : null)),
      shoulders: [0, 1].map((i) => myShoulder(i, headWorld, headYaw)),
      others: [...remotes.values()].filter((r) => r.state === 'round' && roundPlayers?.get(r.id) === 'survivor' && !r.dead && !r.out && r.model?.shoulderWorld)
        .map((r) => ({ id: r.id, shoulders: [0, 1].map((k) => r.model.shoulderWorld(k)), arms: [0, 1].map((k) => r.model.armColor(k)) })),
      remoteHand: (id, i) => { const r = remotes.get(id); return r?.hands[i] ? r.shownHands[i] : null; },
      floorUnder: (p) => gore.floorUnder(p),
      haptic: pulse,
    });
    if (armLines) { wristLines = armLines; wristColor = '#ff6050'; }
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
    fistCurl[i] += (triggerValue(i) - fistCurl[i]) * Math.min(1, dt * 18);
    handMeshes[i].setCurl?.(fistCurl[i]);
    clawHands[i].position.copy(h.visual);
    clawHands[i].quaternion.copy(handQuats[i]);
    const shoulder = myShoulder(i, headWorld, yaw);
    tmp.subVectors(h.visual, shoulder);
    const len = tmp.length();
    const arm = armMeshes[i];
    arm.position.copy(shoulder);
    const thin = playerLook === 'monster' ? 1 : SURV_ARM;   // build 141: thinner survivor arms
    arm.scale.set(playerSize * thin, Math.max(len, 0.01), playerSize * thin);
    arm.quaternion.setFromUnitVectors(up, tmp.divideScalar(len || 1));
  }

  sendPose(dt, headWorld, yaw);
  net.tick(dt);
  if (!wristLines && gameState === 'hub' && vents?.active) { wristLines = vents.wrist(); wristColor = '#60e0ff'; }
  if (!wristLines && (gameState === 'hub' || gameState === 'lobby') && net.code && (net.status === 'waiting' || net.status === 'connected')) wristLines = ['ROOM CODE', net.code];

  if (deathFade > 0 && (deathFade = Math.max(0, deathFade - dt * 0.35)) === 0) deathFx.material.color.setHex(0x8a0000);
  if (!updateScare(dt)) deathFx.material.opacity = deathFade * 0.85;
  {
    const immune = role === 'monster' && mySkin().seeDark; // the Watcher sees in the dark
    const fd = gameState === 'round' && !immune && !litRound() ? flickerDark(t - flickerAt) * (myDead ? 0.5 : 0.97) : 0;
    flickFx.visible = fd > 0; flickFx.material.opacity = fd;
  }
  updateBlur(dt, t);
  updateWebs(dt);
  updateFlat(dt);
  hud.update(t, handLocals[0] ? loco.hands[0].visual : null, headWorld, wristLines, wristColor);
  world.tick(t);
  if (gameState === 'hotel') {
    // Sunny sky, or blue and murky with your head under the pool's water.
    const wet = hotel.underwater;
    scene.fog.color.setHex(wet ? 0x2a9fd0 : HOTEL_SKY); setFog(wet ? 0.3 : 80, wet ? 9 : 800);
    scene.background.copy(scene.fog.color);
  }
  if (gameState === 'mine' && mine?.inWater) { scene.fog.color.setHex(waterWorld.def.fogColor); scene.background.copy(scene.fog.color); }   // build 125: blue-green murk
  // Build 148: the spawn (the warehouse hub) has normal lights: steady (no flicker from the
  // Backrooms lighting), brighter, and a soft grey haze instead of a pitch-black roof.
  if (gameState === 'hub' && lighting) {
    lighting.hemi.color.setHex(0xfff0f4); lighting.hemi.intensity = 2.5;   // (build 162: a soft pink Valentine's glow)
    lighting.ambient.color.setHex(0xffe4ee); lighting.ambient.intensity = 0.9;
    scene.fog.color.setHex(0x9a7a88); scene.background.copy(scene.fog.color);
  }
  // Build 162: the new lobby is big (and the gauntlet is long): see further there.
  if (gameState === 'hub' && camera.far !== 260) { camera.far = 260; camera.updateProjectionMatrix(); }
  else if (gameState !== 'hub' && gameState !== 'ocean' && gameState !== 'hotel' && camera.far === 260) { camera.far = 80; camera.updateProjectionMatrix(); }
  if (gameState === 'ocean' && ocean && lighting) {   // build 155: blue water, darker the deeper you go; a blue sky above it
    const depth = Math.max(0, ocean.w.surfaceY - headWorld.y), k = Math.min(1, depth / 45);
    // Build 157: it's NIGHT (dark sky, moonlight), and the X-ray goggles turn everything green and let you see further.
    lighting.hemi.color.setHex(0x7890c0); lighting.hemi.intensity = 1.0 - 0.5 * k; lighting.ambient.color.setHex(0x6078a8); lighting.ambient.intensity = 0.35 - 0.15 * k;
    if (ocean.under) { scene.fog.color.setRGB(0.04 - 0.03 * k, 0.1 - 0.07 * k, 0.2 - 0.13 * k); setFog(1, 22 - 8 * k); }
    else { scene.fog.color.setHex(0x050913); setFog(120, 1400); }
    scene.background.copy(scene.fog.color);
  }
  if (gameState === 'pb') { scene.fog.color.setHex(0xa8d4f4); setFog(40, 130); scene.background.copy(scene.fog.color); }   // a sunny blue sky (build 80)
  if (gameState === 'carn') { scene.fog.color.setHex(0x1a0c26); setFog(1, 10); scene.background.copy(scene.fog.color); }
  if (gameState === 'granny') { scene.fog.color.setHex(0x0c0806); setFog(1, 12); scene.background.copy(scene.fog.color); }
  if (gameState === 'nvac') { scene.fog.color.setHex(0x0a0706); setFog(2, 16); scene.background.copy(scene.fog.color); }   // a dark old house
  if (gameState === 'evote') { scene.fog.color.setHex(0x0a0404); setFog(9, 30); scene.background.copy(scene.fog.color); }   // a purple foggy night
  hub?.tick(t);
  if (gameState === 'lobby') lobby?.group.userData.vtick?.(t);   // build 162: the balloons bob
  mirrors.render(renderer, scene, camera);
  renderReplay();   // build 139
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
// Build 94: sharper floors and walls when you look along them (anisotropic filtering).
{
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  scene.traverse((o) => { const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of mats) if (m.map && m.map.wrapS === THREE.RepeatWrapping && m.map.anisotropy < aniso) { m.map.anisotropy = aniso; m.map.needsUpdate = true; } });
}
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Multiplayer buttons on the page (before ENTER VR).
document.getElementById('myRoomBtn')?.addEventListener('click', () => backToMyRoom());
// Microphone for the Forest (asked here, on the page, so the headset's
// permission pop-up doesn't interrupt VR). Asked again automatically if it was allowed before.
const micBtn = document.getElementById('micBtn');
const micLabel = () => { if (micBtn) micBtn.textContent = { on: 'MIC ON', denied: 'MIC BLOCKED', none: 'NO MIC', asking: '...' }[mic.state] || 'ALLOW MIC'; };
micBtn?.addEventListener('click', async () => { sound.resume(); micBtn.textContent = '...'; await mic.start(); micLabel(); });
if (localStorage.getItem('hush.mic') === '1') mic.start().then(micLabel);
if (!TEST_ROOM && !params.has('noroom')) net.host(); // open your private room right away
document.getElementById('joinBtn')?.addEventListener('click', () => {
  const code = document.getElementById('codeIn').value.trim();
  if (code.length === 4) net.join(code);
  else document.getElementById('mpStatus').textContent = 'Type the 4-letter code first';
});

// Debug hooks (used by automated checks; harmless for players).
window.__hush = { cello, gauntlet, ocean, oceanWorld, goOcean, replay, lastS, nv, goNv, renderer, voice, hotel, hotelWorld, goHotel, lab, labWorld, goLab, mvm, mvmWorld, goMvm, elev, elevWorld, goElev, grav, gravWorld, goGrav, pb, pbWorld, goPb, carn, carnWorld, goCarn, granny, grannyWorld, goGranny, escQ, escRoom, goEscRoom, devRoom, devButton, updateBoard, get tinyNow() { return tinyNow; }, survival, station, itemRoom, goSurvival, mic, forest, forestWorld, goForest, setDebugInput(d) { debugInput = d; }, grab, gore, updateGrab, get role() { return role; }, get monsters() { return monsters; }, get bot() { return bot; }, get myHp() { return myHp; }, get koT() { return koT; }, get mySaw() { return mySaw; }, get myTrident() { return myTrident; }, takePunch, sawCut, tridentStab, loco, scene, BUILD, round, scrolls, lobby, vote, goHub, goLobby, hub, startRound, handleEvents, get state() { return gameState; }, scare, jumpScare(after, skin) { scare.done = false; if (skin) scareSkin = skin; jumpScare(after); }, get world() { return world; }, get grid() { return grid; }, worlds, useMap, markers, terminalKey, get myName() { return myName; }, get isDev() { return isDev; }, set isDev(v) { isDev = v; }, get playerSize() { return playerSize; }, play, devPowers, cannon, freeCannon, party, get myColor() { return myColor; }, get termPage() { return termPage; }, get typedCode() { return typedCode; }, net, remotes, get remote() { return [...remotes.values()][0]; }, get beingHeld() { return !!beingHeldBy; }, get roundPlayers() { return roundPlayers; }, get myDead() { return myDead; }, daily, challenge, dailyBoard, get disguise() { return disguise; }, get mimic() { return mimic; }, get mimicOf() { return mimicOf; }, get mimicCool() { return mimicCool; }, get decoys() { return decoys; }, get hideMode() { return hideMode; }, get mySpeed() { return mySpeed; }, get infection() { return infection; }, onInfected, ghostPowers, get flickerAt() { return flickerAt; }, isGhost, get myOut() { return myOut; }, iEscaped, lobbyFun, hubFun, monsterRooms, refreshMonsterRooms, monsterSkins: { MONSTER_SKINS, escapes, setEscapes, mySkin, selectSkin }, get blackoutNow() { return blackoutNow; }, get stunT() { return stunT; }, get screamCooldown() { return screamCooldown; }, get shadowT() { return shadowT; }, get blurT() { return blurT; }, shop, vents, hazards, get hubDeath() { return hubDeath; }, zip, coinsApi: { coins, setCoins, wearing, buy, toggleWear }, earnCoins, get frozen() { return !!frozenAt; }, arms, setMyColor, get myShoulders() { return arms.lastShoulders; }, radio, hallu, mirrors, mine, mineWorld, waterWorld, goMine, mineSave, swimStroke, SWIM, progress, get sanity() { return sanity; }, set sanity(v) { sanity = v; }, get radioNoiseList() { return radioNoiseList; } };
