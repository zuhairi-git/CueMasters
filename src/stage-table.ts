import { cushions, length, noseInset, pocketMouthRadius, pockets, poolMarks, snookerMarks, width } from './physics';
import { cushionOutline, pocketMouth } from './pocket-outline';
import { alpha, fillTile, linear, pixelTile, radial, roundedBox, tileNoise, type Surface } from './stage-canvas';
import { championshipInlays, mix, overheadFelt, railSights, shade, tableFinish, type CareerTable } from './table-finishes';
import { world, type FlatPaint } from './worlds';

// Everything here is painted in table millimetres, head of the table at the bottom: x runs right and y down.
const flat: FlatPaint | undefined = world.paint.style === 'flat' ? world.paint : undefined;
const neon = world.id === 'neon';
const tint = (color: string, share: number) => mix(color, '#ffffff', share);
const line = (width: number) => width * (flat?.weight ?? 1);

/** Outer edge of the cabinet, its corner radius, and where wood meets cushion cloth. */
export const frameX = 775, frameY = 1410;
const frameRadius = 118, cushionDepth = 65;
const cornerCap = 158, sideCap = 122;
/** Half the area the finished table covers, room for its glow included. */
export const tableHalf = { x: frameX + 40, y: frameY + 40 };

export type TableLook = { snooker: boolean; tableStyle: string; venue?: CareerTable };

let clothTile: Surface | undefined | null = null;
let woodTile: Surface | undefined | null = null;
/** Woven cloth: a fine cross weave, broken up by soft patches where the nap lies another way. */
function weave() {
  if (clothTile !== null) return clothTile;
  const fine = tileNoise(128, 128, 71), patch = tileNoise(5, 5, 13), thread = tileNoise(64, 4, 29);
  return clothTile = pixelTile(256, 256, (x, y) => {
    const value = (fine(x / 2, y / 2) - 0.5) * 0.62 + (patch(x / 51.2, y / 51.2) - 0.5) * 0.14 + (thread(x / 4, y / 64) - 0.5) * 0.3
      + ((x + y) % 4 < 2 ? 0.05 : -0.05);
    return value > 0 ? [255, 255, 255, value * 46] : [0, 8, 16, -value * 78];
  });
}
/** Figured walnut: long streaks that drift, crossed by darker pores. The grain runs along x. */
function walnut() {
  if (woodTile !== null) return woodTile;
  const drift = tileNoise(4, 3, 5), streak = tileNoise(4, 40, 17), fine = tileNoise(8, 128, 43), pore = tileNoise(48, 128, 97);
  return woodTile = pixelTile(1024, 256, (x, y) => {
    const bend = (drift(x / 256, y / 85.33) - 0.5) * 22;
    const rings = streak(x / 256, (y + bend) / 6.4), hair = fine(x / 128, (y + bend * 0.6) / 2), dark = pore(x / 21.33, y / 2);
    const value = (rings - 0.5) * 1.15 + (hair - 0.5) * 0.5 - (dark > 0.8 ? 0.34 : 0);
    return value > 0 ? [255, 214, 160, value * 78] : [10, 3, 0, Math.min(200, -value * 210)];
  });
}

type Path = (ctx: CanvasRenderingContext2D) => void;
const disc = (x: number, y: number, r: number): Path => ctx => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); };
const frame = (grow = 0): Path => ctx => roundedBox(ctx, frameX + grow, frameY + grow, frameRadius + grow);
const polygon = (points: [number, number][]): Path => ctx => {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
};
function fill(ctx: CanvasRenderingContext2D, path: Path, style: string | CanvasGradient) { path(ctx); ctx.fillStyle = style; ctx.fill(); }
function outline(ctx: CanvasRenderingContext2D, path: Path, style: string | CanvasGradient, thickness: number) { path(ctx); ctx.strokeStyle = style; ctx.lineWidth = thickness; ctx.lineJoin = 'round'; ctx.stroke(); }

