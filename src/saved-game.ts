import type { Ball } from './physics';
import { shotHighlights, type ShotHighlight } from './shot-highlights';
import type { Groups } from './pool-rules';
import { validMatchStats, type MatchStats } from './match-stats';
import { validRush, type RushState } from './pocket-rush';
import { validShowdown, type ShowdownState } from './showdown';
import { validMagic, type MagicState } from './magic';

export interface SavedGame {
  version: 1; balls: Ball[]; snooker: boolean; nineBall?: boolean; versusComputer: boolean; onlineMode: boolean;
  turn: number; scores: number[]; groups: Groups; winner?: number; breaking: boolean;
  shotWasBreak: boolean; colourAfterRed: boolean; finished: boolean; firstContact?: number;
  shotTargets: number[]; previouslyPocketed: boolean[]; rolling: boolean;
  placement?: 'break' | 'foul'; aim: [number, number]; strike: number; shotPower: number;
  tip: [number, number]; aimLocked: boolean;
  calledPocket?: number;
  highlight?: [id: number, kind: ShotHighlight, player: number];
  careerAttempts?: number;
  challengeTime?: number;
  careerBanked?: boolean;
  /** A finished challenge or Daily Table: the stars it added to the player's best, and whether it was the day's official attempt. */
  newStars?: number;
  dailyOfficial?: boolean;
  careerClean?: boolean;
  careerRacks?: [number, number];
  forfeit?: { peerName: string; result: string };
  /** An online match saved on this device: the seat this device plays, so a restored result counts for the right player. */
  seat?: 0 | 1;
  /** Saves from before match stats load without these; the game mints an id and starts empty stats. */
  matchId?: string;
  stats?: MatchStats;
  /** Pocket Rush: score, lives, rack, run and the pocket multipliers. Only an offline, solo eight-ball table carries it. */
  rush?: RushState;
  /** Showdown: both sides' health, energy and heat, and the marked balls. Only an offline pool table against the computer carries it. */
  showdown?: ShowdownState;
  /** Showdown, while balls are moving: this shot has already set off the bomb that still stands on the table. */
  bombSpent?: boolean;
  /** The sparks left for magic and the spells on the shot in play. Only offline games against the computer or a friend carry it. */
  magic?: MagicState;
}
export function validGame(value: unknown): value is SavedGame {
  if (!value || typeof value !== 'object') return false;
  const s = value as SavedGame;
  const finite = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
  const validOrientation = (v: unknown) => v === undefined || Array.isArray(v) && v.length === 4
    && v.every(component => finite(component, 1)) && Math.abs(Math.hypot(...v) - 1) < 1e-6;
  const index = (v: unknown) => Number.isInteger(v) && Number(v) >= 0 && Number(v) < (s.snooker ? 22 : 16);
  return s.version === 1 && ['snooker', 'versusComputer', 'onlineMode', 'breaking', 'shotWasBreak', 'colourAfterRed', 'finished', 'rolling', 'aimLocked'].every(k => typeof (s as unknown as Record<string, unknown>)[k] === 'boolean')
    && (s.nineBall === undefined || typeof s.nineBall === 'boolean' && !(s.nineBall && s.snooker))
    && (s.careerAttempts === undefined || Number.isInteger(s.careerAttempts) && s.careerAttempts >= 0 && s.careerAttempts <= 5)
    && (s.careerBanked === undefined || typeof s.careerBanked === 'boolean')
    && (s.newStars === undefined || Number.isInteger(s.newStars) && s.newStars >= 0 && s.newStars <= 3)
    && (s.dailyOfficial === undefined || typeof s.dailyOfficial === 'boolean')
    && (s.careerClean === undefined || typeof s.careerClean === 'boolean')
    && (s.careerRacks === undefined || Array.isArray(s.careerRacks) && s.careerRacks.length === 2
      && s.careerRacks.every(wins => Number.isInteger(wins) && wins >= 0 && wins <= 2) && s.careerRacks[0] + s.careerRacks[1] <= 3)
    && (s.forfeit === undefined || s.forfeit !== null && s.onlineMode && s.finished && s.winner !== undefined
      && typeof s.forfeit.peerName === 'string' && typeof s.forfeit.result === 'string')
    && (s.seat === undefined || s.onlineMode && (s.seat === 0 || s.seat === 1))
    && (s.highlight === undefined || s.onlineMode && Array.isArray(s.highlight) && s.highlight.length === 3
      && Number.isSafeInteger(s.highlight[0]) && s.highlight[0] > 0 && shotHighlights.includes(s.highlight[1])
      && (s.highlight[2] === 0 || s.highlight[2] === 1))
    && (s.matchId === undefined || typeof s.matchId === 'string' && s.matchId.length > 0 && s.matchId.length <= 80)
    && (s.stats === undefined || validMatchStats(s.stats) && s.stats.game === (s.snooker ? 'snooker' : s.nineBall ? 'nineball' : 'pool'))
    && (s.calledPocket === undefined || Number.isInteger(s.calledPocket) && s.calledPocket >= 0 && s.calledPocket < 6)
    && (s.turn === 0 || s.turn === 1) && (s.winner === undefined || s.winner === 0 || s.winner === 1)
    && Array.isArray(s.balls) && s.balls.length === (s.snooker ? 22 : 16) && s.balls.every(b => b && typeof b.pocketed === 'boolean' && finite(b.x, 0.8) && finite(b.z, 1.5) && [b.vx, b.vz, b.spinX, b.spinZ].every(v => finite(v, 12)) && finite(b.sideSpin, 200) && validOrientation(b.orientation))
    && Array.isArray(s.scores) && s.scores.length === 2 && s.scores.every(v => finite(v, 100000) && v >= 0)
    && Array.isArray(s.groups) && s.groups.length === 2 && s.groups.every(g => g === null || g === 'Solids' || g === 'Stripes')
    && (s.firstContact === undefined || index(s.firstContact))
    && Array.isArray(s.shotTargets) && s.shotTargets.length <= 22 && s.shotTargets.every(index)
    && Array.isArray(s.previouslyPocketed) && (s.previouslyPocketed.length === 0 || s.previouslyPocketed.length === s.balls.length) && s.previouslyPocketed.every(v => typeof v === 'boolean')
    && (s.placement === undefined || s.placement === 'break' || s.placement === 'foul')
    && Array.isArray(s.aim) && s.aim.length === 2 && s.aim.every(v => finite(v, 1)) && Math.hypot(...s.aim) > 0.9
    && Array.isArray(s.tip) && s.tip.length === 2 && s.tip.every(v => finite(v, 0.78))
    && finite(s.strike, 0.2) && s.strike >= 0 && finite(s.shotPower, 1) && s.shotPower >= 0
    && (s.rush === undefined || validRushTable(s))
    && (s.showdown === undefined || validDuelTable(s))
    && (s.magic === undefined || !s.onlineMode && !s.rush && !s.showdown && validMagic(s.magic));
}
/** A Showdown save: a pool table against the computer with balls 1 to 9, over exactly when one side has no health left. */
function validDuelTable(s: SavedGame) {
  const duel = s.showdown;
  if (!validShowdown(duel) || s.rush || s.snooker || s.nineBall || !s.versusComputer || s.onlineMode) return false;
  if (!s.balls.every((ball, index) => index <= 9 || ball.pocketed)) return false;
  const beaten = duel.health.findIndex(health => health <= 0);
  return s.finished ? beaten >= 0 && s.winner === 1 - beaten : beaten < 0 && s.winner === undefined;
}
/** A Pocket Rush save: its own state, on a solo eight-ball table, with as many balls left as the table shows between shots. */
function validRushTable(s: SavedGame) {
  const rush = s.rush;
  if (!validRush(rush) || s.snooker || s.nineBall || s.versusComputer || s.onlineMode || s.turn !== 0) return false;
  // The game ends exactly when the last life goes, with no winner; only a finished game can hold a new high score.
  if ((rush.lives === 0) !== s.finished || s.winner !== undefined || (rush.newBest && !s.finished)) return false;
  const onTable = s.balls.filter((ball, index) => index > 0 && !ball.pocketed).length;
  return s.rolling || s.strike > 0 ? onTable <= rush.left : onTable === rush.left;
}
