// The club: members 1 to 24 in six skin tones. Each has a skull, a face and clothes of its own.
import type { Brow, Frame, Item, Person, Point, Skin } from './types';
import type { Wear } from './kit/fabric';
import { abs, sin, cos, max, sqrt, hypot, exp, clamp, mix, step, curve, ell, lin } from './engine/clay';
import { stock, trimmed, dressed } from './kit/fabric';
import { also, inSkin, wall, dent, dents, lump } from './kit/finish';
import { clubWear } from './kit/club-wear';
import * as pilots from './kit/pilots';

/** What only members have: a lipstick, stubble, freckles, fair brows, and how deep the tone is they are in. */
interface Marks { lips?: string; shaved?: number; shadow?: string; freckled?: number; fair?: number; deep?: number }
type Measures = Omit<Person, keyof Skin> & Partial<Skin> & Marks;
/** `own` are the measures themselves, from which every tone is reckoned. */
type Member = Measures & { own: Measures };

stock(clubWear);

// ================================================================ skin
/** The six skin tones of the game, lightest to deepest, with the blush, lips and lids that belong to them. The four deeper
    skins are less yellow than in avatar-art.ts (and the deepest a touch lighter), because the warm studio light turns those
    orange. */
const tones = [
  {
    skin: '#ffe2cf', blush: '#ea7a66', lip: '#c25a54', lidTone: '#d4937e'
  }, { skin: '#f6cfa9', blush: '#e0674e', lip: '#b84f46', lidTone: '#c07c5e' }, { skin: '#e2b38c', blush: '#cf604a', lip: '#a8443c', lidTone: '#a8684a' },
  {
    skin: '#bb8c66', blush: '#b2553f', lip: '#96403a', lidTone: '#8a553c'
  }, { skin: '#9c6d4b', blush: '#9a4632', lip: '#7e3634', lidTone: '#6a3f2a' }, { skin: '#764c34', blush: '#93402a', lip: '#743236', lidTone: '#4c2818' }];
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const blend = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(mix(v, B[i], t)).toString(16).padStart(2, '0')).join('');
};
/** What a tone changes, always reckoned from the measures and never from another tone: skin, blood, lids, lips, brows. A
    lipstick (`lips`) stays and goes a little deeper; fair brows (`fair`) and dark ones are deeper on deep skin. */
const tinted = (S: Measures, t: number) => {
  const T = tones[t], d = t / 5, b = S.brow, dark = !b.grey && hex(b.c)[0] < 0x60;
  return {
    ...T, deep: d, blushK: (S.blushK ?? .5) * mix(1, .8, d), lipGloss: (S.lipGloss ?? .1) * (t > 3 ? .6 : 1),
    lip: S.lips ? blend(S.lips, T.lip, [.0, .05, .12, .2, .28, .34][t]) : T.lip,
    brow: { ...b, c: S.fair ? blend(b.c, '#2a1710', S.fair * d) : dark && t > 3 ? blend(b.c, '#140c0b', t > 4 ? .5 : .3) : b.c }
  };
};

// ---------------- painted into the skin
const part = (i: number, base: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / base)) r += (f /= base) * (i % base); return r; };
/** Freckles over the nose and cheeks, evenly strewn. */
const freckles = (items: Item[], colour: string, k: number) => {
  const c = lin(colour);
  const L = [...Array(54)].map((_, i) => {
    const a = part(i + 1, 2) * 2 - 1, b = part(i + 1, 3), e = part(i + 1, 5);
    return [a * .225 + .008 * sin(i * 9), .345 + .085 * b - .035 * abs(a) + .01 * cos(i * 7), .0034 + .003 * e];
  }).filter(([x, y]) => hypot(x / .05, (y - .35) / .05) > 1);
  inSkin(items, (s, col) => {
    if (s.z < .08 || s.y < .28 || s.y > .46) return;
    let t = 0;
    for (const [x, y, r] of L) { const d = hypot(s.x - x, s.y - y) / r; if (d < 1.6) t = max(t, step(1.6, .3, d)); }
    for (let j = 0; j < 3; j++) col[j] = mix(col[j], c[j], t * k);
  });
};
const chance = (i: number, j: number) => { const v = sin(i * 127.1 + j * 311.7) * 43758.5; return v - Math.floor(v); };
/** Soft grain without a pattern, 0 to 1. */
const grain = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j);
  return mix(mix(chance(i, j), chance(i + 1, j), u), mix(chance(i, j + 1), chance(i + 1, j + 1), u), v);
};
/** The shade of a beard shaved this morning: soft at every edge, thinner under the lip and on the cheek. */
const shaved = (items: Item[], S: Person & Marks, k: number) => {
  const c = lin(S.shadow ?? S.hair.c), m = S.mouth, nose = S.face.noseY ?? .32, W = S.face.w;
  const edge = curve([[0, nose - .02], [.07, nose - .035], [.13, m.y + .055], [.18, m.y + .045], [W - .045, m.y + .12], [W, m.y + .26], [.5, m.y + .3]]);
  const up = curve(m.up), lo = curve(m.lo);
  inSkin(items, (s, col) => {
    const x = abs(s.x), y = s.y;
    let t = step(.03, -.045, y - edge(x)) * step(-.16, -.02, s.z + .35 * max(0, y - .2)) * step(-.07, .03, y + .25 * max(0, s.z)); if (t < .004) return;
    const u = (s.x - (m.x ?? 0)) / m.w, q = clamp(1 - u * u), h = y - m.y;
    if (abs(u) < 1.4)
      t *= 1 - step(
        .03, .008,
        max(h - up(clamp(u, -1, 1)) - (m.lipU ?? .014) * 1.7 * sqrt(q), lo(clamp(u, -1, 1)) - (m.lipL ?? .018) * 1.9 * sqrt(q) - h, (abs(u) - 1) * m.w)
      );
    t *= 1 - .4 * exp(-(((s.x - (m.x ?? 0)) / .03) ** 2) - ((h + .085) / .02) ** 2);
    const g = grain(s.x * 150 - abs(s.z) * 150, y * 150), h2 = grain(s.x * 70 - abs(s.z) * 70 + 9, y * 60);
    t *= k * (.72 + .36 * g + .2 * h2); for (let j = 0; j < 3; j++) col[j] = mix(col[j], c[j] * .75 + col[j] * .12, t);
  });
};

// ================================================================ people
const frame = (cy: number, side: number, cx = 0): Frame => ({ cx, cy, side });
/** Everybody by position ('member-1' to 'member-24'), still without a skin: that comes with `worn`. */
export const members: Record<string, Member> = {};

const marks = (S: Person & Marks, items: Item[]) => {
  const d = S.deep ?? .2;
  for (const i of items) if (i.mat.skin && i.head && !i.mat.eye) i.mat = { ...i.mat, gloss: mix(.05, .15, d), power: mix(8, 15, d) };
  if (S.shaved) shaved(items, S, S.shaved);
  if (S.freckled) freckles(items, blend(S.skin, blend('#8a3c1c', '#1e0a06', S.deep ?? .2), .72), S.freckled);
};
/** Member n with the measures S in these clothes. */
const add = (n: number, S: Measures, wear: Wear) => {
  members['member-' + n] = { ...also(dressed({ ...S, tall: 1 }, wear), function(items) { marks(this, items); }), own: S };
};
const eye3 = (...v: Point): Point[] => v.map((h, i) => [[-1, -.55, 0, .5, 1][i], h]);
const lips = (...v: Point): Point[] => v.map((h, i) => [[-1, -.55, 0, .55, 1][i], h]);
/** A brow from [x, y, half width]s, each side by itself. */
const brow = (c: string, l: Point[], r: Point[], o?: Partial<Brow>): Brow => ({ c, l, r, ...o });
/** Two dimples beside the mouth. */
const dimples = (x: number, y: number) => dents([[x, y + .03, .235, .002], [x + .008, y - .012, .225, .002]], .024, .011);
/** A nose with a bridge that stands out; `off` moves it aside, as one that was broken once. */
const hump = (y: number, z: number, r: number, off = 0) => lump(.045, ell([off, y, z], [r * .8, r * 1.7, r]));
const cleft = (y: number) => dent([[0, y + .02, .3, .002], [0, y - .025, .29, .002]], .034, .009);

