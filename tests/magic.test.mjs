import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadSource } from './load-source.mjs';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { canCast, castSpell, cloneMagic, createMagic, fullSparks, inSweetSpot, settleMagic, spells, validMagic } = await loadSource('magic');
const { createForecast, findPot } = await loadSource('forecast');
const { isMoving, nineBallRack, rack, shotSpeed, step, strikeBall } = await loadSource('physics');
const { pullZone } = await loadSource('touch-feel');
const { validGame } = await loadSource('saved-game');
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8').then(text => text.replaceAll('\r\n', '\n'));

let seed = 11;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** A table in mid-game: about a third of the balls gone and the rest spread out. */
function table() {
  const balls = rack(false), taken = [];
  balls.forEach((ball, index) => {
    if (index && index !== 8 && random() < .35) { ball.pocketed = true; return; }
    for (;;) {
      const spot = { x: (random() - .5) * 1.1, z: (random() - .5) * 2.3 };
      if (taken.some(other => Math.hypot(spot.x - other.x, spot.z - other.z) < .08)) continue;
      Object.assign(ball, spot);
      taken.push(spot);
      return;
    }
  });
  return balls;
}

test('a spell costs a spark, once a shot, and a pot without magic earns one back', () => {
  const magic = createMagic();
  assert.deepEqual(magic.sparks, [fullSparks, fullSparks]);
  assert.equal(castSpell(magic, 0, 'aim'), true);
  assert.equal(castSpell(magic, 0, 'aim'), false, 'the same spell is not cast twice on a shot');
  assert.equal(castSpell(magic, 0, 'magnet'), true, 'two spells go together');
  assert.deepEqual(magic.sparks, [1, 3], 'the other seat keeps its own sparks');
  assert.equal(settleMagic(magic, 0, true), false, 'a magic pot earns nothing');
  assert.deepEqual(magic, { sparks: [1, 3], cast: [] });
  assert.equal(settleMagic(magic, 0, false), false, 'a miss earns nothing');
  assert.equal(settleMagic(magic, 0, true), true);
  assert.equal(settleMagic(magic, 0, true), true);
  assert.equal(settleMagic(magic, 0, true), false, 'and never more than the wand holds');
  assert.deepEqual(magic.sparks, [3, 3]);
  for (const spell of spells) castSpell(magic, 0, spell);
  assert.ok(spells.every(spell => !canCast(magic, 0, spell)));
});

test('magic is saved with the match and a tampered save is refused', () => {
  const magic = createMagic();
  castSpell(magic, 0, 'aim');
  magic.shot = { x: 0, z: 1, power: .4 };
  const copy = cloneMagic(magic);
  assert.deepEqual(copy, magic);
  copy.sparks[0] = 0;
  copy.shot.power = 1;
  assert.deepEqual([magic.sparks[0], magic.shot.power], [2, .4], 'a copy stands on its own');
  assert.equal(validMagic(JSON.parse(JSON.stringify(magic))), true);
  for (const bad of [null, {}, { sparks: [4, 0], cast: [] }, { sparks: [1], cast: [] }, { sparks: [1, 1], cast: ['fireball'] }, { sparks: [1, 1], cast: ['aim', 'aim'] },
    { ...magic, shot: null }, { ...magic, shot: { x: 0, z: 0, power: .5 } }, { ...magic, shot: { x: 0, z: 1, power: 0 } }]) assert.equal(validMagic(bad), false, JSON.stringify(bad));
  const game = {
    version: 1, balls: rack(), snooker: false, versusComputer: true, onlineMode: false, turn: 0, scores: [0, 0], groups: [null, null], breaking: true,
    shotWasBreak: false, colourAfterRed: false, finished: false, shotTargets: [], previouslyPocketed: [], rolling: false, aim: [0, 1], strike: 0, shotPower: 0, tip: [0, 0], aimLocked: false,
  };
  assert.equal(validGame(game), true, 'a save from before magic still loads');
  assert.equal(validGame({ ...game, magic }), true);
  assert.equal(validGame({ ...game, magic: { sparks: [9, 0], cast: [] } }), false);
  assert.equal(validGame({ ...game, onlineMode: true, magic }), false, 'no magic online');
});

test('the crystal ball shows exactly what the shot then does, in slices or in one go', () => {
  for (let round = 0; round < 12; round++) {
    const balls = table(), angle = random() * 7, before = JSON.stringify(balls);
    const stroke = { x: Math.sin(angle), z: Math.cos(angle), speed: shotSpeed(.2 + random() * .8), tipX: random() - .5, tipY: random() - .5, ...(round % 3 ? {} : { table: { magnet: 2.4 } }) };
    let now = 0, slices = 0;
    const sliced = createForecast(balls, stroke, () => now++);
    while (!sliced.advance(3)) slices++;
    const whole = createForecast(balls, stroke);
    assert.equal(whole.advance(), true);
    assert.ok(slices > 3, 'a phone spreads the work over many frames');
    assert.deepEqual(sliced.paths(), whole.paths());
    assert.equal(JSON.stringify(balls), before, 'looking ahead leaves the table alone');
    // The real shot: the same steps as main.ts takes.
    strikeBall(balls[0], stroke.x, stroke.z, stroke.speed, stroke.tipX, stroke.tipY);
    while (balls.some(isMoving)) step(balls, 1 / 300, undefined, undefined, undefined, undefined, stroke.table);
    for (const path of whole.paths()) {
      const end = path.points.at(-1), ball = balls[path.ball];
      assert.equal(path.potted, ball.pocketed);
      assert.ok(Math.hypot(end.x - ball.x, end.z - ball.z) < .005, 'ball ' + path.ball + ' stops where it was seen');
    }
  }
});

