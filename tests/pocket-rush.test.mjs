import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
};

const {
  clockwise, createRush, dealMultipliers, potPoints, rackBonus, rotateMultipliers, rushBalls, rushLives, rushMultipliers,
  scorePlace, scoreShot, validRush,
} = await loadSource('pocket-rush');
const { pockets, rack } = await loadSource('physics');
const { validGame } = await loadSource('saved-game');
const { buildMatchSummary, createMatchStats, recordShot } = await loadSource('match-stats');
const { matchXp, profileSnapshot, recordMatch, xpLabels } = await loadSource('progression');
const { accoladeProgress } = await loadSource('achievements');
const { weeklyPool } = await loadSource('weekly');

/** A fixed layout: pocket i pays `layout[i]`. */
const withLayout = (layout, extra = {}) => ({ ...createRush(() => 0), multipliers: [...layout], ...extra });
const pot = (ball, pocket) => ({ ball, pocket });
const sorted = values => [...values].sort((a, b) => a - b);

test('every rack deals ×1, ×1, ×2, ×2, ×3 and ×5 to the six pockets, shuffled', () => {
  for (const seed of [0, 0.2, 0.5, 0.99]) assert.deepEqual(sorted(dealMultipliers(() => seed)), [1, 1, 2, 2, 3, 5]);
  const layouts = new Set(Array.from({ length: 40 }, () => dealMultipliers().join()));
  assert.ok(layouts.size > 1, 'the deal is shuffled');
  const rush = createRush(() => 0.4);
  assert.deepEqual({ ...rush, multipliers: sorted(rush.multipliers) }, { score: 0, lives: 3, rack: 1, run: 0, left: 15, multipliers: [1, 1, 2, 2, 3, 5] });
  assert.equal(rushLives, 3);
  assert.equal(rushBalls, 15);
  assert.deepEqual(sorted(rushMultipliers), [1, 1, 2, 2, 3, 5]);
});

test('the clockwise order goes up the left rail, across the foot and down the right rail', () => {
  assert.deepEqual(clockwise, [0, 1, 2, 5, 4, 3]);
  assert.deepEqual(sorted(clockwise), [0, 1, 2, 3, 4, 5]);
  // Seen from above with the head string at the bottom (+z up the screen, +x to the right), each step
  // turns the same way round the middle of the table: clockwise means a negative cross product.
  for (let place = 0; place < 6; place++) {
    const a = pockets[clockwise[place]], b = pockets[clockwise[(place + 1) % 6]];
    assert.ok(a.x * b.z - a.z * b.x <= 0, `pocket ${clockwise[place]} → ${clockwise[(place + 1) % 6]} turns clockwise`);
  }
  assert.ok(pockets[0].x < 0 && pockets[0].z < 0, 'pocket 0 is the head corner on the left');
  assert.ok(pockets[2].x < 0 && pockets[2].z > 0, 'pocket 2 is the foot corner on the left');
  assert.ok(pockets[5].x > 0 && pockets[5].z > 0, 'pocket 5 is the foot corner on the right');
});

test('the multipliers turn one pocket clockwise', () => {
  const layout = [5, 1, 2, 3, 1, 2];
  const turned = rotateMultipliers(layout);
  // The ×5 at the head-left corner moves up to the left middle, the head-right corner's ×3 across to the head-left one.
  assert.deepEqual(turned, [3, 5, 1, 1, 2, 2]);
  let around = layout;
  for (let step = 0; step < 6; step++) around = rotateMultipliers(around);
  assert.deepEqual(around, layout, 'six turns come back round');
  assert.deepEqual(layout, [5, 1, 2, 3, 1, 2], 'the layout passed in is left alone');
});

test('a pot scores 10 × the pocket × the run, and the pockets turn after every pot', () => {
  const rush = withLayout([5, 1, 2, 3, 1, 2]);
  let result = scoreShot(rush, [pot(3, 0)], false);
  assert.deepEqual(result, { points: 50, lifeLost: false, cleared: false, gameOver: false,
    events: [{ kind: 'pot', ball: 3, pocket: 0, multiplier: 5, run: 1, points: 50 }] });
  assert.deepEqual(rush.multipliers, [3, 5, 1, 1, 2, 2]);
  assert.equal(rush.run, 1);
  // Two balls in one shot: the run advances per ball, in pot order, and the pockets turn between them.
  result = scoreShot(rush, [pot(7, 1), pot(9, 1)], false);
  assert.deepEqual(result.events.map(event => [event.multiplier, event.run, event.points]), [[5, 2, 100], [3, 3, 90]]);
  assert.equal(result.points, 190);
  assert.equal(rush.score, 240);
  assert.equal(rush.left, 12);
  assert.equal(potPoints(3, 4), 120);
});

