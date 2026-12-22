import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { ShotHighlights, ShotRecording } = await loadSource('shot-highlights');
const { challengeLayout, getChallenge } = await loadSource('challenges');
const { rack, isMoving, shotSpeed, step, strikeBall } = await loadSource('physics');

test('live bank and kick challenge shots are recognized after settling, with fouls excluded', () => {
  for (const [challenge, angle, power, dt, expected] of [
    ['bank', 71.4 * Math.PI / 180, .5, 1 / 30, 'bank'],
    ['kick-pot', 76.78 * Math.PI / 180, .6, 1 / 300, 'kick'],
  ]) {
    const balls = challengeLayout(getChallenge('pool', challenge));
    const highlights = new ShotHighlights(balls);
    let first;
    strikeBall(balls[0], Math.cos(angle), Math.sin(angle), shotSpeed(power));
    for (let tick = 0; tick < 10 / dt && balls.some(isMoving); tick++) {
      const hit = step(balls, dt, undefined,
        (ball, madeContact) => highlights.rail(ball, madeContact || first !== undefined),
        (a, b) => highlights.contact(a, b));
      first ??= hit;
    }
    assert.equal(first, 1);
    assert.equal(balls[1].pocketed, true);
    assert.equal(balls[0].pocketed, false);
    assert.equal(highlights.classify([1], true, false), expected);
    assert.equal(highlights.classify([1], false, false), undefined);
  }
});

test('ordinary pots are quiet and break highlights require at least three balls', () => {
  const balls = rack();
  const highlights = new ShotHighlights(balls);
  assert.equal(highlights.classify([1], true, false), undefined);
  assert.equal(highlights.classify([1, 2], true, true), undefined);
  assert.equal(highlights.classify([1, 2, 3], true, true), 'break');
  assert.equal(highlights.classify([1, 2], true, false), 'double');

  highlights.contact(0, 2);
  highlights.contact(1, 2);
  assert.equal(highlights.classify([1], true, false), 'combo');
  highlights.contact(0, 1);
  assert.equal(highlights.classify([1], true, false), undefined);
});

test('replay keeps the strike and pocket drop while leaving the settled match state intact', () => {
  const balls = rack();
  const recording = new ShotRecording();
  const firstX = balls[1].x;
  recording.capture(0, balls, new Map());
  balls[1].x += .3;
  recording.capture(.5, balls, new Map());
  recording.markPot();
  balls[1].pocketed = true;
  const pose = { x: .1, y: .01, z: .2, scale: .8, opacity: .5 };
  recording.capture(.15, balls, new Map([[1, pose]]));
  recording.capture(.15, balls, new Map());
  const finalState = JSON.stringify(balls);
  const replay = recording.replay();
  assert.equal(replay.advance(0).balls[1].x, firstX);
  assert.deepEqual(replay.advance(.9).drops.get(1), pose);
  assert.equal(replay.advance(.2).balls[1].pocketed, true);
  assert.equal(replay.advance(.5), undefined);
  assert.equal(JSON.stringify(balls), finalState);
});

test('a ball that rattles in the jaws and stays out is a near miss, and reporting it changes nothing', async () => {
  const { pockets } = await loadSource('physics');
  const corner = pockets.find(pocket => pocket.x > 0 && pocket.z > 0);
  const setUp = () => {
    const balls = rack();
    balls.forEach((ball, index) => { if (index > 1) ball.pocketed = true; });
    Object.assign(balls[0], { x: 0, z: -0.5 });
    Object.assign(balls[1], { x: corner.x - 0.268, z: corner.z - 0.332, vx: 2.5, vz: 2.5, spinX: 2.5, spinZ: 2.5 });
    return balls;
  };
  const watched = setUp();
  const highlights = new ShotHighlights(watched);
  let reports = 0;
  for (let tick = 0; tick < 6000 && watched.some(isMoving); tick++) {
    step(watched, 1 / 300, undefined, undefined, undefined, ball => { reports++; highlights.jaw(ball); });
  }
  const plain = setUp();
  for (let tick = 0; tick < 6000 && plain.some(isMoving); tick++) step(plain, 1 / 300);
  assert.ok(reports >= 1, 'the jaw contact is reported');
  assert.equal(watched[1].pocketed, false);
  assert.deepEqual([...highlights.jawed], [1], 'many contacts, one ball');
  assert.equal(highlights.nearMiss([1]), true);
  assert.equal(highlights.nearMiss([2, 3]), false, 'only the balls the shooter was playing count');
  assert.deepEqual(watched, plain, 'the callback only listens');
  watched[1].pocketed = true;
  assert.equal(highlights.nearMiss([1]), false, 'a ball that dropped after all is no near miss');
});
