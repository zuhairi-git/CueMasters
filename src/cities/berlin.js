// Berlin: the Brandenburg Gate after rain, floodlit gold, with the light festival's beams standing up behind it.
import { Kit, T, Mesh, hex, street, row, column } from './kit.js';
import { place } from './engine.js';
const STONE = '#d6c19a', BRONZE = '#5f9c8a';

/** A bronze horse at the trot, facing the viewer. */
function horse(m, x, y, z, s, f = 0) {
  m.at(x, y, z, () => { m.at(0, 4.4, 0, () => m.ball(0, 0, 0, 1, 12), 0, [1.05, 1.2, 2.5]); m.at(0, 4.7, 1.8, () => m.ball(0, 0, 0, 1, 10), 0, [1, 1.3, 1.1]); m.bar([0, 5.2, 2.1], [0, 8, 3.5], .72, .46); m.bar([0, 8.2, 3.2], [0, 7, 5.1], .5, .3); for (const a of [-.25, .25]) m.cone(a, 8.4, 3.2, .16, .7, 4); m.bar([0, 6, 1.7], [0, 8.5, 2.9], .16, .3);
    for (const [X, Z, up] of [[-.6, 1.9, f], [.6, 1.9, 1 - f], [-.6, -1.8, 0], [.6, -1.8, 0]]) { const kz = Z + (Z > 0 ? 1.1 : -.5) * (up ? 1 : .15), ky = up ? 3.2 : 2.2; m.bar([X, 4, Z], [X, ky, kz], .4, .26); m.bar([X, ky, kz], [X, up ? 1.6 : 0, kz + (up ? -.2 : 0)], .24, .2); } m.bar([0, 5, -2.3], [0, 2.6, -3.5], .3, .1); }, 0, s);
}
function gate(k, z) {
  const m = k.m, fl = Y => .34 + .72 * Math.max(0, 1 - Math.abs(Y - 6) / 46), stone = (f = 1) => m.paint(STONE, T.stone, { flood: Y => fl(Y) * f }), X6 = [-29, -17.8, -6.6, 6.6, 17.8, 29];
  m.at(0, 0, z, () => {
    m.paint('#8d8674', T.stone, { flood: .3 }); for (let i = 0; i < 3; i++) m.box(0, 0, 0, 69 - i * 1.6, .5 + i * .5, 25 - i * 1.6);
    for (const x of X6) { stone(1.1); for (const Z of [-8.6, 8.6]) column(m, x, 1.4, Z, 23, 1.75, 18); stone(.8); m.box(x, 1.4, 0, 2.6, 23, 13.6); m.p({ type: T.lamp, em: 0, col: [1, .7, .4] }); }
    // The coffered ceiling catches the light from below.
    m.paint('#e8c98a', T.stone, { flood: 1.3 }); m.box(0, 24.2, 0, 62, .5, 18); stone(1.15); m.box(0, 24.6, 0, 65, 3.2, 21.6); m.box(0, 27.8, 0, 66.6, .7, 23); for (const Z of [-10.9, 10.9]) row(32, -31.4, 31.4, x => m.box(x, 25.2, Z, .75, 2.4, .3)); m.box(0, 28.5, 0, 68, .8, 24.4); stone(1.1); m.box(0, 29.3, 0, 61, 5.4, 18.6);
    m.paint('#b59d73', T.stone, { flood: .8 }); row(9, -26, 26, x => { for (const Z of [-9.4, 9.4]) m.box(x, 30.4, Z, 4.6, 3, .3); }); stone(1.2); m.box(0, 34.7, 0, 62.4, .8, 19.8); m.box(0, 35.5, 0, 27, 2.6, 17); m.box(0, 38.1, 0, 22, 1.4, 14.6);
    // The quadriga.
    m.at(0, 39.5, 1.5, () => { m.paint(BRONZE, T.stone, { flood: .55 }); row(4, -5.4, 5.4, (x, i) => horse(m, x, 0, 2.2, .98, i % 2)); m.lathe(0, -4.4, [[1.4, 0], [1.6, 2.4], [2.2, 3.6]], 12, { sx: 1.3 }); for (const a of [-1, 1]) m.at(a * 2.6, 1.7, -4.4, () => m.ring(0, 0, 0, 1.6, .2, 18), Math.PI / 2);
      m.lathe(0, -4.6, [[1.5, 2.4], [1.1, 5.4], [.75, 7.6], [1, 9], [.42, 9.9]], 10); m.ball(0, 10.7, -4.6, .72, 10); for (const a of [-1, 1]) { for (let j = 0; j < 6; j++) { const q = j / 5; m.quad([a * .6, 9 - q * 2.6, -5.2], [a * .6, 8 - q * 2.6, -5.2], [a * (5.4 - q * 2.8), 9.6 - q * 4.2, -6.2], [a * (5.6 - q * 2.4), 11.4 - q * 4.6, -6.2], [0, 0, 1, 1], null, [0, .2, 1]); } } m.bar([.8, 8.4, -4.4], [2.2, 8.8, -2.8], .3); m.cyl(2.2, 3.4, -2.8, .15, 11, 6); m.ring(2.2, 15.6, -2.8, 1.5, .24, 22); m.box(2.2, 14.6, -2.8, .4, 2, .3); m.box(2.2, 15.4, -2.8, 1.7, .4, .3); m.bar([1.2, 17.6, -2.8], [2.2, 17.2, -2.8], .3); m.bar([3.2, 17.6, -2.8], [2.2, 17.2, -2.8], .3); });
    // The two lodges.
    for (const a of [-1, 1]) m.at(a * 46, 0, 3, () => { stone(.75); m.box(0, 0, 0, 23, 1.2, 26); m.box(0, 1.2, -2, 18, 13, 19); m.paint('#c9b48d', T.stone, { flood: Y => fl(Y) * .8 }); for (const Z of [10.6]) row(5, -9.4, 9.4, x => column(m, x, 1.2, Z, 13, .95, 10)); for (const x of [-9.4, 9.4]) for (const Z of [-9, -3, 4]) column(m, x, 1.2, Z, 13, .95, 10); stone(.95); m.box(0, 14.2, 0, 22.6, 2.2, 25.6); m.tri([-11.8, 16.4, 13], [11.8, 16.4, 13], [0, 21.6, 13], [0, 16, 0]); m.paint('#6f7a72', T.metal, { flood: .2 }); m.at(0, 0, 0, () => m.roof(0, 16.4, 0, 25.4, 5.2, 23, 0, .4), Math.PI / 2); m.window(0, 3, 7.56, 3, 5.6, { em: .9, nx: 2, ny: 3 }); });
  });
  for (const x of [-23.4, -12.2, 0, 12.2, 23.4]) { k.light(x, z + 14, 17, 1.25, [1, .58, .22]); k.light(x, z, 13, 1.5, [1, .6, .25]); k.sprite(x, 11, z - 2, 15, [.13, .07, .025], 2); }
}

