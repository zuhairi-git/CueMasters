// The members' club at dusk: the five rivals of the first world, their windows on five cities, and the few parts only they wear.
import type { Backdrop, Person, Point, Relief } from './types';
import type { Wearer } from './kit/fabric';
import type { Under } from './kit/clothes';
import type { HairOptions } from './kit/hair';
import { abs, sin, cos, max, min, hypot, exp, floor, clamp, mix, step, unit, cross, curve, orb, lin } from './engine/clay';
import { shade, stuff, stock, trimmed, dressed } from './kit/fabric';
import { also, over } from './kit/finish';
import { beneath } from './kit/clothes';
import { LONG, kit, wing, plait, binding, tache, chin } from './kit/hair';
import * as pilots from './kit/pilots';

/** Lit windows between two heights and two sides. */
interface Panes { at: Point; q: Relief; k?: number }
interface Town {
  sky: string[]; sun?: [number, number, number, number, string, number]; town: [string, ...Relief[]][]; lights?: Panes[];
  glow?: string; bright?: number; mid?: number;
}

// ---------------------------------------------------------------- the window
const soft = .008, inside = (d: number) => step(soft, -soft, d);
/** Shapes of a town, as distances (below nought: inside), from the places of the corners. */
const block = (a: number, b: number, top: number): Relief => (x, y) => max(a - x, x - b, top - y);
const gable = (a: number, b: number, top: number, eave: number): Relief => (x, y) => max(a - x, x - b, top + (eave - top) * abs(2 * x - a - b) / (b - a) - y);
const dome = (cx: number, base: number, r: number, h = r): Relief => (x, y) => max(hypot(x - cx, (y - base) * r / h) - r, y - base - .01);
const disc = (cx: number, cy: number, r: number): Relief => (x, y) => hypot(x - cx, y - cy) - r;
const spire = (cx: number, top: number, foot: number, w: number): Relief => (x, y) => max(abs(x - cx) - w * clamp((y - top) / (foot - top)), top - y, y - foot);
/** Lit windows in a box: a grid of `n` by `m`, some of them dark. */
const panes = (a: number, b: number, top: number, foot: number, n: number, m: number, seed = 1, share = .55): Panes => ({
  at: [a, b, top, foot], q: (x, y) => {
    const u = (x - a) / (b - a) * n, v = (y - top) / (foot - top) * m, i = floor(u), j = floor(v), h = sin(i * 12.99 + j * 78.2 + seed) * 43758.5;
    return h - floor(h) < share ? step(.42, .1, abs(u - i - .5)) * step(.46, .12, abs(v - j - .5)) : 0;
  }
});
/** A dark room, one arched window behind the head, a town out of focus, two lamps on the wall. `sky`: colours from the top
    down to the roofs; `sun`: [x, y, width, height, colour, strength]; `town`: [colour, shape, ...shapes] from the furthest
    to the nearest; `lights`: panes, `glow` their colour. */
