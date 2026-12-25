import { traceShot } from './aim-guide';
import type { ForecastPath } from './forecast';
import { pocketMouthRadius, pockets, radius } from './physics';
import { alpha, linear } from './stage-canvas';
import { calledPocketColor, type TableState } from './table-state';
import { world } from './worlds';

type Point = { x: number; z: number };
const flat = world.paint.style === 'flat' ? world.paint : undefined;

/** Everything the sighting marks have to say about the shot being lined up, before any of it is painted. */
export type GuidePlan = {
  /** The cue ball's way to its first contact: two points, or a curve when side spin bends it. */
  cue: Point[];
  /** Where the cue ball will be when it touches `target`. */
  ghost?: Point;
  target?: number;
  /** The rules do not allow this ball to be hit first. */
  foul: boolean;
  /** The object ball's arrow. It ends short of a pocket. */
  object?: [Point, Point];
  after?: [Point, Point];
  /** The pocket the object ball is heading for. */
  pot?: Point;
  /** The pockets on offer while a call is due. */
  calls: { pocket: Point; called: boolean }[];
};

export function guidePlan(state: TableState): GuidePlan {
  const plan: GuidePlan = { cue: [], foul: false, calls: [] };
  if (state.callEligible) plan.calls = pockets.map((pocket, i) => ({ pocket, called: state.calledPocket === i }));
  const cue = state.balls[0];
  if (!cue || state.rolling || state.finished || !state.guides) return plan;
  const shot = traceShot(state.balls, state.aim.x, state.aim.z, state.side, state.pull > .08 ? state.pull : undefined);
  plan.cue = shot.cuePath ?? [{ x: cue.x, z: cue.z }, shot.impact];
  if (shot.target === undefined) return plan;
  plan.target = shot.target;
  plan.ghost = shot.impact;
  plan.foul = state.legal !== undefined && !state.legal.includes(shot.target);
  // The crystal ball shows the whole way of both balls, so the short guides step aside for it.
  if (!state.forecast) plan.object = shot.arrow;
  if (!state.forecast && shot.cueEnd) plan.after = [shot.impact, shot.cueEnd];
  // Called-pocket rings own the pockets when a call is due.
  if (!plan.foul && !state.callEligible) plan.pot = shot.pocket;
  return plan;
}

/**
 * What the crystal ball sees, in table millimetres: a trail of beads in each ball's colour, a ghost of the ball
 * where it stops, and at the pocket a ring for a pot or a cross for one the player would regret.
 */
export function paintForecast(ctx: CanvasRenderingContext2D, paths: readonly ForecastPath[], colorOf: (ball: number) => string) {
  const r = radius * 1000, foulColor = flat ? flat.foul : '#ff7a66';
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const { ball, points, potted, bad } of paths) {
    const color = ball ? colorOf(ball) : '#ffffff';
    const trace = () => {
      ctx.beginPath();
      points.forEach((point, i) => i ? ctx.lineTo(point.x * 1000, -point.z * 1000) : ctx.moveTo(point.x * 1000, -point.z * 1000));
    };
    // A dark bed keeps every colour, the black ball's too, readable on every cloth.
    trace();
    ctx.setLineDash([]);
    ctx.strokeStyle = alpha('#000000', .3);
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.setLineDash([.1, 17]);
    ctx.strokeStyle = alpha('#ffffff', .85);
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.setLineDash([]);
    const end = points[points.length - 1];
    const x = end.x * 1000, y = -end.z * 1000;
    ctx.beginPath();
    ctx.arc(x, y, potted ? r * 1.25 : r, 0, 7);
    ctx.fillStyle = alpha(color, potted ? .7 : .5);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = bad ? foulColor : potted ? '#ffd84a' : alpha('#ffffff', .9);
    ctx.stroke();
    if (!bad) continue;
    ctx.beginPath();
    ctx.moveTo(x - r * .6, y - r * .6);
    ctx.lineTo(x + r * .6, y + r * .6);
    ctx.moveTo(x + r * .6, y - r * .6);
    ctx.lineTo(x - r * .6, y + r * .6);
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  ctx.restore();
}

/** Colour of a stroke by its strength: gentle, firm, then flat out. */
export function powerColor(pull: number) {
  return flat && world.id === 'neon' ? pull > .75 ? '#e79ac6' : pull > .4 ? '#f2c879' : '#8fdcea' : pull > .75 ? '#ff6a4a' : pull > .4 ? '#ffc247' : '#8df0b4';
}

