// Reaching the game server, for the lobby (circuit progress) and the match (the /play socket). The server may be
// asleep: free hosting stops it when nobody plays and takes up to a minute to start, so one failed attempt says
// little. keepTrying() waits that out, tells the player when it takes long, and gives up early only when the
// answer is certain: the device is offline, or this build has no server at all.
import { t } from './i18n';
import { OnlineNotConfigured } from './platform';

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** What went wrong, in words the player can act on. */
export function onlineProblem(error: unknown) {
  if (error instanceof OnlineNotConfigured) return t('Online play is not available in this version of the game.');
  if (offline()) return t('You are offline. Check your internet connection, then try again.');
  return t('Could not reach the game server. Check your connection, then try again.');
}

export interface Patience {
  /** Stops trying, for a player who has moved on. */
  signal?: AbortSignal;
  /** Called once if the server has not answered after `slowMs`. */
  onSlow?: () => void;
  slowMs?: number;
  /** How long one attempt may take. A waking host holds the request open until the server is up. */
  attemptMs?: number;
  /** No new attempt starts after this long. */
  patienceMs?: number;
  /** A server that is not there refuses at once: after this many quick refusals, waiting longer is pointless. */
  refusals?: number;
  pauseMs?: number;
}

function pause(ms: number, signal?: AbortSignal) {
  return new Promise<void>(resolve => {
    const done = () => { clearTimeout(timer); signal?.removeEventListener('abort', done); resolve(); };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done);
  });
}

/** Runs `attempt` until it succeeds, it is certain it cannot, or patience runs out; then throws its last error. */
export async function keepTrying<T>(attempt: (signal: AbortSignal) => Promise<T>, options: Patience = {}): Promise<T> {
  const { signal, onSlow, slowMs = 5000, attemptMs = 30000, patienceMs = 90000, refusals = 5, pauseMs = 1000 } = options;
  const started = Date.now();
  const slow = setTimeout(() => { if (!signal?.aborted) onSlow?.(); }, slowMs);
  let refused = 0;
  try {
    for (;;) {
      if (signal?.aborted) throw new Error('Stopped trying to reach the game server');
      const begun = Date.now();
      const current = new AbortController();
      const stop = () => current.abort();
      const limit = setTimeout(stop, attemptMs);
      signal?.addEventListener('abort', stop);
      try {
        return await attempt(current.signal);
      } catch (error) {
        if (Date.now() - begun < slowMs) refused++;
        if (signal?.aborted || error instanceof OnlineNotConfigured || offline() || refused >= refusals || Date.now() - started >= patienceMs) throw error;
      } finally {
        clearTimeout(limit);
        signal?.removeEventListener('abort', stop);
      }
      await pause(Math.min(4 * pauseMs, pauseMs * 2 ** Math.max(0, refused - 1)), signal);
    }
  } finally {
    clearTimeout(slow);
  }
}
