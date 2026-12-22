// Showdown on the match screen: what is saved, what the plates and the power row say, and what stays on screen.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

globalThis.localStorage = { getItem: () => null, setItem() {} };
/** Just enough of a page to read back what the HUD builds. */
class Element {
  constructor() { this.children = []; this.attributes = {}; this.dataset = {}; this.hidden = false; this.vars = {}; this.style = { setProperty: (name, value) => { this.vars[name] = value; } }; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attributes[name] = value; }
  toggleAttribute(name, on) { if (on) this.attributes[name] = ''; else delete this.attributes[name]; }
}
const queue = [];
globalThis.requestAnimationFrame = callback => queue.push(callback);
globalThis.document = { createElement: () => new Element(), documentElement: { lang: 'en' }, body: new Element() };

const { createShowdown, fullEnergy } = await loadSource('showdown');
const { createPowerBar, createSpecialMarks, healthBar, specialsLeft } = await loadSource('showdown-hud');
const { nineBallRack, rack } = await loadSource('physics');
const { validGame } = await loadSource('saved-game');
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8').then(text => text.replaceAll('\r\n', '\n'));
const [main, skin] = await Promise.all([read('src/main.ts'), read('src/skin.css')]);
const part = name => main.match(new RegExp('\\nfunction ' + name + '\\([\\s\\S]*?\\n\\}'))?.[0] ?? assert.fail('missing ' + name);

const saved = () => ({
  version: 1, balls: nineBallRack(), snooker: false, versusComputer: true, onlineMode: false,
  turn: 0, scores: [0, 0], groups: [null, null], breaking: true, shotWasBreak: false,
  colourAfterRed: false, finished: false, shotTargets: [], previouslyPocketed: [], rolling: false,
  placement: 'break', aim: [0, 1], strike: 0, shotPower: 0, tip: [0, 0], aimLocked: false,
  showdown: createShowdown(2, () => 0),
});

test('a duel is saved whole, and only on a pool table against the computer', () => {
  const game = JSON.parse(JSON.stringify(saved()));
  assert.equal(validGame(game), true);
  assert.deepEqual(game.showdown, saved().showdown);
  for (const bad of [{ versusComputer: false }, { onlineMode: true }, { nineBall: true }, { snooker: true }, { balls: rack() },
    { showdown: { ...game.showdown, boss: 9 } }, { showdown: { ...game.showdown, specials: [] } }]) {
    assert.equal(validGame({ ...game, ...bad }), false, JSON.stringify(bad).slice(0, 80));
  }
});

test('a duel is over exactly when one side has no health left', () => {
  const game = saved(), { showdown } = game;
  const beaten = { ...showdown, health: [40, 0] };
  assert.equal(validGame({ ...game, showdown: beaten }), false);
  assert.equal(validGame({ ...game, finished: true, winner: 0, showdown: beaten }), true);
  assert.equal(validGame({ ...game, finished: true, winner: 1, showdown: beaten }), false);
  assert.equal(validGame({ ...game, finished: true, winner: 0 }), false);
});

test('the powers open together when the energy is full, and say what they do', () => {
  const armed = [];
  const bar = createPowerBar(power => armed.push(power));
  const [gauge, ...keys] = bar.element.children;
  assert.equal(keys.length, 3);
  bar.update(undefined, false);
  assert.equal(bar.element.hidden, true, 'no duel, no row');
  const state = createShowdown(0, () => 0);
  state.energy[0] = 60;
  bar.update(state, true);
  assert.equal(bar.element.hidden, false);
  assert.ok(keys.every(key => key.disabled));
  assert.equal(gauge.children[0].textContent, 'Energy 60%');
  assert.equal(gauge.vars['--energy'], '60%');
  state.energy[0] = fullEnergy;
  bar.update(state, false);
  assert.ok(keys.every(key => key.disabled), 'closed on the boss\'s turn and while the balls roll');
  bar.update(state, true);
  assert.ok(keys.every(key => !key.disabled));
  assert.equal(gauge.children[0].textContent, 'Pick a power');
  state.armed = 'magnet';
  bar.update(state, true);
  assert.deepEqual(keys.map(key => key.attributes['aria-pressed']), ['false', 'true', 'false']);
  assert.match(keys[1].attributes['aria-label'], /^Magnet\. Every pocket pulls/);
  keys[2].onclick();
  assert.deepEqual(armed, ['shockwave']);
});

