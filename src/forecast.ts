// Looking ahead for the magic spells: where a stroke would send the balls (Crystal ball) and which stroke pots one
// (Magic aim). Both play the real physics on a copy of the table, so what they show is what happens.
import { chooseShot } from './opponent';
import { isMoving, pockets, shotSpeed, step, strikeBall, type Ball, type TablePower } from './physics';

/** Everything about a stroke that decides where the balls go. */
export interface Stroke { x: number; z: number; speed: number; tipX: number; tipY: number; limit?: number; table?: TablePower }
/** `bad` marks a pot the player would regret: the cue ball, or a ball that may not go down yet. */
export interface ForecastPath { ball: number; points: { x: number; z: number }[]; potted: boolean; bad?: boolean }

const tick = 1 / 300;
/** Longest future worth looking at, in seconds. */
const horizon = 20;
/** Ticks between two points of a path. */
const stride = 10;

/**
 * Plays a stroke on a copy of the table, with the very steps the real shot takes, a few milliseconds at a time:
 * a phone can look ahead without dropping a frame. `advance` works for up to `budget` ms and says whether it is done.
 */
export function createForecast(table: readonly Ball[], stroke: Stroke, clock: () => number = () => performance.now()) {
  const balls = table.map(ball => ({ ...ball }));
  const started = balls.map(ball => !ball.pocketed);
  const trails = balls.map(ball => [{ x: ball.x, z: ball.z }]);
  strikeBall(balls[0], stroke.x, stroke.z, stroke.speed, stroke.tipX, stroke.tipY, stroke.limit);
  let ticks = 0, done = false;
  const note = () => balls.forEach((ball, index) => {
    if (!started[index]) return;
    const trail = trails[index], last = trail[trail.length - 1];
    if (Math.hypot(ball.x - last.x, ball.z - last.z) > 0.004) trail.push({ x: ball.x, z: ball.z });
  });
  return {
    advance(budget = Infinity) {
      const until = clock() + budget;
      while (!done) {
        for (let i = 0; i < stride && !done; i++) {
          step(balls, tick, undefined, undefined, undefined, undefined, stroke.table);
          done = ++ticks >= horizon / tick || !balls.some(isMoving);
        }
        note();
        if (clock() >= until) break;
      }
      return done;
    },
    /** The balls the stroke moves, each with its way across the table. */
    paths(): ForecastPath[] {
      return balls.flatMap((ball, index) => started[index] && (trails[index].length > 1 || ball.pocketed)
        ? [{ ball: index, points: trails[index], potted: ball.pocketed }] : []);
    },
  };
}

/** What Magic aim proposes: a shot that pots a ball the player is on, checked by playing it out. */
export function findPot(balls: Ball[], legal: number[], nineBall = false) {
  const steady = () => 0.5;
  const shot = chooseShot(balls, legal, 'Expert', steady, nineBall);
  if (!shot || shot.pocket === undefined) return;
  // The computer plans in coarser steps than the table runs in: a thin cut may want a hair more or less.
  for (const nudge of [0, 0.002, -0.002, 0.004, -0.004]) for (const push of [1, 1.12, 0.9]) {
    const angle = shot.angle + nudge, power = Math.min(1, shot.power * push);
    const stroke = { x: Math.sin(angle), z: Math.cos(angle), speed: shotSpeed(power), tipX: 0, tipY: 0 };
    const forecast = createForecast(balls, stroke);
    forecast.advance();
    const potted = forecast.paths().filter(path => path.potted);
    // Nine-ball counts whatever drops; elsewhere only the balls the player is on may go down.
    if (!potted.length || potted.some(path => !path.ball || !nineBall && !legal.includes(path.ball))) continue;
    if (legal.length === 1 && legal[0] === 8 && !nineBall && balls.length === 16) {
      // The black counts only in the pocket that is called for it.
      const end = potted.find(path => path.ball === 8)!.points.at(-1)!, pocket = pockets[shot.pocket];
      if (Math.hypot(end.x - pocket.x, end.z - pocket.z) > 0.15) continue;
    }
    return { x: stroke.x, z: stroke.z, power, pocket: shot.pocket };
  }
  return;
}
