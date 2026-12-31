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

/**
 * The most pixels each level draws: with High a window is as sharp as the screen can show it, with Ultra a full 4K
 * screen is too. A level the player picked is kept to. On Auto the city is drawn as sharply as this device manages
 * at a steady 30 pictures a second, up to the same limit.
 */
const pixelLimit: Record<GraphicsLevel, number> = { Low: 0, Medium: 1_300_000, High: 4_200_000, Ultra: 8_300_000 };
/** On Auto the picture never gets softer than this; a device that is still too slow gets the still one. */
const fewestPixels = 340_000;
/** Milliseconds Auto spends on one picture. A phone gets less: it has a battery, and is held in the hand. */
const spend = () => matchMedia('(pointer: coarse)').matches ? 20 : 28;
/** Set once Auto has found that this device cannot keep up, for as long as the game is open. */
const slowKey = 'cue-master-city-still';
const knownSlow = () => { try { return sessionStorage.getItem(slowKey) === '1'; } catch { return false; } };
const rememberSlow = () => { try { sessionStorage.setItem(slowKey, '1'); } catch { /* It is found out again next time. */ } };

export const prefersStill = ({ level, auto }: CityQuality) => level === 'Low' || document.documentElement.dataset.fx === 'low'
  || matchMedia('(prefers-reduced-motion: reduce)').matches || auto && knownSlow();

export interface CityQuality {
  level: GraphicsLevel;
  /** The level was found for this device, not picked by the player: the sharpness may follow the speed. */
  auto: boolean;
}

export interface CityShow {
  quality: CityQuality;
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
  private quality: CityQuality = { level: 'Low', auto: true };
  private playing?: { id: string; party: boolean };
  private shown = 0;
  private frame = 0;
  private spare?: number;
  private stopWatching?: () => void;
  private refit?: () => void;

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
  async show(id: string, { quality, party = false }: CityShow): Promise<'live' | 'still' | undefined> {
    this.hide();
    window.clearTimeout(this.spare);
    const turn = this.shown;
    this.quality = quality;
    this.playing = { id, party };
    this.host.hidden = false;
    this.host.dataset.city = id;
    const picture = still(id);
    if (picture) this.picture.src = picture;
    if (!cityModels[id] || prefersStill(quality)) return this.settle('still');
    this.settle('loading');
    try {
      // The page answers the tap first; building the city keeps a phone busy for a moment.
      const [, stage, city] = await Promise.all([painted(), this.openStage(), cityModels[id]()]);
      if (turn !== this.shown) return;
      stage.load(city);
      this.pose();
      this.fit(city.arrive);
      this.play(city.arrive, party);
      return this.settle('live');
    } catch (error) {
      if (turn !== this.shown) return;
      console.warn('CueMasters shows this city as a picture.', error);
      this.closeStage();
      return this.settle('still');
    }
  }

  /** The player changed the Graphics setting: the city on the screen follows at once. */
  setQuality(quality: CityQuality) {
    if (!this.playing) return;
    if (this.host.dataset.state === 'live' && !prefersStill(quality)) {
      this.quality = quality;
      this.refit?.();
    } else void this.show(this.playing.id, { quality, party: this.playing.party });
  }

