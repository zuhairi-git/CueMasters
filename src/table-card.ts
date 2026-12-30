// The little tables on the selection cards, seen from above with the baulk end on the left. Every one shows the game it stands for: a challenge
// its own balls and the shot it asks for, a career game its rack, the cue ball where it starts, and who breaks.
import { avatarCutout, robotAvatar } from './avatar-art';
import type { challenges } from './challenges';
import type { Game } from './circuit';
import { experience } from './experience';
import { length, noseInset, poolMarks, snookerMarks, tableSpecs, width, type Ball } from './physics';
import { ballColor, flat } from './svg-ball';
import type { CareerTable } from './table-finishes';
import { world } from './worlds';

type Spot = readonly [x: number, z: number];
type Challenge = typeof challenges[number];

// ---------- What the shot is ----------
const nose = [width / 2 - noseInset, length / 2 - noseInset] as const;
/** The six pockets, near enough for a drawing and for a line to them. */
export const cardPockets: readonly Spot[] = [-1, 1].flatMap(side => [-1, 0, 1].map((end): Spot => [side * (end ? .64 : .655), end * 1.275]));
const between = ([ax, az]: Spot, [bx, bz]: Spot) => Math.hypot(bx - ax, bz - az);
/** How far `spot` is from the line between two others. */
export function clearance(from: Spot, to: Spot, [x, z]: Spot) {
  const dx = to[0] - from[0], dz = to[1] - from[1], along = ((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz || 1), t = Math.max(0, Math.min(1, along));
  return Math.hypot(x - from[0] - t * dx, z - from[1] - t * dz);
}
/** How far a ball struck from `from` has to turn at `ball` to go on to `to`, in radians. */
export function turn(from: Spot, ball: Spot, to: Spot) {
  const [ax, az, bx, bz] = [ball[0] - from[0], ball[1] - from[1], to[0] - ball[0], to[1] - ball[1]];
  return Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1))));
}

/** The shot a challenge asks for: the way of the cue ball, then the way of the ball it sends on; for a clearance, every ball's own way to a pocket. */
export function challengeShot({ kind, layout, game }: Pick<Challenge, 'kind' | 'layout' | 'game'>): { cue: Spot[]; balls: Spot[][] } {
  const ball = tableSpecs[game === 'snooker' ? 'snooker' : 'pool'].ball, at = layout.map(([, x, z]): Spot => [x, z]), start = at[0];
  const spot = (index: number) => at[layout.findIndex(([number]) => number === index)];
  const free = (from: Spot, to: Spot) => at.every(other => other === from || other === to || clearance(from, to, other) >= 2 * ball);
  /** The points a ball can come off a cushion at on its way between two others, away from the pockets. */
  const cushions = (from: Spot, to: Spot, room: number) => [0, 1].flatMap(axis => [-1, 1].flatMap(side => {
    const wall = side * (nose[axis] - ball), other = 1 - axis, near = Math.abs(wall - from[axis]), far = Math.abs(wall - to[axis]);
    const along = from[other] + (to[other] - from[other]) * near / (near + far || 1), touch: Spot = axis ? [along, wall] : [wall, along];
    return cardPockets.some(pocket => between(pocket, touch) < room) || !free(from, touch) || !free(touch, to) ? [] : [touch];
  }));
  const ways: { cue: Spot[]; balls: Spot[][]; cost: number }[] = [], target = spot(1);
  const add = (cue: Spot[], sent: Spot[], bends: number) => ways.push({ cue, balls: sent.length ? [sent] : [], cost: bends + .25 * [...cue, ...sent.slice(1)].reduce((sum, point, i, all) => sum + (i ? between(all[i - 1], point) : 0), 0) });
  const steep = 1.25;
  if (kind === 'clear') {
    const taken: Spot[] = [];
    return { cue: [start], balls: at.slice(1).map(from => {
      const open = cardPockets.filter(pocket => free(from, pocket)).sort((a, b) => between(from, a) + (taken.includes(a) ? .2 : 0) - between(from, b) - (taken.includes(b) ? .2 : 0));
      taken.push(open[0]);
      return [from, open[0]];
    }) };
  }
  if (kind === 'contact') for (const touch of cushions(start, target, .13)) add([start, touch, target], [], 0);
  for (const pocket of kind === 'contact' ? [] : cardPockets) {
    if (kind === 'bank') {
      if (free(start, target)) for (const touch of cushions(target, pocket, .25)) if (turn(start, target, touch) < steep) add([start, target], [target, touch, pocket], turn(start, target, touch));
    } else if (!free(target, pocket)) continue;
    else if (kind === 'kick') { for (const touch of cushions(start, target, .16)) if (turn(touch, target, pocket) < steep) add([start, touch, target], [target, pocket], turn(touch, target, pocket)); }
    else {
      const first = kind === 'combo' ? spot(2) : target, bend = kind === 'combo' ? turn(start, first, target) + turn(first, target, pocket) : turn(start, target, pocket);
      if (free(start, first) && bend < steep) add([start, first], kind === 'combo' ? [first, target, pocket] : [target, pocket], bend);
    }
  }
  const [best] = ways.sort((a, b) => a.cost - b.cost);
  return best ?? { cue: [start], balls: [] };
}

