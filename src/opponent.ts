import { blast, isMoving, length, pockets, pocketTargets, radius, rollingDeceleration, shotSpeed, step, strikeBall, strokeFor, tableSpecs, throwAngle, width, type Ball, type TablePower } from './physics';
import type { Difficulty } from './difficulty';
import { thinkAtOnce, type Pace } from './think';

type Shot = { angle: number; power: number; pocket?: number };
/** `margin` is how far off the aim, in radians, a pot still drops. */
type Candidate = Shot & { cost: number; target: number; margin?: number };
/** How a mode bends the rules the computer plays by. */
export type ShotRules = {
  /** Every ball left is legal, in any order, and a pot keeps the visit going. */
  anyBall?: boolean;
  /** What a ball is worth in any-ball play, where a plain one is 1. */
  prize?: (ball: number) => number;
  /** A power armed for this shot, so the computer plans with what it will do. */
  effect?: { speed: number; limit?: number; table?: TablePower; blast?: number };
  /** How far off the aim, in radians, the hand that plays the shot may be. The computer allows for it. */
  unsteady?: number;
  /** Whether potting these balls, in this order, wins the game on the spot. */
  wins?: (potted: number[]) => boolean;
};

const value = (i: number) => i <= 15 ? 1 : i - 14;
// Aim errors are tuned on a pool ball. A smaller ball leaves less room for error at the same
// distance, so each opponent's hand is steadier by the same share and keeps its standard.
const steadiness = () => radius / tableSpecs.pool.ball;

function clearPath(balls: Ball[], ax: number, az: number, bx: number, bz: number, ignoreA: number, ignoreB: number) {
  const dx = bx - ax, dz = bz - az;
  const squared = dx * dx + dz * dz;
  if (!squared) return false;
  return balls.every((ball, index) => {
    if (index === ignoreA || index === ignoreB || ball.pocketed) return true;
    const t = Math.max(0, Math.min(1, ((ball.x - ax) * dx + (ball.z - az) * dz) / squared));
    return Math.hypot(ball.x - ax - t * dx, ball.z - az - t * dz) > 2 * radius;
  });
}

/** The stroke for breaking a fresh rack in any-ball play. */
const breakPower = 0.96;
/** How far, in metres, the balls of a fresh rack sit from the middle of the pack at most. */
const packReach = 0.2;

/** A pot that drops less often than this is no good pot: a safety is weighed against it. */
const goodPot = 0.4;
/** What winning on the spot is worth in any-ball play: about three pots that keep the visit going, so a long shot at the win does not beat a sure pot. */
const winScore = 300;

function isPacked(balls: Ball[], legal: number[]) {
  if (legal.length < 6) return false;
  const x = legal.reduce((sum, index) => sum + balls[index].x, 0) / legal.length;
  const z = legal.reduce((sum, index) => sum + balls[index].z, 0) / legal.length;
  return legal.every(index => Math.hypot(balls[index].x - x, balls[index].z - z) < packReach);
}

/** How far off the aim, in radians, a pot may be hit and still drop: the room in the pocket, carried back to the cue ball. */
function potMargin(dx: number, dz: number, distance: number, reach: number, cut: number, side: boolean) {
  // A side pocket narrows as the ball comes in along the rail; a corner takes it from anywhere on the cloth.
  const room = radius * (side ? Math.max(0.1, 2.2 * Math.abs(dx) / distance - 1) : 1.05);
  return room / distance * 2 * radius * cut / reach;
}

/** How easy the next shot is for whoever comes to the table, from 0 (nothing on) to about 1. */
function openness(balls: Ball[], legal: number[]) {
  const [first = 0, second = 0] = potCandidates(balls, legal).map(shot => shot.margin! / (shot.margin! + 0.012)).sort((a, b) => b - a);
  return first + 0.2 * second;
}

