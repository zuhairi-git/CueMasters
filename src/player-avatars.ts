import { avatarArt, avatarId, everyone, members, parseAvatar, robotAvatar, skinTones, unworn } from './avatar-art';
import { experience } from './experience';
import { t } from './i18n';
import type { Use } from './people/contract';
import { marked } from './people/roster';
import { mayWear, onWardrobeChange, ownedFigures, wornBy } from './wardrobe';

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

onWardrobeChange(() => { for (const listener of listeners) listener(); });

/** The portrait id a seat wears, tone and outfit included. A figure that is no longer the player's gives way to the member the seat began with. */
export function playerAvatar(seat: number) {
  const { member, tone } = selections[seat], shown = mayWear(member) ? member : seat;
  return avatarId(shown, tone, wornBy(shown));
}

export function setPlayerAvatar(seat: number, id: string) {
  const picked = parseAvatar(id);
  if (!picked || !selections[seat] || !mayWear(picked.member)) return;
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

  const make = (member: number) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'avatar-choice';
    button.onclick = () => setPlayerAvatar(getSeat(), 'member-' + (member + 1));
    return button;
  };
  /** The club, and whoever else is the player's: they are added when they are bought. */
  const shown = members.map((_, member) => member), buttons = shown.map(make);
  function admit() {
    const own = ownedFigures();
    for (let member = members.length; member < everyone.length; member++) {
      const at = shown.indexOf(member);
      if (own.has(member) && at < 0) { const button = make(member); shown.push(member); buttons.push(button); container.append(button); drawnFor = ''; }
      if (!own.has(member) && at >= 0) { buttons[at].remove(); shown.splice(at, 1); buttons.splice(at, 1); }
    }
  }
  // Two dozen faces are real work, and most pickers sit in dialogs that stay shut: one is drawn when it shows.
  let drawnFor = '', onShow = !('IntersectionObserver' in globalThis);
  function syncPressed() {
    const current = selections[getSeat()] ?? selections[0], faces = shown.map(member => avatarId(member, current.tone, wornBy(member)));
    if (onShow && drawnFor !== faces.join()) {
      const before = drawnFor.split(',');
      drawnFor = faces.join();
      buttons.forEach((button, at) => { if (before[at] !== faces[at]) button.innerHTML = avatarMarkup(faces[at]); });
    }
    buttons.forEach((button, at) => button.setAttribute('aria-pressed', String(shown[at] === current.member)));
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
    buttons.forEach((button, at) => {
      const label = t(everyone[shown[at]].name);
      button.title = label;
      button.setAttribute('aria-label', label);
    });
  }
  container.replaceChildren(...buttons);
  container.before(toneRow);
  admit();
  onAvatarChange(() => { admit(); translateLabels(); syncPressed(); });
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
 * they always work, are held once, and the same id still gives the same markup. The corner is the start of the
 * page: whatever comes after the lobby is not drawn while the lobby is up (city-picker.css), these included.
 */
function pourPaint(art: string) {
  return art.replace(/<defs>.*?<\/defs>/s, defs => {
    if (!paints) {
      paints = document.createElement('div');
      paints.setAttribute('aria-hidden', 'true');
      paints.style.position = 'absolute';
      document.querySelector('body')!.prepend(paints);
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
  const markup = drawing(id);
  if (experience === 'cartoon') return markup;
  const who = parseAvatar(id);
  return who || id === robotAvatar ? marked(markup, who ? avatarId(who.member, who.tone, who.wear) : id, use) : markup;
}
/** Somebody of the shop from head to foot. They are sculpted in every world, Toon Town too: there is no flat drawing of a whole outfit. */
export const figureMarkup = (id: string) => marked(drawing(id), id, 'figure');
function drawing(id: string) {
  // The drawing knows no outfits; only the sculpture that takes its place does.
  const bare = unworn(id);
  let markup = hung.get(bare);
  if (!markup) hung.set(bare, markup = `<span class="avatar-illustration" aria-hidden="true">${pourPaint(avatarArt(bare))}</span>`);
  return markup;
}
