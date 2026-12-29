// Showdown's cast: the twenty champions as poster portraits, the key art of each world and the icons of the
// powers and special balls. All of it is SVG built from strings, so it costs no download and stays sharp.
// The club, the arcade and the arena are modelled: heads, hands and cloth are small sculptures under one lamp,
// and the light that falls on them is traced into soft tones. Toon Town has its own faces, in ink.
// A portrait is 240 x 280. Heads are drawn around their own origin, between the eyes, and placed afterwards.
import type { Experience } from './experience';
import type { Use } from './people/contract';
import { clash, cues, poster, sideOf, bouts as pairs } from './people/poster';
import { drawn, marked, rivalKey } from './people/roster';
import type { Spell } from './magic';
import type { ShotPower, Special } from './showdown';

type Stop = [at: number, colour: string, opacity?: number];

/** Collects the gradients, clips and filters of one drawing, under ids nobody else on the page has. A small one goes without blur and the finest hairs; only a full one has pores. */
function paints(id: string, detail: 'full' | 'poster' | 'small' = 'full') {
  const quick = detail === 'small';
  const found = new Map<string, string>();
  const define = (tag: string, attributes: string, inner: string) => {
    // The same paint asked for twice is defined once: its markup, without the name, is the key.
    const markup = `${attributes}>${inner}</${tag}>`;
    if (!found.has(markup)) found.set(markup, `<${tag} id="${id}-${found.size}"`);
    return `url(#${/id="([^"]+)"/.exec(found.get(markup)!)![1]})`;
  };
  const stops = (list: Stop[]) => list.map(([at, colour, opacity = 1]) =>
    `<stop${at ? ` offset="${n2(at)}"` : ''} stop-color="${colour}"${opacity < 1 ? ` stop-opacity="${n2(opacity)}"` : ''}/>`).join('');
  /** Where a filter works, stated in the drawing's own units: anything larger is paid for in every frame. */
  const region = ([x, y, w, h]: Box) => ` filterUnits="userSpaceOnUse" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`;
  return {
    detail, quick,
    /** Across the shape's own box; left to right unless told otherwise. */
    line: (list: Stop[], x1 = 0, y1 = 0, x2 = 1, y2 = 0) => define('linearGradient', x1 || y1 || x2 !== 1 || y2 ? ` x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"` : '', stops(list)),
    glow: (list: Stop[], cx = .5, cy = .5, r = .5) => define('radialGradient', cx === .5 && cy === .5 && r === .5 ? '' : ` cx="${cx}" cy="${cy}" r="${r}"`, stops(list)),
    /** Between two points of the drawing, whatever the shape: light that lies across many hairs at once. */
    across: (list: Stop[], x1: number, y1: number, x2: number, y2: number) => define('linearGradient', ` gradientUnits="userSpaceOnUse" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"`, stops(list)),
    clip: (d: string) => define('clipPath', '', `<path d="${d}"/>`),
    /** An outline kept by name, for a shape that is filled, edged, clipped and shaded: its letters are paid for once. */
    shape: (d: string) => define('path', ` d="${d}"`, '').slice(4, -1),
    within: (name: string) => define('clipPath', '', `<use href="${name}"/>`),
    /** The same for an outline told in halves of a unit. */
    trace: (d: string) => define('clipPath', '', `<path d="${d}" transform="scale(.5)"/>`),
    /** Everything inside, out of focus. */
    soft: (body: string, blur: number, box: Box, always = false) => quick && !always ? body : `<g filter="${define('filter', region(box), `<feGaussianBlur stdDeviation="${blur}"/>`)}">${body}</g>`,
    /** Pores: noise in one dark colour. */
    grain: (colour: string, box: Box, strength: number, size = 1.5) => detail !== 'full' ? '' : `<path d="M${run(box[0], box[1])}h${n(box[2])}v${n(box[3])}h${n(-box[2])}Z" fill="${colour}" filter="${define('filter', region(box),
      `<feTurbulence type="fractalNoise" baseFrequency="${size}" numOctaves="2" seed="4" result="noise"/><feColorMatrix in="noise" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${n2(strength * 3)} ${n2(strength * -1.2)}" result="pores"/><feComposite in="SourceGraphic" in2="pores" operator="in"/>`)}"/>`,
    /** Cropped hair and a beard's shadow: the shape well out of focus, and broken up as finely as the hairs in it. */
    shorn: (body: string, box: Box) => !body ? '' : `<g filter="${define('filter', region(box),
      `<feGaussianBlur stdDeviation="1.7" result="shade"/><feTurbulence type="fractalNoise" baseFrequency="1.7 1.1" numOctaves="2" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2 .1" result="hairs"/><feComposite in="shade" in2="hairs" operator="in"/>`)}">${body}</g>`,
    defs: () => `<defs>${[...found].map(([markup, opening]) => opening + markup).join('')}</defs>`,
  };
}
type Paints = ReturnType<typeof paints>;
type Box = [x: number, y: number, width: number, height: number];

const short = (value: number, places: number) => String(Math.round(value * places) / places).replace(/^(-?)0\./, '$1.');
const n = (value: number) => short(value, 10), n2 = (value: number) => short(value, 100);
/** Numbers of a path with no more between them than they need. */
const run = (...values: number[]) => values.map(n).reduce((said, next) => said + (next[0] === '-' || next[0] === '.' && /\.\d+$/.test(said) ? '' : ' ') + next);
const fill = (d: string, colour: string, opacity = 1) => `<path d="${d}" fill="${colour}"${opacity < 1 ? ` opacity="${n2(opacity)}"` : ''}/>`;
/** Lines have no filling, and round ends and corners: the drawing itself says so, once. No line, no path. */
const ink = (d: string, colour: string, width: number, opacity = 1) => d &&
  `<path d="${d}" stroke="${colour}" stroke-width="${n2(width)}"${opacity < 1 ? ` opacity="${n2(opacity)}"` : ''}/>`;
/** A shape whose inner outlines are holes. */
const pierced = (d: string, colour: string, opacity = 1) => `<path d="${d}" fill="${colour}" fill-rule="evenodd"${opacity < 1 ? ` opacity="${n2(opacity)}"` : ''}/>`;
const dot = (x: number, y: number, r: number, colour: string, opacity = 1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${colour}"${opacity < 1 ? ` opacity="${n2(opacity)}"` : ''}/>`;
const oval = (x: number, y: number, rx: number, ry: number, colour: string, turn = 0) =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${colour}"${turn ? ` transform="rotate(${n(turn)} ${n(x)} ${n(y)})"` : ''}/>`;
const place = (x: number, y: number, body: string, scale = 1, turn = 0) =>
  `<g transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${n(turn)})` : ''}${scale === 1 ? '' : ` scale(${scale})`}">${body}</g>`;
/** One colour carried part of the way to another. */
function mix(from: string, to: string, share: number) {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return '#' + [1, 3, 5].map(at => Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * share).toString(16).padStart(2, '0')).join('');
}

// ------------------------------------------------------------------------------------------ light on solid things

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** From 0 to 1 and gently at both ends as `value` goes from `low` to `high`. */
const ease = (low: number, high: number, value: number) => { const t = clamp((value - low) / (high - low)); return t * t * (3 - 2 * t); };
/** Numbers with no pattern to the eye, and the same ones every time. */
const dice = (seed: number) => () => {
  seed = seed + 0x6d2b79f5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

type Vec = [x: number, y: number, z: number];
const unit = (x: number, y: number, z: number): Vec => { const r = Math.sqrt(x * x + y * y + z * z) || 1; return [x / r, y / r, z / r]; };
/** The lamp over the table: high, to the left and in front; x runs right, y down and z towards us. */
const lamp = unit(-.6, -.58, .62);
/** The same lamp for something drawn turned by `turn` degrees, or in a mirror. */
const lampFor = (turn: number, side = 1): Vec => { const a = -turn * Math.PI / 180; return [(lamp[0] * Math.cos(a) - lamp[1] * Math.sin(a)) * side, lamp[0] * Math.sin(a) + lamp[1] * Math.cos(a), lamp[2]]; };

/** Halfway between a lamp and the eye: what faces this way glints. */
const halfway = (key: Vec) => unit(key[0], key[1], key[2] + 1);
/** What a surface facing (x, y, z) gets from the lamp, and what it gets from the rest of the room, which can be made kinder. */
function glance(x: number, y: number, z: number, key: Vec, [hx, hy, hz]: Vec, gloss: number, fair = 1): [key: number, room: number] {
  const straight = x * key[0] + y * key[1] + z * key[2];
  const mirror = Math.max(0, x * hx + y * hy + z * hz);
  return [Math.max(0, (straight + .1) / 1.1) * .76 + mirror ** 24 * gloss, fair * (.07 + .08 * Math.max(0, x * .75 - y * .05 + z * .6) + .035 * (1 + y) * Math.max(0, z))];
}

/** A grid laid over part of a drawing. */
interface Sheet { x: number; y: number; step: number; cols: number; rows: number }
const sheetFor = ([x, y, w, h]: Box, step: number): Sheet => ({ x: x - step, y: y - step, step, cols: Math.ceil(w / step) + 3, rows: Math.ceil(h / step) + 3 });

/** The mean of the cells around each one, leaving out those with nothing on them. */
function spread(s: Sheet, values: Float32Array, on: Uint8Array, reach: number) {
  const pass = (from: Float32Array, weight: Float32Array, stride: number, count: number, lines: number, jump: number): [Float32Array, Float32Array] => {
    const sums = new Float32Array(from.length), weights = new Float32Array(from.length);
    for (let l = 0; l < lines; l++) {
      let sum = 0, w = 0;
      for (let i = -reach; i < count; i++) {
        const add = l * jump + (i + reach) * stride, drop = l * jump + (i - reach - 1) * stride;
        if (i + reach < count) { sum += from[add]; w += weight[add]; }
        if (i - reach - 1 >= 0) { sum -= from[drop]; w -= weight[drop]; }
        if (i >= 0) { sums[l * jump + i * stride] = sum; weights[l * jump + i * stride] = w; }
      }
    }
    return [sums, weights];
  };
  const first = values.map((v, p) => on[p] ? v : 0), one = Float32Array.from(on);
  const [a, wa] = pass(first, one, 1, s.cols, s.rows, s.cols), [b, wb] = pass(a, wa, s.cols, s.rows, s.cols, 1);
  return b.map((v, p) => wb[p] > .5 ? v / wb[p] : 0);
}

/** Heights and the light that reaches them become one tone per cell: hollows darken, and what stands out throws a shadow. */
function settle(s: Sheet, height: Float32Array, key: Float32Array, room: Float32Array, on: Uint8Array, from: Vec, hollow: number) {
  const { cols, rows, step } = s, mean = spread(s, height, on, Math.max(1, Math.round(5 / step)));
  let tone = new Float32Array(cols * rows);
  const slope = Math.hypot(from[0], from[1]), dx = from[0] / slope, dy = from[1] / slope, climb = from[2] / slope;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = j * cols + i;
    if (!on[p]) continue;
    let open = 1;
    for (let far = 1.5; far < 26; far += far < 8 ? 1.5 : 3) {
      const a = Math.round(i + dx * far / step), b = Math.round(j + dy * far / step), q = b * cols + a;
      if (a < 0 || b < 0 || a >= cols || b >= rows) break;
      if (on[q]) open = Math.min(open, 1 - (height[q] - height[p] - climb * far - .5) / (.7 + far * .16));
    }
    const shut = clamp(1 - Math.max(0, mean[p] - height[p]) * hollow, .35);
    tone[p] = (room[p] * shut + key[p] * clamp(open) * (.4 + .6 * shut)) ** .92;
  }
  // Two quiet passes take the grain of the grid away.
  for (let round = 0; round < 2; round++) {
    const next = tone.slice();
    for (let p = cols; p < tone.length - cols; p++) if (on[p]) {
      let sum = tone[p] * 4, w = 4;
      for (const q of [p - 1, p + 1, p - cols, p + cols]) if (on[q]) { sum += tone[q]; w++; }
      next[p] = sum / w;
    }
    tone = next;
  }
  // Past the edge of the shape its last tones run on straight, so that no line has to be spent on following the edge.
  const filled: number[] = [];
  for (let j = 0; j < rows; j++) {
    const row = j * cols, first = on.indexOf(1, row), end = on.lastIndexOf(1, row + cols - 1);
    if (first < 0 || first >= row + cols) continue;
    tone.fill(tone[first], row, first); tone.fill(tone[end], end + 1, row + cols);
    for (let p = first; p < end; p++) if (!on[p]) tone[p] = tone[p - 1];
    filled.push(j);
  }
  for (let j = 0; j < rows; j++) if (j < filled[0] || j > filled[filled.length - 1]) { const from = j < filled[0] ? filled[0] : filled[filled.length - 1]; tone.copyWithin(j * cols, from * cols, (from + 1) * cols); }
  return tone;
}

/** The outlines around everything above a level, as one path in halves of a unit. */
function contour({ x, y, step, cols, rows }: Sheet, v: Float32Array, level: number, coarse: number) {
  const size = cols * rows, next = new Int32Array(size * 2).fill(-1), starts: number[] = [], above = new Uint8Array(size);
  // The margin counts as dark, so that every line closes.
  for (let j = 1; j < rows - 1; j++) for (let p = j * cols + 1; p < (j + 1) * cols - 1; p++) if (v[p] > level) above[p] = 1;
  const link = (from: number, to: number) => { next[from] = to; starts.push(from); };
  for (let j = 0; j < rows - 1; j++) for (let p = j * cols; p < (j + 1) * cols - 1; p++) {
    const a = above[p], b = above[p + 1], c = above[p + cols + 1], d = above[p + cols];
    if (a === b && b === c && c === d) continue;
    // The four sides of a cell; the line always has the bright ground on its left.
    const top = p, bottom = p + cols, left = size + p, right = left + 1;
    if (a && !d) link(left, b ? c ? bottom : right : top);
    if (b && !a) link(top, c ? d ? left : bottom : right);
    if (c && !b) link(right, d ? a ? top : left : bottom);
    if (d && !c) link(bottom, a ? b ? right : top : left);
  }
  let path = '';
  for (const start of starts) {
    const loop: number[][] = [];
    let turns = 0;
    for (let e = start; next[e] >= 0;) {
      const upright = e >= size, p = upright ? e - size : e, q = upright ? p + cols : p + 1, i = p % cols, j = (p - i) / cols;
      // Where the edge meets the margin the line keeps close to the last lit cell.
      const t = above[p] + above[q] === 1 && i && j && i < cols - 1 && j < rows - 1 ? clamp((level - v[p]) / (v[q] - v[p] || 1)) : .5;
      loop.push([x + (i + (upright ? 0 : t)) * step, y + (j + (upright ? t : 0)) * step]);
      const to = next[e];
      next[e] = -1;
      e = to;
    }
    loop.forEach(([ax, ay], i) => { const [bx, by] = loop[(i + 1) % loop.length]; turns += ax * by - bx * ay; });
    if (Math.abs(turns) > 9) path += trail(thin(loop, coarse));
  }
  return path;
}
/** The same line with the points that say nothing left out. */
function thin(points: number[][], slack: number): number[][] {
  if (points.length < 3) return points;
  const [ax, ay] = points[0], [bx, by] = points[points.length - 1], reach = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
  let worst = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i], t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / reach), dx = px - ax - t * (bx - ax), dy = py - ay - t * (by - ay), off = Math.sqrt(dx * dx + dy * dy);
    if (off > worst) { worst = off; at = i; }
  }
  return worst < slack ? [points[0], points[points.length - 1]] : [...thin(points.slice(0, at + 1), slack).slice(0, -1), ...thin(points.slice(at), slack)];
}
/** A closed line in halves of a unit: whole numbers, each step told from the last, so a face fits in few letters. */
function trail(points: number[][]) {
  let [px, py] = points[0].map(v => Math.round(v * 2));
  let d = `M${px} ${py}l`;
  for (const [qx, qy] of points.slice(1)) {
    const x = Math.round(qx * 2), y = Math.round(qy * 2);
    if (x === px && y === py) continue;
    d += `${/\d$/.test(d) && x >= px ? ' ' : ''}${x - px}${y < py ? '' : ' '}${y - py}`;
    [px, py] = [x, y];
  }
  return /l$/.test(d) ? '' : d + 'z';
}

/** A colour part of the way up a ladder of colours, dark to light. */
const rung = (ramp: string[], t: number) => { const at = clamp(t) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(at)); return mix(ramp[i], ramp[i + 1], at - i); };
/** Lays tones as terraces of colour, close enough together to melt into each other. */
function terraces(s: Sheet, tone: Float32Array, ramp: string[], levels: number, coarse: number) {
  const box = `M${n(s.x)} ${n(s.y)}h${n(s.cols * s.step)}v${n(s.rows * s.step)}h${n(-s.cols * s.step)}Z`;
  let body = '';
  for (let i = 1; i < levels; i++) {
    const d = contour(s, tone, (i - .5) / levels, coarse);
    if (d) body += fill(d, rung(ramp, i / (levels - 1)));
  }
  return fill(box, ramp[0]) + `<g transform="scale(.5)">${body}</g>`;
}

interface Relief {
  /** How far towards us it is at a point. */
  height: (x: number, y: number) => number;
  /** How deep inside its outline a point is; asked straight after the height of the same point. */
  within: () => number;
  /** Colours from the deepest shadow to the glint. */
  ramp: string[];
  gloss: number;
  key: Vec;
}
/** A small sculpture: lit, traced into tones and cut out along its own outline. */
function relief(k: Paints, box: Box, { height, within, ramp, gloss, key: from }: Relief) {
  const s = sheetFor(box, k.quick ? 1.8 : 1.1), size = s.cols * s.rows, glint = halfway(from);
  const z = new Float32Array(size), key = new Float32Array(size), room = new Float32Array(size), on = new Uint8Array(size), inside = new Float32Array(size);
  for (let p = 0; p < size; p++) {
    z[p] = height(s.x + p % s.cols * s.step, s.y + Math.floor(p / s.cols) * s.step);
    inside[p] = within();
    on[p] = +(inside[p] > 0);
  }
  // The margin of the sheet is always outside, so whatever is on has four neighbours; past the edge the ground drops away.
  for (let p = s.cols; p < size - s.cols; p++) if (on[p]) {
    const edge = z[p] - s.step * .8, west = on[p - 1] ? z[p - 1] : edge, east = on[p + 1] ? z[p + 1] : edge, north = on[p - s.cols] ? z[p - s.cols] : edge, south = on[p + s.cols] ? z[p + s.cols] : edge, facing = unit((west - east) / 2, (north - south) / 2, s.step);
    const got = glance(facing[0], facing[1], facing[2], from, glint, gloss);
    key[p] = got[0]; room[p] = got[1];
  }
  const tone = settle(s, z, key, room, on, from, .09);
  return `<g clip-path="${k.trace(contour(s, inside, 0, .2))}">${terraces(s, tone, ramp, k.quick ? 5 : 6, k.quick ? .8 : .6)}</g>`;
}

// ---------------------------------------------------------------------------------------------- the painted cast

/** Skin from its deepest fold to the glint on the forehead, and the colour of the lips. */
interface Skin { ramp: string[]; lip: string }
const porcelain: Skin = { ramp: ['#241011', '#54281f', '#94573f', '#c48a70', '#e2b39b', '#f2d3c0', '#fdeee4'], lip: '#b9645c' };
const fair: Skin = { ramp: ['#210d0b', '#4e2218', '#8a4a32', '#bb7a59', '#dba382', '#eec6a8', '#fce6d3'], lip: '#a85a4c' };
const tan: Skin = { ramp: ['#1b0b07', '#421d11', '#764026', '#a56840', '#c88f63', '#e0b189', '#f5d8b8'], lip: '#95513f' };
const olive: Skin = { ramp: ['#170a06', '#3a1a0f', '#683822', '#945d3b', '#b9825a', '#d5a67e', '#eecdaa'], lip: '#87493a' };
const brown: Skin = { ramp: ['#0f0605', '#28120b', '#482617', '#6b3f28', '#8d5a3c', '#b18058', '#dcb08a'], lip: '#6e3530' };

/** The light that catches the right-hand edge of everything, and the one on the left where a world has two. */
type Rims = [right: string, left?: string];

