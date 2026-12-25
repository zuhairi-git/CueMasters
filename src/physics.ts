export const width = 1.27;
export const length = 2.54;
/** Every cushion nose overhangs the bed by this much, so the playing area is 1.26 m by 2.53 m. */
export const noseInset = 0.005;
const noseX = width / 2 - noseInset;
const noseZ = length / 2 - noseInset;

// The bed is shared, so each game is scaled onto it from its official table.
//
// Pool (WPA): a 2540 x 1270 mm playing surface, this bed to within a centimetre, with 57.15 mm
// balls. Corner mouths are 4.5-4.625 in (2.00-2.06 balls) with facings cut at 142 degrees to
// the cushion, side mouths 5-5.125 in (2.22-2.28 balls) at 104 degrees, and the slate shelf
// runs 1-2.25 in (0.44-1.0 balls) into a corner and 0-0.375 in into a side pocket.
//
// Snooker (WPBSA): a 3569 x 1778 mm playing area, which is this bed's 2.008:1 nose to nose at
// 1:1.411, with 52.5 mm balls. Pockets are cut to templates rather than published sizes: about
// 3.5 in (1.69 balls) across the fall of a corner and 4.1 in (1.98 balls) across a middle pocket,
// between cushions that curve into the pocket instead of ending in a point.
//
// Balls are larger than table scale so they can be read and aimed on a phone: pool at 1.22x
// (the ball of a seven- to eight-foot table) and snooker at 1.40x, which keeps a snooker ball
// three quarters the size of a pool ball. Everything about a pocket is measured in balls, so
// its ratio to the ball stays the official one whatever the ball's size.
//
// Two allowances for play, found by rolling balls into every pocket at a range of angles and
// speeds: a pool corner's shelf is a little under the WPA minimum so a slow ball that touches
// a facing still drops, and the drop of a pool side pocket reaches 0.4 of a ball inside the
// cushion line, because the whole drop has to fit within the rail behind it.
export type TableGame = 'pool' | 'snooker';
type PocketSpec = {
  /** Gap between the cushions where they stop turning into the pocket, in balls: the mouth in pool, the fall in snooker. */
  opening: number;
  /** Radius of the curve a cushion makes into the pocket, in balls. Pool cushions end in a point. */
  jawRadius: number;
  /** Angle between the cushion nose and the pocket facing, in degrees. */
  facing: number;
  /** Radius of the drop, in balls. */
  hole: number;
  /** Cloth between the line across the cushion ends and the lip of the drop, in balls. */
  shelf: number;
};
type TableSpec = {
  /** Ball radius in metres. */
  ball: number;
  corner: PocketSpec;
  side: PocketSpec;
};
/** Metres on this bed per metre of a real snooker table. */
export const snookerScale = (width - 2 * noseInset) / 1.778;
export const tableSpecs: Record<TableGame, TableSpec> = {
  pool: {
    ball: 0.035,
    corner: { opening: 2.04, jawRadius: 0, facing: 142, hole: 1, shelf: 0.36 },
    side: { opening: 2.25, jawRadius: 0, facing: 104, hole: 0.92, shelf: -0.4 },
  },
  snooker: {
    ball: 0.02625 * 1.4 * snookerScale,
    corner: { opening: 1.69, jawRadius: 1, facing: 135, hole: 0.9, shelf: 0.75 },
    side: { opening: 1.98, jawRadius: 0.35, facing: 100, hole: 0.95, shelf: -0.05 },
  },
};
export let tableGame: TableGame = 'pool';
let spec = tableSpecs.pool;
/** Ball radius of the game on the table. */
export let radius = spec.ball;
/** How far from the corner of the bed each cushion's straight nose stops. */
export let cornerOpening = 0;
/** Half the gap between the straight cushion noses either side of a middle pocket. */
export let sideOpening = 0;
export const pockets: { x: number; z: number }[] = [];
/** The two jaws of each pocket, in the order of `pockets`: points from the end of a cushion nose into the drop. */
export const pocketJaws: [number, number][][][] = [];
/**
 * Where to send a ball to pot it, in the order of `pockets`. Straight pool facings turn a ball
 * in towards the middle of the drop, so that is the target. Curved snooker jaws do not: from an
 * angle the middle of the drop lies behind the near jaw, so the target is the middle of the way in.
 */
export const pocketTargets: { x: number; z: number }[] = [];

/** Radius of the drop a pocket shows on the table. */
export const pocketMouthRadius = (pocket: { z: number }) => (pocket.z === 0 ? spec.side : spec.corner).hole * 2 * radius;

/** Snooker's baulk line, the D and the six colour spots, measured from the cushion faces. */
export const snookerMarks = (() => {
  const baulk = -noseZ + 0.737 * snookerScale;
  const d = 0.292 * snookerScale;
  return {
    baulk, d,
    // Yellow, green, brown, blue, pink, black.
    spots: [[d, baulk], [-d, baulk], [0, baulk], [0, 0], [0, noseZ / 2], [0, noseZ - 0.324 * snookerScale]] as [number, number][],
  };
})();
/** Pool's head string and foot spot sit a quarter of the table from each end. */
export const poolMarks = { headString: -noseZ / 2, footSpot: noseZ / 2 };

