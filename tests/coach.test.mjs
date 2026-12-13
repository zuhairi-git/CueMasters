import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
};

const {
  coachKey, coachMessage, coachNext, coachShows, coachStart, foulReason, markRuleSeen, placeBubble, queueRule, readCoach, readSeenRules,
  rulesKey, saveCoach, spinGraceShots,
} = await loadSource('coach');
const { canEaseUp, easedDifficulty, easeUpAfter, recordStageResult, stageKey, stageLosses } = await loadSource('ease-up');

const run = (...events) => events.reduce(coachNext, coachStart);

test('each coach mark is completed by doing its gesture, in order', () => {
  assert.deepEqual(run(), { step: 'aim', shots: 0 });
  assert.deepEqual(run('aim'), { step: 'shoot', shots: 0 });
  assert.deepEqual(run('aim', 'aim'), { step: 'shoot', shots: 0 }, 'aiming again does not skip the shot tip');
  assert.deepEqual(run('aim', 'shot'), { step: 'spin', shots: 0 });
  assert.deepEqual(run('aim', 'shot', 'spin'), { step: 'done', shots: 0 });
  // Opening spin before it is taught does not skip the first two tips.
  assert.deepEqual(run('spin'), { step: 'aim', shots: 0 });
  assert.deepEqual(run('aim', 'spin'), { step: 'shoot', shots: 0 });
});

test('a shot proves the aim, and the spin tip steps aside after two more shots', () => {
  assert.deepEqual(run('shot'), { step: 'spin', shots: 0 });
  assert.equal(spinGraceShots, 2);
  assert.deepEqual(run('shot', 'shot'), { step: 'spin', shots: 1 });
  assert.deepEqual(run('shot', 'shot', 'shot'), { step: 'done', shots: 0 });
  assert.deepEqual(run('shot', 'shot', 'shot', 'aim', 'spin', 'shot'), { step: 'done', shots: 0 }, 'done stays done');
});

test('"Got it" skips the tip on screen', () => {
  assert.deepEqual(run('dismiss'), { step: 'shoot', shots: 0 });
  assert.deepEqual(run('dismiss', 'dismiss'), { step: 'spin', shots: 0 });
  assert.deepEqual(run('dismiss', 'dismiss', 'dismiss'), { step: 'done', shots: 0 });
  assert.deepEqual(run('shot', 'shot', 'dismiss'), { step: 'done', shots: 0 });
});

test('coach marks show only when the player at this device can act, never mid-shot, in a dialog, online or on TV', () => {
  const open = { enabled: true, canAct: true, moving: false, blocked: false };
  assert.equal(coachShows(coachStart, open), true);
  assert.equal(coachShows(coachStart, { ...open, enabled: false }), false);
  assert.equal(coachShows(coachStart, { ...open, canAct: false }), false);
  assert.equal(coachShows(coachStart, { ...open, moving: true }), false);
  assert.equal(coachShows(coachStart, { ...open, blocked: true }), false);
  assert.equal(coachShows({ step: 'done', shots: 0 }, open), false);
});

test('the shot tip names the control the player is using', () => {
  assert.match(coachMessage('shoot', 'bar'), /drag left along the shot bar/);
  assert.match(coachMessage('shoot', 'rail'), /drag down the shot rail/);
  assert.match(coachMessage('shoot', 'space'), /^Hold Space/);
  assert.equal(coachMessage('aim', 'space'), 'Drag on the table to aim');
  assert.equal(coachMessage('spin', 'bar'), 'Tap the cue ball icon to add spin');
});

test('coach progress is stored once per device and survives bad data', () => {
  storage.clear();
  assert.deepEqual(readCoach(), coachStart);
  saveCoach({ step: 'spin', shots: 1 });
  assert.equal(coachKey, 'cue-master-coach-v1');
  assert.deepEqual(readCoach(), { step: 'spin', shots: 1 });
  for (const bad of ['{', 'null', '{"step":"fly","shots":0}', '{"step":"spin","shots":7}', '{"step":"aim","shots":-1}']) {
    storage.set(coachKey, bad);
    assert.deepEqual(readCoach(), coachStart, bad);
  }
});

test('rule cards are queued once and never again once seen on this device', () => {
  storage.clear();
  assert.deepEqual(readSeenRules(), []);
  assert.deepEqual(queueRule([], [], 'foul'), ['foul']);
  assert.deepEqual(queueRule(['foul'], [], 'foul'), ['foul']);
  assert.deepEqual(queueRule(['foul'], ['groups'], 'groups'), ['foul']);
  markRuleSeen('groups');
  markRuleSeen('groups');
  markRuleSeen('snooker');
  assert.deepEqual(readSeenRules(), ['groups', 'snooker']);
  storage.set(rulesKey, '["groups","nonsense",4,"foul","foul"]');
  assert.deepEqual(readSeenRules(), ['groups', 'foul']);
  storage.set(rulesKey, '{');
  assert.deepEqual(readSeenRules(), []);
});

test('a foul card states the reason the game detected', () => {
  assert.match(foulReason({ scratch: true, firstContact: 3, targets: [3], snooker: false }), /^Foul: the cue ball dropped into a pocket\. Your opponent gets ball in hand\.$/);
  assert.match(foulReason({ scratch: false, targets: [1], snooker: false }), /did not touch a ball/);
  assert.match(foulReason({ scratch: false, firstContact: 9, targets: [1, 2], snooker: true }), /wrong ball first\. Your opponent scores the penalty points\.$/);
  assert.match(foulReason({ scratch: false, firstContact: 1, targets: [1], snooker: true }), /^Foul: that shot broke a rule\./);
});

