// Each world's mark: one shape per world, coloured from the world's own door tokens in gate.css, so a world is
// told apart by its shape as well as its colour. Nothing here touches the page until a function is called.
import { experiences, type Experience } from './experience';
import { worlds } from './worlds';

const glyph: Record<Experience, string> = {
  // The Grand Club: a rail diamond.
  premium: '<path d="M12 2.6 21.4 12 12 21.4 2.6 12z"/>',
  // Toon Town: a shiny ball.
  cartoon: '<circle cx="12" cy="12" r="9"/><circle class="world-mark__shine" cx="9" cy="8.6" r="2.6"/>',
  // Neon Arcade: a lit ring, drawn in light only.
  neon: '<circle class="world-mark__ring" cx="12" cy="12" r="7.6"/>',
  // Pro Arena: the rack triangle.
  arena: '<path d="M2.8 19.6h18.4L12 3.6z"/>',
};

/** Every world that has a mark, in the order of `experiences`. */
export const markedWorlds = experiences.filter(id => id in glyph);

/** The world's mark as SVG markup. Its colours come only from CSS (`--plate` and `--mark-edge`). */
export function worldMarkMarkup(id: Experience) {
  return '<svg class="world-mark" data-mark="' + id + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + glyph[id] + '</svg>';
}

/** The world's mark as an element. */
export function worldMark(id: Experience): SVGSVGElement {
  const holder = document.createElement('span');
  holder.innerHTML = worldMarkMarkup(id);
  return holder.firstElementChild as SVGSVGElement;
}

/**
 * Dresses every world chip on the page in the world `id`: the chip takes the world's tokens through
 * `data-world-mark`, its mark slot gets the world's shape and its name slot the world's name. Names go in
 * in English; the page's translator turns them into the player's language like any other text.
 */
export function dressWorldChips(id: Experience, root: ParentNode = document) {
  const name = worlds[id].name;
  for (const chip of root.querySelectorAll<HTMLElement>('[data-world-chip]')) {
    chip.dataset.worldMark = id;
    for (const slot of chip.querySelectorAll<HTMLElement>('.world-chip__mark')) slot.replaceChildren(worldMark(id));
    for (const slot of chip.querySelectorAll<HTMLElement>('.world-chip__name')) slot.textContent = name;
  }
  // Marks and names that sit outside a chip: the settings row, the lobby's switch link, the game menu.
  for (const slot of root.querySelectorAll<HTMLElement>('[data-world-chip-mark]')) {
    slot.dataset.worldMark = id;
    slot.replaceChildren(worldMark(id));
  }
  for (const slot of root.querySelectorAll<HTMLElement>('[data-world-chip-name]')) slot.textContent = name;
}

export type DoorKey = 'left' | 'right' | 'up' | 'down' | 'home' | 'end';

/** The door a key moves to on the gate. The row has ends, so it never wraps round. */
export function stepDoor(index: number, key: DoorKey, count: number) {
  if (count <= 0) return 0;
  const from = Math.min(Math.max(Number.isFinite(index) ? index : 0, 0), count - 1);
  if (key === 'home') return 0;
  if (key === 'end') return count - 1;
  const to = from + (key === 'left' || key === 'up' ? -1 : 1);
  return Math.min(Math.max(to, 0), count - 1);
}
