import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource, sourceUrl } from './load-source.mjs';

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
};

const {
  armPower, ballPrize, bombBlast, bossHand, bossOpen, bossRules, bossSpecs, canArm, clearDamage, createShowdown, dealSpecials, heatMultiplier,
  knocksOut, lastStand,
  playShowdownShot, powerEffect, readLadder, recordShowdown, shotPowers, showdownCoins, showdownStars, specialOn,
  trickDamage, validShowdown,
} = await loadSource('showdown');
const { difficulties } = await loadSource('difficulty');
const { shotHighlights } = await loadSource('shot-highlights');
const { maxBallSpeed } = await loadSource('physics');

const specials = [{ ball: 7, kind: 'gold' }, { ball: 8, kind: 'heart' }, { ball: 9, kind: 'bomb' }];
/** A duel with the marks on 7, 8 and 9, and enough health to look at one rule at a time. */
const duel = (extra = {}) => ({ ...createShowdown(2, () => 0), specials: specials.map(entry => ({ ...entry })), health: [100, 200], full: [100, 200], ...extra });
const shot = (seat, potted, extra = {}) => ({ seat, potted, firstContact: potted[0] ?? 1, scratch: false, cleared: false, ...extra });
const kinds = result => result.events.map(event => event.kind);

test('the five bosses rise in health and skill, and each has a power of its own', () => {
  assert.equal(bossSpecs.length, 5);
  bossSpecs.forEach((boss, index) => {
    assert.ok(difficulties.includes(boss.difficulty));
    assert.ok(shotPowers.includes(boss.signature));
    assert.ok(boss.pace > 0.5 && boss.pace <= 1.2 && boss.tempo > 0.5 && boss.tempo < 2 && boss.wobble >= 0 && boss.wobble < 0.1);
    if (!index) return;
    const before = bossSpecs[index - 1];
    assert.ok(boss.health > before.health, 'health rises');
    assert.ok(boss.grit.energy > before.grit.energy && boss.grit.wobble < before.grit.wobble, 'so does the last stand');
    assert.ok(difficulties.indexOf(boss.difficulty) > difficulties.indexOf(before.difficulty), 'so does skill');
  });
  assert.equal(new Set(bossSpecs.map(boss => boss.signature)).size, 3, 'every power belongs to someone');
  assert.ok(bossSpecs.every(boss => boss.health <= 500), 'a saved duel allows no more');
  assert.ok(bossSpecs[0].grit.wobble >= 0.85 && bossSpecs[0].grit.energy <= 1.2, 'the first boss digs in only mildly');
});

test('a boss makes its last stand from a third of its health down, and healing above the line ends it', () => {
  bossSpecs.forEach((spec, boss) => {
    const state = createShowdown(boss, () => 0);
    assert.equal(lastStand(state), false);
    state.health[1] = Math.floor(spec.health / 3) + 1;
    assert.equal(lastStand(state), false, 'just above the line');
    assert.deepEqual(bossHand(state), { pace: spec.pace, wobble: spec.wobble });
    state.health[1] = Math.floor(spec.health / 3);
    assert.equal(lastStand(state), true);
    assert.deepEqual(bossHand(state), { pace: spec.pace, wobble: spec.wobble * spec.grit.wobble });
    assert.equal(validShowdown(JSON.parse(JSON.stringify(state))), true, 'nothing new is saved');
    state.health[1] = 0;
    assert.equal(lastStand(state), false, 'not once it is beaten');
  });
  const state = duel({ health: [100, 60] });
  assert.equal(lastStand(state), true);
  playShowdownShot(state, shot(1, [8]));
  assert.equal(state.health[1], 75);
  assert.equal(lastStand(state), false, 'the heart ball brings it back above the line');
  // The line is the duel's own, so one saved with another full health goes on by that.
  assert.equal(lastStand(duel({ health: [100, 100], full: [100, 300] })), true);
});

