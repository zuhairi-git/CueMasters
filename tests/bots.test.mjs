import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { attachOnline } from '../server/online.mjs';
import { createCircuit } from '../server/circuit.mjs';
import { autopilotFor, botCount, createRoster, seededRandom, styleIds } from '../server/bots.mjs';
import { createLeague, tierFor, tiers } from '../server/league.mjs';
import { loadSource } from './load-source.mjs';

const { members, parseAvatar, skinTones } = await loadSource('avatar-art');

test('the roster has 1000 distinct, stable house players with faces and personalities', () => {
  const roster = createRoster();
  assert.equal(roster.length, botCount);
  assert.equal(botCount, 1000);
  assert.equal(new Set(roster.map(bot => bot.id)).size, botCount);
  assert.equal(new Set(roster.map(bot => bot.name.toLowerCase())).size, botCount);
  for (const bot of roster) {
    assert.match(bot.id, /^[A-F0-9]{12}$/, 'bot IDs look like player IDs');
    assert.ok(bot.name.length > 0 && bot.name.length <= 24, bot.name);
    assert.ok(parseAvatar(bot.avatar), bot.avatar + ' is a real portrait');
    assert.ok(styleIds.includes(bot.style));
    assert.ok(bot.skill > 0 && bot.skill < 1);
  }
  // A house player keeps their face: only every sixth moved, to those who joined the club later.
  assert.deepEqual(roster.slice(0, 5).map(bot => bot.avatar), ['member-13-tone-2', 'member-18-tone-1', 'member-6-tone-1', 'member-12-tone-4', 'member-7-tone-1']);
  for (const [place, bot] of roster.entries()) assert.equal(parseAvatar(bot.avatar).member >= 20, place % 6 === 5, bot.name);
  // Every portrait, tone and personality is in use, and every computer level is represented.
  assert.equal(new Set(roster.map(bot => parseAvatar(bot.avatar).member)).size, members.length);
  assert.equal(new Set(roster.map(bot => parseAvatar(bot.avatar).tone)).size, skinTones.length);
  assert.equal(new Set(roster.map(bot => bot.style)).size, styleIds.length);
  assert.deepEqual([...new Set(roster.map(bot => bot.difficulty))].sort(), [0, 1, 2, 3, 4]);
  assert.deepEqual(createRoster().map(bot => bot.name), roster.map(bot => bot.name), 'the same roster every start');
  assert.match(autopilotFor(roster[0]).difficulty, /^(Beginner|Easy|Medium|Hard|Expert)$/);
});

test('bots play each other for rating, tiers, coins and city medals, and it survives a restart', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'billiard-league-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const circuitFile = join(directory, 'circuit.json'), leagueFile = join(directory, 'league.json');
  const roster = createRoster(200);
  const circuit = createCircuit(circuitFile);
  const league = createLeague({ file: leagueFile, circuit, roster, random: seededRandom(7), warmupMatches: 20 });
  const board = league.leaderboard(200);
  assert.equal(board.total, 200);
  const ratings = board.players.map(player => player.rating);
  assert.deepEqual(ratings, [...ratings].sort((a, b) => b - a), 'the ladder is sorted by rating');
  assert.ok(new Set(board.players.map(player => player.tier)).size >= 4, 'bots spread over the tiers');
  assert.ok(board.players.every(player => player.wins + player.losses > 0), 'every bot played in the pre-season');
  assert.ok(board.players[0].coins > 0 && board.players[0].medals > 0);
  // Stronger bots end up higher on the ladder.
  const skill = new Map(roster.map(bot => [bot.name, bot.skill]));
  const top = board.players.slice(0, 20).reduce((sum, player) => sum + skill.get(player.name), 0) / 20;
  const bottom = board.players.slice(-20).reduce((sum, player) => sum + skill.get(player.name), 0) / 20;
  assert.ok(top > bottom + 0.2, `top ${top} vs bottom ${bottom}`);
  // Medals follow the circuit's unlock order.
  const champion = roster.find(bot => bot.name === board.players[0].name);
  assert.ok(circuit.canEnter(champion.id, 'stockholm') || Object.keys(circuit.progress(champion.id)).length);

  const games = board.players.reduce((sum, player) => sum + player.wins + player.losses, 0);
  assert.equal(league.playRound(30), 30);
  const after = league.leaderboard(200).players.reduce((sum, player) => sum + player.wins + player.losses, 0);
  assert.equal(after, games + 60);

  const reopened = createLeague({ file: leagueFile, circuit: createCircuit(circuitFile), roster, random: seededRandom(8) });
  assert.deepEqual(reopened.leaderboard(5), league.leaderboard(5), 'no second pre-season after a restart');
  assert.equal(tierFor(0), tiers[0][1]);
  assert.equal(tierFor(5000), tiers.at(-1)[1]);
});

