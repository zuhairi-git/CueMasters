// Sculpted people on the page. Every drawing of someone in the roster carries a mark (roster.ts); here the marks are
// found, wherever and whenever they appear, and give way to layers of canvas in the same box. Until then the drawing is
// covered by a silhouette (person-wait in skin.css), or a player would see one person turn into another.
// Any element with data-person and data-use will do as a mark, so a later poster only has to place two of them.
import { avatarId, members, parseAvatar, rivalAvatar, robotAvatar } from '../avatar-art';
import { experience } from '../experience';
import { deviceProfile, resolveGraphics, type DeviceProfile, type GraphicsLevel } from '../graphics-quality';
import { onAvatarChange, playerAvatar } from '../player-avatars';
import { bossSpecs } from '../showdown';
import { isTvBrowser } from '../tv-detection';
import { createPeople, type Draughtsman, type Layers, type Mark, type People, type Person, type Quality, type Verdict } from './client';
import type { Packed, PackedPerson, Use } from './contract';
import { artVersion, drawn, rivalKey, roster } from './roster';
import { openShelf } from './shelf';
import { wallOf } from './walls';
import { world } from '../worlds';

export interface Sheets extends Layers { body: CanvasImageSource; face: CanvasImageSource; blink: CanvasImageSource }

/** How large people are drawn. A sharp screen shows every pixel of the full size; a plain one shows three quarters. */
export function peopleQuality(level: GraphicsLevel, { dpr, mobile }: Pick<DeviceProfile, 'dpr' | 'mobile'>, tv: boolean): Quality {
  const low = tv || level === 'Low';
  const widths = low ? { portrait: 240, avatar: 120, face: 96 } : dpr < 1.5 ? { portrait: 360, avatar: 180, face: 96 } : { portrait: 480, avatar: 240, face: 128 };
  return { widths, preset: !low && !mobile && level !== 'Medium' ? 'fine' : 'quick', low };
}

/** A canvas painted once and never again: kept in plain memory, where a phone in the background does not lose it. */
function canvas(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const sheet = document.createElement('canvas');
  sheet.width = width;
  sheet.height = height;
  paint(sheet.getContext('2d', { willReadFrequently: true })!);
  return sheet;
}
async function picture({ width, height, type, bytes }: Packed): Promise<CanvasImageSource> {
  if (type) {
    // A bitmap holds its pixels until it is closed, so they are moved to a canvas, which goes when it is forgotten.
    const bitmap = await createImageBitmap(new Blob([bytes], { type }));
    try { return canvas(width, height, context => context.drawImage(bitmap, 0, 0)); } finally { bitmap.close(); }
  }
  return canvas(width, height, context => context.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0));
}
export async function unpack({ body, face, blink, region }: PackedPerson): Promise<Sheets> {
  const [one, two, three] = await Promise.all([body, face, blink].map(picture));
  return { width: body.width, height: body.height, region, bytes: 4 * (2 * body.width * body.height + blink.width * blink.height), body: one, face: two, blink: three };
}

/** The layers of one person, as large as the box they are put in. Members and the robot blink; rivals never did. */
export function figure({ width, height, region, body, face, blink }: Sheets, { key, use }: Person, delay = '') {
  const layer = (source: CanvasImageSource, w: number, h: number, name: string) => {
    const sheet = canvas(w, h, context => context.drawImage(source, 0, 0, w, h));
    sheet.className = name;
    return sheet;
  };
  const person = document.createElement('span'), head = document.createElement('span');
  person.className = 'person';
  person.dataset.use = use;
  person.setAttribute('aria-hidden', 'true');
  if (delay) person.style.setProperty('--av-delay', delay);
  head.className = 'person-head av-head';
  head.append(layer(face, width, height, 'person-face'));
  if (key.startsWith('member-') || key === robotAvatar) {
    const [x, y, w, h] = region, lids = layer(blink, w, h, 'person-lids');
    lids.style.left = x / width * 100 + '%';
    lids.style.top = y / height * 100 + '%';
    lids.style.width = w / width * 100 + '%';
    lids.style.height = h / height * 100 + '%';
    head.append(lids);
  }
  person.append(layer(body, width, height, 'person-body'), head);
  return person;
}

/** How long the drawing takes to fade off the sculpture: person-leave in skin.css, and a moment to spare. */
const fadeTime = 400;

