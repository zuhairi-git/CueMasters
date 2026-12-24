// Cue Level, lifetime stats, records and the play streak: everything a finished match moves forward.
// Pure and offline. The game calls recordMatch() once per finished match; replays of the same
// matchId (a restored saved match) are recognised and pay nothing.
import { experience, worldKey, type Experience } from './experience';
import { count, dayIndex, fromEntries, isDay, isRecord, localDay, readStore, writeStore } from './seeded';
import { applyMatch, weeklyProgress } from './weekly';
import { newTiers, accoladeProgress } from './achievements';

export { localDay, hashString, mulberry32 } from './seeded';

export const statGames = ['pool', 'nineball', 'snooker'] as const;
export type StatGame = typeof statGames[number];
export const highlightKinds = ['bank', 'kick', 'combo', 'long', 'double', 'triple', 'break'] as const;
type Highlight = typeof highlightKinds[number];

export interface MatchSummary {
  matchId: string;            // idempotency key; minted per match and saved with it
  game: 'pool' | 'nineball' | 'snooker';
  mode: 'career' | 'training' | 'casual' | 'online' | 'challenge' | 'daily' | 'rush' | 'quick' | 'showdown';
  won: boolean | null;        // null when nobody local can win (hot-seat practice)
  vsComputer: boolean;
  difficulty?: number;        // 0..4 (Beginner..Expert)
  shots: number; pots: number; fouls: number;
  longestRun: number;         // balls potted in one visit by the local player
  highestBreak: number;       // snooker points in one visit
  highlights: Partial<Record<'bank'|'kick'|'combo'|'long'|'double'|'triple'|'break', number>>;
  specials: string[];         // 'golden-break' | 'century' | 'clearance' | 'maximum' ...
  stars?: number;             // challenge or daily stars earned this attempt
  score?: number;             // Pocket Rush
}

export type GameStats = {
  matches: number; wins: number; losses: number; shots: number; pots: number; fouls: number;
  bestRun: number; bestBreak: number;
  highlights: Record<Highlight, number>;
  specials: Record<string, number>;
  dailyPlayed: number; bestRush: number;
  /** Best five Pocket Rush scores, highest first. */
  rushScores: number[];
};
type Streak = { current: number; longest: number; chalk: number; last: string | null };
// lastDaily: the last date a Daily Table counted, so replays of the same table are not counted again.
type Profile = { xp: number; games: Record<StatGame, GameStats>; streak: Streak; matchIds: string[]; lastDaily: string | null };

// ---- Cue Level ----

export const xpToNext = (level: number) => 100 + 40 * (Math.max(1, Math.floor(level)) - 1);

/** Cosmetic titles, shown with the level from the level they are reached. */
export const levelTitles: [number, string][] = [
  [1, 'Newcomer'], [3, 'Regular'], [6, 'Hustler'], [10, 'Shark'], [15, 'Ace'], [20, 'Maestro'], [30, 'Legend'], [40, 'Grand Master'],
];
export const levelTitle = (level: number) => levelTitles.reduce((title, [from, name]) => level >= from ? name : title, levelTitles[0][1]);

/** Level reached with a lifetime XP total, XP into that level and XP the next level needs. */
export function levelInfo(xp: number) {
  let level = 1;
  let into = Math.max(0, Math.floor(xp) || 0);
  while (into >= xpToNext(level)) into -= xpToNext(level++);
  return { level, into, needed: xpToNext(level), title: levelTitle(level) };
}

export const coinsPerLevel = 100;
export const maxChalk = 2;

/** XP line labels, in English: the result card shows them with t(). */
export const xpLabels = {
  played: 'Match played', pots: 'Pots', win: 'Win', highlights: 'Shot highlights',
  stars: 'New stars', rush: 'Pocket Rush', firstToday: 'First match of the day',
};

/**
 * The XP lines of one match (brief 3.1). `newStars` is the stars this attempt added to the
 * player's best for that challenge or daily; it defaults to `summary.stars`.
 */
export function matchXp(summary: MatchSummary, { firstToday = false, newStars }: { firstToday?: boolean; newStars?: number } = {}) {
  const lines: { label: string; amount: number }[] = [{ label: xpLabels.played, amount: 30 }];
  const add = (label: string, amount: number) => { if (amount > 0) lines.push({ label, amount: Math.round(amount) }); };
  add(xpLabels.pots, Math.min(45, 3 * count(summary.pots)));
  if (summary.won === true) {
    const difficulty = summary.difficulty;
    add(xpLabels.win, summary.vsComputer && Number.isFinite(difficulty)
      ? 50 * (0.8 + 0.15 * Math.max(0, Math.min(4, difficulty!))) : 50);
  }
  const highlights = Object.values(summary.highlights ?? {}).reduce((sum: number, value) => sum + count(value), 0);
  add(xpLabels.highlights, Math.min(30, 10 * highlights));
  add(xpLabels.stars, 20 * count(newStars ?? summary.stars ?? 0));
  if (summary.mode === 'rush') add(xpLabels.rush, Math.min(150, Math.floor(count(summary.score ?? 0) / 20)));
  if (firstToday) add(xpLabels.firstToday, lines.reduce((sum, line) => sum + line.amount, 0) / 2);
  return { total: lines.reduce((sum, line) => sum + line.amount, 0), lines };
}

