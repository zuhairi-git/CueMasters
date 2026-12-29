// What only the members of the club wear: evening clothes, scarves and pins, and their own heads of hair.
import type { Material, Point, Sample } from '../types';
import type { Wearer } from './fabric';
import type { Badge, Coat, Under } from './clothes';
import type { HairKit, HairOptions, Lock } from './hair';
import type { HatOptions } from './hats';
import { abs, sin, cos, PI, max, hypot, clamp, mix, step, unit, curve, front, smooth, roll, orb, lin } from '../engine/clay';
import { cloth, hairOf, brass, scalp } from '../engine/figure';
import { shade, stuff, marked } from './fabric';
import { tie, bow, badge, collar, shirted, revers, rail } from './clothes';
import { SHORT, LONG, kit, gather, SIDES, coil, plot, STRAP, fur, tache, chin } from './hair';
import { hat } from './hats';

/** A place of a lock: a key on the head [azimuth, elevation, lift, half width], or what hangs, marked by a letter in front. */
type Hung<Mark extends string> = [number, number, number, number] | [Mark, number, number, number, number];
/** Tools for long hair. Of a wave, what hangs is given as ['', x, y, z, half width]. */
interface Glossy extends HairKit {
  core(x: number, y: number, z: number, a: number, b: number, c: number, m?: Material): unknown;
  wave(K: Hung<''>[], o?: Lock & { lift?: number; thick?: number; behind?: boolean }): unknown;
}

