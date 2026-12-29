import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource, sourceUrl } from './load-source.mjs';

const { bossFace, bossPortrait, posterRival, powerIcon, showdownKeyArt, specialIcon } = await loadSource('showdown-art');
const { bouts } = await loadSource('people/poster');
const worlds = ['premium', 'cartoon', 'neon', 'arena'];
const seats = [0, 1, 2, 3, 4];
const powers = ['thunder', 'magnet', 'shockwave'];
const specials = ['gold', 'heart', 'bomb'];

const groups = /<g data-person="([^"]+)" data-use="poster">.*?<\/g><\/g><\/g>/g;
/** The poster as a device without sculptures shows it: the painted rivals in the groups of their shadows. */
const fullPoster = (world, uid) => showdownKeyArt(world, uid).replace(groups, (_, key) => `<g>${posterRival(key, uid)}</g>`);
/** Every drawing there is, by name, all under one uid. */
const gallery = uid => [
  ...worlds.flatMap(world => [
    ...seats.flatMap(boss => [[`${world} ${boss} portrait`, bossPortrait(world, boss, uid + world), '0 0 240 280'], [`${world} ${boss} face`, bossFace(world, boss, uid + world), '0 0 100 100']]),
    [world + ' key art', showdownKeyArt(world, uid + world), '0 0 640 300'],
    ...world === 'cartoon' ? [] : [[world + ' key art, painted', fullPoster(world, uid + world + 'p'), '0 0 640 300']],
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

test('Two shadows wait on the poster for the rivals of their world, and only where they are needed are the painted ones made', () => {
  for (const world of worlds) {
    const svg = showdownKeyArt(world, 'x'), found = [...svg.matchAll(groups)].map(([, key]) => key);
    assert.deepEqual(found, world === 'cartoon' ? [] : bouts[world].map(seat => world + '-' + seat));
    if (world === 'cartoon') { assert.doesNotMatch(svg, /data-person/); continue; }
    assert.ok(svg.length < 25000, world + ': the scene alone is light, so the lobby does not wait for it');
    assert.ok(svg.lastIndexOf('data-person') < svg.indexOf('M176 300 236 232H606L666 300Z'), 'they stand behind the table');
    const painted = found.map(key => posterRival(key, 'x'));
    assert.notEqual(painted[0], painted[1]);
    assert.equal(posterRival(found[1], 'y'), painted[1].replaceAll('x-r1', 'y-r1'));
  }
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
  for (const svg of [...seats.map(boss => bossPortrait('neon', boss, 'x')), showdownKeyArt('neon', 'x'), fullPoster('neon', 'x')]) {
    for (const [, short, long] of svg.matchAll(/="#(?:([0-9a-f]{3})|([0-9a-f]{6}))"/g)) {
      const hex = long ?? [...short].map(digit => digit + digit).join('');
      const channels = [0, 2, 4].map(at => parseInt(hex.slice(at, at + 2), 16)), max = Math.max(...channels), min = Math.min(...channels);
      assert.ok(max > 4 && min < 251, hex + ' is neither pure black nor pure white');
      assert.ok(!(max > 200 && min < 40), hex + ' is cut with grey');
    }
  }
});

test('The painted cast is drawn in code and stays cheap: few blurs, kept to their own corner, and no pictures', () => {
  // Every filtered group is a buffer the phone has to fill: a portrait has at most eight, a scoreboard face three.
  const budget = [['portrait', bossPortrait, 8], ['face', bossFace, 3]];
  for (const world of worlds) {
    for (const [what, draw, most] of budget) for (const boss of seats) {
      const svg = draw(world, boss, 'x'), name = `${world} ${boss} ${what}`;
      const filtered = [...svg.matchAll(/ filter="url/g)].length;
      assert.ok(filtered <= (world === 'cartoon' ? 0 : most), `${name} has ${filtered} filtered groups`);
      assert.doesNotMatch(svg, /<image|data:|https?:(?!\/\/www\.w3\.org)/, name + ' borrows no picture');
    }
    for (const svg of [showdownKeyArt(world, 'x'), fullPoster(world, 'x')]) assert.ok([...svg.matchAll(/ filter="url/g)].length <= (world === 'cartoon' ? 0 : 10), world + ' poster');
  }
  for (const [name, svg] of gallery('b')) {
    for (const [filter] of svg.matchAll(/<filter [^>]*>/g)) assert.match(filter, /filterUnits="userSpaceOnUse" x="[-\d.]+" y="[-\d.]+" width="[\d.]+" height="[\d.]+"/, name + ' says how far a filter reaches');
    for (const [, blur] of svg.matchAll(/stdDeviation="([\d.]+)"/g)) assert.ok(+blur <= 3, `${name}: a blur of ${blur} is dear`);
    assert.doesNotMatch(svg, /<animate|<script|<style/, name + ' holds still');
  }
});

test('Light on an edge is a glow, not a wire, and every jaw shades the neck below it', () => {
  for (const world of worlds.filter(world => world !== 'cartoon')) for (const boss of seats) {
    const svg = bossPortrait(world, boss, 'x'), name = `${world} ${boss}`;
    const edges = [...svg.matchAll(/<use href="#[^"]+" stroke-width="([\d.]+)" opacity="([\d.]+)"\/>/g)].map(([, width, opacity]) => [+width, +opacity]);
    assert.ok(edges.length, name + ' has light behind them');
    for (const [width, opacity] of edges) assert.ok(width >= 5 && opacity <= .2, `${name}: an edge ${width} wide at ${opacity} is a line`);
    // The outline of the head is used again, lower and darker, on the neck and collar: all but the one behind a mask.
    const outline = /<g clip-path="url\(#[^)]+\)"><g transform="[^"]+"><use href="(#[^"]+)" fill="#[0-9a-f]{6}" opacity/.exec(svg)?.[1];
    if (`${world} ${boss}` === 'neon 3') assert.equal(outline, undefined);
    else assert.ok(outline && svg.includes(`<use href="${outline}"/></clipPath>`), name + ' has a shaded neck');
  }
});

test('Only the ids differ between two copies of a champion, and chance has no part in it', async () => {
  // A second copy of the module has drawn nothing yet, so it cannot answer from memory.
  const fresh = await import(await sourceUrl('showdown-art') + '#fresh'), luck = Math.random;
  assert.notEqual(fresh.bossPortrait, bossPortrait);
  Math.random = () => assert.fail('a portrait is the same every time');
  try {
    for (const world of worlds) {
      for (const boss of seats) {
        assert.equal(fresh.bossPortrait(world, boss, 'one'), bossPortrait(world, boss, 'one'));
        assert.equal(bossPortrait(world, boss, 'one').replaceAll('one-p', 'two-p'), bossPortrait(world, boss, 'two'));
      }
      assert.equal(fresh.showdownKeyArt(world, 'one'), showdownKeyArt(world, 'one'));
    }
  } finally { Math.random = luck; }
});
