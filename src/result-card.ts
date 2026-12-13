// The result card's progression section (brief 3.6): the match's XP lines rolling up into the Cue
// Level bar, a flourish for each level-up, then new bests, accolade tiers, weekly goals and the
// streak. It plays once per match, after the balls have stopped; drawing the same match again (a
// language change re-keys the card) shows the final values without replaying it.
import { t } from './i18n';
import { gameAudio } from './audio';
import { levelTitle, type recordMatch } from './progression';
import { levelFillAt, levelSegments, visibleBadges } from './result-progress';

export type MatchRecord = ReturnType<typeof recordMatch>;
/** A recorded match as the card shows it; `xpAfter` is the lifetime XP with this match added. */
export type Progression = { matchId: string; record: MatchRecord; xpAfter: number };

const section = document.querySelector<HTMLElement>('#noticeProgress')!;
// The card waits for its own entrance before the numbers start to move.
const settle = 380, lineTime = 520, stagger = 110;
let played: string | undefined;
let frame = 0;
let timers: number[] = [];

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const number = (value: number) => Math.round(value).toLocaleString(document.documentElement.lang || 'en');
const xpText = (amount: number) => t('+{xp} XP', { xp: number(amount) });
// Each line is a bare amount: the total beside the level bar says what the unit is.
const lineText = (amount: number) => '+' + number(amount);
const ease = (value: number) => 1 - (1 - Math.max(0, Math.min(1, value))) ** 3;
const tierName = (tier: string) => t(tier === 'gold' ? 'Gold' : tier === 'silver' ? 'Silver' : 'Bronze');

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function stop() {
  cancelAnimationFrame(frame);
  timers.forEach(timer => window.clearTimeout(timer));
  timers = [];
}

/** What the match earned beyond XP, newest kind first: bests, accolade tiers, weekly goals. */
function badgeList(record: MatchRecord) {
  return [
    ...record.newBests.map(best => ({ kind: 'best', text: t('New best: {label} {value}', { label: t(best.label), value: number(best.value) }) })),
    ...record.unlocked.map(entry => ({ kind: entry.tier, text: t('{tier} · {title}', { tier: tierName(entry.tier), title: t(entry.title) }) })),
    ...record.weekly.filter(goal => goal.justCompleted)
      .map(goal => ({ kind: 'weekly', text: t('Weekly goal: {goal}', { goal: t(goal.label, { target: goal.target }) }) })),
  ];
}

function streakLine(record: MatchRecord) {
  const { streak } = record;
  const line = streak.chalkUsed ? t('Chalk saved your streak')
    : streak.extended && streak.current > 1 ? t('{count}-day streak', { count: streak.current }) : '';
  const chalk = streak.chalkEarned ? t(streak.chalkEarned === 1 ? '+1 chalk' : '+{count} chalk', { count: streak.chalkEarned }) : '';
  return [line, chalk].filter(Boolean).join(' · ');
}

/**
 * Shows a recorded match on the result card, or hides the section (nothing recorded, or a restored
 * match that was already counted). Safe to call on every redraw of the card.
 */
export function showProgression(progression: Progression | undefined) {
  stop();
  section.hidden = !progression;
  section.parentElement?.classList.toggle('has-progress', Boolean(progression));
  if (!progression) return;
  const fresh = played !== progression.matchId;
  played = progression.matchId;
  const animate = fresh && !still();
  const { record, xpAfter } = progression;
  const segments = levelSegments(xpAfter - record.xp.total, xpAfter);

  const head = element('div', 'result-level');
  const level = element('span', 'result-level-name');
  const bar = element('span', 'result-level-bar');
  const fill = element('span', 'result-level-fill');
  bar.setAttribute('aria-hidden', 'true');
  bar.append(fill);
  // Plain spans, not <output>: an output is a live region, and the count-up would chatter every frame.
  const total = element('span', 'result-xp-total');
  head.append(level, total, bar);

  const lines = element('ul', 'result-xp-lines');
  const amounts = record.xp.lines.map((line, index) => {
    const item = element('li', '');
    item.style.setProperty('--i', String(index));
    const amount = element('span', 'result-xp-amount');
    item.append(element('span', '', t(line.label)), amount);
    lines.append(item);
    return { amount, value: line.amount };
  });

  const gained = record.level.after - record.level.before;
  const flourish = element('p', 'result-level-up');
  flourish.hidden = true;
  if (gained > 0) {
    flourish.append(element('strong', '', t('Level up! Level {level} · {title}', { level: record.level.after, title: t(record.level.title) })));
    if (record.coins > 0) flourish.append(element('span', 'result-level-coins', t('+{coins} coins', { coins: number(record.coins) })));
  }

  const { shown, more } = visibleBadges(badgeList(record));
  const badges = element('ul', 'result-badges');
  badges.hidden = true;
  badges.append(...shown.map(badge => {
    const item = element('li', 'result-badge', badge.text);
    item.dataset.kind = badge.kind;
    return item;
  }));
  if (more) badges.append(element('li', 'result-badge result-badge-more', t('+{count} more', { count: more })));

  const streakText = streakLine(record);
  const streak = element('p', 'result-streak', streakText);
  streak.hidden = true;

  section.replaceChildren(head, lines, flourish, badges, streak);
  section.classList.toggle('is-playing', animate);
  // Pops belong to the first showing; a redraw (language change) rebuilds the nodes and must not pop again.
  section.classList.toggle('is-fresh', animate);

  let shownLevel = 0;
  const paintLevel = ({ level: at, fraction }: { level: number; fraction: number }) => {
    if (at !== shownLevel) {
      shownLevel = at;
      level.textContent = t('Level {level}', { level: at }) + ' · ' + t(levelTitle(at));
    }
    fill.style.transform = 'scaleX(' + fraction.toFixed(4) + ')';
  };
  const levelUp = (withSound: boolean) => {
    if (!gained || !flourish.hidden) return;
    flourish.hidden = false;
    if (!withSound) return;
    gameAudio.ui('confirm');
    if (record.coins > 0) timers.push(window.setTimeout(() => gameAudio.ui('coin'), 220));
  };
  const finish = (withSound: boolean) => {
    amounts.forEach(({ amount, value }) => { amount.textContent = lineText(value); });
    total.textContent = xpText(record.xp.total);
    paintLevel(levelFillAt(segments, 1));
    levelUp(withSound);
    badges.hidden = !shown.length;
    streak.hidden = !streakText;
    section.classList.remove('is-playing');
  };
  if (!animate) {
    // Reduced motion and redraws land on the final values; a first showing still sounds the level-up.
    finish(fresh);
    return;
  }

  const barTime = Math.min(2600, 760 + 480 * (segments.length - 1));
  const linesTime = lineTime + stagger * Math.max(0, amounts.length - 1);
  const started = performance.now() + settle;
  const step = (now: number) => {
    const elapsed = now - started;
    amounts.forEach(({ amount, value }, index) => { amount.textContent = lineText(value * ease((elapsed - index * stagger) / lineTime)); });
    const progress = ease(elapsed / barTime);
    total.textContent = xpText(record.xp.total * progress);
    const at = levelFillAt(segments, progress);
    paintLevel(at);
    if (at.level > record.level.before) levelUp(true);
    if (elapsed < Math.max(barTime, linesTime) && section.isConnected && !section.hidden) frame = requestAnimationFrame(step);
    else finish(true);
  };
  paintLevel(levelFillAt(segments, 0));
  amounts.forEach(({ amount }) => { amount.textContent = lineText(0); });
  total.textContent = xpText(0);
  frame = requestAnimationFrame(step);
}