interface Face {
  skin: Skin;
  /** Half widths of the cheekbones, the jaw and the chin, and where the chin ends. */
  shape: [cheek: number, jaw: number, chin: number, length: number];
  iris: string;
  /** 0 is wide open, 1 is shut; the second is the eye on the right. */
  lids: [number, number];
  /** Colour on the lids and longer lashes. */
  shadow?: string;
  /** Colour, thickness, how far the inner end drops, how high it arches; the last lifts the one on the right. */
  brow: [colour: string, thick: number, drop: number, arch: number, lift?: number];
  nose: number;
  /** Half the width of the mouth, how full it is, how far its corners rise on either side, and how far it opens. */
  mouth: [half: number, full: number, left: number, right: number, open?: number];
  lip?: string;
  /** How heavy the bones of the brow and jaw are, how hollow the cheeks, how deep the lines run: 0 to 1. */
  bone?: number; lean?: number; age?: number;
  /** Turned to the side and nodding, in degrees. */
  turn?: number; nod?: number;
  freckles?: boolean;
  /** A nose that was broken once, by how much. */
  bent?: number;
  /** The shade of a beard on the skin, and how strong it is. */
  stubble?: [colour: string, strength: number];
  /** Hair cropped to a shade: its colour, how strong it is and how high it starts. */
  cropped?: [colour: string, strength: number, high: number];
  /** The shade of the hair on the skin: half as wide and as high as the hairline, and how far its middle lies aside. */
  brim?: [wide: number, high: number, aside?: number];
}

/** A smooth line through points, as cubic curves. */
function sweep(points: number[][], closed = false) {
  const at = (i: number) => closed ? points[(i + points.length) % points.length] : points[clamp(i, 0, points.length - 1)];
  let d = `M${run(points[0][0], points[0][1])}`;
  // Each piece leaves the way the last one arrived, so only the first has to say how it starts.
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)], rest = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]];
    d += i ? 'S' + run(...rest) : 'C' + run(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, ...rest);
  }
  return closed ? d + 'Z' : d;
}
/** A value read off a list of [where, how much], on a curve without corners. */
const along = (list: number[][], at: number) => {
  const i = list.findIndex(([where]) => where >= at);
  if (i <= 0) return i ? list[list.length - 1][1] : list[0][1];
  const [a, b, c, e] = [-2, -1, 0, 1].map(step => list[clamp(i + step, 0, list.length - 1)]), wide = c[0] - b[0], t = (at - b[0]) / wide;
  const m = (c[1] - a[1]) / (c[0] - a[0]) * wide, q = (e[1] - b[1]) / (e[0] - b[0]) * wide;
  return b[1] + t * (m + t * (3 * (c[1] - b[1]) - 2 * m - q + t * (2 * (b[1] - c[1]) + m + q)));
};
const hill = (x: number, y: number, rx: number, ry: number) => { const d = (x / rx) ** 2 + (y / ry) ** 2; return d > 6 ? 0 : Math.exp(-d); };
/** A crease or a ridge from one point to another. */
const ridge = (x: number, y: number, ax: number, ay: number, bx: number, by: number, wide: number) => {
  const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)), d = ((x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2) / wide ** 2;
  return d > 6 ? 0 : Math.exp(-d) * (.35 + .65 * Math.sin(Math.PI * clamp(t, .12, .88)));
};

/** Where the lips meet, `x` from the middle: a woman's upper lip is shorter. */
const lipLine = ({ mouth: [half, , left, right], shadow }: Face, x: number) => { const u = Math.abs(x) / half; return (shadow ? 30.8 : 32.4) + .5 * hill(x, 0, 3, 1) - (x < 0 ? left : right) * u ** 2; };

/** How far the flesh stands out from a plain egg of a head, at a point of the face. */
function flesh(face: Face, x: number, y: number) {
  const { nose: wing, mouth, bone = .5, lean = .3, age = .3, bent = 0, shape: [, , , long] } = face, made = !!face.shadow, a = Math.abs(x), [half, full, left, right, open = 0] = mouth, smile = Math.max(0, x < 0 ? left : right);
  let z = 0;
  if (y < 0) {
    z += (1.4 + 2.4 * bone) * hill(a - 14, y + 11, 12, 4.6) + 1.2 * hill(x, y + 9, 5, 5) + 1.6 * hill(a - 11, y + 31, 13, 11) - 2.6 * hill(a - 33, y + 18, 8, 12);
    if (age > .5) for (const line of [-20, -25.5, -31]) z -= 1.5 * (age - .4) * hill(a - 4, y - line - a * a * .006, 20, .9);
    if (age > .4) z -= .9 * age * ridge(a, y, 2.6, -7, 3.6, -14, 1);
  }
  if (y > -16 && y < 16) {
    // The socket, the ball in it, the fold of the lid and the bag under it.
    z += -4.4 * hill(a - 15, y + 2, 10.5, 7.4) - 3.4 * hill(a - 7.6, y + 3, 4, 6) + 4.4 * hill(a - 15.2, y - .6, 7.2, 5.6);
    z += -(.5 + 1.1 * age) * ridge(a, y, 8, 5.5, 21, 9.5, 1.5) + .9 * age * hill(a - 15, y - 7, 6, 1.8);
  }
  if (y > -10 && y < 28) {
    const side = x - bent * hill(0, y - 7, 1, 8), a = Math.abs(side);
    const run = clamp((y + 7) / 23), wide = 2.7 + 1.1 * run + (wing - 7) * .25;
    z += (made ? 1.7 + (2.6 + wing * .75) * run ** 1.5 : 1.2 + (3.4 + wing * .75) * run ** 1.25) * Math.exp(-((a / (wide * 1.35)) ** 2.6)) * (1 - ease(17.6, 21.6, y)) + 2.6 * hill(side, y - 15.4, 4.4, 4) * (1 - ease(18, 21.5, y));
    z += 4.6 * hill(a - wing * .74, y - 17.4, wing * .36, 3.4) * (1 - ease(19.6, 22, y)) - 1.5 * ridge(a, y, wing * .72, 12.8, wing + 1.8, 18.5, 1.3) - .8 * hill(a - wing * .5, y - 13.6, 1.6, 2.6);
  }
  if (y > -4) {
    z += (2.8 + bone * .6 + (made ? .5 : 0)) * hill(a - 25, y - 8, 9.5, 5.6) - 3.4 * lean * hill(a - 23, y - 24, 8, 9) + (1 + smile * .55) * hill(a - 19, y - 16, 7, 6);
    z += (made ? 2 * hill(x, y - 32, 12, 8) : 3.6 * hill(x, y - 30, 13, 9)) - (.5 + 2.1 * age + smile * .32) * ridge(a, y, wing + 1.4, 19, half + 3.4, 33 - smile * .6, 1.7) - (.3 + .9 * age) * ridge(a, y, half + 1.6, 34, half + 2.6, 43, 1.6);
    z += .7 * hill(a - 2.3, y - 24.6, 1.1, 2.8) - 1.1 * hill(x, y - 24.6, 1.3, 3);
  }
  if (y > 22) {
    const u = a / half, line = lipLine(face, x), under = made ? 38.6 : 41, taper = Math.max(0, 1 - u ** 2.4);
    z += 2 * full * taper * hill(0, y - line + 2, 1, 1.9) + 2.9 * full * taper * hill(0, y - line - 3.4 - open, 1, 2.7) - (u < 1.15 ? 1.9 : 0) * hill(0, y - line, 1, .9) - 1.6 * hill(a - half - .6, y - lipLine(face, x < 0 ? -half : half), 2, 2);
    z += -2.6 * hill(x, y - under - open, 9, 2.4) + (2.4 + 1.6 * bone) * hill(x, y - (made ? long - 5 : 48.5), made ? 8 : 9.5, 5.4) - bone * .9 * hill(x, y - 50, 1.3, 3);
    z += 1.6 * bone * hill(a - 25, y - 34, 6, 6);
  }
  return z;
}

/** A head turned the way it was asked to: where every point of its face lands, its outline, and the light on it. */
function model(face: Face) {
  const [w, j, c, h] = face.shape, [yaw, nod] = [(face.turn ?? 0) * Math.PI / 180, (face.nod ?? 0) * Math.PI / 180];
  const sides = [[-9, w], [8, w * .985], [30, j], [h - 7, c + 5.5]], chin = c + 5.5;
  const width = (y: number) => y < -9 ? w * Math.max(0, 1 - ((y + 9) / -48) ** 2.35) ** (1 / 2.35) : y < h - 7 ? along(sides, y) : chin * Math.max(.1, 1 - ((y - h + 7) / 7) ** 2) ** .5 * (1 - .06 * (y - h + 7));
  const depth = (y: number) => y < -30 ? 40 * Math.max(0, 1 - ((y + 30) / -27.2) ** 2.2) ** .5 : along([[-30, 40], [-8, 42.5], [22, 42], [40, 41.5], [h - 4, 39], [h, 30]], y);
  const [cosYaw, sinYaw, cosNod, sinNod] = [Math.cos(yaw), Math.sin(yaw), Math.cos(nod), Math.sin(nod)];
  const turned = (x: number, y: number, z: number): Vec => {
    const deep = z * cosYaw - x * sinYaw;
    return [x * cosYaw + (z - 16) * sinYaw, y * cosNod + (deep - 20) * sinNod, deep * cosNod - y * sinNod];
  };
  const solid = (angle: number, y: number, w = width(y), d = depth(y)) => {
    const s = Math.sin(angle), front = Math.cos(angle), out = front > 0 ? flesh(face, w * s, y) * ease(0, .3, front) : 0;
    return turned((w + out * .8) * s, y, (d + out) * front);
  };
  /** Where a point of the face, as seen from straight ahead, has gone. */
  const spot = (x: number, y: number) => { const [a, b] = solid(Math.asin(clamp(x / Math.max(1, width(y)), -1, 1)), y); return [a, b]; };
  return { h, width, depth, solid, spot };
}
type Head = ReturnType<typeof model>;

interface Bust { outline: string; area: Box; skin: string }
/** A champion holds their head one way in one light, so a head modelled for the poster serves the portrait and the scoreboard too. */
const busts = new Map<Face, Bust>();
/** The bare head as light and colour: a small sculpture, rasterised to a grid and traced. */
function bust(face: Face, { h, width, depth, solid }: Head, rims: Rims, tilt: number): Bust {
  const done = busts.get(face);
  if (done) return done;
  const around = 46, down = 64, wide = around + 1, step = 1.5;
  const from = lampFor(tilt), point: Vec[] = [];
  for (let j = 0; j <= down; j++) { const y = -57 + (h + 57) * j / down, w = width(y), d = depth(y); for (let i = 0; i <= around; i++) point.push(solid((i / around - .5) * 3.8, y, w, d)); }
  const facing = point.map((_, p) => {
    const i = p % wide, j = (p - i) / wide, a = point[i ? p - 1 : p], b = point[i < around ? p + 1 : p], c = point[j ? p - wide : p], d = point[j < down ? p + wide : p];
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [vx, vy, vz] = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    return unit(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  });
  const box: Box = [-50, -62, 100, h + 72], s = sheetFor(box, step), size = s.cols * s.rows;
  const z = new Float32Array(size).fill(-99), key = new Float32Array(size), room = new Float32Array(size), right = new Float32Array(size), left = new Float32Array(size), on = new Uint8Array(size);
  const glint = halfway(from), light = facing.map(([x, y, q]) => [...glance(x, y, q, from, glint, .2, face.shadow ? 1.4 : 1), x * .95 - y * .1 - q * .75, -x * .95 - y * .1 - q * .75]);
  const corner = (a: number, b: number, c: number) => {
    const [[ax, ay], [bx, by], [cx, cy]] = [point[a], point[b], point[c]], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area < 1e-6) return;
    const cell = (v: number, start: number, limit: number, up: boolean) => clamp(up ? Math.ceil((v - start) / step) : Math.floor((v - start) / step), 0, limit - 1);
    const i1 = cell(Math.max(ax, bx, cx), s.x, s.cols, false), j1 = cell(Math.max(ay, by, cy), s.y, s.rows, false);
    for (let j = cell(Math.min(ay, by, cy), s.y, s.rows, true); j <= j1; j++) for (let i = cell(Math.min(ax, bx, cx), s.x, s.cols, true); i <= i1; i++) {
      const x = s.x + i * step, y = s.y + j * step, u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / area, v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / area, t = 1 - u - v;
      if (u < -.001 || v < -.001 || t < -.001) continue;
      const p = j * s.cols + i, high = u * point[a][2] + v * point[b][2] + t * point[c][2];
      if (high <= z[p]) continue;
      const la = light[a], lb = light[b], lc = light[c];
      z[p] = high; on[p] = 1;
      key[p] = u * la[0] + v * lb[0] + t * lc[0]; room[p] = u * la[1] + v * lb[1] + t * lc[1];
      right[p] = u * la[2] + v * lb[2] + t * lc[2]; left[p] = u * la[3] + v * lb[3] + t * lc[3];
    }
  };
  for (let j = 0; j < down; j++) for (let i = 0; i < around; i++) { const p = j * wide + i; corner(p, p + 1, p + wide); corner(p + 1, p + wide + 1, p + wide); }
  // The outline, row by row: the furthest any upright line of the mesh reaches to either side.
  const top = Math.min(...point.map(p => p[1])), bottom = Math.max(...point.map(p => p[1])), rows: [y: number, low: number, high: number][] = [];
  for (let y = top + .4; y < bottom; y += Math.min(8, Math.max(.6, (bottom - y) * .6), Math.max(1.4, (y - top) * .9))) rows.push([y, 99, -99]);
  for (let i = 0; i < wide; i++) for (let p = i, r = 0; p < point.length - wide; p += wide) {
    const a = point[p], b = point[p + wide], low = Math.min(a[1], b[1]), high = Math.max(a[1], b[1]);
    while (r && rows[r - 1][0] > low) r--;
    while (r < rows.length && rows[r][0] <= low) r++;
    for (let q = r; q < rows.length && rows[q][0] <= high; q++) { const row = rows[q], x = a[0] + (b[0] - a[0]) * (row[0] - a[1]) / (b[1] - a[1]); if (x < row[1]) row[1] = x; if (x > row[2]) row[2] = x; }
  }
  const outline = sweep([...rows.map(([y, low]) => [low, y]), ...rows.reverse().map(([y, , high]) => [high, y])], true);
  const tone = settle(s, z, key, room, on, from, face.shadow ? .075 : .085);
  // Powder takes the glare off.
  if (face.shadow) for (let p = 0; p < size; p++) tone[p] *= 1 - .13 * tone[p];
  // A rim light only ever catches the edge: on the side of a nose the same colour looks like a stain.
  for (let row = 0; row < size; row += s.cols) {
    const first = on.indexOf(1, row), end = on.lastIndexOf(1, row + s.cols - 1);
    if (first >= row) for (let p = first; p <= end; p++) { right[p] *= 1 - ease(6, 15, (end - p) * step); left[p] *= 1 - ease(6, 15, (p - first) * step); }
  }
  if (face.brim) for (let p = 0; p < size; p++) {
    const [wide, high, aside = 0] = face.brim, x = s.x + p % s.cols * step, y = s.y + Math.floor(p / s.cols) * step;
    if (y < 14) tone[p] *= 1 - .58 * ease(14, -6, y) * (1 - ease(0, .3, 1 - Math.hypot((x - aside) / wide, Math.min(0, y) / high)));
  }
  const rim = (light: Float32Array, colour: string) => [.5, .66, .8].map(level => contour(s, light, level, .4)).filter(Boolean).map(d => fill(d, colour, .27)).join('');
  const area: Box = [-52, -60, 104, h + 66];
  const made: Bust = { outline, area, skin: terraces(s, tone, face.skin.ramp, 12, .6) + `<g transform="scale(.5)">${rim(right, rims[0])}${rims[1] ? rim(left, rims[1]) : ''}</g>` };
  busts.set(face, made);
  return made;
}

/** Many hairs in one stroke. */
interface Hairs { colour: string; width: number; opacity?: number }
const hairs = (d: string, { colour, width, opacity = 1 }: Hairs) => ink(d, colour, width, opacity);

/** An eye: the ball in its shadow, the iris behind wet glass, lids with a thickness, and lashes. */
function eye(k: Paints, face: Face, { spot }: Head, s: number, roll: () => number) {
  const [low, , warm, mid] = face.skin.ramp, lid = face.lids[s < 0 ? 0 : 1], up = 5 * (1 - lid), made = !!face.shadow;
  const at = (x: number, y: number) => spot(s * x, y);
  /** The edge of the upper lid, `rise` further up than it is. */
  const edge = (rise: (u: number) => number) => [0, .13, .32, .54, .76, 1].map((u, i) => at(7.6 + u * 15, [2.6, 1.4 - up * .35, .9 - up * .86, .7 - up, .8 - up * .74, .9][i] - rise(u)));
  // A smile pushes the lower lid up.
  const push = clamp(face.mouth[s < 0 ? 2 : 3] * .3, 0, 1), above = edge(() => 0), below = [at(22.6, .9), at(19.8, 2.8 - push), at(15.6, 3.8 - push), at(11, 3.5 - push * .6), at(7.6, 2.6)];
  const shape = `${sweep(above)}${sweep(below).replace(/^M[^C]*/, '')}Z`, dark = mix(low, '#120a0e', made ? .8 : .45);
  const [cx, cy] = at(15 + s * (face.turn ?? 0) * -.1, .3);
  const lash = Array.from({ length: k.quick || !made ? 0 : 11 }, (_, i) => {
    const u = .28 + (i + roll() * .7) / 16, [ax, ay] = at(7.6 + u * 15, .7 - up * Math.sin(Math.PI * clamp(u * .92 + .04)) ** .7), long = .3 + 1.7 * u * u, [bx, by] = [ax + s * long * (u - .3) * 1.4, ay - long * .75];
    return `M${run(ax, ay)}q${run((bx - ax) / 2 + s * .3, (by - ay) / 2 + .4, bx - ax, by - ay)}`;
  }).join('');
  /** Thin at the nose, heaviest over the outer half. */
  const rim = `${sweep(above)}L${sweep(edge(u => (made ? 1.4 : .95) * Math.sin(Math.PI * clamp(u * .72 + .06)) ** 1.3).reverse()).slice(1)}Z`;
  const name = k.shape(shape);
  return `<use href="${name}" fill="${k.line(s < 0 ? [[0, '#8a736c'], [.35, '#d6cac3'], [.7, '#cfc1ba'], [1, '#93756d']] : [[0, '#93756d'], [.3, '#c0b1a9'], [.7, '#a89891'], [1, '#634c47']])}"/>`
    + `<g clip-path="${k.within(name)}">` + dot(cx, cy, 3.6, mix(face.iris, '#140c10', .75)) + dot(cx, cy, 3.15, k.glow([[0, mix(face.iris, '#140c10', .5)], [.55, mix(face.iris, '#140c10', .12)], [1, mix(face.iris, '#140c10', .6)]]))
    + (k.quick ? '' : `<circle cx="${n(cx)}" cy="${n(cy)}" r="2.4" stroke="${mix(face.iris, '#ffffff', .25)}" stroke-width="1.4" stroke-dasharray=".3 .7" stroke-linecap="butt" opacity=".4"/>`) + oval(cx + .7, cy + 1.6, 2, 1.2, k.glow([[0, mix(face.iris, '#ffffff', .4), .6], [1, face.iris, 0]])) + dot(cx, cy, 1.45, '#0c080b')
    + ink(sweep(above), low, 3.6, .5) + `</g>`
    + dot(...at(8.6, 2.6) as [number, number], .8, mix(face.skin.lip, mid, .3), .7)
    + dot(cx - 1.1, cy - 1.2, .75, '#fff', .9) + dot(cx + 1.3, cy + 1.6, .35, '#fff', .3)
    + ink(sweep(below), mix(face.skin.lip, face.skin.ramp[4], .5), .8, .55)
    + fill(rim, dark, .95)
    + hairs(lash, { colour: '#120a0e', width: .36, opacity: .8 }) + ink(sweep([at(8.8, 5.4), at(11.6, 7.5), at(15.6, 8.3), at(20.4, 7)]), warm, .8, .05 + .28 * (face.age ?? .3));
}

