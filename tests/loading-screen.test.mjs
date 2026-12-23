import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const source = await readFile(new URL('../src/loading-screen.ts', import.meta.url), 'utf8');
const bootstrap = await readFile(new URL('../src/bootstrap.ts', import.meta.url), 'utf8');
globalThis.document = { querySelector: () => null, documentElement: { dataset: {} } };
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { loadSource } = await import('./load-source.mjs');
const { rackBalls, rackSpots } = await loadSource('loading-screen');

test('every game racks its own balls on the loading screen', () => {
  for (const [game, count, middle] of [['pool', 15, 8], ['nineball', 9, 9], ['snooker', 15, 1]]) {
    const balls = rackBalls(game), spots = rackSpots(game);
    assert.equal(balls.length, count);
    assert.equal(spots.length, count);
    if (game !== 'snooker') assert.deepEqual([...balls].sort((a, b) => a - b), Array.from({ length: count }, (_, index) => index + 1));
    const centre = spots.findIndex(spot => spot.x === 0 && Math.abs(spot.y) < .01);
    assert.equal(balls[centre], middle, game + ' has the right ball in the middle');
  }
});

test('the loading screen covers the way to the table, and a failure on it says so', () => {
  for (const name of ['balls', 'title', 'detail', 'label', 'retry']) {
    assert.match(html, new RegExp('class="cue-loader__' + name + '"'));
    assert.ok(source.includes("part('" + name + "')"), name);
  }
  // Painted before the game's code is read, and up until the table has been drawn.
  assert.match(bootstrap, /matchLoader\(matchCard\(\)\);[\s\S]*await match\.painted;[\s\S]*await import\('\.\/main'\);\s*await match\.finish\(tableReady\);/);
  // The lobby is covered until it says it is drawn, on a launch and after the world gate alike.
  assert.match(bootstrap, /await openWorldGate\(\);[^}]*lobbyDrawn = holdLoader\(\);\s*\}\s*await chooseGame\(\(\) => lobbyDrawn\(\)\);/);
  assert.match(bootstrap, /failLoader\(t\('The game could not start\./);
});
