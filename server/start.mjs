import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachOnline } from './online.mjs';
import { createCircuit } from './circuit.mjs';
import { createLeague } from './league.mjs';

const circuit = createCircuit(process.env.CIRCUIT_DATA_FILE || '.billiard-circuit.json');
// The house bots: 1000 named players who fill empty city queues and play each other for rank and coins.
// CUE_BOTS=off turns them off; CUE_BOT_WAIT_MS sets how long a player waits for a person before a bot sits down.
const botsOn = process.env.CUE_BOTS !== 'off';
const league = botsOn ? createLeague({ file: process.env.LEAGUE_DATA_FILE || '.billiard-league.json', circuit }) : undefined;
league?.start(Number(process.env.CUE_BOT_ROUND_MS) || 60000, Number(process.env.CUE_BOT_MATCHES_PER_ROUND) || 40);
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (request, response) => {
  if (circuit.handleRequest(request, response) || league?.handleRequest(request, response)) return;
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
    if (!file.startsWith(resolve(root) + sep)) { response.writeHead(403).end(); return; }
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    response.end(content);
  } catch { response.writeHead(404).end('Not found'); }
});
attachOnline(server, circuit, { league, botWaitMs: Number(process.env.CUE_BOT_WAIT_MS) || 8000 });
server.listen(Number(process.env.PORT) || 3000, '0.0.0.0', () => console.log('Billiard server listening on port ' + server.address().port));
