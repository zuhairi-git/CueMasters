// Coins that fly from the winner's portrait to the coin counter on the result card.
// Plain DOM and WAAPI into the fixed, pointer-transparent confetti layer.
import { flightKeyframes } from './match-fx';

const stagger = 40, flight = 520;

/**
 * Flies `count` coins from around `from` to `to` and returns when the first one lands (ms from now).
 * Returns 0 and draws nothing for reduced motion, Low effects and in Neon Arcade, which keep the number roll only.
 */
export function coinBurst(layer: HTMLElement, from: DOMRect, to: DOMRect, count: number, random: () => number = Math.random): number {
  if (count <= 0 || typeof layer.animate !== 'function') return 0;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  if (document.documentElement.dataset.fx === 'low') return 0;
  if (document.documentElement.dataset.experience === 'neon') return 0;
  const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
  const end = { x: to.left + to.width / 2, y: to.top + to.height / 2 };
  for (let i = 0; i < count; i++) {
    const coin = document.createElement('span');
    coin.className = 'coin-fly';
    layer.append(coin);
    const origin = { x: start.x + (random() * 60 - 30), y: start.y + (random() * 60 - 30) };
    const animation = coin.animate(flightKeyframes(origin, end, .7, false) as Keyframe[],
      { duration: flight, delay: i * stagger, easing: 'cubic-bezier(.3, .7, .4, 1)', fill: 'both' });
    const remove = () => coin.remove();
    animation.finished.then(remove, remove);
  }
  return flight;
}
