import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { createLayout, layoutFor, phoneLandscapeQuery, phonePortraitQuery } = await loadSource('layout');

// A stand-in for window.matchMedia that answers from a screen size. As in a browser, `matches` is live and
// every list whose answer changed fires its own change event.
function screen(width, height) {
  const lists = [];
  const evaluate = query => query === phonePortraitQuery ? device.width <= 600
    : query === phoneLandscapeQuery ? device.width > device.height && device.height <= 520 : false;
  const device = {
    width, height,
    match(query) {
      const list = { query, was: evaluate(query), get matches() { return evaluate(query); }, listeners: [], addEventListener(type, listener) { assert.equal(type, 'change'); this.listeners.push(listener); } };
      lists.push(list);
      return list;
    },
    turn(nextWidth, nextHeight) {
      Object.assign(device, { width: nextWidth, height: nextHeight });
      for (const list of lists) {
        const matches = evaluate(list.query);
        if (matches === list.was) continue;
        list.was = matches;
        for (const listener of list.listeners) listener();
      }
    },
  };
  return device;
}

test('phones get their own HUD upright and sideways; everything else is wide', () => {
  for (const [w, h, expected] of [
    [390, 844, 'phone-portrait'], [360, 740, 'phone-portrait'], [600, 960, 'phone-portrait'],
    [844, 390, 'phone-landscape'], [667, 375, 'phone-landscape'], [932, 430, 'phone-landscape'], [640, 360, 'phone-landscape'],
    [1024, 768, 'wide'], [1440, 900, 'wide'], [820, 1180, 'wide'], [1920, 1080, 'wide'],
  ]) {
    const device = screen(w, h);
    assert.equal(createLayout(query => device.match(query)).current(), expected, w + 'x' + h);
  }
  // A narrow window is a phone upright whatever its shape, exactly as the (max-width: 600px) styles say.
  assert.equal(layoutFor(true, true), 'phone-portrait');
  assert.equal(layoutFor(false, true), 'phone-landscape');
  assert.equal(layoutFor(false, false), 'wide');
});

test('turning the phone stamps html[data-layout] and reports each change once', () => {
  const device = screen(390, 844);
  const root = { dataset: {} };
  const layout = createLayout(query => device.match(query), root);
  assert.equal(root.dataset.layout, 'phone-portrait');
  const seen = [];
  const stop = layout.onChange((next, previous) => seen.push(previous + '>' + next));
  // Both queries flip in one turn; listeners still hear about it once.
  device.turn(844, 390);
  assert.equal(root.dataset.layout, 'phone-landscape');
  assert.equal(layout.current(), 'phone-landscape');
  device.turn(844, 400);
  device.turn(1280, 800);
  assert.equal(root.dataset.layout, 'wide');
  assert.deepEqual(seen, ['phone-portrait>phone-landscape', 'phone-landscape>wide']);
  stop();
  device.turn(390, 844);
  assert.equal(root.dataset.layout, 'phone-portrait');
  assert.equal(seen.length, 2);
});

test('without matchMedia or a document (tests, old engines) the layout is wide and nothing throws', async () => {
  assert.equal(createLayout(undefined).current(), 'wide');
  const { hudLayout, isPhoneLayout } = await loadSource('layout');
  const saved = globalThis.matchMedia;
  globalThis.matchMedia = query => ({ matches: query === phoneLandscapeQuery, addEventListener() {} });
  try {
    assert.equal(hudLayout(), 'phone-landscape');
    assert.equal(isPhoneLayout(), true);
  } finally {
    if (saved === undefined) delete globalThis.matchMedia;
    else globalThis.matchMedia = saved;
  }
});
