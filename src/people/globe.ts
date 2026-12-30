// The world as an opponent: a globe of clay in a ring of brass, with a pin wherever somebody waits for a game. It is made
// and lit like everybody else (cast.ts), and stands only on the lobby's card for online play.
import type { Head, Item, Items, Made, Material, Mesh, Person, Point } from './types';
import { sin, cos, PI, max, min, abs, sqrt, hypot, floor, atan2, mix, step, unit, smooth, sheet, roll, orb, lin } from './engine/clay';
import { brass } from './engine/figure';
import { wall } from './kit/finish';

const { asin } = Math, RAD = PI / 180, middle = [0, .42, 0], radius = .68;
/** Which way the world faces, and how it leans: the Americas in front, Africa and Europe coming round on the right. */
const facing = -58, tilt = 14, lean = -14;

/** The coasts, coarse as a thumb would press them: longitude and latitude, in turn. */
const lands: Point[] = [
  [-168, 66, -156, 71, -128, 70, -108, 73, -85, 72, -93, 60, -92, 57, -82, 53, -79, 55, -77, 62, -66, 60, -56, 52, -66, 45, -76, 36, -81, 31, -80, 25, -84, 30, -97, 28, -97, 20, -90, 21, -88, 16, -83, 10, -78, 7, -86, 11,
    -95, 15, -105, 20, -112, 29, -118, 34, -124, 41, -124, 49, -134, 58, -150, 60, -162, 55, -158, 59, -166, 62],
  [-79, 8, -72, 12, -62, 10, -50, 1, -35, -6, -39, -15, -42, -23, -48, -27, -57, -36, -65, -42, -68, -54, -74, -52, -73, -40, -70, -20, -76, -14, -81, -5, -78, 2],
  [-6, 35, 10, 37, 20, 32, 32, 31, 37, 21, 43, 12, 51, 12, 42, -1, 39, -10, 40, -16, 35, -22, 31, -29, 20, -35, 15, -26, 12, -16, 13, -6, 9, 1, 8, 5, -7, 5, -16, 13, -17, 21, -10, 30],
  [-9, 37, -9, 43, -1, 44, -4, 48, 4, 52, 8, 57, 6, 62, 14, 68, 26, 71, 40, 67, 60, 69, 75, 73, 104, 78, 140, 73, 170, 70, 180, 66, 163, 60, 157, 51, 155, 58, 140, 55, 135, 44, 128, 37, 122, 39, 121, 31, 110, 21, 108, 12, 103, 2,
    99, 9, 95, 17, 88, 22, 80, 13, 77, 8, 72, 20, 66, 25, 57, 26, 50, 30, 56, 25, 59, 22, 52, 16, 43, 13, 35, 28, 35, 36, 27, 37, 22, 37, 19, 42, 13, 45, 18, 40, 15, 38, 9, 44, 3, 42, -2, 37],
  [-72, 78, -54, 70, -45, 60, -40, 65, -22, 70, -18, 80, -35, 83, -60, 82],
  [114, -22, 122, -18, 131, -12, 136, -15, 142, -11, 146, -19, 153, -26, 150, -37, 140, -38, 131, -32, 116, -35],
];
/** Islands: longitude, latitude and size. */
const islands: Point[] = [[-3, 54, 4], [-19, 65, 3], [47, -19, 5], [-78, 21.5, 3], [-71, 19, 2.4], [138, 37, 4], [114, 1, 5], [102, -1, 4], [140, -5, 5], [172, -42, 4]];

/** How far a place is inside the coast, in degrees; less than nought at sea. One number for every degree, made once. */
let chart: Float32Array | undefined;
function charted() {
  const map = new Float32Array(361 * 181);
  for (let j = 0; j <= 180; j++) {
    const lat = j - 90, wide = max(.2, cos(lat * RAD));
    for (let i = 0; i <= 360; i++) {
      const lon = i - 180; let d = -70 - lat;
      for (const land of lands) {
        let near = 1e9, inside = false;
        for (let k = 0, l = land.length - 2; k < land.length; l = k, k += 2) {
          const ax = (land[l] - lon) * wide, ay = land[l + 1] - lat, bx = (land[k] - lon) * wide, by = land[k + 1] - lat;
          if (ay > 0 !== by > 0 && ax + (bx - ax) * ay / (ay - by) > 0) inside = !inside;
          const dx = bx - ax, dy = by - ay, t = min(1, max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)));
          near = min(near, hypot(ax + dx * t, ay + dy * t));
        }
        d = max(d, inside ? near : -near);
      }
      for (const [x, y, r] of islands) d = max(d, r - hypot((x - lon) * wide, y - lat));
      map[j * 361 + i] = d;
    }
  }
  return map;
}
const inland = (lon: number, lat: number) => {
  const map = chart ??= charted(), x = (lon % 360 + 540) % 360, y = min(179.99, max(0, lat + 90)), i = floor(x), j = floor(y), o = j * 361 + i;
  return mix(mix(map[o], map[o + 1], x - i), mix(map[o + 361], map[o + 362], x - i), y - j);
};

