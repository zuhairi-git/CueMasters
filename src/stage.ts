import { glyphSize, rgb, shadeBall, type BallLight, type BallLook } from './stage-ball';
import { alpha, asImage, createSurface, radial, type Surface } from './stage-canvas';
import { paintCue } from './stage-cue';
import { StageEffects, type Burst } from './stage-fx';
import { guidePlan, paintForecast, paintGuides, powerColor } from './stage-guides';
import { paintRoom, type RoomTones } from './stage-room';
import { clothColor, frameX, frameY, lampHeight, lampRow, paintTable, tableHalf } from './stage-table';
import { StageView } from './stage-view';
import { length, magnetReach, pockets, radius, width, type BallOrientation } from './physics';
import { ballColor } from './svg-ball';
import { calledPocketColor, type TableState } from './table-state';
import { world } from './worlds';

const flat = world.paint.style === 'flat' ? world.paint : undefined;
const neon = world.id === 'neon';
export const powerColors = { thunder: neon ? '#8fdcea' : '#7fd6ff', magnet: neon ? '#c3a6ee' : '#c58bff', shockwave: neon ? '#e8955a' : '#ff9a3c' } as const;
const specialColors = { gold: neon ? '#e8c45c' : '#ffd23f', heart: neon ? '#e79ac6' : '#ff6f91', bomb: neon ? '#e8955a' : '#ff8a2a' } as const;

export type StageQuality = 'Low' | 'Medium' | 'High' | 'Ultra' | 'TV';
/** Sharpness of the picture, the longest side of the painted table and of one ball, in pixels. */
const budgets: Record<StageQuality, { ratio: number; pixels: number; table: number; ball: number }> = {
  // Televisions pair a 4K screen with little memory and a slow chip.
  TV: { ratio: 1, pixels: 1920 * 1080, table: 1700, ball: 72 },
  Low: { ratio: 1.5, pixels: 1.4e6, table: 1500, ball: 52 },
  Medium: { ratio: 1.5, pixels: 3e6, table: 2000, ball: 72 },
  High: { ratio: 2.5, pixels: 6e6, table: 2700, ball: 104 },
  Ultra: { ratio: 3, pixels: 10e6, table: 3400, ball: 144 },
};

/** On a phone nobody sees the last step of sharpness, and it would cost every frame half as many pixels again. */
const phoneSide = 600, phoneRatio = 2;
/** The soft darkness under and between balls, from its middle to its edge: where it begins, and how dark it is on the way. */
const shades = {
  lamp: { from: .3 / 1.42, stops: [[0, 1], [.42, .74], [.72, .24], [1, 0]] },
  contact: { from: .8 / 1.42, stops: [[0, .66], [.33, .376], [.62, .1], [1, 0]] },
  crevice: { from: 0, stops: [[0, 1], [.4, .54], [1, 0]] },
} as const;
const shadeSize = 128;

type Sprite = { surface: Surface; context: CanvasRenderingContext2D; image: ImageData; orientation?: BallOrientation | null; key?: string };
const defaultTurn: BallOrientation = [0, 0, 0, 1];

/**
 * The table from above, painted on a canvas. The room and the table are each painted once and kept;
 * every frame lays them down and adds what moves: lit balls that really turn, their shadows and
 * trails, the guides, the cue, and sparks from whatever the balls just hit.
 */
export class StageTable {
  private view = new StageView();
  private context: CanvasRenderingContext2D;
  private w = 1280;
  private h = 720;
  private ratio = 1;
  private quality: StageQuality = 'High';
  private room?: { surface: Surface; key: string };
  private table?: { surface: Surface; key: string; scale: number };
  private tableDue = 0;
  /** Counts the paintings of the room and the table. */
  private paintings = 0;
  /** Room and table laid together, for as long as neither moves: a frame then begins with one picture instead of two. */
  private backdrop?: { surface: Surface; key: string };
  private backdropNext = '';
  private softness = new Map<keyof typeof shades, Surface>();
  private sprites: (Sprite | undefined)[] = [];
  private looks: BallLook[] = [];
  private looksKey = '';
  private light: BallLight;
  private drawn = '';
  readonly fx: StageEffects;
  /** Seconds of real time; a script that renders stills brings its own. */
  clock = () => performance.now() / 1000;

  /** Colours of the theme or season worn, for the worlds whose room wears them too. */
  tones?: Partial<RoomTones>;

