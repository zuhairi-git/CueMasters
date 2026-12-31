// Hologram Heights: a wet avenue between neon towers, and the eight-ball turning in light above the plaza.
import { Kit, T, Mesh, hex } from './kit.js';
import { CY, PK, AM, VI, GR, neonTower } from './neon.js';
import { place } from './engine.js';
function plazaTower(k, x, z) {
  const m = k.m; m.at(x, 0, z, () => {
    m.paint('#171a28', T.stone, { flood: .3 }); m.lathe(0, 0, [[36, 0], [36, 1.6], [31, 1.7], [31, 3.4], [0, 3.4]], 48); m.p({ type: T.lamp, em: 2.2, col: CY, lit: 0, seed: .1 }); m.lathe(0, 0, [[36.1, 1.1], [36.1, 1.5]], 64); m.p({ col: PK }); m.lathe(0, 0, [[31.1, 2.9], [31.1, 3.3]], 64);
    const tiers = [[15.5, 3.4, 20], [13.2, 24, 17], [11, 42, 14], [8.6, 57, 10]]; tiers.forEach(([r, y, h], i) => { m.paint('#121a2e', T.glass, { seed: .2 + i * .2, lit: .5, em: .95, cw: .9, ch: 1.7 }); m.lathe(0, 0, [[r, y], [r * .93, y + h]], 8, { flat: true, turn: Math.PI / 8 }); m.p({ type: T.lamp, em: 2.2, col: i % 2 ? PK : CY, lit: 0 }); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283 + Math.PI / 8; m.bar([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * r * .93, y + h, Math.sin(a) * r * .93], .2); } m.paint('#0d1018', T.metal); m.lathe(0, 0, [[r * 1.24, y + h], [r * 1.28, y + h + .6], [r * 1.24, y + h + 1.4], [0, y + h + 1.4]], 32); m.p({ type: T.lamp, em: 2.6, col: i % 2 ? CY : PK }); m.lathe(0, 0, [[r * 1.30, y + h + .35], [r * 1.30, y + h + .75]], 48); });
    m.paint('#1c2236', T.metal); m.lathe(0, 0, [[5.6, 68], [3, 72], [7.4, 76], [7.8, 77], [0, 77]], 24); m.p({ type: T.lamp, em: 4.2, col: [.5, .95, 1] }); m.lathe(0, 0, [[7.3, 77.1], [5.4, 77.15]], 32); m.ball(0, 77, 0, 2.2, 16, .4);
  }); k.light(x, z + 26, 60, .8, CY); k.light(x, z + 34, 30, .7, PK);
}
function holoBall() {
  const m = new Mesh(), R = 21; m.paint([.12, .75, 1], T.holo, { em: .85 }); m.ball(0, 0, 0, R, 48); const L = (e, c) => m.p({ type: T.lamp, em: e, col: c, lit: 0, seed: 0 });
  L(.55, [.12, .72, 1]); for (let i = -4; i <= 4; i++) { const y = Math.sin(i / 5 * 1.4) * R, r = Math.cos(i / 5 * 1.4) * R; m.at(0, y, 0, () => m.ring(0, 0, 0, r, .085, 72), 0, 1, 0, Math.PI / 2); } for (let i = 0; i < 9; i++) m.at(0, 0, 0, () => m.ring(0, 0, 0, R, .085, 72), i / 9 * Math.PI);
  for (const ry of [0, Math.PI]) m.at(0, 0, 0, () => { L(1.6, [.8, .95, 1]); m.ring(0, 0, R - 2.5, 9.6, .3, 64); m.ring(0, 0, R - 2.4, 9.0, .12, 64); L(2.6, [1, .30, .62]); m.ring(0, -2.7, R - .8, 3.2, .62, 40); m.ring(0, 3.05, R - .8, 2.5, .62, 40); }, ry); return m;
}
function orbit() { const m = new Mesh(); m.p({ type: T.lamp, em: 1.3, col: PK, lit: 0 }); m.at(0, 0, 0, () => { m.ring(0, 0, 0, 30, .16, 110); m.p({ em: .6, col: VI }); m.ring(0, 0, 0, 32, .09, 110); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, c = [CY, AM, GR, PK, VI][i]; m.p({ em: 2, col: c }); m.ball(Math.cos(a) * 30, Math.sin(a) * 30, 0, 1.4, 14); } }, 0, 1, 0, Math.PI / 2); return m; }

