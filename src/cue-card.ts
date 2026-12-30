// The cues of the equipment shop, each drawn close up: its butt towards the player, its tip at the cue ball. What the cue does for a shot is
// marked round the ball: a sight for finer control, arrows for more spin, nothing for the standard cue.
import { cueFinishes } from './cue-finishes';
import { mix, shade } from './table-finishes';
import { world } from './worlds';

const flat = world.paint.style === 'flat' ? world.paint : undefined;
const card = world.paint.card;
/** The cue lies along x from its bumper (0) to its tip; it is seen from the butt, so it narrows more than a cue does. */
const reach = 270, joint = 138;
const half = (x: number) => 17 - 13.2 * x / reach;
const at = (value: number) => +value.toFixed(1);
/** A stretch of the cue, between two lines along it: -1 is its upper edge, 1 its lower one. */
const strip = (from: number, to: number, upper = -1, lower = 1) =>
  `M${at(from)} ${at(upper * half(from))}L${at(to)} ${at(upper * half(to))}V${at(lower * half(to))}L${at(from)} ${at(lower * half(from))}Z`;
const fill = (path: string, color: string) => `<path d="${path}" fill="${color}"/>`;
let sequence = 0;

/** Polished and round: a line of lamp light above the middle and shade underneath, narrowing with the cue. */
function turned(from: number, to: number, [light, middle, dark]: readonly [string, string, string]) {
  const tones: [number, string][] = [[-1, mix(middle, dark, .55)], [-.7, middle], [-.48, light], [-.36, mix(light, '#ffffff', .75)], [-.22, light], [.15, middle], [.75, dark], [1, mix(dark, middle, .3)]];
  const steps = 18;
  let drawn = '';
  for (let step = 0; step < steps; step++) {
    const y = -1 + 2 * (step + .5) / steps, next = Math.max(1, tones.findIndex(([place]) => place >= y));
    const [above, upper] = tones[next - 1], [below, lower] = tones[next];
    // Each strip runs on to the lower edge, under the ones after it: no seam can show the cloth.
    drawn += fill(strip(from, to, -1 + 2 * step / steps), mix(upper, lower, (y - above) / (below - above)));
  }
  return drawn;
}

function litCue(style: string) {
  const { shaft, butt, ring, inlay } = cueFinishes[style] ?? cueFinishes['Classic Maple'];
  const points = (grow: number) => `M${joint - 1} ${at(-half(joint) * (.86 + grow * .02))}L${joint + 46 + grow * 3} 0L${joint - 1} ${at(half(joint) * (.86 + grow * .02))}Z`;
  const diamond = (x: number) => `M${x - 8} 0L${x} -4.6L${x + 8} 0L${x} 4.6Z`;
  let linen = '';
  for (let x = 26; x < 74; x += 4) linen += `M${x} ${at(-half(x))}L${x + 2} ${at(half(x + 2))}`;
  return turned(joint, reach - 16, shaft) + turned(0, joint, butt)
    + fill(points(2.4), inlay) + fill(points(0), butt[1])
    + turned(24, 76, ['#6a6f79', '#2b2f37', '#0b0d12']) + `<path d="${linen}" stroke="#e9e4d6" stroke-opacity=".3"/>`
    + [[20, 24], [76, 80], [84, 86], [joint - 8, joint - 6], [joint - 3, joint + 1]].map(([from, to]) => turned(from, to, [mix(ring, '#ffffff', .5), ring, mix(ring, '#2a2010', .7)])).join('')
    + fill(diamond(97) + diamond(114), inlay)
    + turned(0, 5, ['#4a4c52', '#141416', '#020203'])
    + turned(reach - 16, reach - 5, ['#fffdf4', '#e9dfc8', '#8f8468']) + turned(reach - 5, reach, ['#7cc8dd', '#35809a', '#235a70']);
}

function flatCue(style: string) {
  const paint = flat!, [shaft, butt, band] = paint.cues[style] ?? paint.cues['Carbon Black'];
  let bands = '';
  for (let x = 8; x < joint - 14; x += 26) bands += `M${x + 6} ${at(-half(x + 6))}L${x + 18} ${at(-half(x + 18))}L${x + 12} ${at(half(x + 12))}L${x} ${at(half(x))}Z`;
  return fill(strip(0, joint), butt) + fill(bands, band) + fill(strip(joint, reach - 16), shaft)
    + fill(strip(reach - 16, reach - 5), paint.disc) + fill(strip(reach - 5, reach), paint.guides[1])
    + fill(strip(0, reach - 16, -.7, -.35), '#ffffff4d')
    + `<path d="${strip(0, reach)}M${joint} ${at(-half(joint))}V${at(half(joint))}" fill="none" stroke="${paint.line}" stroke-width="${at(3.4 * paint.weight)}" stroke-linejoin="round"/>`;
}

/** The picture of a cue. Its own `power` and `spin` say what stands round the ball. */
export function cueCard({ id, power, spin }: { id: string; power: number; spin: number }) {
  const glow = 'cue-card-' + sequence++, cloth = card?.felt ?? '#265e58', mark = flat?.guides[1] ?? '#ffd98a';
  const lay = 'translate(-10 150) rotate(-21.6)';
  const ink = `fill="none" stroke="${mark}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
  const effect = spin > 1 ? `<path transform="rotate(-42)" d="M-14 -27A30 30 0 0 1 27 -14M14 27A30 30 0 0 1 -27 14M28.5 -23.5L27 -14L17.5 -15.5M-28.5 23.5L-27 14L-17.5 15.5" ${ink}/>`
    : power > 1 ? `<circle r="28" ${ink}/><path d="M0 -35V-23M0 35V23M-35 0H-23M35 0H23" ${ink}/>` : '';
  const ball = flat
    ? `<circle r="19" fill="${flat.disc}" stroke="${flat.line}" stroke-width="${at(3.4 * flat.weight)}"/><path d="M-11 -4A12 12 0 0 1 -4 -11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
    : `<circle r="19" fill="url(#${glow}-ball)"/><ellipse cx="-6.5" cy="-8" rx="4.5" ry="3" transform="rotate(-40 -6.5 -8)" fill="#fff" opacity=".9"/>`;
  const shades = flat ? '' : `<defs><radialGradient id="${glow}" cx=".5" cy=".4" r=".75"><stop stop-color="${shade(cloth, 1.25)}"/><stop offset="1" stop-color="${shade(cloth, .6)}"/></radialGradient>`
    + `<radialGradient id="${glow}-ball" cx=".36" cy=".3" r=".8"><stop stop-color="#fffdf2"/><stop offset=".55" stop-color="#f0e6cd"/><stop offset="1" stop-color="#a3967a"/></radialGradient></defs>`;
  return `<svg class="selection-art" viewBox="0 0 320 160" aria-hidden="true" focusable="false">${shades}<path fill="${flat ? cloth : `url(#${glow})`}" d="M0 0h320v160H0z"/>`
    + `<path d="${strip(0, reach)}" transform="translate(-4 162) rotate(-21.6)" fill="#000" opacity=".3"/><ellipse cx="273" cy="50" rx="20" ry="17" fill="#000" opacity=".32"/>`
    + `<g transform="${lay}">${flat ? flatCue(id) : litCue(id)}</g><g transform="translate(267 41)">${ball}${effect}</g></svg>`;
}
