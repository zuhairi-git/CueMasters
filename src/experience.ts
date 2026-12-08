// Which world the player is in. Cue Master is one engine wearing several complete games:
// "premium" (the members' club), "cartoon" (Toon Town), "neon" (Neon Arcade) and "arena"
// (Pro Arena). The world is fixed for the
// lifetime of a page: switching saves the choice and reloads, exactly as leaving a match does,
// so no module ever has to cope with the world changing underneath it.
export const experiences = ['premium', 'cartoon', 'neon', 'arena'] as const;
export type Experience = typeof experiences[number];
export const isExperience = (value: unknown): value is Experience => experiences.includes(value as Experience);

const choiceKey = 'cue-master-experience';

function savedExperience(): Experience | undefined {
  try {
    const saved = localStorage.getItem(choiceKey);
    if (isExperience(saved)) return saved;
  } catch {}
}

/** The world this page is running. Players from before the worlds existed continue in the club. */
export const experience: Experience = savedExperience() ?? 'premium';

/** False until the player has picked a world at the gate. */
export const experienceChosen = () => savedExperience() !== undefined;

export function rememberExperience(world: Experience) {
  try { localStorage.setItem(choiceKey, world); return true; }
  catch { return false; }
}

/**
 * Each world keeps its own career, coins, challenges, saved match and look.
 * The club keeps the original storage names, so progress made before the worlds existed is
 * untouched; every other world gets the same names under its own prefix.
 */
export const worldKey = (name: string, world: Experience = experience) => world === 'premium' ? name : world + ':' + name;
