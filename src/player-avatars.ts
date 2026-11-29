import { avatarArt, avatarLooks } from './avatar-art';
import { t } from './i18n';

export { rivalAvatar, robotAvatar } from './avatar-art';

const illustratedAvatars = avatarLooks.map((_, index) => ({
  id: 'illustrated-' + (index + 1),
  label: 'Avatar {number}',
  number: index + 1,
}));
const selections = ['illustrated-1', 'illustrated-2'];
const storageKey = (seat: number) => 'billiard-player-' + (seat + 1) + '-avatar';
const listeners = new Set<() => void>();

for (const player of [0, 1]) {
  try {
    const saved = localStorage.getItem(storageKey(player));
    if (saved && illustratedAvatars.some(option => option.id === saved)) selections[player] = saved;
  } catch {}
}

export function playerAvatar(seat: number) {
  return selections[seat];
}

export function setPlayerAvatar(seat: number, id: string) {
  if (!illustratedAvatars.some(option => option.id === id)) return;
  selections[seat] = id;
  try { localStorage.setItem(storageKey(seat), id); } catch {}
  for (const listener of listeners) listener();
}

export function onAvatarChange(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Populate an avatar grid for the seat returned by `getSeat`, synced across all pickers. */
export function renderAvatarChoices(container: HTMLElement, getSeat: () => number) {
  const buttons = illustratedAvatars.map(({ id }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'avatar-choice';
    button.innerHTML = avatarMarkup(id);
    button.onclick = () => setPlayerAvatar(getSeat(), id);
    return button;
  });
  function syncPressed() {
    const current = selections[getSeat()];
    buttons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(illustratedAvatars[index].id === current));
    });
  }
  function translateLabels() {
    buttons.forEach((button, index) => {
      const option = illustratedAvatars[index];
      const label = t(option.label, { number: option.number });
      button.title = label;
      button.setAttribute('aria-label', label);
    });
  }
  container.replaceChildren(...buttons);
  onAvatarChange(syncPressed);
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

/** An animated portrait. The wrapper clips it to a circle and is hidden from assistive tech. */
export function avatarMarkup(id: string) {
  return `<span class="avatar-illustration" aria-hidden="true">${avatarArt(id)}</span>`;
}
