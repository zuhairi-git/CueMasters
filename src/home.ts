import { keepTrying, onlineProblem } from './online-service';
import { onOpenOnline, wantsOnline } from './open-online';
import { onOpenTrophies } from './open-trophies';
import { experience, worldKey, type Experience } from './experience';
import { openWorldGate } from './world-gate';
import { cities, cityDifficulty, cityStatus, fetchOnlineProgress, getPlayerSecret, isGame, onlineMedalName, type Circuit, type Game, type Mode, type Progress } from './circuit';
import { difficulties } from './difficulty';
import { validGame, type SavedGame } from './saved-game';
import { remoteKey } from './tv-controls';
import { t } from './i18n';
import { cityTitles, cityTitleTotal, cityFinals, cityTrophy, careerBonus, careerCityStatus, careerClears, careerCues, careerDifficulty, careerGoal, careerOpening, careerProgress, careerRank, careerReward, careerStage, careerStages, careerStageStatus, equipCareerCue, worldCoins } from './career';
import { challengeStars, challengeTiers, challenges, gameStars, getChallenge, maxStars, starReward, tierStars, tierUnlocked } from './challenges';
import { careerTable, challengeTable, cityFinishes, type CareerTable } from './table-finishes';
import { linkedPage, pageInHistory, savedPage, savePage } from './page-state';
import { cueCard } from './cue-card';
import { challengeCard, emptyTable, openingCard } from './table-card';
import { art, icon, star } from './icons';
import { ballArtwork } from './svg-ball';
import { powerIcon, rivalFrame, showdownKeyArt, specialIcon } from './showdown-art';
import { expectRival } from './people/page';
import { onAvatarChange, playerAvatar } from './player-avatars';
import { modeArt, opponentArt, showsPlayer, type ModeArtId } from './mode-art';
import { bossOpen, bossSpecs, heartHeal, missAllDamage, playerHealth, readLadder, scratchDamage, showdownCoins, shotPowers, type ShotPower, type Special } from './showdown';
import { world } from './worlds';
import { levelTitles, maxChalk, profileSnapshot, statGames, type ProfileSnapshot } from './progression';
import { days, formatNumber, goalRing, playerCard, progressRing } from './player-card';
import { showPlayer } from './player-profile';
import { accoladeProgress, accolades as allAccolades } from './achievements';
import { dailyFor, dailyNumber, dailyState, recordDaily, shareText } from './daily';
import { weeklyProgress } from './weekly';
import { dailyInProgress, dayDate, quickDifficulty, startedDaily, validDaily } from './today';
import { hashString, localDay, mulberry32 } from './seeded';
import { hudLayout } from './layout';
import { onWardrobeChange } from './wardrobe';
import { CityScene, cityPicture } from './city-scene';
import { resolveGraphics } from './graphics-quality';
import { tvPreference } from './app-settings';

// Each world's illustrations are their own download: a drawing per town for a device that cannot show its
// picture (city-scene.ts), and any emblems that replace the ones in the page's sprite.
const worldArt: Record<Experience, () => Promise<{ cityArt: Record<string, string>; sprite: string }>> = {
  premium: () => import('./art-premium'),
  cartoon: () => import('./art-cartoon'),
  neon: () => import('./art-neon'),
  arena: () => import('./art-arena'),
};
let cityArt: Record<string, string> = {};
/** A lobby scene as the picture of a selection card: it moves with the card like the others. */
const onCard = (scene: string) => scene.replace('<svg ', '<svg class="selection-art" ');
const againstComputer = () => onCard(modeArt('career', experience, 'against-computer', playerAvatar(0)));

/** Swaps the world's emblems into the sprite, so every `<use>` on the page draws them from now on. */
function wearEmblems(sprite: string) {
  const sheet = document.querySelector<SVGSVGElement>('.art-sprite');
  if (!sprite || !sheet) return;
  const fresh = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  fresh.innerHTML = sprite;
  for (const symbol of [...fresh.children]) {
    sheet.querySelector('#' + symbol.id)?.remove();
    sheet.append(symbol);
  }
}
const trainingNotes = ['Face a computer that attempts simple pots', 'Practice straightforward pots', 'Play a balanced opponent', 'Face planned shots', 'Face precise shots with position play'];

const starRow = (earned: number) => `<span class="star-row" role="img" aria-label="${t('{count} of 3 stars', { count: earned })}">${
  [1, 2, 3].map(place => star(place <= earned)).join('')}</span>`;

function sectionHeading(title: string, note: string, locked = false) {
  const heading = document.createElement('div');
  heading.className = 'tier-heading';
  if (locked) heading.dataset.locked = 'true';
  const name = document.createElement('h3');
  name.textContent = title;
  if (locked) name.insertAdjacentHTML('afterbegin', icon('lock'));
  const detail = document.createElement('span');
  detail.textContent = note;
  heading.append(name, detail);
  return heading;
}

// A thin bar for XP, goals and accolades; the numbers beside it carry the meaning.
/** How far along a mode card is, in steps that fill one after another; the words above them say it, too. */
const modeSteps = (words: string, fractions: number[]) => `<span>${words}</span><span class="mode-steps" aria-hidden="true">${
  fractions.map(fraction => `<i style="--fill:${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%"></i>`).join('')}</span>`;
const lobbyBar = (fraction: number) =>
  `<span class="lobby-bar" aria-hidden="true"><i style="--fill:${Math.round(Math.max(0, Math.min(1, fraction || 0)) * 100)}%"></i></span>`;
// Records never set read as a dash, not a zero that looks like a result.
const record = (value: number) => value ? formatNumber(value) : '—';
const potShare = (pots: number, shots: number) => shots ? t('{percent}%', { percent: Math.min(100, Math.round(100 * pots / shots)) }) : '—';

function panel(className: string, markup: string, tag = 'section') {
  const element = document.createElement(tag);
  element.className = 'lobby-panel ' + className;
  element.innerHTML = markup;
  return element;
}

const ballSvg = (ball: number, snooker = false) =>
  `<svg class="trophy-ball" viewBox="-38 -38 76 76" aria-hidden="true" focusable="false">${ballArtwork(ball, snooker)}</svg>`;
/** Each game by its own ball, as in the lobby: the eight, the nine and a snooker red. */
const gameBall = (game: Game) => game === 'snooker' ? ballSvg(1, true) : ballSvg(game === 'nineball' ? 9 : 8);

/** The road to the top title: one ball for each, the eight for the last, in colour once it is reached. */
function levelRoad(level: number) {
  const reached = levelTitles.filter(([from]) => level >= from).length;
  return panel('level-road', levelTitles.map(([from, name], place) =>
    `<li${place < reached ? ' data-reached' : ''}${place === reached - 1 ? ' aria-current="step"' : ''}>${ballSvg(place + 1)}
      <span class="road-title">${t(name)}</span><span class="road-level">${t('Level {level}', { level: from })}</span></li>`).join(''), 'ol');
}

/** The player's bests, each with how far it is to the next medal it counts towards. */
function recordWall(snapshot: ProfileSnapshot, accolades: ReturnType<typeof accoladeProgress>) {
  const tile = (name: string, value: string, accolade: string, ball: string) => {
    const goal = accolades.find(entry => entry.id === accolade)!;
    return `<div><dt>${ball}${name}</dt><dd class="record-value">${value}</dd><dd class="record-goal">${lobbyBar(goal.fraction)}${
      goal.next === null ? t('Completed') : t('Next goal: {target}', { target: formatNumber(goal.next) })}</dd></div>`;
  };
  return panel('trophy-records', `<dl class="record-wall">${
    tile(t('Best run'), record(snapshot.records.bestRun), 'on-a-roll', ballSvg(3))}${
    tile(t('Best snooker break'), record(snapshot.games.snooker.bestBreak), 'break-builder', ballSvg(21, true))}${
    tile(t('Best Pocket Rush score'), record(snapshot.records.bestRush), 'rush-hour', ballSvg(5))}${
    tile(t('Longest streak'), snapshot.streak.longest ? days(snapshot.streak.longest) : '—', 'devoted', ballSvg(2))}</dl>`);
}

