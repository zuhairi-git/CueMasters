// The 3D cities (src/cities) and their still pictures: every city of every world has both, each city builds
// into something that can be drawn, and the pictures stay small enough to ship.
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';
import { cityModels } from '../src/cities/index.js';
import { loadSource } from './load-source.mjs';

const worlds = await Promise.all(['premium', 'arena', 'cartoon', 'neon'].map(async id => (await loadSource('world-' + id))[id]));
const ids = worlds.flatMap(world => world.cities.map(city => city.id));
const still = id => new URL('../src/cities/stills/' + id + '.webp', import.meta.url);

test('every city of every world has a 3D model, and there are no others', () => {
  assert.deepEqual(Object.keys(cityModels).sort(), [...ids].sort());
});

test('every city has a picture for its card, two to one and light to download', async () => {
  let total = 0;
  for (const id of ids) {
    const file = await readFile(still(id));
    assert.equal(file.toString('latin1', 0, 4) + file.toString('latin1', 8, 15), 'RIFFWEBPVP8', id);
    assert.deepEqual([file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff], [1280, 640], id);
    const { size } = await stat(still(id));
    assert.ok(size < 160_000, id + ' weighs ' + size);
    total += size;
  }
  assert.ok(total < 1_600_000, 'the pictures weigh ' + total);
});

for (const id of ids) test(id + ' builds into a city that can be drawn', async () => {
  const city = await cityModels[id]();
  const sizes = [['city', city.mesh], ['glow', city.glow], ...[...(city.parts ?? []), ...(city.glowParts ?? [])].map((part, index) => ['part ' + index, part.mesh])];
  let triangles = 0;
  for (const [name, mesh] of sizes) {
    if (!mesh?.n) continue;
    const data = mesh.data();
    assert.equal(data.length % 48, 0, name + ': whole triangles of 16 numbers a corner');
    assert.ok(data.every(Number.isFinite), name + ': a number is missing');
    triangles += data.length / 48;
  }
  assert.ok(triangles > 5_000, 'only ' + triangles + ' triangles');
  assert.ok(triangles < 170_000, triangles + ' triangles are too many for a phone');
  assert.ok((city.sprites ?? []).every(Number.isFinite), 'sprites');
  // What moves, over the flight in and a while after it.
  for (const time of [0, 3, city.arrive, 40]) {
    for (const part of [...(city.parts ?? []), ...(city.glowParts ?? [])]) {
      const placed = part.at(time + 20, time);
      for (const matrix of Array.isArray(placed) ? placed : [placed]) if (matrix) assert.ok(matrix.length === 16 && [...matrix].every(Number.isFinite), 'a moving part is nowhere at ' + time);
    }
    const frame = city.frame?.(time + 20, time, 1) ?? {};
    assert.ok([...(frame.sprites ?? [])].every(Number.isFinite), 'moving lights at ' + time);
  }
  assert.ok(city.arrive >= 4 && city.arrive <= 7);
  assert.equal(city.cam.target.length, 3);
  assert.ok(city.fireworks, 'a cup won here needs its fireworks');
});

test('leaving a city page always puts its scene away', async () => {
  const home = await readFile(new URL('../src/home.ts', import.meta.url), 'utf8');
  const bodyOf = name => home.slice(home.indexOf('function ' + name + '(')).split(/\n {4}\}\r?\n/)[0];
  assert.match(bodyOf('showStages'), /openCity\(city\.id\)/);
  for (const name of ['showMainScreen', 'showSetup', 'showShop', 'showProfile', 'showLadder']) assert.match(bodyOf(name), /leaveCity\(\)/, name);
  assert.match(home, /cityScene\.dispose\(\)/);
});
