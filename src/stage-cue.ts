import { alpha, linear, seeded } from './stage-canvas';
import { mix } from './table-finishes';
import { world } from './worlds';

const flat = world.paint.style === 'flat' ? world.paint : undefined;
type Finish = { shaft: [string, string, string]; butt: [string, string, string]; ring: string; inlay: string };
const finishes: Record<string, Finish> = {
  'Carbon Black': { shaft: ['#aab8c6', '#3a4756', '#141c27'], butt: ['#5a6a7e', '#161f2c', '#05080d'], ring: '#d9e2ec', inlay: '#4aa8c4' },
  'Classic Maple': { shaft: ['#fff3cf', '#e9c07c', '#9a6a30'], butt: ['#a8683c', '#5c3218', '#2a1409'], ring: '#e6c477', inlay: '#f4e2b8' },
  'Rosewood': { shaft: ['#ffe2bd', '#dba36c', '#84492a'], butt: ['#b0504e', '#5e1f28', '#2b0b12'], ring: '#e6c477', inlay: '#f1d9c4' },
};
/** Length of the drawn cue in millimetres, tip to bumper. */
const reach = 1250;

/**
 * The cue from above, its tip at the origin and its butt along -x, in millimetres.
 * `lift` pushes the shadow out as the cue is drawn back.
 */
