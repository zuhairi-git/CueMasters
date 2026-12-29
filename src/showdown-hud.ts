// What a Showdown adds to the match screen: health on both plates, the row of powers, the marked balls and
// the numbers that fly off a hit. The rules live in showdown.ts; this file only shows them.
import { experience } from './experience';
import { t } from './i18n';
import { fullEnergy, heartHeal, lastStand, specialOn, shotPowers, type ShotPower, type ShowdownState, type Special } from './showdown';
import { powerIcon, specialIcon } from './showdown-art';

export const powerNames: Record<ShotPower, string> = { thunder: 'Thunder', magnet: 'Magnet', shockwave: 'Shockwave' };
export const powerTexts: Record<ShotPower, string> = {
  thunder: 'A lightning-fast shot that ploughs through the pack.',
  magnet: 'Every pocket pulls the balls near it.',
  shockwave: 'The first ball you hit sends the others flying.',
};
export const specialNames: Record<Special, string> = { gold: 'Gold ball', heart: 'Heart ball', bomb: 'Bomb ball' };
export const specialText = (kind: Special) => kind === 'gold' ? t('Hits twice as hard.')
  : kind === 'heart' ? t('Gives you {health} health back.', { health: heartHeal }) : t('Explodes when the cue ball hits it.');

/** The marked balls still on the table, in a fixed order. */
export const specialsLeft = (state: ShowdownState, onTable: (ball: number) => boolean) =>
  state.specials.filter(entry => onTable(entry.ball));

function mark(className: string, art: string) {
  const node = document.createElement('span');
  node.className = className;
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = art;
  return node;
}
/** The small picture that says what a marked ball does. */
export const specialMark = (kind: Special, uid: string) => mark('duel-special', specialIcon(kind, uid));

/** The boss's last stand: a shield on the corner of the portrait, so it takes no room. The plate's own label says it in words. */
export function lastStandMark() {
  const shield = mark('duel-stand', '<svg viewBox="0 0 16 16"><path d="M8 1.2 13.6 3v4.6c0 3.4-2.2 5.9-5.6 7.2-3.4-1.3-5.6-3.8-5.6-7.2V3Z" fill="currentColor"/></svg>');
  shield.title = t('Last stand');
  return shield;
}

/** Health and energy along the bottom of a plate. The plate's own label carries the same numbers as text. */
export function healthBar(state: ShowdownState, seat: 0 | 1, shown: number) {
  const bars = document.createElement('span');
  bars.className = 'duel-bars';
  bars.setAttribute('aria-hidden', 'true');
  const health = document.createElement('i');
  health.className = 'duel-health';
  const share = (value: number) => Math.round(1000 * value / state.full[seat]) / 10 + '%';
  // Plates are rebuilt on every change, so the bar starts where the last one stood and runs to the new value.
  health.style.setProperty('--health', share(shown));
  health.style.setProperty('--lost', share(shown));
  if (shown !== state.health[seat]) requestAnimationFrame(() => health.style.setProperty('--health', share(state.health[seat])));
  if (seat ? lastStand(state) : state.health[seat] <= state.full[seat] * .3) health.dataset.low = '';
  if (seat) {
    // A notch where the boss's last stand begins.
    const line = document.createElement('span');
    line.className = 'duel-line';
    health.append(line);
  }
  const energy = document.createElement('i');
  energy.className = 'duel-energy';
  energy.style.setProperty('--energy', state.energy[seat] + '%');
  if (state.energy[seat] >= fullEnergy) energy.dataset.full = '';
  // The figure beside the bars is the energy; the health stands on the plate itself.
  const figure = document.createElement('b');
  figure.textContent = state.energy[seat] + '%';
  bars.append(health, energy, figure);
  return bars;
}

/** The player's three powers under one energy gauge. They open together when the gauge is full. */
export function createPowerBar(arm: (power: ShotPower) => void) {
  const element = document.createElement('div');
  element.className = 'game-hud duel-powers';
  element.setAttribute('role', 'group');
  element.hidden = true;
  const gauge = document.createElement('span');
  gauge.className = 'duel-gauge';
  const label = document.createElement('span');
  label.className = 'duel-gauge-label';
  gauge.append(label);
  const buttons = shotPowers.map((power, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-button duel-power';
    button.dataset.power = power;
    button.setAttribute('aria-keyshortcuts', String(index + 1));
    const name = document.createElement('span');
    name.className = 'duel-power-name';
    button.append(mark('duel-power-icon', powerIcon(power, 'bar')), name);
    button.onclick = () => arm(power);
    return { button, name, power };
  });
  element.append(gauge, ...buttons.map(entry => entry.button));
  let shown = '';
  return {
    element,
    /** Draws the row for the player's side of `state`; `playing` is whether a power may be armed right now. */
    update(state: ShowdownState | undefined, playing: boolean) {
      const energy = state?.energy[0] ?? 0, ready = playing && energy >= fullEnergy;
      const armed = playing ? state?.armed : undefined;
      const key = [Boolean(state), energy, ready, armed, document.documentElement.lang].join();
      if (key === shown) return;
      shown = key;
      element.hidden = !state;
      if (!state) return;
      element.setAttribute('aria-label', t('Powers'));
      element.toggleAttribute('data-ready', ready);
      gauge.style.setProperty('--energy', energy + '%');
      label.textContent = energy >= fullEnergy ? t('Pick a power') : t('Energy {percent}%', { percent: energy });
      for (const { button, name, power } of buttons) {
        name.textContent = t(powerNames[power]);
        button.disabled = !ready;
        button.setAttribute('aria-pressed', String(armed === power));
        button.title = t(powerTexts[power]);
        button.setAttribute('aria-label', t(powerNames[power]) + '. ' + t(powerTexts[power]));
      }
    },
  };
}

/** Chips on the marked balls for the 3D view; the table seen from above paints its own. */
export function createSpecialMarks() {
  const element = document.createElement('div');
  element.className = 'duel-marks';
  element.setAttribute('aria-hidden', 'true');
  element.hidden = true;
  document.body.append(element);
  let key = '';
  return (state: ShowdownState | undefined, place: (ball: number) => { x: number; y: number } | undefined, onTable: (ball: number) => boolean) => {
    const left = state ? specialsLeft(state, onTable) : [];
    if (element.hidden !== !left.length) element.hidden = !left.length;
    if (!left.length) return;
    const now = left.map(entry => entry.kind + entry.ball).join();
    if (now !== key) { key = now; element.replaceChildren(...left.map(entry => specialMark(entry.kind, 'mark'))); }
    left.forEach((entry, index) => {
      const at = place(entry.ball), chip = element.children[index] as HTMLElement;
      chip.hidden = !at;
      if (at) chip.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
    });
  };
}

/** What a ball is worth, in words, for lists and labels. */
export const ballWorth = (state: ShowdownState, ball: number) => {
  const kind = specialOn(state, ball);
  return kind ? t(specialNames[kind]) + '. ' + specialText(kind) : t('Ball {number}', { number: ball });
};
/** Neon Arcade adds no motion of its own. */
export const quietWorld = experience === 'neon';