function potCandidates(balls: Ball[], legal: number[]) {
  const cue = balls[0];
  const shots: Candidate[] = [];
  const snooker = balls.length === 22;
  const isColourAfterRed = snooker && legal.length > 1 && legal.some(i => i > 15);
  for (const index of legal) {
    const ball = balls[index];
    // Aim for the way into each pocket rather than the middle of its drop.
    for (const [pocketIndex, pocket] of pocketTargets.entries()) {
      const dx = pocket.x - ball.x, dz = pocket.z - ball.z;
      const distance = Math.hypot(dx, dz);
      if (!distance) continue;
      let nx = dx / distance, nz = dz / distance;
      // A cut rubs the object ball off the line of the centres, so meet it that much fuller.
      const ax = ball.x - nx * 2 * radius - cue.x, az = ball.z - nz * 2 * radius - cue.z;
      const turn = throwAngle(az * nx - ax * nz, 0, ax * nx + az * nz);
      [nx, nz] = [nx * Math.cos(turn) + nz * Math.sin(turn), nz * Math.cos(turn) - nx * Math.sin(turn)];
      const x = ball.x - nx * 2 * radius;
      const z = ball.z - nz * 2 * radius;
      if (Math.abs(x) > width / 2 - radius || Math.abs(z) > length / 2 - radius) continue;
      const reach = Math.hypot(x - cue.x, z - cue.z);
      if (!reach) continue;
      const cut = ((x - cue.x) * dx + (z - cue.z) * dz) / (reach * distance);
      if (cut < 0.22) continue;
      const tTarget = ((ball.x - cue.x) * (x - cue.x) + (ball.z - cue.z) * (z - cue.z)) / (reach * reach);
      if (tTarget > 0 && tTarget < 1) {
        const px = cue.x + tTarget * (x - cue.x), pz = cue.z + tTarget * (z - cue.z);
        if (Math.hypot(ball.x - px, ball.z - pz) < 2 * radius - 0.003) continue;
      }
      if (!clearPath(balls, cue.x, cue.z, x, z, 0, index) || !clearPath(balls, ball.x, ball.z, pocket.x, pocket.z, index, -1)) continue;
      const basePower = Math.min(0.95, strokeFor(Math.sqrt(2 * rollingDeceleration * (reach + distance / (cut * cut)) + 0.8) / 0.72));
      const valueBonus = isColourAfterRed ? (value(index) - 1) * 0.4 : 0;
      shots.push({
        angle: Math.atan2(x - cue.x, z - cue.z),
        power: basePower,
        cost: reach + distance + 1.5 * (1 - cut) - valueBonus,
        pocket: pocketIndex,
        target: index,
        margin: potMargin(dx, dz, distance, reach, cut, pocket.z === 0),
      });
    }
  }
  return shots.sort((a, b) => a.cost - b.cost);
}