// 1, The Regular: broad and easy: the man at the end of the bar whom everyone knows
add(1, {
  hair: { c: '#3b2a21' }, shaved: .5, blushK: .5, noseK: 1.2, lipK: 0.62, lidK: .3,
  face: {
    w: .3, midY: .4, jaw: .192, jawR: .106, jawY: .245, chin: .1, chinH: .068, neck: .18, cheek: 1.05, apple: 1.05, noseW: .05, noseY: .345, tip: .05,
    noseOut: -.004, bridge: .026, wing: 1.2, fold: 1, crow: 1.1, pouch: .9, hood: .7, lines: .7,
    shape: [[0, 1.02], [.15, 1.05], [.35, 1.03], [.55, 1], [1, .97]]
  },
  eye: {
    x: .132, y: .468, w: .067, up: [[-1, 0], [-.55, .03], [0, .04], [.5, .032], [1, -.002]], lo: [[-1, 0], [-.5, -.012], [0, -.015], [.5, -.012], [1, -.002]],
    iris: '#4a2a14', irisLow: '#a06a34', r: .039, tilt: -.004, lash: .006, ink: '#1e100c'
  },
  mouth: {
    y: .195, w: .108, x: .004, up: [[-1, .03], [-.6, .008], [0, -.004], [.6, .009], [1, .032]],
    lo: [[-1, .027], [-.6, -.004], [0, -.02], [.6, -.003], [1, .029]], lipU: .011, lipL: .017
  },
  brow: {
    c: '#35241b', l: [[.052, .572, .017], [.1, .584, .024], [.16, .584, .022], [.212, .568, .015], [.244, .545, .008]],
    r: [[.052, .574, .017], [.1, .59, .024], [.16, .592, .022], [.212, .576, .015], [.244, .552, .008]], d: .02, ribs: 5
  },
  body: { w: .7, y: -.37, d: .185, chest: .33 }, back: wall('#17594f', '#2c9482'),
  pose: { yaw: -.07, roll: .03, pitch: .01, body: .12, tall: .94 }, view: frame(0.3, 1.78), crop: frame(0.53, 1.26),
}, { coat: ['shop', { c: '#d99f34', under: '#fff6dc' }], hair: ['crop', { temples: '#5f534b' }], with: ['badge', { n: 1, x: .31, y: -.37, r: .074 }] });

// 2, The Champion: about thirty-eight, the best player in the club, and she knows it: poised, glamorous, warm. A slender
// oval, high cheekbones, almond eyes, a full smile
add(2, {
  hair: { c: '#1d1a23' }, lips: '#b02a42', lipK: .92, lipGloss: .34, back: wall('#6e1f33', '#ad4159'), blushK: .46, noseK: .75, lidK: .36,
  face: {
    w: .27, midY: .43, jaw: .112, jawR: .084, jawY: .245, chin: .052, chinH: .054, chinOut: .006, low: .1, neck: .106, cheekX: .186, cheekY: .402, cheek: 1.2,
    apple: .9, ridge: .15, socket: .35, noseW: .02, noseY: .346, tip: .032, noseOut: -.02, bridge: .013, wing: .5, wingK: .05, wingY: .006, fold: .15, crow: .4,
    crease: 1.1, shape: [[0, .92], [.12, .93], [.25, .96], [.4, 1.01], [.6, 1], [1, 1]]
  },
  eye: {
    x: .124, y: .478, w: .095, up: eye3(-.002, .039, .055, .051, .02), lo: eye3(-.002, -.019, -.024, -.014, .016), iris: '#5a3014', irisLow: '#d08c40', r: .049,
    tilt: .004, lash: .0105, wing: .017, ink: '#0e080a'
  },
  mouth: { y: .222, w: .112, x: 0, up: lips(.03, .006, 0, .006, .03), lo: lips(.028, -.03, -.048, -.03, .028), lipU: .014, lipL: .02, teeth: .72 },
  brow: brow('#1b1418', [
    [.05, .604, .009], [.095, .624, .0155], [.15, .63, .0145], [.2, .61, .009], [.236, .576, .004]
  ], [[.05, .612, .009], [.095, .636, .0155], [.15, .645, .0145], [.2, .626, .009], [.236, .59, .004]], { d: .012 }),
  body: { w: .52, y: -.38, d: .125, chest: .28, creased: .6 }, pose: { yaw: .08, roll: -.045, body: -.16, tall: .925, lift: .025 }, view: frame(
    .33, 1.72
  ), crop: frame(.555, 1.23, -.01)
},
  {
    coat: ['dinner', { c: '#1f2433', lapel: '#3a4260', under: { shirt: '#f4f1ea', bow: { c: '#d9a94a' } } }], hair: 'glamour',
    ear: ['hoops', { r: .052, thick: .0115 }], with: [['badge', { n: 8, x: .3, y: -.35, r: .074 }]]
  });

// 3, The Professor: forty years of lectures, thirty of them about angles
add(3, {
  hair: { c: '#a7afb8' }, blushK: .45, noseK: 1.3, lipK: .4, lidK: .3,
  face: {
    w: .272, midY: .42, jaw: .146, jawR: .084, jawY: .235, chin: .07, chinH: .06, chinOut: -.004, low: .085, neck: .13, cheekX: .178, cheekY: .39, cheek: 1.05,
    apple: 1, noseW: .035, noseY: .322, tip: .041, noseOut: .014, bridge: .03, wing: .9, fold: .6, crow: 1.2, pouch: .7, hood: .7, lines: .9,
    shape: [[0, .94], [.2, .95], [.4, .98], [.6, 1.02], [.8, 1.05], [1, 1.02]]
  },
  eye: {
    x: .118, y: .478, w: .076, up: [[-1, 0], [-.55, .031], [0, .042], [.5, .032], [1, -.005]], lo: [[-1, 0], [-.5, -.014], [0, -.02], [.5, -.018], [1, -.005]],
    iris: '#2f5f8f', irisLow: '#94c0dc', r: .043, tilt: -.004, lash: .006, ink: '#3a2a26'
  },
  mouth: {
    y: .18, w: .096, x: 0, up: [[-1, .022], [-.5, .002], [0, -.003], [.5, .003], [1, .024]], lo: [[-1, .02], [-.5, -.018], [0, -.032], [.5, -.017], [1, .022]],
    lipU: .01, lipL: .015
  },
  brow: {
    c: '#8b929c', l: [[.046, .59, .015], [.088, .614, .023], [.14, .622, .022], [.19, .6, .016], [.222, .57, .009]],
    r: [[.046, .584, .015], [.088, .604, .023], [.14, .61, .022], [.19, .588, .016], [.222, .56, .009]], d: .02, ribs: 5, grey: '#c4c9cf', greyK: .5
  },
  body: { w: .56, y: -.37, d: .145, chest: .27 }, back: wall('#243c66', '#4a6fae'),
  pose: { yaw: .08, roll: .04, pitch: .02, body: -.12, tall: .96, lift: .0 }, view: frame(0.35, 1.76), crop: frame(0.59, 1.27),
}, {
  coat: ['frontrow', { c: '#6a5038', weave: {}, under: { shirt: '#dfe7f2', tie: { c: '#8a2b3a', stripe: '#d8b27a' } } }], hair: ['side', { grey: '#d4d8dc' }],
  beard: ['moustache', { c: '#a9afb6', grey: '#dfe2e4' }], glasses: ['round', { c: '#4a2c18', w: .0095 }], with: ['badge', { n: 3, x: .31, y: -.35, r: .074 }]
});

