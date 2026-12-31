// Shanghai: the tower of spheres across the river, LED facades rolling colour and tour searchlights on the clouds.
import { Kit, T, Mesh, hex, boat } from './kit.js';
import { place } from './engine.js';

function pearl(k, x, y, z, s) {
  const m = k.m, pink = [1, .16, .42], vio = [.42, .16, 1], conc = '#8d8a94'; const fl = Y => .10 + .30 * Math.max(0, 1 - (Y - y) / (110 * s));
  const orb = (Y, r, seed, em = 1.5) => { m.paint('#5a1f38', T.led, { seed, em, cw: 1.15, ch: 1.15 }); m.ball(0, Y, 0, r, 48); m.p({ type: T.lamp, em: 1.5, col: [1, .30, .52], lit: 0 }); for (const q of [-.34, .02, .38]) { const R = r * Math.sqrt(1 - q * q) + .12; m.lathe(0, 0, [[R, Y + q * r - .16], [R + .1, Y + q * r], [R, Y + q * r + .16]], 48); } m.paint('#5a3a50', T.metal, { flood: .1 }); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; let p; for (let j = -8; j <= 8; j++) { const e = j / 8 * 1.45, o = [Math.cos(a) * Math.cos(e) * (r + .1), Y + Math.sin(e) * (r + .1), Math.sin(a) * Math.cos(e) * (r + .1)]; if (p) m.bar(p, o, .07); p = o; } } };
  m.at(x, y, z, () => {
    m.paint('#33323c', T.stone, { flood: .5 }); m.lathe(0, 0, [[30, 0], [30, 2.4], [26, 2.6], [26, 5], [0, 5]], 40); m.p({ type: T.lamp, em: 1.5, col: [1, .5, .22] }); m.lathe(0, 0, [[26.05, 3], [26.05, 4.6]], 40); m.p({ em: 2.4, col: pink }); m.lathe(0, 0, [[30.1, 1.9], [30.1, 2.3]], 48);
    for (let i = 0; i < 3; i++) { const a = i * 2.0944 + .52, c = Math.cos(a), n = Math.sin(a);
      m.paint(conc, T.stone, { flood: fl }); m.cyl(c * 7, 4, n * 7, 2.3, 98, 18); m.at(c * 7, 0, n * 7, () => { m.p({ type: T.lamp, em: 1.25, col: vio }); for (let j = 0; j < 14; j++) m.lathe(0, 0, [[2.36, 9 + j * 6.4], [2.36, 9.5 + j * 6.4]], 18); m.p({ em: 1.5, col: pink }); m.box(c * 2.34, 48, n * 2.34, .3, 38, .3); });
      m.paint(conc, T.stone, { flood: fl }); m.bar([c * 27, 3, n * 27], [c * 9, 32, n * 9], 1.7); m.p({ type: T.lamp, em: 1.5, col: pink }); m.bar([c * 28, 4.4, n * 28], [c * 10, 33.4, n * 10], .22); m.paint('#5a1f38', T.led, { seed: .3 + i * .2, em: 1.2, cw: 1, ch: 1 }); m.ball(c * 26, 6, n * 26, 4, 20); }
    m.paint('#6d6a74', T.stone, { flood: fl }); m.cyl(0, 4, 0, 2.6, 96, 16); orb(36, 15.2, .21, 1.35); for (let i = 0; i < 5; i++) { m.paint('#5a1f38', T.led, { seed: .1 + i * .17, em: 1.3, cw: .9, ch: .9 }); m.ball(0, 57 + i * 7.6, 0, 3.5, 20); }
    orb(102, 11.2, .67, 1.45); m.paint('#8d8a94', T.stone, { flood: .4 }); m.lathe(0, 0, [[3.4, 112], [2.5, 116], [2.4, 126]], 20); orb(130, 4.6, .9, 1.4); m.paint('#a9a6b2', T.metal, { flood: .6 }); m.lathe(0, 0, [[1.7, 134], [1.5, 143], [1, 143.4], [.9, 156], [.5, 156.4], [.3, 172]], 12); m.p({ type: T.lamp, em: 2.4, col: pink }); for (const Y of [138, 143, 149.5, 156]) m.lathe(0, 0, [[1.8 - (Y - 138) * .05, Y], [1.8 - (Y - 138) * .05, Y + .5]], 12); m.p({ em: 6, col: [1, .1, .08], lit: 1.6 }); m.ball(0, 172, 0, .7, 8);
  }, .2, s); k.sprite(x, y + 172 * s, z, 6, [1.6, .16, .12]); k.sprite(x, y + 36 * s, z + 18, 44, [.05, .008, .022], 2); k.sprite(x, y + 102 * s, z + 14, 34, [.05, .008, .025], 2); k.light(x, z + 20, 66, .7, [1, .22, .42]);
}
const rounded = (r, bulge = .16, n = 30) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; const q = r * (1 + bulge * Math.cos(a * 3)); return [Math.cos(a) * q, Math.sin(a) * q]; });

