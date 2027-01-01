// HUSH: the size of the hub's main hall, shared by everything built in it.
// Build 126: the hall is way bigger. The side walls moved out 14 m each and the
// front wall 20 m (the back wall, with the tunnel to the game modes, stayed),
// so it's 60 m x 48 m instead of 32 m x 28 m, and 12 m tall instead of 9 m.
// Everything that was against a side or front wall (the rooms through its
// doors, the furnace, the press, the catwalk, the computer...) moved with it.
// Hub-local metres (origin = HUB_ORIGIN).
export const GROW = { x: 14, z: 20 };
export const HALL = { x0: -48, x1: 68, z0: -142, z1: 34, h: 14 };   // build 163: bigger, so everything fits inside   // build 162: the new octagon lobby's bounding box
// Where something built for the old hall goes now (things near the side and front walls move out with them).
export const moveX = (x) => (x > 12 ? x + GROW.x : x < -10.5 ? x - GROW.x : x);
export const moveZ = (z) => (z > 12.5 ? z + GROW.z : z);
