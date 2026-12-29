import { installLanguagePicker, t } from './i18n';
import { isTvBrowser } from './tv-detection';
import { remoteKey } from './tv-controls';
import { navigateTvDialog } from './tv-dialogs';
import { avatarMarkup, installAvatarPicker, playerAvatar } from './player-avatars';
import { savePagePanel } from './page-state';
import { gameAudio, soundStyles, type SoundStyle } from './audio';
import { resolveGraphics } from './graphics-quality';
import { installSettingsTabs, setSwitch } from './settings-tabs';
import { menuSoundsEnabled, setGraphicsFeel, setMenuSounds } from './feel';
import { haptic, hapticsEnabled, hapticsSupported, pullSensitivity, setHaptics, setPullSensitivity } from './touch-feel';
import { experience } from './experience';
import { backdropLook, backdrops, chooseBackdrop, choosePanel, choosePanelColour, panelColours, panels, savedBackdrop, savedPanel, savedPanelColour } from './lobby-backdrop';
import { swatches } from './swatches';

const tvKey = 'billiard-tv';
const soundKey = '3dbilliard-sound';
const graphicsKey = 'billiard-graphics';
const backgroundKey = 'billiard-home-background';
let tvChoice: 'on' | 'off' | null = null;
/** Opens Settings; set up by installAppSettings. From a match, pass the dialog it opens over. */
let openSettingsSheet: ((parent?: HTMLDialogElement, trigger?: HTMLElement) => void) | undefined;
export function openAppSettings(parent?: HTMLDialogElement, trigger?: HTMLElement) {
  openSettingsSheet?.(parent, trigger);
}
export const soundPreference: { enabled: boolean; volume: number; style: SoundStyle } = { enabled: true, volume: 0.45, style: 'studio' };

export function saveSoundPreference() {
  try { localStorage.setItem(soundKey, JSON.stringify(soundPreference)); } catch {}
}

export function tvPreference() {
  return tvChoice;
}

export function setTvPreference(enabled: boolean, persist = true) {
  tvChoice = enabled ? 'on' : 'off';
  if (persist) {
    try { localStorage.setItem(tvKey, tvChoice); } catch {}
  }
}