// 4, The Rookie: thirty-two, still calls everyone sir until the break
add(4, {
  hair: { c: '#c4552c' }, blushK: .55, noseK: 1.1, lipK: 0.55, lidK: .26, fair: .15, freckled: .55, shaved: .42, shadow: '#a4461f',
  face: {
    w: .28, midY: .41, jaw: .182, jawR: .086, jawY: .225, chin: .108, chinH: .068, chinOut: .008, neck: .165, cheek: .95, apple: 1.1, noseW: .036, noseY: .355,
    tip: .04, noseOut: -.006, bridge: .022, wing: .85, fold: .5, crow: .3, pouch: 0, crease: .8, shape: [[0, 1], [.2, 1], [.4, .98], [.6, 1], [1, 1]]
  },
  eye: {
    x: .13, y: .468, w: .077, up: [[-1, .002], [-.6, .038], [-.05, .05], [.5, .04], [1, .002]],
    lo: [[-1, .002], [-.5, -.012], [0, -.018], [.5, -.013], [1, .002]], iris: '#2f6b4f', irisLow: '#94c890', r: .043, tilt: 0, lash: .006, ink: '#3a1a10'
  },
  mouth: {
    y: .19, w: .132, x: .008, up: [[-1, .03], [-.5, .002], [0, -.004], [.5, .006], [1, .04]],
    lo: [[-1, .028], [-.6, -.036], [0, -.064], [.6, -.032], [1, .038]], lipU: .009, lipL: .013, teeth: .66
  },
  brow: {
    c: '#a4461f', l: [[.056, .59, .012], [.1, .606, .018], [.155, .608, .017], [.205, .59, .011], [.236, .566, .005]],
    r: [[.056, .604, .012], [.1, .628, .018], [.155, .636, .017], [.205, .62, .011], [.236, .594, .005]], d: .017, ribs: 4
  },
  body: { w: .66, y: -.38, d: .165, chest: .31 }, back: wall('#2b6e3a', '#5cab68'),
  pose: { yaw: -.1, roll: -.05, pitch: 0, body: .14, tall: .95 }, view: frame(0.3, 1.74), crop: frame(0.54, 1.23),
}, {
  top: ['hoodie', { c: '#3567d6', lining: '#24469a', shirt: '#eef3ff', cord: '#f4f6ff' }], with: ['badge', { n: 9, x: .32, y: -.36, r: .074 }],
  hat: ['cap', { c: '#d63d3d', front: '#f6efe4', peak: '#d63d3d', n: 9 }], hair: 'crop'
});

// 5, The Shark: smiles once a night
add(5, {
  hair: { c: '#15131a' }, shaved: .62, blushK: .35, noseK: 1, lipK: 0.62, lidK: .4,
  face: {
    w: .286, midY: .4, jaw: .196, jawR: .094, jawY: .215, chin: .122, chinH: .072, chinOut: .02, low: .068, neck: .205, cheekX: .185, cheekY: .39, cheek: 1.2,
    apple: .55, ridge: 1.3, noseW: .046, noseY: .315, tip: .042, noseOut: .022, bridge: .042, wing: 1.1, fold: 1.1, crow: .8, pouch: .6, lines: .8,
    shape: [[0, 1], [.2, 1.02], [.4, .97], [.6, 1], [1, 1]]
  },
  eye: {
    x: .122, y: .472, w: .074, up: [[-1, 0], [-.55, .024], [0, .03], [.5, .027], [1, .002]], lo: [[-1, 0], [-.5, -.014], [0, -.018], [.5, -.014], [1, .002]],
    iris: '#241a1c', irisLow: '#5a4030', r: .039, lash: .006, ink: '#160d0c'
  },
  mouth: {
    y: .178, w: .108, x: .003, up: [[-1, .012], [-.5, 0], [0, 0], [.5, .009], [1, .036]], lo: [[-1, .009], [-.5, -.01], [0, -.016], [.5, -.007], [1, .033]],
    lipU: .009, lipL: .014
  },
  brow: {
    c: '#17130f', l: [[.05, .572, .017], [.1, .582, .026], [.16, .586, .023], [.214, .57, .015], [.246, .546, .008]],
    r: [[.05, .59, .017], [.1, .612, .026], [.16, .628, .023], [.214, .614, .015], [.246, .584, .008]], d: .022, ribs: 5
  },
  body: { w: .78, y: -.35, d: .2, chest: .35 }, back: wall('#1b2a45', '#375688'),
  pose: { yaw: -.13, roll: .035, pitch: .03, body: .16, tall: 1.0 }, view: frame(0.3, 1.82), crop: frame(0.56, 1.32),
}, {
  coat: ['lounge', { c: '#2a2f3b', lapel: '#363c4a', button: undefined, under: { shirt: '#f4f1ea', tie: { c: '#c2253b' } } }],
  hat: ['fedora', { c: '#3a4150', band: '#c2253b' }], hair: 'crop', glasses: ['shades'], with: ['badge', { n: 5, x: .36, y: -.36, r: .074 }]
});

// 6, The Captain: leads from the front, on any pitch
add(6, {
  hair: { c: '#e0b552' }, blushK: .52, noseK: 1, lipK: .6, lipGloss: .2, lidK: .22, fair: .75, freckled: .28, lips: '#c44a56',
  face: {
    w: .286, midY: .42, jaw: .155, jawR: .092, jawY: .24, chin: .08, chinH: .06, low: .09, neck: .132, cheekX: .172, cheekY: .37, cheek: .9, apple: 1.25,
    ridge: .5, socket: .5, noseW: .025, noseY: .358, tip: .035, noseOut: -.014, bridge: .014, wing: .7, wingY: .004, fold: .6, crow: .7, pouch: .2, crease: .9,
    shape: [[0, .98], [.2, 1.02], [.4, 1.03], [.6, .99], [1, .97]]
  },
  eye: {
    x: .132, y: .47, w: .084, up: [[-1, 0], [-.6, .04], [-.05, .054], [.5, .044], [1, .006]], lo: [[-1, 0], [-.5, -.01], [0, -.012], [.5, -.008], [1, .003]],
    iris: '#2f7a58', irisLow: '#a0d8a8', r: .0465, tilt: .002, lash: .0098, wing: .008, ink: '#3a2216'
  },
  mouth: {
    y: .205, w: .132, x: -.006, up: [[-1, .038], [-.5, .008], [0, -.002], [.5, .006], [1, .032]],
    lo: [[-1, .036], [-.6, -.03], [0, -.06], [.6, -.03], [1, .03]], lipU: .011, lipL: .016, teeth: .7
  },
  brow: {
    c: '#9c6c28', l: [[.054, .594, .011], [.1, .605, .017], [.155, .606, .0155], [.205, .59, .01], [.238, .566, .005]],
    r: [[.054, .588, .011], [.1, .596, .017], [.155, .595, .0155], [.205, .578, .01], [.238, .555, .005]], d: .014, ribs: 0
  },
  body: { w: .6, y: -.375, d: .15, chest: .31, creased: .8 }, back: wall('#0f4a54', '#298694'),
  pose: { yaw: -.12, roll: .075, pitch: 0, body: .14, tall: .93 }, view: frame(0.355, 1.78, .04), crop: frame(0.57, 1.3, .07),
}, {
  coat: ['varsity', { c: '#c2395a', sleeves: '#f6e6da', rib: '#f6e6da', stripe: '#c2395a', star: false, under: '#fff3ee' }],
  hair: ['pony', { tied: '#c2395a' }], ear: ['studs'], with: ['badge', { n: 2, x: .37, y: -.36, r: .074 }]
});

/** The two whom the wardrobe was made after: only trimmed. */
const pilot = (n: number, S: Measures) => {
  members['member-' + n] = { ...S, own: S, after(items) { trimmed(items); marks(this, items); } };
};
// 7, The Maestro
pilot(7, { ...pilots.maestro, blushK: .55, view: frame(.3, 1.8, .035), crop: frame(.56, 1.27) });

