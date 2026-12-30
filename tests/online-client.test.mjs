// The online dialog's own code (src/online.ts) against the real server code, both in this process: what a player
// sees from the first tap to the match, when the server is asleep, missing, or the phone comes back from a dead network.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { build } from 'esbuild';
import { WebSocket } from 'ws';
import { attachOnline, replacedCode } from '../server/online.mjs';
import { createCircuit } from '../server/circuit.mjs';

const bundle = async (entry, define) => {
  const { outputFiles } = await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'node',
    loader: { '.svg': 'text', '.css': 'empty' }, define, logLevel: 'silent',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(" + JSON.stringify(import.meta.url) + ');' } });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64') + '#' + Math.random());
};

/** Just enough of a page for the dialog: every element asked for exists and remembers what was written on it. */
function page(secret) {
  const elements = new Map(), store = new Map([['billiard-player-secret', secret]]);
  const element = () => Object.assign(new EventTarget(), {
    dataset: {}, style: {}, hidden: false, disabled: false, textContent: '', value: '', open: false, innerHTML: '',
    classList: { add() {}, remove() {}, toggle() {} }, offsetWidth: 0,
    showModal() { this.open = true; }, close() { this.open = false; this.dispatchEvent(new Event('close')); },
    querySelector() { return element(); }, querySelectorAll() { return [element()]; }, replaceChildren() {}, append() {}, prepend() {}, setAttribute() {}, getContext() { return null; },
  });
  const find = selector => { if (!elements.has(selector)) elements.set(selector, element()); return elements.get(selector); };
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => { store.set(key, value); }, removeItem: key => { store.delete(key); }, key: () => null, length: 0 };
  // A browser's socket fails quietly; this library's throws unless somebody listens.
  class BrowserSocket extends WebSocket { constructor(url) { super(url); this.on('error', () => {}); } }
  Object.assign(globalThis, {
    WebSocket: BrowserSocket, localStorage: storage, sessionStorage: storage, location: new URL('https://tauri.localhost/'),
    document: Object.assign(new EventTarget(), { hidden: false, documentElement: { lang: 'en', dataset: {} }, querySelector: find, getElementById: id => find('#' + id), createElement: element }),
    window: Object.assign(new EventTarget(), { setTimeout, clearTimeout, setInterval, clearInterval }), cancelAnimationFrame() {},
  });
  return find;
}
const until = async (condition, what) => {
  for (let left = 400; left; left--) { if (condition()) return; await new Promise(resolve => setTimeout(resolve, 10)); }
  assert.fail('never happened: ' + what);
};
const define = url => ({ 'import.meta.env': JSON.stringify({ MODE: 'native', ...(url ? { VITE_CUE_SERVER_URL: url } : {}) }) });

async function gameServer(t) {
  const circuit = createCircuit();
  const server = createServer((request, response) => { if (!circuit.handleRequest(request, response)) response.writeHead(404).end(); });
  const sockets = attachOnline(server, circuit);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { for (const ws of sockets.clients) ws.terminate(); server.close(); });
  return 'http://127.0.0.1:' + server.address().port;
}
async function player(url, secret) {
  const ws = new WebSocket(url.replace('http', 'ws') + '/play');
  const got = [];
  ws.on('message', raw => got.push(JSON.parse(raw.toString())));
  await once(ws, 'open');
  const send = data => ws.send(JSON.stringify(data));
  send({ type: 'register', secret, name: 'Rival' });
  const next = async type => { await until(() => got.some(message => message.type === type), type); return got.splice(got.findIndex(message => message.type === type), 1)[0]; };
  await next('registered');
  return { ws, send, next };
}

