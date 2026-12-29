import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const light = await loadSource('room-light');
const { premium } = await loadSource('world-premium');
const { arena } = await loadSource('world-arena');

const lamp = [1, 0.93, 0.82], wall = [0.2, 0.17, 0.13], slats = [0.18, 0.12, 0.08];
const view = light.paintPanorama(256, 128, lamp, wall, slats);
const room = (x, y) => [...view.room.subarray((y * 256 + x) * 3, (y * 256 + x) * 3 + 3)];

test('a ball mirrors the lamp above it, the cloth below it and a dim room between', () => {
  assert.deepEqual(room(10, 127).map(value => value.toFixed(3)), lamp.map(value => value.toFixed(3)), 'straight up is the lamp');
  assert.ok(view.cloth[5 * 256 + 40] < view.cloth[50 * 256 + 40], 'the cloth is darkest where the ball stands on it');
  assert.deepEqual(room(40, 20), [0, 0, 0], 'below the ball there is only cloth');
  // The lamp is long: it reaches further along the table (a quarter turn away) than across it.
  const lit = column => Array.from({ length: 128 }, (_, y) => room(column, y)[0]).filter(value => value > 0.9).length;
  assert.ok(lit(192) > lit(128) * 2);
  for (const value of view.room) assert.ok(value >= 0 && value <= 1);
});

test('only the cloth in a reflection changes with the table, and the satin copy keeps the picture', () => {
  const blue = light.tintPanorama(view, [0.1, 0.5, 0.8]), red = light.tintPanorama(view, [0.8, 0.2, 0.2]);
  const at = (pixels, x, y) => [...pixels.subarray((y * 256 + x) * 4, (y * 256 + x) * 4 + 3)];
  assert.ok(at(blue, 40, 50)[2] > at(blue, 40, 50)[0]);
  assert.ok(at(red, 40, 50)[0] > at(red, 40, 50)[2]);
  assert.deepEqual(at(blue, 40, 100), at(red, 40, 100));
  const soft = light.softenPanorama(view, 1), mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.equal(soft.width * soft.height, 64 * 32);
  assert.ok(Math.abs(mean(soft.cloth) - mean(view.cloth)) < 0.02);
  assert.ok(Math.abs(mean(soft.room) - mean(view.room)) < 0.02);
});

test('the floor is lit round the table and dark beneath it', () => {
  const floor = light.floorLight(lamp, 3.6, 3.9), at = (x, y) => floor.pixels[(y * floor.width + x) * 4];
  assert.ok(at(32, 32) < 10, 'the table hides the lamp from the floor under it');
  assert.ok(at(52, 32) > 90, 'a step away from it the lamp is in full view');
  assert.ok(at(63, 0) < at(52, 32), 'and weaker in the corners');
  // Phones on WebGL 1 show a repeating or mipmapped texture of any other size as black.
  for (const { width, height } of [floor, light.ceilingLight(lamp, 3.66), light.wallLight(lamp, 1), light.softenPanorama(view, 1)])
    for (const side of [width, height]) assert.equal(side & (side - 1), 0);
});

test('the shade under a ball is deepest where it stands and gone at its edge', () => {
  const size = 64, shade = light.paintContact(size, 2.8), at = (x, y) => shade[(y * size + x) * 4 + 3];
  assert.ok(at(32, 32) > 170);
  for (let x = 33; x < size; x++) assert.ok(at(x, 32) <= at(x - 1, 32) + 1, 'it only ever fades');
  for (let i = 0; i < size; i++) assert.ok(at(i, 0) + at(0, i) + at(i, size - 1) + at(size - 1, i) === 0, 'no edge to the patch');
  // The lamp hangs along the table, so the shade is a little longer that way.
  assert.ok(at(32, 45) > at(45, 32));
});

/** What Babylon's shader makes of a cloth under the lamp: light and dye, exposure, the ACES curve, back to screen values. */
const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
const setting = pattern => Number(pattern.exec(main)[1]);
const hex = color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16) / 255);
function onScreen(color) {
  const fill = setting(/ambient\.intensity = ([\d.]+)/), key = setting(/lamp\.intensity = ([\d.]+)/), nap = setting(/wool\.emissiveColor = grey\(([\d.]+)\)/);
  const sky = hex(/ambient\.diffuse = Color3\.FromHexString\('(#\w+)'\)/.exec(main)[1]), beam = hex(/lamp\.diffuse = Color3\.FromHexString\('(#\w+)'\)/.exec(main)[1]);
  const [r, g, b] = hex(color).map((dye, c) => (Math.min(1, dye * (sky[c] * fill + beam[c] * key * 0.987) + nap) * 0.93) ** 2.2 * setting(/film\.exposure = ([\d.]+)/));
  const curve = value => (value * (value + 0.0245786) - 0.000090537) / (value * (0.983729 * value + 0.432951) + 0.238081);
  const [x, y, z] = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b].map(curve);
  return [1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z]
    .map(value => Math.max(0, Math.min(1, value)) ** (1 / 2.2));
}
const brightness = ([r, g, b]) => 0.2126 * r ** 2.2 + 0.7152 * g ** 2.2 + 0.0722 * b ** 2.2;
function hue([r, g, b]) {
  return Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI;
}

test('the film response keeps every house cloth as bright as it was dyed, and its hue', () => {
  for (const { id, finishes } of [premium, arena]) for (const [name, [felt]] of Object.entries(finishes.standard)) {
    const seen = onScreen(felt), dyed = hex(felt), change = brightness(seen) / brightness(dyed);
    assert.ok(change > 0.95 && change < 1.45, id + ' ' + name + ' ' + change.toFixed(2));
    const turn = Math.abs((hue(seen) - hue(dyed) + 540) % 360 - 180);
    assert.ok(turn < 8, id + ' ' + name + ' turns ' + turn.toFixed(1) + ' degrees');
  }
});
