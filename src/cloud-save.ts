// Google Play Games Saved Games for the Android app. All progress lives in this page's localStorage
// (every world, career, coin, challenge, saved match and setting), so the cloud save is one snapshot of
// it: written after a finished match, when the app goes to the background and at launch, and offered
// back at launch when the snapshot in the player's Google account is newer than this device's copy.
// The native side is src-tauri/plugins/play-games; on the web and on other platforms this does nothing.

import { t } from './i18n';
import { openOnline, wantsOnline, wishOnline } from './open-online';
import { isNative } from './platform';

const syncedKey = 'cue-master-cloud-synced';
const hashKey = 'cue-master-cloud-hash';
const stateKey = 'cue-master-cloud-state';
const retryKey = 'cue-master-cloud-retry';
const pendingKey = 'cue-master-cloud-pending';
const snapshotName = 'cue-master-progress';

/**
 * What stays on this device: the page the app was on, this module's own bookkeeping, and choices that
 * belong to the screen rather than the player (TV mode, graphics level, orientation, the season override).
 */
const deviceOnly = /^(?:(?:cartoon|neon|arena):)?(?:cue-master-page$|cue-master-cloud-|billiard-tv$|billiard-graphics$|cue-master-orientation$|cue-master-season$)/;
/** Keys that mean the player has made progress, not just changed a setting. */
const progressKey = /career|circuit|challenge|profile|daily|weekly|session|game-v1/;

export type Entries = Record<string, string>;
export interface CloudSave { savedAt: number; entries: Entries }
export type LaunchAction = 'none' | 'in-sync' | 'upload' | 'auto' | 'ask';

interface KeyValueStore {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const isDeviceOnly = (key: string) => deviceOnly.test(key);

export function collectEntries(storage: KeyValueStore): Entries {
  const entries: Entries = {};
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key === null || isDeviceOnly(key)) continue;
    const value = storage.getItem(key);
    if (value !== null) entries[key] = value;
  }
  return entries;
}

/** Replaces everything the cloud save carries; device-only keys are left as they are. */
export function applyEntries(storage: KeyValueStore, entries: Entries) {
  const stale: string[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key !== null && !isDeviceOnly(key) && !(key in entries)) stale.push(key);
  }
  for (const key of stale) storage.removeItem(key);
  for (const [key, value] of Object.entries(entries)) if (!isDeviceOnly(key)) storage.setItem(key, value);
}

/** The same entries always give the same text, whatever order the store listed them in. */
export function fingerprint(entries: Entries) {
  const text = JSON.stringify(Object.keys(entries).sort().map(key => [key, entries[key]]));
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
  return text.length.toString(36) + '-' + hash.toString(36);
}

export const hasProgress = (entries: Entries) => Object.keys(entries).some(key => progressKey.test(key));

export function encodeSave(entries: Entries, savedAt: number) {
  return JSON.stringify({ v: 1, savedAt, entries });
}

export function decodeSave(text: string): CloudSave | null {
  try {
    const value = JSON.parse(text);
    if (value?.v !== 1 || typeof value.savedAt !== 'number' || !value.entries || typeof value.entries !== 'object') return null;
    const entries: Entries = {};
    for (const [key, entry] of Object.entries(value.entries)) if (typeof entry === 'string') entries[key] = entry;
    return { savedAt: value.savedAt, entries };
  } catch {
    return null;
  }
}

/**
 * What to do at launch with the snapshot in the player's account:
 * - nothing there: upload this device's progress, if it has any;
 * - the same progress: nothing to do;
 * - exactly what this device last wrote (`ownSaves`): this device moved on since, so upload it;
 * - anything else came from another device: restore it when this device has no progress of its own
 *   (a new phone, a reinstall), otherwise ask the player which to keep.
 * Saves are matched by their stamp, never ordered by time: each device stamps with its own clock.
 */
export function launchAction(remote: CloudSave | null, local: Entries, ownSaves: number[]): LaunchAction {
  if (!remote) return hasProgress(local) ? 'upload' : 'none';
  if (fingerprint(remote.entries) === fingerprint(local)) return 'in-sync';
  if (ownSaves.includes(remote.savedAt)) return 'upload';
  return hasProgress(local) ? 'ask' : 'auto';
}

/** Whether an upload may replace the snapshot now in the account: only one this device wrote, or none. */
export const mayReplace = (remote: CloudSave | null, ownSaves: number[]) => !remote || ownSaves.includes(remote.savedAt);

// ---- Native bridge -------------------------------------------------------------------------------

