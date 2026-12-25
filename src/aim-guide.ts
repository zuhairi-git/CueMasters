import { cushions, glide, pocketDropDistance, pocketMouthRadius, pockets, radius, shotSpeed, sideRatio, strikeBall, throwAngle, type Ball } from './physics';
type Point = { x: number; z: number };
export function directionToBall(cue: Point, target: Point) {
  const x = target.x - cue.x, z = target.z - cue.z;
  const magnitude = Math.hypot(x, z);
  return magnitude > 1e-10 ? { x: x / magnitude, z: z / magnitude } : undefined;
}
function circle(origin: Point, dx: number, dz: number, center: Point, r: number) {
  const x = center.x - origin.x, z = center.z - origin.z;
  const along = x * dx + z * dz;
  const acrossSquared = Math.max(0, x * x + z * z - along * along);
  if (acrossSquared > r * r || along < 0) return Infinity;
  return Math.max(0, along - Math.sqrt(r * r - acrossSquared));
}
function railDistance(origin: Point, dx: number, dz: number) {
  let nearest = Infinity;
  for (const c of cushions) {
    const sx = c.bx - c.ax, sz = c.bz - c.az;
    const size = Math.hypot(sx, sz), nx = -sz / size, nz = sx / size;
    const denominator = dx * nx + dz * nz;
    if (Math.abs(denominator) > 1e-10) for (const side of [-1, 1]) {
      const t = (side * radius - (origin.x - c.ax) * nx - (origin.z - c.az) * nz) / denominator;
      const along = ((origin.x + dx * t - c.ax) * sx + (origin.z + dz * t - c.az) * sz) / (size * size);
      if (t >= 0 && along >= 0 && along <= 1) nearest = Math.min(nearest, t);
    }
    nearest = Math.min(nearest, circle(origin, dx, dz, {x: c.ax, z: c.az}, radius), circle(origin, dx, dz, {x: c.bx, z: c.bz}, radius));
  }
  return nearest;
}
function path(origin: Point, dx: number, dz: number) {
  let distance = Math.min(4, railDistance(origin, dx, dz));
  let pocket: Point | undefined;
  for (const p of pockets) {
    const t = circle(origin, dx, dz, p, pocketDropDistance(p));
    if (Number.isFinite(t) && t <= distance) { distance = t; pocket = p; }
  }
  return { end: {x: origin.x + dx * distance, z: origin.z + dz * distance}, distance, pocket };
}
/**
 * The part of the object ball's way that is drawn as an arrow. It starts at the front of the ball and stops a ball's
 * width short of a pocket: the ring round the pocket says the rest. A ball closer than that keeps an arrow of half its way.
 */
