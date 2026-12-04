// Game feel shared by every screen: keys that go down the instant they are touched, a click and a
// tick for each press, counters that roll up, and the guards that stop the page behaving like a
// document while you play.
import { gameAudio, type UiSound } from './audio';
import { soundPreference } from './app-settings';
import { haptic } from './touch-feel';
import type { GraphicsLevel } from './graphics-quality';

const menuSoundKey = 'cue-master-menu-sounds';
const pressable = 'button, summary, select, [role="button"], .ui-check';
// The shot controls have their own sounds and are dragged, not pressed.
const silent = '#stroke, #tip, #spinBall, #fineAim';
const goingBack = '.modal-close, #modeBack, #closeGameMenu, .toast-dismiss, #dismissPocketPicker, [value="close"], [value="cancel"]';
const committing = '.ui-button--primary, .mode-card, button.selection-card, .home-action, #resumeMatch, #matchIntro';

export const menuSoundsEnabled = () => gameAudio.uiEnabled;
export function setMenuSounds(on: boolean) {
  gameAudio.uiEnabled = on;
  try { localStorage.setItem(menuSoundKey, on ? 'on' : 'off'); } catch {}
}

/** Low graphics also drops the menu textures and drifting dust; the stylesheet reads this. */
export function setGraphicsFeel(level: GraphicsLevel) {
  document.documentElement.dataset.fx = level === 'Low' ? 'low' : 'full';
}

function pressTarget(target: EventTarget | null) {
  const element = target instanceof Element ? target.closest<HTMLElement>(pressable) : null;
  return element && !element.matches(':disabled, [aria-disabled="true"]') ? element : null;
}

function pressSound(element: Element): UiSound {
  return element.matches(goingBack) ? 'back' : element.matches(committing) ? 'confirm' : 'tap';
}

export function installFeel() {
  try { gameAudio.uiEnabled = localStorage.getItem(menuSoundKey) !== 'off'; } catch {}
  gameAudio.configure(soundPreference.enabled, soundPreference.volume);

  let pressed: HTMLElement | undefined;
  const release = () => {
    pressed?.classList.remove('is-pressed');
    pressed = undefined;
  };
  document.addEventListener('pointerdown', event => {
    // Browsers only allow sound after a touch, so every press also wakes the audio.
    void gameAudio.unlock();
    release();
    const element = pressTarget(event.target);
    if (!element || element.matches(silent) || element instanceof HTMLSelectElement) return;
    pressed = element;
    element.classList.add('is-pressed');
  }, { capture: true, passive: true });
  for (const type of ['pointerup', 'pointercancel', 'dragstart', 'blur'] as const) {
    window.addEventListener(type, release, { capture: true, passive: true });
  }
  document.addEventListener('pointerout', event => {
    if (pressed && event.target instanceof Node && pressed.contains(event.target)
      && !(event.relatedTarget instanceof Node && pressed.contains(event.relatedTarget))) release();
  }, { capture: true, passive: true });

  document.addEventListener('click', event => {
    const element = pressTarget(event.target);
    if (!element || element.matches(silent)) return;
    gameAudio.ui(pressSound(element));
    haptic('tap');
  }, { capture: true });

  // At the table the page must not zoom, select or open a menu under the player's fingers.
  const atTable = (target: EventTarget | null) => target instanceof Element
    && Boolean(target.closest('main, .game-hud, .match-intro, .game-notice'))
    && !target.closest('input, textarea, select');
  document.addEventListener('gesturestart', event => { if (atTable(event.target)) event.preventDefault(); });
  document.addEventListener('contextmenu', event => { if (atTable(event.target)) event.preventDefault(); });
  document.addEventListener('selectstart', event => { if (atTable(event.target)) event.preventDefault(); });
}

/** Rolls a number up to its new value, the way a scoreboard does. */
export function countUp(output: HTMLElement, from: number, to: number, duration = 900) {
  const show = (value: number) => { output.textContent = '+' + Math.round(value).toLocaleString(document.documentElement.lang || 'en'); };
  const holder = output.parentElement;
  if (to <= from || matchMedia('(prefers-reduced-motion: reduce)').matches) { show(to - from); return; }
  const started = performance.now();
  holder?.classList.add('is-counting');
  gameAudio.ui('coin');
  const frame = (now: number) => {
    const progress = Math.min(1, (now - started) / duration);
    show((to - from) * (1 - (1 - progress) ** 3));
    if (progress < 1 && output.isConnected) requestAnimationFrame(frame);
    else holder?.classList.remove('is-counting');
  };
  requestAnimationFrame(frame);
}

/** Keeps the screen on during a match where the browser allows it, and takes the lock back after a visit to another app. */
export function keepScreenAwake(playing: () => boolean) {
  const wakeLock = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ released: boolean; release(): Promise<void> }> } }).wakeLock;
  if (!wakeLock) return;
  let lock: { released: boolean; release(): Promise<void> } | undefined;
  const update = async () => {
    try {
      if (playing() && !document.hidden) {
        if (!lock || lock.released) lock = await wakeLock.request('screen');
      } else if (lock && !lock.released) await lock.release();
    } catch { /* Low battery or a browser that refuses: the game plays on. */ }
  };
  document.addEventListener('visibilitychange', () => { void update(); });
  document.addEventListener('pointerdown', () => { void update(); }, { passive: true });
  void update();
}