/** Plays a shot out on a copy of the table and says what it is worth. With `leave`, an any-ball shot that pots nothing is worth the less, the easier the table it leaves. Pauses often: see think.ts. */
function* evaluateShot(balls: Ball[], legal: number[], shot: Candidate, lookAhead: boolean, snooker: boolean, nineBall = false, rules: ShotRules = {}, leave = false) {
  const simulated = balls.map(ball => ({ ...ball }));
  const cue = simulated[0];
  const { anyBall, prize, effect, wins } = rules;
  strikeBall(cue, Math.sin(shot.angle), Math.cos(shot.angle), shotSpeed(shot.power) * (effect?.speed ?? 1), 0, 0, effect?.limit);
  let contact: number | undefined;
  for (let tick = 0; tick < 500 && simulated.some(isMoving); tick++) {
    // Planning a run or a safety needs the place where the balls stop, so only those in any-ball play are followed to the end.
    if (tick === 260 && !(anyBall && (leave || lookAhead && legal.some(index => simulated[index].pocketed)))) break;
    const hit = step(simulated, 1 / 100, undefined, undefined, undefined, undefined, effect?.table);
    if (hit !== undefined && contact === undefined && effect?.blast) blast(simulated, simulated[hit].x, simulated[hit].z, effect.blast);
    contact ??= hit;
    // Whatever happens after a foul, the shot is no good.
    if (simulated[0].pocketed || contact !== undefined && !legal.includes(contact)) break;
    if (tick % 2) yield;
    // The last few centimetres of a slow roll change nothing about how open the table is.
    if (leave && tick % 10 === 0 && simulated.every(ball => ball.pocketed || Math.hypot(ball.vx, ball.vz) < 0.12)) break;
  }
  if (cue.pocketed || contact === undefined || !legal.includes(contact)) {
    return { valid: false, score: -1000 - shot.cost };
  }
  if (anyBall) {
    const down = legal.filter(index => simulated[index].pocketed);
    if (!down.length) return { valid: true, score: leave ? -50 * openness(simulated, legal) : -shot.cost };
    if (wins?.(down)) return { valid: true, score: winScore, potted: down.length };
    // The easier of two pots is worth more than its place in the list: a miss ends the visit.
    let score = down.reduce((sum, index) => sum + 60 * (prize?.(index) ?? 1), 0) - 4 * shot.cost;
    if (lookAhead) {
      const left = legal.filter(index => !simulated[index].pocketed);
      const next = potCandidates(simulated, left);
      // One easy ball next keeps the run going; a second choice makes it safer. An empty table is a new rack.
      if (!left.length) score += 45;
      else if (next.length) score += 60 / (1 + next[0].cost) + (next.length > 1 ? 15 / (1 + next[1].cost) : 0) + (wins?.([...down, next[0].target]) ? 40 : 0);
    }
    return { valid: true, score, potted: down.length };
  }
  if (nineBall) {
    // Any ball may drop after a legal hit, and the nine ends the rack on the spot.
    const potted = simulated.filter((ball, i) => i > 0 && ball.pocketed && !balls[i].pocketed).length;
    if (!balls[9].pocketed && simulated[9].pocketed) return { valid: true, score: 1000, potted };
    if (!potted) return { valid: true, score: -shot.cost };
    let score = potted * 60 - shot.cost;
    if (lookAhead) {
      const next = simulated.findIndex((ball, i) => i > 0 && i <= 9 && !ball.pocketed);
      const following = next > 0 ? potCandidates(simulated, [next]) : [];
      if (following.length) score += 25 / (1 + following[0].cost);
    }
    return { valid: true, score, potted };
  }
  if (!snooker && balls.length === 16 && !balls[8].pocketed && simulated[8].pocketed) {
    const isLegalEight = legal.length === 1 && legal[0] === 8;
    const pocket = shot.pocket === undefined ? undefined : pockets[shot.pocket];
    const inCalled = pocket && Math.hypot(simulated[8].x - pocket.x, simulated[8].z - pocket.z) < 0.15;
    return { valid: isLegalEight && inCalled, score: isLegalEight && inCalled ? 1000 : -1000 };
  }
  const illegalPotted = simulated.some((ball, i) => i > 0 && ball.pocketed && !balls[i].pocketed && !legal.includes(i));
  if (illegalPotted) return { valid: false, score: -500 };
  const potted = legal.filter(index => !balls[index].pocketed && simulated[index].pocketed);
  if (!potted.length) return { valid: true, score: -shot.cost };
  let score = snooker ? potted.reduce((s, i) => s + value(i) * 20, 0) : potted.length * 60;
  score -= shot.cost;
  if (lookAhead) {
    const remaining = legal.filter(index => !simulated[index].pocketed);
    const nextTargets = snooker
      ? (potted.some(i => i <= 15) ? [16, 17, 18, 19, 20, 21].filter(i => !simulated[i].pocketed) : remaining)
      : (remaining.length ? remaining : (!simulated[8].pocketed ? [8] : []));
    if (nextTargets.length) {
      const nextCandidates = potCandidates(simulated, nextTargets);
      if (nextCandidates.length) {
        score += 25 / (1 + nextCandidates[0].cost);
      }
    }
  }
  return { valid: true, score, potted: potted.length };
}

/** The shot the computer plays, thought out in one go. In a match `planShot` spreads the same thinking over the frames. */
export function chooseShot(balls: Ball[], legal: number[], difficulty: Difficulty, random = Math.random, nineBall = false, rules: ShotRules = {}): Shot | undefined {
  return thinkAtOnce(planShot(balls, legal, difficulty, random, nineBall, rules));
}

