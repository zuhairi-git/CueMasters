// The first screen shows the player and the doors, nothing else: looks are chosen in Settings. And the Google
// account: signing in, the player's Play Games name and picture, and signing out of the game on this device.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { loadSource } from './load-source.mjs';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const element = id => html.match(new RegExp(`<(\\w+)[^>]*id="${id}"[\\s\\S]*?</\\1>`))?.[0] ?? '';

function storage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; }, key: index => [...map.keys()][index] ?? null,
    getItem: key => map.get(key) ?? null, setItem: (key, value) => { map.set(key, String(value)); }, removeItem: key => { map.delete(key); },
  };
}

test('a new player starts in the Emerald Lounge with smooth emerald panels; a look already chosen stays', async () => {
  globalThis.document ??= { querySelector: () => null };
  const look = await loadSource('lobby-backdrop');
  globalThis.localStorage = storage();
  assert.equal(look.savedBackdrop('premium'), 'emerald');
  assert.equal(look.savedPanel('premium'), 'smooth');
  assert.equal(look.startingTheme('premium'), 'emerald');
  assert.equal(look.savedPanelColour('premium'), 'emerald');
  for (const world of ['cartoon', 'neon', 'arena']) assert.equal(look.startingTheme(world), undefined, world + ' keeps its own default');
  globalThis.localStorage = storage({ 'billiard-home-background': 'golden', 'cue-panel-material': 'oak' });
  assert.equal(look.savedBackdrop('premium'), 'golden');
  assert.equal(look.savedPanel('premium'), 'oak');
  assert.equal(look.startingTheme('premium'), undefined, 'and so does the theme seen with it');
  // The page is drawn with the default before any script has run.
  assert.match(html, /class="background-art home-backdrop" data-background="emerald"/);
  assert.deepEqual([...html.matchAll(/data-background-choice="(\w+)" aria-pressed="true"/g)].map(match => match[1]), ['emerald']);
});

test('the world gate offers the profile and no look to choose; Settings has them all', () => {
  const gate = html.slice(html.indexOf('id="worldGate"'), html.indexOf('id="cityPicker"'));
  assert.doesNotMatch(gate, /swatch|backdrop|panel/i);
  assert.match(gate, /id="gateProfile"[^>]*data-open-profile[^>]*aria-controls="playerProfile"/);
  assert.match(gate, /id="gateSignIn"[^>]*hidden>Sign in with Google</);
  const settings = html.slice(html.indexOf('id="appSettings"'), html.indexOf('id="homeBackgroundSettings"'));
  for (const id of ['openHomeBackground', 'lobbyBackdropField', 'panelField', 'panelColourField']) assert.ok(settings.includes(`id="${id}"`), id);
  // The lobby reaches the same profile, from the card with the player's face that the TV remote walks to.
  const header = html.slice(html.indexOf('class="home-header"'), html.indexOf('id="homeModes"'));
  assert.match(header, /<button[^>]*id="homeLevel"[^>]*data-open-profile/);
});

