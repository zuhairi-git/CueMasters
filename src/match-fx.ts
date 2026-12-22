// Pure helpers for match effects. Nothing here touches the page at import time, so Node can test it.

export type Urgency = 'none' | 'calm' | 'hurry' | 'urgent';

/** Fraction of the turn left and how pressing it is. No clock: a full, steady ring. */
export function turnRing(clock?: { left: number; total: number }): { fraction: number; urgency: Urgency; key: string } {
  if (!clock || !(clock.total > 0) || !Number.isFinite(clock.left)) return { fraction: 1, urgency: 'none', key: 'none' };
  const fraction = Math.max(0, Math.min(1, clock.left / clock.total));
  const urgency: Urgency = fraction > .5 ? 'calm' : fraction > .2 ? 'hurry' : 'urgent';
  // Round to half a percent so the frame loop writes a style at most ~200 times a turn.
  return { fraction, urgency, key: urgency + Math.round(fraction * 200) };
}

/** Whether a decorative flight may play: never for reduced motion, low effects, a hidden page or the TV table. */
export function shouldAnimate(o: { reduced: boolean; fx?: string; hidden: boolean; tv: boolean }) {
  return !o.reduced && o.fx !== 'low' && !o.hidden && !o.tv;
}

/** Seat whose plate receives a potted ball: the group's owner, else the shooter (open table, 9-ball). */
export function trayOwner(index: number, o: { nineBall: boolean; groups: readonly (string | null | undefined)[]; groupOf: (i: number) => string | null | undefined; turn: number }) {
  if (o.nineBall) return o.turn;
  const group = o.groupOf(index);
  const owner = group ? o.groups.findIndex(owned => owned === group) : -1;
  return owner >= 0 ? owner : o.turn;
}

export type FlightFrame = { transform: string; opacity?: number; offset?: number };

/** Three frames from one screen point to another, along a small upward arc unless `calm`. */
export function flightKeyframes(from: { x: number; y: number }, to: { x: number; y: number }, scaleTo: number, calm: boolean): FlightFrame[] {
  const safe = (n: number) => Number.isFinite(n) ? n : 0;
  const fx = safe(from.x), fy = safe(from.y), tx = safe(to.x), ty = safe(to.y), scale = safe(scaleTo) || 1;
  const lift = calm ? 0 : Math.min(80, Math.hypot(tx - fx, ty - fy) * .25);
  const at = (x: number, y: number, s: number) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${s.toFixed(2)})`;
  return [
    { transform: at(fx, fy, 1.3), opacity: 1 },
    { transform: at((fx + tx) / 2, (fy + ty) / 2 - lift, 1.1), offset: .55 },
    { transform: at(tx, ty, scale), opacity: .9 },
  ];
}

/**
 * A potted ball inside its owner's plate: in over the top edge at the end away from the portrait, down to the
 * portrait's height, then level until it is behind it. It turns as far as it travels and never bounces.
 */
export function rollKeyframes(width: number, to: { x: number; y: number }, size: number): FlightFrame[] {
  const safe = (n: number) => Number.isFinite(n) ? n : 0;
  const tx = safe(to.x), ty = safe(to.y), ball = safe(size) || 1;
  const fromX = tx < safe(width) / 2 ? safe(width) - ball : ball, fromY = -ball / 2;
  const steps = 10;
  return Array.from({ length: steps + 1 }, (_, step) => {
    const travelled = step / steps;
    const x = fromX + (tx - fromX) * travelled;
    const y = fromY + (ty - fromY) * (1 - (1 - Math.min(1, travelled / .4)) ** 2);
    const turn = (x - fromX) / (ball / 2) * 180 / Math.PI;
    return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${turn.toFixed(0)}deg)` };
  });
}

/** How many coins fly to the counter on the result card: more for a bigger purse, never more than 16. */
export function coinCount(coins: number, fx?: string) {
  if (!(coins > 0)) return 0;
  return fx === 'low' ? 6 : Math.min(16, 6 + Math.round(coins / 25));
}
