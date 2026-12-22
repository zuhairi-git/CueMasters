import { alpha, fillTile, linear, pixelTile, radial, roundedBox, seeded, tileNoise } from './stage-canvas';
import { mix, shade } from './table-finishes';
import { world } from './worlds';

/** Where the table lies in the room, in screen pixels. */
export type RoomFrame = { w: number; h: number; x: number; y: number; halfX: number; halfY: number; scale: number };
/** The two colours a world's theme or season gives the space round its table. */
export type RoomTones = { page: string; glow: string };

const defaults: Record<string, RoomTones> = {
  premium: { page: '#0b0705', glow: '#3a2416' }, cartoon: { page: '#8fdcff', glow: '#a9e6ff' },
  neon: { page: '#0d0f1c', glow: '#1a1e3a' }, arena: { page: '#06080c', glow: '#1b2d47' },
};
const isHex = (color: string | undefined): color is string => /^#[0-9a-f]{6}$/i.test(color ?? '');

/** A clubhouse at night: oak herringbone, a Persian rug under the table and one pool of lamp light. */
function paintClub(ctx: CanvasRenderingContext2D, f: RoomFrame) {
  const { w, h } = f;
  ctx.fillStyle = '#2a170d';
  ctx.fillRect(0, 0, w, h);
  const plank = Math.max(16, f.scale * .11), span = plank * 5;
  const next = seeded(411);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(Math.PI / 4);
  const reach = Math.hypot(w, h);
  const tones = ['#4a2a17', '#54301b', '#432413', '#5d3720', '#3c2011'];
  // Blocks step down and across so that each end meets the side of the next.
  for (let row = -Math.ceil(reach / plank); row < reach / plank; row++) {
    for (let k = -Math.ceil(reach / span) - 1; k < reach / span + 1; k++) {
      const x = k * span * 2 + row * plank, y = row * plank;
      if (Math.abs(x) > reach || Math.abs(y) > reach) continue;
      ctx.fillStyle = tones[Math.floor(next() * tones.length)];
      ctx.fillRect(x, y, span, plank);
      ctx.fillStyle = tones[Math.floor(next() * tones.length)];
      ctx.fillRect(x + span, y, plank, span);
      ctx.strokeStyle = '#00000059';
      ctx.lineWidth = Math.max(1, plank * .05);
      ctx.strokeRect(x, y, span, plank);
      ctx.strokeRect(x + span, y, plank, span);
    }
  }
  ctx.restore();
  const grain = tileNoise(6, 96, 77);
  fillTile(ctx, pixelTile(192, 192, (x, y) => { const v = grain(x / 32, y / 2) - .5; return v > 0 ? [255, 210, 160, v * 34] : [0, 0, 0, -v * 80]; }), Math.max(1, plank / 24), [0, 0, w, h], Math.PI / 4);

  const rugX = f.halfX + f.scale * .34, rugY = f.halfY + f.scale * .3;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.shadowColor = '#000000b0';
  ctx.shadowBlur = f.scale * .12;
  roundedBox(ctx, rugX, rugY, f.scale * .03);
  ctx.fillStyle = '#4d1420';
  ctx.fill();
  ctx.shadowBlur = 0;
  const border = (inset: number, color: string, thickness: number, dash?: number[]) => {
    ctx.setLineDash(dash ?? []);
    roundedBox(ctx, rugX - inset * f.scale, rugY - inset * f.scale, f.scale * .02);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness * f.scale;
    ctx.stroke();
  };
  border(.018, '#c79a55', .008);
  border(.07, '#1f2c44', .07);
  border(.07, '#8d6a3f', .014, [f.scale * .014, f.scale * .034]);
  border(.115, '#c79a55', .006);
  border(.145, '#651f2a', .022, [f.scale * .01, f.scale * .022]);
  ctx.setLineDash([]);
  ctx.restore();
  const pool = Math.max(f.halfX, f.halfY) * 1.75;
  ctx.fillStyle = radial(ctx, f.x, f.y, pool * .2, pool, [[0, '#ffcf8a4d'], [.55, '#ffb45c14'], [1, '#00000000']]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = radial(ctx, f.x, f.y, pool * .42, Math.max(pool * 1.12, Math.hypot(w, h) * .56), [[0, '#05020000'], [.55, '#05020080'], [1, '#050200e6']]);
  ctx.fillRect(0, 0, w, h);
}

/** An arena floor under a light rig: glossy black, beams from the corners, a lit court line and the crowd beyond. */
function paintArena(ctx: CanvasRenderingContext2D, f: RoomFrame, tones: RoomTones) {
  const { w, h } = f;
  ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, shade(tones.glow, .7)], [.5, mix(tones.page, tones.glow, .4)], [1, tones.page]]);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const next = seeded(93);
  // The crowd: soft points of light in the dark at the edges of the picture.
  for (let i = 0; i < 190; i++) {
    const angle = next() * Math.PI * 2, out = .56 + next() * .6;
    const x = w / 2 + Math.cos(angle) * w * out * .75, y = h / 2 + Math.sin(angle) * h * out * .85, r = (2 + next() * 9) * Math.max(1, Math.min(w, h) / 700);
    if (Math.abs(x - f.x) < f.halfX + f.scale * .36 && Math.abs(y - f.y) < f.halfY + f.scale * .36) continue;
    ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, i % 5 ? '#9fc3ff30' : '#ffd8a038'], [.7, i % 5 ? '#9fc3ff1c' : '#ffd8a020'], [1, '#00000000']]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  }
  for (const [cx, cy] of [[0, 0], [w, 0], [w, h], [0, h]]) {
    const angle = Math.atan2(f.y - cy, f.x - cx), far = Math.hypot(f.x - cx, f.y - cy) * 1.15;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = linear(ctx, 0, 0, far, 0, [[0, '#bcd6ff0d'], [.6, '#7fa8e806'], [1, '#00000000']]);
    // Narrow cones inside wide ones, so that a beam has no edge.
    for (let i = 1; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(far, -far * .045 * i);
      ctx.lineTo(far, far * .045 * i);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(f.x, f.y);
  for (const [grow, color, thickness] of [[.26, '#c8202f', .012], [.31, '#dfe8f5', .004]] as const) {
    ctx.shadowColor = color;
    ctx.shadowBlur = f.scale * .06;
    roundedBox(ctx, f.halfX + grow * f.scale, f.halfY + grow * f.scale, f.scale * .16);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, thickness * f.scale);
    ctx.stroke();
  }
  ctx.restore();
  const pool = Math.max(f.halfX, f.halfY) * 1.5;
  ctx.fillStyle = radial(ctx, f.x, f.y, pool * .2, pool, [[0, '#cfe0ff40'], [1, '#cfe0ff00']]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = radial(ctx, f.x, f.y, pool * .6, Math.max(pool * 1.3, Math.hypot(w, h) * .58), [[0, '#02040800'], [1, '#020408c4']]);
  ctx.fillRect(0, 0, w, h);
}

/** Toon Town: sun rays from behind the table, halftone dots and a few puffs of cloud. */
function paintToon(ctx: CanvasRenderingContext2D, f: RoomFrame, tones: RoomTones) {
  const { w, h } = f;
  ctx.fillStyle = tones.page;
  ctx.fillRect(0, 0, w, h);
  const reach = Math.hypot(w, h), dark = parseInt(tones.page.slice(1, 3), 16) < 110;
  const ray = mix(tones.glow, '#ffffff', dark ? .1 : .34);
  ctx.fillStyle = ray;
  for (let i = 0; i < 18; i++) {
    const from = i * Math.PI / 9;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + Math.cos(from) * reach, f.y + Math.sin(from) * reach);
    ctx.lineTo(f.x + Math.cos(from + Math.PI / 18) * reach, f.y + Math.sin(from + Math.PI / 18) * reach);
    ctx.closePath();
    ctx.fill();
  }
  const gap = Math.max(13, Math.min(w, h) / 38);
  ctx.fillStyle = dark ? alpha('#ffffff', .1) : alpha('#1b0f52', .09);
  for (let row = 0; row * gap * .87 < h + gap; row++) for (let column = 0; column * gap < w + gap; column++) {
    const x = column * gap + (row % 2 ? gap / 2 : 0), y = row * gap * .87;
    // Halftone: dots swell towards the edges of the picture.
    const size = gap * .42 * Math.max(0, Math.hypot((x - f.x) / w, (y - f.y) / h) * 1.7 - .5);
    if (size < .6) continue;
    ctx.beginPath();
    ctx.arc(x, y, Math.min(size, gap * .4), 0, 7);
    ctx.fill();
  }
  const cloud = (x: number, y: number, s: number) => {
    const puffs = [[-1, .1, .55], [-.35, -.3, .75], [.45, -.2, .66], [1.05, .15, .5], [0, .22, .8]];
    ctx.fillStyle = '#1b0f52';
    for (const [px, py, r] of puffs) { ctx.beginPath(); ctx.arc(x + px * s, y + py * s, r * s + s * .1, 0, 7); ctx.fill(); }
    ctx.fillStyle = dark ? '#5a43c8' : '#ffffff';
    for (const [px, py, r] of puffs) { ctx.beginPath(); ctx.arc(x + px * s, y + py * s, r * s, 0, 7); ctx.fill(); }
    ctx.fillStyle = dark ? '#7a63e0' : '#e3f5ff';
    for (const [px, py, r] of puffs.slice(1, 3)) { ctx.beginPath(); ctx.arc(x + px * s - r * s * .12, y + py * s - r * s * .16, r * s * .7, 0, 7); ctx.fill(); }
  };
  const s = Math.min(w, h) * .085;
  cloud(w * .06, h * .2, s);
  cloud(w * .95, h * .32, s * 1.1);
  cloud(w * .03, h * .84, s * 1.25);
  cloud(w * .97, h * .9, s * .9);
}

