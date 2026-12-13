// "Ease up": after the player loses the same Computer Career game twice in a row, the result card offers
// a rematch against a computer one step weaker. A relaxed win clears the stage and pays as usual.
// The loss streaks are kept per world (worldKey), per game, city and stage; a win resets them.
import { worldKey } from './experience';
import { difficulties, type Difficulty } from './difficulty';
import { fromEntries } from './seeded';

/** Losses in a row on one stage before the result card offers to ease up. */
export const easeUpAfter = 2;
const storeKey = () => worldKey('cue-master-ease-up-v1');
type Streaks = Record<string, { losses: number; match: string }>;

export const stageKey = (game: string, city: string, stage: number) => game + ':' + city + ':' + stage;

function readStreaks(): Streaks {
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey()) ?? '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return fromEntries(Object.entries(saved as Record<string, Streaks[string]>).filter(([, entry]) => entry && typeof entry === 'object'
        && Number.isSafeInteger(entry.losses) && entry.losses > 0 && typeof entry.match === 'string'));
    }
  } catch {}
  return {};
}

/** Losses in a row on this stage. */
export const stageLosses = (key: string) => readStreaks()[key]?.losses ?? 0;

/**
 * Notes a finished stage match and returns the losses in a row. The same match (a reloaded result card)
 * counts once; a win clears the streak. Draws are neither, and leave it as it was.
 */
export function recordStageResult(key: string, matchId: string, won: boolean) {
  const streaks = readStreaks();
  const entry = streaks[key];
  if (entry?.match === matchId) return entry.losses;
  if (won) {
    if (!entry) return 0;
    delete streaks[key];
  } else streaks[key] = { losses: (entry?.losses ?? 0) + 1, match: matchId };
  try { localStorage.setItem(storeKey(), JSON.stringify(streaks)); } catch {}
  return streaks[key]?.losses ?? 0;
}

/** The computer a relaxed match plays: one step below the stage's own, never below the easiest. */
export function easedDifficulty(base: Difficulty, relaxed = false): Difficulty {
  return relaxed ? difficulties[Math.max(0, difficulties.indexOf(base) - 1)] : base;
}

/** Whether to offer "Ease up": lost often enough, and there is a weaker computer to play. */
export const canEaseUp = (losses: number, base: Difficulty) => losses >= easeUpAfter && difficulties.indexOf(base) > 0;
