import { avatarArt, avatarId, members, parseAvatar, robotAvatar, skinTones } from './avatar-art';
import { experience } from './experience';
import { t } from './i18n';
import type { Use } from './people/contract';
import { marked } from './people/roster';

export { rivalAvatar, robotAvatar } from './avatar-art';

// A player's portrait is two choices: which club member they are, and their skin tone.
interface Portrait { member: number; tone: number }
const selections: Portrait[] = [{ member: 0, tone: 1 }, { member: 1, tone: 2 }];
const memberKey = (seat: number) => 'billiard-player-' + (seat + 1) + '-avatar';
const toneKey = (seat: number) => 'billiard-player-' + (seat + 1) + '-tone';
const listeners = new Set<() => void>();

for (const seat of [0, 1]) {
  try {
    // A portrait saved before skin tones existed comes back as its nearest member, in the tone it was drawn with.
    const saved = parseAvatar(localStorage.getItem(memberKey(seat)) ?? '');
    if (saved) selections[seat] = saved;
    const tone = Number(localStorage.getItem(toneKey(seat)) ?? '') - 1;
    if (Number.isInteger(tone) && skinTones[tone]) selections[seat].tone = tone;
  } catch {}
}

function changed(seat: number) {
  try {
    localStorage.setItem(memberKey(seat), 'member-' + (selections[seat].member + 1));
    localStorage.setItem(toneKey(seat), String(selections[seat].tone + 1));
  } catch {}
  for (const listener of listeners) listener();
}

/** The portrait id a seat wears, tone included. */
export function playerAvatar(seat: number) {
  return avatarId(selections[seat].member, selections[seat].tone);
}

export function setPlayerAvatar(seat: number, id: string) {
  const picked = parseAvatar(id);
  if (!picked || !selections[seat]) return;
  selections[seat] = { member: picked.member, tone: selections[seat].tone };
  changed(seat);
}

export function playerTone(seat: number) {
  return selections[seat].tone;
}

export function setPlayerTone(seat: number, tone: number) {
  if (!skinTones[tone] || !selections[seat]) return;
  selections[seat] = { member: selections[seat].member, tone };
  changed(seat);
}

export function onAvatarChange(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Populate a portrait picker for the seat returned by `getSeat`, synced across all pickers:
 * a row of skin tones above the grid of club members, who are all shown in the chosen tone.
 */
export function renderAvatarChoices(container: HTMLElement, getSeat: () => number) {
  const toneRow = document.createElement('div');
  toneRow.className = 'tone-row';
  toneRow.setAttribute('role', 'group');
  const toneLabel = document.createElement('span');
  toneLabel.className = 'tone-label';
  const swatches = document.createElement('span');
  swatches.className = 'tone-swatches';
  const toneButtons = skinTones.map((tone, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tone-swatch';
    button.style.setProperty('--tone', tone.skin);
    button.style.setProperty('--tone-shade', tone.shade);
    button.onclick = () => setPlayerTone(getSeat(), index);
    return button;
  });
  swatches.append(...toneButtons);
  toneRow.append(toneLabel, swatches);

  const buttons = members.map((_, member) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'avatar-choice';
    button.onclick = () => setPlayerAvatar(getSeat(), 'member-' + (member + 1));
    return button;
  });
  // Two dozen faces are real work, and most pickers sit in dialogs that stay shut: one is drawn when it shows.
  let drawnTone = -1, onShow = !('IntersectionObserver' in globalThis);
  function syncPressed() {
    const current = selections[getSeat()] ?? selections[0];
    if (onShow && drawnTone !== current.tone) {
      drawnTone = current.tone;
      buttons.forEach((button, member) => { button.innerHTML = avatarMarkup(avatarId(member, drawnTone)); });
    }
    buttons.forEach((button, member) => button.setAttribute('aria-pressed', String(member === current.member)));
    toneButtons.forEach((button, tone) => button.setAttribute('aria-pressed', String(tone === current.tone)));
  }
  function translateLabels() {
    const heading = t('Skin tone');
    toneLabel.textContent = heading;
    toneRow.setAttribute('aria-label', heading);
    toneButtons.forEach((button, index) => {
      const label = t('Skin tone {number} of {total}', { number: index + 1, total: skinTones.length });
      button.title = label;
      button.setAttribute('aria-label', label);
    });
    buttons.forEach((button, member) => {
      const label = t(members[member].name);
      button.title = label;
      button.setAttribute('aria-label', label);
    });
  }
  container.replaceChildren(...buttons);
  container.before(toneRow);
  onAvatarChange(syncPressed);
  if (!onShow) new IntersectionObserver(entries => { onShow = entries[entries.length - 1].isIntersecting; syncPressed(); }).observe(container);
  syncPressed();
  translateLabels();
  return { syncPressed, translateLabels };
}

export function installAvatarPicker(onPrimaryAvatarChange: () => void) {
  const seat = document.querySelector<HTMLSelectElement>('#avatarSeat')!;
  const choices = document.querySelector<HTMLElement>('#avatarChoices')!;
  const { syncPressed, translateLabels } = renderAvatarChoices(choices, () => seat.selectedIndex);
  onAvatarChange(onPrimaryAvatarChange);
  seat.onchange = syncPressed;
  onPrimaryAvatarChange();
  return translateLabels;
}

let paints: HTMLElement | undefined;
/**
 * Moves a portrait's gradients to a corner of the page of no size. The same face hangs in several places,
 * some of them closed dialogs, and a gradient inside a hidden svg paints nothing anywhere else: kept here
 * they always work, are held once, and the same id still gives the same markup.
 */
function pourPaint(art: string) {
  return art.replace(/<defs>.*?<\/defs>/s, defs => {
    if (!paints) {
      paints = document.createElement('div');
      paints.setAttribute('aria-hidden', 'true');
      paints.style.position = 'absolute';
      document.querySelector('body')!.append(paints);
    }
    const pot = document.createElement('div');
    pot.innerHTML = `<svg width="0" height="0" focusable="false" style="position:absolute">${defs}</svg>`;
    paints.append(pot);
    return '';
  });
}

const hung = new Map<string, string>();
/** An animated portrait; a small one asks for the 'face'. The wrapper clips it to a circle and is hidden from assistive tech. */
export function avatarMarkup(id: string, use: Use = 'avatar') {
  let markup = hung.get(id);
  if (!markup) hung.set(id, markup = `<span class="avatar-illustration" aria-hidden="true">${pourPaint(avatarArt(id))}</span>`);
  if (experience === 'cartoon') return markup;
  const who = parseAvatar(id);
  return who || id === robotAvatar ? marked(markup, who ? avatarId(who.member, who.tone) : id, use) : markup;
}