/** Neon Arcade: a dark floor of faint tiles that glow a little under the table. */
function paintNeon(ctx: CanvasRenderingContext2D, f: RoomFrame, tones: RoomTones) {
  const { w, h } = f;
  ctx.fillStyle = tones.page;
  ctx.fillRect(0, 0, w, h);
  const pool = Math.max(f.halfX, f.halfY) * 1.6;
  ctx.fillStyle = radial(ctx, f.x, f.y, 0, pool, [[0, mix(tones.glow, '#7fd3e3', .3)], [.62, alpha(tones.glow, .8)], [1, alpha(tones.page, 0)]]);
  ctx.fillRect(0, 0, w, h);
  const tile = Math.max(26, f.scale * .16);
  for (const [color, offset] of [['#7fd3e3', 0], ['#c98ab8', tile / 2]] as const) {
    ctx.strokeStyle = alpha(color, offset ? .05 : .13);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = (f.x + offset) % tile; x < w; x += tile) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = (f.y + offset) % tile; y < h; y += tile) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(f.x, f.y);
  for (const [grow, color] of [[.1, '#7fd3e3'], [.17, '#c98ab8']] as const) {
    ctx.shadowColor = alpha(color, .7);
    ctx.shadowBlur = f.scale * .09;
    roundedBox(ctx, f.halfX + grow * f.scale, f.halfY + grow * f.scale, f.scale * .2);
    ctx.strokeStyle = alpha(color, .5);
    ctx.lineWidth = Math.max(1, f.scale * .006);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = radial(ctx, w / 2, h / 2, Math.min(w, h) * .4, Math.hypot(w, h) * .56, [[0, alpha(tones.page, 0)], [1, alpha(shade(tones.page, .5), .8)]]);
  ctx.fillRect(0, 0, w, h);
}