const noseX = (width / 2 - noseInset) * 1000, noseY = (length / 2 - noseInset) * 1000;
const backX = noseX + cushionDepth, backY = noseY + cushionDepth;
const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

/** One of the four rails, mitred at its corners. */
const rail = (nx: number, ny: number): Path => polygon(nx
  ? [[nx * frameX, -frameY], [nx * backX, -backY], [nx * backX, backY], [nx * frameX, frameY]]
  : [[-frameX, ny * frameY], [-backX, ny * backY], [backX, ny * backY], [frameX, ny * frameY]]);

function paintRails(ctx: CanvasRenderingContext2D, wood: string, accent: string, look: TableLook) {
  const grain = world.paint.style === 'realistic' && world.paint.grain;
  ctx.save();
  frame()(ctx);
  ctx.clip();
  for (const [nx, ny] of sides) {
    const path = rail(nx, ny);
    const base = grain ? mix(wood, '#7a4120', 0.66) : wood;
    const across: [number, string][] = flat
      ? [[0, tint(wood, neon ? .12 : .3)], [.34, tint(wood, neon ? .12 : .3)], [.341, wood], [1, wood]]
      : [[0, shade(base, .34)], [.07, shade(base, .8)], [.15, tint(base, .3)], [.2, tint(base, .46)], [.26, tint(base, .16)],
        [.55, base], [.82, shade(base, .82)], [.93, shade(base, .5)], [1, shade(base, .3)]];
    fill(ctx, path, linear(ctx, nx * frameX, ny * frameY, nx * backX, ny * backY, across));
    if (grain) { path(ctx); fillTile(ctx, walnut(), .72, undefined, nx ? Math.PI / 2 : 0); }
    // Lacquer: a soft bar of lamp light lies along the crown of every rail.
    if (!flat) {
      path(ctx);
      ctx.fillStyle = linear(ctx, nx * frameX, ny * frameY, nx * backX, ny * backY, [[.1, '#ffffff00'], [.2, '#ffffff3c'], [.25, '#ffffff10'], [.6, '#ffffff00']]);
      ctx.fill();
    }
  }
  if (!flat) {
    // The mitres show as dark hairlines under the castings, and the ends of the table fall away from the lamp.
    ctx.strokeStyle = '#00000088';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const x of [-1, 1]) for (const y of [-1, 1]) { ctx.moveTo(x * frameX, y * frameY); ctx.lineTo(x * backX, y * backY); }
    ctx.stroke();
    ctx.fillStyle = radial(ctx, 0, 0, 0, 1650, [[0, '#fff2d400'], [.5, '#fff2d412'], [.62, '#00000000'], [1, '#00000070']]);
    ctx.fillRect(-frameX, -frameY, 2 * frameX, 2 * frameY);
  }
  ctx.restore();
  if (flat) {
    const strip = flat.inlay === 'strip';
    ctx.save();
    if (strip) { ctx.shadowColor = alpha(accent, .8); ctx.shadowBlur = 26; }
    ctx.lineCap = 'round';
    if (!strip && !look.venue?.championship) ctx.setLineDash([1, 24]);
    outline(ctx, frame(-18), accent, look.venue?.championship ? 10 : strip ? 5 : 7);
    ctx.restore();
    outline(ctx, frame(), flat.line, line(12));
  } else {
    outline(ctx, frame(-15), alpha(accent, .85), look.venue?.championship ? 6 : 3);
    outline(ctx, frame(-23), alpha(shade(accent, .5), .6), 1.5);
    outline(ctx, frame(), '#000000aa', 3);
  }
}

