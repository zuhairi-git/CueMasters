// The lobby background and the club's panels, chosen per world in Settings.
// The club paints its lounges, a satin and a glow behind its lobby (.home-backdrop); the other three worlds paint
// a pattern on the lobby itself (.city-picker[data-bd], patterns in gate.css), always in their own colours.
import { experience, worldKey, type Experience } from './experience';

export interface Backdrop { id: string; name: string }

/** Every world's backgrounds, its default first. */
export const backdrops: Record<Experience, readonly Backdrop[]> = {
  premium: [
    { id: 'emerald', name: 'Emerald Lounge' },
    { id: 'sapphire', name: 'Sapphire Lounge' },
    { id: 'golden', name: 'Golden Lounge' },
    { id: 'smooth', name: 'Smooth' },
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

/** How a background's preview is painted: the club's photographs and glows, or another world's pattern. */
export const backdropLook = (world: Experience, id: string): { className: string; data: Record<string, string> } => world === 'premium'
  ? { className: 'background-art', data: { background: id } } : { className: '', data: { bd: world + '-' + id } };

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
 * Settings can still pick another theme afterwards; the next background chosen sets it again. A panel colour
 * the player picked for itself stays, whatever the background.
 */
export const backdropThemes: Record<string, string> = {
  sapphire: 'midnight', golden: 'club', emerald: 'emerald', smooth: 'club', twilight: 'plum', classic: 'ivory',
};

/**
 * The colour theme of a player who has never picked one. The club opens in its emerald room, so its panels are
 * emerald too; a player who chose another background before keeps the theme they have been seeing with it.
 */
export const startingTheme = (world: Experience): string | undefined =>
  world === 'premium' && savedBackdrop(world) === backdrops.premium[0].id ? backdropThemes[backdrops.premium[0].id] : undefined;

export function chooseBackdrop(world: Experience, id: string) {
  if (!backdrops[world].some(option => option.id === id)) return;
  try { localStorage.setItem(storageKey(world), id); } catch {}
  const theme = world === 'premium' && !keepsPanelColour(world) ? backdropThemes[id] : undefined;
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
 * grain is the same strength (gate.css, skin.css), so text keeps the contrast the walnut was tested with. The
 * default comes first: smooth, with no grain at all.
 */
export const panels: Partial<Record<Experience, readonly Backdrop[]>> = {
  premium: [
    { id: 'smooth', name: 'Smooth' },
    { id: 'walnut', name: 'Walnut' },
    { id: 'oak', name: 'Oak' },
    { id: 'burl', name: 'Burl' },
    { id: 'maple', name: 'Maple' },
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

/**
 * The panel colour: emerald (the default), brown, royal red or royal blue wood. Each one is a colour theme of the club (skin.css), so every
 * text on it has been checked for contrast; the Theme list in Settings offers the same four among the others.
 */
export const panelColours: readonly Backdrop[] = [
  { id: 'emerald', name: 'Emerald' },
  { id: 'club', name: 'Dark Brown' },
  { id: 'royalred', name: 'Royal Red' },
  { id: 'royalblue', name: 'Royal Blue' },
];
const themeKey = (world: Experience) => worldKey('3dbilliard-theme', world);
const pinnedKey = (world: Experience) => worldKey('cue-panel-colour', world);
const themeSelect = (world: Experience) => world === experience ? document.querySelector<HTMLSelectElement>('#theme') : null;

/** The colour theme a world's panels wear now; it may be one that is not a panel colour, such as Ivory. */
export function savedPanelColour(world: Experience): string {
  const select = themeSelect(world);
  if (select) return select.value;
  const fallback = startingTheme(world) ?? 'club';
  try { return localStorage.getItem(themeKey(world)) ?? fallback; } catch { return fallback; }
}

/** True once the player has picked a panel colour, until they pick another theme from the list. */
function keepsPanelColour(world: Experience) {
  const colour = savedPanelColour(world);
  if (colour === 'royalred' || colour === 'royalblue') return true;
  try { return localStorage.getItem(pinnedKey(world)) === colour; } catch { return false; }
}

export function choosePanelColour(world: Experience, id: string) {
  if (!panels[world] || !panelColours.some(option => option.id === id)) return;
  const select = themeSelect(world);
  if (select) {
    select.value = id;
    select.dispatchEvent(new Event('change'));
  }
  try {
    if (!select) localStorage.setItem(themeKey(world), id);
    localStorage.setItem(pinnedKey(world), id);
  } catch {}
}
