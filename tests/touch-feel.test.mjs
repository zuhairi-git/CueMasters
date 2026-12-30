import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadSource } from './load-source.mjs';

// A phone that remembers its settings and records every buzz it is asked for.
const stored = new Map([['cue-master-pull', 'quick']]);
const buzzes = [];
globalThis.localStorage = { getItem: key => stored.get(key) ?? null, setItem: (key, value) => { stored.set(key, value); } };
globalThis.document = { hidden: false };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate: pattern => { buzzes.push(pattern); return true; } } });

const { haptic, hapticPattern, hapticsEnabled, hapticsSupported, pullDistance, pullDistances, pullSensitivity, setHaptics, setPullSensitivity } = await loadSource('touch-feel');

test('every cue is short, and a harder shot buzzes longer than a soft one', () => {
  for (const kind of ['tap', 'shot', 'pot', 'foul', 'win']) {
    const pattern = hapticPattern(kind);
    assert.ok(pattern.length % 2 === 1, kind + ' ends on a buzz, not a pause');
    assert.ok(pattern.every(part => Number.isInteger(part) && part > 0), kind + ' uses whole milliseconds');
    assert.ok(pattern.reduce((sum, part) => sum + part, 0) <= 300, kind + ' stays subtle');
  }
  assert.ok(hapticPattern('tap')[0] < hapticPattern('shot', 0)[0]);
  assert.ok(hapticPattern('shot', 0.2)[0] < hapticPattern('shot', 1)[0]);
  assert.deepEqual(hapticPattern('shot', 7), hapticPattern('shot', 1), 'strength is clamped');
  assert.deepEqual(hapticPattern('shot', Number.NaN), hapticPattern('shot', 0));
});

test('vibration is on by default, can be turned off, and the choice is remembered', () => {
  assert.equal(hapticsSupported(), true);
  assert.equal(hapticsEnabled(), true);
  haptic('pot');
  assert.deepEqual(buzzes.pop(), hapticPattern('pot'));

  setHaptics(false);
  assert.equal(stored.get('cue-master-haptics'), 'off');
  haptic('foul');
  assert.equal(buzzes.length, 0, 'nothing buzzes while it is off');

  setHaptics(true);
  assert.equal(stored.get('cue-master-haptics'), 'on');
  document.hidden = true;
  haptic('win');
  assert.equal(buzzes.length, 0, 'nor while the game is in the background');
  document.hidden = false;
});

test('a phone without a vibration motor the browser can reach is simply silent', () => {
  const real = navigator.vibrate;
  delete navigator.vibrate;
  assert.equal(hapticsSupported(), false);
  assert.doesNotThrow(() => haptic('shot', 1));
  navigator.vibrate = () => { throw new Error('blocked'); };
  assert.doesNotThrow(() => haptic('shot', 1));
  navigator.vibrate = real;
});

test('pull-back sensitivity is restored, changes the drag for a full shot, and falls back to standard', () => {
  assert.equal(pullSensitivity(), 'quick', 'the saved choice is restored');
  assert.equal(pullDistance(), pullDistances.quick);
  assert.ok(pullDistances.relaxed > pullDistances.standard && pullDistances.standard > pullDistances.quick);
  assert.equal(pullDistances.standard, 110, 'standard keeps the distance the game has always used');

  setPullSensitivity('relaxed');
  assert.equal(pullDistance(), pullDistances.relaxed);
  assert.equal(stored.get('cue-master-pull'), 'relaxed');

  setPullSensitivity('toString');
  assert.equal(pullSensitivity(), 'standard');
  assert.equal(stored.get('cue-master-pull'), 'standard');
});

test('a finger that was let go unheard does not keep the controls waiting', async () => {
  const { firstFinger } = await loadSource('touch-feel');
  assert.equal(firstFinger({ pointerType: 'touch', isPrimary: true }), true);
  assert.equal(firstFinger({ pointerType: 'touch', isPrimary: false }), false, 'a second finger says nothing about the first');
  assert.equal(firstFinger({ pointerType: 'mouse', isPrimary: true }), false);
  const main = (await readFile(new URL('../src/main.ts', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
  // Heard before any control is, and before a dialog can stop it.
  assert.match(main, /window\.addEventListener\('pointerdown', event => \{\n  const holding = strokePointer !== undefined \|\| aimPointer !== undefined[^\n]*\n  if \(holding && firstFinger\(event\)\) cancelGestures\(\);\n\}, true\);/);
  assert.match(main, /if \(stroke\.disabled && strokePointer !== undefined \|\| fineAim\.disabled && fineAimHeld\) cancelGestures\(\);/);
  const cancel = main.slice(main.indexOf('function cancelGestures()'), main.indexOf('window.addEventListener(\'pointerdown\''));
  for (const act of ['clearStroke()', 'stopFineAimStep()', 'endPanDrag()', 'tablePointers.clear()', 'fineAimHeld = false']) assert.ok(cancel.includes(act), act);
});