/** One card per game: its record so far and a way straight onto the table. */
function gameCards(snapshot: ProfileSnapshot, play: PlayGame) {
  const row = document.createElement('div');
  row.className = 'game-cards';
  row.append(...statGames.map(game => {
    const stats = snapshot.games[game];
    const total = challenges.filter(challenge => challenge.game === game).length * maxStars;
    const action = play(game);
    const facts = [[t('Matches'), formatNumber(stats.matches)], [t('Wins'), formatNumber(stats.wins)],
      [t('Pot %'), potShare(stats.pots, stats.shots)], [t('Fouls'), formatNumber(stats.fouls)]];
    const card = panel('game-card', `<div class="game-card__head">${gameBall(game)}<div><h4>${t(gameLabel(game))}</h4>${
      total ? `<span class="game-card__stars" title="${t('Challenge stars')}">${art('star')}<span class="lobby-sr">${t('Challenge stars')}: </span>${gameStars(game)}/${total}</span>` : ''}</div></div>
      ${stats.matches ? `<dl class="game-card__facts">${facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`
        : `<p class="game-card__empty">${t('Not played yet')}</p>`}
      <button class="ui-button game-card__play" type="button">${icon('play')}<span>${action.label}<span class="lobby-sr">: ${t(gameLabel(game))}</span></span></button>`, 'article');
    card.querySelector('button')!.onclick = action.run;
    return card;
  }));
  return row;
}

/** The shelf of city cups: each stands on its city's postcard, with a ball for every game it was won in. */
function cupShelf() {
  const careers = statGames.map(game => [game, careerProgress(game)] as const);
  return panel('trophy-row cup-shelf', cities.map(city => {
    const won = careers.filter(([, progress]) => cityTrophy(city, progress)).map(([game]) => game);
    return `<li${won.length ? ' data-won' : ''}><span class="cup-scene" aria-hidden="true">${cityArt[city.id] ?? emptyTable(careerTable(city.id, 0, false))}</span>
      ${art('trophy', '0 0 96 96', 'cup')}<span class="row-name">${t(city.name)}</span>
      <span class="cup-games" aria-hidden="true">${statGames.map(game => `<i${won.includes(game) ? ' data-won' : ''}>${gameBall(game)}</i>`).join('')}</span>
      <span class="lobby-sr">${won.length}/${statGames.length}</span></li>`;
  }).join(''), 'ul');
}

/** The five champions of the Showdown ladder: beaten ones with their stars, the next one lit, the rest locked. */
function rivalRow() {
  const ladder = readLadder();
  const next = ladder.stars.indexOf(0);
  return panel('trophy-row rival-row', bossSpecs.map((_, boss) => {
    const open = bossOpen(ladder, boss);
    return `<li${open ? '' : ' data-locked'}${boss === next ? ' data-next' : ''}><span class="rival-face" aria-hidden="true">${rivalFrame(experience, boss, 'rival-' + boss, 'avatar')}</span>
      <span class="row-name">${champion(boss)}</span>
      ${open ? starRow(ladder.stars[boss]) : `<span class="rival-lock">${icon('lock')}<span class="lobby-sr">${t('Locked')}</span></span>`}</li>`;
  }).join(''), 'ul');
}

type PlayGame = (game: Game) => { label: string; run: () => void };

/** The Trophy Room: the player's card, the road ahead, records, a card per game, cups, rivals and accolades. */
function trophyRoom(snapshot: ProfileSnapshot, play: PlayGame) {
  const accolades = accoladeProgress(snapshot);
  const tiers = accolades.reduce((sum, entry) => sum + entry.tiers.filter(target => entry.value >= target).length, 0);
  const tierName = (tier: string) => tier === 'gold' ? t('Gold') : tier === 'silver' ? t('Silver') : t('Bronze');
  const beaten = readLadder().stars.filter(Boolean).length;
  const { totals } = snapshot;
  return [
    playerCard(),
    sectionHeading(t('The road to {title}', { title: t(levelTitles[levelTitles.length - 1][1]) }), t('{xp} XP in total', { xp: formatNumber(snapshot.xp) })),
    levelRoad(snapshot.level.level),
    sectionHeading(t('Records'), ''),
    recordWall(snapshot, accolades),
    sectionHeading(t('Lifetime stats'), totals.matches ? `${t('All games')}: ${t('Matches')} ${formatNumber(totals.matches)} · ${t('Wins')} ${formatNumber(totals.wins)} · ${
      t('Pot %')} ${potShare(totals.pots, totals.shots)} · ${t('Fouls')} ${formatNumber(totals.fouls)}` : t('Every game in this world')),
    gameCards(snapshot, play),
    sectionHeading(t('City titles'), `${cityTitles()}/${cityTitleTotal}`),
    cupShelf(),
    sectionHeading(t('Rivals'), t('Beaten: {count} of {total}', { count: beaten, total: bossSpecs.length })),
    rivalRow(),
    sectionHeading(t('Accolades'), t('{count} of {total} tiers earned', { count: tiers, total: accolades.length * 3 })),
    ...accolades.map(entry => {
      // Every accolade is a ball of its own, one to fifteen and the cue ball: grey until its first medal.
      const ball = (allAccolades.findIndex(accolade => accolade.id === entry.id) + 1) % 16;
      const card = panel('accolade', `<span class="accolade-ball" aria-hidden="true">${progressRing(entry.hidden ? 0 : entry.fraction)}${ballSvg(ball)}</span>
        <span class="accolade-copy">
          <strong class="accolade-title">${entry.hidden ? t('Hidden accolade') : t(entry.title)}</strong>
          ${entry.tier ? `<span class="accolade-tier">${tierName(entry.tier)}</span>` : ''}
          <span class="accolade-text">${t(entry.description, { target: formatNumber(entry.target) })}</span>
          ${entry.hidden ? '' : `<span class="accolade-count">${entry.next === null ? t('Completed')
            : formatNumber(entry.value) + '/' + formatNumber(entry.next)}</span>`}
        </span>`, 'article');
      card.dataset.tier = entry.tier ?? 'none';
      return card;
    }),
  ];
}

function selectionCard(options: { title: string; subtitle: string; detail: string; artwork: string; status?: string; badge?: string; action?: string; play?: () => void; stars?: number; final?: boolean; ribbon?: string; number?: number; accent?: string }) {
  const card = options.play ? document.createElement('button') : document.createElement('article');
  card.className = 'selection-card';
  if (options.final) card.dataset.final = 'true';
  if (options.status) card.dataset.status = options.status.toLowerCase();
  // The picture frame takes the colour of the cloth played on in that room.
  if (options.accent) card.style.setProperty('--card-accent', options.accent);
  const locked = options.status === 'Locked';
  const statusIcon = locked ? icon('lock') : options.status === 'Completed' ? icon('check') : '';
  if (card instanceof HTMLButtonElement) {
    card.type = 'button';
    card.onclick = options.play!;
  }
  card.innerHTML = `<span class="selection-scene" aria-hidden="true">${options.artwork}${locked ? art('lock', '0 0 24 24', 'lock-art') : ''}</span>
    ${options.status ? `<span class="city-status">${statusIcon}${options.badge ?? t(options.status)}</span>` : ''}
    ${options.ribbon ? `<span class="selection-ribbon">${art('trophy', '0 0 96 96')}${options.ribbon}</span>` : ''}
    ${options.number ? `<span class="selection-number" aria-hidden="true">${options.number}</span>` : ''}
    <span class="selection-copy">
      <span class="selection-subtitle">${options.subtitle}</span>
      <strong class="selection-title">${options.title}</strong>
      ${options.stars === undefined ? '' : starRow(options.stars)}
      <span class="selection-detail">${options.detail}</span>
      ${options.action ? `<span class="selection-action">${options.action}${icon('next')}</span>` : ''}
    </span>`;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  card.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--scene-x', ((event.clientX - bounds.left) / bounds.width - .5) * 8 + 'px');
    card.style.setProperty('--scene-y', ((event.clientY - bounds.top) / bounds.height - .5) * 4 + 'px');
  });
  card.addEventListener('pointerleave', () => {
    card.style.removeProperty('--scene-x');
    card.style.removeProperty('--scene-y');
  });
  return card;
}

