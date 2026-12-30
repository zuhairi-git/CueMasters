// People from head to foot: somebody of the club, or a guest, in an outfit.
import type { Made, Person } from './types';
import type { Wear, Wearer } from './kit/fabric';
import type { Legs, Shape, Shoes } from './kit/lower';
import { near } from './engine/clay';
import { FORK, WAIST, WRIST } from './engine/whole';
import { dressed, fitting, wearer } from './kit/fabric';
import { bootOf, hands, legs, shoes } from './kit/lower';

/** An outfit: what is worn above, how low it hangs, and what is worn below. */
export interface Outfit { /** The top goes into the trousers, so that a belt shows. */ tucked?: boolean; top?: Wear['top']; coat?: Wear['coat']; with?: Wear['with']; hem?: number; coatHem?: number; legs?: Legs; shoes?: Shoes; gloves?: string; /** For somebody who is never seen without a hood: its colour, that of the garment it belongs to. */ hood?: string }

const above = ({ hat, hair, beard, glasses, ear, eye }: Wear): Wear => ({ hat, hair, beard, glasses, ear, eye });
/** The hood they always wear, in another colour. */
const hoodOf = ({ hat }: Wear, c: string): Wear['hat'] => ['hood', { ...(Array.isArray(hat) ? hat[1] as object : {}), c }];
/** The same person, head and all, in other clothes: as a bust, or from head to foot in the shape `whole`. An outfit without a top or a coat leaves on what they wear. */
export function clad(S: Person & { wear?: Wear }, o: Outfit, whole?: Shape): Person {
  const keeps = !o.top && !o.coat, y = S.body.y ?? -.4, held = ['cue', 'grip', 'belt', 'baton'];
  const extras = [S.wear?.with ?? []].flat() as (string | [string, object?])[], flat = extras.length === 2 && typeof extras[0] === 'string' && typeof extras[1] === 'object' && !Array.isArray(extras[1]);
  const mine = (flat ? [extras as unknown as [string, object]] : extras).filter(e => !whole || !held.includes(typeof e === 'string' ? e : e[0]));
  let made: Person = S;
  if (S.wear) {
    const wear = keeps ? { ...S.wear, with: mine } : { ...above(S.wear), ...(o.hood ? { hat: hoodOf(S.wear, o.hood) } : {}), top: o.top, coat: o.coat, with: o.with } as Wear;
    made = { ...dressed({ ...S, open: false, dress: undefined, after: undefined }, wear), after: S.after };
  } else if (!keeps) {
    // Somebody dressed by hand keeps what is on the head; the rest comes from the wardrobe.
    const own = S.dress as Person['dress'], rest = dressed({ ...S, open: false, dress: undefined, after: undefined }, { top: o.top, coat: o.coat, with: o.with } as Wear), put = rest.dress as Person['dress'];
    made = { ...rest, after: S.after, dress(add, head, me) { put?.call(this, add, head, me); own?.call(this, () => undefined, head, me); } };
  }
  if (!whole) return made;
  const dress = made.dress, W = { under: FORK + .3, cuff: y - WRIST, ...whole, hem: o.coat || keeps && (S.wear?.coat || !S.wear) ? o.coatHem ?? FORK + .1 : o.tucked ? WAIST - .04 : o.hem ?? FORK + .16 };
  return {
    ...made, whole: W, pose: { ...S.pose, body: (S.pose?.body ?? 0) * .6, lift: 0 },
    dress(add, head, me: Made) {
      near.id++; fitting.last = undefined; dress?.call(this, add, head, me); const F = (fitting.last ?? wearer(me, add, head)) as Wearer;
      const open = o.tucked || !!o.coat || keeps && !!S.wear?.coat; legs(F, whole, open ? o.legs : { ...o.legs, belt: null }, { top: open ? WAIST : W.hem + .14, hem: open ? 9 : W.hem, boot: bootOf(o.shoes?.kind) }); shoes(F, whole, o.shoes); hands(F, o.gloves);
    },
  };
}
