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