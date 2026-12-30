// The engine running inside Toon Town: its own towns, tables, words and storage, with the club's untouched.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeCanvas } from './fake-canvas.mjs';
import { loadSource } from './load-source.mjs';
import { wellFormed } from './world-suite.mjs';

const clubCareer = JSON.stringify({ clears: { helsinki: { 0: 'old' } }, bonuses: {}, coins: 310, points: 10, owned: ['Carbon Black', 'Classic Maple'], equipped: 'Classic Maple' });
const storage = new Map([
  ['cue-master-experience', 'cartoon'],
  // Seasons are tested on their own (world-season.test.mjs): this file must pass on any day of the year.
  ['cue-master-season', 'off'],
  ['billiard-career-v1', clubCareer],
  ['billiard-computer-circuit-v1', JSON.stringify({ helsinki: { wins: 1, losses: 0 } })],
  ['cue-master-challenge-pool-cut', '3'],
]);
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};

const { experience, worldKey } = await loadSource('experience');
const { world } = await loadSource('worlds');
const { cities } = await loadSource('circuit');
const {
  careerCityStatus, careerClears, careerOpening, careerProgress, careerStage, careerStages, careerStageStatus, equipCareerCue, finishCareerStage, worldStanding,
} = await loadSource('career');
const { careerTable, challengeTable, cityFinishes, overheadFelt, tableFinish } = await loadSource('table-finishes');
const { challenges, challengeStars, completeChallenge, gameStars } = await loadSource('challenges');
const { t, translate } = await loadSource('i18n');
const { ballArtwork } = await loadSource('svg-ball');
const { cueArtwork } = await loadSource('svg-cue');

test('everyone in Toon Town stays flat: nobody waits for a sculpture, the robot included', async () => {
  const { avatarMarkup, robotAvatar } = await loadSource('player-avatars'), { bossFace, bossPortrait } = await loadSource('showdown-art');
  const { avatarId, members } = await loadSource('avatar-art');
  for (const markup of [avatarMarkup(robotAvatar), ...members.map((_, member) => avatarMarkup(avatarId(member, member % 6), 'face')), bossFace('cartoon', 1, 'x'), bossPortrait('cartoon', 1, 'x')]) {
    assert.doesNotMatch(markup, /data-person|person-wait/);
    wellFormed(markup, 'a flat person');
  }
});

test('the sculptures of the other worlds change nobody in Toon Town, and its poster lost only the lightning', async () => {
  const { avatarArt, robotAvatar } = await loadSource('avatar-art'), { showdownKeyArt } = await loadSource('showdown-art'), { createHash } = await import('node:crypto');
  const drawings = [...Array.from({ length: 20 }, (_, member) => `member-${member + 1}-tone-3`), robotAvatar].map(id => avatarArt(id, 'cartoon'));
  assert.equal(createHash('md5').update(drawings.join('')).digest('hex'), '345c424e83cf58eefc321481a3f12a4d', 'the first twenty and the robot are drawn as ever');
  const poster = showdownKeyArt('cartoon', 'x');
  assert.match(poster, /cx="488" cy="58" r="8"/, 'the violet ball flies where it flew');
  assert.doesNotMatch(poster, /stroke="#ffe066"/, 'no bolts');
});

test('Toon Town starts from nothing and never touches the club\'s progress', () => {
  assert.equal(experience, 'cartoon');
  assert.equal(world.paint.style, 'flat');
  assert.deepEqual(cities.map(city => city.id), ['sunnybay', 'jungle', 'canyon', 'summit', 'rocket']);
  assert.deepEqual(careerProgress('pool'), { clears: {}, bonuses: {}, coins: 0, points: 0, owned: ['Carbon Black'], equipped: 'Carbon Black' });
  assert.equal(gameStars('pool'), 0);
  // A club win in the old computer circuit must not unlock a toon town.
  assert.equal(careerCityStatus(cities[1], careerProgress('pool')), 'Locked');

  const [sunnybay] = cities;
  assert.match(finishCareerStage(sunnybay, 0, 'toon-opening', true), /\+75/);
  assert.equal(careerClears(sunnybay, careerProgress('pool')), 1);
  assert.equal(careerStageStatus(sunnybay, 1, careerProgress('pool')), 'Unlocked');
  const cut = challenges.find(challenge => challenge.game === 'pool' && challenge.id === 'cut');
  assert.equal(challengeStars(cut), 0);
  assert.ok(completeChallenge(cut, 2));
  assert.equal(challengeStars(cut), 2);
  assert.equal(equipCareerCue('Classic Maple'), false, 'coins earned in the club cannot be spent here');

  assert.equal(storage.get('billiard-career-v1'), clubCareer);
  assert.equal(storage.get('cue-master-challenge-pool-cut'), '3');
  assert.ok(storage.has(worldKey('billiard-career-v1')) && worldKey('billiard-career-v1').startsWith('cartoon:'));
  assert.deepEqual(worldStanding('premium'), { cleared: 1, coins: 310, rank: 'Rookie' });
  assert.deepEqual(worldStanding('cartoon'), { cleared: 1, coins: 75, rank: 'Rookie' });
});

