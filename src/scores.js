// HUSH: best scores for the play warehouse games (build 55), and the ONLINE
// high-score board.
//
// Your own best is always kept on the headset (localStorage). The online
// board uses a free Firebase (Google) Firestore database: once FIREBASE below
// has the project's apiKey and projectId, every new personal best is sent
// there and the board in the warehouse shows the top 5 of everyone.
// Until then the board just shows your own bests.
//
// One collection per game (hush_race, hush_hoops, hush_range, hush_cannon, hush_lab), so sorting by
// score needs no extra index. The database rules (see docs/DECISIONS.md)
// only allow adding a score with a short name and a sane number; nobody can
// change or delete scores.
export const FIREBASE = { apiKey: '', projectId: '' };

export const GAMES = {
  race: { label: 'OBSTACLE RACE', low: true, fmt: (s) => `${s.toFixed(1)} s` },
  hoops: { label: 'HEAD HOOPS', low: false, fmt: (s) => `${s} in a row` },
  range: { label: 'TARGET RANGE', low: false, fmt: (s) => `${s} pts` },
  cannon: { label: 'MONKEY CANNON', low: false, fmt: (s) => `${s} pts` },
  lab: { label: 'ESCAPE THE LAB', low: true, fmt: (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` },
  elev: { label: 'HAUNTED ELEVATOR', low: false, fmt: (s) => `floor ${s}` },
};

export const better = (game, a, b) => (b == null ? true : GAMES[game].low ? a < b : a > b);

export function localBest(game, storage = globalThis.localStorage) {
  const v = parseFloat(storage?.getItem(`hush.best.${game}`) ?? '');
  return Number.isFinite(v) ? v : null;
}

// Save a score if it beats your best. Returns true for a new best.
export function saveBest(game, score, storage = globalThis.localStorage) {
  if (!better(game, score, localBest(game, storage))) return false;
  storage?.setItem(`hush.best.${game}`, String(score));
  return true;
}

export const boardOnline = () => !!(FIREBASE.apiKey && FIREBASE.projectId);
const base = () => `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
export const cleanName = (n) => String(n || 'PLAYER').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 10) || 'PLAYER';

// Send a score (only call it for a new personal best).
export async function submitScore(game, name, score) {
  if (!boardOnline() || !GAMES[game]) return false;
  const body = { fields: { name: { stringValue: cleanName(name) }, score: { doubleValue: +score }, at: { integerValue: String(Date.now()) } } };
  const r = await fetch(`${base()}/hush_${game}?key=${FIREBASE.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.ok;
}

// The top n scores of a game: [{ name, score }].
export async function topScores(game, n = 5) {
  if (!boardOnline() || !GAMES[game]) return [];
  const q = { structuredQuery: { from: [{ collectionId: `hush_${game}` }], orderBy: [{ field: { fieldPath: 'score' }, direction: GAMES[game].low ? 'ASCENDING' : 'DESCENDING' }], limit: n } };
  const r = await fetch(`${base()}:runQuery?key=${FIREBASE.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
  if (!r.ok) return [];
  return parseTop(await r.json());
}

export function parseTop(rows) {
  return (rows || []).filter((x) => x.document).map((x) => {
    const f = x.document.fields || {};
    return { name: cleanName(f.name?.stringValue), score: +(f.score?.doubleValue ?? f.score?.integerValue ?? 0) };
  });
}