/** A boss of the Showdown ladder is the champion of the city at that place in the career. */
const champion = (boss: number) => cityFinals[cities[boss].id].champion;
const powerName = (power: ShotPower) => power === 'thunder' ? t('Thunder') : power === 'magnet' ? t('Magnet') : t('Shockwave');

/** How a Showdown is played, in three short cards: the duel itself, the powers and the marked balls. */
function showdownRules() {
  const item = (mark: string, name: string, text: string) =>
    `<li class="rule-item"><span class="rule-mark" aria-hidden="true">${mark}</span><span class="rule-text">${name ? `<strong>${name}</strong> ` : ''}${text}</span></li>`;
  const powers: Record<ShotPower, string> = {
    thunder: t('A lightning-fast shot that ploughs through the pack.'),
    magnet: t('Every pocket pulls the balls near it.'),
    shockwave: t('The first ball you hit sends the others flying.'),
  };
  const marked: [Special, string, string][] = [
    ['gold', t('Gold ball'), t('Hits twice as hard.')],
    ['heart', t('Heart ball'), t('Gives you {health} health back.', { health: heartHeal })],
    ['bomb', t('Bomb ball'), t('Explodes when the cue ball hits it.')],
  ];
  const rules = document.createElement('div');
  rules.className = 'rule-cards';
  rules.append(
    panel('rule-card', `<h4>${t('The duel')}</h4><ol>${[
      t('Pot any ball, in any order, to hurt your rival. You stay at the table while you pot.'),
      t('Every ball in the same visit hits harder than the last, and trick shots add extra.'),
      t('Potting the cue ball costs you {scratch} health. Hitting no ball costs {miss}.', { scratch: scratchDamage, miss: missAllDamage }),
      t('At a third of its health a boss makes a last stand: a steadier hand and faster energy.'),
      t('Win for one star. Keep {health} health for two, and pot four in one visit as well for three.', { health: playerHealth / 2 }),
    ].map((text, index) => item(String(index + 1), '', text)).join('')}</ol>`),
    panel('rule-card', `<h4>${t('Powers')}</h4><p>${t('Good shots fill your energy. When it is full, arm one power for your next shot.')}</p><ul>${
      shotPowers.map(power => item(powerIcon(power, 'rule-' + power), powerName(power), powers[power])).join('')}</ul>`),
    panel('rule-card', `<h4>${t('Special balls')}</h4><p>${t('Three balls in every rack are marked.')}</p><ul>${
      marked.map(([kind, name, text]) => item(specialIcon(kind, 'rule-' + kind), name, text)).join('')}</ul>`),
  );
  return rules;
}

// Saved matches, like all progress, belong to the world they were played in.
const legacySaveKey = worldKey('billiard-game-v1');
const preferenceKey = worldKey('cue-master-game');
const sessionKey = (game: Game) => worldKey('cue-master-session-' + game);
const solo: Extract<Mode, { kind: 'training' }> = { kind: 'training', game: 'pool', opponent: 'solo', difficulty: 'Medium' };
export let launch: { mode: Mode; state?: SavedGame; awaitingOnline?: boolean } = { mode: solo };

export function preferredGame(): Game {
  try {
    const saved = localStorage.getItem(preferenceKey);
    return isGame(saved) ? saved : 'pool';
  } catch { return 'pool'; }
}

const stateGame = (state: SavedGame): Game => state.snooker ? 'snooker' : state.nineBall ? 'nineball' : 'pool';
export const gameLabel = (game: Game) => game === 'snooker' ? 'Snooker' : game === 'nineball' ? '9-Ball' : '8-Ball';

// The match each slot was last written with on this page: a slot is only checked when a new match takes it.
const writtenMatch = new Map<Game, string | undefined>();
export function saveSession(mode: Mode, state: SavedGame, awaitingOnline = false) {
  const game = stateGame(state);
  try {
    if (!writtenMatch.has(game) || writtenMatch.get(game) !== state.matchId) {
      retireDaily(game, state.matchId);
      writtenMatch.set(game, state.matchId);
    }
    localStorage.setItem(sessionKey(game), JSON.stringify({ mode, state, awaitingOnline }));
  } catch {}
}

/**
 * Sessions are kept one per game, so starting any other match replaces a saved Daily Table attempt.
 * One that had started counts as failed, as quitting it does, and the day's official result stands.
 */
function retireDaily(game: Game, nextMatchId: string | undefined) {
  const saved = savedSession(game);
  if (!saved?.state || saved.state.matchId === nextMatchId) return;
  const date = dayDate(startedDaily(saved));
  if (date && !dailyState(date).played) recordDaily(date, 0);
}

export function clearSession(game: Game) {
  try {
    localStorage.removeItem(sessionKey(game));
    const legacy = JSON.parse(localStorage.getItem(legacySaveKey) ?? 'null');
    if (legacy && game !== 'nineball' && Boolean((legacy.state ?? legacy).snooker) === (game === 'snooker')) localStorage.removeItem(legacySaveKey);
  } catch {}
}

function savedSession(game: Game): typeof launch | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(sessionKey(game)) ?? localStorage.getItem(legacySaveKey) ?? 'null');
    if (validGame(saved) && stateGame(saved) === game) {
      return { mode: saved.onlineMode ? { kind: 'casual' } : { ...solo, game, opponent: saved.versusComputer ? 'computer' : 'solo' }, state: saved };
    }
    if (!saved || !validGame(saved.state) || stateGame(saved.state) !== game) return;
    const mode = saved.mode;
    if (mode?.kind === 'casual') return { mode: { kind: 'casual', game }, state: saved.state };
    if (mode?.kind === 'training' && ['solo', 'computer'].includes(mode.opponent) && difficulties.includes(mode.difficulty)) {
      return { mode: { kind: 'training', game, opponent: mode.opponent, difficulty: mode.difficulty, ...(mode.quick === true ? { quick: true } : {}) }, state: saved.state };
    }
    if (mode?.kind === 'daily' && validDaily(mode.date, game)) return { mode: { kind: 'daily', game, date: mode.date }, state: saved.state };
    // Pocket Rush is played on the eight-ball table and always carries its own score and lives.
    if (game === 'pool' && mode?.kind === 'rush' && saved.state.rush) return { mode: { kind: 'rush', game: 'pool' }, state: saved.state };
    // A boss duel is played on the same table and carries both sides' health.
    if (game === 'pool' && mode?.kind === 'showdown' && Number.isInteger(mode.boss) && bossSpecs[mode.boss] && saved.state.showdown?.boss === mode.boss) {
      return { mode: { kind: 'showdown', game: 'pool', boss: mode.boss }, state: saved.state };
    }
    if (mode?.kind === 'challenge' && getChallenge(game, mode.challenge)) {
      return { mode: { kind: 'challenge', game, challenge: mode.challenge }, state: saved.state };
    }
    const city = cities.find(entry => entry.id === mode?.city?.id);
    if (mode?.kind === 'online' && city) return { mode: { kind: 'online', city, game }, state: saved.state, awaitingOnline: saved.awaitingOnline === true };
    if (mode?.kind === 'computer' && city && typeof mode.matchId === 'string') {
      const stage = mode.stage ?? 0;
      const fullMatch = mode.game === game || (game === 'pool' && mode.game === undefined && (stage === 0 || stage === 7));
      if (fullMatch && Number.isInteger(stage) && careerStageStatus(city, stage, careerProgress(game), game) !== 'Locked' && (mode.stage !== undefined || !saved.state.finished)) {
        // An eased-up rematch stays relaxed when it is resumed.
        return { mode: { kind: 'computer', game, city, stage, matchId: mode.matchId, ...(mode.relaxed === true ? { relaxed: true } : {}) }, state: saved.state };
      }
    }
  } catch {}
}