/** Paints the plan in table millimetres. */
export function paintGuides(ctx: CanvasRenderingContext2D, plan: GuidePlan, pull: number) {
  const at = ({ x, z }: Point): [number, number] => [x * 1000, -z * 1000];
  const ball = radius * 1000;
  const weight = flat ? 4 + flat.weight * 4 : 5;
  const [cueColor, objectColor] = flat ? flat.guides : ['#ffffff', '#ffd98a'];
  const foulColor = flat ? flat.foul : '#ff7a66';
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  const trace = (points: Point[]) => {
    ctx.beginPath();
    points.forEach((point, i) => i ? ctx.lineTo(...at(point)) : ctx.moveTo(...at(point)));
  };
  /** A bright core inside a soft glow, readable on any cloth without hiding a ball. */
  const beam = (points: Point[], color: string, strength: number, dash?: number[]) => {
    trace(points);
    ctx.setLineDash([]);
    ctx.strokeStyle = alpha('#000000', .22 * strength);
    ctx.lineWidth = weight * 2.1;
    ctx.stroke();
    ctx.setLineDash(dash ?? []);
    ctx.strokeStyle = alpha(color, .92 * strength);
    ctx.lineWidth = weight;
    ctx.stroke();
    ctx.setLineDash([]);
  };

  if (plan.cue.length > 1) {
    const live = pull > .02 ? powerColor(pull) : cueColor;
    const last = plan.cue[plan.cue.length - 1];
    beam(plan.cue, live, 1, [weight * .1, weight * 2.6]);
    if (pull > .02) {
      // While the cue is drawn back the line fills up with the pace of the shot.
      const [x1, y1] = at(plan.cue[0]), [x2, y2] = at(last);
      trace(plan.cue);
      ctx.strokeStyle = linear(ctx, x1, y1, x2, y2, [[0, alpha(live, .95)], [Math.min(.98, pull), alpha(live, .7)], [Math.min(1, pull + .02), alpha(live, 0)], [1, alpha(live, 0)]]);
      ctx.lineWidth = weight * 1.5;
      ctx.stroke();
    }
  }
  if (plan.after) beam(plan.after, cueColor, .62, [weight * .1, weight * 2.2]);
  if (plan.object) {
    // One soft shape: the line grows out of the ball and ends inside a head with rounded corners.
    const color = plan.foul ? foulColor : objectColor;
    const [x1, y1] = at(plan.object[0]), [x2, y2] = at(plan.object[1]), run = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / run, uy = (y2 - y1) / run, size = Math.min(weight * 4.2, run * .7), round = size * .3;
    /** A point of the arrow: so far back from its tip, so far to the side. */
    const spot = (back: number, side = 0): [number, number] => [x2 - ux * back - uy * side, y2 - uy * back + ux * side];
    const shaft = () => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(...spot(size * .7));
    };
    const head = () => {
      ctx.beginPath();
      ctx.moveTo(...spot(round / 2));
      ctx.quadraticCurveTo(...spot(size * .55, size * .2), ...spot(size - round / 2, size * .42));
      ctx.quadraticCurveTo(...spot(size * .72), ...spot(size - round / 2, -size * .42));
      ctx.quadraticCurveTo(...spot(size * .55, -size * .2), ...spot(round / 2));
      ctx.closePath();
    };
    ctx.strokeStyle = alpha('#000000', .22);
    shaft();
    ctx.lineWidth = weight * 2.1;
    ctx.stroke();
    head();
    ctx.lineWidth = round + weight * 1.1;
    ctx.stroke();
    ctx.strokeStyle = linear(ctx, x1, y1, x2, y2, [[0, alpha(color, .4)], [.4, alpha(color, .95)], [1, alpha(color, .95)]]);
    shaft();
    ctx.lineWidth = weight;
    ctx.stroke();
    head();
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = round;
    ctx.fill();
    ctx.stroke();
  }
  if (plan.ghost) {
    const [x, y] = at(plan.ghost);
    ctx.beginPath();
    ctx.arc(x, y, ball, 0, 7);
    ctx.fillStyle = alpha(plan.foul ? foulColor : '#ffffff', plan.foul ? .3 : .16);
    ctx.fill();
    ctx.strokeStyle = plan.foul ? foulColor : alpha('#ffffff', .9);
    ctx.lineWidth = weight * .7;
    ctx.stroke();
    if (plan.foul) {
      // A cross through the ghost ball: this ball may not be hit first. The ball-on chip says which may.
      const arm = ball * .62;
      ctx.beginPath();
      ctx.moveTo(x - arm, y - arm);
      ctx.lineTo(x + arm, y + arm);
      ctx.moveTo(x + arm, y - arm);
      ctx.lineTo(x - arm, y + arm);
      ctx.lineWidth = weight * 1.1;
      ctx.stroke();
    }
  }
  const ring = (pocket: Point, color: string, opacity: number, thickness: number) => {
    const [x, y] = at(pocket), r = pocketMouthRadius(pocket) * 1000;
    ctx.strokeStyle = alpha(color, opacity * .3);
    ctx.lineWidth = thickness * 3.4;
    ctx.beginPath();
    ctx.arc(x, y, r + 14, 0, 7);
    ctx.stroke();
    ctx.strokeStyle = alpha(color, opacity);
    ctx.lineWidth = thickness;
    ctx.stroke();
  };
  if (plan.pot) ring(plan.pot, objectColor, .95, weight * 1.1);
  for (const { pocket, called } of plan.calls) ring(pocket, called ? calledPocketColor : '#ffffff', called ? 1 : .42, called ? 15 : 5);
  ctx.restore();
}
