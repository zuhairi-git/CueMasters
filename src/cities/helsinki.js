// Helsinki: the white cathedral above a frozen harbour, snow on every roof and the northern lights over it.
import { Kit, T, Mesh, hex, street, boat } from './kit.js';
import { place } from './engine.js';

function cathedral(k, x, y, z, s) {
  const m = k.m, W = '#f6f3ea', G = '#3f7a68', gold = '#d9a441', fl = Y => .30 + .62 * Math.max(0, 1 - Math.abs(Y - y - 6) / (50 * s));
  const stone = (f = 1) => m.paint(W, T.stone, { flood: Y => fl(Y) * f });
  const column = (X, Y, Z, h, r) => { m.lathe(X, Z, [[r * 1.35, Y], [r * 1.35, Y + .5], [r, Y + .7], [r * .86, Y + h - 1], [r * 1.3, Y + h - .45], [r * 1.3, Y + h]], 10); };
  m.at(x, y, z, () => {
    // The great steps.
    m.paint('#b9bcc0', T.plain); for (let i = 0; i < 16; i++) m.box(0, -14 + i * .875, 57.6 - i * 1.55, 100 - i * .6, .9, 6); m.box(0, -14, 6, 92, 14, 54);
    m.paint('#c9c2b0', T.stone, { flood: Y => fl(Y) * .8 }); m.box(0, 0, 0, 34, 20, 34); m.box(0, 0, 0, 50, 20, 19); m.box(0, 0, 0, 19, 20, 50); m.box(0, 20, 0, 35.5, 1.1, 35.5);
    // Tall arched windows round the walls.
    for (const X of [-21.5, -13.2, 13.2, 21.5]) for (const [Y, H] of [[3, 4.2], [11, 4.6]]) { const Z = Math.abs(X) > 18 ? 9.6 : 17.08; stone(1.15); m.box(X, Y - .7, Z, 3, .5, .5); m.box(X, Y + H + 1.6, Z, 3.2, .5, .6); for (const q of [-1.35, 1.35]) m.box(X + q, Y - .2, Z, .36, H + 1.8, .4); m.window(X, Y, Z + .05, 1.9, H); }
    for (const q of [0, 1, 2, 3]) m.at(0, 0, 0, () => { stone(1.15); for (const X of [-16.4, -9.8, 9.8, 16.4]) m.box(X, 0, X > -12 && X < 12 ? 25.2 : 17.2, 1, 19.6, .5); m.box(0, 9.6, 17.2, 34.6, .5, .5); }, q * Math.PI / 2);
    // Four porticoes, six columns each.
    for (let q = 0; q < 4; q++) m.at(0, 0, 0, () => {
      stone(1.1); m.box(0, 0, 27, 27, 1.4, 8); for (let i = 0; i < 6; i++) column(-10.6 + i * 4.24, 1.4, 29.2, 14.6, 1.02); m.box(0, 16, 26.6, 27, 2.4, 8.6);
      m.tri([-14, 18.4, 31], [14, 18.4, 31], [0, 24.6, 31], [0, 18, 20]); m.paint('#8fa39c', T.plain); m.quad([-14.6, 18.2, 31.5], [0, 25, 31.5], [0, 25, 12], [-14.6, 18.2, 12], [0, 0, 1, 1], [0, 0, 20]); m.quad([14.6, 18.2, 31.5], [0, 25, 31.5], [0, 25, 12], [14.6, 18.2, 12], [0, 0, 1, 1], [0, 0, 20]);
      for (const X of [-8.5, 0, 8.5]) m.window(X, 1.5, 25.12, 2.6, X ? 5.6 : 7.4, { em: .95, nx: 2, ny: 4 });
      stone(1.2); for (const X of [-13.4, 0, 13.4]) { m.box(X, X ? 18.6 : 24.8, 30, 1, .9, 1); m.lathe(X, 30, [[.55, X ? 19.5 : 25.7], [.7, X ? 20.8 : 27], [.3, X ? 22 : 28.2], [.34, X ? 22.6 : 28.8], [.01, X ? 23.1 : 29.3]], 7); }
    }, q * Math.PI / 2);
    // Corner towers.
    for (const a of [-1, 1]) for (const b of [-1, 1]) { stone(); m.box(a * 15.2, 20, b * 15.2, 8.2, 9.5, 8.2); m.box(a * 15.2, 29.4, b * 15.2, 9, .7, 9); m.window(a * 15.2, 22, b * 15.2 + 4.16, 1.8, 4.2); m.at(a * 15.2, 0, b * 15.2, () => m.window(0, 22, 4.16, 1.8, 4.2), a * Math.PI / 2);
      m.paint(G, T.metal, { flood: .32 }); m.dome(a * 15.2, 30.1, b * 15.2, 4.1, 5.8, 18, .9); m.paint(gold, T.metal, { em: .5, flood: .9 }); m.ball(a * 15.2, 36.4, b * 15.2, .55, 8); m.box(a * 15.2, 36.8, b * 15.2, .18, 2.4, .18); m.box(a * 15.2, 38.1, b * 15.2, 1.2, .18, .18); }
    // Drum and dome.
    stone(1.3); m.cyl(0, 20.5, 0, 12.4, 2.6, 32); m.lathe(0, 0, [[9.4, 23], [9.4, 37]], 32); for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 6.283; m.at(Math.cos(a) * 10.7, 0, Math.sin(a) * 10.7, () => column(0, 23, 0, 12.6, .62)); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; m.at(Math.cos(a) * 9.48, 25, Math.sin(a) * 9.48, () => m.window(0, 0, 0, 1.8, 6.6, { em: 1.15, ny: 4 }), Math.PI / 2 - a); }
    stone(1.2); m.lathe(0, 0, [[11.6, 35.6], [12, 36.4], [12, 37.2], [10.8, 37.8], [10.8, 39.2]], 32);
    m.paint(G, T.metal, { flood: .42 }); m.lathe(0, 0, Array.from({ length: 14 }, (_, i) => { const a = i / 13 * Math.PI / 2; return [Math.max(1.2, Math.pow(Math.cos(a), .86) * 10.6), 39.2 + Math.sin(a) * 14.6]; }), 32);
    m.paint(gold, T.metal, { em: .35, flood: .8 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; let p; for (let j = 0; j <= 9; j++) { const e = j / 9 * 1.42, r = Math.max(1.2, Math.pow(Math.cos(e), .86) * 10.6) + .12, q = [Math.cos(a) * r, 39.2 + Math.sin(e) * 14.6, Math.sin(a) * r]; if (p) m.bar(p, q, .11); p = q; } }
    stone(1.2); m.cyl(0, 53, 0, 2, 3.6, 12); m.p({ type: T.lamp, em: 3, col: [1, .76, .42] }); m.cyl(0, 53.8, 0, 2.05, 1.8, 12); m.paint(gold, T.metal, { em: .9, flood: 1 }); m.dome(0, 56.6, 0, 2.1, 2.6, 12); m.ball(0, 59.8, 0, .85, 10); m.box(0, 60.2, 0, .34, 5, .34); m.box(0, 63, 0, 2.6, .34, .34);
    // Side pavilions on the terrace.
    for (const a of [-1, 1]) { stone(.9); m.box(a * 39, 0, 14, 11, 8.5, 11); m.window(a * 39, 1.4, 19.58, 2, 4.2); m.box(a * 39, 7.6, 14, 12, .8, 12); m.paint(G, T.metal, { flood: .5 }); m.lathe(a * 39, 14, [[8.4, 8.5], [.1, 12.6]], 4, { flat: true, turn: Math.PI / 4 }); }
  }, 0, s);
  for (const a of [-1, 0, 1]) k.light(x + a * 34, z + 48 * s, 34, .75, [1, .66, .34]); k.sprite(x, y + 26 * s, z + 20, 62, [.030, .022, .012], 2);
}

