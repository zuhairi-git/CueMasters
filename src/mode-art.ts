// The pictures on the lobby's mode cards: five scenes, each drawn in the four worlds' own hand.
// A scene only says what stands where. How a thing is painted (lit resin and brass, flat colour inside an
// ink line, dim shapes with a soft edge of light) belongs to the world's `Look`, so a scene is written once.
// Pure markup with no filters: glows are radial gradients, which cost a phone next to nothing.
// Who meets whom on the two wide cards is a sculpture (people/duel.ts) wherever people are: the scene keeps a place for them
// with a shadow in it. Toon Town is drawn from the start, and so is everyone on a device that cannot sculpt (standIn).
import type { Experience } from './experience';
import { avatarCutout, robotAvatar } from './avatar-art';
import { standing } from './people/poster';

export type ModeArtId = 'career' | 'online' | 'challenges' | 'training' | 'rush';
export const modeArtIds: readonly ModeArtId[] = ['career', 'online', 'challenges', 'training', 'rush'];

/** Light side, body and shaded side of one material. */
type Tone = readonly [hi: string, mid: string, lo: string];
type Material = 'gold' | 'star' | 'wood' | 'maple' | 'paper' | 'dark' | 'hot' | 'cool' | 'leaf' | 'hole';
interface Look {
  /** lit: shaded with gradients. ink: flat colour in a fat outline. glow: dim shapes edged with light. */
  hand: 'lit' | 'ink' | 'glow';
  materials: Record<Material, Tone>;
  /** Cloth, or the road in the career, which gives every mode a colour of its own. */
  cloth: Record<ModeArtId, Tone>;
  /** Behind the scene, from the top down to the floor. */
  sky: Record<ModeArtId, Tone>;
  floor: Tone;
  accent: Record<ModeArtId, string>;
  /** Cue ball, then the seven ball colours and the black. */
  balls: readonly string[];
  line: string;
  /** The lightest and darkest the world goes: its highlights and its shadows. */
  light: string;
  deep: string;
}

const same = (tone: Tone): Record<ModeArtId, Tone> => ({ career: tone, online: tone, challenges: tone, training: tone, rush: tone });
const litBalls = ['#fff6e2', '#ffc526', '#2468df', '#e32f42', '#8645ce', '#ff8b25', '#159c64', '#8c2941', '#1a1f2c'];

const looks: Record<Experience, Look> = {
  premium: {
    hand: 'lit',
    materials: {
      gold: ['#fff0b4', '#d79c36', '#6e410f'], star: ['#fff3b0', '#ffc83c', '#d4801a'], wood: ['#a5683a', '#6b3b1d', '#2c150a'], maple: ['#ffeac0', '#dcb274', '#8a5a2a'],
      paper: ['#fffaee', '#eddfc0', '#a98f66'], dark: ['#5a463a', '#2a1c15', '#0d0705'], hot: ['#ee7a5c', '#b0322b', '#561111'],
      cool: ['#8cc6e2', '#2f78a8', '#113650'], leaf: ['#7cc389', '#2c7a4a', '#0f3a22'], hole: ['#241811', '#0c0705', '#040202'],
    },
    cloth: {
      career: ['#38a56c', '#1a6a43', '#0b3422'], online: ['#4391c4', '#1d5f8d', '#0b2d48'], challenges: ['#c04a62', '#862740', '#3f0f1e'],
      training: ['#2fae98', '#14705f', '#083a31'], rush: ['#8f62b4', '#583274', '#28123a'],
    },
    sky: same(['#6b4226', '#3a2113', '#1a0e07']), floor: ['#5b3820', '#331d10', '#150b06'],
    accent: { career: '#ffd98a', online: '#a9dcec', challenges: '#ffd98a', training: '#fff1cf', rush: '#ffb45c' },
    balls: litBalls, line: '#1a0d06', light: '#fff6df', deep: '#0a0503',
  },
  cartoon: {
    hand: 'ink',
    materials: {
      gold: ['#fff0a0', '#ffd23f', '#f59e2e'], star: ['#fff0a0', '#ffd23f', '#f59e2e'], wood: ['#ffb866', '#f08a3c', '#c2603a'], maple: ['#fff3cf', '#ffdf9a', '#f0b860'],
      paper: ['#ffffff', '#fffdf5', '#d9d3f0'], dark: ['#6a56b8', '#43357f', '#2c1f66'], hot: ['#ff8f9a', '#ff4d5e', '#d02c48'],
      cool: ['#8fdcff', '#3b9cf5', '#2468c8'], leaf: ['#8fe070', '#4cc25a', '#2f9a47'], hole: ['#33255c', '#241663', '#1b0f52'],
    },
    cloth: {
      career: ['#ff8f9a', '#ff4d5e', '#d02c48'], online: ['#7fe0a0', '#37b264', '#23854a'], challenges: ['#6fdcea', '#27a9bd', '#1a7f92'],
      training: ['#7fe0a0', '#37b264', '#23854a'], rush: ['#a78bff', '#7550e0', '#5233ac'],
    },
    sky: {
      career: ['#a9e6ff', '#6fd3ff', '#3fb4ee'], online: ['#c9a8ff', '#a878f8', '#8a56e0'], challenges: ['#ffc48a', '#ff9f4a', '#ef7f2c'],
      training: ['#fff0a8', '#ffdc66', '#f7be3a'], rush: ['#ffa8c8', '#ff76a4', '#ea4f86'],
    },
    floor: ['#8fe070', '#5cc95e', '#39ad50'],
    accent: { career: '#fff3b0', online: '#ffd23f', challenges: '#fff3b0', training: '#ffffff', rush: '#ffd23f' },
    balls: ['#fffdf5', '#ffd23f', '#3b8cf0', '#ff4d5e', '#9a5cf0', '#ff9233', '#2fbf71', '#c2456b', '#33255c'],
    line: '#1b0f52', light: '#ffffff', deep: '#1b0f52',
  },
  neon: {
    hand: 'glow',
    materials: {
      gold: ['#f2c879', '#8a6c44', '#4a3b3e'], star: ['#f7dfae', '#d0a862', '#8a6a4c'], wood: ['#a99be0', '#393a66', '#23264a'], maple: ['#dfe3f2', '#6a7090', '#3a4166'],
      paper: ['#dfe6f2', '#8d97b8', '#4a5276'], dark: ['#7f8ab8', '#232845', '#171b2e'], hot: ['#e79ac6', '#6b3f62', '#3b2744'],
      cool: ['#7fd3e3', '#2f5d74', '#1d3850'], leaf: ['#9be3b4', '#356a5a', '#1f4146'], hole: ['#0f1122', '#0c0e1b', '#0a0c18'],
    },
    cloth: {
      career: ['#d9b27c', '#54424a', '#2a2740'], online: ['#6fb9ca', '#234a62', '#172a44'], challenges: ['#cf8cb8', '#4c3158', '#291f40'],
      training: ['#8ccba6', '#24504f', '#182f3c'], rush: ['#ada0e6', '#3b3872', '#22224a'],
    },
    sky: same(['#0f1122', '#191b38', '#2b2752']), floor: ['#2c3560', '#171b34', '#10132a'],
    accent: { career: '#f2c879', online: '#7fd3e3', challenges: '#e79ac6', training: '#9be3b4', rush: '#c3b6ff' },
    balls: ['#e2e7f2', '#d9b75c', '#5b8ad4', '#d2626e', '#9076cc', '#d68c58', '#4fa884', '#a8546a', '#1b2036'],
    line: '#bfe3ec', light: '#e6eaf4', deep: '#0a0c18',
  },
  arena: {
    hand: 'lit',
    materials: {
      gold: ['#fff4c2', '#e6b43c', '#7d5312'], star: ['#fff6c4', '#ffd044', '#d98a1c'], wood: ['#56616f', '#262d37', '#0c0f14'], maple: ['#fff0d2', '#dcb987', '#7f6240'],
      paper: ['#ffffff', '#dfe6ef', '#8c99ab'], dark: ['#5b6a80', '#232e3f', '#0a0f18'], hot: ['#ff7a78', '#d0202f', '#650b16'],
      cool: ['#9cd0ff', '#2f86d6', '#0f3a68'], leaf: ['#7fdba4', '#1f8f5c', '#0b4129'], hole: ['#1a1e26', '#07090d', '#020304'],
    },
    cloth: {
      career: ['#e0404c', '#a81826', '#4a0911'], online: ['#2fb3b8', '#107680', '#06373f'], challenges: ['#35b07a', '#167a4e', '#083a26'],
      training: ['#3f9ae6', '#1873be', '#0b3a68'], rush: ['#6a6fe0', '#383da0', '#171a52'],
    },
    sky: same(['#0a1120', '#14233c', '#223c60']), floor: ['#2b3f5c', '#131f31', '#070c15'],
    accent: { career: '#ffd866', online: '#7fe6ea', challenges: '#ffd866', training: '#e8f2ff', rush: '#ff7a78' },
    balls: litBalls, line: '#05080e', light: '#ffffff', deep: '#03060b',
  },
};