test('in a last stand energy comes faster, for the boss only, and still stops at 100', () => {
  const { energy } = bossSpecs[2].grit;
  const low = () => duel({ health: [100, 60] });
  let state = low();
  playShowdownShot(state, shot(1, [1]));
  assert.equal(state.energy[1], Math.round(20 * energy));
  state = low();
  playShowdownShot(state, shot(1, []));
  assert.equal(state.energy[1], Math.round(5 * energy));
  state = low();
  playShowdownShot(state, shot(0, [1, 2]));
  assert.deepEqual(state.energy, [40, Math.round(15 * energy)], 'the player earns what a pot always gives');
  state = duel({ health: [100, 60], energy: [0, 95] });
  playShowdownShot(state, shot(1, [1]));
  assert.equal(state.energy[1], 100);
  // The blow that brings the boss down to the line still pays at the old rate.
  state = duel({ health: [100, 70] });
  playShowdownShot(state, shot(0, [1, 2]));
  assert.deepEqual([lastStand(state), state.energy[1]], [true, 15]);
});

test('the boss knows its own hand and which balls would end the duel', () => {
  const state = duel({ health: [25, 200], heat: 1 });
  assert.equal(knocksOut(state, 1, [1]), false, '15 of 25');
  assert.equal(knocksOut(state, 1, [7]), true, 'gold in second place takes 30');
  assert.equal(knocksOut(state, 1, [1, 2]), true, '15 and then 20');
  assert.equal(knocksOut(state, 0, [1, 2]), false);
  const rules = bossRules(state);
  assert.equal(rules.anyBall, true);
  assert.equal(rules.unsteady, bossSpecs[2].wobble);
  assert.deepEqual([rules.wins([1]), rules.wins([7])], [false, true]);
  assert.equal(rules.prize(7), ballPrize(state, 1, 7));
  // What it says matches what the shot then does.
  assert.equal(playShowdownShot(state, shot(1, [7])).winner, 1);
});

test('a duel starts at full health with three marked balls', () => {
  bossSpecs.forEach((spec, boss) => {
    const state = createShowdown(boss);
    assert.deepEqual({ ...state, specials: [] }, {
      boss, health: [100, spec.health], full: [100, spec.health], energy: [0, 0], heat: 0, bestVisit: 0, rack: 1, specials: [],
    });
    assert.equal(validShowdown(state), true);
    assert.notEqual(state.health, state.full, 'health and full are separate lists');
  });
  assert.equal(createShowdown(99).boss, 0, 'an unknown boss falls back to the first');
  const seen = new Set();
  for (const seed of [0, 0.3, 0.6, 0.999, 1]) {
    const dealt = dealSpecials(() => seed);
    assert.deepEqual(dealt.map(entry => entry.kind), ['gold', 'heart', 'bomb']);
    assert.equal(new Set(dealt.map(entry => entry.ball)).size, 3);
    assert.ok(dealt.every(entry => entry.ball >= 1 && entry.ball <= 9));
    seen.add(dealt.map(entry => entry.ball).join());
  }
  assert.ok(seen.size > 2, 'the marks move from rack to rack');
  assert.equal(specialOn(duel(), 7), 'gold');
  assert.equal(specialOn(duel(), 1), undefined);
});

test('each ball of a visit hits harder, up to three times, and heat carries from shot to shot', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map(heatMultiplier), [1, 1.5, 2, 2.5, 3, 3, 3]);
  const state = duel();
  let result = playShowdownShot(state, shot(0, [1]));
  assert.deepEqual(result, {
    events: [{ kind: 'hit', ball: 1, damage: 10, heat: 1 }], dealt: 10, taken: 0, nextSeat: 0, ballInHand: false, newRack: false, winner: undefined,
  });
  result = playShowdownShot(state, shot(0, [2, 3]));
  assert.deepEqual(result.events.map(event => [event.damage, event.heat]), [[15, 2], [20, 3]]);
  assert.deepEqual(state.health, [100, 155]);
  assert.equal(state.heat, 3);
  assert.equal(state.bestVisit, 3);
  result = playShowdownShot(state, shot(0, []));
  assert.equal(result.nextSeat, 1);
  assert.equal(state.heat, 0, 'a miss cools the visit');
  playShowdownShot(state, shot(1, [4, 5, 6]));
  assert.deepEqual([state.health[0], state.heat, state.bestVisit], [55, 3, 3], 'the best visit is only ever the player’s');
});

