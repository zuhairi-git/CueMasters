import { alpha, linear } from './stage-canvas';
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
  ctx.save();
  ctx.translate(-6, 12 + lift * 16);
  ctx.fillStyle = flat ? alpha(flat.line, .3) : '#00000040';
  body(-reach, 0);
  ctx.fill();
  if (!flat) {
    ctx.translate(0, 5);
    ctx.fillStyle = '#00000026';
    body(-reach, 0);
    ctx.fill();
  }
  ctx.restore();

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
  const round = ([light, middle, dark]: [string, string, string], half: number) =>
    linear(ctx, 0, -half, 0, half, [[0, middle], [.24, light], [.42, middle], [1, dark]]);
  body(-820, 0);
  ctx.fillStyle = round(finish.shaft, 8);
  ctx.fill();
  body(-reach, -820);
  ctx.fillStyle = round(finish.butt, 12);
  ctx.fill();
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
    ctx.fillStyle = linear(ctx, 0, -12, 0, 12, [[0, finish.ring], [.3, '#ffffff'], [.55, finish.ring], [1, '#4a3a20']]);
    ctx.fill();
  }
  // Linen wrap between the rings.
  ctx.save();
  body(-1190, -1032);
  ctx.clip();
  ctx.fillStyle = '#0b0d1259';
  ctx.fillRect(-1190, -14, 158, 28);
  ctx.strokeStyle = '#ffffff24';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = -1200; x < -1030; x += 5) { ctx.moveTo(x, -14); ctx.lineTo(x + 5, 14); }
  ctx.stroke();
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
  ctx.fillStyle = '#0a0a0c';
  ctx.fill();
  body(-26, -7);
  ctx.fillStyle = linear(ctx, 0, -5, 0, 5, [[0, '#d9cfb8'], [.35, '#fffdf2'], [1, '#a89c80']]);
  ctx.fill();
  body(-7, 0);
  ctx.fillStyle = '#4aa8c4';
  ctx.fill();
}