/** A waistcoat over a dress shirt, after the one of the maestro. `under` { tie | bow: options }. */
const waistcoat = (F: Wearer, { c = '#4a5a3a', edge = shade(c, 1.1), shirt = '#f1e6cc', button = '#d8b27a', deep = .3, under = {} }: {
  c?: string; edge?: string; shirt?: string; button?: string; deep?: number; under?: Exclude<Under, string>
} = {}) => {
  const { bust: b, w, y, n, N } = F, k = w / .68, X = w - .14, white = cloth(shirt, { deep: .4, low: .8 }), body = cloth(c), trim = cloth(edge);
  const g = [[0, -deep - .02], [.08 * k, -deep + .08], [.17 * k, -deep + .22], [N * .95, .06], [N + .02, .2], [N + .04, .55]];
  const v = curve(g.map(([a, h]) => [a, y + h])), P = (q: number, L: Point[]) => L.map(([a, h]) => [q * a, y + h]);
  b.layer(0, { ...white, hole: (x, h, z) => h > F.side - .1 && hypot(x, z + .11) < n + .06 });
  b.layer(.02, {
    ...body,
    hole: (x, h, z) => (z > -.17 && h > v(abs(x))) || hypot(x, (z + .13) * .95) < n + .01 || (z < -.17 && h > y + .06) || abs(x) > X
  });
  // clear of a neck that turns
  F.t = .05; F.inner = .02; collar({ ...F, beside: (a, h, off) => F.beside(a, h, off + .008) }, shirt, { t: .02, low: .82 });
  if (under.tie) tie(F, { t: .02, ...under.tie }); if (under.bow) bow(F, { t: .034, ...under.bow });
  for (const q of [-1, 1]) {
    b.piece(.022, P(q, [
      [0, -deep - .06], [.08 * k, -deep + .07], [.165 * k, -deep + .21], [N * .93, .05], [N + .015, .18]
    ]), P(q, [[.07 * k, -deep - .1], [.19 * k, -deep + .06], [.335 * k, -deep + .24], [.325 * k, -deep + .305], [N + .06, .16]]), .032, trim, q < 0);
    b.lay(.018, P(q, [[X, .118], [X, .06], [X, -.04], [X, -.22], [X, -.48]]), .014, .012, trim);
  }
  b.hem(.022, [
    [N - .02, y + .05, .15], [N, y + .12, .09], [N + .01, y + .18, 0], [N + .01, y + .18, -.12], [N - .012, y + .18, -.2], [n + .02, y + .2, -.27]
  ], .014, trim);
  const z = front(b.worn(b.grow(.02)));
  for (const d of [-.09, -.2])
    F.add(orb([.012, y - deep + d, z(.012, y - deep + d) + .008], [.02, .02, .011], 16, 10), cloth(button, { gloss: .5, power: 30 }));
};
/** The club pin worn on a headscarf: it is put on last and turns with the cloth. */
const brooch = (F: Wearer, o: Badge) => badge({ ...F, add: (m, mat) => F.head(m, { ...mat, throat: true }) }, { t: .185, ...o });
/** A band tied round long hair: what is above it lies closer to the head, so that it does not bulge over the band. */
const tied = (F: Wearer, o: HatOptions) => {
  hat.headband(F, o); const H = F.H, z0 = -.06, X = F.S.face.w + .05;
  F.H = (m, mat) => {
    const p = m.p.slice();
    for (let i = 0; i < p.length; i += 3) {
      const r = hypot(p[i] / X, (p[i + 2] - z0) / .425);
      const k = r > 1 ? mix(1, (1 + (r - 1) * .3) / r, step(.5, .7, p[i + 1])) * (1 - .13 * step(.88, 1.12, p[i + 1])) : 1 - .13 * step(.88, 1.12, p[i + 1]);
      p[i] *= k; p[i + 2] = z0 + (p[i + 2] - z0) * k; p[i + 1] -= .2 * max(0, p[i + 1] - 1.02);
    }
    return H({ ...m, p }, mat);
  };
};
/** A conductor's baton behind the shoulder: a slim white stick that grows out of a pear of cork. */
const baton = (F: Wearer, { from = [.53, -.24, -.3], to = [.77, .5, -.4], r = .0145 }: { from?: Point; to?: Point; r?: number } = {}) => {
  const at = (t: number, w: number) => [...from.map((v, j) => mix(v, to[j], t)), w], o = { out: () => [0, 0, 1], n: 4, round: 18, blunt: .8 };
  F.add(roll([at(.1, r * 1.25), at(.55, r), at(1, r * .7)], o), { prop: true, c: lin('#f8f1e4'), gloss: .4, power: 24, deep: .4 });
  F.add(roll([
    at(-.06, .022), at(-.01, .045), at(.07, .05), at(.15, .031), at(.2, .018)
  ], o), { prop: true, c: lin('#c08a55'), gloss: .15, power: 10, deep: .6 });
};
/** The cue ball as a pin: pearl white, no number. */
const cueball = (F: Wearer, o: Badge) => {
  const pearl = lin('#fdf8ee');
  badge({
    ...F, add: (m, mat) => F.add(m, mat.paint ? {
      ...mat, gloss: .5, power: 40, paint: (s, col) => {
        for (let j = 0; j < 3; j++) col[j] = pearl[j];
      }
    } : mat)
  }, { n: 0, ...o });
};
/** A smooth bob from a side parting: a long sweep over the brow to the viewer's right, the other side tucked behind the ear. */
const sidebob = (F: Wearer, { c = F.S.hair.c, part: P = -30 }: { c?: string; part?: number } = {}) => {
  const { S, H } = F, s = scalp(S), r = S.face.w - .268, hair = hairOf(c, { gloss: .26, power: 16, root: .55, tip: 1.22 });
  const low = hairOf(c, { root: .5, tip: .8 }), w = { ribs: 6, deep: .1 };
  const [m, hole] = s.cap([[0, .82], [25, .81], [45, .75], [60, .66], [70, .53], [80, .4], [92, .3], [100, .2], [130, .1], [180, .05]]);
  H(m, { ...low, hole, twoSided: true });
  const on = (a: number, e: number, l: number, u: number, d?: number) => [...s.round([a, e, l]), u, d ?? u * .66];
  const at = (a: number, y: number, R: number, u: number, d?: number) => [...s.pillar(a, y, R + r), u, d ?? u * .66];
  const fall = (a0: number, e0: number, a: number, l: number, R: number, y1: number, u: number, mat = hair) => H(s.free([
    on(a0, e0, -.005, u * .3), on(mix(a0, a, .38), mix(e0, 58, .5), l * .7, u * .85), on(mix(a0, a, .8), 40, l, u), at(a, .7, R - .015, u * 1.02),
    at(a, .5, R, u), at(a, y1 + .16, R - .01, u * .92), at(a, y1 + .05, R - .03, u * .66), at(a, y1, R - .055, u * .16)
  ], w), mat);
  for (const a of [-150, -118, 120, 152, 180]) fall(a > 0 ? 20 : -40, 78, a, .07, .35, .13, .1, low);
  fall(-10, 74, 104, .09, .355, .12, .088); fall(-16, 66, 84, .1, .36, .1, .084);
  // the sweep over the brow, three locks that lie over each other and turn in under the jaw
  H(s.free([
    on(P, 56, 0, .02), on(-6, 58, .07, .062), on(28, 48, .1, .078), on(54, 28, .1, .074), at(66, .56, .355, .07), at(70, .38, .365, .062),
    at(72, .22, .35, .046), at(73, .1, .315, .012)
  ], w), hair);
  H(s.free([
    on(P - 1, 46, 0, .02), on(-10, 47, .05, .056), on(18, 38, .078, .07), on(43, 20, .082, .066), at(57, .53, .34, .062), at(62, .38, .35, .052),
    at(64, .24, .338, .036), at(65, .15, .312, .01)
  ], w), hair);
  H(s.free([
    on(P - 3, 29, -.012, .018), on(-14, 31, .028, .048), on(9, 25, .048, .06), on(33, 11, .054, .054), at(48, .5, .322, .046), at(53, .38, .33, .036),
    at(54, .29, .322, .008)
  ], w), hair);
  // the other side: combed back over the top of the ear
  H(s.lock([
    [P - 1, 28, -.012, .02], [P - 12, 27, .022, .042], [-54, 15, .036, .05], [-68, 2, .036, .048], [-88, -8, .038, .044], [-114, -20, .02, .02]
  ], w), hair);
  H(s.lock([
    [P - 1, 41, 0, .022], [P - 16, 42, .05, .056], [-62, 30, .068, .066], [-80, 13, .064, .06], [-102, -4, .05, .052], [-128, -20, .02, .02]
  ], w), hair);
  H(s.lock([
    [P - 1, 54, 0, .024], [P - 20, 60, .075, .07], [-76, 50, .092, .08], [-94, 28, .082, .072], [-112, 6, .06, .06], [-134, -14, .025, .024]
  ], w), hair);
  H(s.free([on(P, 50, .05, .008), on(-4, 51, .105, .017), on(26, 40, .13, .019), on(50, 20, .125, .015), at(62, .52, .37, .006)], { ribs: 3 }), hair);
};
/** Swept up from the brow and back in six broad waves that grow out of one clean hairline. `high` 0 to 1. */
const combed = (F: Wearer, { high = 1, ...o }: HairOptions & { high?: number } = {}) => {
  const k = kit(F, o);
  const row = (x: number, u: number) => [
    [x * .98, 17, -.03, .05], [x, 26, .05 * u, .07], [x * 1.02 - .02, 41, .125 * u, .085], [x * .98 - .06, 61, .15 * u, .088],
    [x * .92 - .08, 88, .11 * u, .08], [x * .88, 118, .06, .066], [x * .8, 146, .01, .02]
  ];
  k.cap(SHORT); k.nape(); k.sides(SIDES);
  k.flow([row(-.74, .75 * high), row(-.3, high), row(.15, 1.06 * high), row(.72, .75 * high)], 6, { ribs: 6, deep: .12, blunt0: 1, round: 36 }, k.over);
};
/** Short and unruly: thick tufts with round ends, every one its own way. */
const ruffled = (F: Wearer, o: HairOptions = {}) => {
  const k = kit(F, o), r = k.rnd; k.cap(SHORT); k.nape(-24); k.sides(SIDES.slice(1).map(([a, b, c, w, l]) => [a, b, c, w, l + .01]));
  const tuft = (a: number, e: number, da: number, de: number, l: number, w: number, h: number) => k.lay([
    k.on(a, e, -.01, w * .6), k.on(a + da * .35, e + de * .35, h * .6, w), k.on(a + da * .72, e + de * .7, h * 1.05, w * .92),
    k.on(a + da, e + de, h * 1.3 + l, w * .5)
  ], {
    out: k.s.out, n: 6, round: 26, ribs: 4, deep: .09, blunt: 1.2, blunt0: 1
  });
  for (const [e, n, h, w, de] of [[80, 5, .1, .088, -24], [55, 9, .09, .082, -24], [33, 9, .06, .068, -20]]) for (let i = 0; i < n; i++) {
    const a = -110 + 220 * (i + (e === 55 ? .5 : 0)) / (n - .5), v = r();
    tuft(
      a - 6, e + 6 * (v - .5), 20 + 18 * (r() - .35), de * (.8 + .4 * r()) + (abs(a) > 60 ? 10 : 0), .025 + .025 * r(), w * (.92 + .2 * r()),
      h * (.85 + .4 * r())
    );
  }
  for (const [a, da, w] of [[-34, 24, .066], [-4, 24, .07], [26, 20, .06]]) tuft(a, 37, da, -23, .0, w, .06);
};
/** Silver hair swept up from the brow in one high wave, held in a roll on the crown. */
const sweptUp = (F: Wearer, o: HairOptions) => {
  const k = kit(F, o); k.cap(LONG); gather(k, LONG, [180, 66], 9, { from: 28, w: .07, lift: .05 });
  coil(k, [.11, 1.055, -.165], unit([.25, .35, .9]), .14);
  k.flow([
    [[-.86, 40], [-.95, 58], [-.86, 84], [-.62, 112], [-.3, 138]], [[-.5, 22], [-.62, 40], [-.6, 66], [-.42, 100], [-.16, 132]],
    [[-.1, 18], [-.2, 33], [-.22, 58], [-.12, 92], [.0, 130]], [[.34, 20], [.32, 36], [.24, 60], [.18, 94], [.12, 130]],
    [[.74, 34], [.8, 50], [.68, 76], [.44, 106], [.2, 136]]
  ].map(L => L.map(([x, f], i) => [x, f, [-.03, .06, .13, .125, .05][i], [.055, .08, .094, .088, .035][i]])), 7, { ribs: 6, blunt0: 1, round: 36 }, k.over);
};
/** Thick hair combed back with the fingers: a clean hairline, heavy waves with round ends over the crown, close behind the
    ears and in to the collar, all one mass. `silver` is the grey at both temples, which fades into the hair towards the
    back. */
