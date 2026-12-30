// The tour: the five rivals of the arena on the night of the final, the hall behind them, and the few parts only they wear.
import type { Backdrop, Field, Material, Mesh, Person, Point, Sample, Skin } from './types';
import type { Wearer } from './kit/fabric';
import { abs, sin, cos, PI, max, min, sqrt, hypot, exp, floor, atan2, clamp, mix, step, unit, cross, curve, ell, limb, su, press, front, slopeAt, smooth, nets, sheet, ringAt, roll, orb, lin } from './engine/clay';
import { cloth, brass } from './engine/figure';
import { RAD, ring, tint, dim, stuff, stone, ballSkin, stock, dressed } from './kit/fabric';
import { also, over, inSkin, matt, dent, dents, lump, all } from './kit/finish';
import { faded } from './kit/hair';

// ---------------------------------------------------------------- the hall
const hash = (n: number) => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - floor(v); };
/** The arena on the night of the final, out of focus: a dark hall, two banks of floodlights, the crowd with its little
    lights, one sweep of the host's colour. `lean` 1 or -1: which way the sweep falls. */
const hall = (colour: string, second: string, lean = 1): Backdrop => {
  const A = lin(colour), B = lin(second), top = max(...A), P = A.map(v => v / top);
  return (x, y, c) => {
    const Y = y * 7 / 6, u = lean > 0 ? x : 1 - x, blob = (a: number, b: number, r: number) => exp(-((x - a) ** 2 + (Y - b) ** 2) / (r * r));
    // the sweep: a broad beam from a high corner to the far side, soft on one edge
    const d = (u - .12) * .8 - (Y - .0) * .5, beam = step(-.36, -.06, d) * step(.42, .02, d);
    const glow = exp(-(((x - .5) / .46) ** 2) - ((Y - .47) / .42) ** 2), k = .15 * beam + .12 * glow;
    for (let j = 0; j < 3; j++) c[j] = [.0075, .0095, .017][j] + P[j] * k + .012 * glow;
    // the stands: a darker rim, and rows of people with their lights
    const rise = .5 + .16 * abs(x - .5), stand = step(rise - .03, rise + .05, Y) * step(1.02, .84, Y);
    for (let j = 0; j < 3; j++) c[j] *= 1 - .3 * step(rise - .05, rise + .02, Y);
    if (stand > 0) for (const [n, seed, r0, q] of [[17, 3, .3, .2], [10, 41, .42, .13]]) {
      const X = x * n + seed, V = Y * n * 1.02, i = floor(X), j = floor(V);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const id = (i + a) * 57.3 + (j + b) * 131.9 + seed, h = hash(id);
        if (h < .5) continue; const cx = i + a + .2 + .6 * hash(id + 1.3), cy = j + b + .2 + .6 * hash(id + 2.7), r = r0 * (.45 + .75 * hash(id + 5.1));
        const e = step(r, r * .72, hypot(X - cx, V - cy)) * (.35 + .65 * hash(id + 9.4)) * q * stand, w = hash(id + 7.7);
        for (let m = 0; m < 3; m++) c[m] += e * (w < .45 ? [1, .86, .62][m] : w < .8 ? P[m] * .9 + .1 : B[m] * 1.1);
      }
    }
    // the floodlights, two banks of them
    for (const q of [0, 1]) for (let i = 0; i < 4; i++) {
      const a = q ? .985 - i * .083 : .015 + i * .083, b = .052 + i * .011, e = blob(a, b, .027) * .8 + blob(a, b, .085) * .17;
      c[0] += e * .92;
      c[1] += e * .97;
      c[2] += e * 1.05;
    }
    const low = mix(1, .22, step(.8, 1.0, Y)); for (let j = 0; j < 3; j++) c[j] *= low;
  };
};

