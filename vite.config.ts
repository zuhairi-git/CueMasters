import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { attachOnline } from './server/online.mjs';
import { createCircuit } from './server/circuit.mjs';
import { createLeague } from './server/league.mjs';
import { prefetchGame } from './scripts/prefetch-game.mjs';

function configureCircuit(server) {
  const circuit = createCircuit(process.env.CIRCUIT_DATA_FILE || '.billiard-circuit.json');
  // The house bots, as on the real server (server/start.mjs). CUE_BOTS=off leaves them out.
  const league = process.env.CUE_BOTS === 'off' ? undefined
    : createLeague({ file: process.env.LEAGUE_DATA_FILE || '.billiard-league.json', circuit });
  league?.start(Number(process.env.CUE_BOT_ROUND_MS) || 60000, Number(process.env.CUE_BOT_MATCHES_PER_ROUND) || 40);
  server.middlewares.use((request, response, next) => {
    if (!circuit.handleRequest(request, response) && !league?.handleRequest(request, response)) next();
  });
  if (server.httpServer) attachOnline(server.httpServer, circuit, { league, botWaitMs: Number(process.env.CUE_BOT_WAIT_MS) || 8000 });
}

function offlineAssets(): Plugin {
  let directory: string;
  return {
    name: 'cue-offline-assets',
    apply: 'build' as const,
    configResolved(config: ResolvedConfig) {
      directory = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const worker = 'cue-master-sw.js';
      const files = (await readdir(directory, { recursive: true, withFileTypes: true }))
        .filter(entry => entry.isFile())
        .map(entry => resolve(entry.parentPath, entry.name).slice(directory.length + 1).replaceAll('\\', '/'))
        .filter(path => path !== worker)
        .sort();
      const source = await readFile(resolve(directory, worker), 'utf8');
      const hash = createHash('sha256').update(source);
      for (const file of files) hash.update(file).update(await readFile(resolve(directory, file)));
      const version = hash.digest('hex').slice(0, 20);
      await writeFile(resolve(directory, worker),
        `const CACHE_VERSION = ${JSON.stringify(version)};\nconst OFFLINE_ASSETS = ${JSON.stringify(files)};\n${source}`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  build: { target: 'es2018', outDir: mode === 'native' ? 'dist-native' : 'dist' },
  // The Rust build writes and locks files under src-tauri: watching them crashed the dev server mid-build.
  server: { host: process.env.TAURI_DEV_HOST || '0.0.0.0', strictPort: mode === 'native', watch: { ignored: ['**/src-tauri/**', '**/dist-native/**'] } },
  plugins: [{
    name: 'billiard-online',
    configureServer: configureCircuit,
    configurePreviewServer: configureCircuit,
  }, prefetchGame(), ...(mode === 'native' ? [] : [offlineAssets()])],
}));
