// Settings and Game settings are tabbed sheets with a fixed header. These checks read index.html as
// text, so a restructure cannot drop an id the code or tests rely on, or break the tab wiring.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const finnish = JSON.parse(await readFile(new URL('../src/locales/fi.json', import.meta.url), 'utf8'));

function dialog(id) {
  const start = html.indexOf(`id="${id}"`);
  assert.ok(start >= 0, `missing #${id}`);
  const open = html.lastIndexOf('<dialog', start);
  const close = html.indexOf('</dialog>', start);
  return html.slice(open, close);
}
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const tags = (source, pattern) => [...source.matchAll(new RegExp(`<[a-z]+[^>]*${pattern}[^>]*>`, 'g'))].map(match => match[0]);

for (const id of ['appSettings', 'settings']) {
  test(`#${id}: every tab controls a panel labelled by that tab, and only the selected panel shows`, () => {
    const sheet = dialog(id);
    assert.match(sheet.slice(0, sheet.indexOf('>') + 1), /class="ui-dialog settings-sheet"/);
    const tabs = tags(sheet, 'role="tab"');
    assert.ok(tabs.length >= 4, 'expected at least four tabs');
    assert.equal(tags(sheet, 'role="tablist"').length, 1);
    const selected = tabs.filter(tab => attr(tab, 'aria-selected') === 'true');
    assert.equal(selected.length, 1, 'exactly one tab starts selected');
    for (const tab of tabs) {
      const panelId = attr(tab, 'aria-controls');
      assert.ok(panelId, `tab ${attr(tab, 'id')} needs aria-controls`);
      const panel = tags(sheet, `id="${panelId}"`)[0];
      assert.ok(panel, `missing panel #${panelId}`);
      assert.equal(attr(panel, 'role'), 'tabpanel');
      assert.equal(attr(panel, 'aria-labelledby'), attr(tab, 'id'));
      assert.equal(/\shidden(\s|>)/.test(panel), tab !== selected[0], `#${panelId} hidden state`);
      if (tab !== selected[0]) assert.equal(attr(tab, 'tabindex'), '-1');
      assert.ok(attr(tab, 'data-tab'), 'tabs are remembered by data-tab');
    }
  });

  test(`#${id}: the header sits outside the scrolling body, so the title and close button stay put`, () => {
    const sheet = dialog(id);
    const header = sheet.indexOf('class="modal-header settings-header"');
    const body = sheet.indexOf('<div class="dialog-body">');
    assert.ok(header >= 0 && body > header);
    assert.ok(sheet.indexOf('class="settings-tabs"') < body, 'the tabs do not scroll away either');
  });
}

test('the background, the panels and their colour can be changed in Settings as well as on the world gate', async () => {
  const sheet = dialog('appSettings');
  for (const id of ['lobbyBackdropField', 'panelField', 'panelColourField']) assert.ok(sheet.includes(`id="${id}"`), id);
  const { panelColours } = await loadSource('lobby-backdrop');
  const { premium } = await loadSource('world-premium');
  assert.deepEqual(panelColours.map(colour => colour.id), ['club', 'royalred', 'royalblue']);
  for (const { id } of panelColours) assert.ok(premium.themes.some(theme => theme.value === id), id + ' is a theme of the club');
  // The preview is painted in the very colour the panels get.
  const [skin, gate] = await Promise.all(['skin.css', 'gate.css'].map(name => readFile(new URL('../src/' + name, import.meta.url), 'utf8')));
  for (const { value } of premium.themes.slice(1)) {
    const pane = skin.match(new RegExp(`@tokens ${value} \\*/[^}]*--pane: (#\\w+);`))[1];
    assert.ok(gate.includes(`.panel-swatch[data-tone="${value}"] { --swatch-pane: ${pane}; }`), value);
  }
});

test('every on/off setting is a labelled switch', () => {
  for (const id of ['soundToggle', 'menuSoundToggle', 'tvToggle', 'hapticsToggle', 'guidesToggle', 'ballOnToggle', 'shotReplayToggle']) {
    const tag = tags(html, `id="${id}"`)[0];
    assert.ok(tag, `missing #${id}`);
    assert.equal(attr(tag, 'role'), 'switch', id);
    assert.match(attr(tag, 'aria-checked') ?? '', /^(true|false)$/, id);
    assert.match(attr(tag, 'class') ?? '', /\bui-switch\b/, id);
    const label = attr(tag, 'aria-labelledby');
    assert.ok(label && html.includes(`id="${label}"`), `${id} is named by an element that exists`);
    const description = attr(tag, 'aria-describedby');
    assert.ok(description && html.includes(`id="${description}"`), `${id} is described by an element that exists`);
  }
});

