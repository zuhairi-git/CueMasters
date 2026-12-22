import { worldKey } from './experience';
import { world, type City } from './worlds';
import { difficulties, type Difficulty } from './difficulty';
import { t } from './i18n';
import { onlineUrl } from './platform';

/** The towns of the world being played, in the order they unlock. */
export const cities: City[] = world.cities;
export type { City };
export const games = ['pool', 'nineball', 'snooker'] as const;
export type Game = typeof games[number];
export const isGame = (value: unknown): value is Game => games.includes(value as Game);
export type Circuit = 'online' | 'computer';
export type Progress = Record<string, { wins: number; losses: number }>;
export type Mode =
  // An invite match. game: the table its host chose (saves from before every game went online are eight-ball).
  | { kind: 'casual'; game?: Game }
  // Quick Play is a training match against the computer, started in one tap from the lobby.
  | { kind: 'training'; game: Game; opponent: 'solo' | 'computer'; difficulty: Difficulty; quick?: boolean }
  | { kind: 'challenge'; game: Game; challenge: string }
  // The Daily Table: the date-seeded challenge from daily.ts, the same for every player in the world that day.
  | { kind: 'daily'; game: Game; date: string }
  // A city tournament online, in any of the three games (missing on old saves: eight-ball).
  | { kind: 'online'; city: City; game?: Game }
  // relaxed: the player chose "Ease up" after losing this stage twice; the computer plays one step weaker.
  | { kind: 'computer'; game: Game; city: City; stage: number; matchId: string; relaxed?: boolean }
  // Pocket Rush: a solo score attack on the pool table (brief 3.7).
  | { kind: 'rush'; game: 'pool' }
  // Showdown: a duel with one of the world's champions, each side with health to lose. boss: 0-4, in the order of the cities.
  | { kind: 'showdown'; game: 'pool'; boss: number };

const computerKey = worldKey('billiard-computer-circuit-v1');

export function computerProgress(): Progress {
  try { return JSON.parse(localStorage.getItem(computerKey) ?? '{}') ?? {}; }
  catch { return {}; }
}

export function cityStatus(city: City, progress: Progress) {
  if (city.requires && !progress[city.requires]?.wins) return 'Locked';
  return progress[city.id]?.wins ? 'Completed' : 'Unlocked';
}

export function resultMessage(city: City, won: boolean, firstWin: boolean) {
  if (!won) return t('Return to the city list to try again.');
  const next = cities.find(entry => entry.requires === city.id);
  if (!firstWin) return t('{city} won again.', { city: t(city.name) });
  return next ? t('{city} completed. {next} is now unlocked!', { city: t(city.name), next: t(next.name) })
    : t('{city} completed. You won the circuit!', { city: t(city.name) });
}

export function cityDifficulty(city: City) {
  return difficulties[city.level - 1];
}

export function onlineMedals(progress: Progress) {
  return cities.filter(city => progress[city.id]?.wins > 0);
}

export function onlineMedalName(city: City) {
  return t('{city} medal', { city: t(city.name) });
}

export async function fetchOnlineProgress(secret: string, signal?: AbortSignal): Promise<Progress> {
  const response = await fetch(onlineUrl('/circuit-progress'), {
    method: 'POST', headers: { 'X-Player-Secret': secret }, signal,
  });
  if (!response.ok) throw new Error('Progress unavailable');
  return response.json();
}

export function getPlayerSecret() {
  try {
    const saved = localStorage.getItem('billiard-player-secret');
    if (saved && /^[a-f0-9]{64}$/.test(saved)) return saved;
  } catch {}
  const secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem('billiard-player-secret', secret); } catch {}
  return secret;
}
