// The club members as people: small painted portraits lit by one lamp, up and to the left. No filters
// (two dozen of these share a picker and their parts move): softness comes from sprays, ellipses filled
// with a gradient that fades out, and hair and beards are combed strand by strand between guide curves.
// Skin only ever takes its colours from the tone, so any member can be worn in any of them.
import type { Extra, Face, Member, SkinTone } from './avatar-art';

type Curve = readonly number[];

const short = (value: number) => value > -1 && value < 1 && value ? String(value).replace('0.', '.') : String(value);
/** One decimal is plenty on a 100 × 100 grid. Built from whole numbers: a picker formats some 25,000 of these. */
function tenth(value: number) {
  const tenths = Math.round(Math.abs(value) * 10), whole = Math.floor(tenths / 10), rest = tenths % 10;
  return (value < 0 && tenths ? '-' : '') + (rest ? (whole || '') + '.' + rest : whole);
}
/** Path data with its numbers rounded, and no space where a minus sign already parts two of them. */
function at(parts: TemplateStringsArray, ...values: number[]) {
  let text = parts[0];
  for (let index = 0; index < values.length; index++) {
    const next = tenth(values[index]);
    text = (next[0] === '-' && text.endsWith(' ') ? text.slice(0, -1) : text) + next + parts[index + 1];
  }
  return text;
}
/** The same scatter every time: a portrait must not change between two drawings of it. */
const scatter = (seed: number) => { const wave = Math.sin(seed * 12.9898 + 4.1) * 43758.5453; return wave - Math.floor(wave); };

const alpha = (opacity: number) => Math.round(opacity * 255).toString(16).padStart(2, '0');
const channels = (colour: string) => [1, 3, 5].map(start => parseInt(colour.slice(start, start + 2), 16));
/** Cloth and hair shades. Never used on skin, which has to come from the tone. */
function mix(colour: string, other: string, amount: number) {
  const to = channels(other);
  return '#' + channels(colour).map((value, index) => Math.round(value + (to[index] - value) * amount).toString(16).padStart(2, '0')).join('');
}
const lighten = (colour: string, amount: number) => mix(colour, '#fff1da', amount);
/** Dark hair shines brown, fair hair shines white. */
const sheen = (hair: string, amount: number) => mix(hair, brightness(hair) < .3 ? '#b58d70' : '#fff3dc', amount);
const darken = (colour: string, amount: number) => mix(colour, '#0b0810', amount);
const brightness = (colour: string) => { const [r, g, b] = channels(colour); return (r * .3 + g * .59 + b * .11) / 255; };

const mirror = (curve: Curve) => curve.map((value, index) => index % 2 ? value : 100 - value);
const between = (a: Curve, b: Curve, share: number) => a.map((value, index) => value + (b[index] - value) * share);
/** The stretch of a cubic between two shares of its length. */
function stretch([ax, ay, bx, by, cx, cy, dx, dy]: Curve, from: number, to: number) {
  const point = (t: number, u: number, v: number) => {
    // The blossom of the curve: feeding it the two ends in turn gives the four points of the piece.
    const axis = (p: number, q: number, r: number, s: number) => {
      const pq = p + (q - p) * t, qr = q + (r - q) * t, rs = r + (s - r) * t;
      const a = pq + (qr - pq) * u, b = qr + (rs - qr) * u;
      return a + (b - a) * v;
    };
    return [axis(ax, bx, cx, dx), axis(ay, by, cy, dy)];
  };
  return [...point(from, from, from), ...point(from, from, to), ...point(from, to, to), ...point(to, to, to)];
}
/** Strands combed between guide curves, each showing only the stretch from `from` to `to`. */
function comb(guides: readonly Curve[], count: number, from = 0, to = 1, seed = 1, wave = 0) {
  let path = '';
  for (let index = 0; index < count; index++) {
    const place = Math.min(.999, Math.max(0, (index + scatter(index + seed) * .9) / count)) * (guides.length - 1);
    const curve = between(guides[Math.floor(place)], guides[Math.floor(place) + 1], place % 1);
    const start = from + (scatter(index * 3 + seed) - .5) * .16, end = to + (scatter(index * 7 + seed) - .5) * .16;
    const [a, b, c, d, e, f, g, h] = stretch(curve, Math.max(0, start), Math.min(1, end));
    // A strand bends once, so a quadratic follows it closely and is a third shorter.
    const x = (3 * (c + e) - a - g) / 4 - a, y = (3 * (d + f) - b - h) / 4 - b;
    if (!wave) { path += at`M${a} ${b}q${x} ${y} ${g - a} ${h - b}`; continue; }
    // Wavy hair bends to one side and then to the other.
    const reach = Math.hypot(g - a, h - b) || 1;
    const nx = (h - b) / reach * wave, ny = (a - g) / reach * wave, mx = x / 2 + (g - a) / 4, my = y / 2 + (h - b) / 4;
    path += at`M${a} ${b}q${x / 2 + nx} ${y / 2 + ny} ${mx} ${my} ${(g - a) / 4 - nx} ${(h - b) / 4 - ny} ${g - a - mx} ${h - b - my}`;
  }
  return path;
}

/** Loose ends: slivers that run out to a point past the edge of the hair. */
function wisps(guides: readonly Curve[], count: number, from: number, reach: number, thick: number) {
  let path = '';
  for (let index = 0; index < count; index++) {
    const place = (.12 + .76 * (index + .5) / count) * (guides.length - 1);
    const [a, b, c, d, e, f, g, h] = stretch(between(guides[Math.floor(place)], guides[Math.floor(place) + 1], place % 1), from, 1);
    const down = scatter(index + 31) * reach, x = (3 * (c + e) - a - g) / 4 - a, y = (3 * (d + f) - b - h) / 4 - b;
    path += at`M${a - thick} ${b}q${x} ${y} ${g - a + thick} ${h - b + down}q${x - g + a + thick * .6} ${y - h + b - down} ${thick - g + a} ${b - h - down}z`;
  }
  return path;
}

/** Locks and pleats: slivers that swell in the middle and run out at both ends. */
function slivers(guides: readonly Curve[], count: number, from: number, to: number, thick: number, seed: number) {
  let path = '';
  for (let index = 0; index < count; index++) {
    const place = Math.min(.999, (index + scatter(index + seed) * .9) / count) * (guides.length - 1);
    const curve = between(guides[Math.floor(place)], guides[Math.floor(place) + 1], place % 1), start = scatter(index * 3 + seed) * .16, end = scatter(index * 7 + seed) * .2;
    const [a, b, c, d, e, f, g, h] = stretch(curve, Math.min(to, from + start), Math.max(from, to - end));
    const x = (3 * (c + e) - a - g) / 4 - a, y = (3 * (d + f) - b - h) / 4 - b, reach = Math.hypot(g - a, h - b) || 1, nx = (b - h) / reach * thick, ny = (g - a) / reach * thick;
    path += at`M${a} ${b}q${x + nx} ${y + ny} ${g - a} ${h - b}q${x - g + a - nx} ${y - h + b - ny} ${a - g} ${b - h}z`;
  }
  return path;
}

/** Attributes of a gradient, leaving out those already at SVG's own default (an x2 left out is 1). */
const geometry = (values: Record<string, number>, usual: number) =>
  Object.entries(values).map(([name, value]) => value === (name === 'x2' ? 1 : usual) ? '' : ` ${name}="${short(value)}"`).join('');

type Stop = [offset: number, colour: string, opacity?: number];
/** Hands out paint: gradients are made once per portrait, under ids that begin with its key. */
class Paintbox {
  private made = new Map<string, string>();
  defs = '';
  constructor(private key: string) {}
  private keep(recipe: string, build: (id: string) => string) {
    let id = this.made.get(recipe);
    if (!id) {
      id = this.key + this.made.size.toString(36);
      this.made.set(recipe, id);
      this.defs += build(id);
    }
    return `url(#${id})`;
  }
  private stops(list: Stop[]) {
    return list.map(([offset, colour, opacity]) => `<stop${offset ? ` offset="${short(offset)}"` : ''} stop-color="${colour}${opacity === undefined ? '' : alpha(opacity)}"/>`).join('');
  }
  /** A gradient from one corner of the shape's box to another; the lamp's own slant unless told otherwise. */
  linear(list: Stop[], x1 = 0, y1 = 0, x2 = 1, y2 = 1) {
    return this.keep('l' + x1 + y1 + x2 + y2 + list.join('|'), id => `<linearGradient id="${id}"${geometry({ x1, y1, x2, y2 }, 0)}>${this.stops(list)}</linearGradient>`);
  }
  radial(list: Stop[], cx = .5, cy = .5, r = .5) {
    return this.keep('r' + cx + cy + r + list.join('|'), id => `<radialGradient id="${id}"${geometry({ cx, cy, r }, .5)}>${this.stops(list)}</radialGradient>`);
  }
  weave(threads: string, width: number, height: number) {
    return this.keep('w' + threads, id => `<pattern id="${id}" width="${width}" height="${height}" patternUnits="userSpaceOnUse" fill="none">${threads}</pattern>`);
  }
  clip(path: string) {
    return this.keep('c' + path, id => `<clipPath id="${id}"><path d="${path}"/></clipPath>`);
  }
  /** Airbrush: a dab of colour with no edge. */
  spray(colour: string, x: number, y: number, rx: number, ry: number, opacity = 1, turn = 0) {
    const fill = this.radial([[0, colour], [.5, colour, .44], [1, colour, 0]]);
    return at`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"` + ` fill="${fill}"` + (opacity < 1 ? ` opacity="${tidy(opacity)}"` : '') + (turn ? at` transform="rotate(${turn} ${x} ${y})"` : '') + '/>';
  }
}

const tidy = (opacity: number) => short(Math.round(opacity * 100) / 100);
/** A colour with its opacity folded in, which is shorter than an attribute of its own; a gradient needs that. */
const veil = (colour: string, opacity: number) => opacity >= 1 ? `"${colour}"` : colour[0] === '#' ? `"${colour + alpha(opacity)}"` : `"${colour}" opacity="${tidy(opacity)}"`;
const fill = (path: string, colour: string, opacity = 1) => `<path d="${path}" fill=${veil(colour, opacity)}/>`;
/** Lines count on having no fill from the group (or pattern) they are in. */
const line = (path: string, colour: string, width: number, opacity = 1) => `<path d="${path}" stroke=${veil(colour, opacity)} stroke-width="${tidy(width)}"/>`;
/** A crease: a wide faint line under a thin one, so it has no hard edge. */
const crease = (path: string, colour: string, width: number, opacity: number) =>
  line(path, colour, width * 2.4, opacity * .32) + line(path, colour, width, opacity * .7);

/** The bones of a face, as half widths and heights on the 100 × 100 grid. */
interface Bones extends Face { woman: boolean; age: number; smiling: boolean }
function bones({ woman, age, face, mouth }: Member): Bones {
  const usual = woman ? { cheek: 18.4, jaw: 13.6, chin: 3.8, foot: 64.6, nose: 3.6, lips: 1.1, eyes: 1, brows: 1 } : { cheek: 19.2, jaw: 16.2, chin: 6.6, foot: 66, nose: 4.6, lips: .84, eyes: 1, brows: 1 };
  return { ...usual, ...face, woman: Boolean(woman), age: age ?? 0, smiling: mouth !== 'smirk' };
}

/** Both halves of an outline that starts at the top middle, given the right half. */
function whole(half: Curve) {
  const right = [50, half[1], ...half.slice(2)];
  const left: number[] = [];
  for (let index = right.length - 4; index >= 0; index -= 2) left.push(100 - right[index], right[index + 1]);
  return at`M50 ${half[1]}C` + right.slice(2).map(value => at`${value}`).join(' ') + 'C' + left.map(value => at`${value}`).join(' ') + 'Z';
}
const headOutline = ({ cheek: c, jaw: j, chin: k, foot, woman }: Bones) => whole([50, 11,
  50 + c * .64, 11, 50 + c * .97, 20, 50 + c * .97, 32,
  50 + c * 1.01, 39, 50 + j + (c - j) * .72, 46, 50 + j, 52.6,
  50 + j - (c - j) * .5, woman ? 56.6 : 57.4, 50 + k + 3.8, foot - (woman ? 2.6 : 1.8), 50 + k * .8, foot - .4,
  50 + k * .45, foot + .2, 50 + k * .2, foot + .2, 50, foot + .2]);

