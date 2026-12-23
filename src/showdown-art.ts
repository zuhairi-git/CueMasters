// Showdown's cast: the twenty champions as poster portraits, the key art of each world and the icons of the
// powers and special balls. All of it is SVG built from strings, so it costs no download and stays sharp.
// The club, the arcade and the arena share one face, lit three ways; Toon Town has its own, in ink.
// A portrait is 240 x 280. Heads are drawn around their own origin, between the eyes, and placed afterwards.
import type { Experience } from './experience';
import type { Spell } from './magic';
import type { ShotPower, Special } from './showdown';

type Stop = [at: number, colour: string, opacity?: number];

/** Collects the gradients and clips of one drawing, under ids nobody else on the page has. */
function paints(id: string) {
  const found = new Map<string, string>();
  const define = (tag: string, attributes: string, inner: string) => {
    // The same paint asked for twice is defined once: its markup, without the name, is the key.
    const markup = `${attributes}>${inner}</${tag}>`;
    if (!found.has(markup)) found.set(markup, `<${tag} id="${id}-${found.size}"`);
    return `url(#${/id="([^"]+)"/.exec(found.get(markup)!)![1]})`;
  };
  const stops = (list: Stop[]) => list.map(([at, colour, opacity = 1]) =>
    `<stop offset="${at}" stop-color="${colour}"${opacity < 1 ? ` stop-opacity="${opacity}"` : ''}/>`).join('');
  return {
    /** Across the shape's own box; left to right unless told otherwise. */
    line: (list: Stop[], x1 = 0, y1 = 0, x2 = 1, y2 = 0) => define('linearGradient', ` x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`, stops(list)),
    glow: (list: Stop[], cx = .5, cy = .5, r = .5) => define('radialGradient', ` cx="${cx}" cy="${cy}" r="${r}"`, stops(list)),
    clip: (d: string) => define('clipPath', '', `<path d="${d}"/>`),
    defs: () => `<defs>${[...found].map(([markup, opening]) => opening + markup).join('')}</defs>`,
  };
}
type Paints = ReturnType<typeof paints>;

const n = (value: number) => String(Math.round(value * 10) / 10);
const fill = (d: string, colour: string, opacity = 1) => `<path d="${d}" fill="${colour}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
const ink = (d: string, colour: string, width: number, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
/** A shape whose inner outlines are holes. */
const pierced = (d: string, colour: string, opacity = 1) => `<path d="${d}" fill="${colour}" fill-rule="evenodd"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
const dot = (x: number, y: number, r: number, colour: string, opacity = 1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${colour}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
const oval = (x: number, y: number, rx: number, ry: number, colour: string, turn = 0) =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${colour}"${turn ? ` transform="rotate(${n(turn)} ${n(x)} ${n(y)})"` : ''}/>`;
const place = (x: number, y: number, body: string, scale = 1, turn = 0) =>
  `<g transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${n(turn)})` : ''}${scale === 1 ? '' : ` scale(${scale})`}">${body}</g>`;
