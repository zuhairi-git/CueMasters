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

/**
 * The club's panels follow its background: each lounge comes with the colour theme that belongs in it.
 * Settings can still pick another theme afterwards; the next background chosen sets it again.
 */
export const backdropThemes: Record<string, string> = {
  sapphire: 'midnight', golden: 'club', emerald: 'emerald', twilight: 'plum', classic: 'ivory',
};

export function chooseBackdrop(world: Experience, id: string) {
  if (!backdrops[world].some(option => option.id === id)) return;
  try { localStorage.setItem(storageKey(world), id); } catch {}
  const theme = world === 'premium' ? backdropThemes[id] : undefined;
  if (theme) {
    const select = world === experience ? document.querySelector<HTMLSelectElement>('#theme') : null;
    // A season's costume stays on until the player takes it off in Settings.
    if (select && select.value !== 'season') {
      select.value = theme;
      select.dispatchEvent(new Event('change'));
    } else if (!select) {
      try { localStorage.setItem(worldKey('3dbilliard-theme', world), theme); } catch {}
    }
  }
  if (world === experience) applyLobbyBackdrop();
}

/**
 * The panel material: the grain laid over every wooden panel of a world. Only the club is made of wood. Every
 * grain is the same strength (gate.css, skin.css), so text keeps the contrast the walnut was tested with.
 */
export const panels: Partial<Record<Experience, readonly Backdrop[]>> = {
  premium: [
    { id: 'walnut', name: 'Walnut' },
    { id: 'oak', name: 'Oak' },
    { id: 'burl', name: 'Burl' },
    { id: 'maple', name: 'Maple' },
    { id: 'smooth', name: 'Smooth' },
  ],
};
const panelKey = (world: Experience) => worldKey('cue-panel-material', world);

export function savedPanel(world: Experience): string | undefined {
  const options = panels[world];
  if (!options) return undefined;
  try {
    const saved = localStorage.getItem(panelKey(world));
    if (options.some(option => option.id === saved)) return saved!;
  } catch {}
  return options[0].id;
}

/** Dresses the page in the panel material of the world being played, and the club's gate door in the club's. */
export function applyPanel() {
  const own = savedPanel(experience);
  if (own) document.documentElement.dataset.panel = own;
  else delete document.documentElement.dataset.panel;
  const door = document.querySelector<HTMLElement>('.world-door[data-world="premium"]');
  if (door) door.dataset.panel = savedPanel('premium')!;
}

export function choosePanel(world: Experience, id: string) {
  if (!panels[world]?.some(option => option.id === id)) return;
  try { localStorage.setItem(panelKey(world), id); } catch {}
  applyPanel();
}