  /** Leaves the city. The engine waits half a minute for the next one before its memory is given back. */
  hide() {
    this.shown++;
    this.playing = undefined;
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
  private openStage() {
    return this.opening ??= this.startStage();
  }

  private async startStage() {
    const { Stage } = await loadEngine();
    const canvas = document.createElement('canvas');
    canvas.addEventListener('webglcontextlost', () => {
      if (this.canvas !== canvas) return;
      this.closeStage();
      if (!this.host.hidden) this.settle('still');
    });
    this.host.append(canvas);
    this.canvas = canvas;
    const stage = new Stage(canvas, { strict: true, keep: false });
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

  private get portrait() { return this.host.clientWidth < this.host.clientHeight * .95; }

  /** The page lays its header over the top of the picture and its title and cards over the foot: the city stands between. */
  private pose() {
    if (this.stage) this.stage.frame = this.playing?.party ? { lift: .06 } : this.portrait ? { lift: .1, zoom: 1.15 } : { lift: .24, zoom: 1.2 };
  }

  /** The pixels of the screen under the city, which are the most that are worth drawing. */
  private get screenPixels() {
    const density = Math.min(window.devicePixelRatio || 1, 2), { clientWidth, clientHeight } = this.host;
    return Math.max(clientWidth * clientHeight * density * density, 1);
  }

  private set pixels(count: number) { this.stage!.scale = Math.min(1, Math.sqrt(count / this.screenPixels)); }
  private get pixels() { return this.screenPixels * this.stage!.scale ** 2; }

  /** Picks the sharpness. For Auto it draws the city as it looks at second `at` a few times and goes by how long that takes. */
  private fit(at: number) {
    const stage = this.stage!, { level, auto } = this.quality, limit = Math.min(pixelLimit[level], this.screenPixels);
    stage.msaa = level === 'Medium' ? 2 : 4;
    stage.taps = level === 'Medium' ? 30 : 44;
    if (!auto) { this.pixels = limit; return; }
    this.pixels = Math.min(limit, 900_000);
    // The first picture also sets things up, and a chip that was idle needs a moment to wake.
    let spent = stage.time(at), best = Infinity;
    for (let i = 0; i < 4 && (i < 1 || spent < 260); i++) {
      const time = stage.time(at);
      spent += time;
      best = Math.min(best, time);
    }
    this.pixels = Math.min(limit, Math.max(fewestPixels, this.pixels * spend() / best));
  }

  private play(arrive: number, party: boolean) {
    const stage = this.stage!;
    let time = party ? arrive : 0, burst = party ? 0 : -1, last = 0, owed = 0, pace = 0, frames = 0, tuned = false;
    this.refit = () => { this.pose(); this.fit(Math.max(time, arrive)); stage.render(time, { burst }); pace = frames = last = 0; };
    const { refit } = this;
    const lean = (across: number, down: number) => { stage.pointer = [clamp(across), clamp(down)]; };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') lean((event.clientX / innerWidth - .5) * 2, (event.clientY / innerHeight - .5) * 2);
    };
    // Tilting a phone looks around the city, measured from however it is being held.
    let rest: [number, number] | undefined;
    const onTilt = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null) return;
      const [across, down] = this.portrait ? [gamma, beta] : [beta, -gamma];
      if (!rest || Math.abs(across - rest[0]) > 60 || Math.abs(down - rest[1]) > 60) rest = [across, down];
      rest = [rest[0] + (across - rest[0]) * .01, rest[1] + (down - rest[1]) * .01];
      lean((across - rest[0]) / 18, (down - rest[1]) / 18);
    };
    // A window being dragged to a new size settles before the city is measured again.
    let resized: number | undefined;
    const onResize = () => {
      this.pose();
      window.clearTimeout(resized);
      resized = window.setTimeout(refit, 250);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('deviceorientation', onTilt);
    window.addEventListener('resize', onResize);
    this.stopWatching = () => {
      window.clearTimeout(resized);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener('resize', onResize);
      this.stopWatching = this.refit = undefined;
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
      if (this.quality.auto) {
        // A long gap is a page coming back or a list being built, not a measure of drawing.
        if (owed < 400) {
          frames++;
          pace = pace ? pace * .92 + owed * .08 : owed;
        }
        if (frames > 24 && pace > 43) {
          if (this.pixels > fewestPixels * 1.02) this.pixels = Math.max(fewestPixels, this.pixels * .74);
          else if (pace > 90) {
            // Even the smallest picture is a slide show here: the still one is better, now and for the next city.
            rememberSlow();
            this.stopWatching?.();
            this.closeStage();
            this.settle('still');
            return;
          }
          pace = frames = 0;
        } else if (!tuned && !quick && time > arrive + 2) {
          // At rest and warmed up: whatever the start was too careful about is given back, once.
          tuned = true;
          const before = this.pixels;
          this.fit(time);
          if (this.pixels < before * 1.15) this.pixels = before;
          pace = frames = last = 0;
        }
      }
      owed = 0;
      time += step;
      if (burst >= 0) burst = burst > 15 ? -1 : burst + step;
      stage.render(time, { burst, calm: !quick });
    };
    stage.render(time, { burst });
    this.frame = requestAnimationFrame(draw);
  }
}