test('a player left alone in a city queue gets a bot, plays it, and moves on the ladder', { timeout: 10000 }, async t => {
  const circuit = createCircuit();
  const roster = createRoster(50);
  const league = createLeague({ circuit, roster, random: seededRandom(3), warmupMatches: 4 });
  const server = createServer((request, response) => {
    if (!circuit.handleRequest(request, response) && !league.handleRequest(request, response)) response.writeHead(404).end();
  });
  const sockets = attachOnline(server, circuit, { league, botWaitMs: 50 });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { for (const ws of sockets.clients) ws.terminate(); server.close(); });
  const address = '127.0.0.1:' + server.address().port;
  const secret = 'c'.repeat(64);
  const ws = new WebSocket('ws://' + address + '/play');
  const next = inbox(ws);
  await once(ws, 'open');
  const send = message => ws.send(JSON.stringify(message));
  send({ type: 'register', secret, name: 'Human', avatar: 'member-3-tone-2' });
  const { playerId } = await next('registered');

  send({ type: 'city-queue', city: 'helsinki', game: 'snooker' });
  await next('city-waiting');
  const paired = await next('paired');
  assert.equal(paired.game, 'snooker', 'bots play every game');
  assert.equal(paired.seat, 0, 'the person hosts, so their device runs the table');
  assert.equal(paired.city, 'helsinki');
  const bot = roster.find(entry => entry.id === paired.peerId);
  assert.ok(bot, 'the opponent is a house player');
  assert.equal(paired.peerName, bot.name);
  assert.equal(paired.peerAvatar, bot.avatar);
  assert.deepEqual(paired.autopilot, autopilotFor(bot));
  assert.equal(paired.peerRank.rating, league.rating(bot.id));

  send({ type: 'state', state: { turn: 0, rolling: false, strike: 0, finished: true, winner: 0 } });
  const { result, ranking } = await next('circuit-result');
  assert.deepEqual(result, { winner: 0, firstWin: true });
  assert.ok(ranking.change > 0 && ranking.prize > 0 && ranking.rating === 1000 + ranking.change);

  const board = await (await fetch('http://' + address + '/leaderboard', { method: 'POST', headers: { 'X-Player-Secret': secret } })).json();
  assert.equal(board.total, 51, 'the person joined the ladder');
  assert.equal(board.me.name, 'Human');
  assert.equal(board.me.avatar, 'member-3-tone-2');
  assert.equal(board.me.wins, 1);
  assert.equal(board.me.medals, 1);
  assert.ok(league.profile(bot.id).losses >= 1);
  assert.equal(playerId.length, 12);

  // Leaving frees the bot; walking out of the next bot match mid-game concedes it.
  send({ type: 'leave' });
  await next('left');
  send({ type: 'profile', name: 'Human', avatar: 'member-24-tone-6' });
  send({ type: 'city-queue', city: 'helsinki' });
  await next('city-waiting');
  const second = await next('paired');
  send({ type: 'leave' });
  await next('left');
  assert.equal(league.profile(playerId).losses, 1);
  assert.ok(league.profile(second.peerId).wins >= 1);
  assert.equal(league.profile(playerId).avatar, 'member-24-tone-6', 'the newest member is a portrait like any other');
});

test('each game has its own city queue, and an invite plays its host\'s game', { timeout: 10000 }, async t => {
  const circuit = createCircuit();
  const server = createServer();
  const sockets = attachOnline(server, circuit);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { for (const ws of sockets.clients) ws.terminate(); server.close(); });
  const address = 'ws://127.0.0.1:' + server.address().port + '/play';
  async function player(letter) {
    const ws = new WebSocket(address);
    const next = inbox(ws);
    await once(ws, 'open');
    const send = message => ws.send(JSON.stringify(message));
    send({ type: 'register', secret: letter.repeat(64) });
    const { playerId } = await next('registered');
    return { next, send, playerId };
  }
  const pool = await player('1'), snooker = await player('2'), rival = await player('3');
  pool.send({ type: 'city-queue', city: 'helsinki', game: 'pool' });
  assert.equal((await pool.next('city-waiting')).game, 'pool');
  snooker.send({ type: 'city-queue', city: 'helsinki', game: 'snooker' });
  assert.equal((await snooker.next('city-waiting')).game, 'snooker', 'snooker does not take the eight-ball seat');
  rival.send({ type: 'city-queue', city: 'helsinki', game: 'snooker' });
  const paired = await snooker.next('paired');
  assert.equal(paired.game, 'snooker');
  assert.equal(paired.peerId, rival.playerId);
  assert.equal((await rival.next('paired')).game, 'snooker');

  // Invites: the host's game decides; an old client that names none plays eight-ball.
  const host = await player('4'), guest = await player('5');
  host.send({ type: 'host', game: 'nineball' });
  await host.next('waiting');
  guest.send({ type: 'join', playerId: host.playerId });
  assert.equal((await host.next('paired')).game, 'nineball');
  assert.equal((await guest.next('paired')).game, 'nineball');
  pool.send({ type: 'leave' });
  await pool.next('left');
  const old = await player('6');
  old.send({ type: 'host' });
  await old.next('waiting');
  pool.send({ type: 'join', playerId: old.playerId });
  assert.equal((await pool.next('paired')).game, 'pool');
});

test('without a league, nobody is seated with a bot', { timeout: 5000 }, async t => {
  const circuit = createCircuit();
  const server = createServer();
  const sockets = attachOnline(server, circuit, { botWaitMs: 20 });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { for (const ws of sockets.clients) ws.terminate(); server.close(); });
  const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play');
  const next = inbox(ws);
  await once(ws, 'open');
  ws.send(JSON.stringify({ type: 'register', secret: 'd'.repeat(64) }));
  await next('registered');
  ws.send(JSON.stringify({ type: 'city-queue', city: 'helsinki' }));
  await next('city-waiting');
  await new Promise(resolve => setTimeout(resolve, 150));
  ws.send(JSON.stringify({ type: 'leave' }));
  await next('left');
});

function inbox(socket) {
  const queue = [], waiting = [];
  socket.on('message', raw => {
    const value = JSON.parse(raw.toString());
    if (value.type === 'clock') return; // The shot clock ticks on its own schedule.
    const listener = waiting.shift();
    if (listener) listener(value); else queue.push(value);
  });
  return async type => {
    const message = queue.length ? queue.shift() : await new Promise(resolve => waiting.push(resolve));
    assert.equal(message.type, type, JSON.stringify(message));
    return message;
  };
}
