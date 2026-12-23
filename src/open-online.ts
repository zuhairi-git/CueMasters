// The way from signing in to Play Games to the online cities. The sign-in happens in Settings, over the lobby or
// over a match, and bringing back a cloud save reloads the page in between, so the wish is kept for the page load.
const wishKey = 'cue-open-online';
let show: (() => void) | undefined;

/** The lobby says how to show its online cities, and withdraws it when a match starts. */
export function onOpenOnline(handler: (() => void) | undefined) { show = handler; }

/** Remember to open the online cities, should the page reload before openOnline() is called. */
export function wishOnline() {
  try { sessionStorage.setItem(wishKey, '1'); } catch {}
}

/** True once if the page was reloaded on its way to the online cities. */
export function wantsOnline() {
  try {
    const wished = sessionStorage.getItem(wishKey) === '1';
    sessionStorage.removeItem(wishKey);
    return wished;
  } catch { return false; }
}

/** Opens the online cities. False during a match, which signing in must not end. */
export function openOnline() {
  wantsOnline();
  if (!show) return false;
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close();
  show();
  return true;
}