test('Magic aim always proposes a shot that pots a ball the player is on', () => {
  let found = 0;
  for (let round = 0; round < 60; round++) {
    const balls = table(), legal = [1, 2, 3, 4, 5, 6, 7].filter(index => !balls[index].pocketed);
    if (!legal.length) continue;
    const pot = findPot(balls, legal);
    if (!pot) continue;
    found++;
    strikeBall(balls[0], pot.x, pot.z, shotSpeed(pot.power));
    const standing = balls.map(ball => ball.pocketed);
    while (balls.some(isMoving)) step(balls, 1 / 300);
    const down = balls.flatMap((ball, index) => ball.pocketed && !standing[index] ? [index] : []);
    assert.ok(down.length && down.every(index => legal.includes(index)), 'potted ' + down);
  }
  assert.ok(found > 45, 'found a pot on ' + found + ' tables');
  // A fresh rack has nothing on: the caller keeps the spark.
  assert.equal(findPot(rack(false), [1, 2, 3, 4, 5, 6, 7]), undefined);
  assert.equal(findPot(nineBallRack(), [1], true), undefined);
});

test('the bar marks four zones and a star that is easy to hit', () => {
  assert.deepEqual([0, .24, .25, .5, .74, .75, 1].map(pullZone), [1, 1, 2, 3, 3, 4, 4]);
  assert.ok(inSweetSpot(.46, .5) && inSweetSpot(.54, .5) && !inSweetSpot(.4, .5));
});

test('magic stays out of games where it would be unfair, and the shot and the crystal ball share one stroke', async () => {
  const main = await read('src/main.ts');
  assert.match(main, /const magicMode = \(\) => !onlineMode && !tvEnabled && \(mode\.kind === 'training' \|\| mode\.kind === 'computer'\);/);
  // Everything magic does goes through that rule: the wand, the look ahead, the pull of the pockets and the sparks.
  assert.match(main, /const magicReady = \(\) => magicMode\(\) && /);
  assert.match(main, /lookAhead\(ready && magic\.cast\.includes\('crystal'\)/);
  assert.match(main, /magicMode\(\) && magic\.cast\.includes\('magnet'\)/);
  assert.match(main, /magicMode\(\) && settleMagic\(/);
  assert.equal(main.match(/strokeAt\(/g).length, 3, 'one definition, asked by the shot and by the crystal ball');
  assert.match(main, /strikeBall\(cueBall, shot\.x, shot\.z, shot\.speed, shot\.tipX, shot\.tipY, shot\.limit\)/);
  assert.match(main, /\.\.\.\(magicMode\(\) \? \{ magic \} : \{\}\)/);
});

test('the shot bar fills the way the cue is pulled, flat or upright, and holds still when asked to', async () => {
  const [hud, page] = await Promise.all([read('src/hud.css'), read('index.html')]);
  assert.match(page, /<div class="shot-bar">\s*<button class="ui-button" id="stroke"[\s\S]*?power-fill[\s\S]*?pull-arrows[\s\S]*?cue-stick[\s\S]*?power-star" aria-hidden="true" hidden/);
  assert.match(hud, /\.power-fill \{[^}]*clip-path: inset\(0 0 0 calc\(100% - var\(--pull, 0\) \* 100%\)\)/);
  assert.match(hud, /\.vertical-controls \.power-fill \{ clip-path: inset\(0 0 calc\(100% - var\(--pull, 0\) \* 100%\) 0\); \}/);
  // Everything that moves by itself sits under the reduced-motion query and skips low graphics.
  const block = hud.slice(hud.indexOf('/* The arrows beckon'), hud.indexOf('@keyframes pull-hint'));
  assert.ok(block.includes('@media (prefers-reduced-motion: no-preference)'));
  for (const name of ['pull-hint', 'cue-tremble', 'star-beat']) for (const line of hud.split('\n').filter(text => text.includes('animation: ' + name))) assert.ok(line.includes('[data-fx="low"]') && block.includes(line), line);
});

test('the wand row shortens the rail, so a 360px-tall phone still shows every control', async () => {
  const hud = await read('src/hud.css');
  const [, min, rest] = hud.match(/:root\[data-layout="phone-landscape"\] \.has-magic\.vertical-controls footer\.game-hud \{ --rail-stroke: clamp\((\d+)px, calc\(100dvh - var\(--edge-t\) - var\(--edge-b\) - (\d+)px\), 200px\)/).map(Number);
  // Aim lock 44, spin 44 with 5px under it, the wand 44 with 6px, the rail's own padding 12 and its two 6px gaps, and 4px of borders.
  assert.ok(rest >= 44 + 44 + 5 + 50 + 12 + 12 + 4);
  assert.ok(360 - 8 - 8 - rest >= min);
});