/** One colour carried part of the way to another. */
function mix(from: string, to: string, share: number) {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return '#' + [1, 3, 5].map(at => Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * share).toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------------------------------------- the painted cast

/** Lit side, middle, shadow side, the deepest folds, lips. */
type Skin = [lit: string, mid: string, shade: string, deep: string, lip: string];
const porcelain: Skin = ['#ffe9d8', '#f2c8ab', '#c4866a', '#6e3a30', '#b8524f'];
const fair: Skin = ['#ffdfc4', '#e8b590', '#b57952', '#663626', '#a8514a'];
const tan: Skin = ['#fbd3a8', '#d9a271', '#a06a42', '#573120', '#96493c'];
const olive: Skin = ['#efc797', '#c69160', '#8a5a37', '#48291b', '#84402f'];
const brown: Skin = ['#c99468', '#96623f', '#623b25', '#2f1a12', '#74352c'];

interface Face {
  skin: Skin;
  /** Half widths of the cheekbones, the jaw and the chin, and where the chin ends. */
  shape: [cheek: number, jaw: number, chin: number, length: number];
  iris: string;
  /** 0 is wide open, 1 is shut; the second is the eye on the right. */
  lids: [number, number];
  /** Lashes with a flick at the end. */
  lashes?: boolean;
  /** Colour, thickness, how far the inner end drops, how high it arches; the last lifts the one on the right. */
  brow: [colour: string, thick: number, drop: number, arch: number, lift?: number];
  nose: number;
  mouth: 'set' | 'smirk' | 'smile' | 'grin';
  lip?: string;
  /** How deep the lines of the face run: 1 unless told otherwise. */
  age?: number;
  /** How far the features look to the side. */
  turn?: number;
}

function eyes(k: Paints, { skin, iris, lids, lashes, brow, age = 1 }: Face) {
  const [, , shade, deep] = skin;
  return [-1, 1].map((s, i) => {
    const up = 8.6 * (1 - lids[i]) - 1;
    const corner = lashes ? -2.4 : -.6;
    const lid = `M${s * 8} 2.2C${s * 11.5} ${n(-up)} ${s * 20} ${n(-up - 1.4)} ${s * 26.5} ${corner}`;
    const shape = `${lid}C${s * 23} 4.8 ${s * 14} 5.6 ${s * 8} 2.2Z`;
    const [colour, thick, drop, arch, lift = 0] = brow;
    const y = -11.5 - (s > 0 ? lift : 0);
    return oval(s * 17, -2.5, 15, 10.5, k.glow([[0, deep, .62], [.6, deep, .25], [1, deep, 0]]))
      + fill(shape, '#efe4da')
      + `<g clip-path="${k.clip(shape)}">` + dot(s * 17 + .6, .2, 5.3, mix(iris, '#0c0a12', .62)) + dot(s * 17 + .6, .6, 4.4, k.glow([[0, mix(iris, '#ffffff', .35)], [.75, iris], [1, mix(iris, '#0c0a12', .5)]], .5, .75, .7))
      + dot(s * 17 + .6, .2, 2.2, '#0d0a10') + ink(lid, '#1a0f14', 5, .3) + '</g>'
      + dot(s * 17 - 1.3, -1.7, 1.4, '#fff') + dot(s * 17 + 2.6, 2.2, .7, '#fff', .6)
      + ink(lid + (lashes ? `L${s * 29.6} -4.8` : ''), '#22131a', lashes ? 2.4 : 2.1)
      + ink(`M${s * 11} ${n(-up * .8 - 2.6)}Q${s * 19} ${n(-up - 4)} ${s * 27} ${corner - 3}`, deep, 1.2, .5)
      + ink(`M${s * 11} 6.6Q${s * 18} 9 ${s * 25} 5`, shade, 1.4, .55 * age)
      + fill(`M${s * 5.5} ${n(y + drop + thick * .2)}Q${s * 15} ${n(y - arch - thick * .5)} ${s * 30} ${n(y + 2)}Q${s * 16} ${n(y - arch + thick)} ${s * 6.5} ${n(y + drop + thick)}Z`, colour);
  }).join('');
}

function nose(k: Paints, { skin, nose: w }: Face) {
  const [lit, , shade, deep] = skin;
  return fill(`M2.5 -8C5 4 ${w * .5} 12 ${w} 18.5 ${w} 23 4 25 0 23.5 4.5 14 2 4 2.5 -8Z`, k.line([[0, shade, .75], [1, shade, .3]]))
    + ink('M-1.2 -2C-1.6 6 -1.4 11 -1 15', lit, 3, .55) + oval(-1, 18, 3.4, 2.4, k.glow([[0, lit, .95], [1, lit, 0]]))
    + ink(`M${-w} 17.5C${-w - 1.4} 21 ${-w} 23.6 ${-w * .55} 22.6C-2.5 25.4 2.5 25.4 ${w * .55} 22.6 ${w} 23.6 ${w + 1.4} 21 ${w} 17.5`, deep, 1.5, .6)
    + fill(`M${n(-w * .75)} 22.4Q${n(-w * .4)} 20.4 -1.6 23.4 -4 24.2 ${n(-w * .75)} 22.4ZM${n(w * .75)} 22.4Q${n(w * .4)} 20.4 1.6 23.4 4 24.2 ${n(w * .75)} 22.4Z`, deep, .75);
}

function mouth(k: Paints, { skin, mouth: kind, lip = skin[4], age = 1 }: Face) {
  const [lit, , shade, deep] = skin;
  const under = oval(1, 45.5, 9, 2.8, k.glow([[0, deep, .5 * age], [1, deep, 0]]));
  const upper = mix(lip, deep, .35);
  if (kind === 'grin') {
    return under + fill('M-15.5 30.5C-8 32.5 8 32 16.5 28.5 14 40 7 44 0 44S-13 40 -15.5 30.5Z', '#3a1218')
      + fill('M-14 31C-7 33 8 32.4 15 29.6 13.6 35 10 37 0 37.4S-12.6 35.6 -14 31Z', '#fbf3e8') + ink('M-6.6 32.8V36.6M-1 33V37M4.8 32.6V36.8M10 31.4V35.6', '#cdb9a8', .6)
      + fill('M-16 30.4C-9 28.4 -4 28 0 29.2 5 27.4 10 27 17 28.2 9 32.4 -7 33 -16 30.4Z', upper) + ink('M-12 38.4C-7 46 8 46 13 37', lip, 3)
      + ink('M-19 27.5C-20 30 -19 33 -17 34.5M19.5 25C21 28 20.5 31 18.5 33', deep, 1.5, .55 * age);
  }
  const lift = kind === 'smirk' ? 5 : kind === 'smile' ? 2.6 : -.6;
  const left = kind === 'smile' ? 31.6 : 34.4;
  const right = n(34 - lift);
  return under + fill(`M-13 ${left}C-7 30.6 -3 29.6 0 31.2 3.4 29.2 8 29.4 14 ${right} 6 35.8 -6 36.2 -13 ${left}Z`, upper)
    + fill(`M-11.5 ${left}C-6 42.6 7 42.4 12.5 ${right} 5 36.2 -4 36.6 -11.5 ${left}Z`, k.line([[0, mix(lip, lit, .4)], [1, lip]], 0, 0, .6, 1))
    + ink(`M-13.6 ${left}C-6 36.6 6 36 14.6 ${right}`, mix(deep, '#14060c', .4), 1.7)
    + ink(`M-6 38.4Q-2 39.6 2 38.4`, lit, 1.4, .5)
    + (lift > 1 ? ink(`M16.5 ${n(28 - lift)}Q19.5 ${n(32 - lift)} 17.5 ${n(36.5 - lift)}`, deep, 1.5, .55 * age) : '')
    + ink('M-16.5 25.5Q-19 29.5 -17.5 33', shade, 1.4, .5 * age);
}

/** The light that catches the right-hand edge of everything, and the one on the left where a world has two. */
type Rims = [right: string, left?: string];
const edge = (k: Paints, d: string, [right, left]: Rims, width: number) => ink(d, k.line([[0, right, 0], [.8, right, 0], [1, right, .85]]), width)
  + (left ? ink(d, k.line([[0, left, .95], [.2, left, 0], [1, left, 0]]), width) : '');

/** The bare head. `rims` is the light that catches the cheeks, `marks` what is painted on the skin. */
function head(k: Paints, face: Face, rims: Rims, marks = '') {
  const [w, j, c, h] = face.shape;
  const [lit, mid, shade, deep] = face.skin;
  const outline = `M${-w} -8C${-w} -38 ${n(-w * .62)} -54 0 -54S${w} -38 ${w} -8C${w} 8 ${w - 1} 18 ${j} 31 ${j - 5} 43 ${c} ${h} 0 ${h}S${5 - j} 43 ${-j} 31C${1 - w} 18 ${-w} 8 ${-w} -8Z`;
  const ear = (s: number) => fill(`M${s * (w - 2)} -5C${s * (w + 7)} -11 ${s * (w + 8)} 0 ${s * (w + 5)} 9 ${s * (w + 3)} 17 ${s * (w - 1)} 17 ${s * (w - 3)} 14Z`, s < 0 ? mid : shade)
    + ink(`M${s * (w + 3.5)} -2C${s * (w + 1)} 1 ${s * (w + 3)} 6 ${s * (w + .5)} 10`, deep, 1.4, .5);
  return ear(-1) + ear(1) + fill(outline, k.line([[0, mid], [.26, lit], [.55, mid], [1, shade]], 0, .1, 1, .35))
    + `<g clip-path="${k.clip(outline)}">`
    + fill(`M${w} -40C${w - 12} -26 ${w - 9} -8 ${w - 5} 4 ${w - 9} 14 ${w - 17} 22 ${w - 19} 32 ${w - 24} 44 10 50 -4 ${h}L${w + 6} ${h + 4}Z`, k.line([[0, shade, .75], [1, deep, .55]]))
    + fill(`M${-w} 8C${-w + 5} 18 ${-w + 12} 24 ${-w + 13} 34L-16 ${h}L${-w - 4} ${h}Z`, shade, .4 * (face.age ?? 1))
    + fill(`M${-w} -60H${w}V-6H${-w}Z`, k.line([[0, deep, .62], [.42, deep, .4], [1, deep, 0]], 0, 0, 0, 1))
    + oval(-w * .58, 14, 13, 9, k.glow([[0, face.skin[4], .34], [1, face.skin[4], 0]])) + oval(w * .55, 14, 11, 9, k.glow([[0, face.skin[4], .3], [1, face.skin[4], 0]]))
    + oval(-9, -22, 19, 10, k.glow([[0, lit, .55], [1, lit, 0]])) + oval(-w * .55, 6, 9, 5, k.glow([[0, lit, .7], [1, lit, 0]]), -18)
    + edge(k, outline, rims, 4.4)
    + '</g>'
    + `<g transform="translate(${face.turn ?? 0} 0)">` + marks + nose(k, face) + (face.lashes ? place(0, 5, mouth(k, face), .86) : mouth(k, face)) + eyes(k, face) + '</g>';
}

const neck = (k: Paints, skin: Skin, half = 18) => fill(`M${120 - half} 140H${120 + half}V188C${120 + half} 206 ${120 - half} 206 ${120 - half} 188Z`, k.line([[0, skin[1]], [.35, skin[1]], [.7, skin[2]], [1, skin[3]]]))
  + fill(`M${120 - half} 158C108 184 134 186 ${120 + half} 156V178C134 200 108 196 ${120 - half} 174Z`, skin[3], .55);

/** Shoulders and chest, `half` wide, with the slope of the shoulders set by `drop`. */
const chest = (half: number, drop = 0) => `M${120 - half} 284C${122 - half} ${246 + drop} ${128 - half} ${220 + drop} ${n(120 - half * .56)} ${206 + drop} ${n(120 - half * .34)} ${200 + drop * .6} 102 194 101 178H139C138 194 ${n(120 + half * .34)} ${200 + drop * .6} ${n(120 + half * .56)} ${206 + drop} ${112 + half} ${220 + drop} ${118 + half} ${246 + drop} ${120 + half} 284Z`;
/** A garment on that chest, lit from the left, with a line of light along the far shoulder. */
const garment = (k: Paints, d: string, colour: string, rims: Rims) =>
  fill(d, k.line([[0, mix(colour, '#ffffff', .1)], [.3, mix(colour, '#ffffff', .16)], [.6, colour], [1, mix(colour, '#07060c', .5)]], 0, 0, 1, .3))
  + edge(k, d, rims, 2.6);

/** A cue from its butt to its tip: a tapered stick with a wrapped grip, a ferrule and chalk on the tip. */
function cue(k: Paints, [x1, y1]: number[], [x2, y2]: number[], wood = '#d9a860', grip = '#2a1a16', chalk = '#4f8fd6', wide = 5) {
  const length = Math.hypot(x2 - x1, y2 - y1), l = (at: number, half: number) => `${n(at * length)} ${n(half)}`;
  const band = (a: number, b: number, colour: string) => { const wa = wide - a * wide * .55, wb = wide - b * wide * .55; return fill(`M${l(a, -wa)}L${l(b, -wb)}V${n(wb)}L${l(a, wa)}Z`, colour); };
  return `<g transform="translate(${n(x1)} ${n(y1)}) rotate(${n(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI)})">`
    + band(0, 1, wood) + band(0, .34, grip) + band(.34, .36, '#e9d9b4') + band(.94, .985, '#f4ecdc') + band(.985, 1, chalk)
    + fill(`M${l(0, -wide * .55)}L${l(1, -wide * .3)}L${l(1, 0)}L${l(0, -wide * .1)}Z`, '#fff', .38) + fill(`M${l(0, wide * .4)}L${l(1, wide * .15)}V${n(wide * .45)}L${l(0, wide)}Z`, '#000', .3) + '</g>';
}

/** A hand closed around something upright, the knuckles towards us. `sleeve` is the arm that brings it. */
function fist(k: Paints, x: number, y: number, skin: Skin, sleeve: string, [rim]: Rims, turn = 0, side = 1, cuff = '') {
  const finger = (i: number) => {
    const w = [25, 27, 26, 22][i], top = -21 + i * 10.4;
    return `<rect x="${n(-w / 2 - 1)}" y="${n(top)}" width="${w}" height="11.2" rx="5.4" fill="${k.line([[0, skin[0]], [.55, skin[1]], [1, skin[2]]])}" stroke="${skin[3]}" stroke-opacity=".55" stroke-width="1.1"/>`;
  };
  return place(x, y, `<g transform="scale(${side} 1)">`
    + fill('M2 -16C16 -18 22 -8 22 6 22 18 24 28 28 38L-2 44C-4 34 -6 28 -8 20Z', k.line([[0, skin[1]], [1, skin[2]]]))
    + fill('M-9 36C2 30 18 28 31 32 38 52 44 76 50 110H-14C-10 84 -12 58 -9 36Z', k.line([[0, mix(sleeve, '#ffffff', .18)], [.5, sleeve], [1, mix(sleeve, '#07060c', .45)]]))
    + (cuff ? fill('M-10 38C2 31 20 29 32 33L35 45C20 40 4 42 -11 49Z', cuff) : '') + ink('M31 33C38 52 44 76 49 108', rim, 2, .7)
    + [3, 2, 1, 0].map(finger).join('')
    + `<rect x="-6" y="-29" width="27" height="11" rx="5.5" transform="rotate(16 0 -24)" fill="${k.line([[0, skin[0]], [1, skin[1]]])}" stroke="${skin[3]}" stroke-opacity=".55" stroke-width="1.1"/>` + '</g>', 1, turn);
}

/** Strands laid along the hair: one path for the light ones, one for the dark. */
const strands = (light: string, dark: string, colour: string, width = 1.6) => ink(light, mix(colour, '#ffffff', .4), width, .55) + ink(dark, mix(colour, '#0a060a', .6), width, .5);
const hairPaint = (k: Paints, colour: string) => k.line([[0, mix(colour, '#ffffff', .12)], [.3, mix(colour, '#ffffff', .3)], [.55, colour], [1, mix(colour, '#0a060a', .55)]], 0, 0, 1, .4);

/** A plait along a curve of points: two rows of leaves folding over each other. */
const plait = (k: Paints, points: number[][], size: number, colour: string) => points.map(([x, y], i) => {
  const [px, py] = points[Math.max(0, i - 1)], [qx, qy] = points[Math.min(points.length - 1, i + 1)];
  const way = Math.atan2(qy - py, qx - px) * 180 / Math.PI;
  const leaf = (s: number) => `<ellipse cx="0" cy="${n(s * size * .42)}" rx="${n(size * .85)}" ry="${n(size * .5)}" transform="rotate(${s * 34})" fill="${s < 0 ? mix(colour, '#ffffff', .25) : colour}" stroke="${mix(colour, '#0a060a', .62)}" stroke-width="1"/>`;
  return place(x, y, leaf(1) + leaf(-1), 1, way);
}).join('');

interface Champion {
  face: Face;
  /** In place of the face, for a head nobody has seen bare. */
  mask?: (k: Paints, rims: Rims) => string;
  /** Leaning of the head, in degrees. */
  tilt?: number;
  /** Behind everything but the wall. */
  back?: (k: Paints, rims: Rims) => string;
  /** Behind the face, in the head's own space. */
  behind?: (k: Paints) => string;
  body: (k: Paints, rims: Rims) => string;
  /** On the skin, under the features: stubble, paint. */
  marks?: (k: Paints) => string;
  /** In front of the face, in the head's own space. */
  hair: (k: Paints, rims: Rims) => string;
  /** In front of everything: hands and what they hold. */
  front?: (k: Paints, rims: Rims) => string;
}

const figure = (k: Paints, who: Champion, rims: Rims) => {
  const inHead = (body: string) => place(120, 112, body, 1.18, who.tilt ?? 0);
  return (who.back?.(k, rims) ?? '') + (who.behind ? inHead(who.behind(k)) : '') + neck(k, who.face.skin, who.face.shape[1] > 29 ? 23 : 17)
    + who.body(k, rims) + inHead((who.mask?.(k, rims) ?? head(k, who.face, rims, who.marks?.(k))) + who.hair(k, rims)) + (who.front?.(k, rims) ?? '');
};

const gold = '#d9a94a';
const goldPaint = (k: Paints) => k.line([[0, '#fbe7ae'], [.45, '#d9a94a'], [1, '#7d5418']], 0, 0, 1, 1);

const club: Champion[] = [
  { // Aino Virtanen: ice-blonde, plaited like a crown, and never in a hurry.
    tilt: -3,
    face: { skin: porcelain, shape: [34, 25, 9, 51], iris: '#7fb0c8', lids: [.28, .28], lashes: true, brow: ['#a87f4a', 3.2, 3, 3], age: .3, nose: 6.4, mouth: 'set', lip: '#b8605e', turn: 2 },
    back: k => cue(k, [214, 300], [186, 20], '#e3bd7c', '#173c40'),
    behind: k => fill('M-38 6C-46 -44 -24 -66 0 -66S46 -44 38 6L30 30H-30Z', mix('#d8b26c', '#3a2010', .55)),
    body: (k, rims) => {
      const cloth = '#1d5a5c';
      return garment(k, chest(96, 4), '#efe4d0', rims)
        + fill('M101 176C108 190 132 190 139 176L146 204 120 214 94 204Z', '#f7efdf') + ink('M108 184 104 206M114 188 112 210M126 188 128 210M132 184 136 206', '#b7a488', 1.4, .8)
        + garment(k, 'M44 284C46 250 56 226 78 202L120 262 162 202C184 226 194 250 196 284Z', cloth, rims) + ink('M80 204 120 262 160 204', '#8fd0c8', 1.6, .55)
        + fill('M78 202 120 262 114 270 62 224ZM162 202 120 262 126 270 178 224Z', mix(cloth, '#000000', .28)) + dot(120, 276, 3.4, goldPaint(k))
        + dot(120, 209, 7.5, goldPaint(k)) + dot(120, 209, 4.6, '#2f7f8c') + dot(118.4, 207.4, 1.4, '#fff', .9);
    },
    hair: k => {
      const colour = '#e0bd78', paint = hairPaint(k, colour);
      const arc = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1.09 + i * .082); return [Math.cos(a) * 38, -20 + Math.sin(a) * 39]; });
      return fill('M4 -60C-30 -64 -45 -38 -39 8 -38 -6 -34 -18 -26 -26 -16 -34 -6 -40 4 -46Z', paint) + fill('M4 -60C32 -64 45 -40 39 8 38 -6 35 -20 27 -28 19 -36 11 -41 4 -46Z', paint)
        + strands('M0 -50C-18 -44 -30 -32 -35 -14M-4 -54C-24 -50 -36 -36 -38 -18M10 -50C22 -46 32 -34 35 -20', 'M-2 -47C-16 -41 -27 -31 -33 -18M14 -45C24 -39 31 -30 36 -12M8 -47C20 -42 28 -34 33 -24', colour)
        + plait(k, arc, 10, colour);
    },
    front: (k, rims) => plait(k, [[82, 172], [77, 184], [72, 197], [69, 210], [67, 223], [66, 236], [67, 248]], 13, '#e0bd78') + fill('M60 254H74L72 262H62Z', '#1d5a5c') + fill('M62 262C58 274 62 282 67 288 73 282 76 274 72 262Z', '#d8b26c')
      + fist(k, 202, 214, porcelain, '#efe4d0', rims, -5, 1, '#fff8ea') + `<g>${fill('M176 20 188 14 200 19 188 26Z', '#8cc0ee')}${fill('M176 20 188 26V40L177 33Z', '#4f8fd6')}${fill('M200 19 188 26V40L199 33Z', '#2c5f9e')}</g>`,
  },
  { // Elsa Lindqvist: copper bob, one eyebrow, and a dinner jacket that has won before.
    tilt: 4,
    face: { skin: fair, shape: [34, 24, 8, 50], iris: '#6f8f4a', lids: [.3, .22], lashes: true, brow: ['#7a3518', 3.4, 2.4, 4, 5], age: .3, nose: 6.2, mouth: 'smirk', lip: '#c22f3c', turn: -2 },
    back: k => cue(k, [-24, 246], [268, 96], '#c98a4a', '#5a1420', '#4f8fd6', 6),
    behind: k => fill('M-45 28C-52 -40 -28 -70 2 -70S52 -44 46 26C44 40 32 42 24 34H-24C-34 44 -44 42 -45 28Z', k.line([[0, '#a84a20'], [.4, '#6e2a12'], [1, '#34110a']])),
    body: (k, rims) => {
      const satin = k.line([[0, '#f4d48a'], [.4, '#c99a3e'], [1, '#6e4714']], 0, 0, .7, 1);
      return garment(k, chest(100, 2), '#1c1a24', rims) + fill('M101 170C108 200 114 226 120 262 126 226 132 200 139 170Z', k.line([[0, fair[1]], [.5, fair[1]], [1, fair[2]]]))
        + fill('M108 194C112 214 116 238 120 262 124 238 128 214 132 194 126 200 114 200 108 194Z', fair[2], .4)
        + fill('M100 178C88 188 78 196 70 202L82 216 74 222 118 286H122C116 244 108 206 100 178Z', satin) + fill('M140 178C152 188 162 196 170 202L158 216 166 222 122 286H118C124 244 132 206 140 178Z', satin)
        + ink('M100 180C108 208 116 246 120 280M140 180C132 208 124 246 120 280', '#fff0c0', 1.2, .6) + ink('M82 216 100 212M158 216 140 212', '#4a2f0c', 1.4, .7)
        + dot(120, 212, 4.4, '#c22f3c') + dot(118.6, 210.6, 1.3, '#fff', .8) + ink('M103 188C108 202 114 208 120 208S132 202 137 188', gold, 1.6)
        + fill('M172 236 192 230 194 240 175 246Z', '#c22f3c') + fill('M174 236 178 226 184 232 188 224 192 231Z', '#e0555e');
    },
    hair: k => {
      const paint = hairPaint(k, '#c2561f');
      return fill('M-39 -10C-50 12 -48 32 -38 44 -30 46 -25 36 -29 26 -35 14 -36 4 -33 -12ZM39 -16C51 10 49 32 40 44 31 47 26 36 30 24 36 12 36 0 33 -14Z', paint)
        + fill('M-40 4C-49 -36 -30 -70 4 -69 38 -68 50 -36 41 6 40 -8 37 -20 28 -29 8 -25 -14 -30 -20 -46 -22 -30 -36 -18 -40 4Z', paint)
        + strands('M-10 -60C0 -46 14 -38 30 -36M0 -64C12 -52 26 -46 36 -36M-24 -52C-34 -38 -40 -20 -42 0M-42 10C-45 22 -43 32 -38 38M41 12C44 22 43 32 40 38', 'M-18 -50C-8 -36 8 -30 26 -31M14 -64C28 -58 38 -46 42 -28M-20 -46C-26 -34 -34 -26 -38 -12M36 8C40 22 38 32 34 38', '#c2561f')
        + [-1, 1].map(s => ink(`M${s * 38} 40V48`, gold, 1.4) + fill(`M${s * 38} 46 ${s * 38 + 4} 54 ${s * 38} 62 ${s * 38 - 4} 54Z`, goldPaint(k))).join('');
    },
  },
  { // Magnus Holm: built like a harbour crane, gentle until the break.
    face: { skin: fair, shape: [38, 34, 16, 55], iris: '#5a7fa8', lids: [.34, .34], brow: ['#8a4c20', 6, 4.4, 1.6], nose: 8.6, mouth: 'set', turn: 1 },
    body: (k, rims) => garment(k, chest(130, -6), '#233a58', rims)
      + ink('M36 216C30 240 28 262 28 284M206 216C212 240 214 262 214 284', '#0e1a2c', 3, .7)
      + garment(k, 'M58 284C56 246 62 216 80 196L120 250 160 196C178 216 184 246 182 284Z', '#6b4426', rims) + ink('M81 198 120 250 159 198', '#d99a5a', 1.6, .6) + ink('M120 252V284', '#2f1a0e', 2)
      + dot(120, 264, 3.6, goldPaint(k)) + ink('M66 240H92M148 240H174', '#2f1a0e', 2, .7)
      + fill('M92 170C104 182 136 182 148 170L154 204C138 220 102 220 86 204Z', k.line([[0, '#3e5f88'], [.5, '#2a466a'], [1, '#101c30']])) + ink('M98 182 95 206M108 186 106 212M120 188V214M132 186 134 212M142 182 145 206', '#122036', 2, .7),
    hair: k => {
      const colour = '#b9702f', paint = hairPaint(k, colour);
      const beard = 'M-39 2C-42 26 -40 44 -28 60 -18 74 -8 80 0 80S18 74 28 60C40 44 42 26 39 2 36 16 32 24 22 27 12 22 6 23 0 26 -6 23 -12 22 -22 27 -32 24 -36 16 -39 2ZM-13 33C-8 30.6 8 30.4 13 33 11 41 -11 41 -13 33Z';
      return pierced(beard, paint)
        + strands('M-34 26C-32 44 -24 58 -14 68M-24 32C-22 48 -14 62 -6 72M-16 44C-12 56 -6 66 0 74M14 46C12 58 6 68 4 74M-20 28C-14 26 -8 26 -3 29', 'M-29 28C-28 44 -20 56 -10 68M-8 46C-6 58 -2 66 0 72M22 34C22 50 14 62 8 72M31 24C32 42 26 54 18 64M20 28C14 26 8 26 3 29', colour, 1.8)
        + fill('M-39 -2C-46 -44 -26 -68 2 -68S48 -44 39 -2C39 -14 36 -26 30 -34 14 -44 -14 -44 -30 -34 -36 -26 -39 -14 -39 -2Z', paint)
        + strands('M-26 -38C-22 -52 -12 -60 2 -62M-14 -42C-10 -54 0 -60 14 -60M2 -43C8 -54 18 -56 24 -52M-36 -20C-36 -34 -32 -46 -24 -54', 'M-20 -40C-16 -54 -6 -60 8 -61M-6 -43C0 -54 10 -58 20 -56M14 -42C20 -50 28 -48 32 -42M34 -24C36 -34 34 -44 28 -52', colour, 1.8);
    },
    front: (k, rims) => cue(k, [30, 300], [44, 8], '#c98f4c', '#1a2434', '#4f8fd6', 6.5) + fist(k, 38, 208, fair, '#233a58', rims, 3, -1, '#3e5f88'),
  },
  { // Lena Brandt: raven hair with one silver streak, collar up, counting angles.
    tilt: -2,
    face: { skin: porcelain, shape: [34, 26, 9, 53], iris: '#4f9a78', lids: [.44, .44], lashes: true, brow: ['#17121a', 3.8, 4.6, 3.4], age: .3, nose: 6.6, mouth: 'set', lip: '#6e1f33', turn: 3 },
    behind: k => fill('M-39 16C-46 -42 -26 -68 0 -68S46 -44 40 14L30 24H-32Z', '#0f0c14'),
    body: (k, rims) => {
      const leather = '#6b1d2c';
      return garment(k, chest(100, 6), leather, rims)
        + fill('M96 172C108 184 132 184 144 172L152 208 128 284H112L88 208Z', k.line([[0, '#2c2a36'], [.5, '#1b1922'], [1, '#0c0b11']])) + ink('M98 184C110 194 130 194 142 184', '#4a475a', 1.6, .7)
        + fill('M97 150C84 156 66 166 56 184L74 240 104 284H114C98 246 92 200 97 150Z', k.line([[0, '#a83a4c'], [.5, '#7a2434'], [1, '#3a0e18']], 0, 0, 1, .4))
        + fill('M143 150C156 156 174 166 184 184L166 240 136 284H126C142 246 148 200 143 150Z', k.line([[0, '#7a2434'], [.5, '#5a1624'], [1, '#2a0a12']], 0, 0, 1, .4))
        + ink('M56 184 74 240 104 284M97 152C92 200 98 246 114 282', '#e08a94', 1.4, .55) + ink('M184 184 166 240 136 284M143 150C156 156 174 166 184 184', rims[0], 2, .8)
        + ink('M44 224C40 244 38 264 38 284M60 214C76 222 78 250 90 284M196 224C200 244 202 264 202 284', '#2a0810', 2.4, .6) + [0, 1, 2].map(i => dot(82 + i * 9, 228 + i * 17, 2.2, '#d8d4dc')).join('');
    },
    hair: k => {
      const paint = k.line([[0, '#2c2734'], [.25, '#5a5468'], [.5, '#1c1822'], [1, '#0b090f']], 0, 0, 1, .5);
      return fill('M-39 6C-41 -14 -38 -30 -30 -40L-27 -28C-33 -20 -35 -8 -35 6ZM39 6C42 -14 40 -30 32 -40L28 -26C34 -18 36 -6 35 8Z', '#1a161f')
        + fill('M-32 -28C-40 -52 -18 -76 12 -72 38 -69 50 -44 44 -14 42 -2 41 2 39 6 39 -10 35 -22 26 -30 6 -28 -14 -34 -20 -44 -22 -38 -26 -32 -32 -28Z', paint)
        + fill('M-18 -50C-6 -42 14 -34 34 -26 40 -18 41 -8 40 2 46 -14 42 -30 30 -40 14 -46 -4 -52 -18 -50Z', '#cfd2dc') + ink('M-10 -49C8 -43 24 -36 34 -28 40 -20 41 -10 40 0', '#8c90a0', 1.2)
        + ink('M-12 -58C6 -56 26 -50 38 -34M-6 -64C14 -64 32 -56 41 -40M-22 -42C-24 -52 -18 -60 -8 -66', '#8a84a0', 1.6, .6);
    },
    front: (k, rims) => cue(k, [196, 300], [178, 26], '#8a4a3a', '#141018', '#4f8fd6') + fist(k, 189, 212, ['#4a4656', '#2c2936', '#17151d', '#050408', '#000000'], '#6b1d2c', rims, -4, 1, '#3a0e18'),
  },
  { // Sir Edmund Clarke: velvet, a monocle, and forty years without raising his voice.
    tilt: 2,
    face: { skin: fair, shape: [36, 28, 12, 54], iris: '#6a86a8', lids: [.5, .3], brow: ['#d8d4cc', 5.4, 3.4, 4, 4], nose: 8, mouth: 'smirk', turn: -1 },
    back: k => cue(k, [226, 300], [206, 24], '#a8683a', '#1d1014', '#4f8fd6', 5.5),
    behind: k => fill('M-42 14C-52 -34 -36 -68 0 -68S52 -36 42 14L34 26H-34Z', '#8c8a90'),
    body: (k, rims) => {
      const satin = k.line([[0, '#4a4656'], [.3, '#24212c'], [1, '#0d0b11']], 0, 0, 1, .7);
      return garment(k, chest(108, 0), '#7a1a34', rims) + fill('M100 176 120 214 140 176 152 200 120 284 88 200Z', '#f6efe2') + ink('M112 222V270M128 222V270', '#c4b8a4', 1.2)
        + fill('M101 176C84 184 66 194 58 208 66 236 88 262 116 286 112 246 100 210 101 176Z', satin) + fill('M139 176C156 184 174 194 182 208 174 236 152 262 124 286 128 246 140 210 139 176Z', satin)
        + ink('M58 208C66 236 88 262 116 285', '#a8a2b8', 1.4, .5) + ink('M182 208C174 236 152 262 124 285', rims[0], 1.6, .6)
        + fill('M120 206C108 194 92 194 90 202 88 212 92 220 98 220 106 219 114 214 120 210 126 214 134 219 142 220 148 220 152 212 150 202 148 194 132 194 120 206Z', k.line([[0, '#fbe7ae'], [.5, '#c9973c'], [1, '#6e4714']])) + ink('M98 200C106 204 112 208 118 209M142 200C134 204 128 208 122 209', '#6e4714', 1.4, .7) + `<rect x="114" y="200" width="12" height="15" rx="4" fill="#b9862f"/>`
        + fill('M176 232 200 224 203 236 180 243Z', '#f6efe2') + fill('M178 233 184 218 190 228 198 214 200 226Z', '#fffaf0') + dot(120, 246, 2.6, '#24212c') + dot(120, 264, 2.6, '#24212c')
        + ink('M36 238C44 232 52 236 50 244S36 250 38 260 54 262 52 252', '#a83452', 2, .6);
    },
    hair: k => {
      const colour = '#d5d2d0', paint = k.line([[0, '#c9c6c6'], [.3, '#ffffff'], [.6, '#c2bfc4'], [1, '#6f6d7a']], 0, 0, 1, .4);
      return fill('M-40 -6C-44 14 -44 28 -36 42 -28 38 -23 32 -25 26 -32 18 -35 6 -34 -8ZM40 -6C44 14 44 28 36 42 28 38 24 32 26 24 33 16 35 6 34 -8Z', paint)
        + fill('M-40 6C-58 -34 -40 -74 2 -73 44 -74 58 -36 41 6 41 -12 38 -26 32 -34 18 -48 -10 -50 -26 -40 -34 -30 -39 -14 -40 6Z', paint)
        + strands('M-24 -42C-28 -56 -14 -68 6 -68M-10 -46C-10 -58 6 -66 20 -62M-42 -16C-44 -36 -36 -50 -26 -58', 'M-16 -44C-18 -58 -4 -66 12 -66M4 -46C8 -58 22 -60 32 -52M20 -42C28 -50 38 -44 42 -32M-39 2C-44 -20 -40 -36 -32 -48M-37 8C-40 20 -38 30 -34 36M37 8C40 20 38 30 34 36', colour)
        + fill('M-1 25C-8 22 -14 24 -20 29 -26 33 -33 30 -34 23 -40 32 -32 40 -22 38 -12 37 -4 34 -1 30 2 34 10 37 20 38 30 40 38 32 32 23 31 30 24 33 18 29 12 24 6 22 -1 25Z', paint) + ink('M-6 27C-14 28 -20 36 -30 34M4 27C12 28 18 36 28 34', '#8f8c96', 1.2, .8)
        + `<circle cx="16.5" cy="1" r="14" fill="#e8f4ff" fill-opacity=".16" stroke="${goldPaint(k)}" stroke-width="2.6"/>` + ink('M8 -5C10 -9 14 -11 18 -11', '#fff', 1.8, .8) + ink('M29 8C40 26 44 48 40 74', gold, 1.3);
    },
  },
];