export const cloudSaveAvailable = () => isNative && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

async function call<T>(command: string, args?: Record<string, unknown>) {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>('plugin:play-games|' + command, args);
}

function withTimeout<T>(work: Promise<T>, ms: number) {
  return Promise.race([work, new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), ms))]);
}

/**
 * The stamps of this device's own uploads: the last one it saw finish, and one it started that may
 * have finished while the page was going away (a reload or the app closing), so it is never mistaken
 * for another device's progress.
 */
function ownSaves() {
  return [syncedKey, pendingKey].map(key => Number(localStorage.getItem(key)) || 0).filter(Boolean);
}
function markSynced(savedAt: number, entries: Entries) {
  try {
    localStorage.setItem(syncedKey, String(savedAt));
    localStorage.setItem(hashKey, fingerprint(entries));
    localStorage.removeItem(pendingKey);
  } catch {}
}

async function loadRemote() {
  const loaded = await withTimeout(call<{ found: boolean; data: string }>('load', { name: snapshotName }), 6000);
  return { found: loaded.found, remote: loaded.found ? decodeSave(loaded.data) : null };
}

/**
 * Where this app launch stands with the cloud copy, kept for the launch (the page reloads between home
 * and match): unset until the launch check succeeds, 'ready' once it has, and 'held' when the player
 * closed the restore question without choosing. Only 'ready' uploads, so a slow or failed sign-in, or
 * an open question, can never overwrite newer progress in the player's account with this device's.
 */
type LaunchState = 'ready' | 'held';
function launchState(): LaunchState | undefined {
  try {
    const value = sessionStorage.getItem(stateKey);
    return value === 'ready' || value === 'held' ? value : undefined;
  } catch { return undefined; }
}
function setLaunchState(state: LaunchState) {
  try { sessionStorage.setItem(stateKey, state); } catch {}
}
function clearLaunchState() {
  try { sessionStorage.removeItem(stateKey); sessionStorage.removeItem(retryKey); } catch {}
}

let saving: Promise<void> | undefined;
/**
 * Uploads this device's progress if it changed since the last sync. Never throws. Unless `replace` (the
 * player chose this device's copy), it first checks the account still holds this device's last save:
 * if another device saved since (this app sat in the background meanwhile), nothing is uploaded and
 * the next page load asks the player which copy to keep.
 */
export function saveNow(replace = false): Promise<void> {
  if (!cloudSaveAvailable() || launchState() !== 'ready') return Promise.resolve();
  if (saving) return saving;
  saving = (async () => {
    const entries = collectEntries(localStorage);
    if (localStorage.getItem(hashKey) === fingerprint(entries)) return;
    if (!replace) {
      const { found, remote } = await loadRemote();
      if ((found && !remote) || !mayReplace(remote, ownSaves())) {
        clearLaunchState();
        return;
      }
    }
    const savedAt = Date.now();
    try { localStorage.setItem(pendingKey, String(savedAt)); } catch {}
    await call('save', { name: snapshotName, data: encodeSave(entries, savedAt), description: 'Cue Master progress' });
    markSynced(savedAt, entries);
  })().catch(error => { console.warn('CueMasters could not save to Play Games.', error); })
    .finally(() => { saving = undefined; });
  return saving;
}

let pending = 0;
/** Saves a moment after the last call, so a burst of changes (a finished match) is one upload. */
export function requestCloudSave(delay = 2000) {
  if (!cloudSaveAvailable()) return;
  window.clearTimeout(pending);
  pending = window.setTimeout(() => { void saveNow(); }, delay);
}

/** restore: take the cloud copy; keep: this device's progress becomes the cloud save; later (closed): change nothing. */
type RestoreChoice = 'restore' | 'keep' | 'later';
function askToRestore(remote: CloudSave) {
  const dialog = document.querySelector<HTMLDialogElement>('#cloudRestore');
  if (!dialog) return Promise.resolve<RestoreChoice>('later');
  const date = document.getElementById('cloudRestoreDate');
  if (date) {
    date.textContent = new Date(remote.savedAt).toLocaleString(document.documentElement.lang || undefined,
      { dateStyle: 'medium', timeStyle: 'short' });
  }
  return new Promise<RestoreChoice>(resolve => {
    dialog.addEventListener('close', () => {
      const value = dialog.returnValue;
      resolve(value === 'restore' || value === 'keep' ? value : 'later');
    }, { once: true });
    dialog.returnValue = '';
    dialog.showModal();
  });
}

