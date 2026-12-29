import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const cloud = await loadSource('cloud-save');

/** A Storage-shaped map for the pure helpers. */
function store(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: index => [...map.keys()][index] ?? null,
    getItem: key => map.has(key) ? map.get(key) : null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
    dump: () => Object.fromEntries(map),
  };
}

test('the cloud save carries progress in every world and leaves device-only keys behind', () => {
  const local = store({
    'billiard-career-v1': '{"club":1}', 'cartoon:billiard-career-v1': '{"toon":1}', 'cue-master-profile-v1': '{}',
    'billiard-player-name': 'Ali', 'cue-master-experience': 'neon',
    'cue-master-page': 'x', 'cartoon:cue-master-page': 'x', 'billiard-tv': '1', 'billiard-graphics': 'High',
    'cue-master-orientation': 'any', 'cue-master-season': 'winter', 'cue-master-cloud-synced': '5', 'cue-master-people': '2:unable',
  });
  assert.deepEqual(Object.keys(cloud.collectEntries(local)).sort(),
    ['billiard-career-v1', 'billiard-player-name', 'cartoon:billiard-career-v1', 'cue-master-experience', 'cue-master-profile-v1']);
  // A season opt-out for one year is the player's choice, not the screen's.
  assert.equal(cloud.isDeviceOnly('cue-master-season-winter-2026'), false);
});

test('restoring replaces carried keys, removes stale ones and keeps device-only keys', () => {
  const local = store({ 'billiard-career-v1': 'old', 'neon:cue-master-daily-v1': 'stale', 'billiard-tv': '1', 'cue-master-cloud-synced': '9' });
  cloud.applyEntries(local, { 'billiard-career-v1': 'new', 'arena:billiard-career-v1': 'arena', 'billiard-tv': 'ignored' });
  assert.deepEqual(local.dump(), { 'billiard-career-v1': 'new', 'arena:billiard-career-v1': 'arena', 'billiard-tv': '1', 'cue-master-cloud-synced': '9' });
});

test('a save round-trips, and anything else is refused', () => {
  const entries = { a: '1', 'billiard-career-v1': '{"x":[1,2]}' };
  assert.deepEqual(cloud.decodeSave(cloud.encodeSave(entries, 123)), { savedAt: 123, entries });
  for (const text of ['', 'nope', '{}', '{"v":2,"savedAt":1,"entries":{}}', '{"v":1,"entries":{}}', '{"v":1,"savedAt":1}']) {
    assert.equal(cloud.decodeSave(text), null, text);
  }
  assert.deepEqual(cloud.decodeSave('{"v":1,"savedAt":1,"entries":{"a":"1","b":2}}').entries, { a: '1' });
});

test('the fingerprint ignores key order and changes with any value', () => {
  assert.equal(cloud.fingerprint({ a: '1', b: '2' }), cloud.fingerprint({ b: '2', a: '1' }));
  assert.notEqual(cloud.fingerprint({ a: '1' }), cloud.fingerprint({ a: '2' }));
});

test('at launch the newer copy wins, and the player is asked before their own progress is replaced', () => {
  const progress = { 'billiard-career-v1': '{"wins":3}' };
  const settingsOnly = { 'billiard-player-name': 'Ali' };
  const remote = (savedAt, entries = { 'billiard-career-v1': '{"wins":9}' }) => ({ savedAt, entries });
  assert.equal(cloud.launchAction(null, settingsOnly, []), 'none');
  assert.equal(cloud.launchAction(null, progress, []), 'upload');
  assert.equal(cloud.launchAction(remote(50, progress), progress, []), 'in-sync');
  assert.equal(cloud.launchAction(remote(50), progress, [50]), 'upload', 'this device moved on since its own last save');
  assert.equal(cloud.launchAction(remote(70), progress, [50, 70]), 'upload', 'a save that finished while the page was closing is still ours');
  assert.equal(cloud.launchAction(remote(90), settingsOnly, []), 'auto', 'a new phone takes the cloud copy');
  assert.equal(cloud.launchAction(remote(90), progress, [50]), 'ask', 'both have progress: the player chooses');
  // Another device's clock may run slow: an older stamp that is not ours is still theirs, never overwritten unasked.
  assert.equal(cloud.launchAction(remote(10), progress, [50]), 'ask');
});

test('an upload only replaces a snapshot this device wrote', () => {
  assert.equal(cloud.mayReplace(null, []), true);
  assert.equal(cloud.mayReplace({ savedAt: 50, entries: {} }, [50]), true);
  assert.equal(cloud.mayReplace({ savedAt: 60, entries: {} }, [50]), false, 'another device saved while this app sat in the background');
  assert.equal(cloud.mayReplace({ savedAt: 10, entries: {} }, [50]), false);
});