test('from the tap to the match: connect, search, pair, play, and rejoin after the network drops', { timeout: 20000 }, async t => {
  const url = await gameServer(t);
  const find = page('a'.repeat(64));
  const { OnlineGame } = await bundle('src/online.ts', define(url));
  const game = new OnlineGame();
  game.currentGame = () => 'snooker';
  game.setCircuit({ id: 'helsinki', name: 'Helsinki' });
  const paired = [], states = [];
  let ended = 0;
  game.onPaired = (...match) => paired.push(match);
  game.onState = state => states.push(state);
  game.onInput = input => states.push(input);
  game.onEnded = () => { ended++; };
  game.open();
  const box = find('#onlineStatusBox'), status = find('#onlineStatus');
  assert.equal(box.dataset.tone, 'busy', 'the dialog says at once that it is connecting');
  assert.equal(box.hidden, false);
  await game.findMatch();
  await until(() => find('#matchSearch').hidden === false && status.textContent.startsWith('Waiting for another player'), 'the search');
  const rival = await player(url, 'b'.repeat(64));
  rival.send({ type: 'city-queue', city: 'helsinki', game: 'snooker' });
  await rival.next('paired');
  await until(() => paired.length === 1, 'the pairing');
  assert.deepEqual(paired[0], [undefined, 'helsinki', 'snooker']);
  assert.equal(find('#online').open, false, 'the dialog makes way for the table');
  game.send({ type: 'state', state: { turn: 0, sequence: 3 } });
  assert.deepEqual((await rival.next('state')).state, { turn: 0, sequence: 3 });
  rival.send({ type: 'input', input: { action: 'aim' } });
  await until(() => states.length === 1, 'the opponent’s input');
  // The network goes: the app comes back by itself, to the same match and the same position.
  game.socket.terminate();
  await until(() => ended === 1, 'the pause');
  await until(() => paired.length === 2, 'the match resumed without a tap');
  assert.deepEqual(paired[1], [{ turn: 0, sequence: 3 }, 'helsinki', 'snooker']);
  await game.leave(true);
  await rival.next('departure');
  rival.ws.terminate();
});

test('a server that is not there, or was never configured, is said out loud with a way to try again', { timeout: 20000 }, async t => {
  t.mock.method(console, 'warn', () => {});
  let find = page('c'.repeat(64));
  const missing = await bundle('src/online.ts', define(undefined));
  let game = new missing.OnlineGame();
  game.open();
  await until(() => find('#onlineStatusBox').dataset.tone === 'error', 'the error');
  assert.equal(find('#onlineStatus').textContent, 'Online play is not available in this version of the game.');

  const closed = createServer().listen(0, '127.0.0.1');
  await once(closed, 'listening');
  const url = 'http://127.0.0.1:' + closed.address().port;
  await new Promise(resolve => closed.close(resolve));
  find = page('c'.repeat(64));
  const gone = await bundle('src/online.ts', define(url));
  game = new gone.OnlineGame();
  game.open();
  assert.equal(find('#onlineStatusBox').dataset.tone, 'busy');
  // Leaving does not wait for a server that never answers.
  await game.leave(false);
  assert.equal(find('#onlineStatusBox').dataset.tone, 'info');
});

test('keepTrying waits out a sleeping server and gives up on one that is gone', async () => {
  const { keepTrying, onlineProblem } = await bundle('src/online-service.ts', define('https://example.invalid'));
  const quick = { pauseMs: 1, slowMs: 20 };
  let attempts = 0, slow = 0;
  const answer = await keepTrying(async signal => {
    if (++attempts < 3) await new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('no answer'))));
    return 'awake';
  }, { ...quick, attemptMs: 40, refusals: 2, onSlow: () => { slow++; } });
  assert.deepEqual([answer, attempts, slow], ['awake', 3, 1], 'slow attempts are not refusals, and the player is told once');

  attempts = 0;
  const refuse = async () => { attempts++; throw new Error('refused'); };
  await assert.rejects(keepTrying(refuse, { ...quick, refusals: 4 }), /refused/);
  assert.equal(attempts, 4);
  assert.match(onlineProblem(new Error('refused')), /^Could not reach the game server/);

  attempts = 0;
  const stop = new AbortController();
  stop.abort();
  await assert.rejects(keepTrying(refuse, { ...quick, signal: stop.signal }));
  assert.equal(attempts, 0, 'a player who has moved on is not kept waiting');
});

test('a player who connects again takes over their dead connection, and their match goes on', { timeout: 10000 }, async t => {
  const url = await gameServer(t);
  const host = await player(url, 'd'.repeat(64)), guest = await player(url, 'e'.repeat(64));
  host.send({ type: 'city-queue', city: 'helsinki' });
  await host.next('city-waiting');
  guest.send({ type: 'city-queue', city: 'helsinki' });
  await guest.next('paired');
  host.send({ type: 'state', state: { turn: 1 } });
  await guest.next('state');
  const closed = once(guest.ws, 'close');
  const again = await player(url, 'e'.repeat(64));
  assert.deepEqual((await again.next('paired')).state, { turn: 1 });
  assert.match((await guest.next('error')).message, /opened on another device/);
  assert.equal((await closed)[0], replacedCode);
  // The old connection closing afterwards must not end the match the new one resumed.
  host.send({ type: 'state', state: { turn: 0 } });
  assert.deepEqual((await again.next('state')).state, { turn: 0 });
});
