// The robot of the club: a head of its own in place of a person's, and a barrel for a body.
import type { Add, Dyed, Head, Item, Items, Made, Material, Mesh, Person, Point } from './types';
import { abs, sin, cos, PI, max, sqrt, hypot, exp, mix, step, unit, cross, limb, su, front, slopeAt, settle, smooth, nets, sheet, roll, orb, lin } from './engine/clay';
import { brass } from './engine/figure';
import { wall } from './kit/finish';

const enamel = (c: string, o: Material = {}): Dyed => ({ c: lin(c), gloss: .5, power: 46, deep: .45, rim: 1.2, ...o });
const steel = { ...brass, c: lin('#8a5a22'), gloss: .8 };
/** Takes the place of head(): a shell of cream enamel with brass on it, a dark visor and two lamps for eyes. `dress` gives it a body. */
function robotHead(S: Made): Head {
  const items: Items = [], add = (mesh: Mesh, mat: Material) => (items.push({ ...mesh, mat, head: true } as Item), items[items.length - 1]), e = S.eye;
  // a soft box, a little narrower at the crown and the chin
  const box = (x: number, y: number, z: number) => {
    const t = 1 - .1 * step(.62, 1, y) - .07 * step(.3, 0, y);
    x /= t;
    const n = 3.2, q = (abs(x / .345) ** n + abs((y - .47) / .43) ** n + abs((z + .02) / .335) ** n) ** (1 / n);
    return (q - 1) * .33 * t;
  };
  const zf = front(box); S.zf = zf; S.faceField = box;
  const on = (x: number, y: number, h = 0) => {
    const p = [x, y, zf(x, y)], n = slopeAt(box, p, .02);
    return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h];
  };
  const out = (p: Point) => slopeAt(box, p, .03), cream = enamel('#f1e4c8'), rose = lin('#d9694e');
  const line = (d: number, w: number) => exp(-((d / w) ** 2));
  const seams = (x: number, y: number, z: number) => max(z > 0 ? line(y - .275 - .25 * x * x, .0055) : 0, z > 0 && y > .7 ? line(x, .0055) : 0);
  add(nets(box, [-.42, -.02, -.42, .42, .96, .4], .0125), {
    ...cream, paint: (s, col) => {
      for (let j = 0; j < 3; j++) col[j] = cream.c[j] * (1 - .55 * seams(s.x, s.y, s.z));
      if (s.z > 0) {
        const k = .5 * exp(-(((abs(s.x) - .225) / .07) ** 2) - ((s.y - .335) / .05) ** 2);
        for (let j = 0; j < 3; j++) col[j] = mix(col[j], rose[j], k);
      }
    }
  });
  const rivet = (x: number, y: number, r = .017) => add(orb(on(x, y, .002), [r, r, r * .8], 14, 9), brass);
  for (const q of [-1, 1]) for (const [x, y] of [[.045, .72], [.045, .8], [.265, .245], [.215, .2]]) rivet(q * x, y);
  // the visor
  const vy = .515, vx = .272, vh = .128;
  const edge = (a: number, k = 1) => {
    const c = cos(a), s = sin(a), n = .72;
    return [Math.sign(c) * abs(c) ** n * vx * k, vy + Math.sign(s) * abs(s) ** n * vh * k * (1 - .1 * abs(c))];
  };
  const glow = lin('#3dffa0'), pupil = lin('#04261a');
  const lamp = (x: number, y: number) => { let k = 0; for (const q of [-1, 1]) k += exp(-(((x - q * e.x) ** 2 + (y - e.y) ** 2) / .0085)); return k; };
  const awake = () => 1 - .86 * (S.shut ?? 0);
  add(sheet(56, 14, (u, v) => {
    const [x, y] = edge(-u * 2 * PI, v);
    return on(x, y, .012 + .02 * (1 - v ** 4));
  }, true), {
    winks: [-.24, .39, .24, .6], gloss: .3, power: 90, deep: .3, rim: .8, twoSided: true, paint: (s, col) => {
      const k = lamp(s.x, s.y) * awake() * step(.215, .14, abs(s.x)) * step(.575, .545, s.y) * step(.41, .44, s.y);
      col[0] = .006;
      col[1] = .017 + .02 * k;
      col[2] = .014 + .012 * k;
      s.tint = glow;
      s.glow = .2 * k;
    }
  });
  add(roll([...Array(28)].map((_, i) => {
    const [x, y] = edge(-i * PI / 14, 1.02);
    return [...on(x, y, .016), .027, .026];
  }), { out, closed: true, n: 3, round: 14 }), brass);
  /** The lamps: open they are round, shut they are two dim smiling lines. */
  const eyes = (add: Add) => {
    const shut = S.shut ?? 0;
    for (const q of [-1, 1]) {
      const cx = q * e.x, r = e.size!, [gx, gy] = e.look!;
      if (shut > .5) {
        add(roll([-1, -.6, 0, .6, 1].map(t => [
          ...on(cx + t * r * .82, e.y - .006 - .026 * (1 - t * t), .046), .0105, .0075
        ]), { n: 4, round: 12, blunt: .8 }), {
          eye: true, noShadow: true, bare: .6, gloss: 0, rim: 0, paint: (s, col) => {
            col[0] = .01;
            col[1] = .1;
            col[2] = .06;
            s.tint = glow;
            s.glow = .2;
          }
        });
        continue;
      }
      add(sheet(40, 14, (u, v) => {
        const a = -u * 2 * PI, x = cx + cos(a) * r * v, y = e.y + .006 + sin(a) * r * v * .98;
        return on(x, y, .038 + .022 * sqrt(max(0, 1 - v * v)));
      }, true), {
        eye: true, noShadow: true, bare: .5, gloss: 0, rim: 0, twoSided: true, paint: (s, col) => {
          const dx = (s.x - cx) / r, dy = (s.y - e.y - .006) / r, d = hypot(dx, dy), px = hypot(dx - gx, dy - gy);
          const hole = step(.46, .38, px), ring = step(.98, .8, d);
          const w = step(1.1, .75, hypot((dx + .3) / .2, (dy - .36) / .24)) + .5 * step(1, .4, hypot((dx - .36) / .12, (dy + .34) / .12));
          const cheek = step(-.62, -.5, dy + .28 * dx * dx);
          for (let j = 0; j < 3; j++) col[j] = mix(.02, pupil[j], hole);
          s.tint = [mix(.05, .5, ring * step(.95, .4, d)) + w, 1 + w * .5, mix(.36, .56, ring * step(.95, .4, d)) + w * .6];
          s.glow = mix(.12, .95, ring) * (1 - .94 * hole) * mix(.12, 1, cheek) + w * .75;
        }
      });
    }
  };
  eyes(add);
  // brows of brass on the rim, one of them raised
  for (const q of [-1, 1])
    add(roll([
      [.06, .668, .012], [.12, .69, .02], [.18, .686, .019], [.235, .655, .009]
    ].map(([x, y, w]) => [...on(q * x, y + (q > 0 ? .028 - .05 * (x - .1) : 0), .012), w, .015]), { out, n: 5, round: 14, square: 2.4, blunt: .8 }), brass);
  // a button of a nose, and a smile that is a loudspeaker
  add(orb(on(0, .342, .016), [.033, .03, .03], 26, 16), brass);
  const my = .185, mw = .15, up = (x: number) => .036 * (x / mw) ** 2, low = (x: number) => .036 * (x / mw) ** 2 - .078 * (1 - (x / mw) ** 2) ** .8;
  const rim = (u: number) => { const t = u % 1 * 2, x = t < 1 ? mix(-mw, mw, t) : mix(mw, -mw, t - 1); return [x, my + (t < 1 ? up(x) : low(x))]; };
  add(sheet(30, 8, (u, v) => {
    const x = mix(-mw, mw, u);
    return on(x, my + mix(low(x), up(x), v), .004);
  }), { c: lin('#2a1408'), gloss: .1, twoSided: true, deep: .4 });
  for (let i = -3; i <= 3; i++) {
    const x = i * .037;
    add(roll([0, .5, 1].map(t => [...on(x, my + mix(low(x), up(x), t), .008), .0072, .007]), { out, n: 3, round: 10 }), { ...cream, c: lin('#fff3d8') });
  }
  add(roll([...Array(26)].map((_, i) => {
    const [x, y] = rim(i / 26);
    return [...on(x, y, .008), .0135, .014];
  }), { out, closed: true, n: 3, round: 12 }), brass);
  // round ears, a crown and a little light on it
  const turned = (q: number, rows: Point[], mat: Material) => add(sheet(36, rows.length - 1, (u, v, i, j) => {
    const a = -q * u * 2 * PI, [x, r] = rows[j];
    return [q * x, .485 + sin(a) * r, -.02 + cos(a) * r];
  }, true), { twoSided: true, ...mat });
  for (const q of [-1, 1]) {
    turned(q, smooth([[.31, .135], [.35, .136], [.372, .12], [.378, .1], [.372, .085]], 4), brass);
    turned(q, smooth([[.36, .09], [.395, .088], [.412, .07], [.42, .035], [.422, 0]], 4), cream);
    add(orb([q * .425, .485, -.02], [.02, .03, .03], 16, 10), brass);
  }
  const top = settle(box, [0, .92, -.02]), ty = top[1];
  const disc = (rows: Point[], mat: Material) => add(sheet(32, rows.length - 1, (u, v, i, j) => {
    const a = u * 2 * PI, [r, y] = rows[j];
    return [sin(a) * r, ty + y, -.02 + cos(a) * r];
  }, true), { twoSided: true, ...mat });
  disc(smooth([[.135, -.03], [.13, .012], [.1, .036], [.045, .05], [.026, .07], [.022, .1], [.022, .13]], 4), brass); const bulb = lin('#ffc04a');
  add(orb([0, ty + .165, -.02], [.05, .05, .05], 28, 18), {
    gloss: .5, power: 40, deep: .1, rim: .8, noShadow: true, paint: (s, col) => {
      const d = hypot(s.x, s.y - ty - .165, s.z + .02 - .05) / .08;
      for (let j = 0; j < 3; j++) col[j] = bulb[j] * .8;
      s.tint = [1, .78, .36];
      s.glow = .5 * step(1.2, .1, d);
    }
  });
  // a neck of rings
  add(orb([0, -.2, -.06], [.19, .09, .19], 24, 12), { ...steel, throat: true, c: lin('#3a2210') });
  for (let i = 0; i < 6; i++) {
    const y = .06 - i * .052, r = .135 + .012 * (i & 1);
    add(roll([...Array(14)].map((_, j) => [sin(j * PI / 7) * r, y, -.06 + cos(j * PI / 7) * r, .03, .028]), {
      out: p => unit([p[0], 0, p[2] + .06]), closed: true, n: 3, round: 12
    }), { ...(i & 1 ? brass : steel), throat: true });
  }
  return { items, add, zf, face: box, eyes };
}
/** Its body: a barrel of enamel with brass shoulders, a collar, a lamp that glows and a bow tie. */
function robotBody(add: Add, H: Add, S: Made) {
  const barrel = su(.1, (x, y, z) => {
    const n = 2.7, q = (abs(x / .47) ** n + abs((y + .72) / .47) ** n + abs((z + .06) / .33) ** n) ** (1 / n);
    return (q - 1) * .33;
  });
  const z = front(barrel), out = (p: Point) => slopeAt(barrel, p, .03);
  const on = (x: number, y: number, h = 0) => { const p = [x, y, z(x, y)], n = out(p); return p.map((v, j) => v + n[j] * h); };
  const cream = enamel('#f1e4c8'), wine = enamel('#8c2340', { gloss: .2, power: 20 });
  add(nets(barrel, [-.55, -1.0, -.45, .55, -.2, .34], .0145), {
    ...cream, paint: (s, col) => {
      const d = abs(abs(s.x) - .3 + .12 * (s.y + .5)), k = s.z > 0 ? .5 * exp(-((d / .006) ** 2)) : 0, l = mix(.72, 1, step(-.85, -.4, s.y));
      for (let j = 0; j < 3; j++) col[j] = cream.c[j] * (1 - k) * l;
    }
  });
  for (const q of [-1, 1]) {
    add(orb([q * .545, -.56, -.06], [.145, .15, .15], 34, 22), brass);
    add(orb([q * .545, -.555, .09], [.03, .03, .018], 16, 10), steel);
    add(nets(limb([[q * .6, -.72, -.05, .115], [q * .63, -1.0, 0, .11]]), [q * .62 - .16, -1.02, -.22, q * .62 + .16, -.56, .14], .018), cream);
    add(roll([...Array(14)].map((_, j) => [q * .592 + sin(j * PI / 7) * .118, -.7 - q * sin(j * PI / 7) * .02, -.05 + cos(j * PI / 7) * .118, .024, .018]), {
      out: p => unit([p[0] - q * .592, 0, p[2] + .05]), closed: true, n: 3, round: 12
    }), steel);
    for (const y of [-.4, -.5, -.6]) add(orb(on(q * (.345 - .12 * (y + .5)), y, .002), [.017, .017, .013], 14, 9), brass);
  }
  add(roll([...Array(18)].map((_, i) => {
    const a = i * PI / 9;
    return [sin(a) * .2, -.235 - .035 * cos(a), -.06 + cos(a) * .2, .032, .036];
  }), { out: p => unit([p[0], .5, p[2] + .06]), closed: true, n: 3, round: 14 }), brass);
  const lamp = on(0, -.52, .0), N = out(lamp), X = unit(cross([0, 1, 0], N)), Y = cross(N, X);
  const at = (a: number, r: number, h: number) => [0, 1, 2].map(j => lamp[j] + (X[j] * cos(a) + Y[j] * sin(a)) * r + N[j] * h);
  add(sheet(34, 10, (u, v) => at(u * 2 * PI, .07 * v, .012 + .03 * sqrt(1 - v * v)), true), {
    gloss: .5, power: 50, deep: .2, twoSided: true, paint: (s, col) => {
      const q = s.v;
      col[0] = .03;
      col[1] = .22;
      col[2] = .12;
      s.tint = [.5 * (1 - q), 1, .6];
      s.glow = .62 * (1 - .75 * q * q);
    }
  });
  add(roll([...Array(16)].map((_, i) => [...at(-i * PI / 8, .078, .012), .017, .02]), { out: () => N, closed: true, n: 3, round: 12 }), brass);
  // the bow tie
  const by = -.292, bz = .175, dark = { ...wine, c: wine.c.map(v => v * .55) };
  for (const q of [-1, 1]) {
    const w = (x: number) => bz + .03 - x * .22 + .018 * sin(x * 20);
    add(roll([
      [.012, .036], [.055, .05], [.11, .078], [.16, .09], [.178, .08]
    ].map(([x, h]) => [q * x, by + .06 * x, w(x), h, .022]), { out: () => [q * .3, 0, 1], n: 5, round: 24, square: 4, blunt: .4 }), wine);
    for (const [a, b] of [[.018, .038], [-.014, -.032]])
      add(roll([[.034, a * .6, .005], [.08, a, .008], [.13, b, .003]].map(([x, y, r]) => [q * x, by + y, w(x) + .02, r, .006]), { n: 4, round: 10 }), dark);
  }
  add(roll([[.042, .027], [0, .032], [-.042, .028]].map(([y, w]) => [0, by + y, bz + .045, w, .026]), { n: 5, round: 20, square: 3 }), wine);
}
/** The robot (robotAvatar) has no skin to choose, and leaves out what only a human head asks for. */
export const robot = {
  sculpt: robotHead, dress: robotBody, tall: 1, eye: { x: .113, y: .5, size: .074, r: .05, lash: .01, look: [.06, .02] }, mouth: { lo: [] },
  body: { w: .55, y: -.4 }, back: wall('#123c30', '#2f7a60'), pose: { yaw: -.06, roll: .055, pitch: 0, body: .12, tall: 1, lift: .07 },
  view: { cx: 0, cy: .36, side: 1.8 }, crop: { cx: 0, cy: .54, side: 1.32 }
} as unknown as Person;