test('every id the code and tests rely on survives, exactly once', () => {
  const ids = [
    'settings', 'cueStyle', 'tableStyle', 'controlLayout', 'controlSide', 'game', 'opponent', 'difficulty',
    'appSettings', 'openAppSettings', 'appSettingsAvatar', 'tvToggle', 'soundToggle', 'volume', 'volumeLabel', 'soundStyle', 'soundPreview',
    'quality', 'hapticsToggle', 'hapticsLabel', 'hapticsDescription', 'pullSensitivity', 'menuSoundToggle', 'menuSoundLabel', 'menuSoundDescription',
    'homeBackgroundSettings', 'openHomeBackground', 'currentHomeBackground', 'homeBackgroundLabel', 'languagePicker', 'avatarSeat', 'avatarChoices',
    'theme', 'worldRowName', 'settingsSwitchWorld', 'openSettings', 'newMatch', 'offlinePlayerTwoName', 'offlinePlayerTwoNameRow',
    'guidesToggle', 'ballOnToggle', 'ballOnLabel', 'ballOnDescription', 'shotReplayToggle', 'shotReplayLabel', 'shotReplayDescription',
    'screenOrientation', 'trainingCueNote', 'tableStyleRow', 'gameSoundStyle', 'mobileGameMenu', 'gameMenuActions', 'mobileMenu', 'tableActions', 'closeGameMenu',
    'appTabSound', 'appTabDisplay', 'appTabControls', 'appTabProfile', 'appPanelSound', 'appPanelDisplay', 'appPanelControls', 'appPanelProfile',
    'gameTabMatch', 'gameTabAim', 'gameTabTable', 'gameTabControls', 'gamePanelMatch', 'gamePanelAim', 'gamePanelTable', 'gamePanelControls',
    'openAppSettingsFromGame', 'appSettingsReset', 'appSettingsStatus', 'soundLabel', 'soundDescription', 'tvLabel', 'tvDescription', 'guidesLabel', 'guidesDescription',
    'qualityAuto', 'difficultyRow', 'matchLockNote', 'careerEquipmentNote', 'controlLayoutNote', 'controlSidePicker', 'controlLayoutPicker',
  ];
  for (const id of ids) assert.equal(html.split(`id="${id}"`).length - 1, 1, `#${id} should appear exactly once`);
});

test('Game settings links to Settings, which opens over it for sound, display and language', () => {
  const game = dialog('settings');
  const link = tags(game, 'id="openAppSettingsFromGame"')[0];
  assert.ok(link, 'the link lives inside #settings');
  assert.equal(attr(link, 'aria-controls'), 'appSettings');
  assert.equal(attr(link, 'aria-haspopup'), 'dialog');
});

test('the shot-control pictures keep the tested selects as their source of truth', () => {
  const game = dialog('settings');
  const fallback = game.slice(game.indexOf('class="control-select-fallback" hidden'));
  assert.ok(fallback.includes('id="controlLayout"') && fallback.includes('id="controlSide"'));
  assert.equal(tags(game, 'data-control-side=').length, 2);
  assert.equal(tags(game, 'data-control-layout=').length, 2);
  for (const choice of tags(game, 'class="control-choice"')) assert.doesNotMatch(attr(choice, 'class'), /ui-button/);
});

test('the lobby-only rows of Settings carry a mark the match context can hide', () => {
  const app = dialog('appSettings');
  assert.match(app, /class="settings-world world-row"/);
  assert.equal((app.match(/class="settings-hint match-only"/g) ?? []).length, 2, 'Graphics and Play on TV both say they apply next match');
  assert.match(tags(app, 'id="qualityAuto"')[0], /aria-live="polite"/);
});

test('the new static settings text has a Finnish translation', () => {
  const strings = [
    'Profile', 'Match', 'Aim & view', 'Settings sections', 'Sound, display & language', 'Game sounds',
    'Cue strikes, ball contacts and pocket drops', 'How far you drag back for a full-power shot.', 'Applies from your next match.',
    'Reset to defaults', 'New game', 'Opponent', 'Screen orientation', 'Tournament matches keep their game, opponent and difficulty.',
    "Career matches use each city's own cue and table.", 'Shot controls side', 'Shot controls layout', 'Right hand', 'Left hand',
    'Side rail', 'Bottom bar', 'Phones held sideways always keep the shot controls on a side.',
    'Shows the ball to play next. Off keeps a smaller chip.', 'Each world has its own look, towns, career and saved match.',
    'PREFERENCES', 'MATCH SETUP', 'Settings', 'Game settings', 'Ball on chip', 'Pull-back',
  ];
  for (const text of strings) {
    assert.ok(Object.prototype.hasOwnProperty.call(finnish, text), `fi.json lacks "${text}"`);
    const escaped = text.replace(/&/g, '&amp;');
    assert.ok(html.includes(escaped) || html.includes(text), `index.html no longer shows "${text}"`);
  }
});

test('the privacy policy is linked inside the game, and the app may open only that page', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const about = page.match(/<fieldset id="aboutSettings">[\s\S]*?<\/fieldset>/)?.[0] ?? '';
  const links = [...about.matchAll(/<a [^>]*href="([^"]+)"[^>]*data-external>/g)].map(match => match[1]);
  assert.deepEqual(links, ['https://centerux.com/privacy/']);
  const capability = JSON.parse(await readFile(new URL('../src-tauri/capabilities/web-links.json', import.meta.url), 'utf8'));
  assert.deepEqual(capability.permissions[0].allow.map(entry => entry.url), links);
});

test('a full-screen settings sheet keeps its header below the status bar, either way up', async () => {
  const css = await readFile(new URL('../src/game.css', import.meta.url), 'utf8');
  for (const layout of ['phone-landscape', 'phone-portrait']) {
    const header = css.match(new RegExp(`html\\[data-layout="${layout}"\\] \\.settings-sheet \\.settings-header \\{([^}]*)\\}`))?.[1] ?? '';
    assert.match(header, /padding: max\(\d+px, var\(--safe-t, 0px\)\)/, layout);
  }
});