test('a bubble sits above a control docked low, beside one on a side rail, and inside the screen', () => {
  const view = { width: 400, height: 800 };
  const size = { width: 200, height: 60 };
  // Phone held upright: the spin key in the bottom console.
  const low = placeBubble({ left: 20, top: 720, width: 50, height: 50 }, size, view);
  assert.equal(low.side, 'above');
  assert.equal(low.top, 720 - 14 - 60);
  assert.equal(low.left, 12, 'kept inside the margin');
  assert.equal(low.arrow, 45 - 12, 'the arrow still points at the key');
  // Phone held sideways: the shot rail on the right.
  const wide = { width: 800, height: 380 };
  const rail = placeBubble({ left: 730, top: 80, width: 50, height: 220 }, size, wide);
  assert.equal(rail.side, 'left');
  assert.equal(rail.left, 730 - 14 - 200);
  assert.equal(rail.top, 190 - 30);
  assert.equal(rail.arrow, 30);
  assert.equal(placeBubble({ left: 20, top: 80, width: 50, height: 220 }, size, wide).side, 'right');
  // The pull track low on a side rail (844x340): the bubble stays beside the rail, never over its Spin key.
  const short = { width: 844, height: 340 };
  const lowRail = placeBubble({ left: 760, top: 190, width: 60, height: 128 }, size, short, { beside: true });
  assert.equal(lowRail.side, 'left');
  assert.ok(lowRail.left + size.width <= 760 - 14, 'the bubble ends before the rail');
  assert.equal(placeBubble({ left: 24, top: 190, width: 60, height: 128 }, size, short, { beside: true }).side, 'right');
  assert.equal(placeBubble({ left: 760, top: 190, width: 60, height: 128 }, size, short).side, 'above', 'without beside a low key gets it above');
  // A ball near the top of the cloth: no room above, so the bubble goes under it.
  const ball = placeBubble({ left: 180, top: 20, width: 40, height: 64 }, size, view, { vertical: true });
  assert.equal(ball.side, 'below');
  assert.equal(ball.top, 20 + 64 + 14);
  // A card with nothing to point at stands centred above the console.
  assert.deepEqual(placeBubble(undefined, size, view, { floor: 120 }), { side: 'free', left: 100, top: 800 - 120 - 60, arrow: 0 });
  // Arrows never leave the bubble's rounded corners.
  assert.equal(placeBubble({ left: 0, top: 760, width: 4, height: 4 }, size, view).arrow, 16);
});

test('ease up: two losses in a row on one stage, counted once per match and cleared by a win', () => {
  storage.clear();
  const key = stageKey('pool', 'helsinki', 3);
  assert.equal(key, 'pool:helsinki:3');
  assert.equal(stageLosses(key), 0);
  assert.equal(recordStageResult(key, 'a', false), 1);
  assert.equal(recordStageResult(key, 'a', false), 1, 'a reloaded result card counts once');
  assert.equal(recordStageResult(stageKey('pool', 'helsinki', 4), 'x', false), 1, 'other stages keep their own count');
  assert.equal(recordStageResult(stageKey('snooker', 'helsinki', 3), 'y', false), 1, 'and so do other games');
  assert.equal(recordStageResult(key, 'b', false), 2);
  assert.equal(easeUpAfter, 2);
  assert.equal(canEaseUp(stageLosses(key), 'Medium'), true);
  assert.ok(storage.has('cue-master-ease-up-v1'), 'stored under the world key (the club keeps the bare name)');
  assert.equal(recordStageResult(key, 'c', true), 0);
  assert.equal(stageLosses(key), 0);
  assert.equal(stageLosses(stageKey('pool', 'helsinki', 4)), 1);
  assert.equal(recordStageResult(key, 'd', false), 1, 'the streak starts again after a win');
  storage.set('cue-master-ease-up-v1', '{"pool:helsinki:3":{"losses":"lots","match":"q"}}');
  assert.equal(stageLosses(key), 0);
  storage.set('cue-master-ease-up-v1', '[1]');
  assert.equal(stageLosses(key), 0);
});

test('ease up: the relaxed computer plays one step weaker, never below the easiest', () => {
  assert.equal(easedDifficulty('Medium'), 'Medium');
  assert.equal(easedDifficulty('Medium', false), 'Medium');
  assert.equal(easedDifficulty('Medium', true), 'Easy');
  assert.equal(easedDifficulty('Expert', true), 'Hard');
  assert.equal(easedDifficulty('Beginner', true), 'Beginner');
  assert.equal(canEaseUp(1, 'Hard'), false);
  assert.equal(canEaseUp(2, 'Beginner'), false, 'nothing weaker to offer');
  assert.equal(canEaseUp(3, 'Easy'), true);
});

test('the coach bubble and the "Ease up" key only take a display when they are not hidden', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = (await Promise.all(['skin.css', 'skin-cartoon.css', 'skin-neon.css', 'skin-arena.css', 'game.css', 'hud.css', 'arcade.css']
    .map(name => readFile(new URL('../src/' + name, import.meta.url), 'utf8')))).join('\n');
  // A display on the element itself would beat the hidden attribute and show the key on every result card.
  for (const rule of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!/(^|[^-\w])display\s*:/.test(rule[2])) continue;
    for (const selector of rule[1].split(',')) {
      const own = selector.trim().match(/\.(?:result-ease-up|coach-mark)([^\s>+~]*)$/);
      if (own) assert.match(own[1], /:not\(\[hidden\]\)/, selector.trim());
    }
  }
});