/** Skin of the face: the round of the skull, then the planes the lamp finds on it. */
function flesh(box: Paintbox, tone: SkinTone, b: Bones, extras: (extra: Extra) => boolean) {
  const { cheek: c, jaw: j, foot } = b;
  const outline = headOutline(b);
  const { shade, deep, light, gleam, blush } = tone;
  const spray = box.spray.bind(box);
  let art = fill(outline, box.linear([[0, tone.skin], [.5, tone.skin], [1, shade]], 0, .4, 1, .6));
  art += `<g clip-path="${box.clip(outline)}">`
    + spray(shade, 50 - c, 46, 7, 24, .8) + spray(shade, 51 + c, 42, 17, 32, 1) + spray(deep, 51 + c, 48, 9.5, 24, .7)
    // The hollow under each cheekbone, and what a smile pushes up above it.
    + spray(deep, 50 - j + .6, 53, 3.6, 7.6, .26, 20) + spray(deep, 50 + j - 1, 52.6, 4.6, 8, .42, -22)
    + spray(deep, 51, foot + 2.5, 17, 7, .55)
    + spray(light, 43, 28, 13, 8, .95, -14) + spray(gleam, 42, 27, 6, 3.6, .5, -18)
    + spray(blush, 38, 47.6, 7.5, 5.5, b.woman ? .46 : .34, -16) + spray(blush, 62.5, 47.6, 7, 5.5, b.woman ? .46 : .34, 16)
    + (b.smiling ? spray(shade, 39.4, 50.4, 4, 2.6, .6, -34) + spray(deep, 60.8, 50.4, 4, 2.4, .34, 34) + spray(light, 38.2, 45.8, 5.6, 3.6, .95, -12) + spray(light, 61, 45.8, 4.8, 3.2, .55, 12)
      : spray(light, 38.4, 44.6, 6, 3.2, .8, -18) + spray(light, 60.4, 44.8, 4.4, 2.6, .36, 18))
    // The hollows the eyes sit in, deepest beside the nose.
    + spray(deep, 42.6, 35.8, 6.8, 3.6, .42) + spray(deep, 57.8, 35.8, 7, 3.8, .5)
    + spray(deep, 45.8, 36.8, 2.4, 3.4, .36) + spray(deep, 54.4, 37, 2.6, 3.8, .5)
    + spray(shade, 41.8, 42.4, 5, 1.8, .55) + spray(shade, 58.4, 42.4, 5, 1.8, .65)
    // Chin, and the dip below the lip.
    + spray(shade, 50.4, 59.8, 5, 1.6, .85) + spray(light, 48.8, foot - 3, 4.4, 2.4, .7)
    + spray(light, 50 + j, 54, 1.7, 6, .5, 20)
    + '</g>';
  if (b.age) {
    const lines = at`M44 27.4C47 26.8 53 26.8 56.5 27.6M42.5 30C46 29.4 54 29.4 58 30.2`;
    art += crease(lines, deep, .45, b.age * .17)
      + crease(at`M${50 - c + 4.2} 40l-1.7 -.8M${50 - c + 4.4} 41.4l-1.8 .6M${50 + c - 4.2} 40l1.7 -.8M${50 + c - 4.4} 41.4l1.8 .6`, deep, .35, b.age * .2)
      + crease('M38.8 43.2C40.6 44.6 43.6 44.6 45.6 43M61.2 43.2C59.4 44.6 56.4 44.6 54.4 43', deep, .45, b.age * .22);
  }
  // A shaven jaw is still a man's jaw.
  if (!b.woman) art += `<g clip-path="${box.clip(outline)}">` + spray(tone.line, 50, foot - 1, j + 1, 7, .2) + spray(tone.line, 50, 53.4, 6, 1.6, .16) + '</g>';
  if (extras('freckles')) {
    // Thickest over the nose, thinning out over the cheeks, and no two alike in strength.
    const spots = ['', ''];
    for (let index = 0; index < 66; index++) {
      const x = 50 + (scatter(index) + scatter(index + 150) - 1) * 16, y = 42.6 + (scatter(index + 60) + scatter(index + 220)) * 3.6;
      spots[index % 3 ? 0 : 1] += at`M${x} ${y + Math.abs(x - 50) * .08}h.1`;
    }
    art += line(spots[0], deep, .34, .5) + line(spots[1], deep, .56, .42);
  }
  return art;
}

/** Ears, drawn before the face, which overlaps their roots. */
function ears(box: Paintbox, tone: SkinTone, b: Bones, ring: boolean) {
  const c = b.cheek;
  const ear = (side: 1 | -1) => {
    const x = (offset: number) => 50 + side * (c + offset);
    const shell = at`M${x(-1.6)} 36.6C${x(-.9)} 34 ${x(2.4)} 33.2 ${x(2.7)} 37.2C${x(2.8)} 40.6 ${x(1.6)} 43.4 ${x(1)} 46.4C${x(.5)} 49 ${x(-1.1)} 49 ${x(-1.6)} 46.4Z`;
    return fill(shell, side < 0 ? tone.skin : tone.shade)
      + box.spray(tone.deep, x(.2), 41, 1.6, 4.4, side < 0 ? .8 : .95, side * 10) + box.spray(tone.blush, x(.8), 45.6, 1.4, 2.4, .4)
      + line(at`M${x(0)} 36.8C${x(.6)} 35 ${x(1.9)} 35 ${x(1.9)} 37.6C${x(1.8)} 39.8 ${x(1.1)} 41.6 ${x(.6)} 44`, side < 0 ? tone.light : tone.skin, .6, .8)
      + (ring ? `<circle cx="${tenth(x(.2))}" cy="50.4" r="1.6" fill="${box.radial([[0, '#fff3c4'], [.45, '#e8b64c'], [1, '#7d5316']], .35, .3, .8)}"/>` : '');
  };
  return ear(-1) + ear(1);
}

/** Lids, eyeball and lashes. Only what closes in a blink is inside av-eyes; under it lies plain lid skin. */
function eyes(box: Paintbox, tone: SkinTone, b: Bones, colour: string) {
  const reach = b.woman ? 4.3 : 4.1, open = ((b.woman ? 2.6 : 2.2) - b.age * .16) * b.eyes;
  const y = 39.4, apart = 8.5 * (.45 + .55 * b.cheek / 18.8);
  // A smile that reaches the eyes lifts the lower lid.
  const under = b.smiling ? .7 : 0;
  let whites = '', lids = '', lower = '', pouch = '', creases = '', wings = '';
  const irises: string[] = [];
  for (const side of [-1, 1]) {
    const x = (offset: number) => 50 + side * (apart + offset);
    const upper = at`C${x(-reach + 1.7)} ${y - open * .8} ${x(.6)} ${y - open * 1.28} ${x(reach)} ${y - .5}`;
    whites += at`M${x(-reach)} ${y + .7}` + upper + at`C${x(2)} ${y + 1.9 - under} ${x(-1.8)} ${y + 2.2 - under} ${x(-reach)} ${y + .7}Z`;
    // The lash line is thickest over the pupil and runs out past the corner.
    const flick = b.woman ? .8 : .35;
    lids += at`M${x(-reach)} ${y + .7}` + upper + at`L${x(reach + flick)} ${y - .5 - flick * .9}C${x(1.4)} ${y - open * 1.28 - (b.woman ? 1 : .8)} ${x(-reach + 1.6)} ${y - open * .8 - (b.woman ? .7 : .5)} ${x(-reach)} ${y + .7}Z`;
    lower += at`M${x(-reach + .8)} ${y + 1.3 - under * .5}C${x(-1)} ${y + 2.1 - under} ${x(2)} ${y + 1.8 - under} ${x(reach)} ${y - .4}`;
    if (under) pouch += at`M${x(-reach + 1.8)} ${y + 2.6}Q${x(.6)} ${y + 3.4} ${x(reach - .4)} ${y + 1.6}`;
    creases += at`M${x(-reach + .4)} ${y - open * .7 - .7}C${x(-1.6)} ${y - open - 1.5} ${x(1.8)} ${y - open - 1.4} ${x(reach + .4)} ${y - 1.6}`;
    wings += at`M${x(-reach + .1)} ${y + .8}l${side * .9} -.3 ${side * .1} .7Z`;
    const pupil = 50 + side * apart + .15;
    irises.push(at`<circle cx="${pupil}" cy="${y - .3}" r="2.1"` + ` fill="${box.radial([[0, lighten(colour, .3)], [.55, colour], [.86, darken(colour, .35)], [1, darken(colour, .8)]], .5, .68, .62)}"/>`
      + at`<circle cx="${pupil}" cy="${y - .3}" r=".95" fill="#0b080c"/>`);
  }
  const glints = at`<circle cx="${49.3 - apart}" cy="${y - 1}" r=".55"/><circle cx="${49.3 + apart}" cy="${y - 1}" r=".55"/>`;
  return crease(creases, tone.deep, .55, .85) + (pouch && line(pouch, tone.deep, .7, .24))
    + '<g class="av-eyes">' + fill(whites, box.linear([[0, '#a89a94'], [.5, '#e9e1da'], [1, '#cfc2ba']], 0, 0, 0, 1))
    + `<g clip-path="${box.clip(whites)}">${irises.join('')}` + line(lids, '#2a1512', 1.5, .3) + '</g>'
    + fill(wings, tone.blush, .8) + line(lower, tone.deep, .5, .75) + fill(lids, b.woman ? '#150d10' : '#2a1b17')
    + `<g fill="#fff">${glints}</g></g>`;
}

function brows(b: Bones, colour: string, smirk: boolean) {
  const hairs: Curve[][] = [-1, 1].map(side => {
    const x = (offset: number) => 50 + side * offset;
    const lift = smirk ? side > 0 ? -1.2 : -.2 : -.7, thick = (b.woman ? 1.1 : 2.2) * b.brows, low = b.woman ? 34.8 : 35.6;
    return [
      [x(4.2), low + lift, x(7), low - (b.woman ? 1.2 : .7) + lift, x(10.4), low - (b.woman ? 2.4 : 1.8) + lift, x(14.2), low - .2 + lift],
      [x(4.2), low - thick + lift, x(7.2), low - (b.woman ? 1.6 : 1) - thick * .8 + lift, x(10.6), low - (b.woman ? 3 : 2.4) - thick * .4 + lift, x(14.2), low - .5 + lift],
    ];
  });
  let art = '';
  for (const [under, over] of hairs) {
    const [a, c, d, e, f, g, h, i] = under, [j, k, l, m, n, o, p, q] = over, run = (a - h) * .07;
    // Full in the middle, thinning to single hairs towards the nose.
    art += fill(at`M${a} ${(c + k) / 2 + .3}Q${(a + d) / 2 - run} ${(c + e) / 2 + .1} ${d} ${e - .1}C${(d + f) / 2} ${(e + g) / 2 - .5} ${f} ${g} ${h} ${i}L${p} ${q}C${n} ${o} ${l} ${m} ${j} ${(c + k) / 2 + .3}Z`, colour, .55)
      + line(comb([under, over], b.woman ? 8 : 12, 0, .96, 3), colour, .34, .75);
  }
  return art;
}

function nose(box: Paintbox, tone: SkinTone, b: Bones) {
  const w = b.nose, { deep, gleam, light, shade } = tone;
  const x = (offset: number) => 50 + offset;
  return box.spray(deep, x(2.6), 42.6, 1.9, 8, .4, -5) + box.spray(shade, x(-2.9), 43, 1.3, 6, .5, 5)
    + box.spray(light, x(-.6), 41, 1.5, 9, .9) + box.spray(tone.blush, x(0), 48.6, w, 3, .3)
    + box.spray(deep, x(w * .75), 48.8, 2, 2.4, .5) + box.spray(deep, x(.6), 51.8, w + 1.4, 1.5, .55)
    + box.spray(light, x(-.7), 47.8, 2.5, 2.1, .9) + box.spray(gleam, x(-.9), 47.3, 1.1, .9, .95)
    // The wings: a dab of shade behind each, and a crease only where it tucks under.
    + box.spray(deep, x(-w - .1), 49.2, .9, 1.7, .5, 12) + box.spray(deep, x(w + .1), 49.2, 1.1, 1.8, .7, -12)
    + line(at`M${x(-w - .1)} 49.6Q${x(-w + .1)} 50.7 ${x(-w + 1.3)} 50.5M${x(w + .1)} 49.6Q${x(w - .1)} 50.7 ${x(w - 1.3)} 50.5`, deep, .55, .42)
    + fill(at`M${x(-w + 1.2)} 50.7C${x(-w + 1.7)} 49.9 ${x(-1.4)} 50 ${x(-1)} 50.9C${x(-1.6)} 51.3 ${x(-w + 1.8)} 51.2 ${x(-w + 1.2)} 50.7ZM${x(w - 1.2)} 50.7C${x(w - 1.7)} 49.9 ${x(1.4)} 50 ${x(1)} 50.9C${x(1.6)} 51.3 ${x(w - 1.8)} 51.2 ${x(w - 1.2)} 50.7Z`, '#2a0d0a', .55)
    + line('M48.9 51.1Q50 51.8 51.1 51.1', deep, .5, .6);
}

/** From the wings of the nose to the corners of the mouth: a hint in the young, a line in the old. */
function laughLines(tone: SkinTone, b: Bones, grin: boolean) {
  const out = b.smiling ? grin ? 9.7 : 9 : 7.8, end = b.smiling ? 55 : 55.6;
  const fold = at`M${50 - b.nose - 1.2} 50.2C${51.2 - out} 51 ${49.8 - out} 53 ${50 - out} ${end}M${50 + b.nose + 1.2} 50.2C${48.8 + out} 51 ${50.2 + out} 53 ${50 + out} ${end}`;
  // Its shade is a crescent, so that it runs out to nothing at both ends.
  const shade = [-1, 1].map(side => { const x = (offset: number) => 50 + side * offset; return at`M${x(b.nose + 1.2)} 50.2C${x(out - 1.6)} 50.4 ${x(out + .8)} 52.6 ${x(out)} ${end}C${x(out - 1.2)} 53.4 ${x(out - 2)} 51.8 ${x(b.nose + 1.2)} 50.2Z`; }).join('');
  return fill(shade, tone.deep, (b.smiling ? .13 : .07) + b.age * .06) + (b.age ? line(fold, tone.deep, .6, .08 + b.age * .13) : '');
}

