// The loading screen (#cueLoader): up when the page arrives, over anything that has to wait, and between the
// lobby and a match, where it names the match and racks its balls. Its markup and styles are inline in
// index.html, so it is on screen before any script has loaded.
import { t } from './i18n';
import { ballArtwork } from './svg-ball';

const loader = document.querySelector<HTMLElement>('#cueLoader');
const part = (name: string) => loader?.querySelector<HTMLElement>('.cue-loader__' + name) ?? undefined;
const holds = new Set<object>();
let leaving: number | undefined;

function uncover() {
  if (holds.size || !loader) return;
  loader.classList.add('cue-loader--leaving');
  leaving = window.setTimeout(() => {
    loader.hidden = true;
    dress();
  }, 420);
}

/** Keeps the loading screen up until the returned function is called. Several holds may overlap; the last one uncovers. */
export function holdLoader(message?: string) {
  const hold = {};
  holds.add(hold);
  window.clearTimeout(leaving);
  if (loader) {
    loader.classList.remove('cue-loader--leaving');
    loader.hidden = false;
    const label = part('label');
    if (label && message) label.textContent = t(message);
  }
  return () => { if (holds.delete(hold)) uncover(); };
}

let release: (() => void) | undefined;
/** For a wait with one start and one end, such as leaving a match: showCueLoader('Returning…'); hideCueLoader(). */
export function showCueLoader(message = 'Loading…') {
  const previous = release;
  release = holdLoader(message);
  previous?.();
}
export function hideCueLoader() {
  release?.();
  release = undefined;
}

/** Where each ball stands in the rack, in ball widths from its middle; the row nearest the player comes last. */
export function rackSpots(game: string) {
  const rows = game === 'nineball' ? [1, 2, 3, 2, 1] : [5, 4, 3, 2, 1];
  return rows.flatMap((count, row) => Array.from({ length: count }, (_, place) =>
    ({ x: place - (count - 1) / 2, y: (row - (rows.length - 1) / 2) * .87 })));
}
/** The balls in rack order: the eight in the middle of the triangle, the nine in the middle of the diamond, reds for snooker. */
export function rackBalls(game: string) {
  return game === 'snooker' ? Array.from({ length: 15 }, () => 1)
    : game === 'nineball' ? [2, 5, 7, 3, 9, 6, 4, 8, 1] : [7, 12, 15, 4, 13, 2, 10, 6, 14, 3, 8, 11, 9, 5, 1];
}

/** Dresses the loading screen for a match, or takes the match off it again. */
function dress(match?: { game: string; title: string; detail: string }) {
  const balls = part('balls'), title = part('title'), detail = part('detail'), retry = part('retry');
  if (!loader || !balls || !title || !detail || !retry) return;
  loader.classList.toggle('cue-loader--match', Boolean(match));
  loader.classList.remove('cue-loader--failed');
  title.textContent = match?.title ?? '';
  detail.textContent = match?.detail ?? '';
  title.hidden = !match?.title;
  detail.hidden = !match?.detail;
  retry.hidden = true;
  if (!match) { balls.replaceChildren(); return; }
  const order = rackBalls(match.game);
  balls.replaceChildren(...rackSpots(match.game).map((spot, index) => {
    const ball = document.createElement('span');
    ball.style.cssText = `--x:${spot.x};--y:${spot.y.toFixed(2)};--i:${index}`;
    ball.innerHTML = '<svg viewBox="-38 -38 76 76" focusable="false">' + ballArtwork(order[index], match.game === 'snooker') + '</svg>';
    return ball;
  }));
}

const wait = (ms: number) => new Promise<void>(resolve => { window.setTimeout(resolve, ms); });
/** Resolves once the browser has drawn `count` frames, or soon after in a tab that is not drawing. */
const frames = (count: number) => Promise.race([wait(400), new Promise<void>(resolve => {
  const next = (left: number) => { if (left) requestAnimationFrame(() => next(left - 1)); else resolve(); };
  next(count);
})]);

// Long enough to read which match is coming and never a flicker; no longer than that once the table is ready.
const shortestShow = 1200;

/** Covers the way from the lobby to the table. `painted`: it is on screen, so the heavy loading may begin. */
export function matchLoader(match: { game: string; title: string; detail: string }) {
  const shown = performance.now();
  dress(match);
  const uncoverMatch = holdLoader();
  return {
    painted: frames(2),
    /** Uncovers the table once it is ready and drawn. A dialog the match opened (looking for an opponent) is not kept waiting. */
    async finish(ready: Promise<unknown>) {
      await Promise.race([ready, wait(6000)]);
      await frames(3);
      if (!document.querySelector('dialog[open]')) await wait(shortestShow - (performance.now() - shown));
      uncoverMatch();
    },
  };
}

/** Loading went wrong for good: say so on the loading screen, with a way to try again, never a blank page. */
export function failLoader(message: string) {
  holdLoader();
  const title = part('title'), retry = part('retry');
  if (!loader || !title || !retry) return;
  loader.classList.add('cue-loader--failed');
  title.textContent = message;
  title.hidden = false;
  retry.textContent = t('Try again');
  retry.hidden = false;
  retry.onclick = () => location.reload();
}