export function labelGame(mode: Mode) {
  const name = mode.kind === 'computer' ? t(mode.city.name) + ' · ' + t(careerStage(mode.city, mode.stage, mode.game).title)
    : mode.kind === 'online' ? t(mode.city.name) + ' · ' + t(gameLabel(mode.game ?? 'pool'))
    : mode.kind === 'challenge' ? t(getChallenge(mode.game, mode.challenge)!.title)
    : mode.kind === 'daily' ? t('Daily Table #{number}', { number: dailyNumber(dayDate(mode.date) ?? new Date()) })
    : mode.kind === 'training' ? (mode.quick ? t('Quick Play') : t('Training')) + (mode.game === 'nineball' ? ' · ' + t('9-Ball') : '')
    : mode.kind === 'rush' ? t('Pocket Rush')
    : mode.kind === 'showdown' ? t('Showdown') + ' · ' + champion(mode.boss)
    : t('Invite play');
  document.querySelector<HTMLElement>('#gameCity')!.textContent = name;
  // On a phone the game menu is where the match says which world it is played in.
  document.querySelector<HTMLElement>('#gameMenuContext')!.textContent = t('{world} · {place}', { world: t(world.name), place: name });
  document.querySelector<HTMLElement>('#gameMenuTitle')!.textContent = t('Game menu');
  document.title = name + ' · Cue Master';
}

/** What the loading screen says about the chosen match: its name, as on the HUD, and the game it is played in. */
export function matchCard() {
  const { mode } = launch;
  const game: Game = 'game' in mode && mode.game ? mode.game : 'pool';
  return { game, title: document.querySelector<HTMLElement>('#gameCity')!.textContent ?? '', detail: t(gameLabel(game)) };
}

