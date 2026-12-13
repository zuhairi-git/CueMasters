// The lobby's Today strip in pure helpers: who Quick Play puts you against, and which Daily Table a
// saved date names. No DOM, so tests load it on its own.
import { difficulties, type Difficulty } from './difficulty';
import { dailyFor } from './daily';
import { localDay } from './seeded';
import type { ProfileSnapshot } from './progression';
import type { Mode } from './circuit';

/** Cue Levels that each raise Quick Play's opponent one step above Easy. */
export const quickLevelSteps = [6, 15, 30];
/** Decided matches in a game before its win rate counts, and the rates that move the opponent. */
export const quickRate = { matches: 3, high: .7, low: .35 };

/**
 * Quick Play's opponent for a game: Easy for a newcomer, a step harder at each of quickLevelSteps, one
 * more for a strong win rate in that game and one fewer for a poor one, within the difficulties list.
 * The profile does not split wins by opponent, so the rate is over every decided match of the game.
 */
export function quickDifficulty(snapshot: Pick<ProfileSnapshot, 'level' | 'games'>, game: keyof ProfileSnapshot['games']): Difficulty {
  const level = snapshot.level?.level ?? 1;
  const stats = snapshot.games?.[game];
  const decided = (stats?.wins ?? 0) + (stats?.losses ?? 0);
  const rate = decided >= quickRate.matches ? (stats?.wins ?? 0) / decided : undefined;
  const step = 1 + quickLevelSteps.filter(from => level >= from).length
    + (rate === undefined ? 0 : rate >= quickRate.high ? 1 : rate < quickRate.low ? -1 : 0);
  return difficulties[Math.max(0, Math.min(difficulties.length - 1, step))];
}

/** The local noon of a YYYY-MM-DD date, or undefined when it is not a real calendar day. */
export function dayDate(day: unknown) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const [year, month, date] = day.split('-').map(Number);
  const noon = new Date(year, month - 1, date, 12);
  return localDay(noon) === day ? noon : undefined;
}

/** A saved Daily Table is only restored for a real date whose table is the game it was saved in. */
export const validDaily = (day: unknown, game: string) => {
  const date = dayDate(day);
  return Boolean(date) && dailyFor(date).game === game;
};

/**
 * Today's Daily Table saved part-way through. The card goes back to it rather than racking a fresh
 * table, so leaving with Save and exit can never trade a bad start for a new official attempt.
 */
export function dailyInProgress(session: { mode: Mode; state?: { finished: boolean } } | undefined, day: string) {
  const mode = session?.mode;
  return mode?.kind === 'daily' && mode.date === day && session?.state?.finished === false;
}

/** The parts of a saved session startedDaily() reads. */
type SavedAttempt = {
  mode: Mode;
  state?: { finished: boolean; rolling?: boolean; strike?: number; careerAttempts?: number; challengeTime?: number; stats?: { seats: readonly { shots: number }[] } };
};

/**
 * The date of a Daily Table attempt saved after it started (a shot taken, an attempt used or the clock
 * running) and before it finished, else undefined. Replacing such a save with another match counts the
 * attempt as failed, as quitting it does, so a bad start can never be traded for a fresh official try.
 */
export function startedDaily(session: SavedAttempt | undefined) {
  const mode = session?.mode;
  const state = session?.state;
  if (mode?.kind !== 'daily' || !state || state.finished) return;
  const started = (state.stats?.seats?.[0]?.shots ?? 0) > 0 || (state.careerAttempts ?? 0) > 0
    || (state.challengeTime ?? 0) > 0 || state.rolling === true || (state.strike ?? 0) > 0;
  return started ? mode.date : undefined;
}