/**
 * On every page load of the Android app, until it has worked once this launch: bring back newer
 * progress from the player's Google account, or upload this device's. Gives up quietly after a few
 * seconds or when the player is not signed in to Play Games, so the game always starts; the next page
 * load tries again. Uploading is never waited for: the launch waits on this, and an upload has no time
 * limit of its own, so a stalled one would leave the player in front of a lobby that does not answer.
 */
let listening = false;
export async function syncOnLaunch() {
  if (!cloudSaveAvailable()) return;
  installCloudSaveSettings();
  if (!listening) {
    listening = true;
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void saveNow(); });
  }
  if (launchState()) return;
  // After a failed check, page loads in the next minute start without waiting on Play Games again.
  try { if (Number(sessionStorage.getItem(retryKey)) > Date.now()) return; } catch {}
  const retryLater = () => { try { sessionStorage.setItem(retryKey, String(Date.now() + 60_000)); } catch {} };
  try {
    const { signedIn } = await withTimeout(call<{ signedIn: boolean }>('status'), 4000);
    if (!signedIn) return retryLater();
    const { found, remote } = await loadRemote();
    // A snapshot this version cannot read is left alone rather than overwritten.
    if (found && !remote) return retryLater();
    const local = collectEntries(localStorage);
    const action = launchAction(remote, local, ownSaves());
    if (action === 'none' || action === 'in-sync' || action === 'upload') {
      if (action === 'in-sync') markSynced(remote!.savedAt, local);
      setLaunchState('ready');
      if (action === 'upload') void saveNow();
      return;
    }
    const choice = action === 'ask' ? await askToRestore(remote!) : 'restore';
    if (choice === 'later') {
      // Closed without choosing: nothing changes on either side, and the question comes back next launch.
      setLaunchState('held');
      return;
    }
    setLaunchState('ready');
    if (choice === 'keep') {
      // The player keeps this device: its progress becomes the cloud save.
      try { localStorage.removeItem(hashKey); } catch {}
      void saveNow(true);
      return;
    }
    applyEntries(localStorage, remote!.entries);
    markSynced(remote!.savedAt, remote!.entries);
    location.reload();
    await new Promise(() => {}); // Hold the launch until the reload takes over.
  } catch (error) {
    retryLater();
    console.warn('CueMasters could not reach Play Games saved games.', error);
  }
}

/**
 * Settings → Profile → Saved games, shown in the Android app only: whether Play Games is signed in, and a
 * button to sign in when the automatic sign-in at launch did not happen (dismissed, or no profile yet).
 */
let settingsInstalled = false;
export function installCloudSaveSettings() {
  if (!cloudSaveAvailable() || settingsInstalled) return;
  const section = document.getElementById('cloudSaveSettings');
  const status = document.getElementById('cloudSaveStatus');
  const button = document.querySelector<HTMLButtonElement>('#playGamesSignIn');
  if (!section || !status || !button) return;
  settingsInstalled = true;
  section.hidden = false;
  const show = (signedIn: boolean) => {
    status.textContent = t(signedIn ? 'Signed in. Your progress in every world is saved to your Google account.'
      : 'Not signed in. Sign in to keep your progress in your Google account.');
    button.hidden = signedIn;
  };
  void call<{ signedIn: boolean }>('status').then(result => show(result.signedIn), () => show(false));
  button.onclick = async () => {
    button.disabled = true;
    status.textContent = t('Signing in…');
    try {
      const { signedIn, error } = await withTimeout(call<{ signedIn: boolean; error?: string }>('authenticate'), 120_000);
      if (!signedIn) {
        // Closed, refused, or no Play Games profile on this device: say so instead of falling silent.
        console.warn('CueMasters: Play Games did not sign the player in.', error ?? 'closed');
        status.textContent = t('Sign-in did not finish. Check that Google Play Games is set up on this device, then try again.');
        return;
      }
      status.textContent = t('Signed in. Opening online play…');
      button.hidden = true;
      // Run the launch check now instead of waiting for the next launch. Bringing back a cloud save reloads
      // the page, so the way on to the online cities is remembered first.
      wishOnline();
      clearLaunchState();
      await syncOnLaunch();
      // During a match nothing opens over it: Settings simply says the player is signed in.
      if (!openOnline()) show(true);
    } catch (error) {
      wantsOnline();
      console.warn('CueMasters could not sign in to Play Games.', error);
      status.textContent = t('Could not reach Google Play Games. Try again.');
    } finally {
      button.disabled = false;
    }
  };
}
