// Showdown: a boss duel on the pool table. Balls 1 to 9 in a diamond, any ball in any order, and every
// legal pot hurts the other player. Pure and saved with the match; main.ts settles each shot with
// playShowdownShot() once the balls stop.
//
// The rules, in the order a shot is settled:
// - An armed power is spent, whatever the shot did.
// - A scratch costs the shooter 15 and hands over the cue ball. Balls potted on it stay down and count for nothing.
// - Hitting no ball at all costs the shooter 8 and the turn. A clean miss only passes the turn.
// - Each legal pot does 10 damage times the heat of the visit, doubled on the gold ball; the heart also heals
//   the shooter. A trick shot adds its own bonus, and clearing the rack 20 more and a new rack to break.
// - A boss down to a third of its health makes a last stand, until it is healed above that line: a steadier hand
//   and faster energy. Nothing is saved for it; it follows from the health.
// - The first player without health loses.
import { worldKey } from './experience';
import type { Difficulty } from './difficulty';

export type Special = 'gold' | 'heart' | 'bomb';
export type ShotPower = 'thunder' | 'magnet' | 'shockwave';
export const shotPowers: readonly ShotPower[] = ['thunder', 'magnet', 'shockwave'];
export type SpecialBall = { ball: number; kind: Special };

export type BossSpec = {
  health: number;
  difficulty: Difficulty;
  /** Multiplies the power of the boss's shots. */
  pace: number;
  /** Extra aim wobble in radians, uniform either way. */
  wobble: number;
  /** Multiplies thinking time. */
  tempo: number;
  /** The power this boss always arms. */
  signature: ShotPower;
  /** The last stand: what is left of the wobble, and how much faster the energy comes. */
  grit: { wobble: number; energy: number };
};
// Tuned by playing whole duels on the real physics against a stand-in for an average player, who should
// win about 62, 47, 34, 24 and 16 of a hundred. Bosses carry far more health than the player because they
// miss far more: that is what makes a duel last. A soft pace keeps the first two from fluking a long visit,
// and from the third up a boss also plays safe when no good pot is on (opponent.ts).
export const bossSpecs: readonly BossSpec[] = [
  { health: 385, difficulty: 'Beginner', pace: 0.88, wobble: 0.026, tempo: 1.15, signature: 'shockwave', grit: { wobble: 0.9, energy: 1.1 } },
  { health: 405, difficulty: 'Easy', pace: 0.89, wobble: 0.025, tempo: 1, signature: 'thunder', grit: { wobble: 0.8, energy: 1.2 } },
  { health: 410, difficulty: 'Medium', pace: 0.88, wobble: 0.054, tempo: 0.95, signature: 'magnet', grit: { wobble: 0.75, energy: 1.3 } },
  { health: 440, difficulty: 'Hard', pace: 0.95, wobble: 0.03, tempo: 1, signature: 'shockwave', grit: { wobble: 0.7, energy: 1.4 } },
  { health: 480, difficulty: 'Expert', pace: 1, wobble: 0.026, tempo: 0.85, signature: 'thunder', grit: { wobble: 0.65, energy: 1.5 } },
];

export const showdownBalls = 9;
export const playerHealth = 100;
export const fullEnergy = 100;
export const potDamage = 10;
export const heartHeal = 15;
export const clearDamage = 20;
export const scratchDamage = 15;
export const missAllDamage = 8;
/** What each trick shot adds. A big break has no bonus: three balls down already hit hard enough. */
export const trickDamage: Readonly<Record<string, number>> = { long: 5, combo: 6, double: 6, bank: 8, kick: 8, triple: 12 };
/** The burst when the cue ball hits the bomb, for blast() in physics.ts, centred on the bomb. */
export const bombBlast = { strength: 1.5, reach: 0.45 };
const energyGain = { pot: 20, trick: 10, hurt: 15, miss: 5 };
const heavyBlow = 20;

