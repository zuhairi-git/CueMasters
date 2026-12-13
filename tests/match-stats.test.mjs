import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const {
  breakMilestone, buildMatchSummary, closeVisit, createMatchStats, currentVisit, lossLine, potPercent,
  recordShot, snookersNeeded, validMatchStats, cloneMatchStats,
} = await loadSource('match-stats');

const miss = { potted: [], foul: false, visitContinues: false };
const pot = (potted, extra = {}) => ({ potted, foul: false, visitContinues: true, ...extra });

test('a visit counts its balls until a miss, and the longest run is kept', () => {
  const stats = createMatchStats('pool');
  recordShot(stats, 0, pot([1], { breakShot: true, needed: 8 }));
  recordShot(stats, 0, pot([2]));
  recordShot(stats, 0, pot([3, 4], { highlight: 'double' }));
  assert.equal(currentVisit(stats, 0).balls, 4);
  assert.equal(currentVisit(stats, 1), undefined);
  recordShot(stats, 0, miss);
  assert.equal(stats.visit, undefined);
  recordShot(stats, 1, pot([9]));
  recordShot(stats, 1, { potted: [], foul: true, visitContinues: false });
  recordShot(stats, 0, pot([5]));
  const [human, computer] = stats.seats;
  assert.deepEqual({ ...human, highlights: { ...human.highlights } }, {
    shots: 5, scoring: 4, pots: 5, fouls: 0, longestRun: 4, highestBreak: 0, highlights: { double: 1 }, specials: [],
  });
  assert.equal(computer.fouls, 1);
  assert.equal(computer.shots, 2);
  assert.equal(potPercent(human), 80);
  assert.equal(potPercent(createMatchStats().seats[0]), 0);
});

test('a foul closes the visit and pots on a foul do not count', () => {
  const stats = createMatchStats('pool');
  recordShot(stats, 0, pot([1]));
  recordShot(stats, 0, { potted: [2], foul: true, visitContinues: false });
  assert.equal(stats.visit, undefined);
  assert.equal(stats.seats[0].pots, 1);
  assert.equal(stats.seats[0].fouls, 1);
  recordShot(stats, 0, pot([3]));
  assert.equal(currentVisit(stats, 0).balls, 1, 'a new visit starts from nothing');
});

test('snooker breaks build in points, pass the milestones once and earn century and maximum', () => {
  const stats = createMatchStats('snooker');
  const milestones = [];
  let points = 0;
  // Fifteen reds with blacks and then the colours: the 147.
  for (let red = 0; red < 15; red++) {
    for (const value of [1, 7]) {
      points += value;
      milestones.push(recordShot(stats, 0, pot([value === 1 ? 1 + red : 21], { points: value, needed: 21 })).milestone);
    }
  }
  for (const [index, value] of [[16, 2], [17, 3], [18, 4], [19, 5], [20, 6]]) {
    points += value;
    milestones.push(recordShot(stats, 0, pot([index], { points: value })).milestone);
  }
  points += 7;
  const last = recordShot(stats, 0, pot([21], { points: 7, rackWinner: 0 }));
  assert.equal(points, 147);
  assert.deepEqual(milestones.filter(Boolean), [50, 100]);
  assert.equal(stats.seats[0].highestBreak, 147);
  assert.deepEqual(stats.seats[0].specials, ['century', 'maximum', 'clearance']);
  assert.equal(last.clearance, true);
  assert.equal(stats.visit, undefined, 'the frame end closes the visit');
  assert.equal(breakMilestone(40, 60), 50);
  assert.equal(breakMilestone(90, 120), 100);
  assert.equal(breakMilestone(45, 120), 100);
  assert.equal(breakMilestone(60, 70), undefined);
});