const club = ({ sky, sun, town, lights = [], glow = '#ffc46a', bright = .55, mid = .5 }: Town): Backdrop => {
  const S = sky.map(lin), T = town.map(([c, ...f]) => ({ c: lin(c), F: f })), G = lin(glow), U = sun && lin(sun[4]);
  return (x, y, c) => {
    const Y = y * 7 / 6, blob = (a: number, b: number, r: number) => exp(-((x - a) ** 2 + (Y - b) ** 2) / (r * r)), R = .37, spring = .5;
    const d = Y < spring ? hypot(x - mid, Y - spring) - R : abs(x - mid) - R, pane = step(.008, -.008, d);
    const frame = step(.045, .033, d) * (1 - pane), lamp = blob(.045, .3, .13) + blob(.965, .3, .13);
    const core = blob(.045, .3, .035) + blob(.965, .3, .035), dim = .8 + .35 * step(1.2, .2, Y);
    c[0] = .032 * dim + .16 * lamp + .5 * core; c[1] = .022 * dim + .075 * lamp + .3 * core; c[2] = .034 * dim + .03 * lamp + .12 * core;
    if (frame > 0) {
      const l = .7 + .5 * step(.9, .1, Y);
      c[0] = mix(c[0], .2 * l, frame);
      c[1] = mix(c[1], .085 * l, frame);
      c[2] = mix(c[2], .04 * l, frame);
    }
    if (pane <= 0) return;
    const t = clamp((Y - .13) / .72) * (S.length - 1), i = min(S.length - 2, floor(t)), e = t - i;
    const k = [0, 1, 2].map(j => mix(S[i][j], S[i + 1][j], e)), low = 1 - .55 * step(.8, 1.1, Y);
    if (sun && U) { const g = sun[5] * exp(-(((x - sun[0]) / sun[2]) ** 2) - ((Y - sun[1]) / sun[3]) ** 2); for (let j = 0; j < 3; j++) k[j] += U[j] * g; }
    for (const { c: col, F } of T) {
      let q = 9;
      for (const f of F) q = min(q, f(x, Y));
      if (q < soft) { const a = inside(q), haze = .82 + .3 * step(.5, .95, Y); for (let j = 0; j < 3; j++) k[j] = mix(k[j], col[j] * haze, a); }
    }
    for (const { at: [a, b, p, q], q: f, k: own = 1 } of lights) if (x > a && x < b && Y > p && Y < q) {
      const g = f(x, Y) * bright * own;
      for (let j = 0; j < 3; j++) k[j] = mix(k[j], G[j], g);
    }
    const bar = max(step(.013, .006, abs(x - mid)), step(.013, .006, abs(Y - spring)));
    c[0] = mix(c[0], mix(k[0] * low, .1, bar), pane); c[1] = mix(c[1], mix(k[1] * low, .045, bar), pane); c[2] = mix(c[2], mix(k[2] * low, .035, bar), pane);
  };
};
/** Tall narrow houses side by side, their fronts turned to the water: [left, right, ridge, eave]. */
const row = (L: Point[]) => L.map(([a, b, t, e]) => gable(a, b, t, e));
const windows = {
  // Helsinki, a summer night that never gets dark: the white cathedral over the harbour
  helsinki: club({
    sky: ['#1f4a6c', '#4a8298', '#9fc2bd', '#d9cbb0'], sun: [.8, .84, .25, .12, '#ffcf9a', .25], glow: '#ffdf9c', bright: .45,
    town: [
      ['#6f98a4', block(.1, .9, .8), gable(.62, .7, .74, .8), block(.77, .82, .72)],
      ['#a9c0c0', block(.15, .3, .7), block(.2, .25, .6), gable(.185, .265, .66, .71), block(.155, .185, .665), block(.265, .295, .665)],
      ['#3f7f7c', dome(.225, .6, .028, .042), dome(.17, .665, .016, .024), dome(.28, .665, .016, .024), spire(.225, .5, .565, .005)],
      ['#2c5566', block(.1, .9, .83), gable(.3, .4, .775, .83), block(.72, .78, .765), gable(.79, .88, .76, .82)],
      ['#274a5c', spire(.75, .6, .84, .005), spire(.815, .56, .84, .005)]
    ],
    lights: [panes(.16, .29, .73, .8, 7, 2, 3, .9), panes(.72, .87, .79, .9, 7, 3, 5, .4)]
  }),
  // Stockholm at sunset, purple over the water: the tower of the city hall with its three crowns
  stockholm: club({
    sky: ['#3d3a78', '#6a4f8c', '#a8689a', '#d98a94'], sun: [.56, .86, .5, .2, '#ff9a6a', .35],
    town: [
      ['#8a5a8c', block(.1, .9, .82), gable(.6, .7, .74, .82), spire(.79, .5, .74, .014), block(.776, .804, .72)],
      ['#5d3f6e', block(.175, .245, .5), block(.19, .23, .455), block(.15, .4, .75), gable(.3, .36, .71, .76)],
      ['#3f7a72', dome(.21, .455, .016, .02), spire(.21, .39, .44, .004)],
      ['#47305a', ...row([[.12, .2, .78, .81], [.2, .27, .8, .83], [.7, .77, .76, .8], [.77, .83, .73, .78], [.83, .9, .77, .8]]), block(.1, .9, .86)]
    ],
    lights: [panes(.185, .235, .53, .74, 2, 5, 2, .5), panes(.7, .87, .8, .95, 9, 4, 4, .5), panes(.13, .28, .84, .95, 8, 3, 7, .5)]
  }),
  // Copenhagen in the blue hour: gabled houses along the canal, every window lit
  copenhagen: club({
    sky: ['#172a58', '#2c4a80', '#5474a2', '#8b93b0'], sun: [.3, .86, .4, .14, '#e8a48a', .2], bright: .6,
    town: [
      ['#4a628c', block(.1, .9, .8), spire(.725, .5, .72, .011), block(.712, .738, .68)], ['#8a4a44', ...row([[.13, .19, .6, .67], [.755, .82, .575, .65]])],
      ['#3b5a78', ...row([[.19, .245, .64, .7], [.695, .755, .63, .69]])], ['#a3713c', ...row([[.245, .3, .61, .68], [.82, .88, .62, .69]])],
      ['#1d2c4c', block(.1, .9, .9), spire(.16, .72, .92, .004), spire(.79, .7, .92, .004)]
    ],
    lights: [
      panes(.135, .185, .68, .88, 2, 5, 1, .7), panes(.195, .24, .71, .88, 2, 4, 3, .7), panes(.25, .295, .69, .88, 2, 5, 6, .7),
      panes(.7, .75, .7, .88, 2, 4, 8, .7), panes(.76, .815, .66, .88, 2, 5, 11, .7), panes(.825, .87, .7, .88, 2, 4, 14, .7)
    ]
  }),
  // Berlin in the mist before sunrise: the television tower and the gate
  berlin: club({
    sky: ['#4c5a70', '#74808e', '#b0a49c', '#e0b48e'], sun: [.24, .84, .22, .16, '#ffb070', .4], glow: '#ffdca0', bright: .5,
    town: [
      ['#8d8c90', block(.1, .9, .82), block(.6, .67, .76), block(.3, .38, .75)],
      ['#5f6470', spire(.215, .3, .56, .007), disc(.215, .56, .028), spire(.215, .5, .88, .014)],
      ['#6d6a70', block(.69, .86, .7), block(.72, .83, .675), gable(.755, .795, .64, .68)],
      ['#454a58', block(.13, .19, .76), block(.25, .33, .79), block(.1, .9, .87)]
    ],
    lights: [{
      at: [.69, .86, .735, .87], q: (x, y) => {
        const u = (x - .695) / .032, i = floor(u);
        return i >= 0 && i < 5 ? step(.38, .24, abs(u - i - .5)) : 0;
      }, k: 1.1
    }, {
      at: [.187, .243, .55, .572], q: (x, y) => .6 * step(1, .5, hypot((x - .215) / .027, (y - .561) / .009))
    }, panes(.135, .185, .78, .87, 3, 3, 2, .4), panes(.255, .325, .81, .87, 4, 2, 5, .4)]
  }),
  // London, late: the clock tower over a dark river
  london: club({
    sky: ['#121a3a', '#232a56', '#4a3f6c', '#8a5f68'], sun: [.24, .86, .3, .16, '#ffa95a', .3], bright: .7,
    town: [
      ['#33325a', block(.1, .9, .82), block(.64, .7, .74), dome(.77, .72, .045, .055), spire(.77, .6, .68, .004), block(.725, .815, .71)],
      ['#4b3c46', block(.175, .245, .5), block(.167, .253, .6), gable(.17, .25, .47, .505)], ['#2c2c48', gable(.18, .24, .36, .49), spire(.21, .33, .4, .006)],
      ['#1b1c38', block(.7, .76, .8), gable(.8, .88, .74, .79), block(.27, .34, .79), block(.1, .9, .86)]
    ],
    lights: [{
      at: [.17, .25, .5, .6], q: (x, y) => {
        const q = hypot(x - .21, y - .55), h = min(max(abs(x - .21) - .0035, y - .551, .525 - y), max(abs(y - .55) - .0035, x - .228, .209 - x));
        return step(.033, .026, q) * step(-.002, .004, h);
      }, k: 1.3
    }, panes(.18, .24, .62, .86, 3, 6, 4, .5), panes(.7, .88, .81, .88, 9, 2, 1, .45), panes(.27, .34, .8, .86, 4, 2, 6, .5)]
  }),
};

