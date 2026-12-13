// The arithmetic behind the result card's progression section, kept free of the DOM so the tests
// can check it: which calendar day a stored date means, how the level bar's fill splits across
// level-ups, and how many badges fit on a card held sideways.
import { levelInfo } from './progression';
import { isDay, localDay } from './seeded';

/**
 * A stored YYYY-MM-DD as a Date at local noon: no time zone or daylight-saving shift can move noon
 * to another day, so localDay() of the result is the date again. Undefined for a malformed date.
 */
export function dayAt(day: unknown) {
  if (!isDay(day)) return;
  const [year, month, date] = day.split('-').map(Number);
  const noon = new Date(year, month - 1, date, 12);
  return localDay(noon) === day ? noon : undefined;
}

/** One stretch of the level bar's fill: within `level`, from one fraction of it to another. */
export type LevelSegment = { level: number; from: number; to: number };

/**
 * The level bar filling from one lifetime XP total to another, one segment per level it passes
 * through: a level-up fills its level to 1 and the next level starts again from 0.
 */
export function levelSegments(xpBefore: number, xpAfter: number): LevelSegment[] {
  const start = levelInfo(xpBefore);
  const end = levelInfo(Math.max(xpBefore, xpAfter));
  const segments: LevelSegment[] = [];
  for (let level = start.level; level <= end.level; level++) {
    segments.push({
      level,
      from: level === start.level ? start.into / start.needed : 0,
      to: level === end.level ? end.into / end.needed : 1,
    });
  }
  return segments;
}

/**
 * Where the fill stands at `progress` (0..1) of the animation: the level shown and its fraction.
 * Each segment takes time in proportion to how much bar it fills, so the bar moves at one speed.
 */
export function levelFillAt(segments: LevelSegment[], progress: number) {
  const last = segments[segments.length - 1] ?? { level: 1, from: 0, to: 0 };
  const total = segments.reduce((sum, segment) => sum + segment.to - segment.from, 0);
  let left = Math.max(0, Math.min(1, progress)) * total;
  for (const segment of segments) {
    const span = segment.to - segment.from;
    if (left < span || segment === last) return { level: segment.level, fraction: segment.from + Math.min(span, left) };
    left -= span;
  }
  return { level: last.level, fraction: last.to };
}

/** The first `limit` badges and how many more there were, so a short screen still shows the card. */
export function visibleBadges<T>(badges: readonly T[], limit = 3) {
  const shown = badges.slice(0, limit);
  return { shown, more: badges.length - shown.length };
}
