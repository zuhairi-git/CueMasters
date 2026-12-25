// The magic wand on the shot console and the tray of spells it opens. The rules live in magic.ts; this file only
// shows them and passes on what the player picks.
import { t } from './i18n';
import { fullSparks, spells, type MagicState, type Spell } from './magic';
import { spellIcon } from './showdown-art';

export const spellNames: Record<Spell, string> = { aim: 'Magic aim', crystal: 'Crystal ball', magnet: 'Magnet' };
export const spellTexts: Record<Spell, string> = {
  aim: 'Lines up the best pot. A star on the bar marks the power.',
  crystal: 'Shows where every ball will roll.',
  magnet: 'Every pocket pulls the balls near it.',
};

function picture(spell: Spell | 'wand') {
  const node = document.createElement('span');
  node.className = 'magic-icon';
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = spellIcon(spell, 'magic');
  return node;
}

/** The wand and its tray, to stand beside the shot bar. `cast` is called with the spell the player picks. */
export function createMagicWand(cast: (spell: Spell) => void) {
  const wand = document.createElement('button');
  wand.type = 'button';
  wand.id = 'magicWand';
  wand.className = 'ui-button magic-wand';
  wand.hidden = true;
  wand.setAttribute('aria-expanded', 'false');
  wand.setAttribute('aria-controls', 'magicTray');
  wand.setAttribute('aria-keyshortcuts', 'M');
  const pips = document.createElement('span');
  pips.className = 'magic-sparks';
  pips.setAttribute('aria-hidden', 'true');
  const lights = Array.from({ length: fullSparks }, () => document.createElement('i'));
  pips.append(...lights);
  wand.append(picture('wand'), pips);

  const tray = document.createElement('div');
  tray.id = 'magicTray';
  tray.className = 'magic-tray';
  tray.setAttribute('role', 'group');
  tray.hidden = true;
  const note = document.createElement('p');
  note.className = 'magic-note';
  const keys = spells.map(spell => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-button magic-spell';
    button.dataset.spell = spell;
    const name = document.createElement('strong'), text = document.createElement('small');
    button.append(picture(spell), name, text);
    button.onclick = () => { open(false); cast(spell); };
    return { spell, button, name, text };
  });
  tray.append(...keys.map(key => key.button), note);

  function open(on: boolean) {
    if (tray.hidden === !on) return;
    tray.hidden = !on;
    wand.setAttribute('aria-expanded', String(on));
  }
  wand.onclick = () => open(tray.hidden);

  let shown = '', sparksShown: number | undefined;
  return {
    wand, tray, open,
    isOpen: () => !tray.hidden,
    /** Draws the wand for one seat. `ready` is whether that player may cast right now, `busy` that Magic aim is still looking; no state hides the wand. */
    update(state: MagicState | undefined, seat: 0 | 1, ready: boolean, busy = false) {
      const sparks = state?.sparks[seat] ?? 0;
      const key = [Boolean(state), seat, sparks, ready, busy, state?.cast.join('+'), document.documentElement.lang].join();
      if (key === shown) return;
      shown = key;
      wand.hidden = !state;
      if (!ready) open(false);
      if (!state) { sparksShown = undefined; return; }
      const cast = ready ? state.cast : [];
      wand.disabled = !ready;
      wand.toggleAttribute('data-cast', cast.length > 0 || busy);
      wand.setAttribute('aria-busy', String(busy));
      wand.setAttribute('aria-label', t('Magic. Sparks: {count} of {total}', { count: sparks, total: fullSparks }));
      wand.title = t('Magic') + ' · M';
      lights.forEach((light, index) => light.toggleAttribute('data-lit', index < sparks));
      wand.classList.toggle('is-earned', sparksShown !== undefined && sparks > sparksShown);
      sparksShown = sparks;
      tray.setAttribute('aria-label', t('Magic'));
      note.textContent = t('Each spell costs a spark. Pot a ball without magic to earn one.');
      for (const { spell, button, name, text } of keys) {
        const on = cast.includes(spell);
        name.textContent = t(spellNames[spell]);
        text.textContent = t(spellTexts[spell]);
        button.disabled = !ready || on || !sparks || busy && spell === 'aim';
        button.setAttribute('aria-pressed', String(on));
      }
    },
  };
}
