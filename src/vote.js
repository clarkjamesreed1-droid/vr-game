// HUSH: lobby vote cycle (no rendering, unit-tested).
// Map (10 s) -> Game mode (10 s) -> Theme (10 s) -> start the round.
// Each 10 s timer only starts when somebody pokes a poster in that vote.

export const PHASE_SECONDS = 10;
export const START_DELAY = 3; // show the result before teleporting
export const MAP_CHOICES = 3;  // build 124: each map vote shows 3 maps picked at random

export const PHASES = [
  {
    key: 'map', title: 'VOTE: MAP',
    options: [
      { id: 'backrooms1', label: 'BACKROOMS', icon: 'hall' },
      { id: 'workshop', label: "SANTA'S WORKSHOP", icon: 'workshop' },
      { id: 'labyrinth', label: 'THE LABYRINTH', icon: 'labyrinth' },
      { id: 'circus', label: 'THE CIRCUS', icon: 'circus' },
      { id: 'playplace', label: 'THE PLAYPLACE', icon: 'playplace' },
      { id: 'theater', label: 'THE THEATER', icon: 'theater' },   // build 124
      { id: 'hauntedschool', label: 'HAUNTED SCHOOL', icon: 'school' },   // build 148
    ],
  },
  {
    key: 'mode', title: 'VOTE: GAME MODE',
    options: [
      { id: 'infection', label: 'INFECTION', icon: 'infection' },
      { id: 'one', label: 'ONE MONSTER', icon: 'one' },
      { id: 'two', label: 'TWO MONSTERS', icon: 'two' },
      { id: 'mimic', label: 'MIMIC', icon: 'mimic' },   // build 99: the monster can look like anyone (needs 2+ players)
    ],
  },
  {
    key: 'theme', title: 'VOTE: THEME',
    options: [
      { id: 'survival', label: 'SURVIVAL', icon: 'survival' },
      { id: 'locate', label: 'LOCATE', icon: 'scroll' },
      // Build 81: both play like SURVIVAL (last 2:30), with a twist.
      { id: 'sees', label: 'IT SEES YOU', icon: 'eye' },       // the monster only sees survivors who move
      { id: 'dark', label: 'DARK', icon: 'moon' },             // build 86: rounds are lit by default; DARK is the old blackout-and-fog round
    ],
  },
];

export class VoteCycle {
  constructor(random = Math.random) {
    this.random = random;
    this.reset();
  }

  reset() {
    this.phaseIndex = 0;
    this.timeLeft = PHASE_SECONDS;
    this.armed = false;     // the timer runs once someone has voted
    this.votes = new Map(); // playerId -> option index (current phase)
    this.result = {};
    this.done = false;
    this.startIn = 0;
    // Build 124: a fresh random 3 of the maps for this vote.
    const all = [...PHASES[0].options];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    this.mapPhase = { ...PHASES[0], options: all.slice(0, MAP_CHOICES) };
  }

  // The map choices by id (a guest's lobby shows the host's three).
  setMapChoices(ids) {
    const opts = ids.map((id) => PHASES[0].options.find((o) => o.id === id)).filter(Boolean);
    if (opts.length) this.mapPhase = { ...PHASES[0], options: opts };
  }

  get phase() { return this.phaseIndex === 0 ? this.mapPhase : PHASES[this.phaseIndex]; }

  vote(playerId, optionIndex) {
    if (this.done || optionIndex < 0 || optionIndex >= this.phase.options.length) return false;
    this.votes.set(playerId, optionIndex);
    this.armed = true;
    return true;
  }

  counts() {
    const c = this.phase.options.map(() => 0);
    for (const i of this.votes.values()) c[i]++;
    return c;
  }

  // Most votes wins; ties (and no votes) are decided at random.
  winner() {
    const c = this.counts();
    const max = Math.max(...c);
    const top = c.map((n, i) => (n === max ? i : -1)).filter((i) => i >= 0);
    return this.phase.options[top[Math.floor(this.random() * top.length)]];
  }

  update(dt) {
    const ev = [];
    if (this.done) {
      this.startIn -= dt;
      if (this.startIn <= 0 && !this.started) { this.started = true; ev.push({ type: 'start', result: this.result }); }
      return ev;
    }
    if (!this.armed) return ev; // waiting for the first poke
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      const w = this.winner();
      this.result[this.phase.key] = w;
      ev.push({ type: 'decided', key: this.phase.key, option: w });
      this.votes.clear();
      if (this.phaseIndex < PHASES.length - 1) {
        this.phaseIndex++;
        this.timeLeft = PHASE_SECONDS;
        this.armed = false;
        ev.push({ type: 'phase', phase: this.phase });
      } else {
        this.done = true;
        this.started = false;
        this.startIn = START_DELAY;
        ev.push({ type: 'result', result: this.result });
      }
    }
    return ev;
  }
}