test('gold doubles, the heart heals up to full health, and the bomb hits like any ball', () => {
  let state = duel();
  assert.equal(playShowdownShot(state, shot(0, [1, 7])).dealt, 10 + 30, 'gold doubles the heated damage');
  state = duel({ health: [60, 200] });
  let result = playShowdownShot(state, shot(0, [8]));
  assert.deepEqual(result.events, [{ kind: 'hit', ball: 8, damage: 10, heat: 1, special: 'heart' }, { kind: 'heal', amount: 15 }]);
  assert.deepEqual(state.health, [75, 190]);
  state = duel({ health: [90, 200] });
  playShowdownShot(state, shot(0, [8]));
  assert.equal(state.health[0], 100, 'never above full');
  state = duel();
  assert.deepEqual(kinds(playShowdownShot(state, shot(0, [8]))), ['hit'], 'nothing to heal, nothing to show');
  state = duel({ health: [60, 100] });
  playShowdownShot(state, shot(1, [8]));
  assert.deepEqual(state.health, [50, 115], 'the boss heals too');
  assert.deepEqual(playShowdownShot(duel(), shot(0, [9])).events, [{ kind: 'hit', ball: 9, damage: 10, heat: 1, special: 'bomb' }]);
  assert.ok(bombBlast.strength > 0.5 && bombBlast.reach > 0.2);
});

test('a trick shot adds its bonus to a legal pot only', () => {
  for (const name of shotHighlights.filter(name => name !== 'break')) {
    assert.ok(trickDamage[name] > 0, name);
    const result = playShowdownShot(duel(), shot(0, [1], { highlight: name }));
    assert.deepEqual(result.events[1], { kind: 'trick', name, damage: trickDamage[name] });
    assert.equal(result.dealt, 10 + trickDamage[name]);
  }
  assert.equal(playShowdownShot(duel(), shot(0, [1, 2, 3], { highlight: 'break' })).dealt, 45, 'a break has no bonus');
  assert.equal(playShowdownShot(duel(), shot(0, [], { highlight: 'bank' })).dealt, 0);
  assert.deepEqual(kinds(playShowdownShot(duel(), shot(0, [1], { highlight: 'kick', scratch: true }))), ['scratch']);
});

test('a scratch costs 15 and hands over the cue ball, missing every ball costs 8, and a clean miss costs nothing', () => {
  let state = duel({ heat: 2 });
  let result = playShowdownShot(state, shot(0, [1, 7], { scratch: true }));
  assert.deepEqual(result, {
    events: [{ kind: 'scratch', damage: 15 }], dealt: 0, taken: 15, nextSeat: 1, ballInHand: true, newRack: false, winner: undefined,
  });
  assert.deepEqual([state.health, state.heat, state.energy, state.bestVisit], [[85, 200], 0, [0, 0], 2]);
  state = duel();
  result = playShowdownShot(state, shot(0, [], { firstContact: undefined }));
  assert.deepEqual([result.events, result.taken, result.nextSeat, result.ballInHand], [[{ kind: 'miss-all', damage: 8 }], 8, 1, false]);
  assert.deepEqual([state.health, state.energy], [[92, 200], [0, 0]]);
  result = playShowdownShot(state, shot(1, [], { firstContact: undefined, scratch: true }));
  assert.deepEqual([kinds(result), state.health], [['scratch'], [92, 185]], 'a scratch without a hit is one penalty, not two');
  state = duel();
  result = playShowdownShot(state, shot(1, []));
  assert.deepEqual([result.events, result.taken, result.nextSeat, state.health, state.energy], [[], 0, 0, [100, 200], [0, 5]]);
});

