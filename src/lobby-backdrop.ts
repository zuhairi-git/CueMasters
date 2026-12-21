// The lobby background, chosen per world from the world gate (and for the club also in Settings).
// The club paints photographs and glows behind its lobby (.home-backdrop); the other three worlds paint
// a pattern on the lobby itself (.city-picker[data-bd], patterns in gate.css), always in their own colours.
import { experience, worldKey, type Experience } from './experience';

export interface Backdrop { id: string; name: string }

export const backdrops: Record<Experience, readonly Backdrop[]> = {
  premium: [
    { id: 'sapphire', name: 'Sapphire Lounge' },
    { id: 'golden', name: 'Golden Lounge' },
    { id: 'emerald', name: 'Emerald Glow' },
    { id: 'twilight', name: 'Twilight Glow' },
    { id: 'classic', name: 'Classic' },
  ],
  cartoon: [
    { id: 'sunburst', name: 'Sunburst' },
    { id: 'polka', name: 'Polka Dots' },
    { id: 'candy', name: 'Candy Stripes' },
    { id: 'sky', name: 'Clear Sky' },
  ],
  neon: [
    { id: 'grid', name: 'Grid' },
    { id: 'horizon', name: 'Horizon' },
    { id: 'pixels', name: 'Pixel Dust' },
    { id: 'haze', name: 'Haze' },
  ],
  arena: [
    { id: 'floodlight', name: 'Floodlight' },
    { id: 'carbon', name: 'Carbon' },
    { id: 'spotlights', name: 'Spotlights' },
    { id: 'night', name: 'Night Game' },
  ],
};

/** The club keeps the key Settings has always used, so a choice made before this lives on. */
const storageKey = (world: Experience) => world === 'premium' ? 'billiard-home-background' : worldKey('cue-lobby-backdrop', world);

export function savedBackdrop(world: Experience): string {
  const options = backdrops[world];
  try {
    const saved = localStorage.getItem(storageKey(world));
    if (options.some(option => option.id === saved)) return saved!;
  } catch {}
  return options[0].id;
}

/** Paints the lobby of the world being played with its saved background. */
export function applyLobbyBackdrop() {
  const id = savedBackdrop(experience);
  if (experience === 'premium') {
    const backdrop = document.querySelector<HTMLElement>('.home-backdrop');
    if (backdrop) backdrop.dataset.background = id;
    // Settings shows the club's background too: it follows along.
    window.dispatchEvent(new CustomEvent('cue-home-background', { detail: id }));
  } else {
    const picker = document.querySelector<HTMLElement>('.city-picker');
    if (picker) picker.dataset.bd = experience + '-' + id;
  }
}

export function chooseBackdrop(world: Experience, id: string) {
  if (!backdrops[world].some(option => option.id === id)) return;
  try { localStorage.setItem(storageKey(world), id); } catch {}
  if (world === experience) applyLobbyBackdrop();
}