/** The club at dusk: walnut walls, a tall window on the city, and the lamp over the table. */
const clubRoom = (k: Paints, sky: [string, string], city: string, lights: string) =>
  fill('M0 0H240V280H0Z', k.line([[0, '#3a2418'], [.5, '#24150f'], [1, '#120a09']], 0, 0, 0, 1))
  + fill('M22 240V84C22 26 66 -6 120 -6S218 26 218 84V240Z', '#5a3a20') + fill('M28 240V84C28 32 70 0 120 0S212 32 212 84V240Z', k.line([[0, sky[0]], [.8, sky[1]]], 0, 0, 0, 1))
  + `<g clip-path="${k.clip('M28 240V84C28 32 70 0 120 0S212 32 212 84V240Z')}">` + fill(city, mix(sky[0], '#0a0a14', .45)) + ink(lights, '#ffd98a', 2.4, .8) + '</g>'
  + ink('M120 0V240M28 92H212M76 12V240M164 12V240M28 160H212', '#4a2e1a', 3.4) + ink('M118.6 0V240M28 90.8H212M74.6 14V240M162.6 14V240', '#a8743e', 1, .6)
  + fill('M0 0H240V280H0Z', k.glow([[0, '#ffc870', .55], [.5, '#f0963c', .18], [1, '#f0963c', 0]], .14, .1, .75)) + fill('M0 0H240V280H0Z', k.glow([[0, '#0a0508', 0], [.62, '#0a0508', 0], [1, '#0a0508', .75]], .5, .4, .78));

const clubRooms: ((k: Paints) => string)[] = [
  k => clubRoom(k, ['#1c3a5a', '#8fb4c0'], 'M20 240V150H40V132H48V120C48 108 66 108 66 120V132H74V150H90V240ZM56 112V96H58V112ZM150 240V170H166V140H172V128H176V140H182V120C182 100 206 100 206 120V240Z', 'M34 164V170M46 160V168M58 160V168M172 156V164M194 140V148M200 162V170'),
  k => clubRoom(k, ['#3a2a55', '#e08a5a'], 'M20 240V170H44V150H52V90H72V150H84V176H96V240ZM54 90 62 62 70 90ZM150 240V176H160L166 160 172 176H180V130L188 104 196 130V176H220V240Z', 'M60 104V112M62 128V136M188 142V150M206 186V192M34 180V186'),
  k => clubRoom(k, ['#1d3558', '#d89a6a'], 'M14 240V150L30 130 46 150V240ZM46 240V136L60 114 76 136V240ZM76 240V160L88 146 100 160V240ZM150 240V144L164 122 178 144V240ZM178 240V130L194 106 210 130V240Z', 'M28 156V164M56 142V150M66 142V150M164 150V158M188 138V146M200 138V146M194 162V170'),
  k => clubRoom(k, ['#232a48', '#b06a6a'], 'M20 240V170H34V150H92V170H100V240ZM40 240V176H48V240ZM60 240V176H68V240ZM182 240V110A10 10 0 1 1 188 110V240ZM184 92V40H186V92ZM150 240V180H176V240ZM194 240V166H220V240Z', 'M185 100V101M160 190V196M206 180V186M42 160H84'),
  k => clubRoom(k, ['#2a2f52', '#c98a5a'], 'M176 240V96H174V90H178L188 58 198 90H202V96H200V240ZM20 240V170H34V156H42V170H60V150H66V170H96V240ZM150 240V180H176V240ZM200 240V176H222V240Z', 'M34 184V190M52 184V190M78 184V190M160 194V200M210 190V196') + dot(188, 106, 8, '#ffe2a0') + ink('M188 106V101M188 106H192', '#3a2a20', 1.6),
];

// ----------------------------------------------------------------------------------------------- the pro tour

/** A tour shirt: the player's colour, a shoulder panel, piping, an open collar. */
const kit = (k: Paints, rims: Rims, half: number, colour: string, panel: string, trim: string, skin: Skin) => {
  const d = chest(half);
  return garment(k, d, colour, rims) + `<g clip-path="${k.clip(d)}">` + fill(`M${116 - half} 284V200L84 190 58 284ZM${124 + half} 284V200L156 190 182 284Z`, k.line([[0, mix(panel, '#ffffff', .15)], [1, mix(panel, '#05070c', .4)]]))
    + ink('M84 190 58 286M156 190 182 286', trim, 3) + ink('M96 196C92 226 92 250 98 284M152 214C150 240 154 262 150 284', mix(colour, '#05070c', .6), 3, .35) + '</g>' + edge(k, d, rims, 2.6)
    + fill('M100 168H140L132 200 121 232 108 200Z', k.line([[0, skin[1]], [.5, skin[1]], [1, skin[2]]])) + fill('M100 168H140L134 194C126 186 112 186 104 192Z', skin[3], .4)
    + fill('M99 172C92 178 88 184 86 192L108 214 121 234 120 216C110 202 104 188 99 172Z', mix(panel, '#ffffff', .12)) + fill('M141 172C148 178 152 184 154 192L132 214 121 234 120 216C130 202 136 188 141 172Z', panel)
    + ink('M86 192 108 214 121 234 132 214 154 192', trim, 1.8) + ink('M121 234V284', mix(colour, '#05070c', .5), 1.6, .8);
};