test('clearing the rack pays 20, deals new marks and leaves the same player to break', () => {
  const state = duel({ heat: 1 });
  let result = playShowdownShot(state, shot(0, [5], { cleared: true }), () => 0);
  assert.deepEqual(kinds(result), ['hit', 'cleared']);
  assert.equal(result.dealt, 15 + clearDamage);
  assert.deepEqual([result.newRack, result.nextSeat, result.ballInHand, state.rack, state.heat], [true, 0, false, 2, 2]);
  assert.deepEqual(state.specials.map(entry => entry.ball), [1, 2, 3]);
  // The last ball down on a scratch: a new rack for the other player, without the bonus.
  result = playShowdownShot(state, shot(0, [5], { cleared: true, scratch: true }));
  assert.deepEqual([kinds(result), result.newRack, result.nextSeat, result.ballInHand, state.rack], [['scratch'], true, 1, true, 3]);
  const last = duel({ health: [100, 5] });
  result = playShowdownShot(last, shot(0, [5], { cleared: true }));
  assert.deepEqual([result.winner, result.newRack, last.rack], [0, false, 1], 'no rack to play once the duel is over');
});

test('the first player without health loses, and the two never go down together', () => {
  let state = duel({ health: [30, 10] });
  let result = playShowdownShot(state, shot(0, [1]));
  assert.deepEqual([result.winner, state.health], [0, [30, 0]]);
  result = playShowdownShot(state, shot(1, [2, 3]));
  assert.deepEqual([result.winner, result.dealt, result.events, state.health], [0, 0, [], [30, 0]], 'nothing counts after the end');
  state = duel({ health: [10, 40] });
  assert.equal(playShowdownShot(state, shot(1, [1])).winner, 1);
  // A shooter who goes down on a scratch takes nobody along, even with the winning ball in the pocket.
  state = duel({ health: [15, 5] });
  result = playShowdownShot(state, shot(0, [1, 2], { scratch: true }));
  assert.deepEqual([result.winner, result.ballInHand, state.health], [1, false, [0, 5]]);
  state = duel({ health: [40, 8] });
  assert.equal(playShowdownShot(state, shot(1, [], { firstContact: undefined })).winner, 0, 'the boss can beat itself');
  state = duel({ health: [3, 5] });
  playShowdownShot(state, shot(0, [8, 7]));
  assert.deepEqual(state.health, [18, 0], 'health never goes below zero');
});

test('energy comes from pots, tricks, heavy blows and clean misses, and stops at 100', () => {
  const state = duel();
  playShowdownShot(state, shot(0, [1], { highlight: 'bank' }));
  assert.deepEqual(state.energy, [30, 0], 'a blow of 18 is not heavy');
  playShowdownShot(state, shot(0, [2, 3]));
  assert.deepEqual(state.energy, [70, 15]);
  playShowdownShot(state, shot(0, [4, 5]));
  assert.deepEqual(state.energy, [100, 30]);
  playShowdownShot(state, shot(0, []));
  assert.deepEqual(state.energy, [100, 30]);
  const exact = duel();
  playShowdownShot(exact, shot(0, [7]));
  assert.deepEqual(exact.energy, [20, 15], 'exactly 20 counts as heavy');
});

