// The engine running inside Pro Arena.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';
import { worldSuite } from './world-suite.mjs';

await worldSuite('arena');

test('Pro Arena tables are lit like the club\'s but lacquered, and snooker is played on green', async () => {
  const { world } = await loadSource('worlds');
  const { tableFinish } = await loadSource('table-finishes');
  assert.deepEqual({ style: world.paint.style, grain: world.paint.grain }, { style: 'realistic', grain: false });
  const [r, g, b] = [1, 3, 5].map(at => parseInt(tableFinish('Club Green', true)[0].slice(at, at + 2), 16));
  assert.ok(g > r && g > b);
});