export type ShowdownState = {
  boss: number;
  /** Seat 0 is the player, seat 1 the boss. */
  health: [number, number];
  full: [number, number];
  energy: [number, number];
  /** Balls potted so far in this visit. */
  heat: number;
  /** The most balls the player has potted in one visit. */
  bestVisit: number;
  /** The rack being played, from 1. */
  rack: number;
  /** The three marked balls of this rack. They stay listed after they are potted. */
  specials: SpecialBall[];
  /** Chosen for the coming shot by the player at the table. */
  armed?: ShotPower;
};

export type ShowdownShot = { seat: 0 | 1; potted: number[]; firstContact?: number; scratch: boolean; highlight?: string; cleared: boolean };

export type ShowdownEvent =
  /** `heat` is the ball's place in the visit, from 1: pass it to heatMultiplier(). */
  | { kind: 'hit'; ball: number; damage: number; heat: number; special?: Special }
  | { kind: 'trick'; name: string; damage: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'cleared'; damage: number }
  | { kind: 'scratch' | 'miss-all'; damage: number };

/** One gold, one heart and one bomb on three different balls. */
export function dealSpecials(random: () => number = Math.random): SpecialBall[] {
  const balls = Array.from({ length: showdownBalls }, (_, index) => index + 1);
  return (['gold', 'heart', 'bomb'] as const).map(kind => {
    const pick = Math.min(balls.length - 1, Math.floor(random() * balls.length));
    return { ball: balls.splice(pick, 1)[0], kind };
  });
}

export function createShowdown(boss: number, random: () => number = Math.random): ShowdownState {
  const index = bossSpecs[boss] ? boss : 0;
  const { health } = bossSpecs[index];
  return {
    boss: index, health: [playerHealth, health], full: [playerHealth, health], energy: [0, 0],
    heat: 0, bestVisit: 0, rack: 1, specials: dealSpecials(random),
  };
}

export const specialOn = (state: ShowdownState, ball: number): Special | undefined =>
  state.specials.find(entry => entry.ball === ball)?.kind;

/** How much a ball is worth to the player at the table, for the computer's choice of shot. A plain ball is 1. */
export function ballPrize(state: ShowdownState, seat: 0 | 1, ball: number) {
  const kind = specialOn(state, ball);
  if (kind === 'gold') return 1.4;
  return kind === 'heart' && state.health[seat] < state.full[seat] ? 1.3 : 1;
}

/** What the ball in this place of the visit, from 1, takes off the rival. */
const ballDamage = (state: ShowdownState, ball: number, place: number) =>
  potDamage * heatMultiplier(place) * (specialOn(state, ball) === 'gold' ? 2 : 1);

/** Whether these balls, potted together by the player in this seat, would take the rival's last health. */
export const knocksOut = (state: ShowdownState, seat: 0 | 1, potted: number[]) =>
  potted.reduce((sum, ball, place) => sum + ballDamage(state, ball, state.heat + place + 1), 0) >= state.health[seat === 0 ? 1 : 0];

/** Whether the boss is down to its last third and digs in. */
export const lastStand = (state: ShowdownState) => state.health[1] > 0 && 3 * state.health[1] <= state.full[1];

/** The boss's hand right now: how hard it hits and how far off its aim it may be. */
export function bossHand(state: ShowdownState) {
  const { pace, wobble, grit } = bossSpecs[state.boss];
  return { pace, wobble: wobble * (lastStand(state) ? grit.wobble : 1) };
}

export const canArm = (state: ShowdownState, seat: 0 | 1) =>
  state.energy[seat] >= fullEnergy && state.health[0] > 0 && state.health[1] > 0;

/**
 * Arms a power for the coming shot. Choosing the armed power again, or none, puts it away.
 * Returns false when the player may not arm one. The energy is spent when the shot is settled.
 */
export function armPower(state: ShowdownState, seat: 0 | 1, power: ShotPower | undefined): boolean {
  if (!canArm(state, seat) || power !== undefined && !shotPowers.includes(power)) return false;
  if (power === undefined || state.armed === power) delete state.armed;
  else state.armed = power;
  return true;
}

