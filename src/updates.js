// HUSH: the UPDATE BOARD (build 67). A big notice board on the main hall's
// front wall listing every update the game has ever had, newest at the top.
// Poke the UP / DOWN arrows beside it to scroll back through older ones.
import * as THREE from '../lib/three/three.module.js';

// [build, title, what changed]. NEWEST FIRST. Add new builds at the top.
export const UPDATES = [
  [164, 'Gallery lobby', 'The lobby is plain now: a white floor, black walls and paintings. It runs smoother, and a portal glitch is fixed.'],
  [163, 'All in the lobby', 'The Gauntlet, item shop, head basketball and monster select are all out in the lobby now. And a cello you can play!'],
  [162, 'The new lobby', 'A big red Valentine octagon! Trampoline tower, a hole to the ocean, the Gauntlet obstacle course and cosy lounges.'],
  [161, 'The shark', 'A shark hunts the deep ocean! Swimming now works like arm-walking. The trampoline floors are twice as high.'],
  [160, 'Swim + raft recycler', 'Pull the water to swim forward (reaching back barely slows you). Big raft with a RECYCLER. BTM lobby: see everyone.'],
  [159, 'Bigger Haunted School', 'The school has 9 new rooms: music, art, an auditorium, bathrooms, nurse, principal, lounge, computer lab and janitor.'],
  [158, 'The huge ocean', 'The ocean is 20x bigger and much easier to swim in. The X-ray goggles now beep faster the closer you get to trash.'],
  [157, 'X-ray goggles', 'Night falls on the ocean. Grab the X-RAY GOGGLES on the raft to see trash glow through rock and sand (A/X: on-off).'],
  [156, 'Mountains and the deep cave', 'The ocean is ringed by snowy mountains. Find THE DEEP CAVE at the far end: it winds down to a cavern full of diamonds.'],
  [155, 'The Ocean', 'The dark opening drops you in the sea! Grab the backpack, collect trash (deeper = better), sell it at the RECYCLER.'],
  [154, 'The dark opening', 'High above Be The Monster is a dark hole in the wall. Jump in and fall all the way down into the caves (the Mines).'],
  [153, 'Faster bounces', 'The giant trampoline builds up twice as fast: about 5 bounces takes you all the way up to Be The Monster.'],
  [152, 'Be The Monster: top level', 'Be The Monster is a giant portal on level 5, the highest ledge. Bounce all the way up to reach it!'],
  [151, 'The giant trampoline!', 'The game modes room floor is one huge trampoline. Bounce higher each time to reach the portals on levels 2, 3 and 4.'],
  [150, 'Lore walls and a balcony', 'Notes on the spawn walls tell what happened to the night shift. Floor 2 is now a balcony you can see from below.'],
  [149, 'Normal lights in the spawn', 'The warehouse spawn is brighter and steady: no flicker, no fake light beams, a grey roof and a clean floor.'],
  [148, 'New map: Haunted School', 'Be the Monster has a haunted school map: lockers, classrooms, a library, a science lab, a cafeteria and a gym.'],
  [147, 'Natural fur colours', 'Fur comes in normal animal colours now. Patterns are a darker shade of your fur so they blend in.'],
  [146, 'You are a lemur now!', 'Survivors are furry lemurs: white face and belly, amber eyes, big ears and a ringed tail that swings as you run.'],
  [145, 'Real 3D fur, little legs', 'Survivors have real fluffy 3D fur, a chunky plush body, a big head, thick arms, little legs and flatter eyes.'],
  [144, 'Plush fur, speckled faces', 'Survivors look like soft toys: thick fluffy fur with fuzzy edges, and pale speckled faces, chests and hands.'],
  [143, 'No more glowing players', 'Survivors don\'t glow any more: no glowing cracks and no floating sparkles. Your pattern stays as plain fur markings.'],
  [142, 'New faces: glassy eyes', 'Survivors have big glossy dark glass eyes with grey rims and a thin glow ring, and a calm closed mouth.'],
  [141, 'Smaller arms and heads', 'Survivors have thinner arms, smaller hands and slightly smaller heads, on your own body and everyone else\'s.'],
  [140, 'Cheesy insides, thick necks', 'Tear a survivor open and out comes stringy, slimy, melted yellow cheese, not organs. Survivors have thick necks now.'],
  [139, 'Last survivor + death replay', 'One left: the lights go blood red and a lonely ticking drone plays. Caught? Watch a slow-mo replay from its eyes.'],
  [138, 'A scarier catch', 'Caught: silence and breathing in your ear, then it lunges and bites, blood hits your eyes and your heart stops.'],
  [137, 'Lobby looks + round results', 'Free glow colour and fur pattern at the lobby computer. Red pulse in chases, close-call coins, and a results board.'],
  [136, 'Real lighting, bloody monsters', 'Lamps cast pools of light with dark gaps and shadows behind walls. Monsters are bigger, blood-splattered and furry.'],
  [135, 'Daily shop, more lifelike', 'Shop stock changes every day with a daily deal. Softer corner shadows and bumpy walls and floors. Maps tweaked slightly.'],
  [134, 'Chase and run', 'The monster stalks till it spots you, then roars and CHASES: chase music, adrenaline speed. Break sight to lose it.'],
  [133, 'No atrium pillars, open maps', 'Atrium pillars gone. The other maps open up like the Backrooms: wider doorways, railings, ramps down to rooms below.'],
  [132, 'Open Backrooms, big ledges', 'Backrooms rebuilt way more open: pillar halls, wide doorways, railings. Atrium ledges: fewer, bigger, to stand on.'],
  [131, 'Atriums everywhere + THE PIT', 'Every monster map gets a huge sunken atrium with climbing ledges. Circus: a pit in the ring where a lion and bear fight.'],
  [130, 'The atrium is one huge room', 'Backrooms: no more half-floors in the atrium. One giant room 3 floors tall, a walkway round the top and a long ramp down.'],
  [129, 'Sunken atrium + ramp rooms', 'Backrooms: the maze is level 3 now. The atrium drops 2 floors below it, and 6 ramps sink down to rooms. Circus: less clutter.'],
  [128, 'Forts, ramps and lifts', 'Be the Monster maps get forts to hide in, ramps to run up, moving lifts, pyramids, stepping stones and themed blocks.'],
  [127, 'Map gadgets + Mimic transforms', 'Monster maps: bounce pads, vents, belts and towers to climb. The Mimic hides as a player, then B/Y TRANSFORMS.'],
  [126, 'The hub is way bigger', 'The main hall is 60 m by 48 m now (it was 32 by 28) and taller, with more crates, belts, lamps and junk to climb.'],
  [125, 'Flooded Caves and an eel', 'The caves are 3x bigger. At level 20 dive into the water hole: swim, mine new ores and hide from THE EEL.'],
  [124, 'New map: The Theater', 'Be the Monster has a movie theater map with two theaters. The map vote now shows 3 random maps.'],
  [123, 'More lifelike monsters', 'Every monster has skin pores and wrinkles, light glowing red through thin edges, and a damp sheen in your headlamp.'],
  [122, 'The devil has a trident', 'Playing THE HOLLOW? You hold a red trident instead of a chainsaw. Stab a survivor with it to impale them.'],
  [121, 'Level 4 is a beaten devil', 'THE HOLLOW is now a bruised, chained devil with a broken horn and no legs. It drags itself on its arms.'],
  [120, 'Level 3 redrawn: guitar smash', 'THE WATCHER now has two heads and a hole in its belly. Y swings a smashed guitar that pancakes survivors.'],
  [119, 'Scarier level 2', 'The level 2 monster is bigger and shaggier, with a cracked skull face, uneven sockets and wounds rotted to the bone.'],
  [118, 'New level 2 monster', 'The level 2 monster is now a rotting, bloody, dark-furred crawler with a skull face, fangs and its ribs showing.'],
  [117, 'The hole moved', 'The huge hole is now in the middle of the main hub floor, not the Be the Monster lobby.'],
  [116, 'The hole', 'A huge jagged hole has opened in the lobby floor. Where does it lead? Nobody knows yet...'],
  [115, 'Lantern light', 'The lobby lanterns now light up the rooms with a warm glow.'],
  [114, 'Two rooms, smash window', 'The lobby is two rooms with a big open doorway, wall lanterns and a window you can jump through to smash.'],
  [113, 'Grey lobby, big posters', 'The Be the Monster lobby has a twice-as-high ceiling, grey walls, a dark grey floor and 5x bigger vote posters.'],
  [112, 'Bigger lobby', 'The Be the Monster lobby is 3 times bigger, with more windows, arcades, plants and a second sofa corner.'],
  [111, 'Smaller heads', 'Player heads are 20% smaller. Hats shrink to fit.'],
  [110, 'Round arms, big eyes', 'Players have soft round arms and shoulders, big round dark eyes, a taller face and an open mouth.'],
  [109, 'Slimmer players', 'Players have a slimmer, longer body with thinner arms and a big round belly patch.'],
  [108, 'Open wounds', 'The Pale One looks more lifelike: smooth bloody skin, big wet open wounds and a torn-open belly.'],
  [107, 'Darker Pale One', 'The Pale One has darker grey skin.'],
  [106, 'The Pale One reborn', 'The level 1 monster has a new look: bloodstained grey skin, red horn ears, red claws and a mouth that covers its face.'],
  [105, 'Four punches kill', 'Punches leave wounds you can see and a health bar over the head. Four punches and a survivor is dead.'],
  [104, 'Chainsaw and punches', 'The monster has a CHAINSAW. Punch anyone (the monster, the AI, players): knock them back and down. No more bowling or gong.'],
  [103, 'Backrooms: new rooms', 'A new wing: a mannequin showroom, bedrooms, a pillar hall, side rooms and storage. The gate moved to its far wall.'],
  [102, 'Hub, lobby, hospital glow-up', 'Real windows out at the night, sofa corners, arcade machines and plants in the hub, the lobby and the hospital.'],
  [101, 'More creative maps', 'Windows (with a night view outside), sofa corners, arcade machines, pillars, plants and skylights in every map.'],
  [100, 'NO VACANCY', 'New in Escape the Monsters: go door to door to ROOM 100. When the lights flicker, hide in a wardrobe or under a bed!'],
  [99, 'MIMIC mode', 'New game mode: the monster can look like any player or a prop. Touch someone you suspect to stun it!'],
  [98, 'Huge caves + the Crawler', 'The mine is a real cave now, 5x bigger. Ride the minecart deep in. A blind Crawler hunts by sound: mine quietly.'],
  [97, 'Monster unlocks', 'A monster now needs BOTH its escapes and its level to unlock. The Scrapper: 250 escapes + level 30.'],
  [96, 'Darker mines', 'The mine is much darker now, so the ore glows: copper and iron shine, and crystals light up the rock blue.'],
  [95, 'THE MINES', 'Take the elevator at the end of the hub hallway down to the Starter Mine. Mine ore, sell it, upgrade.'],
  [94, 'Fixes + a bigger forest', 'Elevators go back when you get off. No more stuck frozen. Bigger, darker forest. More lifelike look.'],
  [93, 'The abandoned school', 'Hallway off the hub, rusty elevator down to a 2-floor school maze. Salvage room: right, then left.'],
  [92, 'Backpacks + box opener', 'Grip a box, let go over your shoulder: it goes in your backpack. Open boxes at the station.'],
  [91, 'Forest junkyard', 'The Junkyard is in a forest now: rusting buses, cars and trucks, barrels, tyres and logs among the trees.'],
  [90, 'Open junkyard', 'The Junkyard is an open yard of junk heaps now (not a maze). The elevator is old and rusty.'],
  [89, 'Headlights + the Junkyard', 'Y: headlight. The Salvage Maze is now a junkyard, down a mineshaft elevator.'],
  [88, 'The Salvage Maze', 'New hub portal: smash junk among ALL the monsters, find the station, level up, unlock monsters.'],
  [87, 'Atrium is back', 'The Backrooms top-right corner is now a small 3-floor Atrium: balconies, bridges, stairs.'],
  [86, 'Lights on', 'Be the Monster rounds are lit normally now. NORMAL LIGHTING theme is now DARK: fog and blackouts.'],
  [85, 'Smaller maps', 'Backrooms, Workshop, Labyrinth and Circus shrunk to about the Playplace size: no hiding far away.'],
  [84, 'Bright Playplace', 'Playplace lit up: bright padded walls, a sky ceiling, lights still flicker. Intro page shows the build.'],
  [83, 'The Playplace', 'New small Be the Monster map: a play centre with a climbing tower and balcony. No hiding, lots of chasing.'],
  [82, 'Radios, sanity and mirrors', 'Walkie-talkie on your hip (the monster hears it). Alone too long? You hallucinate. Mirrors lie.'],
  [81, 'It sees you', 'Be the Monster themes: IT SEES YOU (stand still and the monster cannot see you) and NORMAL LIGHTING.'],
  [80, 'Capture the flag', 'Paintball is CAPTURE THE FLAG on a green village map with castles and a waterfall. Arms no longer cross.'],
  [79, 'Portal floor 2', 'The game modes room has a FLOOR 2 with 4 portals (stairs on the left wall). Grandma and the Shade walk now.'],
  [78, 'Grandmas 3 floors', "Grandma's house has an UPSTAIRS and a BASEMENT. Stairs at the back of the hall. Find 12 keys on 3 floors."],
  [77, 'Grandmas woods', "Pine trees in Grandma's front yard and a thick dark forest all around her house."],
  [76, 'Hidden keys', "Grandma's keys hide on the floor by furniture, on tables and in corners. 16 random spots each round."],
  [75, 'Hidden tickets', 'Carnival tickets hide behind stalls, tents and trees, 20 random spots each round. Pine forests grow in the carnival.'],
  [74, 'Hub portals', 'Blue BACK TO HUB portals in the Carnival and Grandma\'s House. The Forest red door now works during the hunt too.'],
  [73, 'Portal fix', 'ESCAPE THE MONSTERS is now the purple portal LEFT of the blast door (the open door hid it). BE THE MONSTER is by the tunnel.'],
  [72, "Escape Grandma's House", "New: Escape Grandma's House! Find 10 keys, dodge Grandma's cleaver. Escape portal: Forest, Carnival, Grandma. Lab is back."],
  [71, 'Escape the Monsters', 'Forest, Lab, Carnival and Elevator are now one portal. Stand in it 10 s with up to 4 friends, then vote on where to go.'],
  [70, 'The Circus', 'New Circus map: monsters get a knife. Carnival is 2x bigger, foggy, with trees and bodies. Forest prisoner keeps up.'],
  [69, 'Escape the Carnival', 'Grab 8 tickets to open the gate. A knife clown on a tricycle hunts you. Caught? Caged till a friend frees you. Scope fixed.'],
  [68, 'Paintball Wars', 'Red vs blue in a junkyard with two forts. Your paintball gun has a REAL scope: bring it to your eye to zoom in.'],
  [67, 'The update board', 'This board! Every update ever, newest at the top. Poke the arrows to scroll.'],
  [66, 'Secret developer room', 'A hidden handprint opens a room only the creator can enter, with a trophy wall and fun control buttons.'],
  [65, 'Gravity Tag', 'New game mode: a broken space station with NO gravity. Push off floating junk to drift. Infection tag, 3 minute rounds.'],
  [64, 'Squish the organs', 'Pick up loose organs with GRIP. Squeeze the trigger or clap them to pop them in a blood explosion.'],
  [63, 'The CREATOR cone', 'An upside-down cone hat that says CREATOR. Only the game\'s maker can wear it.'],
  [62, 'Free cannon fix', 'The free cannon was inside a steel pillar and got you stuck. It moved.'],
  [61, 'Real portals', 'Game mode doors are now mossy stone arches with glowing runes and a swirling portal.'],
  [60, 'The Haunted Elevator', '25 floors, each a quick timed minigame. How high can you get?'],
  [59, 'Monster vs Monster', 'Two monster teams, RED and BLUE, fight in a crumbling arena.'],
  [58, 'Free cannon + smoother hub', 'A red cannon in the hall that aims anywhere. The hub runs smoother. Dev powers work in every mode.'],
  [57, 'Escape the lab', 'A creepy lab with 3 rooms: find the code, pull the levers, get the key. A monster wakes at 8 minutes.'],
  [56, 'Monkey cannon + party mode', 'Fire yourself at a target wall. The creator can turn on a party with lights and music.'],
  [55, 'Play warehouse', 'Head hoops, an obstacle race and a target range, with a score board. Developer powers: fly and spawn a monster.'],
  [54, 'Developer tag', 'A special name tag for the game\'s maker. A smaller Labyrinth. Torn-off heads have a long spine.'],
  [53, 'Voice chat', 'Talk to players near you. Taunts in hide & seek. A water slide and secret spots in the hotel.'],
  [52, 'Hotel hide & seek', 'Its own game: a hotel with a pool and an ocean view. Hide from the seeker.'],
  [51, 'Daily challenges', '3 new challenges every day for coins, plus a bonus for doing all 3.'],
  [50, 'Hide & seek', 'Disguise yourself as an object (a barrel, a chair...) and hide in plain sight.'],
  [49, 'Infection mode', 'Whoever the monster catches becomes a monster too.'],
  [48, 'Ghost mode', 'When you die you become a ghost who can still mess with the monster.'],
  [47, 'Hydraulic press + furnace', 'Crush yourself in the press or walk into the furnace fire. Cartoon hands.'],
  [46, 'The Vents', 'Crawl through tiny vents to find 3 orbs. Costumes in the shop. Trigger makes a fist. Faster monsters.'],
  [45, 'The Labyrinth', 'A new maze with a giant Minotaur. A darker forest, gun levels, more realistic bodies.'],
  [44, 'Bigger forest', 'The forest is 4x bigger with hidden keys.'],
  [43, 'The Stalker hears you', 'In the forest the monster hunts by sound: your voice and your steps.'],
  [42, 'The Forest', 'A new game mode in a dark foggy forest. The Backrooms got smaller.'],
  [41, 'Extreme Survival finished', 'All 8 hospital floors, monster levels 3-5 and a high-score board.'],
  [40, 'Slimmer bodies, real gore', 'Thinner survivors and much more realistic blood and organs.'],
  [39, 'Grey fingers', 'Thick, smooth, rounded grey fingers.'],
  [38, 'Rounder monkeys', 'Round heads with big round eyes.'],
  [37, 'Zipline', 'A zipline in the hall and bigger doors.'],
  [36, 'Item shop', 'Earn coins and buy hats and accessories. Try them on in the mirror.'],
  [35, 'Y button abilities', 'Monster abilities moved to the Y button.'],
  [34, 'The Weaver', 'Monster level 8 (200 escapes): spit webs at survivors.'],
  [33, 'Readable monster signs', 'Monster select signs you can read up close.'],
  [32, 'The Lurker', 'Monster level 7 (150 escapes): teleport around the maze.'],
  [31, 'Two more monsters', 'More monsters to unlock and a clearer select room.'],
  [30, 'Monster select', 'A ladder of monsters you unlock by escaping.'],
  [29, 'Office junk', 'Old office chairs, desks and junk all over the Backrooms.'],
  [28, 'Sticky walls are back', 'Walls and ceilings grip your hands again.'],
  [27, 'No more wall launches', 'Shoving a wall doesn\'t fling you any more.'],
  [26, 'Hall toys', 'A bowling lane and other toys in the factory hall.'],
  [25, 'Rip your arms off', 'Grab one of your arms with your other hand and pull.'],
  [24, 'Survival team + toys', 'Extreme Survival gets a team, a gun and a noise maker. Toys in the lobby.'],
  [23, 'Bloodier tearing', 'Way more blood when a survivor is ripped apart. Real-looking hands.'],
  [22, '10 players', 'Up to 10 players in one room.'],
  [21, 'No sticking to walls', 'Only floors and the tops of things grip your hands.'],
  [20, 'Blast door moved', 'The blast door is straight ahead when you leave the tunnel.'],
  [19, 'Extreme Survival', 'Behind the blast door: survive a monster-filled hospital.'],
  [18, 'Blast door', 'A bigger game modes room with a giant bomb-shelter door.'],
  [17, 'The Atrium', 'A big open room added to the Backrooms.'],
  [16, '3x bigger maps', 'Every Be the Monster map is 3 times bigger.'],
  [15, 'Jump scare', 'The monster lunges into your face when it gets you.'],
  [14, 'Santa\'s Workshop', 'A 4x bigger lobby and a new map, Santa\'s Workshop.'],
  [13, 'The factory hub', 'A huge factory with a tunnel to the game modes room.'],
  ['1-12', 'The beginning', 'Climbing with your arms, the Backrooms maze, scrolls, the pale monster, lobby voting and playing online with a friend.'],
];