  constructor(private canvas: Surface) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('This device cannot draw the table');
    this.context = context;
    const lamp = world.paint.style === 'realistic' ? world.paint.lamp ?? '#fff3d8' : '#ffffff';
    this.light = {
      style: flat ? neon ? 'neon' : 'toon' : world.id === 'premium' ? 'lamps' : 'panel',
      lamp: rgb(lamp), cloth: rgb('#1f6a50'), line: rgb(flat?.line ?? '#000000'), outline: flat ? neon ? .05 : .13 : 0,
    };
    this.fx = new StageEffects({ look: flat ? neon ? 'neon' : 'toon' : 'lit', line: flat?.line ?? '#000000', accent: flat?.guides[1] ?? '#ffd98a', cloth: '#1f6a50' });
  }

  setQuality(quality: StageQuality) {
    this.quality = quality;
    this.fx.rich = quality !== 'Low';
    this.sprites = [];
    this.table = this.room = this.backdrop = undefined;
    this.measure();
  }
  set calm(calm: boolean) { this.fx.calm = calm; if (calm) this.fx.clear(); }

  resize(w: number, h: number, top: number, bottom: number, zoom = 1, left = 0, right = w) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.view.resize(w, h, top, bottom, zoom, left, right);
    this.measure();
    this.drawn = '';
  }
  private measure() {
    const budget = budgets[this.quality];
    const screen = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    const sharpest = this.quality === 'High' && Math.min(this.w, this.h) < phoneSide ? phoneRatio : budget.ratio;
    this.ratio = Math.min(screen, sharpest, Math.sqrt(budget.pixels / (this.w * this.h)));
    const width = Math.round(this.w * this.ratio), height = Math.round(this.h * this.ratio);
    // Setting either side wipes a canvas and throws its memory away, so only a real change does it.
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }
  get landscape() { return this.view.landscape; }
  panBy(dx: number, dy: number) { this.view.panBy(dx, dy); }
  resetPan() { this.view.resetPan(); }
  project(x: number, z: number) { return this.view.project(x, z); }
  locate(sx: number, sy: number) { return this.view.locate(sx, sy); }
  pick(sx: number, sy: number, rails = false) { return this.view.pick(sx, sy, rails); }
  /** A show for a power or a special ball, at a place on the table. */
  burst(kind: Burst, x: number, z: number, color?: string) { this.fx.burst(kind, x, z, color); }

  private layers(state: TableState) {
    const { view, ratio } = this;
    const look = state.snooker + '|' + (state.venue?.id ?? state.tableStyle);
    // Zooming in stretches the finished room along with the table; only a smaller table shows more of it.
    const { rest } = view, base = view.scale / Math.max(1, view.zoom);
    const roomKey = [this.w, this.h, ratio, view.landscape, rest.x.toFixed(1), rest.y.toFixed(1), base.toFixed(1), this.tones?.page, this.tones?.glow].join(' ');
    if (this.room?.key !== roomKey) {
      const surface = this.room && this.room.surface.width === this.canvas.width && this.room.surface.height === this.canvas.height
        ? this.room.surface : createSurface(this.canvas.width, this.canvas.height);
      const ctx = surface.getContext('2d');
      if (ctx) {
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        const long = frameY / 1000 * base, short = frameX / 1000 * base;
        paintRoom(ctx, { w: this.w, h: this.h, x: rest.x, y: rest.y, halfX: view.landscape ? long : short, halfY: view.landscape ? short : long, scale: base }, this.tones);
      }
      this.room = { surface, key: roomKey };
      this.paintings++;
    }
    // Pinching asks for a new size many times a second. The last painting is stretched until it settles.
    const wanted = Math.min(budgets[this.quality].table / (tableHalf.y * 2 / 1000), view.scale * ratio);
    const off = this.table ? Math.abs(Math.log(wanted / this.table.scale)) : Infinity;
    const now = this.clock();
    if (this.table?.key === look && off > .04 && !this.tableDue) this.tableDue = now + .18;
    if (this.table?.key !== look || (this.tableDue && now >= this.tableDue && off > .04)) {
      const surface = createSurface(tableHalf.x * 2 / 1000 * wanted, tableHalf.y * 2 / 1000 * wanted);
      const ctx = surface.getContext('2d');
      if (ctx) {
        ctx.setTransform(wanted / 1000, 0, 0, wanted / 1000, surface.width / 2, surface.height / 2);
        paintTable(ctx, state);
      }
      this.table = { surface, key: look, scale: wanted };
      this.paintings++;
      this.tableDue = 0;
      const cloth = clothColor(state);
      this.light.cloth = rgb(cloth);
      this.fx.setStyle({ look: flat ? neon ? 'neon' : 'toon' : 'lit', line: flat?.line ?? '#000000', accent: state.venue?.accent ?? flat?.guides[1] ?? '#ffd98a', cloth });
      this.sprites = [];
    }
    if (off <= .04) this.tableDue = 0;
  }

  private dress(state: TableState) {
    const key = state.snooker + ' ' + state.balls.length;
    if (key === this.looksKey) return;
    this.looksKey = key;
    this.sprites = [];
    const cream = rgb(flat ? flat.disc : '#fff6e2'), ink = rgb(flat ? flat.numeral : '#12161e');
    this.looks = state.balls.map((_, i) => {
      const color = rgb(ballColor(i, state.snooker));
      if (i === 0) return { base: rgb(flat ? flat.balls[0] : '#fbf4e4'), dots: rgb(flat ? flat.guides[1] : '#c8322c') };
      if (state.snooker) return { base: color };
      const face = { disc: cream, glyph: numeralMask(String(i)), numeral: ink };
      return i > 8 ? { base: cream, band: color, ...face } : { base: color, ...face };
    });
  }

  private ballSprite(index: number, size: number, orientation: BallOrientation | undefined, leanX: number, leanY: number) {
    let sprite = this.sprites[index];
    if (!sprite || sprite.surface.width !== size) {
      const surface = createSurface(size, size);
      const context = surface.getContext('2d');
      const image = context?.createImageData?.(size, size);
      if (!context || !image?.data) return undefined;
      sprite = this.sprites[index] = { surface, context, image };
    }
    // The lamp's place in the polish moves in steps too small to see, so a slow ball is not repainted for it.
    const x = Math.round(leanX * 10) / 10, y = Math.round(leanY * 10) / 10;
    const key = x + ' ' + y + ' ' + this.view.landscape;
    // A plain ball looks the same whichever way it has turned.
    const turn = this.looks[index].disc || this.looks[index].dots ? orientation ?? null : null;
    if (sprite.key !== key || sprite.orientation !== turn) {
      sprite.key = key;
      sprite.orientation = turn;
      shadeBall(sprite.image.data, size, this.looks[index], this.light, orientation ?? defaultTurn, this.view.landscape, x, y);
      sprite.context.putImageData(sprite.image, 0, 0);
    }
    return sprite.surface;
  }

  /** The room, and the table on it. Drawn a second time from the same place, they are kept as one picture. */
  private lay(ctx: CanvasRenderingContext2D, shaking: boolean, place: (on: CanvasRenderingContext2D) => void) {
    const { view, ratio, room, table, canvas } = this, { centre, rest } = view, near = Math.max(1, view.zoom);
    const paint = (on: CanvasRenderingContext2D) => {
      on.setTransform(1, 0, 0, 1, 0, 0);
      on.imageSmoothingQuality = 'high';
      on.drawImage(asImage(room!.surface), (centre.x - rest.x * near) * ratio, (centre.y - rest.y * near) * ratio, canvas.width * near, canvas.height * near);
      place(on);
      on.drawImage(asImage(table!.surface), -tableHalf.x, -tableHalf.y, 2 * tableHalf.x, 2 * tableHalf.y);
    };
    // A television has no memory to spare for it, and while something moves it would be out of date at once.
    const key = shaking || this.tableDue || this.quality === 'TV' ? '' : [this.paintings, canvas.width, canvas.height, centre.x, centre.y, view.scale, view.landscape].join(' ');
    if (key && key !== this.backdrop?.key && key === this.backdropNext) {
      const kept = this.backdrop?.surface;
      const surface = kept && kept.width === canvas.width && kept.height === canvas.height ? kept : createSurface(canvas.width, canvas.height);
      const on = surface.getContext('2d', { alpha: false });
      if (on) { paint(on); this.backdrop = { surface, key }; }
    }
    this.backdropNext = key;
    if (key && key === this.backdrop?.key) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(asImage(this.backdrop.surface), 0, 0);
      place(ctx);
    } else paint(ctx);
  }

  /** Soft darkness round the origin. It is painted once and then only laid down: a new gradient for every ball in every frame is slow on a phone. */
  private shade(ctx: CanvasRenderingContext2D, kind: keyof typeof shades, x: number, y: number, reach: number, dark = 1) {
    let surface = this.softness.get(kind);
    if (!surface) {
      surface = createSurface(shadeSize, shadeSize);
      const on = surface.getContext('2d'), half = shadeSize / 2, { from, stops } = shades[kind];
      if (on) {
        on.fillStyle = radial(on, half, half, half * from, half, stops.map(([at, depth]) => [at, alpha('#000000', depth)]));
        on.fillRect(0, 0, shadeSize, shadeSize);
      }
      this.softness.set(kind, surface);
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, dark));
    ctx.drawImage(asImage(surface), x - reach, y - reach, 2 * reach, 2 * reach);
    ctx.globalAlpha = 1;
  }

  draw(state: TableState) {
    const { context: ctx, view, ratio, fx } = this;
    const now = this.clock();
    const colorOf = (index: number) => ballColor(index, state.snooker);
    fx.observe(state.balls, now, colorOf);
    // A table nobody is touching costs nothing: the picture on the canvas is still right.
    const still = !state.rolling && !state.pocketDrops?.size && !fx.active && !this.tableDue && !(state.armed && !fx.calm && !neon);
    const seen = still ? pictureKey(state, view) : '';
    if (seen && seen === this.drawn) return;
    this.layers(state);
    this.dress(state);
    this.drawn = this.tableDue ? '' : seen;
    if (!this.room || !this.table) return;
    const centre = view.centre;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // From here on everything is in table millimetres, y down, turned with the table.
    const shake = fx.offset, throwing = Math.min(9, view.scale * .012);
    const unit = view.scale * ratio / 1000;
    const tx = (centre.x + shake.x * throwing) * ratio, ty = (centre.y + shake.y * throwing) * ratio;
    const place = (on = ctx) => view.landscape ? on.setTransform(0, unit, -unit, 0, tx, ty) : on.setTransform(unit, 0, 0, unit, tx, ty);
    this.lay(ctx, Boolean(shake.x || shake.y), place);

    if (state.armed === 'magnet') this.magnets(ctx, now);
    this.shadows(ctx, state);
    ctx.save();
    ctx.scale(1000, 1000);
    fx.drawTrails(ctx, now, index => index ? colorOf(index) : state.armed ? powerColors[state.armed] : '#ffffff');
    ctx.restore();
    if (state.forecast && !state.rolling && !state.finished) paintForecast(ctx, state.forecast, colorOf);
    paintGuides(ctx, guidePlan(state), state.pull);
    if (state.pocketNumbers && state.callEligible) this.numberPockets(ctx, state);
    this.balls(ctx, state, now, tx, ty, unit);
    place();
    if (!state.rolling && !state.finished && state.balls[0] && !state.balls[0].pocketed) this.cue(ctx, state);
    ctx.save();
    ctx.scale(1000, 1000);
    fx.draw(ctx);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Whether this device is spared the finer shading, which costs time in every frame. */
  private get plain() { return this.quality === 'Low' || this.quality === 'TV'; }

  private shadows(ctx: CanvasRenderingContext2D, state: TableState) {
    const r = radius * 1000;
    ctx.imageSmoothingQuality = 'low';
    state.balls.forEach((ball, i) => {
      if (ball.pocketed || state.pocketDrops?.get(i)) return;
      const x = ball.x * 1000, y = -ball.z * 1000;
      if (flat) {
        ctx.fillStyle = alpha(neon ? '#05060c' : flat.line, neon ? .5 : .32);
        ctx.beginPath();
        ctx.ellipse(x + (view90(this.view.landscape, .1)[0]) * r * 1.6, y + (view90(this.view.landscape, .1)[1]) * r * 1.6, r * 1.03, r * 1.03, 0, 0, 7);
        ctx.fill();
        return;
      }
      // Every lamp throws its own soft shadow away from itself, the nearest the darkest. A slow
      // device draws the one of the lamp overhead. The cloth is darkest where the ball sits on it.
      const lamps = this.plain ? [Math.max(lampRow[0], Math.min(lampRow[lampRow.length - 1], y))] : lampRow;
      const share = lamps.map(lamp => (1 + (x * x + (y - lamp) ** 2) / lampHeight ** 2) ** -1.5);
      const light = share.reduce((sum, part) => sum + part, 0);
      lamps.forEach((lamp, k) => {
        const away = Math.hypot(x, y - lamp), lean = away / lampHeight, dark = .66 * share[k] / light;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(y - lamp, x));
        ctx.translate(r * lean, 0);
        ctx.scale(Math.hypot(1, lean), 1);
        this.shade(ctx, 'lamp', 0, 0, r * 1.42, dark);
        ctx.restore();
      });
      this.shade(ctx, 'contact', x, y, r * 1.42);
    });
    ctx.imageSmoothingQuality = 'high';
  }
  /** Where two balls all but touch, light no longer reaches between them. */
  private crevices(ctx: CanvasRenderingContext2D, balls: TableState['balls'], spot: (x: number, z: number) => [number, number], r: number) {
    for (let i = 0; i < balls.length; i++) for (let k = i + 1; k < balls.length; k++) {
      const a = balls[i], b = balls[k], apart = Math.hypot(b.x - a.x, b.z - a.z) / radius;
      if (a.pocketed || b.pocketed || apart > 2.5 || apart < 1) continue;
      const [ax, ay] = spot(a.x, a.z), [bx, by] = spot(b.x, b.z), dark = .56 * Math.min(1, (2.5 - apart) / .5);
      ctx.setTransform(1, 0, 0, 1, (ax + bx) / 2, (ay + by) / 2);
      ctx.rotate(Math.atan2(by - ay, bx - ax));
      ctx.scale(.52, 1);
      this.shade(ctx, 'crevice', 0, 0, r, dark);
    }
  }

  private balls(ctx: CanvasRenderingContext2D, state: TableState, now: number, tx: number, ty: number, unit: number) {
    const { landscape } = this.view;
    const pixels = radius * 2000 * unit;
    const size = Math.max(8, Math.min(budgets[this.quality].ball, Math.ceil(pixels)));
    const spot = (x: number, z: number): [number, number] => [tx + (landscape ? z : x) * 1000 * unit, ty + (landscape ? x : -z) * 1000 * unit];
    state.balls.forEach((ball, i) => {
      const drop = state.pocketDrops?.get(i);
      if (ball.pocketed && !drop) return;
      const x = drop?.x ?? ball.x, z = drop?.z ?? ball.z;
      const [sx, sy] = spot(x, z);
      const special = !drop && state.specials?.find(entry => entry.ball === i);
      if (special) this.halo(ctx, sx, sy, pixels / 2, specialColors[special.kind]);
      if (i === 0 && state.armed && !drop) this.halo(ctx, sx, sy, pixels / 2 * (1 + (neon || this.fx.calm ? 0 : .08 * Math.sin(now * 9))), powerColors[state.armed]);
      // The lamps hang over the middle: their glint slides across a ball towards them.
      const leanX = -(landscape ? z / (length / 2) : x / (width / 2)), leanY = -(landscape ? x / (width / 2) : -z / (length / 2));
      const sprite = this.ballSprite(i, size, ball.orientation, leanX, leanY);
      const across = pixels * (drop?.scale ?? 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = drop ? Math.max(0, Math.min(1, drop.opacity)) : 1;
      if (sprite) ctx.drawImage(asImage(sprite), sx - across / 2, sy - across / 2, across, across);
      ctx.globalAlpha = 1;
    });
    if (!flat && !this.plain) this.crevices(ctx, state.balls, spot, pixels / 2);
    for (const { ball, kind } of state.specials ?? []) {
      if (!state.balls[ball] || state.balls[ball].pocketed || state.pocketDrops?.get(ball)) continue;
      const [sx, sy] = spot(state.balls[ball].x, state.balls[ball].z);
      this.badge(ctx, sx + pixels * .4, sy - pixels * .42, pixels * .33, kind);
    }
  }
  private halo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = radial(ctx, x, y, r * .8, r * 1.95, [[0, alpha(color, .85)], [.35, alpha(color, .4)], [1, alpha(color, 0)]]);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.95, 0, 7);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, r * .13);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.13, 0, 7);
    ctx.stroke();
  }
  /** Says what a special ball does by shape, so it never rests on colour alone. */
  private badge(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kind: 'gold' | 'heart' | 'bomb') {
    ctx.setTransform(1, 0, 0, 1, x, y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fillStyle = '#1a1420';
    ctx.fill();
    ctx.strokeStyle = specialColors[kind];
    ctx.lineWidth = Math.max(1, r * .16);
    ctx.stroke();
    ctx.fillStyle = specialColors[kind];
    ctx.beginPath();
    if (kind === 'gold') for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5 - Math.PI / 2, reach = r * (i % 2 ? .3 : .7);
      ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    }
    else if (kind === 'heart') {
      ctx.moveTo(0, r * .62);
      ctx.bezierCurveTo(-r * 1.05, -r * .1, -r * .5, -r * .85, 0, -r * .28);
      ctx.bezierCurveTo(r * .5, -r * .85, r * 1.05, -r * .1, 0, r * .62);
    } else {
      ctx.arc(-r * .08, r * .14, r * .46, 0, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * .2, -r * .2);
      ctx.quadraticCurveTo(r * .3, -r * .62, r * .62, -r * .56);
      ctx.strokeStyle = specialColors[kind];
      ctx.stroke();
      return;
    }
    ctx.closePath();
    ctx.fill();
  }

  private numberPockets(ctx: CanvasRenderingContext2D, state: TableState) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + Math.max(12, this.view.scale * this.ratio * .045) + 'px sans-serif';
    pockets.forEach((pocket, i) => {
      const at = this.view.project(pocket.x, pocket.z);
      ctx.fillStyle = state.calledPocket === i ? calledPocketColor : '#ffffff';
      ctx.fillText(String(i + 1), at.x * this.ratio, at.y * this.ratio);
    });
    ctx.restore();
  }
  private magnets(ctx: CanvasRenderingContext2D, now: number) {
    const beat = this.fx.calm || neon ? .5 : now * .8 % 1;
    for (const p of pockets) for (const phase of [0, .5]) {
      const t = (beat + phase) % 1, r = magnetReach * 1000 * (1 - t * .7);
      ctx.strokeStyle = alpha(powerColors.magnet, .5 * Math.sin(t * Math.PI) + .08);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(p.x * 1000, -p.z * 1000, r, 0, 7);
      ctx.stroke();
    }
  }

  private cue(ctx: CanvasRenderingContext2D, state: TableState) {
    const ball = state.balls[0];
    ctx.save();
    ctx.translate(ball.x * 1000, -ball.z * 1000);
    ctx.rotate(Math.atan2(-state.aim.z, state.aim.x));
    ctx.translate(-(radius + .016 + state.pull * .15) * 1000, 0);
    paintCue(ctx, state.cueStyle, state.pull, state.armed ? powerColors[state.armed] : state.pull > .75 ? powerColor(state.pull) : undefined);
    ctx.restore();
  }
}

