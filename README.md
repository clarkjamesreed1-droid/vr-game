# HUSH: VR Horror (Meta Quest 3S)

Multiplayer VR horror with arm-based locomotion: survivors collect scrolls and escape a monster in a Backrooms-style maze.

▶ **Play:** in the Meta Quest browser open https://raw.githack.com/clarkjamesreed1-droid/vr-game/main/index.html and tap **ENTER VR**.
(GitHub Pages address https://clarkjamesreed1-droid.github.io/vr-game/ once Pages is enabled.)

## Layout
- `index.html`: page that loads the game
- `src/main.js`: scene, VR setup, controllers, game loop
- `src/locomotion.js`: arm-based movement physics (no rendering; unit-tested)
- `src/world.js`: movement test room (open with `?map=test`)
- `src/map.js`: builds a map from a text layout · `src/maps/backrooms1.js`: the Backrooms 1 layout (edit by hand)
- `src/hub.js`: main hub (abandoned factory) with doorway portals to each game mode
- `src/lobby.js`: lobby room + poke-to-vote posters · `src/vote.js`: vote cycle (map → mode → theme)
- `src/round.js`: round rules for Locate (scrolls, alarm, escape) and Survival themes
- `src/ai.js`: grid pathfinding + AI monster / AI survivor brains · `src/creatures.js`: pale top-half monster, tearable survivor, claw hands · `src/gore.js`: falling body parts + goo
- `src/scrolls.js`, `src/hud.js`, `src/audio.js`: scroll pickup, wrist display/announcements, synthesized sound
- `lib/three/`: three.js r187 (vendored, MIT)
- `tests/`: run `for t in tests/*.test.mjs; do node $t; done`
- `docs/GDD.md`: design document · `docs/DECISIONS.md`: decision log
- `scripts/autocommit.sh`: auto commit + push

## Status
Solo play: factory hub → Be the Monster lobby + voting → 50/50 role roll → round vs AI (pale monster that kills on touch, or an AI survivor you grab, carry, and tear apart) → lobby. Add `?role=monster` or `?role=survivor` to force a role.

2-player multiplayer: one player presses **HOST** and reads out the 4-letter code; the other types it and presses **JOIN**. Do it on the web page before ENTER VR, or in VR on the **old computer at the back of the lobby** (poke the keys). The host runs the vote; rounds are one monster vs one survivor (no AI). Next: more players.

Build 13: huge factory hub (machines, crates, catwalk, furnace, forklift) with a tunnel to the GAME MODES room (Be the Monster + coming-soon doors); computers in the hub and the lobby (CODE / NAME / COLOR pages); name tags over your friend; 8 monkey colours; 3-finger hands; survivors 5% smaller, the monster (and you, as the monster) 25% bigger; Backrooms 10% bigger; escape through a big barred EXIT gate that rises when all scrolls are found; A/X respawn only in the hub and lobby.
Build 14: the Be the Monster lobby is 4x bigger (16x16 m, bigger posters, old furniture). New map **Santa's Workshop** (`src/maps/workshop.js`): two floors joined by staircases (maps can now have `floors: [...]`, stairs `^ v < >`, holes `~`, trees `T`); the AI walks up and down stairs. Every minute of a round there's an 8-second **blackout**: pitch black, and the monster and survivors see glowing markers on each other through walls.

Build 15: **jump scare** when the monster gets you (AI touch kill, or a friend monster grabbing you): the pale monster lunges into your face with a strobing light, red flash, screen shake, controller rumble and a loud synthesized high-pitched scream (`Sound.scream()` in `src/audio.js`), then cuts to black and "YOU DIED".

Build 16: every Be the Monster map is **3x bigger**. Each map file still holds one hand-drawn section; `src/maps/expand.js` joins three flipped copies into an L shape (shared walls get doorways, one monster spawn, one gate).

Build 17: **The Atrium** in the Backrooms (`src/maps/atrium.js`) fills the empty corner of the L: a wide hallway from the maze leads to one giant room, three floors tall. The upper floors are not real floors, just balconies around the walls and catwalk bridges over the drop, joined by staircases (stairs now work between any floors). The other way out: a door off the first balcony, down a staircase, into another part of the maze. Layout characters added: `%` sealed ceiling, `@` outside the building.

Build 18: the hub's game-modes room is bigger (18 x 16 m, 11 m tall) and has a giant bomb-shelter **blast door** (3x a normal door) on the right wall for the upcoming Extreme Survival mode: hazard stripes, locking wheel, bolts, rivets, a rotating red beacon. Closed ("COMING SOON") for now; `hub.blastDoor.open()` spins the wheel and rolls it aside.

Build 19: **Extreme Survival, step 1** (`src/survival/`). Walk up to the blast door in the game-modes room: it spins its wheel and rolls aside. Walk in and you're in an **abandoned subway station** (`station.js`) with an old train on each side. Step into either train: it leaves in 10 s (step out to cancel), the doors slam and you land in the bright **item room** (`itemroom.js`) with one giant poster: poke an item within 30 s (Med kit and Strong arm work now; Noise maker and Shotgun come next). Then you're in **St. Ash Hospital** (`src/maps/hospital.js`, first 3 of 8 floors, stairs and collapsed holes). Pick up **rocks and crowbars** with the trigger, swing and let go to throw (`throwables.js`: hand speed = throw speed, gravity, bouncing). Monsters have **health** (level 1 the pale one, 100 HP; level 2 **the Crawler**, 150 HP, `crawler.js`, from the creator's picture). Every kill brings the dead monster back **plus** a stronger one. They speed up the longer you last. Your score is how long you survive (best time saved), shown with your kills. Also: only the place you're in is drawn now (hub, lobby, station...), which helps frame rate. Dev tool: `tests/preview.html?model=crawler` shows a monster model.

Build 20: the **blast door is now straight ahead** when you come out of the tunnel, in the middle of the game-modes room's back wall, and it opens as soon as you walk into the room. Be the Monster moved to the left of it (under "CHOOSE A GAME MODE"), a COMING SOON door to the right. The hub sign now mentions the blast door.

Build 21: **no more sticking to walls.** Only floors and the tops of things (crates, steps, ledges) grip your hands now. Walls and ceilings are slippery: a hand on a wall slides along it, can't hold you up (you slide down), and dragging it sideways doesn't drag you. Shoving a wall hard still throws you away from it, so wall jumps work. (`src/locomotion.js`, 4 new tests.)

Build 22: **up to 10 players in a room.** HOST gives a 4-letter code; up to 9 friends JOIN with it (an 11th is told the room is full). Everyone connects to the host, who passes messages on (`src/net.js`; poses are bundled 15 times a second). In Be the Monster everyone waiting in the lobby plays: one random monster (two in "Two monsters" mode with 3+ players), the rest survivors (`src/roles.js`), scrolls = survivors x 1.5. Dying no longer ends the round: you watch (nobody sees you) until every survivor is dead or out. Survivors win if anyone escaped. Players who leave mid-round are counted out. Players elsewhere (hub, Extreme Survival) aren't pulled into the round. Dev tool: `tests/net.html` (networking only, for many-player tests).

Build 23: **much bloodier tearing** and **real hands**. Ripping a survivor apart now sprays bright wet blood (hundreds of droplets in one instanced mesh), the stumps pump arterial spurts, pieces drip a trail while you carry them, and blood pools spread on the floor. Torn in half: intestines hang out of both halves, ribs and spine show, strings of guts stretch between the halves until they snap, and a heart, liver, stomach, lung, kidneys and guts spill out and splat (`src/organs.js`, `src/gore.js`). Head pulled off: spine and windpipe hang from it, the neck gushes. A wet ripping sound. Other players watching see it too. Monkey hands rebuilt so they look like hands, not feet: 3 jointed, slightly curled fingers plus a thumb, a pale palm pad and fingertip pads, knuckles and a fur cuff, built to sit in the controller grip the way your real hand does. `tests/preview.html?model=gore` / `?model=hands` show them.

Build 24: **Extreme Survival gets a team, a gun and a noise maker; the lobby gets toys.** No HOST button any more: you're always in your own private room, and its code stays the same between visits (saved on the headset). JOIN a friend's code; MY ROOM takes you back to yours. Extreme Survival: up to 5 players board the train together and fight the same monsters (the first player to board leads and runs the monsters; others send hits to the leader). The run ends when the whole team is dead. 28 extra rocks are spread around each floor, and spare rocks keep turning up near you. The shotgun works: 25 damage a shot, aim with your right hand, squeeze GRIP to pump between shots. The noise maker sits at your feet: throw it and every monster within 30 m chases the beeping for 8 seconds. Gore (blood splats, pools, body pieces) now stays until the round ends. Lobby toys (`src/lobbyfun.js`): a basketball hoop with a basket counter and 3 balls (grab with the trigger, let go to throw), a xylophone you poke, a punching bag that swings, and a DO NOT PRESS button. Everyone in the lobby hears the notes and the button.

Build 25: **rip your arms off** (Be the Monster, survivors only; `src/arms.js`). Grab one of your arms with your other hand (trigger) and hold 3 seconds: it tears off with blood, and you're holding it. That hand can't grab, climb or push now. Drop it (let go) and it lies on the floor; anyone alive can pick it up. Hold an arm against an empty shoulder for 3 seconds to put it on: yours, or another player's (you can give an arm, but nobody can take yours off). Dead survivors' bodies: hold one of their arms for 3 seconds to pull it off. Arms keep their fur colour, so you can end up with a friend's arm. Everyone sees one-armed players, loose arms and who's carrying them. Arms come back at the start of every round.

Build 26: **toys in the factory hall** (where you start; `src/hubfun.js`). A bowling lane with bumpers to the right of the spawn: grab a ball off the rack (trigger), roll it, and the sign counts the pins (STRIKE! for all 10, plus your best); the ball comes back and the pins are set up again. A big gong on the left: smack it and it rings and swings (everyone in the hall hears it). A bin of 6 bouncy balls in front of you to throw around. Throw anything into the furnace's glowing mouth and it bursts into flames (whoosh) and the ball comes back.

Build 27: **walls don't launch you any more.** Shoving a wall only stops your hand going through it; it adds no speed (the wall push-off from build 21 is gone). Jumping off floors and ledges works as before. **Slimmer hands and arms:** thinner, longer fingers and thumb, a narrower palm and wrist, thinner arms.

Build 28: **sticky walls are back.** Walls and ceilings grip your hands again, like floors (as before build 21), so you can hang on walls and climb them. Letting go after a push throws you like any other jump. (`gripNormalY: -2` in `src/locomotion.js`; set it back to 0.6 for slippery walls.)

Build 29: **abandoned office junk in the Backrooms** (`decorateBackrooms` in `src/map.js`): office chairs, plastic chairs (some knocked over), folding tables, desks with old computer monitors, filing cabinets, piles of cardboard boxes, water coolers and wet-floor signs, plus the odd lone chair in the middle of an empty room. Placed with a seeded random (the same for every player), only against walls in open rooms (never in narrow corridors). They're solid: bump into them, hide behind them, climb on them.

Build 30: **MONSTER SELECT: a ladder of monsters for Be the Monster** (`src/monsters.js`, `src/monsterroom.js`, models in `src/creatures.js`). A red room off the factory hall (doorway in the right-hand wall) and another off the Be the Monster lobby (left-hand wall) show every monster on a turning pedestal with its level, ability and unlock. Press the big button in front of one to pick it; locked ones are black shadows. Escaping as a survivor counts towards unlocks (saved on the headset; shown in the room).
- Level 1, THE PALE ONE: always unlocked, no special ability.
- Level 2, THE BOG HAG (20 escapes): +15% speed (every pull moves you 15% further). Hunched and grey-green, spiky ridged back, long wet black hair, black eyes, a bloody fanged grin, huge webbed claws.
- Level 3, THE WATCHER (40 escapes): immune to lights out (the lights stay on for you; you still see the survivor markers). Tall, thin and hunched, covered in blinking eyes, mouth stitched shut.
- Level 4, THE HOLLOW (60 escapes): scream with the Y button; survivors within 8 m freeze for 2 seconds (30 s cooldown; the wrist shows when it's ready). Black and starved on four long limbs, wearing a cracked white skull with a gaping, fanged mouth.
Other players see you as your monster, and its face is the jump scare when it gets them. Preview the models: `tests/preview.html?model=hag|watcher|hollow`.

Build 31: **Two more monsters, and a clearer select room.** The Monster Select room is wider (6 pedestals) and taller. Locked monsters are now shown as they really look, standing in a cage. Each sign shows the level, the name, the ability (in full), and for locked ones "LOCKED: N MORE ESCAPES" with a progress bar (escapes / needed).
- Level 5, THE SHADE (80 escapes): shadow walk with the Y button: you turn completely invisible for 6 seconds (no body, no name tag, no lights-out marker; 30 s cooldown). A legless figure of drifting black smoke with a cracked porcelain mask and two pinpoint white eyes.
- Level 6, THE SCREECHER (100 escapes): screech with the Y button: a piercing high-pitched screech that blurs every survivor's vision for 6 seconds (a smeared grey haze and thick fog that clears at the end; 30 s cooldown). Far too tall and thin, black, with a long white skull mask, a gaping fanged mouth and arms whose claws drag on the floor. It towers over players: your eyes are at its chest.
Preview: `tests/preview.html?model=shade|screecher`.

Build 32: **Level 7, THE LURKER (150 escapes): teleport with the Y button.** You vanish and reappear at a random spot in the maze (any floor), always at least 10 m from where you were and never right on top of a survivor (30 s cooldown). Survivors near either spot hear it, and everyone sees it pop to the new place instead of sliding there. A starved, pale, blotchy thing on all fours with very long bony limbs splayed out wide, a skull face with deep black eye pits and a huge open mouth of crooked teeth. The select room now has 7 pedestals. Preview: `tests/preview.html?model=lurker`.

Build 33: **Monster signs you can read up close.** Each button post in the Monster Select room now has a copy of the monster's sign, tilted up towards you: level, name, ability, and "LOCKED: N MORE ESCAPES" with a progress bar. Pressing a locked monster's button also says its name, its ability and how many more escapes you need.

Build 34: **Level 8, THE WEAVER (200 escapes): web with the Y button.** No aiming: it spits a web at the nearest survivor it can see roughly in front of it (within 40 degrees, 14 m, not through walls). That survivor is stuck to the spot for 5 seconds: everyone sees a web strand and a cocoon around them, and the stuck player sees web over their eyes (30 s cooldown; if no one is in front, nothing happens and you can try again a second later). A giant dark, bristly spider on eight long legs with a skull-like face, eight glowing red eyes and a gaping mouth of fangs. The select room now has 8 pedestals (it sizes itself to the number of monsters). Preview: `tests/preview.html?model=weaver`.

Build 35: **Monster abilities are on the Y button** (left controller), not A/X. Signs and the wrist say Y.

Build 36: **ITEM SHOP** (`src/shop.js`, `src/accessories.js`). A new room off the front wall of the factory hall (left of the computer). You earn **coins**: 3 per scroll you find, 5 per escape, 5 per kill as the monster (a "+3 COINS" pop-up shows each time; saved on the headset). 16 accessories on mannequins: hats (party hat 10, beanie 15, cowboy hat 30, top hat 35, propeller cap 50, crown 100), face stuff (mustache 10, clown nose 15, sunglasses 20, eye patch 20, hockey mask 45) and back/neck stuff (scarf 15, backpack 25, gold chain 40, cape 50, angel wings 100). Touch a mannequin to try the item on and see it in the **magic mirror**; press the button on the shelf to buy it (then to put it on / take it off). One hat, one face item and one back item at a time. You wear them always: on your survivor and on your monster, and other players see them. Preview: `tests/preview.html?model=survivor&wear=crown,shades,wings`.

Build 37: **Zipline + bigger doors.** The conveyor belt in front of the computer is gone (you can see the item shop from the hall). The doorways to the item shop and both Monster Select rooms are much wider and taller (3.6 m wide). New ZIPLINE (`src/zipline.js`) from the catwalk, next to the Monster Select door, down across the hall: grab the red bar (trigger or grip) and hold on; let go to drop (you keep your speed). The bar rolls back up by itself.

Build 38: **Rounder monkeys.** Survivors have a round head with a round pale face, two big round eyes with pupils, and one round body (the separate bottom piece is gone; the body still tears in half at the waist). Colours, glowing cracks and sparkles are unchanged.

Build 39: **Grey fingers.** Hands have thick, smooth, rounded grey fingers and a grey palm with a few dried blood smears. The back of the hand and the wrist stay your fur colour. Used for your own hands and for every survivor.