const tour: Champion[] = [
  { // Tom Hargreaves: a buzz cut, a nose that has met a door, and a towel for afterwards.
    tilt: -2,
    face: { skin: fair, shape: [39, 35, 18, 55], iris: '#6d8a94', lids: [.42, .34], brow: ['#5c3a22', 6, 5, 1.4], nose: 9.6, mouth: 'smirk', turn: 1 },
    marks: () => fill('M-39 6C-38 26 -34 48 0 58 34 48 38 26 39 6 34 22 26 26 16 26 8 24 -8 24 -16 26 -26 26 -34 22 -39 6Z', '#4a2a18', .5) + fill('M-15 26C-6 23 6 23 15 26 16 34 15 40 11 43 6 46 -6 46 -11 43 -15 40 -16 34 -15 26Z', '#e8b590', .55) + ink('M22 -19 27 -9', '#ffe6d4', 2.2, .9),
    body: (k, rims) => kit(k, rims, 128, '#1f7a52', '#1b2430', '#c9d3e0', fair)
      + fill('M100 170C80 180 66 190 60 206L52 284H88C88 250 96 216 112 200ZM140 170C160 180 174 190 180 206L188 284H152C152 250 144 216 128 200Z', k.line([[0, '#ffffff'], [.55, '#dfe6ee'], [1, '#8a97a8']])) + ink('M78 196C70 224 68 254 68 284M94 194C82 222 80 254 78 284M162 196C170 224 172 254 172 284M148 194C158 222 160 254 162 284', '#9aa7b8', 1.5, .8)
      + ink('M53 268H88M187 268H152', '#2fa36f', 5),
    hair: k => fill('M-39 -2C-44 -42 -28 -61 0 -61S44 -42 39 -2C38 -14 36 -22 32 -30 22 -39 10 -40 0 -40S-22 -39 -32 -30C-36 -22 -38 -14 -39 -2Z', k.line([[0, '#8a5c38'], [.35, '#a87448'], [.7, '#5c3a22'], [1, '#2c1a10']], 0, 0, 1, .5))
      + ink('M-30 -36L-28 -42M-20 -42L-18 -48M-10 -44L-9 -51M0 -44V-52M10 -44L11 -51M20 -42L22 -48M29 -37L32 -42M-26 -48L-23 -53M-6 -54L-5 -58M14 -52L16 -57', '#2c1a10', 1.3, .5),
    front: (k, rims) => cue(k, [130, 306], [226, 30], '#d9a860', '#14161c', '#4f8fd6', 6.5) + fist(k, 168, 226, fair, '#1f7a52', rims, 19, 1, '#c9d3e0'),
  },
  { // Rico Dela Cruz: the quickest hands on tour, and he knows you are watching them.
    tilt: 4,
    face: { skin: tan, shape: [36, 31, 13, 53], iris: '#5a3820', lids: [.28, .36], brow: ['#17110f', 5.6, 2, 3.4, 3], nose: 8.2, mouth: 'grin', lip: '#9c5a46', turn: -2, age: .6 },
    marks: () => pierced('M-36 4C-36 28 -30 51 0 53 30 51 36 28 36 4 33 22 26 29 17 27 8 24 -8 24 -17 28 -26 29 -33 22 -36 4ZM-17 30C-8 27 8 27 18 28 15 46 -13 47 -17 30Z', '#2a1c18', .34),
    body: (k, rims) => kit(k, rims, 100, '#1f6fc4', '#ffc83a', '#ffffff', tan) + ink('M103 190C108 212 114 224 121 226S132 212 138 190', '#f2cf74', 2.2) + fill('M121 224 126 232 121 240 116 232Z', goldPaint(k)),
    hair: k => {
      const colour = '#2a2026', paint = k.line([[0, '#5c4c5a'], [.35, '#3a2e38'], [1, '#0d090c']], 0, 0, 1, .6);
      return fill('M-36 4C-42 -18 -40 -34 -33 -42L-27 -30C-33 -22 -35 -8 -36 4ZM36 4C42 -18 40 -34 33 -42L28 -30C33 -22 35 -8 36 4Z', '#1c1519')
        + fill('M-33 -30C-48 -54 -30 -84 2 -82 14 -92 46 -82 46 -56 46 -44 40 -36 32 -30 20 -38 -8 -44 -22 -36 -28 -34 -31 -32 -33 -30Z', paint)
        + strands('M-26 -40C-32 -60 -14 -76 6 -74M-14 -42C-18 -58 0 -72 22 -70M2 -42C2 -56 16 -66 34 -62', 'M-20 -42C-26 -60 -8 -74 14 -72M-6 -43C-8 -58 10 -70 30 -66M12 -40C14 -52 26 -60 42 -52', colour, 2)
        + dot(-37, 14, 2.4, '#eaf6ff');
    },
    front: (k, rims) => {
      const finger = `<rect x="-14" y="-52" width="11.5" height="44" rx="5.6" fill="${k.line([[0, tan[0]], [.6, tan[1]], [1, tan[2]]])}" stroke="${tan[3]}" stroke-opacity=".5" stroke-width="1.1"/>`;
      return place(48, 226, finger, 1, 4) + fist(k, 50, 224, tan, '#1f6fc4', rims, 4, -1, '#ffc83a')
        + dot(44, 146, 26, k.glow([[0, '#fff3b8'], [.35, '#ffcf3a'], [.8, '#d18a12'], [1, '#8a5406']], .5, .5, .55)) + oval(40, 142, 10.5, 9.5, '#fffaf0', -14) + ink('M37.4 139.4 41 137V147', '#1b1620', 2.6) + oval(33, 131, 6, 3.6, '#fff', -34)
        + ink('M12 138C16 118 30 108 46 110M78 152C74 172 60 180 44 180', '#fff', 2.6, .75) + ink('M6 150C6 122 24 102 48 102M84 140C86 166 68 188 40 188', '#ffc83a', 1.8, .6);
    },
  },
  { // Khalid Al-Mansoori: reads the table once, and then reads you.
    face: { skin: olive, shape: [36, 30, 12, 53], iris: '#6a4424', lids: [.36, .36], brow: ['#17100e', 5.6, 4, 3.4, 2], nose: 8.4, mouth: 'set', turn: 0, age: .8 },
    marks: () => pierced('M-36 0C-36 28 -30 54 0 55 30 54 36 28 36 0 33 18 26 27 14 26.5 7 25 -7 25 -14 26.5 -26 27 -33 18 -36 0ZM-14 32C-6 29 6 29 14 32 13 41 -13 41 -14 32Z', '#17100e', .86),
    body: (k, rims) => kit(k, rims, 112, '#8a2748', '#efdcb4', '#e8c88a', olive),
    hair: k => fill('M-36 4C-41 -14 -40 -30 -34 -40L-28 -30C-33 -22 -35 -10 -36 4ZM36 4C41 -14 40 -30 34 -40L28 -30C33 -22 35 -10 36 4Z', '#241a17')
      + fill('M-32 -30C-42 -52 -26 -70 2 -71 30 -71 44 -52 33 -30 30 -36 27 -38 22 -39 8 -42 -12 -42 -22 -39 -27 -38 -30 -36 -32 -30Z', k.line([[0, '#4a3830'], [.4, '#2e211d'], [1, '#0c0706']], 0, 0, 1, .6))
      + strands('M-22 -46C-20 -58 -6 -66 10 -65M-8 -46C-4 -56 8 -62 22 -58', 'M-14 -46C-12 -58 2 -65 16 -62M8 -46C12 -54 22 -56 30 -50', '#3a2a24', 1.8),
    front: (k, rims) => cue(k, [-20, 243], [262, 236], '#c98f4c', '#1a1014', '#4f8fd6', 6.5) + fist(k, 50, 242, olive, '#8a2748', rims, 88, 1, '#e8c88a') + fist(k, 190, 238, olive, '#8a2748', rims, -92, -1, '#e8c88a'),
  },
  { // Li Wen: one ponytail, one glove, no wasted movement.
    tilt: 3,
    face: { skin: ['#ffe4c8', '#efc29a', '#bd8258', '#693a28', '#b0504a'], shape: [34, 25, 9, 50], iris: '#4a3020', lids: [.36, .36], lashes: true, brow: ['#1a1318', 3.6, 3, 2.6], nose: 6, mouth: 'set', lip: '#b8413f', turn: -3, age: .2 },
    behind: k => fill('M-8 -58C-40 -84 -86 -62 -92 -10 -96 24 -84 50 -100 76 -66 74 -52 44 -52 14 -52 -14 -40 -30 -18 -36Z', k.line([[0, '#4a3f4c'], [.5, '#1e171e'], [1, '#0d090d']], 0, 0, .7, 1)) + ink('M-20 -54C-54 -66 -78 -40 -82 -4 -84 24 -78 46 -86 66M-22 -46C-50 -52 -66 -28 -68 2 -68 28 -68 44 -78 62', '#7a6a7e', 1.8, .6) + fill('M-34 14C-42 -40 -26 -62 0 -62S42 -40 34 14Z', '#151015'),
    body: (k, rims) => garment(k, chest(94, 4), '#c22c3a', rims) + `<g clip-path="${k.clip(chest(94, 4))}">` + fill('M20 284V214L88 196 66 284ZM220 284V214L152 196 174 284Z', k.line([[0, '#2a2430'], [1, '#100c14']])) + ink('M88 196 66 286M152 196 174 286', '#ffd866', 3) + '</g>'
      + fill('M96 164C106 180 134 180 144 164L150 200C136 214 104 214 90 200Z', k.line([[0, '#e8505a'], [.5, '#c22c3a'], [1, '#6e1420']])) + ink('M90 200C104 214 136 214 150 200', '#ffd866', 2) + ink('M120 178V284', '#ffd866', 1.8) + fill('M117 214H123V226H117Z', '#ffe9a8'),
    hair: k => fill('M-34 8C-44 -36 -26 -65 2 -65S46 -36 35 8C35 -8 34 -20 26 -32 14 -44 -12 -44 -25 -32 -33 -22 -34 -8 -34 8Z', k.line([[0, '#4a3f4c'], [.35, '#2e2630'], [1, '#0d090d']], 0, 0, 1, .5))
      + strands('M-20 -40C-22 -52 -14 -58 -4 -60M28 -34C30 -46 20 -56 8 -60', 'M8 -44C10 -52 6 -58 0 -61', '#2e2630', 1.6)
      + fill('M-35 -26C-22 -42 22 -42 35 -26L36 -16C22 -32 -22 -32 -36 -16Z', k.line([[0, '#e8505a'], [.6, '#c22c3a'], [1, '#7a1826']])) + ink('M-35 -25C-22 -41 22 -41 35 -25', '#ffd866', 1.6)
      + ink('M-34 -12C-38 4 -36 16 -39 28M34 -12C38 4 36 14 38 24', '#1e171e', 2.4),
    front: (k, rims) => cue(k, [184, 300], [190, -6], '#e3bd7c', '#8a1420', '#4f8fd6', 5.5) + fist(k, 187, 204, ['#5a5464', '#2c2834', '#18151e', '#070509', '#000000'], '#c22c3a', rims, 1, 1, '#ffd866'),
  },
  { // Jack Monroe: world champion. The belt goes where he goes.
    tilt: -4,
    face: { skin: tan, shape: [37, 31, 13, 55], iris: '#5a7f94', lids: [.4, .4], brow: ['#3a2c26', 5, 3, 3.4, 4], nose: 8.6, mouth: 'smirk', turn: 2 },
    behind: k => fill('M-40 0C-56 -40 -34 -72 0 -72S56 -40 42 0C46 26 56 46 48 70L22 62H-22L-46 72C-56 46 -44 26 -40 0Z', k.line([[0, '#6a5244'], [.5, '#33251f'], [1, '#120c0a']])),
    marks: () => fill('M-37 2C-37 28 -30 52 0 56 30 52 37 28 37 2 34 20 26 26 15 26 7 24 -7 24 -15 26 -26 26 -34 20 -37 2Z', '#3a2820', .5) + fill('M-13 33C-6 30 6 30 14 29 12 40 -12 41 -13 33Z', '#d9a271', .7),
    body: (k, rims) => garment(k, chest(112), '#22202c', rims) + fill('M101 170 120 262 139 170Z', '#f2f0f6') + fill('M101 168H139L120 226Z', k.line([[0, tan[1]], [.5, tan[1]], [1, tan[2]]]))
      + fill('M100 168C82 178 68 186 60 200L70 226 62 232 114 286H120C112 250 104 208 100 168ZM140 168C158 178 172 186 180 200L170 226 178 232 126 286H120C128 250 136 208 140 168Z', k.line([[0, '#8a78e0'], [.45, '#5a48b0'], [1, '#2a2060']])) + ink('M60 200 70 226 62 232 114 286M180 200 170 226 178 232 126 286', '#cfc6ff', 1.6, .8)
      + star(158, 208, 7, '#ffd866') + star(166, 230, 4.6, '#ffffff'),
    hair: k => {
      const colour = '#54402f', paint = hairPaint(k, colour);
      return fill('M-37 0C-52 -40 -34 -74 2 -74 38 -74 54 -40 38 2 38 -14 36 -28 26 -38 8 -46 -12 -46 -24 -38 -34 -28 -36 -14 -37 0Z', paint)
        + fill('M-36 -14C-46 6 -40 28 -48 52 -52 62 -58 66 -62 66 -44 72 -34 56 -34 36 -34 20 -36 6 -34 -12ZM36 -14C48 6 42 28 50 52 54 62 58 64 62 64 46 72 36 56 36 36 36 20 38 6 34 -12Z', paint)
        + strands('M-24 -44C-24 -58 -8 -68 8 -68M-8 -46C-6 -58 8 -66 22 -62M-42 -4C-40 20 -44 40 -48 54M42 -2C44 20 44 38 50 52', 'M-16 -46C-16 -60 0 -68 14 -66M6 -46C10 -56 22 -60 32 -54M-38 4C-38 28 -40 46 -46 60M38 6C40 28 42 46 48 58', colour, 2)
        + ink('M-30 -40C-34 -56 -20 -68 -4 -70M-39 -6C-37 16 -40 34 -43 48', '#d8d2cc', 2.6, .85)
        + `<g transform="rotate(2)">` + fill('M-30 1C-31 -4 -8 -5 -5 0 -4 12 -10 18 -18 18 -26 18 -30 10 -30 1ZM30 1C31 -4 8 -5 5 0 4 12 10 18 18 18 26 18 30 10 30 1Z', k.line([[0, '#3a2414', .92], [.6, '#c9742c', .74], [1, '#ffcf7a', .6]], 0, 0, .2, 1)) + ink('M-30 1C-31 -4 -8 -5 -5 0 -4 12 -10 18 -18 18 -26 18 -30 10 -30 1ZM30 1C31 -4 8 -5 5 0 4 12 10 18 18 18 26 18 30 10 30 1ZM-5 1Q0 -3 5 1M-30 0 -39 -3M30 0 39 -3', '#e8c26a', 1.8) + ink('M-26 10 -18 0M12 14 24 0', '#fff', 2.4, .4) + '</g>';
    },
    front: (k, rims) => fill('M20 214C40 196 66 190 88 196L70 290H4Z', k.line([[0, '#4a2a1c'], [.5, '#7a4a30'], [1, '#2a160e']])) + place(48, 240, `<ellipse rx="38" ry="31" fill="${goldPaint(k)}" stroke="#5c3a0c" stroke-width="2"/><ellipse rx="30" ry="23.5" fill="${k.glow([[0, '#fff0b8'], [.7, '#d9a94a'], [1, '#8a5c1c']], .4, .35, .8)}" stroke="#7d5418" stroke-width="1.6"/>` + star(0, -1, 15, '#8a5c1c') + star(-.8, -2.2, 14, '#fff3c4') + dot(-34, 0, 2.6, '#c8202f') + dot(34, 0, 2.6, '#c8202f') + dot(0, 27.4, 2.6, '#7fd0ff') + dot(0, -27.4, 2.6, '#7fd0ff'), 1, -16)
      + cue(k, [214, 300], [206, 20], '#f0e6d2', '#0e1014', '#4f8fd6', 5.5) + fist(k, 209, 220, tan, '#22202c', rims, -2, 1, '#8a78e0'),
  },
];

function star(x: number, y: number, r: number, colour: string) {
  const points = Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (i / 5 - .5), q = i % 2 ? r * .44 : r; return `${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)}`; });
  return fill(`M${points.join('L')}Z`, colour);
}

/** The arena before the final: floodlights, a slash of the host's colour, its skyline and the crowd. */
function floodlit(k: Paints, accent: string, second: string, city: string) {
  const crowd = Array.from({ length: 46 }, (_, i) => dot((i * 53) % 244, 176 + (i * 29) % 66, 2 + i % 4 * .8, [accent, '#dfe9ff', second][i % 3], .1 + i % 5 * .07)).join('');
  const lamps = [14, 34, 54, 186, 206, 226].map(x => dot(x, 13, 6, '#fff', .95) + dot(x, 13, 16, k.glow([[0, '#eaf4ff', .7], [1, '#eaf4ff', 0]]))).join('');
  return fill('M0 0H240V280H0Z', k.line([[0, mix(second, '#0a1120', .62)], [.55, '#101a2c'], [1, '#070b14']], 0, 0, .3, 1))
    + fill('M150 0H214L96 280H20Z', k.line([[0, accent, .9], [1, accent, .35]], 0, 0, 0, 1)) + fill('M226 0H236L118 280H106Z', accent, .5) + fill('M132 0H140L6 280H-6Z', '#fff', .22)
    + fill(city, '#0b1322', .82) + crowd
    + fill('M34 6-30 280H110ZM206 6 130 280H270Z', k.line([[0, '#eaf4ff', .3], [1, '#eaf4ff', 0]], 0, 0, 0, 1)) + fill('M0 6H68V20H0ZM172 6H240V20H172Z', '#141c2a') + lamps
    + oval(120, 110, 110, 120, k.glow([[0, accent, .3], [1, accent, 0]]));
}
const arenas: ((k: Paints) => string)[] = [
  k => floodlit(k, '#3fbf86', '#c9d3e0', 'M0 280V150H18V96H30V150H40V72H54V150H66V180H176V140L190 128V110H200V128L214 140V60H228V140H240V280Z'),
  k => floodlit(k, '#ffc83a', '#2a7fd6', 'M0 280V130H22V90H48V160H62V180H180V120H204V74H222V140H240V280Z') + fill('M30 200C34 160 30 130 24 112L28 111C38 132 40 164 38 200ZM26 112C10 98 -4 102 -14 114 0 108 14 108 26 114 20 122 14 132 14 142 20 128 26 120 28 114 40 116 48 124 52 136 52 120 42 110 30 110 38 100 48 96 58 98 48 88 32 94 26 112Z', '#0b1322'),
  k => floodlit(k, '#c23a62', '#e8c88a', 'M0 280V140C0 110 10 80 18 60 28 80 36 110 36 140V170H50V200H176V150C176 110 188 70 198 46 210 70 220 110 220 150V120H240V280Z'),
  k => floodlit(k, '#e8404e', '#ffb03a', 'M0 280V120H16V80L26 70 36 80V120H52V190H184V180L200 120V60H204V34H207V60H211V120L226 180H240V280Z') + dot(205.5, 110, 15, '#0b1322') + dot(205.5, 66, 9, '#0b1322'),
  k => floodlit(k, '#8a78f0', '#ffb03a', 'M0 280V120H24V70H50V160H64V200H178V110H196V50H224V130H240V280Z') + star(30, 48, 17, '#ffd866') + star(210, 40, 13, '#ffd866'),
];

// ----------------------------------------------------------------------------------------------- the arcade