/** The line a brow follows: [across, height] at `u` from its inner end to its tail. */
const browAt = ([, , drop, arch, lift = 0]: Face['brow'], s: number, u: number) => [6.4 + u * 19.4, -8.8 + drop * clamp(1 - u) ** 1.6 * .8 - arch * Math.sin(Math.PI * clamp(u * .82 + .02)) * .8 + u * u * 1.3 - (s > 0 ? lift * (.35 + .65 * Math.sin(Math.PI * clamp(u * .8 + .1))) : 0)];
/** Half its thickness on the way there. */
const browBody = (thick: number, u: number) => thick * .5 * Math.sin(Math.PI * clamp(u * .82 + .13)) ** .75;

function brows(k: Paints, face: Face, { spot }: Head, roll: () => number) {
  const [colour, thick] = face.brow, count = k.quick ? 11 : 26;
  let [light, dark] = ['', ''];
  for (const s of [-1, 1]) for (let i = 0; i < count; i++) {
    const u = (i + roll()) / count * .94, [x, y] = browAt(face.brow, s, u), side = roll() * 2 - 1, off = side * browBody(thick, u) * .8;
    // They stand up by the nose, and further out those above and below lie in towards the ridge of the bone.
    const [nx, ny] = browAt(face.brow, s, u + .12), a = Math.atan2(ny - y, nx - x) - Math.max(0, .3 - u) * 1.5 - side * .34 - .04, long = (1.6 + thick * .26 + roll() * .7) * (1 - u * .4);
    const [ax, ay] = spot(s * x, y + off), [bx, by] = spot(s * (x + long * Math.cos(a)), y + off + long * Math.sin(a)), d = `M${run(ax, ay)}l${run(bx - ax, by - ay)}`;
    if (i % 4) dark += d; else light += d;
  }
  return hairs(dark, { colour: mix(colour, '#0c0608', .4), width: k.quick ? .8 : .3, opacity: .55 }) + hairs(light, { colour: mix(colour, '#ffffff', .2), width: .26, opacity: .5 });
}

/** Lips, the dark between them and, in a grin, the teeth. `soft` is the colour, laid under the blur; `sharp` goes on top. */
function mouth(k: Paints, face: Face, { spot }: Head) {
  const [half, full, , , open = 0] = face.mouth, made = !!face.shadow, lip = face.lip ?? face.skin.lip, [low, base, , , , lit] = face.skin.ramp, dark = mix(low, '#14060a', .4);
  const across = [-1, -.62, -.24, 0, .24, .62, 1], line = (x: number) => lipLine(face, x);
  // The bow: two peaks under the ridges of the nose, and the dip between them.
  const upper = across.map((u, i) => spot(u * half, line(u * half) - full * [0, 2, 3.5, 2.8, 3.5, 2, 0][i]));
  const middle = across.map(u => spot(u * half, line(u * half) + (open ? -open * .25 * (1 - u * u) : 0))), jawed = across.map(u => spot(u * half * .97, line(u * half) + open * (1 - Math.abs(u) ** 2.8)));
  const lower = across.map(u => spot(u * half * .94, line(u * half) + open * (1 - Math.abs(u) ** 2.8) + full * 5 * (1 - Math.abs(u) ** 2.2) ** .8));
  const band = (a: number[][], b: number[][]) => `${sweep(a)}L${sweep([...b].reverse()).slice(1)}Z`;
  const [[ax, ay], [bx, by]] = [spot(-half * .5, line(0) + open + full * 2.5), spot(half * .12, line(0) + open + full * 2.9)];
  const soft = fill(band(upper, middle), mix(lip, base, .28), made ? .85 : .72) + fill(band(jawed, lower), lip, made ? .78 : .6) + ink(`M${run(ax, ay)}Q${run((ax + bx) / 2, (ay + by) / 2 + .7, bx, by)}`, mix(lip, lit, .75), made ? 1.3 : .9, made ? .5 : .3);
  /** Closed lips meet in a line that thins out before the corners. */
  const parted = (thick: number) => across.map(u => spot(u * half * .95, line(u * half * .95) + thick * (k.quick ? 1.5 : 1) * (1 - u * u)));
  const gap = band(middle, jawed), teeth = across.map(u => spot(u * half * .9, line(u * half) + open * .78 * (1 - Math.abs(u) ** 2)));
  const inside = open ? fill(gap, '#2a0c0e') + `<g clip-path="${k.clip(gap)}">` + fill(band(across.map(u => spot(u * half * .92, line(u * half) - 1.4)), teeth), k.line([[0, '#5a463e'], [.24, '#d8ccbe'], [.55, '#e2d8cc'], [.8, '#b5a596'], [1, '#4a3630']]))
    + hairs([-.66, -.44, -.23, 0, .23, .44, .66].map(u => { const [ax, ay] = spot(u * half * .92, line(u * half) - 1), [bx, by] = spot(u * half * .9, line(u * half) + open * .74 * (1 - u * u)); return `M${n(ax)} ${n(ay)}L${n(bx)} ${n(by)}`; }).join(''), { colour: '#8a7468', width: .35, opacity: .55 }) + ink(sweep(middle), low, 2, .45) + '</g>' : '';
  return { soft, sharp: inside + (open ? ink(sweep(middle), dark, .6, .6) : fill(band(parted(-.45), parted(made ? .35 : .55)), dark, .8)) + (open ? ink(sweep(jawed), dark, .6, .6) : '') };
}

/** An ear, seen from the front: the rim, the hollow and the lobe. */
function ear(k: Paints, { skin }: Face, { solid }: Head, s: number) {
  const [x, y] = solid(s * 1.75, 2), [low, base, warm, mid, high] = skin.ramp;
  return place(x, y, `<g transform="scale(${s} 1)">` + fill('M-5 -8C-2 -13 5 -13 6 -6 6.6 1 4.4 5 3.6 10 2.6 16 -2 17 -5 13Z', s < 0 ? k.line([[0, warm], [.6, mid], [1, high]]) : k.line([[0, base], [1, warm]]))
    + ink('M-2 -7.6C0 -10.6 3.6 -9.6 3.8 -5.4 4 -.6 2.8 2.4 2 6', base, 1.2, .5) + ink('M.2 -5C1.8 -5 1.8 -1 .4 2 -.8 4 .2 6 -.4 8', low, 1.8, .45) + ink('M-2.4 -9.4C0 -12 4.8 -11.4 5.2 -6', skin.ramp[s < 0 ? 5 : 4], .9, .55) + '</g>');
}

/** Everything that is skin, and what grows out of it at the front. `under` lies on the skin but below the features. */
function head(k: Paints, face: Face, shape: Head, rims: Rims, tilt = 0, under = '') {
  const { outline, area, skin } = bust(face, shape, rims, tilt), roll = dice(7), { spot } = shape, [low, base, warm] = face.skin.ramp;
  const lips = mouth(k, face, shape), red = face.skin.lip, wing = face.nose, name = k.shape(outline);
  const flush = (x: number, y: number, rx: number, ry: number, colour: string, strength: number) => { const [cx, cy] = spot(x, y); return oval(cx, cy, rx, ry, k.glow([[0, colour, strength], [1, colour, 0]])); };
  const curve = (points: number[][], colour: string, width: number, opacity: number) => ink(sweep(points.map(([x, y]) => spot(x, y))), colour, width, opacity);
  // The wings fold in under the tip: a comma of shade for each nostril, and a soft crease around each wing.
  const nostril = (s: number) => fill(sweep([[.2, 20.7], [.42, 19.7], [.66, 19.8], [.72, 20.5], [.46, 21]].map(([x, y]) => spot(s * wing * x, y)), true), low, .9) + curve([[s * wing * .92, 14.4], [s * wing * 1.1, 17], [s * wing * 1.02, 19.6], [s * wing * .8, 20.5]], base, .9, .34);
  const [half, full, left, right, gape = 0] = face.mouth, rest = lipLine(face, 0) + gape + full * 5;
  // The groove under the nose, the corners of the mouth, the hollow under the lip and the cheeks a smile pushes up.
  const folds = curve([[0, 22.6], [0, 26]], base, 1.7, .16) + [-1, 1].map(s => { const lift = s < 0 ? left : right, y = lipLine(face, s * half); return curve([[s * (half - .4), y], [s * (half + 1.2), y - .4]], base, 1.6, .4) + (lift > 1 ? curve([[s * (wing + 2), 18.6], [s * (half + 1.6), 24], [s * (half + 3.6), 30 - lift * .5]], warm, 1.3, .1 * lift) : ''); }).join('')
    + curve([[-half * .42, rest + 1.8], [0, rest + 2.4], [half * .42, rest + 1.8]], base, 2, face.shadow ? .26 : .12);
  const lidded = face.shadow ? [-1, 1].map(s => fill(sweep([spot(s * 7.4, 1), spot(s * 11, -4.6), spot(s * 17, -6.8), spot(s * 24, -2.6), spot(s * 22.6, .4), spot(s * 16, -4.4), spot(s * 9.6, -1.6)], true), face.shadow!, .36)).join('') : '';
  const fold = (s: number) => { const lid = face.lids[s < 0 ? 0 : 1], up = 5 * (1 - lid); return ink(sweep([[9, .2 - up * .45], [12.4, -.6 - up * .95], [16, -1.2 - up], [20.4, -.8 - up * .72], [24, .2]].map(([x, y]) => spot(s * x, y))), base, 1, .55); };
  // The lines years leave: at the corners of the eyes, across the forehead and down to the mouth.
  const furrows = (face.age ?? 0) > .9 ? [[[-19, -21], [-8, -23.4], [6, -22.4], [18, -21]], [[-17, -27.6], [-5, -29.6], [8, -28.6], [17, -27.4]], [[-9.6, 19], [-13.6, 24], [-15.6, 30]], [[9.6, 19], [13.6, 24], [15.6, 30]], [[-2.6, -8], [-3.6, -14]], [[2.8, -8], [3.4, -13]]].map(line => ink(sweep(line.map(([x, y]) => spot(x, y))), warm, .9, .5)).join('') : '';
  const crows = (face.age ?? 0) > .6 ? [-1, 1].map(s => [[25, 1.6, 30.5, -1.4], [25.4, 3.4, 31, 3.4], [24.6, 5.2, 29.6, 8]].map(([ax, ay, bx, by]) => ink(`M${run(...spot(s * ax, ay))}L${run(...spot(s * bx, by))}`, base, .7, .4)).join('')).join('') : '';
  // A beard is a shadow first: up the jaw to the ears, over the lip, with the mouth left out.
  const [bearded, m] = [face.stubble, face.mouth[0]], ring = (points: number[][], closed = true) => sweep(points.map(([x, y]) => spot(x, y)), closed);
  const jawed = face.mouth[4] ?? 0, shade = (drop: number) => ring([[-37, -6], [-33, 9 + drop], [-26, 19 + drop], [-15, 23 + drop], [-7, 23.4], [0, 25], [7, 23.4], [15, 23 + drop], [26, 19 + drop], [33, 9 + drop], [37, -6]], false) + 'L46 0V70H-46V0Z' + ring([[-m - .4, 32], [-m * .5, 29.4], [0, 30], [m * .5, 29.4], [m + .4, 32], [m * .6, 37 + jawed], [0, 38.4 + jawed], [-m * .6, 37 + jawed]]);
  const beardShade = bearded ? pierced(shade(6), bearded[0], bearded[1] * .55) + pierced(shade(0), bearded[0], bearded[1] * .55) : '';
  const cap = (high: number) => ring([...bearded ? [[-34, 10], [-32.6, 3]] : [[-36, 2]], [-34.5, -10], [-31, -21], [-24, -high + 6], [-14, -high - 1], [0, -high + 1], [14, -high - 1], [24, -high + 6], [31, -21], [34.5, -10], ...bearded ? [[32.6, 3], [34, 10]] : [[36, 2]]], false) + 'L48 9V-64H-48V9Z';
  const crop = face.cropped ? [0, 3.6].map(up => fill(cap(face.cropped![2] + up), face.cropped![0], face.cropped![1] * .56)).join('') : '';
  // Only cropped hair in a full portrait gets a blur of its own; elsewhere these share the skin's.
  const own = k.detail === 'full' && !!(face.cropped || !bearded), shorn = crop + beardShade, wash = fold(-1) + fold(1) + crows + furrows + lidded + [-1, 1].map(s => fill(sweep([0, .3, .6, .98, .6, .3, 0].map((u, i) => { const [x, y] = browAt(face.brow, s, u); return spot(s * x, y + browBody(face.brow[1], u) * (i < 3 ? -1 : 1)); }), true), mix(face.brow[0], '#0c0608', .25), .68)).join('') + lips.soft + folds + nostril(-1) + nostril(1);
  const spots = face.freckles && !k.quick ? Array.from({ length: 54 }, () => { const x = (roll() + roll() - 1) * 27, y = 5 + (roll() + roll()) * 7, [a, b] = spot(x, y); return `M${run(a, b)}h.1`; }).join('') : '';
  const tint = flush(-21, 13, 11, 8, red, .32) + flush(21, 13, 10, 8, red, .32) + flush(0, 16, 7, 5, red, .28) + flush(1.6, 23.8, 7.4, 3.4, base, .24) + (face.shadow ? flush(0, 20, 6, 2.6, face.skin.ramp[3], .6) : '') + flush(-1.2, 14.6, 2.6, 2.4, face.skin.ramp[6], .4) + (face.stubble || face.shadow ? '' : flush(0, 44, 24, 12, '#5a6a70', .16)) + hairs(spots, { colour: mix(warm, red, .3), width: .75, opacity: .34 }) + under;
  return ear(k, face, shape, -1) + ear(k, face, shape, 1) + `<g clip-path="${k.within(name)}">` + (k.quick ? k.soft(skin + tint + shorn + wash, 1.15, area, true) : k.soft(own ? skin : skin + shorn, 1.15, area) + tint + (own ? k.shorn(shorn, area) : '') + k.soft(wash, .5, area) + k.grain(base, area, .07)) + '</g>'
    + eye(k, face, shape, -1, roll) + eye(k, face, shape, 1, roll) + brows(k, face, shape, roll) + lips.sharp;
}

/** The light behind catches an edge and dies away inside it: wide and faint under narrow and less faint. */
const edge = (k: Paints, d: string, [right, left]: Rims) => {
  const side = (list: Stop[]) => `<g stroke="${k.line(list)}">${[15, 7].map(wide => `<use href="${k.shape(d)}" stroke-width="${wide}" opacity=".12"/>`).join('')}</g>`;
  return `<g clip-path="${k.within(k.shape(d))}">` + side([[.72, right, 0], [1, right]]) + (left ? side([[0, left], [.28, left, 0]]) : '') + '</g>';
};
/** Piping: a seam that stands up from the cloth, lit no more than the cloth is. */
const piped = (d: string, colour: string, width = 1.1) => ink(d, '#07060a', width * 2.2, .3) + ink(d, mix(colour, '#1a1418', .35), width, .6);

/** Shoulders and chest, `half` wide, with the slope of the shoulders set by `drop`. */
const chest = (half: number, drop = 0) => `M${120 - half} 284C${122 - half} ${246 + drop} ${128 - half} ${222 + drop} ${n(120 - half * .56)} ${209 + drop} ${n(120 - half * .36)} ${201 + drop * .6} 100 196 98 180H142C140 196 ${n(120 + half * .36)} ${201 + drop * .6} ${n(120 + half * .56)} ${209 + drop} ${112 + half} ${222 + drop} ${118 + half} ${246 + drop} ${120 + half} 284Z`;

/** The same chest with its collar open down to `depth`. */
const open = (half: number, drop: number, depth: number, wide = 21) => chest(half, drop).replace(/98 180H142C140 196/, `${120 - wide} 188L120 ${depth} ${120 + wide} 188C140 196`);

/** One colour with more or less light on it. */
const lit = (colour: string, light: number) => '#' + [1, 3, 5].map(at => Math.round(clamp(parseInt(colour.slice(at, at + 2), 16) * light, 4, 250)).toString(16).padStart(2, '0')).join('');
/** Cloth from the depth of a fold to the light on a crease; satin and leather go brighter than wool. */
const fabric = (colour: string, sheen = .25) => [lit(colour, .1), lit(colour, .3), lit(colour, .6), lit(colour, .92), mix(lit(colour, 1.2), '#ffeedd', sheen * .14), mix(lit(colour, 1.5), '#ffeedd', sheen * .5)];
/** Leather in place of skin. */
const glove = (colour: string): Skin => ({ ramp: fabric(colour, .8), lip: colour });
type Fold = [ax: number, ay: number, bx: number, by: number, wide: number, high: number];
/** Folds, each a pair of slivers, dark on one side and light on the other; which is which depends on whether it stands out. */
function creased(folds: Fold[], dark: string, light: string, strength: number) {
  const up: string[] = [], down: string[] = [];
  for (const [ax, ay, bx, by, wide, high] of folds) {
    const reach = Math.hypot(bx - ax, by - ay) || 1, [nx, ny] = [(by - ay) / reach, (ax - bx) / reach], s = (nx * lamp[0] + ny * lamp[1] > 0 ? 1 : -1) * Math.sign(high), bow = wide * .6;
    // Cloth is out of focus, so whole units and steps from the last point will do.
    const sliver = (inner: number, outer: number) => { const [mx, my, ox, oy, ex, ey] = [(ax + bx) / 2 + nx * (bow + inner * 2) - ax, (ay + by) / 2 + ny * (bow + inner * 2) - ay, ax * .6 + bx * .4 + nx * (bow + outer * 2) - bx, ay * .6 + by * .4 + ny * (bow + outer * 2) - by, bx - ax, by - ay].map(Math.round); return `M${run(ax, ay)}q${run(mx, my, ex, ey)}q${run(ox, oy, -ex, -ey)}z`; };
    up.push(sliver(0, s * wide * .8)); down.push(sliver(0, -s * wide * 1.4));
  }
  return folds.length ? fill(down.join(''), dark, .36) + fill(up.join(''), light, strength) : '';
}
/** A garment: round as the body under it, creased where it pulls, with a line of light along the far shoulder. */
function garment(k: Paints, d: string, colour: string, rims: Rims, folds: Fold[] = [], sheen = .2, dusk = true) {
  return `<use href="${k.shape(d)}" fill="${k.line([[0, lit(colour, .65)], [.24, mix(lit(colour, 1.1), '#ffeedd', sheen * .2)], [.72, lit(colour, .48)], [1, lit(colour, .22)]], 0, .1, 1, .45)}"/>`
    + `<g clip-path="${k.within(k.shape(d))}">` + creased(folds, lit(colour, .1), mix(lit(colour, 1.4), '#ffeedd', sheen * .5), .2 + sheen * .3) + (dusk ? fill('M-10 190H250V290H-10Z', k.line([[0, '#050308', 0], [1, '#050308', .5]], 0, 0, 0, 1)) : '') + '</g>' + edge(k, d, rims);
}
/** Neck and chest as far as an open collar shows them. */
function throat(k: Paints, { skin, bone = .5 }: Face, half: number, low: number) {
  // Above a high collar the neck is all in the shade of the jaw.
  if (!low) return fill(`M${120 - half} 140V204H${120 + half}V140Z`, k.line([[0, skin.ramp[2]], [.36, skin.ramp[3]], [.7, skin.ramp[2]], [1, skin.ramp[1]]]));
  const d = `M${120 - half} 140C${120 - half} 172 ${119 - half} 184 ${114 - half * 1.35} 194L58 212V${low}H182V212L${126 + half * 1.35} 194C${121 + half} 184 ${120 + half} 172 ${120 + half} 140Z`;
  // The cords of the neck run from behind the ears to the pit between the collar bones.
  return fill(d, k.line([[.2, skin.ramp[2]], [.4, skin.ramp[4]], [.5, skin.ramp[4]], [.64, skin.ramp[2]], [.84, skin.ramp[1]]], 0, .06, 1, 0))
    + creased([[118 - half * .86, 160, 115, 207, 3.6, 1], [122 + half * .86, 160, 125, 207, 3.6, 1], [113, 210, 70, 204, 3, 1], [127, 210, 170, 204, 3, 1], [120, 178, 120, 194, 4, bone]], skin.ramp[1], skin.ramp[5], .3);
}

