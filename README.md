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

Build 40: **Slimmer bodies and realistic gore.** Survivor bodies are narrower (less round and fat), with the arms closer in. Gore rebuilt (`src/organs.js`, `src/gore.js`): organs have painted wet textures (veins, fibres, mottling) and real shapes: a heart with fat and torn vessels, spongy lungs with windpipe rings, a liver wedge with a gallbladder, a J-shaped stomach, bean kidneys, bulging bowel. Torn bodies show cut faces: fur, yellow fat, red muscle, the spine with its cord, windpipe, arteries and gut loops. Blood is darker; splats are uneven splatters smeared in the direction they flew, in different shades; droplets stretch as they fly; pools are glossy with a darker middle.

Build 41: **Extreme Survival finished: all 8 hospital floors, monster levels 3-5, a high-score board.** St. Ash Hospital (`src/maps/hospital.js`) now has 8 floors joined by staircases: Emergency, Wards, Surgery, Intensive Care, Children's Ward, Psych Ward (rows of small cells), Morgue (bodies under sheets on the slabs) and a half-collapsed Top Floor with holes you can drop through. Each new floor you reach is announced ("FLOOR 5 - CHILDREN'S WARD"), your wrist shows which floor you're on, and the result screen shows the highest floor you reached. 70 extra rocks spread over the floors. New monsters (`src/survival/beasts.js`, original designs): level 3 **THE GUT** (bloated veiny sac on four stilt legs, a vertical eye that splits open, a mouth sideways across its body, tongue dragging on the floor: waddles slowly, then sprints), level 4 **THE MANY-EYED** (lumpy purple ball covered in blinking eyes, long hooked arms: its huge eye opens and it speeds up only while it can see you, so break line of sight), level 5 **THE SWALLOWER** (wet red-black ball, no eyes, the whole front opens into rings of teeth: it hunts by sound, so it only hears you if you're close or moving fast; stand still and it wanders; its tongue whips out and grabs you from 2.6 m in front of it; the noise maker works on it from 45 m). Past level 5 the types repeat, tougher and faster. The subway station has a **high-score board** (top 10 runs: time, kills, highest floor, team size, date; saved on the headset; your new run is highlighted). Previews: `tests/preview.html?model=gut|manyeyed|swallower&alert=1&lash=0.5`.

Build 42: **The Forest, a new game mode, and a smaller Backrooms.** The second door in the game-modes room (the old "COMING SOON") is now **FOREST**. It leads to Camp Willowmere, a campfire and tents in a dark pine forest at night (`src/forest/forestmap.js`: 88 x 88 m, about 300 trees, the same forest for everyone). The hunt starts 15 seconds after you arrive; friends who walk in before then come along (up to 6). The red door at the camp goes back to the factory. One AI monster hunts you: **THE STALKER** (`src/forest/stalker.js`, an original design: tall and thin, grey-brown skin cracked like tree bark, long clawed arms, no eyes, a lipless mouth full of teeth). It walks upright while it searches and drops onto all fours to charge at 5.2 m/s. It is blind but hears you: always within 6 m, and within 20 m if you move faster than 2 m/s. Climb a tree and it can't reach you. Find the **3 keys** (they glow, with a golden beam of light above each; each hunt hides them at 3 of 9 landmarks: old cabin, car wreck, rock circle, well, log pile, shed, giant stump, torn tent, watchtower). Touch the padlock on the cage in the **RANGER JAIL** to free the AI prisoner, who follows the closest camper. Bring them through the **FOREST ROAD** gate and everyone wins (+5 coins). If everyone is caught, or it gets the prisoner, you lose. You hold a flashlight in your right hand. The Backrooms lost its top-left maze quarter (the big atrium room stays); the other three quarters are all still connected.

Build 43: **The Stalker hears you talk and walk; the lobby vote waits for you.** In the Forest the monster finds you only by sound. Your voice (the headset microphone) and your steps both count: standing still and silent, it walks right past you (it only notices you if it bumps into you, within 1.5 m). Moving makes noise (it hears you 5 m away per m/s, up to 22 m when running), and talking carries further (a quiet word 6-9 m, a shout up to 36 m). Up a tree your steps are quiet, but it still hears you talk. Your wrist shows your NOISE (|||..). Tap **ALLOW MIC** on the page before ENTER VR. Without the mic it can only hear your steps. Nothing is recorded or sent: only a loudness number goes to the other players' games. In the Be the Monster lobby, each vote's 10-second timer only starts when someone pokes a poster ("Poke a poster to start the timer").

Build 44: **A 4x bigger forest, hidden keys.** The forest is now 176 x 176 m (twice as wide and twice as long), with about 1,500 trees, 16 landmarks (new: hunting lodge, old truck, boulders, fire tower, pump house, lost camp, dead oak) and more trails. The keys have no beams of light any more: each hunt hides the 3 keys on random spots anywhere in the forest (far apart, never at the camp, the jail or the gate), and all you see is a small golden glow when you get close. The red beam over the jail (after all 3 keys) and the green beam over the gate (after the cage opens) are still there.

Build 45: **The Labyrinth, the Minotaur, a darker forest, gun levels, more realistic bodies.** New Be the Monster map, **THE LABYRINTH** (vote for it on the first poster wall): a giant stone maze, 140 x 140 m with 6 m walls, flickering torches, chains and bones. Everyone starts in the round chamber in the middle and has to find the keys hidden in dead ends, then get out through the gate. On this map the round is always "find the keys" whatever theme wins, and whoever is the monster becomes a **giant Minotaur** (twice as tall; you keep your chosen monster's ability). Playing alone, the AI is the Minotaur. Forest: fog so thick you can barely see (like the other maps), and your flashlight is now on your head, pointing where you look. Extreme Survival: the shotgun levels up every 2 kills and does 1.5x the damage each level (shown on your wrist as GUN LV). Player bodies: real fur strands with bumps, pale skin with pores, eyes with coloured irises, pupils, wet shine, eyelids and brows, cupped ears and lips, and smoother arms. Also fixed a stray flesh disc that showed at every player's feet.

Build 46: **The Vents, costumes, fists, faster monsters.** THE VENTS minigame in the factory hall: 4 tiny vent grates low on the hall walls (green light, "VENTS · find 3 orbs"). Touch one and you crawl into a maze of metal air ducts. Find the 3 glowing orbs (new spots every time), then get out through the EXIT vent, which turns green once you have all 3. Your wrist shows the orbs and your time; your best time is saved and escaping pays 5 coins. The blue WAY OUT grate where you start takes you back to the hall early. ITEM SHOP: 16 new things and a bigger shop. Costumes you wear over your whole body: CHRISTMAS TREE (with blinking lights, baubles and a star), SNOWMAN, PUMPKIN (glowing carved face), ASTRONAUT, KNIGHT ARMOUR, DINO COSTUME. Glowing / moving: HALO, FIRE CROWN, LASER EYES, ORBITING STARS, GHOST AURA. Funny hats: CHEF HAT, TRAFFIC CONE, SOMBRERO, CHICKEN (it looks around and pecks), VIKING HELMET. A costume goes in its own slot, so you can wear one with a hat, a face thing and a back thing. Fists: pull the trigger and your fingers curl into a fist (a little pull = a little curl); other players see it. All AI monsters are 20% faster (Be the Monster, Labyrinth, Extreme Survival, the Forest Stalker).

Build 47: **Hydraulic press, furnace, cartoon hands.** In the factory hall the HYDRAULIC PRESS works now: climb onto its bed, hit the big red button on the yellow step and the warning lamps flash and beep for 2.5 seconds, then the ram SLAMS down. Anyone still under it gets squished (blood, guts, red screen). The FURNACE has an open mouth with real fire: walk in and you burn up (orange screen, ash and sparks). Either way you come back at the hall spawn after 3 seconds, the mess stays on the floor, and other players see you die. Hands are now cartoon-style: 2 thick fingers and a thick thumb on each hand, and they still curl into a fist when you pull the trigger.

Build 48: **Ghost mode.** In a Be the Monster round, dying doesn't mean just watching any more: if others are still alive you become a GHOST. Everyone sees you as a glowing, see-through, pale blue body. Hold a TRIGGER to fly the way that hand points; you can fly through walls. A or X flickers the lights for everyone (their screens strobe dark for a second, with a buzz; it recharges in 10 s). B or Y lets out a spooky BOO moan from where you are, and players close by feel a cold chill (6 s). Swing a hand fast through a body part or organ to knock it flying. Ghosts can't pick up scrolls or keys or use the gate, and monsters can't grab them. Your wrist shows the time left on each power.

Build 49: **Infection mode.** Vote INFECTION in the lobby (with 2 or more players). One player starts as PATIENT ZERO. A monster doesn't need to grab or rip in this mode: one TOUCH from either hand turns a survivor into a monster. They freeze for 2.5 seconds with a green flash, then join the hunt as a monster. Everyone gets told who was infected and how many humans are left, and the last one gets "YOU ARE THE LAST HUMAN!". If everyone is infected, the monsters win. Any human still not infected when the round ends (survived the clock or escaped) wins 40 coins. Infecting someone pays 5 coins.

Build 50: **Hide & seek.** There's a new theme in the lobby vote: HIDE & SEEK (a barrel with eyes). The map gets 34 real props scattered around (barrels, crates, office chairs, trash cans, pot plants), the same ones for every player. Survivors press A or X to turn into one of those props; press again to change to the next one, and B or Y turns you back. Look down and you see what you are. You still move normally, so standing still is the trick: a crate sliding down the hall is a dead giveaway. The monster has to work out which props are people. Its touch makes real props wobble, but a disguised player gets "FOUND YOU!", frozen for 1.2 seconds and can't disguise again for 6 seconds. The AI monster is fooled too: while you stand still in disguise it wanders from prop to prop instead of chasing you, unless it bumps right into you. Survive the clock to win. Disguised players don't show up on the monster's lights-out markers either.

Build 51: **Daily challenges.** A DAILY CHALLENGES board hangs on the hall's back wall, next to the item shop door. Every day there are 3 challenges, the same for everyone that day, picked from 14: play 3 rounds, escape twice, collect 6 scrolls or keys, catch 3 survivors, survive a round, get squished in the press 3 times, walk into the furnace twice, beat the Vents, BOO 3 times as a ghost, flicker the lights twice, turn into a prop 4 times, infect 2 players, win Infection without being infected, buy something in the shop. Each has a progress bar and pays 10-30 coins once you finish it ("CHALLENGE COMPLETE!"). Finish all 3 for a 25 coin bonus. Progress is saved on your headset, and new challenges come at midnight (the board counts down).

Build 52: **Hotel hide & seek (its own game).** A new blue door on the left wall of the game-modes room: HOTEL HIDE & SEEK. It takes you to HOTEL SEASHELL, a bright, sunny seaside hotel (nothing creepy): a marble lobby with a reception desk, chandeliers and sofas, guest rooms with beds, a restaurant, a lounge with a bar and a piano, and through the glass doors a pool deck with palm trees, umbrellas and sun loungers, then a railing over a cliff with the ocean, islands and the sun beyond. A game starts 15 seconds after you arrive (friends who come in before then play too). Poke NORMAL or INFECTION on the desk to pick the mode; the board above the desk shows the mode and the countdown. The red BACK TO THE FACTORY door goes back. One player is picked as the SEEKER: they count to 20 behind the desk with a blindfold, then get a pump shotgun (TRIGGER shoots, GRIP pumps). Everyone else HIDES as a piece of hotel furniture (lamp, armchair, potted palm, suitcase, vase, beach ball, luggage cart; A/X picks another). The hotel is full of 64 real pieces, the same for everyone. Hiders can walk around: every 10 m you move is 1 coin, and whoever moved the most gets +10 coins. Shooting real furniture costs the seeker 10 health (it hops). At 0 health the seeker is out in NORMAL, or stunned for 5 seconds in INFECTION. Shooting a hider: +15 health, +5 coins, confetti. In NORMAL a shot hider becomes a ghost and flies around watching. In INFECTION a shot hider gets a gun and becomes a seeker. The seekers win when nobody is left hiding; the hiders win if anyone is still hidden after 3 minutes, or every seeker is out. Playing alone it's 50/50: either you hide from THE BELLHOP (an AI seeker with a gun who notices when you move), or you hunt 4 AI hiders who sneak around now and then. The old creepy HIDE & SEEK theme is gone from the Be the Monster vote. New daily challenges: shoot 3 hiders, win a hotel game, sneak 100 m in one game.

Build 53: **Voice chat, taunts, a water slide and secret spots.** VOICE CHAT: tap ALLOW MIC on the page before ENTER VR and the players near you can hear you talk. You only hear players in the same place as you (the hub, the lobby, your round, your hotel game...), their voice comes from where they are, it gets quieter with distance and you can't hear anyone more than 20 m away. Click the LEFT thumbstick to mute or unmute yourself (muting doesn't stop the Forest monster hearing you). Without a mic you can still hear everyone else. TAUNTS (hotel hiders): press B or Y for a random silly noise from your furniture (squeak, honk, fart, quack or boing) and it wiggles. Each taunt pays 3 coins, then you wait 15 seconds; everyone near hears where it came from, and the AI bellhop comes to look. The AI hiders taunt too now and then (a clue!). In the hotel: a WATER SLIDE tower on the pool deck (climb the ladder, step into the blue tube at the top and you whoosh down 1.5 turns into the pool), a DIVING BOARD at the other end that bounces you up when you land on its end, and a SPLASH when you jump in (droplets, ripples, a loud splash everyone hears, and a bigger one for a cannonball). Under the water everything turns blue and murky. Secret hiding spots: a CLOSET behind a beach painting in the guest rooms (touch the painting to swing it open; it closes again after 6 s), a LAUNDRY CHUTE hatch in the guest hallway that drops you into the BASEMENT LAUNDRY (washing machines, dryers, towel shelves; the green STAFF STAIRS door takes you back up to the restaurant), and a CRAWL SPACE under the restaurant's new stage (squeeze through the slit in the red curtain). New daily challenges: taunt 5 times, ride the water slide 3 times.

