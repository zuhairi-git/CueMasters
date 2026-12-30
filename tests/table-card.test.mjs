// The pictures on the selection cards: each shows the game it stands for, and the shot drawn on a challenge can be played.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { enter, wellFormed } from './world-suite.mjs';
import { loadSource } from './load-source.mjs';

enter('premium');
const { cardPockets, challengeCard, challengeShot, clearance, emptyTable, openingCard, turn } = await loadSource('table-card');
const { challenges } = await loadSource('challenges'), { careerTable, challengeTable } = await loadSource('table-finishes');
const { careerOpening, careerStages } = await loadSource('career'), { cities } = await loadSource('circuit');
const { tableSpecs } = await loadSource('physics'), { opponentArt } = await loadSource('mode-art');
const drawn = challenge => challengeCard(challenge, challengeTable(challenge.tier, Boolean(challenge.timeLimit), challenge.game === 'snooker'));
const isPocket = spot => cardPockets.includes(spot), legs = way => way.slice(1).map((to, i) => [way[i], to]);

test('the shot on every challenge is the one it asks for, and no ball is in its way', () => {
  for (const challenge of challenges) {
    const { cue, balls } = challengeShot(challenge), name = challenge.game + ' ' + challenge.id, size = tableSpecs[challenge.game === 'snooker' ? 'snooker' : 'pool'].ball;
    const at = challenge.layout.map(([, x, z]) => [x, z]), spot = index => at[challenge.layout.findIndex(([number]) => number === index)], same = (a, b) => a[0] === b[0] && a[1] === b[1];
    assert.deepEqual(cue[0], at[0], name);
    for (const [from, to] of [cue, ...balls].flatMap(legs)) for (const other of at) if (!same(other, from) && !same(other, to)) assert.ok(clearance(from, to, other) >= 2 * size, name + ' runs into a ball');
    if (challenge.kind === 'clear') {
      assert.equal(balls.length, at.length - 1, name);
      balls.forEach((way, i) => assert.ok(same(way[0], at[i + 1]) && isPocket(way[1]), name));
      continue;
    }
    // Off a cushion the cue ball for a kick and an escape, the ball for a bank; straight at it otherwise.
    assert.equal(cue.length, challenge.kind === 'kick' || challenge.kind === 'contact' ? 3 : 2, name);
    assert.deepEqual(cue.at(-1), spot(challenge.kind === 'combo' ? 2 : 1), name);
    if (challenge.kind === 'contact') { assert.equal(balls.length, 0, name); continue; }
    const [way] = balls;
    assert.equal(balls.length, 1, name);
    assert.equal(way.length, challenge.kind === 'bank' || challenge.kind === 'combo' ? 3 : 2, name);
    assert.ok(isPocket(way.at(-1)) && way.slice(0, -1).some(point => same(point, spot(1))), name + ' ends in a pocket');
    assert.ok(turn(cue.at(-2), way[0], way[1]) < Math.PI / 2, name + ' is a cut that can be made');
  }
});

test('a ball leaves a cushion at the angle it came in at', () => {
  for (const challenge of challenges) {
    const { cue, balls } = challengeShot(challenge), bent = challenge.kind === 'bank' ? balls[0] : challenge.kind === 'kick' || challenge.kind === 'contact' ? cue : undefined;
    if (!bent) continue;
    const [[ax, az], [bx, bz], [cx, cz]] = bent, side = Math.abs(bx) > .55, slope = (along, across) => Math.abs(along / across);
    const [before, after] = side ? [slope(bz - az, bx - ax), slope(cz - bz, cx - bx)] : [slope(bx - ax, bz - az), slope(cx - bx, cz - bz)];
    assert.ok(Math.abs(before - after) < 1e-6, challenge.game + ' ' + challenge.id);
  }
});

test('no two challenges, games of a town or opponents share a picture', () => {
  for (const game of ['pool', 'snooker']) {
    const cards = challenges.filter(challenge => challenge.game === game).map(drawn);
    cards.forEach((card, i) => wellFormed(card, game + ' challenge ' + i));
    assert.equal(new Set(cards).size, cards.length);
  }
  for (const challenge of challenges) assert.equal(drawn(challenge).match(/<g transform="translate\([^)]*\)"><circle/g).length, challenge.layout.length, challenge.id + ' has all its balls');
  for (const city of cities) for (const game of ['pool', 'nineball', 'snooker']) {
    const cards = careerStages.map((_, stage) => openingCard(careerOpening(city, stage, game, 0, () => .5), game, 'x', careerTable(city.id, stage, game === 'snooker')));
    cards.forEach((card, i) => wellFormed(card, city.id + ' ' + game + ' ' + i));
    assert.equal(new Set(cards).size, cards.length, city.id + ' ' + game);
    // The robot stands where the cue would lie when the computer breaks.
    cards.forEach((card, stage) => assert.equal(card.includes('id="x-face"'), careerOpening(city, stage, game, 0, () => .5).opener === 1, city.id + ' ' + game + ' ' + stage));
  }
  const robots = [0, 1, 2, 3, 4].map(level => opponentArt(level, 'premium', 'o'));
  robots.forEach((robot, i) => { wellFormed(robot, 'opponent ' + i); assert.match(robot, /viewBox="0 8 320 160"/); });
  assert.equal(new Set(robots).size, 5);
  wellFormed(emptyTable(), 'the empty table');
});

test('every selection card of the lobby has a picture of its own subject', async () => {
  const home = await readFile(new URL('../src/home.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(home, /tableArt/);
  const art = [...home.matchAll(/artwork: (?:onCard\()?(\w+)/g)].map(match => match[1]);
  for (const name of ['cueCard', 'challengeCard', 'openingCard', 'opponentArt', 'againstComputer', 'modeArt', 'cityArt', 'rivalFrame']) assert.ok(art.includes(name), name);
});