/** What the pot with this place in the visit, from 1, multiplies its damage by. */
export const heatMultiplier = (potNumber: number) => Math.max(1, Math.min(3, 1 + (potNumber - 1) / 2));

/** What an armed power does to the shot. `blast` is the strength of a burst centred on the first ball hit. */
export function powerEffect(power?: ShotPower): { speed: number; limit?: number; table?: { heavy?: number; magnet?: number }; blast?: number } {
  switch (power) {
    case 'thunder': return { speed: 1.35, limit: 9, table: { heavy: 2.5 } };
    case 'magnet': return { speed: 1, table: { magnet: 2.4 } };
    case 'shockwave': return { speed: 1, blast: 1.9 };
    default: return { speed: 1 };
  }
}

/**
 * What the boss goes by when it picks a shot, for planShot(): what each ball is worth, how far off its aim may be, its
 * armed power and what would end the duel. It is not told its own pace, so a soft hand leaves some balls short: the
 * wins above were measured with that, and a third boss that allowed for it would beat the player several more times in a hundred.
 */
export const bossRules = (state: ShowdownState) => ({
  anyBall: true,
  prize: (ball: number) => ballPrize(state, 1, ball),
  effect: powerEffect(state.armed),
  unsteady: bossHand(state).wobble,
  wins: (potted: number[]) => knocksOut(state, 1, potted),
});

/** Settles one shot. Changes `state` in place and returns what happened, in order, for the popups and callouts. */
export function playShowdownShot(state: ShowdownState, shot: ShowdownShot, random: () => number = Math.random) {
  const { seat, scratch } = shot;
  const other = seat === 0 ? 1 : 0;
  const events: ShowdownEvent[] = [];
  let dealt = 0, taken = 0;
  if (state.health[0] <= 0 || state.health[1] <= 0) {
    delete state.armed;
    const winner: 0 | 1 = state.health[1] <= 0 && state.health[0] > 0 ? 0 : 1;
    return { events, dealt, taken, nextSeat: seat, ballInHand: false, newRack: false, winner };
  }
  if (state.armed && canArm(state, seat)) state.energy[seat] -= fullEnergy;
  delete state.armed;
  // The last stand is the one the shot was played in, whatever the shot changes.
  const haste = lastStand(state) ? bossSpecs[state.boss].grit.energy : 1;
  const charge = (player: 0 | 1, amount: number) => {
    state.energy[player] = Math.min(fullEnergy, state.energy[player] + (player ? Math.round(amount * haste) : amount));
  };

  const potted = scratch ? [] : shot.potted.filter((ball, place) => ball >= 1 && ball <= showdownBalls && shot.potted.indexOf(ball) === place);
  for (const ball of potted) {
    const special = specialOn(state, ball);
    state.heat++;
    const damage = ballDamage(state, ball, state.heat);
    dealt += damage;
    charge(seat, energyGain.pot);
    events.push({ kind: 'hit', ball, damage, heat: state.heat, ...(special ? { special } : {}) });
    if (special === 'heart') {
      const amount = Math.min(heartHeal, state.full[seat] - state.health[seat]);
      state.health[seat] += amount;
      if (amount > 0) events.push({ kind: 'heal', amount });
    }
  }
  if (seat === 0) state.bestVisit = Math.max(state.bestVisit, state.heat);
  const trick = potted.length && shot.highlight ? trickDamage[shot.highlight] : undefined;
  if (trick && shot.highlight) {
    dealt += trick;
    charge(seat, energyGain.trick);
    events.push({ kind: 'trick', name: shot.highlight, damage: trick });
  }
  if (shot.cleared && potted.length) {
    dealt += clearDamage;
    events.push({ kind: 'cleared', damage: clearDamage });
  }
  if (scratch || shot.firstContact === undefined && !potted.length) {
    taken = scratch ? scratchDamage : missAllDamage;
    events.push({ kind: scratch ? 'scratch' : 'miss-all', damage: taken });
  } else if (!potted.length) charge(seat, energyGain.miss);

  state.health[other] = Math.max(0, state.health[other] - dealt);
  state.health[seat] = Math.max(0, state.health[seat] - taken);
  if (dealt >= heavyBlow) charge(other, energyGain.hurt);

  // The shooter only wins while still standing, so the two can never go down together.
  const winner: 0 | 1 | undefined = state.health[seat] <= 0 ? other : state.health[other] <= 0 ? seat : undefined;
  const nextSeat: 0 | 1 = potted.length ? seat : other;
  if (nextSeat !== seat) state.heat = 0;
  // The last balls can also go down on a scratch: that rack is over too, without the bonus.
  const newRack = shot.cleared && winner === undefined;
  if (newRack) {
    state.rack++;
    state.specials = dealSpecials(random);
  }
  return { events, dealt, taken, nextSeat, ballInHand: scratch && winner === undefined, newRack, winner };
}

