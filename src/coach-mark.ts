// Puts the first-run coach and the one-time rule cards on screen: one small bubble over the table, with
// an arrow at the control it is about. What to show is decided in coach.ts; main.ts reports what the
// player did (aimed, shot, opened spin) and, once a frame, what the table looks like.
import {
  coachMessage, coachNext, coachShows, coachSteps, foulReason, markRuleSeen, placeBubble, queueRule, readCoach, readSeenRules,
  saveCoach, type Box, type CoachEvent, type CoachScene, type Rule, type ShotControl,
} from './coach';
import { t } from './i18n';
import type { Groups } from './pool-rules';

export interface CoachFrame extends CoachScene {
  game: 'pool' | 'nineball' | 'snooker';
  /** Challenges and the Daily Table have their own rules and no rule cards. */
  challenge: boolean;
  versusComputer: boolean;
  finished: boolean;
  /** The player at the table has the cue ball in hand after a foul. */
  ballInHand: boolean;
  /** The eight is on and its pocket has to be called. */
  callEight: boolean;
  cueBallPocketed: boolean;
  firstContact?: number;
  targets: readonly number[];
  groups: Groups;
  control: ShotControl;
}

interface CoachParts {
  element: HTMLElement;
  stroke: HTMLElement;
  tip: HTMLElement;
  footer: HTMLElement;
  /** The cue ball on screen, in page pixels. */
  cueBall: () => { x: number; y: number } | undefined;
  name: (seat: number) => string;
}