// 8, The Ace: the loudest laugh in the room and the quietest cue
add(8, {
  hair: { c: '#1f1719' }, blushK: .42, noseK: .8, lipK: .95, lipGloss: .4, lidK: .4, lips: '#a42c40',
  face: {
    w: .284, midY: .44, jaw: .128, jawR: .1, jawY: .262, chin: .05, chinH: .052, chinOut: -.002, low: .108, neck: .098, cheekX: .176, cheekY: .4, cheek: 1,
    apple: 1.35, ridge: .15, socket: .3, noseW: .042, noseY: .368, tip: .042, noseOut: -.034, bridge: .006, wing: 1.1, wingK: .04, fold: .3, crow: .3,
    crease: 1.1, shape: [[0, .86], [.15, .9], [.3, .98], [.45, 1.04], [.65, 1.05], [1, 1]]
  },
  eye: {
    x: .134, y: .48, w: .09, up: [[-1, 0], [-.6, .044], [-.05, .062], [.5, .052], [1, .01]], lo: [[-1, 0], [-.5, -.02], [0, -.027], [.5, -.019], [1, .007]],
    iris: '#3a1e10', irisLow: '#9a5c2a', r: .051, tilt: .003, lash: .0115, wing: .004, ink: '#0e0809'
  },
  mouth: {
    y: .232, w: .098, x: .004, up: [[-1, .03], [-.5, .006], [0, -.002], [.5, .006], [1, .033]],
    lo: [[-1, .028], [-.6, -.046], [0, -.076], [.6, -.045], [1, .031]], lipU: .017, lipL: .022, teeth: .5
  },
  brow: {
    c: '#1a1214', l: [[.062, .638, .009], [.1, .664, .0135], [.15, .676, .0135], [.2, .66, .0095], [.24, .624, .004]],
    r: [[.062, .646, .009], [.1, .676, .0135], [.15, .69, .0135], [.2, .674, .0095], [.24, .636, .004]], d: .011
  },
  body: { w: .5, y: -.38, d: .125, chest: .28, creased: .6 }, back: wall('#84294e', '#c95f86'),
  pose: { yaw: .08, roll: -.07, pitch: 0, body: -.14, tall: .92, lift: .0 }, view: frame(0.345, 1.74), crop: frame(0.58, 1.28),
}, {
  top: ['blouse', { c: '#f0bd45', trim: '#f0bd45', button: '#7a4b00', deep: .14 }], hair: 'afro',
  ear: ['hoops', { r: .052, thick: .0095, at: [.322, .318, .125] }], with: [['badge', { n: 13, x: .27, y: -.36, r: .074 }]]
});

// 9, The Veteran: has beaten your father, and his
add(9, {
  hair: { c: '#cfc8bc' }, blushK: .62, noseK: 1.5, lipK: .4, lidK: .34,
  face: {
    w: .304, midY: .4, jaw: .21, jawR: .11, jawY: .235, chin: .11, chinH: .07, neck: .19, cheek: 1.1, apple: 1.3, noseW: .056, noseY: .322, tip: .057,
    noseOut: .012, bridge: .036, wing: 1.35, fold: 1.4, crow: 1.6, pouch: 1.8, hood: 1.9, crease: .8, ridge: 1.2, lines: 1.3, earX: .325,
    shape: [[0, 1], [.2, 1.05], [.4, 1.05], [.6, 1], [1, .97]]
  },
  eye: {
    x: .128, y: .47, w: .064, up: [[-1, .002], [-.55, .024], [0, .029], [.5, .018], [1, -.011]],
    lo: [[-1, .002], [-.5, -.012], [0, -.018], [.5, -.018], [1, -.011]], iris: '#2f5f8f', irisLow: '#9cc8e0', r: .036, tilt: -.008, lash: .005, ink: '#3a2822'
  },
  mouth: {
    y: .172, w: .1, x: -.004, up: [[-1, .024], [-.5, .003], [0, -.003], [.5, .003], [1, .024]],
    lo: [[-1, .022], [-.6, -.012], [0, -.024], [.6, -.012], [1, .022]], lipU: .01, lipL: .015
  },
  brow: {
    c: '#a39c90', l: [[.046, .562, .02], [.09, .584, .031], [.152, .59, .03], [.21, .566, .022], [.25, .53, .012]],
    r: [[.046, .558, .02], [.09, .576, .031], [.152, .58, .03], [.21, .556, .022], [.25, .52, .012]], d: .027, ribs: 5, grey: '#e4ded2', greyK: .5
  },
  body: { w: .7, y: -.37, d: .19, chest: .34 }, back: wall('#394626', '#6f8248'),
  pose: { yaw: .11, roll: -.035, pitch: .01, body: -.08, tall: .94 }, view: frame(0.28, 1.8), crop: frame(0.52, 1.27),
}, {
  coat: ['waistcoat', { c: '#4a5a3a', shirt: '#f1e6cc', under: { tie: { c: '#a87428', stripe: '#6a4614' } } }],
  hat: ['flat', { c: '#7a5f46', fleck: '#3f2f22' }], hair: ['side', {}], beard: ['short', { c: '#b8b0a4', grey: '#ece6da' }],
  with: ['badge', { n: 15, x: .34, y: -.36, r: .074 }]
});

// 10, The Artist: sees the whole table as one picture
add(10, {
  hair: { c: '#2a2024' }, blushK: .45, noseK: .8, lipK: .7, lipGloss: .2, lidK: .5, lips: '#b04a4c',
  face: {
    w: .264, midY: .42, jaw: .136, jawR: .094, jawY: .245, chin: .064, chinH: .058, low: .088, neck: .11, cheekX: .168, cheekY: .375, cheek: .9, apple: 1,
    ridge: .7, socket: .8, noseW: .025, noseY: .316, tip: .033, noseOut: .012, bridge: .03, wing: .7, wingK: .045, wingY: .008, fold: .45, crow: .6, pouch: .3,
    hood: .5, crease: 1.4, shape: [[0, .96], [.2, .99], [.4, 1.01], [.6, .98], [1, .96]]
  },
  eye: {
    x: .113, y: .476, w: .084, up: [[-1, 0], [-.55, .034], [0, .041], [.5, .032], [1, -.004]], lo: [[-1, 0], [-.5, -.017], [0, -.025], [.5, -.023], [1, -.007]],
    iris: '#6b4a22', irisLow: '#caa050', r: .046, tilt: -.004, lash: .0105, wing: .012, ink: '#140b0a'
  },
  mouth: {
    y: .196, w: .104, x: .003, up: [[-1, .034], [-.5, .008], [0, 0], [.5, .009], [1, .038]], lo: [[-1, .032], [-.6, -.002], [0, -.02], [.6, -.001], [1, .036]],
    lipU: .013, lipL: .019
  },
  brow: {
    c: '#241a1a', l: [[.04, .586, .016], [.085, .598, .021], [.14, .604, .019], [.19, .592, .012], [.226, .57, .005]],
    r: [[.04, .588, .016], [.085, .602, .021], [.14, .61, .019], [.19, .6, .012], [.226, .578, .005]], d: .014
  },
  body: { w: .53, y: -.38, d: .13, chest: .28, creased: .6 }, back: wall('#54369e', '#8b72d8'),
  pose: { yaw: -.16, roll: .05, pitch: .02, body: .1, tall: .98 }, view: frame(0.28, 1.72), crop: frame(0.52, 1.21),
}, {
  top: ['striped', { c: '#f1e6cc', stripes: ['#a8742c', '#6a4ab0', '#a8742c'], at: .12, both: true, shirt: null }], hat: ['hijab', { c: '#2fa08d' }],
  pin: ['brooch', { n: 4, x: .2, y: -.3 }]
});