/** Metal plates that hold the pockets, trimmed to the cabinet. */
function paintCastings(ctx: CanvasRenderingContext2D, trim: string) {
  ctx.save();
  frame()(ctx);
  ctx.clip();
  for (const p of pockets) {
    const x = p.x * 1000, y = -p.z * 1000, r = p.z ? cornerCap : sideCap;
    if (flat) {
      fill(ctx, disc(x, y, r), trim);
      ctx.save();
      disc(x, y, r)(ctx);
      ctx.clip();
      fill(ctx, disc(x - Math.sign(x) * 30, y - Math.sign(y) * 30, r), shade(trim, neon ? .8 : .84));
      ctx.restore();
      outline(ctx, disc(x, y, r), flat.line, line(9));
      continue;
    }
    // Brushed metal: light and dark sweep round the plate the way they do on a lathe-turned dial.
    fill(ctx, disc(x, y, r + 5), '#00000066');
    const sweep = ctx.createConicGradient?.(Math.atan2(y, x) + .4, x, y);
    if (sweep) {
      const tones = [.42, 1.12, .6, .95, .46, 1.2, .62, .9, .42];
      tones.forEach((tone, i) => sweep.addColorStop(i / (tones.length - 1), tone > 1 ? tint(trim, tone - 1) : shade(trim, tone)));
    }
    fill(ctx, disc(x, y, r), sweep ?? trim);
    fill(ctx, disc(x, y, r), radial(ctx, x, y, r * .45, r, [[0, '#00000080'], [.35, '#00000000'], [.82, '#ffffff14'], [.9, '#ffffff59'], [.94, '#00000033'], [1, '#00000099']]));
    outline(ctx, disc(x, y, r * .8), alpha(shade(trim, .3), .55), 2);
    const sx = Math.sign(x), sy = Math.sign(y);
    const railX = (backX + frameX) / 2, railY = (backY + frameY) / 2;
    for (const [cx, cy] of p.z ? [[sx * railX, sy * (railY - 118)], [sx * (railX - 118), sy * railY]] : [[sx * railX, -92], [sx * railX, 92]]) {
      fill(ctx, disc(cx, cy, 8.5), shade(trim, .28));
      fill(ctx, disc(cx, cy, 6.6), linear(ctx, cx - 6, cy - 6, cx + 6, cy + 6, [[0, tint(trim, .5)], [1, shade(trim, .5)]]));
      ctx.beginPath();
      ctx.moveTo(cx - 4.4, cy - 2.6);
      ctx.lineTo(cx + 4.4, cy + 2.6);
      ctx.strokeStyle = shade(trim, .2);
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The mark woven into the middle of the cloth: each world has its own. */
function paintCrest(ctx: CanvasRenderingContext2D, felt: string) {
  const ink = alpha(tint(felt, .75), neon ? .16 : .13);
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineJoin = ctx.lineCap = 'round';
  const star = (points: number, outer: number, inner: number) => {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const angle = i * Math.PI / points - Math.PI / 2, r = i % 2 ? inner : outer;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
  };
  const crossedCues = (reach: number, thick: number) => {
    for (const turn of [.62, -.62]) {
      ctx.save();
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.moveTo(-thick * .3, -reach);
      ctx.lineTo(thick * .3, -reach);
      ctx.lineTo(thick, reach);
      ctx.lineTo(-thick, reach);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };
  if (world.id === 'cartoon') {
    ctx.lineWidth = 16;
    star(5, 190, 92);
    ctx.stroke();
    star(5, 128, 62);
    ctx.fill();
  } else if (neon) {
    ctx.lineWidth = 5;
    for (const r of [210, 165, 120]) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r);
      ctx.closePath();
      ctx.stroke();
    }
    crossedCues(96, 6);
  } else {
    const arena = world.id === 'arena';
    ctx.lineWidth = arena ? 7 : 4;
    for (const r of arena ? [215] : [215, 200, 118]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); }
    if (arena) {
      ctx.lineWidth = 26;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, 178, i * Math.PI / 2 + .22, (i + 1) * Math.PI / 2 - .22); ctx.stroke(); }
    } else for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI / 12);
      ctx.beginPath();
      ctx.ellipse(0, -159, 6, 26, 0, 0, 7);
      ctx.fill();
      ctx.restore();
    }
    crossedCues(arena ? 128 : 92, arena ? 9 : 6);
    star(4, arena ? 46 : 38, 13);
    ctx.fill();
  }
  ctx.restore();
}

