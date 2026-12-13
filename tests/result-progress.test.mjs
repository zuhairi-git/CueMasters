import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {} };
const { dayAt, levelSegments, levelFillAt, visibleBadges } = await loadSource('result-progress');
const { levelInfo, localDay, xpToNext } = await loadSource('progression');
const { dailyFor } = await loadSource('daily');
const { validGame } = await loadSource('saved-game');
const { rack } = await loadSource('physics');

test('a stored day reads back as noon of that same local day', () => {
  for (const day of ['2026-01-01', '2026-03-29', '2026-10-25', '2026-12-31', '2028-02-29']) {
    const date = dayAt(day);
    assert.equal(localDay(date), day);
    assert.equal(date.getHours(), 12);
    // The Daily Table of the stored day, not of whatever day it is now.
    assert.equal(dailyFor(date).date, day);
  }
  for (const bad of ['2026-02-30', '2026-13-01', '26-01-01', '', undefined, null, 20260101]) assert.equal(dayAt(bad), undefined);
});

test('the level bar fills within a level when no level is gained', () => {
  assert.deepEqual(levelSegments(10, 60), [{ level: 1, from: .1, to: .6 }]);
  assert.deepEqual(levelSegments(0, 0), [{ level: 1, from: 0, to: 0 }]);
  // XP never falls: a smaller total than before fills nothing.
  assert.deepEqual(levelSegments(60, 10), [{ level: 1, from: .6, to: .6 }]);
});

test('a level-up fills to the end, wraps and fills the next level from empty', () => {
  // 100 XP finishes level 1; 140 more finishes level 2.
  const segments = levelSegments(80, 100 + 140 + 45);
  assert.deepEqual(segments.map(segment => segment.level), [1, 2, 3]);
  assert.deepEqual(segments[0], { level: 1, from: .8, to: 1 });
  assert.deepEqual(segments[1], { level: 2, from: 0, to: 1 });
  assert.equal(segments[2].from, 0);
  assert.equal(segments[2].to, 45 / xpToNext(3));
  // Landing exactly on a level boundary starts the new level empty.
  assert.deepEqual(levelSegments(50, 100), [{ level: 1, from: .5, to: 1 }, { level: 2, from: 0, to: 0 }]);
  const end = levelInfo(100 + 140 + 45);
  assert.equal(segments.at(-1).level, end.level);
});

test('the fill moves at one speed across level-ups and ends on the final level', () => {
  const segments = levelSegments(80, 100 + 70);
  // 0.2 of level 1, then 0.5 of level 2: 0.7 of bar in all.
  assert.deepEqual(levelFillAt(segments, 0), { level: 1, fraction: .8 });
  const early = levelFillAt(segments, .1 / .7);
  assert.equal(early.level, 1);
  assert.ok(Math.abs(early.fraction - .9) < 1e-9);
  const late = levelFillAt(segments, .45 / .7);
  assert.equal(late.level, 2);
  assert.ok(Math.abs(late.fraction - .25) < 1e-9);
  assert.deepEqual(levelFillAt(segments, 1), { level: 2, fraction: .5 });
  assert.deepEqual(levelFillAt(segments, 7), { level: 2, fraction: .5 });
  assert.deepEqual(levelFillAt(segments, -1), { level: 1, fraction: .8 });
  // A fill that never moves still reports where it stands.
  assert.deepEqual(levelFillAt(levelSegments(30, 30), .5), { level: 1, fraction: .3 });
});

test('the card shows three badges and counts the rest', () => {
  assert.deepEqual(visibleBadges([]), { shown: [], more: 0 });
  assert.deepEqual(visibleBadges(['a', 'b', 'c']), { shown: ['a', 'b', 'c'], more: 0 });
  assert.deepEqual(visibleBadges(['a', 'b', 'c', 'd', 'e']), { shown: ['a', 'b', 'c'], more: 2 });
  assert.deepEqual(visibleBadges(['a', 'b'], 1), { shown: ['a'], more: 1 });
});

test('a finished challenge or Daily Table saves its new stars and official flag, and nothing else passes', () => {
  const saved = {
    version: 1, balls: rack(), snooker: false, versusComputer: false, onlineMode: false,
    turn: 0, scores: [0, 0], groups: ['Solids', 'Stripes'], winner: 0, breaking: false, shotWasBreak: false,
    colourAfterRed: false, finished: true, shotTargets: [], previouslyPocketed: [], rolling: false,
    aim: [0, 1], strike: 0, shotPower: 0, tip: [0, 0], aimLocked: false,
    careerAttempts: 1, challengeTime: 0, newStars: 2, dailyOfficial: true,
  };
  assert.equal(validGame(JSON.parse(JSON.stringify(saved))), true);
  for (const newStars of [-1, 4, 1.5, '2']) assert.equal(validGame({ ...saved, newStars }), false);
  assert.equal(validGame({ ...saved, dailyOfficial: 'yes' }), false);
});
