/// <reference types="vite/client" />

import { chooseGame } from './home';
import { shouldAskAboutTv } from './tv-detection';
import { remoteKey } from './tv-controls';
import { installDialogFallback, installDialogDismissal } from './tv-dialogs';
import { t } from './i18n';
import { applyLobbyBackdrop, applyPanel } from './lobby-backdrop';
import { installAppSettings, setTvPreference, tvPreference } from './app-settings';
import { setupPwa } from './pwa';
import { installFeel } from './feel';
import { installExternalLinks, isNative, wakeOnlineService } from './platform';
import { experience, experienceChosen, type Experience } from './experience';
import { openWorldGate } from './world-gate';
import { pageInHistory } from './page-state';

// The club's skin is the base layer every world is built on. Any other world lays its own skin over it,
// and only the players who enter that world download it.
const skins: Partial<Record<Experience, () => Promise<unknown>>> = {
  cartoon: () => import('./skin-cartoon.css'),
  neon: () => import('./skin-neon.css'),
  arena: () => import('./skin-arena.css'),
};

// Reusable for future async screens: showCueLoader('Loading match…'); hideCueLoader().
const loader = document.querySelector<HTMLElement>('#cueLoader');
const launchStarted = performance.now();
// A broken initialization must never leave an opaque loading screen forever.
window.setTimeout(() => hideCueLoader(), 8000);
let loadingDepth = 0;
let loaderTimer: number | undefined;
export function showCueLoader(message = 'Loading…') {
  loadingDepth++;
  if (loaderTimer !== undefined) window.clearTimeout(loaderTimer);
  if (!loader) return;
  loader.classList.remove('cue-loader--leaving');
  loader.hidden = false;
  const label = loader.querySelector<HTMLElement>('.cue-loader__label');
  if (label) label.textContent = message;
}
export function hideCueLoader() {
  loadingDepth = Math.max(0, loadingDepth - 1);
  if (loadingDepth || !loader) return;
  loader.classList.add('cue-loader--leaving');
  window.setTimeout(() => { if (!loadingDepth) loader.hidden = true; }, 400);
}
async function start() {
  try { await skins[experience]?.(); }
  catch (error) { console.warn('CueMasters could not load the skin of this world.', error); }
  installDialogFallback();
  installDialogDismissal();
  installAppSettings();
  applyLobbyBackdrop();
  applyPanel();
  installFeel();
  installExternalLinks();
  setupPwa();
  wakeOnlineService();
  if (isNative) {
    try { await (await import('./native-invites')).setupNativeInvites(); }
    catch (error) { console.warn('CueMasters could not enable native invitations.', error); }
    // Android: bring back newer progress from Google Play Games saved games, or upload this device's.
    try { await (await import('./cloud-save')).syncOnLaunch(); }
    catch (error) { console.warn('CueMasters could not sync saved games.', error); }
  }
  // The home screen waits for a player choice. Never keep its loader up
  // while awaiting that interaction.
  window.setTimeout(() => hideCueLoader(), Math.max(0, 3000 - (performance.now() - launchStarted)));
  // A first visit starts at the world gate, unless the player arrived by an invite, a link or a match in progress.
  const arrival = new URL(location.href).searchParams;
  const direct = ['join', 'circuit', 'game', 'table'].some(param => arrival.has(param)) || pageInHistory()?.view === 'match';
  if (!experienceChosen() && !direct) await openWorldGate();
  await chooseGame();
  const url = new URL(location.href);
  if (url.searchParams.get('table') === '3d') {
    setTvPreference(false, false);
    url.searchParams.delete('table');
    try { history.replaceState(history.state, '', url.href); } catch {}
  }
  if (shouldAskAboutTv(navigator.userAgent, tvPreference())) {
    hideCueLoader(); // Never cover the TV choice dialog with a blocking overlay.
    const dialog = document.querySelector<HTMLDialogElement>('#tvDetection')!;
    const choices = [...dialog.querySelectorAll<HTMLButtonElement>('button')];
    await new Promise<void>(resolve => {
      const choose = (enabled: boolean) => {
        setTvPreference(enabled);
        document.removeEventListener('keydown', navigate, true);
        dialog.close();
        resolve();
      };
      const navigate = (event: KeyboardEvent) => {
        const key = remoteKey(event.key, event.keyCode);
        if (!key) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        if (key === 'ok') (document.activeElement as HTMLButtonElement)?.click();
        else if (key === 'back') choose(false);
        else choices[(choices.indexOf(document.activeElement as HTMLButtonElement) + 1) % choices.length].focus();
      };
      choices[0].onclick = () => choose(true);
      choices[1].onclick = () => choose(false);
      dialog.addEventListener('cancel', event => { event.preventDefault(); choose(false); }, { once: true });
      document.addEventListener('keydown', navigate, true);
      dialog.showModal();
      choices[0].focus();
    });
  }
  await import('./main');
  hideCueLoader();
}

void start().catch(() => {
  hideCueLoader();
  document.querySelector<HTMLElement>('#status')!.textContent = t('The game could not start. Please reload this page.');
});