export function shanghai() {
  const k = new Kit(5), m = k.m; m.paint('#3a3a44', T.paving); m.box(0, -6, -300, 1500, 9, 600); m.paint('#4a4852', T.stone); m.box(0, -5, .4, 1500, 7.6, 1.6);
  pearl(k, -14, 3, -58, 1);
  // Shanghai Tower: a twisting glass skin with a notch running up it.
  m.at(122, 3, -168, () => { m.paint('#1b2b44', T.glass, { seed: .4, lit: .34, em: .7, cw: 2, ch: 3.6 }); m.prism(rounded(24), 0, 216, q => 1 - .46 * q, 2.05, 48); m.p({ type: T.lamp, em: 1.7, col: [.32, .72, 1], lit: 0 }); let p; for (let i = 0; i <= 70; i++) { const q = i / 70, a = 2.05 * q + .35, r = 24 * (1 - .46 * q) * 1.10, o = [Math.cos(a + 1.1) * r, 216 * q, Math.sin(a + 1.1) * r]; if (p) m.bar(p, o, .5); p = o; } m.paint('#1b2b44', T.led, { seed: .8, em: 1.5, cw: 1.6, ch: 2 }); m.at(0, 0, 0, () => m.prism(rounded(13), 216, 232, .82, .3, 6)); });
  // World Financial Center, the bottle opener.
  m.at(176, 3, -150, () => { const g = { seed: .7, lit: .3, em: .7, cw: 2, ch: 3.6 }; m.paint('#223650', T.glass, g); m.prism([[-17, 17], [17, 17], [17, -17], [-17, -17]], 0, 158, q => 1 - .18 * q); for (const a of [-1, 1]) m.box(a * 11, 158, 0, 5.6, 26, 17 - 2, null); m.box(0, 184, 0, 27.6, 8, 12); m.p({ type: T.lamp, em: 2, col: [.4, .75, 1], lit: 0 }); for (const a of [-1, 1]) { m.box(a * 8.1, 158, 7.6, .4, 26, .3); m.box(a * 14, 0, 14.4, .35, 190, .3); } m.box(0, 158, 7.7, 16, .45, .3); m.box(0, 184, 7.7, 16, .45, .3); m.box(0, 191.8, 6.1, 28, .5, .4); }, -.3);
  // Jin Mao, stepped like a pagoda.
  m.at(78, 3, -186, () => { let Y = 0, w = 30; for (let i = 0; i < 9; i++) { const h = 42 / (1 + i * .42); m.paint('#4b4536', T.glass, { seed: .2 + i * .07, lit: .4, em: .75, cw: 1.8, ch: 3.4 }); m.box(0, Y, 0, w, h, w); m.box(0, Y, 0, w * .62, h, w * 1.1); m.box(0, Y, 0, w * 1.1, h, w * .62); Y += h; m.p({ type: T.lamp, em: 1.9, col: [1, .62, .2], lit: 0 }); m.box(0, Y - .4, 0, w * 1.12, .55, w * 1.12); w *= .90; } m.paint('#b99a5c', T.metal, { em: .4 }); m.lathe(0, 0, [[w * .55, Y], [w * .2, Y + 9], [.1, Y + 26]], 8, { flat: true }); });
  // The rest of Lujiazui.
  const leds = ['#1b2336', '#241a34', '#182a35'], cols = ['#1a2536', '#20283a', '#262231', '#17222e'];
  const spots = [[-150, -70, 26, 74, 1], [-114, -92, 22, 104, 0], [-196, -84, 34, 62, 0], [-84, -120, 24, 128, 1], [-132, -150, 28, 142, 0], [34, -104, 24, 82, 1], [66, -84, 26, 58, 0], [110, -84, 30, 74, 1], [152, -76, 26, 54, 0], [212, -96, 30, 98, 1], [250, -80, 30, 66, 0], [-240, -110, 30, 96, 1], [-280, -90, 34, 58, 0], [290, -120, 34, 120, 0], [330, -90, 30, 72, 1], [18, -150, 24, 112, 0]];
  for (const [x, z, w, h, led] of spots) { k.tower(x, 3, z, w, w * k.range(.8, 1.1), h, { col: k.pick(led ? leds : cols), style: led ? 'led' : 'glass', lit: k.range(.25, .5), em: led ? .62 : .8, set: k.r() < .4 ? 2 : 1, crown: k.pick([[1, .25, .5], [.25, .6, 1], [1, .6, .22], null]), mast: k.r() < .4, ry: k.range(-.25, .25) }); m.at(x, 3, z, () => { m.paint('#2a2630', T.masonry, { seed: k.r(), lit: .8, em: 1, cw: 4, ch: 5 }); m.box(0, 0, 0, w + 10, 9, w + 8); }); }
  for (let i = 0; i < 120; i++) { const x = k.range(-760, 760), z = k.range(-560, -215), h = k.range(40, 130) * (1 - Math.abs(x) / 1500); k.tower(x, 3, z, k.range(18, 34), k.range(18, 34), h, { col: k.pick(cols), lit: k.range(.2, .5), em: .8, crown: k.r() < .3 ? k.pick([[1, .3, .5], [.3, .6, 1], [1, .65, .3]]) : null }); }
  // Riverside park, promenade lights, the hall.
  for (let i = 0; i < 90; i++) { const x = -430 + i * 9.6 + k.range(-2, 2), z = -9 - (i % 3) * 6; if (Math.abs(x + 14) < 32 && z < -14 || Math.abs(x - 72) < 24) continue; k.tree(x, 3, z, { h: k.range(6.5, 9.5), leaf: k.pick(['#1f4a38', '#27523a', '#3a4a2a']) }); if (i % 6 === 0) k.light(x, z, 12, .35, [.3, 1, .45]); }
  for (let i = 0; i < 52; i++) k.lamp(-440 + i * 17, 3, -3.6, { h: 5, c: i % 2 ? [1, .52, .2] : [1, .42, .42], r: 14, halo: 2.8, power: .8 });
  m.p({ type: T.lamp, em: 1.6, col: [.2, .5, 1], lit: 0, seed: .1 }); m.box(0, 2.2, 1.3, 900, .28, .2); k.hall(72, 3, -20, { cloth: '#c22338', s: 1.15 });
  const cruise = (a, b) => { const g = boat('#d8d4dc', { L: 46, cabin: 3, hull: '#171a28', strips: [[2.6, a, 2.6], [5.8, b, 2.2], [8.3, a, 2], [10.6, b, 1.8]] }); g.p({ type: T.lamp, em: 2.2, col: a, lit: 0 }); g.lathe(-6, 0, [[4, 10.6], [3, 12], [.1, 16]], 6, { flat: true }); return g; };
  const A = cruise([1, .16, .30], [1, .62, .16]), B = cruise([.16, .55, 1], [.7, .22, 1]), C = cruise([.12, 1, .55], [1, .8, .2]);
  const beam = new Mesh(); beam.paint([.55, .68, 1], T.beam, { em: .30 }); beam.lathe(0, 0, [[.5, 0], [13, 330]], 20);
  const roots = [[-150, 76, -70, .1], [112, 80, -84, 1.7], [212, 106, -96, 3.1], [-84, 134, -120, 4.4]];
  const bp = (t, i) => { const v = [2.6, -3.3, 1.9][i], q = ((t * v + i * 190 + 1000) % 640) - 320; return [v > 0 ? q : q, [56, 34, 92][i], v < 0 ? Math.PI : 0]; };
  return k.done({
    name: 'Shanghai', span: 1100, arrive: 5.6, lampH: 13, uAO: .5, t0: 6, shadowR: 420,
    cam: { target: [24, 74, -58], az: -.20, el: -.17, dist: 318, fov: .66 }, tall: { target: [-4, 84, -58], dist: 330, fov: .74, az: -.06 }, wide: { target: [24, 74, -58], dist: 310, fov: .60 }, intro: { az: -.9, el: .42, dist: .7 },
    hero: [-14, -58, 31, 120], lens: [300, 210, .62], skyBlur: .5,
    sky: { uKeyDir: [.5, .5, -.4], uKeyCol: [.05, .06, .14], uKeyGlow: [0, 0, 0], uKeySize: .001, uSkyH: 1.5, uZenith: [.0035, .0045, .022], uMid: [.016, .012, .062], uHorizon: [.075, .030, .125], uCityGlow: [.10, .026, .070], uAmbLow: [.018, .011, .030], uAmbHigh: [.020, .022, .062], uFlood: [.95, .50, .62], uStars: .2, uAurora: 0, uCloud: .60, uCloudScale: .8, uCloudLit: [.16, .045, .19], uCloudDark: [.014, .009, .038], uSnow: 0, uFogD: .0014, uFogH: .008, uFogTint: [.9, .85, 1] },
    mat: { uLed1: [1, .02, .16], uLed2: [.30, .015, .95], uLed3: [.02, .42, 1] },
    water: { uWave: .11, uReflect: .5, uDeep: [.006, .005, .016], rect: [-2600, -2, 2600, 900] },
    post: { uBlur: 6.5, uBloomAmt: .034, uExpo: 1.6, uSat: 1.16, uKnee: .8, uFlareCol: [.06, .05, .14], uLift: [.003, .001, .010], uVig: .45 },
    parts: [A, B, C].map((mesh, i) => ({ mesh, at: t => { const [x, z, r] = bp(t, i); return place(x, Math.sin(t + i) * .1, z, r); } })),
    glowParts: [{ mesh: beam, at: t => roots.map(([x, y, z, p]) => place(x, y, z, Math.sin(t * .17 + p) * 1.2, Math.sin(t * .23 + p * 2) * .42)) }],
    frame: t => { const s = [], b = new Float32Array(12); for (let i = 0; i < 3; i++) { const [x, z, r] = bp(t, i); b.set([x, z, r, 6.5], i * 4); s.push(x, 13, z, 7, .5, .3, .4, 0); } for (let i = 0; i < 26; i++) { const q = ((t * 5 + i * 41) % 900) - 450; s.push(i % 2 ? q : -q, 5, -36, 1.7, ...(i % 2 ? [1.7, 1.3, .8] : [1.7, .12, .06]), 0); } return { sprites: s, boats: b }; },
    fireworks: { x: 0, y: 130, z: -150, w: 330, h: 70, colors: [[1, .25, .35], [1, .75, .25], [.35, .6, 1], [.8, .35, 1], [1, .9, .7]] },
  });
}