const closeWin = 50;
const greatVisit = 4;
/** Stars for a duel the player has won: one for the win, one for 50 health left, one more for a visit of four pots as well. */
export function showdownStars(state: ShowdownState) {
  if (state.health[0] < closeWin) return 1;
  return state.bestVisit >= greatVisit ? 3 : 2;
}

export const showdownCoins = (boss: number, firstWin: boolean) => firstWin ? 60 + 30 * boss : 20;

const whole = (value: unknown, max: number, min = 0) => Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= max;
const pair = (value: unknown, check: (entry: unknown, seat: number) => boolean) => Array.isArray(value) && value.length === 2 && value.every(check);

/** Saved copies are checked as strictly as the rest of a saved game. */
export function validShowdown(value: unknown): value is ShowdownState {
  if (!value || typeof value !== 'object') return false;
  const state = value as ShowdownState;
  // The boss's full health is only bounded, so a duel saved before a change of balance can still be finished.
  if (!whole(state.boss, bossSpecs.length - 1) || !pair(state.full, (full, seat) => seat ? whole(full, 500, 1) : full === playerHealth)) return false;
  return pair(state.health, (health, seat) => whole(health, state.full[seat])) && (state.health[0] > 0 || state.health[1] > 0)
    && pair(state.energy, energy => whole(energy, fullEnergy))
    && whole(state.heat, 10_000) && whole(state.bestVisit, 10_000) && whole(state.rack, 10_000, 1)
    && Array.isArray(state.specials) && state.specials.length === 3
    && state.specials.every(entry => entry && typeof entry === 'object' && whole(entry.ball, showdownBalls, 1) && typeof entry.kind === 'string')
    && new Set(state.specials.map(entry => entry.ball)).size === 3
    && state.specials.map(entry => entry.kind).sort().join() === 'bomb,gold,heart'
    && (state.armed === undefined || shotPowers.includes(state.armed) && state.energy.includes(fullEnergy));
}

/** Best stars against each boss of this world. */
export type ShowdownLadder = { stars: number[] };
const ladderKey = () => worldKey('cue-master-showdown-career-v1');

export function readLadder(): ShowdownLadder {
  let saved: unknown;
  try { saved = (JSON.parse(localStorage.getItem(ladderKey()) ?? 'null') as ShowdownLadder | null)?.stars; } catch {}
  return { stars: bossSpecs.map((_, boss) => Array.isArray(saved) && whole(saved[boss], 3) ? saved[boss] : 0) };
}

export const bossOpen = (ladder: ShowdownLadder, boss: number) =>
  Boolean(bossSpecs[boss]) && (boss === 0 || ladder.stars[boss - 1] > 0);

/** Keeps the best stars for a boss the player has beaten. No stars, for a loss, changes nothing. */
export function recordShowdown(boss: number, stars: number): { ladder: ShowdownLadder; firstWin: boolean } {
  const ladder = readLadder();
  if (!bossSpecs[boss] || !whole(stars, 3, 1)) return { ladder, firstWin: false };
  const firstWin = ladder.stars[boss] === 0;
  if (stars > ladder.stars[boss]) {
    ladder.stars[boss] = stars;
    try { localStorage.setItem(ladderKey(), JSON.stringify(ladder)); } catch {}
  }
  return { ladder, firstWin };
}
