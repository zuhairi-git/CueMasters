import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const storage = new Map();
function freshStorage() {
  storage.clear();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
  };
}
freshStorage();

const { bestRecords, levelInfo, levelTitle, levelTitles, matchXp, profileSnapshot, recordMatch, xpLabels, xpToNext, localDay } = await loadSource('progression');
const { accoladeProgress, accolades, newTiers } = await loadSource('achievements');
const { dailyFor, dailyNumber, dailyState, recordDaily, shareTemplate, shareText } = await loadSource('daily');
const { applyMatch, weekKey, weeklyGoals, weeklyPool, weeklyProgress, weeklyXpLabels } = await loadSource('weekly');
const { challenges } = await loadSource('challenges');
const { width, length, tableSpecs } = await loadSource('physics');
const finnish = JSON.parse(await readFile(new URL('../src/locales/fi.json', import.meta.url), 'utf8'));

// Local noon, so no time zone can move the date.
const day = (year, month, date) => new Date(year, month - 1, date, 12);
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
let ids = 0;
const match = (extra = {}) => ({
  matchId: 'm' + ++ids, game: 'pool', mode: 'career', won: false, vsComputer: true, difficulty: 2,
  shots: 10, pots: 0, fouls: 0, longestRun: 0, highestBreak: 0, highlights: {}, specials: [], ...extra,
});
const line = (result, label) => result.lines.find(entry => entry.label === label)?.amount;

test('the XP curve grows by 40 a level and titles follow the level', () => {
  assert.equal(xpToNext(1), 100);
  assert.equal(xpToNext(2), 140);
  assert.equal(xpToNext(10), 460);
  assert.deepEqual(levelInfo(0), { level: 1, into: 0, needed: 100, title: 'Newcomer' });
  assert.deepEqual(levelInfo(99), { level: 1, into: 99, needed: 100, title: 'Newcomer' });
  assert.deepEqual(levelInfo(240), { level: 3, into: 0, needed: 180, title: 'Regular' });
  assert.deepEqual(levelInfo(-5).level, 1);
  const expected = { 1: 'Newcomer', 2: 'Newcomer', 3: 'Regular', 5: 'Regular', 6: 'Hustler', 10: 'Shark', 15: 'Ace',
    20: 'Maestro', 29: 'Maestro', 30: 'Legend', 40: 'Grand Master', 90: 'Grand Master' };
  for (const [level, title] of Object.entries(expected)) assert.equal(levelTitle(Number(level)), title, 'level ' + level);
});

test('match XP pays every line with its cap, and a first match of the day half again', () => {
  const plain = matchXp(match({ pots: 4 }));
  assert.deepEqual(plain.lines, [{ label: 'Match played', amount: 30 }, { label: 'Pots', amount: 12 }]);
  assert.equal(plain.total, 42);
  assert.equal(line(matchXp(match({ pots: 40 })), 'Pots'), 45);
  assert.equal(line(matchXp(match({ won: true, difficulty: 0 })), 'Win'), 40);
  assert.equal(line(matchXp(match({ won: true, difficulty: 4 })), 'Win'), 70);
  assert.equal(line(matchXp(match({ won: true, vsComputer: false, difficulty: undefined, mode: 'online' })), 'Win'), 50);
  assert.equal(line(matchXp(match({ won: null })), 'Win'), undefined);
  assert.equal(line(matchXp(match({ highlights: { bank: 1, long: 1 } })), 'Shot highlights'), 20);
  assert.equal(line(matchXp(match({ highlights: { bank: 3, combo: 4 } })), 'Shot highlights'), 30);
  assert.equal(line(matchXp(match({ mode: 'challenge', stars: 2 })), 'New stars'), 40);
  assert.equal(line(matchXp(match({ mode: 'challenge', stars: 3 }), { newStars: 1 }), 'New stars'), 20);
  assert.equal(line(matchXp(match({ mode: 'rush', score: 1000 })), 'Pocket Rush'), 50);
  assert.equal(line(matchXp(match({ mode: 'rush', score: 9000 })), 'Pocket Rush'), 150);
  const first = matchXp(match({ pots: 4 }), { firstToday: true });
  assert.equal(line(first, 'First match of the day'), 21);
  assert.equal(first.total, 63);
});

