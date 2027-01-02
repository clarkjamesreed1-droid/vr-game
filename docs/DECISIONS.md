# Decision Log

| Date | Decision | Why |
|------|----------|-----|
| 2026-12-15 | Repo created; auto-commit + push after each Claude turn | Keep a full history of progress |
| 2026-12-15 | Game is **HUSH**: multiplayer VR horror, arm locomotion, Quest 3S | User's vision doc |
| 2026-12-15 | Core = one full multiplayer round of "Be the Monster"; everything else is add-on | Keep first playable achievable |
| 2026-12-15 | Starting from scratch; developer has no coding experience. Engine: Unity (recommended, pending confirmation) | Claude writes the code; Unity has the best Quest support, multiplayer tools and tutorials for this style of game |
| 2026-12-15 | Platform: **WebXR** (three.js) running in the Quest 3S browser, hosted on GitHub Pages; Unity dropped | Developer has no computer; Claude writes code in the cloud, developer tests by opening a link in the headset. Meta store accepts web apps (PWAs) later |
| 2026-12-15 | M1 movement prototype passed first headset test on Quest 3S | User play-test |
| 2026-12-15 | Test link served via raw.githack.com until GitHub Pages is enabled | Pages setting not saving yet |
| 2026-12-15 | Maps are **hand-designed, fixed layouts** (no random generation). Multiple maps; players vote on the map in the lobby | Players learn maps over time; voting gives variety |
| 2026-12-15 | First Backrooms map is **medium** (~2 min to cross, 5–8 players). Be the Monster round = **2 min 30 s** to collect 10 scrolls | Tension: hiding possible but monster never far; timer must fit map size |
| 2026-12-15 | Caught survivors are **grabbed and carried** by the monster, who can rip off arms, pull off heads or rip them in half. Lost arms can be reattached, including other players' arms | User's vision; physical, player-driven horror |
| 2026-12-15 | Killed survivors are out for the round (ghost/spectator form TBD). Monster's goal is to kill every survivor. In Infection mode killed players join the monster side instead | User decision |
| 2026-12-15 | If the 2:30 timer expires before all scrolls are collected, the monster wins | User decision |
| 2026-12-15 | After the alarm, survivors escape within the remaining 2:30 time; monster gets +10% speed during escape | Fast scroll collection is rewarded; frantic finale |
| 2026-12-15 | Max **20 players** per room. Scroll count scales: scrolls = players × 1.5 | Rounds stay balanced at any lobby size |
| 2026-12-15 | Scrolls = ceil(survivors × 1.5); monster not counted | User decision |
| 2026-12-15 | Collect a scroll: grab with left or right index trigger, it vanishes after 3 s held, shared counter "found / total" shown | User decision; 3 s hold adds risk |
| 2026-12-15 | Height recalibration must move off the triggers (triggers now = grab) | Avoid control conflict; new binding chosen at M2 build |
| 2026-12-15 | Scroll spots: random each round from a larger set, incl. hard-to-reach high ledges | Fixed map stays fresh; rewards movement skill |
| 2026-12-15 | Rounds start in a **lobby** (old wallpaper). Poster wall vote cycle: Map (10 s) → Game mode: Infection / One Monster / Two Monsters (10 s) → Theme: Survival / Locate (10 s). Dead players go to the lobby | User's lobby design |
| 2026-12-15 | "Locate" theme = scrolls + escape (previous Be the Monster rules); "Survival" theme = survive the timer | User decision |
| 2026-12-15 | Everything built so far (lobby, votes, Infection/One/Two monster options, Survival/Locate themes) is **inside the Be the Monster game mode**; other top-level modes (e.g. Shapeshifter) are separate | User clarification |
| 2026-12-15 | Players choose a top-level mode in a **main hub** with doors/portals to each mode's lobby | User decision |
| 2026-12-15 | Main hub theme: **abandoned factory** | Distinct from the Backrooms maps |
| 2026-12-15 | Solo lobby (1 player): 50/50 roll for monster vs survivor. Survivor → AI monster that kills on touch. Monster → AI survivor to hunt | User design; makes the game playable alone before multiplayer |
| 2026-12-15 | Monster look changed from black spider to a pale, gaunt **top-half-only** humanoid with glowing white eyes, gaping jaw and long clawed arms (original model inspired by user's reference art) | User reference image |
| 2026-12-15 | Monster kills by **grab + dismember**: hold the survivor in one hand, pull the head off or rip them in half with the other. Gore is stylized (dark goo) | User design; keeps rating options open |
| 2026-12-15 | Survivors are **monkeys**; arms are **1.35× longer** than real arms so hands reach the floor before your body | User request |
| 2026-12-16 | Survivor look: **shadow monkey** (black with glowing purple cracks, pale mask with glowing white eyes, ear discs, chest patch, ember aura), no crown, no tail. Player's own survivor arms use the same cracked black fur | User reference image |
| 2026-12-16 | First multiplayer: **2 players peer-to-peer** with PeerJS (free public matchmaking server, WebRTC between headsets), 4-letter room code. Host runs the vote and picks roles; each side reports its own scrolls/escape; the monster's side decides grabs and kills and carries the friend's view | User wants to play with a friend now; no server to host yet |
| 2026-12-16 | In-VR **lobby computer** (desk + CRT + poke keyboard, A–Z without I/O, DEL/HOST/JOIN/LEAVE) on the lobby's back wall, so friends can connect without leaving VR | User request |
| 2026-12-16 | Sizes: survivors **0.95×**, monster **1.25×** (AI model, friend's model and your own view/reach when you play the monster) | User request ("make the monster bigger", "make us 5% smaller") |
| 2026-12-16 | Monkey hands have **3 fingers** | User request |
| 2026-12-16 | Escape is now a **big barred EXIT gate** in the outer wall (G in the map) that slowly rises when all scrolls are found, with a corridor to daylight; the monster spawn is no longer the exit | User request |
| 2026-12-16 | Backrooms 1 is **10% bigger** (cells 1.65 m, walls 3.3 m) | User request |
| 2026-12-16 | Respawn (A/X) works only in the hub and lobby, not during rounds | User request |
| 2026-12-16 | Name tags: typed at the computer (NAME page). WebXR gives web pages **no access to the Meta account name**, so it can't be pulled in automatically | Platform limit |
| 2026-12-16 | 8 monkey colours (fur + glowing cracks), picked at the computer's COLOR page, saved on the headset and sent to your friend | User request |
| 2026-12-16 | Hub rebuilt as a huge factory (32×28 m) with climbable machinery and a catwalk, a computer, and a tunnel to a GAME MODES room with one door per mode (others "coming soon") | User request |
| 2026-12-16 | Be the Monster lobby **4× bigger** (16×16 m floor, 4.5 m tall, bigger posters, some old furniture) | User request |
| 2026-12-16 | New map **Santa's Workshop**: 2 floors (19×15 cells each, 3.2 m per floor), staircases, Christmas trees, presents, workbenches; voted on like Backrooms. Map format gains `floors`, stairs and holes; the AI pathfinding works across floors | User request ("2 floors so it's not too big") |
| 2026-12-16 | **Blackouts**: at every full minute of a round the lights go completely out for 8 s; the monster sees survivor markers and survivors see monster markers, through walls. Timed from the round clock so both players' blackouts line up | User request |
| 2026-12-16 | **Jump scare** on being caught or grabbed: monster face lunges at the camera for ~1.5 s with strobe, shake, rumble and a synthesized scream (no audio files), then black. Plays once per round, timed in game time so "YOU DIED" waits until it ends | User request |
| 2026-12-16 | **Maps 3x bigger**: 3x the floor area by joining 3 flipped copies of each layout in an L (with doorways), instead of stretching cells, so corridors stay a good size for arm movement. Round time unchanged (2:30) for now | User request |
| 2026-12-16 | **The Atrium**: giant 3-floor room in the Backrooms' empty corner; upper floors are balconies + bridges with open drops ("floors without real floors"). Second exit goes from the first balcony down a staircase to another part of the maze, so the room is never a dead end. The maze gets a sealed ceiling ('%') at one floor height | User request |
| 2026-12-17 | **Extreme Survival step 1**: blast door -> subway station (2 trains, 10 s to change your mind) -> item room (giant poster, 30 s) -> hospital. Throw rocks/crowbars (rock 10, crowbar 30, x2 with Strong arm); monsters have HP; each kill = the dead one returns + next level joins; speed ramps up to +60% over 4 min; touch = death (Med kit saves you once). Score = time survived + kills, best time stored on the headset | Creator's design |
| 2026-12-17 | Only draw / collide with the area the player is in (hub, lobby, station, item room, map). Point lights in hidden areas were slowing down every frame | Performance on Quest |
| 2026-12-18 | **Slimmer survivors + realistic gore** (build 40): narrower body (0.21 x 0.175 m), textured organs with real shapes, painted cut faces (fur, fat, muscle, spine, windpipe, arteries), darker splatter-shaped blood | Creator's request |
| 2026-12-18 | **Extreme Survival finished** (build 41): 8 floors (ER, wards, surgery, ICU, children's ward, psych ward, morgue, collapsed top floor); level 3 Gut (waddle 2.4 s at 0.65x, sprint 1.2 s at 1.6x), level 4 Many-Eyed (1.3x while it sees you within 14 m, 0.7x otherwise), level 5 Swallower (hears you within 5 m, or within 20 m when you move faster than 1.6 m/s; wanders otherwise; tongue reach 2.6 m; noise maker 45 m); HP 200/250/300; past 5 the types repeat (+150 HP, +0.15 speed per lap); local top-10 high scores in the station. Level 4 renamed The Many-Eyed to avoid two Watchers | Creator asked to finish the mode; numbers are Claude's first tuning |
| 2026-12-18 | **Forest mode** (build 42): FOREST door replaces COMING SOON. One AI monster, the Stalker (an original bark-skinned design, **not the Demogorgon**, which belongs to someone else). Stalks at 2.4 m/s, charges at 5.2 m/s; hears you within 6 m, or within 20 m above 2 m/s; can't reach a head 2.6 m+ above it (trees). 3 keys at 3 of 9 landmarks; padlock frees the AI prisoner (follows the nearest camper at 3.3 m/s); win when the prisoner reaches the road gate (+5 coins); lose if all campers are caught or the prisoner is. 15 s camp countdown, up to 6 players, leader runs the AI (like Extreme Survival). Backrooms: top-left maze copy removed (`skipA`), atrium kept | Creator asked for the mode; chose the Stalker look, the top-left cut and "escape together"; numbers are Claude's first tuning |
| 2026-12-18 | **Stalker hearing by voice and steps** (build 43): hears only sound: bump 1.5 m; steps 5 m per m/s (silent under 0.35 m/s, max 22 m, none while up a tree); voice from the mic (-50 dB = silent, -15 dB = 1) 6 m to 36 m; the freed prisoner counts as a slow walker. Mic asked for on the page (ALLOW MIC) so the permission pop-up doesn't interrupt VR; only a loudness number is shared. **Lobby vote**: each phase's 10 s timer starts at the first poke | Creator asked for both |
| 2026-12-18 | **Bigger forest, hidden keys** (build 44): "4 times bigger" read as 4x the area: 88 x 88 cells of 2 m (176 m a side), 16 landmarks, 9 trails. Key beams removed; keys go on random open cells (at least 12 cells from camp, not at the jail or gate, spread 26+ cells apart when possible), picked by the leader and sent to everyone. Jail and gate beams kept | Creator asked |

## Build 21: slippery walls
The creator asked not to stick to walls. Hands now only grip surfaces that face up (normal.y > 0.6: floors, crate tops, steps). On walls and ceilings a hand slides with your real hand and only the part of the motion going INTO the wall moves your body (away from it); gravity keeps working while touching a wall. A hard shove (faster than 0.8 m/s) launches you off the wall. Trade-off: you can no longer climb straight up walls by gripping them; you climb by grabbing the tops of things instead.

## Build 22: up to 10 players
- Star network: everyone connects to the host, who relays (no mesh: 10 headsets x 9 links would be too heavy). Poses are collected by the host and sent to each guest as one bundle 15x a second, instead of relaying 20 x 9 messages a second to each guest.
- Room cap 10 (host + 9). The 11th gets a "room is full" message and is hung up on.
- Only players standing in the lobby when the vote ends play the round; the host doesn't have to be one of them.
- Roles: 1 random monster; "Two monsters" = 2 when 3+ players. A dead survivor watches (invisible) instead of ending the round; the round ends when every survivor is dead or out. Anyone escaped = survivors win.
- Infection mode still plays like One Monster (caught survivors don't turn yet). Extreme Survival is still solo.

## Build 23: gore and hands
- Gore went from dark stylized goo to bright red blood with organs, at the creator's request. Blood droplets are one InstancedMesh (600 max, oldest reused) so a big splash is a single draw call on Quest; pools max 20, loose pieces max 60, all cleared after the round.
- The gut "tether" between torn halves rebuilds a small tube every frame (only while it exists, 2 at most) and snaps over its length.
- Monkey hands keep the requested 3 fingers but gained a thumb, joints and pads so they read as hands. They're modelled in the WebXR grip frame (arm +Y, fingers -Y, palm facing the other hand), so they follow your real hand's pose; the old model pointed its fingers along -Z and lay flat like a paw.

## Build 24
- **Always-on room.** Every player hosts their own room on load; the code is kept in localStorage so friends can reuse it. Joining someone else replaces your room; MY ROOM re-hosts. A failed host retries every 10 s.
- **Survival multiplayer is leader-run.** The first to board is the leader: it simulates the monsters and sends snapshots 10x/s; followers send hits/stuns, and the leader applies damage and kills. Simple and avoids two players disagreeing about a monster. Max 5 per run. Rocks are per-player (not synced) so everyone always has enough.
- **Shotgun pump on GRIP** (press and release), since the right hand holds the gun and the trigger fires.
- **Gore persists:** landed blood moved from the short-lived drops to a separate splat mesh (8000 max) cleared only when the round resets.
- **Lobby toys are local physics.** Ball positions are not synced (each player has their own balls); notes and the DO NOT PRESS button are broadcast to players in the lobby, as they are short one-off events.

## Build 25
- **Arms are owned by whoever holds them.** Loose arms have an id made by their creator; pick/drop/gone are broadcast, and a held arm follows the holder's hand from their pose. If two players grab the same arm at once, whoever already holds it keeps it.
- **Only you can take your own arm off** (the rip check only looks at your own hands and arms). Giving is a message to the receiver, who puts it on the empty shoulder (or another empty one, or drops it if none).
- **Bodies:** each client keeps its own copy of a dead survivor's body; pulling an arm off broadcasts `barm` so every copy loses that arm.
- **3-second holds** for rip / put on / give / pull off, with haptics building up and a countdown on the wrist.

## Build 30
- **Monster ladder, not per-monster levels** (the user's choice): each level is a different monster with one ability; escapes as a survivor unlock them (20/40/60). Escapes and the pick live in localStorage, so they're per headset.
- **Speed boost = moveBoost in locomotion:** a gripping pull moves the body `moveBoost` times as far, and the grip anchors move along so the hands stay planted (no drift back). Launches inherit it through the velocity history.
- **Lights-out immunity is local:** the round still has a blackout (survivors see markers), but the Watcher's own world lights stay on.
- **Scream** is broadcast with the monster's head position; each survivor checks their own distance and freezes themselves (reusing frozenAt).
- The user also showed a picture of a well-known film character for level 3; it was declined (copyrighted character) and replaced by an original monster, The Watcher.

## Build 31
- **Locked monsters are visible** (the user wants players to see what they're working towards): real materials, a cage of bars instead of a black silhouette, and "N MORE ESCAPES" + progress bar on the sign.
- **Room lights:** 6 pedestals would have meant 6 spotlights; replaced by 2 point lamps + the red light (fewer lights = cheaper shaders on the Quest).
- **Level 5 look and level 6 name were chosen by Claude** (the design question was interrupted): The Shade (smoke + porcelain mask) and The Screecher. Easy to rename in `src/monsters.js`.
- **Shadow walk** is a pose flag (`iv`): other players hide the model, tag and marker while it's set. The AI survivor keeps fleeing from where the Shade vanished.
- **Screech blur without post-processing:** two smeared translucent spheres on the camera plus fog pulled in to 0.2-3.5 m and tinted grey, restored afterwards. It hits every survivor in the round (the user said "everyone's vision"), not just nearby ones.
- **Tall monster:** the Screecher's `head` (where the player's eyes go) is its chest; `face` is the real face, used for the jump scare and the name tag.

## Build 32
- **Lurker teleport** picks a random walkable, non-stair cell (any floor, not past the exit gate) at least 10 m from the Lurker and 5 m from every survivor (else the farthest-from-survivors cell that is 10 m away). Name "The Lurker" chosen by Claude (none given).
- Remote players **snap** (no lerp) when their head jumps more than 4 m or after a `tp` message, so teleports don't look like a slide across the map.

## Build 34
- **Web targeting ("no need to aim")**: nearest survivor within 14 m, inside a 40-degree cone of where the Weaver is looking, with a clear line through walkable cells. A miss costs only a 1 s cooldown. Trap = 5 s freeze (frozenByScream with a time), name "The Weaver" chosen by Claude (none given).
- The Monster Select room's width is computed from the number of monsters.

## Build 36
- **Coins** (the user's numbers): 3 per scroll, 5 per escape, 5 per monster kill. localStorage `hush.coins`, `hush.owned`, `hush.wear`.
- **Accessories are worn always**, survivor and monster (the user's answer). Every model exposes `slots` (head group + centre + radius, body group + neck + shoulder width); hat/face items are built for a unit head, back items for a survivor-size body, and scaled to fit. Sent in the pose as `ac: [hat, face, back]`.
- **Magic mirror** is a fake: a copy of your survivor stands in a dark room behind the glass, posed as your reflection (head and hands reflected across the mirror plane, left/right hands swapped). No render-to-texture, so it's cheap on the Quest.
- Item list and prices chosen by Claude.

## Build 45
- **Labyrinth rules:** the collectibles are keys and the theme is forced to Locate (find the keys, escape) whatever theme was voted, so the map always plays the way the user described. Maze is a seeded depth-first maze (29 x 29 rooms, 9% of inner walls knocked out for loops), 2.4 m cells, centre chamber with 10 spawns, keys in dead ends. A unit test checks every spawn, key spot, the den and the gate are connected.
- **Minotaur = the monster player** (the user's answer): on the Labyrinth every monster skin is drawn as the Minotaur at 2x size, but the skin's ability (Y button) stays. In solo play the AI monster is the Minotaur.
- **"3x more realistic"** was scoped by the user to the players' bodies. The design they chose (round head, 2 big eyes, rounded body) is kept; only materials and face detail changed: PBR fur with a strand bump map, skin with pores/wrinkles, iris texture in the player's glow colour, lids, brows, ears, lips.
- **Forest head torch:** a SpotLight on the camera (20 m, narrow cone) instead of the hand torch; fog 2.5-14 m in the hunt.
- **Gun levels:** level = 1 + floor(kills / 2), damage = base x 1.5^(level-1).

## Build 46
- **Minigame = the user's idea:** a vent maze with 3 orbs and an exit. It lives in the hub (no new game state): the ducts are built in the hub's frame far behind the item shop and their walls join the hub's colliders, so friends in the hub can crawl in together (each collects their own orbs). Seeded maze (8 x 8 junctions, 1.6 m ducts, 1.9 m tall so you can stand), orbs on random far dead ends each run. Lit by emissive textures and roof grilles, no extra lights (Quest speed). Reward 5 coins, best time in localStorage `hush.ventsBest`. 2 s cooldown after leaving so you don't fall straight back in.
- **Shop items (the user picked costumes, glowing and funny hats; Christmas tree was their example).** Names, prices and the other designs chosen by Claude. Costumes are a 4th slot `suit` (network list is now 4 long; old 3-long lists still read fine). Shop room made bigger (11.2 x 12.5 m) to fit 32 items in one row per wall.
- **Fist:** the trigger's analog value curls every knuckle (index/middle/ring ~1.2-1.6 rad per joint, thumb less), smoothed; sent as `fi` in the pose only when a hand is curled.
- **+20% AI monster speed:** MONSTER_SPEED 2.2 -> 2.64 (used by every MonsterAI, including Extreme Survival's multipliers), Forest Stalker 2.4/5.2 -> 2.88/6.24.

## Build 47
- Press: new `src/hazards.js`. Pressing the button (a hand within 0.14 m) runs one cycle: 2.5 s warning, 0.22 s slam, 1.2 s hold, 2.6 s rise. The ram is a moving collider, so you can't walk through it. A crush only counts during the slam/hold, with your head inside the footprint, above the bed and touching the ram. A press is synced with `{t:'hf',k:'press'}`.
- Furnace: the brick block was opened into a walk-in mouth. Your head inside the firebox kills you.
- Death in the hub: frozen for 3 s, then respawn at the hall spawn. Gore stays (crush puddles are kept on the bed, so none hang off its edge). Synced with `{t:'hf',k:'die',how,p}`. The hazards don't kill you inside the vents.
- Hands: `makeMonkeyHand` now has 2 thick fingers and a thick thumb (the user's choice), with the same fist curl.

## Build 48
- Ghost mode (`src/ghost.js`): `myDead` in a round = ghost. `loco.update` is swapped for `ghostFly`: trigger value drives you head->hand (+0.25 m up) at up to 3.2 m/s, with no gravity and no walls; only the height is clamped.
- Poses carry `g:1`. Remotes with `ghost` are drawn (dead remotes used to be hidden) using a `ghostify`d survivor model: one MeshBasic material, opacity ~0.22-0.28 with a shimmer, no accessories or arm colours. They stay out of all prey/target lists because `r.dead` is still true.
- Powers send `{t:'gh',k:'flicker'|'boo'|'knock',p,v}`. Flicker = a black sphere on the camera following a fixed 1.4 s strobe (half strength for ghosts; the Watcher is immune). BOO = positional `sound.moan`, plus a haptic and a "cold chill" note for living players within 2.5 m. Knock = `gore.knock(p, v, 0.35)` for hand speeds of 1.6-20 m/s. Each client's gore is only roughly in the same place, so it's approximate across players.

## Build 49
- Infection is the existing INFECTION option in the mode vote, which used to play like ONE MONSTER. It's only active in multiplayer (`infection = !!mp && mode === 'infection'`); solo against the AI stays the normal game.
- In infection the monster's grab code is skipped. Any hand within 0.4 m of chest / 0.28 m of head / 0.32 m of hips infects. The toucher sends `{t:'infect',v}` and every client runs `onInfected`: roundPlayers -> 'monster', `round.killed()` (alive--, without the 'died' event), and the victim switches role + look, frozen for 2.5 s. Poses carry the new look, so the model swaps everywhere.
- Prize: 40 coins (`INFECT_COINS`) for any human still uninfected at 'survived' / 'won'.

## Build 50
- Hide & seek is a 3rd THEME ('hide'): `Round` treats it like survival (state 'survive'). `src/disguise.js` holds the 5 procedural props, `placeDecoys` (seeded mulberry32, ground-floor non-stair cells, 34 props) and `makeProp` (model-like: update/reach/fist/addTo/removeFrom).
- The host adds `setup.seed` in `hostStartRound`, so every client places the same decoys; solo uses a random seed.
- Poses carry `dz` (prop index). Remotes with `disguise >= 0` render as that prop on the floor under their head, with no name tag, and are left out of grab, infect and blackout-marker lists (modelLook isn't 'survivor').
- The monster's hand within 0.6 m of a disguised prop's centre sends `{t:'reveal',v}`. The victim is frozen 1.2 s and gets a 6 s disguise cooldown. Remotes ignore `dz` for 0.7 s after a reveal.
- AI monster: `aiTarget` sends it wandering between decoys while you're disguised and moving slower than 0.6 m/s.
- Your own prop is drawn at your feet, squashed to stay 0.3 m below your eyes.

## Build 51
- `src/challenges.js`: a pool of 14 challenges, each tied to an event name. `picksFor(date)` hashes the local date (FNV-1a + shuffle), so everyone gets the same 3 per day with no server. `Daily` keeps `{date, progress, done, bonus}` in localStorage 'hush.daily' and reloads when the date changes.
- Events go through `challenge(ev)` in main.js: round (startRound), escape, scroll, kill (monster kill or infect), win (survived/won as a living survivor), infectwin, squish/burn (hubDie), vents, boo/flicker (ghost powers), disguise (entering a disguise), infect, buy.
- Payouts are spaced 4.2 s apart so the announcements don't overlap. The board is redrawn on progress and every minute (for the countdown to new challenges).


## Build 52
- The hotel is its own game state ('hotel'), built like the Forest: `src/hotel/hotelmap.js` (map at (-600,0,-600), 30 x 24 cells of 2 m, rows 0-15 indoors, the pool 'h' is blocked for the AI), `src/hotel/hotelprops.js` (7 procedural furniture props, seeded decoys) and `src/hotel/hotel.js` (the `Hotel` class).
- Phases: wait (15 s) -> hide (20 s) -> seek (180 s; 150 s solo) -> over (9 s) -> wait. The first player in the lobby leads: sends `ho_form` every 0.4 s (with the mode), picks the seeker at random, sends `ho_go {crew, seekers, seed, mode}`, keeps the time with `ho_sync` every second and decides the end (`ho_end`). If the leader leaves mid-game, the lowest remaining crew id takes over. Followers end on their own 4 s after their clock runs out.
- Every client keeps a roles Map (hider / seeker / ghost / out). Hits are sent as `ho_hit {v}` and every client applies them, so roles stay the same everywhere. `hotelResult()` is a pure function (unit tested).
- Hit testing runs on the shooter: decoys, AI hiders and remote hiders' prop models (`remoteTarget`), with a ray-vs-collider line of sight check. Decoy hits are sent as `ho_pop` (they hop for everyone), shots as `ho_shot` (tracer + bang).
- Poses carry `hz` (furniture index while hiding) and `gn` (has a gun). Remotes with `hz` render as that furniture, squashed under their eyes like your own; remotes with `gn` get a shotgun model at their right hand. Hotel ghosts reuse `isGhost()` and `ghostFly`, but without the Be the Monster powers.
- Solo AI seeker (`updateBot`): picks a target every few seconds, weighted strongly toward you if you moved faster than 0.6 m/s in the last 2.5 s (more if it can see you), walks until it's within 6 m with a clear line, aims 0.9 s, then shoots where you were: move away in time and it misses. Its health goes down on wrong shots like a player's.
- While in the hotel, the camera's far plane goes to 900 m and the fog to 80-800 m (sky blue) for the ocean view; both are put back on leaving. `world.tick` sets the fog colour every frame, so the hotel sets it again right after.
- The Be the Monster 'hide' theme is removed from the vote (its code is unused now); the 'disguise' daily challenge is replaced by hotelshot / hotelwin / hotelwalk.

## Build 53
- Voice chat (`src/voice.js`): a full mesh of PeerJS media calls next to the star-shaped data network (player ids are PeerJS ids). The player with the smaller id calls (`iCall`), so there's one call per pair. Net now emits `call` from `peer.on('call')`. You always send a stream: a clone of the mic (`Mic.stream`), or a silent `MediaStreamDestination` stream if there's no mic, so you can still receive. When the mic starts later, `replaceTrack` swaps it in. Muting turns off the clone's track only, so the Forest monster still hears you.
- Playback: `THREE.PositionalAudio.setMediaStreamSource` at the remote's shown head (rolloff 0, volume from `voiceVolume(dist)`: full up to 1.5 m, falling as a square to 0 at 20 m). A muted `<audio>` element also holds each stream (Chrome won't feed a WebRTC stream to Web Audio otherwise). `remote.hear` is the same check as drawing the remote (`show`), so voices follow the place rules.
- Mute is a short click (< 0.6 s) of the left thumbstick on its own (both sticks together is still recalibrate).
- Taunts: `ho_taunt {k}`. Main's `remoteTaunt(id)` hops the remote's furniture and returns where the sound plays. The bellhop takes a taunt (or a splash) as a sighting. `hotel.update` now gets `btn {ax, by}`, so the buttons work even when the hand isn't tracked.
- Extras are built in `src/hotel/hotelextras.js`. Their cells are '%' in the layout (blocked for the AI and decoys); wall cell (7,2) is built hollow for the closet. The slide is a CatmullRom curve: while riding, `hotel.rideStep(dt, headLocal)` places the rig every frame (main calls it right after locomotion), then the tube's end tangent becomes your velocity. The board sets velocity (2.2, 5.5, 0) when you're grounded on its last 1.3 m. A splash fires when your head drops through the water (y -0.15) over the pool faster than 1 m/s, and is sent as `ho_splash`. The painting door is a collider moved away while open (`ho_door`). The basement is at y -8 under the guest rooms; `floorAt` returns -8 there.
- Underwater (head below the water over the pool) the hotel fog becomes blue, 0.3-9 m.

## Build 54
- Developer tag (`src/dev.js`): only the SHA-256 of the maker's secret code is in the repo. `?dev=CODE` is checked with `crypto.subtle` and saved in localStorage `hush.dev` (checked again at each start; `?dev=off` forgets it), and the code is taken out of the address bar. Poses carry `dv:1`; remotes with it get a gold tag ("★ DEVELOPER ★" over the name). Limit: like everything in the poses, a player who edits the game's code could send `dv:1` too - good enough for a friends game without a server.
- Labyrinth: cells with x, y >= middle+2 that are more than 5.4 cells from the middle are cut (the edge of the cut becomes wall '#', the rest '@' outside). Rooms cut off from the rest by this get walls knocked through until everything is reachable again. The gate moved to the bottom-left. The test still checks every spawn, key spot, den and the gate are reachable.
- Long spine (`hangingSpine(20)` in organs.js): a chain of 20 vertebra groups, each hung from the one before (so bending one bends the rest). While the head is held or flying, `onBeforeRender` of the first vertebra swings the chain (a slow wave plus a bend backwards). When gore.js lays the head to rest it sets `userData.restY` (the floor); the chain then aims each link down to the floor and then flat along it (world-space aim, converted to the parent's local space), so it doesn't poke through. The drip moved to the spine's end (`head.userData.spineTip`).

## Build 55
- The play warehouse (`src/playground.js`) is built in the hub's frame at x 16.4..50, z -36..-2.6 (the hub monster room's side wall reaches z -2.15, so the warehouse stops short of it). Door: z -9 in the hall's right wall (`PLAY_DOOR_Z` in hub.js), between two catwalk legs, 3 m high (the catwalk is at 3.45).
- Heights are for small monkeys (eyes about 0.9 m when standing): counter 0.6 m, hoop 2.6 m with a 0.38 m rim (a real rim is 0.23: heads are 0.18 m round).
- Heads are real survivor heads (`makeSurvivor(...).detach('head')`, long spine included). Their physics is a copy of the hub balls' (sphere vs our boxes) plus a ring collision for the rim. A basket is the centre crossing the rim plane going down, inside the ring. A thrown head that lands on the floor without a basket ends the streak. Resting heads set `userData.restY` so the spine lies on the floor; after 6 s still they go back to the bin.
- Range: its own shotgun model (not the survival `Shotgun` class, which owns its own grab logic) but the same trigger fire / grip pump. A hit is the aim ray passing within the target's radius (+6 cm). It goes back on the counter if you walk away from the stand.
- Race: everything is boxes in the hub's collider list. The moving floor is one collider whose min/max z are changed each frame; standing on it moves the rig and any gripping hand anchors by the same amount. The lava is a flat red floor; while racing, the body bottom (head minus body length) below 0.3 m over the lava is a fall. Blades are hit-tested as line segments (no colliders). Leaving the race area stops the run.
- Scores (`src/scores.js`): best per game in localStorage `hush.best.<game>`. Online board: Firestore REST with the web API key (not a secret for Firebase web apps) in `FIREBASE`; one collection per game (`hush_race`, `hush_hoops`, `hush_range`) so ordering needs no composite index. Only new personal bests are sent. Planned rules: allow read; allow create only if keys are name/score/at, name is a string of at most 10, score a number 0..1e6; no update or delete.
- Dev powers (`src/devpowers.js`): the wrist menu shows when the left hand is within 0.65 m of the head and no more than 0.45 m below it. Buttons are hit by the right hand within 5 cm, with re-arm after moving 9 cm away. Fly sets `loco.cfg.gravity` to 0 and steers `loco.velocity` toward `flyWant` (7 m/s, 1.6x with both grips; hover damps the speed). The hub monster runs only on the maker's game (straight chase, routed through the door between the hall and the warehouse, kept inside both rooms) and is sent as `hf {k:'dm', p, y, m}` 10 times a second; `off:1` removes it. Each game checks for itself if the monster is within 1 m and throws its own player back (3 s cooldown).

## Build 56
- Cannon hall (`src/cannon.js`): hub-local x 16.4..40, z -66..-36.3, 12 m tall, behind the warehouse. Doorway x 25.8..27 in the warehouse's back wall, at the end of the 1.2 m walkway between the range's side wall and the lava.
- Loading: head over the pad, then each frame main puts the head at the seat (rig = seat - headLocal, no velocity, hands let go). Aim = look direction, clamped to yaw +-0.6 and pitch 0.05..0.9. Firing places the head just past the barrel mouth with velocity 17 m/s along the barrel; locomotion does the flying (gravity, walls). A hit is the head reaching the far wall (z within 0.5 m); scored by distance from the bullseye centre; then held there 1.4 s (splat) and let go. Landing first, or 5 s, is a miss. Best single shot is the 'cannon' score (board column 4; the online rules need hush_cannon in their list).
- Party (`src/party.js`): a mirror ball with 10 additive light cones, 360 instanced confetti bits, 10 punchable balloons and 2 coloured point lights. The point lights are only added to the scene while the party is on (lights change every material's shader, so they aren't left in at intensity 0). Music is a 124 BPM loop scheduled with Web Audio (kick, hats, bass, chord stabs) in `audio.js`. The maker's game sends `hf {k:'party', on:1}` every 2 s and `on:0` when switched off; others switch off after 6 s without it, and everyone stops it when leaving the hub.
- Wrist menu now has 3 buttons (FLY, MONSTER, PARTY), 11 cm apart.

## Build 57

- Escape the lab (`src/lab.js`): its own place at world (600, 0, -600), far from everything. Rooms in lab-local coords: office x -5..5, z -8..0; lab x -6..6, z -20..-8; vault x -5..5, z -30..-20; 3.2 m ceilings. Doors in the middle of the shared walls at z -8 and -20 (1.5 m wide, slide sideways); round vault door at z -30, daylight corridor behind it. Exit to the hub: the green doorway in the office back wall (head z > 0.15, |x| < 0.8).
- Hub door: left wall of the modes room at z -42.5 (`{ id: 'lab', wall: 'left' }`), next to the hotel at -38. main.js `goLab()` / `leaveLab()` like the hotel: gameState 'lab', `loco.boxes = labWorld.colliders`, dark fog 3..26, restored on leave; every other go*() calls leaveLab().
- Puzzles come from one seed, the run's start time (`makePuzzles(start)`, mulberry32), so friends only need to share the start time: 4 digits with a symbol each painted at 4 of 7 wall spots; a random colour for each lever and a random pull order on the poster; one key-piece spot (of 3) per room.
- Everything is at monkey height (eyes about 0.9 m): keypad centre 0.95, lever knobs 1.07, tables 0.65, shelves/crate 0.95-1.1, bench 0.6, keyhole 0.9. Key pieces float 0.12 above what they're on; grab within 0.25 m with trigger (or grip). Touching the bench anywhere (with a piece in hand) places it. A key press needs the hand on the key across (< 4.5 cm) and at the wall (< 13 cm out), re-armed by pulling away.
- Shared state `{ start, doors[2], vault, woke, pieces[3] {st 0 home/1 held/2 placed/3 dropped, v, by, p}, key {st, v, by} }`, sent whole on each change (`{t:'lab', s}`); `mergeState` only ever opens doors and lets the newer version of each piece/key win. Joining: you start a fresh run and ask ('ask'); if someone's run started earlier you adopt it.
- The monster (pale model) sleeps squashed in a cage in the lab; WARN at 420 s, wakes at 480 s (cage door opens). The leader (smallest peer id in the lab) moves it with `labStep` (straight at the nearest player, through door centres when rooms differ, only through open doors, kept inside the rooms) and sends `m:[x, z, yaw, moving]` every 0.1 s; others take over if they hear nothing for 2 s. Catch within 0.9 m: jump scare, drop what you hold, back to the office, 3 s pause, 4 s cooldown.
- Falling below y -4 in the lab (should never happen) puts you back in the office.
- Score: `GAMES.lab` (low is better, m:ss). The board now has 5 columns (headings 25 px). The online rules need `hush_lab` (and `hush_cannon`) in their list.

## Build 58

- Free cannon (`src/hubcannon.js`): pivot hub-local (8, 1.3, -0.5), pad (8, 2.0) r 0.7, in the open middle of the hall. `freeAim`: yaw = any (atan2 of the look), pitch 0.05..1.25; 14 m/s. Reuses `barrelDir` and the same seat/hold/launch flow as the monkey cannon (main runs both in one loop). No target or score; a flight ends on landing or after 6 s. Idle, the barrel slowly turns round.
- Hub lag: measured with renderer.info (exposed on `__hush.renderer`). Before: 19 lights, up to 1369 draw calls (looking toward the warehouse). After: 5-9 lights, ~150 draw calls there. How:
  - `hangingSpine`: one merged mesh per vertebra (bone, disc, wings, fin, cord with vertex colours, one shared Phong material) instead of 6.
  - Monster room and shop: everything but the walls/floor/ceiling is moved into a `content` group, shown only within ~9 m in front of the door or inside (`room.near`); models aren't animated while hidden.
  - `updateZoneLights`: warehouse + cannon hall lights (hub-local x > 16.3) only on while the head is at x > 11; shop / monster room lights only when near. Warehouse heads are hidden from the hall (x < 11) unless held or out in the hall.
  - Lights that are off are hidden too (scare light, furnace burst, range gun flash): three.js counts every visible light in every lit shader, even at intensity 0.
- Hotel movement: on entering, loco.cfg gets moveBoost 0.8, jumpMultiplier 1.0, maxJumpSpeed 5.5 (restored on leaving).
- Dev powers anywhere: devpowers monster is now in world coords with a `place` (the game state). Hub: the old area-based `chaseStep`. Elsewhere: `wanderStep` (straight at the closest player in the same place, slides along walls via `clearAt` against loco.boxes, steps up knee-high ledges via `groundAt`, and walks through walls for 1.2 s after being stuck 1.5 s). Messages `{t:'dm', pl, p:[x,y,z], y, m}` / `{t:'dm', off}`, only taken from players in the same state. Catch knockback outside the hub is mostly upward (so it can't throw you out of an exit). The wrist check scales with body size (monster rounds) and the menu sits 0.24 m above the wrist (above the wrist HUD).
- Party anywhere: party root is in the scene at an anchor. Hub: the hall as before. Elsewhere: a 16 m square around the maker's feet, with the ceiling measured above them (`ceilingAbove`, capped 2.4..8.6); the ball hangs below it (`ballHeights`). Messages `{t:'party', on, pl, a, top}`; switching place turns it off.

## Build 59

- Monster vs Monster (`src/mvm.js`, `buildMvm` + `Mvm`), arena at MVM_ORIGIN (-600, 0, 600), local x -15..15, z -30..30, walls 4.5 m. Red base z > 22, blue base z < -22. The middle is point-symmetric ((x, z) -> (-x, -z)) so neither side has an advantage; orbs: 16 spots, 10 live, a taken orb comes back at a free spot after 8 s.
- Hub door: left-wall portal `mvm` at z -33.5. `goMvm`/`leaveMvm` follow the lab pattern (fog 4..30, colour 0x0a0608); every other go* leaves it.
- Roles: `fillRoster(old, humanIds)`: humans keep their team, new ones join the smaller team; per team 1 monster + at least 2 survivors, AI fills the rest and old AI ids are reused (so bots don't jump around). Human monster: `{q:'mon'}` on the pad in warmup replaces the team's AI monster; a second human can't take it. `setLook` -> `setPlayerLook('monster'|'survivor')`, so others see the monster body through the normal pose `k`.
- Network: leader = smallest id among players in state 'mvm' (same as the lab). The leader runs the clock, orbs, score and AI and sends `{t:'mv', s:{ph, tl, sc, it, ro, bp, wn, g}, w}` 10 times a second. Everyone else sends requests `{t:'mv', q:'join'|'pick'|'drop'|'caught'|'mon'|'surv', i, by, w, to:leader}`; the leader checks them (e.g. a pick needs the orb still there and room to carry). Someone who comes in while others are here waits up to 2 s for a snapshot before they could lead (so a newcomer with a small id doesn't reset the game). When the leader leaves, the next smallest id carries on from the last snapshot.
- Catches: each human survivor checks itself against the enemy monsters (AI from the snapshot, humans from their heads), flat distance < 1.0 (1.15 for humans), not in their own base, 3 s safe after respawn. The leader checks AI survivors against AI monsters and human monsters. A catch adds the carried orbs to the monster's team. Getting caught is a growl + rumble + short red flash (not the full jump scare: it happens a lot here).
- AI: a 1 m nav grid built from the colliders (blocked = anything between knee and head height, plus 0.3 m), distance fields by breadth-first search with re-relaxing (cached per goal cell). Survivors: run from an enemy monster within 5.5 m (best neighbour cell away from it, a bit toward home), else go for the nearest orb no teammate is going for, else home; deliver in the base. Monsters: chase the nearest enemy survivor within 20 m (survivors carrying orbs count as 3 m closer); no camping: AI monsters ignore survivors past |z| 17 on their own side; otherwise patrol between orbs. Speeds 2.5 / 3.1 m/s. A 60 s AI-only run ended about 8-7.
- Flow: warmup 15 s -> play 240 s -> end 8 s -> warmup. Coins: winners 10 + 3, everyone 3.

## Build 60

- Haunted elevator (`src/elevator.js` car/room/flow, `src/elevfloors.js` the 25 floors), at ELEV_ORIGIN (0, 0, 600). The car is x -1.3..1.3, z -1.3..1.3 with its door at z -1.3; every floor is the same 16 x 16 m room in front of it (x -8..8, z -17.3..-1.3, 6 m tall), rebuilt for each floor (walls/floor recoloured from 5 themes, the floor's things in `floorGroup`, its colliders appended with `setBoxes`). Only the current floor exists, so it's cheap.
- Hub: a `wall: 'right'` portal type in hub.js (mirror of the left one, `bare` = no yellow frame); `decorateHubDoor` adds steel doors that slide open within 3.2 m.
- Flow (pure `stepElevator`, tested): lobby -(GO)-> ride 4 s -> open 2.5 s (doors open, the clock waits) -> play (the floor's time) -> won (walk back in: leaves as soon as everyone is in the car, or after 12 s; anyone outside is pulled in) -> ride up; or fail (time up, a wrong answer, or every player out) -> ride DOWN one floor (never below 1). After floor 25: 'top' (12 s), then back down to the lobby.
- Floor kinds: init(r, p) -> g (JSON, seeded so the layout is the same for everyone because g itself is sent), build(B, g, p) -> view, local(g, f, v, p) -> acts, act(g, a, who, p) (leader), step(g, dt, f, p) (leader), timeWin for survive-type floors. 17 kinds, 25 floors with harder settings later. The tests play every floor (3 seeds each) by sending the acts a perfect player would and check it's won.
- Out: a player's own client decides they're out (caught within 0.75 m, moved > 0.18 m while the doll looks after a 0.35 s grace, fell below the floor, not in a closet while the hunter passes) and tells the leader; they're put back in the car. Monsters ignore out players. All players out = fail.
- Multiplayer: as the lab/MvM: leader = smallest id in state 'elev' (a newcomer waits up to 2 s for a snapshot first); the leader sends `{t:'el', s:S, w}` 10x a second; others send `{t:'el', a:{k,...,w}, to:leader}`.
- Being caught here is the light effect (growl, rumble, red flash), like MvM. Best floor: `saveBest('elev')`, board game `elev` (high is better; Firebase collection `hush_elev`).

## Build 61

- Portals: `src/portalarch.js` `makeArch(color)` -> { group, tick(t, phase) }. 13 stone blocks (one merged mesh, shared stone material/texture), runes from one shared 4x4 rune atlas (one merged additive mesh per arch, tinted the mode colour), and an arch-shaped ShapeGeometry with a ripple ShaderMaterial (fog off so it glows). No lights added (the hub's light budget from build 58 stays). Used by every hub portal (back wall, left wall, right wall unless `bare`); signs moved up to y 3.95. Portal hit areas are unchanged. Picked from three previews (vortex / window into the mode / stone arch).

## Build 62

- Free cannon moved: FREE_PIVOT (8, 1.3, -0.5) sat inside the steel pillar collider at hall x 8, z 0 (x 7.75..8.25, full height), so launches started inside it. Now FREE_PIVOT (10.2, 1.3, 3.0), FREE_PAD (10.2, 5.5): clear of the pillars (x 8, z 0 / 8), the catwalk posts (x 12.4, every 2 m) and the crates. Checked by firing in 8 directions: every launch flies off and lands.

## Build 63

- CREATOR cone: `buildCreatorCone()` in accessories.js; not an ITEM (so it is never in the shop or the owned list). `dressModel` takes `wear.creator` and it replaces any hat. Toggled by the 4th dev wrist-menu button (CONE, saved as `hush.cone`, on by default). Sent as `cr: 1` next to `dv: 1`; a receiver only shows it when the sender is also flagged developer. The remote name tag is lifted 0.5 m (0.8 m for monsters) above it. The shop mirror shows it too.

## Build 64

- Organs: `Gore.takeOrgan(at, r)` lifts the nearest loose organ piece (p.organ) out of the physics list into `gore.held`; `release(obj, vel)` drops/throws it; `burst(at, obj)` = 150 + 40 drops, 3 small 'meat' scraps, a pool; `burstNear` for the network. main.js `updateOrgans(dt, canHold)` runs in the hub and in rounds: GRIP picks up (reach 0.24 m), trigger > 0.75 or a fast clap with the other hand pops it. Not while dead / a ghost / respawning. Organ piles are local (random) on each game, so only the pop is sent: `{t:'sq', s: gameState, p}` and others pop their nearest organ there. A monster's hand holding an organ doesn't grab prey.

## Build 65

- Gravity Tag: `src/gravtag.js` (GRAV_ORIGIN 600,0,0; room x/z ±20, y 0..28). Wreckage from a seeded `layout()` so every headset has the same room; every surface grips (gripNormalY default -2). Zero-g = `loco.cfg.gravity 0` + new `airDrag` / `minDrift` (0.35 /s, never below 0.8 m/s) set each frame while `gameState === 'grav'`; if you still stop dead with nothing within 1.7 m for 2 s you get a gentle 1.2 m/s nudge toward the nearest thing. Rules: warm 10 s -> play 180 s -> end 8 s; one random monster (human or AI), infection by head distance (1.2 m to a human monster, 1.1 m bots), 3 s safe start (network lag). Leader/snapshot networking like MvM (`{t:'gv'}`). AI hops in straight lines between wreckage points with a clear path (segment-vs-box test); survivors flee, monsters chase and lunge with a clear shot. `leaveElev()` now also leaves Gravity Tag, so every other mode's go* resets gravity.

## Build 66
- Secret room sits in the empty space behind the hall's front wall (hub-local x 4..14, z 14.4..23); the wall section in front is split around a 1.6 m door that slides up inside the wall.
- Only the dev's game opens it from outside (`isDev`); a handprint inside opens it for anyone (so nobody gets locked in). `{t:'dd'}` opens the door on other screens.
- Button effects: DISCO and MONSTER reuse the existing party / dev-monster code (already networked). BLACKOUT, COIN RAIN and TINY are sent as `{t:'db', k}` and only obeyed from a dev sender while both are in the hub. They only last while you're in the hub.
- Coins from the rain are local per player (each grabs their own), so nothing has to sync.
- Tiny = size x 0.4 through `setPlayerLook`; sent in the pose as `tn` so others see you small.
- MvM and Gravity Tag wins are now counted in localStorage (`hush.wins.<mode>`) for the trophies.

## Build 67
- Update board: data lives in `src/updates.js` (`UPDATES`, newest first). Builds 1-12 are one entry (they predate the README log). 5 per page, poke arrows (hand within 0.2 m), local to each player (nothing synced).
- `tests/updates.test.mjs` fails if the newest entry doesn't match `BUILD` in main.js, so every future build must add a line.
- Paintball moved to build 68, carnival to 69.

## Build 68
- Paintball Wars (`src/paintball.js`) at PB_ORIGIN (800, 0, 0). Same arena size as Monster vs Monster (x -15..15, z -30..30) so the AI reuses MvM's walking grid (`buildNav`, `nextPoint`, `stepToward`). Junk is mirrored (x, z) -> (-x, -z) so it's fair.
- Monkey eyes are ~0.7 m off the ground (body length), so fort walls are 0.55 m; cars (1.05 m) and containers are real cover.
- The scope is a second camera (fov 9°) at the front of the scope, rendered into a 320 px render target that is shown on the eyepiece lens. It is only rendered while your eye is within 0.42 m behind the eyepiece (costs a second picture). `renderer.xr.enabled` is switched off for that render.
- Shots are broadcast (`{t:'pb', sh:[o, d]}`) and every game flies every ball. NOTE: the shot field can't be `f` because the network layer puts the sender id in `f`.
- Hits: you decide your own hit (ask the leader), the leader decides hits on AI. Leader validates (play phase, different teams, not in the 2 s safe time).
- Leader handover: when a player with a smaller id joins, the old leader keeps sending the round for up to 2 s and the new leader adopts it while it is still "joining" (so the round isn't reset).
- The world's own fog update runs every frame (`world.tick`), so the paintball sky colour is set again after it, like the hotel.

## Build 69
- Escape the Carnival (`src/carnival.js`) at CARN_ORIGIN (-800, 0, 0), same arena size as MvM so the AI reuses its walking grid. Network type `cv` (field `f` is still off-limits).
- Hub: first portal on the FRONT wall of the game modes room (`wall: 'front'`, x -5.5); `portalAt` checks a 0.6 m band on each side of the wall so the hall behind it doesn't trigger it.
- Rules: 8 of 12 golden tickets open the gate; once it opens the round ends in 60 s. A human on the purple pad during warmup replaces the AI clown. The gate stays closed for the clown (a clown-only collider swap through `setBoxes`).
- Caught = the clown's knife: the leader records the kill spot (`kx/kz`) and killer (`kb`) on the roster with a kill counter (`kn`); every client spots the free -> cage change and cuts a survivor body apart there with the existing gore (`gore.tear`), which stays until the next warmup. The victim then wakes up in the emptiest cage; any free survivor pulls that cage's lever to free everyone in it.
- The clown is an original design (white face, diamond-painted eyes, toothy grin, green tufts, harlequin suit, red shoes). It rides a too-small tricycle whenever it moves faster than 3 m/s (chasing), with a bell you hear within 16 m. A human clown sees a knife in their right hand; other players see the clown model in place of that player's body.
- Paintball scope fix: the scope used to drop out (and the lens went black) on any tiny wobble. Now it's sticky (it lets go only once your eye is well away for 0.4 s), and when the gun is near your face it keeps refreshing the picture 1 frame in 6, so the lens is never black.

## Build 70
- Carnival doubled to 60 x 120 m (X -30..30, Z -60..60). The walking grid in `mvm.js` now takes any grid size (`buildNav(boxes, origin, grid)`; the grid is stored on the nav as `g`), so the carnival uses its own 60 x 120 grid. 20 ticket spots, 10 needed, 6 minute rounds. Fog 1..10 m; ticket beams ignore fog so you can still find them.
- Decoration: 20 dead trees (solid trunks), 8 tents, 10 corpses (survivor models lying down in blood pools, some headless). Tests check none of them block tickets, cages or spawns.
- Forest prisoner: follows on flat distance, speeds up when 6 m behind, walks straight at you when the grid has no path, and every 2.5 s teleports to the nearest walkable cell ~2 m behind you if it's stuck or more than 16 m away.
- The Circus (`src/maps/circus.js`, style `circus`): 39 x 39 grid, round big top in the middle with 4 entrances, backstage rooms around the edge. `def.knife: true` gives monster players a knife: a fast swing (hand speed > 1.3 m/s) whose blade segment crosses a survivor's head/chest/hips cuts them apart (`tearApart` + `killSurvivor`). Other players see the knife in a monster's hand.
- Lobby vote has 4 poster slots now.

## Build 71
- One hub portal, ESCAPE THE MONSTERS (`src/escape.js`), replaces the Forest, Lab, Carnival and Elevator portals. The modes themselves are unchanged and still run their own multiplayer; the portal only gathers a group and picks a mode.
- What counts: modes where you only run from AI monsters. Be the Monster, Hotel Hide & Seek, Monster vs Monster, Gravity Tag and Paintball keep their own portals. Extreme Survival keeps the blast door (it has its own trains). The carnival clown is always the AI now (`HUMAN_CLOWN = false` in carnival.js hides the pad and ignores clown requests).
- Boarding: the zone is 2.2 m wide and runs 1.8 m out from the portal. Players in it send `{t:'eb', k:'in'}` every 0.4 s (forgotten after 1.5 s). The group is the first 4 ids in sorted order; the smallest leads, sends the countdown (`k:'t'`) and then `k:'go'` with the group. A 5th player sees FULL. If the leader's 'go' never comes, a follower goes alone 2 s after 0.
- Vote room at ESC_ORIGIN (-400, 0, -1000): 4 posters (reusing the lobby's `makePoster`). Each player broadcasts their vote (`{t:'ev', k:'v', o}`, repeated every 0.5 s); only votes from the group count. The leader runs the 10 s clock, ends early once everyone has voted, and sends `k:'pick'`; ties are random. After 2.5 s of "GET READY" everyone calls that mode's goX(). Walking out of the back door leaves the group (`k:'out'`).
- The elevator's hub door decoration is gone with its portal.

## Build 72
- Escape Grandma's House (`src/grandma.js`) at GRANNY_ORIGIN (1000, 0, 1000). It runs the carnival's game: `Carnival` now takes a level object (`CARN_LEVEL` in carnival.js, `GRANDMA_LEVEL` in grandma.js) with the bounds, walking grid, item spots, cells, gate, start, monster home, speeds, monster model, texts, sounds and sign drawing. main.js makes both from one host (`carnHost(state, winKey)`). Network type `gm`; game state `granny`.
- House: 40 x 30 m, one floor, wallpapered rooms off a 7.4 m wide hallway. Walls and furniture are plain data (`WALLS`, `FURN`) so the tests can check them. Doorways are 2 m gaps centred on x.5, because the AI's 1 m grid needs 0.8 m clear each side of a cell centre (whole-metre doors read as walls and the bots froze). The front door is 3 m. 16 key spots, 10 needed, 5 minute rounds, door open for 1 minute. Grandma chases within 14 m (the clown: 22 m; the house is smaller and has walls).
- Tests: every key, start spot, lever, grandma's room and the front door must be on open floor a body can walk to (0.25 m flood fill), AND reachable on the AI's own walking grid (`buildNav` + `fieldTo`).
- Grandma is an original design (very tall, bent over, white bun, round glasses with red eyes, purple flowery nightdress, green shawl, pink slippers, meat cleaver). No player can be her.
- Escape the Monsters now offers The Forest, The Carnival and Grandma's House; Escape the Lab and the Haunted Elevator got their own portals (and the elevator's hub door) back.

## Build 73
- The back-right portal slot (x +6.2) is covered by the blast door once it rolls open, and the door opens as soon as you're in the modes room, so whatever stood there was effectively hidden (the old Forest portal, then ESCAPE THE MONSTERS). ESCAPE THE MONSTERS (now violet) moved to the back-left slot; BE THE MONSTER moved to the front wall at x +5.5 (right of the tunnel). The back-right slot is boarded up (COMING SOON). The CHOOSE A GAME MODE sign moved up so it doesn't overlap the countdown sign.

## Build 74
- Every escape map needs a way out mid-round. The Carnival and Grandma's House share the Carnival engine, so the world gets an optional `atHub(lh)` check that `Carnival.update` runs before anything else; each world places a blue arch (`makeArch`) and its own trigger box. Carnival arch: fence at x -8, away from the start spots (x -3..3). Grandma arch: west hallway wall at z -12.8, its trigger (x < -3.25) is clear of the start spots. The Forest red door now works in the 'run' phase too (it used to be lobby-only).

## Build 75
- Tickets: `HIDE_SPOTS` is generated from the map (a spot just past each stall/tent/hay/bin, dead tree, every third pine, and beside the bodies), ≥0.5 m from anything solid and next to an open AI-grid cell. The level gets `hide: TICKET_SHOW (20)`; the engine's `st.it` is filled by `pickHidden` at round start, so the leader's snapshot already syncs which spots are live. Tickets are Lambert (dim), flat on the ground, no beam, no spin. Bots walk straight to a goal within 1.5 m because a hidden spot's own grid cell is often 'closed'.
- Pines: `PINES` is seeded (same trees for everyone), 12 groves plus singles near the fence, kept clear of the start/gate/portal, the cages, the carousel and the big top. Merged geometry, one solid trunk box each. A test floods the AI grid from the start and checks every hiding spot is reachable.

## Build 76
- Grandma's keys use the same hidden-pool system as the carnival: `HIDE_KEYS` (≈68: table tops first, then the floor beside each piece of furniture, then along the walls), `hide: G_SHOW (16)`. Every spot needs an open AI-grid cell within reach with a clear straight line (`clearLine` against walls and tall furniture).
- Engine: bots walk straight at a goal within 1.5 m only when `clearTo` finds nothing tall in between, so they never ghost through a wall to a key on the other side.
- Bug fix: Grandma's BACK TO HUB trigger had no west limit, so the living room behind that wall (same z) sent players to the hub. It now only counts the 0.7 m in front of the arch.

## Build 77
- `YARD_TREES` (4, solid trunks) sit in the yard's corners, kept off the path and ≥1.15 m from every escape spot. `WOODS` (seeded, 170) are scenery only: outside the picket fence and the house, thickest close to the yard because the fog hides everything past ~12 m. A big grass floor sits just under the yard's grass so the woods have ground.

## Build 78
- The user chose "add floors" for "3 times bigger". The AI walks a flat 1 m grid and the whole engine works in x/z, so the upstairs and basement are built side by side (x +120 and x -120) at the same height, not stacked. The stairs are triggers: walk past the first step and you're moved to the landing on the other floor. Nobody can see the floors aren't stacked (every floor is enclosed).
- Engine (carnival.js, generic): `L.floors` + `L.stairs` → `floorOf(x)`, `route()` sends a bot whose goal is on another floor to the stairs (ground is the middle floor), and it hops to the landing on arrival. Flee goals are clamped to the bot's own floor. The local player's stairs are checked every frame; `world.setFloor` moves the 9 lights to your floor (same light count, so no shader recompiles/stutter).
- Keys: `hideSpots()` per floor, now also requiring the AI grid cell to be *connected* (flood from the stairs) — the doll room had a pocket the grid couldn't reach. 226 spots, `G_SHOW` 30, `G_NEED` 12, play time 420 s.
- Test: per floor, flood from the landing; every key reachable by you and the AI, stairs reachable both ways, landings off the stairs.

## Build 79

- **Modes room floor 2.** A second room stacked on the modes room (floor at RH + 0.3 = 11.3 m, 6 m high). You stand on the first room's ceiling box. Portals with `floor: 2` get their arch, sign and `world.y` raised. `portalAt` skips portals on the other floor (head y above F2 - 0.3 means floor 2), and the Escape the Monsters 10-second portal ignores floor 2.
- **Stairs are teleport doorways**, like Grandma's stairs: a doorway in the left wall at z -42.5 on both floors (`stairAt`). Landing 2.6 m in from the wall so you don't bounce straight back; 1.2 s cooldown. The respawn point stays the hub spawn.
- **Split:** downstairs keeps Escape the Monsters, Be the Monster, Hotel and the Elevator (its doors are decorated at a fixed spot). Upstairs: Lab, Monster vs Monster, Gravity Tag, Paintball.
- **Walking.** All monsters already had speed-driven leg animation, but Grandma's long skirt hid her legs so she seemed to glide. The skirt is now shorter, narrower and hangs from a hip pivot that swings; her steps are longer, the passing foot lifts, and her body rolls side to side. The Shade (no legs) bobs and sways in steps with alternating arm reaches.

## Build 80

- **Paintball map.** Same 30 x 60 m arena (the AI still shares the MvM walking grid), so `JUNK`/`FORTS` keep their names but now hold the village and the castles. Mirrored (x, z) -> (-x, -z) as before, so it's fair. The cliff + waterfall run down the x = -15 side (both teams share it). Look is our own low-poly style, not the blocky look of the reference picture.
- **CTF rules** are a pure function, `stepFlags(fl, sc, people, dt)`, run by the leader and sent in the snapshot (`fl`). Pick-up/return radius 1 m from the head (works the same for players and AI), capture within 1.6 m of your flag's stand while your flag is home. A hit carrier drops it (their `dn` goes up). Everyone works out the announcements by comparing the flags to last frame, so no extra messages.
- **AI**: the first bot on each team (by id) guards with the old cover-to-cover play; the rest go for the enemy flag, a carrier heads home, and anyone whose flag is taken chases it. Bots with a flag job shoot while they walk instead of stopping.
- **Crossed arms.** The survivor body faces +z, so its left is +x, but arm `side` -1 (the left hand) sat at x = -0.235: every player's arms crossed in front of them. Moved the survivor's shoulders/stumps/idle hands to the right side; for the monster bodies (claws, so no handedness) each arm now follows the hand on its own side.

## Build 81

- **Two theme posters** (`sees`, `lit`) added to the vote; both count as survival rounds (`round.js` treats anything but `locate` as survive). The Labyrinth forces `locate`, so `mapRules` keeps the voted theme in `theme.extra` and `themeOn(id)` checks both.
- **IT SEES YOU** is local only (no new messages): on the monster's own machine, a survivor (remote player or AI) whose speed is under `STILL_SPEED` (0.6 m/s, the hide & seek number) for 0.35 s is hidden, with their name tag and lights-out marker. Speed is body movement, so looking around and moving your hands is safe. Touching still kills if the monster bumps into you.
- **NORMAL LIGHTING**: `map.setBright(true)` turns off the flicker, raises the lights, and fades the distance to a light haze (the map's light colour x 0.32) instead of near-black; fog 30-110 m instead of 3-16 m; no lights-out and no ghost flicker darkness.

## Build 82: walkie-talkies, sanity, haunted mirrors
- Creator's design: sanity + mirrors in "all the maps where you run from something"; "a walkie talkie on your side and you can talk to certain players. But the monster can hear you talking and the walkie talkie."
- Run-from modes: `round` (survivors only, alive), `survival` (in the hospital), `forest` (after camp), `carn`, `granny`, `lab`, `elev`. Not the hotel, paintball, gravity tag or monster vs monster.
- "Certain players" = 4 channels (A/X while holding the radio). Channel is saved on the headset.
- Radio: hip at (-0.2, -0.78, +0.06) m from the head. GRIP within 0.2 m takes it, TRIGGER = push to talk. Pose sends `rc` (channel) and `rt` (talking). A held radio's hand doesn't pass its trigger/grip to the mode (no throwing rocks with the radio), and A/X doesn't respawn while you hold it.
- Radio audio: each voice call gets a second PositionalAudio (high-pass 450 Hz, low-pass 2.8 kHz, soft clipping). Same channel: full volume in your ears. Otherwise: from the nearest radio on that channel within 12 m, quieter with distance (this is how a player monster hears radios). Squelch clicks on start/stop.
- AI hearing: the talker's head and every radio on the channel are noises. Survival: within 20 m (after the noise maker). Forest: prey entries with voice = 0.45 x loudness (about 20 m). Carnival/Grandma: the clown/Grandma walks to the nearest radio noise within 20 m when nobody is in chase range. Be the Monster's AI already always knows where you are; the lab and elevator AIs are unchanged.
- Sanity: -0.55/s alone, +2/s with a friend within 6 m, up to -2.5/s more with a monster within 14 m. Stages at 70/40/15. Event timers in `EVERY` (sanity.js). Everything is local to your headset.
- Mirrors: up to 10 per map, at least 12 m apart, on tall wall faces with open floor in front, seeded by mode + collider count so everyone gets the same spots. Only the mirror you look at (within 6 m, in front of it) renders: one 512x512 render per frame from the centre of your head (not per eye) with an oblique near plane. Your reflection is a copy of your monkey on layer 6; mirror-only ghosts on layer 5 (the XR cameras use layers 1-2, the main camera only 0).
- Mirror haunts: when you walk up to a mirror, chance 0.12 + 0.22 x sanity stage: "behind" (65%, a shadow figure behind you until you turn round) or "freeze" (your reflection stops for 2.5-4 s). Cooldown 15-20 s.
- Numbers are Claude's first tuning.

## Build 83: The Playplace
- Creator asked for a map "big enough to have enough space and small enough not to hide in" (the layout of tag-style VR maps, not a copy of any), with "normal lighting but often flickering so you can see fine in front of you".
- 21 x 21 cells of 2 m (42 m a side with walls), 2 floors of 3.4 m. Not expanded (no 3x L-shape). Built at (-1200, 1200).
- Rules checked by tests/playplace.test.mjs: every open ground cell has 2+ open neighbours (no dead ends or closets), the AI reaches every scroll, spawn, the gate and the tower top, every stair has a hole above and open floor past its top.
- Lighting: map defs can now set `fog: [near, far]` (used when a round starts; the Playplace: 8-34 m), `flicker: { every, len, dip, fogFar }` (Playplace: every 2.5-6 s, 0.2-0.9 s long, dims to 35%, fog pulls in to 12 m while dim) and `noBlackout` (no lights-out every minute).
- Style `playplace`: foam play-mat floor, grey block walls with a faded rainbow band, plain blue balconies (`slabPlain`: a tiled texture stretches on long merged slabs), scattered play balls (look only), padded bands on the tower legs.
- Lobby map vote has 5 poster slots now.

## Build 84: Bright Playplace
- Playtest feedback: the Playplace "is just the Backrooms" and the lighting didn't feel normal. Grey brick walls, a dark ceiling and black fog read as the Backrooms. The style now has `lit: true`: tick uses the bright light levels and a bright haze (scaled by the flicker, so dips still dim the room) without the NORMAL LIGHTING theme.
- The intro page shows BUILD, because the play link can serve an old copy of some files for a while, which looks like a feature "not working".

## Build 85: Smaller maps
- Request: make all the maps about the size of the Playplace (42 m, ~2800 m² walkable). The round maps were 1.5-3.5x wider. Backrooms and Workshop no longer go through expandMap (expand.js and atrium.js stay for now, unused). Workshop cells went 1.65 -> 2.2 m so it isn't much smaller than the Playplace. Labyrinth ROOMS 29 -> 9 (45.6 m), the quarter cut only applies at 15+ rooms, and key spots are topped up from ordinary rooms when there are fewer than 18 dead ends. The Circus layout was redrawn for 21 cells; its ring, balls and bulb strings scale with the tent.
- The Hospital (Extreme Survival) and the other modes' places were not changed: they're not round maps.

## Build 86: Lights on, DARK theme
- Request: normal lighting for Be the Monster, and turn the NORMAL LIGHTING theme into a dark one. litRound() is now "in a round and the theme isn't DARK", so everything that used to key off NORMAL LIGHTING (bright lights, far fog, no blackouts, no ghost flicker-dark) is the default. The theme id 'lit' became 'dark'. map.js gained setDim(): DARK turns off a style's built-in `lit` (the Playplace), which also gets closer fog (5-18).

## Build 87: small Atrium in the Backrooms
- Request: put the Atrium back in the (now one-copy) Backrooms, in place of part of the maze. atrium.js gained smallAtrium()/withAtrium(): it overwrites a box of cells (default x 18-32, y 0-16, the top-right quarter) with the room, adds floor 1 ('%' sealed ceiling over the maze) and floor 2 ('@'), and punches doorways wherever the maze outside is open. One survivor spawn in that quarter went with it (7 left).

## Build 88: the Salvage Maze, levels, the Scrapper
- Design (with the player): a maze off the hub full of all the monsters, junk to salvage, and a salvage area that isn't hard to find, where you level up and get supplies. Levels unlock monsters (or escapes, whichever first) and give perks; the yard idea became this maze.
- progress.js holds XP/levels/parts/gear (localStorage `hush.salvage`), pure so it's tested in Node. Pace: 150 XP a level to 5, 450 to 10, 1200 to 20, 2700 to 30. Parts give 5/15/40/120 XP.
- salvage.js: the layout (15x15-room maze, 31 cells at 2 m, loops, a 5x5 station in the middle with 4 doorways, a path of floor arrows from the entrance), built with buildMap (new `scrap` style). Monsters path on a second grid where the station is solid, so they never enter it. Junk is local to each player (not networked) and lies against walls so it doesn't block corridors much; monsters walk through it. The back half of the maze (more than 19 cells from the entrance) is locked until level 8.
- The monsters' abilities are AI versions with cooldowns, using main.js effects through the host (frozenByScream, startBlur). The monsters are local to each player, so friends in the maze each see their own; players still see each other.
- Hits: a hand moving faster than 2 m/s inside a piece of junk's box (0.3 s cooldown per hand).
- The world variable points at the maze's map while you're in it so its lights tick; leaveSalv (called from leaveLab, so from goHub and every go*) puts it back.

## Build 89: headlight, mine elevator, junkyard look
- Headlight: one SpotLight on the camera (intensity 0 when off), toggled on the left Y unless Y is busy (monster in a round, ghost, hide mode, hotel). Remote players get a pose flag `hl` and a glow + additive cone, not a real light.
- Elevator: a cage outside the maze's west wall at the entrance (doorway cell (0,2) opened; solid for monsters), riding a 60 m shaft. Riding moves the player with the cage through host.moveBy. You must step clearly out of the cage once before standing in it sends you up (you arrive standing in it).
- Junkyard: the `scrap` style got a junk-pile wall texture, dirt floor, `noPanels`, `ceilLift` (the roof is 9 m above the walls) and `darkFog` (lit, but the haze stays dark). Heaps on the walls are 3 InstancedMeshes (cars, tyres, barrels); floodlights are emissive heads plus a faint cone, no real lights, for speed on the Quest.

## Build 90: open yard, rusty cage
- "The junkyard isn't a maze": salvageLayout now places up to 70 rectangular heaps (never touching, kept clear of the entrance and the station), rejecting any heap that would cut off part of the yard. Heaps are 2.8 m (were 3.2 m walls). Junk spots can be any open cell next to a heap; the back-lot distance went 19 -> 25 cells (11 of 46 spots).
- The cage uses two canvas rust textures (plates and bars) instead of flat grey.

## Build 91: forest junkyard
- Layout: up to 60 wrecks (bus 3x1, car 2x1, truck 2x2, pile 1x1, never touching) and 110 single-cell trees, each rejected if it would cut off part of the yard. buildMap got `def.wallMesh(x, y)` so the Junkyard draws only the station's walls; wreck/tree cells keep their full-cell colliders.
- All the scenery is merged by kind into 4 meshes (painted, rusty, plain, glass) with vertex colours: about 166k triangles, a handful of draw calls.

## Build 92: backpack and box opener
- Boxes are separate from junk: salvageLayout returns `boxes` (own RNG, so the rest of the layout didn't change). They use rollDrops through a BOXES table. Grip is read only in the Junkyard (it isn't used for locomotion). "Over the shoulder" means let go within 0.4 m sideways of the head and no lower than 0.25 m below it. A gripping hand never smashes a box.
- The backpack is gear `pack` (packSize = 2 + tier) so it uses the existing parts upgrade costs and panel (now 5 columns). Opener parts are banked directly, so they skip the pockets limit.

## Build 93: the abandoned school
- Flow: hub hall left wall -> 46 m hallway (in hub.js) -> hub elevator (down 10 m) -> school entry elevator (rides down from 30 m) -> school. The school's salvage room elevator goes down 14 m -> the Junkyard's elevator (rides down from 60 m). Each ride really moves the player with the cage; the switch between places happens at the end of a ride, out of sight in a shaft.
- The elevator is now shared code: `buildLift` (cage, shaft up or down, optional alcove, colliders turned to face any way) and `Lift` (stand inside 1.5 s after stepping out once, door, ride, 'away'/'arrived'). Salvage takes any number of them (`world.elevators`, by id) and calls host.onAway(carry, id).
- buildSalvage(scene, lighting, 'school' | 'yard'): the school uses map.js floors (2 levels, stairs as `>` runs with `~` holes above) via schoolLayout in school.js; junk and boxes have a floor `l`; monsters wander between floors; line of sight never crosses floors.
- Loco.setSpawn also respawns, so after riding up into the hub the spawn is reset with `loco.spawn.copy(...)` instead.

## Build 94
- Freeze bug: `stunT` only counted down inside the round block; now it also counts down in every other state, and the salvage host's teleport clears `frozenAt`/`stunT`.
- Lift: parked at awayY until someone comes within 3 m of the cage; leaves empty once nobody is in it and the player is over 4 m away (or on another floor) for 1 s. A landing gate (with a collider) closes whenever the cage isn't there. Rides only move the player if they were inside when it set off.
- Junkyard: ROOMS 15 -> 24, scenery merged per 20 m chunk (so out-of-view parts are culled; about 255k triangles in total, a fraction of that drawn), style `lightMul` 0.4, fog 3-24 m.
- Wall-base shadow strips are built in buildMap for every map (one mesh, gradient texture). ACES tone mapping at exposure 1.25, and anisotropy 4 on repeating textures.

## Build 95: the Mines
- Salvage (school + Junkyard, `src/salvage.js`/`src/school.js`) is no longer built or reachable; the user asked for mining instead. The files stay (their layout tests still run, and `buildLift`/`Lift`/`blobShadow`/`rng` are shared with `src/mine.js`).
- `src/mine.js`: the Starter Mine is a buildMap grid (3 m cells, 6 m walls, style `mine`) so floors, walls and collisions match what you see. Rock lumps along the walls stick out 0.3 m at most. Rock, timber and rails are merged per 20 m chunk (about 200k triangles in total; about 100k and 165 draw calls in view).
- Only 6-7 real point lights (camp, the shaft, the 4 biggest chambers); every other lamp is a bulb with a glow sprite.
- Pickaxe: the controller's aim direction; the tip is 0.62 m along it. A hit needs the tip moving faster than 2.2 m/s (less with FASTER MINING) within 0.5 m of a vein.
- Mine upgrades and mined counts are saved in `hush.mine` (kept apart from `hush.salvage`); XP still goes into `progress` (levels, perks, monster unlocks). MAX_LEVEL is now 100 (3500 XP a level after 30).
- Multiplayer: gameState `mine` makes remote players show; `{t:'mn', i}` breaks vein i for everyone in the mine (only the player who broke it gets the ore).
- Not done yet: Crystal Caverns / Lava Mines / The Deep, the leaderboard (needs an online database for worldwide scores), trading, secret rooms, other players' pickaxes.

## Build 96
- Mine style lightMul 0.55 -> 0.12, fog 3-22 m near black; the chamber point lights are gone, replaced by up to 4 blue point lights at crystal veins (12 m apart, off while the vein is broken). Every vein has a pulsing glow sprite in its ore's colour; ore materials are emissive.

## Build 97
- `isUnlocked` = escapes >= need AND level >= lvl (was OR). The Scrapper's need went from Infinity (level only) to 250. `addEscape` reports a monster only if you already have its level; `unlockedByLevel` only if you already have its escapes. Monsters unlocked before stay locked again until both are met.

## Build 98
- The grid mine (29x21 cells of 3 m) is replaced by `caveField()`: a 196x142 field of 1 m cells (9,215 m2 open vs ~1,800), noisy chambers joined by an MST of meandering tunnels plus 5 loops, two cellular-automaton passes, unreachable cells removed. The camp (21x21) and the dug tunnel are fixed rectangles; everything else is natural.
- The rock mesh is marching squares over a signed distance field: walls are extruded strips (5 rows), the ceiling rises with distance from the wall (up to ~14 m in chambers). Vertices are bumped by 3D noise that depends only on position, so walls and ceiling meet. Merged per 24 m chunk.
- Colliders match the mesh: tall boxes on every solid cell next to open floor (row-merged), ceiling boxes 0.3 m under the ceiling. `colliders(pos)` returns only boxes from the 3x3 8 m buckets round the player (the old list had ~100 boxes; the cave has thousands).
- The minecart follows the rail polyline (Catmull-Rom through the MST route to the farthest chamber), up to 7 m/s, moving the player with `shiftPlayer` while they stay inside it. The Crawler pathfinds by BFS on the 1 m grid (repaths every 0.5 s while hunting) and can't enter the camp or the doorway. Being caught drops half your stored ore, then 4 s of stun and 3 s of grace.
- Veins more than 30 m away (45 m for crystals) are hidden: 317 -> 140 draw calls in the worst view.

## Build 99
- MIMIC is a vote mode (`mode.id === 'mimic'`, one monster, multiplayer only). The Mimic sends `mo: <player id>` in its pose when copying a player, or the existing `dz` prop index; receivers draw a survivor with the copied player's colour, name tag, level, arms and accessories (copying *you* uses your own look). Prop decoys are placed in Mimic rounds too.
- Grab and the Y ability are off while disguised. Survivors' hands within 0.45 m of a disguised Mimic's body (or REVEAL_RANGE of its prop) send `unmask`: it turns back, 2.5 s stun, 8 s cooldown. Turning back on purpose sends `mimback`, a growl for players within 14 m.

## Build 100
- NO VACANCY (src/novacancy.js) is the 4th Escape-the-Monsters mode (`nvac`). The original idea was "a game like Doors"; it keeps the genre (numbered rooms, hiding from a rushing monster) with its own name, inn, monsters and look.
- `planRun(seed)`: 101 rooms in a straight line towards -z, each room's entry door lined up with the last exit door. The Howl is planned per room (from room 7, 5-14 rooms apart, doubles after room 60). `furnish(room)`: wardrobes, beds, desks, shelves, kept clear of both doors; a hiding spot is placed first so every room has one; a locked door's key is in the same room. Unit-tested over 400 seeds (39,600 rooms).
- Only rooms cur-1..cur+3 exist (built and disposed as you go): about 50 colliders, ~240 draw calls at worst. Hiding freezes the rig (inside the wardrobe, or eye height 0.22 m under the bed) and removes that piece's collider so your hands aren't pushed out.
- Multiplayer: everyone sends their seed on entering; while still in the lobby, the smallest id's seed wins. Remote players are only shown in the same inn (pose `rid` = seed). Monsters are local to each player.

## Build 101
- New layout characters in map.js: `w` inside window, `W` outer window (wall below 0.9 m and above 2.3 m, glass between, full-height collider so it looks as solid as it is), `o` sofa corner, `a` arcade, `l` pillar, `p` plant, `=` 1 m low wall, `k` skylight (top floor). All solid ones are in ai.js BLOCKED. Outer windows add a fog-free painted night backdrop 9 m outside the walls (per style).
- src/maps/creative.js `addCreative(def, counts)` places them, seeded by the map name: windows only in 1-thick straight walls, outer windows where there's floor inside, solid pieces only on plain floor, never in corridors or near the gate, and each solid piece is undone if a flood fill loses any cell other than itself. Tests: tests/creative.test.mjs.

## Build 102
- src/hangout.js: `cutWall` builds a straight wall with real holes (glass, frame, deep sill, a collider in each hole) and `addView` puts the painted night scene from map.js `paintView` outside. Used for the lobby's east wall and the hub's back wall (sill 4.4 m, top 7.6 m).
- map.js `placeProps(root, colliders, O, items)` reuses the round-map feature builder (sofa corner, arcade, pillar, plant) for hand-built places, and `mergeByMaterial` merges the pieces (the hub went 387 -> 411 draw calls instead of 449).
- The hospital uses `addCreative` like the round maps. Outer-window backdrops get plain night sky above the painting for tall buildings.

## Build 103
- backrooms1.js: 17 rows added below the old map (33 x 50 now); the old south wall has doorways at columns 3, 11, 24, 30 and the gate is in the new bottom wall. The Atrium box is unchanged (top-right). tests/ai.test.mjs size limit is now 60 x 85 m.
- map.js: `d` bed (headboard to the wall, solid 0.55 m) and `m` mannequin (solid 0.5 x 1.9 m, random facing seeded by cell, 25% headless). Both are in ai.js BLOCKED.

## Build 104
- hubfun.js: bowling lane, pins, bowling balls and gong removed.
- src/chainsaw.js `makeChainsaw()` (bar along +y, like makeKnife) and audio.js `attachChainsaw(obj)` (positional, `set(level)`). main.js: `updateMySaw` / `sawCut` (in updateGrab next to knifeSlash; rev = right trigger, or a 1 m/s swing), `updateRemoteSaw` (revs when their right fist is closed), `giveAISaw` for AI monsters (caught by it = 'half'). `sawRound()` = a round without the knife map, Infection or MIMIC.
- Punches: `updatePunch` (hand speed > 2.6 m/s, 25 damage, 0.4 s cooldown per hand, not with the saw hand or while holding something). AI targets get `hp`, `stun`, `ko` (the model tips over); players get a net `punch` message -> `takePunch` (knockback, red flash; at 0: frozen 4 s, `ko` in the pose so others see you fall over). A slow hand touch on the AI monster still kills you; a punch doesn't.

## Build 105
- main.js `showDamage(holder, model, hp, top)`: up to 3 wound meshes parented to the model root (one per 25 damage) and a canvas-sprite health bar (depthTest off) at `top`; `dropDamage` cleans up. Players send `hb` (health) in the pose.
- Survivors at 0 health: `net.send({ t: 'killed', v: me, how: 'beaten' })` and `killSurvivor('beaten')` (whole body falls, no jump scare; watchers drop the model whole). The AI survivor dies the same way. Monsters (player or AI) are knocked down instead. Health regen removed.

## Build 106
- creatures.js `makePaleMonster`: new look, same interface (root, slots, head, update, reach). `bloodMats()` makes three blotchy 64 px textures (NearestFilter, flatShading): skin, stained (forearms), red (hands, claws, ears). The torso is one swept tube along the spine (rings of 10) instead of stacked ellipsoids. The head is at (0, 0.74, 0.36); main.js PALE_HEAD matches.

## Build 107
- creatures.js bloodMats: skin base #6c716c, stained #646964, mottling 80-120 (was #b4b9b4 / #aab0aa / 150-190).

## Build 108
- creatures.js: `paintSkin` (256 px soft-painted skin), Phong materials for wet flesh. `addWound(parent, B, pos, normal, along, len, wid, rnd, drip, {soak, ribs})` builds a wound from a few meshes; the (b, a, n) basis must be right-handed or the quaternion comes out wrong. The torso has its own 512 px texture painted with a halo under each wound; torso wounds are merged into the static body mesh.

## Build 109
- creatures.js makeSurvivor: BODY_R 0.15 x 0.3 x 0.13 (was 0.21 x 0.28 x 0.175), BODY_C y 0.75, SH_X 0.175, arms 0.062/0.048, belly patch 0.1 x 0.13, outfit slot sw 0.18. The waist tear still splits at y 0.71.

## Build 110
- creatures.js `roundLimb` (a lathe along +y, same span() as limb) for survivor arms; a shoulder sphere per arm (userData.ball), hidden with the arm when it is ripped off and recoloured with it. Face: eyes 0.056 x 0.06, pupil 0.039, face plate 0.145 x 0.155; the lips became an open mouth plus tongue (still named mouth / lowerLip).

## Build 111
- creatures.js makeSurvivor: head.scale 0.8 (set once after building the head; nothing else sets head.scale). Outfit slot sizes are in head space, so hats scale with it.

## Build 112
- lobby.js: HALF 14 (was 8). `LOBBY_GROW` = HALF - 8 is added to wall-pinned positions in lobby.js and lobbyfun.js (hoop, balls, peek monster behind the couch). MONSTER_ROOM.at follows HALF. Ceiling height unchanged (4.5 m) so the punching bag still hangs from it.

## Build 113
- lobby.js: HEIGHT 9 (exported LOBBY_HEIGHT; lobbyfun adds a chain from the bag pivot up to it). Vote posters `makePoster(BP_W, BP_H)` at sqrt(5) x the escape-lobby size (posters 5x the area; 5x each side would be 30 m for five and too tall to poke), drawn on a 2x canvas. The escape lobby still uses makePoster() at the old size.

## Build 114
- lobby.js: middle wall at z = 3 (DIVIDER_Z), doorway x -8.5..-3.5 up to 6 m, window LOBBY_GLASS x 4.5..7.5, y 0.9..3. Stacked boxes and a plant moved off the wall line. Lanterns are merged meshes + additive glow sprites (no real lights, for the Quest).
- lobbyfun.js: the pane, its collider (spliced out of the shared lobby colliders while broken, so locomotion and balls pass), 48 triangle shards that fall, rest on the floor and slerp back home over the last 1.4 s. Breaks when the head is within 0.75 m moving at it faster than 2 m/s, or a hand hits it faster than 3.5 m/s. Waits to reform while a head is in the frame. Net: {t:lf, k:glass, d}.

## Build 115
- lobby.js: 4 warm PointLights (two per room, at lantern height, decay 1, 20 m) instead of one per lantern, plus an additive light-pool plane on the wall behind each lantern (merged). They sit in the lobby group, so they switch off with it.

## Build 116
- lobby.js: HOLE_POLY (20 jagged points round HOLE_C 6.5, -7). The floor is a ShapeGeometry with the hole cut out; its collision is slabs round the hole's box plus 0.3 m cell runs inside it that reach HOLE_DEPTH down, so they are the shaft walls too. buildHoleShaft: vertex-coloured rock rings (black by 5 m), black disc at the bottom, merged lip and boards.
- lobby.fellInHole(head): true below 18 m in the hole. main.js respawns at the lobby spawn for now. To send it somewhere, change that line.

## Build 117
- The hole code moved out of lobby.js into floorhole.js `buildFloorHole(group, colliders, O, floor, hole, depth)` -> { poly, inHole, fellIn }. hub.js uses it in place of the hall floor slab, centred at (3.9, 0.4), clear of the pillar at x 8. main.js: in the hub, hub.hole.fellIn(head) respawns at the hub spawn (change that line to send it somewhere).

## Build 118
- creatures.js makeBogHag: rewritten (same id, name and interface). furTex (fur strands + dried blood), a fur shell (alphaMap + alphaTest) for fuzzy edges, boneTex (pitted bone). Lathe torso tapering to a point, ribs and breastbone over raw flesh, skull face, open jaw group, furry limbs with shells, addWound on shoulders and arms, makeClawHand with bony nails. The old frog-legged model and webbedHand were removed.

## Build 119
- makeBogHag: second fur shell (alphaTest 0.72), hump + 46 fur tufts, torso 0.7 tall, head at (0, 1.17, 0.36), arms 0.092/0.075, hands 2.8x with knuckles. Sockets are four overlapping dark blobs each. boneTex has cracks. addWound takes opts.bone to always show bone.

## Build 120
- creatures.js makeWatcher rewritten: lathe torso with fringe, black see-through belly hole with rims, small top head, TubeGeometry neck to a big head offset to the side (HEAD (0.46,1.56,0.32)), fat 3-finger hands, merged smashed guitar on the right hand, smash() swing animation.
- main.js: webTarget takes range/cone; doSmash + net smash message; flatFx squashes the target root (bot / remotes) and drops my rig view (myFlatK). monsters.js watcher has smash: true.

## Build 121
- creatures.js makeHollow rewritten (same id, name, scream()): devilSkinTex (bruises, whip scars, stitches), leaning lathe torso ending in rag wraps, tail stub, spine ridges placed along the torso back, collar + chain, head with one broken horn and a swollen eye, jaw with gaps, muscular arms with shackles. Legs removed.

## Build 122
- New src/trident.js (makeTrident, TRI_LEN, TRI_PRONGS). makeHollow puts one in its right hand (model.trident = true).
- main.js: myTrident replaces the chainsaw for the hollow skin; tridentStab (hand speed > 1.3, prong segment near chest/head/hips) calls killSurvivor("impale"). impale is handled like beaten for bodies, with impaleFx (blood both ways, body flung up). Remote hollow monsters and the AI devil get no chainsaw; the AI kills with "impale". tridentStab and myTrident are on window.__hush for tests.

## Build 123
- New src/lifelike.js: lifelike(root) upgrades each Lambert/Phong material once (WeakSet): pore bump map if none, onBeforeCompile adds grazing darkening, a red-tinted rim (scaled by the colour's lightness) and a view-facing wet sheen. Skips alphaTest/alphaMap/transparent materials. makeMonsterModel applies it; main.js (scare model, AI pale monster) and lobbyfun.js (peek) now go through makeMonsterModel.

## Build 124
- New src/maps/theater.js (23x23, cell 2 m, walls 5 m, seat rows are 0.8 m ledges, style "theater"). map.js: theater style (velvetWall, theaterCarpet, dim panels), decorateTheater (screens with filmFrame canvases and flicker tick, curtains, instanced seats/backs/armrests on ledge cells, aisle lights, EXIT signs, lobby posters, popcorn machine), FEATURE_COLORS.theater. lobby.js theater poster icon; poster key now includes the option id.
- vote.js: MAP_CHOICES = 3; reset() shuffles the map options into mapPhase; setMapChoices(ids) for guests; vstate carries o (the host's map ids).

## Build 125
- mine.js: FW x FH 196x142 -> 340x246 (3.24x the open floor), camp/door/tunnel rows moved to MID=123; 63 chambers, 15 loop tunnels, 690 veins. caveField(seed, wet) builds THE FLOODED CAVES at WATER_ORIGIN (z 4400, a separate place), same size, no camp/rails, entry chamber at WATER_ENTRY, wet ore types (pearl/aqua/gold with ORES.wet). F carries ox/oz/fw so regionAt and the Eel work for either cave. F.pool: the water hole, picked from chambers with r >= 9, sd >= 4.5 at the centre, about 110 m walk from the camp, 6 m clear of the rails.
- buildMine(scene, lighting, wet): camp/refinery/shop/pack/elevator/minecart moved into buildCamp(). Wet: tinted rock, kelp/coral (merged), the light hole, light shafts (alpha-gradient planes), rope, sign, sunken crates, a HemisphereLight+AmbientLight in the wet root only. cullables: cave chunk meshes are hidden past fog far + 6 m.
- Vein orientation fix: Matrix4.lookAt(face, face - out) so local +z points out of the rock (it pointed into it since build 95).
- Mine(world, host, wet): inWater, W (current cave), colliders(head), updatePool (grate shown below WATER_LEVEL, dive after 0.2 s inside), swapCave (held ore comes along, loose ore and fx dropped), dive/surface, updateWater (surface when the head is within 2.2 m of the hole and in its top 2.5 m; floating particles that wrap round the head; bubbles), eelCaught (loseHalf, back to the camp). Net mn carries w:1 for the wet cave.
- eel.js: makeEel (22 segments; body/fins/spots are 3 InstancedMeshes synced each frame; head and jaw merged by material: about 12 draw calls) and Eel (BFS on the grid like the Crawler, plus a wanted height; stays 9 m from the hole light; wander 1.5, search 2.3, hunt 3.0 m/s, lunge x1.35 under 3 m; sees fast swimming within 16 m, hears hits within 22 m, feels within 6 m, catches within 1.05 m).
- main.js: waterWorld; host.setWater (fog 1-16 m, colour 0x0c3c4a, re-applied after world.tick because the mine style resets it). SWIM: gravity 0.35, airDrag 1.25, push 1.8 * |v| * v per hand not in contact (drag grows with the square of hand speed), cap 4.6 m/s. Simulated at 72 fps: relaxed strokes about 2.4 m/s, so hard swimming can outrun the hunting eel.
- Underwater cost measured: 52 draw calls / 26k triangles (293 / 136k before the eel instancing and the distance culling).

## Build 126
- hall.js (new): HALL { x0 -30, x1 30, z0 -14, z1 34, h 12 }, GROW { x 14, z 20 }, moveX/moveZ (old-hall coords near a side or front wall move with it). hub.js reads its sizes from it (HW = HALL.x1, HD = -HALL.z0, HZ1 = HALL.z1, HH = HALL.h); the back wall stays at z -14 so the tunnel, game modes room, floor 2 and their portals are unchanged.
- The rooms built for the old hall are built in moved frames instead of rewriting their coordinates (main.js hubFrame): WING (+14 x) for playground.js and cannon.js, FRONT (+20 z) for devroom.js, LEFT (-14 x) for hazards.js. Their own constants (WH, LAVA, PRESS, ROOM...) and the tests that use them stay in the old frame. MONSTER_ROOM and SHOP_ROOM are set from HALL. hubfun FURNACE x, vents' hall grates, party HALL, zipline top/sign, update board and daily board z, devpowers AREAS/DOOR, the press gore clamp and the wing-light/head culling (x > HALL.x1 - 5) follow HALL too.
- Columns now 4 x 5 (x -20, -8, 8, 20; z -8, 0, 8, 19, 28): the old six are kept where they were so nothing that was placed round them moved. Floor texture keeps the old tile size.
- Cost: about 465 draw calls looking down the hall vs 413 before (same view distance); still merged by material.
- Tests: build58 party top 8.6 -> 11.6; playground chase target and areas moved with the warehouse.

## Build 127
- gadgets.js (new): planGadgets(def, levels) is pure (tests/gadgets.test.mjs) and seeded by the map name; GADGETS per map name (pads, vent pairs, strips, look). Only on '.' cells of the ground floor, 3+ cells from the gate, not next to spawns or stairs, not overlapping. Pads prefer roomy cells next to 'h'/'b'/blocks; vents pick corner/dead-end cells with a path distance >= 12 cells and straight distance >= 6; strips are 4-6 cell straight runs. No colliders (flat), so AI and reachability are unchanged.
- Pad rise = clamp(ceiling - 1.5, 1.2, 4.0) m (ceiling = floor height, or higher under '~' holes); vy = sqrt(2 g rise). Trigger: head over the pad, head within bodyLength + 0.45 of the floor, not already rising; releases hand grips. Strips move the rig and gripping hand anchors at 2.2 (belt) / 3.0 (wet) m/s. Vents: survivors only, 0.6 s on a grate, then teleport by the grate offset; you must step off the arrival grate before it works again (2.5 s cooldown too). Monsters get "TOO BIG FOR THE VENT" (every 5 s at most).
- maps/designs.js (new): addDesigns(def) runs at the end of addCreative. Blocks '1'..'4' (added to ai.js BLOCKED) with a flood-fill check after each design (undone if anything is cut off). stepHeight = min(0.6, (FH - 1.3) / 4). Drawn by gadgets.js, merged into 3 meshes per map, with colliders exactly the drawn boxes.
- Vent grates merged (slats + frame) to keep draw calls down.
- Mimic: mp round, role monster: spawns at a survivor spawn, mimicOf = own id (remotes already render a copy of the player it names; the self copy resolves to the remote itself), playerLook 'survivor' (so its size, pose 'k' and head offset match a real survivor). B/Y before release: "YOU CAN TRANSFORM IN Ns". Transform MIMIC_TF = 1.4 s: frozen, rig scale eased survivor -> monster size with a shudder, random haptics, 'mimtf' sent; remotes shake/swell the model root (from its own base scale) inside a red glow sphere; at the end mimicTurnBack(true) ('mimback': remotes splash blood + screech), playerLook 'monster', a 0.6 s smear. Unmasking mid-transform cancels it (stun as before). Player-copy disguises use the survivor look, prop disguises the monster look.

## Build 128
- Ramps are drawn as a wedge, but collide as 16 thin steps under the slope (within 4 cm of the surface). The body's sphere push-out makes small steps feel like a smooth slope, and box colliders stay the only collision shape.
- Lifts are whole pillars that grow and shrink (never a floating platform), so there is no gap to get stuck under. Their height comes from the wall clock (Date.now), so every headset agrees without sending anything over the network.
- Standing on a lift carries you and your gripping hands up and down by the same amount each frame.
- Forts keep their middle and door open, and the reachability check undoes any design that would cut part of the map off.
- The hospital doesn't put designs under the holes of the floor above: Extreme Survival needs those holes to sit over open floor.

## Build 129
- Maps can now have floors BELOW the main floor: `def.base` is the main floor's index. map.js builds the map as usual inside a group lowered by base floors, then lowers the colliders and spots too, so the main floor is still at y 0 and nothing else in the game had to change. The AI grid gets `yb` (the height of level 0) and uses the main floor wherever no level is given.
- creative.js, designs.js and gadgets.js work on the main floor (`floors[base]`).
- `def.rampStairs` draws stairs as smooth ramps (a bent box, with collision in 10 thin slices per cell).
- Ramp rooms are only placed where the maze above loses nothing: a flood fill from a spawn must still reach every cell it reached before.

## Build 130
- The sunken atrium: level 1 is all open air except the ramp and its landing, and level 2 is a 1-cell walkway round the edge. The lower ramp stops one cell short of the wall, because the AI only walks onto a ramp from its ends.
- On maps with floors below the main one, a wall stacked through several floors is drawn as one tall block (the backrooms wall texture is vertical streaks, so stretching it doesn't show).
- No floor slab inside a wall that stands on a wall: its faces sat exactly on the wall's faces and showed through as dark bands (on every multi-floor map).
- Creative props never go next to the end of a ramp or stairs (a plant blocked the top of the atrium ramp).

## Build 131
- Atrium wings are built onto the outside of a map, not dug into it: no map had open floor big enough. `def.pad` keeps the map's own cells at their old place in the world (map.js and the AI grid both use it). The themed decorations (circus tent, theater, labyrinth, playplace) only get the map's own cells, because some of them work out the centre from the grid size.
- Wings go on the side with the most room for doorways, never the gate's side. The pit is 1 floor deep if the floors are taller than 3.6 m, else 2.
- Ledges are generated automatically: any floor cell under open air, next to a wall or pillar that stands through every floor up to the main one, gets ledges every 1.5 m up to 1.4 m under whatever is above.
- Gadgets and designs stay off cells next to an atrium's drop.
- The pit beasts run on the wall clock (fightAt(t)), like the lifts, so everyone sees the same fight without any network messages. Each one has a moving box collider.

## Build 132
- The Backrooms layout is generated by a small script (scratch genback.py) and pasted in as text, so it stays hand-editable. Pillars are single '#' cells on a 4-cell grid; '=' is the 1 m half wall with a rail.
- The ramp slots' side walls on the main floor are '=' rails (still solid and blocked for the AI); down below they stay full walls.
- Ledges: one wall cell in four, at least 1.5 m up, every 2.4 m, 30 cm thick.
- Under the top half of an atrium ramp and its landing, the pit floor cells are '#', so the ramp is solid to the ground and the AI walks round it.
- 'Q' = solid ramp support (blocked for the AI): a full-height collider drawn with the ramp's material, instead of a wall with the wall texture.

## Build 133
- The atrium pillars are removed in both sunkenAtrium and withAtriumWing.
- openUp(def, {passes, rails}) runs on the main floor before the wing or pit is added. It only ever turns '#' into '.' or '=', so it can't cut anything off. It never touches the outer wall, cells within 2 of a gate, or cells next to stairs or holes on any floor.
- withAtriumWing and withRingPit call addRampRooms (3 asked for in wings, 2 in the Circus); a slot is kept only if a flood fill shows nothing is cut off.
- Gadget vents: corner cells first, then wall-side cells; the minimum walking distance between the two ends falls back from 12 to 9 to 7 cells.

## Build 134
- The chase state machine (stalk / chase / search) lives in main.js chaseTarget(). Spotting uses the existing grid line-of-sight canSee(). m.spdMul scales round.monsterSpeed.
- The chase music is synthesized in audio.js setChase(level). It's created on demand and stopped 5 s after the level falls to 0. clearAI() resets it.
- Adrenaline uses loco.cfg.moveBoost (survivors only; reset to 1 when the chase ends).

## Build 135
- nudge(def, 'build135') runs on the map defs in main.js before they're built. Change the seed string to reshuffle. It's deterministic, so multiplayer stays in sync with no network messages. It moves only 'b' and 's', opens only '=', and flood-fills to make sure a crate move cuts nothing off. Hospital is skipped.
- dailyShop(day) hashes the UTC date, so the stock is the same worldwide. buy() charges priceOf(id) (the deal price when it applies). The shop picks its stock when it's built (at game start).
- Corner shading (buildCornerShade in map.js): one merged mesh of gradient strips with alphaMap (alphaMap reads the GREEN channel). End caps fade out round outside corners. Bump maps reuse each surface's colour texture, so they need no extra memory.

## Build 136
- bakeLight() in map.js samples 4 texels per cell. Each texel sums exp(-(d/sigma)^2) over the lamps it can see (grid line of sight, reach 7 m). Three transparent layers per floor: darkness over the floor plus wall faces (walls sample the floor texel just in front of them), darkness on the ceiling, and an additive warm glow. Tune with BAKE {sigma, dark, ceilDark, glow}. def.noBake turns it off for a map.
- lifelike.js: untextured parts get the blood mask as their map (the shader mixes in blood red); textured parts sample it through a second uniform. Fur: strands drawn over the pore bump texture, plus an edge sheen (faint on textured parts).
- SIZE.monster 1.25 -> 1.5. Maps with their own monsterSize (the Minotaur) are unchanged.

## Build 137
- Look codes: code = colour + 8*(glow + 9*pattern). colorIndex(code) still gives the plain colour, so all old callers keep working. monkeyMaterials caches per full code. The pose message sends 'lk' (glow + 9*pattern) only when it isn't 0; older clients ignore it.
- The chase vignette is a camera-attached plane (radial red gradient), opacity from chaseLevel times a heartbeat. No screen shake, on purpose (comfort).
- Round stats (rs) reset in startRound. Time alive is counted on the game clock (dt), not wall time. The results board is a world-space panel 1.8 m ahead of you, removed on clearAI or the next round.

## Build 138
- jumpScare phases: SCARE_PRE (0.55 s) silence, then the old lunge (SCARE_TIME), then SCARE_AFTER (1.4 s) of blood + flatline. sound.duck() ramps the AudioListener's master gain down for the silence. sound.breath() goes straight to ctx.destination, so the duck doesn't silence it. The scream restores full volume.
- The blood is a camera-attached plane (renderOrder 21, above the red/black sphere) with a canvas texture: gradient drops with darker rims, shine on the main splats, tapered drips with beads. It slides down and stretches, then fades.

## Build 139
- Last survivor: world.setLast(k) blends the hemisphere, ambient, panel and fog colours towards the alarm red, with a slow pulse. k eases in over about 2 s. sound.setLast() is a detuned D drone, a 0.9 s tick-tock and a sparse high note. Only after setLast(0) does it stop, 3 s later.
- Death replay: recordReplay samples every 0.05 s (head, view yaw, hand positions, nearest monster's eyes within 18 m) into a 2.5 s ring buffer, only while you're alive in play. On death it's frozen (needs 10+ frames that had a monster). It plays after the scare at 0.65x into a 640x400 render target. The camera is at the monster's eyes looking at your head, FOV = 2*atan(1/d), clamped to 22..70. Monster models and the replay body are toggled around that render, so neither shows in your own view. The round's endTimer is stretched to 9 s so there's time to watch, and the results board waits for it.

## Build 140
- organs.js: cheeseMats() (yellow, glossy Phong, streaks and bubbles), stringCheese (a lumpy glob with drooping strings and drips), cheeseDangle, cheeseCoil, cheeseBundle, cheeseString (has userData.tip, like hangingSpine, so the head still drips from its end). crossSectionMat('cheese-*') draws a fur ring filled with cheese.
- creatures.js makeSurvivor and makeLooseArm use the cheese versions. gore.spill/burst make stringCheese globs (they stay pickable organs, p.organ). gore.tether uses the cheese material. Blood splashes are unchanged.

## Build 141
- Model arms: roundLimb 0.064/0.05 -> 0.046/0.036, hand 1.8 -> 1.45, shoulder ball 0.068 -> 0.05 (the loose arm and the stumps match). First person: SURV_ARM 0.72 thins the arm cylinders (only as a survivor; monster arms unchanged), SURV_HAND 1.0 (was 1.25). Reach (maxArmLength) isn't touched.

## Build 142
- monkeyMaterials: eye is a dark Phong glass (shininess 220), plus a new grey 'rim' material for the old socket mesh (made a bit bigger). Iris and pupil moved onto the front of the deeper dome, with a very thin ring. Two shine decals. The mouth is a flattened sphere line, and lowerLip is hidden.

## Build 143
- monkeyMaterials fur: no emissive map (emissive black). pulseMonkeyGlow is a no-op. The painted markings have no shadowBlur halo. The survivor aura is hidden (and not ticked). irisMaterial has no emissive. The look-code 'glow' index is now the marking colour; the network format is unchanged.

## Build 144
- plush(): an onBeforeCompile on the survivor fur (MeshStandard) that adds uFuzz * (1 - N.V)^1.8 before opaque_fragment. uFuzz = fur colour lightened. customProgramCacheKey 'plush' shares one program. Fur strands 5200 -> 9000 with wider angles, bumpScale 3.2, roughness 1.
- skinMaterial: paler base, with 1100 speckles painted on the colour map and pitted into the bump map. Roughness 0.85.

## Build 145
- Shell fur: addFur(mesh) adds FUR_LAYERS child meshes sharing the geometry. Each uses a MeshStandard with the fur map, pushed out in view space along transformedNormal * FUR_LEN * layer (plus a little droop), and discarded where a nearest-filtered noise texture (uv*18) is below the layer height. One shared program ('furshell'). When arms swap, the arm shells take the new colour's shell materials. model.furShells is exposed; main.js hides them on remote models more than 7 m away.
- Proportions: BODY_R 0.19 x 0.3 x 0.17, SH_X 0.205, arms roundLimb 0.078/0.062, hands 1.95, head 0.92. First person: SURV_ARM 1.2, SURV_HAND 1.35. Legs are roundLimbs on the lower half (they go with it when torn). Eyes are 0.016 deep instead of 0.034.

## Build 146
- makeSurvivor is now a lemur: lemurMats() (plush white fur, black, glossy nose), lemurIris() amber (ignores the marking colour), the eye 'hole' is a black patch, the face is white, the muzzle is a black snout with a noseTip, the ears are fur-coloured, and the belly patch is white fur with 0.012 m shells. shellMats is now keyed by material+length.
- Tail: 14 nested joints on `lower`, capsules alternating fur/white, radius tapering. Rest rotation x: -2.1 at the root, then +0.19 per joint (curls up). update(): tailT advances by 1.6 + 6*moving, rotation.z = sin(tailT - k*0.45) * (0.05 + 0.2*moving). No fur shells on the tail (it would cost 84 extra draws).

## Build 147
- MONKEY_COLORS replaced with natural fur tones. `crack` is kept as a light tint because name tags and the terminal still use it.
- monkeyMaterials draws pattern strokes in `mark` = fur * 0.5 instead of the glow colour. The G key handler is disabled. The glow index is still packed in look codes for compatibility, but it no longer changes anything you can see on the fur.

## Build 148
- The Haunted School (`src/maps/hauntedschool.js`, map id `hauntedschool`, style `hschool`) is a normal text-layout Be the Monster map built by a generator like the Circus/Theater, so the AI, scrolls, gate, themes and monsters work with no special code. Its own design (the Gilla VR school idea, not a copy). Separate from the build 93 salvage school (`src/school.js`, style `school`).
- Origin (-1800, -1800), away from everything else. No atrium wing / openUp / addCreative, so `ROOMS` cell bounds stay right for the decorations; main.js nudges it like the other maps.
- New layout characters: `,` hallway floor (lockers go on the inner walls beside it; solid 0.4 m deep) and `D` a desk (solid 1 x 0.75 x 0.64 m, blocked in the AI grid; `d` is already the bed). `decorateHauntedSchool` draws desks, chairs, lockers, books, chalkboards, gym floor and hoops, trays, papers, blood, trophy case, wall writing as merged meshes.
- Written as build 82 in another session, which collided with builds 82-146 pushed meanwhile; re-done on top (build 148).
- tests/hauntedschool.test.mjs: every spawn, scroll spot, the monster and the gate reachable; every room walkable; every shelf/bleacher climbable. vote.test counts maps from PHASES instead of a fixed 6.

- main loop: while gameState === 'hub', after world.tick the hemi (0xfff6e8, 2.6) and ambient (0xf0ece4, 0.9) are set to steady values, and the fog/background is 0x4a4842. This overrides the Backrooms world's flicker, which ran in the hub because `world` is still backrooms1 there.
- hub.js: lamp and tunnel-lamp flicker removed, light shafts removed (empty list), roof is a light grey Standard material, and the concrete texture has no radial oil stains (they also showed up as squares where they were clipped).

## Build 150
- hub.js: F2 = 5.2 (was RH + 0.3). Floor 2 is a U-shaped deck (left/right 3.4 m deep, front 1.9 m) inside the modes room, with beams, posts and solid railings. The floor-2 portals keep their positions on the left and right walls, now at y 5.2. portalAt, stairAt, onFloor2 and stairLanding all use F2, so they work unchanged.
- Stairs: 17 steps, x -5.6..-3.9, from z -32.2 up to z -40, then a landing at z -41.2..-40 joining the left balcony (that rail has a gap there). A sloped handrail sits on the open side.
- Lore: loreTex() draws a cork board, paper (lined, torn, missing poster or lab report), a title, wrapped body text and a pin. Six 1.5 x 1.875 m planes hang at y 2.0 on the hall walls, away from doors and signs.

## Build 151
- hub.js: RH 11 -> 19. TRAMP = {x -6..6, z -43..-33} (local); a 3 m solid rim stays round it for the floor portals and the tunnel. The mat is a 24x20-segment plane whose vertices dip (Gaussian) where you land (bounceFx), then settle back.
- Portal defs take `y` (ledge height: LEDGE_Y = 4.5 / 9 / 13.5); fy(def) = def.y. portalAt now checks that your head is between the portal's y - 0.2 and y + 3.2, instead of floor 1 / floor 2. stairAt returns null; onFloor2 = head more than 3 m up (keeps the ESC portal from triggering in the air).
- Ledges: 3.4 m deep, 4.4 m wide, a 0.18 m grab lip (not a wall), and a LEVEL sign. Staggered in z (-38, -33.5, -42.5) so the ledges don't stack over each other.
- main.js bounce: while over the mat, low (head within body + 0.5 m of the floor) and not rising: vy = clamp(lastFallSpeed + 1.7, 6, 17.5). Headless test peaks (rig y): 2.4, 3.6, 5.0, 6.5, 8.2, 10.1, 12.3, 14.6, then about 14.7 steady.

## Build 152
- The btm portal def is now `wall: 'left', z: -38, y: 18, scale: 2.5`. arch() scales the arch group. Its sign is scaled and raised. Its ledge half-width is 1.36 * scale (so it stays clear of the level-4 Gravity Tag sign). portalAt scales the side z tolerance and the height window by p.scale.
- LEDGE_Y gets 18 (purple). RH 19 -> 28. TRAMP_MAX 17.5 -> 20.5 and locomotion maxFallSpeed 20 -> 21 (otherwise a fall-speed cap would stop the bounces building up). Headless peaks: ... 14.8, 17.5, 20.3.

## Build 153
- TRAMP_MIN 6 -> 7 and TRAMP_GAIN 1.7 -> 3.2 (TRAMP_MAX stays 20.5). Headless peaks: 2.4, 6.8, 10.7, 15.6, 20.6.

## Build 154
- hub.js: PIT = {y 29, z -41..-35, h 9}. The left wall of the modes room is built in 4 pieces around the hole. Behind it: a black MeshBasic shaft 7 m deep (x), down to y -60, with a 1.2 m lip, an outside ledge and a ? ? ? sign. RH 28 -> 41. The school hallway block is `if (false)` and its doorway is walled up. hubLiftE = false, so main.js skips the hallway elevator (the guards were already there). backToHubLift now just goHub()s.
- fellInPit: head inside the shaft and below y -8 (locomotion's respawnBelowY is -20, so it fires first) -> goMine(true): mine.enter(fall) teleports you 2.5 m above campSpawn, skips the lift, and sets velocity.y = -14.
- Side portals only trigger from the room side of the wall (x within 1.5 m of it). Otherwise falling down the shaft behind the wall set off BE THE MONSTER.
- TRAMP_MAX 24.5 and maxFallSpeed 25. Peaks: 3.7, 6.8, 10.7, 15.5, 21.3, 27.8, 29.5.

## Build 155
- New src/ocean.js: buildOcean (world at OCEAN_ORIGIN (-4000, 100, -4000), high up so locomotion's respawnBelowY -20 never fires underwater) and Ocean (enter/leave/update/sell). gameState 'ocean'.
- Sea floor is a height function floorY(x,z) (5 m -> ~50 m deep over 140 m); update() keeps the body above it and inside AREA (rock cliffs mark the edge, no invisible wall).
- Swimming reuses swimStroke/SWIM when ocean.under. Fog colour and distance shrink with depth.
- Trash tier by depth: tierAt() bands (<12 m mostly copper ... >36 m mostly gold/diamond). Values 2/5/12/30. Pack size 10, saved in localStorage 'hush-ocean-pack'.
- Coral: 5 merged-geometry shapes as InstancedMeshes (about 1600 instances) in reef patches.
- Exit = grip the rope at the raft -> goHub. Selling = walking within 2.2 m of hub.recycler (edge-triggered).
- On entry the first 2 update frames re-teleport to the drop point: the frame you fall in can still move the rig (it came out ~100 m too high otherwise).

## Build 156
- Mountains: jittered low-poly ConeGeometry with vertex colours (snow above 78 %), a ring outside AREA plus one big mountain over the cave (0, -232) and far peaks. Bases at y -55, below the sea floor.
- Cave: CAVE.curve (CatmullRom from the mouth at z -139 to z -204) as a DoubleSide TubeGeometry, radius 3.6; the cavern is an ellipsoid (centre (0,-82,-216), radii 19/10/19, BackSide sphere) with a flat floor at -89.
- Collision: caveAt() says tunnel/hall/null. Hall: floor + ellipsoid clamp. Tunnel (outside AREA or below the sea floor): clamp to radius R-0.7 from the nearest of 161 curve samples. Otherwise the old floor + AREA clamp. The south cliff has a gap at |x| < 8 for the mouth.
- Cave trash: 22 extra items with it.cave, placed on the hall floor (65 %) or the tunnel bottom. tierAt() has a new band below 60 m: 35 % gold, 65 % diamond.

## Build 157
- Night: ocean lighting block in main.js uses dark fog/background (0x050913 above water, deep navy below, fog far 22 m -> 14 m deep), low blue hemi/ambient. Stars = Points (fog:false) on a 480 m dome, plus a moon disc and halo.
- Trash: emissive 0.06 and glow sprite opacity 0.12 without goggles.
- X-ray: per-item xr + ring sprites (depthTest false, renderOrder 990, fog false), shown within 45 m, scaled by max(1, d/7). setXray() also raises item emissive to 0.7. Green fog (far 40 m) and green light while on.
- Goggles: on the raft; grab to own (saved as 'goggles' in hush-ocean-pack), on by default on entry; A/X (edge) toggles. Hands now pass ax.

## Build 158
- AREA x ±260, z 8 .. -660. floorY scales with ZD = 640 and adds large hills and two trenches (clamped to at most -3). The cave's curve, cavern and mouth group are shifted by DZ = AREA.z0 + 148.
- The reef, rocks and seaweed are InstancedMeshes per 80 m chunk; cull() shows only chunks within 35 m of your head (60 m at the surface). Cliffs are one InstancedMesh.
- OCEAN_SWIM = { sink 0.12, drag 0.5, push 3.4, min 0.2, max 8 } (Flooded Caves keep SWIM). swimStroke takes the params. ocean.swim = head below surface + 0.35.
- Goggles: markers and green fog removed. Nearest untaken item within 25 m -> beep every 0.1 + d/25*1.3 s at 1300 - 28 d Hz, with a hand buzz under 4 m.
- camera.far is set to 2200 in the ocean and restored in goHub (it's 80 elsewhere).

## Build 159
- hauntedschool.js: W 61 x H 47 (was 41 x 33). Old cells keep their coordinates; the old east/south outside walls became inside walls with doors at (40,8), (40,24), (26,32), (7,32), (48,32). The hallways simply extend along the same rows/columns, so the locker code's hall() needs no change.
- New ROOMS kinds: music, art, stage, bath, nurse, office, lounge, computer, janitor. Decor in decorateHauntedSchool uses cellsIn(kind, char) to dress the 'b' crates / 'h' ledges of each room (cover() puts a coloured box over ledges, e.g. tiled stalls). Office shelves get library book spines.
- The wall writing IT WALKS THE HALLS moved to the new east end (x 58).

## Build 160
- OCEAN_SWIM.recover = 0.12: in swimStroke, the part of the hand velocity along the head's horizontal facing direction (hand moving forward = recovery) is scaled to 12 % before the push. drag 0.5 -> 0.7. Flooded Caves (SWIM) unchanged.
- Raft 7 x 7 m (instanced logs), one Box3 collider for the deck plus one for the recycler. ROPE and RECY are raft-local; ocean world exposes ropeWorld / recyclerWorld. Sell on entering 2.3 m of the recycler (edge-triggered) via host.earn.
- Pose handler: r.dead / r.out reset when the remote's state isn't round/survival/forest/hotel (they stuck at true after a death, and show requires !dead).

## Build 161
- Shark (ocean.js): a Group of merged-looking primitives (body, belly, snout, teeth, gills, extruded fins, swinging tail), scale 1.3. AI in Ocean.updateShark: patrol random goals past DEEP_Z = -250; chase when you're under water, past DEEP_Z + 30, deeper than 10 m, not in the cave and within 40 m; gives up outside that or beyond 70 m. Turns with quaternion.rotateTowards (lerping a direction got stuck facing directly away). Speeds 3 / 4.4 / lunge 8 under 7 m. Bite under 2.4 m: lose ceil(half) of the pack, host.bite (red flash, growl), teleport to the drop point, 6 s cooldown.
- OCEAN_SWIM walk mode (swimWalk): per hand, v = -(hand velocity minus its forward component) * 1.6; velocity along v is raised toward |v| (never lowered), drag 0.9, max 9.
- Trampoline room: RH 58, LEDGE_Y [8, 16, 24, 32], PIT.y 44. TRAMP_GAIN 4.5, TRAMP_MAX 31, maxFallSpeed 33. Peaks 5.0 10.3 17.4 26.4 37.1 48.1.

## Build 162
- hub.js: the hall shell is now an octagon, HALL (hall.js) = bounding box x -30..30, z -62..34, h 14, with the corners cut by OCT_CHAMFER 18. The diagonal walls are rotated slabs with stair-step 0.6 m colliders along their inside face. The east wall's inner face sits at x 29.94, so it doesn't flicker against the play warehouse's own wall at x 30.
- Rooms kept by moving them (translation frames): the developer room DEV_FRAME (-34, -54) is a freestanding building with its door facing north; the shop is rotated onto the west wall (rotY -PI/2); the free cannon is in the hallway (CANNON_FRAME); the ball bin is FUN_FRAME. The play warehouse, the cannon hall and the monster room didn't move.
- The hole (floorhole.js) is at (0, 8); fellIn calls goOcean. PIT and fellInPit are gone.
- Hazards, vents and the zipline are no longer built (set to null in main.js).
- camera.far is 190 in the hub, set back to 80 elsewhere (the ocean and the hotel set their own).
- valentine.js: a kit of decoration helpers. Walls are one plain red colour (WALL_RED), as the player asked.
- gauntlet.js: the obstacle course. Bobbing-platform colliders move each frame. Head below -1.3, or a hammer within 0.95 m of your head or hands, sends you to the last checkpoint.

## Build 163
- HALL = x -48..68, z -142..34 (OCT_CHAMFER 26). No doorways except the hallway.
- buildShop / buildMonsterRoom take `open`: their ceiling, side and front walls (meshes and colliders) are removed, and the back wall stays. The shop's reflection room behind the mirror is made solid. The shop's mannequins show from about 20 m away.
- buildPlayground / buildCannon take `opts.open`: no roof or walls, except the playground's south wall (4 m tall, behind the hoop) and the cannon's far wall (the target). Both are painted red.
- Gauntlet: no walls or roof; the goo pit is a trench in the lobby floor, with a white rim and red sides.
- Lobby floor: one ShapeGeometry (the octagon with holes where the areas have their own floors). Its collision is a grid of boxes over the whole bounding box, minus the same holes.
- Wing lights are on when x > 22; the heads are always visible.
- cello.js: Web Audio, with one bowed voice per string (2 detuned saws, vibrato, lowpass, a body peak) through a PositionalAudio on the cello. Bowing level = the hand's sideways speed in the bow zone. The string is picked by height band. A fingered semitone (0-12) comes from the other hand's height on the neck. Plucks are short triangle notes. The cello has no collider, so your hands never push you off it.

## Build 164
- hub.js: floorMat is plain white (0xf2f2f0), wallMat is black (0x151515), and signs are black on white (a vsign wrapper). The decorator now builds into decoG, and mergeByMaterial(decoG, group) merges it at the end (hub meshes 3521 -> 1980). There are no balloons, fairy lights, roses, hearts or pink point lights. Paintings are 10 canvas textures (PAINTINGS) on the straight and diagonal walls (diags[] keeps each diagonal wall's ends and normal).
- Open rooms (monster select, playground, cannon) paint their leftover walls black. The gauntlet has black trench walls, a plain black sign on posts, and none of its 3 point lights.
- Hub lighting is white (hemi 2.4, ambient 0.9), with grey fog 0x8a8a8a.
- portalAt: the fallback (back-wall) portal test now also needs z > pz - 1.5 and |dx| < scale.
