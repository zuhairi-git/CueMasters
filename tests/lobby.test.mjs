// The lobby's Cue Level chip, Today strip, This week card and Trophy Room: built from the shared panel
// recipe so every world dresses them, reachable by the TV remote and a full finger wide on touch screens.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const read = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
const html = await read('index.html');
const skin = await read('src/skin.css');
const worlds = { cartoon: await read('src/skin-cartoon.css'), neon: await read('src/skin-neon.css'), arena: await read('src/skin-arena.css') };
const home = await read('src/home.ts');

/** The markup between an element's opening tag and the matching close of the same tag name. */
function inside(id) {
  const open = html.match(new RegExp(`<(\\w+)[^>]*id="${id}"`));
  assert.ok(open, id);
  const tag = open[1];
  let depth = 0;
  const pattern = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
  pattern.lastIndex = open.index;
  for (let match; (match = pattern.exec(html));) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (!depth) return html.slice(open.index, match.index);
  }
  assert.fail('unclosed ' + id);
}

test('the lobby cards wear each world\'s panel recipe and drop textures on low graphics', () => {
  assert.match(skin, /One recipe for every panel[^\n]*\n[^{]*\.lobby-panel/);
  for (const [name, sheet] of Object.entries(worlds)) {
    assert.match(sheet, new RegExp(`\\[data-experience=${name}\\] :is\\([^{]*\\.lobby-panel`), name);
  }
  assert.match(skin, /html\[data-fx="low"\] :is\([^)]*\.lobby-panel/);
});

test('every new lobby button joins the TV focus loop', () => {
  // The remote walks every key of the bar at the top, then every button of the screen on show.
  const bar = inside('cityPicker').match(/class="home-header"[\s\S]*?id="homeModes"/)[0];
  assert.deepEqual([...bar.matchAll(/<button[^>]*id="(\w+)"/g)].map(match => match[1]), ['mainScreenLogo', 'worldChip', 'homeLevel', 'homeShop', 'openAppSettings']);
  assert.match(home, /shopKey = document\.querySelector<HTMLButtonElement>\('#homeShop'\)/);
  assert.match(home, /\[homeLogo, worldChip, levelChip, shopKey, settingsAvatar, \.\.\.\(view \? setup : modes\)\.querySelectorAll\('button'\)\]/);
  const modes = inside('homeModes');
  for (const id of ['resumeMatch', 'quickPlay', 'dailyPlay', 'dailyShare']) assert.match(modes, new RegExp(`<button[^>]*id="${id}"`), id);
  assert.match(modes, /id="weekGoals"/);
});

test('Showdown is the headline: the first card under the title, reachable and readable in every world', () => {
  const modes = inside('homeModes');
  const order = ['cityPickerTitle', 'showdownCard', 'resumeMatch', 'quickPlay', 'dailyPlay', 'rushModeCard'].map(id => modes.indexOf(`id="${id}"`));
  assert.ok(order.every((at, index) => at > (order[index - 1] ?? -1)), order.join());
  // It opens its own ladder, so it must not carry data-mode, which is wired to the other modes' screens.
  const card = modes.match(/<button[^>]*id="showdownCard"[^>]*>/)[0];
  assert.doesNotMatch(card, /data-mode/);
  for (const id of ['showdownArt', 'showdownFace', 'showdownBoss', 'showdownProgress', 'showdownSteps', 'showdownAction']) {
    assert.equal(modes.split(`id="${id}"`).length, 2, id);
    assert.ok(home.includes(`'#${id}'`), id + ' is filled in by the lobby');
  }
  // The words stand on the badge pane, never straight on the art. A world that repaints the caption keeps it.
  for (const [name, sheet] of Object.entries({ premium: skin, ...worlds })) {
    for (const [, rule] of sheet.matchAll(/\.showdown-copy \{([^}]*)\}/g)) {
      if (/background/.test(rule)) assert.match(rule, /background: [^;]*var\(--pane-badge\)/, name);
    }
  }
});