function arrowFrom(ball: Point, dx: number, dz: number, distance: number): [Point, Point] | undefined {
  const front = { x: ball.x + dx * radius, z: ball.z + dz * radius };
  const full = distance - radius, end = { x: front.x + dx * full, z: front.z + dz * full };
  let run = full;
  for (const p of pockets) {
    const edge = pocketMouthRadius(p), clear = edge + 2 * radius;
    if (Math.hypot(end.x - p.x, end.z - p.z) >= clear) continue;
    run = Math.min(run, Math.max(circle(front, dx, dz, p, clear), Math.min(full, circle(front, dx, dz, p, edge)) / 2));
  }
  return run > radius * .35 ? [front, { x: front.x + dx * run, z: front.z + dz * run }] : undefined;
}
/** How far a ball runs straight on before it meets another ball, a cushion or a pocket. */
function reachFrom(balls: Ball[], origin: Point, dx: number, dz: number, limit: number) {
  let distance = Math.min(limit, path(origin, dx, dz).distance), target = -1;
  for (let i = 1; i < balls.length; i++) {
    if (balls[i].pocketed) continue;
    const t = circle(origin, dx, dz, balls[i], 2 * radius);
    if (t < distance) { distance = t; target = i; }
  }
  return { distance, target };
}
/** Side spin bends the way to the first contact. The line is only as good as the guess at the pace. */
function bentPath(balls: Ball[], dx: number, dz: number, tipX: number, power: number) {
  const cue: Ball = { ...balls[0], orientation: undefined };
  strikeBall(cue, dx, dz, shotSpeed(power), tipX);
  const points: Point[] = [{ x: cue.x, z: cue.z }];
  for (let i = 0; i < 400; i++) {
    const from = { x: cue.x, z: cue.z };
    const speed = Math.hypot(cue.vx, cue.vz);
    if (speed < .1) break;
    glide(cue, Math.min(1 / 60, .025 / speed));
    const mx = cue.x - from.x, mz = cue.z - from.z, moved = Math.hypot(mx, mz);
    if (moved < 1e-9) break;
    const ux = mx / moved, uz = mz / moved;
    const { distance, target } = reachFrom(balls, from, ux, uz, moved);
    const end = { x: from.x + ux * distance, z: from.z + uz * distance };
    points.push(end);
    if (distance < moved || target > 0) return { points, target, dx: ux, dz: uz };
  }
  return { points, target: -1, dx, dz };
}
/** A path as `count` points at even distances, for a line that can only be redrawn with the points it started with. */
export function evenPath(points: Point[], count: number): Point[] {
  const lengths = points.map((point, i) => i ? Math.hypot(point.x - points[i - 1].x, point.z - points[i - 1].z) : 0);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let leg = 1, before = 0;
  return Array.from({ length: count }, (_, i) => {
    const at = total * i / (count - 1);
    while (leg < points.length - 1 && before + lengths[leg] < at) before += lengths[leg++];
    const from = points[leg - 1], to = points[leg] ?? from, share = lengths[leg] ? Math.min(1, (at - before) / lengths[leg]) : 0;
    return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
  });
}
/**
 * What a shot will do up to and just after its first contact. `tipX` is the side spin on the cue
 * ball and `power` the stroke, which only matters with side spin on.
 */
export function traceShot(balls: Ball[], dx: number, dz: number, tipX = 0, power = .5) {
  const cue = balls[0];
  const bent = Math.abs(tipX) > .02 ? bentPath(balls, dx, dz, tipX, power) : undefined;
  if (bent) { dx = bent.dx; dz = bent.dz; }
  const straight = bent ? undefined : reachFrom(balls, cue, dx, dz, 4);
  const target = bent ? bent.target : straight!.target;
  const impact = bent ? bent.points[bent.points.length - 1] : {x: cue.x + dx * straight!.distance, z: cue.z + dz * straight!.distance};
  const cuePath = bent?.points;
  if (target < 0) return { impact, cuePath };
  const object = balls[target];
  const nx = object.x - impact.x, nz = object.z - impact.z;
  const magnitude = Math.hypot(nx, nz);
  if (magnitude < 1e-10) return { impact, cuePath };
  const lineX = nx / magnitude, lineZ = nz / magnitude;
  // The cue ball rubs across the object ball as they touch and turns it slightly off that line.
  const turn = throwAngle(dz * lineX - dx * lineZ, sideRatio(tipX), dx * lineX + dz * lineZ);
  const ndx = lineX * Math.cos(turn) - lineZ * Math.sin(turn), ndz = lineZ * Math.cos(turn) + lineX * Math.sin(turn);
  const predicted = path(object, ndx, ndz);
  // An intervening ball blocks the predicted pocket path too.
  for (let i = 1; i < balls.length; i++) {
    if (i === target || balls[i].pocketed) continue;
    const t = circle(object, ndx, ndz, balls[i], 2 * radius);
    if (t < predicted.distance) {
      predicted.distance = t;
      predicted.end = {x: object.x + ndx * t, z: object.z + ndz * t};
      predicted.pocket = undefined;
    }
  }
  // Stun approximation: after contact the cue ball leaves along the tangent line, further the thinner the cut.
  const along = dx * lineX + dz * lineZ, tx = dx - along * lineX, tz = dz - along * lineZ, sin = Math.hypot(tx, tz);
  let cueEnd: Point | undefined;
  if (sin > .05) {
    const ux = tx / sin, uz = tz / sin;
    const reach = Math.min(.32 * sin, railDistance(impact, ux, uz));
    cueEnd = { x: impact.x + ux * reach, z: impact.z + uz * reach };
  }
  return { impact, cuePath, target, objectStart: {x: object.x + ndx * radius, z: object.z + ndz * radius}, objectEnd: predicted.end, arrow: arrowFrom(object, ndx, ndz, predicted.distance), pocket: predicted.pocket, cueEnd };
}
