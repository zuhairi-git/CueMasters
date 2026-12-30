// A grown-up of clay: head, eyes, mouth, brows, neck, from numbers. Chin 0, crown 1, x to the viewer's right, z to the viewer.
import type { Add, Cloth, ClothLook, Dyed, Field, HairLook, Head, Hole, Item, Items, Lids, Made, Material, Mesh, Paint, Person, Point, Pose, RollShape, Sample, Skin } from '../types';
import { abs, sin, cos, PI, max, min, sqrt, hypot, exp, floor, atan2, clamp, mix, step, hump, unit, cross, curve, detail, ell, ball, limb, su, cut, sym, press, turn, front, slope, slopeAt, settle, smooth, nets, sheet, ringAt, roll, orb, lin, relax } from './clay';

/** The body under the clothes. */
export function shoulders(S: Person): Field {
  const { w, y = -.4, d = .16, chest = .29 } = S.body;
  return su(.16, limb([
    [-w, y - .07, -.1, d * .86], [-w * .55, y + .0, -.1, d * .92], [0, y + .02, -.1, d], [w * .55, y, -.1, d * .92], [w, y - .07, -.1, d * .86]
  ]),
    ell([0, y - .42, -.02], [w * .86, .46, chest]), [
    .12, sym(limb([[w * .16, y + .24, -.13, .06], [w * .5, y + .09, -.12, .07]]))
  ], [.12, sym(limb([[w + .01, y - .12, -.09, .15], [w + .075, y - .45, -.07, .135], [w + .09, y - .8, -.03, .12]]))]);
}
/** A brow with grey in it, along its hairs. */
const streaks = (a: Point, g: Point, k: number): Paint => (q, c) => {
  const t = clamp(k * (.55 + .9 * sin(q.u * 26 + q.v * 5)) * step(0, .35, q.v));
  for (let j = 0; j < 3; j++) c[j] = mix(a[j], g[j], t);
};
export const C0 = [0, .64, -.06];
// middle of the skull
export function head(S: Made, H = .0085): Head {
  const items: Items = [], f = S.face, e = S.eye, m = S.mouth;
  const add = (mesh: Mesh, mat: Material) => (items.push({ ...mesh, mat, head: true } as Item), items[items.length - 1]);
  const R = e.ball ?? .088, E = [e.x, e.y, e.z ?? .235];
  // ---- the skull and what sits on it
  const base: (Field | [number, Field])[] = [
    ell(C0, [f.w, .36, .37]), [.14, ell([0, f.midY ?? .415, .04], [f.w * .94, .34, .275])],
    // the jaw, one line from ear to chin
    [
      .17,
      sym(limb([
        [f.jaw * .97, (f.jawY ?? .26) + .05, -.13, (f.jawR ?? .1) * .92], [f.jaw, f.jawY ?? .26, -.02, f.jawR ?? .1],
        [mix(f.jaw, f.chin, .42), .135, .075, .085], [f.chin * .7, f.low ?? .07, .165, .07]
      ], detail.q < .8 ? 7 : 14))
    ],
    [.1, ell([0, (f.low ?? .07) - .008, .215 + (f.chinOut ?? 0)], [f.chin, f.chinH ?? .062, .066])],
    [.13, sym(ell([f.cheekX ?? .175, f.cheekY ?? .37, .15], [.09, .062 * (f.cheek ?? 1), .095 * (f.cheek ?? 1)], [0, .5, -.35]))], // cheekbones
    [.13, sym(ell([f.appleX ?? .125, f.appleY ?? .29, .195], [.085, .075, .08 * (f.apple ?? 1)]))], // the apples of a smile
    // brow ridge
    [.09, sym(limb([[.03, .565, .28, .034], [.12, .59, .258, .036], [.21, .56, .185, .03]].map(([x, y, z, r]) => [x, y, z - .02 * (1 - (f.ridge ?? 1)), r])))],
    [.11, ell([0, .2, .235], [.13, .095, .085])], // muzzle
  ];
  const round = su(.1, ...base), width = f.shape && curve(f.shape);
  let skull = width ? (x: number, y: number, z: number) => {
    const t = width(clamp(y, 0, 1));
    return round(x / t, y, z) * min(1, t);
  } : round;
  skull = cut(skull, sym(ell([E[0], E[1] + .012, .368 + .03 * (1 - (f.socket ?? 1))], [.088, .058, .062])), .1);
  const nw = f.noseW ?? .05, nl = f.noseY ?? .315, no = f.noseOut ?? 0, wing = f.wing ?? 1, tip = f.tip ?? .042;
  let face = su(.1, skull,
    [
      .06, limb([[0, .56, .25, .022], [0, .47, .288 + no * .4, f.bridge ?? .028], [0, nl + .062, .334 + no * .8, .75 * tip], [0, nl + .014, .37 + no, tip]], 10)
    ],
    [f.wingK ?? .035, sym(ell([nw, nl + (f.wingY ?? 0), .325 + no * .7], [.027 * wing, .025 * wing, .034 * wing], [0, .5, 0]))]);
  if (f.mould) face = f.mould(face, S); // what only this face has
  // lids: a skin over the ball of the eye
  face = su(.02, face, [.035, sym(ball(E, R + .013))]);
  const clean = face, zs = front(clean);
  // a line on the face that fades at both ends
  const on3 = (pts: Point[], wide: number, r = .002) => limb(pts.map(([x, y], i) => [
    ...(x > .19 ? settle(clean, [x, y, zs(x, y) || .1]) : [x, y, zs(x, y)]), i && i < pts.length - 1 ? r : -wide * .95
  ]), detail.q < .8 ? 3 : 6);
  // ---- what the years have done, all of it soft: folds of a smile, laughing lines, pouches, heavier lids
  const lidTop = curve(e.up), lidLow = curve(e.lo), rimX = (u: number) => e.x + u * e.w;
  if (f.crease !== 0)
    face = press(face, sym(on3([-.92, -.5, 0, .5, .95].map(u => [
      rimX(u), e.y + lidTop(u) + (f.creaseH ?? .021) * (1 - .35 * u * u)
    ]), .015)), .015, .0055 * (f.crease ?? 1));
  if (f.hood)
    face = press(face, sym(on3([
      [rimX(-.2), e.y + .073], [rimX(.4), e.y + .068], [rimX(.95), e.y + .042], [rimX(1.2), e.y + .015]
    ], .034)), .034, -.009 * f.hood);
  if (f.pouch) {
    face = press(face, sym(on3([-.75, -.3, .2, .7].map(u => [rimX(u), e.y + lidLow(u) - .022]), .024)), .024, -.0055 * f.pouch);
    face = press(face, sym(on3([-.95, -.5, 0, .5, .95].map(u => [rimX(u), e.y + lidLow(u) - .047 + .012 * u * u]), .02)), .02, .0075 * f.pouch);
  }
  const fold = f.fold ?? .5, fx = f.foldX ?? 0;
  face = press(face, sym(on3([[.066, nl + .03], [.094 + fx * .5, nl - .03], [.13 + fx, m.y + .055], [.15 + fx, m.y - .02]], .032)), .032, .015 * fold);
  if (fold > .6) face = press(face, sym(on3([[.1 + fx, nl + .01], [.135 + fx, nl - .035], [.165 + fx, m.y + .055]], .04)), .04, -.006 * fold);
  // three laughing lines fan out from the corner of the eye: a shallow furrow each, a little redder inside
  const fan = [[.476, .75], [.459, .12], [.443, -.42]];
  const laugh = (x: number, y: number) => {
    let k = 0;
    if (x > .212 && x < .29) {
      const e = step(.212, .226, x) * step(.29, .25, x);
      for (const [y0, s] of fan) { const d = (y - y0 - s * (x - .212) - 2.2 * s * (x - .212) ** 2) / .0062; k += e * exp(-d * d); }
    }
    return k;
  };
  if (f.crow) {
    const smile = face, deep = .0011 * f.crow;
    face = (x, y, z) => { const d = smile(x, y, z); return z < 0 || d > .05 || d < -.05 ? d : d + deep * laugh(abs(x), y); };
  }
  if (f.lines)
    for (const y of [.655, .695]) face = press(face, on3([[-.12, y - .006], [-.05, y + .004], [.05, y + .004], [.12, y - .006]], .016), .016, .004 * f.lines);
  // the lips
  const z0 = front(face), mid = m.x ?? 0, up = curve(m.up), lo = curve(m.lo), on = (u: number) => mid + u * m.w;
  const lipR = (u: number, r: number) => r * (1 - .78 * abs(u) ** 2.2);
  const row = (g: (u: number) => number, h: number, r: number, k: number) => limb([-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map(u => {
    const x = on(u * .97), y = m.y + g(u) + h * (1 - u * u);
    return [x, y, z0(x, y) - r * k, lipR(u, r)];
  }), 3);
  const lu = m.lipU ?? .014, ll = m.lipL ?? .018;
  face = su(.02, face, row(up, lu * .8, lu * 1.1, .55), row(lo, -ll * .8, ll * 1.1, .45));
  for (const s of [-1, 1]) face = press(face, ball([on(s * 1.06), m.y + up(s) + .004, z0(on(s * 1.06), m.y + up(s)) + .002], .004), .03, .006); // corners
  // neck
  const neckW = f.neck;
  const throat = limb([[0, .22, -.09, neckW * .98], [0, -.1, -.1, neckW], [0, -.42, -.13, neckW * 1.12]]);
  const neck = S.open ? su(.13, throat, shoulders(S)) : throat;
  const zf = front(face); S.zf = zf; S.faceField = face; S.neckField = neck;
  // ---- openings, cut per pixel
  const U = curve(e.up), L = curve(e.lo), tilt = e.tilt ?? 0, wink = [e.squintL ?? 0, e.squintR ?? 0];
  const lids = (u: number, sx: number): [number, number] => {
    const l = e.y + L(u) + tilt * u, h = e.y + U(u) + tilt * u, q = max(S.shut ?? 0, sx < 0 ? wink[0] : wink[1]);
    return [l + .25 * q * (h - l), h - .72 * q * (h - l)];
  };
  const inEye = (x: number, y: number, z: number) => {
    if (z < .1 || y < e.y - .12 || y > e.y + .12) return 0;
    const u = (abs(x) - e.x) / e.w;
    if (u <= -1 || u >= 1) return 0;
    const [l, h] = lids(u, x < 0 ? -1 : 1);
    return y > l && y < h;
  };
  const inMouth = (x: number, y: number, z: number) => {
    if (z < .1 || y < m.y - .14 || y > m.y + .14) return 0;
    const u = (x - mid) / m.w;
    if (abs(u) >= 1) return 0;
    const t = y - m.y;
    return t < up(u) && t > lo(u);
  };
  if (S.mask) return { items, add, zf, face, eyes() { } }; // a mask hides the face
  // ---- skin
  const tone = lin(S.skin), blush = lin(S.blush), lipc = lin(S.lip), shade = lin(S.lidTone ?? S.blush), bs = S.blushK ?? .55;
  const ls = S.lipK ?? .5, beard = S.stubble ? lin(S.hair.c) : null;
  const spots = [
    [.18, .305, .085, .062, bs * 1.25], [0, nl + .008, .042, .036, bs * (S.noseK ?? 1.25)], [0, .02, .12, .05, bs * .2], [.315, .43, .06, .12, bs * .9]
  ];
  const tint = (col: Point, c: Point, k: number) => { for (let j = 0; j < 3; j++) col[j] = mix(col[j], c[j], k); };
  const skin = {
    skin: 1, rim: .55, gloss: .07, power: 9, deep: .8, hole: (x: number, y: number, z: number) =>
      inEye(x, y, z) || inMouth(x, y, z), paint: (s: Sample, col: Point) => {
        col[0] = tone[0]; col[1] = tone[1]; col[2] = tone[2]; const x = abs(s.x), y = s.y; let k = 0;
        if (s.z > -.1) for (const [a, b, w, h, q] of spots) {
          const u = (x - a) / w, v = (y - b) / h, d = u * u + v * v;
          if (d < 9) k += q * exp(-d);
        }
        tint(col, blush, min(.85, k));
        if (s.z > .12) {
          const u = (x - e.x) / e.w, v = (y - e.y) / e.w;
          const e2 = (v - .45) / .55, d = u * u * .55 + e2 * e2, g = d < 9 ? exp(-d) : 0; tint(col, shade, g * (S.lidK ?? .3));
          const w = (s.x - mid) / m.w;
          if (abs(w) < 1.02 && y < m.y + .14 && y > m.y - .16) {
            const t = y - m.y, q = sqrt(max(0, 1 - w * w)), bow = 1 - .22 * hump(0, .22, w), a = up(w) + lu * 1.75 * q ** .8 * bow;
            const b = lo(w) - ll * 1.8 * q ** .8, k2 = step(a + .004, a - .004, t) * step(b - .004, b + .004, t);
            tint(col, lipc, k2 * ls); s.gloss = mix(s.gloss, S.lipGloss ?? .1, k2); s.power = mix(s.power, 26, k2);
          }
        }
        if (f.crow && s.z > 0) tint(col, shade, .22 * f.crow * min(1, laugh(x, y)));
        if (S.stubble) { const v = step(.3, .16, y) * step(-.12, .06, s.z) * S.stubble; tint(col, beard!, v); }
      }
  };
  const span = S.open ? [-.4, -.72, -.46, .4, 1.04, .5] : [-.4, -.45, -.46, .4, 1.04, .5];
  // cheek, jaw and chin are stroked smooth, so that the parts they were made of cannot be told
  const stroked = (x: number, y: number, z: number) =>
    z < -.3 || y < -.06 ? 0 : max(
      step(m.w + .025, m.w + .07, abs(x)) * step(.4, .34, y), step(.115, .08, y), (f.calm ?? 0) * step(.235, .275, abs(x)) * step(.66, .56, y),
      .08 * step(.2, .215, abs(x)) * step(.6, .55, y)
    ) * step(-.3, -.2, z) * step(-.06, .0, y);
  /** The skin and the ears of the same head with another mouth, where there is one. */
  const { lent } = S;
  add(
    lent ? lent[0] : relax(
      nets(su(.05, face, [.07, neck]), span, H), Math.round((f.strokes ?? 60) * (detail.net ? .8 : 1) * (detail.net || detail.q) ** 2), stroked
    ),
    { ...skin, throat: true }
  );
  const lobe = (p: Sample, col: Point) => { for (let j = 0; j < 3; j++) col[j] = mix(tone[j], blush[j], min(.8, bs * .8)); };
  // ears: a shell with a rim and a lobe, turned a little to the front
  if (!S.noEars) for (const q of [-1, 1]) {
    if (lent) {
      add(lent[q < 0 ? 1 : 2], { ...skin, hole: null, paint: lobe });
      continue;
    }
    const ek = f.earK ?? 1, ey = .43, ex = (f.earX ?? f.w - .012);
    const loc = (a: number, b: number, c: number) => [q * (ex + a * ek), ey + b * ek, -.035 + c * ek];
    const rot = [0, q * (f.earTurn ?? .8), q * -.12], er = (r: Point) => r.map(v => v * ek);
    let ear = su(.03, ell(loc(.034, .02, 0), er([.066, .088, .032]), rot), ell(loc(.018, -.066, .006), er([.034, .036 * (f.lobe ?? 1), .028]), rot));
    ear = press(ear, ell(loc(.036, .014, .032), er([.034, .054, .03]), rot), 1, .018);
    let shell = nets(ear, [q > 0 ? ex - .08 : -ex - .15, ey - .15, -.15, q > 0 ? ex + .15 : -ex + .08, ey + .15, .09], H * .9);
    if (f.earSize) {
      const [size, dy] = f.earSize, x0 = q * (ex + .02), P = shell.p.slice();
      for (let j = 0; j < P.length; j += 3) {
        P[j] = x0 + (P[j] - x0) * mix(1, size, .6);
        P[j + 1] = .43 + dy + (P[j + 1] - .43) * size;
        P[j + 2] = -.035 + (P[j + 2] + .035) * size;
      }
      shell = { ...shell, p: P };
    }
    add(shell, { ...skin, hole: null, paint: lobe });
  }
  // ---- eyes
  const iris = lin(e.iris), irisLow = lin(e.irisLow), white = [.86, .84, .82], ring = lin(e.ring ?? '#1a1210');
  const gx = (e.look?.[0] ?? 0) - sin(S.pose?.yaw ?? 0) * R * .7, gy = e.look?.[1] ?? 0, ir = e.r ?? .036;
  /** Eyeballs, lashes and rims for the lids as they are now: the only things a blink makes again. */
  const eyes = (add: Add) => {
    for (const s of [-1, 1]) {
      const cx = s * E[0] + gx, cy = E[1] + gy + (e.drop ?? 0);
      add(orb([s * E[0], E[1], E[2]], [R, R, R], 48, 32), {
        gloss: 0, rim: 0, deep: .3, noShadow: true, bare: .85, eye: true, paint: (q, col) => {
          const dx = q.x - cx, dy = q.y - cy, d = hypot(dx, dy) / ir, [, h] = lids(clamp((abs(q.x) - e.x) / e.w, -.98, .98), s);
          for (let j = 0; j < 3; j++) col[j] = white[j];
          const roof = step(.034, .0, h - q.y) * .62, corner = step(.55, 1, abs((abs(q.x) - e.x) / e.w)) * .3; let k = (1 - roof) * (1 - corner);
          if (d < 1.06) {
            const t = step(1.04, .94, d), low = step(-.1, 1, -dy / ir) * step(1, .4, d);
            for (let j = 0; j < 3; j++) {
              let c = mix(iris[j], irisLow[j], low);
              c = mix(c, ring[j], step(.72, .96, d));
              c = mix(c, .004, step(.5, .43, d));
              col[j] = mix(col[j], c, t);
            }
            k = mix(k, 1 - roof * .75, t);
          }
          // the studio's window, and a small answer to it below
          const gs = e.glint ?? 1, wx = (dx + ir * .36) / (ir * .3 * gs), wy = (dy - ir * .34) / (ir * .34 * gs);
          const w = step(1.1, .75, hypot(wx + wy * .15, wy));
          const w2 = step(1, .4, hypot((dx - ir * .4) / (ir * .16), (dy + ir * .42) / (ir * .16)));
          q.lit = k * 1.12; q.glow = w * .95 * step(-.002, .006, h - q.y) + w2 * .35; q.gloss = 0;
        }
      });
      // lash line: a dark roll of clay on the edge of the upper lid; and a wet rim below
      const at = (u: number, y: number, o: number) => {
        const x = s * (e.x + u * e.w), dx = x - s * E[0], dy = y - E[1], z = E[2] + sqrt(max(0, (R + .013 + o) ** 2 - dx * dx - dy * dy));
        return [x, y, z];
      };
      const lash = e.lash ?? .008, wing = e.wing ?? 0, us = [-1, -.8, -.5, -.2, .1, .4, .7, .92, 1.02];
      const K = us.map((u, i) => {
        const [, h] = lids(clamp(u, -1, 1), s), t = i / 8, p = at(u, h + lash * .35, .001);
        return [...p, lash * (e.lashIn ?? .35) + lash * (1.15 - (e.lashIn ?? .35)) * step(0, .7, t), .006];
      });
      if (wing) {
        const p = K[7];
        K.length = 8;
        K.push([
          p[0] + s * wing * .55, p[1] + wing * .16, p[2] - wing * .3, lash * .8, .005
        ], [p[0] + s * wing * 1.15, p[1] + wing * .72, p[2] - wing * .7, lash * .16, .003]);
      }
      add(roll(K, {
        out: p => unit([p[0] - s * E[0], p[1] - E[1], p[2] - E[2]]), n: 5, round: 12, blunt: .6
      }), { c: lin(e.ink ?? '#160d0c'), gloss: .12, power: 20, deep: .2, bare: .7, eye: true, noShadow: true });
      const B = [-1, -.7, -.35, 0, .35, .7, 1].map(u => {
        const [l] = lids(clamp(u, -1, 1), s), p = at(u, l - .003, -.003);
        return [...p, .0045 * (1 - .3 * u * u), .006];
      });
      add(roll(B, {
        out: p => unit([p[0] - s * E[0], p[1] - E[1], p[2] - E[2]]), n: 5, round: 10
      }), { c: tone.map((v, j) => mix(v, blush[j], .55) * .92), skin: 1, gloss: .15, power: 20, bare: .72, eye: true, noShadow: true });
    }
  };
  eyes(add);
  // ---- teeth and what is behind them
  const teeth = lin(S.teeth ?? '#fbf3ea'), dark = lin('#4a0f12'), tz = (x: number) => zf(x, m.y + up(clamp((x - mid) / m.w, -1, 1)) + lu * 1.6);
  add(sheet(24, 8, (u, v) => {
    const q = u * 2 - 1, x = mid + q * m.w, y = m.y + mix(lo(q) - .012, up(q) + .012, v);
    return [x, y, tz(x) - .05];
  }), { c: dark, gloss: .05, bare: .5, twoSided: true, noShadow: true });
  const tl = m.teeth ?? .75;
  add(sheet(32, 10, (u, v) => {
    const q = u * 2 - 1, x = mid + q * m.w, t = up(q), b = lo(q), y = m.y + mix(mix(t, b, tl), t + .012, v);
    return [x, y, tz(x) - .026 - .01 * (1 - v) ** 6];
  }), {
    gloss: .2, power: 40, deep: .3, bare: .8, twoSided: true, noShadow: true, paint: (s, col) => {
      const k = 1 - .4 * step(.55, 1, abs((s.x - mid) / m.w));
      for (let j = 0; j < 3; j++) col[j] = teeth[j] * k;
    }
  });
  // ---- brows: thick clay strokes
  for (const s of [-1, 1]) {
    const K = ((s < 0 ? S.brow.l : S.brow.r) ?? S.brow.p ?? []).map(([x, y, w]) => [s * x, y, zf(s * x, y) + .004, w, S.brow.d ?? .014]);
    add(roll(K, {
      out: p => slope(face, p[0], p[1], p[2], .02), n: 6, round: 18, ribs: S.brow.ribs ?? 0, deep: .1, blunt: .6, square: 2.4
    }), { c: lin(S.brow.c), gloss: .1, power: 14, deep: .7, paint: S.brow.grey ? streaks(lin(S.brow.c), lin(S.brow.grey), S.brow.greyK ?? .5) : null });
  }
  return { items, add, zf, face, eyes };
}

// ================================================================
// Hair, clothes and things: rolls of clay laid on the skull, layers on the shoulders, a cue.

const rad = PI / 180;

// ---------------------------------------------------------------- what things are made of
/** Cloth: deeper towards the edge of the picture, so that the light stays on the face. `seam` is where the sleeve is set in. */
export const cloth = (c: string, { seam, low: dark = .68, grain = 0, ...o }: ClothLook = {}): Cloth => {
  const C = lin(c), low = detail.whole ? 1 : dark;
  return {
    c: C, gloss: .03, power: 6, deep: .85, rim: .8, paint: (s, col) => {
      let k = mix(low, 1, step(-.78, -.3, s.y));
      if (seam) { const d = (abs(s.x) - seam - .1 * max(0, -.36 - s.y)) / .0055; k *= 1 - .3 * Math.exp(-d * d); }
      if (grain) k *= 1 + grain * sin(s.v * 260);
      for (let j = 0; j < 3; j++) col[j] = C[j] * k;
    }, ...o
  };
};
/** Hair: dark at the root, lighter to the tip, with the lines of the comb; `grey` threads run through it. */
export const hairOf = (c: string, { root = .5, tip = 1.18, grey, greyK = .5, ...o }: HairLook = {}): Cloth => {
  const C = lin(c), G = grey && lin(grey);
  return {
    c: C, gloss: .16, power: 14, deep: .8, rim: 1.1, sheen: .6, paint: (s, col) => {
      const { ribs = 0, twist = 0, tone = 1, vary = 0 } = s.it, a = ringAt(s.u) + twist * s.v; let k = ribs ? tone : .5;
      if (ribs) {
        const g = .5 + .5 * cos(ribs * a + 3 * s.v), f = .5 + .5 * cos((ribs * 3 + 1) * a + 4 * s.v + vary);
        k *= mix(root, 1, step(0, .3, s.v)) * mix(1, tip, step(.45, 1, s.v)) * (1 - .24 * g * g * g - .09 * f);
      }
      for (let j = 0; j < 3; j++) col[j] = C[j] * k;
      if (G && ribs) {
        const t = clamp(greyK * (.35 + 1.3 * step(.35, .9, .5 + .5 * cos((ribs + 2) * a - 2 * s.v + vary))));
        for (let j = 0; j < 3; j++) col[j] = mix(col[j], G[j] * (k * .4 + .6), t);
      }
    }, ...o
  };
};
export const brass = { c: lin('#e2a63c'), gloss: 1.1, power: 22, deep: .9, rim: 1.4 };

// ---------------------------------------------------------------- hair
/** Hair laid on a skull: keys go round the head (azimuth from the front to the viewer's right, elevation), both in degrees,
    with a lift, a half width and a half thickness. */
export function scalp(S: Person) {
  const r = [S.face.w + .008, .368, .378];
  const at = (d: Point, h: number) => [C0[0] + d[0] * (r[0] + h), C0[1] + d[1] * (r[1] + h), C0[2] + d[2] * (r[2] + h)];
  const round = ([a, b, h = 0]: Point) => at([sin(a * rad) * cos(b * rad), sin(b * rad), cos(a * rad) * cos(b * rad)], h);
  const out = (p: Point) => unit([(p[0] - C0[0]) / r[0] ** 2, (p[1] - C0[1]) / r[1] ** 2, (p[2] - C0[2]) / r[2] ** 2]);
  /** Hair that hangs: below the middle of the skull its face looks sideways, not down. */
  const hang = (p: Point) => unit([(p[0] - C0[0]) / r[0] ** 2, max(0, p[1] - C0[1]) / r[1] ** 2, (p[2] - C0[2]) / r[2] ** 2]);
  let n = 0; const own = (m: Mesh) => { n++; m.tone = 1 + .11 * sin(n * 2.4); m.vary = n * 1.7; return m; };
  const base = { n: 7, round: 34, ribs: 6, deep: .1, square: 2.3, blunt: .9, blunt0: .4 };
  const lock = (keys: Point[], o: RollShape = {}) => own(roll(keys.map(k => [...round(k), k[3], k[4] ?? k[3] * .68]), { ...base, out, ...o }));
  const free = (keys: Point[], o: RollShape = {}) => own(roll(keys, { ...base, out: hang, ...o }));
  /** The hair close to the skin; bare where `line` (height by azimuth) is above it. */
  const cap = (line: Point[], h: number = 0): [Mesh, Hole] => {
    const L = curve(line);
    const m = sheet(64, 40, (u, v) => { const a = u * 2 * PI, b = v * PI * .86; return at([sin(a) * sin(b), cos(b), cos(a) * sin(b)], h); }, true, true);
    return [m, (x, y, z) => y < L(atan2(abs(x), z - C0[2] * .2) / rad)];
  };
  /** A place on a pillar round the head: azimuth, height, radius. */
  const pillar = (a: number, y: number, R: number) => [sin(a * rad) * R, y, C0[2] + cos(a * rad) * R * 1.05];
  return { at, lock, round, free, out, hang, cap, pillar, own };
}

// ---------------------------------------------------------------- clothes
/** The body as a stack of layers over one pair of shoulders. */
export function bust(S: Person, add: Add, field?: Field) {
  const { w, y = -.4 } = S.body, base = field ?? shoulders(S), n = S.face.neck, k = S.body.creased ?? 1;
  const grow = (t: number): Field => (x, yy, z) => base(x, yy, z) - t;
  /** Broad soft folds where an arm meets the body, and the arm parted from the chest. */
  const worn = (f: Field): Field => {
    let g = f; const tool = (pts: Point[], r = .004) => sym(limb(pts, 4));
    g = press(g, tool([[w - .1, y - .15, .1, .004], [w - .1, y - .32, .1, .012], [w - .085, y - .7, .1, .016]]), .07, .022 * k);
    g = press(g, tool([[w - .12, y - .2, .13, .004], [w - .24, y - .25, .17, .004], [w - .38, y - .2, .19, .002]]), .05, .016 * k);
    g = press(g, tool([[w - .13, y - .3, .13, .004], [w - .25, y - .38, .18, .004], [w - .36, y - .37, .2, .002]]), .05, .014 * k);
    g = press(g, tool([[w - .06, y - .16, .1, .002], [w + .03, y - .19, .09, .006], [w + .13, y - .16, .0, .002]]), .05, .014 * k);
    g = press(g, tool([[w - .05, y - .33, .1, .002], [w + .05, y - .3, .1, .006], [w + .17, y - .33, .0, .002]]), .05, .016 * k);
    return press(g, tool([[w - .05, y - .2, .13, .01], [w + .06, y - .24, .1, .01], [w + .16, y - .24, .0, .006]]), .05, -.008 * k);
  };
  const layer = (t: number, mat: Material, f = worn(grow(t)), top = y + .34) => {
    const W = detail.whole, side = W ? .52 : .32;
    return add(nets(f, [-w - side, W ? min(W.hem, W.cuff) - .1 : y - .55, W ? -.6 : -.44, w + side, top, W ? .6 : .44], W ? .021 : .0135), mat);
  };
  /** A line laid on a layer, from points [x, y]. */
  const lay = (t: number, pts: Point[], ww: number, dd: number, mat: Material, o: RollShape = {}) => {
    const f = worn(grow(t)), z = front(f);
    return add(roll(smooth(pts, 5).map(([px, py]) => [px, py, z(px, py), ww, dd]), { out: p => slopeAt(f, p, .02), n: 1, round: 10, ...o }), mat);
  };
  /** A flat piece of cloth between two edges, padded, lying on a layer. */
  const piece = (t: number, left: Point[], right: Point[], thick: number, mat: Material, flip?: boolean, over = base) => {
    const f = (x: number, yy: number, z: number) => over(x, yy, z) - t, z = front(f), A = smooth(left, 6), B = smooth(right, 6);
    const at = (K: Point[], v: number) => {
      const q = v * (K.length - 1), i = min(K.length - 2, floor(q)), e = q - i;
      return [mix(K[i][0], K[i + 1][0], e), mix(K[i][1], K[i + 1][1], e)];
    };
    const fine = detail.q < .8 ? 2 / 3 : 1;
    return add(sheet(floor(22 * fine), 48 * fine, (u, v) => {
      const p = at(A, v), q = at(B, v), e = min(1, (1 - abs(2 * u - 1)) * hypot(p[0] - q[0], p[1] - q[1]) / 2 / (thick * .8));
      const g = min(1, (1 - abs(2 * v - 1)) * 9), x = mix(p[0], q[0], u), yy = mix(p[1], q[1], u);
      const h = thick * sqrt(max(0, 1 - (1 - e) ** 2)) * sqrt(max(0, 1 - (1 - g) ** 2));
      const zz = z(x, yy), N = slope(f, x, yy, zz, .03), k2 = h - .006; return [x + N[0] * k2, yy + N[1] * k2, zz + N[2] * k2];
    }, false, flip), { twoSided: true, ...mat });
  };
  /** The hem of a waistcoat, from the lapel over the shoulder to the back of the neck. */
  const hem = (t: number, pts: Point[], r: number, mat: Material) => {
    const f = worn(grow(t));
    for (const q of [-1, 1])
      add(roll(smooth(pts, 4).map(([a, b, c]) => [...settle(f, [q * a, b, c]), r, r * .9]), { out: p => slopeAt(f, p, .02), n: 1, round: 12 }), mat);
  };
  return { base, grow, layer, lay, piece, hem, y, w, n, worn };
}
/** A collar turned down round the neck: rows [angle from the front, fold, lower edge], the other half the same. It rests on `field`. */
export function flap(field: Field, rows: Point[], R: Point[], thick = .014, { cz = -.1, off = .004 } = {}) {
  const half = smooth(rows, 9), L = [...half, ...half.slice(0, -1).reverse().map(([a, t, l]) => [360 - a, t, l])], r = curve(R), last = L.length - 1;
  return sheet(detail.q < .8 ? 22 : 30, last, (u, v, i, j) => {
    const [a, top, low] = L[j], w = u * 2 * PI, t = .5 - .5 * cos(w), s = sin(w), q = Math.sign(s) * abs(s) ** .45, y = mix(top, low, t);
    const e = min(1, min(j, last - j) / 4 + .15), h = thick * .5 * (1 + q * e), R2 = r(y) + h;
    let p = [sin(a * rad) * R2, y, cz + cos(a * rad) * R2 * .96];
    for (let k = 0; k < 2; k++) {
      const d = field(...p) - off - h;
      if (d < 0) { const N = slopeAt(field, p, .02); p = [p[0] - N[0] * d, p[1] - N[1] * d * .3, p[2] - N[2] * d]; }
    }
    return p;
  }, true);
}
/** A band round the neck: height by angle from the front (0) to the back (180), as a roll with a tall flat section. */
export function band(rows: Point[], { cx = 0, cz = -.1, tilt = 0, ...o }: RollShape & { cx?: number; cz?: number; tilt?: number } = {}) {
  return roll(rows.map(([a, r, y, h, t]) => [cx + sin(a * rad) * r, y, cz + cos(a * rad) * r, h, t]), {
    out: p => unit([p[0] - cx, tilt, p[2] - cz]), n: 6, round: 18, square: 3.2, ...o
  });
}

// ---------------------------------------------------------------- things
const seg = (x: number, y: number, a: number, b: number, c: number, d: number) => {
  const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v));
  return hypot(x - a - u * t, y - b - v * t);
};
const digits = {
  7: (x: number, y: number) => min(seg(x, y, -.32, .48, .34, .48), seg(x, y, .34, .48, -.08, -.52)),
  6: (x: number, y: number) => min(abs(hypot(x, y + .2) - .3), seg(x, y, -.29, -.1, .12, .54))
};
/** A round pin with the number of a ball, turned to the viewer. */
export function pin(add: Add, f: Field, x: number, y: number, r: number, digit: 6 | 7, colour: string, look = [0, 0, 1]) {
  const z = front(f)(x, y) + r * .22, n0 = slope(f, x, y, z, .05), N = unit([0, 1, 2].map(j => n0[j] * .35 + look[j]));
  const X = unit(cross([0, 1, 0], N)), Y = cross(N, X);
  const at = (a: number, b: number, c: number) => [0, 1, 2].map(j => [x, y, z][j] + X[j] * a + Y[j] * b + N[j] * c);
  const c = lin(colour), pale = lin('#fbf4e6');
  const ink = lin('#1c1216');
  add(sheet(48, 16, (u, v) => {
    const a = u * 2 * PI, q = v * r;
    return at(cos(a) * q, sin(a) * q, .008 + .4 * (sqrt(r * r * 2.2 - q * q) - r * .9));
  }, true), {
    gloss: .35, power: 60, deep: .4, twoSided: true, paint: (s, col) => {
      const q = s.v, a = s.u * 2 * PI, px = cos(a) * q, py = sin(a) * q, k = step(.63, .66, q);
      const t = step(.125, .095, digits[digit](px / .56, py / .56) * .56) * (1 - k); for (let j = 0; j < 3; j++) col[j] = mix(mix(pale[j], c[j], k), ink[j], t);
    }
  });
  add(roll([...Array(12)].map((_, i) => [
    ...at(cos(-i * PI / 6) * r, sin(-i * PI / 6) * r, .012), r * .15, r * .22
  ]), { out: () => N, closed: true, n: 4, round: 12 }), brass);
}
/** A cue from a to b, tip up; `butt` is the length of its dark end. */
export function maple(add: Add, a: Point, b: Point, r = .024, butt = .9) {
  const maple = lin('#efcf9c'), dark = lin('#4c1a14'), ivory = lin('#f4ead6'), blue = lin('#3f8fc4');
  const L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), D = [0, 1, 2].map(j => (b[j] - a[j]) / L);
  add(roll([...Array(9)].map((_, i) => [
    ...[0, 1, 2].map(j => mix(a[j], b[j], i / 8)), mix(r * 1.3, r * .85, i / 8)
  ]), { out: () => [0, 0, 1], n: 2, round: 18, blunt: .5 }), {
    prop: true, gloss: .5, power: 40, deep: .7, paint: (s, col) => {
      const t = ((s.x - a[0]) * D[0] + (s.y - a[1]) * D[1] + (s.z - a[2]) * D[2]), e = L - t;
      const k = e < .028 ? blue : e < .09 ? ivory : t < butt ? dark : maple; for (let j = 0; j < 3; j++) col[j] = k[j];
      if (e >= .09 && abs(t - butt) < .012) {
        const g = brass.c;
        for (let j = 0; j < 3; j++) col[j] = g[j];
      }
    }
  });
}
/** A right hand closed round an upright cue at c: four fingers from the knuckles, the thumb across them, a wrist into a cuff. */
export function fist(add: Add, S: Skin, c: Point, sleeve: Dyed, k = 1) {
  const p = (x: number, y: number, z: number, r = 0) => [c[0] + x * k, c[1] + y * k, c[2] + z * k, ...(r ? [r * k] : [])];
  const fingers: [number, Field][] = [];
  for (let i = 0; i < 4; i++) {
    const y = .088 - i * .058, s = [.96, 1.03, 1, .87][i], o = [0, .006, .003, -.008][i];
    fingers.push([
      .007,
      limb([
        p(-.1 - o, y + .006, -.05, .034 * s), p(-.104 - o, y + .003, .018, .037 * s), p(-.062, y, .07 + o, .0335 * s), p(.012, y - .004, .083 + o, .0325 * s),
        p(.066, y - .006, .05, .0315 * s), p(.078, y - .006, -.01, .03 * s)
      ], 5)
    ]);
  }
  const palm = ell(p(-.07, -.005, -.06), [.062 * k, .125 * k, .06 * k]), heel = ell(p(.02, 0, -.075), [.09 * k, .11 * k, .045 * k]);
  const thumb = limb([p(.02, .05, -.1, .046), p(.084, .112, -.05, .042), p(.094, .12, .03, .037), p(.06, .098, .098, .036), p(-.004, .07, .124, .031)], 5);
  const wrist = limb([p(-.03, -.09, -.065, .066), p(-.05, -.26, -.1, .068)]);
  const tone = lin(S.skin), pink = lin(S.blush);
  const hand = {
    skin: 1, gloss: .07, power: 9, paint: (q: Sample, col: Point) => {
      const kn = Math.exp(-((((q.x - c[0]) / k + .1) / .045) ** 2)) * step(-.03, .02, q.z - c[2]), t = .1 + .32 * kn;
      for (let j = 0; j < 3; j++) col[j] = mix(tone[j], pink[j], t);
    }
  };
  add(nets(su(.012, palm, [.03, heel], ...fingers, [.03, wrist], [.009, thumb]), [
    c[0] - .19 * k, c[1] - .3 * k, c[2] - .2 * k, c[0] + .17 * k, c[1] + .2 * k, c[2] + .19 * k
  ], .0072), hand);
  const N = unit([-.25, .5, 1]);
  add(roll([
    p(-.024, .066, .148, .013), p(-.012, .071, .154, .0165), p(.004, .076, .152, .016), p(.014, .08, .146, .011)
  ].map(q => [...q.slice(0, 3), q[3], .006 * k]), { out: () => N, n: 4, round: 14, blunt: .6 }), {
    c: [0, 1, 2].map(j => mix(tone[j], 1, .3)), skin: 1, gloss: .35, power: 30
  });
  const cuff = (y: number, r: number, h: number) => roll([...Array(12)].map((_, i) => [
    ...p(-.05 + sin(i * PI / 6) * r, y, -.098 + cos(i * PI / 6) * r), h * k, .03 * k
  ]), {
    out: q => unit([q[0] - c[0] + .05 * k, 0, q[2] - c[2] + .098 * k]), closed: true, n: 4, round: 20, square: 2.6
  });
  add(cuff(-.215, .076, .05), {
    ...sleeve, paint: (q, col) => {
      const g = .86 + .16 * sin(q.v * 2 * PI * 26);
      for (let j = 0; j < 3; j++) col[j] = sleeve.c[j] * 1.12 * g;
    }
  });
  let arm = limb([p(-.05, -.24, -.1, .1), p(-.08, -.4, -.13, .125), p(-.12, -.8, -.22, .15)]);
  arm = press(arm, limb([p(-.2, -.33, -.05, .004), p(-.06, -.36, .02, .008), p(.08, -.33, -.05, .004)]), .05, .016);
  add(nets(arm, [c[0] - .34 * k, c[1] - .75 * k, c[2] - .42 * k, c[0] + .22 * k, c[1] - .1 * k, c[2] + .1 * k], .0125), sleeve);
}
function bend(it: Item, [m0, m1, m2, m3, m4, m5, m6, m7, m8]: Point, [b0, b1, b2, b3, b4, b5, b6, b7, b8]: Point, tall: number, lift: number) {
  const { p, n, head, hangs } = it, cy = .08, cz = -.1, P = it.P = new Float32Array(p.length), N = it.N = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], z = p[i + 2], u = n[i], v = n[i + 1], q = n[i + 2]; let y = p[i + 1], w = 0;
    if (head) {
      w = 1;
      if (!hangs) { let t = (y + .45 * (z > 0 ? z : 0) + .36) / .4; t = t < 0 ? 0 : t > 1 ? 1 : t; w = t * t * (3 - 2 * t); }
      if (y > 0) y *= tall;
    }
    let X = 0, Y = 0, Z = 0, U = 0, V = 0, Q = 0;
    if (w < 1) {
      X = x * b0 + y * b3 + z * b6;
      Y = x * b1 + y * b4 + z * b7 + lift;
      Z = x * b2 + y * b5 + z * b8;
      U = u * b0 + v * b3 + q * b6;
      V = u * b1 + v * b4 + q * b7;
      Q = u * b2 + v * b5 + q * b8;
    }
    if (w > 0) {
      const e = y - cy, g = z - cz;
      X += (x * m0 + e * m3 + g * m6 - X) * w;
      Y += (x * m1 + e * m4 + g * m7 + cy - Y) * w;
      Z += (x * m2 + e * m5 + g * m8 + cz - Z) * w;
      U += (u * m0 + v * m3 + q * m6 - U) * w;
      V += (u * m1 + v * m4 + q * m7 - V) * w;
      Q += (u * m2 + v * m5 + q * m8 - Q) * w;
    }
    P[i] = X; P[i + 1] = Y; P[i + 2] = Z; N[i] = U; N[i + 1] = V; N[i + 2] = Q;
  }
}
/** Bend the neck and turn the head: points above the collar go with the skull. */
export function pose<T extends Item[]>(items: T, { yaw = 0, pitch = 0, roll: tip = 0, body = 0, tall = 1, lift = 0 }: Pose, turn: (by: Point) => Point): T {
  const M = turn([pitch, yaw, tip]), B = turn([0, body, 0]);
  for (const it of items) bend(it, M, B, tall, lift);
  return items;
}