// ---------------------------------------------------------------- what is only worn here
/** A long coat whose collar is turned up round the neck, over a roll-neck. */
const upturned = (F: Wearer, {
  c = '#5e1626', lapel = shade(c, 1.1), under = { roll: '#24212c' }, button = '#b8b4bc'
}: { c?: string; lapel?: string; under?: Under; button?: string } = {}) => {
  const { w, N, n } = F, t = .056, g = .3 * w;
  beneath(F, under, 'roll', { reach: N + .1 });
  F.shell({ t, gap: [[-.6, g * .85], [-.36, g * .82], [-.06, g * 1.02], [.16, N], [.3, N]] }, stuff(c, { seam: w - .07 }));
  const m = stuff(lapel, { low: .8 }), f = F.off(t), P = F.on(f), R = (a: number, r: number, d: number) => F.ring(a, n + r, d);
  // the lapels, and the collar: from the notch it climbs to the jaw and stands round the nape
  const e = curve([[-.6, g * .85], [-.36, g * .82], [-.06, g * 1.02], [.16, N]]);
  const at = (u: number, k: number, up = 0) => { const h = mix(-.36, .14, u); return P(e(h) - .012 + k * w * .34, h + up); };
  F.lay3(f, [
    [-.3, .03, .12, 0], [-.05, .02, .22, -.01], [.25, .0, .52, -.02], [.52, .0, .84, -.02], [.72, .0, .98, .012], [.84, .02, .66, .03], [.98, .06, .3, .04]
  ].map(([u, a, b, up]) => [at(u, a), at(u, b, up), .038, 1]), m, { whole: false, across: 26, arch: .014 });
  F.lay3((x, y, z) => f(x, y, z) - .012, [
    [R(38, .085, .1), R(47, .21, .1), .036, 0], [R(42, .08, .17), R(52, .245, .25), .038, 0], [R(54, .075, .22), R(60, .235, .38), .038, 0],
    [R(76, .075, .28), R(78, .215, .45), .038, 0], [R(115, .07, .33), R(115, .19, .52), .038, 0], [R(180, .065, .35), R(180, .175, .56), .038, 0]
  ], m, { across: 26, calm: 8, per: 8 });
  for (const dy of [-.33, -.5]) F.stud(F.off(t + .002), g + .07, dy, .03, stuff(button, { gloss: .6, power: 30 }));
};
/** Lena's: parted deep on one side, laid smooth over the ear and tied in a low knot; a few silver threads at that one temple. */
const lowknot = (F: Wearer, o: HairOptions & { part?: number; side?: number; threads?: Point[]; silver?: string } = {}) => {
  const k = kit(F, o), P = o.part ?? 20, q = o.side ?? -1;
  k.cap(LONG); k.nape(-26); for (const z of [1, -1]) k.flow(wing(P, z).map(L => L.map(([a, e, l, w]) => [a, e, l * .6, w])), 6, { ribs: 8, deep: .09 });
  const c = [q * .3, .225, -.18], N = unit([q * .3, .1, .95]), X = unit(cross([0, 1, 0], N)), Y = cross(N, X), r = .1;
  const K = [...Array(25)].map((_, i) => {
    const a = 2.3 - i * .5, R = r * (1 - i / 28) ** .75, w = r * .44 * (1 - i / 50) * min(1, .4 + i * .3);
    return [...[0, 1, 2].map(j => c[j] + X[j] * cos(a) * R * q + Y[j] * sin(a) * R * .94 + N[j] * (.05 + i * .0036)), w, w * 1.1];
  });
  k.lay(K, { out: () => N, n: 3, ribs: 5, deep: .1 });
  k.H(orb([0, 1, 2].map(j => c[j] - N[j] * .01), [r * 1.17, r * 1.13, r * .9], 30, 20), { ...k.dye(k.c), paint: null, c: k.dye(k.c).c.map(v => v * .6) });
  for (const [e0, u] of o.threads ?? [[0, .0075], [6, .006], [13, .005]])
    k.lay([
      [30, 25 + e0, .066, .3], [44, 17 + e0, .078, 1], [60, 6 + e0, .08, 1], [78, -9 + e0, .072, .8], [94, -20 + e0, .05, .2]
    ].map(([a, e, l, w]) => k.on(q * a, e, l, u * w, u * w)), { n: 5, round: 8, ribs: 0, c: o.silver ?? '#b9b6ba', out: k.s.out });
};
/** Sir Edmund's: silver, high at the temples, thrown back in three slow waves, fuller over the ears. */
const statesman = (F: Wearer, o: HairOptions = {}) => {
  const k = kit(F, o);
  k.cap([[0, .86], [16, .88], [30, .92], [44, .86], [54, .72], [64, .6], [76, .44], [92, .42], [100, .5], [115, .4], [140, .2], [180, .12]]); k.nape();
  k.sides([[52, 26, 50, .056, .06], [56, 14, 38, .058, .066], [62, 1, 24, .056, .064], [69, -12, 10, .05, .054], [74, -23, -4, .042, .04]]);
  k.flow([
    [-.74, .8, 14], [-.42, .95, 6], [-.02, 1.1, 0], [.4, 1, 6], [.74, .8, 14]
  ].map(([x, u, d]) => [
    [x * .94 - .03, 27 + d, -.018, .02], [x - .01, 36 + d, .045 * u, .05], [x + .02, 50 + d * .7, .098 * u, .066], [x + .03, 70 + d * .4, .105 * u, .07],
    [x, 96, .09 * u, .07], [x * .92, 124, .05, .06], [x * .84, 148, .01, .02]
  ]), 9, { ribs: 7, deep: .13 }, k.over);
};
/** A crown plait: combed up from a soft hairline, a thick plait laid over it, one that hangs before the shoulder. */
const garland = (F: Wearer, o: HairOptions & { part?: number; fat?: number } = {}) => {
  const k = kit(F, o), q = k.q;
  k.cap(LONG);
  k.nape(-26); for (const z of [1, -1]) k.flow(wing((o.part ?? 14) * q, z).map(L => L.map(([a, e, l, w]) => [a, e, l * .72, w * .8])), 6, { ribs: 7 });
  plait(k, [
    [-122, -8], [-94, 9], [-68, 26], [-37, 41], [0, 48], [37, 41], [68, 26], [94, 9], [122, -8]
  ].map(([a, e]) => k.on(a, e, .085, .068).slice(0, 4)), p => k.s.out(p), { n: 3, round: 22 });
  const w = o.fat ?? 1;
  const e = plait(k, k.rest([
    [.22, .42, -.2, .04], [.3, .28, -.13, .06], [.335, .13, -.05, .068], [.345, -.03, .04, .07], [.33, -.2, .12, .068], [.315, -.36, .15, .06],
    [.305, -.47, .16, .04]
  ].map(([x, y, z, u]) => [x * q, y, z, u * w]), .01), () => unit([.25 * q, .1, 1]), { n: 3, round: 22, mat: k.falls });
  binding(k.H, [e[0], e[1] - .02, e[2]], [0, 1, 0], .036, o.tied ?? '#1d565a', k.falls);
  k.lay([[e[0], e[1], e[2], .03], [e[0], e[1] - .05, e[2], .045], [e[0], e[1] - .13, e[2], .008]].map(p => [...p, p[3] * .8]), { mat: k.falls });
};
/** A waxed moustache whose points turn up once. */
const waxed = (F: Wearer, o: HairOptions) => tache(chin(F, o), [
  [-.006, .262, .03], [.03, .253, .042], [.072, .232, .045], [.115, .213, .036], [.155, .212, .026], [.19, .234, .017], [.206, .268, .0105], [.204, .296, .005]
], { free: true, twist: 1 });
/** Two black studs down a dress shirt. */
const jet = (F: Wearer) => { for (const dy of [-.03, -.13]) F.stud(F.off(.01), .002, dy, .0165, { c: lin('#1c1822'), gloss: 1, power: 40, deep: .5 }); };
stock({ coat: { upturned }, with: { jet }, hair: { lowknot, statesman, garland }, beard: { waxed } });