export function installAppSettings() {
  const dialog = document.querySelector<HTMLDialogElement>('#appSettings')!;
  const open = document.querySelector<HTMLButtonElement>('#openAppSettings')!;
  const tvToggle = document.querySelector<HTMLButtonElement>('#tvToggle')!;
  const soundToggle = document.querySelector<HTMLButtonElement>('#soundToggle')!;
  const volume = document.querySelector<HTMLInputElement>('#volume')!;
  const volumeLabel = document.querySelector<HTMLOutputElement>('#volumeLabel')!;
  const soundStyle = document.querySelector<HTMLSelectElement>('#soundStyle')!;
  const soundPreview = document.querySelector<HTMLButtonElement>('#soundPreview')!;
  const graphics = document.querySelector<HTMLSelectElement>('#quality')!;
  const hapticsToggle = document.querySelector<HTMLButtonElement>('#hapticsToggle')!;
  const pullSelect = document.querySelector<HTMLSelectElement>('#pullSensitivity')!;
  const menuSoundToggle = document.querySelector<HTMLButtonElement>('#menuSoundToggle')!;
  const hapticsDescription = document.querySelector<HTMLElement>('#hapticsDescription')!;
  const qualityAuto = document.querySelector<HTMLElement>('#qualityAuto')!;
  const status = document.querySelector<HTMLElement>('#appSettingsStatus')!;
  const reset = document.querySelector<HTMLButtonElement>('#appSettingsReset')!;

  const renderBackgroundName = installHomeBackground(dialog);
  const renderRoom = installRoomChoices();

  try {
    const saved = localStorage.getItem(tvKey);
    if (saved === 'on' || saved === 'off') tvChoice = saved;
  } catch {}
  try {
    const saved = JSON.parse(localStorage.getItem(soundKey) ?? 'null');
    if (saved && typeof saved.enabled === 'boolean' && Number.isFinite(saved.volume)) {
      soundPreference.enabled = saved.enabled;
      volume.value = String(Math.max(0, Math.min(100, saved.volume * 100)));
      if (soundStyles.includes(saved.style)) soundPreference.style = saved.style;
    }
  } catch {}
  soundPreference.volume = Number(volume.value) / 100;
  soundStyle.value = soundPreference.style;
  try {
    const saved = localStorage.getItem(graphicsKey);
    if (saved && [...graphics.options].some(option => option.value === saved)) graphics.value = saved;
  } catch {}
  setGraphicsFeel(resolveGraphics(graphics.value));
  pullSelect.value = pullSensitivity();

  function render() {
    const tvEnabled = tvPreference() === 'on';
    setSwitch(tvToggle, tvEnabled);
    setSwitch(soundToggle, soundPreference.enabled);
    volumeLabel.value = volume.value + '%';
    soundPreview.disabled = !soundPreference.enabled;
    // Phones whose vibration motor the browser cannot reach (every iPhone) say so instead of offering a dead switch.
    const canBuzz = hapticsSupported();
    setSwitch(hapticsToggle, hapticsEnabled(), !canBuzz);
    hapticsDescription.textContent = canBuzz ? t('A short buzz for shots, pots and fouls on phones that support it.') : t('Not available on this device.');
    setSwitch(menuSoundToggle, menuSoundsEnabled(), !soundPreference.enabled);
    qualityAuto.textContent = graphics.value === 'Auto' ? t('Auto is using {level} on this device.', { level: t(resolveGraphics('Auto')) }) : '';
  }

  function saveSound() {
    soundPreference.volume = Number(volume.value) / 100;
    saveSoundPreference();
    gameAudio.configure(soundPreference.enabled, soundPreference.volume);
    render();
  }

  // Capture static translations before generating avatar labels.
  let translateAvatars: (() => void) | undefined;
  installLanguagePicker(() => {
    render();
    renderBackgroundName();
    renderRoom();
    translateAvatars?.();
  });
  const appSettingsAvatar = document.querySelector<HTMLElement>('#appSettingsAvatar');
  translateAvatars = installAvatarPicker(() => {
    const homePortrait = document.querySelector<HTMLElement>('#homePortrait');
    if (homePortrait) homePortrait.innerHTML = avatarMarkup(playerAvatar(0));
    if (appSettingsAvatar) appSettingsAvatar.innerHTML = avatarMarkup(playerAvatar(0), 'face');
  });
  translateAvatars();
  const restoreTab = installSettingsTabs(dialog, 'billiard-settings-tab-app', () => tvPreference() === 'on' || isTvBrowser(navigator.userAgent));
  // Opened over a match's game settings, the sheet leaves out what only the lobby can change (world,
  // background) and is not remembered as the page's panel: a reload returns to the match.
  let parentDialog: HTMLDialogElement | undefined;
  let returnFocus: HTMLElement | undefined;
  openSettingsSheet = (parent, trigger) => {
    if (dialog.open) return;
    parentDialog = parent;
    returnFocus = trigger;
    status.textContent = '';
    if (parent) {
      dialog.dataset.context = 'match';
      parent.classList.add('modal-parent');
      parent.setAttribute('inert', '');
      dialog.classList.add('modal-child');
    } else {
      delete dialog.dataset.context;
      dialog.classList.remove('modal-child');
    }
    render();
    renderRoom();
    dialog.showModal();
    restoreTab();
    if (!parent) savePagePanel('app-settings');
  };
  open.onclick = () => openAppSettings();
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (parentDialog) {
      parentDialog.classList.remove('modal-parent');
      parentDialog.removeAttribute('inert');
      if (parentDialog.open) returnFocus?.focus();
    } else savePagePanel(undefined);
    parentDialog = undefined;
    returnFocus = undefined;
  });
  tvToggle.onclick = () => {
    setTvPreference(tvPreference() !== 'on');
    render();
  };
  soundToggle.onclick = () => {
    soundPreference.enabled = !soundPreference.enabled;
    saveSound();
  };
  volume.oninput = saveSound;
  soundStyle.onchange = () => {
    soundPreference.style = soundStyle.value === 'classic' ? 'classic' : 'studio';
    gameAudio.setStyle(soundPreference.style);
    const atTable = document.querySelector<HTMLSelectElement>('#gameSoundStyle');
    if (atTable) atTable.value = soundPreference.style;
    saveSound();
  };
  soundPreview.onclick = () => {
    gameAudio.configure(soundPreference.enabled, soundPreference.volume);
    gameAudio.setStyle(soundPreference.style);
    void gameAudio.preview();
  };
  graphics.onchange = () => {
    try { localStorage.setItem(graphicsKey, graphics.value); } catch {}
    setGraphicsFeel(resolveGraphics(graphics.value));
    render();
  };
  hapticsToggle.onclick = () => {
    setHaptics(!hapticsEnabled());
    haptic('pot');
    render();
  };
  pullSelect.onchange = () => setPullSensitivity(pullSelect.value);
  menuSoundToggle.onclick = () => {
    setMenuSounds(!menuSoundsEnabled());
    render();
  };
  // Back to how a fresh install sounds and feels. Language, avatar, world, theme and TV are the
  // player's identity and setup, not tuning, so they stay.
  reset.onclick = () => {
    soundPreference.enabled = true;
    soundPreference.style = 'studio';
    soundStyle.value = 'studio';
    gameAudio.setStyle('studio');
    const atTable = document.querySelector<HTMLSelectElement>('#gameSoundStyle');
    if (atTable) atTable.value = 'studio';
    volume.value = '45';
    saveSound();
    graphics.value = 'Auto';
    graphics.onchange?.(new Event('change'));
    setHaptics(true);
    pullSelect.value = 'standard';
    setPullSensitivity('standard');
    setMenuSounds(true);
    render();
    status.textContent = t('Settings reset');
  };
  navigateTvRemote(dialog);
}

