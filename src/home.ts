import { showCueLoader, hideCueLoader } from './bootstrap';
import { experience, worldKey, type Experience } from './experience';
import { openWorldGate } from './world-gate';
import { cities, cityDifficulty, cityStatus, fetchOnlineProgress, getPlayerSecret, isGame, onlineMedalName, type Circuit, type Game, type Mode, type Progress } from './circuit';
import { difficulties } from './difficulty';
import { validGame, type SavedGame } from './saved-game';
import { remoteKey } from './tv-controls';
import { t } from './i18n';
import { cityFinals, cityTrophy, careerBonus, careerCityStatus, careerClears, careerCues, careerDifficulty, careerGoal, careerProgress, careerRank, careerReward, careerStage, careerStages, careerStageStatus, equipCareerCue } from './career';
import { challengeStars, challengeTiers, challenges, gameStars, getChallenge, maxStars, starReward, tierStars, tierUnlocked } from './challenges';
import { careerTable, challengeTable, cityFinishes, type CareerTable } from './table-finishes';
import { linkedPage, pageInHistory, savedPage, savePage } from './page-state';
import { art, icon, star } from './icons';
import { ballArtwork } from './svg-ball';
import { world } from './worlds';

// Each world's illustrations are their own download: a postcard per town, and any emblems that
// replace the ones in the page's sprite.
const worldArt: Record<Experience, () => Promise<{ cityArt: Record<string, string>; sprite: string }>> = {
  premium: () => import('./art-premium'),
  cartoon: () => import('./art-cartoon'),
  neon: () => import('./art-neon'),
  arena: () => import('./art-arena'),
};
let cityArt: Record<string, string> = {};
// A flat world draws the little card table in flat paint inside its own outline.
const flat = world.paint.style === 'flat' ? world.paint : undefined;
const toon = Boolean(flat);
const card = world.paint.card;
const cardLine = flat?.line ?? '#000';
const cardStroke = (width: number) => +(width * (flat?.weight ?? 1)).toFixed(2);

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

function tableArt(level: number, venue?: CareerTable) {
  const colors = flat?.card.balls ?? ['#d7ac58', '#57a9d2', '#cc6e67', '#9f83ce', '#f1b368'];
  const positions = [[178, 69], [204, 54], [204, 84], [230, 40], [230, 98]];
  const balls = positions.slice(0, level).map(([x, y], index) =>
    `<circle cx="${x}" cy="${y + 2}" r="8" fill="#082022" opacity="${toon ? .25 : .55}"/><circle cx="${x}" cy="${y}" r="7" fill="${colors[index]}"${toon ? ` stroke="${cardLine}" stroke-width="${cardStroke(2.5)}"` : ''}/><circle cx="${x - 2}" cy="${y - 2}" r="2" fill="#fff" opacity="${toon ? .9 : .48}"/>`).join('');
  const cabinet = venue?.colors[2] ?? card?.cabinet ?? '#805643';
  const felt = venue?.colors[0] ?? card?.felt ?? '#265e58';
  const accent = venue?.accent ?? card?.accent ?? '#b38662';
  const outline = toon ? ` stroke="${cardLine}" stroke-width="${cardStroke(4)}"` : '';
  // The card's rail carries the venue's motif in miniature.
  const mark = (x: number, y: number) => {
    const at = `transform="translate(${x} ${y})" fill="${accent}"`;
    switch (venue?.motif) {
      case 'portholes': return `<circle r="2" ${at}/>`;
      case 'bars': return `<rect x="-.8" y="-3" width="1.6" height="6" ${at}/>`;
      case 'bricks': return `<rect x="-3" y="-1.6" width="6" height="3.2" ${at}/>`;
      case 'dashes': return `<path d="M-5-1.6h10v1.1h-10zM-5 .5h10v1.1h-10z" ${at}/>`;
      case 'crown': return `<path d="M0-2.6l2.6 2.6-2.6 2.6-2.6-2.6zM-6-1.4l1.4 1.4-1.4 1.4-1.4-1.4zM6-1.4l1.4 1.4-1.4 1.4-1.4-1.4z" ${at}/>`;
      default: return `<path d="M0-2.4l2.4 2.4-2.4 2.4-2.4-2.4z" ${at}/>`;
    }
  };
  const sights = venue ? [80, 120, 200, 240].map(x => mark(x, 17.5) + mark(x, 122.5)).join('') : '';
  return `<svg class="selection-art" viewBox="0 0 320 140" aria-hidden="true" focusable="false">
    <path fill="${card?.sky ?? '#142b32'}" d="M0 0h320v140H0z"/>
    ${toon ? '<rect x="27" y="19" width="266" height="114" rx="24" fill="#000" opacity=".25"/>' : ''}
    <rect x="27" y="13" width="266" height="114" rx="${toon ? 24 : 19}" fill="${cabinet}" ${toon ? outline.trim() : `stroke="${accent}" stroke-width="${venue?.championship ? 3 : 2}"`}/>
    ${venue?.championship ? '<rect x="31" y="17" width="258" height="106" rx="16" fill="none" stroke="#f3ca75" stroke-width="1"/><path d="M11 70l7-7 7 7-7 7z M295 70l7-7 7 7-7 7z" fill="#f3ca75"/>' : ''}
    ${sights}
    <rect x="36" y="22" width="248" height="96" rx="11" fill="${felt}" stroke="${toon ? cardLine : venue?.colors[1] ?? '#102e30'}" stroke-width="${toon ? cardStroke(4) : 4}"/>
    <path d="M80 25v90m80-90v90" stroke="#99cbad" stroke-width="1" opacity=".16"/>
    <path d="M43 28h234m-234 84h234" stroke="#9ddab4" stroke-width="2" opacity=".22"/>
    <g fill="${flat?.pocket ?? '#0b2026'}"${venue ? ` stroke="${venue.trim}" stroke-width="${toon ? 2 : 1}"` : ''}><circle cx="43" cy="29" r="7"/><circle cx="160" cy="25" r="7"/><circle cx="277" cy="29" r="7"/><circle cx="43" cy="111" r="7"/><circle cx="160" cy="115" r="7"/><circle cx="277" cy="111" r="7"/></g>
    <path d="M35 107l61-28" stroke="#d9aa76" stroke-width="4" stroke-linecap="round"/>
    <path d="M112 72l55-23" stroke="#dbf1d2" stroke-dasharray="3 5" opacity=".7"/>
    <circle cx="107" cy="75" r="7" fill="#f5edda"${toon ? ` stroke="${cardLine}" stroke-width="${cardStroke(2.5)}"` : ''}/>
    ${balls}
  </svg>`;
}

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