/** Paints what lies round the table, and the shadow the table casts on it. */
export function paintRoom(ctx: CanvasRenderingContext2D, frame: RoomFrame, given?: Partial<RoomTones>) {
  const own = defaults[world.id] ?? defaults.premium;
  const tones = { page: isHex(given?.page) ? given!.page! : own.page, glow: isHex(given?.glow) ? given!.glow! : own.glow };
  ctx.save();
  if (world.id === 'cartoon') paintToon(ctx, frame, tones);
  else if (world.id === 'neon') paintNeon(ctx, frame, tones);
  else if (world.id === 'arena') paintArena(ctx, frame, tones);
  else paintClub(ctx, frame);
  ctx.restore();

  ctx.save();
  const { scale } = frame;
  if (world.id === 'cartoon') {
    ctx.translate(frame.x + scale * .012, frame.y + scale * .05);
    roundedBox(ctx, frame.halfX, frame.halfY, scale * .12);
    ctx.fillStyle = '#1b0f5259';
    ctx.fill();
  } else {
    ctx.translate(frame.x, frame.y + scale * .02);
    ctx.shadowColor = '#000000d0';
    ctx.shadowBlur = scale * .16;
    roundedBox(ctx, frame.halfX - scale * .01, frame.halfY - scale * .01, scale * .12);
    ctx.fillStyle = '#000000';
    ctx.fill();
  }
  ctx.restore();
}
