import { experience, worldKey } from './experience';
import { world } from './worlds';

// Runs before anything else: dresses the document in the world being played.
const root = document.documentElement;
root.dataset.experience = experience;
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', world.chrome);
if (world.art === 'toon') {
  // Toon Town flies its own wordmark wherever the club's would hang.
  for (const logo of document.querySelectorAll<HTMLImageElement>('img[src*="billiard-logo"]')) {
    logo.src = logo.getAttribute('src')!.replace('billiard-logo', 'toon-logo');
  }
}

const worldRow = document.querySelector<HTMLElement>('#worldRowName');
if (worldRow) worldRow.textContent = world.name;

// Every world brings its own colour themes (the first is its default) and remembers its own choice.
const theme = document.querySelector<HTMLSelectElement>('#theme')!;
const storageKey = worldKey('3dbilliard-theme');
const fallback = world.themes[0].value;
theme.replaceChildren(...world.themes.map(({ value, name }) => new Option(name, value)));

function applyTheme(value: string) {
  theme.value = world.themes.some(option => option.value === value) ? value : fallback;
  root.dataset.theme = theme.value;
}

try {
  applyTheme(localStorage.getItem(storageKey) ?? fallback);
} catch {
  applyTheme(fallback);
}

theme.addEventListener('change', () => {
  applyTheme(theme.value);
  try {
    localStorage.setItem(storageKey, theme.value);
  } catch {
    // Theme changes still apply when browser storage is unavailable.
  }
});

export {};
