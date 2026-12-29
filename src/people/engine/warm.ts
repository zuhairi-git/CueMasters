// A handful of clay, shaped, lit and drawn once before the first person, and thrown away. An engine's JIT compiles a loop for what it has seen
// go through it, and starts over when something else comes along; the big loops here started over up to seven times during the first picture.
// So they are shown some of everything first, while it costs next to nothing. No picture depends on it.
import type { Item, Items, Material, Mesh, Point, RollShape } from '../types';
import { sin, cos, PI, unit, detail, ell, ball, limb, su, cut, sym, press, turn, front, slope, settle, nets, sheet, roll, orb, relax } from './clay';
import { cloth, hairOf, brass, pose } from './figure';
import { studio } from './look';
import { roomLight, lampMaps, draw } from './render';

let done = false;
export function warmUp() {
  if (done) return;
  done = true; const was = { ...detail }; Object.assign(detail, { q: .5, net: .5, roll: .5, rows: .5, comb: .5, view: { x0: -.5, x1: .5, y0: -.6, y1: 1.1 } });
  try {
    const items: Items = [];
    const add = (m: Mesh, mat: Material, head = false) => items.push({ ...m, mat, head } as Item);
    const throat = limb([[0, .2, -.09, .12], [0, -.1, -.1, .12], [0, -.4, -.13, .14]]);
    let f = su(.1, ell([0, .6, -.06], [.3, .36, .37]), [.14, ell([0, .3, .04], [.27, .3, .27], [0, .4, .1])], [
      .15, sym(limb([[.24, .3, -.13, .09], [.2, .2, .05, .08], [.06, .08, .16, .07]], 3))
    ], [.06, limb([[0, .55, .25, .022], [0, .32, .37, .04]], 4)], [.035, sym(ball([.12, .45, .23], .1))]);
    f = cut(f, sym(ell([.12, .46, .37], [.08, .05, .06])), .1);
    f = press(f, sym(limb([[.05, .3, .3, .004], [.15, .2, .25, .004]], 3)), .03, .01);
    f = press(f, limb([[-.1, .7, .3, .004], [.1, .7, .3, .004]], 3), .02, .004); f = press(f, ball([.1, .2, .3], .01), .04, .006);
    const bare = f;
    f = (x, y, z) => {
      const d = bare(x, y, z);
      return z < 0 ? d : d + .0005 * sin(40 * x);
    };
    const z = front(f), p = settle(f, [.1, .4, .3]); slope(f, p[0], p[1], p[2], .02); z(0, .2);
    add(relax(nets(su(.05, f, [.07, throat]), [-.4, -.45, -.46, .4, 1.04, .5], .045), 2, (x, y, q) => q < 0 ? 0 : .8), {
      skin: 1, rim: .55, gloss: .07, power: 9, throat: true, hole: (x, y, q) => q > .1 && x > .1 && x < .13 && y > .4 && y < .5, paint: (s, col) => {
        col[0] = .8;
        col[1] = .5;
        col[2] = .4 + .1 * s.y;
        s.gloss = .1;
        s.power = 14.5;
      }
    }, true);
    add(
      nets(
        press(
          su(.03, ell([.3, .43, -.03], [.06, .09, .03], [0, .8, .1]), ell([.32, .36, -.03], [.03, .04, .03])), ell([.33, .44, 0], [.03, .05, .03]), 1, .018
        ),
        [.2, .3, -.15, .42, .56, .08], .03
      ),
      {
        skin: 1, gloss: .07, power: 9, paint: (s, col) => {
          col[0] = .7;
          col[1] = col[2] = .4;
        }
      }, true
    );
    const body = su(.16, limb([
      [-.5, -.47, -.1, .14], [0, -.38, -.1, .16], [.5, -.47, -.1, .14]
    ]), ell([0, -.8, -.02], [.43, .46, .29]), [.12, sym(limb([[.51, -.52, -.09, .15], [.59, -1.2, -.03, .12]]))]);
    const coat = press((x, y, q) => body(x, y, q) - .02, sym(limb([[.4, -.55, .1, .004], [.4, -1, .1, .012]], 4)), .07, .022);
    add(nets(coat, [-.8, -.9, -.5, .8, -.1, .4], .06), { ...cloth('#7a3040', { seam: .37, grain: .05 }), hole: (x, y) => y > -.2 && x > 0 });
    const out = (q: Point) => unit([q[0], q[1] - .5, q[2] + .1]);
    const lock = (o?: RollShape) => {
      const m = roll([0, 1, 2, 3].map(i => [-.25 + i * .15, .95 - i * i * .02, .2 - i * .03, .05, .034]), {
        out, n: 4, round: 20, ribs: 6, deep: .1, square: 2.3, blunt: .9, blunt0: .4, ...o
      });
      m.tone = 1.05;
      m.vary = 1.7;
      return m;
    };
    add(lock(), hairOf('#8a4020'), true); add(lock({ twist: 2.5, ribs: 5 }), hairOf('#8a4020', { grey: '#c0b8b0' }), true);
    add(roll([...Array(8)].map((_, i) => [sin(i * PI / 4) * .18, -.15, -.1 + cos(i * PI / 4) * .18, .03, .02]), {
      out: q => unit([q[0], 0, q[2] + .1]), closed: true, n: 2, round: 12
    }), { ...brass, lift: 1e-5 });
    for (const s of [-1, 1]) add(orb([s * .12, .45, .235], [.088, .088, .088], 12, 8), {
      gloss: 0, rim: 0, deep: .3, noShadow: true, bare: .85, eye: true, paint: (q, col) => {
        col[0] = col[1] = col[2] = .5;
        q.lit = .9;
        q.glow = q.x * s > .12 ? .5 : 0;
        q.gloss = 0;
      }
    }, true);
    add(sheet(8, 4, (u, v) => [(u - .5) * .3, .1 + v * .1, .42]), { c: [.3, .02, .02], bare: .5, twoSided: true, noShadow: true }, true);
    add(sheet(8, 4, (u, v) => [(u - .5) * .4, -.6 + v * .3, .35 - .1 * v], false, true), {
      c: [.8, .8, .7], gloss: .2, power: 30, twoSided: true, paint: (s, col) => {
        col[0] = col[1] = s.u;
        col[2] = s.v;
        s.nx += .1;
      }
    });
    pose(items, { yaw: .1, pitch: .02, roll: .04, body: .05, tall: 1.02 }, turn);
    const level = { dirs: 6, size: 48, cell: .12, grain: .04, rounds: 1, shadow: 64, lamps: 2, rim: 64, soft: 1 };
    const back = (x: number, y: number, o: Point) => {
      o[0] = x;
      o[1] = y;
      o[2] = .2;
    };
    roomLight(items, studio, level); lampMaps(items, studio, level); roomLight(items.filter(i => i.mat.eye), studio, { ...level, open: true });
    const small = { ...level, width: 24, height: 28, scale: 15, cx: .02, cy: .2 };
    const large = { ...level, width: 480, height: 480, scale: 270, cx: 0, cy: .3 };
    draw(items, studio, { ...small, back, only: i => !i.head || i.mat.throat, trim: (x, y) => y > .06 });
    draw(items, studio, { ...small, only: i => i.head, trim: (x, y) => y < -.03 });
    draw(items, studio, { ...large, back, region: [250, 180, 24, 24] }); draw(items, studio, { ...large, region: [200, 60, 24, 24], trim: (x, y) => y < -.03 });
  } catch { /* a picture can do without this */ } finally { Object.assign(detail, was); }
}
