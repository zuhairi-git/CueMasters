// Who is drawn next, and when a drawing on the page gives way to a sculpture. The page, the worker and the storage are
// handed in (page.ts), so that all of this can be tried without them.
import type { Errand, PackedPerson, Preset, Reply, Use } from './contract';
import type { Shelf } from './shelf';

/** The pictures of one person, ready to be laid on the page. `bytes` is what they take in memory. */
export interface Layers { width: number; height: number; region: readonly number[]; bytes: number }
export interface Person { key: string; use: Use }

/** A place on the page that still shows today's drawing of a person. */
export interface Mark<L extends Layers = Layers> extends Person {
  onPage(): boolean;
  visible(): boolean;
  /** Puts the sculpture in the drawing's place, with a short cross-fade if `fade`. */
  dress(layers: L, fade: boolean): void;
}

export interface Quality {
  widths: Record<Use, number>;
  preset: Preset;
  /** A TV or Low graphics: only the people in sight are drawn. */
  low: boolean;
}
/** Whether this device draws people at all, as found out once for each version of the art. */
export type Verdict = 'able' | 'unable' | undefined;
export interface Draughtsman {
  onmessage: ((event: { data: Reply }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  postMessage(errand: Errand): void;
  terminate(): void;
}

export interface Parts<L extends Layers> {
  quality: Quality;
  has(key: string): boolean;
  hire(): Draughtsman;
  shelf: Shelf;
  unpack(person: PackedPerson): Promise<L>;
  verdict: { read(): Verdict; write(verdict: Verdict): void };
  /** Runs `job` once the page has nothing better to do. */
  idle(job: () => void): void;
  later(job: () => void, milliseconds: number): number;
  cancel(timer: number | undefined): void;
}

/** The first person may take this long. A device that needs longer keeps today's drawings. */
export const firstLimit = 20000;
/** Any later one: a worker that needs this long is stuck. */
const laterLimit = 60000;
/** How long a match waits for a person who may already be on the device: in turns, so that a page busy building the
    table does not use up all of it at once. */
export const seatTurn = 50;
const seatTurns = 8;
/** How long a worker with nothing to do is kept. */
const linger = 10000;
/** A seat wears both in one match: the large circles and the scoreboard. */
const seatUses = ['avatar', 'face'] as const;

export function createPeople<L extends Layers>(parts: Parts<L>) {
  const { quality, shelf } = parts;
  const refused = parts.verdict.read() === 'unable';
  let proven = parts.verdict.read() === 'able';
  let stopped = refused, playing = false, hidden = false;

  const marks = new Set<Mark<L>>();
  const memory = new Map<string, L>(), room = quality.low ? 8e6 : 32e6;
  const looking = new Map<string, Promise<L | undefined>>();
  /** Not on the device; could not be drawn; and done with, for people nobody has asked for yet. */
  const absent = new Set<string>(), spoilt = new Set<string>(), done = new Set<string>();
  let soon: Person[] = [], rest: Person[] = [];

  let worker: Draughtsman | undefined, arrived = false;
  let busy: Person | undefined, sent = false, asking = false, leisure = false;
  let alarm: number | undefined, leaving: number | undefined;

  /** The art each person wears in this match: pictures, or none for today's drawing. Settled when they first appear. */
  const seats = new Map<string, Partial<Record<Use, L>>>();
  let match = 0;

  const idOf = ({ key, use }: Person) => [key, use, quality.widths[use], quality.preset].join(':');

  function recall(person: Person) {
    const id = idOf(person), layers = memory.get(id);
    if (layers) { memory.delete(id); memory.set(id, layers); }
    return layers;
  }
  async function keep(person: Person, packed: PackedPerson) {
    const layers = await parts.unpack(packed);
    memory.set(idOf(person), layers);
    let total = [...memory.values()].reduce((sum, { bytes }) => sum + bytes, 0);
    for (const [id, { bytes }] of memory) if (total > room && memory.size > 1) { memory.delete(id); total -= bytes; }
    return layers;
  }
  /** The person as already drawn: from memory, or else from the device. */
  function look(person: Person): Promise<L | undefined> {
    const id = idOf(person), ready = recall(person);
    if (ready) return Promise.resolve(ready);
    let search = looking.get(id);
    if (!search) {
      search = shelf.get(id).then(found => found && keep(person, found)).catch(() => undefined).then(layers => {
        looking.delete(id);
        if (!layers) absent.add(id);
        return layers;
      });
      looking.set(id, search);
    }
    return search;
  }

  function dress(mark: Mark<L>, layers: L, fade: boolean) {
    marks.delete(mark);
    // A browser that has no canvas left to give keeps the drawing.
    try { mark.dress(layers, fade && mark.visible()); } catch {}
  }
  /** Lays out whatever is ready, and goes on with the next person. */
  function refresh() {
    for (const mark of [...marks]) {
      if (!mark.onPage()) { marks.delete(mark); continue; }
      const layers = playing ? undefined : recall(mark);
      if (layers) dress(mark, layers, true);
    }
    void step();
  }

  /** In a match a person appears as they are at that moment, and stays so until it is over. */
  function seat(mark: Mark<L>) {
    const { key } = mark, settled = seats.get(key);
    const wear = (art: Partial<Record<Use, L>>, one: Mark<L>) => {
      const layers = art[one.use] ?? (one.use === 'portrait' ? undefined : art.avatar ?? art.face);
      if (layers) dress(one, layers, false);
    };
    if (settled) { wear(settled, mark); return; }
    const uses = seatUses.map(use => ({ key, use })), art: Partial<Record<Use, L>> = {};
    const settle = () => {
      seats.set(key, { ...art });
      for (const one of [...marks]) if (one.key === key) wear(art, one);
    };
    for (const one of uses) art[one.use] = recall(one);
    if (uses.every(one => art[one.use] || absent.has(idOf(one)))) { settle(); return; }
    const now = match;
    seats.set(key, {});
    const wait = (turns: number, over: () => void) => { if (turns) parts.later(() => wait(turns - 1, over), seatTurn); else over(); };
    void Promise.race([
      Promise.all(uses.map(async one => { art[one.use] = await look(one); })),
      new Promise<void>(resolve => { wait(seatTurns, resolve); }),
    ]).then(() => { if (now === match) settle(); });
  }

  function pick() {
    const here = [...marks].filter(mark => mark.onPage() && !spoilt.has(idOf(mark)));
    const open = (person: Person) => !done.has(idOf(person)) && !spoilt.has(idOf(person)) && !memory.has(idOf(person));
    const first = here.find(mark => mark.visible());
    if (first || quality.low) return first && { person: first, idle: false };
    const next = soon.find(open);
    if (next) return { person: next, idle: false };
    const last = here[0] ?? rest.find(open);
    return last && { person: last, idle: true };
  }

  /** One person is one step. Nobody is begun during a match or behind a hidden page. */
  async function step() {
    if (busy || stopped) return;
    const next = playing || hidden ? undefined : pick();
    if (!next) { leisure = false; sendHome(); return; }
    if (next.idle && !leisure) {
      if (asking) return;
      asking = true;
      parts.idle(() => { asking = false; leisure = true; void step(); });
      return;
    }
    leisure = false;
    // A place on the page would stay in memory with everything around it.
    const person = busy = { key: next.person.key, use: next.person.use }, id = idOf(person);
    const onDevice = next.idle && !absent.has(id) && await shelf.has(id) && ![...marks].some(mark => idOf(mark) === id);
    if (onDevice) done.add(id);
    else if (absent.has(id) || !await look(person)) {
      if (!playing && !hidden && !stopped) { send(person); return; }
    } else done.add(id);
    busy = undefined;
    refresh();
  }

  function send(person: Person) {
    parts.cancel(leaving);
    try {
      worker ??= hire();
      worker.postMessage({ id: idOf(person), ...person, width: quality.widths[person.use], preset: quality.preset });
      sent = true;
      watch();
    } catch { stop(true); }
  }
  function hire() {
    const hired = parts.hire();
    arrived = false;
    hired.onmessage = ({ data }) => { if (hired === worker) void hear(data); };
    // A chunk that did not arrive says nothing about the device: that is over with this visit.
    hired.onerror = () => { if (hired === worker) stop(arrived); };
    return hired;
  }
  async function hear(reply: Reply) {
    if ('ready' in reply) { arrived = true; watch(); return; }
    const person = busy;
    if (!person || !sent || reply.id !== idOf(person)) return;
    sent = false;
    watch();
    if ('failed' in reply) {
      if (reply.failed === 'memory') { stop(true); return; }
      spoilt.add(reply.id);
    } else {
      if (!proven) parts.verdict.write('able');
      proven = true;
      done.add(reply.id);
      void shelf.put(reply.id, reply.kept ?? reply.drawn);
      try {
        await keep(person, reply.drawn);
        absent.delete(reply.id);
      } catch { spoilt.add(reply.id); }
    }
    busy = undefined;
    refresh();
  }

  /** Times the person being drawn, but only while nothing slows the device down or stops its clock. Until the worker
      has arrived it is the connection that is slow, which is no fault of the device. */
  function watch() {
    parts.cancel(alarm);
    const trial = arrived && !proven;
    alarm = sent && !playing && !hidden ? parts.later(() => stop(trial), trial ? firstLimit : laterLimit) : undefined;
  }
  function dismiss() {
    parts.cancel(leaving);
    worker?.terminate();
    worker = undefined;
  }
  /** A match gets the memory of an idle worker back at once. */
  function sendHome() {
    parts.cancel(leaving);
    if (playing) dismiss();
    else if (worker) leaving = parts.later(dismiss, linger);
  }
  /** No more people are drawn: for this visit, or for as long as the art stays the same. */
  function stop(forGood: boolean) {
    stopped = true;
    sent = false;
    busy = undefined;
    watch();
    dismiss();
    if (forGood) parts.verdict.write('unable');
  }

  return {
    /** A drawing of a person has come onto the page. */
    seen(mark: Mark<L>) {
      if (refused || !parts.has(mark.key)) return;
      marks.add(mark);
      if (playing) {
        // The scoreboard is built anew with every shot: what is gone must not pile up until the match is over.
        for (const one of marks) if (!one.onPage()) marks.delete(one);
        seat(mark);
        return;
      }
      const layers = recall(mark);
      if (layers) dress(mark, layers, false);
      else void look(mark).then(refresh);
    },
    /** Something came into sight or left it. */
    moved() { void step(); },
    /** True from the first moment of a match to its result. */
    play(live: boolean) {
      if (live === playing) return;
      playing = live;
      match++;
      seats.clear();
      watch();
      refresh();
    },
    hide(away: boolean) {
      hidden = away;
      watch();
      void step();
    },
    /** People worth having before they are shown: the first ones soon, the rest when there is time to spare. */
    expect(first: Person[], others: Person[]) {
      if (refused) return;
      soon = first.filter(({ key }) => parts.has(key));
      rest = others.filter(({ key }) => parts.has(key));
      // Whoever is on the device already is fetched even now, so that a match finds them ready.
      for (const person of soon) if (!absent.has(idOf(person))) void look(person);
      void step();
    },
  };
}
export type People<L extends Layers = Layers> = ReturnType<typeof createPeople<L>>;