/**
 * Where the cue ball may go for the break: behind the head string in pool, inside the D in
 * snooker. Moves a requested spot to the nearest place that is allowed.
 */
export function breakPlacement(x: number, z: number, snooker: boolean) {
  if (!snooker) return { x, z: Math.min(z, poolMarks.headString) };
  const { baulk, d } = snookerMarks;
  z = Math.min(z, baulk);
  const reach = Math.hypot(x, z - baulk);
  if (reach <= d) return { x, z };
  return { x: x * d / reach, z: baulk + (z - baulk) * d / reach };
}

function halfOverlapDistance(mouth: number) {
  // The overlap of the two discs is the sum of their circular segments.
  const segment = (r: number, offset: number) =>
    r * r * Math.acos(offset / r) - offset * Math.sqrt(Math.max(0, r * r - offset * offset));
  let low = mouth - radius;
  let high = mouth;
  const halfBallArea = Math.PI * radius * radius / 2;
  for (let i = 0; i < 40; i++) {
    const distance = (low + high) / 2;
    const chord = (distance * distance + radius * radius - mouth * mouth) / (2 * distance);
    const area = segment(radius, chord) + segment(mouth, distance - chord);
    if (area >= halfBallArea) low = distance;
    else high = distance;
  }
  return low;
}

let sideDropDistance = 0;
let cornerDropDistance = 0;
export const pocketDropDistance = (pocket: { z: number }) => pocket.z === 0 ? sideDropDistance : cornerDropDistance;

export type BallOrientation = [number, number, number, number];

export interface Ball {
  x: number;
  z: number;
  vx: number;
  vz: number;
  pocketed: boolean;
  spinX: number;
  spinZ: number;
  sideSpin: number;
  orientation?: BallOrientation;
}

export function rack(snooker = false, random?: () => number): Ball[] {
  const make = (x: number, z: number): Ball => ({ x, z, vx: 0, vz: 0, pocketed: false, spinX: 0, spinZ: 0, sideSpin: 0 });
  const ball = tableSpecs[snooker ? 'snooker' : 'pool'].ball;
  const [yellow, green, brown, blue, pink, black] = snookerMarks.spots;
  // Leave room for millimetre-scale differences in how a new rack is set up.
  const spacing = 2 * ball + (random ? 0.0025 : 0.0005);
  // Pool racks with the apex ball on the foot spot; snooker's reds sit just behind the pink.
  const apex = snooker ? pink[1] + 2 * ball + 0.002 : poolMarks.footSpot;
  const balls = [snooker ? make(-0.56 * snookerMarks.d, snookerMarks.baulk - 0.03) : make(0, -0.65)];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column <= row; column++) {
      const jitter = () => random && row ? (random() - 0.5) * 0.0016 : 0;
      balls.push(make((column - row / 2) * spacing + jitter(), apex + row * spacing * Math.sqrt(3) / 2 + jitter()));
    }
  }
  if (!snooker) {
    // Eight in the centre; one solid and one stripe at the rear corners.
    [balls[5], balls[8]] = [balls[8], balls[5]];
    [balls[7], balls[11]] = [balls[11], balls[7]];
  }
  if (snooker) for (const [x, z] of [yellow, green, brown, blue, pink, black]) balls.push(make(x, z));
  return balls;
}

/**
 * Nine-ball diamond: the one on the foot spot, the nine in the middle, the rest
 * in any order. The array keeps all sixteen pool balls so saved games, the
 * renderers and online play share one shape; balls ten to fifteen start pocketed.
 */
export function nineBallRack(random?: () => number): Ball[] {
  const balls = rack(false);
  const spacing = 2 * tableSpecs.pool.ball + (random ? 0.0025 : 0.0005);
  const slots: [number, number][] = [];
  [1, 2, 3, 2, 1].forEach((count, row) => {
    for (let column = 0; column < count; column++) {
      const jitter = () => random && row ? (random() - 0.5) * 0.0016 : 0;
      slots.push([(column - (count - 1) / 2) * spacing + jitter(), poolMarks.footSpot + row * spacing * Math.sqrt(3) / 2 + jitter()]);
    }
  });
  const others = [2, 3, 4, 5, 6, 7, 8];
  if (random) {
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(random() * (i + 1)));
      [others[i], others[j]] = [others[j], others[i]];
    }
  }
  // Slot 0 is the apex and slot 4 the centre of the diamond.
  const order = [1, ...others.slice(0, 3), 9, ...others.slice(3)];
  order.forEach((index, slot) => Object.assign(balls[index], { x: slots[slot][0], z: slots[slot][1] }));
  for (let index = 10; index < balls.length; index++) balls[index].pocketed = true;
  return balls;
}

