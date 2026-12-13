// The first-run coach and the one-time rule cards: what to teach next, decided from what the player did.
// Pure and DOM-free (tests/coach.test.mjs); src/coach-mark.ts puts it on screen. Both are stored per
// device, not per world, like the control preferences: a player learns to aim once.
import { t } from './i18n';

/** The three coach marks, in order: aim on the cloth, pull the cue, then the spin control. */
export type CoachStep = 'aim' | 'shoot' | 'spin';
export interface CoachProgress { step: CoachStep | 'done'; shots: number }
/** What the player did: aimed, shot, opened the spin dialog, or pressed "Got it". */
export type CoachEvent = 'aim' | 'shot' | 'spin' | 'dismiss';
/** How the cue is pulled back here: the horizontal shot bar, the vertical shot rail, or the Space key. */
export type ShotControl = 'bar' | 'rail' | 'space';

export const coachKey = 'cue-master-coach-v1';
export const coachSteps: readonly CoachStep[] = ['aim', 'shoot', 'spin'];
export const coachStart: CoachProgress = { step: 'aim', shots: 0 };
/** The spin tip steps aside by itself after this many more shots. */
export const spinGraceShots = 2;

/** The coach after the player did something. Doing a gesture completes its step; "Got it" skips the step on screen. */
export function coachNext(progress: CoachProgress, event: CoachEvent): CoachProgress {
  const { step } = progress;
  if (step === 'done') return progress;
  if (event === 'dismiss') return { step: coachSteps[coachSteps.indexOf(step) + 1] ?? 'done', shots: 0 };
  // A shot also proves the player can aim: either way the next thing to learn is spin.
  if (event === 'shot' && step !== 'spin') return { step: 'spin', shots: 0 };
  if (step === 'aim') return event === 'aim' ? { step: 'shoot', shots: 0 } : progress;
  if (step === 'spin') {
    if (event === 'spin') return { step: 'done', shots: 0 };
    if (event === 'shot') return progress.shots + 1 >= spinGraceShots ? { step: 'done', shots: 0 } : { step: 'spin', shots: progress.shots + 1 };
  }
  return progress;
}

export const validCoach = (value: unknown): value is CoachProgress => Boolean(value) && typeof value === 'object'
  && ([...coachSteps, 'done'] as unknown[]).includes((value as CoachProgress).step)
  && Number.isInteger((value as CoachProgress).shots) && (value as CoachProgress).shots >= 0 && (value as CoachProgress).shots < spinGraceShots;

export function readCoach(): CoachProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(coachKey) ?? 'null');
    if (validCoach(saved)) return { step: saved.step, shots: saved.shots };
  } catch {}
  return { ...coachStart };
}
export function saveCoach(progress: CoachProgress) {
  try { localStorage.setItem(coachKey, JSON.stringify(progress)); } catch {}
}

/** What the table looks like to the coach this frame. */
export interface CoachScene {
  /** Off online and in TV mode, which has its own help. */
  enabled: boolean;
  /** A person at this device may shoot now: not the opponent's turn, not a finished match. */
  canAct: boolean;
  /** The cue is striking or balls are rolling. */
  moving: boolean;
  /** A replay, a dialog, the match intro or the result card is up. */
  blocked: boolean;
}
export const sceneOpen = (scene: CoachScene) => scene.enabled && scene.canAct && !scene.moving && !scene.blocked;
export const coachShows = (progress: CoachProgress, scene: CoachScene) => progress.step !== 'done' && sceneOpen(scene);

export function coachMessage(step: CoachStep, control: ShotControl) {
  if (step === 'aim') return t('Drag on the table to aim');
  if (step === 'spin') return t('Tap the cue ball icon to add spin');
  if (control === 'space') return t('Hold Space to pull the cue back, let go to lock the power, then press Space to shoot');
  if (control === 'rail') return t('Pull the cue back: drag down the shot rail and let go to shoot');
  return t('Pull the cue back: drag left along the shot bar and let go to shoot');
}

