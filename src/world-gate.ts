// The world gate: where a player chooses between the four worlds, and the way back to it from the lobby,
// the settings and a match.
import { experience, experienceChosen, isExperience, rememberExperience, type Experience } from './experience';
import { seasonOn, worlds } from './worlds';
import { refreshAccount } from './cloud-save';
import { translate } from './i18n';
import { remoteKey } from './tv-controls';
import { stepDoor, worldMark, type DoorKey } from './world-mark';
import { worldKey } from './experience';
import { said } from './player-card';
import { showPlayer, standingIn } from './player-profile';

/** An unfinished match saved in a world, in any of its games: the door says it is waiting. */
function savedMatchIn(world: Experience) {
  return ['pool', 'nineball', 'snooker'].some(game => {
    try {
      const saved = JSON.parse(localStorage.getItem(worldKey('cue-master-session-' + game, world)) ?? 'null');
      return Boolean(saved?.state && !saved.state.finished);
    } catch { return false; }
  });
}

const stillMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True while the gate covers the page: a match underneath holds its clocks, its computer and its keys. */
export function isWorldGateOpen() {
  const gate = document.querySelector<HTMLElement>('#worldGate');
  return Boolean(gate && !gate.hidden);
}

/** Leaves for another world: its loading screen closes over this one, then the page starts again inside it. */
function travel(to: Experience) {
  const confirm = document.querySelector<HTMLElement>('#worldGateConfirm');
  if (confirm) confirm.hidden = true;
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
  window.setTimeout(() => location.reload(), stillMotion() ? 0 : 460);
}

export interface WorldGateOptions {
  /**
   * Set when the gate opens over a match: `save` keeps or clears the match before the page reloads in another
   * world, and `confirm` asks the player first (a match in progress that will wait for them).
   */
  leaving?: { save: () => void | Promise<void>; confirm: boolean };
  /** Where focus goes back to if the player stays. */
  returnFocus?: HTMLElement;
}

/**
 * Opens the gate over the page. Resolves once the player decides to stay in the world they are in;
 * choosing another one reloads the game inside it, so the promise never settles.
 */