const waves = (F: Wearer, { silver = '#c6bcb1', ...o }: HairOptions & { silver?: string } = {}) => {
  const k = kit(F, o), plain = k.dye(k.c), ash = hairOf(silver, { root: .85, tip: 1.1 }), t0 = [0, 0, 0];
  const tint = (q: Sample, col: Point, e: number) => { ash.paint(q, t0); for (let j = 0; j < 3; j++) col[j] = mix(col[j], t0[j], e); };
  const grey = (K: number, end: number) => ({
    ...plain, paint: (q: Sample, col: Point) => {
      plain.paint(q, col);
      tint(q, col, K * step(end, .16, q.v + .05 * sin(q.u * 38)));
    }
  });
  const dark = { ...plain, paint: null, c: plain.c.map(v => v * .5) };
  /** Keys [azimuth, elevation, lift, w] on the skull, then ['h', azimuth, height, radius, w] hanging. What reaches the
      collar is drawn with the head and with the body, like the neck itself. */
  const run = (z: number, K: Hung<'h'>[], m?: Lock) => k.lay(K.map(p => p[0] === 'h' ? k.at(z * p[1], p[2], p[3], p[4]) : k.on(z * p[0], p[1], p[2], p[3])), {
    n: 5, round: 28, ribs: 7, deep: .11, blunt: 1, ...m, mat: { ...(m?.mat ?? plain), ...(K.some(p => p[0] === 'h' && p[2] < .06) ? k.falls : {}) }
  });
  const back = (K: Point[], m?: Lock) => k.lay(K.map(([x, f, l, w]) => k.over(clamp(x, -.97, .97), f, l, w)), {
    n: 6, round: 30, ribs: 7, deep: .12, blunt: 1, blunt0: 1, out: k.s.out, mat: plain, ...m
  });
  k.cap([[0, .82], [30, .8], [44, .76], [56, .69], [66, .6], [76, .47], [92, .45], [100, .46], [115, .3], [140, .1], [180, .05]]);
  // a dark core closes the gaps between the locks
  k.H(orb([0, .46, -.2], [.29, .34, .24], 36, 24), dark);
  k.H(orb([0, .72, -.13], [k.S.face.w + .035, .345, .33], 40, 24), dark); k.H(orb([0, .3, -.2], [.23, .15, .1], 28, 18), { ...dark, ...k.falls });
  // the hairline: one soft edge from ear to ear, out of which the locks grow
  const line = [[78, -13], [71, -3], [62, 7], [53, 17], [43, 25], [28, 28.5], [12, 27.8]];
  const on = ([a, e]: Point, z: number) => { const t = step(35, 60, a); return k.on(z * a, e, mix(.003, -.006, t), .029 * mix(1, .75, t)); };
  k.lay([...line.map(p => on(p, -1)), k.on(4, 26.5, .003, .029), ...line.reverse().map(p => on(p, 1))], {
    n: 4, round: 14, ribs: 0, blunt: 1, blunt0: 1, out: k.s.out, mat: {
      ...plain, paint: (q, col) => {
        q = { ...q, it: { ...q.it, ribs: 5 }, u: .25, v: .5 };
        plain.paint(q, col);
        for (let j = 0; j < 3; j++) col[j] *= .8;
        tint(q, col, .75 * step(.13, .25, abs(q.x)) * step(.8, .72, q.y));
      }
    }
  });
  for (const z of [-1, 1]) {
    run(z, [[165, 50, .08, .1], [165, 20, .09, .11], ['h', 165, .42, .31, .1], ['h', 165, .28, .27, .08], ['h', 165, .16, .23, .045]], { round: 20, ribs: 5 });
    // over the ears and close round the nape
    run(z, [
      [60, 42, .0, .05], [76, 42, .085, .09], [98, 24, .1, .096], ['h', 116, .52, .362, .08], ['h', 128, .41, .335, .078], ['h', 138, .31, .3, .066],
      ['h', 148, .22, .26, .045]
    ]);
    run(z, [
      [57, 23, -.02, .046], [67, 27, .05, .07], [84, 16, .078, .08], [102, 4, .07, .076], ['h', 118, .5, .355, .072], ['h', 132, .4, .33, .066],
      ['h', 146, .32, .29, .04]
    ], { mat: grey(.72, .66) });
    run(z, [[57, 10, -.02, .042], [67, 11, .032, .056], [82, 3, .05, .062], [100, -9, .046, .056], [118, -22, .022, .026]], { mat: grey(.95, .7), ribs: 6 });
  }
  // the crown
  for (const K of [
    [[-.3, 58, .05, .08], [-.5, 78, .12, .11], [-.62, 100, .11, .11], [-.7, 130, .04, .06]],
    [[.4, 58, .05, .08], [.5, 78, .12, .11], [.62, 100, .11, .11], [.7, 130, .04, .06]],
    [[.1, 58, .06, .08], [.02, 80, .13, .12], [0, 105, .11, .12], [0, 130, .04, .06]],
    [
      [.76, 33, -.03, .06], [.82, 43, .055, .078], [.82, 58, .1, .094], [.88, 80, .1, .09], [.9, 108, .05, .05]
    ],
    [[-.74, 33, -.03, .06], [-.82, 43, .06, .078], [-.86, 58, .11, .094], [-.84, 80, .11, .09], [-.9, 108, .05, .05]],
    // the crest: four waves over each other, all thrown to one side; each rises, dips and rises again
    [
      [.6, 33, -.03, .066], [.58, 39, .07, .084], [.44, 52, .125, .1], [.36, 66, .115, .1], [.46, 82, .135, .09], [.64, 96, .1, .055]
    ],
    [[-.5, 33, -.03, .066], [-.6, 40, .065, .082], [-.76, 52, .115, .096], [-.78, 66, .12, .096], [-.62, 82, .125, .084], [-.46, 95, .09, .045]],
    [
      [.24, 32, -.03, .074], [.2, 38, .08, .096], [0, 51, .145, .108], [-.2, 65, .135, .102], [-.24, 80, .145, .09], [-.08, 94, .14, .055]
    ],
    [[-.14, 31, -.03, .068], [-.22, 37, .06, .082], [-.42, 48, .115, .09], [-.62, 59, .13, .08], [-.68, 71, .15, .062], [-.58, 80, .165, .036]]
  ]) back(K);
  // a finer lock that catches the light
  back([[.12, 32, .02, .012], [.04, 43, .13, .034], [-.18, 56, .19, .04], [-.42, 68, .16, .034], [-.56, 80, .1, .022]], { ribs: 4 });
};
/** A moustache that runs up at its ends, and a beard trimmed close at the sides and combed to a point. */
const pointed = (F: Wearer, o: HairOptions = {}) => {
  const k = chin(F, o), S = k.S, m = S.mouth, mx = m.x ?? 0, zf = S.zf;
  fur(k, plot(S, STRAP), (x, y) => .022 + .014 * step(.14, .03, y));
  const z = (x: number, y: number) => { const Y = max(y, .035), v = zf(x, Y); return (v === v ? v : .24) + .22 * max(0, .035 - y); };
  for (const [x, w0, y1, d] of [
    [-.066, .046, -.07, .022], [.066, .046, -.076, .022], [-.03, .044, -.12, .034], [.032, .044, -.126, .034], [0, .046, -.16, .044]
  ])
    k.lay([
      [x * 1.05, m.y - .05, .25], [x, m.y - .085, .9], [x * .86, .035, 1.05], [x * .6, mix(.035, y1, .55), .8], [x * .22, y1, .16]
    ].map(([a, y, u], i) => [
      a + mx * .5, y, z(a, y) + d * [.2, .8, 1, .95, .7][i], w0 * u, w0 * u * .75
    ]), { out: () => [0, .1, 1], round: 18, n: 4, c: x ? undefined : o.core });
  tache(k, [[-.006, .262, .026], [.035, .254, .04], [.082, .232, .042], [.128, .208, .034], [.166, .208, .023], [.194, .232, .008]], { free: true, twist: 1 });
};
/** Evening dress: a tailcoat with peaked satin lapels over a white waistcoat, a stiff shirt and a white bow tie. */
const tails = (F: Wearer, { c = '#17161d', satin = '#2a2733', vest = '#e6d6b8', shirt = '#f8f3ea', tie = '#fffaf0' }: {
  c?: string; satin?: string; vest?: string; shirt?: string; tie?: string
} = {}) => {
  const { w, N } = F, b = F.bust, t = .054, g = .34 * w; F.inner = .008; shirted(F, shirt, { reach: N + .12 });
  const V = curve([[0, -.19], [.06, -.13], [.13, -.02], [.19, .1], [.24, .3]]), white = stuff(vest, { deep: .5, low: .85 });
  F.layer(F.off(.02), w * .72, { ...white, hole: (x, y, z) => z < -.1 || y - F.y > V(abs(x)) || abs(x) > w * .7 }, .2);
  const inner = [[0, -.23], [.055, -.145], [.12, -.035], [.17, .08]], outer = [[.05, -.32], [.17, -.19], [.24, -.05], [.22, .08]];
  for (const q of [-1, 1]) {
    const side = (L: Point[]) => L.map(([x, y]) => [q * x, F.y + y]);
    b.piece(.02, side(inner), side(outer), .024, stuff(shade(vest, 1.3), { deep: .5, low: .9 }), q < 0, F.skin);
  }
  for (const dy of [-.27, -.4]) F.stud(F.off(.022), 0, dy, .02, { c: lin('#f3e8dc'), gloss: .8, power: 30, deep: .5, rim: 1.2 });
  bow(F, { c: tie, kind: 'butterfly' });
  F.shell({ t, gap: [[-.6, g * .9], [-.36, g * .86], [-.06, g * 1.02], [.16, N], [.3, N]] }, stuff(c, { seam: w - .07 }));
  revers(F, t, stuff(satin, { low: .85, gloss: .32, power: 12 }), {
    brk: -.5, start: [[-.24, g * .88], [.14, g * .86], [.44, g * 1.02]], wide: .36, peak: .07, thick: .032, tip: -.1
  });
};
/** A long double-breasted coat with a velvet collar and two rows of brass buttons. */
const greatcoat = (F: Wearer, {
  c = '#b08a55', lapel = '#6a1f32', shirt = '#f3ece2', button = brass
}: { c?: string; lapel?: string; shirt?: string; button?: Material } = {}) => {
  const { w, N } = F, brk = -.1, t = .054; F.inner = .008; shirted(F, shirt, { reach: N + .1 });
  F.shell({
    t, gap: [[-.6, -.05], [brk - .05, -.03], [brk, .0], [.16, N], [.3, N]],
    relief: (x, y, z) => z > 0 ? .012 * step(.012, -.012, x - .38 * w) * step(brk + .03, brk - .03, y - F.y) : 0
  }, stuff(c, { seam: w - .07 }));
  revers(F, t, stuff(lapel, { low: .8, gloss: .1, power: 8 }), { brk, wide: .42, peak: .05 });
  for (const q of [-1, 1]) for (const [dy, x] of [[-.135, .3], [-.265, .29], [-.4, .28]]) F.stud(F.off(t + .004), q * x * w, dy, .03, button);
};
/** Two strings of pearls that lie round a bare neck. */
const pearls = (F: Wearer, { c = '#f6ecdf', r = .0175 }: { c?: string; r?: number } = {}) => {
  const z = front(F.off(0));
  for (const [g, dip, size] of [[.02, .055, .92], [.034, .13, 1]]) {
    const top = F.at(66, g, 0), y1 = F.at(0, .03)[1] - dip;
    const line = [...Array(33)].map((_, i) => {
      const a = (i / 16 - 1) * PI / 2, x = sin(a) * top[0], y = y1 + (top[1] - y1) * (1 - cos(a));
      return [x, y, z(x, y)];
    });
    const L = smooth([[-F.at(100, g, 0)[0], ...F.at(100, g, 0).slice(1)], ...line, F.at(100, g, 0)], 6); let d = 9;
    for (let i = 1; i < L.length; i++) {
      d += hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]);
      if (d < r * size * 1.92) continue;
      d = 0;
      const e = r * size;
      F.H(orb([L[i][0], L[i][1], L[i][2] + e * .5], [e, e, e], 14, 9), { c: lin(c), gloss: .8, power: 30, deep: .2, rim: 1.4, throat: true });
    }
  }
};
/** A silk cravat, tucked into the shirt, with a pearl in it. */
const cravat = (F: Wearer, {
  c = '#1d6a4c', dots = '#e2b04a', t = F.inner + .016, low = -.065
}: { c?: string; dots?: string; t?: number; low?: number } = {}) => {
  const y = F.side - .15, z0 = F.beside(0, y, t)[2];
  const dot = {
    q: (x: number, y: number) => {
      const a = (x + y) / .05, b = (x - y) / .05;
      return hypot(a - Math.floor(a) - .5, b - Math.floor(b) - .5) * .05 * .7;
    }, r: .008, h: .001, c: dots
  };
  const silk = marked(F, c, [dot], { gloss: .3, power: 14, low: .95 }), f = front(F.off(t));
  F.add(roll([
    [0, y + .05, .05], [0, y, .062], [0, y - .06, .085], [0, y - .14, .1], [0, y - .26, .09], [0, y - .4, .06]
  ].map(([x, h, w], i) => [
    x, h, max(z0, f(x, h) || 0) + [.0, .022, .034, .032, .02, .01][i], w, [.02, .034, .036, .034, .026, .02][i]
  ]), { n: 6, round: 34, square: 2.6 }), { ...silk, hole: (x, h) => h < F.y + low + .2 * abs(x) });
  F.add(orb([0, y - .06, max(z0, f(0, y - .06)) + .074], [.021, .021, .019], 18, 12), brass);
};
/** A silk camisole under an open blazer. */
const silk = (F: Wearer, { c = '#efe2d6', deep = -.3 }: { c?: string; deep?: number } = {}) => {
  const V = curve([[0, deep], [.05, deep + .05], [.12, deep + .19], [.18, deep + .4], [.3, .3]]);
  F.layer(F.off(.01), F.N + .12, {
    ...stuff(c, { deep: .5, low: .85, gloss: .2, power: 12 }), hole: (x, y, z) => z < -.05 || y - F.y > V(abs(x))
  }, .1);
};
/** An evening jacket: the blazer with one button, its shawl lapels faced with satin. */
const dinner = (F: Wearer, { lapel = '#3a4260', sheen = .34, ...o }: Coat & { sheen?: number } = {}) => {
  const lay = F.lay3, satin = String(lin(lapel));
  F.lay3 = (f, rows, mat, o) => lay(f, rows, String(mat.c) === satin ? { ...mat, gloss: sheen, power: 13 } : mat, o);
  rail.frontrow(F, { lapel, cut: 'shawl', ...o });
  F.lay3 = lay;
};
/** Long hair in a few broad waves: every lock is a wide ribbon that lies on the skull and, further down, shows its broad side to the viewer. */
const glossy = (F: Wearer, o: HairOptions): Glossy => {
  const k = kit(F, { gloss: .3, ...o }) as Glossy, C = hairOf(k.c, { gloss: .26, power: 17, root: .75, tip: 1.05, sheen: .62 });
  const comb = C.paint, hang = k.s.hang;
  C.paint = (s, col) => {
    comb(s, col);
    s.gloss *= mix(.5, 1, step(.1, .7, s.y));
  };
  k.dye = () => C; k.cap(LONG, .55); const dark = { ...C, paint: null, c: C.c.map(v => v * .85), gloss: 0, rim: .1 };
  const far = { ...C, gloss: 0, rim: .25, paint: (s: Sample, col: Point) => { comb(s, col); for (let j = 0; j < 3; j++) col[j] *= .6; } };
  k.core = (x, y, z, a, b, c, m) => k.H(orb([x, y, z], [a, b, c], 26, 16), { ...dark, ...m });
  const face = (p: Point) => { const h = hang(p), t = step(1, .1, p[1]) * .8, g = [p[0] * 1.3, .12, 1]; return unit([0, 1, 2].map(j => mix(h[j], g[j], t))); };
  /** places on the head [azimuth, elevation, lift, half width], then hanging ones ['', x, y, z, half width] */
  k.wave = (K, { lift = 0, thick = .6, behind, ...m } = {}) => k.lay(k.rest(K.map(p => {
    const [x, y, z, w] = p[0] === '' ? p.slice(1) as Point : k.on(p[0], p[1], p[2], p[3]);
    return [x, y, z, w, w * thick];
  }), lift), {
    n: 8, round: 40, ribs: 7, deep: .13, square: 2.1, blunt: 1.6, out: face, ...m, mat: { ...(behind ? far : C), ...k.falls }
  });
  return k;
};
/** A deep parting on the viewer's right; the hair sweeps over the brow to the left and falls before that shoulder; on the right it is tucked behind the ear. */
const glamour = (F: Wearer, o: HairOptions) => {
  const k = glossy(F, o), P = 24, back = { behind: true, n: 4, round: 26 };
  k.core(0, .45, -.22, .3, .4, .22); k.core(-.05, .05, -.26, .3, .36, .1, k.falls); k.core(-.255, .26, -.03, .06, .16, .05);
  k.wave([
    [150, 72, .04, .08], [140, 40, .08, .13], ['', .27, .4, -.26, .15], ['', .34, .12, -.28, .15], ['', .3, -.12, -.28, .15], ['', .36, -.36, -.26, .1]
  ], back);
  k.wave([
    [-150, 72, .04, .08], [-140, 40, .08, .13], ['', -.3, .4, -.24, .15], ['', -.38, .1, -.24, .16], ['', -.34, -.15, -.2, .15], ['', -.4, -.4, -.16, .1]
  ], back);
  // right: back over the top of the ear, and down behind the shoulder
  k.wave([
    [P, 64, 0, .05], [74, 66, .08, .11], [108, 40, .1, .12], ['', .37, .48, -.2, .11], ['', .44, .24, -.2, .12], ['', .38, 0, -.22, .12],
    ['', .41, -.22, -.24, .12], ['', .46, -.42, -.25, .1]
  ]);
  k.wave([
    [P + 1, 44, -.005, .035], [P + 22, 44, .05, .08], [68, 28, .07, .09], [90, 10, .065, .085], ['', .37, .42, -.14, .08], ['', .4, .2, -.18, .09],
    ['', .34, 0, -.2, .09], ['', .36, -.2, -.22, .07]
  ]);
  k.wave([[P + 2, 28, -.015, .025], [P + 16, 26, .02, .05], [58, 14, .035, .06], [80, 2, .035, .055], [104, -8, .03, .05]], { n: 5, round: 30 });
  // left: from the parting over the crown and the brow, in three broad waves
  k.wave([
    [P + 2, 76, .0, .06], [-70, 84, .09, .13], [-100, 54, .11, .15], ['', -.42, .52, -.16, .14], ['', -.54, .28, -.16, .14], ['', -.46, .02, -.17, .14],
    ['', -.52, -.2, -.2, .14], ['', -.5, -.44, -.22, .1]
  ]);
  k.wave([
    [P, 58, 0, .045], [-4, 66, .08, .11], [-46, 52, .115, .13], [-74, 28, .115, .13], ['', -.39, .52, -.02, .12], ['', -.48, .31, .0, .125],
    ['', -.4, .07, .03, .13], ['', -.42, -.13, .07, .135], ['', -.49, -.27, .1, .13], ['', -.49, -.37, .13, .115], ['', -.455, -.43, .15, .09]
  ]);
  k.wave([
    [P, 40, -.01, .05], [6, 45, .045, .09], [-22, 36, .07, .1], [-47, 17, .075, .095], ['', -.315, .52, .07, .085], ['', -.375, .35, .08, .09],
    ['', -.34, .15, .11, .1], ['', -.27, -.03, .14, .11], ['', -.31, -.18, .2, .118], ['', -.35, -.3, .22, .115], ['', -.34, -.39, .235, .105],
    ['', -.305, -.445, .245, .085]
  ], { lift: .035 });
  k.wave([
    [P + 1, 29, -.02, .034], [9, 26, .014, .06], [-12, 18, .032, .062], [-34, 6, .035, .056], [-52, -7, .03, .04], [-64, -17, .02, .02]
  ], { n: 5, round: 30 });
};