// ---------- How it is drawn ----------
const scale = 104, n = (value: number) => +value.toFixed(1);
const place = ([x, z]: Spot): [number, number] => [n(160 + z * scale), n(80 + x * scale)];
const line = flat?.line ?? '#000', heavy = (weight: number) => n(weight * (flat?.weight ?? 1));
const chalk = flat?.guides[0] ?? '#ffffff', gold = flat?.guides[1] ?? '#ffd98a';
const way = (points: readonly Spot[]) => 'M' + points.map(point => place(point).join(' ')).join('L');

/** A table with `inside` on its cloth. Without a venue it is the world's own. */
function table(inside: string, venue?: CareerTable) {
  const card = world.paint.card, felt = venue?.colors[0] ?? card?.felt ?? '#265e58', accent = venue?.accent ?? card?.accent ?? '#b38662';
  // The rail carries the venue's motif in miniature.
  const mark = (x: number, y: number) => {
    const at = `transform="translate(${x} ${y})" fill="${accent}"`;
    switch (venue?.motif) {
      case 'portholes': return `<circle r="1.8" ${at}/>`;
      case 'bars': return `<rect x="-.8" y="-2.6" width="1.6" height="5.2" ${at}/>`;
      case 'bricks': return `<rect x="-3" y="-1.5" width="6" height="3" ${at}/>`;
      case 'dashes': return `<path d="M-5-1.6h10v1.1h-10zM-5 .5h10v1.1h-10z" ${at}/>`;
      case 'crown': return `<path d="M0-2.4l2.4 2.4-2.4 2.4-2.4-2.4zM-6-1.4l1.4 1.4-1.4 1.4-1.4-1.4zM6-1.4l1.4 1.4-1.4 1.4-1.4-1.4z" ${at}/>`;
      default: return `<path d="M0-2.2l2.2 2.2-2.2 2.2-2.2-2.2z" ${at}/>`;
    }
  };
  const holes = cardPockets.map(place).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8.5"/>`).join('');
  return `<svg class="selection-art" viewBox="0 0 320 160" aria-hidden="true" focusable="false"><path fill="${card?.sky ?? '#142b32'}" d="M0 0h320v160H0z"/>`
    + `<rect x="16" y="3" width="288" height="154" rx="${flat ? 20 : 15}" fill="${venue?.colors[2] ?? card?.cabinet ?? '#805643'}" stroke="${flat ? line : accent}" stroke-width="${flat ? heavy(4) : venue?.championship ? 3 : 2}"/>`
    + (venue?.championship ? '<path d="M3 80l5-5 5 5-5 5zM307 80l5-5 5 5-5 5z" fill="#f3ca75"/>' : '')
    + (venue ? [60, 94, 128, 192, 226, 260].map(x => mark(x, 8.4) + mark(x, 151.6)).join('') : '')
    + `<rect x="27" y="13" width="266" height="134" rx="4" fill="${felt}" stroke="${flat ? line : venue?.colors[1] ?? '#102e30'}" stroke-width="${flat ? heavy(4) : 4}"/>`
    + `<g fill="${flat?.pocket ?? '#0b1216'}" stroke="${venue?.trim ?? accent}" stroke-width="${flat ? 2 : 1.4}">${holes}</g>${inside}</svg>`;
}

