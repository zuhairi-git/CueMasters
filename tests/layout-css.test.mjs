// The HUD's layout is decided once, in src/layout.ts, and written to html[data-layout]. These checks keep the
// stylesheets on that decision, so a phone held sideways can never fall back to the desktop header.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { phonePortraitQuery, phoneLandscapeQuery } = await loadSource('layout');
const sheets = ['hud.css', 'arcade.css', 'skin.css', 'skin-cartoon.css', 'skin-neon.css', 'skin-arena.css'];
const read = name => readFile(new URL('../src/' + name, import.meta.url), 'utf8');

function mediaBlocks(source, query) {
  const blocks = [];
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
  for (let at = css.indexOf('@media ' + query + ' {'); at >= 0; at = css.indexOf('@media ' + query + ' {', at + 1)) {
    let depth = 0, end = at;
    for (let i = css.indexOf('{', at); i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}' && --depth === 0) { end = i; break; }
    }
    blocks.push(css.slice(css.indexOf('{', at) + 1, end));
  }
  return blocks;
}
// Split a selector list at its own commas, not those inside :is()/:where().
function splitList(list) {
  const parts = [''];
  let depth = 0;
  for (const ch of list) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += ch;
  }
  return parts.map(part => part.trim().replace(/\s+/g, ' '));
}
const selectorsIn = block => [...block.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap(match => splitList(match[1]));
const scoreboard = /header|#score|#mobileMenu|mobile-ball|player-score|player-name|player-avatar|#shotClock/;
// TV mode lays out its own header whatever the screen; it is not a phone layout.
const phoneScoreboard = selector => scoreboard.test(selector) && !selector.includes('tv-mode');

test('the layout queries are the ones the stylesheets already use', async () => {
  assert.equal(phonePortraitQuery, '(max-width: 600px)');
  assert.equal(phoneLandscapeQuery, '(orientation: landscape) and (max-height: 520px)');
  assert.ok((await read('skin.css')).includes('@media (max-height: 520px) and (orientation: landscape)'));
});

test('scoreboard and menu rules key on html[data-layout], not on the screen width', async () => {
  for (const name of sheets) {
    const source = await read(name);
    const portraitOnly = mediaBlocks(source, '(max-width: 600px)').flatMap(selectorsIn).filter(phoneScoreboard);
    assert.deepEqual(portraitOnly, [], name + ': phone header rules must also reach a phone held sideways');
    const desktopOnly = [...mediaBlocks(source, '(min-width: 601px)'), ...mediaBlocks(source, '(min-width: 601px) and (pointer: coarse)')]
      .flatMap(selectorsIn).filter(selector => phoneScoreboard(selector) && !selector.includes('phone-landscape'));
    assert.deepEqual(desktopOnly, [], name + ': desktop header strips must step aside for a phone held sideways');
  }
});

test('a phone held sideways docks its rails inside the safe area, clear of edge swipes', async () => {
  const hud = await read('hud.css');
  const root = hud.match(/:root\[data-layout="phone-landscape"\] \{([^}]*)\}/)?.[1] ?? '';
  // 16px to the rail, plus its 8px padding (shot rail) or the 8px either side of the 44px fine-aim strip in the 60px dock.
  assert.match(root, /--edge-l: max\(16px, env\(safe-area-inset-left/);
  assert.match(root, /--edge-r: max\(16px, env\(safe-area-inset-right/);
  assert.match(root, /--dock-w: 60px/);
  assert.match(hud, /:root\[data-layout="phone-landscape"\] \.vertical-controls footer\.game-hud \{[^}]*padding: 6px 8px/);
  assert.match(hud, /:root\[data-layout="phone-landscape"\] \.vertical-controls footer\.game-hud \{[^}]*max-height: calc\(100dvh/);
  assert.match(hud, /:root\[data-layout="phone-landscape"\] \.camera-zoom\.game-hud \{[^}]*max-height: calc\(100dvh/);
  // The pull track is sized from the screen height so the rail fits a 360px-tall phone without scrolling.
  const rail = hud.match(/:root\[data-layout="phone-landscape"\] \.vertical-controls footer\.game-hud \{([^}]*)\}/)?.[1] ?? '';
  const stroke = rail.match(/--rail-stroke: clamp\((\d+)px, calc\(100dvh - var\(--edge-t\) - var\(--edge-b\) - (\d+)px\), (\d+)px\)/);
  assert.ok(stroke);
  const [, min, rest] = stroke.map(Number);
  assert.ok(360 - 8 - 8 - rest >= min, 'a 360px-tall phone still gets more than the shortest track');
  assert.match(hud, /:root \{ --safe-t: env\(safe-area-inset-top, 0px\); --safe-r: env\(safe-area-inset-right, 0px\); --safe-b: env\(safe-area-inset-bottom, 0px\); --safe-l: env\(safe-area-inset-left, 0px\); \}/);
});

test('the shot and zoom rails have no captions, no ball in the cue tray and nothing to scroll', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const footer = page.match(/<footer class="game-hud"[\s\S]*?<\/footer>/)[0];
  assert.doesNotMatch(footer, /control-label|hud-label|cue-target/);
  const zoom = page.match(/<aside class="camera-zoom game-hud"[\s\S]*?<\/aside>/)[0];
  assert.doesNotMatch(zoom, /control-label|<small/);
  // Icons stand in for the captions, and each one exists in the sprite.
  for (const name of ['zoom', 'aim']) {
    assert.ok(zoom.includes('href="#i-' + name + '"'), name);
    assert.ok(page.includes('<symbol id="i-' + name + '"'), name);
  }
  // Without visible captions, each control still has a spoken name.
  for (const id of ['lockAim', 'tip', 'powerValue', 'stroke']) assert.match(footer, new RegExp('id="' + id + '"[^>]*aria-label="'), id);
  const rails = [...(await read('hud.css')).matchAll(/\.vertical-controls footer\.game-hud \{([^}]*)\}/g)].map(match => match[1]);
  assert.ok(rails.length >= 2);
  for (const rail of rails) assert.doesNotMatch(rail, /overflow/);
  assert.match(rails[0], /--rail-stroke: clamp\(84px, calc\(100dvh - 200px\), 200px\)/);
});

test('the settings sheets key on html[data-layout], not on the screen width', async () => {
  for (const name of [...sheets, 'game.css']) {
    const source = await read(name);
    const widthOnly = mediaBlocks(source, '(max-width: 600px)').flatMap(selectorsIn)
      .filter(selector => /settings-|desktop-control-settings/.test(selector));
    assert.deepEqual(widthOnly, [], name + ': a phone held sideways must get the same settings sheet rules');
  }
});

test('no phone rule hides the scoreboard or the next ball', async () => {
  // Ball visibility: on a phone the compact strip carries ownership and the next ball, so no rule keyed on a phone
  // layout may take #score, #ballOn or #mobileBallOn off the screen (the world chip steps aside instead).
  for (const name of sheets) {
    const css = (await read(name)).replace(/\/\*[\s\S]*?\*\//g, '');
    const hiding = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => /display\s*:\s*none|visibility\s*:\s*hidden/.test(body))
      .flatMap(([, selector]) => splitList(selector))
      .filter(selector => /\[data-layout(\^)?="phone/.test(selector) && /(#score|#ballOn|#mobileBallOn)(?![\w-])\s*$/.test(selector));
    assert.deepEqual(hiding, [], name);
  }
});
