// How the game answers the hand: short vibration cues and how far the cue must be pulled back.
// Both are optional comforts. Vibration does nothing where the browser has no Vibration API
// (iOS Safari) or the player has turned it off.

export type Haptic = 'tap' | 'shot' | 'pot' | 'foul' | 'win';
export type PullSensitivity = 'relaxed' | 'standard' | 'quick';

const hapticsKey = 'cue-master-haptics';
const pullKey = 'cue-master-pull';

/** Pixels of drag for a full-power shot. A longer pull gives finer control of soft shots. */
export const pullDistances: Record<PullSensitivity, number> = { relaxed: 150, standard: 110, quick: 78 };

/** Milliseconds: buzz, pause, buzz… A harder shot buzzes a little longer. */
export function hapticPattern(kind: Haptic, strength = 1): number[] {
  const power = Math.min(1, Math.max(0, Number.isFinite(strength) ? strength : 0));
  switch (kind) {
    case 'tap': return [8];
    case 'shot': return [Math.round(12 + 28 * power)];
    case 'pot': return [18, 40, 26];
    case 'foul': return [60, 50, 60];
    case 'win': return [30, 60, 30, 60, 90];
  }
}

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch {}
}

/** A first finger comes down only when no other touches the screen: a hold that is still remembered then was let go unheard. */
export const firstFinger = ({ pointerType, isPrimary }: Pick<PointerEvent, 'pointerType' | 'isPrimary'>) => pointerType === 'touch' && isPrimary;

let hapticsOn = read(hapticsKey) !== 'off';
export const hapticsSupported = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
export const hapticsEnabled = () => hapticsOn;
export function setHaptics(on: boolean) {
  hapticsOn = on;
  write(hapticsKey, on ? 'on' : 'off');
}
export function haptic(kind: Haptic, strength = 1) {
  if (!hapticsOn || !hapticsSupported() || document.hidden) return;
  try { navigator.vibrate(hapticPattern(kind, strength)); } catch {}
}

export const isPullSensitivity = (value: unknown): value is PullSensitivity =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(pullDistances, value);
let pull: PullSensitivity = (saved => isPullSensitivity(saved) ? saved : 'standard')(read(pullKey));
export const pullSensitivity = () => pull;
export function setPullSensitivity(value: unknown) {
  pull = isPullSensitivity(value) ? value : 'standard';
  write(pullKey, pull);
}
export const pullDistance = () => pullDistances[pull];
/** Which quarter of the shot bar a pull has reached, from 1 to 4: the hand feels a tick at each. */
export const pullZone = (pull: number) => Math.min(4, 1 + Math.floor(Math.max(0, pull) * 4));