type Point = readonly [x: number, y: number];
const f = (value: number) => String(+value.toFixed(1));
const path = (d: string) => '<path d="' + d + '"';
const disc = (x: number, y: number, rx: number, ry = rx) => '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(rx) + '" ry="' + f(ry) + '"';
const place = (x: number, y: number, size: number, turn: number, body: string) =>
  '<g transform="translate(' + f(x) + ' ' + f(y) + ')' + (turn ? ' rotate(' + f(turn) + ')' : '') + (size === 1 ? '' : ' scale(' + +size.toFixed(3) + ')') + '">' + body + '</g>';
const starPath = 'M0-14 4.1-5 14-4 6.6 2.8 8.7 12.6 0 7.6-8.7 12.6-6.6 2.8-14-4-4.1-5Z';

/** A band that follows a chain of cubic curves and widens towards the viewer; `lie` flattens it onto the floor. */
function ribbon(points: readonly Point[], from: number, to: number, lie = 1) {
  const left: Point[] = [], right: Point[] = [], steps = 12;
  const curves = (points.length - 1) / 3;
  for (let curve = 0; curve < curves; curve++) {
    const [a, b, c, d] = points.slice(curve * 3, curve * 3 + 4);
    for (let step = curve ? 1 : 0; step <= steps; step++) {
      const t = step / steps, u = 1 - t;
      const at = (i: 0 | 1) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i];
      const slope = (i: 0 | 1) => u * u * (b[i] - a[i]) + 2 * u * t * (c[i] - b[i]) + t * t * (d[i] - c[i]);
      const dx = slope(0), dy = slope(1) / lie, long = Math.hypot(dx, dy) || 1;
      const half = (from + (to - from) * ((curve + t) / curves) ** 2) / 2;
      left.push([at(0) - dy / long * half, at(1) + dx / long * half * lie]);
      right.unshift([at(0) + dy / long * half, at(1) - dx / long * half * lie]);
    }
  }
  // Each edge is a run of short curves through the midpoints, so a few steps still come out smooth.
  const edge = (side: Point[]) => side.map(([x, y], i) => {
    const next = side[i + 1], here = f(x) + ' ' + f(y);
    return !i ? here : next ? 'Q' + here + ' ' + f((x + next[0]) / 2) + ' ' + f((y + next[1]) / 2) : 'L' + here;
  }).join('');
  return 'M' + edge(left) + 'L' + edge(right) + 'Z';
}

// Ball numbers are strokes, not text, so they need no font and never reach a screen reader or the translator.
const digits: Record<number, string> = {
  1: 'M-4-6 1-10V10', 2: 'M-6-5C-5-12 6-12 6-4 6 1-3 4-6 10H7', 3: 'M-6-8C0-13 6-9 6-5S1 0-1 0C3 0 7 1 7 5.5S-1 13-7 7.5',
  5: 'M6-10H-4L-5-1.5C0-5 7-3 7 3.5S-2 13-7 7.5', 8: 'M0-10.6a4.8 4.8 0 1 1-.1 0ZM0-.9a5.8 5.8 0 1 1-.1 0Z', 9: 'M6-4.5A5.8 5.8 0 1 1 5.9-5.6ZM6-5C6.5 3 3 10-3 11',
};

type Stop = readonly [offset: number, color: string, opacity?: number];