test('recording a match is idempotent, and a loss still pays', () => {
  freshStorage();
  const now = day(2026, 12, 14);
  const loss = match({ pots: 5 });
  const result = recordMatch(loss, now);
  assert.equal(result.duplicate, false);
  assert.equal(result.xp.total, 30 + 15 + 23, 'half of 45, rounded');
  assert.equal(result.streak.current, 1);
  assert.equal(result.streak.extended, true);
  const snapshot = profileSnapshot(now);
  assert.equal(snapshot.games.pool.losses, 1);
  assert.equal(snapshot.totals.matches, 1);
  assert.equal(snapshot.xp, result.xp.total);

  const again = recordMatch(loss, now);
  assert.equal(again.duplicate, true);
  assert.equal(again.xp.total, 0);
  assert.equal(again.coins, 0);
  assert.deepEqual(profileSnapshot(now), snapshot);

  const second = recordMatch(match({ game: 'snooker', won: true, difficulty: 2, pots: 2 }), now);
  assert.equal(line(second.xp, 'First match of the day'), undefined, 'only the first match of the day gets the bonus');
  const totals = profileSnapshot(now).totals;
  assert.deepEqual([totals.matches, totals.wins, totals.losses, totals.pots], [2, 1, 1, 7]);

  // Only the last 100 ids are kept, so a very old match can no longer be told apart.
  for (let i = 0; i < 100; i++) recordMatch(match(), now);
  assert.equal(recordMatch(loss, now).duplicate, false);
});

test('a broken store falls back to defaults field by field', () => {
  freshStorage();
  localStorage.setItem('cue-master-profile-v1', '{not json');
  assert.equal(profileSnapshot().xp, 0);
  localStorage.setItem('cue-master-profile-v1', JSON.stringify({
    xp: 250, games: { pool: { wins: -3, pots: 12, highlights: { bank: 'x', kick: 2 }, rushScores: [5, 'a', 900, 0] } },
    streak: { current: 4, longest: 2, chalk: 9, last: 'yesterday' }, matchIds: 'nope',
  }));
  const snapshot = profileSnapshot();
  assert.equal(snapshot.level.level, 3);
  assert.equal(snapshot.games.pool.wins, 0);
  assert.equal(snapshot.games.pool.pots, 12);
  assert.deepEqual([snapshot.games.pool.highlights.bank, snapshot.games.pool.highlights.kick], [0, 2]);
  assert.deepEqual(snapshot.games.pool.rushScores, [900, 5]);
  assert.equal(snapshot.games.snooker.matches, 0);
  assert.deepEqual([snapshot.streak.longest, snapshot.streak.chalk, snapshot.streak.current], [4, 2, 0]);
});

test('levels pay 100 coins each and personal bests are detected', () => {
  freshStorage();
  const now = day(2026, 12, 14);
  const big = recordMatch(match({ won: true, difficulty: 4, pots: 20, longestRun: 4, highlights: { bank: 3 } }), now);
  // (30 + 45 + 70 + 30) × 1.5 = 262.5, rounded per line: 175 + 88 = 263 → level 3.
  assert.equal(big.xp.total, 263);
  assert.deepEqual(big.level, { before: 1, after: 3, title: 'Regular' });
  assert.equal(big.coins, 200);
  assert.deepEqual(big.newBests, [{ key: 'bestRun', label: 'Longest run', value: 4, previous: 0 }]);
  assert.deepEqual(recordMatch(match({ longestRun: 3 }), now).newBests, []);
  assert.deepEqual(recordMatch(match({ longestRun: 6 }), now).newBests.map(best => [best.value, best.previous]), [[6, 4]]);
  const snooker = recordMatch(match({ game: 'snooker', highestBreak: 34 }), now);
  assert.deepEqual(snooker.newBests.map(best => best.key), ['bestBreak']);
  const rush = recordMatch(match({ mode: 'rush', score: 640, vsComputer: false, won: null }), now);
  assert.deepEqual(rush.newBests.map(best => best.key), ['bestRush']);
  for (const score of [100, 900, 50, 700, 300]) recordMatch(match({ mode: 'rush', score, vsComputer: false, won: null }), now);
  assert.deepEqual(profileSnapshot(now).records.rushScores, [900, 700, 640, 300, 100]);
});