// spinX/spinZ are the horizontal surface speeds produced by rotation, in m/s.
// sideSpin is angular velocity about the vertical axis, in radians/s.
export const rollingDeceleration = 0.21;
const slidingDeceleration = 1.96;
const ballRestitution = 0.96;
const stopSpeed = 0.005;
export const maxShotSpeed = 6.6;
export const maxBallSpeed = 9;
/** Saved games and online play refuse a ball that spins faster than this, so it is a hard limit. */
const maxSpin = 12;
// A break needs far more pace than a pot. The curve keeps the lower half of the stroke for touch
// shots and leaves the thunder for the last third of the pull.
const strokeCurve = 1.65;
export const shotSpeed = (power: number) => maxShotSpeed * Math.max(0, Math.min(1, Number.isFinite(power) ? power : 0)) ** strokeCurve;
/** The stroke, from 0 to 1, that sends the cue ball off at a speed. */
export const strokeFor = (speed: number) => Math.max(0, Math.min(1, speed / maxShotSpeed)) ** (1 / strokeCurve);

// Rubber gives back most of a soft touch and less of a hard one.
const cushionRestitution = (speed: number) => Math.max(0.7, 0.82 - 0.02 * speed);
// The facings of a pocket are deader than a cushion, so a firm shot drops more often than it rattles out.
const jawRestitution = 0.7;
// Grip between two balls. Real balls have about twice this at pocket speed, which would push cut
// shots off the line of the ghost ball; this keeps the turn small enough to see and learn.
const ballGrip = 0.03;
// How sharply side spin bends the cue ball's path, for each unit of spin against speed.
const swerve = 0.2;

/** Powers a player can put on a shot. They last until the balls stop. */
export type TablePower = {
  /** Weight of the cue ball against an object ball: above one it ploughs through a pack. */
  heavy?: number;
  /** Pull of the pockets on the object balls, in m/s² at the lip. */
  magnet?: number;
};
/** How far from a pocket a magnet reaches, in metres. */
export const magnetReach = 0.24;

/**
 * How far the object ball turns off the line through the two centres, in radians, when the cue
 * ball rubs across it. `across` is the cue ball's speed over the line, `side` the speed of its
 * surface from side spin and `along` its speed down the line. Positive turns the way it rubs.
 */
export function throwAngle(across: number, side: number, along: number) {
  if (along < 1e-6) return 0;
  return Math.atan(Math.max(-ballGrip, Math.min(ballGrip, (across + side) / (3.5 * (1 + ballRestitution) * along))));
}
/** Surface speed that side spin gives a struck ball, for each m/s of the shot. */
export const sideRatio = (tipX: number) => tipX * 0.65;

type Sound = (kind: 'ball' | 'rail' | 'pocket', strength: number, ball?: Ball) => void;
type Cushion = { ax: number; az: number; bx: number; bz: number; jaw?: boolean };
// Match the six visible cushions, leaving actual openings at all six pockets.
export const cushions: Cushion[] = [];

/**
 * One side of a pocket: from the end of a cushion's straight nose, round the curve of the jaw
 * if it has one, then down the facing until it is level with the middle of the drop.
 * `t` runs along the rail towards the pocket and `n` points out of the table.
 */
function buildJaw(ex: number, ez: number, tx: number, tz: number, nx: number, nz: number, pocket: PocketSpec, centre: { x: number; z: number }) {
  const turn = (180 - pocket.facing) * Math.PI / 180;
  const curve = pocket.jawRadius * 2 * radius;
  const points: [number, number][] = [[ex, ez]];
  if (curve > 0) {
    const steps = Math.ceil(turn / (Math.PI / 15));
    for (let i = 1; i <= steps; i++) {
      const angle = turn * i / steps;
      const out = curve * (1 - Math.cos(angle)), along = curve * Math.sin(angle);
      points.push([ex + nx * out + tx * along, ez + nz * out + tz * along]);
    }
  }
  const fx = tx * Math.cos(turn) + nx * Math.sin(turn), fz = tz * Math.cos(turn) + nz * Math.sin(turn);
  const [lx, lz] = points[points.length - 1];
  const reach = (centre.x - lx) * fx + (centre.z - lz) * fz;
  if (reach > 1e-6) points.push([lx + fx * reach, lz + fz * reach]);
  for (let i = 1; i < points.length; i++) {
    cushions.push({ ax: points[i - 1][0], az: points[i - 1][1], bx: points[i][0], bz: points[i][1], jaw: true });
  }
  pocketJaws[pockets.indexOf(centre)].push(points);
}