test('a golden break is the nine potted legally on the break in nine-ball only', () => {
  const nine = createMatchStats('nineball');
  recordShot(nine, 0, pot([3, 9], { breakShot: true, rackWinner: 0, needed: 9 }));
  assert.deepEqual(nine.seats[0].specials, ['golden-break']);
  const foul = createMatchStats('nineball');
  recordShot(foul, 0, { potted: [9], foul: true, breakShot: true, visitContinues: false });
  assert.deepEqual(foul.seats[0].specials, []);
  const pool = createMatchStats('pool');
  recordShot(pool, 0, pot([9], { breakShot: true }));
  assert.deepEqual(pool.seats[0].specials, []);
});

test('a clearance needs the winner to take every ball still needed in the last visit, three at least', () => {
  const run = createMatchStats('pool');
  recordShot(run, 0, pot([1], { needed: 4 }));
  recordShot(run, 0, pot([2]));
  recordShot(run, 0, pot([3]));
  assert.equal(recordShot(run, 0, pot([8], { rackWinner: 0 })).clearance, true);

  const short = createMatchStats('pool');
  recordShot(short, 0, pot([7], { needed: 2 }));
  assert.equal(recordShot(short, 0, pot([8], { rackWinner: 0 })).clearance, false, 'two balls is not a clearance');

  const partial = createMatchStats('nineball');
  recordShot(partial, 0, pot([1], { needed: 6 }));
  recordShot(partial, 0, pot([2]));
  assert.equal(recordShot(partial, 0, pot([9], { rackWinner: 0 })).clearance, false, 'an early nine skips balls');

  const lost = createMatchStats('pool');
  recordShot(lost, 0, pot([1], { needed: 3 }));
  recordShot(lost, 0, pot([2]));
  assert.equal(recordShot(lost, 0, { potted: [], foul: true, visitContinues: false, rackWinner: 1 }).clearance, false);

  const unknown = createMatchStats('pool');
  for (const ball of [1, 2, 3]) recordShot(unknown, 0, pot([ball]));
  assert.equal(recordShot(unknown, 0, pot([8], { rackWinner: 0 })).clearance, false, 'an unknown start is never a clearance');
  assert.ok(validMatchStats(JSON.parse(JSON.stringify(unknown))));
});

test('snookers needed follows the standard count of four-point fouls', () => {
  assert.equal(snookersNeeded(10, 27), 0);
  assert.equal(snookersNeeded(27, 27), 0);
  assert.equal(snookersNeeded(28, 27), 1);
  assert.equal(snookersNeeded(31, 27), 1);
  assert.equal(snookersNeeded(32, 27), 2);
  assert.equal(snookersNeeded(40, 7), 9);
});

test('the summary reports the local seat in the progression shape', () => {
  const stats = createMatchStats('nineball');
  recordShot(stats, 1, pot([1], { highlight: 'bank' }));
  recordShot(stats, 1, miss);
  recordShot(stats, 0, pot([2, 3], { highlight: 'double', needed: 8 }));
  recordShot(stats, 0, { potted: [], foul: true, visitContinues: false });
  const summary = buildMatchSummary(stats, { matchId: 'm-1', game: 'nineball', mode: 'training', won: false, vsComputer: true, difficulty: 2, seat: 0 });
  assert.deepEqual(summary, {
    matchId: 'm-1', game: 'nineball', mode: 'training', won: false, vsComputer: true, difficulty: 2,
    shots: 2, pots: 2, fouls: 1, longestRun: 2, highestBreak: 0, highlights: { double: 1 }, specials: [],
  });
  const challenge = buildMatchSummary(stats, { matchId: 'c', game: 'pool', mode: 'challenge', won: true, vsComputer: false, seat: 1, stars: 3 });
  assert.equal(challenge.stars, 3);
  assert.equal('difficulty' in challenge, false);
  assert.deepEqual(challenge.highlights, { bank: 1 });
  challenge.specials.push('x');
  assert.deepEqual(stats.seats[1].specials, [], 'the summary is a copy');
});