Build 54: **Developer tag, a smaller Labyrinth and a long spine.** DEVELOPER NAME TAG: only the game's maker has it. Open the game once with your secret developer link (it ends in ?dev= and your code) and the headset remembers it; from then on other players see a gold ★ DEVELOPER ★ label above your name, and your name computer says DEVELOPER. A link ending in ?dev=off takes it away on that headset. THE LABYRINTH is smaller: the bottom-right quarter is walled off, and the gate out is now in the bottom-left. TORN-OFF HEADS now have a long spine (about 70 cm, 20 bones with the spinal cord) hanging under them that swings like a tail when the monster holds the head, lies along the floor when the head lands, and drips blood from its end.

Build 55: **The PLAY WAREHOUSE and developer powers.** A new door in the hall's right wall (under the catwalk, sign PLAY WAREHOUSE) leads to a big warehouse with three games. HEAD HOOPS: grab a torn-off monkey head from the bin (trigger) and throw it through the hoop; baskets in a row count, every 5 in a row pays 2 coins. TARGET RANGE: grab the shotgun off the counter (trigger), hit the red START button and shoot the sliding targets for 45 seconds (pump with GRIP after every shot); far targets are worth more, every 5 points pays 1 coin. OBSTACLE RACE: stand on the green START platform and go: jump the blocks over the lava, ride the blue moving floor, cross the bridge under two swinging blades and climb the wall to the gold FINISH. Lava or a blade sends you back to the last checkpoint (blue flags) and the clock keeps running; finishing pays 3 coins, a new best time 5 more. Your best scores are on the board by the door (the online board for everyone switches on once its free database is set up). DEVELOPER POWERS (only the maker, with the developer tag): raise your left hand in front of your face and a gold menu appears over your wrist; poke FLY (no gravity; hold GRIP to fly where that hand points, let go to hover) or MONSTER (hub only: a monster appears and chases whoever is closest; if it catches you it throws you across the room; everyone in the hub sees it).

Build 56: **The monkey cannon and party mode.** MONKEY CANNON: in the play warehouse, walk down the narrow walkway beside the target range to the doorway at the end. Step on the glowing orange pad and you're loaded on top of the cannon. It aims where you look; pull a TRIGGER and you're fired across the hall at a giant bullseye on the far wall (look up about 35 degrees). Where you splat scores 100 / 50 / 25 / 10 points; a bullseye pays 5 coins, 50 pays 2, 25 pays 1. B or Y gets you off. The best shot is on the score board. PARTY MODE (developer power, third button on the wrist menu, hub only): the hall turns into a disco for everyone in the hub, with coloured lights, a spinning mirror ball with light beams, party music, falling confetti and balloons you can punch.

Build 57: **Escape the lab.** A new green door in the game modes room (left wall, next to the hotel). Inside is a creepy old lab with three rooms. OFFICE: four numbers are painted on the walls, each next to a symbol (circle, triangle, square, star); type them on the keypad by the door in the symbol order shown on the keypad, then OK. LAB: pull the four coloured levers on the wall in the order the poster on the other wall shows (wrong order and they spring back). VAULT ROOM: one piece of a broken key is hidden in each room; grab a piece with the trigger and touch the key bench with it. When all three are on, take the whole key to the glowing keyhole on the round vault door and walk out into the daylight. A monster sleeps in a cage in the lab: after 7 minutes you hear it stir, at 8 minutes it wakes up and hunts you (it can only go through doors you've opened). If it catches you, you drop what you're holding and wake up back in the office. Escaping pays 15 coins, plus 10 if you do it in under 5 minutes; your best time is on the score board. Friends who come in while you're inside join your run (same puzzles, shared doors and pieces). The green door in the office takes you back to the hub.

Build 58: **Free cannon, smoother hub, dev powers everywhere.** FREE CANNON: a red cannon in the middle of the main hall that turns all the way round. Stand on its orange pad, look anywhere (even almost straight up), pull a TRIGGER and you're shot that way across the hub. B or Y gets you off. LESS LAG in the hub: the shop's mannequins, the monster room's monsters and the warehouse's heads are only drawn when you're near them, lights only shine in the part of the hub you're in, and the dangling spines on torn-off heads are much cheaper to draw (this helps in the rounds too). HIDE & SEEK: movement in the hotel is calmer (each arm pull moves you a bit less and throws are gentler). DEVELOPER POWERS: MONSTER and PARTY now work in every mode, not just the hub (the monster chases whoever is closest in that place; the party is set up around you); the wrist menu now sits a bit higher, above the wrist timer.

Build 59: **Monster vs Monster.** A new pink door in the game modes room (left wall, nearest the hall). Two teams, RED and BLUE, in a creepy walled arena: the red base at one end, the blue base at the other, and a dark middle full of crates, walls, pipes, rusty columns and a water tank on legs. Each team has a MONSTER and survivors. SURVIVORS: touch the glowing orbs in the middle (they have a beam of light over them) to carry them, up to 3, and run them back into your base to score. MONSTERS: hunt the other team's survivors and guard your own. Caught: you drop what you carry (the monster's team gets it) and go back to your base. Your own base is safe. Most orbs after 4 minutes wins (10 coins for the winners, 3 for everyone). Before each game there's a 15 s warmup: stand on your base's purple BE THE MONSTER pad to be your team's monster (step on your base's ring to be a survivor again). Computer players fill every empty spot (each team: 1 monster + 2 survivors). Works with friends: you're split into teams. Red/blue diamonds float over everyone's head, with the orbs they carry; big score boards hang in each base. The green doors on the side walls of each base go back to the hub.

Build 60: **The Haunted Elevator.** Steel elevator doors on the RIGHT wall of the game modes room (they slide open as you walk up). Inside the old elevator: press the green GO UP button (the red EXIT button takes you back to the hub). There are 25 floors, each with its own minigame and a time limit. Beat it, walk back into the elevator and it takes you UP. Run out of time (or everyone gets caught / falls) and the elevator DROPS one floor. Get caught on your own and you're out for that floor (wait in the elevator) - your friends can still win it for everyone. The floors: 1 grab 5 candles · 2 copy the coloured buttons · 3 hit the pop-up heads · 4 red light, green light with a giant doll (ring her bell) · 5 open chests to find the key, put it in the lock · 6 grab eyeballs in the dark (something is awake) · 7 climb the ledges to the button · 8 find 4 numbers written in blood, type the code · 9 survive the hunt · 10 dodge rolling skulls · 11 light 6 candles while a ghost blows them out · 12 a statue that only moves when you look away · 13 the floor tiles fall into lava · 14 feed meat to the caged beast · 15 copy 5 buttons · 16 cross a pit on beams · 17 count the dolls in the dark · 18 hide in the closets when the lights go red · 19 a dark maze · 20 quick pop-up heads · 21 grab hearts while two monsters hunt you · 22 the doll turns faster · 23 two statues · 24 the meltdown (lava, faster) · 25 grab 3 keys while a giant monster chases you. Every floor cleared pays 1 coin, beating floor 25 pays 40 more. Your best floor is saved and goes on the board. Friends ride together.

Build 61: **Real portals.** The game mode doors in the hub are now proper portals: an old mossy stone arch with glowing runes carved into the stones, around a rippling, glowing surface in the mode's colour (the runes pulse and the surface ripples all the time). Walk into the surface to go, like before. The elevator keeps its steel doors and the blast door stays a blast door.

Build 62: **Free cannon fix.** The free cannon in the main hall was built right inside one of the big steel pillars, so you got stuck in the pillar when it fired you. It now stands out in the open (beside the bowling lane), so you fly free in every direction.

Build 63: **The CREATOR cone.** Only the game's maker can wear it: a gold-and-black cone balanced upside down (point first) on top of your head, with CREATOR written round it. It's not in the shop. Turn it on or off with the new CONE button on the developer wrist menu (lift your left hand to your face). Everyone sees it, and your name tag floats above it.