function mouth(box: Paintbox, tone: SkinTone, b: Bones, look: Member) {
  const lip = look.lips ?? tone.lip, grin = look.mouth === 'grin';
  // Under a moustache it sits a little lower and runs wider, or its smile would be hidden.
  const hairy = whiskered(look), full = b.lips, half = (grin ? 7.2 : hairy ? look.extras?.includes('goatee') ? 6.2 : 7 : 6.5) - (b.woman ? .5 : 0), y = hairy ? 57.8 : 56;
  const [left, right] = look.mouth === 'smirk' ? [-.8, -2.1] : grin ? [-2.4, -2.4] : [-2, -2];
  const from = at`M${50 - half} ${y + left}`, to = at`${50 + half} ${y + right}`;
  const upper = box.linear([[0, lip], [1, tone.line]], .3, 1, .5, 0), lower = box.linear([[0, lip], [.5, lip], [1, tone.deep]], .3, 0, .7, 1);
  // Where the lips meet, there and back; in a grin, the edge of the upper lip.
  const sag = grin ? .5 : .4;
  const parting = at`C${50 - half * .6} ${y + sag + left * .2} 48.4 ${y + sag + .4} 50 ${y + sag + .2}C51.6 ${y + sag + .4} ${50 + half * .6} ${y + sag + right * .2} ` + to;
  const back = at`C${50 + half * .6} ${y + sag + right * .2} 51.6 ${y + sag + .4} 50 ${y + sag + .2}C48.4 ${y + sag + .4} ${50 - half * .6} ${y + sag + left * .2} ${50 - half} ${y + left}Z`;
  const bow = at`C${50 - half * .5} ${y - 1.2 * full + left * .4} 48.6 ${y - 2 * full - .3} 50 ${y - 1.3 * full - .2}C51.4 ${y - 2 * full - .3} ${50 + half * .5} ${y - 1.2 * full + right * .4} ` + to;
  const bare = b.woman ? 1 : hairy ? .86 : .62;
  let art = '';
  if (grin) {
    // Teeth fill the opening but for the dark at its corners and a sliver over the lower lip.
    art = fill(from + parting + at`C${50 + half * .6} ${y + 4.9} ${50 - half * .6} ${y + 4.9} ${50 - half} ${y + left}Z`, '#4a181b')
      + fill(at`M${50 - half * .84} ${y - 1.2}C${50 - half * .4} ${y + .7} ${50 + half * .4} ${y + .7} ${50 + half * .84} ${y - 1.2}C${50 + half * .5} ${y + 3.7} ${50 - half * .5} ${y + 3.7} ${50 - half * .84} ${y - 1.2}Z`, box.linear([[0, '#9c8c84'], [.4, '#efe7dc'], [.6, '#f4ede3'], [1, '#c9bab0']], 0, 0, 1, 0))
      + line(at`M50 ${y + .5}v1.6M48 ${y + .4}v1.5M52 ${y + .4}v1.5M46.2 ${y}v1.3M53.8 ${y}v1.3`, '#8d7a70', .2, .4)
      + fill(from + at`C${50 - half * .6} ${y + 3.7} ${50 + half * .6} ${y + 3.7} ` + to + at`C${50 + half * .66} ${y + 3.7 + full * 1.5} ${50 - half * .66} ${y + 3.7 + full * 1.5} ${50 - half} ${y + left}Z`, lower, bare)
      + box.spray(tone.gleam, 48.8, y + 3 + full * .4, 2.4, .7, .55);
  } else {
    art = fill(from + parting + at`C${50 + half * .6} ${y + 3 + full * .9 + right * .2} ${50 - half * .6} ${y + 3 + full * .9 + left * .2} ${50 - half} ${y + left}Z`, lower, bare)
      + box.spray(tone.gleam, 48.7, y + 1.5 + full * .3, 2.4, .8, .55);
  }
  art += fill(from + bow + back, upper, bare) + line(from + parting, tone.line, grin ? .35 : .6, .85);
  // The dimples at the corners go wherever the corners go.
  return '<g class="av-mouth">' + box.spray(tone.deep, 50 - half - .2, y + left, 1.5, 1.2, .5) + box.spray(tone.deep, 50 + half + .2, y + right, 1.5, 1.2, .6) + art + '</g>';
}

/** Single hairs, dark and light, and the band where the lamp catches them. */
function hairs(hair: string, guides: readonly Curve[], count: number, band: [number, number], seed: number, wave = 0) {
  const fair = brightness(hair);
  return line(comb(guides, Math.round(count * .55), .03, .95, seed, wave), darken(hair, .62 - fair * .2), .42, .6 - fair * .3)
    + line(comb(guides, Math.round(count * .4), .06, .92, seed + 9, wave), sheen(hair, .45), .3, .6)
    + line(comb(guides, Math.round(count * .65), band[0], band[1], seed + 21), sheen(hair, .5 + fair * .2), .44, .55);
}
/** A mass of hair: its body, wide faint locks to give it depth, then the hairs over them, all cut to its outline. */
function tress(box: Paintbox, hair: string, body: string, guides: readonly Curve[], count: number, band: [number, number] = [.18, .46], seed = 1, wave = 0, over = '', paint = box.linear([[0, sheen(hair, .2)], [.45, hair], [1, darken(hair, .42)]])) {
  return fill(body, paint)
    + `<g clip-path="${box.clip(body)}">` + fill(slivers(guides, Math.round(count * .26), 0, 1, 2.4, seed + 5), darken(hair, .6), .3) + fill(slivers(guides, Math.round(count * .22), .04, .86, 2.2, seed + 13), sheen(hair, .4), .26)
    + hairs(hair, guides, count, band, seed, wave) + over + '</g>';
}
/** The body between the first and last guide of a lock. */
const lock = (outer: Curve, inner: Curve) => {
  const [a, b, c, d, e, f, g, h] = outer, [i, j, k, l, m, n, o, p] = inner;
  return at`M${a} ${b}C${c} ${d} ${e} ${f} ${g} ${h}Q${(g + o) / 2} ${Math.max(h, p) + 3} ${o} ${p}C${m} ${n} ${k} ${l} ${i} ${j}Z`;
};
const flip = (guides: readonly Curve[]) => guides.map(mirror);

/** Short hair swept back from the forehead, the start of most heads here. */
function cropped(c: number): { body: string; guides: Curve[] } {
  const e = 50 - c, f = 50 + c, line = 22.6;
  const body = at`M${e + .3} 41C${e - 2.6} 26 ${e + 1.4} 7.2 48 6.2 62 5.4 ${f + 2.8} 24 ${f - .3} 41C${f - .8} 37 ${f - 1.4} 34 ${f - 1.8} 31C${f - 2.8} 27 ${f - 4.4} ${line - .6} 63 ${line - 2}C59 ${line} 54 ${line - .8} 49 ${line + .2} 44 ${line + .6} 40 ${line - .8} 37 ${line - 2}C${e + 4.4} ${line} ${e + 2.8} 27 ${e + 1.8} 31C${e + 1.4} 34 ${e + .8} 37 ${e + .3} 41Z`;
  return { body, guides: [
    [e + .8, 41.6, e - 1.4, 34, e - 1.4, 26, e + 2.4, 17], [e + 2.4, 31, e + .4, 22, e + 5, 12, 41, 8], [37, line - 1.4, 34.6, 16, 40, 9.6, 49, 6.2],
    [44.4, line + .8, 43, 15, 50, 7.6, 59, 7.4], [52, line + .4, 52, 15, 60, 9.6, 66.4, 12], [59, line, 60, 17, 67, 13.6, f + .4, 21],
    [f - 5, line - .4, f - 2, 21, f + .2, 23, f + 1, 30], [f - 2, 31.4, f - .4, 33, f, 37, f - .6, 41.6],
  ] };
}

/** Curls: short arcs scattered over an oval, sparing a face of half width `face`. */
function curls(x: number, y: number, rx: number, ry: number, count: number, size: number, seed: number, face = 0) {
  let path = '';
  for (let index = 0; index < count; index++) {
    const angle = index * 2.4, away = Math.sqrt((index + .5) / count);
    const px = x + Math.cos(angle) * rx * away + (scatter(index + seed) - .5) * size, py = y + Math.sin(angle) * ry * away + (scatter(index + seed + 40) - .5) * size;
    if (Math.abs(px - 50) < face + 1 && py > 21 + Math.abs(px - 50) * .2) continue;
    const bend = size * (.8 + scatter(index + seed + 80) * .6), turn = (scatter(index + seed + 120) - .5) * 2.6, cos = Math.cos(turn) * bend, sin = Math.sin(turn) * bend;
    path += at`M${px} ${py}q${cos * .2 + sin * 1.3} ${sin * .2 - cos * 1.3} ${cos * 1.5 + sin * .3} ${sin * 1.5 - cos * .3}`;
  }
  return path;
}
/** Loops of hair scattered over an oval, and the lit arc of each. */
function ringlets(x: number, y: number, rx: number, ry: number, count: number, size: number, seed: number) {
  let loops = '', lit = '';
  for (let index = 0; index < count; index++) {
    const angle = index * 2.4, away = Math.sqrt((index + .5) / count), r = size * (.75 + scatter(index + seed + 80) * .5), turn = scatter(index + seed + 120) * 6.3;
    const px = x + Math.cos(angle) * rx * away, py = y + Math.sin(angle) * ry * away;
    loops += at`M${px + Math.cos(turn) * r} ${py + Math.sin(turn) * r}a${r} ${r * .8} 0 1 1 ${-r * (Math.cos(turn) + Math.sin(turn))} ${r * (Math.cos(turn) - Math.sin(turn))}`;
    if (index % 3) lit += at`M${px - r * 1.1} ${py}q0 ${-r} ${r} ${-r * 1.1}`;
  }
  return [loops, lit];
}
function cloud(x: number, y: number, rx: number, ry: number, bumps: number, from = 0, to = Math.PI * 2) {
  let path = '';
  for (let index = 0; index <= bumps; index++) {
    const angle = from + (to - from) * index / bumps, r = 1 + (scatter(index * 5 + 2) - .5) * .05;
    const px = x + Math.cos(angle) * rx * r, py = y + Math.sin(angle) * ry * r;
    const size = Math.PI * (rx + ry) / bumps * .56;
    path += index ? at`A${size} ${size} 0 0 1 ${px} ${py}` : at`M${px} ${py}`;
  }
  return path;
}

/** Hair that falls or stands behind the head. */
function hairBehind(box: Paintbox, look: Member, c: number) {
  const { style, hair, accent } = look, e = 50 - c, f = 50 + c;
  const back = () => box.linear([[0, hair], [.5, darken(hair, .4)], [1, darken(hair, .6)]]);
  switch (style) {
    case 'long': return fill(at`M50 9C${50 - c - 9} 9 ${50 - c - 6} 40 ${50 - c - 5} 80L${50 + c + 5} 80C${50 + c + 6} 40 ${50 + c + 9} 9 50 9Z`, back());
    case 'bob': return fill(at`M50 9C${50 - c - 9} 9 ${50 - c - 7} 38 ${50 - c - 4.4} 56 ${50 - c - 3.6} 62 ${50 - c + 2} 65 ${50 - c + 8} 63.4 46 61.4 54 61.4 ${50 + c - 8} 63.4 ${50 + c - 2} 65 ${50 + c + 3.6} 62 ${50 + c + 4.4} 56 ${50 + c + 7} 38 ${50 + c + 9} 9 50 9Z`, back());
    // A mane, brushed back over the ears to the nape.
    case 'swept': return fill(at`M50 8C${e - 6} 8 ${e - 9} 30 ${e - 5} 42 ${e - 4.4} 50 ${e} 57 ${e + 8} 59H${f - 8}C${f} 57 ${f + 4.4} 50 ${f + 5} 42 ${f + 9} 30 ${f + 6} 8 50 8Z`, back());
    case 'pony': {
      const guides: Curve[] = [[62, 12, 82, 4, 86, 40, 76, 78], [64, 14, 78, 14, 78, 46, 73, 82], [66, 18, 73, 24, 73, 50, 68, 76]];
      return fill(wisps(guides, 8, .6, 7, 1.2), darken(hair, .14)) + tress(box, hair, lock(guides[0], guides[2]), guides, 20, [.2, .42], 5)
        + `<ellipse cx="65.5" cy="14.4" rx="2.4" ry="3.4" transform="rotate(-38 65.5 14.4)" fill="${box.linear([[0, accent], [1, darken(accent, .45)]])}"/>`;
    }
    case 'bun': {
      const knot = at`M39.5 9C38 1 45 -2 51 -1.4 58 -1 62 4 60.4 9.4 58 15 42 15 39.5 9Z`;
      return tress(box, hair, knot, [[40, 10, 40, 0, 52, -2, 59, 5], [43, 12, 44, 3, 52, 1, 59, 8], [47, 13, 49, 6, 54, 5, 58, 11]], 12, [.2, .5], 4);
    }
    default: return '';
  }
}

function braid(box: Paintbox, look: Member, side: 1 | -1, c: number) {
  const x = (offset: number) => 50 + side * offset;
  let links = '', shine = '', gaps = '', core = '';
  for (let index = 0; index < 9; index++) {
    const y = 42 + index * 4.6, mid = c + 1.2 + Math.sin(index * .5) * 1.1, wide = 3.5 - index * .13;
    core += (index ? 'L' : 'M') + at`${x(mid)} ${y + 2}`;
    links += at`M${x(mid + .5)} ${y + 5.4}C${x(mid - wide - .6)} ${y + 4.4} ${x(mid - wide - .4)} ${y + .4} ${x(mid - 1)} ${y - 1}C${x(mid + 1.6)} ${y + .4} ${x(mid + 1.6)} ${y + 3.4} ${x(mid + .5)} ${y + 5.4}ZM${x(mid - .5)} ${y + 7.6}C${x(mid + wide + .6)} ${y + 6.6} ${x(mid + wide + .4)} ${y + 2.4} ${x(mid + 1)} ${y + 1.2}C${x(mid - 1.6)} ${y + 2.6} ${x(mid - 1.4)} ${y + 5.8} ${x(mid - .5)} ${y + 7.6}Z`;
    shine += at`M${x(mid - 2.3)} ${y + 1.4}l${side * 2.1} 2.6M${x(mid + 2.2)} ${y + 3.6}l${side * -2.1} 2.6`;
    gaps += at`M${x(mid - wide + 1.2)} ${y + 4.4}L${x(mid + .4)} ${y + 5.6}M${x(mid + wide - 1.2)} ${y + 6.6}L${x(mid - .4)} ${y + 7.8}`;
  }
  const end = c + 1.2 + Math.sin(4.5) * 1.1;
  return fill(at`M${x(end - 1.6)} 86L${x(end + 1.8)} 86C${x(end + 2.4)} 91 ${x(end + .6)} 94 ${x(end + .2)} 95 ${x(end - 1.6)} 92 ${x(end - 2)} 90 ${x(end - 1.6)} 86Z`, look.hair)
    + line(core, darken(look.hair, .3), 3.4) + fill(links, box.linear([[0, lighten(look.hair, .14)], [1, darken(look.hair, .3)]])) + line(gaps, darken(look.hair, .75), .6, .8) + line(shine, sheen(look.hair, .6), .4, .6)
    + `<path d="${at`M${x(end - 2)} 84.4h${side * 4.2}v2.6h${side * -4.2}Z`}" fill="${box.linear([[0, lighten(look.accent, .3)], [1, darken(look.accent, .4)]])}"/>`;
}

