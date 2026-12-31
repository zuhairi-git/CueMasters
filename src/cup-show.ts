// The moment a city's cup is won: before the result card, the city itself fills the screen with fireworks
// over it. A tap or a key goes straight to the card, and the city stays behind it.
import { CityScene, prefersStill } from './city-scene';
import type { GraphicsLevel } from './graphics-quality';
import { art } from './icons';
import { t } from './i18n';

const showSeconds = 5.2;

export class CupShow {
  private scene?: CityScene;
  private title?: HTMLElement;
  private timer?: number;
  private matchId = '';

  constructor(private readonly backdrop: HTMLElement) {}

  /** The city has the screen to itself: the result card waits. */
  get alone() { return Boolean(this.title); }
  /** The city hides the table, so the table need not be drawn. */
  get covers() { return Boolean(this.scene) && this.scene!.host.dataset.state !== 'loading'; }

  /**
   * Call it every frame while the final stands won; it begins once per match. `fresh` is false for a result
   * that was already on the screen before a reload: the city is then only the card's background.
   */
  begin(matchId: string, city: { id: string; name: string }, level: GraphicsLevel, fresh: boolean) {
    if (this.matchId === matchId) return false;
    this.end();
    this.matchId = matchId;
    this.scene = new CityScene();
    this.backdrop.append(this.scene.host);
    this.backdrop.hidden = false;
    // The table is still in memory: only a device with power to spare draws the city beside it.
    const still = level === 'Low' || level === 'Medium' || prefersStill(level);
    void this.scene.show(city.id, { level: still ? 'Low' : level, party: true });
    if (!fresh || matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    this.title = document.createElement('p');
    this.title.className = 'cup-show__title';
    this.title.innerHTML = art('trophy', '0 0 96 96') + '<span></span>';
    this.title.lastElementChild!.textContent = t('Champion of {city}!', { city: t(city.name) });
    this.backdrop.append(this.title);
    document.body.classList.add('cup-show');
    this.timer = window.setTimeout(this.toCard, showSeconds * 1000);
    window.addEventListener('pointerdown', this.skip, true);
    window.addEventListener('keydown', this.skip, true);
    return true;
  }

  /** The match is over and gone: back to the table. */
  end() {
    if (!this.matchId) return;
    this.toCard();
    this.scene?.dispose();
    this.scene = undefined;
    this.matchId = '';
  }

  private readonly skip = (event: Event) => {
    // The tap or key that ends the show must not also press something on the card or the table.
    event.preventDefault();
    event.stopImmediatePropagation();
    this.toCard();
  };

  private readonly toCard = () => {
    window.clearTimeout(this.timer);
    window.removeEventListener('pointerdown', this.skip, true);
    window.removeEventListener('keydown', this.skip, true);
    this.title?.remove();
    this.title = undefined;
    document.body.classList.remove('cup-show');
  };
}
