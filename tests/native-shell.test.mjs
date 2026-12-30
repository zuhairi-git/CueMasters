// What the Android app does for the page: full screen, holding the screen, and room for the system bars.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { androidShell, shellOrientation } = await loadSource('native-shell');
const { lockScreen } = await loadSource('orientation');
const { installFullscreenControl } = await loadSource('fullscreen');
const read = async file => (await readFile(new URL('../' + file, import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
const shell = (turns = true) => ({ on: false, asked: [], isFullscreen() { return this.on; }, setFullscreen(on) { this.on = on; }, lockOrientation(choice) { this.asked.push(choice); return turns && choice !== 'auto'; } });

test('only the Android app has a shell', () => {
  assert.equal(androidShell(), undefined);
  assert.equal(shellOrientation(), undefined);
});

test('the app holds the screen without full screen, and says so where Android does not let it', async () => {
  const phone = globalThis.CueShell = shell();
  try {
    assert.equal(await lockScreen('landscape'), true);
    assert.equal(await lockScreen('auto'), false);
    assert.deepEqual(phone.asked, ['landscape', 'auto']);
    globalThis.CueShell = shell(false);
    assert.equal(await lockScreen('portrait'), false, 'a tablet turns as it likes');
  } finally { delete globalThis.CueShell; }
});

test('full screen in the app goes through its window, which remembers it when the page is loaded again', async () => {
  const app = globalThis.CueShell = shell();
  const label = { textContent: '' }, attributes = {};
  const button = { querySelector: name => name === '.hud-label' ? label : null, setAttribute(name, value) { attributes[name] = value; } };
  // The page's own full screen is there as well, and must not be asked: the app's window refuses it.
  globalThis.document = { documentElement: { requestFullscreen() { throw new Error('refused'); } }, exitFullscreen() {}, addEventListener() {} };
  globalThis.window = { clearTimeout() {}, setTimeout() {} };
  try {
    installFullscreenControl(button, {});
    assert.equal(label.textContent, 'Full screen');
    await button.onclick();
    assert.equal(app.on, true);
    assert.equal(label.textContent, 'Exit full screen');
    assert.equal(attributes['aria-pressed'], 'true');
    installFullscreenControl(button, {});
    assert.equal(label.textContent, 'Exit full screen', 'after a reload');
    await button.onclick();
    assert.equal(app.on, false);
  } finally { for (const name of ['CueShell', 'document', 'window']) delete globalThis[name]; }
});

test('the shell in Kotlin answers to the names the page calls, and the build puts it in place', async () => {
  const kotlin = await read('src-tauri/android/CueShell.kt'), page = await read('src/native-shell.ts'), prepare = await read('scripts/prepare-native.mjs');
  const calls = [...page.slice(page.indexOf('interface AndroidShell'), page.indexOf('\n}')).matchAll(/^  (\w+)\(/gm)].map(match => match[1]);
  assert.deepEqual(calls, ['isFullscreen', 'setFullscreen', 'lockOrientation']);
  for (const name of calls) assert.match(kotlin, new RegExp('@JavascriptInterface\\n  fun ' + name + '\\('), name);
  assert.match(kotlin, /addJavascriptInterface\(shell, "CueShell"\)/);
  assert.match(kotlin, /@Keep\nclass CueShell/);
  // Room is made for the bars only where the WebView does not tell the page about them, or it would be left twice.
  assert.match(kotlin, /if \(version\(activity\) < KNOWS_BARS\) keepClear\(activity\)/);
  assert.match(kotlin, /setInsets\(taken, Insets\.NONE\)/);
  assert.match(prepare, /copyFile\(new URL\('\.\.\/src-tauri\/android\/CueShell\.kt'/);
  assert.match(prepare, /CueShell\.attach\(this, webView\)/);
});
