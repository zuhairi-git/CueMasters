import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link';
import { inviteUrl } from './platform';

function playerId(link: string) {
  try {
    const url = new URL(link);
    if (url.protocol === 'cuemasters:') {
      if (url.host !== 'join' || !['', '/'].includes(url.pathname)) return;
    } else {
      const publicLink = inviteUrl();
      if (url.origin !== publicLink.origin || url.pathname !== publicLink.pathname) return;
    }
    const id = url.searchParams.get('join');
    if (id && /^[a-f0-9]{12}$/i.test(id)) return id.toUpperCase();
  } catch {
    // Unknown or malformed links cannot open a match.
  }
}

export async function setupNativeInvites() {
  const processedKey = 'cue-native-invite-processed';
  function apply(links: string[], startup: boolean, replayed: boolean) {
    const id = links.map(playerId).find(Boolean);
    if (!id) return;
    try {
      // Tauri keeps the last delivered link even after the webview reloads.
      if (replayed && sessionStorage.getItem(processedKey) === id) return;
      sessionStorage.setItem(processedKey, id);
    } catch { /* The current URL still handles the invite if storage is unavailable. */ }
    const url = new URL(location.href);
    if (url.searchParams.get('join') === id) return;
    url.searchParams.set('join', id);
    if (startup) history.replaceState(history.state, '', url.href);
    else if (window.dispatchEvent(new CustomEvent('cue-native-invite', { detail: id, cancelable: true }))) {
      location.assign(url.href);
    }
  }

  let starting = true;
  await onOpenUrl(links => apply(links, starting, false));
  try {
    apply(await getCurrent() ?? [], true, true);
  } finally {
    starting = false;
  }
}
