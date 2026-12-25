// The 2D aim guide's cue-ball path: after contact the cue ball leaves along the tangent line.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { evenPath, traceShot } = await loadSource('aim-guide');
const physics = await loadSource('physics');
const { configureTable, isMoving, pocketMouthRadius, pockets, radius, shotSpeed, step, strikeBall, width, length: tableLength } = physics;
const ball = (x, z) => ({ x, z, pocketed: false });
const cut = offset => traceShot([ball(-.4, 0), ball(.2, offset)], 1, 0);
const length = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

test('a straight shot has no cue-ball path and still finds the pocket', () => {
  const shot = traceShot([ball(-.2, 0), ball(width / 2 - .25, 0)], 1, 0);
  assert.equal(shot.target, 1);
  assert.equal(shot.cueEnd, undefined);
  assert.ok(shot.pocket, 'the object ball heads for the middle pocket');
});

test('a half-ball cut sends the cue ball off square to the object ball', () => {
  const shot = cut(radius);
  assert.ok(shot.cueEnd);
  const cue = { x: shot.cueEnd.x - shot.impact.x, z: shot.cueEnd.z - shot.impact.z };
  const object = { x: shot.objectEnd.x - shot.objectStart.x, z: shot.objectEnd.z - shot.objectStart.z };
  const dot = (cue.x * object.x + cue.z * object.z) / (Math.hypot(cue.x, cue.z) * Math.hypot(object.x, object.z));
  // The cut rubs the object ball a degree or two towards the cue ball's side, never more.
  assert.ok(dot > 0 && dot < .035, 'dot ' + dot);
  assert.ok(length(shot.impact, shot.cueEnd) < .33);
});

test('a thicker cut gives a shorter cue-ball path', () => {
  const thin = cut(radius * 1.5), thick = cut(radius * .5);
  assert.ok(thin.cueEnd && thick.cueEnd);
  assert.ok(length(thick.impact, thick.cueEnd) < length(thin.impact, thin.cueEnd));
});

const real = (x, z) => ({ x, z, vx: 0, vz: 0, spinX: 0, spinZ: 0, sideSpin: 0, pocketed: false });

test('the guide points where the ball really goes, with side spin and without', () => {
  let shots = 0;
  for (const tip of [0, .4, -.78]) for (const offset of [-.05, -.03, 0, .03, .05]) for (const power of [.4, .7]) {
    const balls = [real(0, -.6), real(offset, -.2)];
    const guide = traceShot(balls, 0, 1, tip, power);
    if (!(guide.target > 0)) continue;
    strikeBall(balls[0], 0, 1, shotSpeed(power), tip);
    while (!balls[1].vz && isMoving(balls[0])) step(balls, 1 / 300);
    const promised = Math.atan2(guide.objectEnd.x - guide.objectStart.x, guide.objectEnd.z - guide.objectStart.z);
    assert.ok(Math.abs(promised - Math.atan2(balls[1].vx, balls[1].vz)) < .02, [tip, offset, power].join(' '));
    shots++;
  }
  assert.ok(shots >= 24);
});

test('side spin bends the cue path towards the side it is played on', () => {
  const end = tip => { const { cuePath } = traceShot([real(0, -1)], 0, 1, tip); return cuePath.find(point => point.z >= 0); };
  assert.ok(end(.78).x > .02 && end(.78).x < .1);
  assert.ok(Math.abs(end(.78).x + end(-.78).x) < 1e-9);
  assert.equal(traceShot([real(0, -1)], 0, 1).cuePath, undefined);
});

test('the 3D guide line keeps the curve, its ends and its number of points', () => {
  const guide = traceShot([real(0, -1), real(.05, .5)], 0, 1, .78, .5);
  const line = evenPath(guide.cuePath, 24);
  assert.equal(line.length, 24);
  assert.ok(length(line[0], guide.cuePath[0]) < 1e-9 && length(line[23], guide.impact) < 1e-9);
  const gaps = line.slice(1).map((point, i) => length(line[i], point));
  assert.ok(Math.max(...gaps) - Math.min(...gaps) < .002, 'the points are evenly spread');
  assert.equal(evenPath([{ x: 0, z: 0 }, { x: 0, z: 0 }], 24).every(point => point.x === 0 && point.z === 0), true, 'a ball touching the cue ball draws no NaN');
});

test('the arrow to a pocket stops a ball short of it and never runs in', () => {
  for (const game of ['snooker', 'pool']) {
    configureTable(game);
    const r = physics.radius;
    let potted = 0, near = 0;
    for (const pocket of pockets) for (const away of [.03, .06, .12, .3, .6]) for (const slant of [-.5, -.2, 0, .2, .5]) for (const miss of [-.06, -.02, 0, .02, .06]) {
      // A ball `away` from the pocket's edge, towards the middle of the table and to either side, hit at the pocket or just past it.
      const inward = Math.atan2(-Math.sign(pocket.z), -Math.sign(pocket.x)) + slant, reach = pocketMouthRadius(pocket) + r + away;
      const object = ball(pocket.x + Math.cos(inward) * reach, pocket.z + Math.sin(inward) * reach);
      if (Math.abs(object.x) > width / 2 - r || Math.abs(object.z) > tableLength / 2 - r) continue;
      const way = inward + Math.PI + miss, dx = Math.cos(way), dz = Math.sin(way);
      const shot = traceShot([ball(object.x - dx * .3, object.z - dz * .3), object], dx, dz);
      assert.equal(shot.target, 1);
      if (shot.pocket) potted++;
      // Only a ball right against the jaw goes without one.
      if (!shot.arrow) { assert.ok(!shot.pocket, 'a pot has no arrow'); continue; }
      const [from, to] = shot.arrow, gap = length(to, pocket) - pocketMouthRadius(pocket);
      const room = length(from, pocket) - pocketMouthRadius(pocket);
      assert.ok(gap > 0, 'the arrow ends in the pocket');
      if (room > 4 * r) assert.ok(gap > 2 * r - 1e-9, 'gap of ' + gap);
      else near++;
      // It points the way the ball goes.
      assert.ok((to.x - from.x) * (shot.objectEnd.x - object.x) + (to.z - from.z) * (shot.objectEnd.z - object.z) > 0);
    }
    assert.ok(potted > 100 && near > 20, game + ' ' + potted + ' ' + near);
  }
});

test('an arrow that ends nowhere near a pocket keeps its whole length', () => {
  const shot = traceShot([ball(-.2, .3), ball(.1, .3)], 1, 0);
  assert.equal(shot.pocket, undefined);
  assert.ok(length(shot.arrow[1], shot.objectEnd) < 1e-9);
});
