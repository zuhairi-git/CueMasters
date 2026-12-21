import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
const skin = await readFile(new URL('../src/skin.css', import.meta.url), 'utf8');

test('the match intro is named by its own title and detail, not a fixed label', () => {
  const intro = html.match(/<button id="matchIntro"[^>]*>/)?.[0];
  assert.ok(intro, 'missing #matchIntro');
  assert.doesNotMatch(intro, /aria-label=/);
  assert.match(intro, /aria-labelledby="matchIntroTitle"/);
  for (const id of (intro.match(/aria-describedby="([^"]+)"/)?.[1] ?? '').split(' ').concat('matchIntroTitle')) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} should exist`);
  }
  assert.match(intro, /matchIntroDetail/);
  assert.match(intro, /matchIntroStakes/);
});

test('the match bill names both players and never adds an intro to online play', () => {
  const bout = html.match(/<span class="intro-bout"[\s\S]*?\n      <\/span>/)?.[0];
  assert.ok(bout, 'missing .intro-bout');
  assert.match(bout, /aria-hidden="true"/);
  assert.equal(bout.match(/class="intro-player"/g)?.length, 2);
  assert.equal(bout.match(/class="intro-name"/g)?.length, 2);
  const intro = main.match(/function showMatchIntro\(opener = 0\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(intro);
  assert.match(intro, /mode\.kind === 'training' && !onlineMode/);
  assert.match(main, /showMatchIntro\(opening\?\.opener \?\? 0\)/);
  assert.match(skin, /\.intro-player:first-child/);
  assert.doesNotMatch(skin, /\.intro-seat:(first|last)-child/);
});

test('Pocket Rush keeps its rules on the HUD after the intro closes', () => {
  const ready = main.match(/function showReadyStatus\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(ready);
  assert.match(ready, /!challenge && !rush\)/);
  assert.match(ready, /Pockets turn clockwise after every pot/);
});

test('the seat button name carries the plate score and run', () => {
  const score = main.match(/function showScore\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(score);
  assert.equal(score.match(/view player details/g)?.length, 1);
  assert.match(score, /detail\.textContent, rush \? tray\.textContent/);
  assert.match(score, /run\?\.children/);
});

test('each seat plate names its seat and keeps the turn ring out of the accessible name', () => {
  const score = main.match(/function showScore\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(score);
  assert.match(score, /item\.dataset\.seat = String\(seat\)/);
  assert.match(score, /ring\.className = 'player-ring';\s*ring\.setAttribute\('aria-hidden', 'true'\)/);
});

test('a potted ball flies to the tray badge that names it, and only where motion is welcome', () => {
  const score = main.match(/function showScore\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(score);
  // The tray badge keeps its spoken name; the pop is a class on top of it.
  assert.match(score, /badge\.dataset\.ball = String\(ball\.number\)/);
  assert.match(score, /badge\.setAttribute\('aria-label', badge\.title\)/);
  const fly = main.match(/function flyToTray\([\s\S]*?\n\}/)?.[0];
  assert.ok(fly);
  assert.match(fly, /if \(snooker \|\| rush \|\| document\.documentElement\.dataset\.experience === 'neon'\) return;/);
  assert.match(fly, /shouldAnimate\(\{ reduced: replayMotion\.matches, fx: document\.documentElement\.dataset\.fx, hidden: document\.hidden, tv: tvEnabled \}\)/);
  assert.match(fly, /setAttribute\('aria-hidden', 'true'\)/);
  assert.match(main, /showPocketPopup\(index, drop\.pocket\);\s*flyToTray\(index, drop\.pocket\);/);
});

test('result coins fly in before the count starts, and the count still shows without them', () => {
  assert.match(main, /coinBurst\(confetti, portrait\.getBoundingClientRect\(\), counter\.getBoundingClientRect\(\), coinCount\(won, document\.documentElement\.dataset\.fx\)\)/);
  assert.match(main, /setTimeout\(\(\) => countUp\(counter, 0, won\), lands\)/);
});

test('the daily note live region stays rendered while empty', () => {
  const rule = skin.match(/\.daily-note:empty \{([^}]*)\}/)?.[1];
  assert.ok(rule !== undefined);
  assert.doesNotMatch(rule, /display:\s*none/);
});

test('the zoom value is spoken with the page language decimal separator', () => {
  assert.doesNotMatch(main, /times zoom', \{ zoom: cameraZoom\.toFixed/);
  assert.equal((1.5).toLocaleString('fi', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), '1,5');
  assert.match(main, /cameraZoom\.toLocaleString\(document\.documentElement\.lang \|\| 'en', \{ minimumFractionDigits: 1, maximumFractionDigits: 1 \}\)/);
});

test('the Ball on chip setting restyles the chip and never hides the next ball', () => {
  const ballOn = main.match(/function showBallOn\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(ballOn);
  const hiddenLine = ballOn.match(/tableHelp\.hidden = [^\n]*/)?.[0];
  assert.ok(hiddenLine);
  assert.doesNotMatch(hiddenLine, /ballOnEnabled/);
  assert.doesNotMatch(main, /\|\| !ballOnEnabled/);
  assert.match(ballOn, /tableHelp\.classList\.toggle\('ball-on-compact', !ballOnEnabled\)/);
});

test('the compact Ball on chip hides wording only, never the ball badges', async () => {
  const arcade = await readFile(new URL('../src/arcade.css', import.meta.url), 'utf8');
  const compact = [...arcade.matchAll(/([^{}]*\.ball-on-compact[^{}]*)\{([^}]*)\}/g)];
  assert.ok(compact.length);
  for (const [, selector, body] of compact) {
    if (!/display:\s*none/.test(body)) continue;
    assert.doesNotMatch(selector, /ball-on-icon|score-ball|ball-on-next|#ballOn\b|\.ball-on(?![-\w])/, selector.trim());
  }
});

test('eight-ball keeps ownership and the next ball on the phone strip', async () => {
  const arcade = await readFile(new URL('../src/arcade.css', import.meta.url), 'utf8');
  // The phone chip is shown in eight-ball, not only in nine-ball and snooker, and names what it shows.
  assert.match(main, /mobileBallOn\.hidden = tableHelp\.hidden && !\(eightBall && !finished\)/);
  const eight = main.match(/function showEightBallOn\(\) \{[\s\S]*?\n\}/)?.[0] ?? '';
  assert.match(eight, /t\('Open table'\)/);
  assert.match(eight, /ballBadge\(8\)/);
  assert.equal((eight.match(/setAttribute\('aria-label'/g) ?? []).length, 3, 'every branch names the chip');
  // Each plate carries a short badge in every game: the eight-ball count left (none on an open table, where the chip shows both groups).
  assert.match(main, /detail\.dataset\.score = group \? String\(left\) : ''/);
  // The badge rule is no longer limited to snooker and Pocket Rush.
  assert.match(arcade, /:where\(:root\[data-layout\^="phone"\]\) \.compact-hud \.game-hud \.player-score \.player-group::after \{\s*content: attr\(data-score\)/);
  assert.doesNotMatch(arcade, /:is\(\.snooker-game, \.rush-game\)\.compact-hud \.game-hud \.player-score \.player-group/);
});