test('both account cards have every part the code fills in, and only Android offers the sign-in', () => {
  for (const card of [element('cloudSaveSettings'), html.slice(html.indexOf('id="playerAccount"'), html.indexOf('</fieldset>', html.indexOf('id="playerAccount"')))]) {
    for (const part of ['account-picture', 'account-name', 'account-status', 'account-sign-in', 'account-sign-out']) assert.ok(card.includes(part), part);
    assert.match(card, /account-sign-out" type="button" hidden/);
  }
  assert.match(html, /id="playerAccountSignIn" type="button" hidden/);
  assert.match(html, /id="playerAccountStatus"[^>]*>Google sign-in is available in the Android app\./);
});

test('the profile opens on the card, with a key per world and the fields folded away', () => {
  const profile = html.slice(html.indexOf('id="playerProfile"'), html.indexOf('</dialog>', html.indexOf('id="playerProfile"')));
  const order = ['playerProfileWorlds', 'playerProfileCard', 'playerTrophies', 'playerProfileFields', 'playerProfileName', 'playerProfileAvatars', 'playerAccount'];
  assert.deepEqual([...order].sort((a, b) => profile.indexOf(`id="${a}"`) - profile.indexOf(`id="${b}"`)), order);
  assert.match(profile, /id="playerProfileFields" hidden/);
  assert.match(html, /id="gatePortrait" data-player-portrait/);
});

test('a player card shows how far the player is in its own world', async () => {
  globalThis.document = {
    documentElement: { lang: 'en' },
    createElement: () => ({ dataset: {} }),
    querySelector: selector => selector.includes('world-door') ? { outerHTML: `<svg><g id="wg-sky"/><path fill="url(#wg-sky)" data-from='${selector}'/></svg>` } : null,
  };
  const day = new Date(), today = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(part => String(part).padStart(2, '0')).join('-');
  const career = cities => JSON.stringify({ clears: cities, bonuses: {}, coins: 5, points: 5, owned: ['Carbon Black'], equipped: 'Carbon Black' });
  globalThis.localStorage = storage({
    'cartoon:cue-master-profile-v1': JSON.stringify({ xp: 100 + 140 + 45, games: { pool: { matches: 9, wins: 7 }, snooker: { wins: 2 } }, streak: { current: 4, longest: 6, chalk: 1, last: today } }),
    'cartoon:billiard-career-v1': career({ sunnybay: { 0: 'x', 9: 'x' }, jungle: { 0: 'x' } }),
    'cartoon:nineball-career-v1': career({ sunnybay: { 9: 'x' } }),
  });
  const { playerCard } = await loadSource('player-card');
  const text = card => card.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const toon = playerCard('cartoon');
  assert.match(toon.innerHTML, /stroke-dasharray="25 100"/, '45 of the 180 XP to level 4');
  assert.match(text(toon), /Toon Town .*Level 3 · \S.* 135 XP to level 4 /);
  assert.match(text(toon), /Wins 9 .*City titles 2\/15 .*Streak 4 days/);
  assert.match(text(toon), /1 chalk saved/);
  assert.equal(toon.innerHTML.match(/class="chalk" data-held/g).length, 1);
  assert.match(toon.innerHTML, /data-world="cartoon"/, "the scene is that world's own door");
  // The door's gradients cannot be used while the gate is closed: the drawing brings its own.
  const sky = toon.innerHTML.match(/id="(card\d+-sky)"/)[1];
  assert.ok(toon.innerHTML.includes(`url(#${sky})`));
  assert.doesNotMatch(toon.innerHTML, /wg-/);
  // Another world is another career, and a new player's card has no dead ends.
  const club = playerCard('premium');
  assert.match(text(club), /The Grand Club .*Level 1 · Newcomer 100 XP to level 2 /);
  assert.match(text(club), /Wins 0 .*City titles 0\/15 .*Streak 0 days/);
  assert.match(club.innerHTML, /data-player-name/);
  assert.match(club.innerHTML, /data-player-portrait/);
  assert.match(club.innerHTML, /data-edit-profile/);
});

/** cloud-save.ts as the Android app runs it, with Play Games played by `answer`. */
async function androidAccount(answer) {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('../src/cloud-save.ts', import.meta.url))], bundle: true, write: false, format: 'esm', logLevel: 'silent',
    define: { 'import.meta.env': '{"MODE":"native"}' },
    plugins: [{ name: 'play-games', setup(bundle) {
      bundle.onResolve({ filter: /^@tauri-apps\/api\/core$/ }, () => ({ path: 'core', namespace: 'play' }));
      bundle.onLoad({ filter: /.*/, namespace: 'play' }, () => ({ contents: 'export const invoke = (command, args) => globalThis.playGames(command, args);' }));
    } }],
  });
  const calls = [];
  globalThis.playGames = async (command, args) => { const name = command.split('|')[1]; calls.push(name); return answer(name, args); };
  // The limits the page sets on Play Games run for up to two minutes: they must not keep the test open.
  globalThis.window = { clearTimeout, setTimeout: (...args) => setTimeout(...args).unref() };
  globalThis.localStorage = storage({ 'billiard-career-v1': '{"wins":3}' });
  globalThis.sessionStorage = storage();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'Android' } });
  globalThis.document = { documentElement: { lang: 'en' }, visibilityState: 'visible', addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
  const cloud = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + '\n//' + Math.random()).toString('base64'));
  const parts = {};
  const card = { dataset: {}, querySelector: selector => parts[selector] ??= {
    hidden: false, disabled: false, textContent: '', src: '', focus() {},
    toggleAttribute(name, on) { this[name] = on; }, removeAttribute(name) { this[name] = ''; },
  } };
  return { cloud, card, parts, calls };
}
const settle = () => new Promise(resolve => { setTimeout(resolve, 20); });

