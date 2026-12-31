// A city as a place: its still picture for the lists, and the whole city in 3D behind the page once it is opened.
// The 3D needs WebGL 2 and a device that keeps up. Everywhere else, and for players who asked for low graphics or
// less motion, the still picture stands in its place.
import type { GraphicsLevel } from './graphics-quality';
import { cityModels, loadEngine, type Stage } from './cities/index.js';

const files = import.meta.glob<string>('./cities/stills/*.webp', { eager: true, query: '?url', import: 'default' });
const still = (id: string): string | undefined => files[`./cities/stills/${id}.webp`];

/** The city's picture for a card. `drawing` is used for a city that has none. */
export const cityPicture = (id: string, drawing: string) => still(id)
  ? `<img class="city-photo" src="${still(id)}" width="1280" height="640" alt="" decoding="async" data-city="${id}">` : drawing;

/** How many pixels each level draws. The rest is the screen's own scaling, which a soft lens hides well. */
const pixelBudget: Record<GraphicsLevel, number> = { Low: 0, Medium: 560_000, High: 1_000_000, Ultra: 2_100_000 };
/** Set once this device has shown that it cannot keep up, for as long as the game is open. */
const slowKey = 'cue-master-city-still';
const knownSlow = () => { try { return sessionStorage.getItem(slowKey) === '1'; } catch { return false; } };
const rememberSlow = () => { try { sessionStorage.setItem(slowKey, '1'); } catch { /* It is found out again next time. */ } };

export const prefersStill = (level: GraphicsLevel) => level === 'Low' || document.documentElement.dataset.fx === 'low'
  || matchMedia('(prefers-reduced-motion: reduce)').matches || knownSlow();

export interface CityShow {
  level: GraphicsLevel;
  /** Fireworks over the city, and no flight in: the cup has just been won here. */
  party?: boolean;
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value));
const painted = () => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));

/** One city at a time, filling `host`. Its state is on `host.dataset.state`: `loading`, then `live` or `still`. */
export class CityScene {
  readonly host = document.createElement('div');
  /** Asked before every frame; while it says yes the city holds still and costs nothing. */
  covered: () => boolean = () => false;
  private readonly picture = new Image();
  private canvas?: HTMLCanvasElement;
  private stage?: Stage;
  private opening?: Promise<Stage>;
  private shown = 0;
  private frame = 0;
  private spare?: number;
  private stopWatching?: () => void;

  constructor() {
    this.host.className = 'city-live';
    this.host.setAttribute('aria-hidden', 'true');
    this.picture.className = 'city-live__still';
    this.picture.alt = '';
    this.picture.decoding = 'async';
    this.host.append(this.picture);
    this.host.hidden = true;
  }

  /** Resolves with what the player gets to see. A later `show` or `hide` leaves it at `undefined`. */
  async show(id: string, { level, party = false }: CityShow): Promise<'live' | 'still' | undefined> {
    this.hide();
    window.clearTimeout(this.spare);
    const turn = this.shown;
    this.host.hidden = false;
    this.host.dataset.city = id;
    const picture = still(id);
    if (picture) this.picture.src = picture;
    if (!cityModels[id] || prefersStill(level)) return this.settle('still');
    this.settle('loading');
    try {
      // The page answers the tap first; building the city keeps a phone busy for a moment.
      const [, stage, city] = await Promise.all([painted(), this.openStage(level), cityModels[id]()]);
      if (turn !== this.shown) return;
      stage.load(city);
      this.fit(level);
      this.play(level, city.arrive, party);
      return this.settle('live');
    } catch (error) {
      if (turn !== this.shown) return;
      console.warn('CueMasters shows this city as a picture.', error);
      this.closeStage();
      return this.settle('still');
    }
  }

  /** Leaves the city. The engine waits half a minute for the next one before its memory is given back. */
  hide() {
    this.shown++;
    cancelAnimationFrame(this.frame);
    this.stopWatching?.();
    this.host.hidden = true;
    window.clearTimeout(this.spare);
    this.spare = window.setTimeout(() => this.closeStage(), 30_000);
  }

  dispose() {
    this.hide();
    window.clearTimeout(this.spare);
    this.closeStage();
    this.host.remove();
  }

  private settle<State extends 'live' | 'still' | 'loading'>(state: State) {
    this.host.dataset.state = state;
    return state;
  }

