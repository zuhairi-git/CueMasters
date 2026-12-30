// The player's card: a world's own artwork, the player's picture inside a ring that fills towards the next
// level, and what they have won there. The Trophy Room opens with it, and the profile shows one for every world.
import { cityTitles, cityTitleTotal } from './career';
import { experience, type Experience } from './experience';
import { t, translate } from './i18n';
import { art, icon } from './icons';
import { maxChalk, profileSnapshot } from './progression';
import { worlds } from './worlds';

/** A string as another world words it, in the player's language. */
export const said = (world: Experience, text: string, values?: Record<string, string | number>) =>
  translate(worlds[world].wording[text] ?? text, values);

export const formatNumber = (value: number) => value.toLocaleString(document.documentElement.lang || 'en');
export const days = (count: number) => count === 1 ? t('1 day') : t('{count} days', { count: formatNumber(count) });

/** A ring that fills clockwise from the top; the words beside it carry the meaning. */
export const progressRing = (fraction: number) =>
  `<svg class="progress-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle class="progress-ring__track" cx="50" cy="50" r="46"/>
    <circle class="progress-ring__fill" cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="${Math.round(Math.max(0, Math.min(1, fraction || 0)) * 100)} 100"/></svg>`;

/** The same ring for a goal: a few things to do are as many parts to count, and more of them fill it smoothly. */
export function goalRing(progress: number, target: number) {
  if (target < 2 || target > 8) return progressRing(progress / target);
  const part = '.84 .16', done = Math.max(0, Math.min(target, Math.floor(progress)));
  const ring = (name: string, dashes: string) => `<circle class="progress-ring__${name}" cx="50" cy="50" r="46" pathLength="${target}" stroke-dashoffset="-.08" stroke-dasharray="${dashes}"/>`;
  return `<svg class="progress-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${ring('track', part)}${done ? ring('fill', (part + ' ').repeat(done) + '0 ' + target) : ''}</svg>`;
}

let scenes = 0;
/** The picture on a world's door, drawn again: its gradients get ids of their own, as the gate's are out of reach while it is closed. */
function worldScene(world: Experience) {
  const drawing = document.querySelector<SVGSVGElement>(`.world-door[data-world="${world}"] .world-door__scene svg`);
  const own = `card${scenes++}-`;
  return drawing?.outerHTML.replace(/\bwg-/g, own) ?? '';
}

/**
 * The card for one world. Its name and picture are slots, [data-player-name] and [data-player-portrait]:
 * showPlayer() in player-profile.ts fills them, now and whenever either changes.
 */
export function playerCard(world: Experience = experience) {
  const snapshot = profileSnapshot(new Date(), world);
  const { level, into, needed, title } = snapshot.level;
  const { current, chalk } = snapshot.streak;
  const card = document.createElement('section');
  card.className = 'lobby-panel player-card';
  card.innerHTML = `<div class="player-card__scene" aria-hidden="true">${worldScene(world)}</div>
    <div class="player-card__who">
      <span class="player-card__portrait" aria-hidden="true">${progressRing(into / needed)}<span class="player-card__face" data-player-portrait></span><span class="level-number">${level}</span></span>
      <div class="player-card__copy">
        <span class="player-card__world">${translate(worlds[world].name)}</span>
        <h3 class="player-card__name" data-player-name></h3>
        <span class="player-card__title">${t('Level {level}', { level })} · ${said(world, title)}</span>
        <span class="player-card__xp">${t('{xp} XP to level {level}', { xp: formatNumber(needed - into), level: level + 1 })}</span>
        <button class="ui-button player-card__edit" type="button" data-edit-profile aria-haspopup="dialog" aria-controls="playerProfile">${icon('player')}<span>${t('Edit profile')}</span></button>
      </div>
    </div>
    <dl class="trophy-facts">
      <div><dt>${t('Wins')}</dt><dd>${art('medal', '0 0 48 64')}${formatNumber(snapshot.totals.wins)}</dd></div>
      <div><dt>${t('City titles')}</dt><dd>${art('trophy', '0 0 96 96')}${cityTitles(world)}/${cityTitleTotal}</dd></div>
      <div><dt>${t('Streak')}</dt><dd>${days(current)}<span class="chalk-marks" aria-hidden="true">${
        Array.from({ length: maxChalk }, (_, place) => `<i class="chalk"${place < chalk ? ' data-held' : ''}></i>`).join('')}</span><span class="lobby-sr">${
        chalk === 1 ? t('1 chalk saved') : t('{count} chalk saved', { count: chalk })}</span></dd></div>
    </dl>`;
  return card;
}
