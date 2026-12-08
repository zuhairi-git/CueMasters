// The world gate: where a player chooses between the two games, and the way back to it.
import { experience, experienceChosen, isExperience, rememberExperience, type Experience } from './experience';
import { worlds } from './worlds';
import { worldStanding } from './career';
import { translate } from './i18n';
import { remoteKey } from './tv-controls';

/** A string as another world words it, in the player's language. */
const said = (world: Experience, text: string, values?: Record<string, string | number>) =>
  translate(worlds[world].wording[text] ?? text, values);

/** Leaves for another world: its loading screen closes over this one, then the page starts again inside it. */
function travel(to: Experience) {
  const loader = document.querySelector<HTMLElement>('#cueLoader');
  if (loader) {
    loader.dataset.world = to;
    const logo = loader.querySelector<HTMLImageElement>('.cue-loader__logo');
    if (logo) logo.src = logo.getAttribute('src')!.replace(/[\w-]+-logo\./, worlds[to].logo + '.');
    const label = loader.querySelector<HTMLElement>('.cue-loader__label');
    if (label) label.textContent = said(to, 'Setting the table');
    loader.classList.add('cue-loader--leaving');
    loader.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => loader.classList.remove('cue-loader--leaving')));
  }
  // The lobby page being left belongs to the world being left.
  const url = new URL(location.href);
  for (const param of ['circuit', 'game', 'careerCity', 'careerShop', 'table']) url.searchParams.delete(param);
  try { history.replaceState(null, '', url.href); } catch {}
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.setTimeout(() => location.reload(), still ? 0 : 460);
}

/**
 * Opens the gate over the lobby. Resolves once the player decides to stay in the world they are in;
 * choosing the other one reloads the game inside it, so the promise never settles.
 */
export function openWorldGate() {
  return new Promise<void>(stay => {
    const gate = document.querySelector<HTMLElement>('#worldGate')!;
    const lobby = document.querySelector<HTMLElement>('#cityPicker');
    const doors = [...gate.querySelectorAll<HTMLButtonElement>('.world-door')];
    const returning = experienceChosen();
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;

    for (const door of doors) {
      const id = door.dataset.world;
      if (!isExperience(id)) continue;
      const here = returning && id === experience;
      const { cleared, coins, rank } = worldStanding(id);
      const standing = cleared || coins
        ? translate('{rank} · {cleared} games cleared · {coins} coins', { rank: said(id, rank), cleared, coins })
        : translate('A fresh start');
      door.querySelector<HTMLElement>('.world-door__name')!.textContent = translate(worlds[id].name);
      door.querySelector<HTMLElement>('.world-door__text')!.textContent = translate(worlds[id].tagline);
      const tag = door.querySelector<HTMLElement>('.world-door__here')!;
      tag.textContent = translate('You are here');
      tag.hidden = !here;
      door.querySelector<HTMLElement>('.world-door__progress')!.textContent = standing;
      door.querySelector<HTMLElement>('.world-door__cta')!.textContent = translate(here ? 'Keep playing' : door.dataset.cta ?? 'Enter');
      door.toggleAttribute('data-here', here);
      door.onclick = () => {
        if (!rememberExperience(id) && id !== experience) return;
        if (id === experience) close();
        else travel(id);
      };
    }

    function close() {
      gate.hidden = true;
      gate.onkeydown = null;
      lobby?.removeAttribute('inert');
      before?.focus();
      stay();
    }

    gate.onkeydown = event => {
      const key = event.key === 'Escape' ? 'back' : remoteKey(event.key, event.keyCode);
      if (!key) return;
      event.preventDefault();
      event.stopPropagation();
      if (key === 'back') {
        // Backing out keeps the player where they are; a first visit still has to pick a door.
        if (returning) close();
      } else if (key === 'ok') {
        if (!event.repeat && document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
      } else {
        const index = doors.indexOf(document.activeElement as HTMLButtonElement);
        doors[(index + 1) % doors.length].focus();
      }
    };

    lobby?.setAttribute('inert', '');
    gate.hidden = false;
    (doors.find(door => door.dataset.world === experience && returning) ?? doors[0]).focus();
  });
}
