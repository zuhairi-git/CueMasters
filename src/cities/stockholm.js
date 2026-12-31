// Stockholm: the red-brick City Hall in the last amber light, three gold crowns on its tower and balloons over the lake.
import { Kit, T, Mesh, street, boat, row } from './kit.js';
import { place } from './engine.js';
const BRICK = '#8a5240', COPPER = '#4f9480', GOLD = '#e3a93a', SAND = '#cdb48a';

function crown(m, x, y, z, r) { m.paint(GOLD, T.metal, { em: .8, flood: 1 }); m.lathe(x, z, [[r * .86, y], [r * .9, y + r * .5], [r * 1.2, y + r * 1.15]], 12); m.lathe(x, z, [[r * 1.02, y - .1], [r * 1.02, y + r * .3]], 12); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; m.cone(x + Math.cos(a) * r * 1.1, y + r * .95, z + Math.sin(a) * r * 1.1, r * .3, r * .8, 5); m.ball(x + Math.cos(a) * r * 1.14, y + r * 1.85, z + Math.sin(a) * r * 1.14, r * .17, 6); } }

function cityHall(k, x, y, z, s) {
  const m = k.m, fl = Y => .08 + .34 * Math.max(0, 1 - Math.abs(Y - y - 4) / (40 * s)) + .5 * Math.max(0, 1 - Math.abs(Y - y - 72 * s) / (16 * s));
  const brick = (f = 1) => m.paint(BRICK, T.stone, { flood: Y => fl(Y) * f }), copper = (f = .35) => m.paint(COPPER, T.metal, { flood: f });
  m.at(x, y, z, () => {
    // The tower leans in as it climbs, then opens into a copper lantern.
    brick(); m.prism([[-8, 8], [8, 8], [8, -8], [-8, -8]], 0, 64, .86); for (let q = 0; q < 4; q++) m.at(0, 0, 0, () => {
      brick(1.2); for (const X of [-7.4, -2.5, 2.5, 7.4]) m.bar([X, 0, 8.1], [X * .86, 64, 6.98], .42, .36); for (const [X, Y, H] of [[-5, 12, 3], [5, 12, 3], [0, 22, 3.4], [-5, 33, 2.6], [5, 33, 2.6], [0, 43, 3], [-4.6, 54, 4], [0, 54, 4], [4.6, 54, 4]]) m.window(X * (1 - .14 * Y / 64), Y, 8.12 - 1.12 * Y / 64, 1, H, { em: Y > 50 ? 1.1 : .75, nx: 0, ny: 3 });
      brick(1.3); m.box(0, 63, 6.9, 15.4, 1.8, 1.4); for (const X of [-6, 6]) m.box(X, 64.8, 6, 2.6, 9.4, 2.6); copper(.8); for (const X of [-3, -1, 1, 3]) m.cyl(X, 64.8, 6.2, .34, 7.4, 8); for (const X of [-2, 0, 2]) m.at(X, 72.2, 6.2, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, b = (i + 1) / 6 * Math.PI; m.bar([Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], .26); } }); m.box(0, 73.4, 6.2, 9.6, .9, 1);
    }, q * Math.PI / 2);
    m.p({ type: T.lamp, em: .75, col: [1, .56, .2], flood: 0, lit: 0 }); m.box(0, 65, 0, 7.6, 8, 7.6); brick(1.3); m.box(0, 74.2, 0, 15, 1.2, 15); copper(.6); m.lathe(0, 0, [[10.4, 75.4], [9.2, 76.6], [5.6, 79.4], [5.4, 80.4]], 4, { flat: true, turn: Math.PI / 4 });
    m.p({ type: T.lamp, em: 1.1, col: [1, .62, .26], flood: 0 }); m.cyl(0, 80, 0, 1.7, 6.6, 8); copper(.9); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; m.cyl(Math.cos(a) * 3.1, 80.2, Math.sin(a) * 3.1, .34, 6.4, 7); } m.lathe(0, 0, [[3.9, 86.4], [4.2, 87], [3.8, 88.4], [2.1, 90.4], [.9, 92], [.5, 95]], 16);
    m.paint(GOLD, T.metal, { em: .5, flood: 1 }); m.cyl(0, 94, 0, .3, 5.4, 6); for (let i = 0; i < 3; i++) { const a = i * 2.0944 + .5; m.bar([0, 97.4, 0], [Math.cos(a) * 2.4, 98.4, Math.sin(a) * 2.4], .2); crown(m, Math.cos(a) * 2.4, 98.6, Math.sin(a) * 2.4, 1.55); }
    // The long hall over the garden: an arcade you can walk through, tall windows, battlements, copper roof.
    const L = 84, cx = -8 - L / 2; brick(); m.box(cx, 8, -9, L, 18, 32); m.box(cx, 0, -13, L, 8, 24); m.p({ type: T.lamp, em: .42, col: [1, .54, .2], flood: 0 }); m.box(cx, .4, -.9, L - 4, 6.8, .1);
    brick(1.3); row(13, -8.6 - L + 2, -9.6, X => m.box(X, 0, 5.6, 1.7, 8.2, 2)); row(12, -8.6 - L + 5.4, -13, X => { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI, b = (i + 1) / 7 * Math.PI; m.quad([X + Math.cos(a) * 2.6, 5 + Math.sin(a) * 2.4, 6.4], [X + Math.cos(b) * 2.6, 5 + Math.sin(b) * 2.4, 6.4], [X + Math.cos(b) * 3.6, 8.3, 6.4], [X + Math.cos(a) * 3.6, 8.3, 6.4], [0, 0, 1, 1], null, [0, 0, 1]); } });
    row(12, -8.6 - L + 5.4, -13, X => { m.window(X, 12, 7.08, 2.2, 6.6, { em: .95, nx: 1, ny: 4 }); m.paint(SAND, T.stone, { flood: fl }); m.box(X, 11.3, 7.1, 3, .5, .6); }); m.paint(SAND, T.stone, { flood: fl }); m.box(cx, 8.2, 7.1, L, .5, .7); m.box(cx, 24.6, 7.1, L + .6, .5, .8); brick(1.2); row(34, -8 - L + 1, -9, X => m.box(X, 26, 6.4, 1.3, 1.5, 1.2)); copper(.25); m.roof(cx, 26, -9, L, 9, 31, 6, -.6);
    m.paint(COPPER, T.metal, { flood: .5 }); m.lathe(cx, -9, [[2.6, 34], [2.6, 38], [3.3, 38.6], [1.4, 42], [.2, 47]], 8, { flat: true }); m.paint(GOLD, T.metal, { em: .5, flood: 1 }); m.ball(cx, 47.4, -9, .7, 8);
    // The far corner turrets.
    for (const [X, Z, w, h] of [[-92, 2, 11, 36], [-92, -26, 8, 31]]) { brick(1.1); m.box(X, 0, Z, w, h, w); for (const Y of [12, 21, 29]) m.window(X, Y, Z + w / 2 + .06, 1.3, 3, { em: .8, nx: 0, ny: 2 }); brick(1.4); m.box(X, h, Z, w + 1.4, 1.3, w + 1.4); copper(.5); m.lathe(X, Z, [[w * .78, h + 1.3], [w * .5, h + 6], [w * .42, h + 7], [.2, h + 15]], 4, { flat: true, turn: Math.PI / 4 }); m.paint(GOLD, T.metal, { em: .6, flood: 1 }); m.ball(X, h + 15.4, Z, .8, 8); }
    brick(); m.box(18, 0, -22, 20, 21, 30); for (const X of [12, 18, 24]) for (const Y of [4, 12]) m.window(X, Y, -6.94, 1.7, 4.4, { em: .8 }); copper(.3); m.at(18, 0, -22, () => m.roof(0, 21, 0, 30, 8, 20, 5), Math.PI / 2);
    // Garden terrace and the steps into the lake.
    m.paint(SAND, T.paving); m.box(-38, -3, 17, 128, 3.2, 24); for (let i = 0; i < 5; i++) m.box(-38, -3 - i * .7, 29.6 + i * 1.2, 128, 3 - i * .1, 2); m.paint('#4c6b35', T.plain); for (const X of [-76, -48, -20]) m.box(X, .1, 17, 20, .35, 9);
    for (const X of [-34, 8]) { m.paint(SAND, T.stone, { flood: .8 }); m.cyl(X, 0, 26, .9, 13, 10, .75); m.paint(GOLD, T.metal, { em: .3, flood: 1 }); m.lathe(X, 26, [[.8, 13], [.5, 15.4], [.7, 16.6], [.2, 17.6]], 8); m.ball(X, 18, 26, .45, 8); }
  }, 0, s);
  for (let i = 0; i < 8; i++) k.light(x - 8 - i * 12 * s, z + 13 * s, 15, .9, [1, .52, .2]); k.light(x, z + 16, 26, 1, [1, .56, .22]); k.sprite(x, y + 69 * s, z + 8, 22, [.10, .05, .018], 2);
}
function balloon(a, b) { const m = new Mesh(); for (let i = 0; i < 16; i++) { m.paint(i % 2 ? a : b, T.plain, { em: .34 }); m.lathe(0, 0, [[1.5, 0], [6.5, 7.5], [9.2, 13], [9.6, 17], [8, 21.6], [4.4, 24.6], [.05, 25.6]], 2, { a0: i / 16 * 6.283, a1: (i + 1) / 16 * 6.283 }); } m.paint('#5a3b22', T.plain); m.box(0, -6, 0, 2.6, 2, 2.6); for (const q of [-1, 1]) for (const w of [-1, 1]) m.bar([q * 1.2, -4, w * 1.2], [q * 1.1, .4, w * 1.1], .06); return m; }

