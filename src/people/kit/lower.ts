// What is worn below the waist, and the hands: trousers, skirts, shoes. Only for people who are shown from head to foot.
import type { Cloth, Field, Material, Point, Sample } from '../types';
import type { Overlay, Wearer } from './fabric';
import { abs, sin, cos, max, min, floor, mix, step, unit, ell, limb, su, sym, press, nets, roll, curve, lin } from '../engine/clay';
import { ANKLE, FLOOR, FORK, WAIST, armBones, column, girth } from '../engine/whole';
import { ring, stuff, shade, tint, dim, RAD } from './fabric';

export type Print = 'denim' | 'check' | 'stripe' | 'cord' | 'dots' | 'floral';
export interface Legs { kind?: 'straight' | 'slim' | 'wide' | 'cuffed' | 'joggers' | 'shorts' | 'skirt' | 'long'; c?: string; print?: Print; ink?: string; belt?: string | null; tights?: string }
export interface Shoes { kind?: 'trainer' | 'boot' | 'wellington' | 'loafer' | 'oxford' | 'sandal' | 'snow'; c?: string; sole?: string; lace?: string; sock?: string }
export interface Shape { waist: number; hips: number }

/** Patterns drawn on cloth, the same for trousers, skirts and tops. */
export const printed = (print: Print | undefined, ink: string): Overlay | undefined => {
  if (!print) return undefined; const C = lin(ink);
  const near = (v: number, gap: number) => abs(v / gap - floor(v / gap) - .5) * gap;
  if (print === 'denim') return (s, col) => { const f = sin(s.x * 190 + s.y * 210) * sin(s.y * 230 - s.x * 170); dim(col, 1 + .07 * f); };
  if (print === 'stripe') return (s, col) => tint(col, C, .8 * step(.011, .006, near(s.x, .085)));
  if (print === 'cord') return (s, col) => { const k = sin(s.x * 150); dim(col, .93 + .1 * k); s.nx += .22 * cos(s.x * 150); };
  if (print === 'check') return (s, col) => { tint(col, C, .5 * step(.034, .03, near(s.x, .15))); tint(col, C, .5 * step(.034, .03, near(s.y, .15))); };
  const flower = print === 'floral', gap = flower ? .16 : .1;
  return (s: Sample, col: Point) => {
    const j = floor(s.y / gap), x = s.x / gap + (j & 1) * .5, u = (x - floor(x) - .5) * gap, v = (s.y / gap - j - .5) * gap, r = Math.hypot(u, v), a = Math.atan2(v, u);
    tint(col, C, .92 * step(.004, -.004, r - (flower ? .034 + .012 * cos(5 * a) : .017))); if (flower) tint(col, lin('#f6c84a'), step(.013, .009, r));
  };
};

const legX = (F: Wearer, shape: Shape) => { const g = girth(F.S, shape); return g.x(FORK) * .5; };
/** Where a foot stands, and how far it turns out. */
const TURN = .3;

/** Bare legs, or tights: only what no garment covers is asked for. */
export function bareLegs(F: Wearer, shape: Shape, top: number, colour?: string) {
  const x = legX(F, shape), tone = lin(colour ?? F.S.skin), pink = colour ? tone : lin(F.S.blush);
  F.add(nets(sym(limb([[x, FORK, -.04, .19], [x + .01, -2.45, -.01, .125], [x + .015, -2.62, .0, .12], [x + .02, -2.86, -.045, .118], [x + .025, ANKLE, -.03, .068], [x + .025, FLOOR + .1, -.02, .07]])),
    [-x - .3, FLOOR, -.35, x + .3, top + .05, .3], .019), { skin: colour ? 0 : 1, gloss: .07, power: 9, deep: .8, rim: .55, paint: (_, col) => { for (let j = 0; j < 3; j++) col[j] = mix(tone[j], pink[j], .14); } });
}