/** Creases that spread from the armpits, and the seams of the sleeves. */
const creases = (half: number): Fold[] => [-1, 1].flatMap((s): Fold[] => [[.76, 230, .62, 286, 5, -1], [.72, 236, .36, 262, 4, .8], [.7, 240, .46, 284, 4, -.8], [.5, 208, .56, 232, 3, .6]].map(([ax, ay, bx, by, wide, high]) => [120 + s * half * ax, ay, 120 + s * half * bx, by, wide, high]));
/** What lies on top darkens what is below it: its outline, a little lower and out of focus. */
const cast = (k: Paints, d: string) => `<g stroke="#050308" opacity=".2">${[8, 4].map(wide => `<use href="${k.shape(d)}" x="1.6" y="2.4" stroke-width="${wide}"/>`).join('')}</g>`;

/** A cue from its butt to its tip: a tapered stick with a wrapped grip, a ferrule and chalk on the tip. */
function cue(k: Paints, [x1, y1]: number[], [x2, y2]: number[], wood = '#c8965a', grip = '#2a1a16', chalk = '#4f7fb8', wide = 4.4) {
  const length = Math.hypot(x2 - x1, y2 - y1), l = (at: number, half: number) => run(at * length, half);
  const taper = (a: number, b: number) => `M${l(a, a * wide * .55 - wide)}L${l(b, b * wide * .55 - wide)} ${l(b, wide - b * wide * .55)} ${l(a, wide - a * wide * .55)}Z`;
  const band = (a: number, b: number, colour: string) => fill(taper(a, b), colour);
  return `<g transform="translate(${n(x1)} ${n(y1)}) rotate(${n(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI)})">`
    + band(.3, 1, wood) + band(0, .33, grip) + band(.33, .345, '#cdb98a') + band(.36, .366, '#3a2a1c') + band(.955, .986, '#e9e0cc') + band(.986, 1, chalk)
    // Lacquer: a hard line of light along a round stick that is dark at both edges.
    + fill(taper(0, 1), k.line([[0, '#0a0506', .5], [.24, '#fff4e0', .2], [.33, '#fff4e0', .55], [.46, '#fff4e0', 0], [.5, '#0a0506', .05], [1, '#0a0506', .75]], 0, 0, 0, 1)) + '</g>';
}

/** Fingers, thumb and wrist as chains of balls: x, y, depth and girth of each joint. */
const grip: number[][][] = [
  [[14, -14, 3, 6], [12.6, -14.6, 9.4, 5.8], [-6.4, -11.6, 11.6, 5], [-10.4, -10, 5, 4.6]],
  [[15, -4, 3, 6.2], [13.8, -4.4, 10, 6], [-6.6, -1.6, 12.4, 5.2], [-11, -.4, 5.4, 4.8]],
  [[14.4, 6, 3, 6], [13, 5.6, 9.4, 5.8], [-5.8, 8, 11.4, 5], [-10, 8.8, 5, 4.6]],
  [[12.4, 15.4, 2, 5.4], [11.2, 15, 7.4, 5.1], [-3.6, 16.6, 9, 4.4], [-7.4, 17, 4, 4.1]],
  [[-11.4, 9, 1, 6.6], [-12.4, -5, 8, 5.8], [-7.6, -16.4, 14.6, 5.2], [3.4, -21.6, 16, 4.5]],
  [[14, -8, -5, 8], [15, 8, -6, 9], [9, 20, -5, 10]], [[-6, 14, -6, 8], [6, 24, -5, 10]],
  [[9, 20, -5, 11], [13, 42, -7, 10.6], [18, 66, -8, 12]],
];
/** A hand closed around something upright, the fingers towards us. `sleeve` is the arm that brings it; a glove is a hand in another skin. */
function fist(k: Paints, x: number, y: number, skin: Skin, sleeve: string, rims: Rims, turn = 0, side = 1, cuff = '', gloved = false, pointing = false) {
  const hand = pointing ? [[[12, -12, 3, 6.2], [9, -22, 5, 5.7], [6, -36, 5, 5], [4, -47, 4, 4.5]], ...grip.slice(1)] : grip;
  const joints = hand.flatMap(chain => chain.slice(1).map((b, i) => { const a = chain[i], [vx, vy] = [b[0] - a[0], b[1] - a[1]], fat = Math.max(a[3], b[3]) + 2; return { a, b, vx, vy, long: vx * vx + vy * vy, x: Math.min(a[0], b[0]) - fat, y: Math.min(a[1], b[1]) - fat, right: Math.max(a[0], b[0]) + fat, low: Math.max(a[1], b[1]) + fat }; }));
  /** How deep inside the hand the last point asked about was. */
  let inside = -9;
  /** How far towards us the skin is at a point. */
  const height = (px: number, py: number) => {
    let top = 0;
    inside = -9;
    for (const { a, b, vx, vy, long, x: left, y: high, right, low } of joints) {
      if (px < left || px > right || py < high || py > low) continue;
      // Fingers narrow between their joints.
      const t = clamp(((px - a[0]) * vx + (py - a[1]) * vy) / long), r = a[3] + (b[3] - a[3]) * t - .5 * Math.sin(Math.PI * t), dx = px - a[0] - t * vx, dy = py - a[1] - t * vy, d = Math.sqrt(dx * dx + dy * dy);
      if (r - d > inside) inside = r - d;
      if (d < r) top = Math.max(top, 14 + a[2] + (b[2] - a[2]) * t + Math.sqrt(r * r - d * d) * .92);
    }
    if (!top || gloved) return top;
    for (const joint of [-14.6, -4.4, 5.6, 15]) top += .5 * hill(px - 12, py - joint, 3, 3) - .35 * hill(px - 9.4, py - joint, .8, 3.6) - .3 * hill(px + 5, py - joint - 2.6, .8, 3);
    return top;
  };
  const key = lampFor(turn, side), [low, , , mid, high, lit] = skin.ramp;
  const nail = gloved ? '' : place(-1.2, -20.4, fill('M-2.6 -2.2C0 -3.2 3.8 -2.8 4.6 -1.6 5.2 0 4.4 1.8 3.6 2 1 2.6 -1.6 2.4 -2.8 1.6 -3.4 .2 -3.2 -1.4 -2.6 -2.2Z', k.line([[0, mix(high, skin.lip, .25)], [.6, lit], [1, mix(lit, '#ffffff', .4)]])) + ink('M-2.6 1.6C-3.4 .2 -3.2 -1.4 -2.4 -2.2', low, .5, .5), 1, -24);
  const arm = 'M-7 34C2 28 18 27 29 32 36 52 44 76 50 112H-14C-12 84 -11 58 -7 34Z';
  const band = 'M-9 33C2 27 20 26 31 31L33.6 42C22 37.4 4 38.4 -9.6 44Z';
  return place(x, y, `<g transform="scale(${side} 1)">` + k.soft(relief(k, [-20, pointing ? -54 : -30, 50, pointing ? 104 : 80], { height, within: () => inside, ramp: skin.ramp, gloss: gloved ? .3 : .14, key }) + nail
    + garment(k, arm, sleeve, side < 0 ? [rims[1] ?? rims[0], rims[0]] : rims, [[-11, 58, 12, 88, 2.4, .6], [36, 60, 22, 92, 2.4, -.6]], .15, false), .5, [-22, pointing ? -58 : -34, 76, pointing ? 172 : 148])
    + (cuff ? fill(band, k.line([[0, mix(cuff, '#0a080e', .25)], [.35, mix(cuff, '#ffffff', .15)], [1, mix(cuff, '#0a080e', .6)]])) + ink('M-9.6 44C4 38.4 22 37.4 33.6 42', '#0a080e', .8, .5) : '')
    + ink('M-8 33C2 27.4 20 26.4 30 31', mix(low, mid, .1), 1.2, .55) + '</g>', 1, turn);
}

