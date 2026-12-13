// Accolades: long goals broken into bronze, silver and gold steps, each read from the profile.
// Only a type comes from progression, so this module loads on its own and progression can use it.
import type { ProfileSnapshot } from './progression';

export const accoladeTiers = ['bronze', 'silver', 'gold'] as const;
export type AccoladeTier = typeof accoladeTiers[number];

type Accolade = {
  id: string;
  title: string;
  /** Shown with t(description, { target }) for the next tier still to reach. */
  description: string;
  tiers: [number, number, number];
  metric: (profile: ProfileSnapshot) => number;
  /** Hidden accolades show only their hint until a tier is earned. */
  hidden?: boolean;
  hint?: string;
};

export const accolades: Accolade[] = [
  { id: 'sharpshooter', title: 'Sharpshooter', description: 'Balls potted: {target}', tiers: [50, 250, 1000], metric: p => p.totals.pots },
  { id: 'winners-circle', title: "Winner's Circle", description: 'Matches won: {target}', tiers: [5, 25, 100], metric: p => p.totals.wins },
  { id: 'on-a-roll', title: 'On a Roll', description: 'Balls in one visit: {target}', tiers: [3, 5, 8], metric: p => p.totals.bestRun },
  { id: 'break-builder', title: 'Break Builder', description: 'Snooker break: {target}', tiers: [20, 50, 100], metric: p => p.games.snooker.bestBreak },
  { id: 'bank-artist', title: 'Bank Artist', description: 'Bank shots potted: {target}', tiers: [1, 10, 40], metric: p => p.totals.highlights.bank },
  { id: 'kick-master', title: 'Kick Master', description: 'Kick shots potted: {target}', tiers: [1, 5, 20], metric: p => p.totals.highlights.kick },
  { id: 'combo-wizard', title: 'Combo Wizard', description: 'Combinations potted: {target}', tiers: [1, 5, 20], metric: p => p.totals.highlights.combo },
  { id: 'long-range', title: 'Long Range', description: 'Long pots: {target}', tiers: [5, 25, 100], metric: p => p.totals.highlights.long },
  { id: 'power-breaker', title: 'Power Breaker', description: 'Breaks with three or more balls down: {target}', tiers: [1, 5, 20], metric: p => p.totals.highlights.break },
  { id: 'run-out', title: 'Run-Out', description: 'Racks won with a clearance: {target}', tiers: [1, 5, 15], metric: p => p.totals.specials.clearance ?? 0 },
  { id: 'all-rounder', title: 'All-Rounder', description: 'Wins in each of the three games: {target}', tiers: [1, 5, 20],
    metric: p => Math.min(p.games.pool.wins, p.games.nineball.wins, p.games.snooker.wins) },
  { id: 'daily-regular', title: 'Daily Regular', description: 'Daily Tables played: {target}', tiers: [3, 15, 50], metric: p => p.totals.dailyPlayed },
  { id: 'devoted', title: 'Devoted', description: 'Longest play streak: {target} days', tiers: [3, 7, 30], metric: p => p.streak.longest },
  { id: 'rush-hour', title: 'Rush Hour', description: 'Pocket Rush score: {target}', tiers: [500, 1500, 4000], metric: p => p.totals.bestRush },
  { id: 'rising-star', title: 'Rising Star', description: 'Reach Cue Level {target}', tiers: [5, 15, 30], metric: p => p.level.level },
  { id: 'golden-touch', title: 'Golden Touch', description: 'Golden breaks: {target}', tiers: [1, 3, 10], metric: p => p.totals.specials['golden-break'] ?? 0,
    hidden: true, hint: 'Something lucky happens on the break' },
];

/**
 * Every accolade with its value, the highest tier earned, the next target and the fraction of the way
 * to it, closest to done first (finished golds last). Unearned hidden ones keep their title and
 * description back and show the hint.
 */
export function accoladeProgress(profile: ProfileSnapshot) {
  return accolades.map(accolade => {
    const value = Math.max(0, accolade.metric(profile) || 0);
    const earned = accolade.tiers.filter(target => value >= target).length;
    const tier: AccoladeTier | null = earned ? accoladeTiers[earned - 1] : null;
    const next = earned < 3 ? accolade.tiers[earned] : null;
    const from = earned ? accolade.tiers[earned - 1] : 0;
    const fraction = next === null ? 1 : Math.max(0, Math.min(1, (value - from) / (next - from)));
    const secret = Boolean(accolade.hidden) && !earned;
    return {
      id: accolade.id,
      title: secret ? '' : accolade.title,
      description: secret ? accolade.hint! : accolade.description,
      hidden: secret,
      value, tier, next, target: next ?? accolade.tiers[2], fraction, tiers: accolade.tiers,
    };
  }).sort((a, b) => (a.next === null ? 1 : 0) - (b.next === null ? 1 : 0) || Number(a.hidden) - Number(b.hidden) || b.fraction - a.fraction);
}

/** Tiers reached between two progress lists, one entry per tier (a jump of two tiers lists both). */
export function newTiers(before: ReturnType<typeof accoladeProgress>, after: ReturnType<typeof accoladeProgress>) {
  const earned = (tier: AccoladeTier | null) => tier ? accoladeTiers.indexOf(tier) + 1 : 0;
  return after.flatMap(entry => {
    const was = earned(before.find(old => old.id === entry.id)?.tier ?? null);
    const title = accolades.find(accolade => accolade.id === entry.id)!.title;
    return accoladeTiers.slice(was, earned(entry.tier)).map(tier => ({ id: entry.id, title, tier }));
  });
}