/** Hair on the crown, the sides and the forehead. */
function hairInFront(box: Paintbox, look: Member, c: number) {
  const { hair, style } = look;
  const e = 50 - c, f = 50 + c;
  switch (style) {
    case 'crop': case 'band': {
      const crop = cropped(c);
      return tress(box, hair, crop.body, crop.guides, 44, [.3, .6]);
    }
    case 'pony': case 'bun': {
      // Drawn back tight to where it is tied.
      const [tx, ty, ox, oy] = style === 'bun' ? [50, 6, 38, 5] : [63, 11, 37, 2];
      const body = at`M${e + .2} 42C${e - 1.8} 26 ${e + 3} 7.2 50 7.2S${f + 1.8} 26 ${f - .2} 42C${f - 1} 36 ${f - 2} 32 ${f - 4.4} 28 62 22.6 55 20.8 50 20.8S38 22.6 ${e + 4.4} 28C${e + 2} 32 ${e + 1} 36 ${e + .2} 42Z`;
      const guides: Curve[] = [
        [e + .5, 41, e - 3.8, 20, ox, oy, tx, ty], [e + 2, 33, e - 1, 18, ox + 3, oy + 4, tx, ty], [e + 6, 25.4, e + 7, 18, 44, 9.6, tx, ty], [44, 21.4, 45, 17, 49, 11, tx, ty],
        [54, 21.2, 55, 17, 57, 13, tx, ty], [f - 7, 24.6, f - 7, 18, 63, 13, tx, ty], [f - 2.4, 31, f - .4, 21, 67, 10, tx, ty], [f - .4, 41, f + 3, 22, f - 6, 3, tx, ty],
      ];
      // One lock over the far brow has gone grey before the rest.
      const lock = look.temples && box.spray(look.temples, 57.4, 16, 2.6, 7.4, .55, 8) + line(comb([[54.4, 21.2, 55, 17, 55, 13, tx, ty], [60, 22.4, 61, 17, 58.6, 12, tx, ty]], 15, .01, .92, 5), look.temples, .5, .9);
      return tress(box, hair, body, guides, 44, [.3, .56], 1, 0, lock);
    }
    case 'side': {
      const body = at`M${e + .4} 43C${e - 2.4} 27 ${e + 2} 9.6 48 8C62 6.6 ${100 - e + 2.6} 24 ${100 - e - .4} 43C${100 - e - 1} 38 ${100 - e - 1.6} 34 ${100 - e - 3} 30C${100 - e - 6} 24.4 58 23 50 21.6 45 20.4 41 18.6 39.4 16.6 38 21 ${e + 4.4} 25.6 ${e + 2.8} 31 ${e + 2} 35 ${e + 1} 39 ${e + .4} 43Z`;
      const over: Curve[] = [[41, 12.4, 46, 7, 58, 6, f - 1, 22], [40, 14, 48, 10, 62, 8.6, f + .2, 33], [39.4, 15.4, 48, 16, 62, 14, f - .6, 33], [39.6, 16.4, 46, 21, 60, 19, f - 2.6, 31]];
      const near: Curve[] = [[39, 16.6, 36, 20, e + 3.4, 24, e + 1.8, 38], [39.2, 14.6, 32, 16, e + .4, 24, e + .6, 40], [40, 10.6, 33, 11, e - .6, 20, e, 35]];
      return tress(box, hair, body, over, 32, [.16, .44], 1, 0, hairs(hair, near, 16, [.2, .5], 7)) + line('M39.6 16.6C40 14.6 40.6 13 41.6 11.6', darken(hair, .7), .6, .5);
    }
    case 'long': {
      const left: Curve[] = [[50, 6.8, 20, 4, 32, 46, 21, 82], [49.8, 11, 24, 12, 33, 46, 25.6, 85], [49.8, 15, 30, 16, 32, 46, 30, 84], [49.9, 19.6, 34, 22.4, 31, 46, 35, 80]];
      const right = flip(left);
      return fill(wisps(left, 9, .6, 7, 1.3) + wisps(right, 9, .6, 6, 1.3), darken(hair, .16)) + tress(box, hair, lock(left[0], left[3]), left, 17, [.2, .4], 2) + tress(box, hair, lock(right[0], right[3]), right, 17, [.24, .4], 6)
        + line('M50 7V18.6', darken(hair, .6), .4, .5);
    }
    case 'bob': {
      // Cut level and turned under at the ends.
      const left: Curve[] = [[48, 8.6, 23, 7, 22.6, 38, 25.6, 58], [50, 9.6, 28, 11, 26.6, 44, 31, 65], [52, 12, 36, 16, 32, 40, 37.6, 63]];
      const lobe = (x: (value: number) => number) => at`M${x(48)} 8.6C${x(23)} 7 ${x(22.6)} 38 ${x(25.4)} 56 ${x(26)} 61 ${x(28)} 64.6 ${x(32)} 65 ${x(35.6)} 65.2 ${x(38.4)} 63.4 ${x(37.6)} 60.4 ${x(33.8)} 48 ${x(33)} 34 ${x(36)} 22 ${x(41)} 14 ${x(52)} 12 ${x(52)} 12Z`;
      const right = flip(left);
      const fringe: Curve[] = [[52, 9, 38, 10, 33, 20, 33, 32], [52, 9, 44, 12, 42, 22, 43, 31.4], [52, 9, 52, 14, 52, 22, 52, 31], [52, 9, 60, 11, 63, 20, 66.6, 32]];
      return tress(box, hair, lobe(value => value), left, 17, [.3, .5], 2) + tress(box, hair, lobe(value => 100 - value), right, 17, [.3, .5], 6)
        + tress(box, hair, 'M52 9C36 8 32 20 32.2 31.6 38 30.8 45 31.4 50 31 56 31.4 62 30.8 67.8 31.6 68 20 64 8 52 9Z', fringe, 26, [.45, .72], 4);
    }
    case 'braids': {
      const left: Curve[] = [[50, 7, 30, 6, e - 1.6, 23, e - .4, 46], [49.8, 12, 34, 11, e, 24, e + .4, 46], [49.6, 20, 40, 21, e + 3.6, 26, e + 1.4, 44]];
      const right = flip(left);
      return tress(box, hair, lock(left[0], left[2]), left, 16, [.24, .5], 2) + tress(box, hair, lock(right[0], right[2]), right, 16, [.24, .46], 6)
        + line('M50 7.2V19.4', darken(hair, .8), .4, .7) + braid(box, look, -1, c) + braid(box, look, 1, c);
    }
    case 'curly': {
      const mass = cloud(50, 22, c + 4.5, 15.5, 17, Math.PI * .92, Math.PI * 2.08) + at`C${f + 3} 33 ${f + 1} 38 ${f - .4} 41 ${f - 1.4} 36 ${f - 1.6} 30 63 25.6`
        + 'A2.4 2.4 0 0 1 58.8 24A2.6 2.6 0 0 1 54 23.4 2.4 2.4 0 0 1 49.4 23.6 2.6 2.6 0 0 1 44.8 23.2 2.4 2.4 0 0 1 40.6 24.2 2.2 2.2 0 0 1 37 25.6C' + at`${e + 1.6} 31 ${e + 1.4} 36 ${e + .4} 41 ${e - 1} 38 ${e - 3} 33 ${e - 4} 26Z`;
      // Ringlets, one layer over another: each a dark loop, its hair, and the light along the top of it.
      const [low, lowLit] = ringlets(50, 16.6, c + 3.6, 9.6, 50, 1.7, 5), [near, nearLit] = ringlets(e - .8, 32, 1.4, 7, 8, 1.2, 31), [far, farLit] = ringlets(f + .8, 32, 1.4, 7, 8, 1.2, 37), [high, highLit] = ringlets(48.6, 14.4, c, 8.4, 26, 1.9, 11);
      return fill(mass, box.radial([[0, darken(hair, .1)], [1, darken(hair, .6)]], .34, .24, .85))
        + `<g clip-path="${box.clip(mass)}">` + line(low + near + far, hair, 1.5, .8) + line(lowLit + nearLit + farLit, sheen(hair, .3), .5, .5) + line(high, darken(hair, .6), 2.4, .5) + line(high, lighten(hair, .06), 1.6) + line(highLit, sheen(hair, .45), .5, .6)
        + box.spray(sheen(hair, .5), 40, 11, 12, 7, .3, -28) + box.spray(darken(hair, .7), f, 26, 9, 16, .5) + box.spray(darken(hair, .7), 50, 25, 14, 3, .4) + '</g>';
    }
    case 'afro': {
      // One round mass with the face let into it, its coils too fine to count.
      const mass = cloud(50, 26, 29.5, 24.6, 30, Math.PI * .8, Math.PI * 2.2) + at`C73.6 45 ${f + 3} 47.6 ${f + 1} 45.4 ${f} 44.4 ${f - .5} 43 ${f - .7} 41.4 ${f - 1} 33 ${f - 2.6} 27 62 23.6 55 21 45 21 38 23.6 ${e + 2.6} 27 ${e + 1} 33 ${e + .7} 41.4 ${e + .5} 43 ${e} 44.4 ${e - 1} 45.4 ${e - 3} 47.6 26.4 45 26 40.6Z`;
      return `<path d="${mass}" fill="${box.radial([[0, sheen(hair, .24)], [.45, hair], [1, darken(hair, .5)]], .32, .22, .85)}"/>`
        + line(curls(50, 25, 27, 22, 150, .8, 3, c), darken(hair, .7), .5, .5) + line(curls(49.4, 23.6, 27, 21, 160, .7, 9, c), sheen(hair, .5), .28, .5)
        + box.spray(sheen(hair, .5), 37, 10, 12, 6, .3, -34) + line(curls(50, 21.6, c - 4, 1.4, 22, .8, 5), hair, .5, .8);
    }
    case 'spiky': {
      // Cropped at the sides, long and choppy on top: the back pushed up and over, the front falling on the forehead.
      const crop = cropped(c);
      const top = 'M32.6 27C29 20.7 29.6 14 33.4 10.3 32.8 8.6 33.4 7 34.6 5.6 35 7.2 36.2 7.6 37.6 7 39.4 4.9 41.8 3.2 45 2.3 44.2 4 45 4.5 46.4 4.1 49.6 2.7 53.4 2 57.4 2.3 56 3.4 56.2 4.3 57.6 4.5 61.4 4.3 65.4 5.4 68.6 7.9 66.8 7.7 66.2 8.5 67.2 9.4 70.4 11.5 72.6 14.8 73.4 18.5 72 17.5 71 17.8 71 19.3 71.2 22 70.2 25.2 68.4 27.9 62 21.6 40 21.6 32.6 27Z';
      const front = 'M34.4 11C42 4.6 60 5 68.4 13.6 70 19 70 24 69 27.8 67.4 26 66.6 24.4 66 22.8 65.8 25.4 65 27.4 63.6 29.2 61 27.8 59.2 25.6 58.4 23 57.8 26.4 56 29 53.6 30.6 50.4 29 48.4 26.4 47.4 23.4 46.8 26 45.2 28 43 29.2 40 27.8 38 25.6 37.2 23.2 36 25 34.4 26.6 32.4 27.6 31 22 32 15 34.4 11Z';
      const back: Curve[] = [[33, 27, 28, 18, 30, 10.8, 36, 6.3], [37, 20.7, 31, 12.6, 38, 5.8, 47, 3.2], [46, 18, 42, 9.9, 50, 3.6, 60, 4.1], [56, 18, 55, 9.9, 62, 7.2, 69.4, 10.3], [64, 20.7, 66, 13.5, 70, 14.4, 73, 19.4]];
      const fall: Curve[] = [[37.4, 8, 31, 14, 31.6, 22, 33, 28], [43, 6, 35, 14, 37, 24, 43.4, 29.4], [50, 5, 45, 15, 47.4, 26, 54, 30.6], [58, 6, 56, 15, 58, 25, 64, 29.2], [66, 10, 67.4, 16, 68, 23, 69.2, 28]];
      // The fringe has no edge where it leaves the crown: its colour fades in on the way down.
      return tress(box, hair, crop.body, crop.guides, 14, [.3, .6]) + tress(box, darken(hair, .1), top, back, 26, [.4, .7], 3) + `<path d="${front}" fill="${box.linear([[.5, darken(hair, .8), 0], [.8, darken(hair, .8)]], 0, 0, 0, 1)}" opacity=".22" transform="translate(.4 .8)"/>`
        + tress(box, hair, front, fall, 30, [.36, .62], 8, 0, '', box.linear([[.05, hair, 0], [.5, hair], [1, darken(hair, .36)]], 0, 0, .2, 1));
    }
    case 'quiff': {
      const body = at`M${e + .4} 42C${e - 2.6} 28 ${e - .4} 17 36 11 42 5.6 55 3.2 63.6 7 71 10.6 ${100 - e + 2.4} 26 ${100 - e - .4} 42 ${100 - e - 1} 37 ${100 - e - 2} 33 ${100 - e - 3} 30 ${100 - e - 5} 25 60 21.4 53 20.6 45 20.2 38 22 ${e + 5} 25.6 ${e + 2.8} 30 ${e + 2} 35 ${e + .4} 42Z`;
      const guides: Curve[] = [[e + 1, 40, e - 2.4, 22, 34, 10, 46, 5.4], [e + 4, 27, 31, 13, 45, 4, 63, 6.6], [38, 23, 36, 11, 54, 5, 69, 10.4], [45, 21.4, 46, 13, 60, 10, 71, 19], [53, 21, 56, 15, 66, 16, 100 - e, 29], [59, 22, 64, 21, 68, 26, 100 - e - .4, 40]];
      return tress(box, hair, body, guides, 54, [.28, .56]);
    }
    case 'swept': {
      // No parting: brushed straight back from a high forehead, in waves, and full over the ears.
      const body = at`M${e - .4} 45C${e - 4.6} 43 ${e - 7} 38 ${e - 5.6} 33 ${e - 8} 28 ${e - 6} 20 ${e - 1.4} 16 ${e + 1} 9 38 5.6 43 5.4 48 1.8 57 2 61.6 5 67 5.6 ${f + 1} 10 ${f + 2} 15.4 ${f + 6.6} 20 ${f + 8} 28 ${f + 5.6} 33 ${f + 7} 38 ${f + 4.6} 43 ${f + .4} 45 ${f - .6} 41 ${f - .8} 35 ${f - 2.4} 30 ${f - 5} 23.6 58 20 50 19.8 42 20 ${e + 5} 23.6 ${e + 2.4} 30 ${e + .8} 35 ${e + .6} 41 ${e - .4} 45Z`;
      const left: Curve[] = [[e + 1.2, 36, e - .6, 36, e - 2.2, 40, e - 2.4, 45], [e + 2.4, 30, e - 2, 28, e - 5, 34, e - 5, 43], [e + 4.4, 26, e, 18, e - 6.4, 23, e - 6, 36], [40, 21.8, 36, 12, 29, 13, e - 5.4, 26], [46.4, 20, 44, 9, 38, 6, e - 1, 16]];
      const guides = [...left, [53, 19.8, 53, 10, 50, 4, 47, 3] as Curve, ...flip(left).reverse()];
      // Grey comes in as a bloom over the ears with single hairs in it, not as stripes.
      const silver = look.temples ?? hair;
      const grey = [left, flip(left)].map((side, index) => {
        const x = index ? f + 2.4 : e - 2.4;
        return box.spray(silver, x, 35, 5.4, 11, .75, index ? -14 : 14) + line(comb(side.slice(0, 3), 12, .04, .9, 3 + index), silver, .34, .8);
      }).join('');
      return tress(box, hair, body, guides, 34, [.12, .4], 1, 0, box.spray(sheen(hair, .6), 42, 10, 10, 4.4, .4, -20) + grey);
    }
    default: return '';
  }
}

