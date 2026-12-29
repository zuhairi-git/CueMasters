// Hats and glasses. A hat changes `F.H`, so that the hair which comes after it is pressed flat inside (or left out).
import type { Add, Cloth, ClothLook, Made, Material, Mesh, Person, Point, RollShape, Sample } from '../types';
import type { Wearer } from './fabric';
import { abs, sin, cos, PI, max, min, sqrt, hypot, exp, floor, sign, atan2, clamp, mix, step, hump, unit, ell, limb, su, sym, press, turn, front, slope, slopeAt, smooth, nets, sheet, roll, orb, bake, lin } from '../engine/clay';
import { shoulders, C0, cloth, brass } from '../engine/figure';
import { RAD, TAU, span, shade, ballSkin, numbered } from './fabric';

interface Seat { rx: number; rz: number; cz: number; rim(x: number, z: number): number; top: number; under: Add }
/** Moves a place of a hat about; `a` and `v` say where it is on it. */
type Fix = (x: number, y: number, z: number, a: number, v: number) => Point;
/** One glass, [out, up] from its middle, by the way round it. */
type Outline = (t: number) => Point;
export interface HatOptions {
  c?: string; band?: string; flip?: number | boolean; fleck?: string; front?: string; peak?: string; n?: number; cuff?: string; stripe?: string; w?: number;
  over?: number; under?: string | 0; lining?: string; cords?: string | 0; tips?: string;
}
interface Lens { c?: string; low?: string; shine?: number; clear?: boolean }
export interface Glasses {
  rx?: number; dy?: number; w?: number; d?: number; c?: string | Material; lens?: Lens; gap?: number; gloss?: number; arch?: number; bar?: number;
  hw?: (t: number) => number;
}

