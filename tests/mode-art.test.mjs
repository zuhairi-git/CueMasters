import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSource } from './load-source.mjs';
const { modeArt, modeArtIds } = await loadSource('mode-art');
const { experiences } = await loadSource('experience');

const every = experiences.flatMap(world => modeArtIds.map(id => ({ world, id, name: world + ' ' + id, art: modeArt(id, world, 'card-' + id) })));

test('there is a different picture for every mode in every world', () => {
  assert.deepEqual([...modeArtIds].sort(), ['career', 'challenges', 'online', 'rush', 'training']);
  assert.equal(every.length, 20);
  assert.equal(new Set(every.map(scene => scene.art)).size, 20);
});

test('every picture is one well-formed, decorative svg of the card shape', () => {
  for (const { name, art } of every) {
    assert.match(art, /^<svg [^>]*viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice"[^>]*>/, name);
    assert.match(art, /^<svg [^>]*aria-hidden="true"/, name);
    assert.doesNotMatch(art, /NaN|undefined|Infinity|null/, name);
    const open = [];
    // Every tag is quoted properly, closes in order and leaves nothing but tags behind.
    const rest = art.replace(/<(\/?)([a-zA-Z]+)((?: [\w:-]+="[^"<>]*")*)(\/?)>/g, (tag, closing, element, attributes, empty) => {
      const names = [...attributes.matchAll(/ ([\w:-]+)="/g)].map(match => match[1]);
      assert.equal(new Set(names).size, names.length, name + ' repeats an attribute in ' + tag);
      if (closing) assert.equal(open.pop(), element, name);
      else if (!empty) open.push(element);
      return '';
    });
    assert.equal(rest, '', name + ' has text or a broken tag');
    assert.deepEqual(open, [], name);
  }
});

test('path data is made of whole commands', () => {
  const values = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  for (const { name, art } of every) for (const [, d] of art.matchAll(/ d="([^"]+)"/g)) {
    assert.equal(d.replace(/[MLHVCSQTAZ]|-?(?:\d+\.?\d*|\.\d+)|[ ,]/gi, ''), '', name + ': ' + d);
    for (const [, command, data] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const count = (data.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).length, step = values[command.toUpperCase()];
      assert.ok(step ? count && count % step === 0 : count === 0, name + ': ' + command + data);
    }
  }
});

test('ids are unique to the caller\'s uid and every reference is answered', () => {
  for (const { name, id, art } of every) {
    const ids = [...art.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, name);
    assert.ok(ids.every(value => value.startsWith('card-' + id + '-')), name);
    for (const [, used] of art.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(used), name + ' uses ' + used);
  }
  const ids = art => [...art.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  const first = ids(modeArt('rush', 'premium', 'a'));
  assert.ok(ids(modeArt('rush', 'premium', 'b')).every(value => !first.includes(value)));
});

test('the two wide doors say who meets whom: the player and the robot, the player and the world', async () => {
  const { showsPlayer, standIn } = await loadSource('mode-art'), { avatarCutout } = await loadSource('avatar-art'), { standing } = await loadSource('people/poster');
  const you = 'member-7-tone-2-wear-3';
  assert.deepEqual(modeArtIds.filter(showsPlayer).sort(), ['career', 'online']);
  for (const world of experiences) for (const [id, other] of [['career', 'robot'], ['online', 'globe']]) {
    const art = modeArt(id, world, 'x', you), places = [...art.matchAll(/<g data-person="([^"]+)" data-use="card" transform="translate\((\d+) 9\)"><g fill="[^"]+" fill-opacity="[^"]+">/g)];
    if (world === 'cartoon') {
      assert.doesNotMatch(art, /data-person/, 'nobody waits for a sculpture in Toon Town');
      for (const key of [you, other]) assert.ok(art.includes(standIn(key, world, 'x-' + key)), key + ' is drawn at once');
      assert.notEqual(art, modeArt(id, world, 'x', 'member-8-tone-2'), 'and it is the player, not just anybody');
      continue;
    }
    assert.deepEqual(places.map(([, key]) => key).sort(), [you, other].sort(), world + ' ' + id);
    // A phone cuts both sides off the picture and keeps about 76 to 244 of its 320: every head has to be in there.
    const [mine, theirs] = [you, other].map(key => +places.find(place => place[1] === key)[2] + standing.width / 2);
    assert.ok(mine - 30 >= 76 && theirs + 34 <= 244 && theirs - mine > 90, 'the player on the left, the other on the right');
  }
  for (const id of ['challenges', 'training', 'rush']) assert.equal(modeArt(id, 'premium', 'x', you), modeArt(id, 'premium', 'x'), 'the others show nobody');
  for (const world of experiences) for (const key of [you, 'robot', 'globe']) {
    const drawing = standIn(key, world, 'mine'), ids = [...drawing.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    assert.ok(ids.every(id => id.startsWith('mine')), key + ' brings paint of its own');
    for (const [, used] of drawing.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(used), `${world} ${key} uses ${used}`);
    if (key !== 'globe') assert.doesNotMatch(avatarCutout(key, world, 'mine'), /<rect width="100" height="100"/, 'without the wall');
  }
});

test('Neon Arcade stays easy on the eyes', () => {
  for (const { world, name, art } of every) {
    // Pictures sit still in every world.
    assert.doesNotMatch(art, /<animate|<filter|<style/, name);
    if (world !== 'neon') continue;
    for (const [color] of art.matchAll(/#[0-9a-f]{3,8}(?=")/g)) {
      assert.equal(color.length, 7, name + ' ' + color);
      const rgb = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)), high = Math.max(...rgb), low = Math.min(...rgb);
      assert.ok(high > 16 && low < 250, name + ' ' + color + ' is pure black or white');
      assert.ok(high - low < 185, name + ' ' + color + ' is fully saturated');
    }
  }
});
