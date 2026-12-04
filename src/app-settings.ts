import { installLanguagePicker, t } from './i18n';
import { isTvBrowser } from './tv-detection';
import { remoteKey } from './tv-controls';
import { navigateTvDialog } from './tv-dialogs';
import { avatarMarkup, installAvatarPicker, playerAvatar } from './player-avatars';
import { savePagePanel } from './page-state';
import { gameAudio, soundStyles, type SoundStyle } from './audio';
import { resolveGraphics } from './graphics-quality';
import { menuSoundsEnabled, setGraphicsFeel, setMenuSounds } from './feel';
import { haptic, hapticsEnabled, hapticsSupported, pullSensitivity, setHaptics, setPullSensitivity } from './touch-feel';

const tvKey = 'billiard-tv';
const soundKey = '3dbilliard-sound';
const graphicsKey = 'billiard-graphics';
const backgroundKey = 'billiard-home-background';
let tvChoice: 'on' | 'off' | null = null;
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

  const renderBackgroundName = installHomeBackground(dialog);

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
    tvToggle.textContent = t(tvEnabled ? 'TV on' : 'TV off');
    tvToggle.setAttribute('aria-pressed', String(tvEnabled));
    soundToggle.textContent = t(soundPreference.enabled ? 'Sound on' : 'Sound off');
    soundToggle.setAttribute('aria-pressed', String(soundPreference.enabled));
    volumeLabel.value = volume.value + '%';
    soundPreview.disabled = !soundPreference.enabled;
    // Phones whose vibration motor the browser cannot reach (every iPhone) say so instead of offering a dead switch.
    const canBuzz = hapticsSupported();
    hapticsToggle.disabled = !canBuzz;
    hapticsToggle.textContent = t(!canBuzz ? 'Not available' : hapticsEnabled() ? 'Vibration on' : 'Vibration off');
    hapticsToggle.setAttribute('aria-pressed', String(canBuzz && hapticsEnabled()));
    menuSoundToggle.textContent = t(menuSoundsEnabled() ? 'Clicks on' : 'Clicks off');
    menuSoundToggle.setAttribute('aria-pressed', String(menuSoundsEnabled()));
    menuSoundToggle.disabled = !soundPreference.enabled;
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
    translateAvatars?.();
  });
  const appSettingsAvatar = document.querySelector<HTMLElement>('#appSettingsAvatar');
  translateAvatars = installAvatarPicker(() => {
    const markup = avatarMarkup(playerAvatar(0));
    open.innerHTML = markup;
    if (appSettingsAvatar) appSettingsAvatar.innerHTML = markup;
  });
  translateAvatars();
  open.onclick = () => {
    dialog.showModal();
    savePagePanel('app-settings');
  };
  dialog.addEventListener('close', () => {
    if (!dialog.open) savePagePanel(undefined);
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
  installSettingsRemote(dialog);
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

  try {
    const saved = localStorage.getItem(backgroundKey);
    const choice = choices.find(button => button.dataset.backgroundChoice === saved);
    if (choice) apply(choice);
  } catch {}

  for (const choice of choices) {
    choice.onclick = () => {
      apply(choice);
      try { localStorage.setItem(backgroundKey, backdrop.dataset.background!); } catch {}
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
  installSettingsRemote(dialog);
  return renderName;
}

function installSettingsRemote(dialog: HTMLDialogElement) {
  dialog.addEventListener('keydown', event => {
    if (tvPreference() !== 'on' && !isTvBrowser(navigator.userAgent)) return;
    const key = remoteKey(event.key, event.keyCode);
    if (!key) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat || (key !== 'ok' && key !== 'back')) navigateTvDialog(dialog, key);
  });
}