/** Tells `people` of every mark there is and every one that comes, and of what is in sight. */
export function watchPage(people: Pick<People<Sheets>, 'seen' | 'moved'>, root: Element, still: () => boolean) {
  const known = new WeakMap<Element, Mark<Sheets>>(), insight = new WeakSet<Element>();
  const sight = 'IntersectionObserver' in globalThis ? new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) insight[isIntersecting ? 'add' : 'delete'](target);
    people.moved();
  }) : undefined;

  function found(element: HTMLElement | SVGElement) {
    if (!element.isConnected) return;
    const mark: Mark<Sheets> = known.get(element) ?? {
      key: element.dataset.person!, use: element.dataset.use as Use,
      onPage: () => element.isConnected,
      visible: () => !sight || insight.has(element),
      wait(waiting) {
        const [edge, lit] = wallOf(mark.key);
        element.style.setProperty('--wall', edge);
        element.style.setProperty('--wall-lit', lit);
        element.classList.toggle('person-wait', waiting);
      },
      dress(layers, fade) {
        sight?.unobserve(element);
        const person = figure(layers, mark, element.style.getPropertyValue('--av-delay'));
        element.replaceWith(person);
        if (!fade || still()) return;
        element.removeAttribute('data-person');
        person.append(element);
        setTimeout(() => element.remove(), fadeTime);
      },
    };
    known.set(element, mark);
    sight?.observe(element);
    people.seen(mark);
  }
  function search(within: Element) {
    if (within.matches('[data-person]')) found(within as HTMLElement);
    for (const element of within.querySelectorAll<HTMLElement>('[data-person]')) found(element);
  }
  // It is told of new elements before they are painted, so whoever is ready is never seen as a drawing first.
  new MutationObserver(changes => {
    for (const { addedNodes } of changes) for (const node of addedNodes) if (node instanceof Element) search(node);
  }).observe(root, { childList: true, subtree: true });
  search(root);
}

const verdictKey = 'cue-master-people';
const verdict = {
  read(): Verdict {
    try {
      const [version, found] = localStorage.getItem(verdictKey)?.split(':') ?? [];
      return version === String(artVersion) && (found === 'able' || found === 'unable') ? found : undefined;
    } catch { return undefined; }
  },
  write(found: Verdict) {
    try { localStorage.setItem(verdictKey, artVersion + ':' + found); } catch {}
  },
};

const idle = (job: () => void) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(job, { timeout: 4000 });
  else setTimeout(job, 1000);
};

let people: People<Sheets> | undefined, rival: number | undefined;

/** The player, the next rival and the computer first; when there is time, the second player, the champions of the
    cities, the other rivals and the members the player can pick, in the tone they are shown in. */
function plan() {
  const mine = playerAvatar(0), tone = parseAvatar(mine)!.tone;
  const both = (key: string): Person[] => [{ key, use: 'avatar' }, { key, use: 'face' }];
  const boss = (seat: number): Person[] => (['portrait', 'avatar', 'face'] as const).map(use => ({ key: rivalKey(experience, seat), use }));
  people?.expect(
    [...both(mine), ...rival === undefined ? [] : boss(rival), ...both(robotAvatar)],
    [...both(playerAvatar(1)), ...Object.values(world.finals).flatMap(({ champion }) => both(rivalAvatar(champion, mine))), ...bossSpecs.flatMap((_, seat) => boss(seat)), ...members.map((_, member): Person => ({ key: avatarId(member, tone), use: 'avatar' }))],
  );
}
export function expectRival(seat: number) {
  rival = seat;
  plan();
}

/** While a match is played nobody is drawn, and nobody changes. */
export const peopleAtTable = (playing: boolean) => people?.play(playing);

/** Toon Town keeps its flat people, and a game without sculptures does nothing at all here. */
export function installPeople(tv: boolean) {
  if (people || experience === 'cartoon' || !roster.length) return;
  const level = resolveGraphics(document.querySelector<HTMLSelectElement>('#quality')?.value ?? 'Auto');
  people = createPeople<Sheets>({
    quality: peopleQuality(level, deviceProfile(), tv || isTvBrowser(navigator.userAgent)),
    has: drawn,
    hire: () => new Worker(new URL('./people.worker.ts', import.meta.url), { type: 'module' }) as unknown as Draughtsman,
    shelf: openShelf(artVersion), unpack, verdict, idle,
    later: (job, milliseconds) => window.setTimeout(job, milliseconds),
    cancel: timer => window.clearTimeout(timer),
  });
  // Pictures already on the device are laid out at once; drawing new ones waits until the game has started.
  let starting = true;
  const attend = () => people!.hide(starting || document.hidden);
  attend();
  idle(() => { starting = false; attend(); });
  document.addEventListener('visibilitychange', attend);
  watchPage(people, document.body, () => matchMedia('(prefers-reduced-motion: reduce)').matches);
  onAvatarChange(plan);
  plan();
}
