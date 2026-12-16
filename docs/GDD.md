# HUSH — Game Design Document

> A multiplayer VR horror game for Meta Quest 3S with arm-based (gorilla-style)
> locomotion, a monster hunting survivors through a Backrooms-style maze,
> multiple game modes, and its own identity.

**Players:** up to **20** per room.

**Controls (current):** move with arms only · index trigger = grab · both thumbsticks pressed 2 s = recalibrate hand height · A/X = respawn

**Long-term goal:** test on Quest 3S, finish, publish on the Meta Horizon Store.

## Platform & workflow
- **Tech:** WebXR + three.js (JavaScript), runs in the Meta Quest 3S browser.
- **Hosting:** GitHub Pages from this repo (`main` branch, root folder).
- **Workflow:** Claude writes and pushes code → developer opens the game link in the headset browser and refreshes → reports how it feels.
- **Multiplayer (M3):** first step done: **2 players, peer to peer** (PeerJS/WebRTC; the free public PeerJS server only introduces the headsets). Host gets a 4-letter room code, friend joins. A real server for up to 20 players is still TBD.
- **Store:** package as a web app (PWA) for the Meta Horizon Store when ready.
- **Performance budget:** keep scenes simple (low-poly, baked/cheap lighting) to hold 72–90 fps on Quest 3S.

---

## Scope tiers

| Tier | Meaning |
|------|---------|
| **CORE** | Minimum playable game: one round of "Be the Monster" works end-to-end in multiplayer. Nothing else gets built until this is fun. |
| **ADD-ON (v1)** | Makes it a complete, store-worthy game. |
| **LATER** | Ambitious extras, built after launch or once core is solid. |

---

## 1. Movement

| Feature | Tier |
|---|---|
| Movement only by pushing with arms/hands; no joystick | CORE |
| Hands attached to body, resting near floor level | CORE |
| **Long arms**: virtual hands reach 1.35× further from the shoulder, so hands touch the floor before the body | CORE ✅ |
| Survivors look like **shadow monkeys**: black low-poly legless body that floats on long arms, glowing purple cracks, pale grey skull-like mask with slanted eye holes and glowing white eyes, pale ear discs and chest patch, purple embers rising around them (no crown) | CORE ✅ |
| Gravity; pushing off the ground launches you upward | CORE |
| Solid collision: hands/body can't pass through floors or walls | CORE |
| Arms can be ripped off (with controller vibration) | ADD-ON |
| With one arm missing, player moves using only the remaining arm | ADD-ON |
| Players can reattach their own arm, or **another player's** arm | ADD-ON |
| Ripped arms stay in world and can be picked up | ADD-ON |
| Arms regenerate after 30 s | ADD-ON |

## 2. Be the Monster: round rules

| Feature | Tier |
|---|---|
| Lobby spawn → monster chosen → teleport to random spawn points | CORE |
| Survivors collect **scrolls = ceil(survivors × 1.5)** (monster not counted; e.g. 5 survivors → 8 scrolls) within **2:30** | CORE |
| Pick up a scroll by grabbing it with either **index trigger**; it vanishes after being held **3 s**, then counter updates (e.g. "4 / 8") | CORE |
| Scrolls spawn at **random spots each round** from a larger fixed set of hiding places, including some **hard-to-reach high spots** | CORE |
| All required scrolls collected → red alarm → escape at monster's spawn | CORE |
| Escape uses **whatever time is left** on the 2:30 clock; survivors not out when it hits 0 lose | CORE |
| During the alarm/escape the monster moves **10% faster** | CORE |
| Monster **grabs a survivor with one hand** (trigger or grip) and can carry them anywhere | CORE ✅ (vs AI survivor) |
| While holding, the **other hand** grabs the head and **pulls it off**, or grabs the hips and **rips them in half** | CORE ✅ (vs AI survivor) |
| Torn parts stay in your hands until you let go, then drop; dark stylized gore | CORE ✅ |
| Monster can dismember grabbed survivors: pull off arms, pull off head, rip in half (gore level TBD) | CORE (grab + kill) / ADD-ON (full dismemberment visuals) |
| Killed survivors are **out for the round** (spectator; possibly a ghost, TBD) | CORE |
| **Monster wins** by killing all survivors; **survivors win** by escaping | CORE |
| Timer runs out before all scrolls are collected → **monster wins** | CORE |
| Round ends → everyone back to lobby | CORE |
| Escaped players go to trophy room | ADD-ON |

## 3. Monster