/** The painter for one picture: the world's hand, its colours for this mode, and the gradients used so far. */
function studio(world: Experience, id: ModeArtId, uid: string) {
  const look = looks[world], { hand, materials, light, deep, line } = look;
  const cloth = look.cloth[id], sky = look.sky[id], accent = look.accent[id];
  const lit = hand === 'lit', ink = hand === 'ink', glowing = hand === 'glow';
  // Every ball, and the globe, is drawn 50 units in radius, so one clip serves them all.
  const clip = uid + '-round';
  const defs = new Map([['round', '<clipPath id="' + clip + '"><circle r="50"/></clipPath>']]);
  const stops = (list: readonly Stop[]) => list.map(([offset, color, opacity]) =>
    '<stop offset="' + offset + '" stop-color="' + color + '"' + (opacity === undefined ? '' : ' stop-opacity="' + opacity + '"') + '/>').join('');
  const linear = (key: string, list: readonly Stop[], axis = 'x2="0" y2="1"') => {
    defs.set(key, '<linearGradient id="' + uid + '-' + key + '" ' + axis + '>' + stops(list) + '</linearGradient>');
    return 'url(#' + uid + '-' + key + ')';
  };
  const radial = (key: string, list: readonly Stop[], shape = '') => {
    defs.set(key, '<radialGradient id="' + uid + '-' + key + '"' + shape + '>' + stops(list) + '</radialGradient>');
    return 'url(#' + uid + '-' + key + ')';
  };
  const tones = { ...materials, cloth, cushion: [cloth[0], glowing ? cloth[1] : cloth[0], cloth[1]] as Tone, floor: look.floor };
  type Name = keyof typeof tones;

  /** One solid thing. `round` shades it across like a cylinder instead of from the top down. */
  const solid = (shape: string, name: Name, weight = 1, round?: 'x' | 'y') => {
    const [hi, mid, lo] = tones[name];
    if (ink) return shape + ' fill="' + mid + '"' + (weight ? ' stroke="' + line + '" stroke-width="' + f(3.4 * weight) + '"' : '') + '/>';
    if (glowing) {
      const fill = shape + ' fill="' + linear('t-' + name, [[0, mid], [1, lo]]) + '"/>';
      return weight ? shape + ' fill="none" stroke="' + hi + '" stroke-opacity=".2" stroke-width="' + f(5 * weight) + '"/>' + fill +
        shape + ' fill="none" stroke="' + hi + '" stroke-width="' + f(1.4 * weight) + '"/>' : fill;
    }
    const fill = round
      ? linear('r-' + name + round, [[0, lo], [.2, mid], [.36, hi], [.52, mid], [.8, lo], [.92, mid], [1, lo]], round === 'x' ? 'x2="1" y2="0"' : undefined)
      : linear('t-' + name, [[0, hi], [.4, mid], [1, lo]]);
    return shape + ' fill="' + fill + '"' + (weight ? ' stroke="' + lo + '" stroke-width="' + f(.8 * weight) + '"' : '') + '/>';
  };
  /** A bent rod: handles, wires, frames. */
  const tube = (d: string, name: Name, width: number) => {
    const [hi, mid, lo] = tones[name], rod = (color: string, wide: number, extra = '') => path(d) + ' fill="none" stroke="' + color + '" stroke-width="' + f(wide) + '"' + extra + '/>';
    return ink ? rod(line, width + 6) + rod(mid, width) : glowing ? rod(hi, width + 3, ' stroke-opacity=".2"') + rod(lo, width) + rod(hi, 1.6)
      : rod(lo, width + 1) + rod(mid, width - .5) + rod(hi, width * .3);
  };
  /** Soft light, or nothing where the hand is flat. */
  const glow = (x: number, y: number, rx: number, ry: number, color: string, strength: number) =>
    ink ? '' : disc(x, y, rx, ry) + ' fill="' + radial('g' + color.slice(1) + Math.round(strength * 100), [[0, color, strength], [.45, color, +(strength * .4).toFixed(2)], [1, color, 0]]) + '"/>';
  const shadow = (x: number, y: number, rx: number, ry: number) =>
    lit ? disc(x, y, rx * 1.15, ry * 1.15) + ' fill="' + radial('shadow', [[0, deep, .75], [.6, deep, .5], [1, deep, 0]]) + '"/>' : disc(x, y, rx, ry) + ' fill="' + deep + '" fill-opacity="' + (ink ? .24 : .55) + '"/>';
  const stroke = (d: string, color: string, width: number, opacity = 1, extra = '') =>
    path(d) + ' fill="none" stroke="' + color + '" stroke-width="' + f(width) + '"' + (opacity < 1 ? ' stroke-opacity="' + opacity + '"' : '') + extra + '/>';

  /** `above` puts the shadow under a ball seen from overhead; otherwise it falls on the cloth in front. */
  const ball = (x: number, y: number, r: number, n: number, options: { above?: boolean; turn?: number; shade?: boolean } = {}) => {
    const { above = false, turn = 0, shade = true } = options, color = look.balls[n > 8 ? n - 8 : n], size = r / 50;
    const white = look.balls[0];
    const band = n > 8 ? '<path d="M-52-23Q0-38 52-23V25Q0 40-52 25Z" fill="' + color + '"/>' : '';
    const number = digits[n] ? '<circle r="21" fill="' + white + '"/>' + stroke(digits[n], ink ? line : lit ? '#161a22' : '#1b2036', 4.4) : '';
    const mark = place(-4, 3, 1, turn, band + number);
    const crescent = 'M34-37A50 50 0 1 1-37 34 62 62 0 0 0 34-37Z';
    const skin = lit
      ? '<circle r="50" fill="' + radial('resin', [[0, '#ffffff', .5], [.3, '#ffffff', .06], [.6, deep, .06], [.85, deep, .42], [1, deep, .74]], ' cx=".36" cy=".28" r=".78"') + '"/>' +
        '<circle r="50" fill="' + radial('bounce', [[0, cloth[0], .7], [1, cloth[0], 0]], ' cx=".62" cy="1" r=".42"') + '"/>' +
        '<ellipse cx="-17" cy="-25" rx="17" ry="10" transform="rotate(-32 -17 -25)" fill="' + radial('spec', [[0, '#ffffff', .95], [.45, '#ffffff', .7], [1, '#ffffff', 0]]) + '"/>' +
        // The club's balls mirror a hanging lamp, the arena's a bank of floodlights.
        (world === 'arena' ? stroke('M-29-17h0M-20-24h0M-10-29h0', '#ffffff', 6) : stroke('M-28-15Q-22-28-7-33', '#fff6df', 4, .9))
      : path(crescent) + ' fill="' + deep + '" fill-opacity="' + (ink ? .22 : .4) + '"/>' +
        (ink ? '<ellipse cx="-20" cy="-25" rx="13" ry="8" transform="rotate(-38 -20 -25)" fill="' + light + '"/><circle cx="-34" cy="-8" r="4" fill="' + light + '"/>'
          : stroke('M-36-8Q-33-30-10-37', light, 4.5, .75));
    const edge = ink ? '<circle r="50" fill="none" stroke="' + line + '" stroke-width="' + f(3.2 / size) + '"/>'
      : glowing ? '<circle r="50" fill="none" stroke="' + (n === 8 ? accent : n ? color : line) + '" stroke-width="' + f(1.4 / size) + '"/>' : '';
    return (glowing ? glow(x, y, r * 1.9, r * 1.9, n === 8 ? accent : n ? color : line, .38) : '') +
      (shade ? above ? shadow(x + r * .2, y + r * .3, r * 1.1, r * 1.1) : shadow(x + r * .22, y + r * .86, r * 1.12, r * .36) : '') +
      place(x, y, size, 0, '<g clip-path="url(#' + clip + ')"><circle r="50" fill="' + (n > 8 ? white : color) + '"/>' + mark + skin + '</g>' + edge);
  };

  /** A cue from its butt to its tip, `w` thick at the butt. */
  const cue = (butt: Point, tip: Point, w: number, sleeve: Name = 'hot') => {
    const long = Math.hypot(tip[0] - butt[0], tip[1] - butt[1]);
    const half = (t: number) => w / 2 * (1 - .56 * t);
    const part = (a: number, b: number, name: Name, weight = 1) =>
      solid(path('M' + f(a * long) + ' ' + f(-half(a)) + 'L' + f(b * long) + ' ' + f(-half(b)) + 'V' + f(half(b)) + 'L' + f(a * long) + ' ' + f(half(a)) + 'Z'), name, weight, 'y');
    const spear = (side: 1 | -1) => 'M' + f(.3 * long) + ' ' + f(side * half(.3) * .8) + 'L' + f(.42 * long) + ' ' + f(side * half(.42) * .5) + 'L' + f(.3 * long) + ' ' + f(side * half(.3) * .1) + 'Z';
    const body = part(0, .025, 'paper') + part(.025, .15, sleeve) + part(.15, .165, 'gold') + part(.165, .285, 'dark') + part(.285, .3, 'gold') + part(.3, .46, 'wood') +
      path(spear(1) + spear(-1)) + ' fill="' + (glowing ? accent : materials.gold[1]) + '"/>' + part(.46, .478, 'gold') + part(.478, .955, 'maple') + part(.955, .984, 'paper') + part(.984, 1, 'cool') +
      (ink ? stroke('M' + f(.5 * long) + ' ' + f(-half(.5) * .3) + 'H' + f(.92 * long), light, w * .12) : '');
    return place(butt[0], butt[1], 1, Math.atan2(tip[1] - butt[1], tip[0] - butt[0]) * 180 / Math.PI, body);
  };

  const star = (x: number, y: number, size: number, turn = 0) => (glowing ? glow(x, y, 26 * size, 26 * size, materials.gold[0], .4) : lit ? glow(x, y, 24 * size, 24 * size, materials.gold[0], .45) : '') +
    place(x, y, size, turn, solid(path(starPath), 'star', 1 / Math.sqrt(size)) + (glowing ? '' : ink ? stroke('M-7.5-1.6-3.6-2.1', light, 2.4) : path('M0-14V0L-14-4-4.1-5ZM0 0-8.7 12.6-6.6 2.8ZM0 0 8.7 12.6 0 7.6ZM0 0 14-4 6.6 2.8ZM0 0 4.1-5 0-14Z') + ' fill="' + light + '" fill-opacity=".32"/>'));

  /** Only Toon Town's things have faces. */
  const face = (x: number, y: number, size: number, mood: 'glad' | 'cross' | 'busy' = 'glad') => ink ? place(x, y, size, 0,
    '<g fill="#ffffff" stroke="' + line + '" stroke-width="1.6"><ellipse cx="-8" rx="5.4" ry="7"/><ellipse cx="8" rx="5.4" ry="7"/></g><g fill="' + line + '"><circle cx="-6.6" cy="1" r="2.8"/><circle cx="6.6" cy="1" r="2.8"/></g>' +
    (mood === 'cross' ? stroke('M-15-9-3-4M15-9 3-4', line, 3.4) : mood === 'busy' ? path('M-5 11h10v5q-5 4-10 0Z') + ' fill="' + line + '"/>' : path('M-8 10Q0 14 8 10 5 20 0 20T-8 10Z') + ' fill="' + line + '"/>')) : '';

  const pocket = (x: number, y: number, rx: number, ry: number, rim: Name = 'gold') =>
    solid(disc(x, y, rx, ry), rim, 1) + (lit ? disc(x, y + ry * .06, rx * .84, ry * .8) + ' fill="' + deep + '"/>' : '') +
    disc(x, y + ry * .06, rx * .8, ry * .76) + ' fill="' + (lit ? linear('hole', [[0, '#000000'], [.6, materials.hole[1]], [1, materials.hole[0]]]) : materials.hole[ink ? 2 : 1]) + '"/>';

  /** Who meets whom: the medal between the two, its letters drawn like the ball numbers. */
  const versus = (x: number, y: number, size: number) => place(x, y, size, 0, (ink ? '' : shadow(1, 4, 25, 25)) + solid(disc(0, 0, 23), 'gold') + solid(disc(0, 0, 18.5), 'dark', .7) +
    stroke('M-13-7.5-7.5 7.5-2-7.5M12.5-5.5C10-9 3-8.6 3-4 3 1 12.6-1 12.6 4 12.6 8.6 5 9 2.4 5', ink ? light : materials.gold[0], 4));

  const lamp = (x: number, y: number, size: number, reach: number) => place(x, y, size, 0,
    path('M-24 2H24L58 ' + reach + 'H-58Z') + ' fill="' + linear('cone', [[0, '#ffe6ac', .42], [1, '#ffe6ac', 0]]) + '"/>' +
    stroke('M0-20V-120', '#120904', 2.4) + solid(path('M-5-26H5V-17H-5Z'), 'gold', .6, 'x') +
    solid(path('M-27 0C-25-15-11-20 0-20S25-15 27 0Z'), 'leaf', .8) + path('M-20-3C-18-12-10-16-3-17-10-12-12-8-13-3Z') + ' fill="#ffffff" fill-opacity=".4"/>' +
    solid(path('M-28-2H28V2H-28Z'), 'gold', .5, 'x') + glow(0, 4, 40, 15, '#fff0c0', .95));

  /** The world around the scene: its room down to `horizon`, and the light gathered at one point. */
  const backdrop = (horizon: number, at: Point) => {
    const wall = '<path d="M0 0H320V200H0Z" fill="' + (ink ? sky[1] : linear('wall', [[0, sky[0]], [.6, sky[1]], [1, sky[2]]], 'gradientUnits="userSpaceOnUse" x2="0" y2="' + horizon + '"')) + '"/>';
    const ground = path('M0 ' + horizon + 'H320V200H0Z');
    if (ink) {
      let rays = '';
      for (let i = 0; i < 14; i++) {
        const a = i * Math.PI / 7 + .1, spread = Math.PI / 14, end = (angle: number) => f(at[0] + Math.cos(angle) * 380) + ' ' + f(at[1] + Math.sin(angle) * 380);
        rays += 'M' + f(at[0]) + ' ' + f(at[1]) + 'L' + end(a) + 'L' + end(a + spread) + 'Z';
      }
      return wall + path(rays) + ' fill="' + sky[0] + '"/>';
    }
    if (glowing) {
      let floor = '';
      for (let i = -9; i <= 9; i++) floor += 'M' + f(at[0] + i * 9) + ' ' + horizon + 'L' + f(at[0] + i * 62) + ' 200';
      for (const step of [.05, .14, .28, .48, .75]) floor += 'M0 ' + f(horizon + (200 - horizon) * step) + 'H320';
      const bars = [0, .22, .42, .6, .76].map((t, i) => {
        // Each bar is cut to the width of the sun at its height.
        const y = 6 + t * 58, half = Math.sqrt(58 * 58 - y * y) + 1;
        return 'M' + f(at[0] - half) + ' ' + f(at[1] + y) + 'h' + f(half * 2) + 'v' + f(2 + i * 1.3) + 'h' + f(-half * 2) + 'Z';
      }).join('');
      return wall + stroke('M22 22h0M70 48h0M112 16h0M206 26h0M250 54h0M298 18h0M284 92h0M34 88h0', light, 2, .5) + glow(at[0], at[1], 130, 100, accent, .3) +
        disc(at[0], at[1], 58) + ' fill="' + linear('sun', [[0, accent, .62], [1, '#a06a9e', .3]]) + '"/>' + path(bars) + ' fill="' + sky[1] + '"/>' +
        ground + ' fill="' + linear('ground', [[0, look.floor[1]], [1, look.floor[2]]]) + '"/>' + stroke(floor, accent, 1, .26) + stroke('M0 ' + horizon + 'H320', accent, 1.4, .7);
    }
    const floor = ground + ' fill="' + linear('ground', [[0, look.floor[0]], [.35, look.floor[1]], [1, look.floor[2]]]) + '"/>';
    if (world === 'premium') {
      let panels = '';
      for (let i = 0; i < 6; i++) panels += 'M' + (i * 62 - 20) + ' 10h50v' + (horizon - 42) + 'h-50Z';
      const planks = [-7, -5, -3.4, -2, -.7, .7, 2, 3.4, 5, 7].map(i => 'M' + f(160 + i * 26) + ' ' + horizon + 'L' + f(160 + i * 62) + ' 200').join('');
      return wall + stroke(panels, '#140a05', 3, .65) + stroke(panels, '#d79c5a', .8, .5, ' transform="translate(1.4 1.6)"') +
        solid(path('M0 ' + (horizon - 22) + 'H320v5H0Z'), 'wood', .6) + floor + stroke(planks, '#0d0603', 1.2, .5) + solid(path('M0 ' + (horizon - 5) + 'H320v6H0Z'), 'wood', .6) +
        glow(at[0], at[1], 190, 130, '#ffcf80', .55);
    }
    // Pro Arena: the crowd in the dark, the sponsor ribbon and the floodlights.
    let seed = 7;
    const next = () => { seed = (seed * 73 + 41) % 1009; return seed / 1009; };
    const crowd = ['', '', ''];
    for (let i = 0; i < 150; i++) crowd[i % 3] += 'M' + f(next() * 320) + ' ' + f(horizon - 14 - Math.floor(i / 25) * 9 - next() * 3) + 'h0';
    const bank = (x: number, lean: number) => place(x, 13, 1, lean, path('M-24-5H24L76 190H-76Z') + ' fill="' + linear('beam', [[0, '#dcecff', .34], [1, '#dcecff', 0]]) + '"/>' +
      '<rect x="-25" y="-9" width="50" height="17" rx="2" fill="#0a0f18"/>' + glow(0, 0, 58, 34, '#dcecff', .8) + stroke('M-18-4h0M-6-4h0M6-4h0M18-4h0M-18 4h0M-6 4h0M6 4h0M18 4h0', '#ffffff', 6.4));
    return wall + stroke(crowd[0], '#6f8cb4', 5, .45) + stroke(crowd[1], '#c9d3e0', 4.4, .3) + stroke(crowd[2], accent, 4.4, .28) + floor +
      path('M0 ' + (horizon - 9) + 'H320v9H0Z') + ' fill="' + cloth[1] + '"/>' + stroke('M8 ' + (horizon - 4.5) + 'H320', accent, 2.4, .8, ' stroke-dasharray="26 12 5 12"') +
      glow(at[0], at[1], 170, 110, '#bfe0ff', .4) + bank(46, -28) + bank(274, 28);
  };
  /** The floor seen from straight above, for a table drawn in plan. */
  const overhead = () => {
    if (ink) return backdrop(200, [160, 100]);
    const lines = Array.from({ length: 11 }, (_, i) => 'M' + i * 32 + ' 0V200').join('') + (glowing ? 'M0 20H320M0 52H320M0 84H320M0 116H320M0 148H320M0 180H320' : 'M0 70h32M32 130h32M288 60h32M256 178h32M96 8h32M160 192h32M224 6h32');
    return path('M0 0H320V200H0Z') + ' fill="' + linear('ground', [[0, look.floor[0]], [1, look.floor[1]]]) + '"/>' + stroke(lines, glowing ? accent : deep, 1.4, glowing ? .2 : .5) + glow(160, 80, 220, 150, glowing ? accent : world === 'arena' ? '#bfe0ff' : '#ffcf80', .35);
  };
  /** A cube of chalk. */
  const chalk = (x: number, y: number, size: number) => place(x, y, size, 0, shadow(3, 9, 15, 5) + solid(path('M-12-5 0 0V13L-12 7Z'), 'cool', .8) + solid(path('M12-5 0 0V13L12 7Z'), 'cool', .8) + solid(path('M0-11 12-5 0 0-12-5Z'), 'paper', .8) + disc(0, -5.4, 5, 2.3) + ' fill="' + materials.cool[1] + '"/>');
  /** The corners fall away into the dark. A flat hand has no vignette. */
  const vignette = () => ink ? '' : '<path d="M0 0H320V200H0Z" fill="' + radial('vignette', [[0, deep, 0], [.62, deep, 0], [1, deep, .62]], ' cy=".46" r=".74"') + '"/>';
  /** The gradients used so far. */
  const paint = () => '<defs>' + [...defs.values()].join('') + '</defs>';
  const finish = (body: string) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">' +
    paint() + body + '</svg>';
  return { look, world, uid, paint, clip, lit, ink, glowing, cloth, accent, materials, light, deep, line, linear, radial, solid, tube, glow, shadow, stroke, ball, cue, star, face, pocket, versus, lamp, chalk, backdrop, overhead, vignette, finish };
}
type Studio = ReturnType<typeof studio>;