// ---------------------------------------------------------------- what is only worn or held here
stock({ with: { towel, belt, spinner }, beard: { close } });
const hold = (F: Wearer) => (m: Mesh, mat: Material) => F.add(m, { ...mat, prop: true });
/** A towel laid round the neck, both ends in front. */
function towel(F: Wearer, { c = '#e9e4da', stripe = '#1f7a54', ends = [-.6, -.7], x = .235, wide = .082 }: {
  c?: string; stripe?: string; ends?: Point; x?: number; wide?: number
} = {}) {
  const t = F.t + .02, over = F.off(t), z = front(over), S = lin(stripe), nap = (s: Sample) => sin(s.x * 210) * sin(s.y * 190 + 1) * sin(s.z * 170 + 2);
  const side = (q: number) => {
    const e = q < 0 ? ends[0] : ends[1];
    const K = [[x + .035, e], [x + .035, mix(e, -.42, .5)], [x + .022, -.42], [x, -.31]].map(([a, h]) => [a, h, z(a, h) + .012, wide, .017]);
    for (const [a, g, u] of [[62, .062, .95], [88, .055, .86], [118, .05, .8], [150, .045, .78]]) {
      const p = F.at(a, g, t + .016);
      K.push([p[0], p[1] + .02 * step(60, 120, a), p[2], wide * u, .021]);
    }
    return K.map(p => [q * p[0], ...p.slice(1)]);
  };
  const n = F.at(180, .045, t + .016), K = [...side(-1), [n[0], n[1] + .02, n[2], wide * .78, .021], ...side(1).reverse()];
  F.add(roll(K, {
    out: p => {
      const s = slopeAt(over, p, .03);
      return unit([s[0] * (1 + .4 * step(-.3, -.1, p[1])), s[1], s[2]]);
    }, n: 6, round: 26, square: 3.4, blunt: .5
  }), stuff(c, {
    deep: .5, low: .9, over: (s, col) => {
      const v = nap(s), e = s.x < 0 ? ends[0] : ends[1], h = s.y - e;
      if (s.z > -.05) tint(col, S, max(step(.062, .067, h) * step(.108, .103, h), step(.122, .126, h) * step(.137, .133, h)) * .95);
      s.nx += v * .22;
      s.ny += v * .2;
      dim(col, .97 + .06 * v);
    }
  }));
}
/** The world title: a strap of dark leather over one shoulder, a big gold plate with a star, two smaller plates, red and blue stones. `q` the side. */
function belt(F: Wearer, {
  q = 1, x = .5, y = -.37, leather = '#54301f', r = [.19, .16]
}: { q?: number; x?: number; y?: number; leather?: string; r?: Point } = {}) {
  const t = F.t + .02, over = F.bust.worn(F.off(t)), z0 = front(over), z = (a: number, h: number) => max(z0(a, h), F.top(a, h) + .012);
  const L = [[x - .035, -.98], [x - .02, -.75], [x, -.55], [x, -.4], [x - .012, -.3]].map(([a, h]) => [a, h, z(a, h)]);
  for (const [a, k] of [[x - .035, .02], [x - .055, -.08], [x - .07, -.18], [x - .08, -.3]]) {
    let h = .1;
    for (let i = 0; i < 60; i++) { const d = over(a, h, k); if (d < 1e-3) break; h -= d * .8; }
    L.push([a, h, k]);
  }
  const K = smooth(L, 3).map(p => [q * p[0], p[1], p[2], .118, .016]), E = lin('#d99a34');
  F.add(roll(K, { out: p => slopeAt(over, p, .03), n: 1, round: 30, square: 4 }), stuff(leather, {
    gloss: .22, power: 18, low: .9, over: (s, col) => {
      const a = abs(cos(ringAt(s.u)));
      tint(col, E, step(.7, .73, a) * step(.84, .81, a));
    }
  }));
  const gold = { ...brass, c: lin('#e6ab3a'), gloss: .9 }, pale = { ...brass, c: lin('#f6cf6c') };
  const p = [q * x, y, max(z(x, y), z(x - .1, y), z(x + .1, y), z(x, y + .08)) + .03], N = unit([q * .2, .16, 1]);
  const X = unit(cross([0, 1, 0], N)), Y = cross(N, X), a0 = -q * .16;
  const at = (u: number, v: number, h: number): Point => {
    const a = u * cos(a0) - v * sin(a0), b = u * sin(a0) + v * cos(a0);
    return [0, 1, 2].map(j => p[j] + X[j] * a + Y[j] * b + N[j] * h);
  };
  const field = lin('#2a1650');
  const prof = curve([[0, .03], [.55, .028], [.66, .02], [.74, .021], [.8, .034], [.9, .034], [1, -.02]]);
  const scal = (a: number) => 1 + .035 * cos(a * 12);
  F.add(sheet(72, 20, (u, v) => {
    const a = u * 2 * PI, s = v * mix(1, scal(a), step(.7, 1, v));
    return at(cos(a) * r[0] * s, sin(a) * r[1] * s, prof(v));
  }, true), {
    ...gold, twoSided: true, paint: (s, col) => {
      const k = step(.62, .68, s.v) * step(.8, .74, s.v);
      for (let j = 0; j < 3; j++) col[j] = mix(gold.c[j] * (1 - .62 * k), field[j], step(.61, .585, s.v));
    }
  });
  F.add(roll(ring(24).map(a => [
    ...at(sin(a * RAD) * r[0] * .79, cos(a * RAD) * r[1] * .79, .034), .0085, .008
  ]), { out: () => N, closed: true, n: 2, round: 8 }), pale);
  const R = (a: number) => {
    const s = PI / 5, b = ((a - PI / 2) % (2 * s) + 3 * s) % (2 * s) - s, w = sqrt(b * b + .002), k = .5 * sin(s);
    return k / (k * cos(w) + (1 - .5 * cos(s)) * sin(w));
  };
  F.add(sheet(60, 6, (u, v) => {
    const a = u * 2 * PI, l = R(a) * .088 * v;
    return at(cos(a) * l, sin(a) * l, .03 + .03 * (1 - v ** 1.4));
  }, true), { ...pale, c: lin('#ffdf8a'), twoSided: true });
  const gems: [number, string][] = [[0, '#b8182c'], [180, '#b8182c'], [90, '#2560b0'], [270, '#2560b0']];
  for (const [a, c] of gems) {
    const u = cos(a * RAD) * r[0] * .885, v = sin(a * RAD) * r[1] * .885;
    F.add(orb(at(u, v, .036), [.0165, .0165, .013], 14, 9), stone(c));
  }
}
/** Skin of a hand: a little redder at the knuckles. */
const palmSkin = (S: Skin, warm: (s: Sample) => number): Material => {
  const tone = lin(S.skin), pink = lin(S.blush);
  return {
    skin: 1, gloss: .07, power: 9, prop: true, paint: (s, col) => {
      const t = .08 + .3 * warm(s);
      for (let j = 0; j < 3; j++) col[j] = mix(tone[j], pink[j], t);
    }
  };
};
/** An open hand turned to the viewer with its first finger up, a ball turning on the tip. `c` the middle of the palm, `q` 1: thumb to the viewer's right. */
function spinner(F: Wearer, { c = [-.6, -.17, .34], q = 1, k = 1, sleeve = '#1d5fa8', cuff = '#d8a832', n = 1, r = .14 }: {
  c?: Point; q?: number; k?: number; sleeve?: string; cuff?: string; n?: number; r?: number
} = {}) {
  const add = hold(F), S = F.S;
  const p = (x: number, y: number, z: number, w = 0) => [c[0] + q * x * k, c[1] + y * k, c[2] + z * k, ...(w ? [w * k] : [])];
  const tip = [.05, .335, .012];
  const palm = ell(p(0, -.005, -.015), [.098 * k, .108 * k, .05 * k]), heel = ell(p(-.01, -.09, -.02), [.08 * k, .07 * k, .05 * k]);
  const up = limb([p(.055, .06, -.012, .037), p(.06, .15, -.012, .036), p(.058, .235, -.004, .034), p(tip[0], tip[1] - .032, tip[2], .0295)], 6);
  const curl = [[.002, 1, .012], [-.05, .95, .002], [-.094, .83, -.014]].map(([x, s, h]): [number, Field] => [
    .008,
    limb([
      p(x, .072 + h, -.02, .034 * s), p(x - .002, .112 + h, .022, .035 * s), p(x, .086 + h, .066, .034 * s), p(x + .004, .026 + h, .078, .032 * s),
      p(x + .006, -.016 + h, .05, .029 * s)
    ], 5)
  ]);
  const thumb = limb([p(.05, -.085, -.0, .044), p(.096, -.03, .04, .037), p(.082, .022, .086, .034), p(.03, .045, .112, .031), p(-.008, .048, .112, .026)], 6);
  const wrist = limb([p(-.005, -.1, -.03, .062), p(-.015, -.26, -.06, .066)]);
  add(nets(su(.014, palm, [.05, heel], [.02, up], ...curl, [.012, thumb], [.04, wrist]), [
    c[0] - .17 * k, c[1] - .29 * k, c[2] - .15 * k, c[0] + .17 * k, c[1] + .39 * k, c[2] + .17 * k
  ], .0074), palmSkin(S, s =>
    exp(-(((s.y - c[1] - .3 * k) / (.05 * k)) ** 2)) + .6 * exp(-(((s.y - c[1] - .09 * k) / (.03 * k)) ** 2)) * step(.03, .06, s.z - c[2])));
  const tn = unit([q * -.1, .35, 1]);
  add(roll([
    [.024, .046, .139, .012], [.008, .049, .143, .015], [-.008, .051, .141, .014], [-.02, .052, .135, .009]
  ].map(([x, y, z, w]) => [...p(x, y, z), w * k, .005 * k]), { out: () => tn, n: 4, round: 12, blunt: .6 }), {
    c: lin(S.skin).map(v => mix(v, 1, .3)), skin: 1, gloss: .3, power: 30
  });
  arm(F, c, k, q, sleeve, cuff, -.205);
  const b = p(tip[0], tip[1], tip[2]);
  b[1] += r * .97; const face = unit([.26 * q, .1, 1]), X = unit(cross([0, 1, 0], face)), Y = cross(face, X), skin = ballSkin(n), s2 = {} as Sample;
  add(sheet(48, 30, (u, v) => {
    const a = u * 2 * PI, h = v * PI;
    return [0, 1, 2].map(j => b[j] + r * (sin(h) * (cos(a) * X[j] + sin(a) * Y[j]) + cos(h) * face[j]));
  }, true), {
    twoSided: true, gloss: 1.1, power: 60, deep: .6, rim: 1.4, paint: (s, col) => {
      s2.u = s.u;
      s2.v = s.v < .5 ? min(1, sin(s.v * PI) * 1.22) : 1;
      skin.paint(s2, col);
    }
  });
}
/** A wrist in its cuff, and the sleeve below. */
function arm(F: Wearer, c: Point, k: number, q: number, sleeve: string, cuff: string, y0: number) {
  const add = hold(F), p = (x: number, y: number, z: number, w = 0) => [c[0] + q * x * k, c[1] + y * k, c[2] + z * k, ...(w ? [w * k] : [])];
  const m = cloth(cuff, { low: .95 }), C = m.c;
  add(roll(ring(12).map(a => [...p(-.012 + sin(a * RAD) * .078, y0, -.052 + cos(a * RAD) * .078), .045 * k, .024 * k]), {
    out: s => unit([s[0] - c[0] + .012 * k * q, 0, s[2] - c[2] + .052 * k]), closed: true, n: 4, round: 18, square: 2.6
  }), {
    ...m, paint: (s, col) => {
      const g = .88 + .15 * sin(s.v * 2 * PI * 26);
      for (let j = 0; j < 3; j++) col[j] = C[j] * g;
    }
  });
  let f = limb([p(-.014, y0 - .03, -.055, .1), p(-.03, y0 - .2, -.09, .125), p(-.05, y0 - .62, -.18, .15)]);
  f = press(f, limb([p(-.14, y0 - .13, -.0, .004), p(0, y0 - .16, .06, .008), p(.12, y0 - .13, .0, .004)]), .05, .016);
  add(nets(f, [c[0] - .26 * k, c[1] + (y0 - .62) * k, c[2] - .4 * k, c[0] + .26 * k, c[1] + (y0 + .1) * k, c[2] + .14 * k], .0125), stuff(sleeve));
}
/** A beard kept close: a thin skin of clay on jaw and lip with a clean edge, combed down. `line`: its upper edge by the way
    from the middle, for a mouth at .175. */