/** Gap between the straight cushion noses for a pocket whose jaws curve in to its narrowest opening. */
function mouthWidth(pocket: PocketSpec, betweenRails: number) {
  const turn = (180 - pocket.facing) * Math.PI / 180;
  // A curved jaw closes on the pocket until it runs parallel with the way in.
  const closing = Math.min(turn, betweenRails / 2);
  const narrowing = Math.sin(closing) * Math.sin(betweenRails / 2) - (1 - Math.cos(closing)) * Math.cos(betweenRails / 2);
  return (pocket.opening + 2 * pocket.jawRadius * narrowing) * 2 * radius;
}

/** Rebuilds the pockets and cushions for a game. Both arrays are updated in place. */
export function configureTable(game: TableGame) {
  tableGame = game;
  spec = tableSpecs[game];
  radius = spec.ball;
  const ball = 2 * radius;
  // Cushions meet at a right angle across a corner and run straight past a middle pocket.
  const cornerMouth = mouthWidth(spec.corner, Math.PI / 2);
  const sideMouth = mouthWidth(spec.side, Math.PI);
  cornerOpening = noseInset + cornerMouth / Math.SQRT2;
  sideOpening = sideMouth / 2;
  sideDropDistance = halfOverlapDistance(spec.side.hole * ball);
  cornerDropDistance = halfOverlapDistance(spec.corner.hole * ball);
  // The drop starts a shelf's depth behind the line across the cushion ends.
  const cornerReach = ((spec.corner.shelf + spec.corner.hole) * ball - cornerMouth / 2) / Math.SQRT2;
  const sideReach = (spec.side.shelf + spec.side.hole) * ball;
  pockets.length = 0;
  pockets.push(...[-1, 1].flatMap(side =>
    [-1, 0, 1].map(end => ({
      x: side * (noseX + (end === 0 ? sideReach : cornerReach)),
      z: end === 0 ? 0 : end * (noseZ + cornerReach),
    }))
  ));
  cushions.length = 0;
  pocketJaws.length = 0;
  pocketJaws.push(...pockets.map(() => []));
  for (const side of [-1, 1]) {
    const x = side * noseX;
    const z = side * noseZ;
    for (const end of [-1, 1]) {
      cushions.push({ ax: x, az: end * sideOpening, bx: x, bz: end * (length / 2 - cornerOpening) });
    }
    cushions.push({ ax: -width / 2 + cornerOpening, az: z, bx: width / 2 - cornerOpening, bz: z });
    for (const end of [-1, 1]) {
      const corner = pockets[(side < 0 ? 0 : 3) + end + 1];
      buildJaw(x, end * sideOpening, 0, -end, side, 0, spec.side, pockets[side < 0 ? 1 : 4]);
      buildJaw(x, end * (length / 2 - cornerOpening), 0, end, side, 0, spec.corner, corner);
      buildJaw(side * (width / 2 - cornerOpening), end * noseZ, side, 0, 0, end, spec.corner, corner);
    }
  }
  pocketTargets.length = 0;
  pocketTargets.push(...pockets.map((pocket, index) => {
    const { jawRadius } = pocket.z === 0 ? spec.side : spec.corner;
    if (!jawRadius) return { ...pocket };
    const [[first], [second]] = pocketJaws[index];
    const x = (first[0] + second[0]) / 2, z = (first[1] + second[1]) / 2;
    // Curved jaws carry the way in a little past the line across the cushion ends.
    const deeper = jawRadius * 0.25 * ball / Math.hypot(pocket.x - x, pocket.z - z);
    return { x: x + (pocket.x - x) * deeper, z: z + (pocket.z - z) * deeper };
  }));
}
configureTable('pool');

/** `limit` lifts the ceiling on the shot, up to the fastest any ball may travel. */
export function strikeBall(ball: Ball, dx: number, dz: number, speed: number, tipX = 0, tipY = 0, limit = maxShotSpeed) {
  const directionLength = Math.hypot(dx, dz);
  if (!Number.isFinite(directionLength) || directionLength < 1e-10 || ball.pocketed) return;
  dx /= directionLength;
  dz /= directionLength;
  speed = Math.max(0, Math.min(limit, maxBallSpeed, Number.isFinite(speed) ? speed : 0));
  tipX = Number.isFinite(tipX) ? tipX : 0;
  tipY = Number.isFinite(tipY) ? tipY : 0;
  const tipScale = Math.max(1, Math.hypot(tipX, tipY) / 0.78);
  tipX /= tipScale;
  tipY /= tipScale;
  ball.vx = dx * speed;
  ball.vz = dz * speed;
  // Draw and follow. The tip marker reaches 78% of the radius, past where a real tip would miscue
  // (about half the radius, which gives about 1.25x the ball's speed at the cloth). 0.85 keeps the edge of
  // the marker inside that: a medium stroke with full draw comes back a little over a metre, and only a
  // full-power screw from close range crosses the table.
  ball.spinX = dx * speed * tipY * 0.85;
  ball.spinZ = dz * speed * tipY * 0.85;
  ball.sideSpin = -sideRatio(tipX) * speed / radius;
}

