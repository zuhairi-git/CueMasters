// The numbers of one match: shots, pots, fouls, runs and breaks for each seat, and the specials
// worth remembering. Pure and saved with the match; main.ts records one entry per settled shot.
// A visit is one player's turn at the table: it closes on a foul, a miss or the end of a rack.
import type { MatchSummary, StatGame } from './progression';
import { shotHighlights, type ShotHighlight } from './shot-highlights';

export type Seat = 0 | 1;
export interface SeatStats {
  shots: number;
  /** Shots that potted at least one ball legally: the basis of pot %. */
  scoring: number;
  pots: number;
  fouls: number;
  longestRun: number;
  highestBreak: number;
  highlights: Partial<Record<ShotHighlight, number>>;
  specials: string[];
}
export interface Visit {
  seat: Seat;
  balls: number;
  points: number;
  /** Balls the player still needed when the visit began, for spotting a clearance. */
  needed: number;
}
export interface MatchStats { game: StatGame; seats: [SeatStats, SeatStats]; visit?: Visit }

export interface ShotRecord {
  /** Balls credited to the shooter (legal pots only). */
  potted: readonly number[];
  foul: boolean;
  /** Snooker points the shot scored for the shooter; 0 in pool. */
  points?: number;
  highlight?: ShotHighlight;
  /** The same player plays the next shot. */
  visitContinues: boolean;
  breakShot?: boolean;
  /** Balls the shooter still needed before this shot. Read only on the first shot of a visit. */
  needed?: number;
  /** Set when this shot ended the rack or frame: the winner, or null for a drawn frame. */
  rackWinner?: Seat | null;
}

const games: readonly StatGame[] = ['pool', 'nineball', 'snooker'];
/** The most specials a seat keeps: the validator's limit, so a save or a host's state never fails it. */
const maxSpecials = 64;
const emptySeat = (): SeatStats => ({ shots: 0, scoring: 0, pots: 0, fouls: 0, longestRun: 0, highestBreak: 0, highlights: {}, specials: [] });

export function createMatchStats(game: StatGame = 'pool'): MatchStats {
  return { game, seats: [emptySeat(), emptySeat()] };
}

export const cloneMatchStats = (stats: MatchStats): MatchStats => JSON.parse(JSON.stringify(stats));

/** The visit in progress for a seat, if that seat is at the table. */
export const currentVisit = (stats: MatchStats, seat: number) => stats.visit?.seat === seat ? stats.visit : undefined;

/** The break milestone a visit just passed, if any: snooker's half-century and century. */
export function breakMilestone(before: number, after: number): 50 | 100 | undefined {
  if (before < 100 && after >= 100) return 100;
  if (before < 50 && after >= 50) return 50;
}

/**
 * Records one settled shot. Returns the break milestone it passed and whether it finished a rack
 * with a clearance.
 */
export function recordShot(stats: MatchStats, seat: Seat, shot: ShotRecord) {
  const own = stats.seats[seat];
  // Not knowing what was needed must never read as a clearance: assume more than any rack holds.
  const needed = Number.isFinite(shot.needed) ? Math.min(99, Math.max(0, Math.floor(shot.needed!))) : 99;
  if (stats.visit?.seat !== seat) stats.visit = { seat, balls: 0, points: 0, needed };
  const visit = stats.visit;
  const pots = shot.foul ? 0 : shot.potted.length;
  const before = visit.points;
  const earn = (special: string) => { if (own.specials.length < maxSpecials) own.specials.push(special); };
  own.shots++;
  if (shot.foul) own.fouls++;
  if (pots) own.scoring++;
  own.pots += pots;
  visit.balls += pots;
  if (!shot.foul) visit.points += Math.max(0, Math.floor(shot.points ?? 0));
  own.longestRun = Math.max(own.longestRun, visit.balls);
  own.highestBreak = Math.max(own.highestBreak, visit.points);
  if (shot.highlight && !shot.foul) own.highlights[shot.highlight] = (own.highlights[shot.highlight] ?? 0) + 1;
  // Each visit earns a special once, however far past the line it goes.
  if (before < 100 && visit.points >= 100) earn('century');
  if (before < 147 && visit.points >= 147) earn('maximum');
  if (stats.game === 'nineball' && shot.breakShot && !shot.foul && shot.potted.includes(9)) earn('golden-break');
  const milestone = breakMilestone(before, visit.points);
  let clearance = false;
  if (shot.rackWinner !== undefined) {
    // A clearance: the winner's last visit took every ball they still needed, three at least.
    clearance = shot.rackWinner === seat && !shot.foul && visit.balls >= 3 && visit.balls >= visit.needed;
    if (clearance) earn('clearance');
    stats.visit = undefined;
  } else if (shot.foul || !shot.visitContinues) stats.visit = undefined;
  return { milestone, clearance };
}

