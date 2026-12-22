// Pure match-effect helpers: the turn ring that drains round the active portrait.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { turnRing, shouldAnimate, trayOwner, flightKeyframes, rollKeyframes, coinCount } = await loadSource('match-fx');

test('without a clock the turn ring is full and steady', () => {
  assert.deepEqual(turnRing(), { fraction: 1, urgency: 'none', key: 'none' });
  assert.equal(turnRing({ left: 5, total: 0 }).urgency, 'none');
  assert.equal(turnRing({ left: Number.NaN, total: 30 }).urgency, 'none');
});

test('the turn ring goes calm, then hurry, then urgent as the clock drains', () => {
  assert.equal(turnRing({ left: 18000, total: 30000 }).urgency, 'calm');
  assert.equal(turnRing({ left: 9000, total: 30000 }).urgency, 'hurry');
  assert.equal(turnRing({ left: 3000, total: 30000 }).urgency, 'urgent');
  assert.equal(turnRing({ left: -5, total: 30 }).fraction, 0);
  assert.equal(turnRing({ left: 50, total: 30 }).fraction, 1);
});

test('the turn ring key only changes every half a percent', () => {
  assert.equal(turnRing({ left: 15000, total: 30000 * 1.6 }).key, turnRing({ left: 15010, total: 30000 * 1.6 }).key);
  assert.notEqual(turnRing({ left: 15000, total: 30000 }).key, turnRing({ left: 14700, total: 30000 }).key);
});

test('coin count grows with the purse, is capped at 16 and drops to 6 on low effects', () => {
  assert.equal(coinCount(0), 0);
  assert.equal(coinCount(25), 7);
  assert.equal(coinCount(5000), 16);
  assert.equal(coinCount(5000, 'low'), 6);
});

test('decorative flights stay off for reduced motion, low effects, a hidden page and the TV table', () => {
  const base = { reduced: false, fx: 'high', hidden: false, tv: false };
  assert.equal(shouldAnimate(base), true);
  assert.equal(shouldAnimate({ ...base, reduced: true }), false);
  assert.equal(shouldAnimate({ ...base, fx: 'low' }), false);
  assert.equal(shouldAnimate({ ...base, hidden: true }), false);
  assert.equal(shouldAnimate({ ...base, tv: true }), false);
});

test('a potted ball goes to the tray of the seat that owns its group, else the shooter', () => {
  const groupOf = i => i === 8 ? null : i < 8 ? 'solids' : 'stripes';
  assert.equal(trayOwner(11, { nineBall: false, groups: ['solids', 'stripes'], groupOf, turn: 0 }), 1);
  assert.equal(trayOwner(3, { nineBall: false, groups: ['solids', 'stripes'], groupOf, turn: 1 }), 0);
  assert.equal(trayOwner(3, { nineBall: false, groups: [null, null], groupOf, turn: 1 }), 1);
  assert.equal(trayOwner(8, { nineBall: false, groups: ['solids', 'stripes'], groupOf, turn: 0 }), 0);
  assert.equal(trayOwner(4, { nineBall: true, groups: ['solids', 'stripes'], groupOf, turn: 1 }), 1);
});

test('flight keyframes arc upward unless calm and never print NaN', () => {
  const frames = flightKeyframes({ x: 10, y: 300 }, { x: 210, y: 20 }, .6, false);
  assert.equal(frames.length, 3);
  const y = frame => Number(/translate\([^,]+, ([-\d.]+)px\)/.exec(frame.transform)[1]);
  assert.ok(y(frames[1]) < 160, 'the middle frame lifts above the straight line');
  const calm = flightKeyframes({ x: 10, y: 300 }, { x: 210, y: 20 }, .6, true);
  assert.equal(y(calm[1]), 160);
  const broken = flightKeyframes({ x: Number.NaN, y: 0 }, { x: 0, y: Number.POSITIVE_INFINITY }, Number.NaN, false);
  assert.ok(broken.every(frame => !/NaN|Infinity|undefined/.test(frame.transform)));
});

test('a potted ball enters over the top of the plate and rolls to the portrait without a bounce', () => {
  const read = frames => frames.map(frame => /translate\(([-\d.]+)px, ([-\d.]+)px\).*rotate\(([-\d]+)deg\)/.exec(frame.transform).slice(1).map(Number));
  for (const [portrait, direction] of [[22, -1], [138, 1]]) {
    const path = read(rollKeyframes(160, { x: portrait, y: 22 }, 20));
    assert.ok(path[0][1] < 0, 'starts above the plate');
    assert.deepEqual(path.at(-1).slice(0, 2), [portrait, 22]);
    for (let i = 1; i < path.length; i++) {
      assert.ok((path[i][0] - path[i - 1][0]) * direction > 0, 'keeps rolling one way');
      assert.ok(path[i][1] >= path[i - 1][1], 'never jumps up');
      assert.ok((path[i][2] - path[i - 1][2]) * direction > 0, 'turns the way it rolls');
    }
  }
  assert.ok(rollKeyframes(Number.NaN, { x: Number.NaN, y: 0 }, 0).every(frame => !/NaN|Infinity/.test(frame.transform)));
});

test('coins do not fly under reduced motion, Low effects or in Neon Arcade', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/coin-burst.ts', import.meta.url), 'utf8');
  assert.match(source, /prefers-reduced-motion: reduce\)'\)\.matches\) return 0;/);
  assert.match(source, /dataset\.fx === 'low'\) return 0;/);
  assert.match(source, /dataset\.experience === 'neon'\) return 0;/);
});