/** Hair showing at the temples and the nape under a hat. */
function temples(look: Member, c: number) {
  const e = 50 - c;
  const left: Curve[] = [[e - .6, 27, e - 1, 32, e - .6, 38, e + .3, 45], [e + 3.6, 27, e + 3.4, 32, e + 1.4, 38, e + .9, 45]];
  const right = flip(left);
  return fill(lock(left[0], left[1]) + lock(right[0], right[1]), look.hair) + line(comb(left, 6) + comb(right, 6), darken(look.hair, .6), .5, .5) + line(comb(left, 5, 0, .8, 4), lighten(look.hair, .4), .4, .5);
}

function hat(box: Paintbox, look: Member, b: Bones) {
  const { accent, hat: cloth = accent } = look, c = b.cheek;
  const felt = box.linear([[0, lighten(cloth, .3)], [.35, cloth], [1, darken(cloth, .6)]]);
  const seam = darken(cloth, .65), lit = lighten(cloth, .5);
  /** What a brim throws on the forehead: its own shape over and over, so it has no edge. */
  const shadow = (brim: string, fall: number) => `<g clip-path="${box.clip(headOutline(b))}" fill="#1a0a08">${[.3, .55, .8, 1.05].map(far => `<path d="${brim}" opacity=".15" transform="translate(${tenth(far * .6)} ${tenth(fall * far)})"/>`).join('')}</g>`;
  switch (look.style) {
    case 'cap': {
      const crown = at`M${50 - c - 1.4} 29C${50 - c - 3} 13 38 5.4 50 5.4S${50 + c + 3} 13 ${50 + c + 1.4} 29C62 24 38 24 ${50 - c - 1.4} 29Z`;
      const peak = at`M${50 - c - .6} 28.4C36 22.4 64 22.4 ${50 + c + .6} 28.4 ${50 + c + 5} 31.4 ${50 + c + 4} 36.4 ${50 + c - 1} 35.4 62 30.6 38 30.6 ${50 - c + 1} 35.4 ${50 - c - 4} 36.4 ${50 - c - 5} 31.4 ${50 - c - .6} 28.4Z`;
      return temples(look, c) + shadow(peak, 3.6) + fill(crown, felt)
        + crease('M50 5.6C49.4 12 49.4 19 50 25M44 6.2C37.4 11 34.6 19 35 27M56 6.2C62.6 11 65.4 19 65 27', seam, .5, .7)
        + line('M50.8 6C50.2 12 50.2 19 50.8 25', lit, .3, .45) + box.spray(lit, 41, 13, 6, 6, .55, -30)
        + `<ellipse cx="50" cy="5.8" rx="1.8" ry=".9" fill="${cloth}"/>`
        + `<path d="M46.2 15.4h7.6l-1 5.4h-5.6Z" fill="${lighten(cloth, .85)}" opacity=".9"/><circle cx="50" cy="18" r="1.7" fill="${darken(cloth, .4)}"/>`
        + fill(peak, box.linear([[0, lighten(cloth, .32)], [.4, cloth], [1, darken(cloth, .55)]], 0, 0, .6, 1))
        + line(at`M${50 - c + .4} 30C37 24.6 63 24.6 ${50 + c - .4} 30M${50 - c + .2} 32C37 26.8 63 26.8 ${50 + c - .2} 32`, seam, .3, .55)
        + line(at`M${50 - c - 3} 34.8C${50 - c - 1} 36 ${50 - c + 1} 35.2 ${50 - c + 1.6} 34.9 38 30.8 62 30.8 ${50 + c - 1.6} 34.9`, darken(cloth, .75), .9, .8);
    }
    case 'fedora': {
      const crown = 'M31.6 25C31 11 36 3.4 43.6 3 47 2.8 48 5 50.4 5 53 5 54 2.8 57 3.2 64.6 4 69 12 68.4 25 60 21.6 40 21.6 31.6 25Z';
      const brim = 'M13.4 26.6C18 21.4 30 24.8 50 22.2 70 24.8 82 21.4 86.6 26.6 88.6 31 78 33.6 68 31.2 58 29 42 29 32 31.2 22 33.6 11.4 31 13.4 26.6Z';
      return temples(look, c) + shadow(brim, 5.4) + fill(crown, felt)
        + box.spray('#000000', 50.4, 7.4, 4.6, 6.6, .55) + box.spray(lit, 38, 11, 3.6, 7.4, .6, 14) + box.spray(lit, 57, 6.4, 3, 3, .35)
        + crease('M42 5.4C44 9 44.6 13 44 17M59 5.8C57 9.6 56.4 13 57 17', seam, .6, .5)
        + fill('M31.5 18.4C40 14.8 60 14.8 68.6 18.4L68.4 25.6C60 22 40 22 31.6 25.6Z', box.linear([[0, lighten(accent, .2)], [.4, accent], [1, darken(accent, .6)]], 0, 0, 1, .2))
        + fill('M63.4 16.6l4.4 1.4-.4 6-4 -1.6Z', darken(accent, .35)) + fill(brim, box.linear([[0, lighten(cloth, .34)], [.4, cloth], [1, darken(cloth, .6)]], 0, .2, 1, .8))
        + line('M14 26.2C19 22.4 31 25.6 50 23', lit, .5, .5) + line('M14.6 29.6C20 32.6 27 31.4 32 30.4 42 28.2 58 28.2 68 30.4 74 32 82 32 85.8 29', darken(cloth, .8), 1, .8);
    }
    case 'flatcap': {
      const crown = at`M${50 - c - 2.4} 30C${50 - c - 7} 18 34 5 52 5.4S${50 + c + 7} 17 ${50 + c + 2} 30C62 24 38 24.4 ${50 - c - 2.4} 30Z`;
      const visor = at`M${50 - c - 1} 28.6C38 23 62 23 ${50 + c + 1} 28.4 ${50 + c + 3} 32 ${50 + c} 34.6 ${50 + c - 2} 33.8 60 29.8 40 29.8 ${50 - c + 2} 34 ${50 - c} 34.8 ${50 - c - 3} 32 ${50 - c - 1} 28.6Z`;
      return temples(look, c) + shadow(visor, 3.4) + fill(crown, felt) + fill(crown, tweed(box, cloth))
        + crease('M52 5.8C45 11 43.4 18 45 25M52 5.8C60 11 65 18 65.6 26', seam, .55, .7) + box.spray(lit, 38, 14, 8, 5, .5, -28)
        + `<ellipse cx="52" cy="5.8" rx="2" ry="1" fill="${darken(cloth, .15)}"/>`
        + fill(visor, box.linear([[0, lighten(cloth, .16)], [.4, darken(cloth, .12)], [1, darken(cloth, .65)]]))
        + line(at`M${50 - c + .6} 31C40 26.8 60 26.8 ${50 + c - .6} 31`, lit, .35, .45) + line(at`M${50 - c - 1} 33.4C${50 - c + 1} 34.6 ${50 - c + 2} 33.9 ${50 - c + 3} 33.5 41 29.9 59 29.9 ${50 + c - 3} 33.4`, darken(cloth, .8), .8, .8);
    }
    case 'beanie': {
      const crown = at`M${50 - c - 1.8} 28C${50 - c - 3.6} 14 38 5.6 50 5.6S${50 + c + 3.6} 14 ${50 + c + 1.8} 28Z`;
      const cuff = at`M${50 - c - 2} 24.6C38 19.6 62 19.6 ${50 + c + 2} 24.6 ${50 + c + 2.8} 28 ${50 + c + 2.6} 31 ${50 + c + 1.6} 33.4 62 28 38 28 ${50 - c - 1.6} 33.4 ${50 - c - 2.6} 31 ${50 - c - 2.8} 28 ${50 - c - 2} 24.6Z`;
      const ribs: Curve[] = [[50 - c - 1, 26, 50 - c - 1, 15, 40, 8, 49, 6], [40, 23, 40, 15, 45, 8, 50, 6], [60, 23, 60, 15, 55, 8, 50, 6], [50 + c + 1, 26, 50 + c + 1, 15, 60, 8, 51, 6]];
      const turn: Curve[] = [[50 - c - 1.4, 25, 50 - c - 2, 28, 50 - c - 2, 30, 50 - c - 1, 32.6], [43, 21.6, 42.8, 24, 42.8, 27, 43, 29.4], [57, 21.6, 57.2, 24, 57.2, 27, 57, 29.4], [50 + c + 1.4, 25, 50 + c + 2, 28, 50 + c + 2, 30, 50 + c + 1, 32.6]];
      const wool = cloud(50, 4.6, 5.8, 5.2, 13);
      return temples(look, c) + shadow(cuff, 2) + fill(crown, felt) + line(rows(ribs, 15), seam, .7, .55) + line(rows(ribs, 14, .5), lit, .5, .4)
        + fill(cuff, box.linear([[0, lighten(cloth, .4)], [.4, lighten(cloth, .06)], [1, darken(cloth, .55)]], 0, 0, 1, .5)) + line(rows(turn, 21), seam, .6, .5) + line(rows(turn, 20, .5), lit, .4, .45)
        + line(at`M${50 - c - 1} 33C38 28 62 28 ${50 + c + 1} 33`, darken(cloth, .8), .8, .7)
        + fill(wool, box.radial([[0, lighten(accent, .4)], [.6, accent], [1, darken(accent, .55)]], .36, .3, .75)) + line(curls(50, 4.6, 4.6, 4, 26, .9, 3), darken(accent, .5), .4, .55);
    }
    default: return '';
  }
}
/** Evenly spaced rows between guides, for knitting and pleats. */
function rows(guides: readonly Curve[], count: number, offset = 0) {
  let path = '';
  for (let index = 0; index < count; index++) {
    const place = Math.min(.999, (index + offset) / (count - 1)) * (guides.length - 1);
    const [a, b, c, d, e, f, g, h] = between(guides[Math.floor(place)], guides[Math.floor(place) + 1], place % 1);
    path += at`M${a} ${b}C${c} ${d} ${e} ${f} ${g} ${h}`;
  }
  return path;
}
/** Herringbone: a tile of short strokes leaning one way, then the other. */
function tweed(box: Paintbox, cloth: string) {
  return box.weave(line('M.2 .2l1.4 1.5M.2 2.6l1.4 1.5', lighten(cloth, .5), .4, .4) + line('M2 1.7l1.4 -1.5M2 4.1l1.4 -1.5', darken(cloth, .6), .45, .5), 3.6, 4.8);
}

/** Beards and moustaches grow in strands that cross their own edge, so the skin shows through at the rim. */
function whiskers(box: Paintbox, look: Member, b: Bones, has: (extra: Extra) => boolean) {
  const { hair } = look;
  const { cheek: c, jaw: j, foot } = b;
  const pale = sheen(hair, .45), dark = darken(hair, .6);
  let art = '';
  if (has('stubble')) {
    // A shade with no edge; the grain in it is finer than the eye can count, so a tile of it will do.
    let grains = '';
    for (let index = 0; index < 26; index++) grains += at`M${.2 + (index * .7549 % 1) * 4.6} ${.2 + (index * .5698 % 1) * 4.6}h.1`;
    const zone = (inset: number) => at`M${50 - c} ${46 + inset}Q${50 - j + 4} ${52 + inset} 43 ${52.4 + inset * .2} 50 ${50.8 + inset * .3} 57 ${52.4 + inset * .2} ${50 + j - 4} ${52 + inset} ${50 + c} ${46 + inset}V70H${50 - c}Z`;
    const grain = box.weave(line(grains, brightness(hair) > .5 ? darken(hair, .3) : hair, .2), 5, 5);
    art += `<g clip-path="${box.clip(headOutline(b))}">` + box.spray(hair, 50 - j - 1, 55, 7, 11, .24, 14) + box.spray(hair, 50 + j + 1, 55, 7, 11, .26, -14) + box.spray(hair, 50, foot - 1, 17, 7.6, .38) + box.spray(hair, 50, 53.4, 9, 2.4, .2)
      + fill(zone(0), grain, .14) + fill(zone(2), grain, .18) + '</g>';
  }
  if (has('beard') || has('longbeard')) {
    const long = has('longbeard'), end = long ? 84 : foot + 5.4, wide = long ? 1 : .9;
    const body = at`M${50 - c + .2} 41.8C${50 - c + 1.4} 47.8 ${50 - j + 2.6} 52.2 43.6 53.4 47 52.2 53 52.2 56.4 53.4 ${50 + j - 2.6} 52.2 ${50 + c - 1.4} 47.8 ${50 + c - .2} 41.8 ${50 + c + .6} 52.8 ${50 + j * wide + 1} ${(end + 56) / 2} 50 ${end} ${50 - j * wide - 1} ${(end + 56) / 2} ${50 - c - .6} 52.8 ${50 - c + .2} 41.8Z`;
    const left: Curve[] = [
      [50 - c + .6, 43, 50 - c - .8, 54, 50 - j * wide - .6, (end + 58) / 2, 47, end + 1], [50 - c + 3, 49, 50 - j, 57, 41, (end + 60) / 2, 48, end + .8],
      [42.8, 54.4, 41.6, 61, 45, (end + 62) / 2, 49, end + .6], [47, 61.6, 47, 65, 48.6, (end + 63) / 2, 50, end + .6],
    ];
    const guides = [...left, ...flip(left).reverse()];
    art += box.spray(dark, 50, foot + 3, 14, 8, .4) + box.spray(hair, 50 - c + 6, 50.4, 6, 2.6, .5, 34) + box.spray(hair, 50 + c - 6, 50.4, 6, 2.6, .5, -34) + fill(body, box.linear([[0, lighten(hair, .12)], [.45, hair], [1, darken(hair, .42)]], .1, 0, .9, 1), .94)
      + line(comb(guides, 28, 0, .98, 2), dark, .54, .38) + line(comb(guides, 29, .02, .9, 5), pale, .34, .6)
      + box.spray(dark, 50, 60.6, 5.4, 1.6, .4);
  }
  if (has('goatee')) {
    const guides: Curve[] = [[42, 55, 41, 61, 43.6, 67, 48, 70.4], [43.6, 60.2, 43.2, 64, 45, 68, 48.6, 71], [47.2, 62.2, 47, 65, 48, 69, 49.6, 71.6], [52.8, 62.2, 53, 65, 52, 69, 50.4, 71.6], [56.4, 60.2, 56.8, 64, 55, 68, 51.4, 71], [57.8, 55, 59, 61, 56.4, 67, 52, 70.4]];
    art += fill('M42.4 53.6C40.4 59.6 42.4 68 50 70.6 57.6 68 59.6 59.6 57.6 53.6 57.6 59 54.6 61.4 50 61.4S42.4 59 42.4 53.6Z', box.linear([[0, lighten(hair, .1)], [1, darken(hair, .4)]]), .88)
      + line(comb(guides, 22, 0, 1, 2), dark, .5, .4) + line(comb(guides, 18, 0, .9, 6), pale, .35, .5);
  }
  return art;
}

