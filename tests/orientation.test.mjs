import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { installScreenChoice, isScreenChoice, lockScreen, needsTurn, relockScreen, saveScreenPreference, screenPreference, turnMessage } = await loadSource('orientation');

test('the screen choice is one shared preference that defaults to Auto and survives broken storage', () => {
  const storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  assert.equal(screenPreference(), 'auto');
  saveScreenPreference('landscape');
  // Plain key, not worldKey(): how the phone is held is the same in every world.
  assert.deepEqual([...storage], [['cue-master-orientation', 'landscape']]);
  assert.equal(screenPreference(), 'landscape');
  storage.set('cue-master-orientation', 'sideways');
  assert.equal(screenPreference(), 'auto');
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(screenPreference(), 'auto');
  assert.doesNotThrow(() => saveScreenPreference('portrait'));
  delete globalThis.localStorage;
  assert.equal(isScreenChoice('portrait'), true);
  assert.equal(isScreenChoice('any'), false);
});

test('a fixed choice asks the browser to lock, and a refusal or a missing API is never an error', async () => {
  const calls = [];
  const granting = { lock: async value => { calls.push('lock ' + value); }, unlock: () => calls.push('unlock') };
  assert.equal(await lockScreen('portrait', granting), true);
  assert.equal(await lockScreen('landscape', granting), true);
  assert.equal(await lockScreen('auto', granting), false);
  assert.deepEqual(calls, ['lock portrait', 'lock landscape', 'unlock']);
  // iOS Safari has no lock; desktop browsers reject outside full screen.
  assert.equal(await lockScreen('landscape', {}), false);
  assert.equal(await lockScreen('landscape', undefined), false);
  assert.equal(await lockScreen('portrait', { lock: () => Promise.reject(new DOMException('NotSupportedError')) }), false);
  assert.equal(await lockScreen('auto', { unlock() { throw new Error('not locked'); } }), false);
});

test('the turn-your-phone hint appears only for a fixed choice the screen does not match and cannot lock', () => {
  assert.equal(needsTurn('auto', true, false), false);
  assert.equal(needsTurn('auto', false, false), false);
  assert.equal(needsTurn('landscape', false, false), true);
  assert.equal(needsTurn('landscape', true, false), false);
  assert.equal(needsTurn('portrait', true, false), true);
  assert.equal(needsTurn('portrait', false, false), false);
  // A granted lock turns the screen itself.
  assert.equal(needsTurn('portrait', true, true), false);
  // A desktop window cannot be turned, so a mouse-driven screen never gets the hint.
  assert.equal(needsTurn('landscape', false, false, false), false);
  assert.equal(needsTurn('portrait', true, false, false), false);
  assert.equal(turnMessage('portrait'), 'Turn your phone to play in portrait');
  assert.equal(turnMessage('landscape'), 'Turn your phone to play in landscape');
});

test('a late lock answer cannot hide the hint a newer refusal showed, and leaving full screen asks again', async () => {
  const storage = new Map([['cue-master-orientation', 'landscape']]);
  const documentListeners = {};
  const pending = [];
  Object.assign(globalThis, {
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    // An upright touch phone.
    matchMedia: query => ({ matches: query === '(pointer: coarse)', addEventListener() {} }),
    document: { addEventListener: (type, listener) => { documentListeners[type] = listener; } },
  });
  Object.defineProperty(globalThis, 'screen', { configurable: true, value: { orientation: { lock: () => new Promise((resolve, reject) => pending.push({ resolve, reject })), unlock() {} } } });
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));
  try {
    const hint = { hidden: true };
    const text = { textContent: '' };
    installScreenChoice({ value: '' }, hint, text, {});
    void relockScreen();
    assert.equal(pending.length, 2);
    pending[1].reject(new Error('NotSupportedError'));
    await settle();
    assert.equal(hint.hidden, false);
    assert.equal(text.textContent, 'Turn your phone to play in landscape');
    pending[0].resolve();
    await settle();
    assert.equal(hint.hidden, false, 'the older request settled last and must not count');
    // Entering full screen locks; leaving it drops the lock, so the hint has to come back.
    documentListeners.fullscreenchange();
    pending[2].resolve();
    await settle();
    assert.equal(hint.hidden, true);
    documentListeners.fullscreenchange();
    pending[3].reject(new Error('NotSupportedError'));
    await settle();
    assert.equal(hint.hidden, false);
  } finally {
    delete globalThis.localStorage;
    delete globalThis.matchMedia;
    delete globalThis.document;
    delete globalThis.screen;
  }
});