test('a miss or a scratch costs a life and the run; a scratch scores nothing', () => {
  const rush = withLayout([1, 1, 2, 2, 3, 5], { run: 4, score: 300 });
  let result = scoreShot(rush, [], false);
  assert.deepEqual(result, { points: 0, lifeLost: true, cleared: false, gameOver: false, events: [{ kind: 'life', lives: 2 }] });
  assert.equal(rush.run, 0);
  rush.run = 2;
  const layout = [...rush.multipliers];
  result = scoreShot(rush, [pot(4, 5), pot(5, 3)], true);
  assert.equal(result.points, 0);
  assert.equal(result.lifeLost, true);
  assert.deepEqual(rush.multipliers, layout, 'balls down on a scratch do not turn the pockets');
  assert.equal(rush.left, 13, 'they stay down');
  assert.equal(rush.score, 300);
  assert.equal(rush.lives, 1);
  result = scoreShot(rush, [], true);
  assert.equal(result.gameOver, true);
  assert.deepEqual(result.events, [{ kind: 'life', lives: 0 }, { kind: 'over', score: 300 }]);
  assert.equal(scoreShot(rush, [pot(1, 0)], false).points, 0, 'nothing scores once the game is over');
});

test('clearing the table pays 250 × the lives left, deals again and keeps the run', () => {
  const rush = withLayout([2, 1, 1, 2, 3, 5], { left: 1, run: 6, lives: 2, score: 1000 });
  const result = scoreShot(rush, [pot(15, 5)], false, () => 0.3);
  assert.equal(result.cleared, true);
  assert.equal(result.points, 10 * 5 * 7 + 500);
  assert.deepEqual(result.events.at(-1), { kind: 'rack', bonus: 500, rack: 2 });
  assert.equal(rush.score, 1000 + 350 + 500);
  assert.equal(rush.rack, 2);
  assert.equal(rush.left, 15);
  assert.equal(rush.run, 7, 'the run carries on into the next rack');
  assert.deepEqual(sorted(rush.multipliers), [1, 1, 2, 2, 3, 5]);
  assert.equal(rackBonus(3), 750);
  // The last balls down on a scratch still rack again, but pay no bonus; a scratch on the last life ends it.
  const scratched = withLayout([1, 1, 2, 2, 3, 5], { left: 2, lives: 2 });
  const after = scoreShot(scratched, [pot(1, 0), pot(2, 1)], true);
  assert.deepEqual([after.cleared, after.points, scratched.lives, scratched.rack, scratched.left], [true, 0, 1, 2, 15]);
  const last = withLayout([1, 1, 2, 2, 3, 5], { left: 1, lives: 1 });
  const over = scoreShot(last, [pot(9, 0)], true);
  assert.deepEqual([over.cleared, over.gameOver, last.rack], [false, true, 1]);
});

test('a scripted game adds up', () => {
  const rush = withLayout([1, 1, 2, 2, 3, 5]);
  const shots = [[[pot(1, 5)], false], [[pot(2, 3)], false], [[], false], [[pot(3, 0), pot(4, 2)], false], [[pot(5, 4)], true], [[], false]];
  const totals = shots.map(([potted, scratch]) => scoreShot(rush, potted, scratch).points);
  // ×5 run 1; then the ×5 has moved from pocket 5 to pocket 4 and pocket 3 holds the ×3: ×3 run 2; a miss;
  // ×3 at pocket 0 and then ×2 at pocket 2 on runs 1 and 2; a scratch and a miss end it.
  assert.deepEqual(totals, [50, 60, 0, 70, 0, 0]);
  assert.equal(rush.lives, 0);
  assert.equal(rush.score, 180);
});

test('best-score places and strict validation of a saved rush', () => {
  assert.equal(scorePlace([900, 400, 400, 100], 400), 2);
  assert.equal(scorePlace([900], 50), 0);
  assert.equal(scorePlace([0], 0), 0);
  const rush = createRush();
  assert.equal(validRush(rush), true);
  assert.equal(validRush({ ...rush, newBest: true }), true);
  for (const bad of [null, {}, { ...rush, lives: 4 }, { ...rush, lives: -1 }, { ...rush, rack: 0 }, { ...rush, score: 1.5 },
    { ...rush, left: 16 }, { ...rush, multipliers: [5, 5, 5, 5, 5, 5] }, { ...rush, multipliers: [1, 2, 3] }, { ...rush, newBest: 'yes' }]) {
    assert.equal(validRush(bad), false, JSON.stringify(bad));
  }
});