function guardBall(ball: Ball) {
  if (ball.pocketed) { ball.vx = ball.vz = ball.spinX = ball.spinZ = ball.sideSpin = 0; return; }
  if (!(Number.isFinite(ball.x) && Number.isFinite(ball.z) && Number.isFinite(ball.vx) && Number.isFinite(ball.vz)
    && Number.isFinite(ball.spinX) && Number.isFinite(ball.spinZ) && Number.isFinite(ball.sideSpin))) {
    ball.x = Number.isFinite(ball.x) ? ball.x : 0;
    ball.z = Number.isFinite(ball.z) ? ball.z : 0;
    ball.vx = ball.vz = ball.spinX = ball.spinZ = ball.sideSpin = 0;
  }
  const scale = Math.max(1, Math.hypot(ball.vx, ball.vz) / maxBallSpeed);
  ball.vx /= scale;
  ball.vz /= scale;
  const spinScale = Math.max(1, Math.hypot(ball.spinX, ball.spinZ) / maxSpin);
  ball.spinX /= spinScale;
  ball.spinZ /= spinScale;
  ball.sideSpin = Math.max(-200, Math.min(200, ball.sideSpin));
  // On the cloth, and so inside either limit below.
  if (Math.abs(ball.x) <= width / 2 - radius - 0.005 && Math.abs(ball.z) <= length / 2 - radius - 0.005) return;
  // Last-resort containment: pocket throats may extend behind the cloth edge,
  // but no active ball may cross the outside of the frame, even after a bad input.
  const inMouth = pockets.some(p => Math.hypot(p.x - ball.x, p.z - ball.z) < cornerOpening);
  const xLimit = inMouth ? width / 2 + 0.04 : width / 2 - radius - 0.005;
  const zLimit = inMouth ? length / 2 + 0.04 : length / 2 - radius - 0.005;
  if (Math.abs(ball.x) > xLimit) {
    const side = Math.sign(ball.x);
    ball.x = side * xLimit;
    if (ball.vx * side > 0) ball.vx *= -cushionRestitution(Math.abs(ball.vx));
  }
  if (Math.abs(ball.z) > zLimit) {
    const side = Math.sign(ball.z);
    ball.z = side * zLimit;
    if (ball.vz * side > 0) ball.vz *= -cushionRestitution(Math.abs(ball.vz));
  }
}

export function isMoving(ball: Ball) {
  return !ball.pocketed && (Math.hypot(ball.vx, ball.vz) > 0 || Math.hypot(ball.spinX, ball.spinZ) > 0);
}

function clothFriction(ball: Ball, dt: number) {
  const slipX = ball.vx - ball.spinX;
  const slipZ = ball.vz - ball.spinZ;
  const slip = Math.hypot(slipX, slipZ);
  // A solid sphere's rotational response is 5/2 of its translational response.
  // Stop sliding exactly at rolling contact so friction never overshoots.
  const slidingTime = Math.min(dt, slip / (3.5 * slidingDeceleration));
  if (slip > 1e-10) {
    const change = slidingDeceleration * slidingTime / slip;
    ball.vx -= slipX * change;
    ball.vz -= slipZ * change;
    ball.spinX += slipX * change * 2.5;
    ball.spinZ += slipZ * change * 2.5;
  }
  if (slidingTime < dt) {
    const speed = Math.hypot(ball.vx, ball.vz);
    const remaining = Math.max(0, speed - rollingDeceleration * (dt - slidingTime));
    const scale = speed ? remaining / speed : 0;
    ball.vx *= scale;
    ball.vz *= scale;
    ball.spinX = ball.vx;
    ball.spinZ = ball.vz;
  }
  ball.sideSpin *= Math.exp(-dt * 1.5);
  if (Math.hypot(ball.vx, ball.vz) < stopSpeed && Math.hypot(ball.spinX, ball.spinZ) < stopSpeed) {
    ball.vx = ball.vz = ball.spinX = ball.spinZ = 0;
  }
}