test('the loss line picks the most flattering true fact', () => {
  const seat = (overrides = {}) => ({ ...createMatchStats().seats[0], ...overrides });
  assert.deepEqual(lossLine(seat(), { ballsLeft: 2 }), { message: 'Two balls from the win' });
  assert.deepEqual(lossLine(seat(), { ballsLeft: 1 }), { message: 'One ball from the win' });
  assert.deepEqual(lossLine(seat({ longestRun: 5 }), { ballsLeft: 3 }), { message: 'Longest run: {count}', values: { count: 5 } });
  assert.deepEqual(lossLine(seat({ shots: 10, scoring: 6 }), { ballsLeft: 5 }), { message: 'You potted {percent}% of your shots', values: { percent: 60 } });
  assert.deepEqual(lossLine(seat({ shots: 10, scoring: 1 }), { ballsLeft: 3 }), { message: 'Three balls from the win' });
  assert.deepEqual(lossLine(seat({ highestBreak: 24, longestRun: 9 }), { snooker: true }), { message: 'Best break: {points}', values: { points: 24 } });
  assert.deepEqual(lossLine(seat({ shots: 2, scoring: 0 })), { message: 'Every frame makes you sharper. Go again?' });
});

test('saved stats are validated strictly and old saves without them stay loadable elsewhere', () => {
  const stats = createMatchStats('snooker');
  recordShot(stats, 0, pot([1], { points: 1, highlight: 'long', needed: 21 }));
  const copy = cloneMatchStats(stats);
  assert.ok(validMatchStats(copy));
  assert.notEqual(copy.seats, stats.seats);
  closeVisit(copy);
  assert.equal(copy.visit, undefined);
  assert.ok(validMatchStats(copy));
  for (const bad of [
    null, {}, { ...stats, game: 'darts' }, { ...stats, seats: [stats.seats[0]] },
    { ...stats, seats: [{ ...stats.seats[0], pots: -1 }, stats.seats[1]] },
    { ...stats, seats: [{ ...stats.seats[0], highlights: { trick: 1 } }, stats.seats[1]] },
    { ...stats, seats: [{ ...stats.seats[0], specials: [7] }, stats.seats[1]] },
    { ...stats, visit: { seat: 2, balls: 0, points: 0, needed: 0 } },
    { ...stats, visit: { seat: 0, balls: 1.5, points: 0, needed: 0 } },
  ]) assert.equal(validMatchStats(bad), false, JSON.stringify(bad));
});

test('every loss line has a Finnish translation (they reach t() through a variable)', async () => {
  const { readFile } = await import('node:fs/promises');
  const finnish = JSON.parse(await readFile(new URL('../src/locales/fi.json', import.meta.url), 'utf8'));
  const seat = (overrides = {}) => ({ ...createMatchStats().seats[0], ...overrides });
  const lines = [
    lossLine(seat(), { ballsLeft: 1 }), lossLine(seat(), { ballsLeft: 2 }), lossLine(seat({ shots: 2 }), { ballsLeft: 3 }),
    lossLine(seat({ longestRun: 4 })), lossLine(seat({ highestBreak: 20 }), { snooker: true }),
    lossLine(seat({ shots: 4, scoring: 2 })), lossLine(seat()),
  ];
  assert.equal(new Set(lines.map(line => line.message)).size, 7, 'every branch is covered');
  for (const { message, values = {} } of lines) {
    assert.ok(finnish[message], message);
    for (const name of Object.keys(values)) assert.ok(finnish[message].includes('{' + name + '}'), message + ' keeps {' + name + '}');
  }
});

test('a seat never keeps more specials than a save may hold', () => {
  const stats = createMatchStats('nineball');
  for (let rack = 0; rack < 80; rack++) recordShot(stats, 0, pot([9], { breakShot: true, rackWinner: 0, needed: 9 }));
  assert.equal(stats.seats[0].specials.length, 64);
  assert.ok(validMatchStats(JSON.parse(JSON.stringify(stats))));
});