test('the play streak spends chalk on missed days, earns it every seventh day, and keeps the longest', () => {
  freshStorage();
  let date = day(2026, 3, 2);
  const play = () => recordMatch(match(), date);
  let result = play();
  assert.equal(result.streak.current, 1);
  date = addDays(date, 1);
  assert.equal(play().streak.current, 2);
  assert.equal(play().streak.extended, false, 'a second match the same day does not extend it');
  date = addDays(date, 2);
  result = play();
  assert.deepEqual([result.streak.current, result.streak.chalkUsed, result.streak.longest], [1, 0, 2], 'a missed day without chalk restarts');

  for (let i = 2; i <= 7; i++) { date = addDays(date, 1); result = play(); }
  assert.deepEqual([result.streak.current, result.streak.chalkEarned, result.streak.chalk], [7, 1, 1]);
  date = addDays(date, 2);
  result = play();
  assert.deepEqual([result.streak.current, result.streak.chalkUsed, result.streak.chalk], [8, 1, 0], 'chalk covers the missed day');
  for (let i = 9; i <= 21; i++) { date = addDays(date, 1); result = play(); }
  assert.deepEqual([result.streak.current, result.streak.chalkEarned, result.streak.chalk], [21, 1, 2]);
  for (let i = 22; i <= 28; i++) { date = addDays(date, 1); result = play(); }
  assert.equal(result.streak.chalk, 2, 'no more than two are banked');
  assert.equal(result.streak.chalkEarned, 0, 'the 28th day finds the bank full');
  assert.equal(profileSnapshot(addDays(date, 3)).streak.current, 28, 'two missed days are still covered');
  assert.equal(profileSnapshot(addDays(date, 4)).streak.current, 0, 'three are not');
  date = addDays(date, 3);
  result = play();
  assert.deepEqual([result.streak.current, result.streak.chalkUsed, result.streak.chalk], [29, 2, 0]);
  date = addDays(date, 3);
  result = play();
  assert.deepEqual([result.streak.current, result.streak.longest], [1, 29]);
  assert.equal(profileSnapshot(date).streak.longest, 29);
});

test('accolades sort closest to done, detect new tiers and keep hidden ones hidden', () => {
  freshStorage();
  const now = day(2026, 12, 14);
  const empty = accoladeProgress(profileSnapshot(now));
  assert.equal(empty.length, accolades.length);
  const golden = empty.find(entry => entry.id === 'golden-touch');
  assert.deepEqual([golden.hidden, golden.title, golden.description], [true, '', 'Something lucky happens on the break']);
  assert.equal(empty.at(-1).id, 'golden-touch', 'a secret sorts after visible goals');

  const result = recordMatch(match({ game: 'nineball', won: true, pots: 9, longestRun: 5, highlights: { bank: 1 }, specials: ['golden-break'] }), now);
  const unlocked = result.unlocked.map(entry => entry.id + ':' + entry.tier);
  assert.ok(unlocked.includes('on-a-roll:bronze') && unlocked.includes('on-a-roll:silver'), 'a jump lists every tier passed');
  assert.ok(unlocked.includes('bank-artist:bronze'));
  assert.ok(unlocked.includes('golden-touch:bronze'));
  assert.equal(result.unlocked.find(entry => entry.id === 'golden-touch').title, 'Golden Touch');

  const progress = accoladeProgress(profileSnapshot(now));
  const revealed = progress.find(entry => entry.id === 'golden-touch');
  assert.deepEqual([revealed.hidden, revealed.title, revealed.tier, revealed.next], [false, 'Golden Touch', 'bronze', 3]);
  const open = progress.filter(entry => entry.next !== null && !entry.hidden);
  for (let i = 1; i < open.length; i++) assert.ok(open[i - 1].fraction >= open[i].fraction, 'sorted by fraction');
  const roll = progress.find(entry => entry.id === 'on-a-roll');
  assert.deepEqual([roll.value, roll.tier, roll.next], [5, 'silver', 8]);
  assert.equal(roll.fraction, 0, 'silver just reached: none of the way to gold');
  assert.deepEqual(newTiers(progress, progress), []);
});