// 11, The Night Owl: long and lean, heavy lids, one brow up. A hooded jacket for the late shift, headphones, a coral woollen hat.
add(11, {
  shaved: .42, shadow: '#2a1a1c', blushK: .4, noseK: 1, lipK: 0.66, lidK: .42, back: wall(
    '#191d2c', '#3a4672'
  ), view: frame(0.315, 1.72), crop: frame(0.57, 1.25),
  hair: { c: '#1d181f' },
  face: {
    w: .262, midY: .42, jaw: .146, jawR: .082, jawY: .235, chin: .07, chinH: .062, low: .065, neck: .132, cheekX: .19, cheekY: .39, cheek: 1.1, apple: .85,
    noseW: .032, noseY: .325, tip: .037, noseOut: .012, bridge: .026, wing: .8, fold: .35, crow: .3, pouch: .3, hood: .5, socket: .8, ridge: .6, crease: 1.2,
    shape: [[0, .97], [.2, .96], [.4, 1], [1, 1]]
  },
  eye: {
    x: .121, y: .472, w: .088, up: eye3(0, .026, .037, .033, .002), lo: eye3(0, -.016, -.022, -.019, 0), iris: '#2a1a14', irisLow: '#7a4a2a', r: .046,
    lash: .0085, ink: '#160d10'
  },
  mouth: { y: .19, w: .108, x: .002, up: lips(.018, .001, 0, .008, .034), lo: lips(.016, -.014, -.024, -.012, .032), lipU: .012, lipL: .017 },
  brow: brow('#1d1519', [
    [.04, .552, .015], [.09, .563, .0215], [.155, .56, .02], [.215, .535, .008]
  ], [[.04, .572, .015], [.09, .604, .0215], [.155, .622, .02], [.215, .592, .008]], { d: .018, ribs: 4 }),
  body: { w: .58, d: .145, chest: .27 }, pose: { yaw: .07, roll: .05, body: -.12, tall: .95 }
},
  {
    coat: ['nightshift', { c: '#232a40', lining: '#4fc6da', edge: '#4fc6da', under: '#d9dfe8' }], hat: ['beanie', { c: '#e0603f' }], hair: ['crop'],
    glasses: ['square', { c: '#15161c' }], with: [['badge', { n: 10, x: .32, y: -.3, r: .074 }]]
  });

// 12, The Sharpshooter: broad cheekbones, full lips, one eye narrowed as if along a cue. Letter jacket and two plaits.
add(12, {
  blushK: .45, noseK: .8, lipK: .9, lipGloss: .3, lips: '#b0303c', lidK: .36, back: wall(
    '#825410', '#cb9432'
  ), view: frame(0.31, 1.74), crop: frame(0.54, 1.22),
  hair: { c: '#231619' },
  face: {
    w: .298, midY: .41, jaw: .162, jawR: .1, jawY: .235, chin: .078, chinH: .058, low: .085, neck: .132, cheekX: .195, cheekY: .375, cheek: 1.12, apple: 1.05,
    ridge: .4, socket: .5, noseW: .036, noseY: .35, tip: .041, noseOut: -.02, bridge: .018, wing: .95, wingK: .045, fold: .5, crow: .4, crease: 1,
    shape: [[0, .98], [.25, 1], [.45, 1.02], [1, 1]], mould: dimples(.172, .215)
  },
  eye: {
    x: .135, y: .478, w: .088, up: eye3(-.004, .032, .05, .047, .015), lo: eye3(-.004, -.018, -.02, -.012, .012), iris: '#3a1f10', irisLow: '#9a5c28', r: .045,
    tilt: .008, lash: .0105, wing: .018, ink: '#120a0c', squintR: .42
  },
  mouth: { y: .212, w: .122, x: .004, up: lips(.022, .003, -.004, .005, .034), lo: lips(.02, -.026, -.046, -.024, .032), lipU: .018, lipL: .024 },
  brow: brow('#24161a', [
    [.054, .602, .012], [.1, .624, .019], [.165, .632, .017], [.232, .598, .006]
  ], [[.054, .588, .013], [.1, .599, .02], [.165, .602, .017], [.232, .572, .006]], { d: .014, ribs: 0 }),
  body: { w: .6, y: -.38, d: .15, chest: .31 }, pose: { yaw: -.08, roll: -.05, body: .14, tall: .9, lift: .02 }
},
  {
    coat: ['varsity', { c: '#2f6fb0', sleeves: '#f3e6c4', rib: '#ffd166', stripe: '#2f5a94', star: false, under: '#f4efe6' }],
    with: [['cue', { a: [.55, -.95, -.5], b: [-.62, .8, -.5], r: .024 }], ['badge', { n: 12, x: .445, y: -.28, r: .062 }]],
    hair: ['braids', { tied: '#ffd166', end: -.4 }], ear: ['studs']
  });

// 13, The Rebel: a sharp triangle of a face, cat's eyes, half a smile. Racing jacket, and hair that nobody tells what to do.
add(13, {
  blushK: .34, noseK: .5, lipK: .94, lipGloss: .25, lips: '#7c2f6a', lidK: .55, back: wall(
    '#721c27', '#bc434b'
  ), view: frame(0.325, 1.7), crop: frame(0.58, 1.21),
  hair: { c: '#7e46c4' },
  face: {
    w: .262, midY: .44, jaw: .112, jawR: .08, jawY: .255, chin: .046, chinH: .052, chinOut: .008, low: .09, neck: .1, cheekX: .188, cheekY: .415, cheek: 1.2,
    apple: .75, ridge: .2, socket: .5, noseW: .018, noseY: .345, tip: .029, noseOut: -.012, bridge: .013, wing: .55, wingK: .04, fold: .3, crow: .3,
    crease: 1.3, shape: [[0, .94], [.2, .94], [.36, 1], [.5, 1.02], [1, 1]]
  },
  eye: {
    x: .12, y: .475, w: .094, up: eye3(-.005, .03, .045, .043, .018), lo: eye3(-.005, -.019, -.022, -.012, .013), iris: '#2f7a4e', irisLow: '#a8e08a', r: .048,
    tilt: .01, lash: .013, wing: .034, ink: '#120a14'
  },
  mouth: { y: .218, w: .104, x: .002, up: lips(.018, .002, -.001, .007, .034), lo: lips(.016, -.018, -.031, -.015, .032), lipU: .015, lipL: .017 },
  brow: brow('#3f2a55', [
    [.05, .588, .009], [.1, .602, .0135], [.165, .612, .012], [.232, .582, .004]
  ], [[.05, .606, .009], [.1, .636, .0135], [.165, .65, .012], [.232, .612, .004]], { d: .011, ribs: 0 }),
  body: { w: .5, y: -.38, d: .125, chest: .27, creased: .7 }, pose: { yaw: .08, roll: .06, body: -.16, tall: .92, lift: .02 }
},
  {
    coat: ['pitlane', { c: '#262a3c', stripe: '#63ddf1', dark: '#0e1018', number: null, under: '#d9e4ea' }],
    with: [['badge', { n: 11, x: .27, y: -.36, r: .074 }]], hair: ['ruffled', { streak: '#b98af0', at: [-30, 20] }], ear: ['hoops', { r: .03 }]
  });