function selectionCard(options: { title: string; subtitle: string; detail: string; artwork: string; status?: string; action?: string; play?: () => void; stars?: number; final?: boolean; ribbon?: string; number?: number; accent?: string }) {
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
    ${options.status ? `<span class="city-status">${statusIcon}${t(options.status)}</span>` : ''}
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

export function saveSession(mode: Mode, state: SavedGame, awaitingOnline = false) {
  try {
    localStorage.setItem(sessionKey(stateGame(state)), JSON.stringify({ mode, state, awaitingOnline }));
  } catch {}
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
    if (game === 'pool' && mode?.kind === 'casual') return { mode, state: saved.state };
    if (mode?.kind === 'training' && ['solo', 'computer'].includes(mode.opponent) && difficulties.includes(mode.difficulty)) {
      return { mode: { ...mode, game }, state: saved.state };
    }
    if (mode?.kind === 'challenge' && getChallenge(game, mode.challenge)) {
      return { mode: { kind: 'challenge', game, challenge: mode.challenge }, state: saved.state };
    }
    const city = cities.find(entry => entry.id === mode?.city?.id);
    if (game === 'pool' && mode?.kind === 'online' && city) return { mode: { kind: 'online', city }, state: saved.state, awaitingOnline: saved.awaitingOnline === true };
    if (mode?.kind === 'computer' && city && typeof mode.matchId === 'string') {
      const stage = mode.stage ?? 0;
      const fullMatch = mode.game === game || (game === 'pool' && mode.game === undefined && (stage === 0 || stage === 7));
      if (fullMatch && Number.isInteger(stage) && careerStageStatus(city, stage, careerProgress(game), game) !== 'Locked' && (mode.stage !== undefined || !saved.state.finished)) {
        return { mode: { kind: 'computer', game, city, stage, matchId: mode.matchId }, state: saved.state };
      }
    }
  } catch {}
}

export function labelGame(mode: Mode) {
  const city = t('city' in mode ? mode.city.name : mode.kind === 'training' ? 'Training' : 'Invite play')
    + (mode.kind === 'training' && mode.game === 'nineball' ? ' · ' + t('9-Ball') : '');
  const name = mode.kind === 'computer' ? city + ' · ' + t(careerStage(mode.city, mode.stage, mode.game).title)
    : mode.kind === 'challenge' ? t(getChallenge(mode.game, mode.challenge)!.title) : city;
  document.querySelector<HTMLElement>('#gameCity')!.textContent = name;
  document.querySelector<HTMLElement>('#gameMenuContext')!.textContent = name;
  document.querySelector<HTMLElement>('#gameMenuTitle')!.textContent = t('Game menu');
  document.title = name + ' · Cue Master';
}

