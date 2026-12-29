// Everybody by key, and what the worker calls: see src/people/contract.ts. A key names a rival by world and seat from 0, a
// member by position and tone from 1, or the robot.
import type { DrawPerson } from './contract';
import type { Person } from './types';
import type { Clay } from './engine/portrait';
import { presets, sculpt, show } from './engine/portrait';
import { stock } from './kit/fabric';
import { clothes } from './kit/clothes';
import { hair, beard } from './kit/hair';
import { hat, glasses } from './kit/hats';
import { premium } from './premium';
import { arena } from './arena';
import { neon } from './neon';
import { members, worn } from './club';
import { robot } from './robot';
import { facing } from './duel';

stock(clothes);
stock({ hair, beard });
stock({ hat, glasses });

const rivals: Record<string, Person[]> = { premium, arena, neon }, tones = 6;
/** The person of a key, and `who` it is whatever the tone; undefined when there is no sculpture. */
function find(key: string) {
  if (key === 'robot') return { who: key, S: robot };
  const m = /^(?:(premium|arena|neon)-([0-4])|(member-\d+)-tone-(\d))$/.exec(key); if (!m) return undefined;
  if (m[1]) return { who: key, S: rivals[m[1]][+m[2]] };
  const S = Object.prototype.hasOwnProperty.call(members, m[3]) ? members[m[3]] : undefined, tone = +m[4];
  return S && tone >= 1 && tone <= tones ? { who: m[3], S: worn(S, tone - 1) } : undefined;
}
export const has = (key: string): boolean => !!find(key);

/** The one person last made: another use of them is cheap, and another tone too when the engine can lend it the shape (the third argument of `sculpt`). */
let last: (Clay & { who: string; key: string; posed: boolean }) | undefined;
export const portrait: DrawPerson = (key, width, preset, { use }) => {
  const found = find(key), S = found && use === 'poster' ? facing(found.S, key) : found?.S; if (!found || !S) throw new Error('No sculpture of ' + key);
  const { who } = found, level = presets[preset], t = performance.now(), posed = use === 'poster';
  if (!last || last.key !== key || last.level !== level || last.posed !== posed) {
    const like = last && last.who === who && last.posed === posed && last.level === level ? last : undefined;
    last = undefined;
    last = Object.assign(sculpt(S, level, like), { who, key, posed });
  }
  const made = performance.now() - t, { body, face, blink, region, ms } = show(last, use, width);
  return { body, face, blink, region, ms: [Math.round(made), ...ms] };
};
