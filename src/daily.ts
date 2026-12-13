// The Daily Table: one challenge shot per local date, the same for every player. A seed from the
// date picks a challenge of the day's tier and one of four mirror images of its layout. Both tables
// are symmetric across both axes (pockets and cushions, physics.ts configureTable), and challenge
// layouts place every ball themselves, so a mirrored shot plays exactly like the designed one.
// Snooker's baulk line and spots are never used by a challenge, so snooker mirrors both ways too.
import { worldKey } from './experience';
import { challenges, type ChallengeTier } from './challenges';
import { count, dayIndex, fromEntries, hashString, isDay, isRecord, localDay, mulberry32, readStore, weekday, writeStore } from './seeded';

const firstDaily = dayIndex('2026-01-01');
const keepDays = 60;

/** Daily #1 is 1 January 2026 (local date). */
export const dailyNumber = (date = new Date()) => dayIndex(localDay(date)) - firstDaily + 1;

/** Monday to Wednesday Rookie, Thursday and Friday Pro, the weekend Master. */
export const dailyTier = (date = new Date()): ChallengeTier => {
  const day = weekday(localDay(date));
  return day < 3 ? 'Rookie' : day < 5 ? 'Pro' : 'Master';
};

export function dailyFor(date = new Date()) {
  const day = localDay(date);
  const number = dailyNumber(date);
  const game = number % 2 ? 'pool' as const : 'snooker' as const;
  const tier = dailyTier(date);
  const random = mulberry32(hashString(day));
  const pool = challenges.filter(challenge => challenge.game === game && challenge.tier === tier);
  const challenge = pool[Math.floor(random() * pool.length)];
  const symmetry = Math.floor(random() * 4);
  const transform = { mirrorX: Boolean(symmetry & 1), mirrorZ: Boolean(symmetry & 2) };
  return {
    date: day, number, game, tier,
    challengeId: challenge.id, title: challenge.title, objective: challenge.objective,
    attempts: challenge.attempts, timeLimit: challenge.timeLimit,
    transform,
    layout: challenge.layout.map(([index, x, z]) =>
      [index, transform.mirrorX ? -x : x, transform.mirrorZ ? -z : z] as [number, number, number]),
  };
}

type DayResult = { official: number; best: number; attempts: number };
const storeKey = () => worldKey('cue-master-daily-v1');

function loadDays(): Record<string, DayResult> {
  const saved = readStore(storeKey());
  const days: Record<string, DayResult> = {};
  for (const [day, entry] of Object.entries(isRecord(saved) && isRecord(saved.days) ? saved.days : {})) {
    if (!isDay(day) || !isRecord(entry) || !count(entry.attempts)) continue;
    const official = Math.min(3, count(entry.official));
    days[day] = { official, best: Math.max(official, Math.min(3, count(entry.best))), attempts: count(entry.attempts) };
  }
  return days;
}

/** How today's table has gone: the official (first) result, the best practice result and attempts. */
export function dailyState(date = new Date()) {
  const entry = loadDays()[localDay(date)];
  return entry ? { played: true, ...entry } : { played: false, official: 0, best: 0, attempts: 0 };
}

/**
 * Records one attempt (0 stars when failed). The first attempt of the day is official; replays only
 * raise the practice best. `improved` is true when the best went up.
 */
export function recordDaily(date: Date, stars: number) {
  const day = localDay(date);
  const days = loadDays();
  const earned = Math.min(3, count(Math.round(stars)));
  const entry = days[day];
  const official = !entry;
  const best = Math.max(entry?.best ?? 0, earned);
  days[day] = { official: entry?.official ?? earned, best, attempts: (entry?.attempts ?? 0) + 1 };
  // The last 60 calendar days, not the last 60 days played: an occasional player's old days go too.
  const kept = Object.keys(days).filter(key => dayIndex(key) > dayIndex(day) - keepDays);
  writeStore(storeKey(), { days: fromEntries(kept.map(key => [key, days[key]])) });
  return { official, improved: best > (entry?.best ?? 0), stars: earned, best };
}

/** The spoiler-free share line. Pass t as `format` to translate it. */
export const shareTemplate = 'Cue Master Daily #{number} · {stars} · {world}';
export function shareText(date: Date, stars: number, worldName: string,
  format = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name) => String(values[name]))) {
  const earned = Math.min(3, count(Math.round(stars)));
  return format(shareTemplate, { number: dailyNumber(date), stars: '★'.repeat(earned) + '☆'.repeat(3 - earned), world: worldName });
}