test('signing in shows the Play Games name and picture; signing out lets go of the account until the next sign-in', async () => {
  const saves = [];
  const { cloud, card, parts, calls } = await androidAccount((name, args) => {
    if (name === 'status' || name === 'authenticate') return { signedIn: true };
    if (name === 'player') return { name: 'Cue Ace', picture: 'data:image/png;base64,AAAA' };
    if (name === 'load') return { found: saves.length > 0, data: saves.at(-1) ?? '' };
    if (name === 'save') { saves.push(args.data); return {}; }
  });
  const signIn = cloud.installAccountCard(card);
  assert.equal(card.dataset.signed, 'out');
  await signIn();
  await settle();
  assert.equal(card.dataset.signed, 'in');
  assert.equal(parts['.account-name'].textContent, 'Cue Ace');
  assert.equal(parts['.account-picture img'].src, 'data:image/png;base64,AAAA');
  assert.equal(parts['.account-picture img'].hidden, false);
  assert.equal(parts['.account-sign-in'].hidden, true);
  assert.equal(parts['.account-sign-out'].hidden, false);
  assert.equal(saves.length, 1, 'the progress went up');

  // New progress goes up with the sign-out itself, and nothing after it does.
  localStorage.setItem('billiard-career-v1', '{"wins":4}');
  parts['.account-sign-out'].onclick();
  await settle();
  assert.equal(card.dataset.signed, 'out');
  assert.match(parts['.account-status'].textContent, /^Signed out on this device/);
  assert.equal(parts['.account-name'].textContent, 'Google Play Games');
  assert.equal(parts['.account-picture img'].hidden, true);
  assert.equal(saves.length, 2);
  assert.equal(localStorage.getItem('billiard-career-v1'), '{"wins":4}', 'the progress stays on the device');

  localStorage.setItem('billiard-career-v1', '{"wins":5}');
  calls.length = 0;
  await cloud.syncOnLaunch();
  await cloud.saveNow();
  await cloud.refreshAccount();
  await settle();
  assert.deepEqual(calls, [], 'a signed-out game does not ask Play Games anything, though the device is still signed in');
  assert.equal(card.dataset.signed, 'out');

  await signIn();
  await settle();
  assert.equal(card.dataset.signed, 'in');
  assert.equal(saves.length, 3, 'signing in again picks the saving up where it stopped');
});

test('a sign-in that is closed says so, and a picture that is not one is not shown', async () => {
  let accept = false;
  const { cloud, card, parts } = await androidAccount(name => name === 'authenticate' || name === 'status' ? { signedIn: accept }
    : name === 'player' ? { name: 'Cue Ace', picture: 'https://example.com/x.png' } : name === 'load' ? { found: false, data: '' } : {});
  const signIn = cloud.installAccountCard(card);
  await signIn();
  assert.equal(card.dataset.signed, 'out');
  assert.match(parts['.account-status'].textContent, /^Sign-in did not finish/);
  assert.equal(parts['.account-sign-in'].disabled, false);
  accept = true;
  await signIn();
  await settle();
  assert.equal(parts['.account-name'].textContent, 'Cue Ace');
  assert.equal(parts['.account-picture img'].hidden, true);
});

test('the Android plugin answers every command the page calls', async () => {
  const plugin = new URL('../src-tauri/plugins/play-games/', import.meta.url);
  const [kotlin, commands, permissions] = await Promise.all(['android/src/main/java/PlayGamesPlugin.kt', 'build.rs', 'permissions/default.toml']
    .map(name => readFile(new URL(name, plugin), 'utf8')));
  for (const command of ['status', 'authenticate', 'player', 'save', 'load']) {
    assert.match(kotlin, new RegExp(`@Command\\s+fun ${command}\\(invoke: Invoke\\)`), command);
    assert.ok(commands.includes(`"${command}"`) && permissions.includes(`"allow-${command}"`), command);
  }
});
