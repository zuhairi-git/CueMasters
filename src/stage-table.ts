import { cushions, length, noseInset, pocketMouthRadius, pockets, poolMarks, snookerMarks, width } from './physics';
import { cushionOutline, pocketMouth } from './pocket-outline';
import { alpha, fillTile, linear, pixelTile, radial, roundedBox, seeded, tileNoise, type Surface } from './stage-canvas';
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
/** Where the lamps hang along the middle of the table, and how high over the cloth: three shades in a club, two banks of an arena rig. */
export const lampRow = world.id === 'premium' ? [-720, 0, 720] : [-440, 440], lampHeight = world.id === 'premium' ? 950 : 1250;
const lampColor = (world.paint.style === 'realistic' && world.paint.lamp) || '#fff1cf';
/** Half the area the finished table covers, room for its glow included. */
export const tableHalf = { x: frameX + 40, y: frameY + 40 };

export type TableLook = { snooker: boolean; tableStyle: string; venue?: CareerTable };

let clothTile: Surface | undefined | null = null;
let napTile: Surface | undefined | null = null;
let woodTile: Surface | undefined | null = null;
/**
 * Worsted wool close up: a twill of fine threads, each a little lighter or darker than its neighbours.
 * Every thread is measured against those round it and changes along its length, so the tile holds nothing that
 * would show as a band or a line across the table.
 */