/** Ends the visit without a shot: a conceded frame, a forfeit, a re-rack. */
export function closeVisit(stats: MatchStats) {
  stats.visit = undefined;
}

/**
 * Snookers the player at the table needs: the standard count of four-point fouls that would bring
 * the deficit back within the points left. A level frame counts as caught (the black is re-spotted).
 */
export function snookersNeeded(deficit: number, remaining: number) {
  return deficit > remaining ? Math.ceil((deficit - remaining) / 4) : 0;
}

/** Share of shots that potted a ball, 0..100. */
export const potPercent = (seat: SeatStats) => seat.shots ? Math.round(100 * seat.scoring / seat.shots) : 0;

/**
 * One encouraging line after a loss, the most flattering true fact first. English source text and
 * values: the caller translates it. `ballsLeft` is what the player still needed to win, if known.
 */
export function lossLine(seat: SeatStats, { snooker = false, ballsLeft }: { snooker?: boolean; ballsLeft?: number } = {}): { message: string; values?: Record<string, number> } {
  const percent = potPercent(seat);
  const close = ballsLeft !== undefined && ballsLeft >= 1 && ballsLeft <= 3 ? ballsLeft : undefined;
  if (close === 1) return { message: 'One ball from the win' };
  if (close === 2) return { message: 'Two balls from the win' };
  if (!snooker && seat.longestRun >= 4) return { message: 'Longest run: {count}', values: { count: seat.longestRun } };
  if (snooker && seat.highestBreak >= 20) return { message: 'Best break: {points}', values: { points: seat.highestBreak } };
  if (seat.shots >= 4 && percent >= 50) return { message: 'You potted {percent}% of your shots', values: { percent } };
  if (close === 3) return { message: 'Three balls from the win' };
  if (!snooker && seat.longestRun >= 2) return { message: 'Longest run: {count}', values: { count: seat.longestRun } };
  if (snooker && seat.highestBreak >= 8) return { message: 'Best break: {points}', values: { points: seat.highestBreak } };
  if (seat.shots >= 4 && percent >= 30) return { message: 'You potted {percent}% of your shots', values: { percent } };
  return { message: 'Every frame makes you sharper. Go again?' };
}

export interface SummaryContext {
  matchId: string;
  game: MatchSummary['game'];
  mode: MatchSummary['mode'];
  won: boolean | null;
  vsComputer: boolean;
  difficulty?: number;
  /** Whose numbers the summary reports: the local player. */
  seat: Seat;
  stars?: number;
  score?: number;
}

export function buildMatchSummary(stats: MatchStats, context: SummaryContext): MatchSummary {
  const own = stats.seats[context.seat];
  const highlights: MatchSummary['highlights'] = {};
  for (const kind of shotHighlights) if (own.highlights[kind]) highlights[kind] = own.highlights[kind];
  return {
    matchId: context.matchId, game: context.game, mode: context.mode, won: context.won, vsComputer: context.vsComputer,
    ...(Number.isFinite(context.difficulty) ? { difficulty: context.difficulty } : {}),
    shots: own.shots, pots: own.pots, fouls: own.fouls, longestRun: own.longestRun, highestBreak: own.highestBreak,
    highlights, specials: [...own.specials],
    ...(context.stars !== undefined ? { stars: context.stars } : {}),
    ...(context.score !== undefined ? { score: context.score } : {}),
  };
}

const count = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) <= 100000;

/** Saved and network copies are checked as strictly as the rest of a saved game. */
export function validMatchStats(value: unknown): value is MatchStats {
  if (!value || typeof value !== 'object') return false;
  const stats = value as MatchStats;
  const validSeat = (seat: SeatStats) => Boolean(seat) && typeof seat === 'object'
    && (['shots', 'scoring', 'pots', 'fouls', 'longestRun', 'highestBreak'] as const).every(key => count(seat[key]))
    && Boolean(seat.highlights) && typeof seat.highlights === 'object' && !Array.isArray(seat.highlights)
    && Object.entries(seat.highlights).every(([kind, value]) => (shotHighlights as readonly string[]).includes(kind) && count(value))
    && Array.isArray(seat.specials) && seat.specials.length <= maxSpecials && seat.specials.every(name => typeof name === 'string' && name.length > 0 && name.length <= 32);
  const visit = stats.visit;
  return games.includes(stats.game) && Array.isArray(stats.seats) && stats.seats.length === 2 && stats.seats.every(validSeat)
    && (visit === undefined || Boolean(visit) && typeof visit === 'object' && (visit.seat === 0 || visit.seat === 1)
      && count(visit.balls) && count(visit.points) && count(visit.needed));
}