// ---- Stored profile ----

const profileKey = (world: Experience = experience) => worldKey('cue-master-profile-v1', world);
const keepIds = 100;

const freshStats = (): GameStats => ({
  matches: 0, wins: 0, losses: 0, shots: 0, pots: 0, fouls: 0, bestRun: 0, bestBreak: 0,
  highlights: fromEntries(highlightKinds.map(kind => [kind, 0] as const)) as Record<Highlight, number>,
  specials: {}, dailyPlayed: 0, bestRush: 0, rushScores: [],
});

function readStats(saved: unknown): GameStats {
  const stats = freshStats();
  if (!isRecord(saved)) return stats;
  for (const key of ['matches', 'wins', 'losses', 'shots', 'pots', 'fouls', 'bestRun', 'bestBreak', 'dailyPlayed', 'bestRush'] as const) stats[key] = count(saved[key]);
  const highlights = isRecord(saved.highlights) ? saved.highlights : {};
  for (const kind of highlightKinds) stats.highlights[kind] = count(highlights[kind]);
  for (const [name, value] of Object.entries(isRecord(saved.specials) ? saved.specials : {})) if (count(value)) stats.specials[name] = count(value);
  if (Array.isArray(saved.rushScores)) stats.rushScores = saved.rushScores.map(count).filter(Boolean).sort((a, b) => b - a).slice(0, 5);
  return stats;
}

/** The stored profile, validated field by field: anything missing or malformed reads as its default. */
function loadProfile(world: Experience = experience): Profile {
  const saved = readStore(profileKey(world));
  const source = isRecord(saved) ? saved : {};
  const games = isRecord(source.games) ? source.games : {};
  const streak = isRecord(source.streak) ? source.streak : {};
  const current = count(streak.current);
  return {
    xp: count(source.xp),
    games: fromEntries(statGames.map(game => [game, readStats(games[game])] as const)) as Record<StatGame, GameStats>,
    streak: {
      current, longest: Math.max(current, count(streak.longest)),
      chalk: Math.min(maxChalk, count(streak.chalk)),
      last: isDay(streak.last) ? streak.last : null,
    },
    matchIds: Array.isArray(source.matchIds) ? source.matchIds.filter((id): id is string => typeof id === 'string').slice(-keepIds) : [],
    lastDaily: isDay(source.lastDaily) ? source.lastDaily : null,
  };
}

/** Every game's stats added up; records take the best of any game. */
function totalStats(games: Record<StatGame, GameStats>): GameStats {
  const total = freshStats();
  for (const stats of Object.values(games)) {
    for (const key of ['matches', 'wins', 'losses', 'shots', 'pots', 'fouls', 'dailyPlayed'] as const) total[key] += stats[key];
    for (const key of ['bestRun', 'bestBreak', 'bestRush'] as const) total[key] = Math.max(total[key], stats[key]);
    for (const kind of highlightKinds) total.highlights[kind] += stats.highlights[kind];
    for (const [name, value] of Object.entries(stats.specials)) total.specials[name] = (total.specials[name] ?? 0) + value;
    total.rushScores.push(...stats.rushScores);
  }
  total.rushScores = total.rushScores.sort((a, b) => b - a).slice(0, 5);
  return total;
}

/** Days missed since the last day played: 0 when the streak is still alive today or yesterday. */
const missedDays = (streak: Streak, today: string) => streak.last ? dayIndex(today) - dayIndex(streak.last) - 1 : 0;

/** What the lobby, the Trophy Room and the player's card show. The streak reads 0 once more days were missed than chalk covers. */
export function profileSnapshot(now = new Date(), world: Experience = experience) {
  return snapshotOf(loadProfile(world), localDay(now));
}

function snapshotOf(profile: Profile, today: string) {
  const info = levelInfo(profile.xp);
  const { streak } = profile;
  const alive = streak.last !== null && missedDays(streak, today) <= streak.chalk;
  const totals = totalStats(profile.games);
  return {
    xp: profile.xp,
    level: info,
    title: info.title,
    streak: { current: alive ? streak.current : 0, longest: streak.longest, chalk: streak.chalk, playedToday: streak.last === today },
    games: profile.games,
    totals,
    records: { bestRun: totals.bestRun, bestBreak: totals.bestBreak, bestRush: totals.bestRush, rushScores: totals.rushScores },
  };
}
export type ProfileSnapshot = ReturnType<typeof snapshotOf>;

// ---- Recording a match ----

/** Records worth a "New best" badge, and the smallest value that counts as one. */
export const bestRecords = [
  { key: 'bestRun', label: 'Longest run', floor: 2 },
  { key: 'bestBreak', label: 'Highest break', floor: 10 },
  { key: 'bestRush', label: 'Best Pocket Rush score', floor: 1 },
] as const;