/** Screen-down as a direction on a table that may lie sideways. */
const view90 = (landscape: boolean, across: number): [number, number] => landscape ? [.16, -across] : [across, .16];

function pictureKey(state: TableState, view: StageView) {
  const { x, y } = view.centre;
  let key = [state.snooker, state.venue?.id ?? state.tableStyle, state.cueStyle, state.aim.x.toFixed(5), state.aim.z.toFixed(5), state.pull.toFixed(3), (state.side ?? 0).toFixed(3),
    state.finished, state.guides, state.callEligible, state.pocketNumbers, state.calledPocket, state.legal?.join(','), state.armed, x.toFixed(1), y.toFixed(1), view.scale.toFixed(2), view.landscape].join('|');
  for (const ball of state.balls) key += ball.pocketed ? '-' : ball.x.toFixed(4) + ball.z.toFixed(4) + (ball.orientation ? ball.orientation[0].toFixed(3) + ball.orientation[2].toFixed(3) : '');
  for (const special of state.specials ?? []) key += special.kind + special.ball;
  for (const { ball, points, bad } of state.forecast ?? []) key += '>' + ball + points[points.length - 1].x.toFixed(3) + points[points.length - 1].z.toFixed(3) + points.length + (bad ?? '');
  return key;
}

/** Coverage of a number on a square the size of a ball's disc, or undefined where text cannot be read back. */
function numeralMask(label: string) {
  const surface = createSurface(glyphSize, glyphSize);
  const context = surface.getContext('2d');
  if (!context) return undefined;
  context.fillStyle = '#ffffff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '900 ' + (label.length > 1 ? 37 : 44) + 'px "Arial Black", "Segoe UI", Roboto, Arial, sans-serif';
  context.fillText(label, glyphSize / 2, glyphSize / 2 + 3);
  // Six and nine need a line to stand on.
  if (label === '6' || label === '9') context.fillRect(glyphSize * .31, glyphSize * .8, glyphSize * .38, 4);
  const data = context.getImageData?.(0, 0, glyphSize, glyphSize)?.data;
  if (!data) return undefined;
  const mask = new Uint8Array(glyphSize * glyphSize);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3];
  return mask;
}
