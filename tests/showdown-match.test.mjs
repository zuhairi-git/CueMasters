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
const { createPowerBar, createSpecialMarks, healthBar, lastStandMark, specialsLeft } = await loadSource('showdown-hud');
const { length, nineBallRack, noseInset, pockets, rack, width } = await loadSource('physics');
const { sideRailMiddle, stageViewport } = await loadSource('stage-view');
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

test('the last stand shows as a shield, a notch and words, and takes no width from a plate', () => {
  const state = createShowdown(0, () => 0), full = state.full[1];
  const bar = (health, seat = 1) => { state.health[1] = health; return healthBar(state, seat, health).children[0]; };
  assert.equal(bar(Math.floor(full / 3) + 1).dataset.low, undefined);
  assert.equal(bar(Math.floor(full / 3)).dataset.low, '', 'the bar turns exactly when the boss digs in');
  assert.deepEqual([bar(full).children[0].className, bar(full, 0).children.length], ['duel-line', 0], 'the notch is on the boss\'s bar');
  const shield = lastStandMark();
  assert.equal(shield.title, 'Last stand');
  assert.match(shield.innerHTML, /^<svg/);
  assert.match(rule('.duel-stand'), /position: absolute/);
  assert.match(rule('.duel-stand'), /background: var\(--plate-fill\); color: var\(--ink-on-gold\)/, 'every world pours its own plate under that ink');
  assert.match(rule('.duel-line'), /position: absolute.*33\.3%/);
  const score = part('showScore');
  assert.match(score, /const standing = Boolean\(duel\) && seat === 1 && !finished && lastStand\(duel!\);/);
  assert.match(score, /standing \? t\('Last stand'\) : ''/, 'the plate says it in words');
  assert.match(part('renderPlayerDetails'), /lastStand\(duel\) \? t\('Last stand'\)/);
});

test('a last stand is announced once per crossing, and the boss plays by its own rules and hand', () => {
  const finish = part('finishDuelShot');
  assert.ok(finish.indexOf('stood = lastStand(state)') < finish.indexOf('playShowdownShot('), 'looked up before the shot is settled');
  assert.match(finish, /digsIn = !stood && lastStand\(state\);/);
  assert.equal(finish.match(/sound\.fx\('charge'/g).length, 1, 'one charge sound, even when the player\'s own power fills on the same shot');
  assert.equal(main.match(/makes a last stand!/g).length, 1);
  assert.match(main, /state && bossRules\(state\), pace\), longestThought\)/);
  assert.match(main, /const boss = duel && bossHand\(duel\);/);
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

/** Declarations of the rule with exactly this selector. */
const rule = selector => skin.split('\n').find(line => line.startsWith(selector + ' {'))?.slice(selector.length + 2) ?? assert.fail('missing ' + selector);
const upright = ':root[data-layout="phone-portrait"]', phone = ':where(:root[data-layout^="phone"])';

test('a phone held upright keeps the table its size: powers take no row and show only when one can be picked', () => {
  const fit = part('fitOverheadCamera');
  assert.match(fit, /powerRow = !powers\.hidden && hudLayout\(\) === 'wide'/);
  assert.match(fit, /const hudBottom = powerRow \? header\.bottom \+ 5 \+ powers\.offsetHeight : header\.bottom;/);
  assert.match(rule(upright + ' .duel-powers:not([data-ready])'), /display: none/);
  // The charge is never lost with the keys: the plate carries it as a bar and a figure.
  assert.match(part('showScore'), /item\.append\(healthBar\(duel/);
  const keys = rule(upright + ' .duel-powers .duel-power');
  assert.match(keys, /width: 44px; height: 44px;/);
  assert.match(rule(upright + ' .duel-powers'), /top: var\(--duel-rail, 66%\)/);
});

test('upright, the power keys lie on the side rail, off the cloth and clear of both pockets', () => {
  const key = 44, stack = 3 * key + 2 * 6, footer = 113 + 8, header = 52;
  // Screen, the strip the status bar takes and the one the home indicator takes.
  for (const [w, h, safeTop, safeBottom] of [[320, 568, 0, 0], [360, 640, 0, 0], [360, 792, 40, 0], [360, 800, 28, 0], [375, 667, 0, 0], [384, 854, 30, 0], [393, 852, 59, 34], [412, 915, 30, 0], [430, 932, 59, 34]]) {
    const top = Math.max(8, safeTop) + header + 6, bottom = h - Math.max(0, safeBottom - 8) - footer - 6;
    const { cx, cy, scale } = stageViewport(w, h, top, bottom), name = w + 'x' + h;
    const middle = sideRailMiddle(w, h, top, bottom);
    assert.ok(w - key >= cx + (width / 2 - noseInset) * scale, name + ': the cloth stays open');
    const side = pockets.filter(({ x }) => x > 0);
    assert.equal(side.length, 3);
    for (const pocket of side) {
      const y = cy - pocket.z * scale;
      assert.ok(y < middle - stack / 2 - 6 || y > middle + stack / 2 + 6, name + ': pocket at ' + Math.round(y));
    }
    assert.ok(middle + stack / 2 < bottom, name + ': above the shot controls');
  }
});

test('phone plates have room for the whole portrait and a three-figure health on every phone width', () => {
  const ring = 21 + 2 * 2, digits = 27, gap = 4, padding = 2 * 8, border = 2;
  assert.match(rule(phone + ' .duel-game.compact-hud .game-hud .player-avatar'), /width: 21px/);
  assert.match(rule(phone + ' .duel-game.compact-hud .game-hud .duel-plate .player-name'), /min-width: 25px; overflow: visible/);
  // The words stand over the marked balls: side by side they squeezed the plates until the portraits were cut.
  assert.match(rule(phone + ' .duel-game .mobile-ball-on .duel-marked'), /grid-row: 2/);
  assert.match(rule(phone + ' .duel-game .duel-any'), /max-width: 90px; grid-column: 1 \/ span 3; grid-row: 1/);
  for (const w of [320, 360, 393, 430]) {
    const clamp = (min, share, max) => Math.max(min, Math.min(max, w * share));
    const chip = Math.max(90, 3 * (clamp(15, .05, 18) - 4 + clamp(12, .039, 14)) + 6) + 2 * 5 + 2;
    const score = w - 2 * 8 - 2 * 6 - 44 - 6;
    const plate = (score - chip - 2 * 4) / 2;
    // The smallest phones may spend the plate's side padding, never the portrait or a digit.
    assert.ok(plate >= ring + gap + digits + border + (w < 360 ? 0 : padding), w + ': ' + plate);
  }
});

test('from above, a phone never shows the table smaller than the fit', () => {
  assert.match(main, /function smallestZoom\(\) \{ return overhead && !viewMode && hudLayout\(\) !== 'wide' \? 1 : 0\.65; \}/);
  assert.match(part('setCameraZoom'), /cameraZoom = clampZoom\(value\)/);
  assert.match(part('movePinch'), /const zoom = clampZoom\(pinch\.zoom/);
  // Three changes move that limit: the 3D view, the orbit view and turning the phone.
  assert.equal(main.match(/^ +reclampZoom\(\);/gm)?.length, 3);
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
