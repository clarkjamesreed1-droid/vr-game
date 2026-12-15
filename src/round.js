// HUSH: "Be the Monster" round rules (no rendering, unit-tested).
//
// Locate theme:   countdown -> collect (find scrolls) -> escape (alarm) -> won / lost
// Survival theme: countdown -> survive (no scrolls) -> won (time up) / lost
// - Scrolls needed = ceil(survivors x 1.5). The monster doesn't count.
// - One shared 2:30 clock covers collecting AND escaping.
// - Clock hits 0 before every survivor is out: the monster wins.

export const ROUND_SECONDS = 150;
export const COUNTDOWN_SECONDS = 5;
export const MONSTER_ESCAPE_SPEED_BONUS = 1.1; // +10% during the alarm

export function scrollsNeeded(survivors) {
  return Math.ceil(Math.max(1, survivors) * 1.5);
}

// Pick `count` spots at random; guarantee at least one high spot when there
// are enough scrolls, so climbing matters every round.
export function pickScrollSpots(spots, count, random = Math.random) {
  const pool = spots.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, Math.min(count, pool.length));
  if (count >= 4 && !chosen.some((s) => s.high)) {
    const high = pool.find((s) => s.high);
    if (high) chosen[chosen.length - 1] = high;
  }
  return chosen;
}

export class Round {
  constructor(survivors, theme = 'locate') {
    this.reset(survivors, theme);
  }

  reset(survivors = this.survivors, theme = this.theme) {
    this.survivors = survivors;
    this.theme = theme;
    this.needed = theme === 'locate' ? scrollsNeeded(survivors) : 0;
    this.found = 0;
    this.state = 'countdown';
    this.countdown = COUNTDOWN_SECONDS;
    this.timeLeft = ROUND_SECONDS;
    this.endTimer = 0;
  }

  // Returns a list of events that happened this step.
  update(dt) {
    const ev = [];
    if (this.state === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      if (Math.ceil(this.countdown) < before && this.countdown > 0) ev.push({ type: 'tick', n: Math.ceil(this.countdown) });
      if (this.countdown <= 0) { this.state = this.theme === 'locate' ? 'collect' : 'survive'; ev.push({ type: 'start' }); }
    } else if (this.state === 'survive') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft === 0) { this.state = 'won'; this.endTimer = 6; ev.push({ type: 'survived' }); }
    } else if (this.state === 'collect' || this.state === 'escape') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft === 0) { this.state = 'lost'; this.endTimer = 6; ev.push({ type: 'lost' }); }
    } else {
      if (this.endTimer > 0) {
        this.endTimer -= dt;
        if (this.endTimer <= 0) ev.push({ type: 'over' }); // back to the lobby
      }
    }
    return ev;
  }

  collectScroll() {
    if (this.state !== 'collect') return [];
    this.found++;
    const ev = [{ type: 'scroll', found: this.found, needed: this.needed }];
    if (this.found >= this.needed) { this.state = 'escape'; ev.push({ type: 'alarm' }); }
    return ev;
  }

  // The monster caught the (last) survivor.
  killed() {
    if (!['collect', 'escape', 'survive'].includes(this.state)) return [];
    this.state = 'lost';
    this.endTimer = 4;
    return [{ type: 'killed' }];
  }

  escaped() {
    if (this.state !== 'escape') return [];
    this.state = 'won';
    this.endTimer = 6;
    return [{ type: 'won' }];
  }

  get monsterSpeed() {
    return this.state === 'escape' ? MONSTER_ESCAPE_SPEED_BONUS : 1;
  }
}

export function formatTime(s) {
  const t = Math.ceil(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