test('an unfinished duel resumes from the saved match, and only with its own boss', () => {
  assert.match(home, /game === 'pool' && mode\?\.kind === 'showdown' && Number\.isInteger\(mode\.boss\) && bossSpecs\[mode\.boss\] && saved\.state\.showdown\?\.boss === mode\.boss/);
  // Starting a duel never silently replaces a match of a pool table the player is not looking at.
  assert.match(home, /holdsOtherSave\('pool'\)\) \{ showMainScreen\(\); showOtherSave\('pool'\); \}\s*else start\(\{ kind: 'showdown'/);
});

test('every mode card has its own scene and says that it opens: two wide doors, then three smaller ones', async () => {
  const { modeArt, modeArtIds } = await loadSource('mode-art');
  const modes = inside('homeModes');
  const cards = modes.slice(modes.indexOf('class="mode-grid"'), modes.indexOf('week-card'));
  assert.deepEqual([...cards.matchAll(/class="mode-art" data-art="(\w+)"/g)].map(match => match[1]).sort(), [...modeArtIds].sort());
  assert.doesNotMatch(cards, /mode-cta/, 'only the headline carries a Play plate');
  for (const id of modeArtIds) assert.match(modeArt(id, 'premium', 'x'), /^<svg[^>]*viewBox="0 0 320 200"/);
  const titles = ['computerModeTitle', 'onlineModeTitle', 'challengesModeTitle', 'trainingModeTitle', 'rushModeTitle'];
  assert.deepEqual([...cards.matchAll(/class="mode-title" id="(\w+)"/g)].map(match => match[1]), titles);
  assert.equal(cards.match(/<span class="mode-go" aria-hidden="true">/g).length, 5, 'an arrow on every door');
  assert.deepEqual([...cards.matchAll(/class="mode-card mode-lead (mode-\w+)"/g)].map(match => match[1]), ['mode-computer', 'mode-online']);
  // The invitation is a way to play online: a key beside that card, for a button cannot hold a button.
  assert.match(cards, /<div class="mode-tile">\s*<button class="mode-card[^"]*" id="onlineModeCard"[\s\S]*?<\/button>\s*<button class="home-back mode-invite" id="casualOnline"/);
  assert.match(skin, /#homeModes \.mode-invite \{[^}]*min-height: 44px/);
  // Nothing at the foot says again what the bar at the top says already.
  assert.doesNotMatch(modes, /id="switchWorld"/);
  assert.doesNotMatch(home, /#switchWorld'/);
});

test('progress is a shape to count: a step for each city, a dial for each goal of the week', async () => {
  assert.match(home, /#careerModeProgress'\)!\.innerHTML = modeSteps\([\s\S]*?cleared\.map\(games => games \/ careerStages\.length\)\)/);
  assert.match(home, /goalRing\(goal\.progress, goal\.target\)/);
  const { goalRing } = await loadSource('player-card');
  const fill = svg => svg.match(/progress-ring__fill"[^>]*stroke-dasharray="([^"]+)"/)?.[1], parts = svg => svg.match(/pathLength="(\d+)"/)[1];
  assert.equal(parts(goalRing(0, 5)), '5', 'five matches are five parts');
  assert.equal(fill(goalRing(0, 5)), undefined, 'none done, none lit');
  assert.equal(fill(goalRing(2, 5)), '.84 .16 .84 .16 0 5');
  assert.equal(fill(goalRing(9, 3)), '.84 .16 .84 .16 .84 .16 0 3', 'never more than there are');
  assert.equal(fill(goalRing(10, 40)), '25 100', 'forty balls fill it smoothly');
  // The dial is a picture; the words beside it carry the count for screen readers.
  assert.match(home, /class="goal-count" aria-hidden="true"/);
  assert.match(home, /class="lobby-sr">: \$\{goal\.completed \? t\('Completed'\) : count\}/);
});

test('the lobby holds still on low graphics, for reduced motion and in Neon Arcade', () => {
  assert.match(skin, /html:not\(\[data-fx="low"\]\) [^{]*\.showdown-art > svg \{ animation:/);
  const reduced = [...skin.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)].map(match => match[1]).join('\n');
  assert.match(reduced, /\.mode-art > svg, \.showdown-art > svg[^{]*\{ transition: none; \}/);
  const still = worlds.neon.match(/([^{}]*\.mode-card, \.showdown-face[^{}]*)\{ animation: none; \}/);
  assert.ok(still && still[1].includes('.showdown-art > svg'));
});

test('the lobby header groups the player, keeps settings apart and says each thing once', () => {
  const picker = inside('cityPicker');
  const header = picker.slice(picker.indexOf('class="home-header"'), picker.indexOf('id="homeModes"'));
  // The remote and the Tab key walk it in reading order: logo, world, player, shop, settings.
  const order = ['mainScreenLogo', 'worldChip', 'homeLevel', 'homeWallet', 'homeShop', 'openAppSettings'].map(id => header.indexOf(`id="${id}"`));
  assert.ok(order.every((at, index) => at > (order[index - 1] ?? -1)), order.join());
  assert.match(header, /id="openAppSettings"[^>]*aria-label="Settings"[^>]*>.*#i-gear/);
  assert.match(header, /id="homePortrait"/);
  // Coins and stars are drawn as emblems, so each one carries its word for screen readers.
  assert.match(home, /class="wallet-stat" title="\$\{label\}">[^`]*lobby-sr"> \$\{label\}/);
  // The career rank sits on the career plaque, not beside the Cue Level title.
  assert.match(home, /#careerModeProgress'\)!\.innerHTML = modeSteps\(t\(careerRank\(points\)\)/);
});

test('the bar at the top has one way into the shop and one into the profile, at every size', () => {
  const picker = inside('cityPicker'), bar = picker.slice(picker.indexOf('class="home-header"'), picker.indexOf('id="homeModes"')), rest = picker.slice(picker.indexOf('id="homeModes"'));
  assert.match(bar, /id="homeShop"[^>]*data-open-shop[^>]*>.*#i-shop.*<span>Shop</);
  assert.match(html, /<symbol id="i-shop"/);
  // The card with the player's face is the profile; a second key beside it would be the same thing twice.
  assert.match(bar, /id="homeLevel"[^>]*data-open-profile/);
  assert.equal(picker.match(/data-open-profile/g).length, 1);
  assert.doesNotMatch(rest, /data-open-shop/, 'and the shop is nowhere further down as well');
  assert.doesNotMatch(home, /levelChip\.onclick/, 'the card does one thing');
  assert.match(home, /'Level \{level\}, \{title\}\. Open your profile'/);
  // Every arrangement of the bar has a place for each part: without one it would fall into a corner of the grid.
  const areas = [...skin.matchAll(/\.home-header \{[^}]*grid-template-areas: ([^;]+);/g)].map(match => match[1]);
  assert.equal(areas.length, 2);
  for (const area of areas) for (const name of ['place', 'player', 'shop', 'settings']) assert.ok(area.includes(name), name + ' in ' + area);
  // The shop always says its name, and every key of the bar is a finger high.
  assert.doesNotMatch(skin, /\.home-shop span[^{]*\{/);
  for (const [, height] of skin.matchAll(/--home-key: (\d+)px/g)) assert.ok(Number(height) >= 44, height + 'px');
});

test('the Trophy Room is a key in the profile, wherever there is a Trophy Room to go to', async () => {
  const profile = inside('playerProfile');
  assert.match(profile, /id="playerTrophies" type="button" hidden>.*#a-trophy.*<span>Trophy Room</);
  assert.ok(profile.indexOf('id="playerTrophies"') > profile.indexOf('id="playerProfileCard"'));
  const code = await readFile(new URL('../src/player-profile.ts', import.meta.url), 'utf8');
  assert.match(code, /trophies\.hidden = fromTrophies \|\| id !== experience \|\| !trophyDoor\(\);/);
  assert.match(code, /trophies\.onclick = \(\) => \{\s*dialog\.close\(\);\s*trophyDoor\(\)\?\.\(\);/);
  // The lobby opens the door while it is on show and shuts it when a match starts.
  assert.match(home, /onOpenTrophies\(\(\) => \{\s*if \(!view\) previousButton = levelChip;\s*showProfile\(\);/);
  assert.match(home, /onOpenTrophies\(undefined\);/);
  const { onOpenTrophies, trophyDoor } = await loadSource('open-trophies');
  const gate = { hidden: true }, before = globalThis.document;
  globalThis.document = { querySelector: selector => selector === '#worldGate' ? gate : null };
  try {
    assert.equal(trophyDoor(), undefined, 'over a match');
    const open = () => {};
    onOpenTrophies(open);
    assert.equal(trophyDoor(), open);
    gate.hidden = false;
    assert.equal(trophyDoor(), undefined, 'the world gate stands in front');
  } finally { globalThis.document = before; }
});

test('the lobby and its header have one shape in every world', () => {
  const recipe = skin.match(/#cityPicker (\.home-header) \{\s*(border: [^}]*)\}/);
  for (const property of ['border', 'border-radius', 'box-shadow']) assert.match(recipe[2], new RegExp(`(^|\\n\\s*)${property}:`), property);
  // The bar is the one slab: its pieces lie flat in it.
  const flat = skin.match(/#cityPicker \.home-header :is\(([^{]*)\) \{ border: 0; border-radius: 8px; box-shadow: none; \}/);
  for (const piece of ['.city-picker-brand', '#worldChip', '#homeLevel', '#openAppSettings']) assert.ok(flat[1].includes(piece), piece);
  const body = skin.match(/#cityPicker #homeModes :is\(([^{]*)\) \{\s*(border: [^}]*)\}/);
  for (const piece of ['.quick-play', '.lobby-panel', '.home-games', '.mode-card', '.home-links .home-back', '.install-help']) assert.ok(body[1].includes(piece), piece);
  for (const property of ['border', 'border-radius', 'box-shadow']) {
    const value = css => css.match(new RegExp(`(?:^|\\s)${property}: ([^;]+);`))[1];
    assert.equal(value(body[2]), value(recipe[2]), property + ' matches the header');
  }
  // A world pours its own material through the --piece-* tokens and never reshapes a single piece.
  for (const [name, sheet] of Object.entries(worlds)) {
    assert.match(sheet, new RegExp(`\\[data-experience=${name}\\] :is\\(\\.home-header, #homeModes\\) \\{ --piece-image: none;`), name);
    assert.doesNotMatch(sheet, /(\.city-picker-brand|\.home-wallet|\.level-chip|\.settings-chip|\.home-shop|#worldChip|\.quick-play|\.today-card|\.streak-card|\.daily-card)[^{]*\{/, name);
    for (const [, rule] of sheet.matchAll(/(?:\.mode-card|\.mode-cta|\.home-games|\.home-games \.home-back(?:\[[^\]]*\])?) \{([^}]*)\}/g)) {
      assert.doesNotMatch(rule, /(^|\s)(border|border-radius|border-color|box-shadow):/, name);
    }
  }
});

test('the Daily Table share key is a full finger wide on touch screens', () => {
  const coarse = [...skin.matchAll(/@media \(pointer: coarse\) \{([\s\S]*?)\n\}/g)].map(match => match[1]).join('\n');
  assert.match(coarse, /\.daily-share \{ min-height: 44px; \}/);
  // Quick Play and the level chip are taller than a finger in every layout.
  assert.match(skin, /\.quick-play \{[^}]*min-height: 64px/);
  assert.match(skin, /\.home-today \.quick-play \{[^}]*min-height: (5[2-9]|6\d)px/);
});

test('the Trophy Room has its card, road, records, games, cups, rivals and accolades, all from the sheets', async () => {
  const home = await readFile(new URL('../src/home.ts', import.meta.url), 'utf8');
  const room = home.slice(home.indexOf('function trophyRoom('), home.indexOf('function selectionCard('));
  const parts = ['playerCard()', 'levelRoad(', 'recordWall(', 'gameCards(', 'cupShelf()', 'rivalRow()', "panel('accolade'"];
  assert.deepEqual([...parts].sort((a, b) => room.indexOf(a) - room.indexOf(b)), parts);
  assert.ok(parts.every(part => room.includes(part)));
  // One ball for every title: the road is laid for eight.
  const { levelTitles } = await loadSource('progression');
  assert.equal(levelTitles.length, 8);
  assert.match(skin, /\.level-road \{[^}]*repeat\(8,/);
  // Only pictures are dimmed for what is still to be won, never the words beside them.
  for (const [, selector, body] of skin.matchAll(/^([^{}\n]*(?::not\(\[data-(?:reached|won)\]\)|data-locked)[^{}\n]*) \{([^}]*)\}/gm)) {
    if (/opacity|filter/.test(body)) assert.doesNotMatch(selector, /(row-name|road-title|li:not\(\[[\w-]+\]\)|li\[data-locked\])\s*(,|$)/, selector);
  }
  // Every key on it is a full finger tall.
  for (const key of ['game-card__play', 'player-card__edit']) assert.match(skin, new RegExp(`\\.${key} \\{[^}]*min-height: 44px`));
});

test('Neon Arcade keeps its medals muted and its glow on the --halo token', () => {
  const lobby = worlds.neon.split('\n').filter(line => /level-number|lobby-bar|accolade|tier-mark/.test(line)).join('\n');
  for (const colour of lobby.match(/#[0-9a-f]{6}/gi) ?? []) {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16));
    assert.ok(Math.max(r, g, b) > 4 && Math.min(r, g, b) < 251, colour + ' is neither black nor white');
    assert.ok(!(Math.max(r, g, b) > 200 && Math.min(r, g, b) < 40), colour + ' is cut with grey');
  }
  assert.doesNotMatch(lobby, /animation|rgba\(\s*\d+,\s*\d+,\s*\d+,\s*\.[1-9]\d*\)\s*,\s*0 0/);
  // A glow is an outer shadow with blur and no offset; insets are rings, not light.
  for (const glow of lobby.matchAll(/(?:^|[,:]\s*)0 0 [1-9]\d*px (var\(--[\w-]+\)|[^;,]+)/gm)) assert.equal(glow[1].trim(), 'var(--halo)');
});