const whiskered = (look: Member) => look.extras?.some(extra => ['beard', 'longbeard', 'goatee', 'moustache', 'handlebar'].includes(extra)) ?? false;

/** Over the upper lip, so it is drawn after the mouth. Its ends follow the smile up. */
function moustache(box: Paintbox, look: Member) {
  const { hair } = look;
  if (look.extras?.includes('handlebar')) {
    const half: Curve = [50, 52.4, 47.4, 50, 44.2, 51, 42, 53.8, 40.6, 55.4, 38.4, 55, 38.3, 52.8, 38.3, 51, 40.3, 50.9, 40.4, 52.3, 40.5, 53, 39.8, 53.2, 39.6, 52.6, 39.2, 48.8, 35.9, 50, 36.4, 53.6, 36.9, 57.8, 41.2, 58.8, 44.6, 57.7, 47, 56.9, 49, 56, 50, 54.8];
    const side = (curve: Curve) => at`M${curve[0]} ${curve[1]}C` + curve.slice(2).map(value => at`${value}`).join(' ') + 'Z';
    const left: Curve[] = [[49.6, 52.6, 46.6, 50.8, 43.6, 52.8, 39.4, 56], [49.6, 53.8, 46.6, 53.4, 43.4, 56.2, 38.2, 55.6], [49.6, 54.9, 47, 56.2, 43.4, 58.4, 37, 54]];
    return fill(side(half) + side(mirror(half)), box.linear([[0, sheen(hair, .3)], [.5, hair], [1, darken(hair, .4)]], 0, 0, .3, 1))
      + line(comb(left, 9, 0, 1, 2) + comb(flip(left), 9, 0, 1, 4), darken(hair, .6), .4, .45) + line(comb(left, 8, .05, .95, 6) + comb(flip(left), 7, .05, .9, 8), sheen(hair, .6), .3, .7);
  }
  const reach = look.extras?.includes('goatee') ? 7.4 : 8.4;
  const left: Curve[] = [[49.8, 51.8, 47, 51, 44.6, 52.8, 50 - reach, 55], [49.8, 53.6, 47.4, 53.8, 45, 55, 50 - reach + .4, 55.4], [49.8, 54.8, 48, 55.4, 45.4, 56.2, 50 - reach + 1, 55.7]];
  const right = flip(left);
  return fill(at`M50 52C47.6 50.2 44.8 52 ${50 - reach - .6} 54.8 ${50 - reach + 2} 56.8 47 56.8 50 54.8 53 56.8 ${50 + reach - 2} 56.8 ${50 + reach + .6} 54.8 55.2 52 52.4 50.2 50 52Z`, box.linear([[0, sheen(hair, .2)], [.5, hair], [1, darken(hair, .4)]]), .94)
    + (look.extras?.includes('moustache') ? line('M43 55.6C40.6 56.4 38.8 55.2 39.4 53M57 55.6C59.4 56.4 61.2 55.2 60.6 53', hair, .9) : '')
    + line(comb(left, 9, 0, 1, 2) + comb(right, 9, 0, 1, 4), darken(hair, .6), .4, .4) + line(comb(left, 9, .05, .95, 6) + comb(right, 8, .05, .8, 8), sheen(hair, .45), .28, .6);
}

function spectacles(box: Paintbox, b: Bones, frame: string) {
  const rims = 'M34.6 39.6C34.6 35.4 37.4 34 41.4 34S47.8 35.6 47.8 39.4 45.4 45.6 41.2 45.6 34.6 43.6 34.6 39.6ZM65.4 39.6C65.4 35.4 62.6 34 58.6 34S52.2 35.6 52.2 39.4 54.6 45.6 58.8 45.6 65.4 43.6 65.4 39.6Z';
  const arms = at`M47.8 38.4C49 37.2 51 37.2 52.2 38.4M34.7 38L${50 - b.cheek + .4} 36.8M65.3 38L${50 + b.cheek - .4} 36.8`;
  return line('M35.4 42.4C36.6 46 40 47 43 46.6M64.6 42.4C63.4 46 60 47 57 46.6', '#1a0a08', 1.1, .18)
    + fill(rims, box.linear([[0, '#ffffff', .3], [.4, '#ffffff', .04], [1, '#cfe0ff', .16]]))
    + line(rims, frame, 1.05) + line(arms, frame, 1) + line('M35.2 37.8C36 35.4 38.2 34.5 41 34.4M52.8 37.8C53.6 35.4 55.8 34.5 58.4 34.4M48.6 37.8C49.4 37.4 50.4 37.4 51 37.7', lighten(frame, .7), .35, .8)
    + '<path d="M37 43.4l4.4 -8.6h1.8l-4.8 9.8ZM55 43.4l4.4 -8.6h1l-4.8 9.4Z" fill="#fff" opacity=".13"/>';
}

function sunglasses(box: Paintbox, b: Bones) {
  const lenses = 'M32.8 35.6C38 34.6 44 34.8 48 36 48.4 41 46 45.6 40.8 45.8 35 46 33 41.4 32.8 35.6ZM67.2 35.6C62 34.6 56 34.8 52 36 51.6 41 54 45.6 59.2 45.8 65 46 67 41.4 67.2 35.6Z';
  return line('M34 43.6C36 47.4 41 48 45 46.4M66 43.6C64 47.4 59 48 55 46.4', '#1a0a08', 1.5, .13)
    + fill(lenses, box.linear([[0, '#0b0c11'], [.5, '#1c2029'], [1, '#4a4038']], 0, 0, .1, 1))
    + line(at`M32.8 35.7C38 34.7 44 34.9 48 36.1 49.4 35.4 50.6 35.4 52 36.1 56 34.9 62 34.7 67.2 35.7M32.9 36.4L${50 - b.cheek} 35.8M67.1 36.4L${50 + b.cheek} 35.8`, '#0d0e13', 1.3)
    + line('M34 35C38 34.3 43.6 34.5 47 35.3M53 35.3C56.4 34.5 62 34.3 66 35', '#8b909c', .3, .8)
    + '<g class="av-glint" fill="#fff" opacity=".5"><path d="M37.4 36.8h2.6l-3 7.2-1.4 -2ZM56.6 36.8h2.6l-3.2 7.2-1.2 -2Z"/></g>';
}

/** The edge of a scarf round the face, from the left temple over the top and back up the jaw. */
const scarfEdge = ({ cheek: c, jaw: j, foot }: Bones) => at`M${50 - c + .8} 38C${50 - c + 1.4} 24 38 18.6 50 18.6S${50 + c - 1.4} 24 ${50 + c - .8} 38C${50 + c - .4} 47 ${50 + j - .4} ${foot - 5} 50 ${foot - .2} ${50 - j + .4} ${foot - 5} ${50 - c + .4} 47 ${50 - c + .8} 38Z`;

/** A scarf wrapped over an under-cap, round the face and across the neck. */
function headscarf(box: Paintbox, look: Member, b: Bones) {
  const cloth = look.hat ?? look.accent;
  const c = b.cheek;
  const paint = box.linear([[0, lighten(cloth, .3)], [.4, cloth], [1, darken(cloth, .55)]]);
  const opening = scarfEdge(b);
  const wrap = at`M50 6.4C29 6.4 ${50 - c - 7} 22 ${50 - c - 6} 42C${50 - c - 5.4} 58 ${50 - c - 3} 68 ${50 - c - 6} 78 38 88 62 88 ${50 + c + 6} 78 ${50 + c + 3} 68 ${50 + c + 5.4} 58 ${50 + c + 6} 42 ${50 + c + 7} 22 71 6.4 50 6.4Z`;
  const folds: Curve[] = [[46, 8, 30, 10, 26, 28, 27.4, 46], [50, 10, 35, 12, 29.6, 26, 29.4, 48], [52, 14, 39, 15, 32, 27, 31.2, 40]];
  const chin: Curve[] = [[28, 50, 34, 66, 44, 70, 70, 71], [28, 56, 32, 72, 46, 77, 72, 76], [28, 64, 32, 80, 50, 84, 74, 80]];
  const right: Curve[] = [[56, 9, 70, 12, 74, 28, 72.6, 48], [53, 13, 65, 16, 69.4, 28, 69.6, 48]];
  return `<path d="${wrap}${opening}" fill="${paint}" fill-rule="evenodd"/>`
    + fill(slivers(folds, 5, 0, 1, 2.6, 2) + slivers(right, 4, 0, 1, 2.6, 5) + slivers(chin, 6, 0, 1, 3, 3), darken(cloth, .6), .34)
    + fill(slivers(folds, 5, .06, .9, 1.9, 12) + slivers(right, 3, .1, .8, 1.4, 15) + slivers(chin, 6, .04, .84, 2.2, 13), lighten(cloth, .5), .36)
    + box.spray(lighten(cloth, .5), 36, 17, 9, 5.4, .55, -42)
    + `<path d="${opening}" fill="none" stroke="${darken(cloth, .7)}" stroke-width=".9" opacity=".55"/>`;
}

const ballColours = ['#f6f1e4', '#f5c400', '#2456c4', '#d62828', '#6a2fa0', '#f07a1a', '#1f8a4a', '#8a1c2c', '#15161b'];
/** Every member wears their ball as an enamel pin in a gilt rim. */
function pin(box: Paintbox, ball: number) {
  const striped = ball > 8, colour = ballColours[striped ? ball - 8 : ball];
  return box.spray('#000000', 64.2, 89.8, 5.4, 5, .5)
    + `<circle cx="63.5" cy="88.5" r="4.1" fill="${box.linear([[0, '#fff0b8'], [.5, '#c9922f'], [1, '#6d4713']])}"/><circle cx="63.5" cy="88.5" r="3.4" fill="${striped ? ballColours[0] : colour}"/>`
    + (striped ? `<path d="M60.5 87h6a3.4 3.4 0 0 1 0 3h-6a3.4 3.4 0 0 1 0 -3Z" fill="${colour}"/>` : '')
    + (ball ? `<circle cx="63.5" cy="88.5" r="1.3" fill="${ballColours[0]}"/>` : '')
    + `<circle cx="63.5" cy="88.5" r="3.4" fill="${box.radial([[0, '#ffffff', .85], [.3, '#ffffff', .12], [.6, '#000000', 0], [1, '#000000', .5]], .34, .28, .8)}"/>`;
}