/** Hair to the shoulders in a few broad waves from a parting at azimuth `part`, thick and round at the ends, at height `end`. */
const mane = (F: Wearer, { part: P = 0, end = -.1, ...o }: HairOptions & { part?: number } = {}) => {
  const k = glossy(F, { over: .02, ...o }); k.core(0, .42, -.22, .29, .38, .2);
  for (const z of [-1, 1]) {
    k.wave([
      [z * 150, 72, .04, .08], [z * 140, 40, .08, .13], ['', z * .27, .42, -.26, .15], ['', z * .32, .18, -.27, .15], ['', z * .28, end + .06, -.26, .11]
    ], { behind: true, n: 4, round: 26 });
    k.wave([
      [P, 63, 0, .055], [P * .3 + z * 48, 67, .08, .115], [z * 96, 42, .1, .125], ['', z * .385, .5, -.18, .115], ['', z * .435, .29, -.17, .12],
      ['', z * .375, .1, -.15, .125], ['', z * .415, end + .03, -.13, .1]
    ]);
    k.wave([
      [P, 43, -.005, .045], [P * .5 + z * 25, 45, .055, .085], [z * 58, 31, .085, .095], [z * 80, 12, .075, .085], ['', z * .355, .45, -.04, .08],
      ['', z * .385, .28, -.01, .088], ['', z * .345, .12, .02, .092], ['', z * .375, end + .08, .05, .08]
    ]);
    k.wave([
      [P, 31, -.015, .03], [P * .6 + z * 21, 28, .022, .052], [z * 49, 13, .038, .058], [z * 69, 1, .038, .052], [z * 92, -8, .03, .048]
    ], { n: 5, round: 30 });
  }
};
export const clubWear = {
  coat: { waistcoat, dinner, tails, greatcoat }, with: { cueball, baton, pearls, cravat, silk }, hat: { tied }, beard: { pointed }, pin: { brooch },
  hair: { sidebob, combed, ruffled, sweptUp, waves, glamour, mane },
};
