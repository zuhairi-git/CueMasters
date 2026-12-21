import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { allowsOrigin } from './origins.mjs';

// Every world's towns: each has its own ids, so each world gets its own matchmaking queues and medals.
export const cities = ['cities.json', 'cities-cartoon.json', 'cities-neon.json', 'cities-arena.json']
  .flatMap(file => JSON.parse(readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')));

export const playerIdFor = secret => typeof secret === 'string' && /^[a-f0-9]{64}$/.test(secret)
  ? createHash('sha256').update(secret).digest('hex').slice(0, 12).toUpperCase()
  : undefined;

export function createCircuit(file) {
  let records = {};
  if (file) {
    try { records = JSON.parse(readFileSync(file, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }

  const progress = id => records[id] ?? {};
  const canEnter = (id, cityId) => {
    const city = cities.find(entry => entry.id === cityId);
    return Boolean(city && (!city.requires || progress(id)[city.requires]?.wins));
  };

  const save = () => {
    if (!file) return;
    writeFileSync(file + '.tmp', JSON.stringify(records));
    renameSync(file + '.tmp', file);
  };

  // persist: false leaves the write to a later save(), so the bot league can settle many matches at once.
  function finish(room, winner, { persist = true } = {}) {
    if (!room.city || room.result) return room.result;
    const winnerId = winner === 0 ? room.hostId : room.guestId;
    const firstWin = !progress(winnerId)[room.city]?.wins;
    const changes = {};
    for (const id of [room.hostId, room.guestId]) {
      const old = progress(id)[room.city] ?? { wins: 0, losses: 0 };
      changes[id] = {
        ...progress(id),
        [room.city]: { wins: old.wins + Number(id === winnerId), losses: old.losses + Number(id !== winnerId) },
      };
    }
    if (file && persist) {
      writeFileSync(file + '.tmp', JSON.stringify({ ...records, ...changes }));
      renameSync(file + '.tmp', file);
    }
    Object.assign(records, changes);
    return room.result = { winner, firstWin };
  }

  function handleRequest(request, response) {
    if (request.url?.split('?')[0] !== '/circuit-progress' || !['POST', 'OPTIONS'].includes(request.method)) return false;
    if (!allowsOrigin(request)) { response.writeHead(403).end(); return true; }
    response.setHeader('Vary', 'Origin');
    if (request.headers.origin) response.setHeader('Access-Control-Allow-Origin', request.headers.origin);
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'X-Player-Secret',
      }).end();
      return true;
    }
    const id = playerIdFor(request.headers['x-player-secret']);
    if (!id) response.writeHead(400).end();
    else response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(progress(id)));
    return true;
  }

  return { canEnter, finish, handleRequest, progress, save };
}
