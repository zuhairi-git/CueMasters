import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { chooseShot } = await loadSource('opponent');
const { difficulties } = await loadSource('difficulty');
const { isMoving, nineBallRack, pocketTargets, radius, shotSpeed, step, strikeBall } = await loadSource('physics');
const { powerEffect } = await loadSource('showdown');

/** A table with only the balls given, by number. */
function table(places) {
  const balls = nineBallRack();
  balls.forEach((ball, index) => {
    ball.pocketed = !places[index];
    if (places[index]) Object.assign(ball, { x: places[index][0], z: places[index][1] });
  });
  return balls;
}
const left = balls => balls.map((ball, index) => index && !ball.pocketed ? index : 0).filter(Boolean);
function play(balls, shot, effect = powerEffect()) {
  strikeBall(balls[0], Math.sin(shot.angle), Math.cos(shot.angle), shotSpeed(shot.power) * effect.speed, 0, 0, effect.limit);
  let contact;
  for (let tick = 0; tick < 6000 && balls.some(isMoving); tick++) {
    const hit = step(balls, 1 / 300, undefined, undefined, undefined, undefined, effect.table);
    contact ??= hit;
  }
  return contact;
}
const steady = () => 0.5;
const anyBall = { anyBall: true };

test('in any-ball play every level takes the ball that is on, the eight and the nine included', () => {
  for (const difficulty of difficulties) for (const ball of [1, 8, 9]) {
    const balls = table({ 0: [0.15, 0.02], [ball]: [0.43, 0], [ball === 1 ? 2 : 1]: [-0.3, 0.9] });
    const shot = chooseShot(balls, left(balls), difficulty, steady, false, anyBall);
    assert.equal(play(balls, shot), ball, difficulty + ' goes for the ' + ball);
    assert.equal(balls[ball].pocketed, true, difficulty + ' pots the ' + ball);
    assert.equal(balls[0].pocketed, false);
  }
});

test('the five-argument call plays exactly as it did, with the eight still held back', () => {
  const balls = table({ 0: [0.15, 0.02], 8: [0.43, 0], 1: [-0.3, 0.9] });
  const eightBall = chooseShot(balls, [1], 'Hard', steady);
  assert.deepEqual(chooseShot(balls, [1], 'Hard', steady, false, {}), eightBall);
  assert.equal(play(balls, eightBall), 1);
});

test('a fresh rack is broken hard, and no two breaks are alike', () => {
  for (const difficulty of difficulties) {
    const balls = nineBallRack(() => 0.4);
    const legal = left(balls);
    const [one, two] = [0.1, 0.9].map(seed => chooseShot(balls, legal, difficulty, () => seed, false, anyBall));
    assert.ok(one.power > 0.9, difficulty);
    assert.notEqual(one.angle, two.angle);
    play(balls, one);
    const spread = Math.max(...legal.map(index => Math.abs(balls[index].x)));
    assert.ok(balls.some((ball, index) => index && index < 10 && ball.pocketed) || spread > 0.3, 'the rack opens');
  }
});

test('of two easy balls a computer of some skill takes the one that is worth more', () => {
  const layout = { 0: [0, 0], 3: [0.43, -0.3], 5: [-0.43, -0.3] };
  for (const difficulty of ['Medium', 'Hard', 'Expert']) for (const gold of [3, 5]) {
    const balls = table(layout);
    const shot = chooseShot(balls, left(balls), difficulty, steady, false, { anyBall: true, prize: ball => ball === gold ? 1.4 : 1 });
    assert.equal(play(balls, shot), gold, difficulty);
  }
});

test('the ball that wins the game comes first, even when another is easier or worth more', () => {
  const layout = { 0: [0, 0], 3: [0.43, -0.3], 5: [-0.5, -1.05] };
  for (const difficulty of ['Medium', 'Hard', 'Expert']) {
    const rules = { anyBall: true, prize: ball => ball === 5 ? 1.4 : 1 };
    const free = table(layout);
    assert.equal(play(free, chooseShot(free, left(free), difficulty, steady, false, rules)), 5, difficulty);
    const balls = table(layout);
    assert.equal(play(balls, chooseShot(balls, left(balls), difficulty, steady, false, { ...rules, wins: potted => potted.includes(3) })), 3, difficulty);
    assert.equal(balls[3].pocketed, true, difficulty);
  }
});

test('a long shot at the win does not beat a sure pot that keeps the visit going', () => {
  for (const difficulty of ['Medium', 'Hard', 'Expert']) {
    // Ball 1 would win, but it is far away and drops one time in ten from a hand like this.
    const balls = table({ 0: [0.16, -0.07], 1: [0, 0.82], 2: [0.39, -0.06] });
    const shot = chooseShot(balls, left(balls), difficulty, steady, false, { anyBall: true, unsteady: 0.03, wins: potted => potted.includes(1) });
    assert.equal(play(balls, shot), 2, difficulty);
    assert.equal(balls[2].pocketed, true, difficulty);
  }
});