// ================================================================
// One whole person: a head, what is on it, what is worn, bent into a pose.

const eyelids = (h: Head, S: Made, items: Items, was?: Made): (shut: number) => Lids => shut => {
  S.shut = shut;
  if (was) was.shut = shut; // what is worn was made for the first of the two
  const eyes = [] as Item[];
  h.eyes((m, mat) => eyes.push({ ...m, mat: S.through ? S.through(mat) : mat, head: true } as Item));
  pose(eyes, S.pose ?? {}, turn);
  return Object.assign([...items.filter(i => !i.mat.eye), ...eyes], { maps: items.maps, fresh: eyes });
};
/** Everything of S. `items.own` is how many of the parts, from the first, are the head itself; `bent` false leaves the pose out. */
export function person(S: Made, H?: number, bent = true): Items {
  const h = (S.sculpt ?? head)(S, H), own = h.items.length;
  const add = (m: Mesh, mat: Material) => { if (!S.small || !mat.prop) h.items.push({ ...m, mat } as Item); };
  S.through = null; S.dress?.(add, h.add, S); S.after?.(h.items); if (bent) pose(h.items, S.pose ?? {}, turn);
  h.items.own = own; h.items.lids = eyelids(h, S, h.items); return h.items;
}
/** Another head of the same person (S, a little changed) in the clothes and hair of `items`; `change` may still shape its parts before they are bent. */
export function rehead(S: Made, items: Items, was: Made, bent = true, change?: (item: Item) => unknown): Items {
  S.through = was.through;
  const h = (S.sculpt ?? head)(S); S.after?.(h.items); if (change) h.items.forEach(change); if (bent) pose(h.items, S.pose ?? {}, turn);
  const all: Items = [...h.items, ...items.slice(items.own).filter(i => i.head || !i.mat.prop)];
  all.own = h.items.length; all.was = was; all.lids = eyelids(h, S, all, was); all.maps = items.maps; return all;
}
