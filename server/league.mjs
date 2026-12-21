import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { allowsOrigin } from './origins.mjs';
import { cities, playerIdFor } from './circuit.mjs';
import { createRoster, styles } from './bots.mjs';

// The ranked ladder every online player is on: humans and the house bots alike. Bots also play
// each other in the background, so the ladder, ranks, coins and city medals keep moving.

export const startRating = 1000;
const kFactor = 28;
/** Rank tiers by rating, lowest first. */
export const tiers = [
  [0, 'Bronze'], [900, 'Silver'], [1050, 'Gold'], [1200, 'Platinum'], [1350, 'Diamond'], [1500, 'Master'], [1650, 'Grand Master'],
];
export const tierFor = rating => tiers.reduce((name, [from, tier]) => rating >= from ? tier : name, tiers[0][1]);
/** Coins a win pays in a city of this level; a loss still pays a little for sitting down. */
export const winPrize = level => 20 * level;
export const lossPrize = 5;
export const firstWinBonus = level => 50 * level;
export const expected = (rating, other) => 1 / (1 + 10 ** ((other - rating) / 400));

const cityById = new Map(cities.map(city => [city.id, city]));

export function createLeague({ file, circuit, roster = createRoster(), random = Math.random, warmupMatches = 12 } = {}) {
  let stats = {};
  if (file) {
    try { stats = JSON.parse(readFileSync(file, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const bots = new Map(roster.map(bot => [bot.id, bot]));
  const busy = new Set();
  let sorted;
  let timer;

  // A bot's true strength on the rating scale. It starts there, and its form swings around it.
  const strength = bot => Math.round(startRating + (bot.skill - 0.5) * 1100);
  const firstRating = id => bots.has(id) ? strength(bots.get(id)) : startRating;
  const entry = id => stats[id] ??= { rating: firstRating(id), wins: 0, losses: 0, coins: 0, streak: 0, bestStreak: 0 };
  const rating = id => stats[id]?.rating ?? firstRating(id);
  const save = () => {
    if (!file) return;
    writeFileSync(file + '.tmp', JSON.stringify(stats));
    renameSync(file + '.tmp', file);
  };

  /** Record a finished ranked match. room: { hostId, guestId, city }, winner: 0 | 1. */
  function record(room, winner, { firstWin = false, persist = true } = {}) {
    const winnerId = winner === 0 ? room.hostId : room.guestId;
    const loserId = winner === 0 ? room.guestId : room.hostId;
    const won = entry(winnerId), lost = entry(loserId);
    const change = Math.max(1, Math.round(kFactor * (1 - expected(won.rating, lost.rating))));
    const level = cityById.get(room.city)?.level ?? 1;
    const prize = winPrize(level) + (firstWin ? firstWinBonus(level) : 0);
    won.rating += change;
    lost.rating = Math.max(100, lost.rating - change);
    won.wins++;
    lost.losses++;
    won.coins += prize;
    lost.coins += lossPrize;
    won.streak = Math.max(0, won.streak) + 1;
    won.bestStreak = Math.max(won.bestStreak, won.streak);
    lost.streak = 0;
    sorted = undefined;
    if (persist) save();
    return {
      [winnerId]: { rating: won.rating, change, tier: tierFor(won.rating), prize },
      [loserId]: { rating: lost.rating, change: -change, tier: tierFor(lost.rating), prize: lossPrize },
    };
  }

  /** One bot-vs-bot match: neither of them is at an online table with a person. */
  function playBotMatch() {
    const free = roster.filter(bot => !busy.has(bot.id));
    if (free.length < 2) return;
    // Busier bots sit down more often.
    let first;
    for (let tries = 0; !first && tries < 20; tries++) {
      const candidate = free[Math.floor(random() * free.length)];
      if (random() < candidate.activity) first = candidate;
    }
    first ??= free[0];
    // Matchmaking: the closest rating among a handful of free bots.
    let second;
    for (let tries = 0; tries < 10; tries++) {
      const candidate = free[Math.floor(random() * free.length)];
      if (candidate === first) continue;
      if (!second || Math.abs(rating(candidate.id) - rating(first.id)) < Math.abs(rating(second.id) - rating(first.id))) second = candidate;
    }
    if (!second) return;
    const open = cities.filter(city => circuit.canEnter(first.id, city.id) && circuit.canEnter(second.id, city.id));
    if (!open.length) return;
    // Mostly the toughest table both have reached, so bots climb the circuit; sometimes an earlier one.
    const top = open.reduce((best, city) => city.level > best.level ? city : best, open[0]);
    const city = random() < 0.6 ? top : open[Math.floor(random() * open.length)];
    const form = bot => strength(bot) + (random() + random() + random() - 1.5) * 160 * styles[bot.style].volatility;
    const winner = form(first) >= form(second) ? 0 : 1;
    const room = { hostId: first.id, guestId: second.id, city: city.id };
    const result = circuit.finish(room, winner, { persist: false });
    record(room, winner, { firstWin: result?.firstWin, persist: false });
    return room;
  }

  /** A round of bot-vs-bot matches, then one save of the ladder and the medals. */
  function playRound(matches) {
    let played = 0;
    for (let index = 0; index < matches; index++) if (playBotMatch()) played++;
    circuit.save();
    save();
    return played;
  }

  /** A free bot for a person waiting in a city queue: one who has reached the city, rated close to them. */
  function pickOpponent(playerId, cityId) {
    const target = rating(playerId);
    const free = roster.filter(bot => !busy.has(bot.id));
    const reached = free.filter(bot => circuit.canEnter(bot.id, cityId));
    const pool = (reached.length ? reached : free)
      .sort((a, b) => Math.abs(rating(a.id) - target) - Math.abs(rating(b.id) - target))
      .slice(0, 15);
    const bot = pool[Math.floor(random() * pool.length)];
    if (bot) busy.add(bot.id);
    return bot;
  }
  const release = id => busy.delete(id);

  /** Everyone on the ladder: bots always, people once they have finished a ranked match. */
  function ladder() {
    if (sorted) return sorted;
    const ids = new Set([...bots.keys(), ...Object.keys(stats)]);
    return sorted = [...ids].sort((a, b) => rating(b) - rating(a) || (stats[b]?.wins ?? 0) - (stats[a]?.wins ?? 0));
  }
  function standing(id, rank) {
    const bot = bots.get(id);
    const own = stats[id] ?? { rating: rating(id), wins: 0, losses: 0, coins: 0, streak: 0 };
    const medals = Object.values(circuit.progress(id)).filter(city => city.wins > 0).length;
    return {
      rank, name: bot?.name ?? own.name ?? 'Player', avatar: bot?.avatar ?? own.avatar,
      rating: own.rating, tier: tierFor(own.rating), wins: own.wins, losses: own.losses, coins: own.coins,
      streak: own.streak, medals, style: bot?.style ?? own.style,
    };
  }
  /** The latest name and portrait a person plays under, for the ladder. */
  function noteProfile(id, { name, avatar } = {}) {
    if (bots.has(id) || !stats[id]) return;
    const own = stats[id];
    if (typeof name === 'string' && name) own.name = name.slice(0, 24);
    if (typeof avatar === 'string' && /^member-\d{1,2}(-tone-\d)?$/.test(avatar)) own.avatar = avatar;
  }
  const profile = id => standing(id, ladder().indexOf(id) + 1 || ladder().length + 1);
  function leaderboard(limit = 20, id) {
    const order = ladder();
    return {
      total: order.length,
      players: order.slice(0, limit).map((playerId, index) => standing(playerId, index + 1)),
      me: id ? profile(id) : undefined,
    };
  }

  function handleRequest(request, response) {
    if (request.url?.split('?')[0] !== '/leaderboard' || !['POST', 'OPTIONS'].includes(request.method)) return false;
    if (!allowsOrigin(request)) { response.writeHead(403).end(); return true; }
    response.setHeader('Vary', 'Origin');
    if (request.headers.origin) response.setHeader('Access-Control-Allow-Origin', request.headers.origin);
    if (request.method === 'OPTIONS') {
      response.writeHead(204, { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'X-Player-Secret' }).end();
      return true;
    }
    const id = playerIdFor(request.headers['x-player-secret']);
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify(leaderboard(20, id)));
    return true;
  }

  /** Keep the bots playing: a round every intervalMs. */
  function start(intervalMs = 60000, matchesPerRound = 40) {
    stop();
    timer = setInterval(() => {
      try { playRound(matchesPerRound); } catch (error) { console.error('Bot league round failed:', error); }
    }, intervalMs);
    timer.unref?.();
  }
  const stop = () => { clearInterval(timer); timer = undefined; };

  // A fresh ladder starts with a pre-season, so ranks, coins and medals already mean something on day one.
  if (warmupMatches && !roster.some(bot => stats[bot.id])) playRound(Math.round(roster.length * warmupMatches / 2));

  return { bots, record, playRound, pickOpponent, release, leaderboard, profile, noteProfile, handleRequest, start, stop, rating, save };
}