/** Trousers, shorts and skirts. They begin at the waist and are worn under whatever hangs over it. */
export function legs(F: Wearer, shape: Shape, { kind = 'straight', c = '#2d3a55', print, ink = shade(c, 1.35), belt = '#5a3322', tights }: Legs = {}, { top = WAIST, boot = 0, hem = 9 }: { top?: number; boot?: number; hem?: number } = {}) {
  const x = legX(F, shape), t = .03, mat: Cloth = stuff(c, { over: printed(print, ink) }), g = girth(F.S, shape), high = top;
  if (kind === 'skirt' || kind === 'long') {
    const low = kind === 'long' ? -3.12 : -2.42, flare = curve([[low, kind === 'long' ? 1.32 : 1.3], [-1.65, 1.02], [high, 1]]);
    bareLegs(F, shape, low + .3, tights);
    const field: Field = (a, b, d) => {
      const k = flare(b), q = Math.atan2(a, d + .03), wave = .02 * step(-1.7, low, b) * sin(q * 11);
      return max((column(F.S, shape, () => -9, high)(a / k, b, d / k)) * k - t - wave, low - b);
    };
    const X = g.x(low) * 1.4 + .1;
    F.add(nets(field, [-X, low - .05, -.75, X, high + .05, .75], .022), mat);
  } else {
    const shorts = kind === 'shorts', end = shorts ? -2.42 : boot ? FLOOR + boot - .06 : ANKLE + (kind === 'cuffed' ? .09 : 0);
    const [thigh, knee, wideFoot] = { straight: [.225, .165, .145], slim: [.21, .14, .105], wide: [.235, .2, .205], cuffed: [.225, .16, .135], joggers: [.23, .175, .12], shorts: [.235, .215, .2] }[kind], foot = boot ? min(.115, wideFoot) : wideFoot;
    if (shorts || kind === 'cuffed' && !boot) bareLegs(F, shape, end + .3, tights);
    const slim = min(thigh, x * .97);
    let f = su(.1, column(F.S, shape, () => FORK + .06, high), sym(limb([[x, FORK + .12, -.04, slim], [x + .01, -2.5, .0, knee], [x + .02, -2.9, -.02, boot ? min(knee, .125) : mix(knee, foot, .5)], [x + .025, ANKLE - .1, -.02, foot]])));
    // folds at the knee and where the cloth meets the shoe
    const crease = (y: number, d: number) => sym(limb([[x - .14, y + .02, .1, .004], [x, y - .02, .17, .01], [x + .15, y + .03, .08, .004]]));
    if (!shorts) for (const [y, d] of [[-2.48, .016], [-2.6, .014], [ANKLE + .16, .02], [ANKLE + .07, .018]]) f = press(f, crease(y, d), .055, d);
    f = press(f, sym(limb([[.04, FORK + .1, .2, .004], [x, FORK + .18, .25, .008], [x + .15, FORK + .26, .16, .004]])), .06, .016);
    const field: Field = (a, b, d) => max(f(a, b, d) - t * .6 + .05 * step(hem - .015, hem + .05, b), end - b), seam: Overlay = (s, col) => { if (s.y > FORK && s.z > 0) dim(col, 1 - .3 * step(.012, .004, abs(s.x))); };
    F.add(nets(field, [-g.x(-1.7) - .22, end - .05, -.5, g.x(-1.7) + .22, high + .05, .5], .021), { ...mat, paint: (s, col) => { mat.paint(s, col); seam(s, col, mat.c); } });
    if (!boot && (kind === 'cuffed' || kind === 'joggers')) for (const q of [-1, 1]) {
      const y = end + (kind === 'cuffed' ? .05 : .04), r = foot + (kind === 'cuffed' ? .035 : .008);
      F.add(roll(ring(14).map(a => [q * (x + .025) + sin(a * RAD) * r, y, -.02 + cos(a * RAD) * r, .055, .022]), { out: p => unit([p[0] - q * (x + .025), 0, p[2] + .02]), closed: true, n: 4, round: 12, square: 3 }),
        stuff(kind === 'cuffed' ? shade(c, 1.35) : shade(c, .85)));
    }
  }
  if (belt) {
    const y = high - .035, a = g.x(y) + t + .012, b = g.z(y) + t + .012;
    F.add(roll(ring(20).map(q => [sin(q * RAD) * a, y, -.03 + cos(q * RAD) * b, .042, .016]), { out: p => unit([p[0] / a, 0, (p[2] + .03) / b]), closed: true, n: 4, round: 12, square: 4 }), stuff(belt, { gloss: .3, power: 24 }));
    F.add(roll([[-.055, .034], [.055, .034], [.055, -.034], [-.055, -.034]].map(([u, v]) => [u, y + v, b - .004, .01, .01]), { out: () => [0, 0, 1], closed: true, n: 3, round: 8 }), { c: lin('#e2a63c'), gloss: 1.1, power: 22, deep: .9, rim: 1.4 });
  }
}