/** The lobby, up to the match the player picks. `drawn` is called once it can be shown and answers a tap. */
export async function chooseGame(drawn: () => void) {
  const picker = document.querySelector<HTMLElement>('#cityPicker')!;
  const modes = document.querySelector<HTMLElement>('#homeModes')!;
  const settingsAvatar = document.querySelector<HTMLButtonElement>('#openAppSettings')!;
  const homeLogo = document.querySelector<HTMLButtonElement>('#mainScreenLogo')!;
  const worldChip = document.querySelector<HTMLButtonElement>('#worldChip')!;
  const setup = document.querySelector<HTMLElement>('#modeSetup')!;
  const title = document.querySelector<HTMLElement>('#setupTitle')!;
  const status = document.querySelector<HTMLElement>('#setupStatus')!;
  const list = document.querySelector<HTMLElement>('#cityList')!;
  const back = document.querySelector<HTMLButtonElement>('#modeBack')!;
  const shop = document.querySelector<HTMLButtonElement>('#careerShop')!;
  const resume = document.querySelector<HTMLButtonElement>('#resumeMatch')!;
  const levelChip = document.querySelector<HTMLButtonElement>('#homeLevel')!;
  const shopKey = document.querySelector<HTMLButtonElement>('#homeShop')!;
  const quickPlay = document.querySelector<HTMLButtonElement>('#quickPlay')!;
  const dailyPlay = document.querySelector<HTMLButtonElement>('#dailyPlay')!;
  const dailyShare = document.querySelector<HTMLButtonElement>('#dailyShare')!;
  const dailyNote = document.querySelector<HTMLElement>('#dailyNote')!;
  const url = new URL(location.href);
  hudLayout(); // stamps html[data-layout] for the lobby too
  try {
    const art = await worldArt[experience]();
    for (const city of cities) cityArt[city.id] = cityPicture(city.id, art.cityArt[city.id]);
    // A picture that does not arrive leaves the drawing it replaced.
    picker.addEventListener('error', event => {
      const picture = event.target;
      if (picture instanceof HTMLImageElement && picture.dataset.city) picture.outerHTML = art.cityArt[picture.dataset.city];
    }, true);
    wearEmblems(art.sprite);
  } catch (error) { console.warn('CueMasters could not load the artwork of this world.', error); }
  const invite = /^[a-f0-9]{12}$/i.test(url.searchParams.get('join') ?? '');
  const page = wantsOnline() ? { game: 'pool' as const, view: 'online' as const } : linkedPage(url, preferredGame()) ?? savedPage() ?? { game: preferredGame(), view: 'home' };
  // The boss ladder is a pool page whichever game is picked, so it leaves the picked one alone.
  let game = invite ? 'pool' : page.view === 'showdown' ? preferredGame() : page.game;
  const saved = savedSession(game);
  const match: typeof launch | undefined = invite
    ? (pageInHistory()?.view === 'match' && saved?.mode.kind === 'casual' ? saved : { mode: { kind: 'casual' } })
    : page.view === 'match' ? saved : undefined;
  for (const param of ['circuit', 'game', 'careerCity', 'careerShop']) url.searchParams.delete(param);
  // The lobby redraws its own words when the language changes, and its day when the app comes back.
  let refreshLobby: (() => void) | undefined, stopWallet: (() => void) | undefined;
  // The city whose games are being picked, in 3D behind the page.
  const cityScene = new CityScene();
  cityScene.covered = () => picker.scrollTop > picker.clientHeight * .7 || Boolean(document.querySelector('dialog[open]'));
  picker.querySelector('.home-lamp')!.after(cityScene.host);
  const backdrop = picker.querySelector('.home-backdrop')!;
  const dimCity = () => cityScene.host.style.setProperty('--dim', String(Math.min(.72, picker.scrollTop / Math.max(picker.clientHeight, 1))));
  picker.addEventListener('scroll', dimCity, { passive: true });
  const quality = document.querySelector<HTMLSelectElement>('#quality')!;
  // TV mode is made for the light chips of televisions: they get the picture.
  const cityQuality = () => ({ level: tvPreference() === 'on' ? 'Low' as const : resolveGraphics(quality.value), auto: quality.value === 'Auto' });
  const followQuality = () => cityScene.setQuality(cityQuality());
  quality.addEventListener('change', followQuality);
  document.querySelector('#appSettingsReset')!.addEventListener('click', followQuality);
  const openCity = (id: string) => {
    // Players can turn the picture behind this page off in Settings.
    if (picker.dataset.city === id || backdrop.hasAttribute('data-hide-background-levels')) return;
    picker.dataset.city = id;
    picker.scrollTop = 0;
    dimCity();
    void cityScene.show(id, { quality: cityQuality() });
  };
  const leaveCity = () => {
    if (!picker.dataset.city) return;
    delete picker.dataset.city;
    cityScene.hide();
  };
  const relabel = new MutationObserver(() => refreshLobby?.());
  relabel.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  const refreshToday = () => { if (!document.hidden) refreshLobby?.(); };
  document.addEventListener('visibilitychange', refreshToday);
  if (match) launch = match;
  else launch = await new Promise<typeof launch>(resolve => {
    url.searchParams.delete('table');
    savePage({ game, view: 'home' }, url);
    let request: AbortController | undefined;
    let previousButton: HTMLButtonElement | undefined;
    type Setup = Circuit | 'training' | 'challenges';
    let view: Setup | 'difficulty' | 'stages' | 'shop' | 'showdown' | 'profile' | undefined;
    let selectedCity: typeof cities[number] | undefined;
    const start = (mode: Mode) => resolve({ mode });
    const gameName = () => t(gameLabel(game));

    const gameButtons = [...modes.querySelectorAll<HTMLButtonElement>('button[data-game]')];
    const rushCard = document.querySelector<HTMLButtonElement>('#rushModeCard')!;
    const showdownCard = document.querySelector<HTMLButtonElement>('#showdownCard')!;
    const keyArt = document.querySelector<HTMLElement>('#showdownArt')!;
    const drawKeyArt = () => {
      keyArt.innerHTML = showdownKeyArt(experience, 'hero');
      // The rivals stand at the right of the art with their heads near the top, so a tight frame crops the left and the table.
      keyArt.firstElementChild?.setAttribute('preserveAspectRatio', 'xMaxYMin slice');
    };
    // The poster, and the rivals who come onto it (people/page.ts), wait until the lobby has been painted and it is about
    // to be seen. Its frame has its size from the start: nothing moves when it arrives.
    if ('IntersectionObserver' in window) {
      const sight = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        sight.disconnect();
        window.setTimeout(drawKeyArt);
      }, { rootMargin: '200px' });
      sight.observe(keyArt);
    } else setTimeout(drawKeyArt);
    for (const scene of modes.querySelectorAll<HTMLElement>('.mode-art[data-art]')) {
      const id = scene.dataset.art as ModeArtId;
      const draw = () => { scene.innerHTML = modeArt(id, experience, 'mode-' + id, playerAvatar(0)); };
      draw();
      if (showsPlayer(id)) onAvatarChange(draw);
    }
    // Each game is picked by its own ball: the eight, the nine and a snooker red.
    for (const button of gameButtons) {
      const ball = button.dataset.game === 'snooker' ? ballArtwork(1, true) : ballArtwork(button.dataset.game === 'nineball' ? 9 : 8);
      button.querySelector<HTMLElement>('.game-ball')!.innerHTML = '<svg viewBox="-38 -38 76 82" aria-hidden="true" focusable="false">' + ball + '</svg>';
    }
    // The back key keeps its translated destination; the arrow is drawn, not typed.
    const setBack = (label: string) => { back.querySelector<HTMLElement>('.nav-label')!.textContent = t(label).replace(/^←\s*/, ''); };
    /** The top bar: the coins of all three games, which every shop is paid from, and the stars of the game picked. */
    const drawWallet = () => {
      const starTotal = challenges.filter(challenge => challenge.game === game).length * maxStars;
      // The emblem says what is counted; the words are for screen readers and the hover title.
      const stat = (emblem: string, value: string, label: string) =>
        `<span class="wallet-stat" title="${label}">${emblem}<strong>${value}</strong><span class="lobby-sr"> ${label}</span></span>`;
      document.querySelector<HTMLElement>('#homeWallet')!.innerHTML = stat(art('coin'), worldCoins().toLocaleString(document.documentElement.lang || 'en'), t('Coins'))
        + (game === 'nineball' ? '' : stat(art('star'), gameStars(game) + '/' + starTotal, t('Stars')));
    };
    const updateGame = () => {
      for (const button of gameButtons) button.setAttribute('aria-pressed', String(button.dataset.game === game));
      // Every game is played online; nine-ball has no challenge ladder yet.
      document.querySelector<HTMLElement>('#challengesModeCard')!.hidden = game === 'nineball';
      picker.dataset.game = game;
      const progress = careerProgress(game);
      const { points } = progress;
      const starTotal = challenges.filter(challenge => challenge.game === game).length * maxStars;
      drawWallet();
      // The plaques show how far along each ladder the player is.
      // The career rank belongs to the career, so it sits on that plaque and not beside the Cue Level title.
      const cleared = cities.map(city => careerClears(city, progress));
      document.querySelector<HTMLElement>('#careerModeProgress')!.innerHTML = modeSteps(t(careerRank(points)) + ' · ' + t('{cleared}/{total} games cleared', {
        cleared: cleared.reduce((sum, games) => sum + games, 0), total: cities.length * careerStages.length,
      }), cleared.map(games => games / careerStages.length));
      document.querySelector<HTMLElement>('#challengesModeProgress')!.innerHTML = game === 'nineball' ? ''
        : modeSteps(t('{stars} of {total} stars', { stars: gameStars(game), total: starTotal }), [gameStars(game) / starTotal]);
      // Pocket Rush always plays on the eight-ball table, whichever game is picked; an unfinished one resumes.
      const poolSession = savedSession('pool');
      const rushUnfinished = poolSession?.mode.kind === 'rush' && !poolSession.state?.finished ? poolSession : undefined;
      const bestRush = profileSnapshot().records.bestRush;
      document.querySelector<HTMLElement>('#rushModeProgress')!.textContent = [game === 'pool' ? '' : t('8-Ball table'),
        rushUnfinished ? t('Resume') : bestRush ? t('Best: {score}', { score: formatNumber(bestRush) }) : ''].filter(Boolean).join(' · ');
      rushCard.onclick = () => {
        if (rushUnfinished) resolve(rushUnfinished);
        else if (!showOtherSave('pool')) start({ kind: 'rush', game: 'pool' });
      };
      renderShowdown();
      const session = savedSession(game);
      resume.hidden = !session;
      resume.onclick = session ? () => resolve(session) : null;
      renderToday();
    };

    /**
     * Pocket Rush and the Daily Table can play another game's table than the one picked, and starting
     * one replaces that game's saved match. When that game holds an unfinished match, the first tap
     * picks that game instead, so its Resume button shows, as every game's own modes do; the next tap starts.
     */
    function showOtherSave(target: Game) {
      if (!holdsOtherSave(target)) return false;
      game = target;
      try { localStorage.setItem(preferenceKey, game); } catch {}
      savePage({ game, view: 'home' });
      updateGame();
      dailyNote.textContent = t('You have a saved {game} game. Resume it, or choose again to start a new one.', { game: gameName() });
      resume.focus();
      return true;
    }

    const holdsOtherSave = (target: Game) => target !== game && savedSession(target)?.state?.finished === false;

    /** A boss duel left in the middle, and the boss it is against. */
    function unfinishedDuel() {
      const session = savedSession('pool');
      if (session?.mode.kind === 'showdown' && !session.state?.finished) return { session, boss: session.mode.boss };
    }

    /** The headline card: the boss to beat next, or the duel to go back to. */
    function renderShowdown() {
      const { stars } = readLadder();
      const duel = unfinishedDuel();
      const next = stars.indexOf(0);
      const boss = duel?.boss ?? (next < 0 ? bossSpecs.length - 1 : next);
      document.querySelector<HTMLElement>('#showdownFace')!.innerHTML = rivalFrame(experience, boss, 'hero-face', 'avatar');
      expectRival(boss);
      document.querySelector<HTMLElement>('#showdownBoss')!.textContent = champion(boss);
      document.querySelector<HTMLElement>('#showdownProgress')!.textContent = next < 0 && !duel
        ? t('{stars} of {total} stars', { stars: stars.reduce((sum, count) => sum + count, 0), total: bossSpecs.length * maxStars })
        : t('Boss {number} of {total}', { number: boss + 1, total: bossSpecs.length });
      document.querySelector<HTMLElement>('#showdownSteps')!.innerHTML = stars.map((earned, place) =>
        `<i${earned ? ' data-beaten' : place === boss ? ' data-next' : ''}></i>`).join('');
      document.querySelector<HTMLElement>('#showdownAction')!.textContent = duel ? t('Resume') : t('Play');
      showdownCard.onclick = () => {
        if (duel) { resolve(duel.session); return; }
        previousButton = showdownCard;
        picker.scrollTop = 0;
        showLadder();
      };
    }

    /** The boss ladder: five champions, each opened by beating the one before, and the rules underneath. */
    function showLadder(focus = true) {
      request?.abort();
      view = 'showdown';
      leaveCity();
      savePage({ game: 'pool', view });
      picker.dataset.backgroundScreen = 'cities';
      selectedCity = undefined;
      shop.hidden = true;
      modes.hidden = true;
      setup.hidden = false;
      setBack('← Game modes');
      title.textContent = t('Showdown');
      const ladder = readLadder();
      const duel = unfinishedDuel();
      const next = ladder.stars.indexOf(0);
      const toughest = Math.max(...bossSpecs.map(spec => spec.health));
      status.textContent = t('{stars} of {total} stars', { stars: ladder.stars.reduce((sum, count) => sum + count, 0), total: bossSpecs.length * maxStars })
        + ' · ' + t('Knock out a champion to open the next.');
      list.dataset.layout = 'showdown';
      list.replaceChildren(...bossSpecs.map((spec, boss) => {
        const open = bossOpen(ladder, boss);
        const resumes = duel?.boss === boss;
        const card = selectionCard({
          title: champion(boss), subtitle: t(cities[boss].name), number: boss + 1,
          // The gilt frame marks the one to press: the duel left in the middle, or else the boss to beat.
          final: duel ? resumes : boss === next,
          status: !open ? 'Locked' : boss === next ? 'Unlocked' : 'Completed', badge: boss === next ? t('Next') : undefined,
          artwork: rivalFrame(experience, boss, 'boss-' + boss, 'portrait'), stars: open ? ladder.stars[boss] : undefined,
          detail: `<span class="boss-health">${t('{health} health', { health: spec.health })}${lobbyBar(spec.health / toughest)}</span>
            <span class="boss-power">${powerIcon(spec.signature, 'boss-power-' + boss)}<span><small>${t('Favourite power')}</small><strong>${powerName(spec.signature)}</strong></span></span>
            ${open ? boss === next ? `<span class="boss-note">${t('First win: {coins} coins', { coins: showdownCoins(boss, true) })}</span>` : ''
              : `<span class="boss-note">${t('Beat {champion} first', { champion: champion(boss - 1) })}</span>`}`,
          action: !open ? undefined : resumes ? t('Resume') : boss === next ? t('Fight') : t('Replay'),
          play: !open ? undefined : () => {
            if (duel && resumes) resolve(duel.session);
            // A saved match of the pool table is pointed out on the home screen, beside its Resume key.
            else if (holdsOtherSave('pool')) { showMainScreen(); showOtherSave('pool'); }
            else start({ kind: 'showdown', game: 'pool', boss });
          },
        });
        card.classList.add('boss-card');
        // The portrait fills its frame whatever the frame's shape; heads are at the top, so shoulders are cropped first.
        card.querySelector('.selection-scene > svg')?.setAttribute('preserveAspectRatio', 'xMidYMin slice');
        return card;
      }), sectionHeading(t('How it works'), t('You start every duel with {health} health.', { health: playerHealth })), showdownRules());
      if (focus) (list.querySelector<HTMLElement>('[data-final]') ?? back).focus({ preventScroll: true });
    }

    /** The header's Cue Level, Quick Play, the Daily Table, the streak and this week's goals. */
    function renderToday() {
      const now = new Date();
      const snapshot = profileSnapshot(now);
      const { level, into, needed, title } = snapshot.level;
      levelChip.hidden = false;
      levelChip.setAttribute('aria-label', t('Level {level}, {title}. Open your profile', { level, title: t(title) }));
      document.querySelector<HTMLElement>('#homeLevelCopy')!.innerHTML = `<strong>${t(title)}</strong><small>${t('Level {level}', { level })}</small>${lobbyBar(into / needed)}`;

      const difficulty = quickDifficulty(snapshot, game);
      document.querySelector<HTMLElement>('#quickPlayDetail')!.textContent = gameName() + ' · ' + t('vs {difficulty}', { difficulty: t(difficulty) });
      quickPlay.onclick = () => start({ kind: 'training', game, opponent: 'computer', difficulty, quick: true });

      // The first attempt of the day is the official result; afterwards the table is practice.
      const daily = dailyFor(now);
      const played = dailyState(now);
      const unfinished = savedSession(daily.game);
      const resumeDaily = dailyInProgress(unfinished, daily.date) ? unfinished : undefined;
      dailyPlay.innerHTML = `<span class="daily-eyebrow">${t('Daily Table #{number}', { number: daily.number })}</span>
        <strong class="daily-title">${t(daily.title)}</strong>
        <span class="daily-meta">${t(gameLabel(daily.game))} · ${t(daily.tier)}</span>
        <span class="daily-status">${played.played ? starRow(played.official) : `<span class="daily-new">${t('New')}</span>`}
          <span class="daily-action">${resumeDaily ? t('Resume') : played.played ? t('Practice') : t('Play')}${icon('next')}</span></span>`;
      // A lobby left open past midnight shows the new day's table before it starts anything.
      const sameDay = () => localDay() === daily.date || (refreshLobby?.(), false);
      dailyPlay.onclick = () => {
        if (!sameDay()) return;
        if (resumeDaily) resolve(resumeDaily);
        else if (!showOtherSave(daily.game)) start({ kind: 'daily', game: daily.game, date: daily.date });
      };
      dailyShare.hidden = !played.played;
      dailyShare.setAttribute('aria-label', t('Share result'));
      dailyNote.textContent = '';
      dailyShare.onclick = () => { if (sameDay()) void shareDaily(now, played.official); };

      // A streak of 0 is an invitation, never a reproach.
      const { current, longest, chalk } = snapshot.streak;
      const chalkMarks = Array.from({ length: maxChalk }, (_, place) => `<i class="chalk"${place < chalk ? ' data-held' : ''}></i>`).join('');
      document.querySelector<HTMLElement>('#streakCard')!.innerHTML = current
        ? `<strong class="streak-count">${t('{count}-day streak', { count: current })}</strong>
          <span class="streak-chalk"><span class="chalk-marks" aria-hidden="true">${chalkMarks}</span>${chalk === 1 ? t('1 chalk saved') : t('{count} chalk saved', { count: chalk })}</span>
          <small class="streak-best">${longest === 1 ? t('Longest streak: 1 day') : t('Longest streak: {count} days', { count: longest })}</small>`
        : `<strong class="streak-count">${t('Start a streak today')}</strong>
          <small class="streak-best">${longest ? t('Any finished match counts. Your best is {count}.', { count: days(longest) }) : t('Any finished match counts.')}</small>`;

      document.querySelector<HTMLElement>('#weekGoals')!.replaceChildren(...weeklyProgress(now).map(goal => {
        const item = document.createElement('li');
        item.className = 'week-goal';
        if (goal.completed) item.dataset.done = 'true';
        const count = t('{progress}/{target}', { progress: formatNumber(goal.progress), target: formatNumber(goal.target) });
        // A long count does not fit in the dial: there it is the score so far, and the words beside it name the goal.
        const shown = goal.completed ? icon('check') : goal.target > 99 ? formatNumber(goal.progress) : count;
        item.innerHTML = `<span class="goal-dial">${goalRing(goal.progress, goal.target)}<span class="goal-count" aria-hidden="true">${shown}</span></span>
          <span class="goal-label">${t(goal.label, { target: formatNumber(goal.target) })}<span class="lobby-sr">: ${goal.completed ? t('Completed') : count}</span></span>`;
        return item;
      }));
    }

    /** The share sheet where there is one, the clipboard where there is not. */
    async function shareDaily(date: Date, stars: number) {
      const text = shareText(date, stars, t(world.name), t);
      dailyNote.textContent = '';
      try {
        if (navigator.share) {
          try { await navigator.share({ text }); return; }
          catch (error) { if ((error as DOMException)?.name === 'AbortError') return; }
        }
        await navigator.clipboard.writeText(text);
        dailyNote.textContent = t('Result copied. Paste it anywhere to share.');
      } catch {
        dailyNote.textContent = t('Could not share the result. Try again.');
      }
    }

    function showProfile(focus = true) {
      request?.abort();
      view = 'profile';
      leaveCity();
      savePage({ game, view });
      picker.dataset.backgroundScreen = 'other';
      selectedCity = undefined;
      shop.hidden = true;
      modes.hidden = true;
      setup.hidden = false;
      setBack('← Game modes');
      title.textContent = t('Trophy Room');
      const snapshot = profileSnapshot();
      // The card says it all: no line under the title.
      status.textContent = '';
      list.dataset.layout = 'profile';
      list.replaceChildren(...trophyRoom(snapshot, target => {
        // A match left on that game's table goes on; otherwise it is the lobby's Quick Play.
        const unfinished = savedSession(target);
        return unfinished ? { label: t('Resume'), run: () => resolve(unfinished) }
          : { label: t('Quick Play'), run: () => start({ kind: 'training', game: target, opponent: 'computer', difficulty: quickDifficulty(snapshot, target), quick: true }) };
      }));
      showPlayer();
      if (focus) back.focus();
    }
    refreshLobby = () => {
      updateGame();
      if (view === 'profile') showProfile(false);
      if (view === 'showdown') showLadder(false);
    };
    // The level chip opens the profile (player-profile.ts), and the profile has the key to the Trophy Room.
    onOpenTrophies(() => {
      if (!view) previousButton = levelChip;
      showProfile();
    });
    for (const button of gameButtons) button.onclick = () => {
      game = isGame(button.dataset.game) ? button.dataset.game : 'pool';
      try { localStorage.setItem(preferenceKey, game); } catch {}
      savePage({ game, view: 'home' });
      updateGame();
    };
    updateGame();
    document.querySelector<HTMLButtonElement>('#casualOnline')!.onclick = () => start({ kind: 'casual', game });
    // Every doorway leads back to the world gate (the header chip first); staying simply returns to this lobby.
    worldChip.onclick = () => { void openWorldGate({ returnFocus: worldChip }); };
    document.querySelector<HTMLButtonElement>('#settingsSwitchWorld')!.onclick = () => {
      document.querySelector<HTMLDialogElement>('#appSettings')!.close();
      void openWorldGate({ returnFocus: worldChip });
    };

    function showMainScreen() {
      request?.abort();
      view = undefined;
      leaveCity();
      delete picker.dataset.backgroundScreen;
      modes.hidden = false;
      setup.hidden = true;
      savePage({ game, view: 'home' });
    }
    homeLogo.onclick = () => {
      if (!view) return;
      showMainScreen();
      picker.scrollTop = 0;
      showdownCard.focus({ preventScroll: true });
    };
    back.onclick = () => {
      if (view === 'shop' && selectedCity) { showStages(selectedCity); return; }
      if (view === 'stages' || view === 'shop') { void showSetup('computer'); return; }
      if (view === 'difficulty') {
        showTraining().focus();
        return;
      }
      showMainScreen();
      previousButton?.focus();
    };

    /** How far the career of this game is. Its coins are in the top bar, once. */
    function standing() {
      const { points } = careerProgress(game);
      return t('{rank} · {points} career points', { rank: t(careerRank(points)), points });
    }

    function showStages(city: typeof cities[number]) {
      selectedCity = city;
      view = 'stages';
      savePage({ game, view, city: city.id });
      picker.dataset.backgroundScreen = 'levels';
      openCity(city.id);
      shop.hidden = false;
      setBack('← Cities');
      title.textContent = t(city.name) + ' · ' + gameName();
      status.textContent = t('{cleared}/{total} games cleared', { cleared: careerClears(city, careerProgress(game)), total: careerStages.length }) + ' · ' + standing();
      const progress = careerProgress(game);
      list.dataset.layout = 'stages';
      list.replaceChildren(...careerStages.map((_, index) => {
        const stage = careerStage(city, index, game);
        const venue = careerTable(city.id, index, game === 'snooker');
        const availability = careerStageStatus(city, index, progress, game);
        const locked = availability === 'Locked';
        const bonus = progress.bonuses[city.id]?.[index] ? t('Skill goal completed')
          : t('{goal} for +{coins} coins and +{points} points', { goal: t(careerGoal), ...careerBonus });
        return selectionCard({
          title: t(stage.title), subtitle: (stage.final ? t('The Final') : t('Game {number}', { number: index + 1 })) + ' · ' + t(careerDifficulty(city, index)),
          detail: [stage.champion ? t('Defending champion: {champion}', { champion: stage.champion }) : '', t(stage.objective), stage.twist ? t(stage.twist) : stage.opener ? t('Computer opens') : '',
            availability !== 'Completed' ? t('{coins} coins · {points} career points', careerReward(index)) : '', bonus].filter(Boolean).join(' · '),
          final: stage.final, ribbon: stage.final ? t('City title match') : undefined, number: stage.final ? undefined : index + 1,
          status: availability, artwork: openingCard(careerOpening(city, index, game, 0, mulberry32(hashString(city.id + index))), game, 'game-' + index, venue), accent: venue.colors[0],
          action: locked ? undefined : t(availability === 'Completed' ? 'Replay' : 'Play'),
          play: locked ? undefined : () => start({ kind: 'computer', game, city, stage: index, matchId: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') }),
        });
      }));
      back.focus();
    }

    function showShop(focusIndex = -1, takeFocus = true) {
      view = 'shop';
      leaveCity();
      savePage({ game, view, city: selectedCity?.id });
      picker.dataset.backgroundScreen = 'other';
      shop.hidden = true;
      setBack(selectedCity ? '← Games' : '← Cities');
      // A cue is bought for one game, with the coins of all three. The top bar shows the same sum, also right after a purchase.
      title.textContent = t('Equipment shop') + ' · ' + gameName();
      const progress = careerProgress(game), coins = worldCoins();
      status.textContent = t('{coins} coins', { coins: formatNumber(coins) });
      drawWallet();
      list.dataset.layout = 'cues';
      list.replaceChildren(...careerCues.map((cue, index) => {
        const equipped = progress.equipped === cue.id;
        const owned = progress.owned.includes(cue.id);
        const short = owned ? 0 : cue.price - coins;
        // A cue that cannot be bought yet has no key to press: it says how many coins are missing.
        return selectionCard({
          title: t(cue.id), subtitle: owned ? (equipped ? icon('check') : '') + t(equipped ? 'Equipped' : 'Owned') : art('coin') + t('{coins} coins', { coins: cue.price }),
          detail: t(cue.description) + (short > 0 ? '<br>' + t('{coins} more coins to go. Win matches to earn them.', { coins: short }) : ''), artwork: cueCard(cue),
          action: equipped || short > 0 ? undefined : t(owned ? 'Equip' : 'Buy and equip'),
          play: equipped || short > 0 ? undefined : () => {
            if (equipCareerCue(cue.id, game)) showShop(index);
            else status.textContent = t('Could not save equipment. Try again.');
          },
        });
      }));
      if (!takeFocus) return;
      const focus = list.children[focusIndex] as HTMLElement | undefined;
      if (focus) { focus.tabIndex = 0; focus.focus(); } else back.focus();
    }
    shop.onclick = () => showShop();
    // The figure shop opens over any page of the lobby and is paid from the same coins.
    stopWallet = onWardrobeChange(() => { drawWallet(); if (view === 'shop') showShop(-1, false); });

    function showDifficulty() {
      view = 'difficulty';
      savePage({ game, view });
      picker.dataset.backgroundScreen = 'levels';
      setBack('← Training');
      title.textContent = t('Choose your opponent');
      list.dataset.layout = 'difficulty';
      list.replaceChildren(...difficulties.map((difficulty, index) => selectionCard({
        title: t(difficulty), subtitle: t('Level {level}', { level: index + 1 }), detail: t(trainingNotes[index]),
        artwork: onCard(opponentArt(index, experience, 'opponent-' + index)), action: t('Play'),
        play: () => start({ kind: 'training', game, opponent: 'computer', difficulty }),
      })));
      back.focus();
    }

    // The player stands on the second card: with another face chosen, they are drawn again.
    onAvatarChange(() => {
      const scene = view === 'training' ? list.lastElementChild?.querySelector('.selection-scene') : undefined;
      if (scene) scene.innerHTML = againstComputer();
    });
    function showTraining() {
      view = 'training';
      savePage({ game, view });
      picker.dataset.backgroundScreen = 'other';
      setBack('← Game modes');
      title.textContent = t('Training') + ' · ' + gameName();
      list.dataset.layout = 'training';
      const computer = selectionCard({
        title: t('Against Computer'), subtitle: t('Practice match'), detail: t(game === 'snooker' ? 'Play snooker at any difficulty.' : game === 'nineball' ? 'Play nine-ball at any difficulty.' : 'Play eight-ball at any difficulty.'),
        artwork: againstComputer(), action: t('Choose difficulty'),
        play: showDifficulty,
      });
      list.replaceChildren(selectionCard({
        title: t('Solo Training'), subtitle: t('Open table'), detail: t('Control both sides and practice your shots.'),
        artwork: onCard(modeArt('training', experience, 'solo-training')), action: t('Play'), play: () => start({ ...solo, game }),
      }), computer);
      return computer;
    }

    async function showSetup(mode: Setup) {
      request?.abort();
      view = mode;
      leaveCity();
      savePage({ game, view });
      picker.dataset.backgroundScreen = mode === 'computer' || mode === 'online' ? 'cities' : 'other';
      selectedCity = undefined;
      shop.hidden = mode !== 'computer';
      modes.hidden = true;
      setup.hidden = false;
      list.replaceChildren();
      list.dataset.layout = 'cities';
      setBack('← Game modes');
      title.textContent = t(mode === 'online' ? 'Online city circuit' : mode === 'computer' ? 'Computer Career' : mode === 'challenges' ? 'Challenges' : 'Training');
      title.textContent += ' · ' + gameName();
      status.textContent = '';
      back.focus();
      if (mode === 'training') {
        showTraining();
        return;
      }
      if (mode === 'challenges') {
        const mine = challenges.filter(challenge => challenge.game === game);
        const total = gameStars(game);
        list.dataset.layout = 'challenges';
        status.textContent = t('{stars} of {total} stars · Each new star pays {coins} coins', { stars: total, total: mine.length * maxStars, coins: starReward });
        list.replaceChildren(...challengeTiers.flatMap(tier => {
          const open = tierUnlocked(game, tier);
          const inTier = mine.filter(challenge => challenge.tier === tier);
          const earned = inTier.reduce((sum, challenge) => sum + challengeStars(challenge), 0);
          return [
            sectionHeading(t(tier), open ? t('{stars} of {total} stars', { stars: earned, total: inTier.length * maxStars })
              : t('Earn {count} more stars to unlock', { count: tierStars[tier] - total }), !open),
            ...inTier.map((challenge, index) => {
              const stars = challengeStars(challenge);
              const venue = challengeTable(challenge.tier, Boolean(challenge.timeLimit), game === 'snooker');
              return selectionCard({
                title: t(challenge.title),
                subtitle: challenge.timeLimit ? t('Against the clock · {seconds}s', { seconds: challenge.timeLimit }) : t('Skill shot · {count} attempts', { count: challenge.attempts }),
                detail: t(challenge.objective), artwork: challengeCard(challenge, venue), accent: venue.colors[0], stars,
                status: !open ? 'Locked' : stars === maxStars ? 'Completed' : undefined,
                action: open ? t(stars ? stars === maxStars ? 'Replay' : 'Go for more stars' : 'Play') : undefined,
                play: open ? () => start({ kind: 'challenge', game, challenge: challenge.id }) : undefined,
              });
            }),
          ];
        }));
        return;
      }
      if (mode === 'computer') {
        const progress = careerProgress(game);
        status.textContent = standing();
        for (const city of cities) {
          const availability = careerCityStatus(city, progress, game);
          const prerequisite = cities.find(entry => entry.id === city.requires);
          const locked = availability === 'Locked';
          list.append(selectionCard({
            title: t(city.name), subtitle: t(city.country),
            detail: locked && prerequisite ? t('Clear all games in {city} to unlock', { city: t(prerequisite.name) })
              : t('{cleared}/{total} games cleared', { cleared: careerClears(city, progress), total: careerStages.length })
                + (availability === 'Completed' ? ' · ' + t('Table finish unlocked: {finish}.', { finish: t(cityFinishes[city.id].name) }) : ''),
            status: availability, artwork: cityArt[city.id] ?? emptyTable(careerTable(city.id, 0, false)), accent: cityFinishes[city.id].colors[0],
            ribbon: cityTrophy(city, progress) ? t(cityFinals[city.id].title.replace(' Final', '')) : undefined,
            action: locked ? undefined : t('View games'),
            play: locked ? undefined : () => showStages(city),
          }));
        }
        return;
      }
      let progress: Progress = {};
      if (mode === 'online') {
        const pending = request = new AbortController();
        // The wait stands in the list, not over the page: a sleeping server takes a minute, and Back works meanwhile.
        const wait = document.createElement('div');
        wait.className = 'online-wait';
        wait.setAttribute('role', 'status');
        const mark = document.createElement('span');
        mark.className = 'online-wait__mark';
        mark.setAttribute('aria-hidden', 'true');
        const message = document.createElement('p');
        message.textContent = t('Connecting to online play…');
        wait.append(mark, message);
        list.append(wait);
        try {
          progress = await keepTrying(signal => fetchOnlineProgress(getPlayerSecret(), signal), {
            signal: pending.signal,
            onSlow: () => { message.textContent = t('Waking up the game server. This can take up to a minute.'); },
          });
          if (pending.signal.aborted) return;
        } catch (error) {
          if (pending.signal.aborted) return;
          console.warn('CueMasters could not load online progress.', error);
          wait.dataset.tone = 'error';
          message.textContent = onlineProblem(error);
          const retry = document.createElement('button');
          retry.className = 'ui-button ui-button--primary';
          retry.textContent = t('Try again');
          retry.onclick = () => { void showSetup(mode); };
          wait.append(retry);
          return;
        }
        wait.remove();
      }
      status.textContent = t('{completed} of {total} cities completed. Win a match to complete a city.', {
        completed: cities.filter(city => cityStatus(city, progress) === 'Completed').length, total: cities.length,
      });
      for (const city of cities) {
        const availability = cityStatus(city, progress);
        const prerequisite = cities.find(entry => entry.id === city.requires);
        const stats = progress[city.id];
        const locked = availability === 'Locked';
        list.append(selectionCard({
          title: t(city.name),
          subtitle: [t(city.country), t('Level {level}', { level: city.level }), t(cityDifficulty(city))].join(' · '),
          detail: locked && prerequisite ? t('Win in {city} to unlock', { city: t(prerequisite.name) })
            : t('{wins} wins · {losses} losses', { wins: stats?.wins ?? 0, losses: stats?.losses ?? 0 }) + ' · '
              + (availability === 'Completed' ? onlineMedalName(city) : t('First win earns a city medal')),
          artwork: cityArt[city.id] ?? emptyTable(careerTable(city.id, 0, false)), accent: cityFinishes[city.id].colors[0],
          status: availability,
          action: locked ? undefined : t(availability === 'Completed' ? 'Replay' : 'Join tournament'),
          play: locked ? undefined : () => start({ kind: mode, city, game }),
        }));
      }
    }

    const buttons = [...modes.querySelectorAll<HTMLButtonElement>('button[data-mode]')];
    for (const button of buttons) button.onclick = () => {
      previousButton = button;
      void showSetup(button.dataset.mode as Setup);
    };
    // Signing in to Play Games leads here (cloud-save.ts), whichever page the lobby was on.
    onOpenOnline(() => {
      previousButton = buttons.find(button => button.dataset.mode === 'online');
      void showSetup('online');
    });
    const setupView = page.view === 'stages' || page.view === 'shop' ? 'computer'
      : page.view === 'difficulty' ? 'training' : page.view;
    if (setupView === 'profile') {
      previousButton = levelChip;
      showProfile();
    } else if (setupView === 'showdown') {
      previousButton = showdownCard;
      showLadder();
    } else if (setupView !== 'home' && setupView !== 'match') {
      previousButton = buttons.find(button => button.dataset.mode === setupView);
      void showSetup(setupView);
      const city = cities.find(entry => entry.id === page.city);
      if (setupView === 'computer' && city && careerCityStatus(city, careerProgress(game), game) !== 'Locked') showStages(city);
      if (page.view === 'shop') showShop();
      if (page.view === 'difficulty') showDifficulty();
    } else showdownCard.focus({ preventScroll: true });
    drawn();

    if (page.panel === 'app-settings' || page.panel === 'background-settings') {
      settingsAvatar.click();
      if (page.panel === 'background-settings') document.getElementById('openHomeBackground')?.click();
    }

    picker.onkeydown = event => {
      const key = remoteKey(event.key, event.keyCode);
      const active = document.activeElement;
      if (!key) return;
      if (key === 'back') {
        if (view) { event.preventDefault(); back.click(); }
        return;
      }
      const controls = [homeLogo, worldChip, levelChip, shopKey, settingsAvatar, ...(view ? setup : modes).querySelectorAll('button')]
        .filter(control => control.getClientRects().length);
      event.preventDefault();
      // The Trophy Room and the boss ladder are pages to read: up and down scroll it until it ends, then move between keys.
      if ((view === 'profile' || view === 'showdown') && (key === 'up' || key === 'down')) {
        const before = picker.scrollTop;
        picker.scrollTop += (key === 'up' ? -.6 : .6) * picker.clientHeight;
        if (picker.scrollTop !== before) return;
      }
      if (key === 'ok') {
        if (!event.repeat && active instanceof HTMLButtonElement) active.click();
      } else {
        const step = key === 'left' || key === 'up' ? -1 : 1;
        const index = active instanceof HTMLButtonElement ? controls.indexOf(active) : -1;
        controls[(index + step + controls.length) % controls.length]?.focus();
      }
    };
  });
  picker.onkeydown = null;
  onOpenOnline(undefined);
  onOpenTrophies(undefined);
  relabel.disconnect();
  stopWallet?.();
  picker.removeEventListener('scroll', dimCity);
  quality.removeEventListener('change', followQuality);
  document.querySelector('#appSettingsReset')!.removeEventListener('click', followQuality);
  cityScene.dispose();
  document.removeEventListener('visibilitychange', refreshToday);
  if (match?.state) {
    savePage({ game, view: 'match', panel: page.panel === 'game-settings' ? page.panel : undefined }, url);
  }
  labelGame(launch.mode);
  picker.hidden = true;
}