function paintCloth(ctx: CanvasRenderingContext2D, felt: string, look: TableLook) {
  const bed: [number, number, number, number] = [-659, -1294, 1318, 2588];
  const mouths = pockets.map((_, index) => polygon(pocketMouth(index).map(([x, z]) => [x * 1000, -z * 1000] as [number, number])));
  ctx.fillStyle = felt;
  ctx.fillRect(...bed);
  for (const mouth of mouths) fill(ctx, mouth, felt);
  if (flat) {
    const { pattern, strength } = flat.cloth;
    if (pattern === 'stripes') {
      // Mown stripes with a curl to them, like a cartoon lawn.
      ctx.fillStyle = alpha('#ffffff', strength);
      for (let y = -1270; y < 1270; y += 254) {
        ctx.beginPath();
        ctx.moveTo(-659, y);
        ctx.quadraticCurveTo(0, y + 74, 659, y);
        ctx.lineTo(659, y + 127);
        ctx.quadraticCurveTo(0, y + 201, -659, y + 127);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (pattern === 'grid') {
      ctx.strokeStyle = alpha(tint(felt, .6), strength * 3);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -508; x < 635; x += 127) { ctx.moveTo(x, -1270); ctx.lineTo(x, 1270); }
      for (let y = -1143; y < 1270; y += 127) { ctx.moveTo(-635, y); ctx.lineTo(635, y); }
      ctx.stroke();
    }
    if (neon) {
      ctx.fillStyle = radial(ctx, 0, 0, 0, 1350, [[0, alpha(tint(felt, .3), .34)], [.6, alpha(felt, 0)], [1, '#05060c80']]);
      ctx.fillRect(...bed);
    }
  } else {
    fillTile(ctx, weave(), .62, bed);
    const lamp = (world.paint.style === 'realistic' && world.paint.lamp) || '#fff1cf';
    const pool = (y: number, strength: number) => {
      ctx.save();
      ctx.translate(0, y);
      ctx.scale(1, 1.25);
      ctx.fillStyle = radial(ctx, 0, 0, 0, 720, [[0, alpha(lamp, strength)], [.45, alpha(lamp, strength * .42)], [1, alpha(lamp, 0)]]);
      ctx.fillRect(-659, -1100, 1318, 2200);
      ctx.restore();
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(...bed);
    ctx.clip();
    // Three shades hang down the middle of a club table; an arena rig lights the whole bed.
    if (world.id === 'premium') for (const y of [-720, 0, 720]) pool(y, .15);
    else { pool(-420, .13); pool(420, .13); }
    ctx.fillStyle = radial(ctx, 0, 0, 300, 1480, [[0, '#00060c00'], [.5, '#00060c0c'], [.78, '#00060c42'], [1, '#00060c96']]);
    ctx.fillRect(...bed);
    ctx.restore();
  }
  paintCrest(ctx, felt);

  const head = -poolMarks.headString * 1000, foot = -poolMarks.footSpot * 1000;
  const mark = flat ? alpha('#ffffff', neon ? .3 : .5) : look.snooker ? '#f6dfcd99' : '#ffffff3a';
  ctx.strokeStyle = mark;
  ctx.lineCap = 'round';
  ctx.lineWidth = flat ? line(7) : 2.6;
  if (flat && !neon) ctx.setLineDash([22, 20]);
  ctx.beginPath();
  if (look.snooker) {
    const baulk = -snookerMarks.baulk * 1000, d = snookerMarks.d * 1000;
    ctx.moveTo(-noseX, baulk);
    ctx.lineTo(noseX, baulk);
    ctx.moveTo(-d, baulk);
    ctx.arc(0, baulk, d, Math.PI, 0, true);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [x, z] of snookerMarks.spots) fill(ctx, disc(x * 1000, -z * 1000, flat ? 7 : 5), flat ? '#ffffff8c' : '#00000066');
  } else {
    ctx.moveTo(-noseX, head);
    ctx.lineTo(noseX, head);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const y of [head, foot]) fill(ctx, disc(0, y, flat ? 10 : 7), flat ? '#ffffff80' : '#00000059');
  }

  // The rails stand over the cloth and shade its edge.
  const reach = flat ? 26 : 62;
  for (const [nx, ny] of sides) {
    ctx.fillStyle = linear(ctx, nx * noseX, ny * noseY, nx * (noseX - reach), ny * (noseY - reach), flat
      ? [[0, neon ? '#05060c66' : '#1b0f5230'], [1, neon ? '#05060c00' : '#1b0f5230']] : [[0, '#000000a6'], [.3, '#00000052'], [1, '#00000000']]);
    if (nx) ctx.fillRect(nx < 0 ? -noseX : noseX - reach, -noseY, reach, 2 * noseY);
    else ctx.fillRect(-noseX, ny < 0 ? -noseY : noseY - reach, 2 * noseX, reach);
  }
  if (!flat) for (const p of pockets) {
    // Cloth darkens as it rolls over the slate into the drop.
    const x = p.x * 1000, y = -p.z * 1000, r = pocketMouthRadius(p) * 1000;
    fill(ctx, disc(x, y, r + 46), radial(ctx, x, y, r - 4, r + 46, [[0, '#000000b8'], [.4, '#0000004d'], [1, '#00000000']]));
  }
}