/** Finds the computer's shot, pausing often. The table must stand still meanwhile. Told to hurry, it plays the best shot found so far. */
export function* planShot(balls: Ball[], legal: number[], difficulty: Difficulty, random = Math.random, nineBall = false, rules: ShotRules = {}, pace: Pace = {}): Generator<void, Shot | undefined> {
  if (!legal.length) return;
  const cue = balls[0];
  const nearest = [...legal].sort((a, b) =>
    Math.hypot(balls[a].x - cue.x, balls[a].z - cue.z) - Math.hypot(balls[b].x - cue.x, balls[b].z - cue.z)
  );
  const target = nearest.find(index => clearPath(balls, cue.x, cue.z, balls[index].x, balls[index].z, 0, index)) ?? nearest[0];
  const direct = { angle: Math.atan2(balls[target].x - cue.x, balls[target].z - cue.z), power: 0.45, cost: 3, pocket: undefined, target };
  const { anyBall, prize, wins, effect, unsteady = 0 } = rules;
  if (anyBall && isPacked(balls, legal)) {
    // A fresh rack: everyone smashes it open, a hair off the middle so no two breaks are the same.
    return { angle: direct.angle + (random() * 2 - 1) * 0.02, power: breakPower };
  }

  if (difficulty === 'Beginner') {
    const candidates = potCandidates(balls, nearest.slice(0, 2));
    const shot = candidates[0] ?? direct;
    const aimError = (legal.length === 1 && shot.pocket !== undefined ? 0.034 * 0.65 : 0.034) * steadiness();
    return { angle: shot.angle + (random() * 2 - 1) * aimError, power: shot.power, pocket: shot.pocket };
  }

  if (difficulty === 'Easy') {
    const candidates = potCandidates(balls, nearest.slice(0, 3));
    let shot: Candidate = candidates[0] ?? direct;
    if (candidates.length) {
      let best = -Infinity;
      for (const c of candidates.slice(0, 2)) {
        const res = yield* evaluateShot(balls, legal, c, false, balls.length === 22, nineBall, rules);
        if (res.score > best) { best = res.score; shot = c; }
      }
    }
    const aimError = (legal.length === 1 && shot.pocket !== undefined ? 0.022 * 0.65 : 0.022) * steadiness();
    return { angle: shot.angle + (random() * 2 - 1) * aimError, power: shot.power, pocket: shot.pocket };
  }

  const snooker = balls.length === 22;
  const candidates = potCandidates(balls, legal);
  /** How often a pot drops from a hand this unsteady. */
  const odds = (c: Candidate) => unsteady && c.margin ? Math.min(1, c.margin / unsteady) : 1;
  if (anyBall) {
    // The ball that wins comes first unless it hardly ever drops, then the pots with room for error. A ball worth more moves up the list, but not past one that is much easier.
    const rank = (c: Candidate) => c.cost - ((prize?.(c.target) ?? 1) - 1) - (wins?.([c.target]) ? 24 : 8) * odds(c);
    candidates.sort((a, b) => rank(a) - rank(b));
  }
  // Good players go on looking until they find a pot that leaves another.
  const enough = anyBall ? { Hard: 90, Expert: 100 } : { Hard: 70, Expert: 85 };
  let shot: Candidate = direct;
  let bestScore = -Infinity;
  // Any-ball play offers so many pots that the best few are plenty to think about in one frame.
  const maxCandidates = difficulty === 'Medium' ? 6 : anyBall ? difficulty === 'Hard' ? 5 : 7 : difficulty === 'Hard' ? 10 : 16;
  const powerMults = difficulty === 'Medium' ? anyBall ? [1.0, 1.15] : [1.0] : difficulty === 'Hard' ? [1.0, 1.15] : [0.95, 1.05, 1.18];
  const lookAhead = difficulty === 'Hard' || difficulty === 'Expert';

  for (const c of candidates.slice(0, maxCandidates)) {
    if (pace.hurry) break;
    let tried: number | undefined;
    for (const mult of powerMults) {
      const option: Candidate = { ...c, power: Math.min(0.95, c.power * mult) };
      // Two strokes that both reach the limit are the same stroke.
      if (option.power === tried) continue;
      tried = option.power;
      const res = yield* evaluateShot(balls, legal, option, lookAhead, snooker, nineBall, rules);
      const score = res.score > 0 ? res.score * odds(c) : res.score;
      if (score > bestScore) {
        bestScore = score;
        shot = option;
      }
      if (difficulty === 'Medium' && res.score > 30) break;
    }
    if (difficulty === 'Medium' && bestScore > 30 * odds(shot)) break;
    if (difficulty === 'Hard' && bestScore > enough.Hard * odds(shot)) break;
    if (difficulty === 'Expert' && bestScore > enough.Expert * odds(shot)) break;
  }

  // Without a good pot, a ball may still go in off another; if none does, the best shot is the one that leaves the rival nothing.
  // An armed power is for potting, as it is spent either way, and a ball that wins the game is always worth a try.
  if (anyBall && (bestScore < 0 || !effect?.table && !effect?.blast && !wins?.([shot.target]) && odds(shot) < goodPot)) {
    const plans: { option: Candidate; score: number }[] = bestScore > 0 ? [{ option: shot, score: Infinity }] : [];
    const targets = nearest.filter(index => clearPath(balls, cue.x, cue.z, balls[index].x, balls[index].z, 0, index)).slice(0, 3);
    search: for (const power of [0.6, 0.34]) {
      // A ball that goes in at the first stroke is worth more than any soft safety.
      if (plans.some(plan => plan.option !== shot && plan.score > 0)) break;
      for (const index of targets) {
        const dx = balls[index].x - cue.x, dz = balls[index].z - cue.z;
        // Up to halfway to the edge of the ball, either side.
        const edge = Math.asin(Math.min(1, 1.6 * radius / Math.hypot(dx, dz)));
        for (const offset of [0, -0.5, 0.5]) {
          if (pace.hurry) break search;
          const option: Candidate = { angle: Math.atan2(dx, dz) + offset * edge, power, cost: 3, target: index };
          const res = yield* evaluateShot(balls, legal, option, lookAhead, snooker, nineBall, rules, true);
          if (res.valid) plans.push({ option, score: res.score });
        }
      }
    }
    // The best of them are played again a little to either side, as far as this hand may stray, and the best on average wins.
    bestScore = -Infinity;
    for (const { option, score } of plans.sort((a, b) => b.score - a.score).slice(0, 3)) {
      const sways = unsteady && !pace.hurry ? [0, -0.6, 0.6] : [];
      let sum = sways.length ? 0 : Math.min(score, 200);
      for (const sway of sways) {
        const res = yield* evaluateShot(balls, legal, { ...option, angle: option.angle + sway * unsteady }, lookAhead, snooker, nineBall, rules, true);
        sum += res.valid ? Math.min(res.score, 200) / sways.length : -70 / sways.length;
      }
      if (sum > bestScore) { bestScore = sum; shot = option; }
    }
  }
  // Safety shot fallback if no pot found for Hard or Expert
  if (!anyBall && bestScore < 0 && (difficulty === 'Hard' || difficulty === 'Expert')) {
    const safeTarget = balls[target];
    const baseAngle = Math.atan2(safeTarget.x - cue.x, safeTarget.z - cue.z);
    for (const offset of [-0.035, 0.035]) {
      const safetyShot: Candidate = { angle: baseAngle + offset, power: 0.24, cost: 2, pocket: undefined, target };
      const res = yield* evaluateShot(balls, legal, safetyShot, false, snooker, nineBall, rules);
      if (res.valid && res.score > bestScore) {
        bestScore = res.score;
        shot = safetyShot;
      }
    }
  }

  const error = (difficulty === 'Medium' ? 0.0065 : difficulty === 'Hard' ? 0.0018 : 0.000) * steadiness();
  const aimError = legal.length === 1 && shot.pocket !== undefined ? error * 0.65 : error;
  return { angle: shot.angle + (random() * 2 - 1) * aimError, power: shot.power, pocket: shot.pocket };
}