const nearRail = (s: Studio) => s.solid(path('M-10 158H330V210H-10Z'), 'wood') + s.solid(path('M-10 166H330V210H-10Z'), 'cushion') + s.solid(path('M-10 173H330V210H-10Z'), 'cloth', .6);
/** The near rail of the table the two meet at, with the cue ball and the black waiting on it. */
const table = (s: Studio) => nearRail(s) +
  s.ball(143, 173, 13, 0) + s.ball(177, 173, 13, 8);

/** Everyone who plays online: a globe, with a pin wherever somebody is waiting for a game. */
function globe(s: Studio) {
  const land = (d: string) => path(d) + ' fill="' + (s.lit ? s.linear('land', [[0, s.materials.leaf[0]], [1, s.materials.leaf[1]]]) : s.materials.leaf[s.ink ? 1 : 0]) + '"' + (s.ink ? ' stroke="' + s.line + '" stroke-width="2"' : ' stroke="' + s.materials.leaf[s.lit ? 1 : 0] + '" stroke-width="2.4"' + (s.glowing ? ' opacity=".5"' : '')) + '/>';
  const pin = (x: number, y: number, name: Material) => place(x, y, .95, 0, disc(0, 0, 5, 2) + ' fill="' + s.deep + '" fill-opacity=".5"/>' +
    s.solid(path('M0 0C-3-8-11-13-11-21A11 11 0 1 1 11-21C11-13 3-8 0 0Z'), name) + disc(0, -21, 4.4) + ' fill="' + (s.ink ? s.light : s.materials.paper[0]) + '"/>');
  return place(89, 75, 1.1, 0, s.glow(0, 0, 82, 82, s.accent, .6) +
    s.solid(disc(0, 0, 50), 'cool') + '<g clip-path="url(#' + s.clip + ')">' +
    s.stroke('M-50 0H50M-44-24H44M-44 24H44M0-50V50M0-50C-34-30-34 30 0 50M0-50C34-30 34 30 0 50', s.light, .9, .35) +
    land('M-42-18-38-32C-30-44-14-48-6-43L-2-36-11-30-6-24-14-18-16-10-22-12-26-6-20-2-22 0-32-10Z') + land('M-20 3-10 2 1 10-4 20-10 28-14 40-19 36-20 22-27 12Z') + land('M1-47 10-48 7-40 2-38Z') +
    land('M17-33 26-41 37-34 46-22 31-19 24-22 16-17 13-23 20-27Z') + land('M13-13 26-16 39-12 46 0 40 8 36 22 30 29 26 16 22 6 12 4 8-6Z') + '</g>' +
    (s.lit ? disc(0, 0, 50) + ' fill="' + s.radial('air', [[0, '#ffffff', .4], [.35, '#ffffff', .05], [.7, s.deep, .16], [1, s.deep, .7]], ' cx=".36" cy=".26" r=".8"') + '"/>' + s.stroke('M-42-24A48 48 0 0 1 12-47', '#ffffff', 2, .7)
      : path('M34-37A50 50 0 1 1-37 34 62 62 0 0 0 34-37Z') + ' fill="' + s.deep + '" fill-opacity="' + (s.ink ? .2 : .35) + '"/>')) +
    pin(65, 53, 'star') + pin(112, 61, 'hot') + pin(87, 101, 'leaf');
}