test('a full meter arms one power, which is spent by the shot whatever becomes of it', () => {
  const state = duel({ energy: [99, 100] });
  assert.equal(canArm(state, 0), false);
  assert.equal(armPower(state, 0, 'thunder'), false);
  assert.equal(state.armed, undefined);
  state.energy[0] = 100;
  assert.equal(armPower(state, 0, 'lightning'), false);
  assert.equal(armPower(state, 0, 'thunder'), true);
  assert.equal(armPower(state, 0, 'magnet'), true, 'changing one’s mind is free');
  assert.deepEqual([state.armed, state.energy], ['magnet', [100, 100]]);
  assert.equal(armPower(state, 0, 'magnet'), true);
  assert.equal('armed' in state, false, 'the same power again puts it away');
  armPower(state, 0, 'thunder');
  armPower(state, 0, undefined);
  assert.equal(state.armed, undefined);
  armPower(state, 0, 'shockwave');
  playShowdownShot(state, shot(0, [1]));
  assert.deepEqual([state.armed, state.energy], [undefined, [20, 100]], 'the shot that spends it already earns again');
  state.energy[0] = 100;
  armPower(state, 0, 'thunder');
  playShowdownShot(state, shot(0, [], { scratch: true }));
  assert.deepEqual([state.armed, state.energy], [undefined, [0, 100]]);
  playShowdownShot(state, shot(1, [2]));
  assert.equal(state.energy[1], 100, 'nothing is spent without an armed power');
  assert.equal(canArm(duel({ energy: [100, 0], health: [50, 0] }), 0), false, 'not after the end');
});

test('every power changes the shot, and none goes past the physical limits', () => {
  assert.deepEqual(powerEffect(), { speed: 1 });
  assert.deepEqual(powerEffect('thunder'), { speed: 1.35, limit: 9, table: { heavy: 2.5 } });
  assert.deepEqual(powerEffect('magnet'), { speed: 1, table: { magnet: 2.4 } });
  assert.ok(powerEffect('shockwave').blast > 0);
  assert.ok(powerEffect('thunder').limit <= maxBallSpeed);
});

test('stars reward the win, the health left and a great visit; coins reward the first win', () => {
  const stars = (health, bestVisit) => showdownStars(duel({ health: [health, 0], bestVisit }));
  assert.deepEqual([stars(1, 0), stars(49, 9), stars(50, 3), stars(100, 4), stars(50, 4)], [1, 1, 2, 3, 3]);
  assert.deepEqual([0, 1, 2, 3, 4].map(boss => showdownCoins(boss, true)), [60, 90, 120, 150, 180]);
  assert.equal(showdownCoins(4, false), 20);
});

test('the computer is told that gold is worth more, and the heart only while there is something to heal', () => {
  const state = duel({ health: [100, 150] });
  assert.ok(ballPrize(state, 0, 7) > 1);
  assert.equal(ballPrize(state, 0, 8), 1);
  assert.ok(ballPrize(state, 1, 8) > 1);
  assert.equal(ballPrize(state, 0, 1), 1);
});

test('a duel survives being saved and every tampered field is refused without a crash', () => {
  const state = duel({ energy: [100, 40], heat: 2, bestVisit: 4, rack: 3 });
  armPower(state, 0, 'magnet');
  const saved = JSON.parse(JSON.stringify(state));
  assert.equal(validShowdown(saved), true);
  assert.deepEqual(saved, state);
  assert.equal(validShowdown({ ...saved, health: [0, 120] }), true, 'a finished duel');
  const bad = [
    { boss: 5 }, { boss: -1 }, { boss: 1.5 }, { boss: '2' },
    { health: [101, 200] }, { health: [100, 201] }, { health: [-1, 20] }, { health: [0, 0] }, { health: [50] }, { health: [50, 50, 50] }, { health: [50.5, 20] }, { health: 'full' }, { health: [NaN, 20] },
    { full: [200, 200] }, { full: [100, 0] }, { full: [100, 501] }, { full: undefined }, { full: [100, null] },
    { energy: [101, 0] }, { energy: [0, -5] }, { energy: null }, { energy: [100] },
    { heat: -1 }, { heat: 0.5 }, { heat: undefined }, { bestVisit: '4' }, { bestVisit: -2 }, { rack: 0 }, { rack: Infinity },
    { specials: [] }, { specials: specials.slice(1) }, { specials: undefined }, { specials: { length: 3 } }, { specials: [null, null, null] },
    { specials: [specials[0], specials[0], specials[0]] }, { specials: [specials[0], specials[1], { ball: 8, kind: 'bomb' }] },
    { specials: [specials[0], specials[1], { ball: 10, kind: 'bomb' }] }, { specials: [specials[0], specials[1], { ball: 9, kind: 'gold' }] },
    { specials: [specials[0], specials[1], { ball: 9, kind: { toString: 1 } }] },
    { armed: 'laser' }, { armed: null }, { armed: 'thunder', energy: [99, 0] },
  ];
  for (const change of bad) assert.equal(validShowdown({ ...saved, ...change }), false, JSON.stringify(change));
  for (const value of [null, undefined, 0, 'duel', [], {}, () => {}]) assert.equal(validShowdown(value), false);
});

