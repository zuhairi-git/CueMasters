// The cast itself: everybody is drawn, very small, in every use, by the same bundle a browser gets. It is drawn into
// plain numbers instead of bytes, because a byte turns a number that is broken into black and says nothing.
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { after, describe, test } from 'node:test';
import { Worker } from 'node:worker_threads';
import { build } from 'esbuild';
import { loadSource } from './load-source.mjs';

const members = Array.from({ length: 24 }, (_, member) => 'member-' + (member + 1));
const rivals = ['premium', 'arena', 'neon'].flatMap(world => [0, 1, 2, 3, 4].map(seat => world + '-' + seat));
const side = 24, tall = 28;

/** The same through the loader of the other tests, which takes its time: it goes on while the rooms draw. */
const source = loadSource('people/cast');
source.catch(() => {});

const { outputFiles: [{ text }] } = await build({
  entryPoints: [new URL('../src/people/cast.ts', import.meta.url).pathname.replace(/^\/(?=\w:)/, '')], bundle: true, write: false, format: 'iife', globalName: 'cast', target: 'es2018', logLevel: 'silent',
});
/** A few drawing rooms: each is handed one list of errands after another, and draws them in turn. */
const rooms = Array.from({ length: Math.min(6, Math.max(1, availableParallelism() >> 1)) }, () => new Worker(`
  const { parentPort, workerData } = require('node:worker_threads');
  const { portrait } = new Function('Uint8ClampedArray', workerData + ';return cast')(Float64Array);
  parentPort.on('message', errands => {
    try { parentPort.postMessage(errands.map(([key, use, preset = 'quick', width = ${side}]) => portrait(key, width, preset, { use }))); }
    catch (error) { parentPort.postMessage(String(error.stack)); }
  });`, { eval: true, workerData: text }));
const free = [...rooms], waiting = [];
async function draw(...errands) {
  const room = free.pop() ?? await new Promise(resolve => { waiting.push(resolve); });
  const pictures = await new Promise(resolve => { room.once('message', resolve); room.postMessage(errands); });
  const next = waiting.shift();
  if (next) next(room); else free.push(room);
  if (typeof pictures === 'string') assert.fail(errands.join(' / ') + ': ' + pictures);
  return pictures;
}

const layers = ['body', 'face', 'blink'];
/** The pixels that differ between two pictures, as a list of their numbers. */
const changed = (a, b) => Array.from({ length: a.data.length / 4 }, (_, i) => i).filter(i => [0, 1, 2, 3].some(c => a.data[i * 4 + c] !== b.data[i * 4 + c]));
const alphas = ({ data }) => data.filter((_, i) => i % 4 === 3);