| Feature | Tier |
|---|---|
| Monster uses same arm movement (tuned speed) | CORE |
| **Pale, emaciated humanoid — top half only**: skinny ribcage with ribs showing, **arched back with the spine poking out**, shoulder blades, mottled veiny skin, long skull with sunken pinpoint eyes, **mouth hanging far down** with teeth, very long sinewy clawed arms; drags itself on its arms | CORE ✅ (procedural model; final art later) |
| Warning banner when monster spawns | CORE |
| Scary monster introduction sequence | ADD-ON |
| Level-up system unlocking abilities | ADD-ON |
| L1: reveal players for 5 s, 60 s cooldown | ADD-ON |
| L2: temporary speed boost | ADD-ON |
| L3: freeze players 1 s with ice visual, 120 s cooldown | ADD-ON |

## 4. Game structure

HUSH has several **top-level game modes**. **Be the Monster** is the main one; everything below (its lobby, votes, sub-modes and themes) belongs to Be the Monster only.

| Top-level mode | Status |
|---|---|
| **Be the Monster** | CORE (in progress) |
| Shapeshifter | LATER (needs definition) |
| Others TBD | — |
| **Main hub** (an **abandoned factory**): players spawn here first and walk through doors/portals into each mode's lobby | CORE ✅ (Be the Monster door built; other doors added with their modes) |

## 5. Be the Monster

### 5a. Lobby & voting
The Be the Monster lobby is where every round starts and ends, and where **dead players go** while the round finishes.

| Feature | Tier |
|---|---|
| Lobby room with **old wallpaper** walls | CORE ✅ |
| One wall holds 3 poster slots; players **poke a poster** to vote | CORE ✅ |
| Vote cycle (10 s each): **Map** → **Monster setup** → **Theme**, then the round starts | CORE ✅ |
| Map options: Backrooms (only map for now) | CORE ✅ |
| Ties / no votes: random among the top choices | CORE ✅ |
| Dead players return to the lobby; everyone returns when the round ends | CORE |
| Spinning monster-selection wheel with names & chances | ADD-ON |
| Higher monster chance each round you aren't picked | ADD-ON |
| CREATOR label above creator's name | ADD-ON |

### 5a-2. Solo play (only one player in the lobby)
| Feature | Tier |
|---|---|
| 50/50 roll: you are the monster or a survivor | CORE ✅ |
| You're a survivor → **AI monster** (black spider) hunts you; **touching it kills you instantly** | CORE ✅ |
| You're the monster → **AI survivor** that moves, collects scrolls (Locate), flees, and tries to escape | CORE ✅ |
| Two Monsters vote in solo → two AI monsters | CORE ✅ |

Solo details: monster is released 5 s after the round starts (survivor head start); AI monster speed 2.2 m/s (+10% in escape); AI survivor can't climb, so its scrolls spawn on the floor.

### 5b. Monster setups (voted)
| Option | Tier |
|---|---|
| One Monster | CORE |
| Two Monsters | ADD-ON (needs multiplayer) |
| Infection (killed players switch to the monster side) | ADD-ON (needs multiplayer) |

### 5c. Themes (voted)
| Theme | Rules | Tier |
|---|---|---|
| **Locate** | Collect ceil(survivors × 1.5) scrolls, alarm, escape at monster spawn within 2:30 | CORE ✅ |
| **Survival** | No scrolls; survivors just stay alive until the 2:30 timer ends | CORE ✅ |

## 6. Other gameplay

| Feature | Tier |
|---|---|
| Hammer: random spawn, one hit, frees grabbed player, freezes monster 3 s | ADD-ON |
| Hammer only visible with clear line of sight | ADD-ON |

## 7. Atmosphere & maps

| Feature | Tier |
|---|---|
| One hand-designed Backrooms map, fixed layout, **medium** size (~2 min to cross, 5–8 players) (grey-box first, then art pass) | CORE |
| Flickering lights | CORE (cheap, big payoff) |
| Lights occasionally turn off | ADD-ON |
| Whispering / ambient audio | ADD-ON |
| Additional hand-designed maps, chosen by lobby vote | ADD-ON |
| Larger, more realistic maps | LATER |
| Cosmetics / customization | LATER |

---

## Milestones

- **M0** Repo + tooling ✅ (from scratch; platform: WebXR)
- **M1** ✅ Movement prototype in the Quest 3S browser (single player): arm locomotion, gravity, collision feel good
- **M2** 🚧 Grey-box Backrooms maze + scrolls + escape (single player)
- **M3** Multiplayer: lobby, join, monster selection, catching, full round loop  ← **CORE complete**
  - ✅ Step 1: 2 players (host + friend): see each other, shared voting, 1 monster vs 1 survivor, scrolls/escape synced, monster grabs, carries and tears the friend
  - ✅ Lobby computer (back wall): poke the keyboard to HOST, type a code and JOIN, or LEAVE, all inside VR
- **M4** Add-ons: arm ripping, abilities, hammer, voting, wheel, extra modes
- **M5** Polish, art, audio, performance on Quest 3S, store submission

## Open questions
Tracked in chat; answers move into the tables above and `DECISIONS.md`.