/** How high the shoes are that trousers go into. */
export const bootOf = (kind: Shoes['kind']) => kind === 'wellington' ? .79 : kind === 'snow' ? .585 : 0;
/** A pair of shoes that stand on the floor, the toes turned out a little. */
export function shoes(F: Wearer, shape: Shape, { kind = 'trainer', c = '#f0ece4', sole = '#f6f2ea', lace = '#ffffff', sock }: Shoes = {}) {
  const x0 = legX(F, shape) + .025, co = cos(TURN), si = sin(TURN), y0 = FLOOR, thick = { trainer: .06, boot: .07, wellington: .05, loafer: .03, oxford: .035, sandal: .045, snow: .085 }[kind];
  /** A place on one foot, from its heel along to the toe. */
  const local = (f: Field): Field => (x, y, z) => { const a = abs(x) - x0, b = z + .02; return f(a * co - b * si, y, a * si + b * co); };
  const wide = kind === 'snow' || kind === 'wellington' ? 1.14 : kind === 'loafer' || kind === 'oxford' ? .92 : 1, h = y0 + thick, box: Point = [-x0 - .42, y0 - .03, -.32, x0 + .42, y0 + .85, .56];
  const outline = su(.08, ell([0, h, .27], [.115 * wide, .3, .15]), ell([0, h, -.04], [.092 * wide, .3, .13]), limb([[0, h, -.04, .09 * wide], [0, h, .27, .105 * wide]]));
  F.add(nets(local((a, y, b) => max(outline(a, h, b) - .012, y - h - .004, y0 - y)), box, .0165), stuff(sole, { gloss: .06 }));
  if (sock) F.add(nets(sym(limb([[x0, ANKLE + .2, -.03, .083], [x0, ANKLE - .1, -.02, .085]])), [-x0 - .2, ANKLE - .15, -.2, x0 + .2, ANKLE + .22, .2], .017), stuff(sock));
  if (kind === 'sandal') {
    const tone = lin(F.S.skin), pink = lin(F.S.blush), foot = su(.05, ell([0, h + .035, .22], [.095, .06, .15]), ell([0, h + .06, -.02], [.075, .1, .11]), limb([[0, h + .2, -.03, .072], [0, h + .08, .08, .07]]));
    F.add(nets(local((a, y, b) => max(foot(a, y, b), h - y)), box, .015), { skin: 1, gloss: .07, power: 9, rim: .55, paint: (_, col) => { for (let j = 0; j < 3; j++) col[j] = mix(tone[j], pink[j], .2); } });
    const straps: Field = (a, y, b) => max(foot(a, y, b) - .014, min(abs(b - .2) - .04, abs(b - .06) - .026), h - y); F.add(nets(local(straps), box, .0125), stuff(c, { gloss: .15 })); return;
  }
  const shaft = { trainer: .17, boot: .42, wellington: .74, loafer: .1, oxford: .13, snow: .5 }[kind], r = kind === 'wellington' ? .145 : kind === 'snow' ? .15 : kind === 'boot' ? .125 : .092;
  const upper = su(.09, ell([0, h + .02, .26], [.105 * wide, kind === 'loafer' ? .085 : .105, .15]), ell([0, h + .05, -.03], [.092 * wide, .13, .125]), limb([[0, h + shaft, -.03, r], [0, h + .12, -.02, r * .92], [0, h + .06, .1, .085]]));
  const mat = stuff(c, { gloss: kind === 'wellington' ? .45 : kind === 'oxford' || kind === 'loafer' ? .4 : .08, power: 22 });
  F.add(nets(local((a, y, b) => max(upper(a, y, b), h - .01 - y, y - h - shaft)), box, .0165), mat);
  if (kind === 'trainer' || kind === 'boot' || kind === 'oxford') for (const q of [-1, 1]) for (let i = 0; i < 3; i++) {
    const b = .19 - i * .045, y = h + .115 + i * .028, row = [-.05, 0, .05].map(a => { const X = a * co + b * si, Z = -a * si + b * co; return [q * (x0 + X), y + (a ? 0 : .01), Z - .02 + .028, .0095, .0095]; });
    F.add(roll(row, { n: 3, round: 8 }), stuff(kind === 'trainer' ? lace : shade(c, .6)));
  }
  if (kind === 'snow') for (const q of [-1, 1]) F.add(roll(ring(12).map(a => [q * x0 + sin(a * RAD) * (r + .012), h + shaft - .02, -.05 + cos(a * RAD) * (r + .012), .05, .035]), { out: p => unit([p[0] - q * x0, 0, p[2] + .05]), closed: true, n: 4, round: 12 }), stuff('#f3ece0', { deep: .5 }));
}

/** Two hands that hang, the fingers a little curled. `glove` covers them. */
export function hands(F: Wearer, glove?: string) {
  const B = armBones(F.S), [x, y, z] = B[B.length - 1], tone = lin(glove ?? F.S.skin), pink = lin(glove ? shade(glove, .85) : F.S.blush);
  const fingers = [0, 1, 2, 3].map((i): [number, Field] => {
    const d = .07 - i * .044, l = [.93, 1, .97, .82][i];
    return [.012, limb([[x + .012, y - .15, z + d, .03], [x + .014, y - .15 - .1 * l, z + d + .008, .0285], [x - .012, y - .15 - .175 * l, z + d + .014, .025]])];
  });
  const hand = su(.03, limb([[x, y + .1, z, .07], [x + .004, y - .02, z + .002, .066]]), ell([x + .008, y - .1, z + .006], [.046, .1, .096]), ...fingers,
    [.03, limb([[x - .008, y - .04, z + .07, .036], [x - .02, y - .12, z + .125, .033], [x - .026, y - .19, z + .13, .027]])]);
  const mat: Material = { skin: glove ? 0 : 1, gloss: .07, power: 9, paint: (s, col) => { const k = .12 + .25 * step(y - .12, y - .3, s.y); for (let j = 0; j < 3; j++) col[j] = mix(tone[j], pink[j], k); } };
  F.add(nets(sym(hand), [-x - .2, y - .42, z - .22, x + .2, y + .16, z + .26], .0125), mat);
}