test('the Daily Table is the same all day, varies across days and climbs through the week', () => {
  freshStorage();
  assert.equal(dailyNumber(day(2026, 1, 1)), 1);
  assert.equal(dailyNumber(day(2026, 12, 13)), 347);
  assert.deepEqual(dailyFor(new Date(2026, 4, 5, 0, 5)), dailyFor(new Date(2026, 4, 5, 23, 55)));
  const tiers = ['Rookie', 'Rookie', 'Rookie', 'Pro', 'Pro', 'Master', 'Master'];
  const monday = day(2026, 12, 14);
  const seen = new Set();
  const transforms = new Set();
  const margin = Math.max(tableSpecs.pool.ball, tableSpecs.snooker.ball);
  for (let i = 0; i < 84; i++) {
    const date = addDays(monday, i);
    const daily = dailyFor(date);
    assert.equal(daily.date, localDay(date));
    assert.equal(daily.tier, tiers[i % 7], daily.date);
    assert.equal(daily.game, i % 2 === dailyNumber(monday) % 2 ? 'snooker' : 'pool');
    const source = challenges.find(challenge => challenge.game === daily.game && challenge.id === daily.challengeId);
    assert.equal(source.tier, daily.tier);
    assert.equal(daily.attempts, source.attempts);
    assert.equal(daily.layout.length, source.layout.length);
    for (const [[index, x, z], [sourceIndex, sx, sz]] of daily.layout.map((ball, n) => [ball, source.layout[n]])) {
      assert.equal(index, sourceIndex);
      assert.equal(x, daily.transform.mirrorX ? -sx : sx);
      assert.equal(z, daily.transform.mirrorZ ? -sz : sz);
      assert.ok(Math.abs(x) < width / 2 - margin && Math.abs(z) < length / 2 - margin, 'inside the cushions');
    }
    seen.add(daily.game + daily.challengeId);
    transforms.add(JSON.stringify(daily.transform));
  }
  assert.ok(seen.size >= 12, 'many different challenges over twelve weeks');
  assert.equal(transforms.size, 4);
  assert.equal(shareText(day(2026, 12, 13), 2, 'The Grand Club'), 'Cue Master Daily #347 · ★★☆ · The Grand Club');
  assert.equal(shareText(day(2026, 12, 13), 0, 'X', (template, values) => template.toUpperCase() + values.number), 'CUE MASTER DAILY #{NUMBER} · {STARS} · {WORLD}347');
  assert.ok(shareTemplate.includes('{number}'));
});

test('only the first daily attempt is official; replays raise the practice best', () => {
  freshStorage();
  const today = day(2026, 12, 14);
  assert.deepEqual(dailyState(today), { played: false, official: 0, best: 0, attempts: 0 });
  assert.deepEqual(recordDaily(today, 1), { official: true, improved: true, stars: 1, best: 1 });
  assert.deepEqual(recordDaily(today, 0), { official: false, improved: false, stars: 0, best: 1 });
  assert.deepEqual(recordDaily(today, 3), { official: false, improved: true, stars: 3, best: 3 });
  assert.deepEqual(dailyState(today), { played: true, official: 1, best: 3, attempts: 3 });
  assert.equal(recordDaily(addDays(today, 1), 2).official, true);
  for (let i = 2; i < 70; i++) recordDaily(addDays(today, i), 1);
  const saved = JSON.parse(localStorage.getItem('cue-master-daily-v1'));
  assert.equal(Object.keys(saved.days).length, 60);
  assert.equal(dailyState(today).played, false, 'old days are dropped');
});

