// Small deterministic helpers shared by the Daily Table and This week: every player who opens the
// game on the same local date (or in the same week) must get the same pick, offline.

const DAY = 86_400_000;

/** FNV-1a: a stable 32-bit hash of a string, used as a seed. */
export function hashString(text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: a tiny seeded generator returning numbers in [0, 1). */
export function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** The player's local calendar date as YYYY-MM-DD: days begin at local midnight, not UTC. */
export function localDay(date = new Date()) {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

export const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Whole days since 1970 for a YYYY-MM-DD date. Counted in UTC so daylight saving never skews it. */
export function dayIndex(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, date) / DAY);
}

/** Monday 0 … Sunday 6 for a YYYY-MM-DD date. */
export const weekday = (day: string) => (new Date(dayIndex(day) * DAY).getUTCDay() + 6) % 7;

/** ISO week of a YYYY-MM-DD date, e.g. 2026-W50: weeks start on Monday and belong to the year of their Thursday. */
export function isoWeek(day: string) {
  const thursday = (dayIndex(day) - weekday(day) + 3) * DAY;
  const year = new Date(thursday).getUTCFullYear();
  const week = 1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / DAY / 7);
  return year + '-W' + pad(week);
}

/** Reads a JSON store, or undefined when it is missing, unreadable or storage is blocked. */
export function readStore(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? undefined; }
  catch { return undefined; }
}

/** Writes a JSON store. Returns false when the browser could not save it. */
export function writeStore(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

/** A whole, non-negative count read from untrusted storage; anything else reads as 0. */
export const count = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0 ? value as number : 0;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Object.fromEntries (ES2019) for the older TV browsers the es2018 build still runs on: the build
 * rewrites syntax only, never adds missing built-ins.
 */
export function fromEntries<V>(entries: Iterable<readonly [string, V]>) {
  const object: Record<string, V> = {};
  for (const [key, value] of entries) object[key] = value;
  return object;
}