// ================================================================ the five
/** Clothes that grow darker towards the foot of the picture, where the name is written. */
const evening = (S: Person, k = .16) => {
  const foot = S.view.cy - S.view.side * 7 / 12, low = foot + .1 * S.view.side, high = foot + .36 * S.view.side;
  return also(S, function(items) {
    if (this.whole) return; // nothing is written on somebody shown from head to foot
    for (const i of items) if (!i.head || i.mat.throat) i.mat = over(i.mat, (s, col) => {
      const e = mix(k, 1, step(low, high, s.y));
      for (let j = 0; j < 3; j++) col[j] *= e;
      s.gloss *= e;
    });
  });
};
const aino = evening(dressed({
  seam: .05, // the roll-neck reaches the chin: no bare neck is drawn over it
  skin: '#fbdcc8', blush: '#e8806a', lip: '#c04a52', blushK: .42, noseK: .9, lipK: .75, lipGloss: .22, lidTone: '#cf9a86', lidK: .3, hair: { c: '#a98a68' },
  face: {
    w: .292, midY: .41, jaw: .154, jawR: .092, jawY: .232, chin: .08, chinH: .06, chinOut: .012, low: .088, neck: .124, cheekX: .19, cheekY: .385, cheek: 1,
    apple: 1, appleY: .3, ridge: .5, socket: .8, noseW: .03, noseY: .355, tip: .037, noseOut: -.012, bridge: .014, wing: .8, wingK: .035, wingY: .006, fold: .8,
    foldX: .008, crow: 1.5, pouch: .7, hood: .9, crease: 1, shape: [[0, .98], [.12, 1], [.25, 1.005], [.4, 1.01], [.6, 1], [1, .98]]
  },
  eye: {
    x: .133, y: .469, w: .079, up: [[-1, .002], [-.55, .026], [0, .035], [.5, .029], [1, -.002]],
    lo: [[-1, 0], [-.5, -.014], [0, -.02], [.5, -.017], [1, .002]], iris: '#5c8090', irisLow: '#c4dfe4', r: .041, tilt: -.004, lash: .007, ink: '#3a261e'
  },
  mouth: {
    y: .212, w: .115, x: .012, up: [[-1, .034], [-.5, .005], [0, -.003], [.5, .001], [1, .02]],
    lo: [[-1, .031], [-.5, -.001], [0, -.01], [.5, -.006], [1, .017]], lipU: .01, lipL: .0145, teeth: -3
  },
  brow: {
    c: '#86644a', l: [[.06, .588, .009], [.105, .596, .0135], [.16, .595, .013], [.215, .572, .009], [.248, .544, .004]],
    r: [[.06, .6, .009], [.105, .615, .0135], [.16, .617, .013], [.215, .594, .009], [.248, .562, .004]], d: .013, ribs: 3
  },
  body: { w: .54, y: -.38, d: .135, chest: .28, creased: .6 }, back: windows.helsinki, pose: {
    yaw: -.09, roll: -.05, pitch: .015, body: .12, tall: .93, lift: .02
  }, view: { cx: 0, cy: .3, side: 1.44 }, square: { cx: 0, cy: .37, side: 1.54 }, crop: { cx: 0, cy: .53, side: 1.18 },
}, {
  coat: ['frontrow', { c: '#17494e', lapel: '#1f6166', cut: 'shawl', under: { roll: '#c3d6d4' } }], hair: ['garland', { flip: 1, gloss: .22 }],
  with: [['necklace', { gem: '#2fa3b4', tucked: true, drop: .2 }], ['cue', { a: [.42, -.95, -.5], b: [.62, 1.0, -.5] }]], ear: ['studs', { c: '#2fa3b4' }]
}));

