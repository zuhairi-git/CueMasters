import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../src/', import.meta.url);
const finnish = JSON.parse(await readFile(new URL('locales/fi.json', root), 'utf8'));

/** Every message literal handed to `t()`: the whole first argument, or a branch of a ternary that is the first
 * argument (t(on ? 'Sound on' : 'Sound off')). Calls built from variables or `${}` are the caller's business. */
function literalMessages(source) {
  const messages = [];
  const call = /(?<![\w$.])t\(/g;
  // A literal from its opening quote; returns the index of its closing quote.
  const close = (at, quote) => {
    let end = at + 1;
    while (end < source.length && source[end] !== quote) end += source[end] === '\\' ? 2 : 1;
    return end;
  };
  for (let match; (match = call.exec(source));) {
    const literals = [];
    let depth = 0;
    let at = call.lastIndex;
    for (; at < source.length; at++) {
      const char = source[at];
      if (char === '\'' || char === '"' || char === '`') {
        const end = close(at, char);
        literals.push([at, end]);
        at = end;
      } else if ('([{'.includes(char)) depth++;
      else if (')]}'.includes(char) || char === ',') {
        if (!depth) break;
        if (char !== ',') depth--;
      }
    }
    const argument = [call.lastIndex, at];
    call.lastIndex = at;
    for (const [start, end] of literals) {
      const literal = source.slice(start, end + 1);
      if (literal.startsWith('`') && literal.includes('${')) continue;
      const before = source.slice(argument[0], start).trimEnd();
      const after = source.slice(end + 1, argument[1]).trimStart();
      // The whole argument, or a ternary branch; t('city' in mode ? …) translates an expression instead.
      const whole = !before && !after;
      const branch = /[?:]$/.test(before) && (!after || after.startsWith(':'));
      // The literal was matched quote to quote, so evaluating it only resolves its escapes.
      if (whole || branch) messages.push((0, eval)(literal));
    }
  }
  return messages;
}

const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();

test('the literal scanner reads every quote style and its escapes', () => {
  const tick = '`';
  const source = [String.raw`t('It\'s on')`, String.raw`t("Say \"hi\"")`, `t(${tick}Plain${tick})`, `set('no')`, `t('city' in mode ? a : b)`,
    `t(${tick}$` + `{x}${tick})`, String.raw`t('A\\B {n}', { n })`,
    `t(on(a, [b]) ? 'Sound on' : x === 'y' ? "Muted" : ${tick}Off${tick})`, `t(cue.id)`, `t(a ? 'Go' : b, { n })`].join(' + ');
  assert.deepEqual(literalMessages(source),
    ["It's on", 'Say "hi"', 'Plain', 'A\\B {n}', 'Sound on', 'Muted', 'Off', 'Go']);
});

test('every t() literal in src has a Finnish translation', async () => {
  const missing = new Map();
  const files = (await readdir(root, { recursive: true })).filter(file => file.endsWith('.ts')).sort();
  for (const file of files) {
    for (const message of literalMessages(await readFile(new URL(file, root), 'utf8'))) {
      if (!Object.prototype.hasOwnProperty.call(finnish, message)) missing.set(message, file);
    }
  }
  assert.deepEqual([...missing].map(([message, file]) => `${file}: ${message}`), []);
});

test('every Finnish translation keeps exactly the placeholders of its source', () => {
  const broken = Object.entries(finnish)
    .filter(([source, translated]) => placeholders(source).join() !== placeholders(translated).join())
    .map(([source, translated]) => `${source} → ${translated}`);
  assert.deepEqual(broken, []);
});

test('fi.json states every source once, one pair per line', async () => {
  const lines = (await readFile(new URL('locales/fi.json', root), 'utf8')).split('\n').filter(line => line.startsWith('  "'));
  const sources = lines.map(line => JSON.parse(`{${line.replace(/,\s*$/, '')}}`)).map(pair => Object.keys(pair)[0]);
  const repeated = sources.filter((source, index) => sources.indexOf(source) !== index);
  assert.deepEqual(repeated, []);
  assert.equal(sources.length, Object.keys(finnish).length);
});

test('every other locale translates exactly the Finnish sources and keeps their placeholders', async () => {
  const files = (await readdir(new URL('locales/', root))).filter(file => file.endsWith('.json') && file !== 'fi.json');
  assert.ok(files.length >= 8, `only ${files.length} extra locales`);
  for (const file of files) {
    const catalog = JSON.parse(await readFile(new URL(`locales/${file}`, root), 'utf8'));
    const missing = Object.keys(finnish).filter(source => !Object.prototype.hasOwnProperty.call(catalog, source));
    const extra = Object.keys(catalog).filter(source => !Object.prototype.hasOwnProperty.call(finnish, source));
    const broken = Object.entries(catalog).filter(([source, translated]) => placeholders(source).join() !== placeholders(translated).join());
    assert.deepEqual({ file, missing, extra, broken }, { file, missing: [], extra: [], broken: [] });
  }
});

test('the language picker offers every locale file', async () => {
  const i18n = await readFile(new URL('i18n.ts', root), 'utf8');
  const files = (await readdir(new URL('locales/', root))).filter(file => file.endsWith('.json'));
  for (const file of files) assert.match(i18n, new RegExp(`from './locales/${file.replace('.', '\\.')}'`), file);
});