test('saved games carry a Pocket Rush on a solo eight-ball table, and older saves still load', () => {
  const saved = {
    version: 1, balls: rack(), snooker: false, versusComputer: false, onlineMode: false,
    turn: 0, scores: [0, 0], groups: [null, null], breaking: true, shotWasBreak: false,
    colourAfterRed: false, finished: false, shotTargets: [], previouslyPocketed: [], rolling: false,
    placement: 'break', aim: [0, 1], strike: 0, shotPower: 0, tip: [0, 0], aimLocked: false,
  };
  assert.equal(validGame(saved), true, 'a save without a rush');
  const rush = createRush();
  const current = JSON.parse(JSON.stringify({ ...saved, rush }));
  assert.equal(validGame(current), true);
  assert.deepEqual(current.rush, rush);
  assert.equal(validGame({ ...current, versusComputer: true }), false);
  assert.equal(validGame({ ...current, onlineMode: true }), false);
  assert.equal(validGame({ ...current, nineBall: true }), false);
  assert.equal(validGame({ ...current, rush: { ...rush, lives: 9 } }), false);
  assert.equal(validGame({ ...current, rush: { ...rush, left: 14 } }), false, 'the balls left must match the table between shots');
  const balls = rack();
  balls[3].pocketed = true;
  assert.equal(validGame({ ...current, balls, rush: { ...rush, left: 14 } }), true);
  assert.equal(validGame({ ...current, balls, rolling: true }), true, 'mid-shot, balls may already be down');
  // The game is over exactly when the lives are gone, with no winner; a new high score belongs to a finished game.
  assert.equal(validGame({ ...current, rush: { ...rush, lives: 0 } }), false, 'no lives left but still playing');
  assert.equal(validGame({ ...current, finished: true }), false, 'finished with lives left');
  assert.equal(validGame({ ...current, finished: true, rush: { ...rush, lives: 0, newBest: true } }), true);
  assert.equal(validGame({ ...current, finished: true, winner: 0, rush: { ...rush, lives: 0 } }), false, 'Pocket Rush has no winner');
  assert.equal(validGame({ ...current, rush: { ...rush, newBest: true } }), false, 'a high score before the game ends');
});

test('a finished Pocket Rush is summarised with its score and pays XP, bests, Rush Hour and the weekly goal', () => {
  const stats = createMatchStats('pool');
  recordShot(stats, 0, { potted: [1, 2], foul: false, visitContinues: true });
  recordShot(stats, 0, { potted: [3], foul: false, visitContinues: true });
  recordShot(stats, 0, { potted: [], foul: true, visitContinues: false });
  const summary = buildMatchSummary(stats, { matchId: 'rush-1', game: 'pool', mode: 'rush', won: null, vsComputer: false, seat: 0, score: 1600 });
  assert.equal(summary.mode, 'rush');
  assert.equal(summary.score, 1600);
  assert.equal(summary.won, null);
  assert.equal(summary.pots, 3);
  assert.equal(summary.longestRun, 3);
  assert.equal(summary.fouls, 1);
  assert.equal(matchXp(summary).lines.find(line => line.label === xpLabels.rush).amount, 80);
  assert.equal(matchXp({ ...summary, score: 9000 }).lines.find(line => line.label === xpLabels.rush).amount, 150, 'at most 150');
  const now = new Date(2026, 11, 14, 12);
  const record = recordMatch(summary, now);
  assert.equal(record.duplicate, false);
  assert.ok(record.newBests.some(best => best.key === 'bestRush' && best.value === 1600));
  assert.ok(record.unlocked.some(entry => entry.id === 'rush-hour' && entry.tier === 'silver'), 'Rush Hour silver at 1500');
  assert.ok(record.weekly.every(goal => goal.id !== 'rush' || goal.completed), 'the weekly Pocket Rush goal, when drawn, is met');
  const weeklyRush = weeklyPool.find(goal => goal.id === 'rush');
  assert.ok(weeklyRush.metric(summary) >= weeklyRush.target, 'score 800 in Pocket Rush');
  assert.equal(weeklyRush.metric({ ...summary, mode: 'training' }), 0);
  recordMatch({ ...summary, matchId: 'rush-2', score: 400 }, now);
  const snapshot = profileSnapshot(now);
  assert.equal(snapshot.records.bestRush, 1600);
  assert.deepEqual(snapshot.games.pool.rushScores, [1600, 400]);
  assert.equal(accoladeProgress(snapshot).find(entry => entry.id === 'rush-hour').tier, 'silver');
});