Build 64: **Squish the organs.** Loose organs (from the hydraulic press in the hall, or from someone torn apart in a round) can be picked up: reach down to one and hold GRIP. Squeeze the TRIGGER (make a fist), or squash it with your other hand, and it pops in a blood explosion with little scraps of meat flying everywhere. Let go of GRIP to drop it or throw it. Everyone nearby sees it pop.

Build 65: **GRAVITY TAG.** A new game mode (the purple-blue stone portal on the right wall of the game modes room). A huge broken space station hall with NO gravity: crates, beams, hull plates, barrels, desks and lockers float in the air and never move. Push off them with your hands and you drift that way, slowly slowing down (never to a dead stop); grab something to stop. It's always infection: one player starts as the monster, anyone it touches becomes a monster too. 3 minute rounds: if anyone is still a survivor at the end, the survivors win; if everyone is tagged, the monsters win (coins for winning). Monsters push off a bit harder. AI players fill the room up to 6. Red diamonds = monsters, green = survivors. Leave through the green EXIT hatch by the start.

Build 66: **SECRET DEVELOPER ROOM.** In the main hall, on the front wall to the right of the item shop, there is a very faint gold handprint. Only the game's creator can open it: touch the handprint and the wall slides up (anyone else gets ACCESS DENIED). Inside: a TROPHY WALL (a trophy for every game mode, gold once you've done it, with your best score) and a CONTROL DESK with 5 big buttons that work on everyone in the hall: DISCO (party mode), BLACKOUT (lights out 15 s), COIN RAIN (24 coins fall in the hall, grab them), MONSTER (let a monster loose / take it away) and TINY (everyone tiny for 30 s). A handprint inside opens the door to get out.

Build 67: **UPDATE BOARD.** A big blue UPDATES board high on the main hall's front wall (between the computer sign and the secret handprint). It lists every update HUSH has ever had, newest at the top. Poke the UP / DOWN arrow buttons to its left to scroll back to the very first builds. (`src/updates.js`: add each new build to the top of `UPDATES`; a test checks it.)

Build 68: **PAINTBALL WARS.** A new game mode: the orange stone portal on the RIGHT wall of the game modes room (furthest along). RED vs BLUE in a junkyard: wrecked cars, shipping containers, tyre stacks, crates and barrels in the middle, a wooden fort at each end (low walls to shoot over, a raised deck with steps). Everyone holds a paintball gun in the RIGHT hand: TRIGGER shoots, hold it for rapid fire. On top of the gun is a real SCOPE: lift it up to your eye and the lens shows a zoomed-in view with a crosshair. A hit = 1 point for your team and sends the player you hit back to their fort (2 seconds safe). 3 minute rounds, most points wins (coins for playing and more for winning). AI players fill both teams (at least 3 a side) and play too. Paint splats stay on everything until the next round. Leave by the green EXIT door on the side fence next to your fort.

Build 69: **ESCAPE THE CARNIVAL.** A new game mode: the purple portal on the FRONT wall of the game modes room. An abandoned carnival at night (striped tents, stalls, a carousel, a ferris wheel behind the fence). Find 8 of the 12 golden tickets to open the EXIT gate, then run out through it (it shuts 1 minute after opening). THE CLOWN lives in the big top: an AI clown, unless a player stands on the purple pad before the round starts. When it chases you it rides a tiny tricycle (listen for the bell), and it carries a bloody knife: if it catches you it cuts you apart (your body stays there) and you wake up locked in a cage. A friend pulls the lever next to the cage to let everyone out. Survivors win if anyone escapes. Also: the paintball scope no longer flickers black.

Build 70: **THE CIRCUS.** A new monster map you can vote for in the lobby: a creepy circus with a big top tent in the middle, a sawdust ring, bleachers and backstage rooms. On this map the monster also gets a bloody knife: swing it fast through a survivor to cut them apart. Escape the Carnival is now 2 times bigger (20 tickets, find 10, 6 minute rounds) with thick fog (you can barely see 10 m), dead trees, tents and bodies lying on the ground. Forest: the prisoner you free now keeps up with you (it walks straight at you if it can't find a path, and jumps to just behind you if it gets stuck or left far behind).

Build 71: **ESCAPE THE MONSTERS.** The Forest, Escape the Lab, Escape the Carnival and the Haunted Elevator portals are now ONE red portal (where the Forest portal was, right of the blast door). Stand in it for 10 seconds (friends who step in come along, up to 4 players; step out to cancel). Then your group lands in a dark vote room: poke a poster to pick where to go. When the time runs out (or everyone has voted) the whole group goes there together. Only modes where you run from AI monsters are in it: Be the Monster, Hotel Hide & Seek and the others where a player can be the monster still have their own portals. The carnival clown is now always the AI (the purple pad is gone).

Build 72: **ESCAPE GRANDMA'S HOUSE.** A new mode in the ESCAPE THE MONSTERS vote: an old, dark house at night (a long hallway, living room, kitchen, pantry, dining room, a bedroom and GRANDMA'S ROOM at the back). Find 10 of the 16 old brass keys to unlock the FRONT DOOR, then get out before it slams shut (1 minute). Grandma is an AI: a very tall, bent-over old woman with red eyes behind her glasses and a bloody meat cleaver. She shuffles around humming; when she spots you she scuttles after you, bent right down. Caught: she chops you up (your body stays) and you wake up locked in the pantry until a friend pulls the lever. The vote now has 3 posters: The Forest, The Carnival and Grandma's House. Escape the Lab and the Haunted Elevator have their own portals again.

Build 78: **GRANDMA'S HOUSE HAS 3 FLOORS.** At the back of the hallway: stairs UP to the upstairs (bathroom, nursery, sewing room, library, guest room, attic storage) and stairs DOWN to the basement (laundry, wine cellar, doll room, boiler room, storage). Walk onto the steps to change floors. Keys hide on all three floors (30 out each round, you need 12) and the round is 7 minutes. Grandma and the AI players use the stairs too.

Build 79: **THE GAME MODES ROOM HAS A FLOOR 2.** Half the portals moved upstairs: Escape the Lab, Monster vs Monster, Gravity Tag and Paintball Wars. Walk into the STAIRS UP doorway on the left wall to go up, and STAIRS DOWN to come back. Escape the Monsters, Be the Monster, Hotel Hide & Seek and the Haunted Elevator stay downstairs. Grandma now takes real steps (her slippers show under a shorter skirt, she waddles side to side) and the Shade lurches along with its arms clawing forward.

Build 80: **PAINTBALL IS CAPTURE THE FLAG.** New map: bright green grass, a stone castle for each team at the ends (towers with team roofs), a village in the middle (huts, market stalls, hay bales, a cart, a well in the plaza, trees, dirt paths) and a cliff with a waterfall down one side. Grab the other team's flag from the back of their castle and bring it to your own flag (yours must be at home). Get splatted while carrying it and you drop it; touch your own dropped flag to send it home (it also goes home by itself after 20 s). First to 3 captures, or most after 5 minutes, wins; a capture is worth 2 coins. The AI plays it too (one guards, the rest attack, everyone chases a flag thief). Also fixed: players' (and player-monsters') arms were reaching across their bodies to the opposite hands; now each arm goes to its own hand.

Build 81: **TWO NEW BE THE MONSTER THEMES.** Vote for them in the lobby's theme vote. **IT SEES YOU**: the monster can only see survivors while they move. Stand still and you vanish from its view (and its LIGHTS OUT markers); move and you pop back. The AI monster goes to where it last saw you move, then wanders; the AI survivor freezes when the monster player comes near and runs if they get too close. **NORMAL LIGHTING**: the lights are on and steady, with no flicker and no lights-out, and you can see far down the halls instead of 16 m of dark fog. Both play like SURVIVAL (last 2:30). On the Labyrinth (always find-the-keys) the twist still applies.

Build 77: **GRANDMA'S WOODS.** Four pine trees grow in Grandma's front yard (solid, you can hide behind them) and about 170 dark pines fill the woods all around the yard and the house.

Build 76: **HIDDEN KEYS.** Grandma's keys no longer float with a beam: they lie on the floor beside furniture, on low tables and in corners. There are about 70 hiding places and each round 16 random ones get a key. Also fixed: walking along the living room near the sofa could send you back to the hub (the BACK TO HUB portal's trigger reached through the wall).

Build 75: **HIDDEN TICKETS + CARNIVAL FOREST.** Golden tickets no longer float with a light beam: they lie in the dirt behind stalls, tents, hay, bins, trees and bodies. There are about 90 hiding places and each round 20 random ones get a ticket, so it's different every time. 140 dark pine trees grow through the carnival in groves.

Build 74: **BACK TO HUB PORTALS.** The Carnival has a blue BACK TO HUB portal in the fence left of the start, and Grandma's House has one in the hallway just inside the front door. The Forest's red hub door now works during the hunt too, so you can leave any escape map whenever you want.

Build 73: **PORTAL FIX.** ESCAPE THE MONSTERS is now the PURPLE portal on the LEFT of the blast door (the open blast door was covering it). BE THE MONSTER moved to the wall you come in through, right of the tunnel.