const elsa = evening({ ...pilots.elsa, mouth: { ...pilots.elsa.mouth, x: -.013 }, back: windows.stockholm, square: { cx: 0, cy: .35, side: 1.54 } }, .3);
const magnus = evening({
  ...pilots.magnus, back: windows.copenhagen, square: { cx: -.02, cy: .36, side: 1.68 }, crop: { cx: .01, cy: .535, side: 1.23 }, after: trimmed
}, .4);

const lena = evening(dressed({
  skin: '#f0c7ab', blush: '#d0604c', lip: '#a85c56', blushK: .42, noseK: .8, lipK: .75, lipGloss: .1, lidTone: '#a86e5c', lidK: .34, hair: { c: '#231c22' },
  face: {
    w: .266, midY: .41, jaw: .15, jawR: .084, jawY: .215, chin: .066, chinH: .06, chinOut: .01, low: .068, neck: .112, cheekX: .178, cheekY: .392, cheek: 1.05,
    appleX: .122, apple: .8, ridge: .7, socket: .75, noseW: .028, noseY: .322, tip: .037, noseOut: .01, bridge: .024, wing: .75, wingK: .04, wingY: .01,
    fold: .6, foldX: 0, crow: 1.1, pouch: .5, hood: .6, crease: 1, shape: [[0, .97], [.12, .97], [.25, .97], [.4, .985], [.6, 1], [1, 1]]
  },
  eye: {
    x: .119, y: .476, w: .079, up: [[-1, 0], [-.55, .024], [0, .034], [.5, .03], [1, .002]], lo: [[-1, 0], [-.5, -.014], [0, -.018], [.5, -.015], [1, .002]],
    iris: '#4a6474', irisLow: '#b0c8d0', r: .04, tilt: .002, lash: .0068, ink: '#2a1c1c'
  },
  mouth: {
    y: .188, w: .1, x: -.008, up: [[-1, .014], [-.5, .003], [0, -.002], [.5, .004], [1, .023]],
    lo: [[-1, .011], [-.5, -.002], [0, -.008], [.5, -.001], [1, .02]], lipU: .011, lipL: .0165, teeth: -3
  },
  brow: {
    c: '#3a2c2c', l: [[.048, .582, .01], [.09, .594, .0155], [.148, .6, .0145], [.2, .584, .0095], [.234, .558, .004]],
    r: [[.048, .592, .01], [.09, .616, .0155], [.146, .634, .0145], [.198, .622, .0095], [.232, .594, .004]], d: .013, ribs: 3
  },
  body: {
    w: .52, y: -.4, d: .13, chest: .27, creased: .6
  }, back: windows.berlin, pose: {
    yaw: .13, roll: .03, pitch: .02, body: -.16, tall: .97, lift: .0
  }, view: { cx: .02, cy: .325, side: 1.5 }, square: { cx: .02, cy: .385, side: 1.58 }, crop: { cx: -.02, cy: .54, side: 1.22 },
}, {
  coat: ['upturned', { c: '#3a4d66', lapel: '#4a607c' }], hair: 'lowknot', glasses: ['square', { c: '#8f97a4', rx: .098, w: .0044, d: .006, gloss: .8 }],
  ear: ['studs', { c: '#c9ccd6', r: .014 }],
  with: ['grip', { side: 1, sleeve: '#3a4d66', cuff: 1.25, glove: '#2a2630', leather: { gloss: .4, power: 16, rim: 1.3 } }]
}));