// 14, The Duchess: long, fine and amused; an eagle's nose, silver hair up, pearls on a roll-neck under a wine-red blazer.
add(14, {
  blushK: .42, noseK: .6, lipK: .92, lipGloss: .22, lips: '#a43c50', lidK: .42, back: wall(
    '#1d5445', '#3b927a'
  ), view: frame(0.4, 1.74), crop: frame(0.62, 1.26),
  hair: { c: '#bcc0c8' },
  face: {
    w: .258, midY: .43, jaw: .126, jawR: .08, jawY: .225, chin: .058, chinH: .058, low: .085, neck: .104, cheekX: .176, cheekY: .4, cheek: 1.18, apple: .9,
    ridge: .25, socket: .6, noseW: .022, noseY: .322, tip: .032, noseOut: .002, bridge: .018, wing: .6, wingK: .04, fold: .6, crow: 1.2, pouch: .5, hood: .6,
    lines: .3, crease: 1.2, shape: [[0, .95], [.25, .97], [.4, 1], [1, 1]], mould: hump(.415, .295, .022)
  },
  eye: {
    x: .117, y: .47, w: .086, up: eye3(0, .032, .045, .038, .004), lo: eye3(0, -.014, -.019, -.014, .002), iris: '#3a6490', irisLow: '#a6cfe6', r: .045,
    lash: .0095, wing: .012, ink: '#2a1a1e'
  },
  mouth: { y: .198, w: .1, x: 0, up: lips(.028, .004, -.002, .004, .026), lo: lips(.025, -.018, -.031, -.018, .024), lipU: .011, lipL: .015 },
  brow: brow('#8d9099', [
    [.045, .59, .008], [.09, .622, .012], [.15, .634, .011], [.215, .6, .004]
  ], [[.045, .572, .008], [.09, .594, .012], [.15, .6, .011], [.215, .57, .004]], { d: .011, ribs: 0 }),
  body: { w: .48, y: -.4, d: .12, chest: .25, creased: .6 }, pose: { yaw: -.08, roll: -.045, pitch: -.01, body: .16, tall: .94 }
},
  {
    coat: ['frontrow', { c: '#7a2f4a', cut: 'shawl', under: { roll: '#f6e9ee' } }],
    with: [['necklace', { kind: 'pearls', tucked: true, drop: .2 }], ['badge', { n: 6, x: .29, y: -.325, r: .074 }]],
    hair: ['topbun', { place: [.02, 1.045, -.15], size: .118 }], glasses: ['moon', { c: '#b98a34' }], ear: ['studs', { c: '#e9dfe0', r: .02 }]
  });

// 15, The Gentleman: broad and strong, a bald head and a boxed beard, the widest smile of the club. Waistcoat and gold bow tie.
add(15, {
  blushK: .5, noseK: 1.1, lipK: .7, lidK: .3, back: wall('#273b60', '#5477b8'), view: frame(0.29, 1.8), crop: frame(0.51, 1.26),
  hair: { c: '#231a18' },
  face: {
    w: .292, midY: .41, jaw: .19, jawR: .104, jawY: .225, chin: .112, chinH: .07, neck: .19, cheekX: .184, cheekY: .385, cheek: 1.2, apple: 1, noseW: .062,
    noseY: .33, tip: .05, noseOut: -.006, bridge: .03, wing: 1.5, fold: .9, crow: 1.1, pouch: .4, hood: .4, ridge: 1.1, lines: .6,
    shape: [[0, 1], [.2, 1], [.4, 1.01], [.6, 1], [1, 1]]
  },
  eye: {
    x: .138, y: .474, w: .082, up: eye3(0, .036, .049, .04, .002), lo: eye3(0, -.012, -.016, -.013, .001), iris: '#3a2010', irisLow: '#95602e', r: .046,
    lash: .0085, ink: '#160c0a'
  },
  mouth: { y: .182, w: .122, x: 0, up: lips(.028, .004, -.003, .004, .028), lo: lips(.026, -.034, -.056, -.034, .026), lipU: .018, lipL: .025, teeth: .7 },
  brow: brow('#231a18', [
    [.05, .585, .016], [.1, .61, .025], [.17, .612, .023], [.235, .575, .008]
  ], [[.05, .58, .016], [.1, .604, .025], [.17, .607, .023], [.235, .57, .008]], { d: .02, ribs: 5 }),
  body: { w: .72, y: -.38, d: .185, chest: .32 }, pose: { yaw: -.06, roll: .03, body: .13, tall: 1 }
},
  {
    coat: ['waistcoat', { c: '#2d6a4f', edge: '#3d8464', shirt: '#f1e6cc', under: { bow: { c: '#d9a94a', kind: 'butterfly' } } }],
    with: [['badge', { n: 14, x: .365, y: -.285, r: .074 }]], hair: ['bald'], beard: ['short']
  });

// 16, The Trickster: a long foxy face, big ears, a pointed nose turned up, freckles. Braces and a dotted bow tie.
add(16, {
  freckled: .55, blushK: .55, noseK: 1.2, lipK: 0.6, lidK: .28, back: wall('#92451a', '#d47e3c'), view: frame(0.325, 1.7), crop: frame(0.57, 1.21),
  hair: { c: '#9a4220' },
  face: {
    w: .256, midY: .42, jaw: .14, jawR: .084, jawY: .245, chin: .06, chinH: .06, chinOut: .01, low: .075, neck: .124, earX: .272, cheekX: .18, cheekY: .385,
    cheek: 1, apple: 1.1, noseW: .025, noseY: .345, tip: .034, noseOut: .012, bridge: .018, wing: .7, fold: .4, crow: .5, pouch: 0, hood: 0, ridge: .4,
    shape: [[0, .93], [.2, .95], [.4, 1], [1, 1]]
  },
  eye: {
    x: .12, y: .478, w: .092, up: eye3(0, .038, .054, .045, .003), lo: eye3(0, -.015, -.02, -.012, .003), iris: '#3a7a44', irisLow: '#b4dc7e', r: .047,
    lash: .0075, ink: '#2e140c', squintL: .16
  },
  mouth: { y: .208, w: .118, x: .003, up: lips(.022, .001, -.002, .008, .038), lo: lips(.02, -.026, -.044, -.024, .036), lipU: .01, lipL: .014 },
  brow: brow('#7c3419', [
    [.045, .572, .011], [.09, .59, .017], [.15, .594, .015], [.212, .57, .005]
  ], [[.045, .59, .011], [.09, .624, .017], [.15, .638, .015], [.212, .606, .005]], { d: .015, ribs: 4 }),
  body: { w: .55, y: -.39, d: .135, chest: .25 }, pose: { yaw: .08, roll: -.065, body: -.14, tall: .93 }
},
  {
    top: ['shirt', { c: '#2d6a4f', button: '#c7ecd8' }],
    with: [
      ['cue', { a: [-.5, -.95, -.5], b: [.6, .84, -.5], r: .024 }], ['suspenders', { c: '#c7ecd8', edge: '#e08a34' }],
      ['bow', { c: '#d9632a', dots: '#fbeed6', kind: 'butterfly' }], ['badge', { n: 5, x: .335, y: -.31, r: .074 }]
    ],
    hair: ['curls', { size: .098, n: 64 }]
  });

// 17, The Wizard: old, gaunt and merry: hooked nose, deep small eyes, brows like hedges, a beard to the chest.
add(17, {
  blushK: .5, noseK: 1.3, lipK: .5, lidK: .36, back: wall('#362764', '#6753b0'), view: frame(0.34, 1.76), crop: frame(0.57, 1.25),
  hair: { c: '#dfdad4' },
  face: {
    w: .27, midY: .41, jaw: .15, jawR: .085, jawY: .24, chin: .075, neck: .14, cheekX: .188, cheekY: .375, cheek: 1.3, apple: .85, noseW: .038, noseY: .315,
    tip: .045, noseOut: .018, bridge: .028, wing: .95, fold: .8, crow: 1.6, pouch: .8, hood: .9, ridge: .8, socket: 1, lines: 1,
    shape: [[0, .97], [.25, .96], [.4, 1], [1, 1]], mould: hump(.41, .325, .03)
  },
  eye: {
    x: .118, y: .468, w: .077, up: eye3(0, .031, .043, .032, -.003), lo: eye3(0, -.01, -.014, -.014, -.004), iris: '#2f6fa8', irisLow: '#9fdcf0', r: .043,
    lash: .006, ink: '#4a3024', tilt: -.004
  },
  mouth: { y: .158, w: .094, x: 0, up: lips(.02, .002, -.002, .002, .02), lo: lips(.017, -.012, -.022, -.012, .017), lipU: .01, lipL: .014 },
  brow: brow('#a9a39d', [
    [.04, .56, .018], [.085, .585, .03], [.145, .6, .031], [.205, .59, .022], [.245, .555, .008]
  ], [[.04, .57, .018], [.085, .602, .03], [.145, .624, .031], [.205, .612, .022], [.245, .575, .008]], { d: .03, ribs: 6, grey: '#e4dfd8', greyK: .5 }),
  body: { w: .6, y: -.4, d: .15, chest: .27 }, pose: { yaw: -.09, roll: .035, body: .12, tall: .95 }
},
  {
    coat: ['overdue', { c: '#33406e', lapel: '#c1933c', under: { roll: '#2c3b5a' }, button: '#d9a94a' }], with: [['badge', { n: 9, x: .35, y: -.33, r: .074 }]],
    hair: ['mane', { c: '#dfdad4', part: -10, end: -.1 }], beard: ['sage', { c: '#cbc5bf', grey: '#f0ece6', greyK: .4, long: 1.5 }],
    glasses: ['round', { c: '#c99a3c', rx: .098 }]
  });