function close(F: Wearer, { c = '#231916', h = .013, line = [
  [0, .302], [.05, .294], [.09, .274], [.13, .252], [.165, .252], [.195, .295], [.222, .38], [.245, .52], [.4, .6]
], gap = .003 }: { c?: string; h?: number; line?: Point[]; gap?: number } = {}) {
  const S = F.S, f = S.faceField, m = S.mouth, { x: mx = 0, lipU = .014, lipL = .018 } = m, up = curve(m.up), lo = curve(m.lo);
  const L = curve(line), dy = m.y - .175, C = lin(c), way = (x: number, y: number) => atan2(x, .95 - y);
  const comb = (x: number, y: number) => .5 + .5 * cos(way(x, y) * 105 + 1.1 * sin(y * 40 + x * 20));
  const e = (x: number, y: number, z: number) => {
    const a = abs(x), r = (L(a + .012) - L(a - .012)) / .024, v = (x - mx) / (m.w * .92), u = clamp(v * .92, -1, 1);
    const w = max(0, 1 - v * v) ** .8, t = y - m.y;
    return min(
      (L(a) + dy - y) / hypot(1, r),
      max((abs(v) - 1.1) * m.w, t - up(u) - (1.4 * lipU + gap) * w, lo(u) - (1.5 * lipL + gap) * w - t) + .016 * step(.62, 1.08, abs(v)),
      y + .085 + .3 * max(0, .16 - z), z + .07
    );
  };
  F.H(nets((x, y, z) => {
    const d = f(x, y, z);
    if (d > .1 || d < -.06) return d;
    const q = e(x, y, z);
    return d - mix(-.024, h + .008 * step(.14, .03, y), step(-.01, .026, q)) + .0032 * comb(x, y) * step(0, .03, q);
  }, [-.4, -.13, -.12, .4, .56, .46], .0098), {
    gloss: .16, power: 16, deep: .8, rim: 1, sheen: .6, hole: (x, y, z) => e(x, y, z) < -.006, paint: (s, col) => {
      const n = step(.004, .05, e(s.x, s.y, s.z));
      s.lit *= mix(.22, 1, n);
      s.gloss *= n;
      const l = comb(s.x, s.y), k = (1 - .32 * l * l) * (.93 + .09 * cos(way(s.x, s.y) * 300));
      for (let j = 0; j < 3; j++) col[j] = C[j] * k;
    }
  });
}
// ---------------------------------------------------------------- faces
/** Move the nose sideways by an amount that changes with height: how a nose looks that was broken once. */
const broken = (L: Point[]) => {
  const s = curve(L);
  return (f: Field) => (x: number, y: number, z: number) => {
    if (z < .14 || y < .24 || y > .6) return f(x, y, z);
    const w = step(.14, .26, z) * step(.19, .06, abs(x)) * step(.24, .29, y) * step(.6, .54, y);
    return f(x - s(y) * w, y, z);
  };
};
/** A close beard or a day's growth, painted into the skin and not laid on it, and an old `cut` as a pale line [x, y, half
    width]: `k` how dense, `edge` how soft its line, `line` its upper edge by the way from the middle. */
