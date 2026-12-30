// The player's profile: their card in every world (player-card.ts), the Google account, and their name and picture.
// It opens from the world gate and the lobby ([data-open-profile]), and to its fields from a card's own Edit key
// ([data-edit-profile]). From the lobby it leads on to the Trophy Room of the world being played.
import { navigateTvRemote } from './app-settings';
import { avatarMarkup, onAvatarChange, playerAvatar, renderAvatarChoices } from './player-avatars';
import { worldStanding } from './career';
import { accountAvailable, installAccountCard, onAccountChange, refreshAccount, type AccountState } from './cloud-save';
import { experience, experiences, type Experience } from './experience';
import { translate } from './i18n';
import { trophyDoor } from './open-trophies';
import { playerCard, said } from './player-card';
import { worldMark } from './world-mark';
import { worlds } from './worlds';

/** The name online opponents see, too: online.ts reads and keeps the same one. */
const nameKey = 'billiard-player-name';
const unnamed = 'Player';

function savedName() {
  try { return localStorage.getItem(nameKey)?.trim() || unnamed; } catch { return unnamed; }
}

/** How far the player has come in a world: what its door on the gate says. */
export function standingIn(world: Experience) {
  const { cleared, coins, rank } = worldStanding(world);
  return cleared || coins
    ? translate('{rank} · {cleared} games cleared · {coins} coins', { rank: said(world, rank), cleared, coins })
    : translate('A fresh start');
}

let account: AccountState = { signedIn: false };

/** Writes who is playing wherever the page says it: the gate's key and every player card. */
export function showPlayer() {
  const own = savedName();
  // A player who never typed a name goes by the one on their Google account.
  const name = own !== unnamed ? own : account.account?.name || translate(unnamed);
  for (const slot of document.querySelectorAll<HTMLElement>('[data-player-name]')) slot.textContent = name;
  const line = document.querySelector<HTMLElement>('#gateProfileLine');
  if (line) line.textContent = translate(account.signedIn ? 'Signed in' : 'Your profile');
  const picture = account.account?.picture;
  for (const portrait of document.querySelectorAll<HTMLElement>('[data-player-portrait]')) {
    if (picture) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = picture;
      portrait.replaceChildren(image);
    } else portrait.innerHTML = avatarMarkup(playerAvatar(0));
  }
}

export function installPlayerProfile() {
  const dialog = document.querySelector<HTMLDialogElement>('#playerProfile')!;
  const input = dialog.querySelector<HTMLInputElement>('#playerProfileName')!;
  const tabs = dialog.querySelector<HTMLElement>('#playerProfileWorlds')!;
  const slot = dialog.querySelector<HTMLElement>('#playerProfileCard')!;
  const fields = dialog.querySelector<HTMLElement>('#playerProfileFields')!;
  const card = dialog.querySelector<HTMLElement>('#playerAccount')!;
  const trophies = dialog.querySelector<HTMLButtonElement>('#playerTrophies')!;
  /** Opened from the card in the Trophy Room itself: no key back to where you are. */
  let fromTrophies = false;
  const gateSignIn = document.querySelector<HTMLButtonElement>('#gateSignIn')!;
  const { translateLabels } = renderAvatarChoices(dialog.querySelector<HTMLElement>('#playerProfileAvatars')!, () => 0);

  function saveName() {
    const name = input.value.trim().slice(0, 24) || unnamed;
    if (name === savedName()) return;
    try { localStorage.setItem(nameKey, name); } catch {}
    // Over a match the online profile is already running: it takes the new name the way it takes its own.
    const online = document.querySelector<HTMLInputElement>('#profileName');
    if (online) {
      online.value = name;
      online.dispatchEvent(new Event('change'));
    }
    showPlayer();
  }

  /** Lays down the card of one world; its key is the one pressed in. */
  function showWorld(id: Experience) {
    slot.replaceChildren(playerCard(id));
    for (const tab of tabs.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab.dataset.profileWorld === id));
    showFields(!fields.hidden);
    trophies.hidden = fromTrophies || id !== experience || !trophyDoor();
    showPlayer();
  }

  /** The name and picture stay folded away until the card's Edit key asks for them. */
  function showFields(shown: boolean) {
    fields.hidden = !shown;
    const edit = slot.querySelector('[data-edit-profile]');
    edit?.removeAttribute('aria-haspopup');
    edit?.setAttribute('aria-controls', fields.id);
    edit?.setAttribute('aria-expanded', String(shown));
  }

  function drawTabs() {
    tabs.replaceChildren(...experiences.map(id => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'ui-button';
      tab.dataset.profileWorld = id;
      const mark = document.createElement('span');
      mark.className = 'world-chip__mark';
      mark.dataset.worldMark = id;
      mark.setAttribute('aria-hidden', 'true');
      mark.append(worldMark(id));
      const name = document.createElement('span');
      name.textContent = translate(worlds[id].name);
      tab.append(mark, name);
      tab.onclick = () => showWorld(id);
      return tab;
    }));
  }

  function open(edit = false) {
    if (dialog.open) return;
    const name = savedName();
    input.value = name === unnamed ? '' : name;
    input.placeholder = account.account?.name || translate(unnamed);
    translateLabels();
    drawTabs();
    fields.hidden = !edit;
    fromTrophies = edit;
    showWorld(experience);
    void refreshAccount();
    dialog.showModal();
    if (edit) fields.scrollIntoView({ block: 'nearest' });
  }

  input.onchange = saveName;
  trophies.onclick = () => {
    dialog.close();
    trophyDoor()?.();
  };
  dialog.addEventListener('close', () => { if (!dialog.open) saveName(); });
  // The cards are drawn again on every visit, keys and all, so the page listens for all of them at once.
  document.addEventListener('click', event => {
    const pressed = event.target as Element | null;
    if (pressed?.closest?.('[data-open-profile]')) open();
    if (!pressed?.closest?.('[data-edit-profile]')) return;
    if (!dialog.open) { open(true); return; }
    showFields(fields.hidden);
    if (!fields.hidden) fields.scrollIntoView({ block: 'nearest' });
  });
  onAvatarChange(showPlayer);
  navigateTvRemote(dialog);

  if (accountAvailable()) {
    const signIn = installAccountCard(card);
    onAccountChange(state => {
      account = state;
      gateSignIn.hidden = state.signedIn || !state.known;
      showPlayer();
    });
    // The card in the profile says how the sign-in is going, so the gate's key opens it there.
    gateSignIn.onclick = () => { open(); void signIn(); };
  }
  showPlayer();
}