test('the ladder opens boss by boss, keeps the best stars and pays a first win once', () => {
  storage.clear();
  assert.deepEqual(readLadder(), { stars: [0, 0, 0, 0, 0] });
  assert.deepEqual([0, 1, 2, 5, -1, 0.5].map(boss => bossOpen(readLadder(), boss)), [true, false, false, false, false, false]);
  assert.deepEqual(recordShowdown(0, 0), { ladder: { stars: [0, 0, 0, 0, 0] }, firstWin: false }, 'a loss opens nothing');
  assert.equal(storage.size, 0);
  assert.deepEqual(recordShowdown(0, 2), { ladder: { stars: [2, 0, 0, 0, 0] }, firstWin: true });
  assert.deepEqual(recordShowdown(0, 1), { ladder: { stars: [2, 0, 0, 0, 0] }, firstWin: false }, 'a narrower win takes nothing back');
  assert.deepEqual(recordShowdown(0, 3).ladder.stars, [3, 0, 0, 0, 0]);
  assert.deepEqual([1, 2].map(boss => bossOpen(readLadder(), boss)), [true, false]);
  assert.equal(recordShowdown(7, 3).firstWin, false);
  assert.deepEqual(recordShowdown(1, 9).ladder.stars, [3, 0, 0, 0, 0]);
});

test('a damaged ladder is read as far as it makes sense', () => {
  const key = 'cue-master-showdown-career-v1';
  for (const damaged of ['', '{', 'null', '7', '"x"', '[]', '{}', '{"stars":5}', '{"stars":{"0":3}}']) {
    storage.set(key, damaged);
    assert.deepEqual(readLadder(), { stars: [0, 0, 0, 0, 0] }, damaged);
  }
  storage.set(key, '{"stars":[3,"2",-1,9,1.5,3,3]}');
  assert.deepEqual(readLadder(), { stars: [3, 0, 0, 0, 0] });
  storage.set(key, '{"stars":[1,2]}');
  assert.deepEqual(readLadder(), { stars: [1, 2, 0, 0, 0] });
  const { setItem } = globalThis.localStorage;
  globalThis.localStorage.setItem = () => { throw new Error('full'); };
  assert.deepEqual(recordShowdown(2, 1), { ladder: { stars: [1, 2, 1, 0, 0] }, firstWin: true }, 'full storage does not stop the game');
  globalThis.localStorage.setItem = setItem;
});

test('each world has its own ladder', async () => {
  storage.clear();
  storage.set('cue-master-experience', 'neon');
  // A fresh copy of both modules: the world is fixed when they load.
  const plain = await sourceUrl('experience');
  const source = Buffer.from((await sourceUrl('showdown')).split('base64,')[1], 'base64').toString().replace(plain, plain + '#neon');
  const neon = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  neon.recordShowdown(0, 2);
  const key = [...storage.keys()].find(name => name.includes('showdown'));
  storage.delete('cue-master-experience');
  assert.equal(key, 'neon:cue-master-showdown-career-v1');
  assert.deepEqual(readLadder(), { stars: [0, 0, 0, 0, 0] }, 'the club starts from nothing');
});
