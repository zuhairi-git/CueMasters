// Seasons: a world in costume. Same towns and progress, a new greeting and a cloth on loan.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';
import { enter } from './world-suite.mjs';

// `cue-master-season` previews a season whatever the date, which is also how to see one on a device.
const { storage } = enter('cartoon', { 'cue-master-season': 'winter' });
const { season, seasonKey, seasonOn, seasonWorn, worlds } = await loadSource('worlds');
const { cities } = await loadSource('circuit');
const { seasonCloth, tableFinish, overheadFelt } = await loadSource('table-finishes');
const { careerProgress, finishCareerStage } = await loadSource('career');
const { t } = await loadSource('i18n');

test('seasons start and end on their dates, across the new year too', () => {
  const on = (month, day, year = 2026) => seasonOn(worlds.cartoon, new Date(year, month - 1, day));
  assert.equal(on(7, 1), undefined);
  assert.equal(on(10, 9), undefined);
  assert.deepEqual([on(10, 10).season.id, on(10, 31).season.id, on(11, 2).season.id], ['halloween', 'halloween', 'halloween']);
  assert.equal(on(11, 3), undefined);
  assert.equal(on(11, 30), undefined);
  assert.deepEqual([on(12, 1).season.id, on(12, 31).season.id], ['winter', 'winter']);
  // January belongs to the winter that began the December before, so one choice covers the whole season.
  assert.deepEqual({ id: on(1, 6, 2027).season.id, year: on(1, 6, 2027).year }, { id: 'winter', year: 2026 });
  assert.equal(on(12, 15).year, 2026);
  assert.equal(on(1, 7, 2027), undefined);
  for (const id of ['premium', 'neon', 'arena']) assert.equal(seasonOn(worlds[id], new Date(2026, 11, 25)), undefined, id + ' keeps no seasons');
});

test('a season changes the greeting and lends a cloth, and leaves towns and progress alone', () => {
  assert.equal(season.id, 'winter');
  assert.equal(seasonWorn, true);
  assert.ok(seasonKey.startsWith('cartoon:cue-master-season-winter-'));
  assert.equal(t('Choose your game'), 'Pick your game! Brrr!');
  assert.equal(t('Computer Career'), 'World Tour', 'the rest of the world\'s wording stands');
  assert.deepEqual(cities.map(city => city.id), ['sunnybay', 'jungle', 'canyon', 'summit', 'rocket']);
  assert.equal(seasonCloth.id, 'Frosted Mint');
  assert.deepEqual(tableFinish('Frosted Mint', false), ['#3fb59c', '#2b9078', '#cfe6ff']);
  assert.equal(overheadFelt('Frosted Mint', false), '#3fb59c');
  // Progress made during a season is ordinary Toon Town progress.
  finishCareerStage(cities[0], 0, 'snow-day', true);
  assert.equal(careerProgress('pool').coins, 75);
  assert.ok(storage.has('cartoon:billiard-career-v1'));
});