test('the health bar runs from the last value to the new one and is only decoration', () => {
  const state = createShowdown(0, () => 0);
  state.health[0] = 25;
  queue.length = 0;
  const bars = healthBar(state, 0, 50);
  assert.equal(bars.attributes['aria-hidden'], 'true');
  const [health, energy, figure] = bars.children;
  assert.equal(figure.textContent, state.energy[0] + '%');
  assert.equal(health.vars['--health'], '50%');
  queue.forEach(callback => callback());
  assert.equal(health.vars['--health'], '25%');
  assert.equal(health.dataset.low, '');
  assert.equal(energy.vars['--energy'], state.energy[0] + '%');
});

test('the bars move by translation: a scale by percentage would leave them full on older phones', () => {
  assert.doesNotMatch(skin, /scaleX\(var\(--/);
  assert.match(skin, /\.duel-health::after \{[^}]*translateX\(calc\(var\(--health\) - 100%\)\)/);
});

test('marked balls leave the HUD and the 3D table when they are potted', () => {
  const state = createShowdown(0, () => 0);
  const down = state.specials[1].ball;
  const onTable = ball => ball !== down;
  assert.deepEqual(specialsLeft(state, onTable).map(entry => entry.kind), ['gold', 'bomb']);
  const place = createSpecialMarks();
  place(state, () => ({ x: 10, y: 20 }), onTable);
  const layer = document.body.children.at(-1);
  assert.equal(layer.children.length, 2);
  assert.equal(layer.children[0].style.transform, 'translate(10px, 20px)');
  place(undefined, () => undefined, onTable);
  assert.equal(layer.hidden, true);
});

test('ball visibility: both plates, the chip and the phone strip say what counts from the first shot', () => {
  const score = part('showScore'), chip = part('showDuelBallOn'), dialog = part('describeBallOnState');
  // Whose: every ball is shared, so a plate shows the health the balls take, as a number in every layout.
  assert.match(score, /detail\.dataset\.score = formatScore\(duel\.health\[seat\]\)/);
  assert.match(score, /item\.append\(healthBar\(duel/);
  assert.match(score, /duel \? tray\.textContent/);
  // Next: any ball, with the marked ones and what they do, in the chip and on the phone strip, in words too.
  for (const holder of ['ballOn', 'mobileBallOn']) {
    assert.match(chip, new RegExp(holder + '\\.replaceChildren\\('));
    assert.match(chip, new RegExp(holder + "\\.setAttribute\\('aria-label', spoken\\)"));
  }
  assert.match(chip, /t\(specialNames\[kind\]\)/);
  assert.match(dialog, /if \(duel\)/);
  assert.match(part('showBallOn'), /if \(duel\) \{ showDuelBallOn\(duel\); return; \}/);
  assert.match(part('legalTargets'), /if \(rush \|\| duel\) return active;/);
});

test('the power row keeps finger-sized keys and never covers the table', () => {
  const key = skin.match(/\.game-hud \.duel-power \{[^}]*\}/)?.[0];
  assert.match(key, /min-width: 44px;/);
  assert.match(key, /min-height: 44px;/);
  const fit = part('fitOverheadCamera');
  assert.match(fit, /powers\.offsetHeight/);
  assert.match(fit, /const top = hudBottom - bounds\.top/);
  assert.match(main, /controlsObserver\.observe\(powerBar\.element\)/);
  // Every key has a way in from the keyboard and from a TV remote.
  assert.match(main, /\['1', '2', '3'\]\.indexOf\(event\.key\)/);
  assert.match(main, /stage === 'power' && duel && duelReady\(\) && canArm\(duel, 0\)/);
});

test('ball visibility: the chip opens a dialog that is filled in for a duel too', () => {
  assert.match(part('renderBallOnDialog'), /if \(!\(snooker \|\| nineBall \|\| duel\)\) return;/);
  assert.match(part('describeBallOnState'), /if \(duel\)/);
});

test('a shot saved on the move goes on from what it had already set off', () => {
  assert.equal(validGame({ ...saved(), rolling: true, bombSpent: true }), true);
  assert.match(part('gameState'), /duelBomb === undefined && standingBomb\(\) !== undefined \? \{ bombSpent: true \}/);
  const restore = part('applyGame');
  assert.match(restore, /duelBlasted = s\.firstContact !== undefined;/);
  assert.match(restore, /duelBomb = s\.bombSpent \? undefined : standingBomb\(\);/);
  assert.ok(restore.indexOf('balls = s.balls.map') < restore.indexOf('duelBomb = s.bombSpent'), 'the bomb is looked up on the restored table');
});

test('a saved shot is not also played out while the player leaves, so a knockout pays once', () => {
  assert.match(main, /if \(strike && authoritative && !returningHome\)/);
  assert.match(main, /if \(rolling && authoritative && !returningHome\)/);
});
