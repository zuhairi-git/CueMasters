// Pocket Rush (brief 3.7): a solo score attack on the pool table. Fifteen balls, three lives and six
// pockets that pay ×1, ×1, ×2, ×2, ×3 and ×5, turning one pocket clockwise after every pot. Pure and
// saved with the match; main.ts settles each shot with scoreShot() once the balls stop.
//
// The rules, in the order a shot is settled:
// - Each object ball potted legally, in the order it dropped, adds one to the run and scores
//   10 × its pocket's multiplier × the run; then the multipliers turn one pocket clockwise.
// - A shot that pots no object ball, or any scratch, costs a life and resets the run. Balls potted on a
//   scratch stay down but score nothing (and do not turn the pockets). There are no other fouls.
// - An empty table pays 250 × the lives left (nothing when the last ball went down on a scratch), deals
//   fresh multipliers and racks again; the run carries on.
// - The game ends when the last life goes.

export const rushLives = 3;
export const rushBalls = 15;
/** The multipliers dealt to the six pockets, shuffled for every rack. */
export const rushMultipliers: readonly number[] = [1, 1, 2, 2, 3, 5];
/**
 * The pockets in clockwise order on the overhead table (the head string at the bottom): up the left rail
 * from the bottom-left corner, across the top and down the right rail. Indices are those of physics.ts
 * `pockets`: 0–2 the left (−x) rail from the head (−z) end to the foot, 3–5 the right rail the same way.
 */
export const clockwise: readonly number[] = [0, 1, 2, 5, 4, 3];
export const potValue = 10;
export const rackBonusPerLife = 250;

export interface RushState {
  score: number;
  lives: number;
  /** The rack being played, from 1. */
  rack: number;
  /** Object balls potted in a row without a miss; carries over from one rack to the next. */
  run: number;
  /** Object balls still on the table in this rack. */
  left: number;
  /** The multiplier at each pocket, indexed like physics.ts `pockets`. */
  multipliers: number[];
  /** Set when the finished game beat the world's best score, so a restored result card still says so. */
  newBest?: boolean;
}

export type RushEvent =
  | { kind: 'pot'; ball: number; pocket: number; multiplier: number; run: number; points: number }
  | { kind: 'life'; lives: number }
  | { kind: 'rack'; bonus: number; rack: number }
  | { kind: 'over'; score: number };

/** A fresh, shuffled set of pocket multipliers. */
export function dealMultipliers(random: () => number = Math.random) {
  const deck = [...rushMultipliers];
  for (let index = deck.length - 1; index > 0; index--) {
    const swap = Math.min(index, Math.floor(random() * (index + 1)));
    [deck[index], deck[swap]] = [deck[swap], deck[index]];
  }
  return deck;
}

/** Every multiplier moved one pocket clockwise. */
export function rotateMultipliers(multipliers: readonly number[]) {
  const next = [...multipliers];
  clockwise.forEach((pocket, place) => { next[clockwise[(place + 1) % clockwise.length]] = multipliers[pocket]; });
  return next;
}

export function createRush(random: () => number = Math.random): RushState {
  return { score: 0, lives: rushLives, rack: 1, run: 0, left: rushBalls, multipliers: dealMultipliers(random) };
}

export const potPoints = (multiplier: number, run: number) => potValue * multiplier * run;
export const rackBonus = (lives: number) => rackBonusPerLife * Math.max(0, lives);

/**
 * Settles one shot. `potted` lists the object balls that dropped, in the order they dropped, with the
 * pocket each went into. Changes `state` in place (a cleared table deals fresh multipliers and resets
 * `left`; main.ts racks the balls) and returns what happened, in order, for the popups and callouts.
 */
export function scoreShot(state: RushState, potted: readonly { ball: number; pocket: number }[], scratch: boolean, random: () => number = Math.random) {
  const events: RushEvent[] = [];
  let points = 0;
  if (state.lives <= 0) return { points, lifeLost: false, cleared: false, gameOver: true, events };
  state.left = Math.max(0, state.left - potted.length);
  if (!scratch) {
    for (const { ball, pocket } of potted) {
      const multiplier = state.multipliers[pocket] ?? 1;
      state.run++;
      const earned = potPoints(multiplier, state.run);
      points += earned;
      events.push({ kind: 'pot', ball, pocket, multiplier, run: state.run, points: earned });
      state.multipliers = rotateMultipliers(state.multipliers);
    }
  }
  const lifeLost = scratch || potted.length === 0;
  if (lifeLost) {
    state.lives--;
    state.run = 0;
    events.push({ kind: 'life', lives: state.lives });
  }
  state.score += points;
  const gameOver = state.lives <= 0;
  const cleared = !gameOver && state.left === 0;
  if (cleared) {
    const bonus = scratch ? 0 : rackBonus(state.lives);
    points += bonus;
    state.score += bonus;
    state.rack++;
    state.left = rushBalls;
    state.multipliers = dealMultipliers(random);
    events.push({ kind: 'rack', bonus, rack: state.rack });
  }
  if (gameOver) events.push({ kind: 'over', score: state.score });
  return { points, lifeLost, cleared, gameOver, events };
}

/** The 1-based place a score takes in a best-first list of scores, or 0 when it is not on the list. */
export function scorePlace(scores: readonly number[], score: number) {
  const index = scores.indexOf(score);
  return score > 0 && index >= 0 ? index + 1 : 0;
}

const whole = (value: unknown, max: number) => Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) <= max;

/** Saved copies are checked as strictly as the rest of a saved game. */
export function validRush(value: unknown): value is RushState {
  if (!value || typeof value !== 'object') return false;
  const rush = value as RushState;
  return whole(rush.score, 10_000_000) && whole(rush.lives, rushLives) && whole(rush.rack, 10_000) && rush.rack >= 1
    && whole(rush.run, 1_000_000) && whole(rush.left, rushBalls)
    && Array.isArray(rush.multipliers) && rush.multipliers.length === rushMultipliers.length
    && [...rush.multipliers].sort((a, b) => a - b).join() === [...rushMultipliers].sort((a, b) => a - b).join()
    && (rush.newBest === undefined || typeof rush.newBest === 'boolean');
}
