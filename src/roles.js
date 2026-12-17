// HUSH: who is the monster in a multiplayer round (no rendering, unit-tested).
//
// One monster; "Two monsters" mode gives two when there are 3+ players
// (always at least one survivor). Everyone else is a survivor.
// force ('monster' | 'survivor') puts player `me` on that side (the ?role= test option).

export function monsterCount(players, modeId) {
  if (players < 2) return players;
  return modeId === 'two' && players >= 3 ? 2 : 1;
}

export function assignRoles(ids, modeId, { force = null, me = null, random = Math.random } = {}) {
  const order = ids.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const n = monsterCount(order.length, modeId);
  if (me && order.includes(me) && (force === 'monster' || force === 'survivor')) {
    order.splice(order.indexOf(me), 1);
    if (force === 'monster') order.unshift(me); else order.push(me);
  }
  return Object.fromEntries(order.map((id, i) => [id, i < n ? 'monster' : 'survivor']));
}