function cushionContact(ball: Ball, cushion: Cushion, sound?: Sound) {
  const dx = cushion.bx - cushion.ax, dz = cushion.bz - cushion.az;
  const t = Math.max(0, Math.min(1, ((ball.x - cushion.ax) * dx + (ball.z - cushion.az) * dz) / (dx * dx + dz * dz)));
  const px = ball.x - cushion.ax - t * dx;
  const pz = ball.z - cushion.az - t * dz;
  // Most cushions are nowhere near the ball, and a square root for each of them adds up over a planned shot.
  if (px * px + pz * pz > radius * radius * 1.000001) return;
  const distance = Math.hypot(px, pz);
  if (distance >= radius || distance < 1e-10) return;
  const nx = px / distance, nz = pz / distance;
  ball.x += nx * (radius - distance);
  ball.z += nz * (radius - distance);
  const normalSpeed = ball.vx * nx + ball.vz * nz;
  if (normalSpeed >= 0) return;
  const impactSpeed = -normalSpeed;
  const impulse = (1 + (cushion.jaw ? jawRestitution : cushionRestitution(impactSpeed))) * impactSpeed;
  sound?.('rail', impactSpeed);
  ball.vx += nx * impulse;
  ball.vz += nz * impulse;
  // The nose grips the ball above its middle. It takes most of the roll that was driving the ball
  // into the rail and sets it rolling back out, so a bank runs on instead of dying off the cushion.
  // A facing leaves the roll alone: it is what carries a ball that touches one on into the pocket.
  if (!cushion.jaw) {
    const roll = ball.spinX * nx + ball.spinZ * nz;
    const rebound = 0.2 * roll + 0.4 * (impulse - impactSpeed);
    // A ball that only brushes the rail keeps running along it, as one hugging the cushion should.
    const grip = Math.max(0, Math.min(1, (impactSpeed - 0.15) / 0.5));
    ball.spinX += nx * (rebound - roll) * grip;
    ball.spinZ += nz * (rebound - roll) * grip;
  }
  const tx = -nz, tz = nx;
  const slip = ball.vx * tx + ball.vz * tz + radius * ball.sideSpin;
  const maxFriction = (cushion.jaw ? 0.1 : 0.14) * impulse;
  const friction = Math.max(-maxFriction, Math.min(maxFriction, -slip / 3.5));
  ball.vx += tx * friction;
  ball.vz += tz * friction;
  ball.sideSpin += 2.5 * friction / radius;
  return true;
}

function rotateBall(ball: Ball, x: number, y: number, z: number, dt: number) {
  const angularSpeed = Math.hypot(x, y, z);
  if (angularSpeed < 1e-8) return;
  const halfAngle = angularSpeed * dt / 2;
  const scale = Math.sin(halfAngle) / angularSpeed;
  x *= scale;
  y *= scale;
  z *= scale;
  const w = Math.cos(halfAngle);
  // Every moving ball comes through here on every small step, so nothing is made here but the answer.
  const old = ball.orientation;
  const a = old ? old[0] : 0, b = old ? old[1] : 0, c = old ? old[2] : 0, d = old ? old[3] : 1;
  const i = w * a + x * d + y * c - z * b;
  const j = w * b - x * c + y * d + z * a;
  const k = w * c + x * b - y * a + z * d;
  const real = w * d - x * a - y * b - z * c;
  const norm = Math.hypot(i, j, k, real);
  ball.orientation = [i / norm, j / norm, k / norm, real / norm];
}

function dropIntoPocket(ball: Ball, sound?: Sound) {
  for (const pocket of pockets) {
    const dx = pocket.x - ball.x, dz = pocket.z - ball.z;
    const distance = pocketDropDistance(pocket);
    if (dx * dx + dz * dz > distance * distance) continue;
    sound?.('pocket', Math.max(0.6, Math.hypot(ball.vx, ball.vz)), ball);
    ball.pocketed = true;
    ball.vx = ball.vz = ball.spinX = ball.spinZ = ball.sideSpin = 0;
    return true;
  }
  return false;
}

type RailContact = (ball: Ball, cueContactMade: boolean) => void;
type BallContact = (first: number, second: number, speed: number) => void;
/** A ball struck a pocket jaw. Reported only: it changes nothing about the contact. */
type JawContact = (ball: Ball) => void;

/** Side spin on the cue ball grips the cloth and carries it round in a gentle curve. */
function bendPath(cue: Ball, dt: number) {
  const speed = Math.hypot(cue.vx, cue.vz);
  if (speed < 0.15) return;
  const ratio = Math.max(-0.6, Math.min(0.6, radius * cue.sideSpin / speed));
  const turn = -ratio * swerve * speed * dt;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  // Only the heading changes: the ball gains nothing, and its roll turns with it.
  [cue.vx, cue.vz] = [cue.vx * cos + cue.vz * sin, cue.vz * cos - cue.vx * sin];
  [cue.spinX, cue.spinZ] = [cue.spinX * cos + cue.spinZ * sin, cue.spinZ * cos - cue.spinX * sin];
}

/** Moves the cue ball over open cloth, touching nothing: the path an aim guide can promise. */
export function glide(cue: Ball, dt: number) {
  if (cue.sideSpin) bendPath(cue, dt);
  clothFriction(cue, dt);
  cue.x += cue.vx * dt;
  cue.z += cue.vz * dt;
}

/** Draws an object ball that is close to a pocket towards it, resting balls included. */
function pullToPocket(ball: Ball, strength: number, dt: number) {
  for (const pocket of pockets) {
    const dx = pocket.x - ball.x, dz = pocket.z - ball.z;
    const distance = Math.hypot(dx, dz);
    if (distance > magnetReach || distance < 1e-6) continue;
    // A ball at rest needs a nudge to get past the grip of the cloth.
    const resting = Math.hypot(ball.vx, ball.vz) < 0.02;
    const pull = Math.max(resting ? 0.03 : 0, strength * (1 - 0.6 * distance / magnetReach) * dt) / distance;
    ball.vx += dx * pull;
    ball.vz += dz * pull;
    ball.spinX += dx * pull;
    ball.spinZ += dz * pull;
    return;
  }
}