/** From the globe's own axes, y through the poles, to the room, and back. */
const turned = ([x, y, z]: Point, back = 1): Point => {
  const a = tilt * RAD * back, b = lean * RAD * back;
  const nod = ([x, y, z]: Point) => [x, y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)], tip = ([x, y, z]: Point) => [x * cos(b) - y * sin(b), x * sin(b) + y * cos(b), z];
  return back > 0 ? tip(nod([x, y, z])) : nod(tip([x, y, z]));
};
const toward = (lon: number, lat: number) => turned([sin((lon - facing) * RAD) * cos(lat * RAD), sin(lat * RAD), cos((lon - facing) * RAD) * cos(lat * RAD)]);
const from = (n: Point, r: number, c = middle) => [c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r];
const raised = (d: number) => .022 * step(-1.2, 2.2, d);

function globeHead(S: Made): Head {
  const items: Items = [], add = (mesh: Mesh, mat: Material) => items.push({ ...mesh, mat, head: true } as Item);
  const sea = lin('#2b7fb8'), shoal = lin('#63b4d2'), grass = lin('#5fa64e'), sand = lin('#d9b565'), snow = lin('#f1f0e6');
  add(sheet(280, 150, (u, v) => {
    const lon = facing + 180 + u * 360, lat = (v - .5) * 179.9;
    return from(toward(lon, lat), radius + raised(inland(lon, lat)));
  }, true), {
    gloss: .4, power: 34, deep: .4, rim: 1.1, paint: (s, col) => {
      const n = turned(unit([s.x - middle[0], s.y - middle[1], s.z - middle[2]]), -1), lat = asin(max(-1, min(1, n[1]))) / RAD, lon = facing + atan2(n[0], n[2]) / RAD;
      const d = inland(lon, lat), land = step(-.5, .7, d), coast = step(-7, -.5, d);
      // Deserts lie round the tropics, away from the sea; what is near the poles is white.
      const dry = step(12, 3, abs(abs(lat) - 23)) * step(1, 5, d) * .85, cold = step(62, 76, abs(lat));
      for (let j = 0; j < 3; j++) col[j] = mix(mix(sea[j], shoal[j], coast * .7), mix(mix(grass[j], sand[j], dry), snow[j], cold), land);
      s.gloss *= mix(1.5, .5, land);
    },
  });
  // The ring from pole to pole behind it, the two pivots, and the foot that goes down behind the table.
  const ring = radius + .085, arc = (t: number) => { const a = mix(-90, 90, t) * RAD; return from(turned([cos(a), sin(a), -.12]), ring); };
  add(roll(Array.from({ length: 17 }, (_, i) => [...arc(i / 16), .034, .026]), { out: p => unit([p[0] - middle[0], p[1] - middle[1], p[2] + .2]), n: 4, round: 16, square: 3 }), brass);
  for (const q of [-1, 1]) {
    const pole = turned([0, q, 0]);
    add(roll([.5, .62, .7].map(r => [...from(pole, r), .02, .02]), { n: 3, round: 12 }), brass);
    add(orb(from(pole, .7), [.042, .042, .042], 24, 16), brass);
  }
  const foot = from(turned([.42, -.9, -.12]), ring);
  add(roll(smooth([[...foot, .05, .05], [foot[0] - .03, foot[1] - .16, foot[2], .036, .036], [foot[0] - .05, foot[1] - .5, foot[2], .06, .06]], 4), { n: 3, round: 18 }), brass);
  // Pins: a drop of enamel on its point, with a white eye that looks at the viewer.
  for (const [lon, lat, colour, size] of [[-100, 34, '#f0b32a', 1], [-8, 14, '#d8372c', 1.12], [-58, -18, '#1fa06a', 1]] as [number, number, string, number][]) {
    const n = toward(lon, lat), at = from(n, radius + .012), up = unit([n[0] * .45, .9 + n[1] * .25, .34]), side = unit([up[1], -up[0], 0]), deep = unit([side[1] * up[2], -side[0] * up[2], side[0] * up[1] - side[1] * up[0]]);
    const front = deep[2] < 0 ? deep.map(v => -v) : deep, k = size;
    const rows = smooth([[.002, 0], [.03, .055], [.07, .125], [.098, .19], [.1, .235], [.085, .285], [.048, .322], [.001, .334]], 5);
    const on = (a: number, r: number, h: number) => [0, 1, 2].map(j => at[j] + (up[j] * h + (side[j] * cos(a) + front[j] * sin(a)) * r) * k);
    add(sheet(36, rows.length - 1, (u, _, __, j) => on(-u * 2 * PI, rows[j][0], rows[j][1]), true), { c: lin(colour), gloss: .7, power: 44, deep: .3, rim: 1.2, twoSided: true });
    const c = on(PI / 2, .088, .222);
    add(orb(c, [.046 * k, .046 * k, .03 * k], 24, 16), { c: lin('#fff8ea'), gloss: .4, power: 40, deep: .2 });
  }
  const zf = (x: number, y: number) => sqrt(max(0, radius ** 2 - (x - middle[0]) ** 2 - (y - middle[1]) ** 2));
  S.zf = zf; S.faceField = (x, y, z) => hypot(x - middle[0], y - middle[1], z - middle[2]) - radius;
  return { items, add, zf, face: S.faceField, eyes() {} };
}

/** It has no face, and so it knows only one use, the card (duel.ts). */
export const globe = {
  sculpt: globeHead, tall: 1, eye: {}, mouth: { lo: [] }, body: { w: .5, y: -.4 }, back: wall('#12314a', '#2f6f96'), pose: {},
  view: { cx: 0, cy: .4, side: 1.8 }, crop: { cx: 0, cy: .4, side: 1.5 },
} as unknown as Person;