const grown = (S: Person, { c = S.hair.c, k = .5, edge = .05, line = [
  [0, .3], [.05, .285], [.1, .245], [.15, .212], [.2, .222], [.24, .3], [.27, .42], [.3, .5], [.45, .56]
], cut }: { c?: string; k?: number; edge?: number; line?: Point[]; cut?: Point[] } = {}): Person => {
  const C = lin(c), pale = lin('#ffe0cc'), red = lin(S.blush), flat = cut && limb(cut.map(([x, y, r = .001]) => [x, y, 0, r]));
  const L = curve(line), m = S.mouth, { lipU = .014, lipL = .018 } = m, up = curve(m.up), lo = curve(m.lo), dy = m.y - .175;
  return also(S, items => {
    // the brow is parted where the cut went
    if (flat)
      for (const i of items) if (i.head && i.mat.power === 14 && i.mat.deep === .7 && i.p.every((v, n) => n % 3 !== 1 || v > .5 && v < .7) && i.p[0] > 0)
        i.mat = { ...i.mat, hole: (x, y) => flat(x, y, 0) < .0065 };
    inSkin(items, (s, col) => {
      const { x, y, z } = s;
      if (flat && z > .1 && y > .5) {
        const d = flat(x, y, 0) - .0035;
        tint(col, pale, step(.0055, .001, d) * .9);
        tint(col, red, .35 * step(.016, .004, d) * step(.0, .006, d));
      }
      if (z < -.16 || y > .6 || y < -.12) return;
      const a = abs(x), rise = (L(a + .012) - L(a - .012)) / .024, e = (L(a) + dy - y) / hypot(1, rise) + .004 * sin(x * 170 + y * 60);
      const u = (x - (m.x ?? 0)) / m.w, w = sqrt(max(0, 1 - min(1, u * u))), t = y - m.y;
      const lip = max(abs(u) - 1.04, 0) * m.w + max(0, t - up(clamp(u, -1, 1)) - 1.5 * lipU * w, lo(clamp(u, -1, 1)) - 1.7 * lipL * w - t);
      const v = k * step(
        -edge * .3, edge, e
      ) * step(.002, .02, lip) * step(-.16, -.08, z) * step(-.12, -.01, y + .1 * step(.1, .25, z)) * (.97 + .03 * sin(x * 43 + y * 71));
      tint(col, C, v); s.gloss *= 1 - .5 * v;
    });
  });
};
/** Lower edge -.74, upper edge where the hair needs it. */
const frame = (top: number, cx = 0, low = -.74) => ({ cx, cy: (top + low) / 2, side: (top - low) / (7 / 6) });
/** The lower edge of the picture lies in shade, so that a name can be read on it. `y0`..`y1`: from where to where the light goes. */
const dusk = (S: Person, y0 = -.52, y1 = -.27, k = .2): Person => also(S, function(items) {
  if (this.whole) return; // nothing is written on somebody shown from head to foot
  for (const i of items) if (!i.head) i.mat = over(i.mat, s => { s.lit *= mix(k, 1, step(y0, y1, s.y)); });
});
const same = (L: Point[], d = .004) => L.map(([a, b]) => [a, b - d * (1 - a * a) - .0008]);