const cyan = '#7fd3e3', pink = '#e79ac6', amber = '#f2c879', mint = '#9be3b4', violet = '#c3b6ff';
/** Skin after midnight: the same tones with the blue of the room in them. */
const night = (skin: Skin) => skin.map((tone, i) => mix(tone, '#2b2758', [.2, .34, .5, .5, .3][i])) as Skin;
/** A tube of light: a wide faint line under a thin one. */
const tube = (d: string, colour: string, width = 2, strength = 1) => ink(d, colour, width * 3.6, .16 * strength) + ink(d, colour, width, .92 * strength);
/** Dark cloth with a lit seam, for a room where only the seams show. */
const cloak = (k: Paints, d: string, colour: string, rims: Rims) => garment(k, d, colour, rims) + `<g opacity=".25">${edge(k, d, rims, 7)}</g>`;

const arcade: Champion[] = [
  { // Vex: half a head of hair and all of the nerve.
    tilt: 5,
    face: { skin: night(porcelain), shape: [34, 24, 8, 50], iris: '#7fd3e3', lids: [.34, .26], lashes: true, brow: ['#a85f8c', 3.6, 3.4, 4, 4], nose: 6, mouth: 'smirk', lip: '#c25f92', turn: -2, age: .2 },
    behind: k => fill('M20 -50C52 -60 66 -20 58 14 54 36 62 48 70 58 48 60 36 46 34 20Z', k.line([[0, '#9a5486'], [1, '#3c2348']])),
    marks: () => fill('M-30 8H-22V12H-30ZM-26 14H-18V18H-26Z', cyan, .7),
    body: (k, rims) => cloak(k, chest(98, 4), '#232845', rims) + fill('M101 170C106 200 112 220 120 240 128 220 134 200 139 170Z', k.line([[0, night(porcelain)[1]], [1, night(porcelain)[2]]])) + fill('M101 170H139C136 184 126 190 118 190 110 190 104 184 101 170Z', '#1a1838', .5)
      + fill('M99 150C84 158 62 168 48 190L66 246 104 288H118C102 246 96 200 99 150ZM141 150C156 158 178 168 192 190L174 246 136 288H122C138 246 144 200 141 150Z', k.line([[0, '#3a4170'], [.5, '#262c4e'], [1, '#141830']]))
      + tube('M48 190 66 246 104 286M99 154C96 200 102 246 116 284', pink, 1.8) + tube('M192 190 174 246 136 286M141 154C144 200 138 246 124 284', cyan, 1.8)
      + ink('M102 186C110 194 130 194 138 186', '#141830', 6) + [106, 113, 120, 127, 134].map((x, i) => dot(x, 188 + [0, 3, 4, 3, 0][i], 2, '#c9d6ee')).join('')
      + pierced('M58 226H62V222H66V218H78V222H82V226H86V238H82V234H78V238H66V234H62V238H58ZM66 224V228H70V224ZM74 224V228H78V224Z', amber),
    hair: k => {
      const colour = '#d583b4';
      return fill('M-34 6C-43 -20 -38 -48 -12 -58L-6 -40C-22 -36 -30 -20 -34 6Z', '#4a2f58') + ink('M-36 -14 -28 -22M-36 -24 -25 -33M-32 -36 -19 -43M-38 -4 -31 -12', pink, 1.1, .45)
        + fill('M-18 -40C-34 -72 -8 -100 26 -92 62 -84 74 -44 58 -8 52 8 54 24 64 36 42 34 32 16 34 -4 30 -22 16 -34 -18 -40Z', k.line([[0, '#f0b4d6'], [.35, colour], [.7, '#94549a'], [1, '#4a3478']], 0, 0, 1, .8))
        + strands('M-14 -46C-20 -70 2 -86 26 -80M-4 -42C-6 -62 14 -76 36 -68M12 -36C16 -52 32 -58 46 -48M40 -30C48 -14 44 4 46 18', 'M-10 -43C-16 -64 6 -80 30 -74M4 -39C4 -54 22 -66 42 -58M24 -32C30 -42 42 -42 52 -30M36 -20C42 -4 38 12 48 26', colour, 2)
        + tube('M-41 18V30M-41 34V38', cyan, 2.2);
    },
    front: (k, rims) => lightCue(k, [34, 304], [62, 14], cyan) + fist(k, 46, 214, night(porcelain), '#2f3560', rims, 7, -1, '#4a5488'),
  },
  { // DJ Kilo: drops the needle, then the eight.
    tilt: -4,
    face: { skin: night(brown), shape: [37, 31, 13, 54], iris: '#6a4a30', lids: [.3, .3], brow: ['#1a1428', 5.4, 2.4, 3.4, 3], nose: 9.4, mouth: 'grin', turn: 1, age: .6 },
    behind: k => [-34, -24, -13, -2, 9, 20, 31].map((a, i) => place(a * .7, -44, `<rect x="-6.5" y="-38" width="13" height="46" rx="6.4" fill="${k.line([[0, '#5a4a78'], [.45, '#352b52'], [1, '#1a1630']])}" stroke="#15122a" stroke-width="1.2"/>` + ink('M-4 -28H4M-4 -20H4M-4 -12H4', '#15122a', 1.2, .6), 1, a * 1.7 + (i % 2) * 4)).join(''),
    marks: () => pierced('M-37 4C-37 28 -30 53 0 55 30 53 37 28 37 4 33 20 27 25 16 25 7 23 -7 23 -16 25 -27 25 -33 20 -37 4ZM-18 30C-8 26 8 26 19 28 17 44 -15 45 -18 30Z', '#1a1428', .8),
    body: (k, rims) => cloak(k, chest(118), '#2e2550', rims) + fill('M84 178C70 184 64 196 66 210 88 236 152 236 174 210 176 196 170 184 156 178 146 206 94 206 84 178Z', k.line([[0, '#5a4690'], [.5, '#3d3068'], [1, '#1d1838']])) + tube('M66 210C88 236 152 236 174 210', pink, 1.8)
      + ink('M104 222V250M136 222V252', amber, 2.6) + place(120, 256, `<rect x="-30" y="-14" width="60" height="38" rx="5" fill="#1a1c34"/>` + tube('M-27 -14H27Q30 -14 30 -11V24H-30V-11Q-30 -14 -27 -14Z', amber, 1.8) + `<rect x="-20" y="-6" width="40" height="15" rx="7" fill="#2c2f52"/>` + dot(-11, 1.5, 5, '#e8ecf6') + dot(11, 1.5, 5, '#e8ecf6') + dot(-11, 1.5, 2, '#1a1c34') + dot(11, 1.5, 2, '#1a1c34')),
    hair: k => fill('M-37 2C-42 -36 -26 -60 0 -60S42 -36 37 2C36 -12 34 -24 28 -33 16 -42 -16 -42 -28 -33 -34 -24 -36 -12 -37 2Z', k.line([[0, '#4a3d6c'], [.5, '#2a2244'], [1, '#141026']]))
      + ink('M-45 0C-50 -48 -28 -70 0 -70S50 -48 45 0', '#171a30', 11) + ink('M-46 -4C-49 -48 -28 -72 0 -72S49 -48 46 -4', amber, 2, .9) + ink('M-40 -30C-34 -54 -18 -64 0 -65', '#fff2d2', 2, .4)
      + [-1, 1].map(s => `<rect x="${s < 0 ? -58 : 38}" y="-16" width="20" height="42" rx="9" fill="${k.line([[0, '#4a4f7c'], [.5, '#2a2e50'], [1, '#15182c']])}"/>` + tube(`M${s * 57} -4V14`, amber, 2.6) + fill(`M${s * 40} -14C${s * 34} -6 ${s * 34} 16 ${s * 40} 24Z`, '#15182c')).join(''),
    front: (k, rims) => lightCue(k, [226, 300], [204, 16], pink) + fist(k, 214, 216, night(brown), '#3d3068', rims, -5, 1, '#5a4690'),
  },
  { // Nova Ray: sees the line before the balls stop rolling.
    tilt: -3,
    face: { skin: night(tan), shape: [35, 25, 9, 51], iris: '#7fc8a0', lids: [.3, .3], lashes: true, brow: ['#7a8ab0', 3.4, 2.4, 3.4], nose: 6.4, mouth: 'smile', lip: '#c2688a', turn: 2, age: .2 },
    behind: k => fill('M-44 40C-54 -40 -34 -72 0 -72S54 -40 44 40L30 48C24 40 -24 40 -30 48Z', k.line([[0, '#6a78a8'], [.5, '#3a4470'], [1, '#1c2240']])),
    body: (k, rims) => cloak(k, chest(98, 4), '#7d87ad', rims) + fill('M94 172C106 184 134 184 146 172L152 200C136 214 104 214 88 200Z', k.line([[0, '#4a5488'], [1, '#1c2240']])) + tube('M88 200C104 214 136 214 152 200', mint, 1.8) + tube('M120 208V284', mint, 1.6)
      + fill('M22 240C40 226 62 214 88 204L106 222C80 236 58 256 46 284H22Z', '#2a3054', .85) + tube('M46 284C58 256 80 236 106 222', mint, 1.5, .8) + star(166, 238, 12, mint) + star(166, 238, 6, '#2a3054'),
    hair: k => {
      const colour = '#a9b6dc', paint = k.line([[0, '#8e9cc8'], [.28, '#dfe6f8'], [.55, colour], [1, '#4f5b8c']], 0, 0, 1, .3);
      return fill('M-36 -20C-50 0 -46 30 -42 46 -34 48 -28 44 -28 36 -34 20 -36 4 -33 -16ZM36 -20C50 0 46 30 42 46 34 48 28 44 28 36 34 20 36 4 33 -16Z', paint)
        + fill('M-37 -16C-50 -44 -30 -74 0 -74S50 -44 37 -16C20 -22 -20 -22 -37 -16Z', paint) + strands('M-26 -22C-32 -46 -20 -62 -4 -68M-10 -24C-14 -46 -6 -60 4 -68M22 -24C28 -42 20 -58 8 -66M-39 6C-39 20 -38 30 -36 42', 'M-18 -23C-24 -46 -12 -62 0 -68M6 -24C8 -46 6 -58 2 -68M30 -21C38 -40 28 -58 12 -68M38 4C41 20 40 32 38 42', colour, 1.6)
        + fill('M-42 -11C-20 -17 20 -17 42 -11L40 11C24 15 10 12 0 7 -10 12 -24 15 -40 11Z', k.line([[0, mint, .5], [.5, '#4a9a86', .26], [1, mint, .42]])) + tube('M-42 -11C-20 -17 20 -17 42 -11L40 11C24 15 10 12 0 7 -10 12 -24 15 -40 11Z', mint, 1.6) + ink('M-34 5 -22 -10M-28 8 -16 -9', '#eefaf4', 2, .5)
        + fill('M-48 -13H-39V13H-48ZM39 -13H48V13H39Z', '#2a3054') + tube('M-43.5 -6V6M43.5 -6V6', mint, 2);
    },
    front: (k, rims) => lightCue(k, [-14, 282], [262, 196], mint) + fist(k, 66, 257, night(tan), '#7d87ad', rims, 72, 1, '#dfe6f8') + fist(k, 190, 219, night(tan), '#5f6a96', rims, -104, -1, '#a9b6dc'),
  },
  { // Glitch: nobody has seen the face. The mask is having a good time.
    tilt: 4,
    face: { skin: night(fair), shape: [36, 28, 12, 52], iris: cyan, lids: [0, 0], brow: ['#000000', 1, 0, 0], nose: 7, mouth: 'set' },
    behind: k => fill('M-54 60C-66 -10 -58 -84 4 -88 62 -84 66 -10 54 60Z', k.line([[0, '#4d4488'], [.45, '#342d62'], [1, '#17142e']])),
    body: (k, rims) => cloak(k, chest(112), '#342d62', rims) + fill('M70 186C64 206 88 238 120 240 152 238 176 206 170 186 158 210 82 210 70 186Z', '#211c42') + tube('M98 226V262M142 226V256', violet, 2.2) + dot(98, 266, 3.4, violet) + dot(142, 260, 3.4, violet)
      + [[30, 236, 30, cyan], [38, 243, 16, pink], [176, 228, 34, pink], [186, 236, 22, cyan], [70, 262, 20, violet], [150, 270, 30, cyan]].map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="3.4" fill="${c}" opacity=".7"/>`).join(''),
    mask: (k, rims) => {
      const shell = 'M-38 -34C-26 -46 26 -46 38 -34 42 -8 40 20 28 42 18 54 -18 54 -28 42 -40 20 -42 -8 -38 -34Z';
      const pixels = (rows: string[], x: number, y: number, size: number) => rows.map((row, j) => [...row].map((cell, i) => cell === '#' ? `M${n(x + i * size)} ${n(y + j * size)}h${size - .7}v${size - .7}h${.7 - size}Z` : '').join('')).join('');
      const grin = pixels(['#..........#', '##.#.##.#.##', '.##########.', '..#.##.##...'], -25.2, 16, 4.2);
      const sight = pixels(['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], -29, -19, 4.6) + pixels(['#####', '#...#', '#.#.#', '#...#', '#####'], 6, -19, 4.6);
      return fill(shell, k.line([[0, '#3a4070'], [.3, '#1c2040'], [1, '#0f1226']], 0, 0, 1, .7)) + `<g clip-path="${k.clip(shell)}">` + ink('M-40 -30H40M-40 -24H40M-40 -18H40M-40 -12H40M-40 -6H40M-40 0H40M-40 6H40M-40 12H40M-40 18H40M-40 24H40M-40 30H40M-40 36H40M-40 42H40', '#8a94d0', .8, .16) + '</g>'
        + place(-2.6, .8, fill(sight + grin, pink, .75)) + place(2.6, -.8, fill(sight + grin, '#5fb6cc', .8)) + fill(sight + grin, '#eef4fb')
        + edge(k, shell, rims, 3) + ink('M-26 -34C-14 -39 4 -39 14 -37', '#dfe6ff', 2.6, .4)
        + `<g>${[[-52, -8, 24, 5, cyan], [30, -28, 26, 4, pink], [34, 22, 22, 5, cyan], [-56, 28, 26, 4, pink]].map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity=".85"/>`).join('')}</g>`;
    },
    hair: (k, rims) => {
      const hood = 'M-54 62C-70 -6 -60 -86 4 -90 64 -86 70 -6 54 62 44 58 34 54 28 48 44 24 48 -14 38 -36 22 -52 -22 -52 -38 -36 -48 -14 -44 24 -28 48 -34 54 -44 58 -54 62Z';
      return fill(hood, k.line([[0, '#5a509c'], [.3, '#4a4186'], [.6, '#2f2958'], [1, '#17142e']], 0, 0, 1, .4)) + edge(k, hood, rims, 3) + tube('M-29 49C-45 24 -49 -14 -39 -37 -22 -53 22 -53 39 -37 49 -14 45 24 29 49', violet, 1.6)
        + ink('M4 -88V-54M-34 -70C-30 -62 -26 -56 -24 -52M42 -70C38 -62 34 -56 32 -50', '#17142e', 2, .7);
    },
    front: (k, rims) => lightCue(k, [212, 304], [224, 22], violet) + fist(k, 214, 218, ['#5a6296', '#363c66', '#1e2240', '#0f1226', '#0f1226'], '#342d62', rims, 2, 1, '#5a509c'),
  },
  { // The Operator: runs the building, the scoreboard and, some nights, the player.
    face: { skin: night(fair), shape: [35, 28, 11, 56], iris: '#c99a50', lids: [.42, .42], brow: ['#6a6486', 4.4, 5, 2.6], nose: 7.6, mouth: 'set', turn: 0, age: 1 },
    back: () => [56, 74, 92].map((r, i) => `<circle cx="120" cy="108" r="${r}" fill="none" stroke="${[amber, violet, amber][i]}" stroke-width="${[2.4, 1.4, 1.8][i]}" stroke-dasharray="${['74 14', '4 9', '110 34'][i]}" opacity="${[.85, .6, .5][i]}" transform="rotate(${[-20, 0, 60][i]} 120 108)"/>`).join(''),
    body: (k, rims) => cloak(k, chest(114, -6), '#1d2038', rims) + fill('M100 172 120 210 140 172 150 200 120 286 90 200Z', '#5b628c') + fill('M113 200H127L124 216 132 268 120 286 108 268 116 216Z', k.line([[0, '#d6a858'], [.5, '#a87c3a'], [1, '#5c4226']])) + fill('M112 196H128L125 210H115Z', '#c2964c')
      + fill('M97 128C78 142 60 162 54 190L76 238 112 286H118C100 246 90 196 97 128ZM143 128C162 142 180 162 186 190L164 238 128 286H122C140 246 150 196 143 128Z', k.line([[0, '#3c4270'], [.5, '#262a4a'], [1, '#12152a']])) + tube('M97 130C78 143 60 163 54 190L76 238 112 284M143 130C162 143 180 163 186 190L164 238 128 284', amber, 1.7)
      + tube('M30 284V246L46 230V214M210 284V246L194 230V214M44 284V256L58 242', violet, 1.4, .7) + dot(46, 212, 3, violet) + dot(194, 212, 3, violet),
    marks: () => tube('M-34 -26H-24L-18 -34V-44M-36 -14H-30M20 -48V-36L28 -28H36', amber, 1.3, .9) + dot(-18, -45, 1.8, amber) + dot(20, -49, 1.8, amber),
    hair: k => fill('M-30 -40C-20 -54 14 -56 26 -44 14 -49 -16 -48 -30 -40Z', '#fff', .12)
      + `<circle cx="17" cy="0" r="13.5" fill="${k.glow([[0, amber, .5], [.7, '#c08a3c', .3], [1, amber, .14]])}"/>` + tube('M3.5 0A13.5 13.5 0 1 1 30.5 0 13.5 13.5 0 1 1 3.5 0M17 -13.5V-8M17 13.5V8M30.5 0H25', amber, 1.8) + ink('M30 -4 39 -7M3.5 -2 -1 -3', amber, 1.8)
      + `<rect x="-45" y="-9" width="11" height="24" rx="5" fill="#262a4a"/>` + tube('M-39.5 -3V9', cyan, 2) + ink('M-40 13C-40 32 -32 42 -18 42', '#4a5080', 3) + dot(-16, 41.6, 3.6, '#262a4a') + dot(-16, 41.6, 1.7, cyan),
    front: (k, rims) => lightCue(k, [30, 304], [22, 20], amber) + fist(k, 27, 226, ['#4a4f7c', '#2e3358', '#191c36', '#0c0e1e', '#0c0e1e'], '#262a4a', rims, -2, -1, '#3c4270'),
  },
];

