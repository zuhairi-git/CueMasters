import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { prefetchFiles } from '../scripts/prefetch-game.mjs';

const chunk = (fileName, fields = {}) => ({
  type: 'chunk', fileName, isEntry: false, facadeModuleId: null, moduleIds: [], imports: [],
  viteMetadata: { importedCss: new Set() }, ...fields,
});

test('the game chunk and its own imports are prefetched, never what the lobby already loads', () => {
  const bundle = {
    'assets/index.js': chunk('assets/index.js', { isEntry: true, imports: ['assets/shared.js'],
      viteMetadata: { importedCss: new Set(['assets/index.css']) } }),
    'assets/shared.js': chunk('assets/shared.js'),
    'assets/main.js': chunk('assets/main.js', { moduleIds: ['C:\\cue\\src\\main.ts'],
      imports: ['assets/index.js', 'assets/shared.js', 'assets/babylon.js'],
      viteMetadata: { importedCss: new Set(['assets/main.css', 'assets/index.css']) } }),
    'assets/babylon.js': chunk('assets/babylon.js', { imports: ['assets/shared.js'] }),
    'assets/shader.js': chunk('assets/shader.js', { facadeModuleId: '/cue/node_modules/shader.js' }),
    'assets/index.css': { type: 'asset', fileName: 'assets/index.css' },
  };
  assert.deepEqual(prefetchFiles(bundle), { scripts: ['assets/main.js', 'assets/babylon.js'], styles: ['assets/main.css'] });
});

test('a bundle without the game chunk prefetches nothing', () => {
  assert.deepEqual(prefetchFiles({ 'assets/index.js': chunk('assets/index.js', { isEntry: true }) }), { scripts: [], styles: [] });
});

const built = new URL('../dist/index.html', import.meta.url);
const plugin = new URL('../scripts/prefetch-game.mjs', import.meta.url);
const fresh = existsSync(built) && statSync(built).mtimeMs >= statSync(plugin).mtimeMs;

test('the built page prefetches the chunk the lobby imports for a match', { skip: !fresh && 'no fresh build in dist' }, async () => {
  const html = await readFile(built, 'utf8');
  const prefetched = [...html.matchAll(/<link rel="prefetch" as="script" crossorigin href="\.\/(assets\/[^"]+)">/g)].map(match => match[1]);
  const main = prefetched.find(file => /^assets\/main-[\w-]+\.js$/.test(file));
  assert.ok(main, `no prefetch for the main chunk in ${prefetched.join(', ') || 'dist/index.html'}`);
  const entry = html.match(/<script type="module" crossorigin src="\.\/(assets\/[^"]+)">/)[1];
  const lobby = await readFile(new URL(`../dist/${entry}`, import.meta.url), 'utf8');
  assert.ok(lobby.includes(main.slice('assets/'.length)), 'the lobby does not import the prefetched chunk');
});