describe('the cast', { concurrency: true }, () => {
  after(() => Promise.all(rooms.map(room => room.terminate())));

  test('everybody can be drawn in every use: whole, in the right size, before a wall and with eyes that shut', async () => {
    const cast = [...rivals.map(key => [key, ['portrait', 'avatar', 'face']]), ['robot', ['avatar', 'face']], ...members.map((key, i) => [`${key}-tone-${i % 6 + 1}`, ['avatar', 'face']])];
    await Promise.all(cast.map(async ([key, uses]) => {
      const pictures = await draw(...uses.map(use => [key, use]));
      uses.forEach((use, i) => {
        const { body, face, blink, region } = pictures[i], name = key + ' ' + use, height = use === 'portrait' ? tall : side;
        for (const layer of [body, face]) assert.deepEqual([layer.width, layer.height, layer.data.length], [side, height, side * height * 4], name);
        for (const layer of layers) assert.ok(pictures[i][layer].data.every(value => value >= 0 && value <= 255), name + ': a broken number in the ' + layer);
        assert.ok(alphas(body).every(alpha => alpha === 255), name + ': the wall and the body cover every pixel');
        const drawn = alphas(face).filter(alpha => alpha > 0).length / (side * height);
        assert.ok(drawn > .1 && drawn < .95, name + ': the head is a cut-out');
        const [x, y, w, h] = region;
        assert.ok([x, y, w, h].every(Number.isInteger) && x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= side && y + h <= height, name + ': the eyes are on the picture');
        assert.deepEqual([blink.width, blink.height, blink.data.length], [w, h, w * h * 4], name);
        let moved = 0;
        for (let j = 0; j < h; j++) for (let k = 0; k < w * 4; k++) moved = Math.max(moved, Math.abs(blink.data[j * w * 4 + k] - face.data[((y + j) * side + x) * 4 + k]));
        assert.ok(key.startsWith('member-5-') ? moved < 1 : moved > 12, name + ': the eyes shut, unless dark glasses hide them');
      });
    }));
  });

  test('the rivals of a poster are whole figures without a wall, and their cues meet in the light of the clash', async () => {
    const { bouts, clash, cues, figure } = await loadSource('people/poster'), width = 60, high = 50, scale = width / figure.width;
    assert.equal(high, width * figure.height / figure.width);
    await Promise.all(['premium', 'arena', 'neon'].flatMap(world => bouts[world].map(async (seat, side) => {
      const key = world + '-' + seat, [{ body, face, blink, region }, portrait] = await draw([key, 'poster', 'quick', width], [key, 'portrait']);
      assert.deepEqual([body.width, body.height, body.data.length], [width, high, width * high * 4], key);
      assert.ok(body.data.every(value => value >= 0 && value <= 255), key + ': a broken number');
      assert.deepEqual([face.width, face.height, blink.width, blink.height, ...region], [1, 1, 1, 1, 0, 0, 1, 1], key + ': nothing of it moves');
      assert.equal(face.data[3] + blink.data[3], 0);
      /** How solid the picture is round a place on the poster. */
      const at = ([x, y]) => Math.max(...[-1, 0, 1].map(step => body.data[(Math.floor(y * scale) * width + Math.floor((x - figure.left[side]) * scale) + step) * 4 + 3] ?? 0));
      const [foot, tip] = cues[side], along = share => foot.map((from, i) => from + (tip[i] - from) * share);
      for (const place of [along(.55), clash, along(.9)]) assert.ok(at(place) > 120, `${key}: the cue passes ${place}`);
      const share = alphas(body).filter(alpha => alpha > 250).length / (width * high);
      assert.ok(share > .3 && share < .7, key + ': a cut-out');
      for (let x = 0; x < width; x++) assert.equal(body.data[x * 4 + 3], 0, key + ': the hair stays below the edge');
      assert.ok(alphas(portrait.body).every(alpha => alpha === 255), key + ': and the portrait after it is a portrait');
    })));
    await assert.rejects(draw(['premium-0', 'poster']), /No sculpture of premium-0/);
    await assert.rejects(draw(['robot', 'poster']), /No sculpture of robot/);
  });

  test('on a mode card everyone is a cut-out in the right size, empty-handed, and turned to the other', async () => {
    const width = 60, high = 50, keys = [...Array.from({ length: 49 }, (_, i) => `member-${i + 1}-tone-${i % 6 + 1}` + (i % 3 ? '' : '-wear-' + (i % 9 + 2))), 'robot', 'globe'];
    await Promise.all(keys.map(async key => {
      const [{ body, face, blink }] = await draw([key, 'card', 'quick', width]), solid = alphas(body), at = (x, y) => solid[y * width + x];
      assert.deepEqual([body.width, body.height, face.width, blink.width], [width, high, 1, 1], key);
      assert.ok(body.data.every(value => value >= 0 && value <= 255), key + ': a broken number');
      const share = solid.filter(alpha => alpha > 250).length / (width * high);
      assert.ok(share > .2 && share < .7, key + ': ' + share);
      for (let x = 0; x < width; x++) assert.equal(at(x, 0), 0, key + ': no hat is cut off');
      for (let y = 0; y < high * .6; y++) assert.equal(at(0, y) + at(width - 1, y), 0, key + ': nor anything beside the head');
      assert.ok(at(width / 2, Math.round(high * .42)) > 250, key + ': the head is in the middle');
    }));
    const { portrait } = await source;
    for (const [key, use] of [['premium-1', 'card'], ['globe', 'avatar'], ['globe', 'poster']]) assert.throws(() => portrait(key, 24, 'quick', { use }), /No sculpture of/, key + ' has no ' + use);
  });

  test('the same person is the same picture every time, whoever was drawn in between', async () => {
    const fresh = await draw(['member-12-tone-5', 'avatar'], ['member-12-tone-5', 'face']);
    // The second tone wears the shape of the first; the second face is made after somebody else.
    const [, , ...lent] = await draw(['robot', 'face'], ['member-12-tone-2', 'face'], ['member-12-tone-5', 'avatar'], ['member-12-tone-5', 'face']);
    assert.deepEqual(lent.map(({ ms, ...pictures }) => pictures), fresh.map(({ ms, ...pictures }) => pictures));
    const [one, , two] = await draw(['neon-2', 'face', 'fine'], ['premium-3', 'portrait'], ['neon-2', 'face', 'fine']);
    for (const layer of layers) assert.deepEqual(one[layer], two[layer]);
    assert.ok(changed(one.face, (await draw(['neon-2', 'face']))[0].face).length, 'and the finer one is another');
  });

  test('a tone changes the skin and what belongs to it, not the shape, the clothes or the wall', async () => {
    await Promise.all([1, 3, 8, 17].map(async member => {
      const [light, deep] = await draw([`member-${member}-tone-1`, 'avatar', 'quick', 48], [`member-${member}-tone-6`, 'avatar', 'quick', 48]), name = 'member-' + member;
      assert.deepEqual(light.region, deep.region, name);
      for (const layer of layers) assert.deepEqual(alphas(light[layer]), alphas(deep[layer]), name + ': the outline of the ' + layer);
      const head = changed(light.face, deep.face), rest = changed(light.body, deep.body);
      assert.ok(head.length > 48 * 48 * .05, name);
      assert.ok(rest.length < 48 * 48 * .06, `${name}: ${rest.length} pixels of the body change, more than a neck has`);
      for (const [layer, pixels] of [['face', head], ['body', rest]]) {
        const sum = ({ data }, i) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2];
        assert.ok(pixels.filter(i => sum(deep[layer], i) < sum(light[layer], i)).length >= pixels.length * .9, name + ': deeper skin is darker');
      }
    }));
  });

  test('everybody stands from head to foot in each of their ten outfits, whole and without a wall', async () => {
    const everybody = Array.from({ length: 49 }, (_, i) => `member-${i + 1}-tone-${i % 6 + 1}`), width = 24, high = 48;
    await Promise.all(everybody.map(async key => {
      const wears = Array.from({ length: 10 }, (_, i) => `${key}-wear-${i + 1}`), pictures = await draw(...wears.map(wear => [wear, 'figure', 'quick', width]));
      pictures.forEach(({ body, face, blink }, i) => {
        const solid = alphas(body), row = y => solid.slice(y * width, (y + 1) * width).filter(alpha => alpha > 120).length;
        assert.deepEqual([body.width, body.height, face.width, blink.width], [width, high, 1, 1], wears[i]);
        assert.ok(body.data.every(value => value >= 0 && value <= 255), wears[i] + ': a broken number');
        assert.ok(row(8) >= 3 && row(24) >= 8 && row(40) >= 4 && row(46) >= 4, wears[i] + ': a head, a body, legs and shoes');
        for (let y = 0; y < high; y++) assert.equal(solid[y * width] + solid[y * width + width - 1], 0, wears[i] + ': nothing is cut off at the sides');
      });
      for (let i = 0; i < 10; i++) for (let j = 0; j < i; j++) assert.ok(changed(pictures[i].body, pictures[j].body).length > 60, `${wears[i]} and ${wears[j]} are two outfits`);
    }));
  });

  test('a hood always belongs to what is worn with it', async () => {
    const { outfitOf, outfitCount } = await loadSource('people/outfits');
    for (const who of ['hollow-5', 'hollow-7', 'neon-3']) for (let i = 1; i < outfitCount; i++) {
      const { outfit } = outfitOf(who, i), [, cloth] = outfit.coat ?? outfit.top;
      assert.ok(outfit.hood && [cloth.c, cloth.under].includes(outfit.hood), `${who}, outfit ${i + 1}: the hood has the colour of a garment`);
    }
  });

  test('there is a sculpture of every key, and of nobody else', async () => {
    const { has, portrait } = await source;
    for (const key of [...rivals, 'robot', 'globe', ...members.flatMap(key => [1, 2, 3, 4, 5, 6].map(tone => `${key}-tone-${tone}`))]) assert.ok(has(key), key);
    for (const key of ['', 'premium', 'premium-5', 'cartoon-0', 'robot-1', 'member-1', 'member-0-tone-1', 'member-50-tone-1', 'member-1-tone-1-wear-11', 'hollow-10', 'member-1-tone-0', 'member-1-tone-7', 'member-01-tone-1', 'constructor', 'toString-tone-1', '__proto__-tone-1']) {
      assert.equal(has(key), false, key);
      assert.throws(() => portrait(key, side, 'quick', { use: 'avatar' }), /No sculpture of/, key);
    }
  });
});