function ball([x, z]: Spot, index: number, r: number, snooker: boolean, numbered = false) {
  const [cx, cy] = place([x, z]), color = ballColor(index, snooker), striped = !snooker && index > 8, white = ballColor(0);
  return `<g transform="translate(${cx} ${cy})">${flat ? '' : `<circle cx="${n(r * .2)}" cy="${n(r * .32)}" r="${n(r * 1.06)}" opacity=".4"/>`}<circle r="${n(r)}" fill="${striped ? white : color}"/>`
    + (striped ? `<path d="M${n(-r * .8)} 0H${n(r * .8)}" stroke="${color}" stroke-width="${n(r * 1.1)}"/>` : '')
    + (numbered && index ? `<circle r="${n(r * .62)}" fill="${white}"/><text y="${n(r * .36)}" text-anchor="middle" fill="${flat?.numeral ?? '#161a22'}" font-family="system-ui,sans-serif" font-size="${n(r * (index > 9 ? .8 : 1.05))}" font-weight="900">${index}</text>` : '')
    + (flat ? `<circle r="${n(r)}" fill="none" stroke="${line}" stroke-width="${heavy(r > 5 ? 2.2 : 1.2)}"/>` : `<ellipse cx="${n(-r * .4)}" cy="${n(-r * .5)}" rx="${n(r * .28)}" ry="${n(r * .18)}" transform="rotate(-38 ${n(-r * .4)} ${n(-r * .5)})" fill="#fff" opacity=".8"/>`) + '</g>';
}

/** The cue, lying behind the cue ball and pointing at `towards`. */
function cue(from: Spot, towards: Spot, r: number) {
  const [x, y] = place(from), [tx, ty] = place(towards), [shaft, butt] = flat?.cues['Classic Maple'] ?? ['#e9c07c', '#5c3218'];
  const stick = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
  return `<g transform="translate(${x} ${y}) rotate(${n(Math.atan2(ty - y, tx - x) * 180 / Math.PI)}) translate(${n(-r - 4)} 0)">${stick('M-78 1.6L0 1V4L-78 7Z', '#00000055')}${stick('M-78 -3.4L0 -1.5V1.5L-78 3.4Z', shaft)}${stick('M-78 -3.4L-46 -2.6V2.6L-78 3.4Z', butt)}${stick('M-3 -1.5H0V1.5H-3Z', '#48a1ba')}`
    + (flat ? `<path d="M-78 -3.4L0 -1.5V1.5L-78 3.4Z" fill="none" stroke="${line}" stroke-width="${heavy(1.6)}" stroke-linejoin="round"/>` : '') + '</g>';
}
const dashed = (points: readonly Spot[], color: string, extra = '') => `<path d="${way(points)}" fill="none" stroke="${color}" stroke-width="2.4" stroke-dasharray="5 4" stroke-linejoin="round"${extra}/>`;
/** Where a ball has to go: the pocket is ringed, and an arrow points into it where there is room for one. */
function goal(points: readonly Spot[]) {
  const before = points[points.length - 2], pocket = points[points.length - 1], far = between(before, pocket), [x, y] = place(pocket), [fx, fy] = place(before);
  const ring = `<circle cx="${x}" cy="${y}" r="9.5" fill="none" stroke="${gold}" stroke-width="2.6"/>`;
  // The line stops at the arrow, or at the ring: never in the hole.
  const short = far * scale < 32, stop = 1 - (short ? 10 : 17) / (far * scale), end: Spot = [before[0] + (pocket[0] - before[0]) * stop, before[1] + (pocket[1] - before[1]) * stop];
  return dashed([...points.slice(0, -1), end], gold) + ring + (short ? '' : `<path d="M-20 -6L-9.5 0L-20 6Z" transform="translate(${x} ${y}) rotate(${n(Math.atan2(y - fy, x - fx) * 180 / Math.PI)})" fill="${gold}"/>`);
}
const stopwatch = `<g transform="translate(212 80)"><path d="M-4 -21H4V-14H-4ZM11 -16L15 -12L12 -9L8 -13Z" fill="${gold}"/><circle r="15" fill="${flat?.disc ?? '#fffaf0'}" stroke="${gold}" stroke-width="3.4"/><path d="M0 -10V0L7 4" fill="none" stroke="${flat?.numeral ?? '#161a22'}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>`;