// 18, The Drifter: square, weathered, eyes narrowed by the sun, a nose that was broken once. Sheepskin, red band, long hair.
add(18, {
  blushK: .5, noseK: 1, lipK: 0.6, lidK: .34, back: wall('#453b2c', '#847454'), view: frame(0.3, 1.79), crop: frame(0.54, 1.27),
  hair: { c: '#422819' },
  face: {
    w: .284, midY: .4, jaw: .188, jawR: .09, jawY: .205, chin: .092, chinH: .07, low: .06, neck: .166, cheekX: .192, cheekY: .37, cheek: 1.2, apple: .6,
    noseW: .04, noseY: .32, tip: .042, noseOut: .008, bridge: .03, wing: .95, fold: .7, crow: 1.4, pouch: .4, hood: .8, ridge: .8, socket: .9, lines: 1,
    shape: [[0, 1], [.2, 1.02], [.4, 1], [1, 1]], mould: hump(.425, .318, .03, .009)
  },
  eye: {
    x: .124, y: .468, w: .084, up: eye3(0, .026, .036, .029, -.003), lo: eye3(0, -.011, -.016, -.014, -.004), iris: '#5a4420', irisLow: '#c49a4c', r: .043,
    lash: .006, ink: '#24140e'
  },
  mouth: { y: .182, w: .102, x: -.002, up: lips(.03, .006, 0, .003, .022), lo: lips(.027, -.012, -.024, -.013, .019), lipU: .01, lipL: .015 },
  brow: brow('#291812', [
    [.04, .56, .017], [.09, .574, .024], [.16, .578, .022], [.23, .55, .008]
  ], [[.04, .55, .017], [.09, .558, .024], [.16, .56, .022], [.23, .534, .008]], { d: .021, ribs: 5 }),
  body: { w: .68, y: -.38, d: .175, chest: .3 }, pose: { yaw: .09, roll: .045, body: -.12, tall: .95 }
},
  {
    coat: ['sheepskin', { c: '#7a4a26', pile: '#ecdcb4', under: { tee: '#e9dcc0' } }],
    with: [['cue', { a: [-.55, -.95, -.5], b: [.64, .82, -.5], r: .024 }], ['badge', { n: 3, x: .4, y: -.3, r: .074 }]],
    hat: ['tied', { c: '#d63d3d', stripe: '#8a2020' }], hair: ['mane', { part: -12, end: -.13 }],
    beard: ['goatee', { c: '#452a1d', grey: '#a58c78', greyK: .28 }]
  });

// 19, The Prodigy: a round, bright face, large eyes under straight brows, a small smile. A pale blazer, a pink bow, a parted bob.
add(19, {
  blushK: .48, noseK: .7, lipK: .85, lipGloss: .28, lips: '#c23a5e', lidK: .3, back: wall(
    '#0f5472', '#3698c2'
  ), view: frame(0.31, 1.7), crop: frame(0.54, 1.2),
  hair: { c: '#2c1d2c' },
  face: {
    w: .284, midY: .42, jaw: .134, jawR: .094, jawY: .25, chin: .056, chinH: .052, low: .105, neck: .108, cheekX: .175, cheekY: .37, cheek: .95, apple: 1.05,
    ridge: .1, socket: .3, noseW: .021, noseY: .362, tip: .034, noseOut: -.03, bridge: .012, wing: .6, wingK: .05, fold: .4, crow: .4, crease: .9,
    shape: [[0, .96], [.2, .98], [.4, 1.01], [1, 1]]
  },
  eye: {
    x: .13, y: .478, w: .085, up: eye3(0, .044, .058, .046, .002), lo: eye3(0, -.02, -.027, -.021, 0), iris: '#45260f', irisLow: '#b87430', r: .05, lash: .0095,
    wing: .01, ink: '#160c10'
  },
  mouth: { y: .232, w: .082, x: 0, up: lips(.017, .002, -.003, .002, .02), lo: lips(.015, -.014, -.026, -.014, .018), lipU: .013, lipL: .019 },
  brow: brow('#33222c', [
    [.052, .612, .013], [.1, .624, .018], [.16, .622, .016], [.215, .605, .007]
  ], [[.052, .606, .013], [.1, .615, .018], [.16, .612, .016], [.215, .594, .007]], { d: .013, ribs: 0 }),
  body: { w: .5, y: -.38, d: .125, chest: .27, creased: .6 }, pose: { yaw: -.09, roll: .055, body: .15, tall: .9, lift: .025 }
},
  {
    coat: ['frontrow', { c: '#b9cbe8', lapel: '#cddaf0', under: { shirt: '#f8f4ec', bow: { c: '#e0457b', kind: 'floppy' } } }],
    with: [['badge', { n: 2, x: .31, y: -.32, r: .074 }]], hair: ['sidebob'], glasses: ['square', { c: '#8a2440', w: .0085, rx: .106 }],
    ear: ['studs', { c: '#f1ece6' }]
  });

// 20, The Legend: a silver fox: long square jaw with a cleft, a straight nose, a smile on one side. A white dinner jacket with dark lapels.
add(20, {
  shaved: .3, shadow: '#6e625c', blushK: .45, noseK: .9, lipK: 0.66, lidK: .36, back: wall(
    '#54400f', '#a8842a'
  ), view: frame(0.32, 1.8), crop: frame(0.56, 1.27),
  hair: { c: '#ddd8d0' },
  face: {
    w: .276, midY: .41, jaw: .176, jawR: .088, jawY: .205, chin: .1, chinH: .066, low: .075, neck: .162, cheekX: .186, cheekY: .39, cheek: 1.05, apple: 1,
    noseW: .034, noseY: .322, tip: .039, noseOut: .01, bridge: .03, wing: .9, fold: .7, foldX: .004, crow: 1.4, pouch: .5, hood: .6, ridge: .7, socket: .8,
    lines: .8, shape: [[0, .99], [.2, 1], [.4, .99], [1, 1]], mould: cleft(.045)
  },
  eye: {
    x: .123, y: .47, w: .086, up: eye3(0, .03, .042, .033, -.002), lo: eye3(0, -.013, -.018, -.015, -.002), iris: '#2f6590', irisLow: '#9ad2ea', r: .0445,
    lash: .0068, ink: '#2c1a14', squintR: .12
  },
  mouth: { y: .192, w: .114, x: .003, up: lips(.024, .002, -.002, .006, .034), lo: lips(.022, -.022, -.038, -.02, .032), lipU: .011, lipL: .016 },
  brow: brow('#9a958e', [
    [.042, .565, .016], [.09, .583, .023], [.155, .585, .021], [.22, .556, .007]
  ], [[.042, .58, .016], [.09, .61, .023], [.155, .622, .021], [.22, .59, .007]], { d: .02, ribs: 5, grey: '#d8d3cb', greyK: .4 }),
  body: { w: .66, y: -.38, d: .165, chest: .3 }, pose: { yaw: .07, roll: -.045, body: -.13, tall: .97 }
},
  {
    coat: ['frontrow', { c: '#f1ede4', lapel: '#26304a', button: '#26304a', under: { shirt: '#f7f3ea', tie: { c: '#d9a94a' } } }],
    with: [['cueball', { x: .3, y: -.32, r: .074 }]], hair: ['combed', { grey: '#f7f4ee', greyK: .5, high: .72 }]
  });