function paintCushions(ctx: CanvasRenderingContext2D, cloth: string) {
  for (const c of cushions) {
    if (c.jaw) continue;
    const path = polygon(cushionOutline(c, cushionDepth / 1000, .003).map(({ x, z }) => [x * 1000, -z * 1000] as [number, number]));
    const nx = c.ax === c.bx ? Math.sign(c.ax) : 0, ny = c.az === c.bz ? -Math.sign(c.az) : 0;
    if (flat) {
      fill(ctx, path, linear(ctx, nx * backX, ny * backY, nx * noseX, ny * noseY, [[0, cloth], [.52, cloth], [.521, tint(cloth, neon ? .12 : .24)], [1, tint(cloth, neon ? .12 : .24)]]));
      outline(ctx, path, flat.line, line(6));
      continue;
    }
    fill(ctx, path, linear(ctx, nx * backX, ny * backY, nx * noseX, ny * noseY, [[0, shade(cloth, .4)], [.12, shade(cloth, .82)], [.45, tint(cloth, .04)],
      [.78, tint(cloth, .2)], [.9, tint(cloth, .38)], [.97, cloth], [1, shade(cloth, .55)]]));
    path(ctx);
    fillTile(ctx, weave(), .62, undefined);
    outline(ctx, path, '#00000070', 1.4);
  }
}

function paintInlays(ctx: CanvasRenderingContext2D, look: TableLook, accent: string) {
  const pearl = flat ? accent : mix(accent, '#fdf6e8', .35);
  const inlaid = (path: Path) => {
    fill(ctx, path, pearl);
    outline(ctx, path, flat ? flat.line : '#00000090', flat ? line(4) : 1.6);
  };
  if (look.venue?.championship) for (const { x, z, width: w, depth, diamond } of championshipInlays) {
    ctx.save();
    ctx.translate(x * 1000, -z * 1000);
    if (diamond) ctx.rotate(Math.PI / 4);
    ctx.fillStyle = accent;
    ctx.fillRect(-w * 500, -depth * 500, w * 1000, depth * 1000);
    ctx.restore();
  }
  for (const { x, z, width: w, depth, diamond, round } of railSights(look.venue?.motif, .737, 1.372)) {
    const cx = x * 1000, cy = -z * 1000, hw = w * 640, hh = depth * 640;
    if (round) inlaid(disc(cx, cy, hw));
    else if (diamond) inlaid(polygon([[cx, cy - hh * 1.35], [cx + hw, cy], [cx, cy + hh * 1.35], [cx - hw, cy]]));
    else inlaid(polygon([[cx - hw, cy - hh], [cx + hw, cy - hh], [cx + hw, cy + hh], [cx - hw, cy + hh]]));
  }
}