/** What they wear below the neck, over the neck itself: both stay still while the head moves. */
function dress(box: Paintbox, look: Member, tone: SkinTone, b: Bones) {
  const has = (extra: Extra) => look.extras?.includes(extra) ?? false;
  const { cloth, trim, accent } = look;
  const wide = b.woman ? .87 : 1, n = b.woman ? 8 : 10.4;
  const X = (offset: number) => 50 + offset * wide;
  const closed = has('bow') || has('tie');
  const shadow = '#0b0610';
  const woven = (colour: string, strength = 1) => box.linear([[0, lighten(colour, .24 * strength)], [.35, colour], [1, darken(colour, .5 * strength)]], 0, 0, .9, 1);
  /** Shoulders and chest with a neckline `reach` wide that dips to `dip`. */
  const garment = (reach: number, dip: number, rise = 72) =>
    at`M${X(-53)} 102C${X(-52)} 90 ${X(-44)} 84.4 ${X(-30)} 80.4 ${X(-20)} 77.4 ${50 - reach - 2} 75.4 ${50 - reach} ${rise}C${50 - reach * .8} ${dip} ${50 + reach * .8} ${dip} ${50 + reach} ${rise} ${50 + reach + 2} 75.4 ${X(20)} 77.4 ${X(30)} 80.4 ${X(44)} 84.4 ${X(52)} 90 ${X(53)} 102Z`;
  const folds = (colour: string) => {
    // Pale cloth shows a fold by a little less light; as dark as on a coat it would look like a stain.
    const pale = brightness(colour), dark = darken(colour, .75 - pale * .35), lit = lighten(colour, .5), depth = 1 - pale * .5;
    return box.spray(dark, X(-31), 95, 2, 11, .75 * depth, 8) + box.spray(dark, X(31.6), 95, 2.2, 11, .85 * depth, -8) + box.spray(dark, X(-20), 97, 1.6, 8, .5 * depth, -16) + box.spray(dark, X(20), 99, 1.8, 9, .55 * depth, 20)
      + box.spray(lit, X(-28.6), 95, 1.4, 9, .5, 8) + box.spray(lit, X(-27), 84, 14, 3.4, .55, -17) + box.spray(lit, X(35.4), 93, 1.3, 8, .3, -8)
      + box.spray(shadow, X(47), 96, 16, 16, .4 * depth);
  };
  // Neck and the slope of the shoulders, then the shadow of the jaw across them.
  const neck = at`M${50 - n} 44C${50 - n + .4} 60 ${50 - n + .2} 66 ${50 - n - 1.2} 70 ${50 - n - 2.4} 75 ${50 - n - 6} 79 ${50 - n - 12} 83L${50 - n - 8} 98H${50 + n + 8}L${50 + n + 12} 83C${50 + n + 6} 79 ${50 + n + 2.4} 75 ${50 + n + 1.2} 70 ${50 + n - .2} 66 ${50 + n - .4} 60 ${50 + n} 44Z`;
  const skin = `<g clip-path="${box.clip(neck)}">` + fill(neck, box.linear([[.2, tone.skin], [.6, tone.shade]], 0, 0, 1, 0))
    + box.spray(tone.deep, 51.4, b.foot - 1, n + 6, 9.6, .95) + box.spray(tone.deep, 53, b.foot + 1, n + 1, 7, .7) + box.spray(tone.deep, 50 + n, 68, 4, 14, .7)
    + crease(at`M${50 - n + 2.4} 65C${50 - n + 3.4} 70 47 75 47.6 79M${50 + n - 2.4} 65C${50 + n - 3.4} 70 53 75 52.4 79`, tone.deep, .9, b.woman ? .2 : .3)
    + (b.woman ? '' : box.spray(tone.light, 49.2, 72, 1.8, 2.4, .3) + box.spray(tone.deep, 51, 74.6, 2.4, 1.6, .3))
    + box.spray(tone.deep, 50, 80.4, 2.4, 2, .45) + box.spray(tone.light, 42, 78.6, 5, 1.5, .5, 12) + '</g>';
  /** A turned-down collar: the stand behind the neck, and two leaves with a thickness. */
  const stand = (colour: string) => fill(at`M${50 - n - 2.6} 74C${50 - n - 1.6} 66 ${50 - n + 1} 63.4 50 63.4S${50 + n + 1.6} 66 ${50 + n + 2.6} 74Z`, box.linear([[0, darken(colour, .25)], [1, darken(colour, .55)]], 0, 0, 1, 0));
  const leaves = at`M${50 - n - .2} 66.6C${50 - n - 2.8} 67.8 ${50 - n - 5} 73 ${50 - n - 4.4} 77.4L43.4 85.4 50 80C46.4 77.6 ${50 - n + 1.4} 73 ${50 - n - .2} 66.6ZM${50 + n + .2} 66.6C${50 + n + 2.8} 67.8 ${50 + n + 5} 73 ${50 + n + 4.4} 77.4L56.6 85.4 50 80C53.6 77.6 ${50 + n - 1.4} 73 ${50 + n + .2} 66.6Z`;
  // It lies on the cloth: a soft shadow under each point, and its own thickness along the lower edge.
  const collar = () => box.spray(shadow, 43.4, 83, 9, 3.6, .6, 38) + box.spray(shadow, 58, 83, 9, 3.6, .7, -38) + `<path d="${leaves}" fill="${darken(trim, .6)}" transform="translate(.15 .6)"/>` + fill(leaves, box.linear([[0, lighten(trim, .3)], [.5, trim], [1, darken(trim, .34)]], 0, 0, 1, .4))
    + line(at`M${50 - n - 3.4} 77L43.6 84 48.6 80M${50 + n + 3.4} 77L56.4 84 51.4 80`, darken(trim, .55), .3, .5);
  const bow = has('bow') ? `<path d="M50 80.4C45 75.6 41 75 39.4 76.4 38.6 79 38.6 82.4 39.4 85 41 86.2 45 85.4 50 80.4 55 75.6 59 75 60.6 76.4 61.4 79 61.4 82.4 60.6 85 59 86.2 55 85.4 50 80.4Z" fill="${shadow}" opacity=".35" transform="translate(.5 1.2)"/>`
    + fill('M50 80.4C45 75.6 41 75 39.4 76.4 38.6 79 38.6 82.4 39.4 85 41 86.2 45 85.4 50 80.4 55 75.6 59 75 60.6 76.4 61.4 79 61.4 82.4 60.6 85 59 86.2 55 85.4 50 80.4Z', box.linear([[0, lighten(accent, .4)], [.45, accent], [1, darken(accent, .5)]], 0, 0, .5, 1))
    + crease('M47.6 79.6C44.6 78.6 42.6 78.4 41 78.8M47.6 81.4C44.6 82.4 43 83 41.4 83M52.4 79.6C55.4 78.6 57.4 78.4 59 78.8M52.4 81.4C55.4 82.4 57 83 58.6 83', darken(accent, .7), .5, .75)
    + `<rect x="47.8" y="78" width="4.4" height="5" rx="1.5" fill="${box.linear([[0, lighten(accent, .45)], [.5, accent], [1, darken(accent, .6)]])}"/>` : '';
  const tie = has('tie') ? fill('M48 83.6H52L55.4 102H44.6Z', box.linear([[0, lighten(accent, .2)], [.5, accent], [1, darken(accent, .55)]], 0, 0, 1, .3))
    + line('M46.4 95l7.4 -6M45.8 100l9 -7.4M48.4 87.6l3 -2.6', lighten(accent, .45), .7, .4) + box.spray(shadow, 50, 85, 4, 2, .5)
    + fill('M46.6 79.4C48.6 78.4 51.4 78.4 53.4 79.4L52 84.4H48Z', box.linear([[0, lighten(accent, .35)], [.5, accent], [1, darken(accent, .5)]])) + crease('M50.4 80.4L50 84', darken(accent, .7), .4, .6) : '';
  const button = (y: number, colour: string) => `<circle cx="50.2" cy="${y + .3}" r="1.25" fill="${shadow}" opacity=".4"/><circle cx="50" cy="${y}" r="1.1" fill="${box.radial([[0, lighten(colour, .6)], [.6, colour], [1, darken(colour, .5)]], .35, .3, .8)}"/>`;
  let under = '', body = '';
  switch (look.outfit) {
    case 'tee': {
      const neckline = at`M${50 - n - 2.4} 73.6C${50 - n * .8} 83 ${50 + n * .8} 83 ${50 + n + 2.4} 73.6`;
      under = fill(at`M${50 - n - 2.6} 74C${50 - n} 68 ${50 + n} 68 ${50 + n + 2.6} 74L${50 + n} 78H${50 - n}Z`, darken(trim, .4));
      body = fill(garment(n + 2.4, 83, 73.6), woven(cloth)) + folds(cloth) + '<g stroke-linecap="butt">' + line(neckline, shadow, 3.6, .22) + line(neckline, box.linear([[0, lighten(trim, .3)], [.5, trim], [1, darken(trim, .5)]], 0, 0, 1, 0), 2.3)
        + `<path d="${neckline}" fill="none" stroke="${darken(trim, .6)}" stroke-width="2" stroke-dasharray=".3 .7" opacity=".4"/></g>`;
      break;
    }
    case 'shirt':
      under = stand(cloth);
      body = fill(closed ? garment(n + 1, 80) : at`M${X(-53)} 102C${X(-52)} 90 ${X(-44)} 84.4 ${X(-30)} 80.4 ${X(-20)} 77.4 ${50 - n - 3} 75.4 ${50 - n - 1} 71L50 87.4 ${50 + n + 1} 71C${50 + n + 3} 75.4 ${X(20)} 77.4 ${X(30)} 80.4 ${X(44)} 84.4 ${X(52)} 90 ${X(53)} 102Z`, woven(cloth)) + folds(cloth)
        + crease(at`M47.4 ${closed ? 82 : 86}V102M52.8 ${closed ? 82 : 88}V102`, darken(cloth, .7), .5, .55) + button(91, trim) + button(98, trim) + collar() + bow;
      break;
    case 'waistcoat':
      under = stand(trim);
      body = fill(garment(n + 1, 82), woven(trim, .8)) + folds(trim) + tie
        + `<path d="${at`M${X(-29)} 102C${X(-30)} 91 ${X(-26)} 84 ${50 - n - 5} 76L50 97 ${50 + n + 5} 76C${X(26)} 84 ${X(30)} 91 ${X(29)} 102Z`}" fill="${shadow}" opacity=".35" transform="translate(.6 -.8)"/>`
        + fill(at`M${X(-28)} 102C${X(-29)} 91 ${X(-25)} 84 ${50 - n - 5.4} 76.4L50 97 ${50 + n + 5.4} 76.4C${X(25)} 84 ${X(29)} 91 ${X(28)} 102Z`, woven(cloth))
        + line(at`M${50 - n - 4.6} 78L50 98.6 ${50 + n + 4.6} 78`, lighten(cloth, .5), .45, .55) + crease('M50 97.4V102', darken(cloth, .8), .5, .8) + button(100, '#d9a94a') + collar() + bow;
      break;
    case 'jacket': {
      const lapels = at`M${50 - n - 1.6} 72C${50 - n - 5} 74 ${50 - n - 7} 77 ${50 - n - 7.4} 80L${50 - n - 10.4} 86.4 ${50 - n - 5.6} 87.6 46.6 102H50V97C46 90 ${50 - n - 1} 82 ${50 - n - 1.6} 72ZM${50 + n + 1.6} 72C${50 + n + 5} 74 ${50 + n + 7} 77 ${50 + n + 7.4} 80L${50 + n + 10.4} 86.4 ${50 + n + 5.6} 87.6 53.4 102H50V97C54 90 ${50 + n + 1} 82 ${50 + n + 1.6} 72Z`;
      const coat = at`M${X(-53)} 102C${X(-52)} 89 ${X(-46)} 83 ${X(-31)} 79 ${X(-20)} 76 ${50 - n - 3} 75 ${50 - n - 1.6} 71L50 98 ${50 + n + 1.6} 71C${50 + n + 3} 75 ${X(20)} 76 ${X(31)} 79 ${X(46)} 83 ${X(52)} 89 ${X(53)} 102Z`;
      under = stand(closed ? trim : cloth);
      body = fill(garment(n + 1, closed ? 81 : 92), woven(trim, .8)) + tie + fill(coat, woven(cloth)) + (look.tweed ? fill(coat, tweed(box, cloth)) : '') + folds(cloth)
        + `<path d="${lapels}" fill="${shadow}" opacity=".32" transform="translate(-.6 1)"/>` + fill(lapels, box.linear([[0, lighten(cloth, .3)], [.5, lighten(cloth, .06)], [1, darken(cloth, .5)]]))
        + line(at`M${50 - n - 10.2} 86.2L${50 - n - 5.8} 87.2 47 101M${50 + n + 10.2} 86.2L${50 + n + 5.8} 87.2 53 101`, lighten(cloth, .5), .35, .5) + collar() + bow;
      break;
    }
    case 'turtleneck': {
      const roll = at`M${50 - n - .8} 63C${50 - n + 3} 68.6 ${50 + n - 3} 68.6 ${50 + n + .8} 63 ${50 + n + 2.4} 68 ${50 + n + 2.8} 73 ${50 + n + 3} 77 ${50 + n - 4} 82 ${50 - n + 4} 82 ${50 - n - 3} 77 ${50 - n - 2.8} 73 ${50 - n - 2.4} 68 ${50 - n - .8} 63Z`;
      const ribs: Curve[] = [[50 - n, 64, 50 - n - 1.6, 69, 50 - n - 2, 73, 50 - n - 2, 77.4], [46, 67.4, 45.6, 71, 45.4, 76, 45.6, 80.4], [54, 67.4, 54.4, 71, 54.6, 76, 54.4, 80.4], [50 + n, 64, 50 + n + 1.6, 69, 50 + n + 2, 73, 50 + n + 2, 77.4]];
      body = fill(garment(n + 1, 80), woven(cloth)) + folds(cloth) + box.spray(shadow, 50, 80.6, n + 6, 4, .5) + fill(roll, box.linear([[0, lighten(cloth, .3)], [.4, cloth], [1, darken(cloth, .55)]], 0, 0, 1, .2))
        + line(rows(ribs, 15), darken(cloth, .7), .7, .6) + line(rows(ribs, 14, .5), lighten(cloth, .45), .5, .35);
      break;
    }
    case 'hoodie': {
      under = fill(at`M${50 - n - 11} 84C${50 - n - 14} 66 ${50 - n - 4} 57 50 57S${50 + n + 14} 66 ${50 + n + 11} 84Z`, box.linear([[0, darken(cloth, .1)], [.5, darken(cloth, .5)], [1, darken(cloth, .7)]], 0, 0, 1, .4));
      const rim = at`M${50 - n - 9} 82C${50 - n - 9} 74 ${50 - n - 5} 70 ${50 - n - 1} 67 ${50 - n + 1} 77 47 83 50 86 53 83 ${50 + n - 1} 77 ${50 + n + 1} 67 ${50 + n + 5} 70 ${50 + n + 9} 74 ${50 + n + 9} 82 ${50 + n + 2} 86 54 89 50 92 46 89 ${50 - n - 2} 86 ${50 - n - 9} 82Z`;
      body = fill(garment(n + 2, 88), woven(cloth)) + folds(cloth) + `<path d="${rim}" fill="${shadow}" opacity=".35" transform="translate(.6 1.4)"/>` + fill(rim, box.linear([[0, lighten(cloth, .28)], [.45, cloth], [1, darken(cloth, .5)]]))
        + line(at`M${50 - n} 69.6C${50 - n + 2} 78.6 47.4 84.4 50 87.4 52.6 84.4 ${50 + n - 2} 78.6 ${50 + n} 69.6`, darken(cloth, .7), .4, .6)
        + line('M45.8 86C45 90 45.6 94 45 98.4M54.4 86C55.4 90 54.4 94 55 97', shadow, 1.7, .3) + line('M45.4 85.6C44.6 90 45.2 94 44.6 98M54.6 85.6C55.6 90 54.6 93.6 55.2 96.6', box.linear([[0, lighten(accent, .3)], [1, darken(accent, .3)]]), 1.2);
      break;
    }
    case 'bomber': {
      const band = at`M${50 - n - 1.4} 69.4C${50 - n + 2} 79 46 83 50 83.6 54 83 ${50 + n - 2} 79 ${50 + n + 1.4} 69.4L${50 + n + 5} 75.6C${50 + n} 84 55 88 50 88.6 45 88 ${50 - n} 84 ${50 - n - 5} 75.6Z`;
      const ribs: Curve[] = [[50 - n - 1, 70.6, 50 - n - 2, 72, 50 - n - 3, 74, 50 - n - 4, 75.8], [50 - n + 4, 78.6, 50 - n + 3, 80, 50 - n + 2, 81.6, 50 - n + 1.4, 83], [50, 83.6, 50, 85, 50, 86.6, 50, 88.4], [50 + n - 4, 78.6, 50 + n - 3, 80, 50 + n - 2, 81.6, 50 + n - 1.4, 83], [50 + n + 1, 70.6, 50 + n + 2, 72, 50 + n + 3, 74, 50 + n + 4, 75.8]];
      under = stand(trim);
      body = fill(garment(n + 2, 91), box.linear([[0, lighten(cloth, .4)], [.3, cloth], [.6, darken(cloth, .1)], [1, darken(cloth, .55)]], 0, 0, .9, 1)) + folds(cloth)
        + line(at`M${X(-40)} 86C${X(-34)} 83 ${X(-28)} 81.4 ${X(-22)} 80`, lighten(cloth, .75), 1, .4)
        + `<path d="${band}" fill="${shadow}" opacity=".32" transform="translate(.4 1.2)"/>` + fill(band, box.linear([[0, lighten(trim, .3)], [.5, trim], [1, darken(trim, .45)]], 0, 0, 1, .3)) + line(rows(ribs, 25), darken(trim, .6), .45, .5)
        + line('M50 88.6V102', darken(cloth, .75), 2, .8) + `<path d="M50 88.8V102" stroke="#e2c27a" stroke-width="1" stroke-dasharray=".55 .5"/>`
        + `<rect x="49" y="88.6" width="2" height="4.6" rx=".9" fill="${box.linear([[0, '#fff0b8'], [.5, '#c9922f'], [1, '#6d4713']])}"/>`;
      break;
    }
  }
  // A cue rests on the far shoulder, chalked and ready.
  const cue = has('cue') ? line('M75.4 104L89.6 24', shadow, 3.4, .25) + `<path d="M72.4 104L87.4 22.4 89.4 22.8 77 104.6Z" fill="${box.linear([[0, '#8a5a2c'], [.45, '#f0d09a'], [1, '#7d4e24']], .3, .45, .7, .55)}"/>`
    + '<path d="M86.3 28.6L87.4 22.4 89.4 22.8 88.4 29Z" fill="#f4ecdc"/><path d="M87.4 22.4L87.8 20.4Q89 19.8 89.8 20.8L89.4 22.8Z" fill="#3f79bd"/>' : '';
  return cue + under + skin + body + pin(box, look.ball);
}

