import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) };

const { quickDifficulty, dayDate, validDaily, dailyInProgress, startedDaily } = await loadSource('today');
const { dailyFor } = await loadSource('daily');
const { difficulties } = await loadSource('difficulty');

const games = (pool = {}) => ({
  pool: { wins: 0, losses: 0, ...pool },
  nineball: { wins: 0, losses: 0 },
  snooker: { wins: 0, losses: 0 },
});
const profile = (level, pool) => ({ level: { level }, games: games(pool) });

test('Quick Play starts a newcomer against Easy and every answer is a real difficulty', () => {
  assert.equal(quickDifficulty(profile(1), 'pool'), 'Easy');
  assert.equal(quickDifficulty({}, 'pool'), 'Easy');
  for (const level of [1, 5, 6, 14, 15, 29, 30, 99]) {
    for (const record of [{}, { wins: 9, losses: 0 }, { wins: 0, losses: 9 }]) {
      assert.ok(difficulties.includes(quickDifficulty(profile(level, record), 'pool')));
    }
  }
});

test('Quick Play rises with the Cue Level', () => {
  assert.equal(quickDifficulty(profile(5), 'pool'), 'Easy');
  assert.equal(quickDifficulty(profile(6), 'pool'), 'Medium');
  assert.equal(quickDifficulty(profile(15), 'pool'), 'Hard');
  assert.equal(quickDifficulty(profile(30), 'pool'), 'Expert');
});

test('a strong win rate in that game steps up, a poor one steps down, within the list', () => {
  assert.equal(quickDifficulty(profile(1, { wins: 7, losses: 3 }), 'pool'), 'Medium');
  assert.equal(quickDifficulty(profile(1, { wins: 1, losses: 4 }), 'pool'), 'Beginner');
  assert.equal(quickDifficulty(profile(6, { wins: 1, losses: 4 }), 'pool'), 'Easy');
  // Too few decided matches to judge, and another game's record does not count.
  assert.equal(quickDifficulty(profile(1, { wins: 2, losses: 0 }), 'pool'), 'Easy');
  assert.equal(quickDifficulty(profile(1, { wins: 9, losses: 0 }), 'snooker'), 'Easy');
  // Clamped at both ends.
  assert.equal(quickDifficulty(profile(40, { wins: 9, losses: 1 }), 'pool'), 'Expert');
  assert.equal(quickDifficulty(profile(1, { wins: 0, losses: 9 }), 'pool'), 'Beginner');
});

test('a saved Daily Table needs a real date whose table is that game', () => {
  assert.equal(dayDate('2026-02-30'), undefined);
  assert.equal(dayDate('2026-13-01'), undefined);
  assert.equal(dayDate('26-01-01'), undefined);
  assert.equal(dayDate(20260101), undefined);
  const date = dayDate('2026-12-13');
  assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate()], [2026, 11, 13]);
  const daily = dailyFor(date);
  assert.equal(daily.date, '2026-12-13');
  assert.equal(validDaily('2026-12-13', daily.game), true);
  assert.equal(validDaily('2026-12-13', daily.game === 'pool' ? 'snooker' : 'pool'), false);
  assert.equal(validDaily('2026-12-13', 'nineball'), false);
  assert.equal(validDaily('not a day', daily.game), false);
});

test('the Daily Table card goes back to today\'s unfinished attempt, never a fresh official one', () => {
  const day = '2026-12-13';
  const session = (mode, finished) => ({ mode, state: { finished } });
  const daily = { kind: 'daily', game: 'pool', date: day };
  assert.equal(dailyInProgress(session(daily, false), day), true);
  // A finished attempt has been recorded; another go is practice and starts a new rack.
  assert.equal(dailyInProgress(session(daily, true), day), false);
  // Yesterday's table, another mode, or no save at all start today's table.
  assert.equal(dailyInProgress(session({ ...daily, date: '2026-12-12' }, false), day), false);
  assert.equal(dailyInProgress(session({ kind: 'challenge', game: 'pool', challenge: 'x' }, false), day), false);
  assert.equal(dailyInProgress({ mode: daily }, day), false);
  assert.equal(dailyInProgress(undefined, day), false);
});

test('a saved Daily Table attempt that has started is the one another match must not quietly replace', () => {
  const daily = { kind: 'daily', game: 'pool', date: '2026-12-13' };
  const shots = count => ({ seats: [{ shots: count }, { shots: 0 }] });
  const state = extra => ({ finished: false, rolling: false, strike: 0, careerAttempts: 0, challengeTime: 0, stats: shots(0), ...extra });
  // Racked but untouched: nothing to count.
  assert.equal(startedDaily({ mode: daily, state: state() }), undefined);
  for (const extra of [{ stats: shots(1) }, { careerAttempts: 1 }, { challengeTime: 0.5 }, { rolling: true }, { strike: 0.1 }]) {
    assert.equal(startedDaily({ mode: daily, state: state(extra) }), '2026-12-13', JSON.stringify(extra));
  }
  // A finished attempt was recorded when it ended; other modes and missing saves are not dailies.
  assert.equal(startedDaily({ mode: daily, state: state({ finished: true, stats: shots(3) }) }), undefined);
  assert.equal(startedDaily({ mode: { kind: 'rush', game: 'pool' }, state: state({ stats: shots(3) }) }), undefined);
  assert.equal(startedDaily({ mode: daily }), undefined);
  assert.equal(startedDaily(undefined), undefined);
});