const five = {
  /** Seat 0. Sheffield. A buzz cut, a nose that has met a door, and a towel for afterwards. */
  tom: dusk(grown(faded(dressed({
    skin: '#efba9b', blush: '#cf4f3c', lip: '#b0594c', blushK: .24, noseK: 1.2, lipK: .6, lidTone: '#b0644c', lidK: .34, hair: { c: '#4e3220' },
    face: {
      w: .296, midY: .4, jaw: .208, jawR: .094, jawY: .2, chin: .134, chinH: .078, chinOut: .024, low: .058, neck: .212, cheekX: .19, cheekY: .39, cheek: 1.15,
      apple: .2, ridge: 1.9, socket: 1.4, noseW: .05, noseY: .322, tip: .048, noseOut: .008, bridge: .042, wing: 1.02, fold: .5, calm: 1, strokes: 100,
      crow: .8, pouch: 1.1, hood: 1.5, crease: .8, lines: 1.2, earK: 1.12, earTurn: .55, shape: [
        [0, 1.04], [.12, 1.05], [.25, 1], [.4, .985], [.6, .98], [1, .97]
      ],
      mould: all(broken([[.24, .018], [.32, .02], [.39, .004], [.44, -.022], [.52, -.008], [.6, 0]]), lump(.04, ell([-.03, .447, .296], [.032, .032, .034])))
    },
    eye: {
      x: .121, y: .47, w: .066, up: [[-1, 0], [-.5, .021], [0, .027], [.5, .019], [1, -.006]], lo: [[-1, 0], [-.5, -.012], [0, -.017], [.5, -.017], [1, -.007]],
      iris: '#5c7a68', irisLow: '#b4ccb0', r: .0365, tilt: -.003, lash: .0055, ink: '#2a160e', look: [.004, 0]
    },
    mouth: {
      y: .168, w: .098, x: .012, up: [[-1, -.004], [-.5, -.002], [0, 0], [.5, .009], [1, .034]],
      lo: same([[-1, -.004], [-.5, -.002], [0, 0], [.5, .009], [1, .034]]), lipU: .01, lipL: .015, teeth: -3
    },
    brow: {
      c: '#5a3a24', l: [[.036, .543, .017], [.085, .552, .026], [.15, .57, .025], [.205, .563, .017], [.236, .545, .007]],
      r: [[.038, .545, .017], [.085, .557, .025], [.15, .577, .024], [.205, .57, .016], [.236, .55, .007]], d: .02, ribs: 5
    },
    body: { w: .76, y: -.36, d: .2, chest: .34, creased: 1 }, back: hall(
      '#25a873', '#cfe2f6', 1
    ), pose: {
      yaw: .13, roll: .03, pitch: .02, body: -.1, tall: .95
    }, view: frame(1.09), square: { cx: 0, cy: .28, side: 1.6 }, crop: { cx: .02, cy: .49, side: 1.1 },
  }, {
    top: ['crew', { c: '#1b6b48', shirt: null }], with: [['towel'], ['grip', { at: [-.555, -.24, .36], size: 1.04, sleeve: '#1b6b48', top: 1 }]], hair: 'bald'
  }), '#4e3220'), {
    k: .56, edge: .07, cut: [[.168, .672, .001], [.156, .632, .004], [.143, .572, .0045], [.137, .548, .003], [.139, .535, .001]]
  }), -.5, -.25, .15),

  /** Seat 1. Manila. The quickest hands on tour, and he knows you are watching them. */
  rico: matt(dusk(dressed({
    skin: '#c68f64', blush: '#b84c38', lip: '#a5503f', blushK: .42, noseK: .8, lipK: .5, lidTone: '#8e4e34', lidK: .32, hair: { c: '#1e1619' },
    face: {
      w: .288, midY: .41, jaw: .165, jawR: .108, jawY: .25, chin: .072, chinH: .058, low: .088, neck: .136, cheekX: .182, cheekY: .372, cheek: 1.15,
      apple: 1.45, ridge: .5, socket: .6, noseW: .052, noseY: .34, tip: .043, noseOut: -.014, bridge: .02, wing: 1.12, fold: .85, foldX: .02, crow: 1,
      pouch: .5, crease: .8, earK: .98, shape: [
        [0, 1], [.2, 1.02], [.4, 1.045], [.6, 1], [1, 1]
      ],
      mould: dents([[.212, .25, .2, .004], [.219, .215, .185, .004]], .022, .013)
    },
    eye: {
      x: .124, y: .468, w: .081, up: [[-1, -.006], [-.6, .018], [-.1, .037], [.4, .039], [1, .008]],
      lo: [[-1, -.008], [-.5, -.007], [0, -.007], [.5, -.006], [1, .006]], iris: '#33190c', irisLow: '#98602c', r: .041, tilt: .004, lash: .008, ink: '#140c0a',
      squintR: .16
    },
    mouth: {
      y: .196, w: .138, x: .004, up: [[-1, .044], [-.5, .012], [0, .002], [.5, .012], [1, .05]],
      lo: [[-1, .042], [-.6, -.026], [0, -.058], [.6, -.024], [1, .048]], lipU: .011, lipL: .017, teeth: .74
    },
    brow: {
      c: '#1a1210', l: [[.05, .578, .012], [.09, .6, .02], [.15, .612, .019], [.205, .594, .012], [.24, .562, .005]],
      r: [[.05, .592, .012], [.09, .622, .02], [.15, .642, .019], [.205, .626, .012], [.24, .592, .005]], d: .018, ribs: 5
    },
    body: { w: .57, y: -.38, d: .145, chest: .28, creased: .9 }, back: hall('#2f86e0', '#ffd866', -1), pose: {
      yaw: -.1, roll: -.075, pitch: -.02, body: .08, tall: .9, lift: .02
    }, view: frame(1.06), square: { cx: -.02, cy: .29, side: 1.66 }, crop: { cx: 0, cy: .53, side: 1.1 },
  }, {
    coat: ['pitlane', { c: '#1d5fa8', stripe: '#e0ad34', dark: '#0f2c58', under: '#ece6dc', number: 1 }], with: [['spinner']], hair: ['crop', { gloss: .32 }],
    ear: ['studs', { c: '#dfe9f2', r: .015 }]
  }))),

  /** Seat 2. Doha. Reads the table once, and then reads you. */
  khalid: dusk(dressed({
    skin: '#c99a72', blush: '#b0553c', lip: '#8a4438', blushK: .26, noseK: .7, lipK: .75, lidTone: '#7e4a36', lidK: .5, hair: { c: '#1c1412' },
    face: {
      w: .262, midY: .4, jaw: .152, jawR: .078, jawY: .2, chin: .08, chinH: .072, chinOut: .02, low: .046, neck: .15, cheekX: .18, cheekY: .395, cheek: 1.15,
      apple: .3, ridge: 1.4, socket: 1.5, noseW: .033, noseY: .284, tip: .037, noseOut: .034, bridge: .036, wing: .8, wingY: .012, fold: .9, crow: .7,
      pouch: 1, hood: .9, crease: 1, lines: .5, earK: 1.06, earTurn: .95, lobe: 1.2, shape: [
        [0, .94], [.2, .96], [.4, 1], [.6, 1], [1, .98]
      ],
      mould: lump(.05, ell([0, .43, .315], [.021, .055, .032]))
    },
    eye: {
      x: .113, y: .487, w: .076, up: [[-1, -.003], [-.5, .016], [0, .024], [.5, .025], [1, .003]],
      lo: [[-1, -.003], [-.5, -.016], [0, -.022], [.5, -.017], [1, 0]], iris: '#5e3814', irisLow: '#cc9544', r: .0395, tilt: .001, lash: .0085, ink: '#120b09'
    },
    mouth: {
      y: .15, w: .104, x: -.004, up: [[-1, .044], [-.5, .014], [0, 0], [.5, .012], [1, .036]],
      lo: same([[-1, .044], [-.5, .014], [0, 0], [.5, .012], [1, .036]]), lipU: .0075, lipL: .0125, teeth: -3
    },
    brow: {
      c: '#1a110e', l: [[.034, .594, .017], [.08, .625, .024], [.14, .644, .022], [.19, .63, .015], [.226, .602, .006]],
      r: [[.034, .576, .017], [.08, .588, .024], [.14, .596, .022], [.19, .588, .015], [.226, .566, .006]], d: .02, ribs: 5
    },
    body: { w: .66, y: -.37, d: .165, chest: .3, creased: 1 }, back: hall(
      '#b8486c', '#e8c890', 1
    ), pose: {
      yaw: -.14, roll: .02, pitch: .03, body: .14, tall: 1.05
    }, view: frame(1.27), square: { cx: 0, cy: .42, side: 1.68 }, crop: { cx: 0, cy: .59, side: 1.27 },
  }, {
    coat: ['varsity', { c: '#7a2440', sleeves: '#cdbd98', rib: '#cdbd98', stripe: '#7a2440', patch: '#4a1328', under: '#3c1f2a' }],
    with: [['cue', { a: [.42, -.95, -.5], b: [.74, 1.02, -.5], r: .026 }]], hair: ['side', { temples: '#8b8380' }], beard: ['close', { gap: -.008 }]
  }), -.5, -.25, .13),

  /** Seat 3. Shanghai. One ponytail, one glove, no wasted movement. */
  liwen: matt(dusk(dressed({
    skin: '#efc8a8', blush: '#cf5f4c', lip: '#a8242e', blushK: .34, noseK: .5, lipK: .9, lipGloss: .25, lidTone: '#9a4a40', lidK: .5, hair: { c: '#1d161b' },
    face: {
      w: .278, midY: .43, jaw: .148, jawR: .078, jawY: .24, chin: .06, chinH: .052, chinOut: .012, low: .1, neck: .106, cheekX: .193, cheekY: .385, cheek: 1.35,
      apple: .5, ridge: .4, socket: .4, noseW: .028, noseY: .345, tip: .034, noseOut: -.012, bridge: .011, wing: .75, wingK: .05, wingY: .006, fold: .4,
      crow: 0, pouch: .2, crease: 0, hood: .6, earK: .84, shape: [[0, .97], [.12, .97], [.25, 1], [.4, 1.03], [.6, 1], [1, 1]]
    },
    eye: {
      x: .124, y: .478, w: .088, up: [[-1, -.008], [-.6, .013], [-.1, .03], [.45, .033], [1, .014]],
      lo: [[-1, -.008], [-.5, -.017], [0, -.019], [.5, -.013], [1, .008]], iris: '#24130d', irisLow: '#7a4824', r: .043, tilt: .002, lash: .0085, wing: .008,
      ink: '#100a0c'
    },
    mouth: {
      y: .21, w: .094, x: 0, up: [[-1, .022], [-.5, .006], [0, 0], [.5, .008], [1, .032]], lo: same([[-1, .022], [-.5, .006], [0, 0], [.5, .008], [1, .032]]),
      lipU: .0135, lipL: .02, teeth: -3
    },
    brow: { c: '#1d1518', p: [[.048, .556, .01], [.09, .568, .0165], [.15, .588, .015], [.2, .596, .01], [.242, .584, .004]], d: .013 },
    body: { w: .5, y: -.39, d: .125, chest: .27, creased: .6 }, back: hall('#e0483c', '#ffd27a', -1), pose: {
      yaw: .07, roll: -.03, pitch: .05, body: -.14, tall: .97, lift: .03
    }, view: frame(1.3, .02), square: { cx: .03, cy: .38, side: 1.66 }, crop: { cx: .04, cy: .57, side: 1.24 },
  }, {
    coat: ['pitlane', { c: '#a82632', stripe: '#1a161d', dark: '#d8b050', under: '#17131b', number: 3 }],
    with: [['grip', { at: [-.53, -.25, .33], size: .86, sleeve: '#a82632', glove: '#2a2630', leather: { gloss: .2, power: 14, rim: 1.2 }, top: 1 }]],
    hair: ['pony', { tied: '#b02a36' }], hat: ['headband', { c: '#b02a36', stripe: '#d8b050' }]
  }))),

  /** Seat 4. Las Vegas. World champion. The belt goes where he goes. */
  jack: dusk(grown(dressed({
    skin: '#dca47c', blush: '#c4553c', lip: '#a4503f', blushK: .4, noseK: .9, lipK: .65, lidTone: '#9a5a40', lidK: .34, hair: { c: '#4a3222' },
    face: {
      w: .276, midY: .4, jaw: .194, jawR: .086, jawY: .176, chin: .106, chinH: .092, chinOut: .026, low: .046, neck: .178, cheekX: .184, cheekY: .375,
      cheek: 1.15, apple: .5, ridge: .9, noseW: .034, noseY: .296, tip: .039, noseOut: .018, bridge: .023, wing: .95, fold: 1.7, crow: 1.6, pouch: .9,
      hood: .5, lines: 1.2, shape: [
        [0, 1.02], [.15, 1.02], [.3, .96], [.42, 1], [.6, 1], [1, 1]
      ],
      mould: dent([[0, .062, .33, .002], [0, .02, .32, .002]], .024, .016)
    },
    eye: {
      x: .124, y: .478, w: .079, up: [[-1, 0], [-.55, .025], [0, .035], [.5, .028], [1, -.004]],
      lo: [[-1, 0], [-.5, -.013], [0, -.018], [.5, -.017], [1, -.004]], iris: '#5a5228', irisLow: '#b4a45c', r: .04, tilt: -.003, lash: .006, ink: '#20130e'
    },
    mouth: {
      y: .168, w: .118, x: -.008, up: [[-1, .046], [-.5, .014], [0, 0], [.5, -.002], [1, .006]],
      lo: [[-1, .042], [-.5, -.016], [0, -.026], [.5, -.012], [1, .003]], lipU: .011, lipL: .017, teeth: .8
    },
    brow: {
      c: '#3a271c', l: [[.042, .6, .017], [.09, .628, .026], [.155, .644, .025], [.21, .622, .016], [.24, .586, .006]],
      r: [[.042, .58, .017], [.09, .6, .026], [.155, .61, .025], [.21, .592, .016], [.24, .564, .007]], d: .018, ribs: 5
    },
    body: { w: .7, y: -.38, d: .175, chest: .32, creased: 1 }, back: hall(
      '#7a5cf0', '#ffcf7a', 1
    ), pose: {
      yaw: .08, roll: .055, pitch: -.02, body: -.12, tall: 1
    }, view: frame(1.18), square: { cx: 0, cy: .34, side: 1.68 }, crop: { cx: 0, cy: .55, side: 1.22 },
  }, {
    coat: ['overdue', { c: '#4a3c90', under: { tee: '#3a3444' }, button: '#2c2358' }],
    with: [['cue', { a: [-.34, -.95, -.5], b: [-.72, 1.0, -.5], r: .026 }], ['belt']], hair: ['curls', { temples: '#a2968c' }], glasses: ['aviator']
  }), { c: '#33221a', k: .62, edge: .045 })),
};

/** By seat, the first of the ladder first. */
export const arena = [five.tom, five.rico, five.khalid, five.liwen, five.jack];