// ---- One-time rule cards ----
export const rules = ['ball-in-hand', 'foul', 'groups', 'call-eight', 'nine-ball', 'snooker'] as const;
export type Rule = typeof rules[number];
export const rulesKey = 'cue-master-rules-v1';
const isRule = (value: unknown): value is Rule => rules.includes(value as Rule);

export function readSeenRules(): Rule[] {
  try {
    const saved = JSON.parse(localStorage.getItem(rulesKey) ?? '[]');
    if (Array.isArray(saved)) return [...new Set(saved.filter(isRule))];
  } catch {}
  return [];
}
export function markRuleSeen(rule: Rule) {
  const seen = readSeenRules();
  if (seen.includes(rule)) return;
  try { localStorage.setItem(rulesKey, JSON.stringify([...seen, rule])); } catch {}
}

/** Queues a card once: never one the player has already seen on this device, never twice. */
export function queueRule(queue: readonly Rule[], seen: readonly Rule[], rule: Rule): Rule[] {
  return seen.includes(rule) || queue.includes(rule) ? [...queue] : [...queue, rule];
}

/** Why a shot was a foul, from what the game already tracks, and what it costs. */
export function foulReason(shot: { scratch: boolean; firstContact?: number; targets: readonly number[]; snooker: boolean }) {
  const reason = shot.scratch ? t('Foul: the cue ball dropped into a pocket.')
    : shot.firstContact === undefined ? t('Foul: the cue ball did not touch a ball.')
    : shot.targets.length && !shot.targets.includes(shot.firstContact) ? t('Foul: the cue ball hit the wrong ball first.')
    : t('Foul: that shot broke a rule.');
  return reason + ' ' + (shot.snooker ? t('Your opponent scores the penalty points.') : t('Your opponent gets ball in hand.'));
}

// ---- Where the bubble goes ----
export interface Box { left: number; top: number; width: number; height: number }
export type BubbleSide = 'above' | 'below' | 'left' | 'right' | 'free';
export interface Placement { side: BubbleSide; left: number; top: number; arrow: number }

/**
 * Places a bubble of `size` next to `anchor` inside `view`, with its arrow pointing at the anchor. A control
 * low on the screen (the phone console, the desktop dock) gets the bubble above it; one on a side rail gets it
 * beside, towards the table. `vertical` keeps it above or below (a ball on the cloth); `beside` keeps it beside
 * however low the anchor sits (a key on a side rail, so the bubble never covers the rail's other keys). With no
 * anchor the bubble stands centred, `floor` pixels up from the bottom of the view: a card that points at nothing.
 */
export function placeBubble(anchor: Box | undefined, size: { width: number; height: number }, view: { width: number; height: number },
  { gap = 14, margin = 12, floor = margin, vertical = false, beside = false }: { gap?: number; margin?: number; floor?: number; vertical?: boolean; beside?: boolean } = {}): Placement {
  const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(Math.max(low, high), value));
  const left = (value: number) => clamp(value, margin, view.width - size.width - margin);
  const top = (value: number) => clamp(value, margin, view.height - size.height - margin);
  if (!anchor) return { side: 'free', left: left((view.width - size.width) / 2), top: top(view.height - floor - size.height), arrow: 0 };
  const cx = anchor.left + anchor.width / 2;
  const cy = anchor.top + anchor.height / 2;
  const roomAbove = anchor.top - gap - size.height >= margin;
  const roomBelow = anchor.top + anchor.height + gap + size.height <= view.height - margin;
  const arrowAt = (start: number, length: number, point: number) => clamp(point - start, 16, length - 16);
  if (vertical || !beside && cy > view.height * .6) {
    const side = roomAbove || !roomBelow ? 'above' : 'below';
    const x = left(cx - size.width / 2);
    const y = top(side === 'above' ? anchor.top - gap - size.height : anchor.top + anchor.height + gap);
    return { side, left: x, top: y, arrow: arrowAt(x, size.width, cx) };
  }
  const side = cx > view.width / 2 ? 'left' : 'right';
  const x = left(side === 'left' ? anchor.left - gap - size.width : anchor.left + anchor.width + gap);
  const y = top(cy - size.height / 2);
  return { side, left: x, top: y, arrow: arrowAt(y, size.height, cy) };
}