/** The key of the globe, as robotAvatar is the robot's. */
const world = 'globe';
/** Whoever has a place on a card, drawn: `standing.width` by `standing.height`, with all the paint it needs. In Toon Town an ink line goes
    round a portrait, as round everything there. */
export function standIn(key: string, experience: Experience, uid: string): string {
  if (key === world) { const s = studio(experience, 'online', uid), body = globe(s); return s.paint() + body; }
  const art = avatarCutout(key, experience, uid), at = (more = '') => '<g transform="translate(' + (standing.width - standing.height) / 2 + ' 0) scale(' + standing.height / 100 + ')"' + more + '>';
  return experience === 'cartoon' ? at(' stroke="' + looks.cartoon.line + '" stroke-width="4.6"') + art + '</g>' + at() + art + '</g>' : at() + art + '</g>';
}
const shadows: Record<string, string> = {
  [world]: '<circle cx="90" cy="75" r="51"/>',
  [robotAvatar]: '<path d="M62 44C62 24 72 18 90 18S118 24 118 44V70C118 88 108 95 90 95S62 88 62 70ZM80 92H100V108H80ZM40 150C38 124 52 108 78 104H102C128 108 142 124 140 150Z"/>',
};
const somebody = '<path d="M90 16C112 16 119 34 117 56 116 78 104 96 90 96S64 78 63 56C61 34 68 16 90 16ZM22 150C20 122 38 112 70 106 76 102 77 96 77 84H103C103 96 104 102 110 106H104C142 110 160 122 158 150Z"/>';
/** The place of somebody on a card, round `x`. The page finds it by its marks (people/page.ts). */
const stands = (s: Studio, key: string, x: number) => {
  const at = ' transform="translate(' + (x - standing.width / 2) + ' 9)"';
  return s.ink ? '<g' + at + '>' + standIn(key, s.world, s.uid + '-' + key) + '</g>'
    : '<g data-person="' + key + '" data-use="card"' + at + '><g fill="' + s.deep + '" fill-opacity=".55">' + (shadows[key] ?? somebody) + '</g></g>';
};

