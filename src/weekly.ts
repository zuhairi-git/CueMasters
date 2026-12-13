// This week: three goals per ISO week, picked from the week key so everyone shares them. Progress
// comes only from finished matches; the card says "Resets Monday" and never shows a countdown.
import { worldKey } from './experience';
import { count, hashString, isoWeek, isRecord, localDay, mulberry32, readStore, writeStore } from './seeded';
import type { MatchSummary } from './progression';

type Goal = {
  id: string;
  /** Shown with t(label, { target }). */
  label: string;
  target: number;
  /** How progress grows: added up, the best single match, or distinct values (games played). */
  kind: 'sum' | 'best' | 'distinct';
  metric: (summary: MatchSummary) => number;
  distinct?: (summary: MatchSummary, day: string) => string;
};

const highlight = (summary: MatchSummary, key: keyof MatchSummary['highlights']) => summary.highlights?.[key] ?? 0;

export const weeklyPool: Goal[] = [
  { id: 'wins', label: 'Win {target} matches', target: 3, kind: 'sum', metric: s => s.won === true ? 1 : 0 },
  { id: 'pots', label: 'Pot {target} balls', target: 40, kind: 'sum', metric: s => s.pots },
  { id: 'banks', label: 'Pot {target} bank shots', target: 3, kind: 'sum', metric: s => highlight(s, 'bank') },
  // Distinct days: replaying today's table is still one Daily Table.
  { id: 'dailies', label: 'Play {target} Daily Tables', target: 3, kind: 'distinct', metric: s => s.mode === 'daily' ? 1 : 0, distinct: (_, day) => day },
  { id: 'stars', label: 'Earn {target} stars', target: 3, kind: 'sum', metric: s => s.stars ?? 0 },
  { id: 'break', label: 'Make a snooker break of {target}', target: 20, kind: 'best', metric: s => s.game === 'snooker' ? s.highestBreak : 0 },
  { id: 'run', label: 'Pot {target} balls in one visit', target: 4, kind: 'best', metric: s => s.longestRun },
  { id: 'tough-wins', label: 'Win {target} matches on Medium or harder', target: 2, kind: 'sum',
    metric: s => s.won === true && s.vsComputer && (s.difficulty ?? 0) >= 2 ? 1 : 0 },
  { id: 'all-games', label: 'Play all {target} games', target: 3, kind: 'distinct', metric: () => 1, distinct: s => s.game },
  { id: 'rush', label: 'Score {target} in Pocket Rush', target: 800, kind: 'best', metric: s => s.mode === 'rush' ? s.score ?? 0 : 0 },
  { id: 'long', label: 'Make {target} long pots', target: 5, kind: 'sum', metric: s => highlight(s, 'long') },
  { id: 'finish', label: 'Finish {target} matches', target: 5, kind: 'sum', metric: () => 1 },
  { id: 'combos', label: 'Pot {target} combinations', target: 2, kind: 'sum', metric: s => highlight(s, 'combo') },
  { id: 'clean', label: 'Finish {target} matches without a foul', target: 3, kind: 'sum', metric: s => s.shots > 0 && s.fouls === 0 ? 1 : 0 },
];

export const weeklyGoalXp = 100;
export const weeklyBonus = { xp: 150, chalk: 1 };
export const weeklyXpLabels = { goal: 'Weekly goal', bonus: 'All weekly goals' };

/** The ISO week of a local date, e.g. 2026-W50. */
export const weekKey = (date = new Date()) => isoWeek(localDay(date));

/** Three distinct goals for the week of a date, the same for every player. */
export function weeklyGoals(date = new Date()) {
  const random = mulberry32(hashString('weekly:' + weekKey(date)));
  const pool = [...weeklyPool];
  return [0, 1, 2].map(() => pool.splice(Math.floor(random() * pool.length), 1)[0]);
}

type WeeklyState = { week: string; progress: Record<string, number>; seen: Record<string, string[]>; bonus: boolean };
const storeKey = () => worldKey('cue-master-weekly-v1');

function loadWeek(week: string): WeeklyState {
  const saved = readStore(storeKey());
  const fresh: WeeklyState = { week, progress: {}, seen: {}, bonus: false };
  if (!isRecord(saved) || saved.week !== week) return fresh;
  for (const [id, value] of Object.entries(isRecord(saved.progress) ? saved.progress : {})) fresh.progress[id] = count(value);
  for (const [id, value] of Object.entries(isRecord(saved.seen) ? saved.seen : {})) {
    if (Array.isArray(value)) fresh.seen[id] = [...new Set(value.filter((item): item is string => typeof item === 'string'))];
  }
  fresh.bonus = saved.bonus === true;
  return fresh;
}

const view = (state: WeeklyState, goals: Goal[], before?: WeeklyState) => goals.map(goal => {
  const progress = Math.min(goal.target, state.progress[goal.id] ?? 0);
  const completed = progress >= goal.target;
  return { id: goal.id, label: goal.label, progress, target: goal.target, completed,
    justCompleted: completed && before !== undefined && (before.progress[goal.id] ?? 0) < goal.target };
});

/** This week's goals and how far along each one is. */
export function weeklyProgress(date = new Date()) {
  return view(loadWeek(weekKey(date)), weeklyGoals(date));
}

/**
 * Adds a finished match to this week's goals; returns their state and any XP and chalk just earned.
 * `day` is the date of the Daily Table played, which the goal of distinct tables counts by.
 */
export function applyMatch(summary: MatchSummary, date = new Date(), day = localDay(date)) {
  const goals = weeklyGoals(date);
  const before = loadWeek(weekKey(date));
  // A JSON copy: the build targets older TV browsers that have no structuredClone.
  const state: WeeklyState = JSON.parse(JSON.stringify(before));
  for (const goal of goals) {
    const value = Math.max(0, goal.metric(summary) || 0);
    if (goal.kind === 'sum') state.progress[goal.id] = (state.progress[goal.id] ?? 0) + value;
    else if (goal.kind === 'best') state.progress[goal.id] = Math.max(state.progress[goal.id] ?? 0, value);
    else if (value && goal.distinct) {
      const seen = new Set(state.seen[goal.id] ?? []).add(goal.distinct(summary, day));
      state.seen[goal.id] = [...seen];
      state.progress[goal.id] = seen.size;
    }
  }
  const weekly = view(state, goals, before);
  const finished = weekly.filter(goal => goal.justCompleted).length;
  const bonus = !state.bonus && weekly.every(goal => goal.completed);
  state.bonus ||= bonus;
  writeStore(storeKey(), state);
  const xp: { label: string; amount: number }[] = [];
  if (finished) xp.push({ label: weeklyXpLabels.goal, amount: finished * weeklyGoalXp });
  if (bonus) xp.push({ label: weeklyXpLabels.bonus, amount: weeklyBonus.xp });
  return { goals: weekly, xp, chalk: bonus ? weeklyBonus.chalk : 0 };
}