const PER_PAGE = 5;

// The board, in hub-local metres: centre (x, y) on the hall's front wall
// (z = wallZ, facing -z into the hall).
export function buildUpdateBoard(group, O, { x = 5.3, y = 4.1, wallZ = 13.93 } = {}) {
  const Wd = 3.3, Ht = 2.25;
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * Ht / Wd);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Group();
  board.position.set(x, y, wallZ); board.rotation.y = Math.PI; group.add(board);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.14, Ht + 0.14, 0.06), new THREE.MeshLambertMaterial({ color: 0x2a3a4a }));
  frame.position.z = -0.03;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Ht), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.z = 0.012;
  board.add(frame, face);
  // Arrow buttons on the right of the board.
  const arrows = [];
  // Below-left of the board (beside the HUSH sign), low enough to reach.
  for (const [dir, dy] of [[-1, -1.75], [1, -2.25]]) {
    const btn = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.06), new THREE.MeshLambertMaterial({ color: 0x222830 }));
    const sh = new THREE.Shape(); sh.moveTo(-0.11, -0.06 * dir); sh.lineTo(0.11, -0.06 * dir); sh.lineTo(0, 0.08 * dir);
    const tri = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0x60d0ff }));
    // dir -1 = UP (newer), so the triangle points up.
    tri.scale.y = -1; tri.position.z = 0.032;
    btn.add(base, tri); btn.position.set(-Wd / 2 - 0.55, dy, 0.03); board.add(btn);
    arrows.push({ dir, btn, tri, latch: false });
  }
  const pages = Math.ceil(UPDATES.length / PER_PAGE);
  let page = 0;
  const wrap = (g, text, maxW) => {
    const words = text.split(' '), lines = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line); return lines;
  };
  function draw() {
    const g = c.getContext('2d'), W = c.width, H = c.height;
    g.fillStyle = '#0c141c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#60d0ff'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center';
    g.fillText('UPDATES', W / 2, 62);
    g.fillStyle = '#7a8a9a'; g.font = '24px sans-serif';
    g.fillText(`newest first  ·  page ${page + 1} of ${pages}  ·  poke the arrows to scroll`, W / 2, 96);
    g.textAlign = 'left';
    let yy = 124;
    for (const [n, title, text] of UPDATES.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE)) {
      const newest = n === UPDATES[0][0];
      g.fillStyle = newest ? '#16303a' : '#121c26'; g.fillRect(20, yy, W - 40, 106);
      g.fillStyle = newest ? '#ffd040' : '#60d0ff'; g.font = 'bold 30px sans-serif';
      g.fillText(`BUILD ${n}`, 36, yy + 40);
      g.fillStyle = '#ffffff'; g.fillText(title.toUpperCase() + (newest ? '  ★ NEW' : ''), 250, yy + 40);
      g.fillStyle = '#b8c4d0'; g.font = '25px sans-serif';
      wrap(g, text, W - 290).slice(0, 2).forEach((l, i) => g.fillText(l, 250, yy + 70 + i * 28));
      yy += 114;
    }
    tex.needsUpdate = true;
    for (const a of arrows) a.tri.material.color.setHex((a.dir < 0 ? page > 0 : page < pages - 1) ? 0x60d0ff : 0x30404a);
  }
  draw();
  const tmp = new THREE.Vector3();
  return {
    board, arrows, get page() { return page; }, pages,
    scroll(d) { const p = Math.max(0, Math.min(pages - 1, page + d)); if (p !== page) { page = p; draw(); return true; } return false; },
    // hands: world positions (or null). Returns true when the page changed.
    update(hands) {
      let changed = false;
      for (const a of arrows) {
        a.btn.getWorldPosition(tmp);
        const near = hands.some((h) => h && h.distanceTo(tmp) < 0.2);
        if (near && !a.latch) { a.latch = true; changed = this.scroll(a.dir) || changed; a.btn.position.z = 0.0; }
        if (!near && a.latch) { a.latch = false; a.btn.position.z = 0.03; }
      }
      return changed;
    },
  };
}