/** The arcade's cue: a dark stick with a tube of light for a shaft. */
function lightCue(k: Paints, from: number[], to: number[], colour: string) {
  const part = (share: number) => `${n(from[0] + (to[0] - from[0]) * share)} ${n(from[1] + (to[1] - from[1]) * share)}`;
  return cue(k, from, to, '#3a4068', '#14172a', colour, 6) + tube(`M${part(.4)}L${part(.93)}`, colour, 2.6) + ink(`M${part(.42)}L${part(.9)}`, '#eef4fb', 1, .8);
}

/** A district after dark: a horizon, a floor of light, and its landmark drawn in tubes. */
function district(k: Paints, colour: string, dusk: string, landmark: string) {
  return fill('M0 0H240V280H0Z', k.line([[0, '#10132a'], [.55, mix(dusk, '#14172e', .45)], [.72, mix(dusk, '#14172e', .15)], [1, '#0e1022']], 0, 0, 0, 1))
    + dot(120, 96, 78, k.line([[0, mix(colour, dusk, .35), .5], [1, dusk, .1]], 0, 0, 0, 1)) + ink('M40 100H200M44 114H196M50 128H190M60 142H180', '#14172e', 3, .8)
    + landmark + fill('M0 196H240V280H0Z', '#11142a') + ink('M0 196H240M0 210H240M0 230H240M0 258H240M120 196-60 280M120 196 0 280M120 196 60 280M120 196V280M120 196 180 280M120 196 240 280M120 196 300 280', mix(colour, '#1a1e3c', .5), 1.3, .8)
    + fill('M0 0H240V280H0Z', k.glow([[0, '#0b0d1c', 0], [.65, '#0b0d1c', 0], [1, '#0b0d1c', .7]], .5, .42, .8));
}
const districts: ((k: Paints) => string)[] = [
  k => district(k, pink, '#54346c', tube('M36 28A52 52 0 1 1 35.9 28M36 80 20 196M36 80 52 196M36 28V132M-16 80H88M0 43 73 117M73 43 0 117', cyan, 1.8, .7) + [[36, 28], [88, 80], [73, 43], [73, 117], [0, 43], [0, 117]].map(([x, y]) => `<rect x="${x - 6}" y="${y - 4}" width="12" height="9" rx="3" fill="#171b2e" stroke="${amber}" stroke-width="1.6"/>`).join('') + tube('M176 40H188V28H212V40H224V64H212V52H188V64H176Z', amber, 1.8, .7)),
  k => district(k, amber, '#5e2c4c', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const h = [60, 104, 78, 130, 92, 110, 146, 84, 120, 70][i]; return tube(`M${8 + i * 25} 196V${196 - h}`, i % 2 ? pink : amber, 5, .5); }).join('')),
  k => district(k, mint, '#285a50', tube('M-10 20 250 150M250 20-10 150M-10 70 250 190M250 70-10 190', mint, 1.6, .6) + [28, 212].map(x => fill(`M${x - 12} 196C${x - 18} 160 ${x - 6} 146 ${x - 7} 128 ${x - 10} 104 ${x + 10} 104 ${x + 7} 128 ${x + 6} 146 ${x + 18} 160 ${x + 12} 196Z`, '#1d2440') + tube(`M${x - 12} 196C${x - 18} 160 ${x - 6} 146 ${x - 7} 128 ${x - 10} 104 ${x + 10} 104 ${x + 7} 128 ${x + 6} 146 ${x + 18} 160 ${x + 12} 196M${x - 7} 134H${x + 7}`, cyan, 1.8, .7)).join('')),
  k => district(k, violet, '#2c4478', tube('M10 196V70H46V196M46 196V112H70V196M176 196V96H200V196M200 196V52H232V196M216 52V28', violet, 1.8, .7) + ink('M18 86H38M18 104H38M18 122H38M54 126H62M184 112H192M208 70H224M208 90H224M208 110H224M54 146H62M184 134H192', cyan, 2.4, .5) + tube('M20 40 44 28 68 40 44 52ZM44 28V52', pink, 1.6, .6)),
  k => district(k, amber, '#3a3a80', [6, 34, 182, 210].map((x, i) => `<rect x="${x}" y="${[70, 40, 48, 84][i]}" width="24" height="160" fill="#171b34"/>` + tube(`M${x} 196V${[70, 40, 48, 84][i]}H${x + 24}V196`, i % 2 ? amber : violet, 1.6, .7) + [0, 1, 2, 3, 4].map(j => dot(x + 7, 100 + j * 18, 2.2, (i + j) % 3 ? amber : cyan, .8) + ink(`M${x + 13} ${100 + j * 18}H${x + 19}`, violet, 1.8, .6)).join('')).join('')),
];

// ----------------------------------------------------------------------------------------------- Toon Town