/** The easiest direct pot on a table: the straightest and shortest way in, or nothing at all. */
function easiestPot(balls) {
  const open = (a, b, skip) => left(balls).every(index => {
    if (skip === index) return true;
    const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((balls[index].x - a.x) * dx + (balls[index].z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(balls[index].x - a.x - t * dx, balls[index].z - a.z - t * dz) > 2 * radius;
  });
  return Math.max(0, ...left(balls).flatMap(index => pocketTargets.map(pocket => {
    const ball = balls[index], away = Math.hypot(pocket.x - ball.x, pocket.z - ball.z);
    const ghost = { x: ball.x - (pocket.x - ball.x) / away * 2 * radius, z: ball.z - (pocket.z - ball.z) / away * 2 * radius };
    const reach = Math.hypot(ghost.x - balls[0].x, ghost.z - balls[0].z);
    const cut = ((ghost.x - balls[0].x) * (pocket.x - ball.x) + (ghost.z - balls[0].z) * (pocket.z - ball.z)) / (reach * away);
    return cut > 0.22 && open(balls[0], ghost, index) && open(ball, pocket, index) ? cut / (reach * away) : 0;
  })));
}

test('with no pot on, a boss of some skill plays safe and leaves less than the plain nearest hit', () => {
  const layouts = [
    { 0: [-0.2, -0.13], 1: [-0.47, -0.08], 2: [-0.38, -0.15] },
    { 0: [0.37, -0.13], 1: [-0.5, -0.73], 2: [-0.37, -0.57] },
    { 0: [0.28, -0.98], 1: [0.44, -0.79], 2: [0.46, -0.64] },
    { 0: [-0.08, 0.33], 1: [0.34, -0.74], 2: [0.44, -1.04] },
    { 0: [-0.24, -0.8], 1: [-0.04, -0.16], 2: [-0.07, -0.24] },
  ];
  for (const difficulty of ['Medium', 'Hard', 'Expert']) {
    let safe = 0, plain = 0;
    for (const layout of layouts) {
      const balls = table(layout), hit = table(layout);
      assert.equal(easiestPot(balls), 0, 'nothing is on');
      const contact = play(balls, chooseShot(balls, left(balls), difficulty, steady, false, anyBall));
      assert.notEqual(contact, undefined, difficulty + ' hits a ball');
      assert.equal(balls[0].pocketed, false);
      const near = left(hit).sort((a, b) => Math.hypot(hit[a].x - hit[0].x, hit[a].z - hit[0].z) - Math.hypot(hit[b].x - hit[0].x, hit[b].z - hit[0].z))[0];
      play(hit, { angle: Math.atan2(hit[near].x - hit[0].x, hit[near].z - hit[0].z), power: 0.45 });
      safe += easiestPot(balls);
      plain += easiestPot(hit);
    }
    assert.ok(safe < plain / 2, difficulty + ': ' + safe + ' against ' + plain);
  }
});

test('good players keep the run going until the table is clear', () => {
  for (const difficulty of ['Hard', 'Expert']) {
    const balls = table({ 0: [0, -0.5], 1: [0.4, -0.2], 2: [-0.35, 0.5], 3: [0.3, 0.8], 4: [-0.4, -0.7], 5: [0.1, 0.3] });
    let visits = 0;
    while (left(balls).length && visits++ < 6) {
      const before = left(balls).length;
      play(balls, chooseShot(balls, left(balls), difficulty, steady, false, anyBall));
      assert.equal(balls[0].pocketed, false, difficulty + ' keeps the cue ball on the table');
      if (left(balls).length === before) break;
    }
    assert.ok(left(balls).length <= 1, difficulty + ' leaves ' + left(balls).length);
  }
});

test('with no pot on, the computer still hits a ball, and an armed power is part of the plan', () => {
  // Balls frozen on the middle of the short rail, with nothing to aim at a pocket.
  const layout = { 0: [0, -0.9], 1: [0, 1.225], 2: [0.075, 1.225], 3: [-0.075, 1.225] };
  for (const difficulty of difficulties) {
    const balls = table(layout);
    const shot = chooseShot(balls, left(balls), difficulty, steady, false, anyBall);
    assert.ok(shot.power > 0 && Number.isFinite(shot.angle));
    assert.notEqual(play(balls, shot), undefined, difficulty + ' hits something');
  }
  for (const power of ['thunder', 'magnet', 'shockwave']) {
    const balls = table({ 0: [0.1, 0.1], 1: [0.42, 0.03], 2: [-0.3, 0.9] });
    const effect = powerEffect(power);
    const shot = chooseShot(balls, left(balls), 'Expert', steady, false, { anyBall: true, effect });
    play(balls, shot, effect);
    assert.equal(balls[1].pocketed, true, power);
    assert.equal(balls[0].pocketed, false, power);
  }
  assert.equal(chooseShot(table({ 0: [0, 0] }), [], 'Hard', steady, false, anyBall), undefined);
});
