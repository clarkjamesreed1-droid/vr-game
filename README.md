# HUSH: VR Horror (Meta Quest 3S)

Multiplayer VR horror with arm-based locomotion: survivors collect scrolls and escape a monster in a Backrooms-style maze.

▶ **Play:** open https://clarkjamesreed1-droid.github.io/vr-game/ in the Meta Quest browser and tap **ENTER VR**.

## Layout
- `index.html`: page that loads the game
- `src/main.js`: scene, VR setup, controllers, game loop
- `src/locomotion.js`: arm-based movement physics (no rendering; unit-tested)
- `src/world.js`: test room, lights, signs
- `lib/three/`: three.js r187 (vendored, MIT)
- `tests/`: run `node tests/locomotion.test.mjs`
- `docs/GDD.md`: design document · `docs/DECISIONS.md`: decision log
- `scripts/autocommit.sh`: auto commit + push

## Status
M1: movement prototype, testing on headset.