function uspenski(k, x, y, z, s) {
  const m = k.m, R = '#a5533a', G = '#4a7f6d', gold = '#e0a63a';
  const onion = (X, Y, Z, r) => { m.paint(R, T.stone, { flood: .55 }); m.cyl(X, Y, Z, r * .72, r * 2.1, 10); m.p({ type: T.lamp, em: 1.4, col: [1, .66, .3] }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; m.at(X + Math.cos(a) * r * .72, Y + r * .5, Z + Math.sin(a) * r * .72, () => m.box(0, 0, 0, r * .22, r * 1.1, .1), Math.PI / 2 - a); }
    m.paint(gold, T.metal, { em: .22, flood: .6 }); m.lathe(X, Z, [[r * .8, Y + r * 2.1], [r * 1.02, Y + r * 2.6], [r * .92, Y + r * 3.15], [r * .45, Y + r * 3.75], [r * .12, Y + r * 4.25], [.02, Y + r * 4.6]], 14); m.box(X, Y + r * 4.5, Z, .16, r * .9, .16); m.box(X, Y + r * 5.05, Z, r * .42, .16, .16); };
  m.at(x, y, z, () => {
    m.paint('#55585a', T.plain); m.lathe(0, 0, [[44, -14], [38, -8], [33, -3], [30, 0], [0, 0]], 9, { flat: true }); m.paint(R, T.masonry, { seed: .4, lit: .5, em: 0, cw: 4, ch: 6, flood: .34 }); m.box(0, 0, 0, 22, 17, 30); m.box(0, 0, 0, 32, 14, 16); m.box(0, 17, 0, 12, 9, 12);
    m.paint(G, T.metal, { flood: .3 }); m.roof(0, 17, 0, 22, 6, 30, 5, .8); m.roof(0, 14, 0, 32, 5, 16, 0, .8); m.lathe(0, 0, [[9.4, 26], [.1, 32]], 4, { flat: true, turn: Math.PI / 4 });
    onion(0, 29, 0, 3.7); for (const a of [-1, 1]) for (const b of [-1, 1]) { onion(a * 8.4, 18.5, b * 9, 2); onion(a * 12.5, 14.5, b * 3.4, 1.5); } m.paint(R, T.masonry, { seed: .7, lit: .4, em: 0, cw: 3, ch: 6, flood: .40 }); m.box(0, 0, 17.5, 9, 26, 8); m.paint(G, T.metal, { flood: .4 }); m.lathe(0, 17.5, [[6.4, 26], [.2, 38]], 4, { flat: true, turn: Math.PI / 4 }); onion(0, 36, 17.5, 1.5);
  }, -.35, s); k.light(x, z + 26, 46, .5, [1, .52, .2]);
}