const line = '#1b0f52';
/** Everything inside is outlined in ink; `flat` lets a patch of colour or a highlight go without. */
const inked = (body: string, width = 5) => `<g stroke="${line}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
const flat = (body: string) => `<g stroke="none">${body}</g>`;
const faint = (opacity: number, body: string) => `<g stroke="none" opacity="${opacity}">${body}</g>`;
/** Small things carry a finer line. */
const fine = (width: number, body: string) => `<g stroke-width="${width}">${body}</g>`;
/** A shape in one colour with one hard-edged shadow down its right-hand side. */
const cel = (k: Paints, d: string, colour: string, from = .68) => fill(d, colour) + flat(fill(d, k.line([[0, line, 0], [from, line, 0], [from, line, .2], [1, line, .2]], 0, .15, 1, .5)));
/** A cartoon eye with a heavy lid of skin; `slant` makes it scheme. */
function peeper(k: Paints, x: number, y: number, r: number, iris: string, skin: string, lid: number, slant: number, look = 0) {
  const ball = `M${x - r} ${y}A${r} ${n(r * 1.3)} 0 1 1 ${x + r} ${y} ${r} ${n(r * 1.3)} 0 1 1 ${x - r} ${y}Z`;
  const top = y - r * 1.4 + lid * r * 2.6;
  return fill(ball, '#fffdf5') + `<g clip-path="${k.clip(ball)}">` + flat(oval(x + look, y + 3, r * .64, r * .74, iris) + oval(x + look, y + 3, r * .38, r * .46, line) + dot(x + look - r * .2, y - r * .2, r * .22, '#fff'))
    + fill(`M${x - r - 6} ${y - r * 2.4}H${x + r + 6}V${n(top + slant)}L${x - r - 6} ${n(top - slant)}Z`, skin) + '</g>' + fill(ball, 'none');
}
/** A cartoon hand around a stick. */
const mitt = (x: number, y: number, colour: string, turn = 0) => place(x, y, fill('M-17 -16C-8 -24 14 -24 18 -12 22 2 20 18 10 24 -4 28 -16 24 -18 12Z', colour) + ink('M-17 -5H1M-18 5H1M-17 15H0', line, 4) + fill('M-12 -18C-16 -28 -4 -32 4 -26L16 -18C16 -8 4 -10 -2 -14Z', colour), 1, turn);
const candy = (from: number[], to: number[], colour: string, stripe: string) => {
  const d = `M${from.join(' ')}L${to.join(' ')}`;
  return ink(d, line, 17) + ink(d, colour, 9) + `<path d="${d}" stroke="${stripe}" stroke-width="9" stroke-dasharray="8 16" stroke-linecap="butt"/>` + ink(`M${to.join(' ')}l.1 .1`, '#3b8cf0', 9);
};
const grin = (x: number, y: number, w: number, tilt = 0) => place(x, y, fill(`M${-w} -8C${-w * .4} 2 ${w * .4} 2 ${w} -10 ${w * .9} 18 ${w * .3} 24 0 24S${-w * .9} 18 ${-w} -8Z`, '#8a1f4a') + flat(fill(`M${-w + 5} -3C${-w * .4} 6 ${w * .4} 6 ${w - 5} -5 ${w - 8} 6 ${w * .4} 11 0 11S${-w + 8} 7 ${-w + 5} -3Z`, '#fff') + oval(0, 19, w * .4, 4, '#ff7a94')) + ink(`M${-w - 5} -11Q${-w} -9 ${-w + 2} -5M${w + 5} -14Q${w} -12 ${w - 2} -7`, line, 4), 1, tilt);
const blush = (x1: number, x2: number, y: number) => faint(.5, oval(x1, y, 12, 8, '#ff6b8b') + oval(x2, y, 12, 8, '#ff6b8b'));
const rays = (colour: string, x = 120, y = 110, reach = 300) => flat(fill(Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `M${x} ${y}L${n(x + Math.cos(a) * reach)} ${n(y + Math.sin(a) * reach)} ${n(x + Math.cos(a + .26) * reach)} ${n(y + Math.sin(a + .26) * reach)}Z`; }).join(''), colour));

/** Each of Toon Town's champions is two drawings: the figure, and the hands with what they hold. */
const toons: ((k: Paints) => [figure: string, hands: string])[] = [
  k => { // Sandy Shores: queen of the boardwalk, zinc on her nose.
    const skin = '#f7b483', hair = '#ffd55a';
    return [cel(k, 'M120 34C58 20 26 70 40 116 14 142 20 176 38 192 20 214 34 250 62 250L180 250C210 248 222 214 202 192 224 172 224 142 200 116 214 70 182 20 120 34Z', hair, .8)
      + cel(k, 'M12 290C14 240 50 220 98 212V184H142V212C190 220 226 240 228 290Z', skin) + cel(k, 'M54 290C60 262 62 240 70 218L88 214C96 236 144 236 152 214L170 218C178 240 180 262 186 290Z', '#ff4d5e') + star(120, 262, 17, '#fff')
      + ink('M92 214C100 240 112 246 118 250M148 214C142 232 134 240 128 246', line, 3.4) + cel(k, 'M68 122C66 76 92 62 120 62S174 76 172 122C172 162 150 194 120 194S68 162 68 122Z', skin, .74) + blush(82, 158, 150)
      + peeper(k, 94, 120, 18, '#2fa6c4', skin, .24, 4, 3) + peeper(k, 146, 120, 18, '#2fa6c4', skin, .24, -4, -3) + ink('M76 110 69 104M79 101 74 94M164 110 171 104M161 101 166 94', line, 4)
      + ink('M78 92Q92 80 108 90M132 82Q150 70 164 84', '#c98a1e', 7) + fill('M111 139Q120 128 129 139 131 149 120 150 109 149 111 139Z', '#ff9a72') + ink('M76 148 92 152M164 146 148 151', line, 9) + ink('M76 148 92 152M164 146 148 151', '#fffdf5', 4.4)
      + grin(121, 168, 26, -4) + cel(k, 'M62 112C48 66 76 38 122 38 168 38 192 66 178 112 172 88 158 78 140 76 116 74 96 68 90 58 90 80 70 88 62 112Z', hair) + flat(ink('M100 48C84 52 74 64 72 78M112 48C126 58 146 60 160 68', '#fff3b0', 5))
      + place(120, 52, fill('M-6 2C-10 -22 -44 -26 -50 -6 -52 12 -34 22 -26 28 -16 24 -6 16 -6 2ZM6 2C10 -22 44 -26 50 -6 52 12 34 22 26 28 16 24 6 16 6 2ZM-6 0Q0 -6 6 0', '#7b3ff0') + flat(ink('M-42 -4 -34 -12M-32 8 -20 -8M16 -4 24 -12M26 10 38 -8', '#d9b8ff', 5)), 1, -5),
    candy([192, 300], [214, 30], '#fffdf5', '#ff8f6b') + mitt(198, 232, skin, 5)];
  },
  k => { // Coco Bongo: a toucan with a coconut for a crash helmet.
    const coat = '#5b3fc4';
    return [fill('M150 60C176 30 204 34 214 22 214 48 206 58 194 64 210 62 222 66 230 60 224 82 204 90 180 90Z', '#ff4d5e')
      + cel(k, 'M20 296C18 232 60 196 120 194S224 232 222 296Z', coat) + fill('M72 296C74 244 96 216 124 214S172 246 172 296Z', '#ffe066')
      + [[62, 214], [84, 226], [108, 233], [134, 233], [158, 226], [180, 214]].map(([x, y], i) => place(x, y, fill('M0 -13C10 -13 13 -4 9 2 15 8 8 16 0 12 -8 16 -15 8 -9 2 -13 -4 -10 -13 0 -13Z', ['#ff5a8a', '#fffdf5', '#ff9233'][i % 3]) + flat(dot(0, 1, 3.4, '#ffd23f')), 1, i * 20)).join('')
      + cel(k, 'M70 130C64 74 94 48 136 48S208 80 204 134C200 182 168 208 134 208S74 178 70 130Z', coat) + fill('M92 122C92 94 108 84 122 88 134 78 166 78 180 96 196 118 188 168 150 186 118 188 92 160 92 122Z', '#fffdf5')
      + flat(oval(112, 118, 22, 24, '#7fe0f0') + oval(162, 116, 24, 26, '#7fe0f0')) + peeper(k, 112, 116, 16, '#ff9233', '#7fe0f0', .3, 5, -2) + peeper(k, 162, 114, 18, '#ff9233', '#7fe0f0', .16, -6, -4)
      + ink('M94 92 122 100M146 92 180 80', line, 7)
      + cel(k, 'M160 158C130 186 90 192 58 206 64 224 116 224 150 202 168 190 172 170 160 158Z', '#e0561f') + cel(k, 'M166 150C160 126 120 126 88 134 46 142 16 168 14 206 14 222 24 230 34 224 44 204 70 196 104 190 142 184 168 172 166 150Z', '#ff9233', .86) + fill('M40 160C24 172 14 188 14 206 14 222 24 230 34 224 38 214 46 208 56 203 42 192 38 176 40 160Z', '#33255c') + flat(fill('M60 156C84 142 120 136 146 142 120 144 86 152 66 166Z', '#ffd98a') + fill('M96 136 108 133 118 187 104 190Z', '#ff5a3e'))
      + ink('M150 168C162 172 172 164 172 154', line, 5) + cel(k, 'M66 92C62 44 96 18 140 20S214 54 208 94C180 72 100 70 66 92Z', '#a0623a') + ink('M66 92C100 70 180 72 208 94', '#ffe9c4', 5) + ink('M66 96C100 75 180 77 208 98', line, 3.4) + ink('M96 46 104 38M120 36 132 34M154 40 164 46M102 60 112 54M176 58 184 66M134 52 146 52', '#6e3d1e', 4.4)
      + [[34, '#ff4d5e'], [78, '#3b8cf0']].map(([x, c]) => cel(k, `M${+x - 24} 252L${+x - 18} 296H${+x + 18}L${+x + 24} 252Z`, String(c)) + `<ellipse cx="${x}" cy="252" rx="24" ry="9" fill="#ffe9c4"/>`).join(''),
    candy([204, 304], [222, 96], '#ffd23f', '#39ad50') + fill('M194 226C214 214 232 226 228 246 224 262 204 266 194 256 184 246 184 234 194 226Z', '#4a32a8') + ink('M190 238 208 236M192 248 208 246', line, 4)];
  },
  k => { // Dusty Dan: more hat than man, and more moustache than hat.
    const skin = '#f0a878', tache = '#d9601f';
    return [cel(k, 'M4 296C6 234 60 208 120 206S234 234 236 296Z', '#3b6fc4') + cel(k, 'M4 296C6 242 40 220 76 212L98 296ZM236 296C234 242 200 220 164 212L142 296Z', '#8c4a2f') + star(188, 256, 21, '#ffd23f') + flat(dot(188, 256, 5, '#fff3b0')) + cel(k, 'M66 194C96 212 146 212 174 194L186 218C160 232 146 236 124 262 102 236 78 230 54 218Z', '#e0314b') + flat([[86, 214], [110, 220], [136, 222], [158, 212], [124, 240]].map(([x, y]) => dot(x, y, 3.6, '#fff')).join(''))
      + cel(k, 'M62 96C58 150 62 176 78 196 92 214 148 214 162 196 178 176 182 150 178 96Z', skin, .76) + faint(.45, fill('M64 140C66 170 72 190 84 202 100 212 140 212 156 202 168 190 174 170 176 140 160 170 80 170 64 140Z', '#b0683e')) + blush(80, 160, 142)
      + peeper(k, 94, 122, 16, '#5a8a3a', skin, .48, 6, 2) + peeper(k, 146, 122, 16, '#5a8a3a', skin, .4, -6, -2) + ink('M76 106 110 116M164 104 130 116', tache, 9) + ink('M72 132 64 128M74 138 66 138M168 132 176 128M166 138 174 138', line, 3.4)
      + cel(k, 'M108 122C104 138 96 146 104 156 112 164 130 164 138 156 146 146 136 138 132 122Z', '#ff9a72', .7) + flat(oval(112, 146, 5, 4, '#ffd0b4'))
      + ink('M136 186 196 172', line, 7) + ink('M136 186 196 172', '#ffe08a', 3) + ink('M106 194Q122 200 138 190', line, 5)
      + cel(k, 'M120 160C106 150 84 152 72 166 60 180 40 180 30 166 28 192 50 208 78 204 98 202 112 192 120 180 128 192 142 202 162 204 190 208 212 192 210 166 200 180 180 180 168 166 156 152 134 150 120 160Z', tache) + ink('M112 168C96 164 82 178 66 186M128 168C144 164 158 178 174 186M106 178C96 180 88 190 74 194M134 178C144 180 152 190 166 194', '#8c3510', 3.4)
      + cel(k, 'M58 92C62 50 68 18 96 14 108 12 112 22 120 22S132 12 144 14C172 18 178 50 182 92Z', '#a0623a') + fill('M60 74C96 62 144 62 180 74L182 92C146 82 94 82 58 92Z', '#ffd23f') + star(120, 76, 10, '#ff4d5e') + cel(k, 'M-6 72C-2 56 20 60 40 76 80 94 160 94 200 76 220 60 242 56 246 72 246 100 184 116 120 116S-6 100 -6 72Z', '#b9743f') + flat(ink('M8 74C40 98 90 104 128 103', '#e0a468', 5)),
    candy([30, 300], [16, 74], '#ffd98a', '#e0314b') + mitt(24, 214, '#c98a4a', -4)];
  },
  k => { // Frosty Fran: snowball first, handshake later.
    const skin = '#ffd0b8', hair = '#f0fbff';
    return [cel(k, 'M52 178 26 194 38 166 8 164 34 140 6 120 40 112 18 82 54 86 44 48 78 64 84 20 110 48 132 8 146 48 178 26 178 64 212 52 196 86 228 92 202 116 234 136 204 144 230 172 196 168 206 200 176 182Z', hair)
      + cel(k, 'M10 296C12 240 56 216 120 214S228 240 230 296Z', '#7b5cf0') + ink('M120 240V290', '#fffdf5', 7) + dot(120, 262, 5, '#ffd23f') + cel(k, 'M64 118C62 74 90 60 120 60S178 74 176 118C176 164 152 200 120 200S64 164 64 118Z', skin, .74) + blush(80, 160, 144)
      + peeper(k, 95, 128, 19, '#7b5cf0', skin, .28, 7, 4) + peeper(k, 145, 128, 19, '#7b5cf0', skin, .28, -7, -4) + ink('M74 102 108 110M166 102 132 110', '#4d7fc4', 7) + ink('M75 118 67 112M165 118 173 112', line, 4) + ink('M115 153Q121 157 126 152', '#e0707c', 5)
      + grin(120, 172, 26, 3) + flat(fill('M103 173 111 175 106 185Z', '#fff'))
      + cel(k, 'M50 184C84 206 156 206 190 184 204 200 202 220 188 230 150 246 90 246 52 230 38 220 36 200 50 184Z', '#ff5a8a') + flat(fill('M76 196 94 200 88 240 70 235ZM112 202H130L130 242H110ZM148 200 166 195 172 235 154 239Z', '#fffdf5')) + cel(k, 'M66 226 98 236 90 292H52Z', '#ff5a8a') + flat(fill('M62 248 95 254 93 268 58 262Z', '#fffdf5')) + ink('M50 184C84 206 156 206 190 184M52 230C90 246 150 246 188 230', line, 5)
      + cel(k, 'M60 112 66 84 80 98 88 66 104 88 116 58 130 86 146 62 156 94 170 78 180 112C174 74 150 52 120 52S66 74 60 112Z', hair)
      + cel(k, 'M62 92C50 124 52 158 66 186 74 156 70 124 78 96ZM178 92C190 124 188 158 174 186 166 156 170 124 162 96Z', hair)
      + ink('M58 78C80 58 160 58 182 78', line, 21) + ink('M58 78C80 58 160 58 182 78', '#ff9233', 11) + cel(k, 'M74 52C84 38 156 38 166 52 176 70 168 88 154 88 138 88 130 78 120 78S102 88 86 88C72 88 64 70 74 52Z', '#ffd23f', .7) + flat(fill('M84 58C92 50 148 50 156 58 160 70 156 78 150 78 138 78 132 68 120 68S102 78 90 78C84 78 80 70 84 58Z', '#ff7a5e') + ink('M92 72 104 56M108 66 114 57', '#ffe0c4', 5)),
    candy([32, 300], [22, 66], '#fffdf5', '#4d9be6') + mitt(27, 214, '#ff5a8a', -4) + mitt(204, 242, '#ff5a8a', 10) + dot(206, 194, 26, '#fff') + flat(fill('M188 206C200 216 222 212 230 198 230 212 218 220 206 220 198 220 190 214 188 206Z', '#a9d4f7') + dot(196, 184, 3, '#cfe8ff') + dot(210, 194, 3, '#cfe8ff'))];
  },
  k => { // Commander Zoom: the jaw arrives first, then the ship.
    const skin = '#f5b98a', suit = '#fffdf5';
    return [ink('M58 50 38 22M182 50 202 22', line, 6) + dot(38, 20, 9, '#ff4d5e') + dot(202, 20, 9, '#ff4d5e') + cel(k, 'M4 296C4 236 54 208 120 206S236 236 236 296Z', suit) + fill('M4 296C6 256 26 232 56 220L74 296ZM236 296C234 256 214 232 184 220L166 296Z', '#ff9233') + dot(120, 112, 98, '#8fd6ff') + faint(.6, dot(120, 112, 95, '#5a49c9')) + cel(k, 'M78 202H162V226H78Z', skin)
      + cel(k, 'M74 98C74 66 94 54 120 54S166 66 166 98C166 118 176 130 178 150 180 184 156 206 120 206S60 184 62 150C64 130 74 118 74 98Z', skin, .76) + blush(76, 164, 140) + ink('M116 199Q120 192 124 199', line, 4)
      + peeper(k, 97, 116, 16, '#3b8cf0', skin, .34, 5, 3) + peeper(k, 145, 116, 16, '#3b8cf0', skin, .2, -5, -2) + ink('M80 94 112 102M130 90Q146 76 164 88', '#a86a14', 8) + fill('M112 136C114 126 128 126 131 136 132 146 111 146 112 136Z', '#ff9a72')
      + grin(121, 164, 37, -3) + fine(2.4, star(154, 163, 9, '#fff'))
      + cel(k, 'M72 96C58 58 78 32 112 40 118 22 160 20 172 46 178 64 172 84 166 98 164 84 158 76 148 72 124 80 96 76 86 70 76 78 74 86 72 96Z', '#ffd23f') + flat(ink('M86 58C92 46 106 46 114 50M126 42C138 34 154 40 158 50', '#fff3b0', 5))
      + `<circle cx="120" cy="112" r="98" fill="none"/>` + ink('M40 92C46 62 64 42 86 32M37 112V108M194 152C188 166 180 176 170 184', '#fff', 8, .85)
      + cel(k, 'M36 208C80 232 160 232 204 208L212 230C160 256 80 256 28 230Z', '#ffd23f') + flat([54, 86, 120, 154, 186].map((x, i) => dot(x, [226, 235, 238, 235, 226][i], 5, '#e08a1e')).join('')) + cel(k, 'M120 250 144 258C144 278 134 290 120 296 106 290 96 278 96 258Z', '#7453e6') + fine(3, star(120, 274, 11, '#ffd23f')),
    candy([206, 300], [228, 90], '#9df3ff', '#7453e6') + mitt(212, 236, '#ff9233', 5)];
  },
];
const cloud = (x: number, y: number, size: number) => place(x, y, fill('M0 30a22 22 0 0 1 40-12 18 18 0 0 1 34 10 14 14 0 0 1-4 28H8a14 14 0 0 1-8-26z', '#fff'), size);
const towns: ((k: Paints) => string)[] = [
  () => fill('M-8 -8H248V288H-8Z', '#5cc9f7') + rays('#8adcfb') + fill('M-10 184H250V290H-10Z', '#27a9bd') + ink('M-10 200q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0', '#fff', 5) + fill('M-10 236q60-20 130-8t130-6v70H-10z', '#ffe08a') + cloud(4, 40, .7) + fill('M196 90q40-52 78 4z', '#ff5a6e') + ink('M222 90 212 190', line, 6),
  () => fill('M-8 -8H248V288H-8Z', '#a8ea6a') + rays('#c4f58e') + fill('M-10 190q60-60 130-30t130-14v150H-10z', '#39ad50') + fill('M-8 0q56 18 52 92-54-16-52-92zM-10 90q40 6 40 60-40-6-40-60zM250 90q-46 20-40 78 44-20 40-78zM40 -10q40 6 50 46-44 0-50-46z', '#2f9a47'),
  () => fill('M-8 -8H248V288H-8Z', '#ffa94f') + rays('#ffc06e') + fill('M-10 210V120H26l8-18H62V210ZM250 210V136H212l-8-16H184V210Z', '#d2613f') + ink('M-10 146H60M186 160H250', '#a8553a', 5) + fill('M-10 206q120-20 260 0v90H-10z', '#ffd98a'),
  () => fill('M-8 -8H248V288H-8Z', '#3f86dc') + rays('#5a9ce8') + fill('M-20 230 40 90 110 230ZM130 230 206 70 270 230Z', '#737ff0') + fill('M18 142 40 90 66 142Q52 154 42 140 30 156 18 142ZM176 134 206 70 232 134Q218 148 206 132 190 150 176 134Z', '#fff') + fill('M-10 220q130-30 260 0v80H-10z', '#eaf6ff') + flat([[30, 30], [84, 14], [200, 30], [226, 60], [14, 76]].map(([x, y]) => dot(x, y, 4, '#fff')).join('')),
  () => fill('M-8 -8H248V288H-8Z', '#33298a') + rays('#4335a8') + dot(20, 176, 40, '#ff8fc0') + `<ellipse cx="20" cy="178" rx="62" ry="12" fill="none" stroke="${line}" stroke-width="13" transform="rotate(-18 20 178)"/><ellipse cx="20" cy="178" rx="62" ry="12" fill="none" stroke="#ffd23f" stroke-width="6" transform="rotate(-18 20 178)"/>` + flat([[14, 40], [60, 14], [228, 70], [170, 8], [232, 190], [10, 110]].map(([x, y]) => star(x, y, 6, '#fff3b0')).join('')),
];

// ----------------------------------------------------------------------------------------------- the gallery

const painted: Record<Exclude<Experience, 'cartoon'>, { cast: Champion[]; rooms: ((k: Paints) => string)[]; lights: Rims[] }> = {
  premium: { cast: club, rooms: clubRooms, lights: club.map((): Rims => ['#ffb45e']) },
  neon: { cast: arcade, rooms: districts, lights: [[cyan, pink], [pink, amber], [mint, violet], [cyan, pink], [violet, amber]] },
  arena: { cast: tour, rooms: arenas, lights: [['#cfe2f6', '#5fe0a6'], ['#ffe9a8', '#7fc0ff'], ['#ffdcae', '#ff7a9a'], ['#ffc8b4', '#ff8a7a'], ['#d8d0ff', '#ffcf7a']] },
};
const worldOf = (world: Experience): Experience => world === 'cartoon' || Object.keys(painted).includes(world) ? world : 'premium';
const seat = (boss: number) => Math.min(4, Math.max(0, Math.trunc(boss) || 0));

/** One champion in their own room. */
function character(k: Paints, world: Experience, boss: number) {
  if (world === 'cartoon') return inked(towns[boss](k) + toons[boss](k).join(''));
  const { cast, rooms, lights } = painted[world];
  return rooms[boss](k) + figure(k, cast[boss], lights[boss]);
}

/** The finished picture. The arcade has no pure white or black in it, not even in an eye. */
const frame = (k: Paints, world: Experience, box: string, body: string, attributes = '') => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${attributes} aria-hidden="true">${k.defs()}${body}</svg>`;
  return world === 'neon' ? svg.replace(/#fff(fff)?(?=")/g, '#eef2f8').replace(/#000(000)?(?=")/g, '#0b0d18') : svg;
};

/** A champion's portrait: a bust on its own backdrop, for the ladder and the introduction. */
export function bossPortrait(world: Experience, boss: number, uid: string): string {
  const w = worldOf(world), b = seat(boss), k = paints(`${uid}-p${b}`);
  return frame(k, w, '0 0 240 280', character(k, w, b) + (w === 'cartoon' ? '' : fill('M0 190H240V280H0Z', k.line([[0, '#0a0810', 0], [1, '#0a0810', .6]], 0, 0, 0, 1))));
}

/** The same champion cropped to the head, for the scoreboard. */
export function bossFace(world: Experience, boss: number, uid: string): string {
  const w = worldOf(world), b = seat(boss), k = paints(`${uid}-f${b}`);
  const [x, y, size] = w === 'cartoon' ? [[40, 38, 160], [14, 24, 204], [22, 8, 196], [36, 36, 168], [18, 10, 204]][b] : [50, 34, 142];
  return frame(k, w, '0 0 100 100', `<g transform="scale(${(100 / size).toFixed(4)}) translate(${-x} ${-y})">${character(k, w, b)}</g>`);
}