// ================================================================ hats
const felt = (c: string, o: ClothLook = {}): Cloth => ({ ...cloth(c, { low: 1 }), gloss: .05, power: 8, twoSided: true, ...o });
/** A hat's place on this head: half width and depth, the height of its rim by depth, and an H for the hair under it, which is pressed flat inside. */
function seat(H: Add, S: Person, { y = .72, tilt = .16, room = .05, top = 1.14, lean = 0, tight = .93, roof = top - .06 }: {
  y?: number; tilt?: number; room?: number; top?: number; lean?: number; tight?: number; roof?: number
} = {}): Seat {
  const rx = S.face.w + room, rz = .375 + room, cz = C0[2], rim = (x: number, z: number) => y + tilt * (z - .3) + lean * x;
  const tuck = (p: Point): Point => {
    const x = p[0], z = p[2] - cz, q = hypot(x / rx, z / rz), D = p[1] - rim(x, p[2]), t = step(-.42, .01, D);
    if (!t) return p; const k = q > tight ? mix(1, tight / q, t) : 1, d = tight * (1 - .62 * clamp((p[1] - y) / (top - y)) ** 2);
    const e = q * k > d ? mix(1, d / (q * k), step(-.01, .05, D)) : 1;
    return [x * k * e, min(p[1], mix(p[1], roof - .3 * max(0, q * k * e - .3) ** 2, step(-.02, .1, D))), cz + z * k * e];
  };
  return { rx, rz, cz, rim, top, under: (m, mat) => H(mat.hangs ? m : bake(m, (...p) => tuck(p)), mat) };
}
/** A shape turned round the head: `at(a, v)` gives [how far out, height above the rim]. */
const lathe = (h: Seat, nu: number, nv: number, at: (a: number, v: number) => Point, fix: Fix = (x, y, z) => [x, y, z]) => sheet(nu, nv, (u, v) => {
  const a = u * TAU, [r, y] = at(a, v), x = sin(a) * r * h.rx, z = h.cz + cos(a) * r * h.rz;
  return fix(x, h.rim(x, z) + y, z, a, v);
}, true, false);
/** A roll laid round the head at a height above the rim, `r` times as far out as the hat; `from` and `to` in turns when it is open. */
const hoop = (h: Seat, y: number | ((a: number) => number), r: number, w: number, d: number, {
  n = 28, from, to = 1, ...o
}: RollShape & { from?: number; to?: number } = {}) => roll(span(from === undefined ? n + 1 : n, from ?? 0, to).slice(0, n).map(t => {
  const a = t * TAU + (from === undefined ? PI : 0), x = sin(a) * r * h.rx, z = h.cz + cos(a) * r * h.rz;
  return [x, h.rim(x, z) + (typeof y === 'function' ? y(a) : y), z, w, d];
}), { out: p => unit([p[0] / h.rx, 0, (p[2] - h.cz) / h.rz]), closed: from === undefined, n: 2, round: 16, square: 2.6, ...o });
/** The dome of a cap: a round shell over the head, `full` how square it is and `puff` how far it swells out above the rim. */
const dome = (h: Seat, H: Add, mat: Material, {
  full = 2.4, puff = 0, high = h.top, fix
}: { full?: number; puff?: number; high?: number; fix?: Fix } = {}) => H(lathe(h, 72, 26, (a, v) => {
  const b = v * PI / 2, c = cos(b) ** (2 / full), s = sin(b) ** (2 / full);
  return [c * (1 + puff * sin(b * 2)), s * (high - h.rim(0, h.cz)) - .004];
}, fix), mat);
const crease = (x: number, w: number) => exp(-((x / w) ** 2));
export const hat = {
  /** Felt, the crown pinched in front, with a band. `c` the felt, `band` the ribbon. */
  fedora(F: Wearer, o: HatOptions = {}) {
    const { head: H, S } = F; const c = o.c ?? '#6b4a34', h = seat(H, S, { y: .745, tilt: .14, room: .062, top: 1.23, lean: .06, roof: 1.02 });
    const P = smooth([[1.02, -.004], [1.0, .06], [.965, .18], [.93, .28], [.88, .345], [.76, .385], [.5, .392], [.2, .388], [.0, .386]], 5);
    H(lathe(h, 80, 40, (a, v) => {
      const q = v * (P.length - 1), i = min(P.length - 2, floor(q));
      return [mix(P[i][0], P[i + 1][0], q - i), mix(P[i][1], P[i + 1][1], q - i)];
    }, (x, y, z, a, v) => {
      const up = step(.1, .36, y - h.rim(x, z)), f = step(.0, .3, z), pinch = f * up;
      return [
        x * (1 - .2 * pinch * step(.03, .2, abs(x))), y - .1 * up * crease(x, .085) * step(-.42, -.1, z) - .035 * f * up * (1 - crease(x, .12)),
        z - .05 * pinch * crease(abs(x) - .17, .08)
      ];
    }), felt(c));
    H(lathe(h, 88, 18, (a, v) => {
      const w = v < .5 ? v * 2 : 2 - v * 2, r = mix(.94, 1.58, w), e = w ** 2, s = sin(a) ** 2, f = max(0, cos(a));
      return [r - .06 * e * s, (.03 * s - .075 * f * f + .015) * e + (v < .5 ? -.011 : .011) * (1 - w ** 8) + .012 * w ** 6];
    }), felt(c, { paint: undefined }));
    H(hoop(h, .045, 1.012, .04, .012, { square: 3.4 }), felt(o.band ?? '#2a1c18', { gloss: .16, power: 14 }));
    const x = h.rx * 1.0, zz = h.cz + .06, q = o.flip ? -1 : 1;
    for (const dz of [.05, -.05])
      H(roll([
        [q * (x + .008), h.rim(q * x, zz) + .05, zz, .016, .012], [q * (x + .016), h.rim(q * x, zz) + .052, zz + dz * .8, .032, .013],
        [q * (x + .006), h.rim(q * x, zz) + .05, zz + dz * 1.5, .03, .008]
      ], { out: () => [q, 0, 0], n: 3, round: 14, square: 3 }), felt(o.band ?? '#2a1c18'));
    F.H = h.under;
  },
  /** A flat cap in tweed, pulled forward over a short peak. */
  flat(F: Wearer, o: HatOptions = {}) {
    const { head: H, S } = F; const c = lin(o.c ?? '#8a7a62'), d = lin(o.fleck ?? '#4d4436');
    const h = seat(H, S, { y: .74, tilt: .1, room: .058, top: 1.1, tight: .9, roof: .99 });
    const tweed = {
      ...felt(o.c ?? '#8a7a62'), paint: (q: Sample, v: Point) => {
        const X = (q.x + q.z * .55) * 62, Y = (q.y - q.z * .35) * 62, z = abs((X / 5 - floor(X / 5)) * 2 - 1) * 5;
        const w = .5 + .5 * sin((Y + z) * 2.1), g = sin(X * 3.1 + 7 * sin(Y * 2.3)) * sin(Y * 4.7 + 5 * sin(X * 1.9));
        const k = clamp(.12 + .5 * step(.35, .75, w) + .22 * g);
        const big = .1 * step(.93, .99, cos(q.x * 26)) + .1 * step(.93, .99, cos((q.y - q.z * .5) * 26));
        for (let j = 0; j < 3; j++) v[j] = mix(c[j], d[j], k * .8 + big);
      }
    };
    dome(h, H, tweed, {
      full: 2.5, puff: .1, fix: (x, y, z, a, v) => {
        const f = step(-.3, .42, z), up = y - h.rim(x, z);
        return [
          x * (1 + .03 * step(.02, .12, up)), h.rim(x, z) + up * mix(1.03, .5, f) + .01 * crease(x, .02) * -step(.08, .2, up),
          z + .2 * step(.0, .12, up) * f * f
        ];
      }
    });
    H(peak(h, .31, -.1, .84, .036), tweed);
    H(hoop(h, .006, 1.0, .02, .014, { from: .17, to: .83 }), tweed); H(orb([0, h.top - .042, -.02], [.024, .012, .022], 14, 8), tweed);
    F.H = h.under;
  },
  /** A baseball cap. `front` for another colour of the front panels, `n` the ball on it. */
  cap(F: Wearer, o: HatOptions = {}) {
    const { head: H, S } = F; const c = o.c ?? '#2f5f9a', k = lin(c), w = lin(o.front ?? c), h = seat(H, S, { y: .735, tilt: .2, room: .052, top: 1.14 });
    const sew = (x: number, z: number) => {
      const a = atan2(x, z - h.cz) / (PI / 3);
      return exp(-(((a - Math.round(a)) * hypot(x, z - h.cz) * 1.05 / .0065) ** 2));
    };
    dome(h, H, felt(c, {
      paint: (q, v) => {
        const a = abs(atan2(q.x, q.z - h.cz)), f = step(PI / 3 + .01, PI / 3 - .01, a), e = 1 - .4 * sew(q.x, q.z);
        for (let j = 0; j < 3; j++) v[j] = mix(k[j], w[j], f) * e;
      }
    }), { full: 2.3, puff: .015 });
    H(peak(h, .34, -.1, .9, .032), felt(o.peak ?? c));
    H(hoop(h, .008, 1.005, .014, .011), felt(c)); H(orb([0, h.top + .002, h.cz], [.03, .016, .03], 16, 10), felt(o.peak ?? c));
    const n = o.n ?? 9, cz = -.06, z = cz + (.375 + .052) * .985, y = .735 + .2 * (z - .3) + .118;
    H(numbered([0, y, z + .008], .072, unit([0, .32, 1]), n), ballSkin(n));
    F.H = h.under;
  },
  /** A knitted hat with a turned-up cuff. */
  beanie(F: Wearer, o: HatOptions = {}) {
    const { head: H, S } = F; const c = o.c ?? '#b5402f', k = lin(c), e = lin(o.cuff ?? shade(c, .8)), n = 44;
    const h = seat(H, S, { y: .7, tilt: .16, room: .05, top: 1.12 });
    const knit = (C: Point, m: number) => ({
      ...felt(c), gloss: .02, paint: (q: Sample, v: Point) => {
        const a = atan2(q.x, q.z - h.cz), g = .5 + .5 * cos(a * n), r = .5 + .5 * sin(q.y * 150 + 2 * abs(((a * n / TAU) % 1 + 1) % 1 - .5) * PI);
        for (let j = 0; j < 3; j++) v[j] = C[j] * (.74 + .26 * g) * (1 - .1 * m * r);
      }
    });
    dome(h, H, knit(k, 1), {
      full: 2.2, puff: .05, fix: (x, y, z, a, v) => {
        const g = 1 + .012 * cos(a * n) * (1 - v * v);
        return [x * g, y, h.cz + (z - h.cz) * g];
      }
    });
    H(lathe(h, 176, 14, (a, v) => {
      const b = v * TAU, g = .05 + .018 * (.5 + .5 * cos(a * n));
      return [1.025 + g * cos(b) * .8, .055 + .072 * sin(b)];
    }), knit(e, .4));
    F.H = h.under;
  },
  /** A sweatband round the brow. */
  headband(F: Wearer, o: HatOptions = {}) {
    const { head: H, S } = F;
    const h = seat(H, S, { y: .76, tilt: .2, room: .026, top: 9 }), C = lin(o.c ?? '#c22a3a'), E = lin(o.stripe ?? '#f4e8d4'), w = o.w ?? .042;
    H(roll(span(33, 0, 1).slice(0, 32).map(t => {
      const a = t * TAU, d = [sin(a) * h.rx, 0, cos(a) * h.rz], f = S.faceField;
      let r = 1.1;
      for (let i = 0; i < 6; i++) { const x = d[0] * r, z = h.cz + d[2] * r; r -= max(-.05, f(x, h.rim(x, z), z)) * 2; }
      r = max(r + .06, 1.0);
      const x = d[0] * r, z = h.cz + d[2] * r;
      return [x, h.rim(x, z), z, w, .022];
    }), { out: p => unit([p[0] / h.rx, .28, (p[2] - h.cz) / h.rz]), closed: true, n: 3, round: 26, square: 2.7 }), {
      ...cloth(o.c ?? '#c22a3a'), paint: (q, v) => {
        const s = cos(ringTurn(q.u)), t = step(.3, .24, abs(s)), g = .93 + .07 * sin(q.v * 900);
        for (let j = 0; j < 3; j++) v[j] = mix(C[j], E[j], t) * g;
      }
    });
    F.H = (m, mat) => H(mat.hangs ? m : bake(m, (x, y, z) => {
      const e = (y - h.rim(x, z)) / (w * 1.15), t = hump(0, 1.5, e);
      if (!t) return [x, y, z];
      const r = hypot(x / h.rx, (z - h.cz) / h.rz), k = r > 1.02 ? mix(1, 1.02 / r, min(1, t * 1.25)) : 1;
      return [x * k, y, h.cz + (z - h.cz) * k];
    }), mat);
  },
  /** A headscarf laid close round the face, wound under the chin and over the shoulder. The hair stays hidden. */
  hijab(F: Wearer, o: HatOptions = {}) { veil(F, o); F.H = () => { }; },
  /** The hood of a jumper or coat, up. `lining` for its inside. */
  hood(F: Wearer, o: HatOptions) { F.H = hooded(F, o); },
};
const ringTurn = (u: number) => u * TAU + .55 * cos(u * TAU);
/** A peak that comes forward from the rim: how far, how much it drops, how wide (in quarter turns), how thick. */
const peak = (h: Seat, long: number, drop: number, half: number, thick: number) => sheet(40, 22, (u, v) => {
  const a = (u - .5) * 2 * half * PI / 2, w = v < .5 ? v * 2 : 2 - v * 2, e = cos((u - .5) * PI) ** .55, r = w * e;
  const x = sin(a) * h.rx * (1 + .1 * r), z0 = h.cz + cos(a) * h.rz * .985, z = z0 + long * r;
  const t = thick * .5 * sqrt(max(0, 1 - w ** 6)) * min(1, e * 1.6);
  return [x, h.rim(x, z0) + .012 + drop * r * r - .16 * long * r * (a * a) * 2 + (v < .5 ? -t : t), z];
}, false, true);
/** The face left open by a scarf or a hood: half its width by height, from the chin to the brow. */
function veil({ head: H, S, top }: Wearer, o: HatOptions = {}) {
  const c = o.c ?? '#7c5a8c', F = S.faceField, body = shoulders(S), fw = S.face.w;
  const low = (S.face.low ?? .07) - (S.face.chinH ?? .062) + .004, high = .765, over = o.over ?? .105, n = S.face.neck;
  const hung = { throat: true };
  const shell = su(.09, (x, y, z) => min(F(x, y, z), .3) - .026, ell([0, .665, -.1], [fw + .062, .385, .4]), [
    .14, limb([[0, .3, -.12, fw + .02], [0, .05, -.1, n + .1], [0, -.16, -.1, n + .15]])
  ], [
    max(.05, min(.16, .195 - over)), (x, y, z) => body(x, y, z) - over
  ], [
    .05,
    (x, y, z) =>
      y > .2 || z < -.12 ? 9 : max(
        (z - top(clamp(x, -.32, .32), min(y, -.13)) - .024) * .55, body(x, y, z) - mix(.215, .1, max(step(.36, .5, abs(x)), step(-.04, .16, y)))
      )
  ]);
  const cover = [press, press].reduce((f, p, i) => p(f, sym(limb([
    [.13 + .05 * i, 1.02 - .1 * i, .1], [.3 + .02 * i, .8 - .1 * i, .06], [fw + .05, .5 - .06 * i, .02], [fw - .02, .2 - .05 * i, .06]
  ].map(p => [...p, .004]))), .035, .009), shell);
  const half = (y: number) => {
    const t = clamp((y - low) / (high - low));
    return fw * .9 * (1 - (abs(t - .54) / (t > .54 ? .46 : .54)) ** 2.3) ** .5 * mix(mix(.66, .8, clamp((S.face.jaw - .1) / .1)), 1, step(0, .42, t));
  };
  const inside = (x: number, y: number, z: number) => z > 0 && y > low && y < high && abs(x) < half(y), q = o.flip ? -1 : 1, HX = fw + .16, HY = .27;
  const hem = (x: number, y: number) => y < -.23 && hypot(x / HX, (y + .23) / HY) > 1;
  const mat = { ...cloth(c, { low: .85 }), ...hung, twoSided: true };
  H(nets(cover, [-fw - .4, -.62, -.62, fw + .4, 1.12, .42], .0165), {
    ...mat, hole: (x, y, z) => inside(x, y, z) || hem(x, y) || y < -.1 && (z < -.24 || abs(x) > HX)
  });
  const zf = front(cover);
  const lay = (P: Point[], w: number, d: number, m: RollShape & { mat?: Material } = {}, up = 0) => H(roll(P.map(([x, y, u = 1]) => {
    const z = zf(x, y);
    return [x, y, (z === z ? z : .0) + up, w * u, d * u ** .5];
  }), { out: p => slope(cover, p[0], p[1], p[2] - .01, .03), n: 7, round: 20, square: 2.2, blunt: .7, ...m }), m.mat ?? mat);
  // the edge round the face, and the cap that shows under it
  const ring = span(33, 0, 32).slice(0, 32).map(i => {
    const a = i / 32 * TAU, y = mix(low, high, .5 + .5 * sin(a)), x = sign(cos(a)) * half(clamp(y, low + .004, high - .004));
    return [abs(cos(a)) < .01 ? 0 : x, y];
  });
  lay(ring, .019, .021, { closed: true, n: 2, round: 12 });
  if (o.under !== 0) {
    const U = lin(o.under ?? shade(c, .55)), z = S.zf;
    H(roll(span(11, -.92, .92).map(t => {
      const x = t * fw * .86, y = high - .03 - .13 * abs(t) ** 2.6;
      return [x, y, z(x, y) + .004, .026, .016];
    }), { out: p => slopeAt(F, p, .03), n: 4, round: 14 }), { ...cloth(o.under ?? shade(c, .55)), c: U, paint: undefined });
  }
  // and the cloth wound under the chin: broad soft folds that all run to one shoulder
  lay(span(17, 0, 1).map(t => [HX * cos(t * PI) * .985, -.23 - HY * sin(t * PI) * .985, t < .01 || t > .99 ? .5 : 1]), .02, .02, { n: 3, round: 12 });
  const y0 = low - .02;
  const folds: [Point[], number, number][] = [
    [
      [[-150, .42, .4], [-108, .28], [-64, .1], [-22, y0 - .05], [24, y0 - .1], [66, y0 - .1], [112, .02], [150, .06, .4]], .055, .032
    ], [
      [[-150, .2, .4], [-108, .06], [-62, -.08], [-20, y0 - .18], [24, y0 - .23], [66, y0 - .2], [112, -.08], [150, -.04, .4]], .062, .036
    ], [[[-150, 0, .4], [-100, -.1], [-58, -.2], [-20, y0 - .3], [20, y0 - .34], [58, y0 - .27], [100, -.16], [150, -.12, .4]], .06, .034],
    [
      [[128, .5, .3], [104, .3], [82, .1], [64, -.07], [50, -.2], [36, -.33], [26, -.44, .6]], .062, .042
    ]];
  for (const [P, w, d3] of folds) H(roll(smooth(P.map(([a, y, u = 1]) => [a, y, 0, u]), 4).map(([a, y, , u]) => {
    const d = [sin(a * q * RAD), cos(a * q * RAD)];
    let r = .75;
    for (let i = 0; i < 12; i++) r -= max(-.1, cover(d[0] * r, y, -.1 + d[1] * r)) * .8;
    r = min(r + .007, HX - .02);
    return [d[0] * r, y, -.1 + d[1] * r, w * u, d3 * u ** .5];
  }), { out: p => slope(cover, p[0], p[1], p[2], .04), n: 2, round: 22, square: 2.5, blunt: .7 }), mat);
}
function hooded(F: Wearer, o: HatOptions = {}): Add {
  const { head: H, S, add } = F;
  const c = o.c ?? '#4f7a3a', A = S.face.w + .15, body = shoulders(S);
  const chest = front((x, y, z) => body(x, y, z) - (o.over ?? .11))(0, -.24), up = 1.15, cy = .46, B = up - cy, D = cy + .3, cz = -.62;
  const lip = (y: number) => mix(.2, chest + .05, step(.25, -.18, y)) - .1 * step(.7, 1.1, y), hung = { throat: true };
  const line = lin(o.lining ?? shade(c, .55));
  // from the edge of the opening it swells out to its full width, and closes behind the head
  const at = (u: number, t: number, off = 0) => {
    const a = u * TAU - PI / 2, k = cos(a), e = sin(a), T = .3, f = t < T ? t / T : 1, b = max(0, (t - T) / (1 - T));
    const s = (t < T ? mix(.76 + .04 * e, 1, sin(f * PI / 2)) : cos(b * PI / 2) ** .55), y = cy + (e > 0 ? B + off : D + off) * e * s;
    const w = 1 + .06 * step(.1, -.3, y) * f - .12 * step(.3, -.1, y) * (1 - f);
    return [sign(k) * abs(k) ** .9 * (A + off) * w * s, y, lip(y) - .13 * (1 - cos(f * PI / 2)) + (cz - lip(y) + .13) * sin(b * PI / 2)];
  };
  H(sheet(64, 24, (u, v) => at(u, v), true, true), {
    ...cloth(c, { low: .85 }), ...hung, twoSided: true, paint: (q, v) => {
      const C = lin(c), s = 1 - .3 * crease(q.x, .006) * step(.4, .8, q.y);
      for (let j = 0; j < 3; j++) v[j] = C[j] * s;
    }
  });
  H(sheet(48, 16, (u, v) => at(u, .02 + v * .96, -.035), true, false), {
    ...cloth(o.lining ?? shade(c, .55)), c: line, paint: undefined, ...hung, twoSided: true
  });
  H(roll(span(41, 0, 1).slice(0, 40).map(t => {
    const p = at(t, 0, -.006);
    return [...p, .03, .032];
  }), { out: () => [0, 0, 1], closed: true, n: 2, round: 16 }), { ...cloth(c, { low: .9 }), ...hung });
  if (o.cords !== 0) {
    const f = shoulders(S), z = front((x, y, z) => f(x, y, z) - (o.over ?? .06));
    for (const q of [-1, 1]) {
      const K = [
        [.085, -.09], [.1, -.15], [.11, -.24], [.115, -.36], [.11, -.47]
      ].map(([x, y], i) => [q * x, y, max(z(q * x, max(y, -.2)), lip(y) + .03 * step(-.3, -.2, y)) + .014, .0135, .0135]);
      add(roll(K, { n: 6, round: 12 }), cloth(o.cords ?? '#efe6d6'));
      add(roll([
        [...K[4].slice(0, 3), .017], [q * .108, -.52, K[4][2], .017]
      ].map(p => [...p, p[3]]), { n: 3, round: 14 }), o.tips ? { ...brass, c: lin(o.tips) } : brass);
    }
  }
  return (m, mat) => H(bake(m, (x, y, z) => {
    const t = clamp((lip(y) - .13 - z) / (lip(y) - .13 - cz)), s = sqrt(cos(Math.asin(t))) * .92, e = (y - cy) / (y > cy ? B - .06 : 9);
    const k = hypot(x / (A - .06), e), g = min(s, mix(.92, .87, step(lip(y) - .12, lip(y) + .02, z)));
    const X = k > g ? x * g / k : x, Y = k > g && y > cy ? cy + (y - cy) * g / k : y, b = step(.4, .15, y);
    return [mix(X, clamp(X, -.2, .2), b), max(Y, -.2), mix(z, min(z, lip(y) - .12), b)];
  }), mat);
}

