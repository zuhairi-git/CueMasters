/// <reference types="vite/client" />

import { chooseGame, matchCard } from './home';
import { failLoader, holdLoader, matchLoader } from './loading-screen';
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
import { installPlayerProfile } from './player-profile';
import { installShop } from './shop';
import { installPeople, peopleAtTable } from './people/page';
import { syncOnLaunch } from './cloud-save';
import { pageInHistory } from './page-state';

// The club's skin is the base layer every world is built on. Any other world lays its own skin over it,
// and only the players who enter that world download it.
const skins: Partial<Record<Experience, () => Promise<unknown>>> = {
  cartoon: () => import('./skin-cartoon.css'),
  neon: () => import('./skin-neon.css'),
  arena: () => import('./skin-arena.css'),
};

const launchStarted = performance.now();
// The page arrives with the loading screen up; it stays until the lobby can answer a tap.
const launched = holdLoader();
// Every wait below has its own limit, so this is only for a step that hangs anyway. It has to be long: a slow
// phone that is still starting would otherwise be shown a half-drawn lobby.
window.setTimeout(launched, 40000);
async function start() {
  try { await skins[experience]?.(); }
  catch (error) { console.warn('CueMasters could not load the skin of this world.', error); }
  installDialogFallback();
  installDialogDismissal();
  installAppSettings();
  installPlayerProfile();
  installShop();
  installPeople(tvPreference() === 'on');
  applyLobbyBackdrop();
  applyPanel();
  installFeel();
  installExternalLinks();
  setupPwa();
  wakeOnlineService();
  if (isNative) {
    try {
      const { setupNativeInvites } = await import('./native-invites');
      await Promise.race([setupNativeInvites(), new Promise(resolve => { window.setTimeout(resolve, 5000); })]);
    }
    catch (error) { console.warn('CueMasters could not enable native invitations.', error); }
    // Android: bring back newer progress from Google Play Games saved games, or upload this device's.
    try { await syncOnLaunch(); }
    catch (error) { console.warn('CueMasters could not sync saved games.', error); }
  }
  // The lobby and the world gate wait for the player, so the loading screen leaves as soon as either is drawn.
  const uncoverLaunch = () => { window.setTimeout(launched, Math.max(0, 3000 - (performance.now() - launchStarted))); };
  let lobbyDrawn = uncoverLaunch;
  // A first visit starts at the world gate, unless the player arrived by an invite, a link or a match in progress.
  const arrival = new URL(location.href).searchParams;
  const direct = ['join', 'circuit', 'game', 'table'].some(param => arrival.has(param)) || pageInHistory()?.view === 'match';
  if (!experienceChosen() && !direct) {
    uncoverLaunch();
    await openWorldGate();
    // The lobby's artwork is still to be read. When that is quick this is never seen.
    lobbyDrawn = holdLoader();
  }
  await chooseGame(() => lobbyDrawn());
  const url = new URL(location.href);
  if (url.searchParams.get('table') === '3d') {
    setTvPreference(false, false);
    url.searchParams.delete('table');
    try { history.replaceState(history.state, '', url.href); } catch {}
  }
  if (shouldAskAboutTv(navigator.userAgent, tvPreference())) {
    launched(); // Never cover the TV choice dialog with a blocking overlay.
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
  // The table is about to need the whole device: nobody new is drawn from here on.
  peopleAtTable(true);
  // From the tap in the lobby until the table is drawn, the loading screen shows which match is on its way.
  const match = matchLoader(matchCard());
  // An invite, or a match in progress, comes straight here without drawing the lobby.
  lobbyDrawn();
  launched();
  await match.painted;
  const { tableReady } = await import('./main');
  await match.finish(tableReady);
}

void start().catch(error => {
  console.error('CueMasters could not start.', error);
  failLoader(t('The game could not start. Please reload this page.'));
});