function wheel(R, gold) { const m = new Mesh(), n = 28; m.paint('#dfe6ee', T.metal); for (const Z of [-1.4, 1.4]) { m.p({ type: T.lamp, em: 2.1, col: gold }); m.ring(0, 0, Z, R, .2, 72); m.p({ em: .8 }); m.ring(0, 0, Z, R * .9, .1, 60); } for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = Math.cos(a), s = Math.sin(a); m.p({ type: T.lamp, em: .55, col: [.8, .9, 1] }); m.bar([0, 0, 1.4], [c * R, s * R, 1.4], .07); m.bar([0, 0, -1.4], [c * R, s * R, -1.4], .07); m.paint('#eef2f6', T.stone, { flood: .4 }); m.ball(c * (R + 1.8), s * (R + 1.8), 0, 1.45, 10, .95); m.p({ type: T.lamp, em: 2.2, col: [1, .74, .42] }); m.ball(c * (R + 1.8), s * (R + 1.8), 0, 1.2, 8, .5); } m.paint('#eef2f6', T.metal); m.at(0, 0, -2.4, () => m.cyl(0, 0, 0, 1.6, 4.8, 14), 0, 1, 0, Math.PI / 2); return m; }

export function helsinki() {
  const k = new Kit(11), m = k.m;
  m.paint('#6c737a', T.paving); m.box(0, -6, -240, 1100, 9, 480); m.paint('#4d555c', T.stone); m.box(0, -5, .6, 1100, 7.4, 1.4); m.paint('#7a828a', T.paving); m.box(-168, -6, 34, 60, 9, 70);
  cathedral(k, 6, 17, -118, 1.12); uspenski(k, 176, 17, -112, 1.15);
  const walls = ['#d9c58f', '#e6dcc0', '#b9c7d1', '#d8b08a', '#cfd3cc', '#dcb9a0', '#aebfae', '#e3cf9e'], roofs = ['#4a4e52', '#5b3f35', '#3d5249', '#474b55'];
  const make = (a, b, dmin, dmax) => (x, z, w, y) => k.house(x, y, z - k.r() * 3, w, k.range(dmin, dmax), k.range(a, b), { wall: k.pick(walls), roof: k.pick(roofs), kind: k.pick(['hip', 'mansard', 'hip', 'gable']), lit: k.range(.3, .55), flood: k.r() < .25 ? .35 : .06 });
  street(k, -330, 330, -62, 3, make(15, 20, 15, 19), { gaps: [[-58, 70], [128, 226]] });
  street(k, -360, 360, -94, 3, make(17, 24, 14, 18), { gaps: [[-54, 66], [122, 232]] }); street(k, -400, 400, -128, 4, make(18, 25, 14, 18), { gaps: [[-54, 66], [122, 232]] });
  for (let i = 0; i < 6; i++) street(k, -470 - i * 20, 470 + i * 20, -166 - i * 38, 5 + i * 1.6, make(16, 27, 16, 22), { gaps: i < 1 ? [[-50, 62]] : [] });
  // Far spires.
  for (const [x, z, h] of [[-215, -250, 74], [-120, -330, 62], [118, -300, 70], [286, -270, 58]]) { m.paint('#6d5f58', T.masonry, { seed: k.r(), lit: .1, em: 0 }); m.box(x, 5, z, 11, h * .62, 11); m.paint('#3d6358', T.metal); m.lathe(x, z, [[8, 5 + h * .62], [3, 5 + h * .72], [.1, 5 + h * 1.15]], 8, { flat: true }); }
  // Market square: stalls, trees with lights, a tall fir.
  for (let i = 0; i < 17; i++) { const x = -56 + i * 7.6 + k.range(-.6, .6), z = i % 2 ? -21 : -33; if (Math.abs(x - 8) < 9) continue; const c = k.pick(['#d9622b', '#e6e2d6', '#c23b2e', '#e2a33a']); m.paint('#5b4a3a', T.plain); for (const a of [-1.8, 1.8]) for (const b of [-1.4, 1.4]) m.box(x + a, 3, z + b, .14, 2.7, .14); m.p({ type: T.lamp, em: .8, col: hex(c).map((v, j) => v * [1, .8, .55][j]), seed: k.r() }); m.lathe(x, z, [[3.2, 5.6], [.1, 7.5]], 4, { flat: true, turn: Math.PI / 4 }); m.p({ em: 2.2, col: [1, .66, .3] }); m.box(x, 5.2, z, 2.6, .12, .3); m.paint('#6b4f35', T.plain); m.box(x, 3, z + 1, 3.2, 1.1, .9); k.light(x, z + 2, 9, .7, [1, .52, .18]); k.sprite(x, 5.4, z + 1.6, 3, [.55, .32, .13]); }
  { const x = 8, z = -36, H = 25; m.paint('#17352a', T.leaf, { seed: .3 }); for (let i = 0; i < 9; i++) { const q = i / 9; m.lathe(x, z, [[(1 - q) * 6.6 + .6, 4.4 + q * H * .88], [.1, 4.4 + q * H * .88 + H * .22]], 14); } for (let i = 0; i < 240; i++) { const q = i / 240, a = i * 2.39996, r = (1 - q) * 6.7 + .3; k.sprite(x + Math.cos(a) * r, 4.6 + q * H * .96, z + Math.sin(a) * r, .62, i % 6 ? [1.7, .95, .34] : [1.7, .22, .12]); } m.p({ type: T.lamp, em: 6, col: [1, .84, .5] }); m.ball(x, 4 + H * 1.13, z, .9, 8); k.sprite(x, 4 + H * 1.13, z, 8, [1.1, .75, .3]); k.light(x, z, 24, .55, [1, .58, .24]); }
  for (let i = 0; i < 40; i++) { const x = -330 + i * 17; if (x > -198 && x < -138) continue; k.lamp(x, 3, -4.4, { h: 6.4, halo: 3.2 }); if (i % 2) k.lamp(x + 8, 3, -47, { h: 6, halo: 2.6, arms: 3, r: 15, power: .7 }); }
  for (let i = 0; i < 22; i++) { const x = -330 + i * 30 + k.range(-4, 4); if (Math.abs(x - 6) < 60) continue; k.tree(x, 3, -13 - (i % 2) * 5, { h: k.range(8, 11), lights: x < -60 && x > -170 || i % 4 === 0 ? 34 : 0 }); }
  for (const x of [-46, -30, 42, 58]) { k.lamp(x, 17, -70, { h: 5, arms: 3, r: 15, power: .5 }); }
  for (let i = 0; i < 26; i++) { m.paint('#23292f', T.metal); m.cyl(-300 + i * 24, 3, -1.2, .34, .9, 7, .42); }
  k.hall(-96, 3, -24, { cloth: '#1f9aa8', s: 1.12 });
  m.paint('#c9d2da', T.metal); for (const a of [-1, 1]) { m.bar([-168 + a * 13, 3, 40], [-168, 33, 36], .55); m.bar([-168 + a * 13, 3, 26], [-168, 33, 31], .55); } m.box(-168, 3, 33, 34, 1.6, 20); k.light(-168, 34, 40, .5, [.4, .7, 1]);

  // The night ferry at its berth: eight decks of lit cabins.
  const f = new Mesh(); { const L = 150, hull = [[-74, -12], [40, -12], [62, -8], [76, 0], [62, 8], [40, 12], [-74, 12]].reverse(); f.paint('#e8edf2', T.stone, { flood: .38 }); f.prism(hull, -1, 11, 1.03); f.p({ col: '#b3202c', flood: .5 }); f.prism(hull.map(p => [p[0] * 1.032, p[1] * 1.035]), 7.2, 8.8, 1.003); let y = 11; for (let i = 0; i < 6; i++) { f.paint('#eef2f5', T.masonry, { seed: .1 + i * .13, lit: .8, em: 0, cw: 2.4, ch: 3, flood: .34 }); f.box(-10 - i * 2.4, y, 0, 118 - i * 8, 3, 23 - i * .7); y += 3; f.paint('#f4f6f8', T.stone, { flood: .5 }); f.box(-9 - i * 2.4, y, 0, 121 - i * 8, .35, 24.4 - i * .7); y += .35; } f.paint('#b3202c', T.stone, { flood: .8 }); f.prism([[-52, -5], [-36, -4], [-36, 4], [-52, 5]].reverse(), y, y + 11, .82); f.paint('#dfe5ea', T.metal); f.cyl(26, y, 0, .4, 12, 6, .15); f.p({ type: T.lamp, em: 5, col: [1, .8, .5] }); f.ball(26, y + 12, 0, .6, 8); f.p({ em: 1.6, col: [1, .75, .45] }); f.box(47, 24, 0, 1, 2, 18); }
  const ferry = boat('#e9edf0', { L: 24, cabin: 2, hull: '#1d3a4c' }), ship = boat('#6b4a30', { L: 40, cabin: 0, hull: '#2a1c14', masts: 3 }), W = wheel(27, [.55, .82, 1]);
  const path = t => { const q = (t * 3.1 + 60) % 520; return [q - 250, 62 + Math.sin(q * .012) * 14, Math.cos(q * .012) * .16]; };
  return k.done({
    name: 'Helsinki', span: 900, arrive: 5.6, lampH: 13, uAO: .5, t0: 34,
    cam: { target: [12, 48, -112], az: -.36, el: -.072, dist: 264, fov: .60 }, tall: { target: [8, 56, -112], dist: 300, fov: .70, az: -.24 }, wide: { target: [12, 51, -112], dist: 246, fov: .54 }, intro: { az: -.85, el: .30, dist: .75 },
    sky: { uKeyDir: [.62, .40, -.50], uKeyCol: [.075, .13, .25], uKeyGlow: [.05, .08, .13], uKeySize: .032, uSkyH: 1.5, uZenith: [.0010, .0040, .018], uMid: [.0028, .0125, .045], uHorizon: [.010, .034, .080], uCityGlow: [.030, .017, .010], uAmbLow: [.006, .011, .024], uAmbHigh: [.017, .036, .082], uFlood: [1.0, .74, .44], uStars: 1.5, uAurora: 5.6, uAuroraA: [.05, 1, .42, 0], uAuroraB: [.50, .10, .95, 0], uCloud: 0, uCloudScale: .3, uSnow: .92, uFogD: .0015, uFogH: .013 },
    water: { uWave: .085, uIce: .95, uReflect: .34, uDeep: [.003, .012, .022], rect: [-2500, -2, 2500, 900] },
    mat: { uLed1: [.10, .8, .45], uExtra: .35 },
    hero: [8, -112, 58, 150], lens: [300, 270, .5], skyBlur: .16,
    post: { uBlur: 6.5, uFlareCol: [.03, .07, .12], uBloomAmt: .034, uExpo: 1.35, uSat: 1.12, uKnee: .8, uTilt: .3, uTiltY: .42, uLift: [.001, .003, .009], uVig: .42 },
    flakes: [{ count: 2600, uBox: [150, 90, 150], uFall: [1.6, -3.4, .6], uSize: .15, uStreak: 1, uSway: 1.2, uTint: [.62, .70, .82] }, { count: 90, uBox: [70, 44, 70], uFall: [1.1, -2.2, .4], uSize: .42, uStreak: 1, uSway: 1.6, uTint: [.13, .15, .18] }],
    parts: [{ mesh: f, at: t => place(188, Math.sin(t * .5) * .12, 30, Math.PI - .34) }, { mesh: W, at: t => place(-168, 34, 33.5, .16, t * .06) }, { mesh: ship, at: t => place(-66, Math.sin(t * .8) * .14, 36, .03, Math.sin(t * .7) * .006) }, { mesh: ferry, at: t => { const [x, z, a] = path(t); return place(x, Math.sin(t * 1.1) * .1, z, -a, Math.sin(t) * .008); } }],
    frame: t => { const [x, z, a] = path(t), s = []; s.push(x + 9.6, 3, z, 3, 2, 1.7, 1.2, 0, x - 1, 10.6, z, 2.4, 2, 1.3, .6, 0); return { sprites: s, boats: new Float32Array([x, z, a, 5, 0, 0, 0, 0, 0, 0, 0, 0]) }; },
    fireworks: { x: 10, y: 92, z: -150, w: 260, h: 56, colors: [[1, .75, .3], [.3, 1, .7], [.5, .7, 1], [1, .35, .3], [.9, .5, 1]] },
  });
}