// 21, The Maestra
pilot(21, { ...pilots.maestra, view: frame(.32, 1.72), crop: frame(.54, 1.19, .02) });
// 22, The Virtuosa: about sixty, silver, pearls and violet.
add(22, {
  blushK: .42, noseK: .7, lips: '#a3203f', lipK: .92, lipGloss: .3, lidK: .4, open: true, hair: { c: '#c6c2cf' },
  face: {
    w: .268, midY: .42, jaw: .142, jawR: .084, jawY: .225, chin: .07, chinH: .058, chinOut: .006, low: .085, neck: .106, cheekX: .188, cheekY: .4, cheek: 1.1,
    apple: .95, ridge: .2, socket: .6, noseW: .023, noseY: .324, tip: .034, noseOut: 0, bridge: .02, wing: .62, wingK: .045, fold: .5, crow: 1.1, pouch: .35,
    hood: .6, crease: 1.3, lines: .3, shape: [[0, .98], [.2, .99], [.4, 1], [1, .98]]
  },
  eye: {
    x: .121, y: .475, w: .09, up: eye3(0, .031, .045, .042, .01), lo: eye3(0, -.015, -.02, -.014, .006), iris: '#4a4478', irisLow: '#a9a0dc', r: .047,
    tilt: .004, lash: .0095, wing: .014, ink: '#1a1018'
  },
  mouth: { y: .2, w: .112, x: .001, up: lips(.024, .003, -.002, .005, .032), lo: lips(.022, -.02, -.034, -.019, .03), lipU: .012, lipL: .018 },
  brow: {
    c: '#8b8494', l: [[.044, .592, .007], [.085, .606, .0125], [.14, .608, .012], [.195, .584, .008], [.226, .552, .0035]],
    r: [[.044, .604, .007], [.085, .63, .0125], [.14, .643, .012], [.192, .624, .008], [.226, .586, .0035]], d: .011
  },
  body: { w: .5, y: -.39, d: .122, chest: .27, creased: .55 }, back: wall('#8a560c', '#dba238'),
  pose: { yaw: -.08, roll: .05, pitch: -.01, body: .2, tall: .93, lift: .03 }, view: frame(0.41, 1.78), crop: frame(0.63, 1.28)
},
  {
    coat: ['frontrow', { c: '#5b2c86', lapel: '#7a45ab', cut: 'shawl', under: {} }], with: ['silk', 'pearls', ['badge', { n: 12, x: .27, y: -.33, r: .074 }]],
    hair: 'sweptUp', ear: ['studs', { c: '#fff6ea', r: .027 }]
  });

// 23, The Conductor: about forty-eight, in evening dress: broad, warm and well fed, laughing with his eyes as the last chord fades.
add(23, {
  blushK: .45, noseK: .9, lipK: .6, lidK: .3, hair: { c: '#46291b' },
  face: {
    w: .296, midY: .4, jaw: .18, jawR: .092, jawY: .222, chin: .096, chinH: .066, chinOut: .01, low: .07, neck: .178, cheekX: .182, cheekY: .375, cheek: 1,
    apple: 1.15, ridge: .7, socket: .6, noseW: .035, noseY: .336, tip: .038, noseOut: .008, bridge: .032, wing: .8, wingK: .06, fold: .58, crow: 1.4,
    pouch: 0, hood: .2, lines: 0, shape: [
      [0, 1], [.2, 1], [.4, 1.01], [1, 1]
    ],
    mould: dent([[0, .062, .3, .002], [0, 0, .28, .002]], .042, .065) /* a hint of a cleft: the chin is stroked smooth after it */
  },
  eye: {
    x: .131, y: .472, w: .095, up: eye3(-.003, .036, .052, .04, -.003), lo: eye3(-.003, -.011, -.013, -.011, -.003), iris: '#3a4a30', irisLow: '#a8bc6c',
    r: .049, lash: .0085, ink: '#160d0c'
  },
  mouth: { y: .205, w: .132, x: .004, up: lips(.036, .005, -.003, .005, .038), lo: lips(.034, -.038, -.066, -.037, .036), lipU: .011, lipL: .016, teeth: .62 },
  brow: brow('#301c15', [
    [.05, .592, .013], [.098, .612, .021], [.16, .618, .02], [.216, .594, .012], [.246, .562, .006]
  ], [[.05, .592, .013], [.098, .614, .021], [.16, .622, .02], [.216, .6, .012], [.246, .566, .006]], { d: .018, ribs: 5 }),
  body: { w: .66, y: -.38, d: .17, chest: .31 }, back: wall('#4e0f1c', '#a02c3e'),
  pose: { yaw: .07, roll: .06, pitch: -.02, body: -.12, tall: .93 }, view: frame(.33, 1.8), crop: frame(.55, 1.28)
},
  { coat: ['tails', { vest: '#efe5d2' }], with: ['baton', ['badge', { n: 8, x: .35, y: -.32, r: .074 }]], hair: 'waves' });

// 24, The Impresario: about fifty-eight, the man who signs everybody.
add(24, {
  blushK: .55, noseK: 1.3, lipK: .5, lidK: .34, hair: { c: '#40312d' },
  face: {
    w: .306, midY: .4, jaw: .204, jawR: .114, jawY: .235, chin: .1, chinH: .07, neck: .2, cheek: 1.05, apple: 1.35, appleX: .135, noseW: .058, noseY: .318,
    tip: .058, noseOut: .024, wing: 1.35, bridge: .036, fold: 1.3, foldX: .016, crow: 1.5, pouch: 1.1, hood: .7, lines: .9,
    shape: [[0, 1], [.2, 1.04], [.35, 1.04], [.5, 1], [1, 1]]
  },
  eye: {
    x: .132, y: .466, w: .073, up: [[-1, .0], [-.55, .025], [0, .035], [.5, .028], [1, -.004]],
    lo: [[-1, 0], [-.5, -.009], [0, -.012], [.5, -.011], [1, -.004]], iris: '#4a2c14', irisLow: '#b07a3a', r: .042, tilt: -.004, lash: .0065, ink: '#2a140d'
  },
  mouth: {
    y: .172, w: .13, x: 0, up: [[-1, .034], [-.5, .008], [0, 0], [.5, .008], [1, .034]], lo: [[-1, .032], [-.6, -.03], [0, -.06], [.6, -.03], [1, .032]],
    lipU: .011, lipL: .016, teeth: .62
  },
  brow: {
    c: '#3a2c29', grey: '#a89c94', greyK: .22, l: [[.05, .566, .015], [.1, .588, .024], [.165, .594, .023], [.22, .57, .015], [.25, .54, .007]],
    r: [[.05, .572, .015], [.1, .598, .024], [.165, .606, .023], [.22, .582, .015], [.25, .55, .007]], d: .021, ribs: 5
  },
  body: { w: .72, y: -.38, d: .18, chest: .33 }, back: wall('#14234f', '#3a5cae'),
  pose: { yaw: -.07, roll: .035, pitch: 0, body: .12, tall: .96 }, view: frame(0.31, 1.86), crop: frame(0.56, 1.34)
},
  {
    coat: ['greatcoat', { c: '#b58a54', lapel: '#651c30' }], with: ['cravat', ['badge', { n: 14, x: .43, y: -.33, r: .074 }]],
    hat: ['fedora', { c: '#7a2036', band: '#1c5a44' }], hair: ['side', { c: '#40312d', temples: '#b9b0a8' }],
    beard: ['pointed', { c: '#40312d', core: '#d8d0c8', grey: '#b9aea4', greyK: .18 }]
  });

/** A member in one of the six tones, 0 to 5: only colours change. */
export const worn = (S: Member, tone: number): Person => ({ ...S, ...tinted(S.own, tone) });
