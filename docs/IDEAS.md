# HUSH idea board

Ideas the creator wants to keep for later. Not scheduled yet. When one gets
built, move it into GDD.md / DECISIONS.md.

## Pinned

### Endless Backrooms (wrap-around edges)
Walk off one edge of the Backrooms and come back in on the opposite side, so the
maze feels endless. Open questions: how players find the escape gate, the AI
monster must know the wrap shortcuts, and it may confuse friends in multiplayer.

### Skins and features picked in the lobby
Choose your look at the lobby (beyond today's 8 colours): skins and features
(e.g. eyes, masks, hats, patterns, glow colour).

### Extreme Survival mode
**Built (builds 19, 24, 41):** blast door, subway, item room, all 8 hospital floors, rocks/crowbars, monster health, levels 1-5 (Pale One, Crawler, Gut, Many-Eyed, Swallower), all 4 items, 5-player crews, local high-score board. **Maybe next:** a shared online high-score board (needs a server), more floor-specific props.

- **Started from its own giant blast door** in the hub's game-modes room (built in build 18; closed, "COMING SOON" until the mode exists).
- Very hard to last any time at all. **Your score = how long you survive.**
- You bring **one item from the lobby** to help you survive.
- Monsters get **harder / faster the longer you last** (and maybe more of them).
- Setting: a **post-apocalyptic abandoned hospital, 8 floors tall** (long
  hallways, patient rooms, flipped beds and wheelchairs, operating rooms,
  rubble and collapsed floors, broken stairwells, flickering lights).
- **Items spawn around the map** that help you, but you have to go find them,
  so just hiding isn't a winning strategy.
- **Monster levels:** you can kill monsters. Every time you kill one, it
  respawns and a **stronger one that looks different** spawns too, so the
  number of monsters keeps growing (1, 2, 3, ...). Decided: the killed one
  comes back as well (answer A).
  - **Level 1:** the same pale monster as Be the Monster.
  - **Level 2** (from the creator's reference picture): a gaunt crouching
    creature that walks on all fours. Long, stringy black hair hanging over its
    face; big glossy black eyes; a wide mouth full of needle teeth, dripping
    blood. Grey-green rotting skin with the ribs showing and a ridge of bony
    spikes running down its spine. Very long, thin arms ending in huge clawed
    hands with green webbing between the fingers; bent, frog-like back legs
    with webbed feet.
  - **Level 3 - The Gut:** a bloated, pale, fleshy sac on stilt-thin legs; a
    vertical eye splits open in the middle, a sideways mouth across the whole
    body, a tongue that drags on the floor. Waddles, then sprints.
  - **Level 4 - The Many-Eyed** (renamed from "The Watcher": Be the Monster already has a Watcher): a lumpy grey-purple ball covered in small
    blinking eyes; one huge eye opens when it spots you; split-jaw mouth;
    long hooked arms dragging on the floor.
  - **Level 5 - The Swallower:** round, wet, red-black, no eyes; hunts by
    sound (noise maker works great on it); gaping toothed mouth; a long tongue
    that whips out and grabs you.
  - (Order doesn't matter to the creator. Levels 3-5 are original designs
    inspired by a reference picture of a famous character, which we must not
    copy.) Past level 5: repeat the types, faster and tougher.
- **Killing monsters:** throw things at them. **Rocks** lie around the map
  (common), plus **a few crowbars** (rare, hit harder). Pick up with the
  trigger, throw with a real arm swing (speed of your hand = power).
- **Lobby items (pick ONE to bring):**
  - **Med kit:** survive one hit (used once).
  - **Noise maker:** throw it; every monster goes after the sound for a few seconds.
  - **Strong arm:** your throws hit twice as hard.
  - **Low-tier shotgun:** each shot takes **25 health** off a monster.
    **Unlimited shells, but you must pump it** between shots (pump with
    your other hand), so there's a slow reload.
- Monsters have **health**. Draft numbers (to tune): level 1 = 100 HP;
  rock = 10 damage, crowbar = 30, shotgun = 25 per shot; higher levels have
  more health.
- **Players:** solo **or** with friends, **up to 5 players** (shared score;
  when one dies the others keep going). Needs the multiplayer code upgraded
  from 2 players to 5 (host + up to 4 guests); Be the Monster benefits too.
- **Getting in (flow):**
  1. Walk through the blast door -> teleported to an **abandoned subway
     station** (spawn point). **Two old subway trains**, one on each side.
     Both go to the same game (two so players can spread out).
  2. Step into a train -> **10 seconds to change your mind** (step back out).
  3. Then everyone on board is teleported to the **item room**: well-lit,
     **one giant poster** on a wall showing the items. Players have
     **30 seconds** to choose (each player picks their own item).
  4. Then into the hospital.
