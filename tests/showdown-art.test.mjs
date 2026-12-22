import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { bossFace, bossPortrait, powerIcon, showdownKeyArt, specialIcon } = await loadSource('showdown-art');
const worlds = ['premium', 'cartoon', 'neon', 'arena'];
const seats = [0, 1, 2, 3, 4];
const powers = ['thunder', 'magnet', 'shockwave'];
const specials = ['gold', 'heart', 'bomb'];

/** Every drawing there is, by name, all under one uid. */
const gallery = uid => [
  ...worlds.flatMap(world => [
    ...seats.flatMap(boss => [[`${world} ${boss} portrait`, bossPortrait(world, boss, uid + world), '0 0 240 280'], [`${world} ${boss} face`, bossFace(world, boss, uid + world), '0 0 100 100']]),
    [world + ' key art', showdownKeyArt(world, uid + world), '0 0 640 300'],
  ]),
  ...powers.map(power => [power, powerIcon(power, uid), '0 0 48 48']),
  ...specials.map(kind => [kind, specialIcon(kind, uid), '0 0 48 48']),
];

test('Every drawing is one well-formed, decorative svg', () => {
  for (const [name, svg, box] of gallery('a')) {
    const open = [];
    for (const [tag, closing, element, attributes, alone] of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<>]*")*)\s*(\/?)>/g)) {
      if (closing) assert.equal(open.pop(), element, `${name}: ${tag} closes the last open tag`);
      else if (!alone) open.push(element);
      const names = [...attributes.matchAll(/([\w:-]+)="/g)].map(match => match[1]);
      assert.equal(new Set(names).size, names.length, `${name}: ${tag} repeats an attribute`);
    }
    assert.deepEqual(open, [], name + ' closes every tag');
    // Whatever is left once the tags are gone is text or a broken tag, and there should be neither.
    assert.equal(svg.replace(/<\/?[a-zA-Z]+(?:\s+[\w:-]+="[^"<>]*")*\s*\/?>/g, ''), '', name + ' holds nothing but tags');
    assert.match(svg, new RegExp(`^<svg [^>]*viewBox="${box}"[^>]*aria-hidden="true"`), name);
    assert.doesNotMatch(svg, /NaN|undefined|null|Infinity|\[object/, name);
    for (const [d] of svg.matchAll(/ d="[^"]*"/g)) assert.match(d, /^ d="M[-\d.\sMmLlHhVvCcSsQqTtAaZz,]+"$/, name + ' has only path commands');
  }
});

test('Paints belong to one drawing: ids are unique on a page and every reference is met', () => {
  const page = [...gallery('one'), ...gallery('two')];
  const seen = new Set();
  for (const [name, svg] of page) {
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    for (const id of ids) {
      assert.ok(!seen.has(id), `${name}: ${id} is already on the page`);
      seen.add(id);
    }
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), `${name}: ${id} is drawn from its own svg`);
  }
  assert.equal(bossPortrait('arena', 2, 'x'), bossPortrait('arena', 2, 'x'), 'the same portrait every time');
});

test('Twenty champions, twenty faces', () => {
  const portraits = worlds.flatMap(world => seats.map(boss => bossPortrait(world, boss, 'x')));
  assert.equal(new Set(portraits).size, 20);
  assert.equal(new Set(worlds.map(world => showdownKeyArt(world, 'x'))).size, 4);
  assert.match(showdownKeyArt('neon', 'x'), /preserveAspectRatio="xMidYMid slice"/);
  for (const svg of portraits) assert.ok(svg.length < 40000, 'light enough to put five on a page');
});

test('An unknown world, boss, power or ball still gets a picture', () => {
  assert.equal(bossPortrait('atlantis', 1, 'x'), bossPortrait('premium', 1, 'x'));
  assert.equal(showdownKeyArt('toString', 'x'), showdownKeyArt('premium', 'x'));
  assert.equal(bossPortrait('neon', 9, 'x'), bossPortrait('neon', 4, 'x'));
  assert.equal(bossFace('arena', -3, 'x'), bossFace('arena', 0, 'x'));
  assert.equal(bossFace('cartoon', NaN, 'x'), bossFace('cartoon', 0, 'x'));
  assert.equal(bossFace('cartoon', 1.7, 'x'), bossFace('cartoon', 1, 'x'));
  assert.match(powerIcon('laser', 'x'), /^<svg .*<\/svg>$/);
  assert.match(specialIcon('ghost', 'x'), /^<svg .*<\/svg>$/);
});

test('The arcade keeps its promise: no pure black or white, nothing fully saturated', () => {
  for (const svg of [...seats.map(boss => bossPortrait('neon', boss, 'x')), showdownKeyArt('neon', 'x')]) {
    for (const [, short, long] of svg.matchAll(/="#(?:([0-9a-f]{3})|([0-9a-f]{6}))"/g)) {
      const hex = long ?? [...short].map(digit => digit + digit).join('');
      const channels = [0, 2, 4].map(at => parseInt(hex.slice(at, at + 2), 16)), max = Math.max(...channels), min = Math.min(...channels);
      assert.ok(max > 4 && min < 251, hex + ' is neither pure black nor pure white');
      assert.ok(!(max > 200 && min < 40), hex + ' is cut with grey');
    }
  }
});