export function berlin() {
  const k = new Kit(53), m = k.m; gate(k, -70);
  // Pariser Platz: embassies on both sides, then the avenue running away through the arches.
  const walls = ['#cfc3a8', '#bdb39c', '#d8cbb0', '#a89c86', '#c2ab88'];
  for (const f of [-1, 1]) { for (let i = 0; i < 3; i++) k.house(f * (92 + i * 32), 0, -62 + i * 2, 31.6, 34, k.range(26, 31), { wall: k.pick(walls), roof: '#4b5a58', kind: 'mansard', lit: .5, flood: .26 }); for (let i = 0; i < 9; i++) k.house(f * k.range(37, 42), 0, -122 - i * 25, 24, 24.6, k.range(24, 32), { wall: k.pick(walls), roof: '#3f4648', kind: 'mansard', lit: .5, flood: .2, ry: 0 }); }
  for (let i = 0; i < 6; i++) street(k, -420, 420, -120 - i * 42, 0, (x, z, w, y) => k.house(x, y, z, w, k.range(18, 24), k.range(20, 30), { wall: k.pick(walls), roof: '#3d4346', kind: 'mansard', lit: .4, flood: .08, dormers: i < 2 }), { min: 18, max: 30, gaps: [[-62, 62], [-232, -120].map(v => i < 3 ? v : 0)] });
  // The Reichstag's glass dome, and the television tower far down the avenue.
  m.at(-176, 0, -178, () => { m.paint('#b9ab8c', T.masonry, { seed: .4, lit: .5, em: 0, cw: 5, ch: 8, flood: .5 }); m.box(0, 0, 0, 92, 24, 50); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 40, 24, b * 19, 13, 12, 13); m.paint('#b9ab8c', T.stone, { flood: .7 }); m.box(0, 0, 27, 32, 22, 6); m.tri([-18, 22, 31], [18, 22, 31], [0, 31, 31], [0, 20, 0]); m.p({ type: T.lamp, em: .30, col: [.75, .9, 1], lit: 0, flood: 0 }); m.dome(0, 26, 0, 15.4, 21, 28); m.p({ em: 1.5, col: [1, .95, .85] }); m.lathe(0, 0, [[1.2, 26], [6, 46]], 14); for (let i = 0; i < 7; i++) { const e = i / 7 * 1.45; m.at(0, 26 + Math.sin(e) * 21.2, 0, () => m.ring(0, 0, 0, Math.cos(e) * 15.7, .22, 40), 0, 1, 0, Math.PI / 2); } }); k.light(-176, -140, 50, .7, [1, .7, .4]);
  m.at(128, 0, -470, () => { m.paint('#b9bcc2', T.stone, { flood: .45 }); m.lathe(0, 0, [[13, 0], [7, 24], [5, 90], [4, 158]], 18); m.paint('#c9ced6', T.metal, { flood: .5 }); m.ball(0, 172, 0, 16, 32); m.p({ type: T.lamp, em: 2.2, col: [1, .74, .42], lit: 0 }); for (const y of [168, 172]) m.lathe(0, 0, [[16.2, y], [16.2, y + 1.6]], 40); m.paint('#d8d8dc', T.metal, { flood: .3 }); m.lathe(0, 0, [[4, 186], [2.6, 196], [2.2, 216], [1, 218], [.4, 262]], 10); m.p({ type: T.lamp, em: 6, col: [1, .1, .06], lit: 1.4 }); for (const y of [200, 218, 240, 262]) m.ball(0, y, 0, 1.5, 8); }); k.sprite(128, 262, -470, 9, [1.8, .2, .12]); k.sprite(128, 172, -450, 44, [.05, .03, .015], 2);
  // Lime trees and old candelabra lamps, a few people crossing under umbrellas.
  for (let i = 0; i < 12; i++) for (const f of [-1, 1]) { k.tree(f * 15, 0, -104 - i * 24, { h: 10, leaf: k.pick(['#5a5a28', '#6a5a22', '#46552a']), lights: i % 2 ? 0 : 20 }); k.lamp(f * 21, 0, -96 - i * 24, { h: 6.5, halo: 3 }); }
  for (const [x, z] of [[-74, -28], [74, -28], [-52, 2], [52, 2], [-84, 22], [84, 22], [-30, -40], [30, -40]]) k.lamp(x, 0, z, { h: 8, arms: 5, halo: 3.2, r: 22, power: 1 });
  for (let i = 0; i < 30; i++) { const x = k.range(-70, 70), z = k.range(-52, 34); if (Math.abs(x) < 10 && z > 0) continue; k.person(x, 0, z, { coat: k.pick(['#1a1e28', '#2c2018', '#23303a', '#3a1c22']), brolly: k.r() < .6 ? k.pick(['#c22f2f', '#e0b030', '#1a1c22', '#2f6a8a', '#d8d4cc']) : null, s: 1.35 }); } m.paint('#6e6857', T.stone); for (let i = 0; i < 17; i++) { m.cyl(-64 + i * 8, 0, -44, .45, 1.6, 8, .4); }
  k.hall(-62, 0, -18, { cloth: '#535f80', s: .86, ry: .5 });
  const beam = c => { const b = new Mesh(); b.paint(c, T.beam, { em: .36 }); b.lathe(0, 0, [[.8, 0], [15, 300]], 20); return b; }; const beams = [beam([1, .62, .16]), beam([1, .10, .12]), beam([.42, .62, 1])];
  const tram = new Mesh(); tram.paint('#e8c12c', T.stone, { flood: .35 }); for (let i = 0; i < 3; i++) { tram.p({ type: T.stone, em: 0, col: hex('#e8c12c'), flood: .35 }); tram.box(i * 13, .6, 0, 12.4, 4.6, 3.4); tram.p({ type: T.lamp, em: 1.7, col: [1, .86, .6], flood: 0, lit: 0 }); tram.box(i * 13, 2.2, 0, 11.4, 1.7, 3.5); }
  const car = (t, i) => { const d = i % 2 ? 1 : -1, q = (t * 9 + i * 37) % 300; return [d * 4.6, d > 0 ? -90 - q : -390 + q, d]; };
  return k.done({
    name: 'Berlin', span: 900, origin: [0, -60], groundY: 0, arrive: 5.6, lampH: 14, uAO: .5, t0: 15, shadowR: 300,
    cam: { target: [2, 30, -70], az: -.15, el: -.115, dist: 176, fov: .60, sway: .05 }, tall: { target: [0, 38, -70], dist: 214, fov: .82, az: -.06, el: -.13 }, wide: { target: [4, 29, -70], dist: 172, fov: .55 }, intro: { az: -.75, el: .42, dist: .9 },
    hero: [0, -70, 52, 130], lens: [300, 130, .45], skyBlur: .4,
    sky: { uKeyDir: [.45, .5, .4], uKeyCol: [.05, .07, .13], uKeyGlow: [0, 0, 0], uKeySize: .001, uSkyH: 1.5, uZenith: [.0028, .0062, .026], uMid: [.011, .018, .058], uHorizon: [.060, .048, .078], uCityGlow: [.085, .046, .022], uAmbLow: [.012, .012, .021], uAmbHigh: [.020, .030, .066], uFlood: [1, .66, .30], uStars: .25, uAurora: 0, uCloud: .60, uCloudScale: .75, uCloudLit: [.105, .062, .070], uCloudDark: [.010, .013, .036], uSnow: 0, uFogD: .0019, uFogH: .012, uFogTint: [.95, .9, 1] },
    water: { uWet: 1, uWave: .06, uReflect: .4, uDeep: [.01, .01, .014], rect: [-900, -900, 900, 400] },
    post: { uBlur: 6.5, uBloomAmt: .034, uExpo: 1.42, uSat: 1.12, uKnee: .85, uFlareCol: [.05, .06, .11], uLift: [.002, .002, .008], uVig: .48 },
    flakes: [{ count: 1500, uBox: [90, 60, 110], uFall: [2.4, -56, 0], uSize: .024, uStreak: 26, uSway: 0, uTint: [.24, .24, .28] }],
    parts: [{ mesh: tram, at: t => place(210 - (t * 9 + 60) % 460, 0, -98, 0) }],
    glowParts: beams.map((mesh, j) => ({ mesh, at: t => [0, 1].map(i => { const f = i ? 1 : -1; return place(f * (20 + j * 26), 0, -128 - j * 8, .3 * f, -f * (.20 + j * .20) + Math.sin(t * .22 + j * 1.9 + i) * .13); }) })),
    frame: t => { const s = []; for (let i = 0; i < 16; i++) { const [x, z, d] = car(t, i); for (const q of [-.8, .8]) s.push(x + q, 1, z, 1.8, ...(d > 0 ? [2, .14, .08] : [2.2, 2, 1.5]), 0); } return { sprites: s }; },
    fireworks: { x: 0, y: 84, z: -170, w: 260, h: 50, colors: [[1, .72, .2], [1, .2, .16], [1, .95, .85], [.45, .65, 1]] },
  });
}