export function heights() {
  const k = new Kit(77), m = k.m; plazaTower(k, 0, -128); const cs = [CY, PK, VI, AM, CY, PK, GR];
  for (const f of [-1, 1]) { let z = 34; let i = 0; while (z > -430) { const d = k.range(20, 32), w = k.range(20, 30), near = z > -170 && z < -70, h = k.range(46, 92) * (1 + Math.max(0, -z - 150) / 330); neonTower(k, f * ((near ? 56 : 33) + w / 2), z - d / 2, w, d, h, cs[(i + (f > 0 ? 3 : 0)) % 7], f); z -= d + 5; i++; }
    for (let j = 0; j < 26; j++) { const x = f * k.range(72, 330), Z = k.range(-520, 10), h = k.range(60, 170); k.tower(x, 0, Z, k.range(20, 34), k.range(20, 34), h, { col: k.pick(['#12182a', '#181428', '#0f1c26']), lit: k.range(.15, .4), em: .8, cw: 1.8, ch: 3.3, crown: k.pick(cs) }); } }
  for (let j = 0; j < 9; j++) k.tower(-150 + j * 38, 0, -500 - (j % 3) * 20, 28, 28, 60 + 26 * (j % 4), { col: '#141228', lit: .3, em: .8, crown: k.pick(cs) });
  // The avenue: kerbs, lane lights, lamp arches, planters.
  m.paint('#14151d', T.stone); for (const f of [-1, 1]) { m.box(f * 27, 0, -150, 11, .5, 560); m.p({ type: T.lamp, em: 1.3, col: f < 0 ? CY : PK, lit: 0, seed: .3 }); m.box(f * 21.4, .28, -10, .22, .22, 216); m.paint('#14151d', T.stone); }
  m.p({ type: T.lamp, em: .8, col: AM, lit: 0 }); for (let i = 0; i < 26; i++) for (const x of [-7, 7]) m.box(x, .04, 118 - i * 8, .3, .04, 4);
  for (let i = 0; i < 8; i++) for (const f of [-1, 1]) { const z = 40 - i * 23; k.lamp(f * 22.6, .5, z, { h: 8, c: f < 0 ? CY : PK, post: '#0e1018', r: 13, halo: 2.8, power: .8 }); }
  for (let i = 0; i < 34; i++) { const f = i % 2 ? 1 : -1, z = 110 - i * 5.6; if (k.r() < .4) continue; m.paint('#0a0b12', T.plain); const x = f * k.range(23.5, 28); m.cyl(x, .5, z, .34, 1.35, 6, .24); m.ball(x, 2.1, z, .24, 6); if (k.r() < .55) { m.p({ type: T.lamp, em: .9, col: k.pick(cs) }); m.lathe(x, z, [[1.05, 2.3], [.05, 2.95]], 10); } }
  // The elevated line across the plaza.
  m.paint('#191c28', T.stone, { flood: .3 }); m.box(0, 25, -40, 460, 1.7, 5.4); for (const x of [-26, 26]) { m.cyl(x, 0, -40, 1.5, 25, 12, 1.1); m.box(x, 22.6, -40, 7, 2.4, 4.2); } m.p({ type: T.lamp, em: 1.8, col: VI, lit: 0 }); for (const Z of [-37.2, -42.8]) m.box(0, 25.2, Z, 460, .3, .16);
  k.hall(-43, 0, -92, { cloth: '#7a3cff', s: 1.0, ry: .62, warm: [1, .45, .5] });
  for (let i = 0; i < 16; i++) k.sprite(k.range(-20, 20), k.range(1, 7), k.range(-100, 90), k.range(8, 17), [.012, .014, .024], 2);
  const train = new Mesh(); for (let c = 0; c < 4; c++) { const X = c * 15.4; train.paint('#d5dbe8', T.metal, { flood: .3 }); train.box(X, 0, 0, 14.8, 4.2, 3.4); train.p({ type: T.lamp, em: 1.7, col: [.8, .92, 1], lit: 0 }); train.box(X, 1.6, 0, 13.6, 1.5, 3.46); train.p({ em: 2, col: PK }); train.box(X, .7, 0, 14.8, .2, 3.5); }
  const car = new Mesh(); car.paint('#20243a', T.metal); car.prism([[-2.3, -1], [1.6, -1], [2.5, 0], [1.6, 1], [-2.3, 1]].reverse(), 0, .8, .9); car.p({ type: T.glass, em: 0, col: hex('#35507a') }); car.prism([[-1.4, -.8], [.9, -.8], [.9, .8], [-1.4, .8]].reverse(), .8, 1.5, .7); car.p({ type: T.lamp, em: 2.4, col: CY, lit: 0 }); car.box(0, -.12, 0, 4, .12, 1.7);
  const lanes = [[-13, 34, 1], [11, 44, -1], [-7, 56, -1], [15, 66, 1]]; const carAt = (t, i) => { const [x, y, d] = lanes[i % 4], q = (t * 21 + i * 47.3) % 560, z = d > 0 ? 170 - q : q - 390; const bow = Math.exp(-Math.pow((z + 128) / 60, 2)) * 34 * Math.sign(x); return [x + bow, y + Math.sin(t + i) * .8, z, d]; };
  const ground = (t, i) => { const d = i % 2 ? 1 : -1, q = (t * 13 + i * 31.7) % 220; return [d * 3.6 + (i % 3 ? d * 7 : 0), d > 0 ? 128 - q : q - 92, d]; };
  const ball = holoBall(), ring = orbit(), cone = new Mesh(); cone.paint([.10, .62, .9], T.beam, { em: .16 }); cone.lathe(0, 0, [[5, 0], [21, 46]], 40);
  return k.done({
    name: 'Hologram Heights', span: 800, arrive: 5.6, lampH: 16, groundY: 0, uAO: .5, t0: 9, shadowR: 300, origin: [0, -128],
    cam: { target: [0, 65, -128], az: .03, el: -.215, dist: 246, fov: .69, sway: .03 }, tall: { target: [0, 66, -128], dist: 262, fov: .92 }, wide: { target: [0, 65, -128], dist: 250, fov: .68 }, intro: { az: .35, el: .5, dist: .35 },
    hero: [0, -128, 38, 120], lens: [330, 215, .35], skyBlur: .45,
    sky: { uKeyDir: [.0, .155, -1], uKeyCol: [.16, .06, .14], uKeyGlow: [.10, .022, .085], uKeySize: .165, uSunA: [.55, .035, .20], uSunB: [.85, .22, .08], uRetro: 1, uSkyH: 1.25, uZenith: [.004, .003, .020], uMid: [.022, .010, .062], uHorizon: [.13, .032, .125], uCityGlow: [.05, .012, .050], uAmbLow: [.016, .010, .030], uAmbHigh: [.018, .022, .058], uFlood: [.30, .55, .9], uStars: .9, uAurora: 0, uCloud: 0, uCloudScale: 1, uSnow: 0, uFogD: .0030, uFogH: .010, uFogTint: [.9, .8, 1] },
    mat: { uLed1: [1, .10, .42], uLed2: [.08, .55, 1], uLed3: [.50, .16, 1] },
    water: { uWet: 1, uWave: .055, uReflect: .4, uDeep: [.01, .01, .02], rect: [-700, -900, 700, 400] },
    post: { uBlur: 7, uBloomAmt: .040, uExpo: 1.3, uSat: 1.1, uKnee: .75, uFlareCol: [.05, .08, .16], uLift: [.004, .001, .012], uVig: .5 },
    flakes: [{ count: 2400, uBox: [90, 60, 110], uFall: [3, -62, 0], uSize: .030, uStreak: 26, uSway: 0, uTint: [.20, .25, .34] }],
    parts: [{ mesh: train, at: t => place(((t * 26) % 520) - 290, 26.9, -40, 0) }, { mesh: car, at: t => Array.from({ length: 24 }, (_, i) => { const [x, y, z, d] = carAt(t, i); return place(x, y, z, d > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 1.25); }) }, { mesh: car, at: t => Array.from({ length: 12 }, (_, i) => { const [x, z, d] = ground(t, i); return place(x, .35, z, d > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 1.15); }) }],
    glowParts: [{ mesh: cone, at: () => place(0, 77, -128) }, { sharp: true, mesh: ball, at: t => place(0, 104 + Math.sin(t * .5) * .8, -128, Math.sin(t * .22) * .75, .10) }, { sharp: true, mesh: ring, at: t => place(0, 104, -128, t * .16, .30) }],
    frame: t => { const s = []; for (let i = 0; i < 24; i++) { const [x, y, z, d] = carAt(t, i); s.push(x, y + .5, z - d * 3.2, 2.3, 1.2, 1.7, 2, 0, x, y + .5, z + d * 3.2, 1.9, 2, .15, .5, 0); } for (let i = 0; i < 12; i++) { const [x, z, d] = ground(t, i); for (const q of [-.8, .8]) s.push(x + q, 1, z - d * 3, 1.7, 1.6, 1.6, 1.8, 0, x + q, 1, z + d * 3, 1.3, 1.9, .1, .12, 0); } return { sprites: s }; },
    fireworks: { x: 0, y: 112, z: -190, w: 200, h: 60, colors: [[.1, .75, 1], [1, .2, .55], [1, .6, .15], [.45, .3, 1], [.2, 1, .5]] },
  });
}