/**
 * The look of the world being played: its lobby background (the club has its own dialog for that, with more to
 * set) and, in the club, the wood of its panels and their colour. This is the only place they are chosen.
 */
function installRoomChoices() {
  const row = (id: string, shown: boolean, buttons: () => HTMLElement[]) => {
    const field = document.querySelector<HTMLElement>(id)!;
    field.hidden = !shown;
    if (shown) field.querySelector('.world-gate__swatches')!.replaceChildren(...buttons());
  };
  const material = panels[experience];
  const draw = () => {
    row('#lobbyBackdropField', experience !== 'premium', () => swatches(backdrops[experience], savedBackdrop(experience),
      option => backdropLook(experience, option.id), option => chooseBackdrop(experience, option.id)));
    row('#panelField', Boolean(material), () => swatches(material!, savedPanel(experience),
      option => ({ className: 'panel-swatch', data: { panel: option.id, tone: savedPanelColour(experience) } }),
      option => {
        choosePanel(experience, option.id);
        for (const preview of document.querySelectorAll<HTMLElement>('#panelColourField .panel-swatch')) preview.dataset.panel = option.id;
      }));
    row('#panelColourField', Boolean(material), () => swatches(panelColours, savedPanelColour(experience),
      option => ({ className: 'panel-swatch', data: { panel: savedPanel(experience)!, tone: option.id } }),
      option => choosePanelColour(experience, option.id)));
  };
  // The Theme list, a new background and the colour row all change the same thing: the previews follow in place.
  document.querySelector<HTMLSelectElement>('#theme')!.addEventListener('change', () => {
    const colour = savedPanelColour(experience);
    for (const preview of document.querySelectorAll<HTMLElement>('#panelField .panel-swatch')) preview.dataset.tone = colour;
    document.querySelectorAll('#panelColourField button').forEach((button, index) =>
      button.setAttribute('aria-pressed', String(panelColours[index].id === colour)));
  });
  draw();
  return draw;
}

function installHomeBackground(settings: HTMLDialogElement) {
  const dialog = document.querySelector<HTMLDialogElement>('#homeBackgroundSettings')!;
  const open = document.querySelector<HTMLButtonElement>('#openHomeBackground')!;
  const currentName = document.querySelector<HTMLElement>('#currentHomeBackground')!;
  const backdrop = document.querySelector<HTMLElement>('.home-backdrop')!;
  const screenOptions = dialog.querySelectorAll<HTMLInputElement>('[data-background-screen]');
  const choices = [...dialog.querySelectorAll<HTMLButtonElement>('[data-background-choice]')];
  let selected = choices[0];

  function renderName() {
    currentName.textContent = selected.querySelector('.background-name')!.textContent;
  }

  function apply(choice: HTMLButtonElement) {
    selected = choice;
    backdrop.dataset.background = choice.dataset.backgroundChoice!;
    for (const button of choices) button.setAttribute('aria-pressed', String(button === choice));
    renderName();
  }

  // The background on the page and the one marked here stay in step (lobby-backdrop.ts).
  const show = (id: string) => { const choice = choices.find(button => button.dataset.backgroundChoice === id); if (choice) apply(choice); };
  show(savedBackdrop('premium'));
  window.addEventListener('cue-home-background', event => show((event as CustomEvent<string>).detail));

  for (const choice of choices) {
    choice.onclick = () => {
      apply(choice);
      chooseBackdrop('premium', choice.dataset.backgroundChoice!);
    };
  }
  for (const option of screenOptions) {
    const screen = option.dataset.backgroundScreen!;
    const key = backgroundKey + '-' + screen;
    const attribute = 'data-hide-background-' + screen;
    const updateScreen = () => {
      if (option.checked) backdrop.removeAttribute(attribute);
      else backdrop.setAttribute(attribute, '');
    };
    try { option.checked = localStorage.getItem(key) !== 'off'; } catch {}
    updateScreen();
    option.onchange = () => {
      updateScreen();
      try { localStorage.setItem(key, option.checked ? 'on' : 'off'); } catch {}
    };
  }
  open.onclick = () => {
    dialog.showModal();
    savePagePanel('background-settings');
    settings.classList.add('modal-parent');
    settings.setAttribute('inert', '');
    selected.focus();
  };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (settings.open) savePagePanel('app-settings');
    settings.classList.remove('modal-parent');
    settings.removeAttribute('inert');
    if (settings.open) open.focus();
  });
  navigateTvRemote(dialog);
  return renderName;
}

/** On a TV the remote walks a dialog's controls. */
export function navigateTvRemote(dialog: HTMLDialogElement) {
  dialog.addEventListener('keydown', event => {
    if (tvPreference() !== 'on' && !isTvBrowser(navigator.userAgent)) return;
    const key = remoteKey(event.key, event.keyCode);
    if (!key) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat || (key !== 'ok' && key !== 'back')) navigateTvDialog(dialog, key);
  });
}