// ================================================================ glasses
/** A pair of glasses fitted to these eyes: `form(t)` gives the outline of one glass, [out, up] from its middle, for a pair as wide as `rx`. */
function pair(H: Add, S: Made, form: Outline, {
  rx = .104, dy = 0, w = .0105, d = .012, c = '#1b1a1e', lens, gap = .03, gloss = .5, arch = .02, bar
}: Glasses = {}, hw?: (t: number) => number) {
  const e = S.eye, F = S.faceField, cx = max(e.x + .002, rx + gap), cy = e.y + dy, n = 28, zf = S.zf;
  const mat = { ...(typeof c === 'string' ? { c: lin(c), gloss, power: 40, deep: .5, rim: 1 } : c) };
  const wrap = (x: number) => 1.05 * max(0, abs(x) - .05) ** 2;
  const O = span(n + 1, 0, 1).slice(0, n).map(form), B = [...(S.brow.p ?? []), ...(S.brow.l ?? []), ...(S.brow.r ?? [])];
  const hair = (x: number, y: number) => B.some(([a, b, r]) => abs(a - abs(x)) < .04 && abs(b - y) < r + .02) ? (S.brow.d ?? .014) * 1.25 : 0; let z0 = 0;
  for (const s of [-1, 1]) for (const [x, y] of O) for (const m of [1, .55]) {
    const X = cx + x * m, Y = cy + y * m;
    if (X < .062 && Y < e.y + .03) continue;
    const z = zf(s * X, Y);
    if (z === z && X < .235) z0 = max(z0, z + hair(X, Y) + d + .004 + wrap(X));
  }
  z0 = max(z0, (e.z ?? .235) + (e.ball ?? .088) + .034 + wrap(e.x));
  const Z = (x: number) => z0 - wrap(x), N = (x: number, s = 1) => unit([s * 2.1 * max(0, abs(x) - .05), .02, 1]);
  const all = (m: Mesh, t?: Material) => H(m, { ...(t ?? mat), glass: true }), dark = lens && !lens.clear; if (!dark) pane(S, form, { cx, cy, rx, Z, ...lens });
  for (const s of [-1, 1]) {
    const K = O.map(([x, y], i) => {
      const k = hw ? hw(i / n) : 1;
      return [s * (cx + x), cy + y, Z(cx + x), w * k, d * mix(1, k, .4)];
    });
    all(roll(K, { out: p => N(p[0], sign(p[0])), closed: true, n: 3, round: 12, square: 2.5 }));
    if (dark) all(sheet(40, 10, (u, v) => {
      const [x, y] = form(u), X = cx + x * v;
      return [s * X, cy + y * v, Z(X) + .012 * (1 - v * v) - .003];
    }, true, s > 0), lensOf(lens, cy, s * cx, rx));
  }
  // the bridge, over the nose
  {
    const i = O.reduce((a, p, i) => p[0] - .35 * p[1] < O[a][0] - .35 * O[a][1] ? i : a, 0), [bx, by] = O[i], X = cx + bx + w * .4;
    const y = cy + by, zb = max(Z(X), zf(0, y + arch) + d + .006);
    all(roll([
      [-X, y, Z(X)], [-X * .5, y + arch * .9, mix(Z(X), zb, .8)], [0, y + arch * 1.15, zb], [X * .5, y + arch * .9, mix(Z(X), zb, .8)], [X, y, Z(X)]
    ].map(p => [...p, w * .95, d * .8]), { n: 5, round: 12 }));
    if (bar) {
      const Y = cy + bar, x = cx + O.reduce((a, p) => p[0] < 0 && abs(p[1] - bar) < abs(a[1] - bar) ? p : a, [0, 9])[0];
      all(roll([[-x, Y, Z(x)], [0, Y + .006, max(Z(.03), zf(0, Y) + d + .008)], [x, Y, Z(x)]].map(p => [...p, w * .9, d * .7]), { n: 6, round: 12 }));
    }
  }
  // the arms, back along the temples and over the ears
  const [hx, hy] = O.reduce((a, p) => p[0] + .5 * p[1] > a[0] + .5 * a[1] && p[1] < rx * .75 ? p : a, [-9, 0]);
  const X = cx + hx, y = cy + hy * .8;
  const side = (y: number, z: number) => { let x = .5; for (let i = 0; i < 14; i++) x -= F(x, y, z) * .9; return x; };
  for (const s of [-1, 1]) {
    const h = w * 1.25 + .003, x1 = max(side(y, .16), X * .94) + .012;
    all(roll([
      [X - .004, y, Z(X) - .002], [mix(X, x1, .6) + .008, y, Z(X) - .03], [max(x1, X + .004), y, .16], [side(.5, .06) + .014, mix(y, .5, .5), .06],
      [side(.5, -.03) + .016, .5, -.03], [side(.47, -.1) + .012, .47, -.1]
    ].map(([x, y, z]) => [s * x, y, z, h, .009]), { out: () => [s, 0, .25], n: 5, round: 12, square: 2.6 }));
  }
}
/** Dark glass: it throws back the lights of the room. */
function lensOf({ c = '#17161c', low, shine = 1 }: Lens, cy: number, cx: number, R: number) {
  const C = lin(c), L = lin(low ?? c);
  return {
    gloss: .55 * shine, power: 60, deep: .3, rim: .6, twoSided: true, paint: (q: Sample, v: Point) => {
      const x = (q.x - cx) / R, y = (q.y - cy) / R, t = step(.7, -.9, y);
      for (let j = 0; j < 3; j++) v[j] = mix(C[j], L[j], t);
      q.glow = streak(x, y) * .13 * shine;
    }
  };
}
const streak = (x: number, y: number) => {
  const w = x * .8 + y * .75;
  return (step(.42, .47, w) * step(.74, .69, w) + step(.8, .83, w) * step(.92, .89, w)) * step(1.25, .5, hypot(x, y));
};
/** Glass one can see through: whatever of the head lies behind it, seen from the camera, is tinted and crossed by a soft
    light. The engine hands every material of the head to `S.through`. */