Build 82: **WALKIE-TALKIES, SANITY AND HAUNTED MIRRORS** in every mode where you run from something (Be the Monster as a survivor, Extreme Survival, the Forest, the Carnival, Grandma's House, Escape the Lab, the Haunted Elevator). WALKIE-TALKIE (`src/radio.js`): it hangs on your LEFT hip. Reach down and hold GRIP to take it (let go and it goes back on your hip). Hold TRIGGER to talk; press A/X to change channel (1-4). Everyone on your channel hears you anywhere on the map, through their own radio, in a crackly radio voice. But radios make noise: the AI monsters hear the talker and every radio on that channel (20 m) and come to look, and a player monster near a radio hears the voice coming out of it. The radio's screen shows the channel and your SANITY. SANITY (`src/sanity.js`): drains while you're alone (no friend within 6 m), faster with a monster near; comes back next to a friend; starts at 100 each round. Below 70: footsteps behind you, whispers. Below 40: a shadow figure down the hall (gone when you stare at it or get close), doors slamming, your heartbeat, dark edges. Below 15: red writing on the walls, the figure charges you, fake voices on your radio. Only you see and hear any of it. HAUNTED MIRRORS (`src/mirrors.js`): old mirrors on the walls (the same spots for everyone). The one you look into really reflects the room, your friends, the monster and you. Sometimes a shadow figure stands right behind you in it (turn round: nothing), or your reflection stops moving. More often at low sanity.

Build 83: **THE PLAYPLACE**, a new SMALL map for Be the Monster (vote for it on the 5th poster). An abandoned indoor play centre, about 40 x 40 m (`src/maps/playplace.js`): big enough to run, too small and too open to hide in. No closed rooms or dead ends; short walls and foam blocks to run loops around; a climbing tower in the middle (stairs from the west and east, a high scroll on top) joined by two bridges to a balcony that runs round the whole building (stairs up in two corners; jump down anywhere). Normal lighting, but the lights flicker every few seconds (they only dim, and you still see what's in front of you). No lights-out blackouts on this map.

### Build 84: Bright Playplace
- The Playplace no longer looks like the Backrooms: bright padded walls in primary colours, a painted sky ceiling, and a bright haze instead of black fog. The lights are on by default and still flicker (they dim, they never go black).
- The intro page (before ENTER VR) now shows the build number, so you can tell if the browser loaded an old cached copy.

### Build 85: Smaller maps
- The Backrooms, Santa's Workshop, the Labyrinth and the Circus are now about the size of the Playplace (around 40-55 m across), so there's room to run but nowhere far away to hide.
  - Backrooms: one copy of the maze (no more L of three copies or the Atrium).
  - Workshop: one copy with roomier 2.2 m cells, still two floors.
  - Labyrinth: 9 x 9 rooms instead of 29 x 29, no cut-off quarter.
  - Circus: 21 cells across instead of 39, with a smaller big top.

### Build 86: Lights on
- Be the Monster rounds are lit normally by default on every map (see down the halls, no blackouts). The Playplace keeps its flickering lights.
- The NORMAL LIGHTING theme poster is now **DARK** (moon icon): the old dark round with close fog and blackouts.

### Build 87: Atrium is back
- The top-right quarter of the Backrooms maze is now a small Atrium: a room three floors tall with a wide balcony, a narrow top balcony, bridges across the drop, four pillars and stairs, joined to the maze by several doorways. The map is still the same size.

### Build 88: The Salvage Maze and levels
- New portal in the hub's modes room (floor 1, right wall): **THE SALVAGE MAZE**. A rusty maze where ALL nine monsters roam, each using its ability on you (the Hollow screams, the Shade goes invisible, the Screecher blurs you, the Lurker teleports, the Weaver webs you...).
- Swing your arms into junk (crates, lockers, TVs, vending machines, safes) to break it. It drops glowing parts (scrap, wires, circuits, cores) you pick up by touching. Smashing is loud: monsters come to the noise.
- Yellow arrows on the floor lead to the **SALVAGE STATION** in the middle: a lit, safe room monsters can't enter. Walk in to bank your bag for XP. Its panel shows your level, parts and four gear upgrades (BAG, GLOVES, BOOTS, HEART) with buttons to press. Touch the supply crate for 3 flares (press B or Y to light one: monsters run from it).
- Caught? You drop half your bag and wake up at the entrance (from level 9 you break free once per trip).
- **Levels** (saved on the headset): perks at 2, 3, 4, 5, 6, 8, 9, 10, 12, 15 (part sight, bigger bag, quieter smashing, tougher junk, heartbeat, the back of the maze, second chance, crowbar, safes). Escaping a round gives 25 XP too. Your level shows on your name tag (bronze at 10, silver at 20, gold at 30).
- **Monsters unlock by escapes OR level**, whichever comes first (Bog Hag 3, Watcher 6, Hollow 9, Shade 12, Screecher 15, Lurker 20, Weaver 25). New: **THE SCRAPPER**, a junk-covered monster that only unlocks at level 30 (junk throw pins a survivor).

### Build 89: Headlights, the mine elevator, the Junkyard
- **Headlight:** a lamp on your head, everywhere in the game. **Y** (left controller) turns it on and off (it remembers). Where Y already does something (your monster ability, a ghost's boo, disguises, the hotel) it does that instead. Other players see your lamp glow and a faint beam.
- **Mine elevator:** the hub portal (JUNKYARD MINE ELEVATOR) puts you in a cage at the top of a 60 m mineshaft; it rumbles down past lamps on the rock and opens into the maze. To leave, step back into the cage and stand still: the door shuts and it takes you up to the hub.
- **The Junkyard:** the Salvage Maze is now a junkyard in a huge cave: walls of piled-up junk (car doors, tyres, pipes, crates) with crushed cars, tyre stacks and barrels heaped on top, dirt underfoot, a dark cave roof far above, and floodlight poles.
- Flares are now on **B** (right controller), since Y is the headlight.

### Build 90: Open junkyard, rusty elevator
- The Junkyard is no longer a maze: it's an open yard with a junk fence round the edge and about 70 heaps of junk scattered around (1 to 3 cells each) to sneak between and hide behind. The Salvage Station is still in the middle, with the arrows leading to it. The locked "back lot" is now just the far corner.
- The mine elevator is old and rusty: rust-streaked bars and plates, rails round the cage, a winch on the roof and cables running up the shaft.

### Build 91: The forest junkyard
- The Junkyard is now an old junkyard grown over by a forest: rusting, mossy buses, cars and pickup trucks; piles of barrels, tyre stacks, old fridges and leaning metal sheets; tyres, logs, branches and scrap on a floor of leaves and moss; about 110 trees in the yard and a thick forest all round the edge, under a dark sky.
- More to smash: 64 pieces of breakable junk (was 46), with crates, lockers and TVs near the elevator so new players have plenty.

### Build 92: Backpacks and the Box Opener
- **Backpack:** everyone has a free level 1 backpack that holds 2 boxes. Upgrade it at the Salvage Station (the new BACKPACK button) for +1 box per tier, up to 7.
- **Boxes:** 28 cardboard boxes and toolboxes lie around the Junkyard. Hold **grip** near one to pick it up. Let go of it **over your shoulder** (next to your head) to put it in your backpack, or let go anywhere else to drop it.
- **Opening them:** smash a box with your hand (loud, and you pick up the parts yourself), or the lazy way: the **BOX OPENER** in the station's south-west corner. Drop a box in its hopper, or press the red button to open everything in your backpack. Its parts go straight into the bank.
- If a monster catches you, you lose half your boxes as well as half your parts. The parts BAG upgrade is now called POCKETS so it isn't mixed up with the backpack.

### Build 93: The abandoned school
- **No more portal.** In the hub's main hall there's a doorway in the left wall (sign: SCHOOL + SALVAGE). It leads down a long locker-lined hallway to the **rusty elevator**. Step into the cage and stand still: the door shuts and it goes down a mineshaft to the school.
- **The school** is a huge abandoned two-floor maze: locker corridors, classrooms with desks and chalkboards, papers everywhere, three staircases. All the monsters are in there, plus 72 pieces of junk to smash and 34 boxes for your backpack.
- **The salvage room:** out of the elevator, take a **right, then a left**. It has the upgrade panel and buttons (including the backpack), the Box Opener and flares.
- **The Junkyard is still there:** the salvage room has another elevator that goes further down to it. Your parts, boxes and flares come with you between the school and the Junkyard. Ride the elevator you came in by to go back up.

### Build 94: Elevators go back, unfreeze fix, bigger darker forest, more lifelike
- **Elevators:** once everyone is off and has walked away, the cage goes straight back (up the shaft, or down at the hub) and a gate shuts over the shaft. Walk up to the doorway and it comes back for you.
- **Fix: stuck frozen.** Screams, webs and the Scrapper's junk froze you forever in the school and the Junkyard (the unfreeze timer only ran in normal rounds). Now they wear off, and getting caught always lets you go.
- **The Junkyard forest** is much bigger (98 m across instead of 62 m, with 150 wrecks and piles, 320 trees inside and a deeper forest round the edge) and much darker: night, moonlight and close fog, so use your headlight. 100 pieces of junk and 44 boxes.
- **More lifelike:** soft shadows where floors meet walls on every map, shadows under monsters, junk and boxes, sharper floors and walls at a distance, and filmic colour.

### Build 95: The Mines (Starter Mine)
- **Salvaging is gone.** The school and the Junkyard are replaced by **the Mines**. Walk down the long hallway off the hub to the rusty elevator and ride it down into the **Starter Mine**.
- **The Starter Mine** is an old lamplit mine: rocky tunnels with timber supports, rails, a minecart, puddles, and daylight falling down the elevator shaft. The **camp** next to the elevator has THE REFINERY, the Miner's Shop and the backpack.
- **Mining:** you hold a pickaxe (A/X moves it to that hand). Swing it at the ore veins in the rock: **copper** near the camp, **iron** further in, glowing **crystals** deep inside. A broken vein drops ore; grip it and let go over your shoulder to put it in your backpack. Veins grow back.
- **The backpack** hangs on the camp wall: grip it and put it over your shoulder to wear it. You can't carry ore until you do.
- **THE REFINERY:** drop ore in the chute, or pull the lever to sell everything in your backpack, for **coins and XP**.
- **Miner's Shop (coins):** BACKPACK (holds more), PICKAXE (stone → iron → gold → diamond → crystal → magma, harder hits), FASTER MINING and MINING GLOVES (a chance of extra ore). Five levels each.
- **Levels go to 100.** The board by the elevator shows the mines: Crystal Caverns opens at level 20, the Lava Mines at 50 and The Deep at 100 (they come in the next builds).
- **Multiplayer:** everyone in the mine sees each other, and when someone breaks a vein it breaks for everybody.
- Also: the school is darker, and there are no more invisible walls (the Junkyard's are gone with it).

### Build 96: Darker mines, glowing ore
- The mine is much darker (only the camp keeps its lamps), so the ore glows in the rock: copper and iron give off a soft glow, and blue crystals shine and light up the rock round them. Use your headlight (Y) to find your way.

### Build 97: Monsters need escapes AND a level
- Each monster in Be the Monster now unlocks only when you have **both** its escapes **and** its level (it used to be whichever came first). The Bog Hag needs 20 escapes and level 3, the Watcher 40 and level 6, the Hollow 60 and 9, the Shade 80 and 12, the Screecher 100 and 15, the Lurker 150 and 20, the Weaver 200 and 25, and the Scrapper 250 escapes and level 30. The monster room shows what you still need.

### Build 98: Huge caves, the Crawler, and a minecart
- The Starter Mine is now a real cave, about 5 times bigger: winding tunnels and over a dozen big chambers with high, bumpy rock ceilings, stalactites, stalagmites, boulders, puddles and tiny glowing crystals deep inside. The camp (refinery, shop, backpack) is a dug room by the elevator, with a timbered tunnel leading out into the caves. Copper and iron are near the camp; blue crystals are common far inside.
- **The minecart:** rails run from the camp through the caves to a far station about 170 m away. Stand in the cart for a second and it rides you there (and back the same way).
- **The Crawler:** a blind, long-legged creature that lives in the caves (never in the camp or on a moving minecart). It hears every pickaxe hit from far away, hears you running, and feels you when you're close. Listen for its clicks; it growls when it's hunting you. If it catches you, you drop half the ore in your backpack and wake up in the camp. Each player has their own Crawler for now.

### Build 99: MIMIC game mode
- A new choice in the lobby's GAME MODE vote: **MIMIC** (needs 2 or more players; alone it plays like One Monster).
- **The Mimic (monster):** press **A/X** to look exactly like one of the survivors (their colour, name tag, level, arms and hats). Press again for the next survivor, then the props. **B/Y** turns you back into your real form. You can only grab in your real form, and turning back makes a sound everyone near you hears. You can pick a disguise while you're waiting to be let out.
- **Survivors:** there are props scattered around the map, and anyone could be the Mimic. **Touch someone you don't trust:** if it's the Mimic, it turns back, is stunned for 2.5 seconds and can't disguise for 8, and everyone is told to RUN.

### Build 100: NO VACANCY
- A new choice in the **Escape the Monsters** vote room: **NO VACANCY**, a creepy old inn. Start in the lobby and go through the numbered doors to **ROOM 100**, where you check out. The rooms are made as you go (bedrooms, long corridors, studies full of books, big halls, some with the lights out), so every run is different.
- **THE HOWL:** when the lights start to flicker and you hear a roar building up, something is coming. **Hide in a wardrobe or under a bed** (get close and press **A/X**, or reach in and pull the trigger; press again to get out). It tears through the rooms with a white grin, and if you're out in the open, it gets you. Deeper in the inn it sometimes comes back the other way.
- **THE LANDLORD:** doesn't like guests hiding in its furniture. Stay hidden too long and you'll hear knocking. Get out, or it opens the door.
- Some beds are already taken: something under there shoves you out.
- **Locked doors:** the key is somewhere in the room (on a desk or a shelf, glowing).
- Caught: you see the room you reached, earn a coin for every 5 rooms plus XP, and start again from the lobby. Your best room is on the lobby wall. Checking out pays 60 coins.
- Friends who come in together get the same inn. Each player has their own monsters for now. The lobby has a portal back to the hub.

### Build 101: More creative maps
- Every Be the Monster map (Backrooms, Santa's Workshop, the Labyrinth, the Circus, the Playplace) has new spots:
  - **Windows** between rooms (see who's coming), and **windows in the outer walls** looking out at the night: a town with streetlights, snowy pine hills at the Workshop, a far-off carnival from the Circus, mountains from the Labyrinth. Each window has a deep sill you can lean on. They're glass, so you can't walk through them.
  - **Hangout corners:** a sofa against the wall with a coffee table, a rug and a glowing floor lamp.
  - **An arcade corner** (in the Backrooms, the Circus and the Playplace): a row of machines with glowing screens.
  - **Pillars, big potted plants, low walls** you can see and climb over, and **moonlit skylights** in the roof.
- Every map is checked so nothing new cuts off a spawn, a scroll or the gate, and every player gets the same map.

### Build 102: Hub, lobby and hospital glow-up
- **The hub:** tall factory windows high in the back wall, looking out at the night (you can look out from the catwalk too), a break-room sofa corner by the left wall, a row of three arcade machines by the back wall, and big plants.
- **The lobby:** two real windows in the east wall with a night view of the town, a second sofa corner by the back-to-hub door, two arcade machines under the basketball hoop, and plants in the corners.
- **St. Ash Hospital:** windows between the wards and out at the town on every floor, waiting-room sofas, pillars, plants, and moonlit skylights on the top floor.
- All the windows are glass you bump into, so what you see is what's solid.

### Build 103: Backrooms south wing
- Backrooms 1 (Be the Monster) is about 45% bigger: a new wing past the old south wall, through four doorways.
  - **Mannequin showroom:** rows of pale mannequins on stands, facing every which way (some have no head). Hide among them.
  - **Two bedrooms** with beds you can climb on and duck behind.
  - **A pillar hall,** small side rooms, a storage room with crates, more ledges, scrolls and spawn points.
- The escape gate moved to the far wall of the new wing.
- New map pieces anyone can use in a layout: `d` bed and `m` mannequin.

### Build 104: Chainsaw and punches
- **The hub:** the bowling lane and the gong are gone (the bouncy balls and the furnace stay).
- **Punches (Be the Monster):** swing a hand fast into anyone: the AI monster, the AI survivor, or another player (survivor or monster).
  - Each punch knocks them back and takes 25 health. You get health back after 5 seconds without being hit.
  - At 0 health they're **KNOCKED DOWN**: they fall over and can't move (the AI monster for 6 seconds, players for 4), then they're back up with full health.
  - The AI monster can't hurt you while it's down. A punch doesn't kill: only the monster does.
- **The monster's CHAINSAW:** on every Be the Monster map except the Circus (which keeps the clown's knife), the monster holds a chainsaw in its right hand.
  - Right trigger revs it (louder, the chain runs, the controller buzzes). Touch a survivor with the bar while it revs, or swing it into them, and they're cut in half.
  - The AI monster carries one too, and you hear it rev when it's close.
  - The left hand still grabs and rips like before. Not in Infection or MIMIC.

### Build 105: Four punches kill
- **You can see the damage:** every punch leaves a bloody wound on the body (up to three), and a health bar shows over the head (green, then yellow, then red). For other players, the AI monster and the AI survivor.
- **Four punches and a survivor is dead** (player or AI): the body falls over where they stood and they become a ghost, like any other death. No jump scare for a beating.
- Health doesn't come back during a round any more.
- The monster still can't die: four punches knock it down instead (4 seconds for a player, 6 for the AI).

### Build 106: The Pale One reborn
- The level 1 monster (THE PALE ONE) has a new look, from the player's concept art:
  - A smooth grey crawling body with no legs, blotched with blood that gets thicker down the arms.
  - A big bald head with tall red pointed ears, and no eyes: **its mouth covers its whole face**, ear to ear, with two rows of long sharp teeth and blood dripping off its chin.
  - Long arms ending in big, fully red clawed hands.
- Everywhere it appears: AI rounds, playing as it, the hub monster, the lab and the jump scare.

### Build 107: Darker Pale One
- The Pale One's skin is a much darker grey, so the blood and its teeth stand out more.

### Build 108: Open wounds
- The Pale One looks more lifelike: smooth painted skin with veins and smeared blood, and blood soaked down its throat and chest.
- A bunch of big, wet open wounds all over it (back, shoulders, head and arms) with torn red edges, blood running out and bone showing through some. Its belly is torn open with ribs showing.

### Build 109: Slimmer players
- The player monkeys are much less fat: a slimmer, longer body (about as wide as the head), thinner arms, shoulders closer in and a big round grey belly patch.

### Build 110: Round arms, big eyes
- Player arms are soft and round: plump in the middle, rounded at the ends, with a round ball at each shoulder.
- New player face: big round dark eyes with a thin coloured ring and a bright shine, no heavy lids or brows, a taller pale face down to the chin, and a big open mouth with a tongue.

### Build 111: Smaller heads
- Player heads are 20% smaller. Hats and face accessories shrink with them, so they still fit.

### Build 112: Bigger lobby
- The Be the Monster lobby is 3 times bigger: 28 x 28 m instead of 16 x 16 m.
- Everything on a wall moved out with it (basketball hoop, couch, bookcase, arcades, windows, the monster select door). Added two more windows, three more arcades, more plants, a second sofa corner and more ceiling bulbs.
- You still spawn the same distance from the vote posters.

### Build 113: Grey lobby, big posters
- The Be the Monster lobby ceiling is twice as high (9 m). The punching bag now hangs from it on a long chain.
- Grey walls and a dark grey floor and ceiling.
- The vote posters are 5 times bigger (5x the area), with a bigger header above them. Their bottom edge is low, so you can still poke them. The arcades on that wall moved out of the way.

### Build 114: Two rooms and a window to smash
- The Be the Monster lobby is split into two rooms by a wall: the vote posters in one, the door back to the hub and the computer in the other.
- A big open doorway (5 m wide, 6 m high, no door) joins them.
- Iron lanterns with a warm glow on every wall, both sides of the middle wall too.
- A glass window in the middle wall lets you see into the other room. Jump at it (or punch it hard) and it shatters into pieces that fall on the floor, and you can go through. After 25 seconds the pieces fly back up and it is whole again. Everyone in the lobby sees it break.

### Build 115: Lantern light
- The lobby lanterns light up the rooms: a warm glow spills on the wall around each one, and both rooms are lit warm from lantern height.

### Build 116: The hole
- A huge jagged hole (about 8 x 6 m) in the floor of the poster room, shaped like the player's drawing, with rough rock walls that fade into pitch black and snapped floorboards hanging over the edge.
- You can stand right at the edge; the floor is solid exactly where it looks solid.
- Where it leads is not decided yet: for now, fall far enough and you land back in the lobby.

### Build 117: The hole moved to the hub
- The huge jagged hole is now in the main hub (the factory hall), right of the middle, in view of where you spawn. The Be the Monster lobby floor is back to normal.
- Same look and rules: rock walls into pitch black, snapped boards on the rim, solid right up to the edge. For now falling in brings you back to the hub spawn, until it is decided where it leads.

### Build 118: New look for the level 2 monster
- The level 2 monster (still called THE BOG HAG) has a new look, from the player's picture: a rotting crawler with matted dark fur and no legs, pulling itself along on two long, heavy arms.
- Its face is bare, pitted bone with deep empty sockets and two tiny red lights inside, bony ears and a gaping jaw full of long uneven fangs, blood running down its chest.
- Its chest is torn open to the ribs, its shoulders and arms have open wounds, and the fur gets more and more blood-soaked down to big bony hands.

### Build 119: Scarier level 2 monster
- Bigger, cracked skull face with a heavy brow, cheekbones, deep uneven eye sockets and longer fangs.
- Thicker, shaggier fur (a second fuzzy layer and tufts of matted fur over a hunched hump).
- Taller and more hunched, with heavier arms and bigger, knobbly hands.
- More rotting wounds, some rotted down to the bone, on the shoulders, chest and arms.

### Build 120: New level 3 monster with a guitar smash
- THE WATCHER (level 3) has a new look, from the player's drawing: a tall, pale body with a long hole through its belly (a little hand grips the edge), a small grinning head on top, and a long neck that arches over to a second, bigger head with huge dark eyes and a black square mouth. It walks on two very long arms with fat fingers and drags a smashed guitar.
- New ability, Guitar smash (Y): it swings the guitar overhead and slams it down. The survivor right in front of it (within about 2.6 m) is squashed flat like a pancake and stuck for 4 seconds; their view drops to the floor. 20 second cooldown (2 seconds after a miss). It still sees in the dark.

### Build 121: Level 4 is an abused devil
- THE HOLLOW (level 4) has a new look, from the player's idea: a beaten, abused devil with no legs, only arms. It drags itself along on two big arms, its body ending in a bandaged stump and a chopped-off tail.
- Dull red skin covered in bruises, whip scars, stitched cuts and open wounds; one horn snapped off, one eye swollen shut (the other a yellow slit), a split lip and knocked-out teeth.
- An iron collar and shackles on both wrists with broken chains. It still screams (Y) to freeze survivors.

### Build 122: The devil's red trident
- THE HOLLOW (level 4) now carries a red, barbed trident instead of a chainsaw. Playing as it, the trident is in your right hand: thrust it into a survivor (a quick stab, prongs first) and they're impaled and killed. Blood sprays out of both sides and the body is flung off the prongs.
- Everyone else sees the trident in the devil's right fist, and the AI devil impales you when it catches you. The scream (Y) still works.

### Build 123: More lifelike skin on every monster
- Every monster (all levels, the AI monster, the jump scare and the peeking monster in the lobby) gets a lifelike skin pass: fine pores and wrinkles, light glowing red through thin edges like real skin, a damp sheen where your headlamp hits it, and darker edges so their bodies look solid and heavy.
- Glowing eyes, fur, smoke and see-through parts are left as they were.

### Build 124: The Theater, and a random map vote
- New Be the Monster map, THE THEATER: an old movie theater with two theaters side by side. Each has a huge flickering screen playing an old horror film, red curtains, and rows of red seats you can hide behind or climb, with lit aisles. An EXIT door between the two screens links them. Below is the lobby: the concession counter with a popcorn machine, the ticket booth, film posters and two restrooms. The monster starts locked in the projection room; survivors start in the lobby, and the gate is the front doors.
- The map vote now shows 3 maps picked at random each time (out of all six), so you see different choices each round. Everyone in the lobby sees the same three.

### Build 125: the caves are 3x bigger, and THE FLOODED CAVES
- The Starter Mine is about three times bigger: 30,000 m2 of floor instead of 9,000, with 63 chambers, 690 ore veins and a minecart line three times as long.
- THE WATER HOLE: a glowing blue pool in the middle of a big chamber about 100 m in. An iron grate covers it until you reach level 20. At level 20 the grate is gone: jump in to dive down into THE FLOODED CAVES.
- The Flooded Caves are a second cave the same size as the new Starter Mine, completely under water. Blue-green murk, kelp and coral on the bottom, bits floating in the water, and old crates and barrels from when the mine flooded.
- You swim down there: pull the water with your arms (fast pulls push you far; bringing your arms back slowly hardly pulls you back) and you sink only very slowly. You can still push off the walls and the bottom.
- Mine by swimming up to the ore with your pickaxe: veins are higher up the walls too. New underwater ore: PEARL (12 coins), AQUAMARINE (18) and SUNKEN GOLD (28, deepest in). Your backpack comes with you; sell at THE REFINERY up in the camp.
- To get out, swim up the rope into the light under the hole.
- THE EEL lives in the Flooded Caves: a huge black eel, about 7 m long, with milky eyes, a jaw full of needle teeth and glowing spots down its sides. It sees you thrash about (swimming fast near it), hears your pickaxe from far away, and feels you when you are close. It will not go into the light under the hole. If it catches you it drags you off: you drop half your ore and wake up in the camp.
- Fixed: ore in the mine used to point into the rock (only the long crystals poked out). Now it sticks out of the wall.

### Build 126: the hub is way bigger
- The main hall is way bigger: 60 m wide and 48 m deep (it was 32 m by 28 m), and 12 m tall instead of 9 m. That's over three times the floor.
- The side walls moved out 14 m each and the front wall 20 m. The back wall (with the GAME MODES tunnel) stayed where it was.
- Everything through a door moved out with its wall, so all the doors still work: the ITEM SHOP and the secret room (front), MONSTER SELECT and the PLAY WAREHOUSE (right; the monkey cannon is still behind the warehouse), and THE MINES hallway (left). The furnace, the hydraulic press, the catwalk, the break-room corner, the computer, the update board and the daily challenges moved with their walls too.
- New in the extra space: a crate mountain to climb (front left), more crate stacks, two more conveyor belts, a second forklift, more barrels, plants, arcade machines and a second break-room corner, 20 steel columns, more hanging lamps, chains, oil puddles and light shafts, and a row of tall factory windows along the back.
- The zipline still starts on the catwalk; its bottom end moved so it's as steep as before.
- The hole in the floor is where it was.

### Build 127: map gadgets, climbing designs, and the Mimic transforms
- Every Be the Monster map has new GADGETS, each with its own look:
  - BOUNCE PADS: step on one and it throws you high in the air, up onto high ledges (scrolls!), crates and climbing towers, or away from the monster. They work for the monster too. The Circus has 6 trampolines; the Workshop toy springs; the Playplace bounce pads; and more.
  - VENTS: a pair of floor grates with a matching coloured frame and sign. Stand on one for a moment (survivors only) and you crawl through and pop out of the other one, far away. The monster is too big to fit, but it can wait at the other end. Laundry chutes in the hospital, tube slides in the Playplace, secret tunnels in the Labyrinth, a chimney in the Workshop, a clown hatch in the Circus...
  - MOVING FLOORS: conveyor belts (Workshop, Backrooms, Circus, Playplace) and slippery wet floors (hospital, theater) that carry you along.
- Climbing DESIGNS to run around and parkour on: 2x2 spiral TOWERS (climb round and up), HOP pillars (three pillars with gaps, each higher: jump across) and STEPS up to the high scroll ledges. In each map's colours. (The Labyrinth is too tight for them; it has the gadgets.)
- MIMIC: the Mimic now starts hidden with the survivors, looking just like itself. Nobody knows who it is. Once the monster is released, press B/Y to TRANSFORM: you freeze, shudder and swell up inside a red glow for about a second and a half (everyone near you sees and hears it), then burst into the monster in a spray of blood and can grab. A/X still copies someone else or a prop. Survivors can still touch someone they suspect to stun it, even mid-transformation.

### Build 128 - Forts, ramps and lifts
The climbing designs on the Be the Monster maps get much more creative:
- **Forts**: a 3x3 ring of walls with battlements, a door gap and an open middle to hide in and peek over, with a waving flag on one corner.
- **Pyramids**: king of the hill: corners 1 step, sides 2, top 3.
- **Ramps**: a slope two cells long that you can run straight up onto a 3-step platform.
- **Lifts**: hazard-striped pillars that rise to 4 steps, wait, and sink again. Stand on one to ride it up. Every headset uses the same clock, so everyone sees the same height.
- **Stepping stones**: low corners and a taller middle stone, with gaps to hop.
- **Themed blocks**: cardboard boxes (Backrooms), gift boxes (Workshop), supply crates (Hospital), stone (Labyrinth), circus drums (Circus), toy blocks (Playplace), velvet cases (Theater).
The AI monster walks round all of them, nothing ever cuts a room off, and collision matches what is drawn.

### Build 129 - Sunken atrium and ramp rooms
- **Backrooms 1: the maze is now level 3.** The atrium sinks two floors BELOW it: you walk onto a narrow top balcony and look down into a pit, with a wide balcony and a bridge one floor down and the pit floor at the bottom. Smooth ramps link the floors.
- **Ramp rooms:** 6 ramps sink through the maze floor (in a slot with walls each side) and lead down to rooms under the maze, with scrolls, a crate and a high ledge in each. The old ramps that led nowhere are gone from this map.
- **The Circus is less cramped:** fewer prop crates, sofas, arcades, plants and low walls; 2 trampolines instead of 6, no belt, and just a lift and a small step instead of forts, pyramids, ramps and towers.

### Build 130 - One huge atrium
- **The Backrooms atrium is ONE huge room** now, three floors tall, instead of stacked half-floors. You come in on a narrow walkway round the top, look down into the whole room, and walk down a long ramp along the right-hand wall (with a small landing halfway). Four giant pillars run from the floor to the roof.
- More to find on the room's floor: crate piles, three high ledges and four scroll spots.
- Tall walls and pillars have no seams where the floors used to be. Multi-floor maps also lose the dark bands that the floor slabs inside walls used to cause.

### Build 131 - Atriums everywhere, ledges, and THE PIT
- **Little ledges** stick out of the walls and the giant pillars in every atrium, staggered up the walls so you can climb them (they're solid, brackets included).
- **An atrium on every Be the Monster map.** Santa's Workshop, the Labyrinth, the Playplace and the Theater each get a huge sunken room built onto one outside wall (never the gate's), joined by doorways. It has a walkway round the top, a pit one or two floors deep (one where the map's floors are already tall), four giant pillars, a long ramp down the far wall, and crates, ledges and scrolls at the bottom. On maps with an upstairs, the room goes right up to the roof. The rest of each map stays exactly where it was.
- **THE PIT (the Circus).** The middle of the ring is now a huge round hole one floor deep. Down in it, a scarred old lion and a huge bear fight, over and over: they circle, charge, rear up and slash, then back off. They pay no attention to anyone. Everyone sees the same fight. They're solid, you hear the growl and the crash if you're near, and a ramp leads back out if you fall in. Survivors now start round the edge of the pit.
- St. Ash Hospital keeps its 8 floors as they are (Extreme Survival is built on them).

### Build 132 - Open Backrooms, big ledges
- **Backrooms 1 is much more open.** It's rebuilt as big halls instead of a maze: a huge office hall beside the atrium, a full-width pillar hall in the middle, and a south wing with the mannequin showroom, bedrooms and an open hall to the gate. Rooms join through wide openings, and half-height walls with a wooden rail break things up. There are hardly any narrow corridors.
- The ramps down to the rooms under the floor have a **railing** round their opening instead of solid walls, so they don't cut the halls up.
- **Atrium ledges: fewer and bigger.** About one wall cell in four gets a wide, thick ledge (nearly a cell wide, about a metre deep) on two sturdy brackets, spaced about 2.4 m apart up the wall. They're platforms to stand on, not little shelves.
- The top half of each atrium's ramp (and its landing) no longer floats: it's solid all the way down to the floor.
- The solid part under the ramp is the ramp's own colour, so it looks like one piece.

### Build 133 - No atrium pillars, open maps
- **The giant pillars in every atrium are gone**: each atrium is one clear, open room.
- **The other maps are more like the Backrooms** (Workshop, Labyrinth, Circus, Playplace, Theater). A new opener (src/maps/openup.js) widens every doorway in a thin wall and turns the middle of long thin walls into half-height walls with a rail, so you can see across rooms. The Labyrinth and Workshop are opened more gently so the Labyrinth still feels like a maze. The Playplace was already open.
- **Ramps down to rooms under the floor** on those maps too (1 to 3 each), with a railing round the opening.
- Shortcut vents (chimneys, ducts and so on) can now pair up a little closer together on the smaller, more open maps.

### Build 134 - Chase and run
The AI monster in normal rounds now plays like a chase instead of always walking straight at you.
- **Stalking:** it creeps round the map a bit slower than normal, drifting towards where you are.
- **Spotted:** it spots you if it can see you within 18 m, hears you within 6 m, or hears you running within 12 m. Then it **ROARS**, "RUN!" flashes up, your controllers buzz, and the **chase** starts.
- **The chase:** it charges at 112% speed, rising to 132% over 8 seconds. Pounding **chase music** plays (a heartbeat, a low riff and a ticking beat, with shrieking strings when it's close, all getting faster the closer it is). Your controllers pulse like a heartbeat, and you get **adrenaline**: each arm swing moves you 22% further.
- **Losing it:** stay out of its sight for 4.5 seconds and it loses you ("YOU LOST IT"). It runs to where it last saw you and searches around there, then goes back to stalking.
- **No hiding for ever:** after about 28 seconds out of sight it picks up your scent and comes to search near you.
- Hide-and-seek disguise rounds and the "it only sees you move" rounds keep their own rules.

### Build 135 - Daily shop, more lifelike, maps tweaked
- **The item shop changes every day.** About 3 in 5 of each kind of item are on the shelves each day (at least 2 of each kind), picked from the date so every player sees the same shop. One of them is **TODAY'S DEAL** at 30% off (its tag says DEAL!, and the sign over the mirror names it). Items you already own always stay on the shelves so you can wear them. The new stock shows up the next time you start the game on a new day.
- **More lifelike graphics.** Every corner where a wall meets the floor or ceiling has a soft shadow that fades out naturally round outside corners (fake ambient occlusion). The walls', floors' and ceilings' own patterns now also make little bumps that catch the light. This adds a single draw call per map, so it should stay smooth on the Quest.
- **Every map is a minuscule amount different.** A few crates and scrolls are shifted a cell or two, and a couple of railings are opened up (src/maps/nudge.js). It's the same for every player, a crate is only moved if nothing gets cut off, and St. Ash Hospital is left as it is.

### Build 136 - Baked lighting, bigger bloody furry monsters
- **Baked lighting** (like the lightmaps real game engines use). When a map loads, every bit of floor works out how much light it gets from each ceiling lamp it can see. Walls block the light, and it fades with distance. The result: warm **pools of light under the lamps**, darker gaps between them, and **shadows behind walls and pillars**, on the floor, up the walls and on the ceiling. It's worked out once at load (3 draw calls per floor), so it costs nothing while you play. Maps without ceiling lamps (the Labyrinth, the forest, the mines) keep their own lighting.
- **Monsters are bigger:** the standard monster size goes from 1.25 to 1.5.
- **Blood splattered on every monster:** dark wet splashes, sprays of droplets and drips running down, with a wet glint, on plain and textured skin alike.
- **Short fur:** fine short hairs in their skin's bump map and a soft fuzzy sheen round their edges.

### Build 137 - Lobby looks, Be The Monster polish
- **Lobby looks (free):** on the lobby computer's COLOR page, **G** changes your **glow colour** (9 choices, or matching your fur) and **P** changes your **fur pattern**: CRACKS, STRIPES, SPOTS or PATCHES. Everyone in your room sees it. It's saved on your headset.
- **Chases feel scarier:** a **red pulse** round the edges of your view beats with your heart while the monster is chasing you. No camera shaking, to avoid VR sickness.
- **Close calls:** shake off a chase when the monster got within 3 m and you get **CLOSE CALL! +2 coins**.
- **Results board:** when a round ends, a board appears in front of you. Survivors see time alive, scrolls found, chases (and how many you escaped), closest call and coins earned. The monster sees round time, survivors caught and coins.

### Build 138 - A scarier catch
Getting caught is now a three-part scare instead of an instant lunge:
1. **The silence.** Every sound cuts out, the world fades almost to black, and something **breathes wetly in your ear** (louder on one side, so it's right beside you).
2. **The lunge.** The monster explodes out of the dark, screaming, into your face, with the strobe and shaking claws (as before).
3. **The bite.** A wet crunch and a hard buzz, **blood splatters across your eyes** and drips slowly down, then everything goes black while your **heartbeat slows... and stops** (a long flatline beep).
It plays wherever the jump scare played before (Be The Monster and the other modes that use it), about 1.4 s longer than before.

### Build 139 - Last survivor, death replay
- **Last survivor:** in a round that started with 2 or more survivors, when only one is left alive the lights slowly fade to a **pulsing blood red** and a **lonely drone with a ticking clock** plays for everyone. The last survivor sees "YOU'RE THE LAST ONE LEFT", the monster sees "ONE LEFT · Finish it", and ghosts are told to help with flickers and BOOs.
- **Death replay:** the game keeps recording the last 2.5 seconds of your round. When you're caught, after the scare a screen appears in front of you: **REPLAY: HOW IT GOT YOU**. It plays those seconds in slow motion **from the monster's eyes**: your own monkey running, and it closing in, ending on a red flash. The camera zooms like a lens, so you fill the shot even from far away.

### Build 140 - Cheese insides, thick necks
- **Survivors are full of melted cheese:** stringy, slimy, glossy yellow cheese instead of organs. It's everywhere a survivor's insides showed: torn halves (globs of cheese inside, gooey strings dangling), a torn-off head (a long stretched string of cheese hanging from it), ripped-off arms, the cut faces, the string stretching between two torn halves, and the "organs" that spill out and can be picked up and squeezed (now cheese globs).
- **Thick necks:** the survivors' necks are much thicker (0.15 m instead of 0.09 m).
- Monsters and the lab's display organs are unchanged.

### Build 141 - Smaller arms and heads
- **Thinner arms, smaller hands:** the survivors' arms are about 28% thinner and their hands about 20% smaller. That covers your own arms and hands in first person, other players' models, swapped arms and ripped-off arms. Arm **reach is unchanged**, because the arms still stretch to wherever your controllers are, so climbing and running feel the same.
- **Slightly smaller heads:** survivor heads are 10% smaller (head scale 0.8 to 0.72). Hats shrink with them.

### Build 142 - New faces
- **Glassy eyes:** survivors' eyes are now big, glossy, dark glass domes that catch the light (a wide reflection and a small one), set in **soft grey rims**. A thin ring in your **glow colour** stays round each pupil, so they're still HUSH's own.
- **Calm mouth:** the open screaming mouth is now a short, flat, closed line (no tongue).
- Inspired by a reference picture of a furry monkey character, but HUSH's own design, not a copy.

### Build 143 - No glow on the players
- Survivors **don't glow** any more. The glowing cracks and patterns no longer light up or pulse, and the floating sparkles (embers) round the body are gone. The eye rings don't glow either.
- Your pattern (cracks, stripes, spots, patches) stays as plain **fur markings** in the colour you pick. The lobby computer's G key is now the **marking colour**.

### Build 144 - Plush fur, speckled skin
- **Plush fur:** survivors' fur is thicker and fluffier: more strands going every which way, deeper bumps and a matte finish. A soft, fuzzy, lighter edge shows where you look across the fur, like a soft toy.
- **Speckled skin:** the pale face, chest, ears and hands are lighter, matte, and covered in little grey speckles and tiny pits, like felt or stone.
- Inspired by a reference picture (the soft-toy look), in HUSH's own design, not a copy.

### Build 145 - Real 3D fur, plush body, little legs
- **Real 3D fur:** every furry part of a survivor (body, head, arms, shoulders, legs) has 6 layers of fur drawn just outside it. You see thousands of little strands standing up, thinning towards the tips, darker at the roots. To keep the Quest smooth, the fur layers are only drawn on monkeys within 7 m of you.
- **Chunky plush body:** a plumper body, a big round head (head scale 0.92), thick soft arms and big hands (your own first-person arms too), and a bigger belly patch. This undoes build 141's smaller arms and heads. Reach is unchanged.
- **Little legs:** two short, stubby furry legs with pale feet under the body.
- **The open mouth is back**, and **the eyes pop out less** (flatter glass domes set into the face).

### Build 146 - The players are lemurs
The survivors are no longer monkeys: they're **lemurs** (picked from six concept models: sloth, fuzzy moth, bat, lemur, raccoon, axolotl).
- **Face:** white furry face, black pointed snout with a shiny nose, **big amber eyes in black eye patches**, big furry ears (white inside).
- **Body:** white furry belly. Your chosen fur colour and pattern still cover the rest, with the 3D fur, little legs and chunky arms from build 145.
- **Ringed tail:** a long tail in rings of your fur colour and white, curling up behind you. It sways gently when you stand still and **swings side to side when you run**, faster and wider the faster you go. It stays on the bottom half if you're torn in half.
- Everything else (colours, patterns, hats, cheese insides, arms) works as before.

### Build 147 - Natural fur colours
- The 8 fur colours are now normal animal colours: **grey, charcoal, brown, russet, tan, ginger, cream and black**. The bright neon ones are gone.
- **Patterns** (cracks, stripes, spots, patches) are now painted in a **darker shade of your own fur**, so they blend in like real markings instead of glowing bright.
- The lobby computer's G key (marking colour) is turned off, since markings follow your fur now. COLOR still changes your fur and P still changes your pattern.
### Build 148 - The Haunted School
A new **Be the Monster** map (it comes up in the random 3-map vote like the others).
- **Hallways:** two long hallways lined with **lockers** (some hanging open) cross in the middle. Survivors start where they cross.
- **North:** two **classrooms** (rows of desks and chairs, chalkboards with creepy writing, a clock stopped at 3:00), a **library** (tall bookshelves you can climb, scrolls on top) and a **science lab** (long benches).
- **South:** the **cafeteria** (long tables with trays and milk cartons) and the **gym** (wooden court, hoops, bleachers to climb). The monster starts at the far end of the gym.
- **The front doors** at the south end of the middle hallway are the escape gate. Papers and blood on the floors, writing on the walls and a trophy case.

### Build 149 - Normal lights in the spawn
- The **warehouse spawn** (the hub) has normal lighting now: **brighter and steady**. It no longer flickers (the Backrooms' flicker was leaking into it), and the hanging lamps stay on.
- The dusty **fake light beams are gone**, the **roof is light grey** instead of pitch black, the haze is soft grey, and the floor has **no dark oil-stain blotches**.
- Rounds, the Backrooms and the other places keep their own spooky lighting.

### Build 150 - Lore walls and the balcony
- **Lore walls:** six cork boards with notes pinned up round the spawn hall tell the story of the warehouse: **SHIFT 3 LOG** (the night crew never clocked out), a **MISSING** poster, **RULES FOR NEW HIRES** ("Stay quiet. They hunt by SOUND."), **THE HOLE** in the floor, **LAB REPORT #7** (why the caught ones are full of cheese) and a **TORN PAGE** ("Every door we built opens into one of THEIR places."). Two on the left wall, two on the right wall and two on the front wall, at eye level.
- **Floor 2 is a balcony:** instead of a closed room on top, floor 2 is a **U-shaped balcony inside the game modes room** (along the left wall, the right wall and over the tunnel), so **you can see the floor-2 portals from floor 1**.
- **Real stairs** go up beside the left balcony to a landing. The old stair doorways still work as a shortcut. The balcony has **yellow railings** you can see (no invisible walls).
- The modes room roof is light grey now, and the CHOOSE A GAME MODE sign moved above the blast door.

### Build 151 - The giant trampoline
The game modes room is rebuilt around **one huge trampoline** (12 x 10 m, with a padded blue and red frame and springs). The room is now 19 m tall.
- **Bounce:** land on the mat and it throws you back up, **a bit higher each bounce**. The first bounce is about 2 m, and after about 8 bounces you reach about 15 m (that's the most). The mat dips where you land, you hear a boing, and the controllers buzz. **MAX BOUNCE!** pops up at full height. To stop, walk off onto the solid floor round the edge.
- **Portals on ledges at different heights:**
  - **Level 1** (the floor): Escape the Monsters, Extreme Survival (the blast door) and Be the Monster.
  - **Level 2** (4.5 m, green): Hotel Hide & Seek and the Haunted Elevator.
  - **Level 3** (9 m, orange): Escape the Lab and Monster vs Monster.
  - **Level 4** (13.5 m, red): Gravity Tag and Paintball Wars.
- The ledges stick out over the trampoline's edge, with a coloured edge strip and a big LEVEL sign under each. **Grab the yellow lip** as you fly past and pull yourself up. Fall off and you just land back on the trampoline.
- The build 150 balcony and stairs are gone (the trampoline replaces them).

### Build 152 - Be The Monster on the highest level
- **BE THE MONSTER** moved off the floor up to a new **LEVEL 5** ledge (18 m, purple edge), the highest one, on the left wall above the Hotel.
- It's a **giant portal**: 2.5 times the size of the others (about 6 m wide and 7.5 m tall), just smaller than the Extreme Survival blast door. Its ledge is wider to fit it, and its sign is bigger.
- The trampoline now bounces you up to about 20 m (about 9 bounces), and the room is 28 m tall, so you can reach it.

### Build 153 - Faster bounces
- The giant trampoline **builds up about twice as fast**. Each bounce adds much more height, so **about 5 bounces** take you to the top (Be The Monster on level 5) instead of about 10.
- Bounce heights now: about 2.4 m, 6.8 m, 10.7 m, 15.6 m, then 20.6 m (the most).

### Build 154 - The dark opening to the caves
- **THE DARK OPENING:** high up on the game modes room's left wall, **just above Be The Monster** (at 29 m), is a huge black hole in the wall, about the size of the Extreme Survival blast door (6 m wide, 9 m tall). It's **not a portal**: behind it is a black shaft going down into the dark. A `? ? ?` sign hangs over it, and a ledge sticks out so you can bounce up and grab on.
- **Step in and you fall.** Past a short lip with a dark red edge there's nothing: you drop for a long time in total darkness, then you land in **the caves (the Starter Mine camp)**, still falling, with a whoosh and a rumble.
- **The old way to the caves is gone:** the Mines hallway off the spawn hall (lockers, rusty elevator, THE MINES sign) is removed and its doorway is walled up. The elevator up out of the Mines still works and brings you back to the hub spawn.
- The trampoline now bounces you up to about 30 m to reach the opening (about 7 bounces), and the room is 41 m tall.

### Build 155 - The Ocean
- **The dark opening in the game modes room now drops you into THE OCEAN**, not the caves. You fall out of the sky and splash into the sea over a **coral reef** (branching coral, brain coral, tube coral, sea fans, anemones, seaweed, schools of fish) that slopes away from about 5 m deep to about 50 m deep, with rocky cliffs all round the edge.
- **Swim with your arms** (the same stroke as the Flooded Caves).
- **The backpack** floats on the raft where you land: grab it to put it on. It holds 10 things.
- **Trash glows on the sea floor:** grab it to put it in your backpack. COPPER (2 coins), SILVER (5), GOLD (12), DIAMOND (30). **The deeper, the better:** the shallow reef is mostly copper, the deep end has the gold and diamonds. Picked-up trash comes back somewhere else later.
- **Grab the rope on the raft to climb back up to the hub**, then walk up to the **RECYCLER** (the green machine by the item shop) to turn your trash into coins. Your backpack's contents are saved, so a reload doesn't lose your haul.
- The caves (Mines) are no longer reachable from the hub for now.

### Build 156 - Mountains and the deep cave
- **The ocean is surrounded by mountains:** craggy peaks rise out of the sea all the way round, green-grey low down with snow on top, and hazy far-off peaks behind them.
- **THE DEEP CAVE:** at the far (deep) end, about 50 m down, a cave mouth with old mine timbers and a sign leads into the big mountain. The rock tunnel winds down through the mountain to a **huge cavern about 85 m deep**, lit only by glowing crystals.
- **The cave has the best trash:** 22 pieces along the tunnel and on the cavern floor, almost all gold and diamonds.
- The tunnel and cavern walls are solid (you swim along inside them), and the rest of the ocean's edge is still the rocky cliffs, now with a gap for the cave mouth.

### Build 157 - Night ocean and X-ray goggles
- **It's night in the ocean:** a dark sky full of stars, a moon, dark water, and the mountains are black silhouettes. Underwater it's much darker, and the trash no longer glows: it's hard to spot.
- **X-RAY GOGGLES** sit on the raft next to the backpack. Grab them and they go on: the world turns green, you see further, and every piece of trash within 45 m shows as a glowing marker **through rock, sand and coral**, coloured by what it's worth (copper, silver, gold, diamond). Markers stay big enough to see far away.
- **A / X turns the goggles on and off.** You keep the goggles (saved with your backpack).

### Build 158 - The huge ocean
- **Swimming is much easier:** far less drag, a stronger pull from each stroke, gentle strokes count too, and a higher top speed (8 m/s). You can also swim along at the surface, not only under it.
- **The ocean is about 20 times bigger:** 520 m wide and almost 670 m long, with big rolling hills, valleys and deep grooves on the sea floor, about 800 coral patches, 28 schools of fish and 360 pieces of trash. The Deep Cave is now at the new far end, and the mountains are bigger to match.
- **The X-ray goggles don't show where trash is any more.** They **beep** instead, faster and higher the closer you get (hot and cold), and buzz your hands when you're right on top of something. A / X still turns them on and off. The green view is gone.
- **Fixed:** the game camera only drew things up to 80 m away, so the mountains, moon and stars from the last two builds never showed up in the headset. It now sees far while you're in the ocean.
- Fixed: the rocky cliff along the near edge (behind the raft) was missing.

### Build 159 - The bigger Haunted School
The Haunted School (a Be The Monster map since build 148) is about twice as big, with **9 new rooms**:
- **East wing** (the main hallway carries on east): the **MUSIC room** (risers, a black piano with its lid up, music stands, a drum kit, "DO RE MI / DON'T SCREAM" on the board), the **ART room** (easels with creepy paintings, paint splats, paint pots on the shelves) and a big **AUDITORIUM** (rows of red seats with an aisle, a stage with red velvet curtains, a microphone and a SPRING SHOW banner).
- **South wing** (the middle hallway carries on south): the **BATHROOMS** (tiled stalls with toilets, a row of sinks, a mirror that says IT IS BEHIND YOU), the **NURSE's office** (beds, a medicine cabinet), the **PRINCIPAL's office** (a big dark desk with a lamp, a bookcase, a rug, a creepy portrait), the **TEACHERS' LOUNGE** (a couch, mugs, the fridge, a noticeboard of worrying notes), a **COMPUTER LAB** (old computers whose screens say HELP, RUN, IT SEES...) and the **JANITOR's closet** (shelves of bottles, a mop and bucket).
- Extra doors join the old rooms to the new ones (the lab to the music room, the gym to the auditorium and the principal's office), so there are more loops to run round. The front doors (the escape) moved to the new south end. 20 more scroll spots.

### Build 160 - Better swimming and the raft recycler
- **Swimming works like real swimming now.** Before, every arm movement pushed you the opposite way equally, so the pull forward and bringing your arms back cancelled out and you felt stuck. Now **pulling the water back pushes you forward hard**, and reaching your arms forward again (the recovery) hardly pushes you back at all. A test breaststroke goes more than twice as far as before.
- **The raft is much bigger** (7 x 7 m, with beams and barrels) and you can stand on it. It has the backpack, the X-ray goggles, the rope home, and now **THE RECYCLER**: swim up to it or stand next to it with trash in your backpack and you get your coins right there. (The recycler in the hub still works too.)
- **Be The Monster lobby:** fixed players sometimes being invisible in the lobby. Anyone who had died in the last round stayed hidden for everyone else until the next round started.

### Build 161 - The shark
- **THE SHARK** lives in the deep ocean (about 250 m out from the raft and further, where the water is 20 m deep and more, the same place the gold and diamonds are). It cruises around, and if you swim out there it comes for you: a growl, a buzz in your hands and "SHARK! Swim back to shallow water!". It turns and chases, and lunges when it gets close. **If it bites you, you lose half your backpack** and wake up back at the raft. Get to shallow water (or into the Deep Cave) and it gives up. You can't kill it.
- **Swimming works like walking now:** push the water back with your arms just like pushing off the ground and your body moves with your hands (a little boosted), then glides on. Reaching your arms forward again does nothing, and holding still keeps you still. Push down to rise, push up to sink, push sideways to turn.
- **The trampoline room floors are twice as high:** the portal ledges are now at 8, 16, 24 and 32 m (Be The Monster at the top), and the dark opening to the ocean is up at 44 m. The trampoline bounces harder to match: about 5, 10, 17, 26, 37, then 48 m, so six bounces take you to the top.

### Build 162 - The new lobby
The warehouse spawn is gone. The new lobby is built from the player's drawing: a big **Valentine's Day octagon** with plain red walls, pink and cream tiles, hearts, heart balloons, roses, fairy lights, plants, couches and teddy bears.
- **Spawn:** at the end of a hallway (the lore boards hang here now). The free cannon is on the left. Walk through a heart arch into the octagon; the **computer** is on your right as you come in.
- **The trampoline tower** (the game modes room) stands in the middle, with a big doorway straight in (no tunnel). The dark opening above the portals is gone.
- **The hole in the floor** (in front of the tower) drops you into **the ocean**. The **recycler** is right next to it.
- **Left wall:** the item shop door, and the developer room as a little building (door on its far side).
- **Right wall:** head basketball (the play warehouse, with the head hoops) and monster select.
- **Back wall: THE GAUNTLET**, a new obstacle course over pink goo: stepping stones, a balance beam with two swinging heart hammers, bobbing platforms, then a climbing wall up to the finish. It has checkpoints and a timer; finishing pays 3 coins (8 for a new best time). A pad at the top takes you back.
- **Gone:** the press, the furnace, the conveyor belts, the crates and catwalk, the zipline and the vents.
- **The Be The Monster lobby** is Valentine's too: red walls, tiles, hearts, balloons, roses, lights.

### Build 163 - All in the lobby
Everything is out in the lobby now, not in separate rooms (except the developer room, which stays a little building). The octagon is much bigger to fit it all:
- **The Gauntlet** runs right behind the trampoline tower, in a trench of pink goo in the floor, with a heart arch over the start.
- **The item shop** (left) is open: mannequins on shelves either side and the magic mirror at the back.
- **Head basketball** (the head hoops, target range and lava race) and **the monkey cannon** (right) have no walls or roof, just a low red wall behind the hoop and the red target wall.
- **Monster select** (right) is open too, with the monsters in front of a red backdrop.
- Standing signs point to each area.
- **A CELLO you can play** (front left, by the lounge): grab the bow off its stand and rub it across the strings. Bow faster to play louder. How high up you bow picks the string (C, G, D, A), and touching the neck with your other hand makes the note higher (up to an octave). With no bow, flick a hand through the strings to pluck them.

### Build 164 - Gallery lobby
- The lobby is plain now: a **white floor and black walls**, with **paintings** in gold frames all round (sunsets, mountains, a tree, a monkey, a shark fin, flowers, a house at night and more, all drawn for HUSH). The Valentine's things are gone from the main lobby (the Be The Monster lobby still has them). The cello stays.
- **Less glitchy:** the lobby draws about 45% fewer things (small decorations are merged together) and has fewer lights. It's also fixed a bug: one portal's trigger had no far end, so walking anywhere behind it at the right height sent you into the monster lobby.