/** A lock of hair: where it starts, its two handles and where it ends. */
type Lock = number[];
interface Mane { count?: number; seed?: number; /** How far hairs stray. */ wild?: number; /** Where the light lies along the locks, 0 to 1. */ shine?: number; wet?: number; bare?: boolean; /** Combed away from a parting, where all hairs begin together. */ part?: boolean; /** For locks that bend both ways. */ curl?: boolean }
/** Hair combed from the first lock to the last: a dark ground, tufts, and single hairs with the light lying across them. */
function mane(k: Paints, locks: Lock[], colour: string, { count = 60, seed = 3, wild = 1.6, shine = .4, wet = .5, bare = false, curl = false, part = false }: Mane = {}) {
  const roll = dice(seed), last = locks.length - 1, some = Math.round(count * (k.quick ? .36 : .86));
  const between = (u: number) => {
    const i = Math.min(last - 1, Math.floor(u * last)), t = u * last - i, [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(at => locks[clamp(at, 0, last)]);
    // The roots follow the curve of the hairline: on a straight line from lock to lock they would stand on the skin like a comb.
    return b.map((v, at) => at < 2 ? v + t * ((c[at] - a[at]) / 2 + t * (a[at] - 2.5 * v + 2 * c[at] - d[at] / 2 + t * (1.5 * (v - c[at]) + (d[at] - a[at]) / 2))) : v + (c[at] - v) * t);
  };
  /** One handle says nearly what two do, in half the letters. */
  const bend = ([ax, ay, bx, by, cx, cy, dx, dy]: Lock) => [(3 * (bx + cx) - ax - dx) / 4, (3 * (by + cy) - ay - dy) / 4];
  const strand = (u: number, stray: number, late: number) => {
    let [ax, ay, bx, by, cx, cy, dx, dy] = between(u).map((v, i) => v + (roll() - .5) * stray * [.7, 1.6, 1, 1, 1.4, 1.4, 2, 2][i]);
    const skip = Math.min(.5, late / (Math.hypot(bx - ax, by - ay) + 1));
    ax += (bx - ax) * skip; ay += (by - ay) * skip;
    if (curl) return `M${run(ax, ay)}c${run(bx - ax, by - ay, cx - ax, cy - ay, dx - ax, dy - ay)}`;
    const [mx, my] = bend([ax, ay, bx, by, cx, cy, dx, dy]);
    return `M${run(Math.round(ax * 2) / 2, ay)}q${run(...[mx - ax, my - ay, dx - ax, dy - ay].map(Math.round))}`;
  };
  // Spread evenly, so that no bald patch is left to luck.
  const many = (howMany: number, stray: number, late = 0, spread = part ? 1.2 : 3.5) => Array.from({ length: Math.round(howMany) }, (_, i) => strand((i + roll()) / Math.round(howMany), stray, late + roll() * spread)).join('');
  // The ground starts a little way in, so that the hairline is made of hairs.
  const root = ([ax, ay, bx, by]: Lock) => { const t = (part ? 0 : 1.6) / (Math.hypot(bx - ax, by - ay) + 1); return [ax + (bx - ax) * t, ay + (by - ay) * t]; };
  const side = (l: Lock, back = false) => curl ? 'C' + run(...back ? [l[4], l[5], l[2], l[3]] : l.slice(2, 6)) : 'Q' + run(...bend(l)), [first, end] = [locks[0], locks[last]];
  const ground = `M${run(...root(first))}${side(first)} ${locks.map(l => run(l[6], l[7])).join('L')}${side(end, true)} ${sweep(locks.map(root).reverse()).slice(1)}Z`;
  // The light crosses the locks at one height: a line through the middle lock, from its root to its end.
  const m = between(.5), dark = mix(colour, '#0a0506', .72), glossy = mix(colour, '#fff2dc', wet), lying = (list: Stop[]) => k.across(list, m[0], m[1], m[6], m[7]);
  const band = lying([[0, mix(colour, '#0a0506', .35)], [shine, glossy], [clamp(shine + .2), colour], [1, mix(colour, '#0a0506', .4)]]);
  return (bare ? '' : fill(ground, mix(colour, '#0a0506', .58))) + `<path d="${many(some * .34, wild * .5, part ? 1 : 4, 0)}" stroke="${band}" stroke-width="${k.quick ? 2.8 : 2.6}" stroke-linecap="butt" opacity=".5"/>` + ink(many(some * .5, wild * 1.2, part ? 0 : 2.4), dark, k.quick ? 1.2 : .6, .55)
    + ink(many(some * .9, wild * 1.4, part ? 0 : .8), band, k.quick ? 1.1 : .6, .85) + (k.quick || some < 12 ? '' : ink(many(some * .06, wild * 2.4), mix(colour, '#fff2dc', .25), .3, .6));
}
/** A plait along a line of points: tufts that cross from one side to the other, each drawn hair by hair. */
function plait(k: Paints, points: number[][], size: number, colour: string) {
  let [body, light, dark] = ['', '', ''];
  points.forEach(([x, y], i) => {
    const [px, py] = points[Math.max(0, i - 1)], [qx, qy] = points[Math.min(points.length - 1, i + 1)], long = Math.hypot(qx - px, qy - py) / (i && i < points.length - 1 ? 2 : 1), way = Math.atan2(qy - py, qx - px);
    for (const s of [1, -1]) {
      const at = (u: number, v: number) => [x + Math.cos(way) * u * long - Math.sin(way) * v * s * size, y + Math.sin(way) * u * long + Math.cos(way) * v * s * size], off = s < 0 ? .5 : 0;
      const lines = [0, .3, .62, 1].map(t => [at(off - .7, .05 + .15 * t), at(off + .15 * t, 1.75 - 1.6 * t), at(off + 1.1, -.2)].flat());
      const [a, , , d] = lines;
      body += `M${run(...a.slice(0, 2))}Q${run(...a.slice(2))}Q${run(...d.slice(2, 4), d[0], d[1])}Z`;
      lines.slice(k.quick ? 2 : 0, 3).forEach(([ax, ay, bx, by, cx, cy], j) => { const d = `M${run(ax, ay)}q${run(bx - ax, by - ay, cx - ax, cy - ay)}`; if (j === 1) light += d; else dark += d; });
    }
  });
  return ink(sweep(points), mix(colour, '#0a0506', .6), size * 1.3) + `<path d="${body}" fill="${colour}" stroke="${mix(colour, '#0a0506', .7)}" stroke-width=".6"/>` + ink(dark, mix(colour, '#0a0506', .4), .45, .7) + ink(light, mix(colour, '#fff2dc', .4), size * .09, .55);
}
/** The locks of one side and, in the mirror, of the other. */
const both = (locks: Lock[]) => [...locks, ...locks.map(lock => lock.map((v, i) => i % 2 ? v : -v)).reverse()];
/** Short hairs over a part of the face: a beard from stubble up. `where` says how dense it is, `way` which way it grows. */
function bristle(k: Paints, { spot, h: end, width }: Head, colour: string, count: number, long: number, where: (x: number, y: number) => number, way: (x: number, y: number) => number, [x, y, w, h]: Box, seed = 5) {
  const roll = dice(seed);
  let [dark, light] = ['', ''];
  for (let i = 0; i < count * (k.quick ? .4 : 1); i++) {
    const px = x + roll() * w, py = y + roll() * h;
    // None where the head turns away: seen from the side a hair is a splinter.
    if (roll() > where(px, py) || py > end - 5 || Math.abs(px) > width(py) * .9) continue;
    const [ax, ay] = spot(px, py), a = way(px, py) + (roll() - .5) * .7, reach = long * (.6 + roll() * .8), d = `M${run(ax, ay)}l${run(Math.cos(a) * reach, Math.sin(a) * reach)}`;
    if (i % 4) dark += d; else light += d;
  }
  return hairs(dark, { colour: mix(colour, '#0a0506', .4), width: k.quick ? .5 : .26, opacity: .5 }) + hairs(light, { colour: mix(colour, '#fff2dc', .2), width: .26, opacity: .5 });
}
/** Hair cropped so short that the head shows through it. */
const buzz = (k: Paints, at: Head, colour: string, high: number, count = 240) => bristle(k, at, colour, count, 1.3, (x, y) => ease(0, .16, Math.hypot(x / 38, Math.min(0, y - 6) / (high + 6)) - 1), x => -Math.PI / 2 + x * .03, [-38, -56, 76, 60], 11);
/** Where a beard grows, and how it is combed: down the cheeks and in towards the chin. */
const beard = (mouthHalf: number, high = 16) => (x: number, y: number) => {
  const a = Math.abs(x), cheek = ease(high - 3 - a * .34 + 14, high + 6 - a * .34 + 14, y + (a > 26 ? (a - 26) * 1.4 : 0)), lips = (a / (mouthHalf + .6)) ** 2 + ((y - 34) / 5.4) ** 2;
  return (a < 9 && y < 23.4 ? 0 : cheek) * (lips < 1 ? 0 : 1);
};
const combed = (x: number, y: number) => y < 30 && Math.abs(x) < 13 ? Math.PI / 2 - Math.sign(x) * .7 : Math.PI / 2 + x * .012;

interface Champion {
  face: Face;
  /** In place of the face, for a head nobody has seen bare. */
  mask?: (k: Paints, rims: Rims) => string;
  /** Leaning of the head, in degrees. */
  tilt?: number;
  /** Half the width of the neck, and how far down the skin shows: 0 under a high collar. */
  neck?: [half: number, low: number];
  /** How much broader and higher the shoulders are than the clothes were cut for. */
  build?: number;
  /** Behind everything but the wall. */
  back?: (k: Paints, rims: Rims) => string;
  /** Behind the face, in the head's own space. */
  behind?: (k: Paints) => string;
  /** The clothes, which are a little out of focus, and the trimmings on them, which are not. */
  body: (k: Paints, rims: Rims) => [cloth: string, trim: string];
  /** On the skin, under the features: stubble, paint, the shade of the hair. */
  marks?: (k: Paints, at: Head) => string;
  /** In front of the face, in the head's own space. */
  hair: (k: Paints, rims: Rims, at: Head) => string;
  /** In front of everything: hands and what they hold. */
  front?: (k: Paints, rims: Rims) => string;
}

const figure = (k: Paints, who: Champion, rims: Rims) => {
  const { face, tilt = 0, neck: [half, low] = [face.shadow ? 24 : 28, 216], build = 1 } = who, inHead = (body: string) => place(120, 111, body, 1.2, tilt), at = model(face);
  const worn = (body: string) => build === 1 ? body : `<g transform="translate(120 290) scale(${build}) translate(-120 -290)">${body}</g>`;
  // The jaw keeps the lamp off the neck and the collar: its own outline, lower and lower, and away from the light.
  const under = k.clip(`M${120 - half} 130V178L64 206V290H176V206L${120 + half} 178V130Z`);
  const shade = who.mask ? '' : `<g clip-path="${under}">` + [3, 8, 14].map(down => place(120 + down * .4, 111 + down, `<use href="${k.shape(bust(face, at, rims, tilt).outline)}" fill="${mix(face.skin.ramp[0], '#050308', .4)}" opacity=".36"/>`, 1.2, tilt)).join('') + '</g>';
  const [cloth, trim] = who.body(k, rims);
  return (who.back?.(k, rims) ?? '') + (who.behind ? inHead(who.behind(k)) : '') + k.soft(throat(k, face, half, low) + worn(cloth) + shade, 1.2, [-12, 134, 264, 154]) + worn(trim)
    + inHead((who.mask?.(k, rims) ?? head(k, face, at, rims, tilt, who.marks?.(k, at))) + who.hair(k, rims, at)) + (who.front?.(k, rims) ?? '');
};

const brass = (k: Paints) => k.line([[0, '#5c3f16'], [.25, '#d8b468'], [.42, '#fbeec4'], [.6, '#c08f3e'], [1, '#4a3010']], 0, 0, 1, 1);
/** A small thing of metal, with its shade under it. */
const button = (k: Paints, x: number, y: number, r: number, metal = brass(k)) => dot(x + .8, y + 1.2, r + .4, '#050308', .5) + dot(x, y, r, metal) + dot(x - r * .3, y - r * .4, r * .28, '#fff6dc', .8);

/** A silk handkerchief, folded to three points in the breast pocket. */
const kerchief = (k: Paints, x: number, y: number, colour: string, rims: Rims) => { const d = `M${x} ${y + 16}L${x + 3} ${y + 3} ${x + 9} ${y + 8} ${x + 13} ${y} ${x + 17} ${y + 6} ${x + 23} ${y + 3} ${x + 25} ${y + 19} ${x + 3} ${y + 23}Z`; return cast(k, d) + garment(k, d, colour, rims, [[x + 4, y + 4, x + 8, y + 22, 2.4, 1], [x + 14, y + 1, x + 13, y + 21, 2.4, 1], [x + 22, y + 4, x + 19, y + 20, 2, -1]], .4, false); };

const club: Champion[] = [
  { // Aino Virtanen: ice-blonde, plaited like a crown, and never in a hurry.
    tilt: -3,
    face: { skin: porcelain, shape: [34.5, 28, 11.5, 50], iris: '#6a96ac', lids: [.44, .44], shadow: '#a0705a', brow: ['#a07848', 2.6, 1, 2.4], age: .05, bone: .1, lean: .2, nose: 5.9, mouth: [13.6, 1.05, 3.4, 3.7], lip: '#b8504f', turn: 8, nod: 1, brim: [36, 35, -2] },
    neck: [24, 0], build: 1.08,
    back: k => cue(k, [214, 300], [186, 20], '#cda468', '#173c40'),
    behind: k => fill('M-37 6C-45 -40 -26 -62 0 -62S45 -40 37 6C32 14 -32 14 -37 6Z', '#5e4524') + plait(k, [[-31, 14], [-32, 24], [-32.4, 34], [-32, 44]], 6.7, '#ab8a54'),
    body: (k, rims) => {
      const collar = 'M95 170C106 184 134 184 145 170L151 204 120 214 89 204Z', vest = 'M44 284C46 250 56 226 78 204L120 262 162 204C184 226 194 250 196 284Z';
      return [garment(k, chest(96, 4), '#cfc3ae', rims, creases(96), .3) + garment(k, collar, '#d8ccb8', rims, [100, 107, 114, 126, 133, 140].map((x, i): Fold => [x, 176, 120 + (x - 120) * 1.2, 210, 1.6, i % 2 ? 1 : -1]), .3, false) + cast(k, vest)
        + garment(k, vest, '#1d565a', rims, [[78, 214, 100, 284, 5, 1], [162, 214, 140, 284, 5, 1], [66, 236, 74, 284, 4, -1], [174, 236, 166, 284, 4, -1]], .35), ink('M81 208 120 262 159 208', '#7fb8b2', .8, .28) + button(k, 120, 275, 2.8)
        + dot(121, 211, 7.6, '#050308', .45) + dot(120, 209, 7, brass(k)) + dot(120, 209, 4.6, k.glow([[0, '#8fd8e0'], [.6, '#24707e'], [1, '#0a2a32']], .36, .3, .8))];
    },
    hair: k => mane(k, [[1, -37, -18, -35, -33, -25, -38, 0], [2, -57, -30, -57, -44, -34, -40, 3]], '#b8935a', { count: 27, shine: .5, wild: .8, part: true }) + mane(k, [[-2, -37, 13, -36, 31, -26, 35, 0], [-1, -57, 28, -57, 41, -34, 36.6, 3]], '#b8935a', { count: 27, seed: 9, shine: .45, wild: .8, part: true })
      + plait(k, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.05 + i * .106); return [Math.cos(a) * (i < 8 ? 37 : 35), -19 + Math.sin(a) * 41]; }), 6.6, '#c4a068'),
    front: (k, rims) => plait(k, [[82, 176], [77, 187], [73, 199], [70, 211], [68, 223], [67, 235], [67, 247]], 8, '#c4a068') + ink('M62 256H73', '#1d565a', 6) + mane(k, [[63, 259, 60, 268, 62, 276, 66, 284], [72, 259, 75, 268, 73, 276, 69, 284]], '#c4a068', { count: 14 })
      + fist(k, 202, 214, porcelain, '#cfc3ae', rims, -5, 1, '#e6dccb') + fill('M178 20 188 15 198 19 188 25Z', '#8ab4dc') + fill('M178 20 188 25V37L179 31Z', '#4a80bc') + fill('M198 19 188 25V37L197 31Z', '#28507e'),
  },
  { // Elsa Lindqvist: copper bob, one eyebrow, and a dinner jacket that has won before.
    tilt: 4,
    face: { skin: fair, shape: [33.5, 26.5, 10, 52], iris: '#64783f', lids: [.46, .38], shadow: '#8a5240', brow: ['#6e3318', 3, 1, 2.2, 2.6], age: .05, bone: .05, lean: .4, nose: 5.9, mouth: [13.6, 1.15, 2.4, 4.4], lip: '#a82c34', turn: -9, nod: 2, freckles: true, brim: [35, 35, -4] },
    neck: [23, 266], build: 1.14,
    back: k => cue(k, [-24, 246], [268, 96], '#b87a44', '#4a121c', '#4f7fb8', 5),
    behind: k => fill('M-42 30C-48 -36 -28 -65 0 -65S50 -36 43 30C42 44 30 44 22 36H-22C-30 44 -42 44 -44 30Z', k.line([[0, '#6e2a12'], [.4, '#3a140a'], [1, '#160706']])),
    body: (k, rims) => {
      const left = 'M99 184C88 192 78 198 70 204L82 218 74 224 116 288H120C113 248 105 210 99 184Z', right = 'M141 184C152 192 162 198 170 204L158 218 166 224 124 288H120C127 248 135 210 141 184Z';
      const satin = .9;
      return [garment(k, open(100, 2, 270), '#25222e', rims, creases(100)) + cast(k, left) + cast(k, right)
        + garment(k, left, '#a87a34', ['#ffe2a0'], [[86, 200, 108, 250, 4, 2.4], [80, 210, 104, 214, 1.6, -3]], satin) + garment(k, right, '#a87a34', rims, [[154, 200, 132, 250, 4, 2.4], [160, 210, 136, 214, 1.6, -3]], satin) + kerchief(k, 173, 224, '#a02432', rims),
        ink('M103 192C108 206 114 212 120 212S132 206 137 192', '#d8b468', .9, .9) + button(k, 120, 215, 3.4, k.glow([[0, '#ff8a80'], [.5, '#a01c28'], [1, '#3a060c']], .4, .35, .7))];
    },
    hair: k => mane(k, [[-8, -38, -23, -36, -36, -18, -30, 30], [-8, -52, -36, -58, -47, -18, -36, 40], [-7, -64, -46, -70, -55, -14, -43, 34]], '#a84a1e', { count: 54, shine: .38, part: true })
      + mane(k, [[-11, -38, 4, -32, 32, -28, 31, 28], [-11, -52, 24, -62, 48, -24, 38, 38], [-10, -63.8, 38, -80, 60, -18, 44, 32]], '#a84a1e', { count: 70, seed: 9, shine: .36, part: true })
      + [-1, 1].map(s => ink(`M${s * 36.6} 36V44`, '#d8b468', .8) + fill(`M${s * 36.6} 43 ${s * 36.6 + 2.6} 50 ${s * 36.6} 58 ${s * 36.6 - 2.6} 50Z`, brass(k))).join(''),
  },
  { // Magnus Holm: built like a harbour crane, gentle until the break.
    face: { skin: fair, shape: [38, 34, 16, 56], iris: '#4f6c86', lids: [.42, .46], brow: ['#7a4a22', 5, 2.4, 1.4], nose: 8.6, mouth: [12.6, .7, .2, .6], bone: 1, lean: .1, age: .5, turn: 7, nod: 3, brim: [38, 40, 2], stubble: ['#5a3014', 1] },
    neck: [31, 0], build: 1.06,
    body: (k, rims) => {
      const vest = 'M58 284C56 246 62 216 82 198L120 252 158 198C178 216 184 246 182 284Z', roll = 'M91 172C104 184 136 184 149 172L156 204C138 220 102 220 84 204Z';
      return [garment(k, chest(128, -4), '#27405e', rims, creases(128)) + cast(k, vest)
        + garment(k, vest, '#5e3a20', rims, [[74, 214, 82, 280, 4, 1.8], [166, 214, 158, 280, 4, 1.8], [100, 236, 84, 284, 4, -1.6], [140, 236, 156, 284, 4, -1.6]], .45)
        + cast(k, roll) + garment(k, roll, '#2c4868', rims, [96, 102, 108, 114, 120, 126, 132, 138, 144].map((x, i): Fold => [x, 174, 120 + (x - 120) * 1.25, 216, 1.5, i % 2 ? -1 : 1.6])),
        ink('M84 201 120 254 156 201M120 256V284', '#1a0c06', 1.4, .8) + ink('M86.4 207 118 254M153.6 207 122 254', '#c08a54', .6, .7)
        + button(k, 120, 266, 3) + ink('M68 242H92M148 242H172', '#1a0c06', 1.6, .7)];
    },
    hair: k => {
      const colour = '#96592a', cheeks = both([[-36, 2, -42, 26, -39, 48, -24, 66], [-27, 19, -30, 38, -24, 58, -13, 75], [-15, 33, -18, 46, -14, 64, -7, 78], [-9, 39, -9, 50, -6, 66, -2, 80]]);
      return mane(k, cheeks, colour, { count: 58, seed: 4, wild: 3, shine: .3, wet: .3 })
        + mane(k, [[3, 23, -7, 22, -14, 26, -20, 37], [3, 26, -6, 27, -14, 31, -18, 42], [2, 29.6, -4, 29.4, -10, 31, -15, 41]], colour, { part: true, count: 26, wild: 1.4, shine: .35, wet: .3 }) + mane(k, [[-1, 23, 9, 22, 16, 26, 22, 37], [-1, 26, 8, 27, 16, 31, 20, 42], [0, 29.6, 6, 29.4, 12, 31, 17, 41]], colour, { part: true, count: 26, seed: 8, wild: 1.4, shine: .35, wet: .2 })
        + mane(k, [[-37, 6, -42, -14, -42, -34, -34, -50], [-31, -26, -36, -42, -30, -56, -16, -64], [-14, -38, -15, -52, -8, -64, 2, -67], [8, -39, 9, -52, 13, -62, 18, -64], [27, -30, 34, -42, 34, -52, 28, -58], [37, 6, 42, -14, 43, -32, 35, -49]], colour, { count: 66, shine: .34, wet: .35, wild: 1.2 });
    },
    front: (k, rims) => cue(k, [28, 300], [44, 8], '#b8844a', '#1a2434', '#4f7fb8', 5.4) + fist(k, 38, 208, fair, '#27405e', rims, 3, -1, '#2c4868'),
  },
  { // Lena Brandt: raven hair with one silver streak, collar up, counting angles.
    tilt: -2,
    face: { skin: porcelain, shape: [33.5, 26, 9, 53], iris: '#3f7a60', lids: [.54, .52], shadow: '#6a4648', brow: ['#17121a', 2.9, 2.4, 2.6], age: .1, bone: .15, lean: .7, nose: 6, mouth: [12, 1.05, .1, .5], lip: '#6e1f33', turn: 10, brim: [36, 34, 2] },
    neck: [24, 0], build: 1.08,
    behind: () => fill('M-38 16C-45 -40 -26 -65 0 -65S45 -42 39 12C36 26 -34 26 -38 16Z', '#0b080d'),
    body: (k, rims) => {
      const roll = 'M95 172C108 184 132 184 145 172L153 208 128 288H112L87 208Z', left = 'M97 156C84 160 66 170 56 187L74 242 104 288H114C98 248 92 204 97 156Z', right = 'M143 156C156 160 174 170 184 187L166 242 136 288H126C142 248 148 204 143 156Z';
      return [garment(k, chest(100, 6), '#5e1a28', rims, [...creases(100), [60, 218, 86, 286, 3, 1], [180, 218, 154, 286, 3, 1]], .6) + garment(k, roll, '#201e28', rims, [[97, 186, 142, 190, 3, 1], [96, 196, 146, 199, 3, -1], [100, 212, 116, 276, 4, 1]], .25)
        + cast(k, left) + cast(k, right) + garment(k, left, '#74222f', ['#ffb0a0'], [[64, 186, 92, 262, 6, 1.4], [84, 166, 92, 220, 5, -1]], .8) + garment(k, right, '#6a1e2c', rims, [[176, 188, 148, 262, 6, 1.4], [156, 168, 148, 220, 5, -1]], .8),
        ink('M58 188 76 241 106 286M182 188 164 241 134 286', '#1c060a', 1, .6) + ink('M60 187 78 240 108 285M180 187 162 240 132 285', '#d88a8a', .5, .24) + [0, 1, 2].map(i => button(k, 84 + i * 8, 232 + i * 17, 1.8, '#b8b4bc')).join('')];
    },
    hair: k => mane(k, [[-26, -30, -34, -22, -36, -10, -38, 2], [-34, -40, -44, -24, -43, -8, -41, 5]], '#1c1722', { count: 24, wet: .3 }) + mane(k, [[31, -30, 38, -22, 39, -8, 36, 12], [34, -44, 46, -24, 44, -6, 39, 12]], '#1c1722', { count: 24, seed: 6, wet: .3 })
      + mane(k, [[-32, -24, -21, -38, 12, -33, 35, -4], [-33, -34, -30, -58, 18, -54, 39, -10], [-33, -40, -32, -72, 22, -70, 43, -14], [-28, -50, -20, -76, 32, -74, 45, -22]], '#1c1722', { count: 76, shine: .42, wet: .42 })
      + mane(k, [[-22, -45, -8, -52, 22, -46, 39, -10], [-20, -49, -4, -57, 26, -49, 41, -12]], '#aeb2bc', { count: 22, seed: 12, shine: .4, wet: .7, wild: 1 }),
    front: (k, rims) => cue(k, [196, 300], [178, 26], '#7c4434', '#141018') + fist(k, 189, 212, glove('#2a2732'), '#5e1a28', rims, -4, 1, '#3a0e18', true),
  },
  { // Sir Edmund Clarke: velvet, a monocle, and forty years without raising his voice.
    tilt: 2,
    face: { skin: fair, shape: [36, 28, 12, 54], iris: '#5c7690', lids: [.52, .4], brow: ['#cfcbc4', 5, 2, 2.6, 2], bone: .7, lean: .7, nose: 8.2, mouth: [12, .5, -.2, 1], age: 1, turn: -8, nod: 2, brim: [37, 44, -2] },
    neck: [27, 216], build: 1.1,
    back: k => cue(k, [226, 300], [206, 24], '#985c34', '#1d1014', '#4f7fb8', 4.8),
    behind: () => fill('M-37 10C-44 -34 -34 -64 0 -64S46 -34 38 10Z', '#47433f'),
    body: (k, rims) => {
      const satin = .7, left = 'M97 178C82 188 66 196 58 210 66 238 88 264 116 288 112 248 98 212 97 178Z', right = 'M143 178C158 188 174 196 182 210 174 238 152 264 124 288 128 248 142 212 143 178Z';
      const bow = 'M120 208C108 196 92 196 90 204 88 214 92 222 98 222 106 221 114 216 120 212 126 216 134 221 142 222 148 222 152 214 150 204 148 196 132 196 120 208Z';
      return [garment(k, chest(108), '#681830', rims, creases(108), .5) + garment(k, 'M96 174 120 208 144 174 156 204 120 288 84 204Z', '#d9d0c0', rims, [[108, 214, 112, 280, 2, 2], [132, 214, 128, 280, 2, 2], [98, 190, 116, 208, 3, 3]], .3)
        + cast(k, left) + cast(k, right) + garment(k, left, '#24202c', ['#c8c0d8'], [[74, 208, 104, 270, 5, 2]], satin) + garment(k, right, '#24202c', rims, [[166, 208, 136, 270, 5, 2]], satin)
        + cast(k, bow) + garment(k, bow, '#a8803a', rims, [[94, 208, 116, 209, 1.8, 3], [146, 208, 124, 209, 1.8, 3], [96, 216, 114, 212, 1.6, -2], [144, 216, 126, 212, 1.6, -2]], .9) + kerchief(k, 177, 217, '#d8cfc0', rims),
        `<rect x="115" y="203" width="10" height="13" rx="3.6" fill="${brass(k)}"/>`
        + button(k, 120, 246, 2.2, '#24202c') + button(k, 120, 264, 2.2, '#24202c')];
    },
    hair: (k, _, at) => {
      const colour = '#c6c2be', tache = { curl: true, part: true, count: 22, wild: 1.3, shine: .3, wet: .8 }, [mx, my] = at.spot(1, 24.5), [ex, ey] = at.spot(16, 1);
      return mane(k, [[-37, 9, -42, -2, -43, -20, -40, -36], [-34, -5, -42, -18, -45, -38, -33, -53], [-31, -24, -38, -44, -30, -60, -12, -66], [-14, -41, -18, -56, -8, -68, 6, -70], [8, -42, 8, -58, 16, -68, 26, -64], [28, -30, 34, -46, 38, -56, 36, -56], [33, -8, 41, -20, 47, -36, 42, -48], [36, 9, 42, -4, 46, -20, 43, -34]], colour, { count: 80, shine: .4, wet: .75, wild: 1.3 })
        + mane(k, [[mx + 2, my, mx - 8, my - 2.6, mx - 14, my + 4, mx - 23, my + 1], [mx + 2, my + 3, mx - 8, my + 4.6, mx - 15, my + 11, mx - 22, my + 4]], colour, tache) + mane(k, [[mx - 2, my, mx + 8, my - 2.6, mx + 15, my + 4, mx + 25, my + 1], [mx - 2, my + 3, mx + 8, my + 4.6, mx + 16, my + 12, mx + 24, my + 4]], colour, { ...tache, seed: 8 })
        + `<circle cx="${n(ex)}" cy="${n(ey)}" r="12" fill="${k.line([[0, '#e8f4ff', .3], [.4, '#e8f4ff', .04], [1, '#e8f4ff', .12]], 0, 0, 1, 1)}" stroke="${brass(k)}" stroke-width="1.8"/>` + ink(`M${run(ex + 11.6, ey + 3)}C${run(ex + 20, ey + 24)} ${run(ex + 24, ey + 44)} ${run(ex + 20, ey + 70)}`, '#b8924a', .9);
    },
  },
];

/** The club at dusk: walnut walls, a tall window on the city, and the lamp over the table. */
const clubRoom = (k: Paints, sky: [string, string], city: string, lights: string, extra = '') => {
  const pane = 'M28 240V84C28 32 70 0 120 0S212 32 212 84V240Z';
  return k.soft(fill('M-10 -10H250V290H-10Z', k.line([[0, '#2e1c13'], [.5, '#1d110c'], [1, '#0e0807']], 0, 0, 0, 1))
    + fill('M22 240V84C22 26 66 -6 120 -6S218 26 218 84V240Z', '#4a2f1a') + fill(pane, k.line([[0, sky[0]], [.8, sky[1]]], 0, 0, 0, 1))
    + `<g clip-path="${k.clip(pane)}">` + fill(city, mix(sky[0], '#0a0a14', .45)) + ink(lights, '#ffd98a', 3.4, .9) + extra + '</g>'
    + ink('M120 0V240M28 92H212M76 12V240M164 12V240M28 160H212', '#3a2415', 3.4) + ink('M118.6 0V240M28 90.8H212M74.6 14V240M162.6 14V240', '#94663a', 1, .6), 2.6, [-10, -10, 260, 300], true)
    + fill('M0 0H240V280H0Z', k.glow([[0, '#ffc870', .5], [.5, '#f0963c', .15], [1, '#f0963c', 0]], .14, .1, .75)) + fill('M0 0H240V280H0Z', k.glow([[0, '#0a0508', 0], [.55, '#0a0508', .08], [1, '#0a0508', .8]], .5, .4, .78));
};

const clubRooms: ((k: Paints) => string)[] = [
  k => clubRoom(k, ['#1c3a5a', '#8fb4c0'], 'M20 240V150H40V132H48V120C48 108 66 108 66 120V132H74V150H90V240ZM56 112V96H58V112ZM150 240V170H166V140H172V128H176V140H182V120C182 100 206 100 206 120V240Z', 'M34 164V170M46 160V168M58 160V168M172 156V164M194 140V148M200 162V170'),
  k => clubRoom(k, ['#3a2a55', '#e08a5a'], 'M20 240V170H44V150H52V90H72V150H84V176H96V240ZM54 90 62 62 70 90ZM150 240V176H160L166 160 172 176H180V130L188 104 196 130V176H220V240Z', 'M60 104V112M62 128V136M188 142V150M206 186V192M34 180V186'),
  k => clubRoom(k, ['#1d3558', '#d89a6a'], 'M14 240V150L30 130 46 150V240ZM46 240V136L60 114 76 136V240ZM76 240V160L88 146 100 160V240ZM150 240V144L164 122 178 144V240ZM178 240V130L194 106 210 130V240Z', 'M28 156V164M56 142V150M66 142V150M164 150V158M188 138V146M200 138V146M194 162V170'),
  k => clubRoom(k, ['#232a48', '#b06a6a'], 'M20 240V170H34V150H92V170H100V240ZM40 240V176H48V240ZM60 240V176H68V240ZM182 240V110A10 10 0 1 1 188 110V240ZM184 92V40H186V92ZM150 240V180H176V240ZM194 240V166H220V240Z', 'M185 100V101M160 190V196M206 180V186M42 160H84'),
  k => clubRoom(k, ['#2a2f52', '#c98a5a'], 'M176 240V96H174V90H178L188 58 198 90H202V96H200V240ZM20 240V170H34V156H42V170H60V150H66V170H96V240ZM150 240V180H176V240ZM200 240V176H222V240Z', 'M34 184V190M52 184V190M78 184V190M160 194V200M210 190V196', dot(188, 106, 8, '#ffe2a0') + ink('M188 106V101M188 106H192', '#3a2a20', 1.6)),
];

