// The settings dialogs are tabbed; these are the pure rules behind the tab keys, the remembered tab
// and the on/off switches.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { tabAfterKey, pickTab, setSwitch } = await loadSource('settings-tabs');

test('arrow keys move along the tab rail and wrap at both ends', () => {
  assert.equal(tabAfterKey(0, 4, 'ArrowDown', true), 1);
  assert.equal(tabAfterKey(3, 4, 'ArrowDown', true), 0);
  assert.equal(tabAfterKey(0, 4, 'ArrowUp', true), 3);
  assert.equal(tabAfterKey(2, 4, 'ArrowUp', true), 1);
  // A rail ignores the cross axis, so left/right stay with the page.
  assert.equal(tabAfterKey(1, 4, 'ArrowRight', true), undefined);
  assert.equal(tabAfterKey(1, 4, 'ArrowLeft', true), undefined);
});

test('a phone held upright moves along the tab strip with left and right', () => {
  assert.equal(tabAfterKey(0, 3, 'ArrowRight', false), 1);
  assert.equal(tabAfterKey(2, 3, 'ArrowRight', false), 0);
  assert.equal(tabAfterKey(0, 3, 'ArrowLeft', false), 2);
  assert.equal(tabAfterKey(1, 3, 'ArrowDown', false), undefined);
});

test('Home and End jump to the first and last tab; other keys and an empty list do nothing', () => {
  assert.equal(tabAfterKey(2, 4, 'Home', true), 0);
  assert.equal(tabAfterKey(0, 4, 'End', false), 3);
  assert.equal(tabAfterKey(1, 4, 'Enter', true), undefined);
  assert.equal(tabAfterKey(1, 4, 'a', false), undefined);
  assert.equal(tabAfterKey(0, 0, 'ArrowDown', true), undefined);
  assert.equal(tabAfterKey(0, 0, 'Home', true), undefined);
});

test('the remembered tab is reopened only while it is still offered', () => {
  assert.equal(pickTab('aim', ['match', 'aim', 'table', 'controls']), 'aim');
  // Controls is not offered on a phone held upright.
  assert.equal(pickTab('controls', ['match', 'aim', 'table']), 'match');
  assert.equal(pickTab(null, ['sound', 'display']), 'sound');
  assert.equal(pickTab('gone', ['sound', 'display']), 'sound');
});

test('a switch states its value in aria-checked and reads off while disabled', () => {
  const stub = () => {
    const attributes = {};
    return { attributes, disabled: false, setAttribute(name, value) { attributes[name] = value; } };
  };
  const on = stub();
  setSwitch(on, true);
  assert.equal(on.attributes['aria-checked'], 'true');
  assert.equal(on.disabled, false);
  const off = stub();
  setSwitch(off, false);
  assert.equal(off.attributes['aria-checked'], 'false');
  const unavailable = stub();
  setSwitch(unavailable, true, true);
  assert.equal(unavailable.attributes['aria-checked'], 'false');
  assert.equal(unavailable.disabled, true);
});
