// The engine running inside Neon Arcade.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';
import { worldSuite } from './world-suite.mjs';

await worldSuite('neon');

test('Neon Arcade is drawn to rest the eyes: hairlines, no pure black or white, no saturated fills', async () => {
  const { world } = await loadSource('worlds');
  const { ballArtwork } = await loadSource('svg-ball');
  assert.equal(world.paint.style, 'flat');
  assert.ok(world.paint.weight <= .6, 'outlines are hairlines');
  assert.match(ballArtwork(8), /stroke="#bfeaf2"/);
  const channels = color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));
  const colours = JSON.stringify([world.paint, world.finishes]).match(/#[0-9a-f]{6}/g);
  for (const colour of colours) {
    const [r, g, b] = channels(colour), max = Math.max(r, g, b), min = Math.min(r, g, b);
    assert.ok(max > 4 && min < 251, colour + ' is neither pure black nor pure white');
    // Fully saturated colour at full brightness is what makes neon tiring: every colour here is cut with grey.
    assert.ok(!(max > 200 && min < 40), colour + ' is too saturated for this world');
  }
  // Cloths stay dark so the balls carry the colour.
  for (const [felt] of Object.values(world.finishes.standard)) assert.ok(Math.max(...channels(felt)) < 130, felt + ' is a dark cloth');
});