// ----------------------------------------------------------------------------------------------- the pro tour

/** A tour shirt: the player's colour, a shoulder panel, piping, an open collar. */
const kit = (k: Paints, rims: Rims, half: number, colour: string, panel: string, trim: string): [string, string] => {
  const d = open(half, 0, 232, 26), left = 'M93 172C87 180 83 188 81 196L106 219 121 236 119 218C107 206 99 192 93 172Z', right = 'M147 172C153 180 157 188 159 196L134 219 119 236 121 218C133 206 141 192 147 172Z';
  return [garment(k, d, colour, rims, [...creases(half), [106, 238, 112, 286, 4, 1], [140, 236, 132, 286, 4, -1]]) + `<g clip-path="${k.within(k.shape(d))}">` + fill(`M${116 - half} 290V200L84 190 58 290Z`, k.line([[0, lit(panel, .7)], [.6, panel], [1, lit(panel, .7)]])) + fill(`M${124 + half} 290V200L156 190 182 290Z`, k.line([[0, lit(panel, .5)], [1, lit(panel, .2)]])) + '</g>'
    + edge(k, d, rims) + cast(k, left) + cast(k, right) + garment(k, left, panel, rims, [[92, 190, 114, 224, 3, 1]], .3, false) + garment(k, right, panel, rims, [[148, 190, 126, 224, 3, 1]], .3, false),
    piped('M80 206 58 288M160 206 182 288', trim) + piped('M82 197 106 220 120 235 134 220 158 197', trim, .8) + ink('M120 236V286', '#05070c', 1, .55)];
};

const tour: Champion[] = [
  { // Tom Hargreaves: a buzz cut, a nose that has met a door, and a towel for afterwards.
    tilt: -2,
    face: { skin: fair, shape: [39, 36, 18, 56], iris: '#5d7880', lids: [.48, .42], brow: ['#5c3a22', 5, 3.4, 1.2], nose: 9.4, bent: 2.2, mouth: [13, .75, -.2, 2.2], bone: 1, lean: .2, age: .5, turn: 8, nod: 4, stubble: ['#4e3022', .42], cropped: ['#3a2416', .8, 37] },
    neck: [32, 236], build: 1.06,
    body: (k, rims) => {
      const [cloth, trim] = kit(k, rims, 128, '#1b6b48', '#1b2430', '#a9b3c0'), left = 'M100 174C80 184 66 194 60 208L50 288H88C88 254 96 220 112 204Z', right = 'M140 174C160 184 174 194 180 208L190 288H152C152 254 144 220 128 204Z';
      const terry = (d: string, s: number) => cast(k, d) + garment(k, d, '#cfd4da', rims, [[120 - s * 40, 204, 120 - s * 46, 284, 4, 1], [120 - s * 26, 206, 120 - s * 36, 284, 4, -1], [120 - s * 54, 216, 120 - s * 60, 280, 3, 1]], .2);
      return [cloth + trim + terry(left, 1) + terry(right, -1) + ink('M52 270H88M188 270H152', '#2a8a5e', 5), ''];
    },
    marks: (_, at) => ink(`M${run(...at.spot(20, -16))}L${run(...at.spot(24, -5))}`, '#f4d6c2', 1.3, .75),
    hair: (k, _, at) => buzz(k, at, '#6a4528', 37, 120),
    front: (k, rims) => cue(k, [130, 306], [226, 30], '#c8965a', '#14161c') + fist(k, 168, 226, fair, '#1b6b48', rims, 19, 1, '#a9b3c0'),
  },
  { // Rico Dela Cruz: the quickest hands on tour, and he knows you are watching them.
    tilt: 4,
    face: { skin: tan, shape: [36, 31, 13, 54], iris: '#4a2e1a', lids: [.4, .46], brow: ['#17110f', 4.6, 1.6, 2.6, 1.6], nose: 8.2, mouth: [14.4, .8, 3, 3.6, 5.2], lip: '#9c5a46', bone: .6, lean: .3, age: .3, turn: -7, nod: 2, brim: [38, 40], stubble: ['#1c1210', .5], cropped: ['#17100f', .8, 34] },
    neck: [28, 240], build: 1.08,
    body: (k, rims) => { const [cloth, trim] = kit(k, rims, 100, '#1d5fa8', '#d8a832', '#e6e2da'); return [cloth, trim + ink('M102 196C108 214 114 224 121 226S133 212 139 196', '#d8b468', 1.2) + fill('M121 224 125 231 121 238 117 231Z', brass(k))]; },
    hair: (k, _, at) => buzz(k, at, '#17100f', 33, 70)
      + mane(k, [[-31, -29, -40, -44, -36, -66, -14, -72], [-20, -36, -30, -56, -12, -80, 14, -78], [-4, -40, -14, -62, 10, -84, 34, -72], [14, -39, 8, -60, 28, -76, 45, -60], [30, -31, 30, -46, 40, -54, 46, -46]], '#241a1c', { count: 72, shine: .46, wet: .5 }) + button(k, ...at.solid(-1.75, 2).slice(0, 2).map((v, i) => v + [-1.8, 12.4][i]) as [number, number], 1.4, '#dfe9f2'),
    front: (k, rims) => fist(k, 50, 224, tan, '#1d5fa8', rims, 4, -1, '#d8a832', false, true) + solids(k, 44, 148, 25, '#e0a21e') + oval(40, 145, 10, 9, '#f2ead8', -14) + ink('M37.8 142.6 40.8 140.4V149.4', '#1b1620', 2.2) + oval(33, 134, 5, 3, '#fff', -34)
      + ink('M12 140C16 120 30 110 46 112M78 154C74 174 60 182 44 182', '#f2ead8', 1.6, .5) + ink('M7 152C7 124 24 105 48 105M83 142C85 168 68 190 42 190', '#e8b83a', 1, .5),
  },
  { // Khalid Al-Mansoori: reads the table once, and then reads you.
    face: { skin: olive, shape: [36, 31, 12, 54], iris: '#5a3a20', lids: [.42, .42], brow: ['#17100e', 5, 2.8, 2.6, 1], nose: 8.6, mouth: [12, .85, .4, .4], bone: .8, lean: .5, age: .4, turn: -5, nod: 5, brim: [38, 40], stubble: ['#140c0a', .85], cropped: ['#17100f', .8, 34] },
    neck: [29, 236], build: 1.06,
    body: (k, rims) => kit(k, rims, 112, '#7a2440', '#cdbd98', '#c8a878'),
    hair: (k, _, at) => bristle(k, at, '#1a110e', 90, 1.6, beard(13, 17), combed, [-36, 8, 72, 50]) + buzz(k, at, '#1a110e', 33, 70)
      + mane(k, [[-29, -31, -34, -42, -28, -54, -12, -61], [-18, -37, -22, -50, -8, -62, 8, -64], [2, -37, 2, -50, 14, -62, 26, -60], [20, -36, 22, -47, 32, -54, 36, -48], [30, -31, 34, -38, 38, -42, 37, -36]], '#241814', { count: 60, shine: .5, wet: .36, wild: 1.2 }),
    front: (k, rims) => cue(k, [-20, 243], [262, 236], '#b8844a', '#1a1014', '#4f7fb8', 5) + fist(k, 50, 242, olive, '#7a2440', rims, 88, 1, '#c8a878') + fist(k, 190, 238, olive, '#7a2440', rims, -92, -1, '#c8a878'),
  },
  { // Li Wen: one ponytail, one glove, no wasted movement.
    tilt: 3,
    face: { skin: { ramp: ['#210e0a', '#52281a', '#8f5539', '#c18862', '#e0b48d', '#f0cda9', '#fce7cf'], lip: '#a84a44' }, shape: [35.5, 29, 11.5, 49], iris: '#3a2418', lids: [.56, .54], shadow: '#8a5444', brow: ['#1a1318', 3, 5, 1.2], nose: 6, mouth: [11.8, 1.05, -.6, -.4], lip: '#a83c3a', turn: -9, age: .05, bone: .05, lean: .1, brim: [36, 30] },
    neck: [24, 0], build: 1.08,
    behind: k => mane(k, [[-16, -50, -50, -72, -72, -30, -60, 40], [-14, -56, -62, -92, -96, -20, -78, 58], [-10, -58, -74, -100, -108, -10, -92, 70]], '#1c1519', { count: 60, shine: .3, wet: .4, wild: 4 }) + fill('M-34 14C-42 -40 -26 -63 0 -63S42 -40 34 14Z', '#120c10'),
    body: (k, rims) => {
      const roll = 'M94 168C106 182 134 182 146 168L152 202C138 216 102 216 88 202Z', d = chest(94, 4);
      return [garment(k, d, '#a82632', rims, [...creases(94), [112, 220, 104, 284, 4, 1], [130, 220, 136, 284, 4, -1]], .4) + `<g clip-path="${k.within(k.shape(d))}">` + fill('M20 290V214L88 196 66 290Z', k.line([[0, '#141118'], [.6, '#2c2632'], [1, '#17131b']])) + fill('M220 290V214L152 196 174 290Z', '#0f0c13') + '</g>' + edge(k, d, rims)
        + cast(k, roll) + garment(k, roll, '#b02a36', rims, [[98, 190, 140, 194, 3, 1], [96, 202, 146, 204, 3, -1]], .4, false), piped('M85 210 66 288M155 210 174 288', '#d8b050') + ink('M120 184V288', '#5a0e16', 2.6) + ink('M120 184V288', '#d8b050', .8, .9) + `<rect x="118" y="214" width="4" height="12" rx="1.6" fill="${brass(k)}"/>`];
    },
    hair: k => mane(k, [[-34, -10, -40, -26, -34, -52, -8, -62], [-31, -22, -30, -40, -20, -56, -2, -64], [0, -30, 0, -44, -2, -56, 0, -64], [30, -22, 32, -40, 18, -58, 4, -64], [34, -10, 42, -26, 36, -54, 8, -63]], '#1c1519', { count: 66, shine: .5, wet: .42, wild: 1 })
      + garment(k, 'M-36 -25C-24 -39 22 -39 36 -25L37 -15C24 -29 -24 -29 -37 -15Z', '#b02a36', ['#b02a36'], [[-30, -28, 0, -34, 2, 1]], .5, false) + ink('M-36 -24.4C-24 -38.4 22 -38.4 36 -24.4', '#d8b050', .9, .9)
      + mane(k, [[-33, -14, -37, 0, -36, 14, -38, 30], [-35, -14, -39, 0, -39, 14, -41, 28]], '#1c1519', { count: 10, wild: 2 }) + mane(k, [[33, -14, 37, 0, 35, 14, 37, 26], [35, -14, 39, 0, 38, 14, 40, 24]], '#1c1519', { count: 10, wild: 2 }),
    front: (k, rims) => cue(k, [184, 300], [190, -6], '#cda468', '#7a141e') + fist(k, 187, 204, glove('#2a2630'), '#a82632', rims, 1, 1, '#c8a040', true),
  },
  { // Jack Monroe: world champion. The belt goes where he goes.
    tilt: -4,
    face: { skin: tan, shape: [37, 32, 13, 56], iris: '#4c6a7a', lids: [.44, .44], brow: ['#3a2c26', 4.4, 2, 2.4, 2], nose: 8.6, mouth: [12.8, .8, .2, 2.6], bone: .8, lean: .5, age: .7, turn: 8, nod: 2, brim: [37, 42, 1], stubble: ['#2c1e18', .5] },
    neck: [29, 262], build: 1.06,
    behind: () => fill('M-38 -10C-46 -46 -26 -64 0 -64S48 -46 42 -10C43 20 48 42 53 58 44 54 34 44 24 38H-24C-34 44 -42 52 -52 58C-46 40 -38 20 -38 -10Z', '#1c130e'),
    body: (k, rims) => {
      const left = 'M99 172C81 182 67 190 59 204L69 230 61 236 114 290H120C112 254 104 212 99 172Z', right = 'M141 172C159 182 173 190 181 204L171 230 179 236 126 290H120C128 254 136 212 141 172Z';
      return [garment(k, open(112, 0, 280), '#26242e', rims, creases(112).slice(4), .3) + garment(k, 'M100 184 122 270 140 184 146 200 128 290H112L94 200Z', '#d8d4d0', rims, [[104, 206, 116, 276, 3, 1]], .3)
        + cast(k, left) + cast(k, right) + garment(k, left, '#4a3c90', ['#d8d0ff'], [[76, 204, 104, 266, 5, 1.4], [68, 228, 96, 226, 2, -1]], .8) + garment(k, right, '#4a3c90', rims, [[164, 204, 136, 266, 5, 1.4], [172, 228, 144, 226, 2, -1]], .8),
        ink('M61 205 71 231 64 236 114 287M179 205 169 231 176 236 126 287', '#a89ce0', .7, .26) + star(158, 212, 6, brass(k)) + star(165, 232, 4, '#d8dce4')];
    },
    hair: (k, _, at) => {
      const colour = '#4a3626', [lx, ly] = at.spot(-16, 2), [rx, ry] = at.spot(16, 2), lens = (x: number, y: number, s: number) => `M${run(x - s * 12.4, y - 7)}C${run(x - s * 6, y - 9.4, x + s * 9, y - 9, x + s * 11.4, y - 5)}S${run(x + s * 7, y + 11.4, x - s * 1, y + 11.4)}S${run(x - s * 13.4, y + 2, x - s * 12.4, y - 7)}Z`;
      const name = k.shape(lens(lx, ly, 1) + lens(rx, ry, -1));
      return mane(k, [[-6, -46, -26, -42, -38, -20, -36, 8], [-5, -54, -34, -56, -46, -20, -42, 30], [-4, -62, -44, -68, -58, -10, -54, 62]], colour, { part: true, count: 28, shine: .34, wet: .4, wild: 2.6 })
        + mane(k, [[-10, -46, 10, -46, 35, -24, 36, 8], [-9, -54, 26, -60, 48, -20, 42, 30], [-7, -62.4, 40, -80, 60, -10, 56, 62]], colour, { part: true, count: 28, seed: 8, shine: .32, wet: .4, wild: 2.6 }) + mane(k, [[-12, -56, -32, -50, -44, -16, -44, 34], [-12, -58, -34, -54, -47, -16, -47, 34]], '#a8a09a', { count: 12, wild: 1.4, bare: true })
        + `<use href="${name}" x="1.4" y="3" stroke="#1a0c08" stroke-width="2.4" opacity=".3"/><use href="${name}" fill="${k.line([[0, '#20140c', .9], [.5, '#8a5a24', .72], [1, '#e8b060', .5]], 0, 0, .1, 1)}" stroke="${brass(k)}" stroke-width="1.2"/>` + ink(`M${run(lx - 8, ly + 6)}L${run(lx + 2, ly - 6)}M${run(rx - 8, ry + 7)}L${run(rx + 4, ry - 7)}`, '#fff4e0', 2.2, .22)
        + `<path d="M${run(lx + 11.4, ly - 4)}Q${run((lx + rx) / 2, ly - 8, rx - 11.4, ry - 4)}M${run(lx - 12.4, ly - 6)}L-39 -4M${run(rx + 12.4, ry - 6)}L40 -4" stroke="${brass(k)}" stroke-width="1.2"/>`;
    },
    front: (k, rims) => {
      const strap = 'M20 218C40 200 66 194 88 200L70 292H4Z';
      return k.soft(garment(k, strap, '#4a2c1e', rims, [[26, 222, 78, 208, 3, 1]], .5), .5, [0, 190, 96, 96]) + place(48, 244, `<ellipse cx="2" cy="4" rx="38" ry="31" fill="#050308" opacity=".5"/><ellipse rx="37" ry="30" fill="${brass(k)}"/><ellipse rx="35" ry="28" stroke="#4a3010" stroke-width="3.4" stroke-dasharray="1.2 2.4"/><ellipse rx="29" ry="22.5" fill="${k.glow([[0, '#fbeec4'], [.45, '#cf9f4c'], [1, '#5c3f16']], .36, .26, .85)}" stroke="#4a3010" stroke-width="1.2"/>`
        + star(1, 1.4, 14.6, '#3a2408') + star(0, 0, 14, k.line([[0, '#fff6d8'], [.5, '#d8b468'], [1, '#8a6024']], 0, 0, 1, 1)) + [[-33, 0, '#a01c28'], [33, 0, '#a01c28'], [0, 26, '#3a78a8'], [0, -26, '#3a78a8']].map(([x, y, c]) => button(k, +x, +y, 2.2, String(c))).join(''), 1, -16)
        + cue(k, [214, 300], [206, 20], '#dccfb4', '#0e1014') + fist(k, 209, 220, tan, '#26242e', rims, -2, 1, '#5a4aa0');
    },
  },
];

/** A ball of one colour under the lamp, with the room in its polish. */
const solids = (k: Paints, x: number, y: number, r: number, colour: string) => dot(x, y, r, k.glow([[0, lit(colour, 1.35)], [.45, colour], [.85, lit(colour, .35)], [1, lit(colour, .16)]], .36, .3, .78));

function star(x: number, y: number, r: number, colour: string) {
  const points = Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (i / 5 - .5), q = i % 2 ? r * .44 : r; return `${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)}`; });
  return fill(`M${points.join('L')}Z`, colour);
}

/** The arena before the final: floodlights, a slash of the host's colour, its skyline and the crowd, all out of focus. */
function floodlit(k: Paints, accent: string, second: string, city: string, extra = '') {
  // The crowd is points of light: a line of no length with a round end is a dot.
  const crowd = [accent, '#dfe9ff', second].map((colour, seat) => ink(Array.from({ length: 11 }, (_, i) => `M${((i * 3 + seat) * 53) % 244} ${176 + ((i * 3 + seat) * 29) % 66}h.1`).join(''), colour, 7 + seat, .3)).join('');
  const lamps = ink('M14 13h.1M34 13h.1M54 13h.1M186 13h.1M206 13h.1M226 13h.1', '#fff', 15);
  return k.soft(fill('M-10 -10H250V290H-10Z', k.line([[0, mix(second, '#0a1120', .7)], [.55, '#0d1524'], [1, '#060a12']], 0, 0, .3, 1))
    + fill('M150 -10H214L96 290H20Z', k.line([[0, accent, .6], [1, accent, .2]], 0, 0, 0, 1)) + fill('M226 0H236L118 280H106Z', accent, .35) + fill('M132 0H140L6 280H-6Z', '#fff', .16)
    + fill(city, '#0b1322', .82) + extra + crowd + fill('M0 6H68V20H0ZM172 6H240V20H172Z', '#141c2a') + lamps, 2.6, [-10, -10, 260, 300], true)
    + fill('M34 6-30 280H110ZM206 6 130 280H270Z', k.line([[0, '#eaf4ff', .3], [1, '#eaf4ff', 0]], 0, 0, 0, 1)) + fill('M0 0H240V280H0Z', k.glow([[0, accent, .14], [.55, '#060a12', .1], [1, '#060a12', .72]], .5, .42, .78));
}
const arenas: ((k: Paints) => string)[] = [
  k => floodlit(k, '#3fbf86', '#c9d3e0', 'M0 280V150H18V96H30V150H40V72H54V150H66V180H176V140L190 128V110H200V128L214 140V60H228V140H240V280Z'),
  k => floodlit(k, '#ffc83a', '#2a7fd6', 'M0 280V130H22V90H48V160H62V180H180V120H204V74H222V140H240V280Z', fill('M30 200C34 160 30 130 24 112L28 111C38 132 40 164 38 200ZM26 112C10 98 -4 102 -14 114 0 108 14 108 26 114 20 122 14 132 14 142 20 128 26 120 28 114 40 116 48 124 52 136 52 120 42 110 30 110 38 100 48 96 58 98 48 88 32 94 26 112Z', '#0b1322')),
  k => floodlit(k, '#c23a62', '#e8c88a', 'M0 280V140C0 110 10 80 18 60 28 80 36 110 36 140V170H50V200H176V150C176 110 188 70 198 46 210 70 220 110 220 150V120H240V280Z'),
  k => floodlit(k, '#e8404e', '#ffb03a', 'M0 280V120H16V80L26 70 36 80V120H52V190H184V180L200 120V60H204V34H207V60H211V120L226 180H240V280Z', dot(205.5, 110, 15, '#0b1322') + dot(205.5, 66, 9, '#0b1322')),
  k => floodlit(k, '#8a78f0', '#ffb03a', 'M0 280V120H24V70H50V160H64V200H178V110H196V50H224V130H240V280Z', star(30, 48, 17, '#ffd866') + star(210, 40, 13, '#ffd866')),
];

