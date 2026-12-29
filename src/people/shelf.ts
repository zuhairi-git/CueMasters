// The finished pictures of people, kept on the device so that nobody is drawn twice. A shelf that cannot be opened,
// read or written is an empty one: the person is drawn again, and nothing else changes.
import type { PackedPerson } from './contract';

export interface Shelf {
  has(id: string): Promise<boolean>;
  get(id: string): Promise<PackedPerson | undefined>;
  put(id: string, person: PackedPerson): Promise<void>;
}
/** What is known of a picture without reading it. */
interface Card { id: string; bytes: number; used: number }

const answer = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const finished = (work: IDBTransaction) => new Promise<void>((resolve, reject) => {
  work.oncomplete = () => resolve();
  work.onabort = work.onerror = () => reject(work.error);
});

/** Pictures of any other `version` are thrown out, and the longest unused ones once there are more than `limit` bytes. */
export function openShelf(version: number, limit = 40e6, factory = () => indexedDB, clock = () => Date.now(), patience = 2000): Shelf {
  const cards = new Map<string, Card>(), name = (id: string) => version + '|' + id;
  let database: IDBDatabase | undefined, waited: Promise<void> | undefined;

  async function open() {
    const request = factory().open('cue-master-people', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('pictures');
      request.result.createObjectStore('cards', { keyPath: 'id' });
    };
    const base = await answer(request);
    // Another tab with a newer game may want to rebuild it.
    base.onversionchange = () => base.close();
    for (const card of await answer<Card[]>(base.transaction('cards').objectStore('cards').getAll())) cards.set(card.id, card);
    await discard(base, [...cards.keys()].filter(id => !id.startsWith(name(''))));
    return base;
  }
  /** Some browsers never answer when storage is broken: one wait is all they get. One that is only slow is used from then on. */
  async function opened() {
    waited ??= Promise.race([
      open().then(base => { database = base; }, () => {}),
      new Promise<void>(resolve => { setTimeout(resolve, patience); }),
    ]);
    await waited;
    return database;
  }

  async function discard(base: IDBDatabase, ids: string[]) {
    if (!ids.length) return;
    const work = base.transaction(['pictures', 'cards'], 'readwrite');
    for (const id of ids) {
      work.objectStore('pictures').delete(id);
      work.objectStore('cards').delete(id);
      cards.delete(id);
    }
    await finished(work);
  }
  function surplus() {
    let total = [...cards.values()].reduce((sum, card) => sum + card.bytes, 0);
    return [...cards.values()].sort((a, b) => a.used - b.used).filter(card => total > limit && (total -= card.bytes, true)).map(card => card.id);
  }

  return {
    async has(id) { return Boolean(await opened()) && cards.has(name(id)); },
    async get(id) {
      try {
        const base = await opened(), card = cards.get(name(id));
        if (!base || !card) return;
        const person = await answer<PackedPerson | undefined>(base.transaction('pictures').objectStore('pictures').get(card.id));
        // Another tab may have thrown it out.
        if (!person) { cards.delete(card.id); return; }
        // On its own, so that a full disk that refuses the note still hands out the picture.
        card.used = clock();
        base.transaction('cards', 'readwrite').objectStore('cards').put(card);
        return person;
      } catch { return undefined; }
    },
    async put(id, person) {
      try {
        const base = await opened();
        if (!base) return;
        const card = { id: name(id), bytes: person.body.bytes.byteLength + person.face.bytes.byteLength + person.blink.bytes.byteLength, used: clock() };
        const work = base.transaction(['pictures', 'cards'], 'readwrite');
        work.objectStore('pictures').put(person, card.id);
        work.objectStore('cards').put(card);
        await finished(work);
        cards.set(card.id, card);
        await discard(base, surplus());
      } catch {}
    },
  };
}
