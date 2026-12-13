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
