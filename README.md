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
- `src/round.js`: Be the Monster round rules (timer, scrolls, alarm, win/lose)
- `src/scrolls.js`, `src/hud.js`, `src/audio.js`: scroll pickup, wrist display/announcements, synthesized sound
- `lib/three/`: three.js r187 (vendored, MIT)
- `tests/`: run `node tests/locomotion.test.mjs` and `node tests/round.test.mjs`
- `docs/GDD.md`: design document · `docs/DECISIONS.md`: decision log
- `scripts/autocommit.sh`: auto commit + push

## Status
M2: single-player Backrooms round (scrolls, 2:30 timer, alarm, escape) ready for headset testing. Add `?players=N` to the link to simulate a room of N players.
