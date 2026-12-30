// Shared checks for the engine running inside one world. Each world's test file runs in its own
// process, because the world is fixed when the modules load.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fakeCanvas } from './fake-canvas.mjs';
import { loadSource } from './load-source.mjs';

// A browser forgives malformed SVG by silently dropping what follows it, so catch it here.
export function wellFormed(markup, what) {
  assert.doesNotMatch(markup, /undefined|NaN/, what + ' has an unfilled value');
  const open = [];
  for (const [, closing, name, attributes] of markup.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|[^">])*)>/g)) {
    if (closing) assert.equal(open.pop(), name, what + ' closes <' + name + '> out of turn');
    else if (!attributes.trimEnd().endsWith('/')) open.push(name);
    assert.equal((attributes.match(/"/g) ?? []).length % 2, 0, what + ' has an unclosed attribute in <' + name + '>');
  }
  assert.deepEqual(open, [], what + ' leaves tags open');
}

/** Storage holding club progress that the world under test must neither read nor change. */
export function enter(world, extra = {}) {
  const club = {
    'billiard-career-v1': JSON.stringify({ clears: { helsinki: { 0: 'old' } }, bonuses: {}, coins: 310, points: 10, owned: ['Carbon Black', 'Classic Maple'], equipped: 'Classic Maple' }),
    'billiard-computer-circuit-v1': JSON.stringify({ helsinki: { wins: 1, losses: 0 } }),
    'cue-master-challenge-pool-cut': '3',
  };
  const storage = new Map(Object.entries({ 'cue-master-experience': world, 'cue-master-season': 'off', ...club, ...extra }));
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
  };
  return { storage, club };
}

/** Everything that must hold for any world: call after `enter(id)`. */
export async function worldSuite(id) {
  const { storage, club } = enter(id);
  const { experience, worldKey } = await loadSource('experience');
  const { world } = await loadSource('worlds');
  const { cities } = await loadSource('circuit');
  const { careerCityStatus, careerClears, careerOpening, careerProgress, careerStage, careerStages, equipCareerCue, finishCareerStage, worldStanding } = await loadSource('career');
  const { careerTable, challengeTable, cityFinishes, overheadFelt, tableFinish } = await loadSource('table-finishes');
  const { challenges, challengeStars, completeChallenge } = await loadSource('challenges');
  const { t } = await loadSource('i18n');
  const { ballArtwork } = await loadSource('svg-ball');
  const { cueArtwork } = await loadSource('svg-cue');
  const { paintTable } = await loadSource('stage-table');
  (await loadSource('stage-canvas')).useSurfaces((w, h) => fakeCanvas(w, h));
  const { pockets } = await loadSource('physics');
  const art = await loadSource('art-' + id);
  const last = careerStages.length - 1;

  test(world.name + ' starts from nothing and never touches the club\'s progress', () => {
    assert.equal(experience, id);
    assert.deepEqual(cities, world.cities);
    assert.deepEqual(careerProgress('pool'), { clears: {}, bonuses: {}, coins: 0, points: 0, owned: ['Carbon Black'], equipped: 'Carbon Black' });
    assert.equal(careerCityStatus(cities[1], careerProgress('pool')), 'Locked');
    assert.match(finishCareerStage(cities[0], 0, 'opening', true), /\+75/);
    assert.equal(careerClears(cities[0], careerProgress('pool')), 1);
    const cut = challenges.find(challenge => challenge.game === 'pool' && challenge.id === 'cut');
    assert.equal(challengeStars(cut), 0);
    assert.ok(completeChallenge(cut, 2));
    assert.equal(equipCareerCue('Classic Maple'), false, 'coins earned in the club cannot be spent here');
    for (const [key, value] of Object.entries(club)) assert.equal(storage.get(key), value, key + ' is untouched');
    assert.ok(storage.has(id + ':billiard-career-v1') && worldKey('billiard-career-v1') === id + ':billiard-career-v1');
    assert.deepEqual(worldStanding('premium'), { cleared: 1, coins: 310, rank: 'Rookie' });
    assert.deepEqual(worldStanding(id), { cleared: 1, coins: 75, rank: 'Rookie' });
  });

  test(world.name + ' plays the full ladder to its own finals on its own tables', () => {
    const tables = new Set();
    for (const game of ['pool', 'nineball', 'snooker']) {
      for (const city of cities) {
        for (const stage of careerStages.keys()) {
          const venue = careerTable(city.id, stage, game === 'snooker');
          assert.ok(venue.colors.every(color => /^#[0-9a-f]{6}$/.test(color)), city.id + ' stage ' + stage + ' has a painted table');
          if (game === 'pool') tables.add(venue.colors.join());
          const { balls, opener } = careerOpening(city, stage, game, 0, () => .5);
          assert.ok(balls.length > 0 && (opener === 0 || opener === 1));
        }
        const final = careerStage(city, last, game);
        assert.ok(final.final && final.champion && final.twist);
        assert.equal(final.sixRed, game === 'snooker' && !world.finals[city.id].fullFrames);
        assert.equal(careerTable(city.id, last, false).championship, true);
        assert.ok(cityFinishes[city.id].name);
      }
    }
    assert.ok(tables.size >= 40, 'the towns do not share tables');
    assert.equal(new Set(cities.map(city => careerStage(city, last).title)).size, cities.length);
    assert.equal(overheadFelt('Club Green', false, careerTable(cities[0].id, 0, false)), careerTable(cities[0].id, 0, false).colors[0]);
    assert.notEqual(overheadFelt('Club Green', true), overheadFelt('Club Green', false));
    assert.ok(tableFinish('no such cloth', false)[0] && challengeTable('Master', true, false).colors[0]);
  });

  test(world.name + ' speaks in its own words and leaves the rest alone', () => {
    for (const [source, wording] of Object.entries(world.wording)) assert.equal(t(source), wording);
    assert.equal(t('Resume saved game'), 'Resume saved game');
  });

  test(world.name + ' draws a well-formed table, balls, cue, postcards and emblems', async () => {
    const flat = world.paint.style === 'flat';
    const states = [
      { snooker: false, tableStyle: 'Club Green' }, { snooker: true, tableStyle: 'Burgundy Lounge' },
      ...cities.flatMap(city => [0, 4, 9].map(stage => ({ snooker: stage === 4, tableStyle: 'Club Green', venue: careerTable(city.id, stage, stage === 4) }))),
    ];
    for (const state of states) {
      const canvas = fakeCanvas();
      paintTable(canvas.context, state);
      if (flat) {
        assert.ok(!canvas.log.some(([name]) => name === 'createPattern'), 'no grain or weave on a flat table');
        const holes = canvas.log.filter(entry => entry[0] === 'fill' && entry.at(-2) === world.paint.pocket);
        assert.ok(holes.length >= pockets.length, 'all six pockets are drawn');
      } else assert.ok(canvas.log.some(([name]) => name === 'createConicGradient'), 'pockets sit in turned metal');
    }
    for (let ball = 0; ball < 22; ball++) {
      const drawing = ballArtwork(ball, ball > 15, true);
      wellFormed(drawing, 'ball ' + ball);
      if (flat) assert.doesNotMatch(drawing, /Gradient|filter/, 'flat balls use no gradients');
    }
    // Stripes and numbers roll with the ball: the renderer finds them by class.
    assert.match(ballArtwork(11), /class="sv-ball-caps"/);
    assert.match(ballArtwork(11), /class="sv-ball-mark"/);
    // The table leans each ball's shadow and shine with the lamp: it finds them by class.
    for (const ball of [0, 3, 11, 18]) {
      assert.match(ballArtwork(ball, ball > 15, true), /class="sv-ball-shadow"/);
      assert.match(ballArtwork(ball, ball > 15, true), /class="sv-ball-gloss"/);
    }
    for (const cue of ['Carbon Black', 'Classic Maple', 'Rosewood', 'unknown']) wellFormed(cueArtwork(cue, true), 'the ' + cue + ' cue');
    const { cueCard } = await loadSource('cue-card'), { careerCues } = await loadSource('career');
    for (const cue of careerCues) wellFormed(cueCard(cue), 'the picture of ' + cue.id);
    const { challengeCard } = await loadSource('table-card'), { challenges } = await loadSource('challenges'), { challengeTable } = await loadSource('table-finishes'), { opponentArt } = await loadSource('mode-art');
    for (const challenge of challenges) wellFormed(challengeCard(challenge, challengeTable(challenge.tier, Boolean(challenge.timeLimit), challenge.game === 'snooker')), 'the picture of ' + challenge.id);
    for (let level = 0; level < 5; level++) wellFormed(opponentArt(level, id, 'o'), 'opponent ' + level);
    assert.deepEqual(Object.keys(art.cityArt), cities.map(city => city.id));
    for (const [town, drawing] of Object.entries(art.cityArt)) wellFormed(drawing, 'the ' + town + ' postcard');
    wellFormed(art.sprite, 'the emblems');
    // Each emblem replaces the club's symbol of the same id in index.html.
    const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    for (const [, symbol] of art.sprite.matchAll(/<symbol id="([\w-]+)"/g)) assert.ok(page.includes('<symbol id="' + symbol + '"'), symbol + ' exists in the page sprite');
    await readFile(new URL('../public/' + world.logo + '.svg', import.meta.url));
  });
}