/** The club wall: a lit medallion in a brass ring, softly out of focus, the room falling into shadow below. */
function wall(box: Paintbox, [deep, lit]: [string, string]) {
  return `<rect width="100" height="100" fill="${box.linear([[0, mix(deep, lit, .35)], [.6, deep], [1, darken(deep, .5)]])}"/>`
    + `<circle cx="50" cy="42" r="39" fill="${box.radial([[0, lighten(lit, .22)], [.5, lit], [1, mix(deep, lit, .4)]], .32, .26, .8)}"/>`
    + `<circle cx="50" cy="42" r="39" fill="none" stroke="${box.linear([[0, '#ffe9ac'], [.4, '#b98a3a'], [1, '#4d3410']])}" stroke-width="1.3" opacity=".75"/>`
    + box.spray(darken(deep, .8), 56, 48, 34, 40, .6) + box.spray('#000000', 50, 104, 72, 30, .5);
}

const wrap = (box: Paintbox, wallArt: string, art: string) => `<defs>${box.defs}</defs><g fill="none" stroke-linecap="round">${wallArt}${art}</g>`;

export function paintedMember(look: Member, tone: SkinTone, key: string, bare = false) {
  const box = new Paintbox(key);
  const b = bones(look);
  const has = (extra: Extra) => look.extras?.includes(extra) ?? false;
  const covered = look.style === 'scarf', hatted = ['cap', 'fedora', 'flatcap', 'beanie'].includes(look.style);
  const brow = look.brow ?? (brightness(look.hair) > .5 ? mix(look.hair, '#5a3320', .55) : look.hair);
  const back = hairBehind(box, look, b.cheek);
  const wallArt = bare ? '' : wall(box, look.bg);
  const body = dress(box, look, tone, b);
  const head = (covered ? fill(scarfEdge(b), darken(look.hat ?? look.accent, .72)) : ears(box, tone, b, has('earrings'))) + flesh(box, tone, b, has)
    + (covered ? fill(at`M${50 - b.cheek + 1} 34C${50 - b.cheek + 2} 25 40 21.4 50 21.4S${50 + b.cheek - 2} 25 ${50 + b.cheek - 1} 34L${50 + b.cheek - 1} 16H${50 - b.cheek + 1}Z`, darken(look.hat ?? look.accent, .72)) : '')
    + (look.style === 'long' || look.style === 'braids' ? '' : look.style === 'bald' ? box.spray(tone.gleam, 42, 19, 7, 3.6, .8, -24) + box.spray(look.hair, 50 - b.cheek + 1, 33, 2, 8, .4) + box.spray(look.hair, 50 + b.cheek - 1, 33, 2, 8, .4) : box.spray(tone.deep, 50, 23, b.cheek - 1, 5.4, .4) + (look.style === 'side' || look.style === 'swept' ? '' : box.spray(look.hair, 50, 22, b.cheek - 1, 3.4, .5)))
    + (has('shades') ? '' : brows(b, brow, look.mouth === 'smirk') + eyes(box, tone, b, look.eyes))
    + nose(box, tone, b) + laughLines(tone, b, look.mouth === 'grin') + whiskers(box, look, b, has) + mouth(box, tone, b, look)
    + (whiskered(look) ? moustache(box, look) : '')
    + (has('glasses') ? spectacles(box, b, look.frame ?? '#2a211e') : '')
    + (hatted ? hat(box, look, b) : covered ? headscarf(box, look, b) : hairInFront(box, look, b.cheek))
    + (look.style === 'band' ? headband(box, look, b.cheek) : '')
    + (has('shades') ? sunglasses(box, b) : '');
  // Nobody holds their head quite straight. It leans on the same point it sways about.
  const lean = (art: string) => `<g class="av-head">${look.tilt ? `<g transform="rotate(${look.tilt} 50 70)">${art}</g>` : art}</g>`;
  return wrap(box, wallArt, (back && lean(back)) + `<g class="av-body">${body}</g>` + lean(head));
}

function headband(box: Paintbox, look: Member, c: number) {
  const band = at`M${50 - c - .4} 26.6C38 20.8 62 20.8 ${50 + c + .4} 26.6 ${50 + c + .6} 28.4 ${50 + c + .5} 30.2 ${50 + c} 31.8 62 26.6 38 26.6 ${50 - c} 31.8 ${50 - c - .5} 30.2 ${50 - c - .6} 28.4 ${50 - c - .4} 26.6Z`;
  return box.spray('#1a0a08', 50, 29.6, c + 4, 3, .4) + fill(band, box.linear([[0, lighten(look.accent, .35)], [.4, look.accent], [1, darken(look.accent, .5)]], 0, 0, 1, .3))
    + crease(at`M${50 - c + 2} 28.4C40 24.6 58 23.6 ${50 + c - 2} 27.6M${50 - c + 4} 29C42 25.8 56 26 64 28`, darken(look.accent, .7), .4, .6);
}

/** The computer opponent: the club's brass automaton, with a lamp for an antenna. */
export function paintedRobot(key: string, bare = false) {
  const box = new Paintbox(key);
  const wallArt = bare ? '' : wall(box, ['#14332a', '#24594a']);
  const brass = box.linear([[0, '#fff0b8'], [.22, '#e0b04c'], [.55, '#a87426'], [.8, '#5f3d10'], [1, '#9a6d2c']]);
  const dark = box.linear([[0, '#a87a34'], [.5, '#5d3d12'], [1, '#2c1a06']]);
  const enamel = box.radial([[0, '#fffaf0'], [.45, '#ece0c8'], [.8, '#b8a582'], [1, '#7a6646']], .3, .2, .95);
  const lamp = box.radial([[0, '#f4fff9'], [.35, '#a6f7d0'], [.75, '#35b483'], [1, '#0d4a36']], .4, .36, .62);
  const rivets = (points: [number, number][]) => points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".95" fill="${brass}"/><circle cx="${x - .25}" cy="${y - .3}" r=".3" fill="#fff" opacity=".8"/>`).join('');
  const chest = 'M4 102C5 86 22 78.6 50 78.6S95 86 96 102Z', visor = 'M34 38C34 31 38 29 50 29S66 31 66 38 63 50 50 50 34 45 34 38Z';
  const shell = 'M50 14C64 14 72 22 72.6 36 73 50 69 63.6 60 66 54 67.4 46 67.4 40 66 31 63.6 27 50 27.4 36 28 22 36 14 50 14Z';
  const body = fill('M42 58H58V84H42Z', dark) + line('M42 66.6H58M42 69.6H58M42 72.6H58M42 75.6H58', '#e0b04c', 1.2, .8) + line('M42 67.8H58M42 70.8H58M42 73.8H58M42 76.8H58', '#1d1004', .8, .8)
    + fill(chest, brass) + `<g clip-path="${box.clip(chest)}">` + box.spray('#3a2206', 86, 100, 34, 22, .8) + box.spray('#fff6d2', 26, 86, 16, 4, .75, -18) + '</g>'
    + crease('M30 102C28 92 30 86 34 81.4M70 102C72 92 70 86 66 81.4', '#2c1a06', .7, .9) + rivets([[16, 91], [24, 86], [84, 91], [76, 86], [37, 84.4], [63, 84.4]])
    + `<circle cx="50" cy="92.6" r="6.4" fill="${dark}"/><circle cx="50" cy="92.6" r="5.2" fill="#0c1a14"/><circle class="av-glow" cx="50" cy="92.6" r="4.3" fill="${lamp}"/><circle cx="50" cy="92.6" r="6.4" fill="none" stroke="${brass}" stroke-width="1.2"/><ellipse cx="48.4" cy="90.6" rx="1.8" ry="1" fill="#fff" opacity=".6"/>`
    + fill('M50 81.4C45 76.8 41 76.4 39.6 77.6 38.8 80 38.8 83 39.6 85.4 41 86.4 45 86 50 81.4 55 76.8 59 76.4 60.4 77.6 61.2 80 61.2 83 60.4 85.4 59 86.4 55 86 50 81.4Z', box.linear([[0, '#b54a5e'], [.45, '#7a2338'], [1, '#380c18']], 0, 0, .5, 1)) + fill('M48 79.2h4v4.6h-4Z', '#4f1523');
  const head = line('M50 15V7', '#2c1a06', 3) + line('M49.8 15V7', '#e0b04c', 1.8) + box.spray('#ffd98a', 50, 5.4, 9, 9, .6) + `<circle class="av-glow" cx="50" cy="5.6" r="3.4" fill="${box.radial([[0, '#fffdf0'], [.5, '#ffd36a'], [1, '#a8640e']], .4, .35, .65)}"/>`
    + fill('M45 14.6C46 11.6 54 11.6 55 14.6Z', brass)
    + `<rect x="21.6" y="32" width="7.4" height="17" rx="3" fill="${brass}"/><rect x="71" y="32" width="7.4" height="17" rx="3" fill="${dark}"/>` + line('M23.6 35V46M26 35V46M73.6 35V46M76 35V46', '#2c1a06', .7, .7)
    + fill(shell, enamel) + `<g clip-path="${box.clip(shell)}">` + box.spray('#3c2a12', 76, 48, 17, 32, .75) + box.spray('#3c2a12', 50, 70, 26, 9, .7) + box.spray('#ffffff', 40, 21, 10, 5, .95, -28) + '</g>'
    + crease('M29.6 52.4C37 56 63 56 70.4 52.4M50 14.4V26', '#5a431f', .45, .8) + line('M30.4 53.6C38 57 62 57 69.6 53.6', '#fffaf0', .4, .6) + rivets([[32, 26], [68, 26], [31, 51.4], [69, 51.4]])
    + `<path d="${visor}" fill="${box.linear([[0, '#050708'], [.6, '#10201b'], [1, '#1d3a30']], 0, 0, 0, 1)}" stroke="${brass}" stroke-width="2"/>`
    + box.spray('#5ff0b0', 42.4, 39.6, 7.6, 7.6, .4) + box.spray('#5ff0b0', 57.6, 39.6, 7.6, 7.6, .4)
    + `<g class="av-eyes"><circle cx="42.4" cy="39.6" r="4.1" fill="${lamp}"/><circle cx="57.6" cy="39.6" r="4.1" fill="${lamp}"/><circle cx="42.4" cy="39.6" r="1.5" fill="#06251a"/><circle cx="57.6" cy="39.6" r="1.5" fill="#06251a"/><circle cx="41" cy="38" r="1" fill="#fff"/><circle cx="56.2" cy="38" r="1" fill="#fff"/></g>`
    + fill('M37 32.4C41 30.4 52 30 58 31 50 32 42 34 36.4 39 35.6 36 35.8 33.6 37 32.4Z', '#ffffff', .22)
    + `<g class="av-mouth">` + fill('M42 58.4C46 59.6 54 59.6 58 58.4 57.6 62.6 54 63.6 50 63.6S42.4 62.6 42 58.4Z', '#1d1004') + line('M44.6 59.4V62.4M47.2 59.7V63.2M50 59.8V63.4M52.8 59.7V63.2M55.4 59.4V62.4', '#e0b04c', .8) + '</g>';
  return wrap(box, wallArt, `<g class="av-body">${body}</g><g class="av-head">${head}</g>`);
}
