// Ten outfits for everybody: their own clothes first, then nine for the seasons. The shop and the sculptures both read this list.
import type { Outfit } from './figures';
import { outfitNames } from './outfit-names';
import type { Legs, Shape } from './kit/lower';

export { outfitNames } from './outfit-names';
export const outfitCount = outfitNames.length;

/** Colours that go together: the main one, a second one, a pale one, a dark one and one that stands out. */
type Palette = readonly [main: string, second: string, pale: string, dark: string, accent: string];
const palettes: readonly Palette[] = [
  ['#c2395a', '#2f5f8f', '#f6e6e0', '#27304a', '#e8b84a'], ['#2f7f74', '#d98a3c', '#f1ead8', '#2b3a3c', '#d8505a'], ['#4a6fc0', '#e0b04a', '#eef0f4', '#232c48', '#d8604a'],
  ['#d9853b', '#3d6a58', '#f6ecd8', '#3a2c26', '#4f8fb0'], ['#7a5aa8', '#4fa38c', '#f0e9f4', '#2c2744', '#eab64e'], ['#5c8a4a', '#b5533c', '#f3efdc', '#2e3a2a', '#e2b43e'],
  ['#c8574a', '#4a7f9c', '#f5ede2', '#2d2f3e', '#8fb86a'], ['#3a8fb0', '#e07a5a', '#eef4f2', '#1f3448', '#f0c35a'], ['#b8475f', '#6a8a52', '#f7ebe6', '#3a2330', '#d9a94a'],
  ['#d6a43a', '#5a4a8c', '#f8f1dc', '#33293c', '#3f8f86'], ['#8a5a3c', '#3f7a8a', '#f2e8d8', '#33261f', '#cf5a48'], ['#46506a', '#c96a4a', '#e9ecf0', '#1f2433', '#7fb0a0'], ['#e0708a', '#3f6f9f', '#fbeef0', '#35304c', '#62a886'],
];
const tint = (c: string, k: number) => '#' + [1, 3, 5].map(i => Math.round(Math.min(255, k > 1 ? parseInt(c.slice(i, i + 2), 16) + (255 - parseInt(c.slice(i, i + 2), 16)) * (k - 1) : parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');

type Cut = (p: Palette, woman: boolean) => Outfit;
const jeans = (c: string, o: Legs = {}): Legs => ({ c, print: 'denim', ...o }), leather = '#6b4128', sole = '#2e231e';
/** Three cuts for each season's outfit; who gets which is worked out from their place in the club. */
const cuts: readonly (readonly Cut[])[] = [
  [ // April Showers
    ([m, , l, d]) => ({ coat: ['raincoat', { c: m, under: l }], coatHem: -2.15, legs: jeans('#3c5a86', { kind: 'slim' }), shoes: { kind: 'wellington', c: d, sole: tint(d, .7) } }),
    ([, s, l, , a]) => ({ coat: ['raincoat', { c: a, under: { tee: l } }], legs: { c: s, kind: 'cuffed' }, shoes: { kind: 'wellington', c: s, sole: tint(s, .6) } }),
    ([m, s, l, d]) => ({ coat: ['trench', { c: '#c9a876', under: { shirt: l, tie: { c: m } } }], coatHem: -2.45, legs: { c: d }, shoes: { kind: 'boot', c: s, sole } }),
  ],
  [ // Garden Party
    ([m, s, l], w) => w ? { tucked: true, top: ['blouse', { c: l, trim: m, button: m }], legs: { kind: 'long', c: m, print: 'floral', ink: l, belt: s }, shoes: { kind: 'loafer', c: s, sole } }
      : { coat: ['waistcoat', { c: m, shirt: l, under: { bow: { c: s } } }], coatHem: -1.5, legs: { c: '#cdb48c' }, shoes: { kind: 'loafer', c: leather, sole } },
    ([m, s, l, d]) => ({ coat: ['cardigan', { c: s, under: { tee: l } }], legs: { kind: 'slim', c: m, print: 'cord' }, shoes: { kind: 'trainer', c: l, lace: d } }),
    ([m, s, l], w) => w ? { coat: ['cardigan', { c: l, under: { tee: m } }], coatHem: -1.58, legs: { kind: 'skirt', c: s, print: 'dots', ink: l }, shoes: { kind: 'loafer', c: m, sole } }
      : { tucked: true, top: ['crew', { c: m, shirt: l }], legs: { kind: 'cuffed', c: '#d8c39c' }, shoes: { kind: 'loafer', c: s, sole } },
  ],
  [ // Beach Break
    ([m, s, l, , a]) => ({ top: ['tshirt', { c: l, print: 'stripe', ink: m, trim: m }], legs: { kind: 'shorts', c: s }, shoes: { kind: 'sandal', c: a, sole: '#c9a071' } }),
    ([m, s, l, d]) => ({ top: ['tshirt', { c: m, print: 'floral', ink: l }], legs: { kind: 'shorts', c: l, print: 'stripe', ink: s }, shoes: { kind: 'sandal', c: d, sole: '#c9a071' } }),
    ([m, s, l, , a], w) => w ? { tucked: true, top: ['tshirt', { c: a }], legs: { kind: 'long', c: s, print: 'floral', ink: l, belt: null }, shoes: { kind: 'sandal', c: leather, sole: '#c9a071' } }
      : { top: ['tshirt', { c: a, trim: l }], legs: { kind: 'shorts', c: m, print: 'check', ink: l }, shoes: { kind: 'sandal', c: leather, sole: '#c9a071' } },
  ],
  [ // Summer League
    ([m, s, l], w) => ({ tucked: true, top: ['blouse', { c: m, trim: l, button: l }], legs: w ? { kind: 'skirt', c: l, belt: s } : { kind: 'shorts', c: l, belt: s }, shoes: { kind: 'trainer', c: '#ffffff', sole: m, sock: l } }),
    ([m, s, l, d]) => ({ top: ['tshirt', { c: s, trim: l }], legs: { kind: 'joggers', c: d }, shoes: { kind: 'trainer', c: m, sole: l } }),
    ([m, s, l], w) => ({ tucked: true, top: ['blouse', { c: l, trim: s, button: s }], legs: w ? { kind: 'skirt', c: m, print: 'check', ink: l } : { kind: 'slim', c: m }, shoes: { kind: 'trainer', c: s, sole: l } }),
  ],
  [ // Falling Leaves
    ([m, s, l]) => ({ coat: ['overdue', { c: '#b48067', under: { roll: l } }], coatHem: -2.5, legs: jeans('#33496e'), shoes: { kind: 'boot', c: leather, sole }, with: ['scarf', { c: m, stripe: s }] }),
    ([m, , l, d]) => ({ coat: ['shop', { c: '#4a6c9c', under: l }], coatHem: -1.55, legs: { c: d, print: 'cord' }, shoes: { kind: 'boot', c: m, sole } }),
    ([m, s, l]) => ({ coat: ['varsity', { c: m, sleeves: l, rib: l, stripe: s, patch: s, under: l }], coatHem: -1.52, legs: jeans('#3c5a86', { kind: 'cuffed' }), shoes: { kind: 'trainer', c: s } }),
  ],
  [ // Harvest Fair
    ([m, s, l, d]) => ({ top: ['striped', { c: d, stripes: [m, l, s], shirt: l, both: true }], legs: { c: '#8a6a44', print: 'cord' }, shoes: { kind: 'boot', c: leather, sole } }),
    ([m, s, l], w) => w ? { top: ['crew', { c: m, shirt: null }], hem: -1.5, legs: { kind: 'skirt', c: s, print: 'check', ink: l, tights: '#3a2c30' }, shoes: { kind: 'boot', c: leather, sole } }
      : { coat: ['waistcoat', { c: s, shirt: l, under: { tie: { c: m } } }], coatHem: -1.5, legs: { c: '#5a4632', print: 'check', ink: '#7d6547' }, shoes: { kind: 'boot', c: leather, sole } },
    ([m, , , d, a]) => ({ top: ['hoodie', { c: a, lining: m, cord: '#f3ece0' }], legs: jeans('#2f4668', { kind: 'cuffed' }), shoes: { kind: 'boot', c: d, sole } }),
  ],
  [ // First Snow
    ([m, s, l, d]) => ({ coat: ['puffer', { c: m, under: l }], coatHem: -1.58, legs: { kind: 'slim', c: d }, shoes: { kind: 'snow', c: s, sole }, gloves: s, with: ['scarf', { c: l, stripe: s }] }),
    ([m, s, l, d]) => ({ coat: ['puffer', { c: s, under: { tee: l } }], coatHem: -2.3, legs: { kind: 'slim', c: d }, shoes: { kind: 'snow', c: '#d9d2c6', sole }, gloves: m }),
    ([m, s, l]) => ({ coat: ['puffer', { c: '#e9e4da', lining: m, under: l }], coatHem: -1.58, legs: { c: m }, shoes: { kind: 'snow', c: m, sole }, gloves: m, with: ['scarf', { c: s }] }),
  ],
  [ // Winter Walk
    ([m, s, l, d]) => ({ coat: ['parka', { c: d, under: { roll: l } }], coatHem: -2.3, legs: jeans('#33496e'), shoes: { kind: 'snow', c: leather, sole }, gloves: m, with: ['scarf', { c: m, stripe: s }] }),
    ([m, s, , d]) => ({ coat: ['greatcoat', { c: s, lapel: d }], coatHem: -2.55, legs: { c: d }, shoes: { kind: 'boot', c: '#2a2226', sole }, gloves: d, with: ['scarf', { c: m }] }),
    ([m, s, l, d]) => ({ coat: ['sheepskin', { c: '#8a5638', under: { roll: l } }], coatHem: -1.62, legs: { c: d, print: 'cord' }, shoes: { kind: 'snow', c: s, sole }, gloves: m }),
  ],
  [ // Final Night
    ([m, , , d]) => ({ coat: ['dinner', { c: d, lapel: tint(d, 1.18), under: { shirt: '#f8f3ea', bow: { c: m } } }], coatHem: -1.72, legs: { c: d, belt: null }, shoes: { kind: 'oxford', c: '#17151a', sole } }),
    ([m, s, , d]) => ({ coat: ['lounge', { c: m, lapel: tint(m, .82), under: { shirt: '#f8f3ea', tie: { c: s } } }], coatHem: -1.76, legs: { c: d, belt: null }, shoes: { kind: 'oxford', c: '#17151a', sole } }),
    ([m, s, l, d], w) => w ? { coat: ['frontrow', { c: m, cut: 'shawl', under: { roll: l } }], coatHem: -1.66, legs: { kind: 'long', c: m, belt: null }, shoes: { kind: 'oxford', c: s, sole } }
      : { coat: ['tails', { c: d, vest: l }], coatHem: -1.72, legs: { c: d, belt: null }, shoes: { kind: 'oxford', c: '#17151a', sole } },
  ],
];

/** Who is never seen without a hood. It must belong to what they wear, so they have cuts of their own, and every one has a hood in its own colour. */
const hooded: readonly string[] = ['hollow-5', 'hollow-7', 'neon-3'];
const hoods: readonly ((p: Palette) => Outfit)[] = [
  ([m, , l, d]) => ({ hood: m, coat: ['raincoat', { c: m, under: l }], coatHem: -2.15, legs: jeans('#3c5a86', { kind: 'slim' }), shoes: { kind: 'wellington', c: d, sole: tint(d, .7) } }),
  ([, s, l]) => ({ hood: s, top: ['hoodie', { c: s, lining: s, cord: l }], legs: { kind: 'cuffed', c: '#d8c39c' }, shoes: { kind: 'loafer', c: leather, sole } }),
  ([m, s, l, , a]) => ({ hood: a, top: ['tshirt', { c: a, trim: a }], legs: { kind: 'shorts', c: m, print: 'check', ink: l }, shoes: { kind: 'sandal', c: s, sole: '#c9a071' } }),
  ([m, s, l, d]) => ({ hood: s, top: ['tshirt', { c: s, trim: s }], legs: { kind: 'joggers', c: d }, shoes: { kind: 'trainer', c: m, sole: l } }),
  ([m, , , d]) => ({ hood: m, coat: ['shop', { c: '#4a6c9c', under: m }], coatHem: -1.55, legs: { c: d, print: 'cord' }, shoes: { kind: 'boot', c: leather, sole } }),
  ([, , l, d, a]) => ({ hood: a, top: ['hoodie', { c: a, lining: a, cord: l }], legs: jeans('#2f4668', { kind: 'cuffed' }), shoes: { kind: 'boot', c: d, sole } }),
  ([m, s, l, d]) => ({ hood: s, coat: ['puffer', { c: s, under: { tee: l } }], coatHem: -1.58, legs: { kind: 'slim', c: d }, shoes: { kind: 'snow', c: '#d9d2c6', sole }, gloves: m }),
  ([m, , l, d]) => ({ hood: d, coat: ['parka', { c: d, under: { roll: l } }], coatHem: -2.3, legs: jeans('#33496e'), shoes: { kind: 'snow', c: leather, sole }, gloves: m }),
  ([m, s, , d]) => ({ hood: m, coat: ['lounge', { c: m, lapel: tint(m, .82), under: { shirt: '#f8f3ea', tie: { c: s } } }], coatHem: -2.5, legs: { c: d, belt: null }, shoes: { kind: 'oxford', c: '#17151a', sole } }),
];
/** Who came to the club after its 24 members, from "member-25" on: the guests of Hollow Country, then the champions of the three worlds. Only ever add to the end. */
export const newcomers: readonly string[] = [...Array.from({ length: 10 }, (_, i) => 'hollow-' + i), ...['premium', 'arena', 'neon'].flatMap(world => [0, 1, 2, 3, 4].map(seat => world + '-' + seat))];
export interface Figure { n: number; woman: boolean; shape: Shape; own: Outfit }
const M: Shape = { waist: 1.02, hips: 1 }, W: Shape = { waist: .87, hips: 1.05 };
/** What everybody wears below their own clothes. */
const below = (legs: Legs, shoes: Outfit['shoes'], coatHem = -1.66): Outfit => ({ legs, shoes, coatHem });
const dark = '#262a36', smart = { kind: 'oxford', c: '#1c191e', sole } as const, boots = { kind: 'boot', c: leather, sole } as const, white = { kind: 'trainer', c: '#f3efe8' } as const;
const own: readonly [boolean, Outfit][] = [
  [false, below(jeans('#3a5380'), boots)], [true, below({ c: '#1f2433', kind: 'slim' }, smart, -1.7)], [false, below({ c: '#4a3d33' }, { ...smart, c: '#4a2a1c' }, -1.74)], [false, below({ c: '#59606e', kind: 'joggers' }, white)],
  [false, below({ c: '#22262f' }, smart, -1.76)], [true, below(jeans('#33496e', { kind: 'slim' }), white, -1.5)], [false, { ...below({ c: '#2a2733' }, smart, -1.5), coat: ['waistcoat', { c: '#7a2338', shirt: '#f4f1ea', under: { bow: { c: '#1f2433' } } }] }], [true, below(jeans('#4a6c9c', { kind: 'cuffed' }), { kind: 'trainer', c: '#f2c75c' })],
  [false, below({ c: '#5a4a38', print: 'cord' }, boots, -1.5)], [true, below({ c: '#2f7f74', kind: 'long' }, { kind: 'loafer', c: leather, sole })], [false, below({ c: '#2a2e3a', kind: 'joggers' }, { kind: 'trainer', c: '#e0603f' })], [true, below(jeans('#2f4668', { kind: 'cuffed' }), white, -1.5)],
  [true, below({ c: '#201d28', kind: 'slim' }, { kind: 'boot', c: '#1d1a20', sole })], [true, below({ c: '#7a2f4a', kind: 'long' }, smart, -1.66)], [false, below({ c: '#2a3a34' }, smart, -1.5)], [false, below({ c: '#a5794a', kind: 'cuffed' }, boots)],
  [false, below({ c: '#2a3450', kind: 'wide' }, { ...smart, c: '#3a2a24' })], [false, below(jeans('#5a7196', { kind: 'cuffed' }), { kind: 'sandal', c: leather, sole: '#c9a071' })], [true, below({ c: '#3f4c7a', kind: 'skirt', print: 'check', ink: '#8a94c0' }, { kind: 'loafer', c: '#7a2338', sole })], [false, below({ c: '#ece7dc' }, { ...smart, c: '#e9e2d4', sole: '#b9a98c' }, -1.76)],
  [true, { ...below({ c: '#1f3a34', kind: 'long' }, smart, -1.7), coat: ['dinner', { c: '#0f7350', lapel: '#17865f', under: { roll: '#f6ead6' } }] }], [true, below({ c: '#3a2450', kind: 'slim' }, smart, -1.66)], [false, below({ c: '#17161d' }, smart, -1.8)], [false, below({ c: '#3a2c30' }, { ...smart, c: '#4a2a1c' }, -2.6)],
];
/** Of the guests and the champions, by key: a woman, and what is worn below. */
const guests: Record<string, [boolean, Outfit]> = {
  'hollow-0': [true, below(jeans('#3d5a88'), boots, -1.58)], 'hollow-1': [false, below({ c: '#2c2f3c' }, { kind: 'trainer', c: '#f3efe8', sole: '#c2395a' }, -1.52)], 'hollow-2': [true, { ...below({ c: '#7a6a54', kind: 'cuffed' }, { kind: 'loafer', c: leather, sole }), hem: -1.6 }],
  'hollow-3': [false, below(jeans('#3a5380', { kind: 'cuffed' }), boots, -1.58)], 'hollow-4': [true, below({ c: '#33303e', kind: 'slim' }, boots, -2.2)], 'hollow-5': [false, below({ c: '#14151b', kind: 'slim', belt: null }, { ...smart, c: '#101116', sole: '#0a0a0e' }, -2.9)],
  'hollow-6': [false, below({ c: '#1b1b23' }, { ...smart, c: '#101014' }, -2.7)], 'hollow-7': [false, below(jeans('#3a5380'), { kind: 'wellington', c: '#c8382e', sole: '#5a1a16' }, -2.35)], 'hollow-8': [false, below({ c: '#2a2430', belt: null }, { ...smart, c: '#17151a' }, -1.62)],
  'hollow-9': [true, { ...below({ c: '#5fa8b0', kind: 'long', belt: '#d6f0ee' }, { kind: 'loafer', c: '#d6f0ee', sole: '#7cc0c4' }), tucked: true }],
  'premium-0': [true, below({ c: '#17494e', kind: 'long' }, smart)], 'premium-1': [true, { ...below({ c: '#2b2850', kind: 'slim' }, smart), coat: ['frontrow', { c: '#2b2850', lapel: '#3b3768', under: { roll: '#e9e0ee' } }] }],
  'premium-2': [false, { ...below({ c: '#2a3040' }, smart), coat: ['lounge', { c: '#3a4a68', under: { shirt: '#f3ece2', tie: { c: '#a83040' } } }] }], 'premium-3': [true, below({ c: '#3a4d66', kind: 'slim' }, smart, -2.4)], 'premium-4': [false, below({ c: '#2c1626' }, smart)],
  'arena-0': [false, below({ c: '#20242e', kind: 'joggers' }, white)], 'arena-1': [false, below({ c: '#0f2c58', kind: 'slim' }, white, -1.52)], 'arena-2': [false, below(jeans('#2a3550'), { kind: 'trainer', c: '#7a2440' }, -1.52)],
  'arena-3': [true, below({ c: '#1a161d', kind: 'slim' }, { kind: 'trainer', c: '#a82632' }, -1.52)], 'arena-4': [false, below(jeans('#2c2358'), { kind: 'boot', c: '#2c2230', sole }, -2.5)],
  'neon-0': [true, below({ c: '#1d2042', kind: 'slim' }, { kind: 'boot', c: '#2a2e5a', sole: '#6fc4d6' })], 'neon-1': [false, below({ c: '#292450', kind: 'joggers' }, { kind: 'trainer', c: '#42357c', sole: '#e8b45c' }, -1.52)],
  'neon-2': [true, below({ c: '#1b1f42', kind: 'slim' }, { kind: 'trainer', c: '#2b6762', sole: '#86d6a6' }, -1.52)], 'neon-3': [false, below({ c: '#2c2458', kind: 'joggers' }, { kind: 'trainer', c: '#3a4070', sole: '#a596ec' })],
  'neon-4': [false, below({ c: '#232548' }, { ...smart, c: '#20203a' }, -1.76)],
};
export function figureOf(who: string): Figure | undefined {
  const m = /^member-([1-9]|1\d|2[0-4])$/.exec(who), at = m ? own[+m[1] - 1] : Object.prototype.hasOwnProperty.call(guests, who) ? guests[who] : undefined; if (!at) return undefined;
  return { n: m ? +m[1] : 25 + Object.keys(guests).indexOf(who), woman: at[0], shape: at[0] ? W : M, own: at[1] };
}
/** Outfit `i` (from 0, their own clothes) of somebody. Undefined parts of the first are what they wear anyway. */
export function outfitOf(who: string, i: number): { figure: Figure; outfit: Outfit } | undefined {
  const figure = figureOf(who); if (!figure || !(i >= 0 && i < outfitCount)) return undefined;
  if (i === 0) return { figure, outfit: figure.own };
  const { n, woman } = figure, C = cuts[i - 1];
  if (hooded.includes(who)) return { figure, outfit: hoods[i - 1](palettes[(n * 5 + i * 4) % palettes.length]) };
  return { figure, outfit: C[(n * 2 + i + Math.floor(n / 3)) % C.length](palettes[(n * 5 + i * 4) % palettes.length], woman) };
}