export function stockholm() {
  const k = new Kit(31), m = k.m; m.paint('#6b655c', T.paving); m.box(0, -6, -250, 1300, 9, 500); m.paint('#8a7f6e', T.stone, { flood: .1 }); m.box(0, -5, -.2, 1300, 7.8, 1.6);
  cityHall(k, 22, 3, -46, 1.02);
  // The old town on the right, ochre and rust, stepping up its hill.
  const walls = ['#d99a4e', '#c8683c', '#e0b264', '#b9553a', '#e6cf9a', '#cf8a4a', '#d8a98a'], roofs = ['#5a3a30', '#3f3f42', '#4b6a5c'];
  const make = (a, b) => (x, z, w, y) => k.house(x, y, z - k.r() * 3, w, k.range(14, 18), k.range(a, b), { wall: k.pick(walls), roof: k.pick(roofs), kind: k.pick(['hip', 'mansard', 'steep']), lit: k.range(.25, .5), flood: .12 });
  street(k, 78, 420, -24, 3, make(16, 23), { min: 10, max: 17 }); for (let i = 1; i < 6; i++) street(k, 74 + i * 4, 470, -24 - i * 30, 3 + i * 4, make(17, 26)); street(k, -440, -92, -30, 3, make(16, 24)); for (let i = 1; i < 5; i++) street(k, -470, -86, -30 - i * 32, 3 + i * 3, make(18, 26));
  for (let i = 0; i < 4; i++) street(k, -90, 80, -128 - i * 32, 4 + i * 4, make(17, 25));
  // Riddarholm church: an iron spire you can see the sky through.
  m.at(150, 6, -112, () => { m.paint('#a5583c', T.masonry, { seed: .3, lit: .3, em: 0, cw: 4, ch: 7, flood: .25 }); m.box(0, 0, 0, 14, 46, 14); m.box(-24, 0, 0, 36, 24, 18); m.paint('#3f4a4a', T.metal); m.roof(-24, 24, 0, 36, 12, 18, 0); m.paint('#23282a', T.metal, { flood: .4 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; m.bar([Math.cos(a) * 8, 46, Math.sin(a) * 8], [Math.cos(a) * .4, 96, Math.sin(a) * .4], .42, .2); } for (let j = 0; j < 9; j++) { const r = 8 * (1 - j / 9.6); m.at(0, 47 + j * 5.2, 0, () => m.ring(0, 0, 0, r, .24, 8), 0, 1, 0, Math.PI / 2); } m.paint(GOLD, T.metal, { em: .6, flood: 1 }); m.ball(0, 97, 0, 1, 8); });
  for (const [x, z, h] of [[262, -150, 58], [-210, -170, 66], [-330, -120, 52]]) { m.paint('#b0603f', T.masonry, { seed: k.r(), lit: .2, em: 0, flood: .15 }); m.box(x, 6, z, 11, h * .6, 11); m.paint(COPPER, T.metal, { flood: .3 }); m.lathe(x, z, [[8, 6 + h * .6], [5, 8 + h * .68], [3, 8 + h * .8], [.1, 8 + h * 1.15]], 8, { flat: true }); }
  for (let i = 0; i < 46; i++) { const x = -430 + i * 19; if (x > -92 && x < 60) continue; k.tree(x, 3, -8 - (i % 2) * 5, { h: k.range(8, 11), leaf: k.pick(['#6a7a34', '#8a7a2e', '#4f6a36']) }); if (i % 2) k.lamp(x + 6, 3, -3, { h: 5.6, halo: 2.8 }); }
  for (let i = 0; i < 7; i++) k.lamp(-98 + i * 21, 3.2, -12, { h: 5, halo: 2.8, arms: 3, r: 13 }); for (let i = 0; i < 22; i++) k.person(k.range(-92, 60), 3.2, k.range(-24, -13), { coat: k.pick(['#2a3346', '#6a2f2a', '#c9b48a', '#23262c']), s: 1.1 }); k.hall(118, 3, -9, { cloth: '#a86d36', s: .95 });
  const steamer = boat('#f3efe4', { L: 46, cabin: 2, hull: '#efeadd' }); steamer.paint('#d9a23c', T.stone, { flood: .5 }); steamer.cyl(-6, 8, 0, 1.5, 7, 12, 1.3); steamer.paint('#1d2126', T.plain); steamer.cyl(-6, 15, 0, 1.55, 1.2, 12);
  const yacht = new Mesh(); yacht.paint('#f4f0e6', T.stone); yacht.prism([[-6, -1.5], [2, -1.6], [7, 0], [2, 1.6], [-6, 1.5]].reverse(), -.4, 1.6, 1.06); yacht.paint('#6b4a30', T.plain); yacht.cyl(.6, 1.6, 0, .14, 17, 6, .07); yacht.paint('#f6e7cf', T.plain, { em: .12 }); for (const f of [-1, 1]) yacht.quad([.9, 3, 0], [6.6, 2.6, 0], [.9, 17, 0], [.9, 17, 0], [0, 0, 1, 1], null, [0, 0, f]); for (const f of [-1, 1]) yacht.quad([.3, 3, 0], [-5.4, 3, 0], [.3, 18, 0], [.3, 18, 0], [0, 0, 1, 1], null, [0, 0, f]);
  const B = [balloon('#d8472f', '#f3e4c4'), balloon('#2f6fa8', '#f0c84a'), balloon('#e08a2c', '#8c2f3a')], spots = [[-118, 96, -190, 1.2], [112, 126, -260, 1.3], [232, 92, -230, 1]];
  const bp = t => [((t * 4.2 + 150) % 620) - 310, 46]; const at = (t, i) => { const [x, y, z, s] = spots[i]; return [x + Math.sin(t * .05 + i) * 14 + t * .25 % 40, y + Math.sin(t * .16 + i * 2) * 4, z, s]; };
  return k.done({
    name: 'Stockholm', span: 950, arrive: 5.6, lampH: 13, uAO: .5, t0: 20, shadowR: 330,
    cam: { target: [-2, 50, -46], az: .24, el: -.115, dist: 262, fov: .60 }, tall: { target: [14, 62, -46], dist: 292, fov: .72, az: .16 }, wide: { target: [-6, 51, -46], dist: 262, fov: .53 }, intro: { az: .9, el: .3, dist: .8 },
    hero: [14, -48, 40, 150], lens: [360, 240, .5], skyBlur: .3,
    sky: { uKeyDir: [-.66, .27, .50], uKeyCol: [1.55, .66, .25], uKeyGlow: [.30, .11, .05], uKeySize: .01, uSkyH: 1.7, uZenith: [.018, .042, .135], uMid: [.150, .110, .205], uHorizon: [.62, .27, .155], uCityGlow: [.12, .045, .018], uAmbLow: [.045, .034, .046], uAmbHigh: [.075, .085, .165], uFlood: [.95, .52, .22], uStars: .35, uAurora: 0, uCloud: .52, uCloudScale: .62, uCloudLit: [.95, .36, .24], uCloudDark: [.11, .065, .14], uSnow: 0, uFogD: .0011, uFogH: .012, uFogTint: [.82, .76, .9] },
    water: { uWave: .07, uReflect: .5, uDeep: [.012, .022, .040], rect: [-2500, -2, 2500, 900] },
    post: { uBlur: 6.5, uFlareCol: [.05, .035, .03], uBloomAmt: .030, uExpo: 1.12, uSat: 1.12, uKnee: .95, uLift: [.004, .003, .010], uVig: .46, uContrast: .34 },
    parts: [{ mesh: steamer, at: t => { const [x, z] = bp(t); return place(x, Math.sin(t) * .1, z, 0); } }, { mesh: yacht, at: t => [[-128, 30, 1.1], [104, 34, 1], [168, 60, 1.2]].map(([x, z, s], i) => place(x + Math.sin(t * .05 + i) * 12, Math.sin(t * 1.1 + i) * .12, z, .3 * i, Math.sin(t * .8 + i) * .04, s)) }, ...B.map((mesh, i) => ({ mesh, at: t => { const [x, y, z, s] = at(t, i); return place(x, y, z, t * .03, Math.sin(t * .4 + i) * .02, s); } }))],
    frame: t => { const s = [], [x, z] = bp(t); s.push(x + 18, 5, z, 3, 2, 1.4, .8, 0); for (let i = 0; i < 6; i++) { const q = (t * .5 + i / 6) % 1; s.push(x - 7 - q * 26, 17 + q * 13, z, 3 + q * 9, .05 * (1 - q), .045 * (1 - q), .05 * (1 - q), 2); } for (let i = 0; i < 3; i++) { const [a, b, c, e] = at(t, i), f = Math.max(0, Math.sin(t * .9 + i * 2.2)) ** 3; s.push(a, b - 1, c, 4 * e, 2.4 * f, 1.1 * f, .3 * f, 0, a, b + 11 * e, c, 17 * e, .26 * f, .12 * f, .03 * f, 2); } return { sprites: s, boats: new Float32Array([x, z, 0, 6.5, 0, 0, 0, 0, 0, 0, 0, 0]) }; },
    fireworks: { x: -10, y: 100, z: -150, w: 280, h: 56, colors: [[1, .72, .2], [.3, .55, 1], [1, .9, .6], [1, .4, .25]] },
  });
}