const edmund = evening(dressed({
  skin: '#efc3a4', blush: '#d0604c', lip: '#a8584a', blushK: .5, noseK: 1.3, lipK: .5, lidTone: '#a86a54', lidK: .36, hair: { c: '#c9c5c2' },
  face: {
    w: .272, midY: .4, jaw: .166, jawR: .09, jawY: .2, chin: .076, chinH: .07, chinOut: .014, low: .05, neck: .135, cheekX: .18, cheekY: .39, cheek: 1.05,
    apple: .55, appleY: .3, ridge: 1.3, socket: 1.1, noseW: .04, noseY: .3, tip: .044, noseOut: .034, bridge: .03, wing: 1, fold: 1.7, foldX: .002, crow: 1.8,
    pouch: 1.3, hood: 1.4, crease: 1, lines: 1.6, earX: .268, shape: [[0, .96], [.12, .96], [.25, .96], [.4, .97], [.6, 1], [1, 1]]
  },
  eye: {
    x: .117, y: .474, w: .072, up: [[-1, -.002], [-.6, .022], [-.1, .032], [.5, .025], [1, -.006]],
    lo: [[-1, -.002], [-.5, -.013], [0, -.018], [.5, -.017], [1, -.006]], iris: '#5b6c70', irisLow: '#b8ccca', r: .038, tilt: -.004, lash: .0055, ink: '#4a3a38'
  },
  mouth: {
    y: .152, w: .092, x: 0, up: [[-1, .026], [-.5, .004], [0, -.003], [.5, .004], [1, .026]],
    lo: [[-1, .023], [-.5, -.004], [0, -.012], [.5, -.004], [1, .023]], lipU: .01, lipL: .017, teeth: -3
  },
  brow: {
    c: '#a9a29e', grey: '#efebe6', greyK: .5, l: [[.04, .558, .016], [.085, .582, .025], [.145, .596, .026], [.2, .584, .02], [.24, .55, .009]],
    r: [[.04, .566, .016], [.085, .598, .025], [.145, .622, .026], [.2, .616, .02], [.24, .58, .009]], d: .024, ribs: 5
  },
  body: {
    w: .6, y: -.4, d: .15, chest: .3, creased: .8
  }, back: windows.london, pose: {
    yaw: -.12, roll: .035, pitch: .0, body: .14, tall: 1, lift: 0
  }, view: { cx: 0, cy: .32, side: 1.5 }, square: { cx: 0, cy: .42, side: 1.66 }, crop: { cx: 0, cy: .56, side: 1.28 },
}, {
  coat: ['frontrow', {
    c: '#4a1838', lapel: '#1c1822', cut: 'shawl', button: '#1c1822', under: { shirt: '#f3ece2', bow: { c: '#c8963a', kind: 'butterfly' } }
  }],
  hair: ['statesman', { grey: '#f1eeea', greyK: .35 }], beard: ['waxed', { c: '#a8a29e', grey: '#f1ede8', greyK: .6 }],
  eye: ['monocle', { eye: 1, to: .43, t: .086 }], with: ['jet', ['cue', { a: [.4, -.95, -.5], b: [.72, .98, -.5] }]]
}));

/** By seat, the first of the ladder first. */
export const premium = [aino, elsa, magnus, lena, edmund];