test('every toon town plays the full ladder to its own final on its own tables', () => {
  const last = careerStages.length - 1;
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
      assert.equal(final.sixRed, game === 'snooker' && city.id !== 'rocket');
      assert.equal(careerTable(city.id, last, false).championship, true);
    }
  }
  assert.ok(tables.size >= 40, 'the towns do not share tables');
  assert.deepEqual([0, 1].map(round => careerOpening(cities[2], last, 'pool', round).opener), [1, 0], 'Dusty Dan breaks first');
  assert.equal(new Set(cities.map(city => careerStage(city, last).title)).size, cities.length);
  for (const city of cities) assert.ok(cityFinishes[city.id].name);
  assert.equal(overheadFelt('Club Green', false), tableFinish('Club Green', false)[0]);
  assert.notEqual(overheadFelt('Club Green', true), overheadFelt('Club Green', false));
  assert.ok(challengeTable('Master', true, false).colors[0]);
});

test('Toon Town speaks in its own words', () => {
  assert.equal(t('Computer Career'), 'World Tour');
  assert.equal(t('Carbon Black'), 'Liquorice Stick');
  assert.equal(t('{completed} of {total} cities completed. Win a match to complete a city.', { completed: 1, total: 5 }), '1 of 5 towns completed. Win a match to complete a town.');
  assert.equal(t('Resume saved game'), 'Resume saved game');
  // The gate speaks for both worlds, so it must be able to skip this world's wording.
  assert.equal(translate('Computer Career'), 'Computer Career');
});

test('toon balls and cues are flat paint: one outline and no gradients', () => {
  for (const art of [ballArtwork(0, false, true), ballArtwork(8), ballArtwork(11), ballArtwork(18, true), cueArtwork('Rosewood', true)]) {
    assert.doesNotMatch(art, /Gradient|filter/);
    assert.match(art, /stroke="#1b0f52"/);
  }
  // Stripes and numbers still roll with the ball: the renderer finds them by class.
  assert.match(ballArtwork(11), /class="sv-ball-caps"/);
  assert.match(ballArtwork(11), /class="sv-ball-mark"/);
});

test('the toon table, balls, cue, postcards and emblems are well-formed drawings', async () => {
  const { paintTable } = await loadSource('stage-table');
  const { cityArt, sprite } = await loadSource('art-cartoon');
  const states = [
    { snooker: false, tableStyle: 'Club Green' }, { snooker: true, tableStyle: 'Burgundy Lounge' },
    ...cities.flatMap(city => [0, 4, 9].map(stage => ({ snooker: stage === 4, tableStyle: 'Club Green', venue: careerTable(city.id, stage, stage === 4) }))),
  ];
  for (const state of states) {
    const canvas = fakeCanvas();
    paintTable(canvas.context, state);
    assert.ok(!canvas.log.some(([name]) => /^create(Pattern|RadialGradient)$/.test(name)), 'no club lighting or grain on a toon table');
  }
  for (let ball = 0; ball < 22; ball++) wellFormed(ballArtwork(ball, ball > 15, true), 'toon ball ' + ball);
  for (const cue of ['Carbon Black', 'Classic Maple', 'Rosewood', 'unknown']) wellFormed(cueArtwork(cue, true), 'the ' + cue + ' toon cue');
  const { cueCard } = await loadSource('cue-card'), { careerCues } = await loadSource('career'), { challengeCard } = await loadSource('table-card'), { challenges } = await loadSource('challenges');
  for (const drawing of [...careerCues.map(cueCard), ...challenges.map(challenge => challengeCard(challenge))]) {
    wellFormed(drawing, 'a toon selection card');
    assert.doesNotMatch(drawing, /Gradient|filter/);
  }
  assert.deepEqual(Object.keys(cityArt), cities.map(city => city.id));
  for (const [town, art] of Object.entries(cityArt)) wellFormed(art, 'the ' + town + ' postcard');
  wellFormed(sprite, 'the toon emblems');
  // Each emblem replaces the club's symbol of the same id in index.html.
  const { readFile } = await import('node:fs/promises');
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const [, id] of sprite.matchAll(/<symbol id="([\w-]+)"/g)) assert.ok(page.includes('<symbol id="' + id + '"'), id + ' exists in the page sprite');
  assert.equal(new Set([...sprite.matchAll(/<symbol id="([\w-]+)"/g)].map(match => match[1])).size, 7);
});