export async function chooseGame() {
  const picker = document.querySelector<HTMLElement>('#cityPicker')!;
  const modes = document.querySelector<HTMLElement>('#homeModes')!;
  const settingsAvatar = document.querySelector<HTMLButtonElement>('#openAppSettings')!;
  const homeLogo = document.querySelector<HTMLButtonElement>('#mainScreenLogo')!;
  const setup = document.querySelector<HTMLElement>('#modeSetup')!;
  const title = document.querySelector<HTMLElement>('#setupTitle')!;
  const status = document.querySelector<HTMLElement>('#setupStatus')!;
  const list = document.querySelector<HTMLElement>('#cityList')!;
  const back = document.querySelector<HTMLButtonElement>('#modeBack')!;
  const shop = document.querySelector<HTMLButtonElement>('#careerShop')!;
  const resume = document.querySelector<HTMLButtonElement>('#resumeMatch')!;
  const url = new URL(location.href);
  try {
    const art = await worldArt[experience]();
    cityArt = art.cityArt;
    wearEmblems(art.sprite);
  } catch (error) { console.warn('CueMasters could not load the artwork of this world.', error); }
  const invite = /^[a-f0-9]{12}$/i.test(url.searchParams.get('join') ?? '');
  const page = linkedPage(url, preferredGame()) ?? savedPage() ?? { game: preferredGame(), view: 'home' };
  let game = invite ? 'pool' : page.game;
  const saved = savedSession(game);
  const match: typeof launch | undefined = invite
    ? (pageInHistory()?.view === 'match' && saved?.mode.kind === 'casual' ? saved : { mode: { kind: 'casual' } })
    : page.view === 'match' ? saved : undefined;
  for (const param of ['circuit', 'game', 'careerCity', 'careerShop']) url.searchParams.delete(param);
  if (match) launch = match;
  else launch = await new Promise<typeof launch>(resolve => {
    url.searchParams.delete('table');
    savePage({ game, view: 'home' }, url);
    let request: AbortController | undefined;
    let previousButton: HTMLButtonElement | undefined;
    type Setup = Circuit | 'training' | 'challenges';
    let view: Setup | 'difficulty' | 'stages' | 'shop' | undefined;
    let selectedCity: typeof cities[number] | undefined;
    const start = (mode: Mode) => resolve({ mode });
    const gameName = () => t(gameLabel(game));

    const gameButtons = [...modes.querySelectorAll<HTMLButtonElement>('button[data-game]')];
    // Each game is picked by its own ball: the eight, the nine and a snooker red.
    for (const button of gameButtons) {
      const ball = button.dataset.game === 'snooker' ? ballArtwork(1, true) : ballArtwork(button.dataset.game === 'nineball' ? 9 : 8);
      button.querySelector<HTMLElement>('.game-ball')!.innerHTML = '<svg viewBox="-38 -38 76 82" aria-hidden="true" focusable="false">' + ball + '</svg>';
    }
    // The back key keeps its translated destination; the arrow is drawn, not typed.
    const setBack = (label: string) => { back.querySelector<HTMLElement>('.nav-label')!.textContent = t(label).replace(/^←\s*/, ''); };
    const updateGame = () => {
      for (const button of gameButtons) button.setAttribute('aria-pressed', String(button.dataset.game === game));
      // Online play is eight-ball only, and nine-ball has no challenge ladder yet.
      document.querySelector<HTMLElement>('#onlineModeCard')!.hidden = game !== 'pool';
      document.querySelector<HTMLElement>('#casualOnline')!.hidden = game !== 'pool';
      document.querySelector<HTMLElement>('#challengesModeCard')!.hidden = game === 'nineball';
      picker.dataset.game = game;
      const progress = careerProgress(game);
      const { coins, points } = progress;
      const starTotal = challenges.filter(challenge => challenge.game === game).length * maxStars;
      const chip = (name: string, emblem: string, value: string, label: string) =>
        `<span class="wallet-chip wallet-${name}">${emblem}<span class="wallet-copy"><strong>${value}</strong><small>${label}</small></span></span>`;
      document.querySelector<HTMLElement>('#homeWallet')!.innerHTML = chip('rank', art('medal', '0 0 48 64'), t(careerRank(points)), t('Rank'))
        + chip('coins', art('coin'), coins.toLocaleString(document.documentElement.lang || 'en'), t('Coins'))
        + (game === 'nineball' ? '' : chip('stars', art('star'), gameStars(game) + '/' + starTotal, t('Stars')));
      // The plaques show how far along each ladder the player is.
      document.querySelector<HTMLElement>('#careerModeProgress')!.textContent = t('{cleared}/{total} games cleared', {
        cleared: cities.reduce((sum, city) => sum + careerClears(city, progress), 0), total: cities.length * careerStages.length,
      });
      document.querySelector<HTMLElement>('#challengesModeProgress')!.textContent = game === 'nineball' ? ''
        : t('{stars} of {total} stars', { stars: gameStars(game), total: starTotal });
      const session = savedSession(game);
      resume.hidden = !session;
      resume.onclick = session ? () => resolve(session) : null;
    };
    for (const button of gameButtons) button.onclick = () => {
      game = isGame(button.dataset.game) ? button.dataset.game : 'pool';
      try { localStorage.setItem(preferenceKey, game); } catch {}
      savePage({ game, view: 'home' });
      updateGame();
    };
    updateGame();
    document.querySelector<HTMLButtonElement>('#casualOnline')!.onclick = () => start({ kind: 'casual' });
    // Both doorways lead back to the world gate; staying simply returns to this lobby.
    document.querySelector<HTMLButtonElement>('#switchWorld')!.onclick = () => { void openWorldGate(); };
    document.querySelector<HTMLButtonElement>('#settingsSwitchWorld')!.onclick = () => {
      document.querySelector<HTMLDialogElement>('#appSettings')!.close();
      void openWorldGate();
    };

    function showMainScreen() {
      request?.abort();
      view = undefined;
      delete picker.dataset.backgroundScreen;
      modes.hidden = false;
      setup.hidden = true;
      savePage({ game, view: 'home' });
    }
    homeLogo.onclick = () => {
      if (!view) return;
      showMainScreen();
      gameButtons.find(button => button.dataset.game === game)?.focus();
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

    function wallet() {
      const { coins, points } = careerProgress(game);
      return t(careerRank(points)) + ' · ' + t('{coins} coins · {points} career points', { coins, points });
    }

    function showStages(city: typeof cities[number]) {
      selectedCity = city;
      view = 'stages';
      savePage({ game, view, city: city.id });
      picker.dataset.backgroundScreen = 'levels';
      shop.hidden = false;
      setBack('← Cities');
      title.textContent = t(city.name) + ' · ' + gameName();
      status.textContent = t('{cleared}/{total} games cleared', { cleared: careerClears(city, careerProgress(game)), total: careerStages.length }) + ' · ' + wallet();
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
          status: availability, artwork: tableArt(index % 5 + 1, venue), accent: venue.colors[0],
          action: locked ? undefined : t(availability === 'Completed' ? 'Replay' : 'Play'),
          play: locked ? undefined : () => start({ kind: 'computer', game, city, stage: index, matchId: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') }),
        });
      }));
      back.focus();
    }

    function showShop(focusIndex = -1) {
      view = 'shop';
      savePage({ game, view, city: selectedCity?.id });
      picker.dataset.backgroundScreen = 'other';
      shop.hidden = true;
      setBack(selectedCity ? '← Games' : '← Cities');
      title.textContent = t('Equipment shop');
      status.textContent = wallet();
      list.dataset.layout = 'training';
      const progress = careerProgress(game);
      list.replaceChildren(...careerCues.map((cue, index) => {
        const equipped = progress.equipped === cue.id;
        const owned = progress.owned.includes(cue.id);
        const affordable = progress.coins >= cue.price;
        return selectionCard({
          title: t(cue.id), subtitle: owned ? t(equipped ? 'Equipped' : 'Owned') : t('{coins} coins', { coins: cue.price }),
          detail: t(cue.description), artwork: tableArt(index + 1),
          action: equipped ? undefined : t(owned ? 'Equip' : affordable ? 'Buy and equip' : 'More coins needed'),
          play: equipped || !affordable && !owned ? undefined : () => {
            if (equipCareerCue(cue.id, game)) showShop(index);
            else status.textContent = t('Could not save equipment. Try again.');
          },
        });
      }));
      const focus = list.children[focusIndex] as HTMLElement | undefined;
      if (focus) { focus.tabIndex = 0; focus.focus(); } else back.focus();
    }
    shop.onclick = () => showShop();

    function showDifficulty() {
      view = 'difficulty';
      savePage({ game, view });
      picker.dataset.backgroundScreen = 'levels';
      setBack('← Training');
      title.textContent = t('Choose your opponent');
      list.dataset.layout = 'difficulty';
      list.replaceChildren(...difficulties.map((difficulty, index) => selectionCard({
        title: t(difficulty), subtitle: t('Level {level}', { level: index + 1 }), detail: t(trainingNotes[index]),
        artwork: tableArt(index + 1), action: t('Play'),
        play: () => start({ kind: 'training', game, opponent: 'computer', difficulty }),
      })));
      back.focus();
    }

    function showTraining() {
      view = 'training';
      savePage({ game, view });
      picker.dataset.backgroundScreen = 'other';
      setBack('← Game modes');
      title.textContent = t('Training') + ' · ' + gameName();
      list.dataset.layout = 'training';
      const computer = selectionCard({
        title: t('Against Computer'), subtitle: t('Practice match'), detail: t(game === 'snooker' ? 'Play snooker at any difficulty.' : game === 'nineball' ? 'Play nine-ball at any difficulty.' : 'Play eight-ball at any difficulty.'),
        artwork: tableArt(5), action: t('Choose difficulty'),
        play: showDifficulty,
      });
      list.replaceChildren(selectionCard({
        title: t('Solo Training'), subtitle: t('Open table'), detail: t('Control both sides and practice your shots.'),
        artwork: tableArt(1), action: t('Play'), play: () => start({ ...solo, game }),
      }), computer);
      return computer;
    }

    async function showSetup(mode: Setup) {
      request?.abort();
      view = mode;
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
      if (mode !== 'online') title.textContent += ' · ' + gameName();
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
                detail: t(challenge.objective), artwork: tableArt(index % 5 + 1, venue), accent: venue.colors[0], stars,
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
        status.textContent = wallet();
        for (const city of cities) {
          const availability = careerCityStatus(city, progress, game);
          const prerequisite = cities.find(entry => entry.id === city.requires);
          const locked = availability === 'Locked';
          list.append(selectionCard({
            title: t(city.name), subtitle: t(city.country),
            detail: locked && prerequisite ? t('Clear all games in {city} to unlock', { city: t(prerequisite.name) })
              : t('{cleared}/{total} games cleared', { cleared: careerClears(city, progress), total: careerStages.length })
                + (availability === 'Completed' ? ' · ' + t('Table finish unlocked: {finish}.', { finish: t(cityFinishes[city.id].name) }) : ''),
            status: availability, artwork: cityArt[city.id] ?? tableArt(city.level), accent: cityFinishes[city.id].colors[0],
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
        status.textContent = t('Loading online progress…');
        try {
          showCueLoader('Loading online progress…');
          try {
            progress = await fetchOnlineProgress(getPlayerSecret(), pending.signal);
          } finally {
            hideCueLoader();
          }
          if (pending.signal.aborted) return;
        } catch {
          if (pending.signal.aborted) return;
          status.textContent = t('Could not load online progress.');
          const retry = document.createElement('button');
          retry.className = 'home-action';
          retry.textContent = t('Try again');
          retry.onclick = () => { void showSetup(mode); };
          list.append(retry);
          return;
        }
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
          artwork: cityArt[city.id] ?? tableArt(city.level), accent: cityFinishes[city.id].colors[0],
          status: availability,
          action: locked ? undefined : t(availability === 'Completed' ? 'Replay' : 'Join tournament'),
          play: locked ? undefined : () => start({ kind: mode, city }),
        }));
      }
    }

    const buttons = [...modes.querySelectorAll<HTMLButtonElement>('button[data-mode]')];
    for (const button of buttons) button.onclick = () => {
      previousButton = button;
      void showSetup(button.dataset.mode as Setup);
    };
    const setupView = page.view === 'stages' || page.view === 'shop' ? 'computer'
      : page.view === 'difficulty' ? 'training' : page.view;
    if (setupView !== 'home' && setupView !== 'match') {
      previousButton = buttons.find(button => button.dataset.mode === setupView);
      void showSetup(setupView);
      const city = cities.find(entry => entry.id === page.city);
      if (setupView === 'computer' && city && careerCityStatus(city, careerProgress(game), game) !== 'Locked') showStages(city);
      if (page.view === 'shop') showShop();
      if (page.view === 'difficulty') showDifficulty();
    } else gameButtons.find(button => button.dataset.game === game)?.focus();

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
      const controls = [homeLogo, settingsAvatar, ...(view ? setup : modes).querySelectorAll('button')]
        .filter(control => control.getClientRects().length);
      event.preventDefault();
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
  if (match?.state) {
    savePage({ game, view: 'match', panel: page.panel === 'game-settings' ? page.panel : undefined }, url);
  }
  labelGame(launch.mode);
  picker.hidden = true;
}
