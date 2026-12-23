const env = import.meta.env;
export const isNative = env?.MODE === 'native';

export function isNativeMobile() {
  return isNative && (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
}

function configuredUrl(value: string | undefined) {
  if (!value) return undefined;
  const url = new URL(value);
  // Plain HTTP only reaches a server on this same device: a development build testing against a local one.
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !local || url.username || url.password) {
    throw new Error('Configured CueMasters URLs must use HTTPS without credentials');
  }
  return url;
}

/** An installed app that was built without VITE_CUE_SERVER_URL: no amount of retrying will bring it online. */
export class OnlineNotConfigured extends Error {
  constructor() { super('The CueMasters online service is not configured'); }
}

export function onlineUrl(path: string) {
  const base = configuredUrl(env?.VITE_CUE_SERVER_URL);
  if (!base && isNative) throw new OnlineNotConfigured();
  return new URL(path, base ?? location.href);
}

/**
 * A separately hosted online service may be asleep (free hosting stops it when idle and takes up to a
 * minute to start). Knock once at launch so it is awake by the time the player looks for a match.
 */
export function wakeOnlineService() {
  try {
    const base = configuredUrl(env?.VITE_CUE_SERVER_URL);
    if (base) void fetch(new URL('/', base), { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  } catch {}
}

export function inviteUrl() {
  const base = configuredUrl(env?.VITE_CUE_INVITE_URL);
  const url = base ?? (isNative ? onlineUrl('/') : new URL(location.href));
  url.search = '';
  url.hash = '';
  return url;
}

/** Links that leave the game (the privacy policy) open in the player's own browser, never over the game in the app's window. */
export function installExternalLinks() {
  if (!isNative) return;
  document.addEventListener('click', event => {
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[data-external]');
    if (!link) return;
    event.preventDefault();
    void import('@tauri-apps/plugin-opener').then(({ openUrl }) => openUrl(link.href))
      .catch(error => console.warn('CueMasters could not open a web page.', error));
  });
}