// You against the computer: the player, on the left as on the scoreboard, and the robot.
function career(s: Studio, you: string) {
  return s.backdrop(150, [160, 62]) + (s.world === 'premium' ? s.lamp(40, 30, .8, 130) + s.lamp(280, 30, .8, 130) : '') +
    s.cue([34, 214], [58, 14], 11, 'hot') + s.cue([286, 214], [262, 14], 11, 'cool') + stands(s, you, 108) + stands(s, robotAvatar, 210) + table(s) + s.versus(160, 134, 1);
}

// You against the world.
function online(s: Studio, you: string) {
  return s.backdrop(150, [160, 72]) + s.cue([34, 214], [58, 14], 11, 'hot') + stands(s, world, 204) + stands(s, you, 108) + table(s) + s.versus(160, 134, 1);
}

// A curling cue ball: round the black, onto a ball hanging in the jaws of the corner pocket, three stars for it.
function challenges(s: Studio) {
  const bend: Point[] = [[62, 158], [62, 82], [134, 74], [208, 108]];
  const trail = s.linear('trail', [[0, s.accent, s.ink ? .8 : 0], [.1, s.accent, s.ink ? .8 : .06], [.5, s.accent, s.ink ? 1 : .7], [1, s.light, 1]], 'x2="1" y2="0"');
  return s.backdrop(54, [130, 26]) +
    s.solid(path('M-10 54H330V210H-10Z'), 'cloth') + s.glow(150, 124, 160, 70, s.cloth[0], .6) +
    s.solid(path('M-10 42H330V58H-10Z'), 'wood') + s.solid(path('M-10 56H224L238 72H-10Z'), 'cushion') +
    s.solid(path('M304 58H340V210H372L304 90Z'), 'wood') + s.solid(path('M294 104 306 88 380 210H350Z'), 'cushion') +
    s.solid(path('M226 58Q232 40 268 40H330V92L306 98Q270 104 244 92Z'), 'gold') + s.pocket(268, 76, 34, 19, 'dark') + s.stroke('M246 50h0M308 50h0', s.ink ? s.line : s.materials.gold[2], 5) +
    path(ribbon(bend, 20, 30, .7)) + ' fill="' + trail + '"' + (s.ink ? ' stroke="' + s.line + '" stroke-width="3"' : '') + '/>' +
    s.stroke('M62 158C62 82 134 74 208 108', s.ink ? s.line : s.light, 2, .8, ' stroke-dasharray="2 8"') +
    disc(62, 158, 13) + ' fill="' + s.accent + '" fill-opacity="' + (s.ink ? 1 : .3) + '" stroke="' + (s.ink ? s.line : s.light) + '" stroke-width="' + (s.ink ? 3 : 2.2) + '"/>' +
    s.cue([-70, 316], [50, 176], 17, 'cool') + s.ball(258, 78, 15, 1) + s.ball(210, 108, 19, 0) + s.ball(142, 138, 36, 8) + s.chalk(262, 162, 1.3) +
    s.star(76, 32, 1.05, -8) + s.star(122, 23, 1.45) + s.star(168, 32, 1.05, 8);
}

