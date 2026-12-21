// The 2D aim guide's cue-ball path: after contact the cue ball leaves along the tangent line.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { traceShot } = await loadSource('aim-guide');
const { radius, width } = await loadSource('physics');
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
  assert.ok(Math.abs(dot) < 1e-6, 'dot ' + dot);
  assert.ok(length(shot.impact, shot.cueEnd) < .33);
});

test('a thicker cut gives a shorter cue-ball path', () => {
  const thin = cut(radius * 1.5), thick = cut(radius * .5);
  assert.ok(thin.cueEnd && thick.cueEnd);
  assert.ok(length(thick.impact, thick.cueEnd) < length(thin.impact, thin.cueEnd));
});