function pane(S: Made, form: Outline, { cx, cy, rx, Z, c, low, shine = 1 }: Lens & { cx: number; cy: number; rx: number; Z: (x: number) => number }) {
  const C = c ? lin(c) : [.93, .95, .95], L = low ? lin(low) : C, M = turn([S.pose?.pitch ?? 0, S.pose?.yaw ?? 0, S.pose?.roll ?? 0]);
  const n = 90, T = new Float32Array(n + 1), P = span(361, 0, 1).map(form);
  for (const [x, y] of P) T[Math.round((atan2(y, x) / TAU + .5) * n)] = hypot(x, y);
  T[0] = T[n] = max(T[0], T[n]); for (let i = 1; i < n; i++) T[i] ||= T[i - 1];
  S.through = mat => mat.glass ? mat : {
    ...mat, paint: (s, col) => {
      if (mat.paint) mat.paint(s, col); else for (let j = 0; j < 3; j++) col[j] = mat.c![j]; if (s.z < 0 || abs(s.y - cy) > rx * 1.4) return;
      const lx = s.vx * M[0] + s.vy * M[1] + s.vz * M[2], ly = s.vx * M[3] + s.vy * M[4] + s.vz * M[5], lz = s.vx * M[6] + s.vy * M[7] + s.vz * M[8];
      let x = s.x, y = s.y, d = 0;
      for (let k = 0; k < 2; k++) {
        d = (Z(x) - s.z) / lz;
        x = s.x + lx * d;
        y = s.y + ly * d;
      }
      if (d < 0) return;
      const u = abs(x) - cx, v = y - cy, a = (atan2(v, u) / TAU + .5) * n, i = min(n - 1, floor(a)), e = hypot(u, v) / mix(T[i], T[i + 1], a - i);
      if (e > 1) return;
      const t = step(.7, -.9, v / rx);
      for (let j = 0; j < 3; j++) col[j] *= mix(C[j], L[j], t) * (1 - .25 * step(.9, 1, e));
      s.gloss *= .5; s.glow = s.glow * .85 + (c ? .035 : .028) * shine * streak(sign(x) * u / rx, v / rx);
    }
  };
}
const superform = (rx: number, ry: number, n: number, bend = (x: number, y: number) => [x, y]): Outline => t => {
  const a = t * TAU, c = cos(a), s = sin(a);
  return bend(rx * sign(c) * abs(c) ** (2 / n), ry * sign(s) * abs(s) ** (2 / n));
};
const FORMS = {
  round: (rx: number) => superform(rx, rx, 2),
  square: (rx: number) => superform(rx, rx * .84, 3.6, (x, y) => [x * (1 + .07 * y / rx), y + .06 * x * step(0, rx, y)]),
  moon: (rx: number) => superform(rx, rx * .62, 2.5, (x, y) => [x, y > 0 ? y * .42 : y]),
  aviator: (rx: number) => superform(rx, rx * .92, 2.5, (x, y) => [
    x * (1 + .1 * y / rx) + .1 * min(0, y) * -.6, y - .012 * step(0, -1, x / rx) * step(-.3, .6, y / rx)
  ]),
};
const wear = (form: keyof typeof FORMS, own: Glasses) => (F: Wearer, o: HatOptions = {}) => {
  const a = { ...own, ...o };
  pair(F.head, F.S, FORMS[form](a.rx ?? .104), a, own.hw);
};
export const glasses = {
  round: wear('round', { rx: .108, w: .0075, d: .008, c: '#8a4a34', dy: -.012 }),
  square: wear('square', { rx: .112, w: .0115, d: .012, dy: -.008, hw: t => 1 + .7 * step(-.1, .8, sin(t * TAU)) }),
  moon: wear('moon', { rx: .092, w: .0072, d: .008, dy: -.05, c: '#c99a3c', gloss: .9, arch: .016 }),
  aviator: wear('aviator', { rx: .114, w: .006, d: .008, dy: -.014, c: brass, bar: .072, lens: { c: '#a8642c', low: '#e8b878', clear: true, shine: 1.6 } }),
  shades: wear('square', { rx: .112, w: .0125, d: .013, dy: -.01, hw: t => 1 + .6 * step(-.1, .8, sin(t * TAU)), lens: { c: '#0e0d12', low: '#2c2830' } }),
};