/** A jagged line from one point to another; the teeth are the same every time. */
function bolt(from: number[], to: number[], jag: number) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]], reach = Math.hypot(dx, dy);
  return 'M' + [0, .8, -.6, 1, -.9, .5, 0].map((side, i) => `${n(from[0] + dx * i / 6 - dy / reach * side * jag)} ${n(from[1] + dy * i / 6 + dx / reach * side * jag)}`).join('L');
}

/** Who meets on each world's poster, the light on either side, the cloth, the rail and the colours of the balls. */
const bouts: Record<Experience, { pair: [number, number]; sleeves: [string, string]; skins: [Skin, Skin]; dark: string; sides: [string, string]; spark: string; cloth: string; rail: string; balls: string[] }> = {
  premium: { pair: [1, 4], sleeves: ['#1c1a24', '#7a1a34'], skins: [fair, fair], dark: '#120a0c', sides: ['#1f5a78', '#c4702a'], spark: '#ffe9b0', cloth: '#1f6f5c', rail: '#5a3420', balls: ['#e8b93a', '#b8323c', '#2a5fa8', '#6a3a8a', '#d9702a'] },
  cartoon: { pair: [2, 4], sleeves: ['#8c4a2f', '#ff9233'], skins: [fair, fair], dark: '#33298a', sides: ['#f0568c', '#8a63f5'], spark: '#ffe066', cloth: '#37b264', rail: '#f59e2e', balls: ['#ffd23f', '#ff4d5e', '#3b8cf0', '#9a5cf0', '#ff9233'] },
  neon: { pair: [0, 3], sleeves: ['#2f3560', '#342d62'], skins: [night(porcelain), ['#5a6296', '#363c66', '#1e2240', '#0f1226', '#0f1226']], dark: '#0d0f1c', sides: ['#9a4a82', '#3a7f96'], spark: '#d8ecf6', cloth: '#1f5560', rail: '#1b2036', balls: ['#e8c45c', '#e0606c', '#5b8fe0', '#9a78d8', '#e8955a'] },
  arena: { pair: [1, 4], sleeves: ['#1f6fc4', '#22202c'], skins: [tan, tan], dark: '#070b14', sides: ['#1f6fc4', '#6a4fd0'], spark: '#eaf6ff', cloth: '#1873be', rail: '#1c222c', balls: ['#f5c400', '#d62828', '#1f8a4a', '#6a2fa0', '#f07a1a'] },
};

/** The poster: two rivals over one table, their cues crossed and the air between them alight. Quiet on the left, for words. */
export function showdownKeyArt(world: Experience, uid: string): string {
  const w = worldOf(world), k = paints(`${uid}-k`), { pair, sleeves, skins, dark, sides, spark, cloth, rail, balls } = bouts[w];
  const toon = w === 'cartoon', [x, y] = [420, 128];
  const rival = (boss: number, at: number, turn: number) => {
    const body = toon ? inked(toons[boss](k)[0]) : figure(k, { ...painted[w].cast[boss], back: undefined, front: undefined }, painted[w].lights[boss]);
    return `<g transform="translate(${at} 8) rotate(${turn} 105 240) scale(.88)">${body}</g>`;
  };
  const ball = (bx: number, by: number, r: number, colour: string, striped = false) => {
    const shape = dot(bx, by, r, striped ? '#f6f1e4' : colour);
    const band = striped ? `<path d="M${n(bx - r * .86)} ${n(by + r * .16)}L${n(bx + r * .86)} ${n(by - r * .16)}" stroke="${colour}" stroke-width="${n(r * .85)}"/>` : '';
    return toon ? inked(shape, 3.4) + band + dot(bx - r * .35, by - r * .4, r * .24, '#fff')
      : shape + band + dot(bx, by, r, k.glow([[0, '#fff', .55], [.3, '#fff', .06], [.65, '#000', .06], [1, '#000', .6]], .34, .28, .78));
  };
  const burst = Array.from({ length: 18 }, (_, i) => { const a = i * Math.PI / 9 + .1, far = 260; return `M${x} ${y}L${n(x + Math.cos(a) * far)} ${n(y + Math.sin(a) * far)} ${n(x + Math.cos(a + .11) * far)} ${n(y + Math.sin(a + .11) * far)}Z`; }).join('');
  const strike = (d: string, width: number) => toon ? ink(d, line, width + 7) + ink(d, spark, width) : ink(d, sides[1], width * 4.5, .25) + ink(d, mix(spark, sides[1], .35), width * 2, .6) + ink(d, spark, width);
  const flying = [[352, 34, 11, 0], [398, 20, 9, 1], [452, 30, 12, 2], [488, 58, 8, 3], [366, 78, 8, 4]].map(([bx, by, r, c]) =>
    ink(`M${n(bx + (x - bx) * .5)} ${n(by + (y - by) * .5)}L${n(bx + (x - bx) * .16)} ${n(by + (y - by) * .16)}`, balls[c], r * .5, toon ? .9 : .55) + ball(bx, by, r, balls[c], c % 2 === 1)).join('');
  const stick = (from: number[], to: number[], colours: [string, string]) => toon ? inked(candy(from, to, ...colours)) : w === 'neon' ? lightCue(k, from, to, colours[1]) : cue(k, from, to, colours[0], colours[1], '#4f8fd6', 6);
  const grip = (at: number[], turn: number, i: 0 | 1) => toon ? inked(mitt(at[0], at[1], ['#c98a4a', '#ff9233'][i], turn)) : place(at[0], at[1], fist(k, 0, 0, skins[i], sleeves[i], painted[w].lights[pair[i]], turn, i ? 1 : -1), .86);
  const rails = 'M176 300 236 232H606L666 300Z';
  const table = fill(rails, toon ? rail : k.line([[0, mix(rail, '#ffffff', .25)], [.4, rail], [1, mix(rail, '#07060c', .5)]], 0, 0, 0, 1)) + fill('M214 300 252 242H590L628 300Z', toon ? cloth : k.glow([[0, mix(cloth, '#ffffff', .32)], [.5, cloth], [1, mix(cloth, '#07060c', .6)]], .5, .1, .75));
  const crowd = w === 'arena' ? Array.from({ length: 60 }, (_, i) => dot((i * 97) % 640, 120 + (i * 31) % 100, 2 + i % 3, [sides[0], '#dfe9ff', '#a898ff'][i % 3], .1 + i % 4 * .07)).join('') + [250, 280, 310, 540, 570, 600].map(lx => dot(lx, 12, 7, '#fff') + dot(lx, 12, 24, k.glow([[0, spark, .7], [1, spark, 0]]))).join('') : '';
  const floor = w === 'neon' ? ink('M0 214H640M0 232H640M0 262H640M320 214-60 300M320 214 90 300M320 214 220 300M320 214 420 300', '#3a4478', 1.4, .8) + tube('M250 214V120H282V214M282 150H312V214M566 214V96H600V214M600 140H632V214', violet, 1.6, .6) : '';
  const lamps = w === 'premium' ? [286, 420, 554].map(lx => ink(`M${lx} 0V14`, '#8a6a34', 2) + fill(`M${lx - 26} 30Q${lx - 20} 12 ${lx} 12T${lx + 26} 30Z`, k.line([[0, '#2f7a5c'], [1, '#0f3328']])) + fill(`M${lx - 26} 30H${lx + 26}L${lx + 90} 240H${lx - 90}Z`, k.line([[0, '#ffdf9a', .4], [1, '#ffdf9a', 0]], 0, 0, 0, 1))).join('') : '';
  const split = `M0 0H452L404 300H0Z`;
  const wall = toon ? fill('M0 0H640V300H0Z', sides[1]) + fill(split, sides[0]) + faint(.4, fill(burst, '#fff3b0')) + fill('M0 0H640V300H0Z', k.line([[0, dark, .8], [.36, dark, .25], [.5, dark, 0]]))
    : fill('M0 0H640V300H0Z', dark) + fill('M0 0H640V300H0Z', k.glow([[0, sides[1], .95], [1, sides[1], 0]], .84, .4, .42)) + fill(split, k.glow([[0, sides[0], .9], [1, sides[0], 0]], .72, .4, .62)) + floor + crowd + lamps + fill(burst, k.glow([[0, spark, .5], [1, spark, 0]], .5, .5, .4));
  const air = strike(bolt([x + 22, -8], [x, y], 11), 4) + strike(bolt([x, y], [x - 12, 238], 9), 3.4) + strike(bolt([x, y], [x - 66, 60], 7), 2) + strike(bolt([x, y], [x + 70, 70], 7), 2);
  const flash = toon ? inked(fill(Array.from({ length: 20 }, (_, i) => { const a = i * Math.PI / 10, r = i % 2 ? 15 : 34 + i % 3 * 5; return (i ? 'L' : 'M') + n(x + Math.cos(a) * r) + ' ' + n(y + Math.sin(a) * r); }).join('') + 'Z', '#fff8d8')) : dot(x, y, 70, k.glow([[0, '#fff', .95], [.16, spark, .8], [.5, sides[1], .3], [1, sides[1], 0]]));
  const body = wall + rival(pair[0], 208, 5) + rival(pair[1], 424, -5) + (toon ? inked(table) : table)
    + [[300, 264, 12, 0], [336, 276, 13, 1], [506, 262, 12, 2], [548, 278, 14, 3], [470, 284, 14, 4], [404, 268, 13, -1]].map(([bx, by, r, c]) => fill(`M${bx - r} ${by + r}Q${bx} ${by + r * 1.6} ${bx + r * 1.4} ${by + r}Q${bx} ${by + r * .4} ${bx - r} ${by + r}Z`, '#000', .3) + ball(bx, by, r, balls[c] ?? '#f8f4ea', c % 2 === 1)).join('')
    + air + stick([318, 296], [474, 28], toon ? ['#ffd98a', '#e0314b'] : ['#e3bd7c', w === 'neon' ? pink : '#5a1420']) + stick([522, 296], [366, 28], toon ? ['#9df3ff', '#7453e6'] : ['#b9743f', w === 'neon' ? cyan : '#17141c'])
    + flash + flying + grip([350, 236], 30, 0) + grip([490, 236], -30, 1)
    + (toon ? '' : fill('M0 0H640V300H0Z', k.line([[0, dark, .95], [.26, dark, .7], [.44, dark, 0]])) + fill('M0 210H640V300H0Z', k.line([[0, dark, 0], [1, dark, .55]], 0, 0, 0, 1)));
  return frame(k, w, '0 0 640 300', body, ' preserveAspectRatio="xMidYMid slice"');
}

// ----------------------------------------------------------------------------------------------- the icons

/** Icons are drawn thick, with an outline dark enough for light panels and a glow of colour for dark ones. */
const icon = (k: Paints, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">${k.defs()}<g stroke="#1a1430" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;

export function powerIcon(power: ShotPower, uid: string): string {
  const k = paints(`${uid}-${power}`);
  if (power === 'magnet') {
    return icon(k, place(24, 25, fill('M-18 -8V4A18 18 0 0 0 18 4V-8H7V4A7 7 0 0 1 -7 4V-8Z', k.line([[0, '#ff8a94'], [.45, '#e2384c'], [1, '#96182e']])) + fill('M-18 -17H-7V-7H-18ZM7 -17H18V-7H7Z', '#eef4fb') + ink('M-14 2C-13 10 -8 14 -3 15', '#ffd0d4', 2.6)) + ink('M24 5V13M17 3 19 8M31 3 29 8', '#1a1430', 5.6) + ink('M24 5V13M17 3 19 8M31 3 29 8', '#ffd84a', 2.8));
  }
  if (power === 'shockwave') {
    const points = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8 + .2, r = i % 2 ? 14.5 : 22.5; return `${n(24 + Math.cos(a) * r)} ${n(24 + Math.sin(a) * r)}`; });
    return icon(k, fill(`M${points.join('L')}Z`, k.glow([[.35, '#fff0a0'], [.7, '#ff9a2e'], [1, '#e8501e']])) + `<circle cx="24" cy="24" r="12.4" fill="none" stroke="#fffbe6" stroke-width="2.4"/>` + dot(24, 24, 7.6, k.glow([[0, '#ffffff'], [.6, '#e6ecf6'], [1, '#93a0b8']], .36, .32, .8)));
  }
  return icon(k, fill('M29 2 8 27H20L15 46 40 18H27L34 2Z', k.line([[0, '#fff6b0'], [.45, '#ffd02e'], [1, '#f08a12']], 0, 0, .5, 1)) + ink('M28 7 16 22', '#fffce8', 2.6));
}

/** The magic wand and what it can do. */
export function spellIcon(kind: Spell | 'wand', uid: string): string {
  const k = paints(`${uid}-${kind}`);
  const gold = k.line([[0, '#fff6b0'], [.5, '#ffd02e'], [1, '#f08a12']], 0, 0, .4, 1);
  if (kind === 'magnet') return powerIcon('magnet', uid);
  if (kind === 'crystal') return icon(k, fill('M9 45.5 13 36H35L39 45.5Z', k.line([[0, '#ffe08a'], [1, '#b8741a']], 0, 0, 0, 1)) + dot(24, 20.5, 18, k.glow([[0, '#f6f0ff'], [.4, '#a88cff'], [1, '#4b2bb0']], .36, .3, .85)) + fine(1.8, star(27, 24, 7.6, '#fffbe2')) + ink('M10.6 19C11.6 12.6 15 9 20 7.8', '#ffffff', 3));
  if (kind === 'aim') return icon(k, dot(22, 26, 19, '#f0446c') + dot(22, 26, 12.4, '#fff8ea') + dot(22, 26, 5.8, '#f0446c') + ink('M22 26 32 16', '#1a1430', 6) + star(36, 12, 11.4, gold));
  return icon(k, ink('M6.5 42.5 27 21', '#1a1430', 11.5) + ink('M6.5 42.5 27 21', '#7a4ad8', 6.2) + ink('M6.5 42.5 11 37.8', '#fff1c4', 6.2) + star(31, 17, 15.4, gold) + ink('M41 31V38M37.5 34.5H44.5M10 9V15M7 12H13', '#1a1430', 5.4) + ink('M41 31V38M37.5 34.5H44.5M10 9V15M7 12H13', '#ffe98a', 2.5));
}

export function specialIcon(kind: Special, uid: string): string {
  const k = paints(`${uid}-${kind}`);
  if (kind === 'heart') return icon(k, fill('M24 44C12 35 3 27 3 16.5 3 9 8.5 4.5 14 4.5 18.5 4.5 22 7 24 10.5 26 7 29.5 4.5 34 4.5 39.5 4.5 45 9 45 16.5 45 27 36 35 24 44Z', k.glow([[0, '#ffa0b8'], [.5, '#f0446c'], [1, '#a81a48']], .35, .28, .85)) + fine(2, fill('M20.5 14H27.5V20H33.5V27H27.5V33H20.5V27H14.5V20H20.5Z', '#fff')) + ink('M8.5 15C9 11.5 11 9.8 13.5 9.5', '#ffe4ec', 2.6));
  if (kind === 'bomb') return icon(k, ink('M30 12C32 5 38 4 41 9', '#1a1430', 6) + ink('M30 12C32 5 38 4 41 9', '#d9a860', 2.8) + dot(21, 28, 17.4, k.glow([[0, '#b4bbe6'], [.45, '#5c639c'], [1, '#2e3160']], .34, .3, .8)) + fill('M24 9 34 14 31 20 21 15Z', '#aab0d4') + fine(1.8, star(40.5, 11.5, 7.4, '#ff8a2e')) + ink('M10.5 25C11.5 20.5 14 18 17.5 17', '#e4e8fb', 3) + flat(fill('M15 33 21 26V31H27L21 38V33Z', '#ff7a4e')));
  return icon(k, dot(24, 24, 20.4, k.glow([[0, '#fff6c0'], [.45, '#ffc92e'], [1, '#b86a08']], .34, .28, .85)) + fine(2.2, star(24, 25, 13.6, '#fffbe2')) + ink('M9 19C10.5 13.5 14 10.5 18.5 9', '#fffdf0', 2.8));
}
