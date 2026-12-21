// The world registry: every world is complete, and the club keeps everything it had before the worlds existed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';
import { createCircuit, playerIdFor } from '../server/circuit.mjs';

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};

const { experience, experienceChosen, experiences, rememberExperience, worldKey } = await loadSource('experience');
const { world, worlds } = await loadSource('worlds');
const { cities } = await loadSource('circuit');
const { careerProgress, finishCareerStage, worldStanding } = await loadSource('career');
const finnish = JSON.parse(await readFile(new URL('../src/locales/fi.json', import.meta.url), 'utf8'));

test('a player from before the worlds existed continues in the club with the original storage names', () => {
  assert.equal(experience, 'premium');
  assert.equal(world.id, 'premium');
  assert.equal(experienceChosen(), false);
  assert.equal(worldKey('billiard-career-v1'), 'billiard-career-v1');
  assert.equal(worldKey('billiard-career-v1', 'cartoon'), 'cartoon:billiard-career-v1');
  assert.deepEqual(cities.map(city => city.id), ['helsinki', 'stockholm', 'copenhagen', 'berlin', 'london']);
  finishCareerStage(cities[0], 0, 'opening', true);
  assert.ok(storage.has('billiard-career-v1'));
  assert.equal(careerProgress('pool').coins, 75);
  // The other world's door shows nothing of this progress.
  assert.deepEqual(worldStanding('cartoon'), { cleared: 0, coins: 0, rank: 'Rookie' });
  assert.deepEqual(worldStanding('premium'), { cleared: 1, coins: 75, rank: 'Rookie' });
  assert.ok(rememberExperience('cartoon'));
  assert.equal(experienceChosen(), true);
  // The choice takes effect on the next load, never under a running page.
  assert.equal(experience, 'premium');
});

test('every world is complete: towns, finals, halls, finishes, themes and words', () => {
  assert.deepEqual(Object.keys(worlds), [...experiences]);
  const everyTown = new Set();
  for (const [id, entry] of Object.entries(worlds)) {
    assert.equal(entry.id, id);
    assert.ok(entry.themes.length > 0 && /^#[0-9a-f]{6}$/.test(entry.chrome) && /^#[0-9a-f]{6}$/.test(entry.paint.stage));
    assert.equal(new Set(entry.themes.map(theme => theme.value)).size, entry.themes.length, id + ' themes build on different bases');
    assert.equal(entry.cities.length, 5);
    assert.equal(entry.cities.filter(city => !city.requires).length, 1, id + ' has one opening town');
    entry.cities.forEach((city, index) => {
      assert.ok(!everyTown.has(city.id), city.id + ' belongs to one world only: town ids are the online queues');
      everyTown.add(city.id);
      assert.equal(city.level, index + 1);
      assert.equal(city.requires, entry.cities[index - 1]?.id);
      assert.ok(entry.finals[city.id]?.champion, city.id + ' has a champion');
      assert.ok(entry.finishes.cities[city.id] && entry.finishes.venues[city.id], city.id + ' has a hall and a finish');
    });
    const { championship, finalCloths, standard, overhead } = entry.finishes;
    assert.ok(entry.cities.some(city => city.id === championship.grandFinal));
    assert.equal(entry.cities.filter(city => entry.finals[city.id].fullFrames).length, 1, id + ' decides one title over full frames');
    for (const city of entry.cities) if (city.id !== championship.grandFinal) assert.ok(finalCloths[city.id], city.id + ' has a snooker final cloth');
    // The three house cloths are engine ids shared by every world.
    assert.deepEqual(Object.keys(standard), ['Club Green', 'Tournament Blue', 'Burgundy Lounge']);
    assert.deepEqual(Object.keys(overhead), Object.keys(standard));
    assert.deepEqual(Object.keys(entry.finishes.challenges), ['Rookie', 'Pro', 'Master']);
  }
});

test('everything every world says has a Finnish translation', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const entry of Object.values(worlds)) {
    const seasons = entry.seasons ?? [];
    const spoken = [
      entry.name, entry.tagline,
      ...Object.values(entry.wording),
      ...entry.themes.map(theme => theme.name),
      ...entry.cities.flatMap(city => [city.name, city.country]),
      ...Object.values(entry.finals).flatMap(final => [final.title, final.title.replace(' Final', ''), final.twist]),
      ...Object.values(entry.finishes.cities).map(finish => finish.name),
      ...seasons.flatMap(season => [season.name, season.cloth.id, ...Object.values(season.wording)]),
      // What its door on the gate and its loading screen say.
      ...[...page.matchAll(new RegExp('data-world="' + entry.id + '" data-cta="([^"]+)"', 'g'))].map(match => match[1]),
    ];
    assert.deepEqual(spoken.filter(text => !Object.prototype.hasOwnProperty.call(finnish, text)), [], entry.id);
    // A world, or a season, rewords strings the engine already has: placeholders must survive.
    for (const wording of [entry.wording, ...seasons.map(season => season.wording)]) {
      for (const [source, said] of Object.entries(wording)) {
        assert.deepEqual(said.match(/\{\w+\}/g) ?? [], source.match(/\{\w+\}/g) ?? [], 'placeholders survive rewording: ' + source);
      }
    }
    assert.ok(page.includes('class="world-door" type="button" data-world="' + entry.id + '"'), entry.id + ' has a door on the gate');
    assert.ok(page.includes('#cueLoader[data-world="' + entry.id + '"]') || entry.id === 'premium', entry.id + ' has its own loading screen');
  }
});