test('daily state keeps the last 60 calendar days, not the last 60 days played', () => {
  freshStorage();
  const start = day(2026, 1, 5);
  let last;
  for (let i = 0; i < 20; i++) recordDaily(last = addDays(start, 7 * i), 2);
  const saved = Object.keys(JSON.parse(localStorage.getItem('cue-master-daily-v1')).days);
  assert.equal(saved.length, 9, 'weekly play over 60 days leaves nine entries');
  assert.ok(saved.includes(localDay(last)) && saved.includes(localDay(addDays(last, -56))));
  assert.equal(saved.includes(localDay(addDays(last, -63))), false);
});

test('daily replays count as one table played, for accolades and the weekly goal', () => {
  freshStorage();
  const today = day(2026, 12, 14);
  recordMatch(match({ mode: 'daily', stars: 2 }), today);
  recordMatch(match({ mode: 'daily', stars: 3 }), today);
  assert.equal(profileSnapshot(today).totals.dailyPlayed, 1, 'a replay is not a new table');
  recordMatch(match({ mode: 'daily', game: 'snooker' }), addDays(today, 1));
  assert.equal(profileSnapshot(today).totals.dailyPlayed, 2);

  freshStorage();
  let monday = day(2026, 1, 5);
  while (!weeklyGoals(monday).some(goal => goal.id === 'dailies')) monday = addDays(monday, 7);
  const dailies = result => result.goals.find(goal => goal.id === 'dailies').progress;
  applyMatch(match({ mode: 'daily' }), monday);
  assert.equal(dailies(applyMatch(match({ mode: 'daily' }), monday)), 1, 'three replays in one day are not three tables');
  assert.equal(dailies(applyMatch(match({ mode: 'career' }), addDays(monday, 1))), 1);
  assert.equal(dailies(applyMatch(match({ mode: 'daily' }), addDays(monday, 2))), 2);
});

test('a Daily Table counts on its own date, not the day it was finished', () => {
  freshStorage();
  let monday = day(2026, 1, 5);
  while (!weeklyGoals(monday).some(goal => goal.id === 'dailies')) monday = addDays(monday, 7);
  const tuesday = addDays(monday, 1);
  const dailies = result => result.weekly.find(goal => goal.id === 'dailies').progress;
  // Monday's table, started before midnight and finished after it.
  recordMatch(match({ mode: 'daily' }), new Date(tuesday.getFullYear(), tuesday.getMonth(), tuesday.getDate(), 0, 2), { day: localDay(monday) });
  assert.equal(profileSnapshot(tuesday).totals.dailyPlayed, 1);
  // Tuesday's own table still counts, for the accolade and the weekly goal.
  const own = recordMatch(match({ mode: 'daily' }), tuesday, { day: localDay(tuesday) });
  assert.equal(profileSnapshot(tuesday).totals.dailyPlayed, 2);
  assert.equal(dailies(own), 2);
  // Monday's table replayed later adds nothing.
  const stale = recordMatch(match({ mode: 'daily' }), tuesday, { day: localDay(monday) });
  assert.equal(profileSnapshot(tuesday).totals.dailyPlayed, 2);
  assert.equal(dailies(stale), 2);
});

test('a clock set back a day does not make every match the first of the day', () => {
  freshStorage();
  const today = day(2026, 12, 14);
  recordMatch(match(), today);
  const yesterday = addDays(today, -1);
  for (let i = 0; i < 2; i++) assert.equal(line(recordMatch(match(), yesterday).xp, xpLabels.firstToday), undefined);
  assert.ok(line(recordMatch(match(), addDays(today, 1)).xp, xpLabels.firstToday) > 0, 'the real next day still pays it');
});

