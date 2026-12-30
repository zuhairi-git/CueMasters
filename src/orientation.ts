import { t } from './i18n';
import { shellOrientation } from './native-shell';

// Settings → Screen. Auto follows the device. A fixed choice asks the browser to lock the screen,
// which only some can do (Android in full screen, installed or as an app, never iOS Safari); where it cannot,
// a small hint over the table asks the player to turn the phone instead.
export type ScreenChoice = 'auto' | 'portrait' | 'landscape';
const preferenceKey = 'cue-master-orientation';
const choices: readonly ScreenChoice[] = ['auto', 'portrait', 'landscape'];
export const isScreenChoice = (value: unknown): value is ScreenChoice => choices.includes(value as ScreenChoice);

/** Shared by every world: how the player holds the phone is not part of a world's progress. */
export function screenPreference(): ScreenChoice {
  try {
    const saved = localStorage.getItem(preferenceKey);
    if (isScreenChoice(saved)) return saved;
  } catch {}
  return 'auto';
}
export function saveScreenPreference(choice: ScreenChoice) {
  try { localStorage.setItem(preferenceKey, choice); } catch {}
}

type LockableOrientation = { lock?: (orientation: string) => Promise<void>; unlock?: () => void };
const screenOrientation = () => (shellOrientation() ?? (typeof screen === 'undefined' ? undefined : screen.orientation)) as LockableOrientation | undefined;

/** Best effort: resolves true only when the browser actually locked. Never throws. */
export async function lockScreen(choice: ScreenChoice = screenPreference(), orientation = screenOrientation()) {
  if (choice === 'auto') {
    try { orientation?.unlock?.(); } catch {}
    return false;
  }
  if (typeof orientation?.lock !== 'function') return false;
  try {
    await orientation.lock(choice);
    return true;
  } catch {
    return false;
  }
}

/**
 * The hint asks the player to turn the phone only for a fixed choice the screen does not match, and only on a
 * handheld touch screen: a desktop window cannot be turned, whatever its shape.
 */
export function needsTurn(choice: ScreenChoice, landscapeNow: boolean, locked: boolean, handheld = true) {
  return handheld && choice !== 'auto' && !locked && (choice === 'landscape') !== landscapeNow;
}
export const turnMessage = (choice: Exclude<ScreenChoice, 'auto'>) =>
  t(choice === 'portrait' ? 'Turn your phone to play in portrait' : 'Turn your phone to play in landscape');

let locked = false;
let dismissed = false;
let refresh: (() => void) | undefined;
let request = 0;

/** Applies the saved choice again; entering full screen calls this because many browsers only lock there. */
export async function relockScreen() {
  // Only the latest request counts: an older lock settling late must not overwrite a newer answer.
  const id = ++request;
  const result = await lockScreen();
  if (id !== request) return;
  locked = result;
  refresh?.();
}

export function installScreenChoice(select: HTMLSelectElement, hint: HTMLElement, text: HTMLElement, dismiss: HTMLButtonElement) {
  const landscape = matchMedia('(orientation: landscape)');
  const handheld = matchMedia('(pointer: coarse)');
  select.value = screenPreference();
  refresh = () => {
    const choice = screenPreference();
    const show = !dismissed && needsTurn(choice, landscape.matches, locked, handheld.matches);
    if (show && choice !== 'auto') text.textContent = turnMessage(choice);
    hint.hidden = !show;
  };
  landscape.addEventListener('change', () => refresh?.());
  // Leaving full screen drops the lock on Android, so ask again rather than trust the old answer.
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, () => void relockScreen());
  dismiss.onclick = () => {
    dismissed = true;
    refresh?.();
  };
  select.onchange = () => {
    const choice = isScreenChoice(select.value) ? select.value : 'auto';
    saveScreenPreference(choice);
    dismissed = false;
    void relockScreen();
  };
  void relockScreen();
}
