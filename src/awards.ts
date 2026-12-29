// Google Play Games achievements and Game Stats, in the Android app only. Both are read off what the game keeps in
// localStorage, so the games never call this: measure() turns it into named lifetime numbers.
//
// Achievements take those as they are (setting steps or unlocking twice changes nothing), so what was done before this
// existed counts too. Stats must only be told what is new: the numbers already reported are kept in NOTED and the
// difference is sent; the first time, everything so far is only noted. Achievements are found by name, so there are no
// ids here. The names, goals and properties are those set up in Play Console: change one side and the other must follow.

import { experiences } from './experience';
import { isNative } from './platform';
import { profileSnapshot, statGames, type GameStats, type StatGame } from './progression';
import { fromEntries } from './seeded';

type Numbers = Record<string, number>;
/** name in Play Console, metric, goal */
export const ACHIEVEMENTS: [name: string, metric: string, goal: number][] = [
  ['Sharpshooter', 'pots', 50],
  ['Pot Hunter', 'pots', 1000],
  ['Winner\'s Circle', 'wins', 5],
  ['Club Champion', 'wins', 100],
  ['On a Roll', 'run', 5],
  ['Break Builder', 'snookerBreak', 50],
  ['Bank Artist', 'bank', 10],
  ['Kick Master', 'kick', 5],
  ['Combo Wizard', 'combo', 5],
  ['Long Range', 'long', 25],
  ['Power Breaker', 'powerBreak', 1],
  ['Run-Out', 'clearance', 1],
  ['All-Rounder', 'allRounder', 1],
  ['Daily Regular', 'dailies', 15],
  ['Rush Hour', 'rush', 1500],
  ['Golden Touch', 'golden', 1],
];
/** property of the playResult event, metric, and whether it is a best ever instead of adding up */
export const STATS: [property: string, metric: string, peak: boolean][] = [
  ['matchesWon', 'wins', false],
  ['ballsPotted', 'pots', false],
  ['trickShots', 'tricks', false],
  ['bestRun', 'run', true],
  ['bestRush', 'rush', true],
];
/** The metric shown as the player's progress. */
export const PROGRESS = 'level';

/** Lifetime numbers over all four worlds. Only what is earned by playing: nothing here may move with a purchase or an ad. */
export function measure(_shelf?: unknown): Numbers {
  const worlds = experiences.map(world => profileSnapshot(new Date(), world)), all = worlds.map(world => world.totals);
  const sum = (of: (total: GameStats) => number) => all.reduce((n, total) => n + of(total), 0), best = (of: (total: GameStats) => number) => Math.max(0, ...all.map(of));
  const shot = (kind: 'bank' | 'kick' | 'combo' | 'long' | 'break') => sum(total => total.highlights[kind]);
  const wonAt = (game: StatGame) => worlds.some(world => world.games[game].wins > 0);
  return {
    pots: sum(t => t.pots), wins: sum(t => t.wins), run: best(t => t.bestRun), rush: best(t => t.bestRush), dailies: sum(t => t.dailyPlayed),
    snookerBreak: Math.max(0, ...worlds.map(world => world.games.snooker.bestBreak)),
    bank: shot('bank'), kick: shot('kick'), combo: shot('combo'), long: shot('long'), powerBreak: shot('break'), tricks: shot('bank') + shot('kick') + shot('combo'),
    clearance: sum(t => t.specials.clearance ?? 0), golden: sum(t => t.specials['golden-break'] ?? 0),
    allRounder: statGames.every(wonAt) ? 1 : 0, level: Math.max(...worlds.map(world => world.level.level)),
  };
}

/** What the playResult event says when the numbers went from `was` to `now`; null when nothing is new. */
export function fresh(was: Numbers, now: Numbers): Numbers | null {
  if (!STATS.some(([, m]) => (now[m] ?? 0) > (was[m] ?? 0))) return null;
  return fromEntries(STATS.map(([p, m, peak]) => [p, peak ? now[m] ?? 0 : Math.max(0, (now[m] ?? 0) - (was[m] ?? 0))]));
}

// ---------------------------------------------------------------- the app

interface Known { id: string; name: string; incremental: boolean; steps: number; unlocked: boolean }
const here = isNative && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
async function call<T>(command: string, args?: Record<string, unknown>) {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>('plugin:play-games|' + command, args);
}
const status = () => call<{ signedIn: boolean }>('status'), achievements = () => call<{ list: Known[] }>('achievements');
const award = (o: { id: string; steps?: number }) => call<void>('award', o), record = (o: { result: Numbers; progress: number }) => call<void>('record', o);
const leftAccount = () => localStorage.getItem('cue-master-cloud-signed-out') === '1';

/** What has been reported so far, on this device. */
const NOTED = 'cue-master-cloud-awards';
let known: Map<string, Known> | null = null, sentProgress = -1, busy = false;

function noted(): Numbers | null {
  try { const v = JSON.parse(localStorage.getItem(NOTED) ?? 'null') as Numbers | null; return v && typeof v === 'object' ? v : null; } catch { return null; }
}

/** Tells Play Games what has changed. Never throws; whatever does not get through goes another time. */
export async function reportAwards() {
  if (!here || busy || leftAccount()) return;
  busy = true;
  try {
    if (!(await status()).signedIn) return;
    const now = measure(localStorage), was = noted(), result = was && fresh(was, now), progress = now[PROGRESS] ?? 0;
    if (result || progress !== sentProgress) { await record({ result: result ?? {}, progress }); sentProgress = progress; }
    const next = fromEntries(STATS.map(([, m]) => [m, now[m] ?? 0]));
    if (JSON.stringify(next) !== JSON.stringify(was)) localStorage.setItem(NOTED, JSON.stringify(next)); // also where a number fell: after a reset, counting goes on from there
    if (!known?.size) known = new Map((await achievements()).list.map((a) => [a.name, a]));
    for (const [name, metric, goal] of ACHIEVEMENTS) {
      const a = known.get(name), steps = Math.min(goal, Math.floor(now[metric] ?? 0)); if (!a || a.unlocked) continue;
      if (a.incremental ? steps > a.steps : steps >= goal) { await award(a.incremental ? { id: a.id, steps } : { id: a.id }); a.steps = steps; a.unlocked = steps >= goal; }
    }
  } catch (e) { console.warn('Play Games: progress not reported.', e); } finally { busy = false; }
}

/** Call when another save is brought in from the account: what it holds was reported by the device it was played on. */
export function forgetAwards() { try { localStorage.removeItem(NOTED); } catch { /* private mode */ } }