// The practice table from above: a ruled aim line through a ghost ball, and rings where the cue ball should stop.
function training(s: Studio) {
  const sights = [58, 92, 126, 194, 228, 262].map(x => 'M' + x + ' 15h0M' + x + ' 185h0').join('') + 'M15 64h0M15 100h0M15 136h0M305 64h0M305 100h0M305 136h0';
  const ring = (r: number, name: Material) => s.solid(disc(226, 128, r), name, .6);
  return s.overhead() + place(160, 100, .95, -7, '<g transform="translate(-160 -100)">' + '<rect x="14" y="17" width="308" height="188" rx="20" fill="' + s.deep + '" fill-opacity="' + (s.ink ? .24 : .5) + '"/>' +
    s.solid('<rect x="6" y="6" width="308" height="188" rx="18"', 'wood') + s.stroke(sights, s.materials.paper[0], 3.4, .9) +
    s.solid('<rect x="23" y="23" width="274" height="154" rx="4"', 'cushion') + s.solid('<rect x="32" y="32" width="256" height="136" rx="2"', 'cloth', .7) + s.glow(150, 90, 130, 70, s.cloth[0], .6) +
    [[29, 29], [160, 23], [291, 29], [29, 171], [160, 177], [291, 171]].map(([x, y]) => s.pocket(x, y, 14.5, 14.5)).join('') +
    s.stroke('M92 34V166', s.light, 1.4, .45) + ring(32, 'paper') + ring(23, 'hot') + ring(14, 'paper') + ring(6, 'hot') +
    s.stroke('M88 134 182 80.5', s.accent, 16, .16) + s.stroke('M88 134 182 80.5M206 70 284 36', s.accent, 2.6, 1, ' stroke-dasharray="7 6"') +
    s.stroke('M182 80.5Q212 98 220 116', s.light, 2, .7, ' stroke-dasharray="1 6"') + s.stroke('M195 80.5a13 13 0 1 1-26 0 13 13 0 1 1 26 0', s.light, 2, .95) +
    s.ball(206, 70, 13.5, 1, { above: true }) + s.ball(88, 134, 13.5, 0, { above: true }) + s.ball(124, 58, 13.5, 3, { above: true }) + s.cue([-90, 235], [73, 142.5], 12) + '</g>');
}