export function paintCue(ctx: CanvasRenderingContext2D, style: string, lift: number, glow?: string) {
  const body = (from: number, to: number) => {
    const half = (x: number) => 4 + (x / -reach) * 9;
    ctx.beginPath();
    ctx.moveTo(from, -half(from));
    ctx.lineTo(to, -half(to));
    ctx.lineTo(to, half(to));
    ctx.lineTo(from, half(from));
    ctx.closePath();
  };
  if (flat) {
    ctx.save();
    ctx.translate(-6, 12 + lift * 16);
    ctx.fillStyle = alpha(flat.line, .3);
    body(-reach, 0);
    ctx.fill();
    ctx.restore();
  } else {
    // The butt is held higher than the tip, so the shadow drifts away from it and grows softer.
    ctx.fillStyle = '#00000015';
    for (let soft = 0; soft < 7; soft++) {
      const tip = 2.5 + soft * 1.1, butt = 7 + soft * 4.2, drop = 9 + lift * 14, end = -reach + 14 - soft * 7;
      ctx.beginPath();
      ctx.moveTo(-6 + soft, drop - tip);
      ctx.lineTo(end, drop + 24 - butt);
      ctx.lineTo(end - 5, drop + 24);
      ctx.lineTo(end, drop + 24 + butt);
      ctx.lineTo(-6 + soft, drop + tip);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = alpha(glow, .11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-reach, 0);
    ctx.lineTo(-8, 0);
    for (const wide of [62, 48, 35, 25]) { ctx.lineWidth = wide; ctx.stroke(); }
    ctx.restore();
  }

  if (flat) {
    const [shaft, butt, band] = flat.cues[style] ?? flat.cues['Carbon Black'];
    const parts: [number, number, string][] = [[-reach, -820, butt], [-820, -24, shaft], [-24, -7, flat.disc], [-7, 0, flat.guides[1]]];
    for (const [from, to, color] of parts) { body(from, to); ctx.fillStyle = color; ctx.fill(); }
    // Candy bands lean round the butt.
    ctx.save();
    body(-reach, -820);
    ctx.clip();
    ctx.fillStyle = band;
    for (let x = -reach; x < -820; x += 92) {
      ctx.beginPath();
      ctx.moveTo(x + 14, -16);
      ctx.lineTo(x + 48, -16);
      ctx.lineTo(x + 30, 16);
      ctx.lineTo(x - 4, 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    body(-reach, 0);
    ctx.clip();
    ctx.fillStyle = '#ffffff4d';
    ctx.fillRect(-reach, -9, reach, 5);
    ctx.restore();
    body(-reach, 0);
    ctx.strokeStyle = flat.line;
    ctx.lineWidth = 5 * flat.weight;
    ctx.lineJoin = 'round';
    ctx.stroke();
    return;
  }

  const finish = finishes[style] ?? finishes['Classic Maple'];
  // Polished and round: a crisp line of lamp light above the middle, shade underneath and a little cloth light at the edge.
  const round = ([light, middle, dark]: [string, string, string], half: number) =>
    linear(ctx, 0, -half, 0, half, [[0, mix(middle, dark, .55)], [.16, middle], [.27, light], [.33, '#ffffff'], [.4, light], [.56, middle], [.86, dark], [1, mix(dark, middle, .3)]]);
  const grain = (from: number, to: number, color: string, lines: number, seed: number) => {
    const next = seeded(seed);
    ctx.save();
    body(from, to);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = .8;
    ctx.beginPath();
    for (let i = 0; i < lines; i++) {
      const x = from + next() * (to - from), y = (next() - .5) * 20, run = 60 + next() * 190;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + run / 2, y + (next() - .5) * 3, x + run, y * .92);
    }
    ctx.stroke();
    ctx.restore();
  };
  body(-820, 0);
  ctx.fillStyle = round(finish.shaft, 8);
  ctx.fill();
  body(-reach, -820);
  ctx.fillStyle = round(finish.butt, 12);
  ctx.fill();
  grain(-820, -26, alpha(finish.shaft[2], .3), 26, 31);
  grain(-reach, -820, alpha(finish.butt[2], .55), 30, 57);
  // Four long points of butt wood run up into the shaft, edged with veneer.
  for (const [grow, color] of [[2.4, finish.inlay], [0, finish.butt[1]]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-822, -9.6 - grow * .2);
    ctx.lineTo(-648 + grow * 9, 0);
    ctx.lineTo(-822, 9.6 + grow * .2);
    ctx.closePath();
    ctx.fill();
  }
  for (const [x, thick] of [[-824, 7], [-842, 3], [-1012, 6], [-1026, 2.5], [-1196, 6]]) {
    body(x - thick, x);
    ctx.fillStyle = linear(ctx, 0, -12, 0, 12, [[0, mix(finish.ring, '#2a2010', .5)], [.2, finish.ring], [.33, '#ffffff'], [.48, finish.ring], [.8, mix(finish.ring, '#2a2010', .7)], [1, mix(finish.ring, '#2a2010', .4)]]);
    ctx.fill();
  }
  // Linen wrap between the rings.
  ctx.save();
  body(-1190, -1032);
  ctx.clip();
  ctx.fillStyle = linear(ctx, 0, -12, 0, 12, [[0, '#0b0d12'], [.32, '#4b4f58'], [.6, '#23262d'], [1, '#07080b']]);
  ctx.fillRect(-1190, -14, 158, 28);
  // Irish linen: pale flecks in a tight spiral, dark between the turns.
  for (const [color, wide, shift] of [['#00000070', 1.6, 0], ['#e9e4d63a', 1, 1.7]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    for (let x = -1196 + shift; x < -1030; x += 3.6) { ctx.moveTo(x, -14); ctx.lineTo(x + 1.8, 14); }
    ctx.stroke();
  }
  ctx.restore();
  for (const x of [-930, -880]) {
    ctx.fillStyle = finish.inlay;
    ctx.beginPath();
    ctx.moveTo(x - 16, 0);
    ctx.lineTo(x, -5.4);
    ctx.lineTo(x + 16, 0);
    ctx.lineTo(x, 5.4);
    ctx.closePath();
    ctx.fill();
  }
  body(-reach, -reach + 14);
  ctx.fillStyle = linear(ctx, 0, -13, 0, 13, [[0, '#050506'], [.33, '#4a4c52'], [.6, '#141416'], [1, '#020203']]);
  ctx.fill();
  // Ivory ferrule, a leather pad, then the tip: domed, and blue with chalk.
  body(-26, -8);
  ctx.fillStyle = linear(ctx, 0, -5, 0, 5, [[0, '#b9ae93'], [.32, '#fffdf4'], [.6, '#e9dfc8'], [1, '#8f8468']]);
  ctx.fill();
  body(-8.4, -6.6);
  ctx.fillStyle = '#2b1d14';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6.8, -4.1);
  ctx.lineTo(-2.4, -3.8);
  ctx.quadraticCurveTo(.8, 0, -2.4, 3.8);
  ctx.lineTo(-6.8, 4.1);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, -4, 0, 4, [[0, '#35809a'], [.36, '#7cc8dd'], [1, '#235a70']]);
  ctx.fill();
}