test('the online circuit opens the first town of every world and keeps their ladders apart', () => {
  const circuit = createCircuit();
  const host = playerIdFor('a'.repeat(64)), guest = playerIdFor('b'.repeat(64));
  for (const entry of Object.values(worlds)) {
    assert.equal(circuit.canEnter(host, entry.cities[0].id), true);
    assert.equal(circuit.canEnter(host, entry.cities[1].id), false);
  }
  circuit.finish({ hostId: host, guestId: guest, city: 'sunnybay' }, 0);
  assert.equal(circuit.canEnter(host, 'jungle'), true);
  assert.equal(circuit.canEnter(host, 'stockholm'), false);
});

test('the gate, the chips and the marks follow one order and one set of colours', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const gateCss = await readFile(new URL('../src/gate.css', import.meta.url), 'utf8');
  const { markedWorlds, stepDoor } = await loadSource('world-mark');
  // One order everywhere: the doors, the dots, the keys.
  assert.deepEqual([...page.matchAll(/data-world="(\w+)" data-cta/g)].map(match => match[1]), [...experiences]);
  assert.deepEqual(markedWorlds, [...experiences], 'every world has a mark');
  for (const id of ['worldChip', 'gameWorld', 'menuSwitchWorld', 'worldGateClose', 'worldGateConfirm']) {
    assert.equal(page.split('id="' + id + '"').length - 1, 1, id + ' appears once');
  }
  assert.ok((page.match(/data-world-chip[\s>]/g) ?? []).length >= 3, 'the header, the HUD and the town picker carry a world chip');
  // The dots never look like doors to the scrapers above.
  assert.doesNotMatch(page, /world-gate__dot[^>]*data-world=/);
  for (const id of experiences) {
    const block = gateCss.match(new RegExp('/\\* @tokens gate' + id + ' \\*/([^{]*)\\{([^}]*)\\}'));
    assert.ok(block, id + ' has a token block');
    assert.ok(block[1].includes('[data-world-mark="' + id + '"]'), id + ' dresses its chips and marks');
    assert.match(block[2], /--mark-edge:\s*#[0-9a-f]{6};/i, id + ' outlines its mark');
  }
  assert.equal(stepDoor(0, 'right', experiences.length), 1);
});