// ----------------------------------------------------------------------------------------------- the arcade

const cyan = '#7fd3e3', pink = '#e79ac6', amber = '#f2c879', mint = '#9be3b4', violet = '#c3b6ff';
/** Skin after midnight: the same tones with the blue of the room in them, most of all in the shadows. */
const night = ({ ramp, lip }: Skin): Skin => ({ ramp: ramp.map((tone, i) => mix(tone, '#2b2758', [.4, .42, .4, .34, .26, .2, .16][i])), lip: mix(lip, '#4a3570', .3) });
/** A tube of light: a wide faint line under a thin one. */
const tube = (d: string, colour: string, width = 2, strength = 1) => ink(d, colour, width * 3.6, .16 * strength) + ink(d, colour, width, .92 * strength);

const arcade: Champion[] = [
  { // Vex: half a head of hair and all of the nerve.
    tilt: 5,
    face: { skin: night(porcelain), shape: [34, 27, 9.5, 51], iris: '#5fa8b8', lids: [.5, .44], shadow: '#6a4a8c', brow: ['#8a4f78', 3, 5, 2, 1.4], nose: 5.9, mouth: [12, 1.1, -.2, 3], lip: '#b0558a', turn: -9, age: .05, bone: .1, lean: .5, brim: [36, 38], cropped: ['#3a2648', .7, 36] },
    neck: [23, 250], build: 1.08,
    behind: k => mane(k, [[20, -50, 48, -52, 48, 6, 66, 52], [24, -40, 42, -30, 36, 14, 46, 54], [18, -30, 32, -10, 28, 14, 34, 24]], '#8a4a86', { count: 24, shine: .3, wet: .2 }),
    marks: () => fill('M-30 9H-23V12H-30ZM-26 14H-19V17H-26Z', cyan, .6),
    body: (k, rims) => {
      const left = 'M99 152C84 160 62 170 48 192L66 248 104 290H118C102 248 96 202 99 152Z', right = 'M141 152C156 160 178 170 192 192L174 248 136 290H122C138 248 144 202 141 152Z';
      return [garment(k, open(98, 4, 250), '#232845', rims, creases(98), .5) + cast(k, left) + cast(k, right) + garment(k, left, '#343b66', [pink], [[58, 196, 92, 268, 6, 1.4], [82, 172, 92, 224, 5, -1]], .8) + garment(k, right, '#343b66', [cyan], [[182, 196, 148, 268, 6, 1.4], [158, 172, 148, 224, 5, -1]], .8),
        tube('M49 193 67 248 104 288M98 194C99 222 105 256 116 286', pink, .9, .36) + tube('M191 193 173 248 136 288M142 194C141 222 135 256 124 286', cyan, .9, .36)
        + ink('M98 187C107 197 133 197 142 187', '#10142a', 5) + [103, 111.5, 120, 128.5, 137].map((x, i) => button(k, x, 190 + [0, 3.4, 4.6, 3.4, 0][i], 1.7, '#b4c0d8')).join('') + pierced('M60 228H64V224H68V220H80V224H84V228H88V240H84V236H80V240H68V236H64V240H60ZM68 226V230H72V226ZM76 226V230H80V226Z', amber, .85)];
    },
    hair: (k, _, at) => buzz(k, at, '#4a2f58', 34, 90) + mane(k, [[-16, -38, -8, -52, 24, -42, 36, 6], [-20, -42, -14, -66, 34, -56, 46, 20], [-22, -46, -26, -84, 42, -78, 56, 36], [-14, -58, -14, -98, 56, -92, 68, 40], [8, -66, 24, -96, 74, -76, 72, 30]], '#b4689a', { count: 96, shine: .4, wet: .42, wild: 2.4 }) + place(...at.solid(-1.75, 2).slice(0, 2) as [number, number], tube('M-1.6 13V21M-1.6 24.4V26', cyan, 1.2)),
    front: (k, rims) => lightCue(k, [34, 304], [62, 14], cyan) + fist(k, 46, 214, night(porcelain), '#2f3560', rims, 7, -1, '#434c7a'),
  },
  { // DJ Kilo: drops the needle, then the eight.
    tilt: -4,
    face: { skin: night(brown), shape: [37, 32, 13, 55], iris: '#4a3222', lids: [.38, .38], brow: ['#120e1c', 4.6, 1.8, 2.4, 1.4], nose: 9.8, mouth: [14.6, 1.1, 3, 3, 5], bone: .7, lean: .1, turn: 8, age: .2, stubble: ['#100c1a', .85], cropped: ['#120e1c', .95, 34] },
    neck: [30, 0], build: 1.05,
    behind: k => {
      // Short twisted locks of all lengths, rooted in the crown and pushed up by the band of the headphones.
      const locks = [[-30, -30, -54, -43], [-28, -36, -55, -58], [-24, -42, -44, -66], [-19, -46, -37, -79], [-13, -48, -23, -81], [-6, -50, -12, -91], [1, -50, 0, -83], [7, -50, 12, -90], [13, -48, 25, -84], [19, -46, 34, -74], [24, -42, 46, -70], [28, -36, 52, -55], [30, -30, 56, -45]], all = locks.map(([x, y, tx, ty]) => `M${x} ${y}Q${n(x + (tx - x) * .3)} ${n(y + (ty - y) * .8)} ${tx} ${ty}`).join('');
      const turns = locks.flatMap(([x, y, tx, ty]) => [.62, .8, .97].map(t => { const [cx, cy, a] = [x + (tx - x) * (.6 * t * (1 - t) + t * t), y + (ty - y) * (1.6 * t * (1 - t) + t * t), Math.atan2(ty - y, tx - x) + 1]; return `M${run(cx - Math.cos(a) * 4, cy - Math.sin(a) * 4)}q${run(Math.cos(a) * 4 - Math.sin(a) * 2, Math.sin(a) * 4 + Math.cos(a) * 2, Math.cos(a) * 8, Math.sin(a) * 8)}`; })).join('');
      const again = (d: string, colour: string, width: number, extra = '') => `<use href="${k.shape(d)}" stroke="${colour}" stroke-width="${width}"${extra}/>`;
      return again(all, '#0c0916', 10) + again(all, '#241c38', 8.4) + again(all, '#51446e', 2.6, ' x="-1.4" y="-.8" opacity=".55"') + again(turns, '#0c0916', 1.3, ' opacity=".8"') + again(turns, '#7a6c9c', .5, ' x="-.5" y="-1.1" opacity=".45"') + fill('M-42 -14C-47 -50 -27 -73 0 -73S47 -50 42 -14Z', '#15101f');
    },
    body: (k, rims) => {
      const cowl = 'M86 178C70 184 64 198 66 212 88 238 152 238 174 212 176 198 170 184 154 178 146 206 94 206 86 178Z', deck = 'M94 242H146Q150 242 150 246V290H90V246Q90 242 94 242Z';
      return [garment(k, chest(118), '#2c2450', rims, creases(118), .25) + cast(k, cowl) + garment(k, cowl, '#43357a', rims, [[74, 200, 118, 226, 4, 1.4], [166, 200, 124, 228, 4, 1.4], [80, 190, 116, 214, 3, -1]], .3) + cast(k, deck) + garment(k, deck, '#1c1f3a', rims, [], .6),
        ink('M104 226V244M136 226V244', amber, 1.8, .9) + tube('M94 243H146Q149 243 149 246V288M91 288V246Q91 243 94 243', amber, 1.2) + `<rect x="100" y="250" width="40" height="15" rx="7" fill="#262a4a"/>` + [109, 131].map(x => dot(x, 257.5, 5.4, k.glow([[.3, '#c8d0e0'], [1, '#6a7090']])) + dot(x, 257.5, 2, '#12142a')).join('') + ink('M116 257.5H124', '#6a7090', 3)];
    },
    hair: (k, rims, at) => bristle(k, at, '#120e1c', 80, 1.4, beard(15.6, 16), combed, [-37, 8, 74, 50]) + ink('M-43 0C-48 -48 -28 -69 0 -69S48 -48 43 0', '#12142a', 9) + ink('M-45.4 -2C-50 -49 -28 -71.6 0 -71.6S50 -49 45.4 -2', '#6a70a0', 1.4, .7) + ink('M-41 -20C-36 -52 -20 -64 -4 -66.4', '#c8d0e8', 1.6, .35)
      + [-1, 1].map(s => { const cup = `M${s * 36} -15C${s * 42} -19 ${s * 54} -17 ${s * 56} -6V16C${s * 54} 27 ${s * 42} 28 ${s * 36} 24Z`; return ink(`M${s * 37} -13C${s * 32} -4 ${s * 32} 14 ${s * 37} 22`, '#0e1022', 6) + garment(k, cup, '#343a62', rims, [[s * 48, -12, s * 48, 22, 4, 1]], .7, false) + tube(`M${s * 53} -4V14`, amber, 1.8); }).join(''),
    front: (k, rims) => lightCue(k, [226, 300], [204, 16], pink) + fist(k, 214, 216, night(brown), '#3a2f64', rims, -5, 1, '#54448a'),
  },
  { // Nova Ray: sees the line before the balls stop rolling.
    tilt: -3,
    face: { skin: night(tan), shape: [35, 28.5, 11.5, 51], iris: '#5fa080', lids: [.38, .38], shadow: '#4a4a78', brow: ['#66749a', 2.6, 1.8, 2.4], nose: 6.2, mouth: [14, 1.1, 3, 3.4, 4.4], lip: '#a85a80', turn: 9, age: .05, bone: .1, lean: .1, brim: [36, 36] },
    neck: [24, 0], build: 1.08,
    behind: () => fill('M-42 38C-50 -40 -32 -68 0 -68S50 -40 42 38C34 46 24 40 20 34H-20C-26 42 -36 46 -42 38Z', '#2a3258'),
    body: (k, rims) => {
      const d = chest(98, 4), collar = 'M94 174C106 186 134 186 146 174L152 202C136 217 104 217 88 202Z', sash = 'M22 290V242C40 228 62 216 88 206L106 224C80 238 58 258 46 290Z';
      return [garment(k, d, '#7680a4', rims, creases(98).slice(4), .7) + cast(k, sash) + garment(k, sash, '#2a3054', rims, [[30, 262, 84, 218, 4, 1]], .4) + cast(k, collar) + garment(k, collar, '#3c4676', rims, [[96, 194, 142, 198, 3, 1]], .5, false),
        tube('M88 202C104 217 136 217 152 202', mint, 1.2) + tube('M120 214V286', mint, 1) + tube('M46 288C58 258 80 238 106 224', mint, 1, .8) + star(166, 240, 11, mint) + star(166, 240, 6, '#2a3054')];
    },
    hair: k => {
      const colour = '#8f9cc4', glass = 'M-42 -10C-20 -16 20 -16 42 -10L40 11C24 15 10 12 1 7 -9 12 -24 15 -40 11Z';
      return mane(k, [[0, -60, -26, -44, -34, -20, -29, 40], [0, -64, -38, -62, -45, -20, -36, 44], [0, -68, -46, -72, -52, -10, -43, 42]], colour, { count: 15, shine: .42, wet: .6, wild: 1.2 }) + mane(k, [[0, -60, 26, -44, 34, -20, 29, 40], [0, -64, 38, -62, 45, -20, 36, 44], [0, -68, 46, -72, 52, -10, 43, 42]], colour, { count: 15, seed: 8, shine: .42, wet: .5, wild: 1.2 })
        + mane(k, [[-6, -66, -34, -54, -36, -36, -35, -18], [-4, -66, -16, -50, -17, -34, -16, -19], [2, -66, 2, -50, 2, -34, 2, -20], [6, -66, 18, -50, 19, -34, 18, -19], [8, -66, 36, -54, 37, -36, 36, -18]], colour, { count: 28, seed: 5, shine: .5, wet: .7, wild: 1 })
        + place(1, 3, ink(glass, '#0e1022', 3, .35)) + fill(glass, k.line([[0, mint, .42], [.45, '#4a9a86', .2], [1, mint, .34]])) + tube(glass, mint, 1.1) + fill('M-34 9-20 -12H-12L-24 11ZM-9 6 1 -13H4L-5 8Z', '#eefaf4', .2)
        + [-1, 1].map(s => fill(`M${s * 39} -12H${s * 47}V13H${s * 39}Z`, k.line([[0, '#4a5488'], [1, '#161b36']])) + tube(`M${s * 43.5} -5V6`, mint, 1.4)).join('');
    },
    front: (k, rims) => lightCue(k, [-14, 282], [262, 196], mint) + fist(k, 66, 257, night(tan), '#7680a4', rims, 72, 1, '#aab4d0') + fist(k, 190, 219, night(tan), '#5f6a96', rims, -104, -1, '#8f9cc4'),
  },
  { // Glitch: nobody has seen the face. The mask is having a good time.
    tilt: 4,
    face: { skin: night(fair), shape: [36, 28, 12, 52], iris: cyan, lids: [0, 0], brow: ['#0c0a16', 1, 0, 0], nose: 7, mouth: [10, 1, 0, 0] },
    neck: [20, 0],
    behind: k => fill('M-54 60C-66 -10 -58 -84 4 -88 62 -84 66 -10 54 60Z', k.line([[0, '#2e2856'], [1, '#100e22']])),
    body: (k, rims) => {
      const yoke = 'M70 186C64 206 88 238 120 240 152 238 176 206 170 186 158 210 82 210 70 186Z';
      return [garment(k, chest(112), '#322b5e', rims, [...creases(112), [92, 240, 70, 288, 5, 1], [150, 240, 168, 288, 5, 1]]) + cast(k, yoke) + garment(k, yoke, '#2a244e', rims, [[78, 206, 118, 232, 5, 1.2], [162, 206, 122, 234, 5, 1.2]]),
        [98, 142].map((x, i) => ink(`M${x} 226C${x + 2} 240 ${x - 2} 250 ${x} ${264 - i * 6}`, '#0c0a1a', 3.4, .5) + ink(`M${x} 226C${x + 2} 240 ${x - 2} 250 ${x} ${264 - i * 6}`, violet, 1.6) + button(k, x, 267 - i * 6, 2.8, violet)).join('')
        + [[30, 236, 30, cyan], [38, 243, 16, pink], [176, 228, 34, pink], [186, 236, 22, cyan], [70, 262, 20, violet], [150, 270, 30, cyan]].map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="2.4" fill="${c}" opacity=".55"/>`).join('')];
    },
    mask: (k, rims) => {
      const shell = 'M-38 -34C-26 -46 26 -46 38 -34 42 -8 40 20 28 42 18 54 -18 54 -28 42 -40 20 -42 -8 -38 -34Z';
      const pixels = (rows: string[], x: number, y: number, size: number) => rows.map((row, j) => [...row].map((cell, i) => cell === '#' ? `M${run(x + i * size, y + j * size)}h${size - .7}v${size - .7}h${n(.7 - size)}Z` : '').join('')).join('');
      const smile = pixels(['#..........#', '##.#.##.#.##', '.##########.', '..#.##.##...'], -25.2, 16, 4.2);
      const sight = pixels(['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], -29, -19, 4.6) + pixels(['#####', '#...#', '#.#.#', '#...#', '#####'], 6, -19, 4.6);
      // Curved glass: the light of the face behind it, the lamp in front of it.
      return fill(shell, k.glow([[0, '#262c54'], [.6, '#141832'], [1, '#090b18']], .42, .4, .75)) + `<g clip-path="${k.clip(shell)}">` + oval(-14, -6, 26, 20, k.glow([[0, pink, .3], [1, pink, 0]])) + oval(16, 24, 26, 18, k.glow([[0, cyan, .26], [1, cyan, 0]]))
        + ink('M-40 -30H40M-40 -24H40M-40 -18H40M-40 -12H40M-40 -6H40M-40 0H40M-40 6H40M-40 12H40M-40 18H40M-40 24H40M-40 30H40M-40 36H40M-40 42H40', '#8a94d0', .7, .13) + '</g>'
        + k.soft(fill(sight + smile, '#c8b4e8', .8), 2, [-44, -30, 88, 72]) + place(-1.6, .5, fill(smile, pink, .75)) + place(1.6, -.5, fill(sight, '#5fb6cc', .8)) + fill(sight + smile, '#e6ecf4') + edge(k, shell, rims)
        + fill('M-31 -35C-14 -42 10 -42 24 -37 6 -36 -20 -30 -34 -14Z', '#dfe6ff', .16) + [[-50, -8, 20, 3.4, cyan], [32, -28, 22, 3, pink], [34, 22, 18, 3.4, cyan], [-52, 28, 20, 3, pink]].map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity=".6"/>`).join('');
    },
    hair: (k, rims) => {
      const hood = 'M-54 62C-70 -6 -60 -86 4 -90 64 -86 70 -6 54 62 44 58 34 54 28 48 44 24 48 -14 38 -36 22 -52 -22 -52 -38 -36 -48 -14 -44 24 -28 48 -34 54 -44 58 -54 62Z';
      return ink('M-29 49C-45 24 -49 -14 -39 -37 -22 -53 22 -53 39 -37 49 -14 45 24 29 49', '#07060f', 7, .5) + garment(k, hood, '#443b7a', rims, [[4, -88, 2, -54, 4, -1.2], [-36, -72, -26, -48, 5, 1.2], [44, -70, 32, -46, 5, 1.2], [-58, -30, -46, 20, 5, 1], [58, -30, 47, 22, 5, 1], [-52, 40, -36, 22, 4, -1], [52, 40, 38, 24, 4, -1]], .3, false)
        + tube('M-29 49C-45 24 -49 -14 -39 -37 -22 -53 22 -53 39 -37 49 -14 45 24 29 49', violet, 1.1);
    },
    front: (k, rims) => lightCue(k, [212, 304], [224, 22], violet) + fist(k, 214, 218, glove('#363c66'), '#322b5e', rims, 2, 1, '#544a90', true),
  },
  { // The Operator: runs the building, the scoreboard and, some nights, the player.
    face: { skin: night(fair), shape: [35, 29, 11, 57], iris: '#a87e40', lids: [.5, .5], brow: ['#4a4560', 3.6, 3.6, 1.8], nose: 8, mouth: [11.8, .6, -.4, -.2], turn: -6, nod: 4, bone: .9, lean: 1, age: .8 },
    neck: [28, 0], build: 1.05,
    back: () => [56, 74, 92].map((r, i) => `<circle cx="120" cy="108" r="${r}" stroke="${[amber, violet, amber][i]}" stroke-width="${[1.6, 1, 1.2][i]}" stroke-dasharray="${['74 14', '4 9', '110 34'][i]}" opacity="${[.7, .5, .4][i]}" transform="rotate(${[-20, 0, 60][i]} 120 108)"/>`).join(''),
    body: (k, rims) => {
      const left = 'M97 142C80 152 62 170 56 194L77 242 112 290H118C100 250 92 202 97 142Z', right = 'M143 142C160 152 178 170 184 194L163 242 128 290H122C140 250 148 202 143 142Z', tie = 'M112 198H128L124.4 212 132 270 120 290 108 270 115.6 212Z';
      return [garment(k, chest(114, -4), '#1d2038', rims, creases(114), .3) + garment(k, 'M98 174 120 206 142 174 152 202 120 290 88 202Z', '#5b628c', rims, [[96, 186, 116, 206, 3, 1], [144, 186, 124, 206, 3, 1]], .3) + cast(k, tie) + garment(k, tie, '#a07838', rims, [[114, 200, 126, 212, 2.4, 1], [118, 216, 114, 276, 3, 1]], .8)
        + cast(k, left) + cast(k, right) + garment(k, left, '#2c3156', [amber], [[66, 196, 98, 262, 6, 1.4]], .6) + garment(k, right, '#2c3156', [amber], [[174, 196, 142, 262, 6, 1.4]], .6),
        tube('M57 194 78 242 112 288M183 194 162 242 128 288', amber, .9, .36) + tube('M30 284V246L46 230V214M210 284V246L194 230V214M44 284V256L58 242', violet, 1, .7) + dot(46, 212, 2.2, violet) + dot(194, 212, 2.2, violet)];
    },
    marks: () => tube('M-34 -24H-25L-18 -33V-44M-35 -14H-30M18 -48V-37L26 -29H34', amber, .9, .8) + dot(-18, -45, 1.4, amber) + dot(18, -49, 1.4, amber),
    hair: (k, _, at) => {
      const [x, y] = at.spot(15, .6), ring = `M${run(x - 13, y)}A13 13 0 1 1 ${run(x + 13, y)}A13 13 0 1 1 ${run(x - 13, y)}Z`;
      return fill(ring, k.glow([[0, amber, .26], [.75, '#c08a3c', .2], [1, amber, .4]])) + ink(ring, '#0c0a16', 3, .4) + tube(ring + `M${run(x, y - 13)}v5M${run(x, y + 13)}v-5M${run(x + 13, y)}h-5`, amber, 1.2) + ink(`M${run(x + 12, y - 4)}L37 -6`, amber, 1.2)
        + `<rect x="-43" y="-8" width="10" height="23" rx="5" fill="${k.line([[0, '#4a5080'], [1, '#161a34']])}"/>` + tube('M-38.4 -3V9', cyan, 1.4) + ink('M-38 14C-38 32 -31 42 -17 42.6', '#12142a', 3) + ink('M-38.6 14C-38.6 32 -31 41 -17 41.8', '#6a70a0', .8, .8) + dot(-15, 42, 3.4, '#1c2040') + dot(-15, 42, 1.4, cyan);
    },
    front: (k, rims) => lightCue(k, [30, 304], [22, 20], amber) + fist(k, 27, 226, glove('#2e3358'), '#262a4a', rims, -2, -1, '#3c4270', true),
  },
];