function weave() {
  if (clothTile !== null) return clothTile;
  const size = 256, next = seeded(71);
  const threads = () => {
    const spun = tileNoise(size, 9, Math.floor(next() * 1e6)), shades = Array.from({ length: size * size }, (_, at) => spun(at % size, Math.floor(at / size) * 9 / size));
    return (thread: number, along: number) => {
      const row = along * size, near = (step: number) => shades[row + (thread + step + size) % size];
      return near(0) - (near(-2) + near(-1) + near(1) + near(2)) / 4;
    };
  };
  const warp = threads(), weft = threads(), fibre = Array.from({ length: size * size }, () => next() - .5);
  return clothTile = pixelTile(size, size, (x, y) => {
    const over = (x + y) % 4 < 2, at = y * size + x;
    const value = (over ? warp(x, y) * .5 + .045 : weft(y, x) * .36 - .045) + (fibre[at] - fibre[(at + size * 2 + 1) % fibre.length] * .6) * .42;
    return value > 0 ? [255, 255, 250, value * 46] : [0, 6, 12, -value * 80];
  });
}
/** Where the nap lies this way or that, brushed along the table. One tile is longer than the table, so it is never seen to repeat. */
function nap() {
  if (napTile !== null) return napTile;
  const broad = tileNoise(5, 3, 13), patch = tileNoise(17, 9, 29), brush = tileNoise(48, 8, 53);
  return napTile = pixelTile(128, 128, (x, y) => {
    const value = (broad(x / 25.6, y / 42.67) - .5) * .5 + (patch(x / 7.53, y / 14.22) - .5) * .4 + (brush(x / 2.67, y / 16) - .5) * .28;
    return value > 0 ? [255, 255, 240, value * 26] : [0, 8, 14, -value * 58];
  });
}
/** Figured hardwood, its grain along x: bent year rings, pores drawn out along them, and a curl that shimmers across. */
function hardwood() {
  if (woodTile !== null) return woodTile;
  const drift = tileNoise(5, 2, 5), bend = tileNoise(17, 4, 19), curl = tileNoise(43, 3, 17), hair = tileNoise(18, 64, 43), pore = tileNoise(112, 64, 97);
  return woodTile = pixelTile(1536, 128, (x, y) => {
    const warped = y / 128 * 5 + drift(x / 307.2, y / 64) * 3.4 + bend(x / 90.35, y / 32) * .55, ring = warped - Math.floor(warped);
    // A year ring darkens slowly, then ends in a crisp line.
    const year = ring < .86 ? .5 - ring * .75 : -.145 + (ring - .86) * 4.6;
    const value = year * .8 + (curl(x / 35.72, y / 42.67 + ring * .2) - .5) * .62 + (hair(x / 85.33, y / 2) - .5) * .42 - (pore(x / 13.71, y / 2) > .8 ? .3 : 0);
    return value > 0 ? [255, 190, 112, Math.min(130, value * 120)] : [18, 4, 0, Math.min(190, -value * 215)];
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

/** One of the four rails, mitred halfway round the corners of the cabinet. */
const rail = (nx: number, ny: number): Path => ctx => {
  const facing = Math.atan2(ny, nx), eighth = Math.PI / 4;
  // Round the corner that is met first going clockwise, then the other one.
  const corner = (turn: number): [number, number] => [Math.sign(Math.cos(turn)) * (frameX - frameRadius), Math.sign(Math.sin(turn)) * (frameY - frameRadius)];
  const back = (turn: number): [number, number] => [Math.sign(Math.cos(turn)) * backX, Math.sign(Math.sin(turn)) * backY];
  ctx.beginPath();
  ctx.moveTo(...back(facing - eighth));
  ctx.arc(...corner(facing - eighth), frameRadius, facing - eighth, facing);
  ctx.arc(...corner(facing + eighth), frameRadius, facing, facing + eighth);
  ctx.lineTo(...back(facing + eighth));
  ctx.closePath();
};
/** How much of a lamp's light is left at `share` of its reach: full underneath, then an ever softer fall. */
const falloff = (share: number) => ((1 + 5 * share * share) ** -1.5 - 6 ** -1.5) / (1 - 6 ** -1.5);
const light = (color: string, strength: number): [number, string][] => Array.from({ length: 11 }, (_, i) => [i / 10, alpha(color, strength * falloff(i / 10))]);
/** Light on an ellipse round a point. */
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, halfX: number, halfY: number, color: string, strength: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(halfX, halfY);
  ctx.fillStyle = radial(ctx, 0, 0, 0, 1, light(color, strength));
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, 7);
  ctx.fill();
  ctx.restore();
}

function paintFlatRails(ctx: CanvasRenderingContext2D, paint: FlatPaint, wood: string, accent: string, look: TableLook) {
  ctx.save();
  frame()(ctx);
  ctx.clip();
  const raised = tint(wood, neon ? .12 : .3);
  for (const [nx, ny] of sides) {
    fill(ctx, polygon(nx
      ? [[nx * frameX, -frameY], [nx * backX, -backY], [nx * backX, backY], [nx * frameX, frameY]]
      : [[-frameX, ny * frameY], [-backX, ny * backY], [backX, ny * backY], [frameX, ny * frameY]]),
    linear(ctx, nx * frameX, ny * frameY, nx * backX, ny * backY, [[0, raised], [.34, raised], [.341, wood], [1, wood]]));
  }
  ctx.restore();
  const strip = paint.inlay === 'strip';
  ctx.save();
  if (strip) { ctx.shadowColor = alpha(accent, .8); ctx.shadowBlur = 26; }
  ctx.lineCap = 'round';
  if (!strip && !look.venue?.championship) ctx.setLineDash([1, 24]);
  outline(ctx, frame(-18), accent, look.venue?.championship ? 10 : strip ? 5 : 7);
  ctx.restore();
  outline(ctx, frame(), paint.line, line(12));
}

function paintRails(ctx: CanvasRenderingContext2D, wood: string, accent: string, look: TableLook) {
  const grain = world.paint.style === 'realistic' && world.paint.grain;
  const base = grain ? mix(wood, '#8a4520', .62) : wood;
  sides.forEach(([nx, ny], i) => {
    const path = rail(nx, ny);
    // Rounded at both shoulders. The outer one turns away from the lamps, the inner one towards them.
    fill(ctx, path, linear(ctx, nx * frameX, ny * frameY, nx * backX, ny * backY, [[0, shade(base, .2)], [.06, shade(base, .5)], [.16, shade(base, .84)],
      [.32, base], [.6, tint(base, .05)], [.76, tint(base, .13)], [.88, shade(base, .86)], [.95, shade(base, .42)], [1, shade(base, .14)]]));
    if (grain) {
      ctx.save();
      // Each rail is cut from another part of the plank.
      ctx.translate(nx * 735 + ny * 410, ny * 1370 + nx * 230);
      fillTile(ctx, hardwood(), .74, undefined, (nx ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0));
      ctx.restore();
    }
    // Lacquer mirrors the lamps on the shoulder that faces them, sharp in the middle and lost towards the corners.
    const along = nx ? frameY : frameX, crest = 17;
    const bar = (from: number, to: number, stops: [number, string][]) => {
      ctx.fillStyle = nx ? linear(ctx, 0, -along, 0, along, stops) : linear(ctx, -along, 0, along, 0, stops);
      if (nx) ctx.fillRect(nx > 0 ? backX + from : -backX - to, -along + frameRadius, to - from, 2 * (along - frameRadius));
      else ctx.fillRect(-along + frameRadius, ny > 0 ? backY + from : -backY - to, 2 * (along - frameRadius), to - from);
    };
    bar(crest - 3, crest + 3, [[0, alpha(lampColor, 0)], [.2, alpha(lampColor, .1)], [.5, alpha(lampColor, .16)], [.8, alpha(lampColor, .1)], [1, alpha(lampColor, 0)]]);
    for (const lamp of nx ? lampRow : [0]) {
      const x = nx ? nx * (backX + crest) : lamp, y = nx ? lamp : ny * (backY + crest);
      if (world.id === 'premium') {
        glow(ctx, x, y, nx ? 26 : 330, nx ? 330 : 26, lampColor, .34);
        glow(ctx, x, y, nx ? 5 : 170, nx ? 170 : 5, '#ffffff', .8);
      } else {
        // A bank of panels is mirrored as a row of long bright bars.
        glow(ctx, x, y, nx ? 26 : 480, nx ? 480 : 26, lampColor, .34);
        const at = (offset: number) => .5 + ((nx ? y : x) + offset) / 2 / along;
        for (const step of [-124, 0, 124]) bar(crest - 2.6, crest + 2.6, [[at(step - 60), alpha(lampColor, 0)], [at(step - 46), alpha(lampColor, .55)], [at(step + 46), alpha(lampColor, .55)], [at(step + 60), alpha(lampColor, 0)]]);
      }
    }
  });
  // The mitres show as dark hairlines under the castings, and the ends of the table fall away from the lamps.
  ctx.strokeStyle = '#00000088';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const cut = frameRadius * (1 - Math.SQRT1_2);
  for (const x of [-1, 1]) for (const y of [-1, 1]) { ctx.moveTo(x * (frameX - cut), y * (frameY - cut)); ctx.lineTo(x * backX, y * backY); }
  ctx.stroke();
  fill(ctx, frame(), radial(ctx, 0, 0, 700, 1650, [[0, '#00000000'], [.35, '#0000000c'], [.7, '#0000003c'], [1, '#00000078']]));
  // Metal stringing let into the wood: the cut is dark on one side and catches the light on the other.
  const wide = look.venue?.championship ? 6 : 3;
  outline(ctx, frame(-15), '#00000080', wide + 2.4);
  outline(ctx, frame(-15), alpha(shade(accent, .86), .95), wide);
  outline(ctx, frame(-15.8), alpha(tint(accent, .5), .55), .9);
}
/** The edge of the cabinet, over wood and castings alike: a turned shoulder, then the drop to the floor. */
function paintEdge(ctx: CanvasRenderingContext2D) {
  outline(ctx, frame(-7), '#0000002e', 14);
  outline(ctx, frame(-4), '#00000052', 8);
  outline(ctx, frame(-6.5), alpha(lampColor, .2), 1.6);
  outline(ctx, frame(-1), '#000000d8', 3.4);
}

function paintFlatCastings(ctx: CanvasRenderingContext2D, paint: FlatPaint, trim: string) {
  ctx.save();
  frame()(ctx);
  ctx.clip();
  for (const p of pockets) {
    const x = p.x * 1000, y = -p.z * 1000, r = p.z ? cornerCap : sideCap;
    fill(ctx, disc(x, y, r), trim);
    ctx.save();
    disc(x, y, r)(ctx);
    ctx.clip();
    fill(ctx, disc(x - Math.sign(x) * 30, y - Math.sign(y) * 30, r), shade(trim, neon ? .8 : .84));
    ctx.restore();
    outline(ctx, disc(x, y, r), paint.line, line(9));
  }
  ctx.restore();
}
/** Turned metal plates that hold the pockets, trimmed to the cabinet. */
function paintCastings(ctx: CanvasRenderingContext2D, trim: string) {
  const next = seeded(23);
  ctx.save();
  frame()(ctx);
  ctx.clip();
  for (const p of pockets) {
    const x = p.x * 1000, y = -p.z * 1000, r = p.z ? cornerCap : sideCap;
    const outward = p.z ? Math.atan2(Math.sign(y), Math.sign(x)) : x < 0 ? Math.PI : 0;
    // The plate stands proud of the wood and shades it.
    fill(ctx, disc(x, y, r + 20), radial(ctx, x, y, r - 4, r + 20, [[0, '#000000b0'], [.35, '#00000058'], [1, '#00000000']]));
    // Light streaks across turned metal in a fan: broad where the grooves face the lamps, dark in between.
    const wedges = 72, step = Math.PI * 2 / wedges;
    const sheen = (turn: number) => {
      const off = turn - outward;
      const tone = .5 + .72 * Math.cos(off + .12) ** 12 + .3 * Math.cos(off + 1.02) ** 20 + .42 * Math.cos(off - .86) ** 26 + .12 * Math.sin(off * 3 + .7) ** 2;
      return tone > .92 ? tint(trim, Math.min(.72, (tone - .92) * 1.25)) : shade(trim, tone + .08);
    };
    const sweep = ctx.createConicGradient?.(0, x, y);
    if (sweep) {
      for (let i = 0; i <= wedges; i++) sweep.addColorStop(i / wedges, sheen(i * step));
      fill(ctx, disc(x, y, r), sweep);
    } else for (let i = 0; i < wedges; i++) {
      // Older phones have no such gradient: thin blades do, each reaching under the next so that no seam shows.
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, i * step, (i + 1.6) * step);
      ctx.closePath();
      ctx.fillStyle = sheen((i + .5) * step);
      ctx.fill();
    }
    for (let i = 0; i < 16; i++) outline(ctx, disc(x, y, r * (.5 + i * .03 + next() * .02)), next() > .5 ? '#ffffff12' : '#00000018', .8 + next());
    // A raised rim round the plate, and a turned step inside it.
    fill(ctx, disc(x, y, r), radial(ctx, x, y, r * .45, r, [[0, '#00000090'], [.24, '#00000028'], [.42, '#00000000'], [.78, '#00000000'], [.84, '#00000048'], [.87, '#ffffff66'], [.92, '#ffffff14'], [1, '#00000080']]));
    const ax = Math.cos(outward) * r, ay = Math.sin(outward) * r;
    outline(ctx, disc(x, y, r - 2), linear(ctx, x - ax, y - ay, x + ax, y + ay, [[0, alpha(tint(trim, .7), .9)], [.5, alpha(tint(trim, .5), .6)], [1, alpha(tint(trim, .3), .1)]]), 1.8);
    const sx = Math.sign(x), sy = Math.sign(y);
    const railX = (backX + frameX) / 2, railY = (backY + frameY) / 2;
    for (const [cx, cy] of p.z ? [[sx * railX, sy * (railY - 112)], [sx * (railX - 112), sy * railY]] : [[sx * railX, -86], [sx * railX, 86]]) {
      fill(ctx, disc(cx, cy, 10), radial(ctx, cx, cy, 6, 10, [[0, '#000000a8'], [1, '#00000000']]));
      fill(ctx, disc(cx, cy, 6.8), linear(ctx, cx + sx * 6, cy + sy * 6, cx - sx * 6, cy - sy * 6, [[0, shade(trim, .4)], [.55, trim], [1, tint(trim, .7)]]));
      ctx.beginPath();
      ctx.moveTo(cx - 4.8, cy - 2.8);
      ctx.lineTo(cx + 4.8, cy + 2.8);
      ctx.strokeStyle = shade(trim, .14);
      ctx.lineWidth = 1.9;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The mark woven into the middle of the cloth: each world has its own. */
function paintCrest(ctx: CanvasRenderingContext2D, felt: string) {
  const ink = alpha(tint(felt, .75), flat ? neon ? .16 : .13 : .1);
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

/** Lines and spots for this game. */
function paintMarks(ctx: CanvasRenderingContext2D, look: TableLook) {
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
}
/** What years of play leave: cloth rubbed pale at the spots, the tracks of hard shots and a little chalk. */
function paintWear(ctx: CanvasRenderingContext2D, look: TableLook) {
  const next = seeded(307), head = -poolMarks.headString * 1000, foot = -poolMarks.footSpot * 1000;
  for (const y of look.snooker ? [-snookerMarks.baulk * 1000] : [head, foot]) {
    glow(ctx, 0, y, 120, 150, '#fff6e2', .07);
    glow(ctx, 0, y, 26, 34, '#fff6e2', .07);
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = (next() - .5) * 700, y = (i % 2 ? head : foot) + (next() - .5) * 620, turn = (next() - .5) * 1.1, run = 30 + next() * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(turn) * run, y + Math.cos(turn) * run);
    ctx.strokeStyle = alpha('#fff6e2', .015 + next() * .02);
    ctx.lineWidth = 2 + next() * 3;
    ctx.stroke();
  }
  // Chalk falls where the cue ball is struck from.
  for (let i = 0; i < 70; i++) {
    const near = i % 3 === 0, x = (next() - .5) * 1200, y = near ? 1240 - next() * 60 : head + (next() - .5) * 760;
    fill(ctx, disc(x, y, 1.4 + next() * 2.6), alpha('#a9d4ee', .05 + next() * .1));
  }
}

function paintCloth(ctx: CanvasRenderingContext2D, felt: string, look: TableLook) {
  const bed: [number, number, number, number] = [-659, -1294, 1318, 2588];
  const outlines = pockets.map((_, index) => pocketMouth(index).map(([x, z]) => [x * 1000, -z * 1000] as [number, number]));
  const mouths = outlines.map(polygon);
  if (flat) {
    ctx.fillStyle = felt;
    ctx.fillRect(...bed);
    for (const mouth of mouths) fill(ctx, mouth, felt);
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
    // The bed and the mouths of its pockets are one piece of cloth. All parts run clockwise, so that none cuts a hole in another.
    const parts = outlines.map(points => points.reduce((area, [x, y], i) => area + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0) < 0 ? [...points].reverse() : points);
    const piece: Path = ctx => {
      ctx.beginPath();
      ctx.rect(...bed);
      for (const points of parts) { points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); }
    };
    fill(ctx, piece, felt);
    // Everything printed on the cloth lies under its threads and under the light.
    paintCrest(ctx, felt);
    paintMarks(ctx, look);
    piece(ctx);
    fillTile(ctx, nap(), 24, undefined);
    piece(ctx);
    fillTile(ctx, weave(), 1.6, undefined);
    ctx.save();
    piece(ctx);
    ctx.clip();
    paintWear(ctx, look);
    // Light lifts the colour of the cloth itself and washes it out only a little.
    const lit = mix(shade(felt, 1.7), lampColor, .34);
    for (const y of lampRow) glow(ctx, 0, y, world.id === 'premium' ? 860 : 1000, world.id === 'premium' ? 980 : 1200, lit, .27);
    ctx.scale(1, 1.75);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 1080, [[0, '#00060c00'], [.2, '#00060c07'], [.4, '#00060c1b'], [.6, '#00060c3c'], [.8, '#00060c68'], [1, '#00060c9c']]);
    ctx.fillRect(-frameX, -frameY, 2 * frameX, 2 * frameY);
    ctx.restore();
  }
  if (flat) {
    paintCrest(ctx, felt);
    paintMarks(ctx, look);
  }

  // The rails stand over the cloth and shade its edge.
  const reach = flat ? 26 : 74;
  for (const [nx, ny] of sides) {
    ctx.fillStyle = linear(ctx, nx * noseX, ny * noseY, nx * (noseX - reach), ny * (noseY - reach), flat
      ? [[0, neon ? '#05060c66' : '#1b0f5230'], [1, neon ? '#05060c00' : '#1b0f5230']]
      : [[0, '#000000b8'], [.1, '#0000007c'], [.26, '#00000046'], [.5, '#0000001e'], [.76, '#00000009'], [1, '#00000000']]);
    if (nx) ctx.fillRect(nx < 0 ? -noseX : noseX - reach, -noseY, reach, 2 * noseY);
    else ctx.fillRect(-noseX, ny < 0 ? -noseY : noseY - reach, 2 * noseX, reach);
  }
  if (!flat) for (const [index, p] of pockets.entries()) {
    const x = p.x * 1000, y = -p.z * 1000, r = pocketMouthRadius(p) * 1000;
    // Between the jaws the cloth lies in the shade of both cushion ends.
    ctx.save();
    mouths[index](ctx);
    ctx.clip();
    ctx.fillStyle = '#00000084';
    if (p.z) ctx.fillRect(-frameX, y < 0 ? -frameY : noseY, 2 * frameX, frameY - noseY);
    ctx.fillRect(x < 0 ? -frameX : noseX, -noseY, frameX - noseX, 2 * noseY);
    ctx.restore();
    // Cloth darkens as it rolls over the slate into the drop.
    fill(ctx, disc(x, y, r + 58), radial(ctx, x, y, r - 2, r + 58, [[0, '#000000b0'], [.05, '#0000007c'], [.16, '#0000004c'], [.42, '#00000020'], [1, '#00000000']]));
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
    // Cloth drawn over rubber: tucked under the wood at the back, flat on top, then over a round nose.
    fill(ctx, path, linear(ctx, nx * backX, ny * backY, nx * noseX, ny * noseY, [[0, shade(cloth, .2)], [.05, shade(cloth, .52)], [.14, shade(cloth, .8)], [.36, shade(cloth, .92)],
      [.62, cloth], [.78, tint(cloth, .1)], [.87, tint(cloth, .25)], [.92, tint(cloth, .2)], [.97, shade(cloth, .8)], [1, shade(cloth, .38)]]));
    path(ctx);
    fillTile(ctx, weave(), 1.6, undefined, ny ? Math.PI / 2 : 0);
    // The nose is brightest beside a lamp and dies away towards the pockets.
    for (const lamp of nx ? lampRow : [0]) {
      // A side rail is two cushions with a pocket between them, each beside its own lamps.
      if (nx && (lamp + c.az * 1000) * (lamp + c.bz * 1000) >= 0) continue;
      glow(ctx, nx * (noseX + 9), nx ? lamp : ny * (noseY + 9), nx ? 11 : 460, nx ? 460 : 11, lampColor, .2);
    }
    const [ax, ay, bx, by] = [c.ax * 1000, -c.az * 1000, c.bx * 1000, -c.bz * 1000];
    path(ctx);
    ctx.fillStyle = linear(ctx, ax, ay, bx, by, [[0, '#00060c70'], [.05, '#00060c30'], [.18, '#00060c08'], [.5, '#00060c00'], [.82, '#00060c08'], [.95, '#00060c30'], [1, '#00060c70']]);
    ctx.fill();
    outline(ctx, path, '#00000078', 1.4);
  }
}

function paintInlays(ctx: CanvasRenderingContext2D, look: TableLook, accent: string) {
  const pearl = flat ? accent : mix(accent, '#fdf6e8', .35);
  const inlaid = (path: Path, cx: number, cy: number, half: number) => {
    // Mother of pearl: the sheen turns from cool to warm across a piece sunk a hair below the lacquer.
    fill(ctx, path, flat ? pearl : linear(ctx, cx - half, cy - half, cx + half, cy + half, [[0, shade(pearl, .72)], [.3, mix(pearl, '#dfeef0', .5)], [.52, tint(pearl, .6)], [.74, mix(pearl, '#f3d9d6', .5)], [1, shade(pearl, .84)]]));
    outline(ctx, path, flat ? flat.line : '#000000b8', flat ? line(4) : 1.9);
  };
  if (look.venue?.championship) for (const { x, z, width: w, depth, diamond } of championshipInlays) {
    ctx.save();
    // On a lit table the diamonds lie in the wood just behind the cushion, clear of its cloth and of the sights further out.
    const set = diamond && !flat, half = set ? 8 : w * 500, behind = 13;
    if (!set) ctx.translate(x * 1000, -z * 1000);
    else if (Math.abs(z) > 1) ctx.translate(x * 1000, -Math.sign(z) * (backY + behind));
    else ctx.translate(Math.sign(x) * (backX + behind), -z * 1000);
    if (diamond) ctx.rotate(Math.PI / 4);
    ctx.fillStyle = accent;
    ctx.fillRect(-half, set ? -half : -depth * 500, half * 2, set ? half * 2 : depth * 1000);
    ctx.restore();
  }
  for (const { x, z, width: w, depth, diamond, round } of railSights(look.venue?.motif, .737, 1.372)) {
    const cx = x * 1000, cy = -z * 1000, hw = w * 640, hh = depth * 640;
    if (round) inlaid(disc(cx, cy, hw), cx, cy, hw);
    else if (diamond) inlaid(polygon([[cx, cy - hh * 1.35], [cx + hw, cy], [cx, cy + hh * 1.35], [cx - hw, cy]]), cx, cy, hw);
    else inlaid(polygon([[cx - hw, cy - hh], [cx + hw, cy - hh], [cx + hw, cy + hh], [cx - hw, cy + hh]]), cx, cy, Math.max(hw, hh));
  }
}

function paintPockets(ctx: CanvasRenderingContext2D, look: TableLook, trim: string) {
  for (const [index, p] of pockets.entries()) {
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
    // Leather lines the pocket from jaw to jaw round the back; on the side of the bed the cloth itself rolls in.
    const jaws = pocketMouth(index).map(([px, pz]) => [px * 1000 - x, -pz * 1000 - y]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b)).slice(0, 2).map(([px, py]) => Math.atan2(py, px));
    const outX = Math.sign(x) * (p.z ? Math.SQRT1_2 : 1), outY = p.z ? Math.sign(y) * Math.SQRT1_2 : 0, outward = Math.atan2(outY, outX);
    const spread = Math.max(...jaws.map(jaw => Math.acos(Math.cos(jaw - outward)))) + .06;
    const collar = (at: number, thickness: number, style: string | CanvasGradient) =>
      outline(ctx, () => { ctx.beginPath(); ctx.arc(x, y, at, outward - spread, outward + spread); }, style, thickness);
    fill(ctx, disc(x, y, r + 1), '#050303');
    collar(r + 8, 21, '#0000008a');
    collar(r + 7, 16, radial(ctx, x, y, r - 1, r + 15, [[0, '#0c0705'], [.28, '#3f2b20'], [.5, '#5b4031'], [.74, '#33231a'], [1, '#0d0806']]));
    ctx.save();
    ctx.setLineDash([5.5, 5]);
    collar(r + 11.6, 2.6, '#0000008c');
    collar(r + 11, 1.7, '#d8bb8cc8');
    ctx.restore();
    collar(r + 1.4, look.venue?.championship ? 5 : 3, linear(ctx, x - outX * r, y - outY * r, x + outX * r, y + outY * r, [[0, shade(trim, .4)], [.6, shade(trim, .85)], [1, tint(trim, .35)]]));
    // Seen from over the bed, the far wall of the drop catches the lamps and the bottom slides in under the near one.
    ctx.save();
    disc(x, y, r)(ctx);
    ctx.clip();
    const drop = ctx.createRadialGradient(x - outX * r * .3, y - outY * r * .3, r * .6, x, y, r);
    for (const [offset, color] of [[0, '#020101'], [.3, '#0d0705'], [.62, '#281a13'], [.86, '#4c3526'], [1, '#241710']] as const) drop.addColorStop(offset, color);
    fill(ctx, disc(x, y, r), drop);
    fill(ctx, disc(x, y, r), linear(ctx, x - outX * r, y - outY * r, x + outX * r, y + outY * r, [[0, '#000000e0'], [.3, '#00000088'], [.75, '#00000000']]));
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
  if (flat) {
    paintFlatRails(ctx, flat, wood, accent, look);
    paintFlatCastings(ctx, flat, trim);
  } else {
    paintRails(ctx, wood, accent, look);
    paintCastings(ctx, trim);
    paintEdge(ctx);
  }
  paintCloth(ctx, felt, look);
  paintCushions(ctx, mix(felt, cushionColor, .45));
  paintInlays(ctx, look, accent);
  paintPockets(ctx, look, trim);
}
/** The cloth colour a ball on this table picks up from below. */
export const clothColor = (look: TableLook) => overheadFelt(look.tableStyle, look.snooker, look.venue);