/** Throws every object ball near a point outwards. Returns the balls it moved. */
export function blast(balls: Ball[], x: number, z: number, strength: number, reach = 0.5) {
  const moved: number[] = [];
  balls.forEach((ball, index) => {
    if (!index || ball.pocketed) return;
    const dx = ball.x - x, dz = ball.z - z;
    const distance = Math.hypot(dx, dz);
    if (distance > reach || distance < 1e-6) return;
    const kick = strength * (1 - 0.75 * distance / reach) / distance;
    ball.vx += dx * kick;
    ball.vz += dz * kick;
    guardBall(ball);
    moved.push(index);
  });
  return moved;
}

type PackContact = { a: number; b: number; nx: number; nz: number; push: number };
/** Balls this close together feel a hard hit on any one of them at the same instant, in metres. */
const packGap = 0.0032;
/** A squeezed pack gives back less than two clean balls, or the cue ball would fly back up the table. */
const packRestitution = 0.78;

/**
 * A hard hit on balls that touch each other. Passing it on one pair at a time sends it straight
 * down the outside rows and leaves the middle of a rack standing still. Here the whole pack takes
 * the hit together, squeezes, and springs apart, so a break opens every ball.
 */
function burstPack(balls: Ball[], cueWeight: number, onHit: (contact: PackContact, speed: number) => void) {
  const reach = 2 * radius + packGap;
  const contacts: PackContact[] = [];
  let hit = 0;
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (a.pocketed) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (b.pocketed) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const distance = Math.hypot(dx, dz);
      if (distance > reach || distance < 1e-6) continue;
      const nx = dx / distance, nz = dz / distance;
      const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (distance <= 2 * radius) hit = Math.max(hit, closing);
      contacts.push({ a: i, b: j, nx, nz, push: 0 });
    }
  }
  if (hit < 0.8 || contacts.length < 3) return;
  const weightOf = (index: number) => index ? 1 : cueWeight;
  const press = (contact: PackContact, push: number) => {
    const a = balls[contact.a], b = balls[contact.b];
    const pa = push / weightOf(contact.a), pb = push / weightOf(contact.b);
    a.vx -= pa * contact.nx;
    a.vz -= pa * contact.nz;
    b.vx += pb * contact.nx;
    b.vz += pb * contact.nz;
  };
  // Squeeze until nothing closes any more, then give the same pushes back.
  for (let sweep = 0; sweep < 24; sweep++) {
    let largest = 0;
    // Alternate the direction so neither side of the rack is always served first.
    for (let k = 0; k < contacts.length; k++) {
      const contact = contacts[sweep % 2 ? contacts.length - 1 - k : k];
      const a = balls[contact.a], b = balls[contact.b];
      const closing = (a.vx - b.vx) * contact.nx + (a.vz - b.vz) * contact.nz;
      const push = Math.max(-contact.push, closing / (1 / weightOf(contact.a) + 1 / weightOf(contact.b)));
      contact.push += push;
      largest = Math.max(largest, Math.abs(push));
      press(contact, push);
    }
    if (largest < 0.002) break;
  }
  for (const contact of contacts) {
    if (contact.push < 1e-6) continue;
    onHit(contact, contact.push * (1 / weightOf(contact.a) + 1 / weightOf(contact.b)));
    press(contact, contact.push * packRestitution);
  }
}