/** Nothing but the table: for a town whose postcard could not be loaded. */
export const emptyTable = (venue?: CareerTable) => table('', venue);

/** A challenge: its own balls, and the shot or the clearance it asks for. */
export function challengeCard(challenge: Challenge, venue?: CareerTable) {
  const snooker = challenge.game === 'snooker', at = challenge.layout.map(([, x, z]): Spot => [x, z]), shot = challengeShot(challenge);
  // Drawn larger than life, but never into one another.
  const closest = Math.min(...at.flatMap((one, i) => at.slice(i + 1).map(other => between(one, other)))), r = Math.max(4.8, Math.min(8.5, closest * scale / 2));
  const sent = challenge.kind === 'contact' ? [challenge.layout.find(([index]) => index === 1)!] : [];
  return table(shot.balls.map(goal).join('') + (shot.cue.length > 1 ? dashed(shot.cue, chalk) + cue(shot.cue[0], shot.cue[1], r) : '')
    + sent.map(([, x, z]) => `<circle cx="${place([x, z])[0]}" cy="${place([x, z])[1]}" r="${n(r + 5)}" fill="none" stroke="${gold}" stroke-width="2.6"/>`).join('')
    + (challenge.timeLimit ? stopwatch : '') + challenge.layout.map(([index, x, z]) => ball([x, z], index, r, snooker, !snooker)).join(''), venue);
}

/** A game of the career as it begins: the rack, the cue ball where it is played from, and the cue, or the robot where the computer opens. */
export function openingCard({ balls, opener }: { balls: Ball[]; opener: number }, game: Game, uid: string, venue?: CareerTable) {
  const snooker = game === 'snooker', start: Spot = [balls[0].x, balls[0].z], { baulk, d } = snookerMarks, head = snooker ? baulk : poolMarks.headString;
  const [hx, top] = place([-nose[0], head]), [, low] = place([nose[0], head]), [, dTop] = place([-d, head]), [, dLow] = place([d, head]);
  const marks = `<path d="M${hx} ${top}V${low}${snooker ? `M${hx} ${dTop}A${n(d * scale)} ${n(d * scale)} 0 0 0 ${hx} ${dLow}` : ''}" fill="none" stroke="${chalk}" stroke-width="1.2" opacity=".45"/>`;
  // Pool's rack is drawn a third larger about its foot spot, where there is room for it. Snooker's stands between two spots, so there only the
  // colours are, except the pink, which touches the reds.
  const pink = 20;
  const grown = snooker ? 1 : 1.35, foot = poolMarks.footSpot, r = tableSpecs[snooker ? 'snooker' : 'pool'].ball * scale * grown;
  const rack = balls.map((one, index) => index && !one.pocketed ? ball([one.x * grown, snooker ? one.z : foot + (one.z - foot) * grown], index, snooker && index > 15 && index !== pink ? r * 1.5 : r, snooker) : '').join('');
  const front = Math.min(...balls.slice(1).filter(one => !one.pocketed && Math.abs(one.x) < .01 && one.z > .2).map(one => one.z)), [x, y] = place(start);
  const robot = `<g transform="translate(${n(Math.max(45, x - 30))} ${y})"><circle r="19" fill="${flat?.stage ?? '#142b32'}" stroke="${gold}" stroke-width="2.4"/><clipPath id="${uid}-face"><circle r="18"/></clipPath><g clip-path="url(#${uid}-face)"><g transform="translate(-22 -19) scale(.44)">${avatarCutout(robotAvatar, experience, uid)}</g></g></g>`;
  return table(marks + dashed([start, [0, front]], chalk, ' opacity=".9"') + (opener ? robot : cue(start, [0, front], 6)) + rack + ball(start, 0, 6, snooker), venue);
}