/** The arcade's cue: a dark stick with a tube of light for a shaft. */
function lightCue(k: Paints, from: number[], to: number[], colour: string) {
  const part = (share: number) => run(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share);
  return cue(k, from, to, '#3a4068', '#14172a', colour, 5) + tube(`M${part(.4)}L${part(.93)}`, colour, 2) + ink(`M${part(.42)}L${part(.9)}`, '#eef4fb', .8, .8);
}

/** A district after dark, out of focus: a horizon, a floor of light, and its landmark drawn in tubes. */
function district(k: Paints, colour: string, dusk: string, landmark: string) {
  return k.soft(fill('M-10 -10H250V290H-10Z', k.line([[0, '#10132a'], [.55, mix(dusk, '#14172e', .45)], [.72, mix(dusk, '#14172e', .15)], [1, '#0e1022']], 0, 0, 0, 1))
    + dot(120, 96, 78, k.line([[0, mix(colour, dusk, .35), .5], [1, dusk, .1]], 0, 0, 0, 1)) + ink('M40 100H200M44 114H196M50 128H190M60 142H180', '#14172e', 3, .8)
    + landmark + fill('M-10 196H250V290H-10Z', '#11142a') + ink('M0 196H240M0 210H240M0 230H240M0 258H240M120 196-60 280M120 196 0 280M120 196 60 280M120 196V280M120 196 180 280M120 196 240 280M120 196 300 280', mix(colour, '#1a1e3c', .5), 1.3, .8), 1.7, [-10, -10, 260, 300], true)
    + fill('M0 0H240V280H0Z', k.glow([[.5, '#0b0d1c', 0], [1, '#0b0d1c', .75]], .5, .42, .8));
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

/** One champion in their own room. A small picture is all head, so it leaves out what the hands are doing. */
function character(k: Paints, world: Experience, boss: number) {
  if (world === 'cartoon') return inked(towns[boss](k) + toons[boss](k).join(''));
  const { cast, rooms, lights } = painted[world];
  return rooms[boss](k) + figure(k, k.detail === 'small' ? bare(cast[boss]) : cast[boss], lights[boss]);
}
const bare = (who: Champion): Champion => ({ ...who, back: undefined, front: undefined });

/** The arcade has no pure white or black in it, not even in an eye. */
const softened = (world: Experience, svg: string) => world === 'neon' ? svg.replace(/#fff(fff)?(?=")/g, '#eef2f8').replace(/#000(000)?(?=")/g, '#0b0d18') : svg;
/** The finished picture. */
const frame = (k: Paints, world: Experience, box: string, body: string, attributes = '') => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${attributes} fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${k.defs()}${body}</svg>`;
  return softened(world, svg);
};

/** Modelling a head takes a moment, so each picture is made once; after that only the ids are new. */
const finished = new Map<string, string>();
function once(name: string, uid: string, make: () => string) {
  if (!finished.has(name)) finished.set(name, make());
  return finished.get(name)!.split('~').join(uid);
}

/** A champion's portrait: a bust on its own backdrop, for the ladder and the introduction. */
export function bossPortrait(world: Experience, boss: number, uid: string): string {
  const w = worldOf(world), b = seat(boss);
  return once(`${w} ${b}`, `${uid}-p${b}`, () => {
    const k = paints('~');
    return frame(k, w, '0 0 240 280', character(k, w, b) + (w === 'cartoon' ? '' : fill('M0 190H240V280H0Z', k.line([[0, '#0a0810', 0], [1, '#0a0810', .6]], 0, 0, 0, 1))));
  });
}

/** The same champion cropped to the head, for the scoreboard. */
export function bossFace(world: Experience, boss: number, uid: string): string {
  const w = worldOf(world), b = seat(boss);
  return once(`${w} ${b} face`, `${uid}-f${b}`, () => {
    const k = paints('~', 'small'), [x, y, size] = w === 'cartoon' ? [[40, 38, 160], [14, 24, 204], [22, 8, 196], [36, 36, 168], [18, 10, 204]][b] : [48, 32, 144];
    return frame(k, w, '0 0 100 100', `<g transform="scale(${(100 / size).toFixed(4)}) translate(${-x} ${-y})">${character(k, w, b)}</g>`);
  });
}
const bossArt = (use: Use) => use === 'portrait' ? bossPortrait : bossFace;

/** Where a champion hangs on the page. Modelling a head takes a phone a good moment, so whoever comes as a sculpture has
    an empty frame here, until the page puts them there (people/page.ts) or, without sculptures, `rivalArt`. */
export function rivalFrame(world: Experience, boss: number, uid: string, use: Use): string {
  const key = rivalKey(worldOf(world), seat(boss)), box = use === 'portrait' ? '0 0 240 280' : '0 0 100 100';
  return drawn(key) ? marked(`<svg data-empty viewBox="${box}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg>`, key, use) : bossArt(use)(world, boss, uid);
}
/** The drawing that belongs in the empty frame of the rival `key`. */
export function rivalArt(key: string, use: Use, uid: string): string {
  const [world, boss] = key.split('-'), svg = bossArt(use)(world as Experience, +boss, uid);
  return svg.slice(svg.indexOf('>') + 1, -'</svg>'.length);
}

/** The light on either side of each world's poster, the cloth, the rail and the colours of the balls. Who meets there is in people/poster.ts. */
interface Bout { sleeves: [string, string]; dark: string; sides: [string, string]; spark: string; cloth: string; rail: string; balls: string[] }
const bouts: Record<Experience, Bout> = {
  premium: { sleeves: ['#25222e', '#681830'], dark: '#120a0c', sides: ['#1f5a78', '#c4702a'], spark: '#ffe9b0', cloth: '#1f6f5c', rail: '#5a3420', balls: ['#d8a832', '#a02a34', '#24548c', '#5c3478', '#c06426'] },
  cartoon: { sleeves: ['#8c4a2f', '#ff9233'], dark: '#33298a', sides: ['#f0568c', '#8a63f5'], spark: '#ffe066', cloth: '#37b264', rail: '#f59e2e', balls: ['#ffd23f', '#ff4d5e', '#3b8cf0', '#9a5cf0', '#ff9233'] },
  neon: { sleeves: ['#2f3560', '#322b5e'], dark: '#0d0f1c', sides: ['#9a4a82', '#3a7f96'], spark: '#d8ecf6', cloth: '#1f5560', rail: '#1b2036', balls: ['#e8c45c', '#e0606c', '#5b8fe0', '#9a78d8', '#e8955a'] },
  arena: { sleeves: ['#1d5fa8', '#26242e'], dark: '#070b14', sides: ['#1f6fc4', '#6a4fd0'], spark: '#eaf6ff', cloth: '#1873be', rail: '#1c222c', balls: ['#e8b810', '#c02828', '#1c7a42', '#5f2a90', '#d86c18'] },
};
/** The balls the clash throws up (x, y, size, colour) and those still on the cloth. */
const airborne = [[352, 34, 11, 0], [398, 20, 9, 1], [452, 30, 12, 2], [467, 82, 7.5, 3], [366, 78, 8, 4]], resting = [[300, 264, 12, 0], [336, 276, 13, 1], [506, 262, 12, 2], [548, 278, 14, 3], [470, 284, 14, 4], [404, 268, 13, -1]];
const rays18 = Array.from({ length: 18 }, (_, i) => { const [x, y] = clash, a = i * Math.PI / 9 + .1, far = 260; return `M${x} ${y}L${n(x + Math.cos(a) * far)} ${n(y + Math.sin(a) * far)} ${n(x + Math.cos(a + .11) * far)} ${n(y + Math.sin(a + .11) * far)}Z`; }).join('');
const rails = 'M176 300 236 232H606L666 300Z', bed = 'M214 300 252 242H590L628 300Z';
const across = (bx: number, by: number, r: number, colour: string) => `<path d="M${n(bx - r * .86)} ${n(by + r * .16)}L${n(bx + r * .86)} ${n(by - r * .16)}" stroke="${colour}" stroke-width="${n(r * .85)}" stroke-linecap="butt"/>`;
const rival = (body: string, at: number, turn: number) => `<g transform="translate(${at} 8) rotate(${turn} 105 240) scale(.88)">${body}</g>`;

/** Toon Town's poster, in ink. */
function toonPoster(k: Paints): string {
  const { dark, sides, cloth, rail, balls } = bouts.cartoon, pair = pairs.cartoon, [x, y] = clash;
  const ball = (bx: number, by: number, r: number, c: number) => inked(dot(bx, by, r, c % 2 === 1 ? '#f6f1e4' : balls[c] ?? '#f8f4ea'), 3.4) + (c % 2 === 1 ? across(bx, by, r, balls[c]) : '') + dot(bx - r * .35, by - r * .4, r * .24, '#fff');
  // The violet ball flies further out here: the sculptures of the other posters have a face there.
  const flying = airborne.map(one => one[3] === 3 ? [488, 58, 8, 3] : one).map(([bx, by, r, c]) => ink(`M${n(bx + (x - bx) * .5)} ${n(by + (y - by) * .5)}L${n(bx + (x - bx) * .16)} ${n(by + (y - by) * .16)}`, balls[c], r * .5, .9) + ball(bx, by, r, c)).join('');
  const flash = inked(fill(Array.from({ length: 20 }, (_, i) => { const a = i * Math.PI / 10, r = i % 2 ? 15 : 34 + i % 3 * 5; return (i ? 'L' : 'M') + n(x + Math.cos(a) * r) + ' ' + n(y + Math.sin(a) * r); }).join('') + 'Z', '#fff8d8'));
  return fill('M0 0H640V300H0Z', sides[1]) + fill('M0 0H452L404 300H0Z', sides[0]) + faint(.4, fill(rays18, '#fff3b0')) + fill('M0 0H640V300H0Z', k.line([[0, dark, .8], [.36, dark, .25], [.5, dark, 0]]))
    + rival(inked(toons[pair[0]](k)[0]), 208, 5) + rival(inked(toons[pair[1]](k)[0]), 424, -5) + inked(fill(rails, rail) + fill(bed, cloth))
    + resting.map(([bx, by, r, c]) => fill(`M${bx - r} ${by + r}Q${bx} ${by + r * 1.6} ${bx + r * 1.4} ${by + r}Q${bx} ${by + r * .4} ${bx - r} ${by + r}Z`, '#000', .3) + ball(bx, by, r, c)).join('')
    + inked(candy([318, 296], [474, 28], '#ffd98a', '#e0314b')) + inked(candy([522, 296], [366, 28], '#9df3ff', '#7453e6')) + flash + flying + inked(mitt(350, 236, '#c98a4a', 30)) + inked(mitt(490, 236, '#ff9233', -30));
}

/** Somebody, seen from afar: who stands on the poster until their sculpture is there. */
const someone = 'M117 26C89 26 70 48 70 84C70 118 80 142 97 155V172C97 180 90 184 78 187C42 194 16 204 10 232L4 300H236L230 232C224 204 198 194 160 187C148 184 141 180 141 172V155C156 142 166 118 166 84C166 48 146 26 117 26Z';
const stands: [at: number, turn: number][] = [[208, 5], [424, -5]];

/** The poster of the painted worlds: the same meeting, with real light on it. The two rivals stand in groups of their own,
    between the hall and the table: shadows here, until the page puts a sculpture there (people/page.ts) or `posterRival`. */
function paintedPoster(k: Paints, w: Exclude<Experience, 'cartoon'>): string {
  const { dark, sides, spark, cloth, rail, balls } = bouts[w], [x, y] = clash;
  const ball = (bx: number, by: number, r: number, c: number) => {
    const colour = c < 0 ? '#e9e2d2' : balls[c], striped = c % 2 === 1;
    return solids(k, bx, by, r, striped ? '#e9e2d2' : colour) + (striped ? `<g clip-path="${k.clip(`M${bx - r} ${by}A${r} ${r} 0 1 1 ${bx + r} ${by}A${r} ${r} 0 1 1 ${bx - r} ${by}Z`)}">${across(bx, by, r * 1.1, colour)}${dot(bx, by, r, k.glow([[.4, '#050308', 0], [1, '#050308', .75]], .36, .3, .78))}</g>` : '')
      + oval(bx - r * .34, by - r * .42, r * .26, r * .17, '#fff', -34);
  };
  const crowd = w === 'arena' ? Array.from({ length: 50 }, (_, i) => dot((i * 97) % 640, 120 + (i * 31) % 100, 2.6 + i % 3 * 1.2, [sides[0], '#dfe9ff', '#a898ff'][i % 3], .14 + i % 4 * .08)).join('') + [250, 280, 310, 540, 570, 600].map(lx => dot(lx, 12, 8, '#fff')).join('') : '';
  const floor = w === 'neon' ? ink('M0 214H640M0 232H640M0 262H640M320 214-60 300M320 214 90 300M320 214 220 300M320 214 420 300', '#3a4478', 1.4, .8) + tube('M250 214V120H282V214M282 150H312V214M566 214V96H600V214M600 140H632V214', violet, 1.6, .6) : '';
  const shades = w === 'premium' ? [286, 420, 554].map(lx => ink(`M${lx} 0V14`, '#8a6a34', 2) + fill(`M${lx - 26} 30Q${lx - 20} 12 ${lx} 12T${lx + 26} 30Z`, k.line([[0, '#123a2a'], [.3, '#4a9a78'], [.5, '#1d5a42'], [1, '#081c14']])) + ink(`M${lx - 25} 30H${lx + 25}`, '#fff0c0', 2.4, .9)).join('') : '';
  const cones = w === 'premium' ? [286, 420, 554].map(lx => fill(`M${lx - 26} 31H${lx + 26}L${lx + 90} 240H${lx - 90}Z`, k.line([[0, '#ffdf9a', .3], [1, '#ffdf9a', 0]], 0, 0, 0, 1))).join('') : '';
  const wall = fill('M0 0H640V300H0Z', dark) + fill('M0 0H640V300H0Z', k.glow([[0, sides[1], .8], [1, sides[1], 0]], .84, .4, .42)) + fill('M0 0H640V300H0Z', k.glow([[0, sides[0], .8], [1, sides[0], 0]], .46, .4, .36))
    + k.soft(floor + crowd + shades, 2.2, [160, -8, 488, 316]) + cones + fill(rays18, k.glow([[0, spark, .26], [1, spark, 0]], .5, .5, .4));
  const table = fill(rails, k.line([[0, lit(rail, 1.7)], [.2, rail], [1, lit(rail, .3)]], 0, 0, 0, 1)) + ink('M236 232.6H606', lit(rail, 2.4), 1, .7) + fill('M248 238H594L590 243H252Z', '#050308', .5) + fill(bed, k.glow([[0, lit(cloth, 1.45)], [.45, lit(cloth, .9)], [1, lit(cloth, .28)]], .5, .1, .75));
  const flying = airborne.map(([bx, by, r, c]) => ink(`M${run(bx + (x - bx) * .46, by + (y - by) * .46)}L${run(bx, by)}`, k.across([[0, balls[c], 0], [1, balls[c], .5]], bx + (x - bx) * .46, by + (y - by) * .46, bx, by), r * 1.3) + ball(bx, by, r, c)).join('');
  // A little further out than the painted ones: that is where the sculptures have their heads.
  const shadow = (i: number) => `<g data-person="${rivalKey(w, pairs[w][i])}" data-use="poster">${k.soft(rival(fill(someone, dark, .7), i ? 436 : 184, i ? -5 : 5), 3, [168, -8, 480, 316])}</g>`;
  return wall + shadow(0) + shadow(1) + fill('M0 214H640V300H0Z', k.line([[0, dark, 0], [.5, dark]], 0, 0, 0, 1)) + table
    + resting.map(([bx, by, r, c]) => oval(bx + r * .5, by + r * .86, r * 1.35, r * .42, k.glow([[.2, '#050308', .75], [1, '#050308', 0]])) + ball(bx, by, r, c)).join('')
    + dot(x, y, 64, k.glow([[0, '#fff', .95], [.1, spark, .85], [.4, sides[1], .28], [1, sides[1], 0]])) + flying
    + fill('M0 0H640V300H0Z', k.line([[0, dark, .95], [.26, dark, .7], [.44, dark, 0]])) + fill('M0 210H640V300H0Z', k.line([[0, dark, 0], [1, dark, .55]], 0, 0, 0, 1));
}

/** What fills the group of the rival `key` where there are no sculptures: the painted champion, holding a cue. */
export function posterRival(key: string, uid: string): string {
  const w = worldOf(key.split('-')[0] as Experience) as Exclude<Experience, 'cartoon'>, i = sideOf(key);
  return once(`${w} ${i} rival`, `${uid}-r${i}`, () => {
    const k = paints('~', 'poster'), { cast, lights } = painted[w], b = pairs[w][i], who = cast[b], gloved = w === 'neon' && i === 1, [from, to] = cues[i];
    const stick = w === 'neon' ? lightCue(k, from, to, i ? cyan : pink) : cue(k, from, to, i ? '#a86c3a' : '#cda468', i ? '#17141c' : '#4a121c', '#4f7fb8', 5);
    const hand = place(i ? 473 : 367, 208, fist(k, 0, 0, gloved ? glove('#363c66') : who.face.skin, bouts[w].sleeves[i], lights[b], i ? -30 : 30, i ? 1 : -1, '', gloved), .86);
    const body = rival(figure(k, bare(who), lights[b]), ...stands[i]) + stick + hand;
    return softened(w, k.defs() + body);
  });
}

/** The poster: two rivals over one table, their cues crossed and a warm light where they meet. Quiet on the left, for words. */
export function showdownKeyArt(world: Experience, uid: string): string {
  const w = worldOf(world);
  return once(`${w} poster`, `${uid}-k`, () => {
    const k = paints('~', 'poster');
    return frame(k, w, `0 0 ${poster.width} ${poster.height}`, w === 'cartoon' ? toonPoster(k) : paintedPoster(k, w), ' preserveAspectRatio="xMidYMid slice"');
  });
}

// ----------------------------------------------------------------------------------------------- the icons

/** Icons are drawn thick, with an outline dark enough for light panels and a glow of colour for dark ones. */
const icon = (k: Paints, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" aria-hidden="true">${k.defs()}<g stroke="#1a1430" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;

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