export function openWorldGate(options: WorldGateOptions = {}) {
  return new Promise<void>(stay => {
    const gate = document.querySelector<HTMLElement>('#worldGate')!;
    const track = gate.querySelector<HTMLElement>('.world-gate__doors')!;
    const doors = [...track.querySelectorAll<HTMLButtonElement>('.world-door')];
    const dots = gate.querySelector<HTMLElement>('.world-gate__dots');
    const steps = [...gate.querySelectorAll<HTMLButtonElement>('.world-gate__step')];
    const closeButton = gate.querySelector<HTMLButtonElement>('#worldGateClose');
    const confirm = gate.querySelector<HTMLElement>('#worldGateConfirm')!;
    const go = confirm.querySelector<HTMLButtonElement>('#worldGateGo')!;
    const keep = confirm.querySelector<HTMLButtonElement>('#worldGateStay')!;
    const returning = experienceChosen();
    const before = options.returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : undefined);
    const smooth = (): ScrollBehavior => stillMotion() ? 'auto' : 'smooth';
    let chosen: HTMLButtonElement | undefined;
    /** The door the keys were last on: where they come back to from the player's own keys above. */
    let lastDoor: HTMLButtonElement | undefined;

    function centre(door: HTMLButtonElement, behavior: ScrollBehavior = smooth()) {
      door.scrollIntoView({ inline: 'center', block: 'nearest', behavior });
      door.focus({ preventScroll: true });
    }
    /** The door nearest the middle of the track. */
    function centredIndex() {
      const box = track.getBoundingClientRect();
      const middle = box.left + box.width / 2;
      let best = 0, distance = Infinity;
      doors.forEach((door, index) => {
        const rect = door.getBoundingClientRect();
        const away = Math.abs(rect.left + rect.width / 2 - middle);
        if (away < distance) { distance = away; best = index; }
      });
      return best;
    }
    function showCentred() {
      const index = centredIndex();
      for (const step of steps) step.disabled = Number(step.dataset.step) < 0 ? index === 0 : index === doors.length - 1;
      dots?.querySelectorAll<HTMLElement>('.world-gate__dot').forEach((dot, at) => dot.setAttribute('aria-current', String(at === index)));
      // Only the door nearest the middle stands forward, even when its neighbours are mostly in view.
      doors.forEach((door, at) => door.toggleAttribute('data-centred', at === index));
    }

    for (const door of doors) {
      const id = door.dataset.world;
      if (!isExperience(id)) continue;
      const here = returning && id === experience;
      door.querySelector<HTMLElement>('.world-door__name')!.textContent = translate(worlds[id].name);
      door.querySelector<HTMLElement>('.world-door__text')!.textContent = translate(worlds[id].tagline);
      const tag = door.querySelector<HTMLElement>('.world-door__here')!;
      tag.textContent = translate('You are here');
      tag.hidden = !here;
      // A match left unfinished in that world waits for the player: the door says so.
      let saved = door.querySelector<HTMLElement>('.world-door__saved');
      if (!saved) {
        saved = document.createElement('span');
        saved.className = 'world-door__saved';
        saved.id = id + 'DoorSaved';
        tag.after(saved);
        door.setAttribute('aria-describedby', (door.getAttribute('aria-describedby') ?? '') + ' ' + saved.id);
      }
      saved.textContent = translate('Saved match waiting');
      saved.hidden = !savedMatchIn(id);
      const live = seasonOn(worlds[id], new Date());
      const season = door.querySelector<HTMLElement>('.world-door__season');
      if (season) {
        season.textContent = live ? translate('Season live: {season}', { season: translate(live.season.name) }) : '';
        season.hidden = !live;
      }
      const progress = door.querySelector<HTMLElement>('.world-door__progress')!;
      progress.textContent = standingIn(id);
      door.querySelector<HTMLElement>('.world-door__cta')!.textContent = translate(here ? 'Keep playing' : door.dataset.cta ?? 'Enter');
      door.toggleAttribute('data-here', here);
      door.onfocus = () => { lastDoor = door; };
      door.onclick = () => {
        if (id === experience && returning) { close(); return; }
        if (options.leaving?.confirm && id !== experience) { ask(door, id); return; }
        if (!rememberExperience(id) && id !== experience) {
          // Without storage the choice cannot outlive the reload: say so instead of doing nothing.
          progress.textContent = translate('Could not save your choice. Check that storage is allowed.');
          return;
        }
        if (id === experience) close();
        else void depart(id, progress);
      };
    }

    /** Leaving a match for another world: one more question, in the colours of the world being chosen. */
    function ask(door: HTMLButtonElement, id: Experience) {
      chosen = door;
      confirm.dataset.worldMark = id;
      confirm.querySelector<HTMLElement>('#worldGateConfirmTitle')!.textContent = translate('Leave this match for {world}?', { world: translate(worlds[id].name) });
      confirm.querySelector<HTMLElement>('#worldGateConfirmText')!.textContent = translate('Your match here is saved and waits for you.');
      go.textContent = translate('Save and switch');
      keep.textContent = translate('Stay here');
      gate.dataset.confirming = '';
      if (closeButton) closeButton.hidden = true;
      confirm.hidden = false;
      go.focus();
      go.onclick = () => {
        if (!rememberExperience(id)) {
          unask();
          door.querySelector<HTMLElement>('.world-door__progress')!.textContent = translate('Could not save your choice. Check that storage is allowed.');
          return;
        }
        void depart(id, door.querySelector<HTMLElement>('.world-door__progress')!, unask);
      };
      keep.onclick = unask;
    }
    /**
     * Keeps or clears the match (an online table tells the server first), then travels. If that fails the
     * player stays here, in this world, and the door says why.
     */
    let departing = false;
    async function depart(id: Experience, progress: HTMLElement, onFail?: () => void) {
      if (departing) return;
      departing = true;
      try {
        await options.leaving?.save();
      } catch {
        departing = false;
        rememberExperience(experience);
        onFail?.();
        progress.textContent = translate('Could not reach the online game. Try again to switch worlds.');
        return;
      }
      travel(id);
    }
    function unask() {
      confirm.hidden = true;
      delete gate.dataset.confirming;
      if (closeButton) closeButton.hidden = !returning;
      chosen?.focus({ preventScroll: true });
      chosen = undefined;
    }

    // One dot per door, wearing that world's mark: a pointer shortcut, so it stays out of the tab order.
    dots?.replaceChildren(...doors.map(door => {
      const id = door.dataset.world;
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'world-gate__dot';
      dot.tabIndex = -1;
      if (isExperience(id)) {
        dot.dataset.worldMark = id;
        dot.append(worldMark(id));
      }
      dot.toggleAttribute('data-here', door.hasAttribute('data-here'));
      dot.onclick = () => centre(door);
      return dot;
    }));

    for (const step of steps) step.onclick = () => {
      const to = stepDoor(centredIndex(), Number(step.dataset.step) < 0 ? 'left' : 'right', doors.length);
      centre(doors[to]);
    };

    // A mouse wheel turns the carousel a card at a time, when there is anything to turn.
    let lastWheel = 0;
    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || track.scrollWidth <= track.clientWidth + 1) return;
      event.preventDefault();
      if (event.timeStamp - lastWheel < 250) return;
      lastWheel = event.timeStamp;
      centre(doors[stepDoor(centredIndex(), event.deltaY < 0 ? 'left' : 'right', doors.length)]);
    }
    track.addEventListener('wheel', onWheel, { passive: false });

    let pending = 0;
    function onScroll() {
      if (pending) return;
      pending = requestAnimationFrame(() => { pending = 0; showCentred(); });
    }
    track.addEventListener('scroll', onScroll, { passive: true });

    // The card in the middle of the track stands forward; the others sit back. The observer only says when to look
    // again (a resize or a layout change moves the doors without a scroll); showCentred picks the door.
    let watcher: IntersectionObserver | undefined;
    if ('IntersectionObserver' in window) {
      watcher = new IntersectionObserver(() => showCentred(), { root: track, threshold: [0, .6, 1] });
      for (const door of doors) watcher.observe(door);
    }

    // Everything behind the gate is out of reach while it is open: the lobby, or a match and its HUD. Dialogs are
    // not behind it: the profile, and the question which saved progress to keep, open over the gate.
    const silenced = [...document.body.children].filter((element): element is HTMLElement =>
      element instanceof HTMLElement && element !== gate && element.id !== 'cueLoader' && element.tagName !== 'DIALOG' && !element.inert);
    for (const element of silenced) element.inert = true;

    function close() {
      gate.hidden = true;
      gate.onkeydown = null;
      confirm.hidden = true;
      delete gate.dataset.confirming;
      track.removeEventListener('wheel', onWheel);
      track.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(pending);
      watcher?.disconnect();
      for (const door of doors) door.removeAttribute('data-centred');
      for (const element of silenced) element.inert = false;
      before?.focus();
      stay();
    }
    if (closeButton) {
      closeButton.hidden = !returning;
      closeButton.onclick = close;
    }

    gate.onkeydown = event => {
      // Nothing under the gate hears a key while it is open, the match's shortcuts included.
      event.stopPropagation();
      const named = event.key === 'Home' ? 'home' : event.key === 'End' ? 'end' : undefined;
      const key = named ?? (event.key === 'Escape' ? 'back' : remoteKey(event.key, event.keyCode));
      if (!key) return;
      if (!confirm.hidden) {
        if (key === 'back') { event.preventDefault(); unask(); }
        else if (key === 'ok') {
          event.preventDefault();
          if (!event.repeat && document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
        } else if (key !== 'home' && key !== 'end') {
          event.preventDefault();
          (document.activeElement === go ? keep : go).focus();
        }
        return;
      }
      event.preventDefault();
      if (key === 'back') {
        // Backing out keeps the player where they are; a first visit still has to pick a door.
        if (returning) close();
      } else if (key === 'ok') {
        if (!event.repeat && document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
      } else {
        // The player's own keys sit above the doors: up reaches them, down goes back.
        const own = [...gate.querySelectorAll<HTMLButtonElement>('.world-gate__player button')].filter(button => button.getClientRects().length);
        const mine = own.indexOf(document.activeElement as HTMLButtonElement);
        if (mine < 0 && key === 'up' && own.length) { own[0].focus(); return; }
        if (mine >= 0 && (key === 'left' || key === 'right')) { own[stepDoor(mine, key, own.length)].focus(); return; }
        if (mine >= 0 && key === 'down') { centre(lastDoor ?? doors[centredIndex()]); return; }
        if (mine >= 0 && key === 'up') return;
        const at = doors.indexOf(document.activeElement as HTMLButtonElement);
        centre(doors[stepDoor(at < 0 ? centredIndex() : at, key as DoorKey, doors.length)]);
      }
    };

    confirm.hidden = true;
    delete gate.dataset.confirming;
    showPlayer();
    void refreshAccount();
    gate.hidden = false;
    // A returning player starts on the world they are in, first visits on the first world.
    centre(doors.find(door => door.dataset.world === experience && returning) ?? doors[0], 'auto');
    showCentred();
  });
}