function substep(balls: Ball[], dt: number, firstContact?: number, sound?: Sound, onRail?: RailContact, onContact?: BallContact, onJaw?: JawContact, power?: TablePower) {
  const cueWeight = power?.heavy ?? 1;
  const openX = noseX - 2 * radius, openZ = noseZ - 2 * radius;
  let fastest = 0;
  for (let index = 0; index < balls.length; index++) {
    const ball = balls[index];
    if (ball.pocketed) continue;
    if (dropIntoPocket(ball, sound)) continue;
    if (index && power?.magnet) pullToPocket(ball, power.magnet, dt);
    const { spinX, spinZ, sideSpin } = ball;
    if (!index && sideSpin) bendPath(ball, dt);
    if (!ball.vx && !ball.vz && !spinX && !spinZ && !sideSpin) continue;
    clothFriction(ball, dt);
    fastest = Math.max(fastest, Math.abs(ball.vx), Math.abs(ball.vz));
    // Use angular velocity at the cloth, including the transition from skid to roll.
    rotateBall(ball, (spinZ + ball.spinZ) / (2 * radius),
      (sideSpin + ball.sideSpin) / 2, -(spinX + ball.spinX) / (2 * radius), dt);
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    dropIntoPocket(ball, sound);
  }
  if (fastest > 0.55) burstPack(balls, cueWeight, ({ a, b }, speed) => {
    if (a === 0) firstContact ??= b;
    if (speed < 0.05) return;
    sound?.('ball', speed);
    onContact?.(a, b, speed);
  });
  // Revisit contacts so touching balls pass impulses on during the same step.
  for (let iteration = 0; iteration < 6; iteration++) {
    let touched = false;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed) continue;
        let dx = b.x - a.x, dz = b.z - a.z;
        const squared = dx * dx + dz * dz;
        if (squared > 4 * radius * radius) continue;
        touched = true;
        let distance = Math.sqrt(squared);
        // Two fast balls are found already overlapping, and the line between them has turned by then.
        // Go back to the moment they touched, so a cut leaves on the line the player aimed.
        const wx = b.vx - a.vx, wz = b.vz - a.vz;
        const along = dx * wx + dz * wz, pace = wx * wx + wz * wz;
        let late = 0;
        if (along < 0 && pace > 0.0025) {
          late = (along + Math.sqrt(along * along + pace * (4 * radius * radius - squared))) / pace;
          if (late > dt * 1.5) late = 0;
        }
        if (late) {
          dx -= wx * late;
          dz -= wz * late;
          distance = Math.hypot(dx, dz);
          a.x -= a.vx * late;
          a.z -= a.vz * late;
          b.x -= b.vx * late;
          b.z -= b.vz * late;
        }
        const nx = distance ? dx / distance : 1, nz = distance ? dz / distance : 0;
        const correction = (2 * radius - distance) / 2;
        a.x -= nx * correction;
        a.z -= nz * correction;
        b.x += nx * correction;
        b.z += nz * correction;
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (closing <= 1e-8) continue;
        if (i === 0) firstContact ??= j;
        sound?.('ball', closing);
        onContact?.(i, j, closing);
        // Shares of the impulse. Two equal balls split it in half; a heavy cue ball keeps going.
        const weight = i ? 1 : cueWeight;
        const shareA = 2 / (1 + weight), shareB = 2 * weight / (1 + weight);
        const impulse = closing * (1 + ballRestitution) / 2;
        a.vx -= impulse * shareA * nx;
        a.vz -= impulse * shareA * nz;
        b.vx += impulse * shareB * nx;
        b.vz += impulse * shareB * nz;
        // The balls rub as they touch. A cut or side spin turns the object ball a little and
        // passes on some spin; each ball answers through its weight and its roll, 1 + 5/2.
        const tx = -nz, tz = nx;
        const grip = ballGrip * impulse;
        const slip = (a.vx - b.vx) * tx + (a.vz - b.vz) * tz - radius * (a.sideSpin + b.sideSpin);
        const rub = Math.max(-grip, Math.min(grip, slip / 7));
        a.vx -= rub * tx;
        a.vz -= rub * tz;
        b.vx += rub * tx;
        b.vz += rub * tz;
        a.sideSpin += 2.5 * rub / radius;
        b.sideSpin += 2.5 * rub / radius;
        // Then on again for the time since they touched.
        a.x += a.vx * late;
        a.z += a.vz * late;
        b.x += b.vx * late;
        b.z += b.vz * late;
      }
    }
    for (const ball of balls) {
      if (ball.pocketed) continue;
      // Every cushion and pocket lies outside this line, and most balls are well inside it.
      if (Math.abs(ball.x) < openX && Math.abs(ball.z) < openZ) continue;
      if (dropIntoPocket(ball, sound)) continue;
      for (const cushion of cushions) {
        if (!cushionContact(ball, cushion, sound)) continue;
        touched = true;
        if (cushion.jaw) onJaw?.(ball);
        else onRail?.(ball, firstContact !== undefined);
      }
      if (dropIntoPocket(ball, sound)) continue;
      guardBall(ball);
    }
    // Nothing met anything, so another look would find the same.
    if (!touched) break;
  }
  return firstContact;
}

export function step(balls: Ball[], dt: number, sound?: Sound, onRail?: RailContact, onContact?: BallContact, onJaw?: JawContact, power?: TablePower) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 0.1);
  for (const ball of balls) guardBall(ball);
  const fastest = Math.max(0, ...balls.filter(ball => !ball.pocketed).map(ball => Math.max(
    Math.hypot(ball.vx, ball.vz), Math.hypot(ball.spinX, ball.spinZ),
  )));
  // Limit both elapsed time and distance travelled to prevent tunnelling.
  const count = Math.max(1, Math.ceil(dt / Math.min(1 / 300, radius * 0.2 / Math.max(fastest, 0.01))));
  let firstContact: number | undefined;
  for (let i = 0; i < count; i++) {
    firstContact = substep(balls, dt / count, firstContact, sound, onRail, onContact, onJaw, power);
  }
  return firstContact;
}
