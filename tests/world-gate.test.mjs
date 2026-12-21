// The world gate's carousel keys: a row with two ends, walked the same way by arrows, a TV remote and Home/End.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { stepDoor, worldMarkMarkup, markedWorlds } = await loadSource('world-mark');

test('stepDoor moves one door at a time and stops at both ends', () => {
  assert.equal(stepDoor(0, 'left', 4), 0);
  assert.equal(stepDoor(0, 'up', 4), 0);
  assert.equal(stepDoor(3, 'right', 4), 3);
  assert.equal(stepDoor(3, 'down', 4), 3);
  assert.equal(stepDoor(1, 'left', 4), 0);
  assert.equal(stepDoor(2, 'up', 4), 1);
  assert.equal(stepDoor(1, 'right', 4), 2);
  assert.equal(stepDoor(2, 'down', 4), 3);
});

test('Home and End jump to the first and last door', () => {
  assert.equal(stepDoor(2, 'home', 4), 0);
  assert.equal(stepDoor(1, 'end', 4), 3);
});

test('stepDoor copes with no focused door and an empty row', () => {
  assert.equal(stepDoor(-1, 'right', 4), 1);
  assert.equal(stepDoor(9, 'left', 4), 2);
  assert.equal(stepDoor(0, 'right', 0), 0);
});

test('a mark is a shape with no colour of its own', () => {
  for (const id of markedWorlds) {
    const markup = worldMarkMarkup(id);
    assert.match(markup, /^<svg class="world-mark"[^>]*aria-hidden="true"/);
    assert.doesNotMatch(markup, /#[0-9a-f]{3,6}|fill="(?!none)|stroke="/i, id + ' takes its colours from CSS');
  }
  assert.equal(new Set(markedWorlds.map(worldMarkMarkup).map(markup => markup.replace(/data-mark="\w+"/, ''))).size, markedWorlds.length, 'every world has its own shape');
});