test('weekly goals are shared per ISO week, track progress and pay a completion bonus once', () => {
  freshStorage();
  assert.equal(weeklyPool.length >= 12, true);
  assert.equal(new Set(weeklyPool.map(goal => goal.id)).size, weeklyPool.length);
  assert.equal(weekKey(day(2026, 12, 14)), '2026-W51');
  assert.equal(weekKey(day(2026, 12, 20)), '2026-W51');
  assert.equal(weekKey(day(2026, 12, 21)), '2026-W52');
  assert.equal(weekKey(day(2027, 1, 1)), '2026-W53');
  assert.equal(weekKey(day(2021, 1, 3)), '2020-W53');
  assert.equal(weekKey(day(2026, 1, 1)), '2026-W01');

  const monday = day(2026, 12, 14);
  const goals = weeklyGoals(monday);
  assert.equal(goals.length, 3);
  assert.equal(new Set(goals.map(goal => goal.id)).size, 3);
  assert.deepEqual(weeklyGoals(addDays(monday, 6)).map(goal => goal.id), goals.map(goal => goal.id));
  const weeks = new Set();
  for (let i = 0; i < 20; i++) weeks.add(weeklyGoals(addDays(monday, 7 * i)).map(goal => goal.id).join());
  assert.ok(weeks.size > 10, 'the goals change from week to week');

  // Mixed matches across the week complete every goal in the pool.
  const games = ['pool', 'nineball', 'snooker'];
  const modes = ['daily', 'rush', 'career'];
  let bonuses = 0;
  let goalXp = 0;
  let chalk = 0;
  let last;
  for (let i = 0; i < 9; i++) {
    last = recordMatch(match({ game: games[i % 3], mode: modes[i % 3], won: true, difficulty: 3, pots: 10, fouls: 0,
      longestRun: 4, highestBreak: 25, highlights: { bank: 1, long: 2, combo: 1 }, stars: 1, score: 900 }), addDays(monday, Math.min(i, 5)));
    bonuses += last.xp.lines.filter(entry => entry.label === weeklyXpLabels.bonus).length;
    goalXp += line(last.xp, weeklyXpLabels.goal) ?? 0;
    chalk += last.streak.chalkEarned;
  }
  assert.equal(bonuses, 1);
  assert.equal(goalXp, 300);
  assert.equal(chalk, 1, 'the bonus chalk (no seventh day reached yet)');
  assert.ok(last.weekly.every(goal => goal.completed && goal.progress === goal.target));
  assert.deepEqual(weeklyProgress(monday).map(goal => goal.completed), [true, true, true]);
  assert.deepEqual(weeklyProgress(addDays(monday, 7)).map(goal => goal.progress), [0, 0, 0], 'a new week starts fresh');
});

test('weekly goal kinds add up, keep the best or count distinct games', () => {
  freshStorage();
  // Find weeks that include each kind of goal and check its arithmetic through applyMatch.
  const monday = day(2026, 1, 5);
  const weekWith = id => { for (let i = 0; i < 400; i++) { const date = addDays(monday, 7 * i); if (weeklyGoals(date).some(goal => goal.id === id)) return date; } };
  const progressOf = (result, id) => result.goals.find(goal => goal.id === id).progress;
  let date = weekWith('pots');
  applyMatch(match({ pots: 12 }), date);
  assert.equal(progressOf(applyMatch(match({ pots: 7 }), date), 'pots'), 19);
  date = weekWith('run');
  applyMatch(match({ longestRun: 3 }), date);
  assert.equal(progressOf(applyMatch(match({ longestRun: 2 }), date), 'run'), 3);
  date = weekWith('all-games');
  applyMatch(match({ game: 'pool' }), date);
  applyMatch(match({ game: 'pool' }), date);
  assert.equal(progressOf(applyMatch(match({ game: 'snooker' }), date), 'all-games'), 2);
});

test('every display string from the progression modules has a Finnish translation', () => {
  const strings = [
    ...Object.values(xpLabels),
    ...levelTitles.map(([, title]) => title),
    ...bestRecords.map(record => record.label),
    ...accolades.flatMap(accolade => [accolade.title, accolade.description, accolade.hint].filter(Boolean)),
    ...weeklyPool.map(goal => goal.label),
    ...Object.values(weeklyXpLabels),
    shareTemplate,
  ];
  const missing = strings.filter(source => !Object.prototype.hasOwnProperty.call(finnish, source));
  assert.deepEqual(missing, []);
  for (const source of strings) {
    for (const token of source.match(/\{\w+\}/g) ?? []) assert.ok(finnish[source].includes(token), source + ' keeps ' + token);
  }
});
