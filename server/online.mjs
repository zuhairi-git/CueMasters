import { createCircuit, playerIdFor } from './circuit.mjs';
import { allowsOrigin } from './origins.mjs';
import { WebSocketServer, WebSocket } from 'ws';
import { autopilotFor } from './bots.mjs';
import { expireShotClock, introGraceMs, pauseShotClock, resumeShotClock, shotTimeMs, updateShotClock } from './shot-clock.mjs';

const avatarPattern = /^member-\d{1,2}(-tone-\d)?$/;
/** Every game is played online; a player who names none plays eight-ball, as before. */
const games = ['pool', 'nineball', 'snooker'];
const gameOf = value => games.includes(value) ? value : 'pool';
const cleanAvatar = value => typeof value === 'string' && avatarPattern.test(value) ? value : undefined;

/** Closes a connection whose player has connected again elsewhere; the client does not reconnect after it. */
export const replacedCode = 4001;

/**
 * league (optional, see league.mjs): ranks every city match, and when a player has waited
 * botWaitMs in a city queue with nobody to play, seats one of the league's bots opposite them.
 * The player's device is the host either way; it plays the bot's shots with the autopilot it is sent.
 */
export function attachOnline(server, circuit = createCircuit(), { league, botWaitMs = 8000 } = {}) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });
  const players = new Map();
  const rooms = new Map();
  const queues = new Map();
  // One queue per city and game: an eight-ball player is never paired with someone waiting for snooker.
  const dequeue = ws => {
    clearTimeout(ws.botTimer);
    queues.get(ws.cityQueue)?.delete(ws);
    ws.cityQueue = undefined;
  };
  const send = (ws, message) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message)); };
  const sendClock = room => {
    if (!room.clock) return;
    const clock = room.clock;
    const data = { type: 'clock', remaining: clock.deadline === null ? clock.remaining ?? shotTimeMs : Math.max(0, clock.deadline - Date.now()), running: clock.deadline !== null && !clock.expired, turn: clock.turn };
    send(players.get(room.hostId) ?? {}, data);
    send(players.get(room.guestId) ?? {}, data);
  };
  const expire = room => {
    if (expireShotClock(room)) {
      const host = players.get(room.hostId);
      if (host?.peer) { send(host, { type: 'timeout', turn: room.clock.turn }); sendClock(room); }
    }
  };
  // A bot never has a socket: this stands in for it at the table and drops whatever is sent to it.
  const botSeat = room => room.botSeat ??= { bot: true, playerId: room.bot.id, playerName: room.bot.name, avatar: room.bot.avatar, readyState: -1 };
  const seatOf = (room, id) => room.bot?.id === id ? botSeat(room) : players.get(id);
  const settle = (room, winner) => {
    const settled = Boolean(room.result);
    let result;
    try { result = circuit.finish(room, winner); }
    catch (error) {
      console.error('Could not save tournament result:', error);
      for (const id of [room.hostId, room.guestId]) send(players.get(id) ?? {}, { type: 'circuit-save-error' });
    }
    if (result && league && !settled) {
      try {
        room.ranking = league.record(room, winner, { firstWin: result.firstWin });
        for (const id of [room.hostId, room.guestId]) {
          const ws = players.get(id);
          if (ws) league.noteProfile(id, { name: ws.playerName, avatar: ws.avatar });
        }
      } catch (error) { console.error('Could not save ranking:', error); }
    }
    if (room.bot) league?.release(room.bot.id);
    return result;
  };
  const rankOf = id => league ? (({ rank, rating, tier }) => ({ rank, rating, tier }))(league.profile(id)) : undefined;
  const sendDeparture = room => {
    const departure = room.departure;
    const remaining = Math.max(0, departure.deadline - Date.now());
    const peer = players.get(departure.winnerId);
    if (remaining > 0) {
      if (peer) send(peer, { type: 'departure', remaining, seat: departure.winner, peerName: departure.name });
    } else {
      const result = room.result ?? settle(room, departure.winner);
      if (peer?.readyState !== WebSocket.OPEN) return;
      rooms.delete(departure.winnerId);
      send(peer, { type: 'ended', result, winner: departure.winner, peerName: departure.name, message: 'You won because your opponent left the game.' });
    }
  };
  const leave = ws => {
    const room = rooms.get(ws.playerId);
    const peer = ws.peer;
    ws.peer = undefined;
    ws.hosting = false;
    dequeue(ws);
    rooms.delete(ws.playerId);
    if (peer) peer.peer = undefined;
    if (room && !room.departure) {
      const seat = ws.playerId === room.hostId ? 0 : 1;
      const winnerId = seat === 0 ? room.guestId : room.hostId;
      if (room.state?.finished) {
        rooms.delete(winnerId);
        if (room.bot) league?.release(room.bot.id);
        if (peer) send(peer, { type: 'ended', message: 'Opponent left. Create a new invite to play again.' });
      } else if (room.bot) {
        // Walking away from a bot concedes the match straight away; there is nobody to wait for.
        settle(room, 1 - seat);
      } else {
        const now = Date.now();
        const clock = room.clock;
        const remaining = clock?.turn === seat
          ? Math.max(0, clock.deadline === null ? clock.remaining ?? shotTimeMs : clock.deadline - now)
          : shotTimeMs;
        room.departure = { deadline: now + remaining, winnerId, winner: 1 - seat, name: ws.playerName };
        room.updated = now;
        sendDeparture(room);
      }
    }
    send(ws, { type: 'left' });
  };
  const pair = room => {
    const host = players.get(room.hostId), guest = seatOf(room, room.guestId);
    if (!host || !guest) return;
    host.peer = guest;
    guest.peer = host;
    host.hosting = guest.hosting = false;
    host.isHost = true;
    guest.isHost = false;
    resumeShotClock(room);
    if (!room.state) room.graceUntil = Date.now() + introGraceMs;
    const match = { type: 'paired', resume: Boolean(room.state), state: room.state, city: room.city, game: room.game ?? 'pool', result: room.result };
    const ranks = room.city ? { host: rankOf(host.playerId), guest: rankOf(guest.playerId) } : {};
    send(host, { ...match, seat: 0, peerId: guest.playerId, peerName: guest.playerName, peerAvatar: guest.avatar, rank: ranks.host, peerRank: ranks.guest, autopilot: room.bot ? autopilotFor(room.bot) : undefined });
    send(guest, { ...match, seat: 1, peerId: host.playerId, peerName: host.playerName, peerAvatar: host.avatar, rank: ranks.guest, peerRank: ranks.host });
    sendClock(room);
    if (room.clock?.expired) send(host, { type: 'timeout', turn: room.clock.turn });
  };
  // Nobody else came to this city in time: sit a bot down opposite the waiting player.
  const seatBot = (ws, city, game) => {
    if (ws.cityQueue !== city + ':' + game || rooms.has(ws.playerId) || ws.readyState !== WebSocket.OPEN) return;
    const bot = league.pickOpponent(ws.playerId, city);
    if (!bot) { ws.botTimer = setTimeout(() => seatBot(ws, city, game), botWaitMs); return; }
    dequeue(ws);
    const room = { hostId: ws.playerId, guestId: bot.id, city, game, bot, updated: Date.now() };
    rooms.set(ws.playerId, room);
    pair(room);
  };
  /** Takes a connection away from its player, once: it closed, or the same player connected again. */
  const drop = ws => {
    dequeue(ws);
    if (!ws.playerId || ws.dropped) return;
    ws.dropped = true;
    // Keep the last authoritative state for ten minutes so refresh can resume.
    const peer = ws.peer;
    const room = rooms.get(ws.playerId);
    if (room && !room.departure) pauseShotClock(room);
    ws.peer = undefined;
    ws.hosting = false;
    if (peer) {
      peer.peer = undefined;
      send(peer, { type: 'ended', message: 'Opponent disconnected. Waiting for them to reconnect…' });
    }
    if (players.get(ws.playerId) === ws) players.delete(ws.playerId);
  };
  server.on('upgrade', (request, socket, head) => {
    if (request.url?.split('?')[0] !== '/play') return;
    if (!allowsOrigin(request)) { socket.destroy(); return; }
    sockets.handleUpgrade(request, socket, head, ws => sockets.emit('connection', ws));
  });
  sockets.on('connection', ws => {
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    let windowStart = Date.now(), messages = 0;
    const registrationTimeout = setTimeout(() => { if (!ws.playerId) ws.close(1008, 'Register first'); }, 10000);
    ws.on('message', raw => {
      if (Date.now() - windowStart > 1000) { windowStart = Date.now(); messages = 0; }
      if (++messages > 100) { ws.close(1008, 'Too many messages'); return; }
      let data;
      try { data = JSON.parse(raw.toString()); } catch { return; }
      if (!data || typeof data !== 'object') return;
      if (data.type === 'register' && !ws.playerId) {
        const id = playerIdFor(data.secret);
        if (!id) return;
        // The newest connection wins. A phone that lost its network leaves a dead socket here for up to half a
        // minute, and refusing the player until it is noticed would lock them out of their own match.
        const previous = players.get(id);
        if (previous) {
          send(previous, { type: 'error', message: 'This player profile was opened on another device or tab.' });
          drop(previous);
          previous.close(replacedCode, 'Opened elsewhere');
        }
        ws.playerId = id;
        ws.playerName = typeof data.name === 'string' ? data.name.trim().slice(0, 24) || 'Player' : 'Player';
        ws.avatar = cleanAvatar(data.avatar);
        players.set(id, ws);
        clearTimeout(registrationTimeout);
        send(ws, { type: 'registered', playerId: id });
        const room = rooms.get(id);
        if (room?.departure) sendDeparture(room);
        else if (room) pair(room);
        return;
      }
      if (!ws.playerId || ws.dropped) return;
      if (['host', 'join', 'city-queue'].includes(data.type) && rooms.has(ws.playerId)) {
        send(ws, { type: 'error', message: 'End your current online game before starting another.' });
        return;
      }
      if (data.type === 'city-queue') {
        if (!circuit.canEnter(ws.playerId, data.city)) {
          send(ws, { type: 'error', message: 'This tournament is locked. Win the previous city first.' });
          return;
        }
        dequeue(ws);
        ws.hosting = false;
        const game = gameOf(data.game);
        const key = data.city + ':' + game;
        if (!queues.has(key)) queues.set(key, new Set());
        const queue = queues.get(key);
        const host = queue.values().next().value;
        if (!host) {
          queue.add(ws);
          ws.cityQueue = key;
          send(ws, { type: 'city-waiting', game });
          if (league) ws.botTimer = setTimeout(() => seatBot(ws, data.city, game), botWaitMs);
          return;
        }
        dequeue(host);
        const room = { hostId: host.playerId, guestId: ws.playerId, city: data.city, game, updated: Date.now() };
        // Real players go first: whoever was waiting longest is matched with the newcomer.
        rooms.set(host.playerId, room);
        rooms.set(ws.playerId, room);
        pair(room);
      } else if (data.type === 'host') {
        dequeue(ws);
        ws.hosting = true;
        // An invite is for the game its host has chosen; whoever joins plays that.
        ws.hostGame = gameOf(data.game);
        send(ws, { type: 'waiting' });
      } else if (data.type === 'join' && !ws.peer) {
        const host = typeof data.playerId === 'string' ? players.get(data.playerId.toUpperCase()) : undefined;
        if (!host || !host.hosting || host.peer || host === ws) {
          send(ws, { type: 'error', message: 'That player is not waiting for a game. Ask them to create an invite.' });
          return;
        }
        dequeue(ws);
        const room = { hostId: host.playerId, guestId: ws.playerId, game: host.hostGame ?? 'pool', state: undefined, updated: Date.now() };
        rooms.set(host.playerId, room);
        rooms.set(ws.playerId, room);
        pair(room);
      } else if (data.type === 'state' && ws.peer && ws.isHost) {
        const room = rooms.get(ws.playerId);
        if (room) {
          if (room.city && room.result) return;
          room.state = data.state;
          room.updated = Date.now();
          updateShotClock(room, data.state);
          const winner = data.state?.winner;
          if (room.city && data.state?.finished === true && (winner === 0 || winner === 1)) {
            const result = settle(room, winner);
            if (result) {
              send(ws, { type: 'circuit-result', result, ranking: room.ranking?.[ws.playerId] });
              send(ws.peer, { type: 'circuit-result', result, ranking: room.ranking?.[ws.peer.playerId] });
            }
          }
          if (Date.now() - (room.lastClockSent ?? 0) >= 500) { sendClock(room); room.lastClockSent = Date.now(); }
        }
        send(ws.peer, { type: 'state', state: data.state });
      } else if (data.type === 'input' && ws.peer && !ws.isHost) {
        const room = rooms.get(ws.playerId);
        if (room?.clock?.deadline != null && Date.now() >= room.clock.deadline) expire(room);
        else send(ws.peer, { type: 'input', input: data.input });
      } else if (data.type === 'profile') {
        if (typeof data.name === 'string') ws.playerName = data.name.trim().slice(0, 24) || 'Player';
        if ('avatar' in data) ws.avatar = cleanAvatar(data.avatar);
        if (ws.peer) send(ws.peer, { type: 'profile', name: ws.playerName, avatar: ws.avatar });
      } else if (data.type === 'leave') leave(ws);
    });
    ws.on('close', () => {
      clearTimeout(registrationTimeout);
      drop(ws);
    });
    ws.on('error', () => {});
  });
  const heartbeat = setInterval(() => {
    for (const [id, room] of rooms) if (Date.now() - room.updated > 10 * 60 * 1000) {
      rooms.delete(id);
      if (room.bot) league?.release(room.bot.id);
    }
    for (const ws of sockets.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 15000);
  heartbeat.unref();
  const clockTick = setInterval(() => {
    for (const room of new Set(rooms.values())) {
      if (room.departure) {
        if (Date.now() >= room.departure.deadline) sendDeparture(room);
      } else if (players.get(room.hostId)?.peer && room.clock) { expire(room); sendClock(room); }
    }
  }, 500);
  clockTick.unref();
  server.on('close', () => {
    clearInterval(heartbeat);
    clearInterval(clockTick);
    for (const ws of sockets.clients) ws.terminate();
    sockets.close();
  });
  return sockets;
}
