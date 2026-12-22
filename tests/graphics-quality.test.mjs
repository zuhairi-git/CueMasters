import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { createFrameGovernor, detectGraphics, resolveGraphics } = await loadSource('graphics-quality');

const phone = { dpr: 3, pixels: 390 * 844, mobile: true };
const desktop = { dpr: 1, pixels: 1920 * 1080, mobile: false };
/** Feeds the governor a steady frame rate for a number of seconds and returns every level it stepped to. */
function run(governor, fps, seconds) {
  const steps = [];
  for (let frame = 0; frame < fps * seconds; frame++) {
    const level = governor.sample(1000 / fps);
    if (level) steps.push(level);
  }
  return steps;
}

test('auto graphics starts from what the device looks capable of', () => {
  assert.equal(detectGraphics({ ...phone, memory: 8, cores: 8, saveData: true }), 'Low', 'data saver asks for the lightest scene');
  assert.equal(detectGraphics({ ...phone, memory: 2, cores: 8 }), 'Low');
  assert.equal(detectGraphics({ ...desktop, memory: 8, cores: 2 }), 'Low');
  assert.equal(detectGraphics({ ...phone, memory: 4, cores: 8 }), 'Medium');
  assert.equal(detectGraphics({ ...phone, memory: 8, cores: 8 }), 'High', 'phones never start on Ultra');
  assert.equal(detectGraphics({ ...desktop, memory: 4, cores: 8 }), 'Medium');
  assert.equal(detectGraphics({ ...desktop, memory: 8, cores: 8 }), 'High');
  assert.equal(detectGraphics({ ...desktop, memory: 16, cores: 16 }), 'Ultra');
  assert.equal(detectGraphics({ ...desktop, memory: 16, cores: 16, pixels: 3840 * 2160 }), 'High', '4K starts a step lower');
  assert.equal(detectGraphics({ ...desktop, memory: 16, cores: 16, dpr: 2 }), 'High', 'so does a high-density laptop panel');
});

test('browsers that hide memory and core counts get a middle estimate', () => {
  assert.equal(detectGraphics(phone), 'Medium');
  assert.equal(detectGraphics(desktop), 'High');
});

test('a level the player chose always wins over detection', () => {
  const weak = () => ({ ...phone, memory: 1, cores: 2 });
  for (const level of ['Low', 'Medium', 'High', 'Ultra']) assert.equal(resolveGraphics(level, weak), level);
  assert.equal(resolveGraphics('Auto', weak), 'Low');
  assert.equal(resolveGraphics('', () => ({ ...desktop, memory: 16, cores: 16 })), 'Ultra');
});

test('the frame governor steps down only after two slow spells in a row', () => {
  const governor = createFrameGovernor('High');
  assert.deepEqual(run(governor, 30, 4), [], 'one slow spell is not enough');
  assert.deepEqual(run(governor, 60, 4), [], 'and a smooth spell clears it');
  assert.deepEqual(run(governor, 30, 8), ['Medium']);
  assert.equal(governor.level, 'Medium');
  assert.deepEqual(run(governor, 20, 14), ['Low']);
  assert.deepEqual(run(governor, 20, 14), [], 'there is nothing below Low');
  assert.equal(governor.level, 'Low');
});

test('after a long smooth spell the governor gives one step back, once, and never passes the starting level', () => {
  const governor = createFrameGovernor('High');
  run(governor, 30, 7);
  assert.equal(governor.level, 'Medium');
  assert.deepEqual(run(governor, 60, 20), [], 'not yet');
  assert.deepEqual(run(governor, 60, 15), ['High']);
  assert.deepEqual(run(governor, 60, 60), [], 'it does not climb past where it started');
  run(governor, 30, 7);
  assert.equal(governor.level, 'Medium');
  assert.deepEqual(run(governor, 60, 60), [], 'and it does not bounce back up a second time');
});

test('a steady 60 fps never changes the level', () => {
  const governor = createFrameGovernor('Ultra');
  assert.deepEqual(run(governor, 60, 120), []);
  assert.equal(governor.level, 'Ultra');
});

test('pauses and hidden tabs are not counted as slow frames', () => {
  const governor = createFrameGovernor('High');
  for (let spell = 0; spell < 6; spell++) {
    run(governor, 30, 2);
    assert.equal(governor.sample(4000), undefined);
    assert.equal(governor.sample(0), undefined);
  }
  assert.equal(governor.level, 'High');
});

test('a display capped at 30 fps gets its level back: stepping down gained nothing', () => {
  const governor = createFrameGovernor('High');
  assert.deepEqual(run(governor, 30, 120), ['Medium', 'High']);
  assert.deepEqual(run(governor, 20, 8), ['Medium'], 'a rate clearly under the cap still counts as slow');
});
