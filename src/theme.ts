import { experience, worldKey } from './experience';
import { season, seasonKey, seasonWorn, world } from './worlds';
import { dressWorldChips } from './world-mark';
import { startingTheme } from './lobby-backdrop';

// Runs before anything else: dresses the document in the world being played.
const root = document.documentElement;
root.dataset.experience = experience;
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', world.chrome);
if (world.logo !== 'billiard-logo') {
  // Each world flies its own wordmark wherever the club's would hang.
  for (const logo of document.querySelectorAll<HTMLImageElement>('img[src*="-logo."]')) {
    logo.src = logo.getAttribute('src')!.replace(/[\w-]+-logo\./, world.logo + '.');
  }
}

// Every chip, mark and name slot that says which world this is: the lobby header, the match HUD, the game menu,
// the town picker and Settings. Names go in in English; the page's translator does the rest.
dressWorldChips(experience);

// Every world brings its own colour themes (the first is its default, unless its default background comes with
// another one) and remembers its own choice.
// While a season runs it is offered first, as one more theme: picking any other takes the costume off.
const theme = document.querySelector<HTMLSelectElement>('#theme')!;
const storageKey = worldKey('3dbilliard-theme');
const fallback = startingTheme(experience) ?? world.themes[0].value;
const seasonal = 'season';
theme.replaceChildren(
  ...(season ? [new Option(season.name, seasonal)] : []),
  ...world.themes.map(({ value, name }) => new Option(name, value)),
);

function applyTheme(value: string) {
  const dressed = Boolean(season) && value === seasonal;
  theme.value = dressed ? seasonal : world.themes.some(option => option.value === value) ? value : fallback;
  root.dataset.theme = dressed ? season!.base : theme.value;
  if (dressed) root.dataset.season = season!.id;
  else delete root.dataset.season;
}

let saved: string | null = null;
try { saved = localStorage.getItem(storageKey); } catch {}
applyTheme(seasonWorn ? seasonal : saved ?? fallback);

theme.addEventListener('change', () => {
  // A theme picked from the list may change with the next background again; choosePanelColour pins its own afterwards.
  try { localStorage.removeItem(worldKey('cue-panel-colour')); } catch {}
  applyTheme(theme.value);
  try {
    if (theme.value !== seasonal) localStorage.setItem(storageKey, theme.value);
    // The season's greeting and cloth follow the costume from the next screen on.
    if (season) localStorage.setItem(seasonKey, theme.value === seasonal ? 'on' : 'off');
  } catch {
    // Theme changes still apply when browser storage is unavailable.
  }
});

export {};