// Against the clock: pockets burning with multipliers, counted in pips, and a stopwatch running out.
function rush(s: Studio) {
  const pips: Record<number, string> = { 2: 'M-5 5h0M5-5h0', 3: 'M-6 6h0M0 0h0M6-6h0', 5: 'M-6-6h0M6-6h0M0 0h0M-6 6h0M6 6h0' };
  const hot = (x: number, y: number, r: number, count: number, name: Material) => {
    const [hi, mid] = s.materials[name], color = s.ink ? mid : hi, up = r * 2.1;
    return s.glow(x, y, r * 2, r, color, .9) + s.pocket(x, y, r, r * .42, name) +
      path('M' + f(x - r * .78) + ' ' + f(y) + 'L' + f(x - r * 1.05) + ' ' + f(y - up) + 'H' + f(x + r * 1.05) + 'L' + f(x + r * .78) + ' ' + f(y) + 'A' + f(r * .78) + ' ' + f(r * .3) + ' 0 0 1 ' + f(x - r * .78) + ' ' + f(y) + 'Z') +
      ' fill="' + s.linear('beam-' + name, [[0, color, 0], [1, color, .8]]) + '"/>' +
      place(x, y - r * 1.15, r / 28, 0, s.stroke('M-23 8v-9M22 14v-12M-19-20v-7M20-16v-9', s.ink ? s.light : hi, 2.6, .85) + s.solid('<circle r="15.5"', name) + s.stroke(pips[count], s.ink ? s.line : s.light, 5.4));
  };
  const spoke = (i: number, from: number) => { const a = i * Math.PI / 6; return 'M' + f(Math.sin(a) * 38) + ' ' + f(Math.cos(a) * 38) + 'L' + f(Math.sin(a) * from) + ' ' + f(Math.cos(a) * from); };
  const ticks = Array.from({ length: 12 }, (_, i) => spoke(i, i % 3 ? 34 : 31)).join(''), hand = s.ink ? s.line : s.deep;
  const watch = place(104, 87, 1.14, -12, s.solid('<rect x="-7" y="-64" width="14" height="14" rx="2"', 'gold', 1, 'x') + s.solid('<rect x="-12" y="-69" width="24" height="9" rx="4"', 'hot', 1, 'x') +
    s.solid('<rect x="-5" y="-62" width="10" height="12" rx="3" transform="rotate(42)"', 'gold', 1, 'x') + s.solid(disc(0, 0, 53), 'gold') + s.solid(disc(0, 0, 44), 'paper') +
    path('M0 0V-40A40 40 0 1 1-34.6-20Z') + ' fill="' + (s.ink ? s.materials.hot[1] : s.linear('spent', [[0, s.materials.hot[0]], [1, s.materials.hot[1]]])) + '" fill-opacity="' + (s.glowing ? .7 : .9) + '"/>' +
    s.stroke(ticks, hand, 3) + '<g transform="rotate(12)">' + s.face(0, 15, .95, 'busy') + '</g>' + s.stroke('M0 0-31-18', hand, 5) + s.solid('<circle r="6"', 'gold') +
    (s.ink ? '' : path('M-36-18A40 40 0 0 1 20-34 60 60 0 0 0-36-18Z') + ' fill="' + s.light + '" fill-opacity=".35"/>'));
  const speed = s.stroke('M-6 44H34M-6 66H22M-6 92H26M-6 116H38', s.ink ? s.light : s.accent, s.ink ? 5 : 3, .75);
  return s.backdrop(110, [104, 84]) + s.solid(path('M-10 210V136L330 66V210Z'), 'wood') + s.solid(path('M-10 210V148L330 77V210Z'), 'cushion') + s.solid(path('M-10 210V160L330 86V210Z'), 'cloth', .6) +
    speed + s.shadow(116, 152, 62, 10) + watch + hot(286, 116, 21, 2, 'leaf') + hot(240, 140, 28, 3, 'cool') + hot(176, 172, 42, 5, 'hot') +
    path('M-10 164 60 160V186L-10 182Z') + ' fill="' + s.linear('dash', [[0, s.light, 0], [1, s.light, .6]], 'x2="1" y2="0"') + '"/>' + s.ball(64, 172, 19, 9, { turn: -14 });
}

const scenes: Record<ModeArtId, (s: Studio, you: string) => string> = { career, online, challenges, training, rush };

/** Which scenes show the player. */
export const showsPlayer = (id: ModeArtId) => id === 'career' || id === 'online';

/** The scene for a mode's card, drawn in one world's style. `uid` keeps its gradients apart from every other picture's; `you` is the
    player's portrait. */
export function modeArt(id: ModeArtId, world: Experience, uid: string, you = 'member-1-tone-2'): string {
  const s = studio(world, id, uid);
  const body = scenes[id](s, you) + s.vignette();
  return s.finish(body);
}

/** The computer at one of its five strengths (0 to 4): the robot, and as many bars lit, from an easy green to a hot red. */
export function opponentArt(level: number, world: Experience, uid: string): string {
  const s = studio(world, 'career', uid), lit = (['leaf', 'leaf', 'star', 'hot', 'hot'] as const)[level];
  const bars = Array.from({ length: 5 }, (_, i) => s.solid('<rect x="' + (184 + i * 23) + '" y="' + (124 - i * 17) + '" width="17" height="' + (26 + i * 17) + '" rx="3"', i > level ? 'dark' : lit)).join('');
  // Cut to the shape of a selection card, with room for the aerial.
  return s.finish(s.backdrop(150, [96, 62]) + stands(s, robotAvatar, 92) + bars + nearRail(s) + s.vignette()).replace('viewBox="0 0 320 200"', 'viewBox="0 8 320 160"');
}