function addMatch(stats: GameStats, summary: MatchSummary, newDaily: boolean) {
  stats.matches++;
  if (summary.won === true) stats.wins++;
  if (summary.won === false) stats.losses++;
  stats.shots += count(summary.shots);
  stats.pots += count(summary.pots);
  stats.fouls += count(summary.fouls);
  stats.bestRun = Math.max(stats.bestRun, count(summary.longestRun));
  stats.bestBreak = Math.max(stats.bestBreak, count(summary.highestBreak));
  for (const kind of highlightKinds) stats.highlights[kind] += count(summary.highlights?.[kind]);
  for (const name of summary.specials ?? []) if (typeof name === 'string' && name) stats.specials[name] = (stats.specials[name] ?? 0) + 1;
  if (newDaily) stats.dailyPlayed++;
  const score = count(summary.score);
  if (summary.mode === 'rush' && score) {
    stats.bestRush = Math.max(stats.bestRush, score);
    stats.rushScores = [...stats.rushScores, score].sort((a, b) => b - a).slice(0, 5);
  }
}

/** Counts today towards the streak, spending chalk on missed days and earning it every seventh day. */
function advanceStreak(streak: Streak, today: string) {
  const result = { extended: false, chalkUsed: 0, chalkEarned: 0 };
  if (streak.last !== null && dayIndex(today) <= dayIndex(streak.last)) return result;
  const missed = missedDays(streak, today);
  if (streak.last !== null && missed <= streak.chalk) {
    streak.chalk -= missed;
    result.chalkUsed = missed;
    streak.current++;
  } else streak.current = 1;
  streak.last = today;
  streak.longest = Math.max(streak.longest, streak.current);
  result.extended = true;
  if (streak.current % 7 === 0 && streak.chalk < maxChalk) {
    streak.chalk++;
    result.chalkEarned = 1;
  }
  return result;
}

/**
 * Records a finished match once. Level-up coins are returned, not paid: the caller adds them to
 * the career wallet of `summary.game` (awardCoins) when `duplicate` is false.
 */
export function recordMatch(summary: MatchSummary, now = new Date(), options: { newStars?: number; day?: string } = {}) {
  const profile = loadProfile();
  const today = localDay(now);
  const before = snapshotOf(profile, today);
  if (profile.matchIds.includes(summary.matchId)) {
    return {
      duplicate: true, xp: { total: 0, lines: [] as { label: string; amount: number }[] },
      level: { before: before.level.level, after: before.level.level, title: before.title }, coins: 0,
      newBests: [], unlocked: [],
      streak: { current: before.streak.current, longest: before.streak.longest, extended: false, chalkUsed: 0, chalkEarned: 0, chalk: before.streak.chalk },
      weekly: weeklyProgress(now),
    };
  }
  const game: StatGame = statGames.includes(summary.game) ? summary.game : 'pool';
  const stats = profile.games[game];
  const previous = { ...stats };
  // A last day after today (the clock was set back) must not make every match the first of the day.
  const firstToday = profile.streak.last === null || dayIndex(today) > dayIndex(profile.streak.last);
  const xp = matchXp(summary, { firstToday, newStars: options.newStars });
  // Daily tables played counts tables, not attempts: replays of a table add nothing. A table counts on
  // its own date (`day`), not the day it was finished, so one started before midnight leaves the next
  // day's table its credit; a table older than the last one counted adds nothing.
  const tableDay = summary.mode !== 'daily' ? undefined : isDay(options.day) ? options.day : today;
  const newDaily = tableDay !== undefined && (profile.lastDaily === null || dayIndex(tableDay) > dayIndex(profile.lastDaily));
  if (newDaily) profile.lastDaily = tableDay;
  addMatch(stats, summary, newDaily);
  const streak = advanceStreak(profile.streak, today);
  // The weekly stars goal counts stars added to a best, so replaying a cleared table earns nothing.
  const weekly = applyMatch(options.newStars === undefined ? summary : { ...summary, stars: options.newStars }, now, tableDay);
  xp.lines.push(...weekly.xp);
  xp.total += weekly.xp.reduce((sum, line) => sum + line.amount, 0);
  const bonusChalk = Math.min(weekly.chalk, maxChalk - profile.streak.chalk);
  profile.streak.chalk += bonusChalk;
  profile.xp += xp.total;
  profile.matchIds = [...profile.matchIds, summary.matchId].slice(-keepIds);
  writeStore(profileKey(), profile);

  const after = snapshotOf(profile, today);
  const newBests = bestRecords
    .filter(({ key, floor }) => stats[key] > previous[key] && stats[key] >= floor)
    .map(({ key, label }) => ({ key, label, value: stats[key], previous: previous[key] }));
  return {
    duplicate: false,
    xp,
    level: { before: before.level.level, after: after.level.level, title: after.title },
    coins: coinsPerLevel * (after.level.level - before.level.level),
    newBests,
    unlocked: newTiers(accoladeProgress(before), accoladeProgress(after)),
    streak: { current: profile.streak.current, longest: profile.streak.longest, extended: streak.extended,
      chalkUsed: streak.chalkUsed, chalkEarned: streak.chalkEarned + bonusChalk, chalk: profile.streak.chalk },
    weekly: weekly.goals,
  };
}