export function installCoach({ element, stroke, tip, footer, cueBall, name }: CoachParts) {
  const label = element.querySelector<HTMLElement>('.coach-step')!;
  const message = element.querySelector<HTMLElement>('.coach-text')!;
  const button = element.querySelector<HTMLButtonElement>('.coach-dismiss')!;
  let progress = readCoach();
  const seen = readSeenRules();
  let queue: Rule[] = [];
  const details = new Map<Rule, string>();
  let card: { rule: Rule; text: string } | undefined;
  // Gestures only teach while coaching is possible here: never online, never in TV mode.
  let enabled = false;
  let spaceUser = false;
  let humanShot = false;
  let scratched = false;
  let wasMoving = false;
  let hadGroups: boolean | undefined;
  let shown = '';
  let placed = '';

  function advance(event: CoachEvent) {
    if (!enabled || progress.step === 'done') return;
    const next = coachNext(progress, event);
    if (next.step === progress.step && next.shots === progress.shots) return;
    progress = next;
    saveCoach(progress);
  }
  function enqueue(rule: Rule, detail?: string) {
    if (seen.includes(rule) || queue.includes(rule)) return;
    queue = queueRule(queue, seen, rule);
    if (detail) details.set(rule, detail);
  }
  function ruleText(rule: Rule) {
    switch (rule) {
      case 'ball-in-hand': return t('Ball in hand: drag the cue ball anywhere, then aim');
      case 'call-eight': return t('Call the 8-ball: choose its pocket before you shoot. Pot it there to win.');
      case 'nine-ball': return t('Always strike the lowest-numbered ball first. Potting the 9-ball legally wins the game.');
      case 'snooker': return t('Alternate between reds and colours until all reds are potted, then clear the colours from yellow to black.');
      default: return details.get(rule) ?? '';
    }
  }
  // Ball in hand and the called eight are about the player's own shot; the rest can be read while the opponent lines up.
  const ready = (rule: Rule, frame: CoachFrame) => rule === 'ball-in-hand' ? frame.ballInHand && frame.canAct
    : rule === 'call-eight' ? frame.callEight && frame.canAct : true;
  function hide() {
    if (!element.hidden) element.hidden = true;
    shown = placed = '';
  }
  button.onclick = () => {
    if (card) card = undefined;
    else advance('dismiss');
    hide();
  };

  function anchorBox(target: HTMLElement): Box | undefined {
    const rect = target.getBoundingClientRect();
    return rect.width && rect.height ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : undefined;
  }
  function place(anchor: Box | undefined, vertical: boolean) {
    const view = { width: window.innerWidth, height: window.innerHeight };
    let floor = 16;
    const dock = footer.getBoundingClientRect();
    // A card that points at nothing stands just above a console docked along the bottom.
    if (!anchor && dock.width > dock.height && dock.top > view.height / 2) floor = view.height - dock.top + 12;
    // A key on a side rail (the console docked upright) gets the bubble beside the rail, towards the table.
    const beside = Boolean(anchor) && !vertical && dock.height > dock.width;
    const spot = placeBubble(anchor, { width: element.offsetWidth, height: element.offsetHeight }, view, { floor, vertical, beside });
    const key = [spot.side, Math.round(spot.left), Math.round(spot.top), Math.round(spot.arrow)].join();
    if (key === placed) return;
    placed = key;
    element.dataset.side = spot.side;
    element.style.left = Math.round(spot.left) + 'px';
    element.style.top = Math.round(spot.top) + 'px';
    element.style.setProperty('--coach-arrow', Math.round(spot.arrow) + 'px');
  }
  function show(kind: 'coach' | 'rule', heading: string, text: string) {
    const key = kind + heading + text + document.documentElement.lang;
    if (key !== shown) {
      shown = key;
      placed = '';
      element.dataset.kind = kind;
      label.textContent = heading;
      message.textContent = text;
      button.textContent = t('Got it');
    }
    element.hidden = false;
  }

  return {
    /** The player changed the aim by hand. */
    aimed() { advance('aim'); },
    /** A shot was struck; `human` when a person at this device took it. */
    shot(human: boolean) {
      humanShot = human;
      scratched = false;
      // The player's own next shot puts a rule card away; the opponent's only hides it while the balls run.
      if (human) {
        card = undefined;
        advance('shot');
      }
    },
    spinOpened() { advance('spin'); },
    frame(frame: CoachFrame) {
      enabled = frame.enabled;
      if (frame.control === 'space') spaceUser = true;
      if (frame.moving && frame.cueBallPocketed) scratched = true;
      if (frame.enabled && !frame.challenge) {
        // A human's foul, read when the balls stop: the game has just handed the cue ball to the other side.
        if (wasMoving && !frame.moving && humanShot && frame.ballInHand && !frame.finished) {
          enqueue('foul', foulReason({ scratch: scratched, firstContact: frame.firstContact, targets: frame.targets, snooker: frame.game === 'snooker' }));
        }
        const groups = frame.game === 'pool' && frame.groups.some(Boolean);
        if (hadGroups === false && groups && frame.groups[0]) {
          const solids = frame.groups[0] === 'Solids' ? 0 : 1;
          enqueue('groups', frame.versusComputer
            ? t(solids === 0 ? 'You are on solids (1–7): pot them all, then the 8-ball.' : 'You are on stripes (9–15): pot them all, then the 8-ball.')
            : t('{solids} is on solids (1–7), {stripes} on stripes (9–15). Clear your group, then pot the 8-ball.', { solids: name(solids), stripes: name(1 - solids) }));
        }
        hadGroups = groups;
        // A group card still waiting when the rack ends would name the old rack's groups: drop it.
        if (!groups || frame.finished) queue = queue.filter(entry => entry !== 'groups');
        if (frame.game === 'nineball') enqueue('nine-ball');
        if (frame.game === 'snooker') enqueue('snooker');
        if (frame.ballInHand && frame.canAct) enqueue('ball-in-hand');
        if (frame.callEight && frame.canAct) enqueue('call-eight');
      }
      if (!frame.moving) { humanShot = false; scratched = false; }
      wasMoving = frame.moving;
      // A finished match puts its card away, so it never returns over the next rack out of context.
      if (!frame.enabled || frame.finished) card = undefined;
      if (!frame.enabled) { hide(); return; }
      // Rule cards wait for the balls to stop and never cover a dialog, a replay or the result.
      const quiet = !frame.moving && !frame.blocked && !frame.finished;
      if (!card && quiet && !frame.challenge) {
        const rule = queue.find(entry => ready(entry, frame));
        if (rule) {
          queue = queue.filter(entry => entry !== rule);
          card = { rule, text: ruleText(rule) };
          seen.push(rule);
          markRuleSeen(rule);
        }
      }
      if (card && quiet) {
        show('rule', t('Good to know'), card.text);
        place(undefined, false);
      } else if (coachShows(progress, frame) && progress.step !== 'done') {
        const step = progress.step;
        const control = spaceUser ? 'space' : frame.control;
        show('coach', t('Tip {step} of {count}', { step: coachSteps.indexOf(step) + 1, count: coachSteps.length }), coachMessage(step, control));
        const ball = step === 'aim' ? cueBall() : undefined;
        place(step === 'aim' ? ball && { left: ball.x - 20, top: ball.y - 44, width: 40, height: 64 } : anchorBox(step === 'spin' ? tip : stroke), step === 'aim');
      } else hide();
    },
  };
}