  /** The engine is started once and shared by every city opened while it runs. */
  private openStage(level: GraphicsLevel) {
    return this.opening ??= this.startStage(level);
  }

  private async startStage(level: GraphicsLevel) {
    const { Stage } = await loadEngine();
    const canvas = document.createElement('canvas');
    canvas.addEventListener('webglcontextlost', () => {
      if (this.canvas !== canvas) return;
      this.closeStage();
      if (!this.host.hidden) this.settle('still');
    });
    this.host.append(canvas);
    this.canvas = canvas;
    const stage = new Stage(canvas, { strict: true, keep: false, msaa: level === 'Medium' ? 2 : 4 });
    this.stage = stage;
    return stage.ready();
  }

  private closeStage() {
    cancelAnimationFrame(this.frame);
    const { stage, canvas } = this;
    this.stage = this.canvas = this.opening = undefined;
    stage?.dispose();
    canvas?.remove();
  }

  /** Spends the level's pixels on whatever size the screen is. */
  private fit(level: GraphicsLevel) {
    const { stage, canvas } = this;
    if (!stage || !canvas) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = canvas.clientWidth * canvas.clientHeight * density * density;
    stage.scale = Math.min(1, Math.sqrt(pixelBudget[level] / Math.max(pixels, 1)));
    stage.taps = level === 'Medium' ? 30 : 44;
  }

  private play(level: GraphicsLevel, arrive: number, party: boolean) {
    const stage = this.stage!, { host } = this;
    // The page lays its header over the top of the picture and its title and cards over the foot: the city stands between.
    const portrait = () => host.clientWidth < host.clientHeight * .95;
    const pose = () => { stage.frame = party ? { lift: .06 } : portrait() ? { lift: .1, zoom: 1.15 } : { lift: .24, zoom: 1.2 }; };
    let time = party ? arrive : 0, burst = party ? 0 : -1, last = 0, owed = 0, pace = 0, frames = 0, least = stage.scale * .5;
    const refit = () => { this.fit(level); least = stage.scale * .5; pose(); };
    pose();
    const lean = (across: number, down: number) => { stage.pointer = [clamp(across), clamp(down)]; };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') lean((event.clientX / innerWidth - .5) * 2, (event.clientY / innerHeight - .5) * 2);
    };
    // Tilting a phone looks around the city, measured from however it is being held.
    let rest: [number, number] | undefined;
    const onTilt = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null) return;
      const [across, down] = portrait() ? [gamma, beta] : [beta, -gamma];
      if (!rest || Math.abs(across - rest[0]) > 60 || Math.abs(down - rest[1]) > 60) rest = [across, down];
      rest = [rest[0] + (across - rest[0]) * .01, rest[1] + (down - rest[1]) * .01];
      lean((across - rest[0]) / 18, (down - rest[1]) / 18);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('deviceorientation', onTilt);
    window.addEventListener('resize', refit);
    this.stopWatching = () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener('resize', refit);
      this.stopWatching = undefined;
    };
    const draw = (now: number) => {
      this.frame = requestAnimationFrame(draw);
      const gap = last ? now - last : 16;
      last = now;
      if (document.hidden || this.covered()) { owed = 0; return; }
      // The flight and the fireworks get up to 60 pictures a second; a city at rest gets 30, to spare the battery.
      const quick = time < arrive + .5 || burst >= 0;
      owed += gap;
      if (owed < (quick ? 15 : 30)) return;
      const step = Math.min(owed, 50) / 1000;
      // A long gap is a page coming back or a list being built, not a measure of drawing.
      if (owed < 400) {
        frames++;
        pace = pace ? pace * .9 + owed * .1 : owed;
        if (frames > 12 && pace > (quick ? 37 : 46)) {
          if (stage.scale > least) { stage.scale = Math.max(least, stage.scale * .82); stage.taps = 30; frames = 0; pace = 0; }
          else if (pace > 90) {
            // Even the smallest picture is a slide show here: the still one is better, now and for the next city.
            rememberSlow();
            this.stopWatching?.();
            this.closeStage();
            this.settle('still');
            return;
          }
        }
      }
      owed = 0;
      time += step;
      if (burst >= 0) burst = burst > 15 ? -1 : burst + step;
      stage.render(time, { burst });
    };
    stage.render(time, { burst });
    this.frame = requestAnimationFrame(draw);
  }
}
