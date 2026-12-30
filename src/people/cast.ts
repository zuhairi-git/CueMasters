// Everybody by key, and what the worker calls: see src/people/contract.ts. A key names a rival by world and seat from 0, a
// member by position and tone from 1, or the robot.
import type { DrawPerson, Use } from './contract';
import type { Person } from './types';
import type { Clay } from './engine/portrait';
import { presets, sculpt, show } from './engine/portrait';
import { stock } from './kit/fabric';
import { clothes } from './kit/clothes';
import { hair, beard } from './kit/hair';
import { hat, glasses } from './kit/hats';
import { season } from './kit/season';
import { newcomers, outfitOf } from './outfits';
import { clad } from './figures';
import { premium } from './premium';
import { arena } from './arena';
import { neon } from './neon';
import { members, worn } from './club';
import { hollow } from './hollow';
import { robot } from './robot';
import { globe } from './globe';
import { carded, facing } from './duel';

stock(clothes);
stock({ hair, beard });
stock({ hat, glasses });
stock(season);

const rivals: Record<string, Person[]> = { premium, arena, neon }, tones = 6;
/** The person of a key, and `who` it is whatever the tone; undefined when there is no sculpture. "-wear-3" after it is the third outfit. */
function find(key: string, use?: Use) {
  const w = /^(.+)-wear-([1-9]\d?)$/.exec(key), base = plain(w ? w[1] : key); if (!base) return undefined;
  if (!w && use !== 'figure') return base;
  const o = outfitOf(base.who, w ? +w[2] - 1 : 0); if (!o) return undefined;
  if (use !== 'figure' && w![2] === '1') return base;
  return { who: base.who + '/' + (w ? w[2] : 1), S: clad(base.S, o.outfit, use === 'figure' ? o.figure.shape : undefined) };
}
function plain(key: string): { who: string; S: Person } | undefined {
  if (key === 'robot') return { who: key, S: robot };
  if (key === 'globe') return { who: key, S: globe };
  const guest = /^hollow-(\d)$/.exec(key); if (guest) return { who: key, S: hollow[+guest[1]] };
  // A newcomer has one skin, their own, whatever the tone.
  const late = /^member-(\d\d)-tone-[1-6]$/.exec(key), as = late && newcomers[+late[1] - 25]; if (as) return plain(as);
  const m = /^(?:(premium|arena|neon)-([0-4])|(member-\d+)-tone-(\d))$/.exec(key); if (!m) return undefined;
  if (m[1]) return { who: key, S: rivals[m[1]][+m[2]] };
  const S = Object.prototype.hasOwnProperty.call(members, m[3]) ? members[m[3]] : undefined, tone = +m[4];
  return S && tone >= 1 && tone <= tones ? { who: m[3], S: worn(S, tone - 1) } : undefined;
}
export const has = (key: string): boolean => !!find(key);

/** The one person last made: another use of them is cheap, and another tone too when the engine can lend it the shape (the third argument of `sculpt`). */
let last: (Clay & { who: string; key: string; posed: number }) | undefined;
export const portrait: DrawPerson = (key, width, preset, { use }) => {
  const found = find(key, use), S = !found ? undefined : use === 'poster' ? facing(found.S, key) : use === 'card' ? carded(found.S, key) : key === 'globe' ? undefined : found.S; if (!found || !S) throw new Error('No sculpture of ' + key);
  const { who } = found, level = presets[preset], t = performance.now(), posed = use === 'poster' ? 1 : use === 'figure' ? 2 : use === 'card' ? 3 : 0;
  if (!last || last.key !== key || last.level !== level || last.posed !== posed) {
    const like = last && last.who === who && last.posed === posed && last.level === level ? last : undefined;
    last = undefined;
    last = Object.assign(sculpt(S, level, like), { who, key, posed });
  }
  const made = performance.now() - t, { body, face, blink, region, ms } = show(last, use, width);
  return { body, face, blink, region, ms: [Math.round(made), ...ms] };
};