function paintPockets(ctx: CanvasRenderingContext2D, look: TableLook, trim: string) {
  for (const p of pockets) {
    const x = p.x * 1000, y = -p.z * 1000, r = pocketMouthRadius(p) * 1000;
    if (flat) {
      fill(ctx, disc(x, y, r + 11), neon ? shade(trim, .55) : trim);
      outline(ctx, disc(x, y, r + 11), flat.line, line(6));
      fill(ctx, disc(x, y, r), flat.pocket);
      if (neon) {
        ctx.save();
        ctx.shadowColor = alpha(trim, .9);
        ctx.shadowBlur = 22;
        outline(ctx, disc(x, y, r), trim, 4);
        ctx.restore();
      } else {
        // A crescent of light on the far wall gives the hole its depth.
        ctx.save();
        disc(x, y, r)(ctx);
        ctx.clip();
        fill(ctx, disc(x + Math.sign(x) * r * .2, y + Math.sign(y) * r * .2, r), mix(flat.pocket, flat.line, .2));
        fill(ctx, disc(x - Math.sign(x) * r * .16, y - Math.sign(y || 1) * r * .16, r * .98), flat.pocket);
        ctx.restore();
        outline(ctx, disc(x, y, r), flat.line, line(6));
      }
      continue;
    }
    // Stitched leather collar, metal lip, then a drop with a glint of the far wall.
    fill(ctx, disc(x, y, r + 15), radial(ctx, x, y, r, r + 15, [[0, '#120c0a'], [.5, '#3a2a22'], [1, '#17100d']]));
    ctx.save();
    ctx.setLineDash([5, 6]);
    outline(ctx, disc(x, y, r + 10.5), '#c9a97a88', 1.8);
    ctx.restore();
    outline(ctx, disc(x, y, r + 3), trim, look.venue?.championship ? 6 : 3.4);
    outline(ctx, disc(x, y, r + 4.6), alpha(tint(trim, .6), .7), 1.1);
    fill(ctx, disc(x, y, r + 1), radial(ctx, x, y, 0, r + 1, [[0, '#000000'], [.62, '#030203'], [.84, '#0e0908'], [1, '#2c1f19']]));
    ctx.save();
    disc(x, y, r)(ctx);
    ctx.clip();
    const outX = Math.sign(x), outY = p.z ? Math.sign(y) : 0, reach = Math.hypot(outX, outY);
    fill(ctx, disc(x, y, r), linear(ctx, x + outX / reach * r, y + outY / reach * r, x, y, [[0, '#8a6a4a5e'], [.35, '#4a382a30'], [1, '#00000000']]));
    ctx.restore();
  }
}

/** The whole table from above, ready to have balls set on it. */
export function paintTable(ctx: CanvasRenderingContext2D, look: TableLook) {
  const { venue } = look;
  const [, cushionColor, wood] = tableFinish(look.tableStyle, look.snooker, venue);
  const felt = overheadFelt(look.tableStyle, look.snooker, venue);
  const accent = venue?.accent ?? (flat ? flat.card.accent : '#d9c797');
  const trim = venue?.trim ?? (flat ? flat.card.accent : world.id === 'arena' ? '#aab4c2' : '#c2a060');
  paintRails(ctx, wood, accent, look);
  paintCastings(ctx, trim);
  paintCloth(ctx, felt, look);
  paintCushions(ctx, mix(felt, cushionColor, .45));
  paintInlays(ctx, look, accent);
  paintPockets(ctx, look, trim);
}
/** The cloth colour a ball on this table picks up from below. */
export const clothColor = (look: TableLook) => overheadFelt(look.tableStyle, look.snooker, look.venue);