test('uploads wait for a launch check that worked, and closing the question changes nothing', async () => {
  const source = await readFile(new URL('../src/cloud-save.ts', import.meta.url), 'utf8');
  assert.match(source, /if \(!cloudSaveAvailable\(\) \|\| launchState\(\) !== 'ready'\) return Promise\.resolve\(\);/);
  assert.match(source, /if \(choice === 'later'\) \{[\s\S]*?setLaunchState\('held'\);\s*return;/);
  assert.match(source, /if \(!signedIn\) return retryLater\(\);/);
  // Every ordinary upload checks the account first; only the player's own choice replaces another device's copy.
  assert.match(source, /if \(!replace\) \{[\s\S]*?mayReplace\(remote, ownSaves\(\)\)/);
  assert.match(source, /localStorage\.setItem\(pendingKey, String\(savedAt\)\);[\s\S]*?await call\('save'/);
  assert.match(source, /void saveNow\(true\);/);
  assert.doesNotMatch(source, /await saveNow\(/, 'the launch never waits for an upload: it has no time limit'); 
  assert.doesNotMatch(source, /savedAt <= /, 'saves from different devices are never ordered by their clocks');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const dialog = html.match(/<dialog class="ui-dialog" id="cloudRestore"[\s\S]*?<\/dialog>/)?.[0] ?? '';
  for (const value of ['restore', 'keep', 'later']) assert.match(dialog, new RegExp(`value="${value}"`));
  assert.match(dialog, /id="cloudRestoreDate"/);
  // Players the automatic sign-in missed can sign in from Settings → Profile (Android app only, hidden elsewhere).
  const section = html.match(/<fieldset id="cloudSaveSettings" hidden>[\s\S]*?<\/fieldset>/)?.[0] ?? '';
  assert.match(section, /id="playGamesSignIn"/);
  assert.match(section, /id="cloudSaveStatus" role="status"/);
  assert.match(source, /call<\{ signedIn: boolean; error\?: string \}>\('authenticate'\)/);
  // Every way a sign-in can end says something, and a finished one goes on to the online cities.
  assert.match(source, /if \(!signedIn\) \{[\s\S]*?status\.textContent = t\('Sign-in did not finish\.[\s\S]*?return;/);
  assert.match(source, /wishOnline\(\);[\s\S]*?await syncOnLaunch\(\);[\s\S]*?openOnline\(\)/);
});

test('the Android app ships the Play Games v2 SDK, the project ID and the save and load commands', async () => {
  const plugin = new URL('../src-tauri/plugins/play-games/', import.meta.url);
  const gradle = await readFile(new URL('android/build.gradle.kts', plugin), 'utf8');
  assert.match(gradle, /implementation\("com\.google\.android\.gms:play-services-games-v2:[\d.]+"\)/);
  const ids = await readFile(new URL('android/src/main/res/values/games-ids.xml', plugin), 'utf8');
  assert.match(ids, /<string name="game_services_project_id" translatable="false">585091725477<\/string>/);
  const manifest = await readFile(new URL('android/src/main/AndroidManifest.xml', plugin), 'utf8');
  assert.match(manifest, /android:name="com\.google\.android\.gms\.games\.APP_ID"\s+android:value="@string\/game_services_project_id"/);
  const kotlin = await readFile(new URL('android/src/main/java/PlayGamesPlugin.kt', plugin), 'utf8');
  for (const command of ['status', 'authenticate', 'save', 'load']) assert.match(kotlin, new RegExp(`@Command\\s+fun ${command}\\(invoke: Invoke\\)`));
  assert.match(kotlin, /PlayGamesSdk\.initialize\(activity\)/);
  assert.match(kotlin, /commitAndClose/);
  const app = await readFile(new URL('../src-tauri/Cargo.toml', import.meta.url), 'utf8');
  assert.match(app, /tauri-plugin-play-games = \{ path = "plugins\/play-games" \}/);
  const lib = await readFile(new URL('../src-tauri/src/lib.rs', import.meta.url), 'utf8');
  assert.match(lib, /tauri_plugin_play_games::init\(\)/);
  const capability = JSON.parse(await readFile(new URL('../src-tauri/capabilities/android-play-games.json', import.meta.url), 'utf8'));
  assert.deepEqual(capability.permissions, ['play-games:default']);
});
