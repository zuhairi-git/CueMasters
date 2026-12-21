import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { installLanguagePicker, t } = await loadSource('i18n');

test('language selection translates labels, preserves English fallback, and survives reload', () => {
  const storage = new Map();
  const render = () => {
    const title = { data: 'Choose your game', parentElement: { closest: () => null } };
    const picker = { value: '', replaceChildren(...options) { this.options = options; } };
    const choose = code => { picker.value = code; picker.onchange(); };
    globalThis.NodeFilter = { SHOW_TEXT: 4 };
    globalThis.localStorage = {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    };
    globalThis.document = {
      documentElement: { lang: 'en', dir: 'ltr' },
      querySelector: () => picker,
      querySelectorAll: () => [],
      createTreeWalker() {
        let visited = false;
        return {
          currentNode: title,
          nextNode() {
            if (visited) return false;
            visited = true;
            return true;
          },
        };
      },
      createElement: () => ({}),
    };
    installLanguagePicker();
    return { title, picker, choose };
  };

  const { title, picker, choose } = render();
  assert.deepEqual(picker.options.map(option => option.value), ['en', 'da', 'de', 'es', 'nb', 'fi', 'sv', 'tr', 'ar', 'fa']);
  assert.equal(picker.value, 'en');
  choose('fi');
  assert.equal(title.data, 'Valitse pelimuoto');
  assert.equal(document.documentElement.lang, 'fi');
  assert.equal(document.documentElement.dir, 'ltr');
  assert.equal(t('Level {level}', { level: 3 }), 'Taso 3');
  assert.equal(t('Untranslated {number}', { number: 4 }), 'Untranslated 4');
  choose('ar');
  assert.equal(document.documentElement.dir, 'rtl');
  assert.notEqual(title.data, 'Choose your game');
  choose('en');
  assert.equal(title.data, 'Choose your game');
  assert.equal(document.documentElement.dir, 'ltr');
  choose('fi');
  const reloaded = render();
  assert.equal(reloaded.title.data, 'Valitse pelimuoto');
  assert.equal(reloaded.picker.value, 'fi');
});
