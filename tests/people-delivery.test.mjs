// How sculpted people reach the page: who is drawn first, what waits for a match, what is kept on the device and what
// a slow or old one does instead. The worker, the storage, the clock and the page are small stand-ins.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { build } from 'esbuild';
import { loadSource } from './load-source.mjs';

const { createPeople, firstLimit, seatTurn } = await loadSource('people/client');
const { openShelf } = await loadSource('people/shelf');
const { figure, peopleQuality, unpack, watchPage } = await loadSource('people/page');
const { artVersion, drawn, inRoster, marked, rivalKey, roster } = await loadSource('people/roster');
const { wallOf } = await loadSource('people/walls');
const { everyone: club, members, robotAvatar, skinTones } = await loadSource('avatar-art');
const read = path => readFile(new URL('../src/' + path, import.meta.url), 'utf8').then(text => text.replaceAll('\r\n', '\n'));

const packed = (width, height, label = '') => ({ width, height, label, bytes: new ArrayBuffer(width * height * 4) });
const parcel = label => ({ body: packed(10, 10, label), face: packed(10, 10), blink: packed(6, 2), region: [2, 4, 6, 2] });
const calm = async () => { for (let turn = 0; turn < 40; turn++) await null; };
const memoryShelf = (pictures = new Map()) => ({
  pictures,
  async has(id) { return pictures.has(id); },
  async get(id) { return pictures.get(id); },
  async put(id, person) { pictures.set(id, person); },
});

/** The client with everything around it under the test's hand. */
function studio({ low = false, verdict, shelf = memoryShelf(), hire, has = key => key !== 'robot' } = {}) {
  const errands = [], timers = new Map(), idle = [], workers = [], verdicts = [];
  let last = 0, worker;
  const people = createPeople({
    quality: { widths: { portrait: 480, avatar: 240, face: 128, poster: 600, figure: 320, card: 400 }, preset: 'quick', low }, has, shelf,
    hire: hire ?? (() => {
      worker = { gone: false, postMessage(errand) { errands.push(errand); }, terminate() { this.gone = true; } };
      workers.push(worker);
      return worker;
    }),
    async unpack(person) { return { width: 10, height: 10, region: person.region, bytes: 1000, label: person.body.label }; },
    verdict: { read: () => verdict, write(found) { verdict = found; verdicts.push(found); } },
    idle: job => idle.push(job),
    later(job, milliseconds) { timers.set(++last, { job, milliseconds }); return last; },
    cancel(timer) { timers.delete(timer); },
  });
  return {
    people, errands, timers, idle, workers, verdicts, shelf,
    asked: () => errands.map(({ key, use }) => key + ' ' + use),
    /** Lets every timer of this length run out. */
    async ring(milliseconds) { for (const [id, timer] of [...timers]) if (timer.milliseconds === milliseconds) { timers.delete(id); timer.job(); } await calm(); },
    /** As long as a match waits for the device. */
    async patience() { for (let turn = 0; turn < 8; turn++) await this.ring(seatTurn); },
    async rest() { for (const job of idle.splice(0)) job(); await calm(); },
    async reply(answer) { const { id, key } = errands.at(-1); worker.onmessage({ data: { id, ...answer ?? { drawn: parcel(key) } } }); await calm(); },
    crash() { worker.onerror({}); },
    hello() { worker.onmessage({ data: { ready: true } }); },
    mark(key, { use = 'avatar', visible = true } = {}) {
      const mark = { key, use, there: true, sight: visible, wears: undefined, shows: 'drawing', onPage: () => mark.there, visible: () => mark.sight, wait(waiting) { mark.shows = waiting ? 'nobody' : 'drawing'; }, dress(layers, fade) { mark.wears = mark.shows = layers.label; mark.faded = fade; } };
      people.seen(mark);
      return mark;
    },
  };
}

test('people in sight are drawn first, then the player and the next rival, then the rest in spare time', async () => {
  const room = studio();
  room.people.expect([{ key: 'me', use: 'avatar' }, { key: 'premium-1', use: 'portrait' }], [{ key: 'premium-1', use: 'portrait' }, { key: 'premium-2', use: 'avatar' }]);
  await calm();
  assert.deepEqual(room.asked(), ['me avatar']);
  const below = room.mark('hidden', { visible: false }), above = room.mark('shown');
  await calm();
  assert.equal(room.errands.length, 1, 'one person at a time');
  await room.reply();
  assert.deepEqual(room.asked().slice(1), ['shown avatar'], 'whoever is in sight goes before the rest of the queue');
  await room.reply();
  assert.equal(above.wears, 'shown');
  assert.equal(above.faded, true);
  assert.deepEqual(room.asked().slice(2), ['premium-1 portrait']);
  await room.reply();
  assert.equal(room.errands.length, 3, 'nothing else until there is time to spare');
  await room.rest();
  assert.equal(room.asked()[3], 'hidden avatar');
  await room.reply();
  assert.equal(below.wears, 'hidden');
  assert.equal(below.faded, false, 'nobody sees that one change');
  await room.rest();
  assert.equal(room.asked()[4], 'premium-2 avatar', 'and nobody is drawn twice');
  await room.reply();
  await room.rest();
  assert.equal(room.errands.length, 5);
  assert.deepEqual(room.errands[1], { id: 'shown:avatar:240:quick', key: 'shown', use: 'avatar', width: 240, preset: 'quick' });
  // A worker with nothing left to do is let go.
  await room.ring(10000);
  assert.ok(room.workers[0].gone);
});

test('the figure that is looked at goes before a shelf full of faces', async () => {
  const room = studio();
  room.people.hide(true);
  room.people.expect([{ key: 'me', use: 'avatar' }], []);
  for (const key of ['one', 'two', 'me']) room.mark(key);
  room.mark('big', { use: 'figure' }).first = () => true;
  room.people.hide(false);
  await calm();
  for (let turn = 0; turn < 3; turn++) await room.reply();
  assert.deepEqual(room.asked().slice(0, 2), ['big figure', 'me avatar']);
});

test('in a full picker or ladder the player and the next rival come first', async () => {
  const room = studio();
  room.people.hide(true);
  room.people.expect([{ key: 'me', use: 'avatar' }, { key: 'next', use: 'portrait' }], []);
  for (const key of ['one', 'two', 'next', 'me']) room.mark(key);
  room.people.hide(false);
  await calm();
  for (let turn = 0; turn < 3; turn++) await room.reply();
  assert.deepEqual(room.asked(), ['next avatar', 'me avatar', 'one avatar', 'two avatar']);
});

test('nobody is seen until the sculpture is there: never one person who turns into another', async () => {
  const room = studio(), mark = room.mark('one'), flawed = room.mark('bad');
  assert.equal(mark.shows, 'nobody', 'from the first moment');
  await calm();
  assert.equal(mark.shows, 'nobody');
  await room.reply();
  assert.equal(mark.shows, 'one');
  assert.equal(flawed.shows, 'nobody');
  await room.reply({ failed: 'art' });
  assert.equal(flawed.shows, 'drawing', 'someone who cannot be sculpted is drawn');
  assert.equal(room.mark('one').shows, 'one');

  for (const { failed, able } of [{ failed: 'memory', able: false }, { failed: undefined, able: true }]) {
    const poor = studio(), first = poor.mark('one'), below = poor.mark('two', { visible: false });
    await calm();
    if (able) poor.crash(); else await poor.reply({ failed });
    await calm();
    assert.deepEqual([first.shows, below.shows], ['drawing', 'drawing'], 'no silhouette waits for a worker that has gone');
    const late = poor.mark('three');
    await calm();
    assert.equal(late.shows, 'drawing');
  }
  const shelf = memoryShelf(new Map([['one:avatar:240:quick', parcel('one')]])), old = studio({ verdict: 'unable', shelf });
  assert.equal(old.mark('one').shows, 'drawing', 'a device known to be unable shows today\'s art at once');
  assert.equal(studio().mark('robot').shows, 'drawing', 'and so does whoever is not in the roster');
});

test('a seat without a sculpture is drawn for the whole match, and changes only once nobody looks', async () => {
  const room = studio(), lobby = room.mark('me');
  await calm();
  room.people.play(true);
  assert.equal(lobby.shows, 'drawing', 'no silhouette is carried into a match');
  const plate = room.mark('rival', { use: 'face' });
  assert.equal(plate.shows, 'nobody', 'the device is asked first');
  await calm(); await room.patience();
  assert.equal(plate.shows, 'drawing');
  const again = room.mark('rival', { use: 'face' }), result = room.mark('rival');
  assert.deepEqual([again.shows, result.shows], ['drawing', 'drawing'], 'every later one at once');
  plate.sight = again.sight = false;
  room.people.play(false);
  assert.equal(lobby.shows, 'nobody', 'the lobby goes on waiting');
  assert.deepEqual([result.shows, again.shows], ['drawing', 'nobody'], 'the result keeps the face of the match');
  await calm();
  for (let turn = 0; turn < 8; turn++) { await room.reply(); await room.rest(); }
  assert.ok(room.asked().includes('rival avatar'), 'the person is sculpted all the same');
  assert.equal(room.asked().filter(one => one === 'rival avatar').length, 1, 'and only once');
  assert.equal(again.shows, 'rival');
  assert.equal(result.shows, 'drawing');
  result.sight = false;
  room.people.moved();
  await calm();
  assert.equal(result.shows, 'rival');
  // A portrait that hangs through a rematch sits down with the others.
  room.people.play(true);
  const header = room.mark('peer', { use: 'face' });
  await calm(); await room.patience();
  room.people.play(false);
  await calm();
  for (let turn = 0; turn < 4; turn++) { await room.reply(); await room.rest(); }
  assert.equal(header.shows, 'drawing');
  room.people.play(true);
  assert.equal(header.shows, 'peer');
});

test('the poster hangs in the lobby: a match neither paints it nor seats anyone in its picture', async () => {
  const room = studio(), poster = room.mark('premium-1', { use: 'poster' }), face = room.mark('premium-1');
  await calm();
  assert.deepEqual(room.asked(), ['premium-1 poster']);
  room.people.play(true);
  assert.equal(poster.shows, 'nobody', 'nobody sees it now, so nobody paints it');
  assert.equal(face.shows, 'drawing');
  await room.reply();
  assert.equal(room.mark('premium-1', { use: 'face' }).wears, undefined, 'a figure with a cue is no portrait');
  room.people.play(false);
  await calm();
  assert.equal(poster.wears, 'premium-1');
  const old = studio({ verdict: 'unable' });
  assert.equal(old.mark('premium-1', { use: 'poster' }).shows, 'drawing', 'a device that cannot sculpt is told to paint them at once');
});

test('on a TV or on Low only the people in sight are drawn', async () => {
  const room = studio({ low: true });
  room.people.expect([{ key: 'me', use: 'avatar' }], [{ key: 'premium-2', use: 'avatar' }]);
  const later = room.mark('below', { visible: false });
  await calm(); await room.rest();
  assert.equal(room.errands.length, 0);
  later.sight = true;
  room.people.moved();
  await calm();
  assert.deepEqual(room.asked(), ['below avatar']);
  const phone = { dpr: 3, mobile: true }, desk = { dpr: 1, mobile: false };
  assert.deepEqual(peopleQuality('High', phone, false), { widths: { portrait: 480, avatar: 240, face: 128, poster: 600, figure: 320, card: 400 }, preset: 'quick', low: false });
  assert.deepEqual(peopleQuality('Ultra', desk, false), { widths: { portrait: 360, avatar: 180, face: 96, poster: 400, figure: 260, card: 260 }, preset: 'fine', low: false });
  assert.deepEqual(peopleQuality('Ultra', desk, true), peopleQuality('Low', phone, false));
  assert.deepEqual(peopleQuality('Low', phone, false), { widths: { portrait: 240, avatar: 120, face: 96, poster: 300, figure: 200, card: 200 }, preset: 'quick', low: true });
});

test('the mode cards hang in the lobby like the poster, with whoever the player is now', async () => {
  const room = studio(), card = room.mark('member-7-tone-2', { use: 'card' }), face = room.mark('member-7-tone-2');
  await calm();
  assert.deepEqual(room.asked(), ['member-7-tone-2 card']);
  room.people.play(true);
  assert.deepEqual([card.shows, face.shows], ['nobody', 'drawing'], 'nobody sees it in a match, so nobody paints it');
  await room.reply();
  assert.equal(room.mark('member-7-tone-2', { use: 'face' }).wears, undefined, 'a figure without a wall is no portrait');
  room.people.play(false);
  await calm();
  assert.equal(card.wears, 'member-7-tone-2');
  assert.equal(studio({ verdict: 'unable' }).mark('globe', { use: 'card' }).shows, 'drawing', 'a device that cannot sculpt draws them at once');
  const home = await read('home.ts'), page = await read('people/page.ts');
  assert.match(home, /modeArt\(id, experience, 'mode-' \+ id, playerAvatar\(0\)\)/);
  assert.match(home, /if \(showsPlayer\(id\)\) onAvatarChange\(draw\);/, 'another player, or another outfit, changes the cards');
  assert.match(page, /\[mine, robotAvatar, 'globe'\]\.map\(\(key\): Person => \(\{ key, use: 'card' \}\)\)/, 'and they are sculpted before anyone scrolls to them');
});

test('people who have left the page are not drawn', async () => {
  const room = studio(), first = room.mark('one'), second = room.mark('two');
  await calm();
  second.there = false;
  await room.reply();
  assert.equal(first.wears, 'one');
  assert.deepEqual(room.asked(), ['one avatar']);
});

test('a match and a hidden page begin nobody, and the last one is finished quietly', async () => {
  const room = studio(), first = room.mark('one'), second = room.mark('two');
  await calm();
  room.people.play(true);
  await room.reply();
  assert.equal(first.wears, undefined, 'no swap in a match');
  assert.ok(room.shelf.pictures.has('one:avatar:240:quick'), 'but the work is kept');
  assert.equal(room.errands.length, 1);
  assert.ok(room.workers[0].gone, 'the match gets the memory of the worker');
  room.people.play(false);
  await calm();
  assert.equal(first.wears, 'one');
  assert.deepEqual(room.asked(), ['one avatar', 'two avatar']);
  room.people.hide(true);
  await room.reply();
  room.mark('three');
  await calm();
  assert.equal(second.wears, 'two');
  assert.equal(room.errands.length, 2);
  room.people.hide(false);
  await calm();
  assert.equal(room.errands.length, 3);
});

test('a seat keeps the art it started the match with', async () => {
  const room = studio();
  room.people.expect([{ key: 'me', use: 'avatar' }, { key: 'me', use: 'face' }], []);
  await calm(); await room.reply(); await room.reply();
  const rival = room.mark('rival');
  await calm();
  room.people.play(true);
  const plate = room.mark('me', { use: 'face' }), other = room.mark('rival', { use: 'face' });
  assert.equal(plate.wears, 'me', 'whoever is ready sits down as a sculpture, before anything is painted');
  assert.equal(plate.faded, false);
  await room.reply();
  const again = room.mark('rival', { use: 'face' }), result = room.mark('rival');
  await calm(); await room.patience();
  for (const seat of [rival, other, again, result]) assert.equal(seat.wears, undefined, 'today\'s drawing to the end');
  assert.equal(room.mark('me', { use: 'face' }).wears, 'me');
  room.people.play(false);
  assert.equal(result.wears, 'rival');
  room.people.play(true);
  assert.equal(room.mark('rival').wears, 'rival', 'the next match starts afresh');
});

test('a match reads the device once for a person it meets, and a slow answer comes too late', async () => {
  const shelf = memoryShelf(new Map([['me:avatar:240:quick', parcel('me')]]));
  const room = studio({ shelf });
  room.people.play(true);
  const plate = room.mark('me', { use: 'face' }), bill = room.mark('me');
  await calm();
  assert.equal(bill.wears, 'me');
  assert.equal(plate.wears, 'me', 'the other square picture stands in, so that a seat has one art');
  assert.equal(room.errands.length, 0);
  let open;
  shelf.get = id => new Promise(resolve => { open = () => resolve(parcel(id)); });
  const late = room.mark('peer');
  await room.patience();
  open(); await calm();
  assert.equal(late.wears, undefined);
  assert.equal(room.mark('peer').wears, undefined);
});

test('a match that gets only one of two pictures in time wears that one everywhere', async () => {
  const shelf = memoryShelf(), room = studio({ shelf });
  shelf.get = id => id.includes('avatar') ? Promise.resolve(parcel('me')) : new Promise(() => {});
  room.people.play(true);
  const plate = room.mark('me', { use: 'face' }), bill = room.mark('me');
  await room.ring(seatTurn);
  assert.equal(bill.wears, undefined, 'the other one still has time');
  await room.patience();
  assert.equal(bill.wears, 'me');
  assert.equal(plate.wears, 'me');
});

test('the player and the next rival are fetched from the device before a match can need them', async () => {
  const shelf = memoryShelf(new Map([['me:face:128:quick', parcel('me')], ['me:avatar:240:quick', parcel('me')]])), room = studio({ shelf });
  room.people.hide(true);
  room.people.expect([{ key: 'me', use: 'avatar' }, { key: 'me', use: 'face' }], []);
  await calm();
  room.people.play(true);
  assert.equal(room.mark('me', { use: 'face' }).wears, 'me', 'at once, not after a read');
  assert.equal(room.errands.length, 0);
});

test('a scoreboard that is built anew with every shot leaves nothing behind', async () => {
  const room = studio();
  room.people.play(true);
  const first = room.mark('rival', { use: 'face' });
  await calm();
  first.there = false;
  room.mark('rival', { use: 'face' });
  let asked = 0;
  first.onPage = () => { asked++; return false; };
  room.mark('rival', { use: 'face' });
  room.people.play(false);
  await calm();
  assert.equal(asked, 0, 'the first plate is long forgotten');
});

test('a browser without a canvas to spare keeps that drawing and goes on with the others', async () => {
  const room = studio(), poor = room.mark('one'), same = room.mark('one'), next = room.mark('two');
  poor.dress = () => { throw new TypeError('context is null'); };
  await calm(); await room.reply();
  assert.equal(same.wears, 'one');
  assert.equal(poor.shows, 'drawing');
  await room.reply();
  assert.equal(next.wears, 'two');
  assert.equal(room.errands.length, 2);
});

test('spare time asked for before a match is asked for again after it', async () => {
  const room = studio();
  room.people.expect([], [{ key: 'premium-2', use: 'avatar' }]);
  await calm();
  room.people.play(true);
  await room.rest();
  room.people.play(false);
  await calm();
  assert.equal(room.errands.length, 0);
  await room.rest();
  assert.equal(room.errands.length, 1);
});

test('a person already on the device is not drawn again', async () => {
  const shelf = memoryShelf(new Map([['me:avatar:240:quick', parcel('kept')], ['premium-2:avatar:240:quick', parcel('kept')]]));
  const room = studio({ shelf }), mark = room.mark('me');
  room.people.expect([], [{ key: 'premium-2', use: 'avatar' }]);
  await calm(); await room.rest();
  assert.equal(mark.wears, 'kept');
  assert.equal(room.workers.length, 0, 'the worker is not even loaded');
  const late = room.mark('me');
  assert.equal(late.wears, 'kept', 'a late element is dressed before it is painted');
  assert.equal(late.faded, false);
});

test('a slow first person, a full memory or a missing worker leave today\'s art for good', async () => {
  const slow = studio(), mark = slow.mark('one');
  await calm();
  slow.hello();
  await slow.ring(firstLimit);
  assert.deepEqual(slow.verdicts, ['unable']);
  assert.ok(slow.workers[0].gone);
  slow.mark('two');
  await calm();
  assert.equal(slow.errands.length, 1);
  assert.equal(mark.wears, undefined);

  const full = studio();
  full.mark('one');
  await calm();
  await full.reply({ failed: 'memory' });
  assert.deepEqual(full.verdicts, ['unable']);

  const old = studio({ hire: () => { throw new TypeError('Module scripts are not supported'); } });
  old.mark('one');
  await calm();
  assert.deepEqual(old.verdicts, ['unable']);

  const crashed = studio();
  crashed.mark('one');
  await calm();
  crashed.hello(); crashed.crash();
  assert.deepEqual(crashed.verdicts, ['unable']);

  const later = studio({ verdict: 'unable', shelf: memoryShelf(new Map([['one:avatar:240:quick', parcel('one')]])) });
  const never = later.mark('one');
  later.people.expect([{ key: 'two', use: 'avatar' }], []);
  await calm(); await later.rest();
  assert.equal(never.wears, undefined);
  assert.equal(later.workers.length, 0);
});

test('what is not the device\'s fault is not held against it', async () => {
  const offline = studio();
  offline.mark('one');
  await calm();
  offline.crash();
  assert.deepEqual(offline.verdicts, [], 'a worker that could not be fetched is tried again next time');

  const far = studio();
  far.mark('one');
  await calm(); await far.ring(firstLimit); await far.ring(60000);
  assert.deepEqual(far.verdicts, [], 'nor is a worker that takes long to arrive');
  assert.ok(far.workers[0].gone);

  const proven = studio();
  proven.mark('one'); proven.mark('two');
  await calm(); await proven.reply();
  assert.deepEqual(proven.verdicts, ['able']);
  await proven.ring(60000);
  assert.deepEqual(proven.verdicts, ['able'], 'a device that has drawn before only stops for this visit');
  assert.ok(proven.workers[0].gone);

  // A match takes the processor and a hidden page the clock: neither is timed.
  const paused = studio();
  paused.mark('one');
  await calm();
  paused.hello();
  assert.equal([...paused.timers.values()].filter(({ milliseconds }) => milliseconds === firstLimit).length, 1);
  paused.people.play(true);
  await paused.ring(firstLimit);
  assert.deepEqual(paused.verdicts, []);
  paused.people.play(false);
  paused.people.hide(true);
  await paused.ring(firstLimit);
  paused.people.hide(false);
  assert.equal([...paused.timers.values()].filter(({ milliseconds }) => milliseconds === firstLimit).length, 1);

  const flawed = studio(), bad = flawed.mark('bad'), good = flawed.mark('good');
  await calm();
  await flawed.reply({ failed: 'art' });
  assert.equal(flawed.asked()[1], 'good avatar', 'one that cannot be drawn does not hold up the others');
  await flawed.reply();
  assert.equal(bad.wears, undefined);
  assert.equal(good.wears, 'good');
  assert.equal(flawed.errands.length, 2);
});

/** As much of IndexedDB as the shelf uses. */
function fakeStorage() {
  const stores = {};
  const request = work => { const asked = {}; queueMicrotask(() => { asked.result = work(); asked.onsuccess?.(); }); return asked; };
  const base = {
    createObjectStore(name, { keyPath } = {}) { stores[name] = { rows: new Map(), keyPath }; },
    transaction() {
      const work = { objectStore: name => { const { rows, keyPath } = stores[name]; return {
        get: id => request(() => rows.get(id)), getAll: () => request(() => [...rows.values()]),
        put: (value, id = value[keyPath]) => request(() => { rows.set(id, structuredClone(value)); }), delete: id => request(() => { rows.delete(id); }),
      }; } };
      setTimeout(() => work.oncomplete?.());
      return work;
    },
  };
  return { stores, open() { const asked = { result: base }; queueMicrotask(() => { if (!stores.cards) asked.onupgradeneeded(); asked.onsuccess?.(); }); return asked; } };
}

test('finished people are kept for the next visit, a new version of the art clears them, and the shelf stays small', async () => {
  const storage = fakeStorage(), person = parcel('one'), size = 2 * 400 + 48;
  let now = 0;
  const open = (version, limit) => openShelf(version, limit, () => storage, () => ++now);
  await open(1).put('one', person);
  assert.equal((await open(1).get('one')).body.label, 'one');
  assert.equal(await open(1).has('one'), true);
  const next = open(2, 2 * size);
  assert.equal(await next.get('one'), undefined);
  assert.equal(storage.stores.pictures.rows.size, 0, 'the old pictures are gone');
  for (const id of ['a', 'b']) await next.put(id, person);
  await next.get('a');
  await next.put('c', person);
  assert.deepEqual([...storage.stores.pictures.rows.keys()].sort(), ['2|a', '2|c'], 'the longest unused one makes room');
  assert.equal(await next.has('b'), false);
});

test('storage that is only slow to open is used once it has', async () => {
  const storage = fakeStorage(), late = openShelf(1, 1e6, () => ({ open() { const asked = {}; setTimeout(() => {
    const inner = storage.open();
    inner.onupgradeneeded = () => { asked.result = inner.result; asked.onupgradeneeded(); };
    inner.onsuccess = () => { asked.result = inner.result; asked.onsuccess(); };
  }, 30); return asked; } }), () => 0, 5);
  assert.equal(await late.get('one'), undefined, 'nobody waits for it');
  await new Promise(resolve => { setTimeout(resolve, 60); });
  await late.put('one', parcel('one'));
  assert.equal((await late.get('one')).body.label, 'one');
  // Another tab made room for its own pictures.
  storage.stores.pictures.rows.clear();
  assert.equal(await late.get('one'), undefined);
  assert.equal(await late.has('one'), false);
});

test('storage that fails, throws or never answers is only an empty shelf', async () => {
  const broken = [
    () => { throw new Error('SecurityError'); },
    () => ({ open() { const asked = {}; queueMicrotask(() => asked.onerror()); return asked; } }),
    () => ({ open: () => ({}) }),
  ];
  for (const factory of broken) {
    const shelf = openShelf(1, 1e6, factory, () => 0, 5);
    assert.equal(await shelf.get('one'), undefined);
    assert.equal(await shelf.has('one'), false);
    await shelf.put('one', parcel('one'));
  }
  const storage = fakeStorage(), closed = openShelf(1, 1e6, () => storage);
  await closed.put('one', parcel('one'));
  storage.open().result.transaction = () => { throw new Error('InvalidStateError'); };
  assert.equal(await closed.get('one'), undefined);
  await closed.put('two', parcel('two'));
  assert.equal(await closed.has('two'), false);
});

/** Just enough of a page: elements with children, marks to search for, and observers the test fires itself. */
function fakePage(run) {
  class Element {
    constructor(tag, dataset = {}) { Object.assign(this, { tag, dataset, children: [], parent: undefined, attributes: {}, log: [] }); this.style = { setProperty(name, value) { this[name] = value; }, getPropertyValue(name) { return this[name] ?? ''; } }; this.classes = new Set(); this.classList = { toggle: (name, on) => { this.classes[on ? 'add' : 'delete'](name); } }; }
    get isConnected() { return this === body || Boolean(this.parent?.isConnected); }
    append(...nodes) { for (const node of nodes) { node.remove(); node.parent = this; this.children.push(node); } }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = undefined; }
    replaceWith(node) { const { parent } = this; node.remove(); parent.children[parent.children.indexOf(this)] = node; node.parent = parent; this.parent = undefined; }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; if (name === 'data-person') delete this.dataset.person; }
    matches() { return 'person' in this.dataset; }
    querySelectorAll() { return this.children.flatMap(child => [...child.matches() ? [child] : [], ...child.querySelectorAll()]); }
    get innerHTML() { return this.markup ?? ''; }
    set innerHTML(markup) { this.markup = markup; this.children = []; }
    closest(tag) { return this.tag === tag ? this : this.parent?.closest(tag); }
    get parentElement() { return this.parent; }
    addEventListener(name, act) { this['on' + name] = act; }
    toBlob(done) { page.blob = done; }
    getContext() { return { drawImage: (...args) => this.log.push(args), putImageData: (...args) => this.log.push(args) }; }
  }
  const body = new Element('body'), page = { body, Element, add: undefined, sight: undefined };
  const fakes = {
    Element, document: { createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag) },
    MutationObserver: class { constructor(changed) { page.add = (parent, node) => { parent.append(node); changed([{ addedNodes: [node] }]); }; } observe() {} },
    IntersectionObserver: class { constructor(changed) { page.sight = (target, isIntersecting) => changed([{ target, isIntersecting }]); } observe() {} unobserve() {} },
  };
  const before = Object.keys(fakes).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries(fakes)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  try { return run(page); } finally {
    for (const [name, was] of before) if (was) Object.defineProperty(globalThis, name, was); else delete globalThis[name];
  }
}
const sheets = { width: 200, height: 200, region: [50, 80, 100, 30], bytes: 0, body: 'BODY', face: 'FACE', blink: 'BLINK' };

test('every drawing of a person is found, early or late, and replaced in its own place', t => fakePage(({ body, Element }) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const seen = [], drawing = () => { const svg = new Element('svg', { person: 'member-7-tone-2', use: 'avatar' }); svg.style.setProperty('--av-delay', '-2.10s'); return svg; };
  const circle = new Element('span'), early = drawing(), after = new Element('i');
  circle.append(early, after); body.append(circle);
  let still = false;
  const people = { seen: mark => seen.push(mark), moved() {} };
  watchPage(people, body, () => still);
  assert.equal(seen.length, 1);
  assert.deepEqual([seen[0].key, seen[0].use, seen[0].onPage(), seen[0].visible()], ['member-7-tone-2', 'avatar', true, false]);
  seen[0].wait(true);
  assert.ok(early.classes.has('person-wait'));
  assert.deepEqual([early.style['--wall'], early.style['--wall-lit']], members[6].bg, 'the silhouette stands before their own wall');
  seen[0].wait(false);
  assert.ok(!early.classes.has('person-wait'));
  seen[0].wait(true);
  seen[0].dress(sheets, true);
  const [person, sibling] = circle.children;
  assert.equal(sibling, after, 'nothing around it moves');
  assert.equal(person.className, 'person');
  assert.equal(person.attributes['aria-hidden'], 'true');
  assert.equal(person.style['--av-delay'], '-2.10s');
  assert.deepEqual(person.children.map(child => child.tag), ['canvas', 'span', 'svg'], 'the drawing fades off the top');
  assert.equal(early.dataset.person, undefined, 'and is not found again');
  assert.ok(early.classes.has('person-wait'), 'the silhouette fades, not the drawing under it');
  t.mock.timers.tick(400);
  assert.deepEqual(person.children.map(child => child.tag), ['canvas', 'span']);

  still = true;
  const calm = drawing();
  circle.append(calm);
  watchPage(people, body, () => still);
  seen.at(-1).dress(sheets, true);
  assert.equal(circle.children.at(-1).children.length, 2, 'with reduced motion it is simply there');
}));

test('a rival is drawn only when it is certain that no sculpture comes, and then once', () => fakePage(({ body, Element }) => {
  const seen = [], frames = ['portrait', 'face'].map(use => new Element('svg', { person: 'premium-2', use, empty: '' }));
  body.append(...frames);
  watchPage({ seen: mark => seen.push(mark), moved() {} }, body, () => true);
  for (const mark of seen) mark.wait(true);
  assert.deepEqual(frames.map(frame => frame.innerHTML), ['', ''], 'behind the silhouette there is nothing');
  for (const mark of seen) mark.wait(false);
  const [portrait, face] = frames.map(frame => frame.innerHTML);
  assert.match(portrait, /^<defs>.*id="drawn0-p2/);
  assert.match(face, /^<defs>.*id="drawn1-f2/, 'with ids of its own');
  frames[0].innerHTML = 'kept';
  seen[0].wait(true); seen[0].wait(false);
  assert.equal(frames[0].innerHTML, 'kept');
}));

test('an element that arrives later or comes into sight is told of', () => fakePage(page => {
  const seen = [];
  let moved = 0;
  watchPage({ seen: mark => seen.push(mark), moved: () => moved++ }, page.body, () => false);
  const plate = new page.Element('button'), svg = new page.Element('svg', { person: 'premium-1', use: 'face' });
  plate.append(svg);
  page.add(page.body, plate);
  assert.deepEqual(seen.map(mark => mark.key), ['premium-1']);
  page.sight(svg, true);
  assert.equal(seen[0].visible(), true);
  page.sight(svg, false);
  assert.equal(seen[0].visible(), false);
  assert.equal(moved, 2);
  page.add(page.body, plate);
  assert.equal(seen[1], seen[0], 'the same place is the same mark');
  svg.remove();
  assert.equal(seen[0].onPage(), false);
}));

test('the rivals of the poster stay in their groups inside its drawing: shadows, then pictures, or painted where there are none', t => fakePage(page => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { body, Element } = page, urls = [], { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = () => { urls.push('blob:' + urls.length); return urls.at(-1); };
  URL.revokeObjectURL = url => { urls.splice(urls.indexOf(url), 1); };
  try {
    const seen = [], art = new Element('span'), svg = new Element('svg');
    const groups = ['premium-1', 'premium-4'].map(key => { const group = new Element('g', { person: key, use: 'poster' }); group.innerHTML = '<path/>'; group.append(new Element('path')); return group; });
    art.append(svg); svg.append(new Element('hall'), ...groups, new Element('table')); body.append(art);
    let still = false;
    watchPage({ seen: mark => seen.push(mark), moved() {} }, body, () => still);
    page.sight(art, true);
    assert.deepEqual(seen.map(mark => [mark.key, mark.use, mark.visible()]), [['premium-1', 'poster', true], ['premium-4', 'poster', true]], 'in sight with the frame they hang in');
    const [left, right] = groups, sheet = new Element('canvas'), pictures = { ...sheets, body: sheet };
    seen[0].dress(pictures, true);
    page.blob({});
    const [shadow, image] = left.children;
    assert.deepEqual([shadow.tag, image.tag, image.attributes.x, image.attributes.y, image.attributes.width, image.attributes.height, image.attributes.opacity], ['path', 'image', '180', '0', '300', '250', '0'], 'unseen until it is there');
    image.onload();
    assert.deepEqual([image.attributes.class, image.attributes.opacity, urls.length], ['poster-person', undefined, 0], 'it fades in, and its address is given back');
    assert.equal(left.children.length, 2);
    t.mock.timers.tick(400);
    assert.deepEqual(left.children, [image], 'the shadow is gone');
    assert.deepEqual(svg.children.map(({ tag }) => tag), ['hall', 'g', 'g', 'table'], 'between the hall and the table as before');
    still = true;
    seen[1].dress(pictures, true);
    page.blob({});
    right.children[1].onload();
    t.mock.timers.tick(0);
    assert.deepEqual(right.children.map(({ attributes }) => [attributes.x, attributes.class]), [['348', '']], 'with reduced motion it is simply there');

    seen[0].wait(false);
    assert.match(left.innerHTML, /^<defs>.*<\/g>$/, 'the painted champion');
    seen[0].wait(true);
    assert.equal(left.innerHTML, '<path/>', 'or nobody in particular');
    seen[1].dress(pictures, false);
    page.blob(null);
    assert.match(right.innerHTML, /^<defs>/, 'a browser that cannot hand out the picture paints as well');
    seen[1].dress(pictures, false);
    page.blob({});
    right.children.at(-1).onerror();
    assert.match(right.innerHTML, /^<defs>/);
    assert.equal(urls.length, 0);
  } finally { Object.assign(URL, { createObjectURL, revokeObjectURL }); }
}));

test('who meets whom on a mode card stays in the scene as well, and is drawn there where no sculpture comes', t => fakePage(page => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { body, Element } = page, { createObjectURL, revokeObjectURL } = URL;
  Object.assign(URL, { createObjectURL: () => 'blob:1', revokeObjectURL() {} });
  try {
    const seen = [], art = new Element('span'), svg = new Element('svg'), place = key => { const group = new Element('g', { person: key, use: 'card' }); group.innerHTML = '<path/>'; group.append(new Element('path')); return group; };
    const [you, globe] = [place('member-3-tone-2'), place('globe')];
    art.append(svg); svg.append(you, globe); body.append(art);
    watchPage({ seen: mark => seen.push(mark), moved() {} }, body, () => true);
    page.sight(art, true);
    assert.deepEqual(seen.map(mark => [mark.key, mark.use, mark.visible()]), [['member-3-tone-2', 'card', true], ['globe', 'card', true]]);
    seen[0].dress({ ...sheets, body: new Element('canvas') }, false);
    page.blob({});
    const { attributes } = you.children.at(-1);
    assert.deepEqual([attributes.x, attributes.y, attributes.width, attributes.height], ['0', '0', '180', '150'], 'the whole of its place');
    for (const mark of seen) {
      mark.wait(false);
      assert.match(mark === seen[0] ? you.innerHTML : globe.innerHTML, /^<(defs|g)[ >].*<\/g>$/s, 'the portrait, or the drawn globe');
      mark.wait(true);
    }
    assert.deepEqual([you.innerHTML, globe.innerHTML], ['<path/>', '<path/>']);
  } finally { Object.assign(URL, { createObjectURL, revokeObjectURL }); }
}));

test('a sculpture is a body, a head and, for those who blink, the shut eyes where the eyes are', () => fakePage(() => {
  const member = figure(sheets, { key: 'member-7-tone-2', use: 'avatar' }), [body, head] = member.children;
  assert.deepEqual([body.className, body.width, body.height], ['person-body', 200, 200]);
  assert.deepEqual(body.log, [['BODY', 0, 0, 200, 200]]);
  assert.equal(head.className, 'person-head av-head');
  const lids = head.children[1];
  assert.equal(lids.className, 'person-lids');
  assert.deepEqual([lids.width, lids.height, lids.style.left, lids.style.top, lids.style.width, lids.style.height], [100, 30, '25%', '40%', '50%', '15%']);
  assert.equal(figure(sheets, { key: 'premium-1', use: 'avatar' }).children[1].children.length, 1, 'rivals do not blink today either');
  assert.equal(figure(sheets, { key: 'robot', use: 'face' }).children[1].children.length, 2, 'the robot does');
}));

test('pictures from the device are decoded once and their bitmaps closed, plain ones are laid out as they are', async () => {
  const opened = [], page = fakePage(({ Element }) => Element), before = { document: globalThis.document, createImageBitmap: globalThis.createImageBitmap, ImageData: globalThis.ImageData };
  globalThis.document = { createElement: tag => new page(tag) };
  globalThis.createImageBitmap = async blob => { const bitmap = { type: blob.type, open: true, close() { this.open = false; } }; opened.push(bitmap); return bitmap; };
  globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  try {
    const small = (width, height) => ({ width, height, type: 'image/webp', bytes: new ArrayBuffer(4) });
    const person = await unpack({ body: small(20, 20), face: small(20, 20), blink: small(6, 2), region: [2, 4, 6, 2] });
    assert.deepEqual(opened.map(({ type, open }) => [type, open]), Array(3).fill(['image/webp', false]));
    assert.deepEqual([person.width, person.height, person.blink.width, person.bytes], [20, 20, 6, 4 * (800 + 12)]);
    const plain = await unpack({ ...parcel('one'), region: [2, 4, 6, 2] });
    assert.equal(plain.body.log[0][0].data.length, 400);
    assert.equal(opened.length, 3);
  } finally { Object.assign(globalThis, before); }
});

test('the movements of the drawings carry over to the layers, in per cent and on the same rhythm', async () => {
  const skin = await read('skin.css');
  const rule = selector => skin.split('\n').find(line => line.trim().startsWith(selector + ' {')) ?? assert.fail(selector);
  assert.equal(rule('.av-eyes').replace('av-eyes', 'person-lids').replace('av-blink', 'person-blink'), skin.match(/\n(  \.person-lids \{ animation: person-blink .*)/)[1]);
  assert.match(skin, /\n  \.avatar-choice:not\(:hover, :focus-visible, \[aria-pressed="true"\]\) \.person-lids \{ animation: none; \}/);
  // The eyes are shut around the moment they are smallest in a drawing.
  const [, closed] = skin.match(/@keyframes av-blink [^\n]* ([\d.]+)% \{ transform: scaleY\(\.08\)/);
  const [, from, to] = skin.match(/@keyframes person-blink \{ 0%, [\d.]+%, [\d.]+%, 100% \{ opacity: 0; \} ([\d.]+)%, ([\d.]+)% \{ opacity: 1; \} \}/);
  assert.ok(+from <= +closed && +closed <= +to && to - from < 4);
  for (const name of ['av-sway', 'av-breathe', 'av-nod', 'av-cheer']) assert.doesNotMatch(skin.match(new RegExp(`@keyframes ${name} .*`))[0], /px/, name);
  assert.match(skin, /\n\.person-head \{ transform-box: border-box; transform-origin: 50% 70%; \}/);
  assert.doesNotMatch(skin, /\.person[^,{]* \.av-/, 'the drawing that fades off a sculpture keeps its own pivots');
  assert.match(skin, /\.person canvas \{[^}]*touch-action: auto;/, 'a list is still scrolled by a finger on a portrait');
  assert.match(skin, /is-runner-up \.av-head \{ animation: none; transform: rotate\(5deg\) translateY\(2%\); \}/);
  const breathing = skin.split('\n').filter(line => /animation: (av|person)-breathe/.test(line)).map(line => line.replace(/av-body|person-body/, 'BODY').replace(/(av|person)-breathe/, 'BREATHE'));
  assert.equal(breathing.length, 2);
  assert.equal(breathing[0], breathing[1], 'a sculpture breathes wherever a drawing does');
  // All of it only where motion is welcome.
  const lively = skin.slice(skin.indexOf('@media (prefers-reduced-motion: no-preference) {\n  .av-eyes'), skin.indexOf('@keyframes av-blink'));
  for (const animated of skin.matchAll(/animation: person-[\w-]+/g)) assert.ok(lively.includes(animated[0]), animated[0]);
  assert.match(skin, /\.person-lids \{ position: absolute; opacity: 0; \}/);
  assert.equal(skin.match(/animation: person-arrive (\S+)/)[1], skin.match(/animation: person-leave (\S+)/)[1], 'the poster takes as long');
  const [, fade] = skin.match(/animation: person-leave \.(\d+)s/), [, time] = (await read('people/page.ts')).match(/fadeTime = (\d+);/);
  assert.ok(+time >= fade * 10, 'the drawing is gone only once it has faded');
});

test('only people of the roster are marked, by name and use, and everyone else is exactly as before', async () => {
  const { avatarMarkup } = await loadSource('player-avatars'), { bossFace, bossPortrait, rivalArt, rivalFrame } = await loadSource('showdown-art');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><svg /></svg>', has = key => inRoster(['member-7', 'member-8-tone-2', 'arena-0'], key);
  assert.equal(marked(svg, 'member-7-tone-3', 'face', has), svg.replace('<svg ', '<svg data-person="member-7-tone-3" data-use="face" '));
  assert.equal(marked(svg, 'member-8-tone-3', 'face', has), svg);
  assert.equal(marked(svg, 'member-77-tone-3', 'face', has), svg);
  assert.equal(marked(svg, rivalKey('arena', 0), 'portrait', has).match(/data-person="([^"]+)"/)[1], 'arena-0');
  const before = globalThis.document, element = () => ({ style: {}, setAttribute() {}, append() {}, prepend() {} });
  globalThis.document = { createElement: element, querySelector: element };
  try {
    for (const [key, markup] of [['member-7-tone-2', avatarMarkup('member-7-tone-2')], ['robot', avatarMarkup('robot')], ['premium-1', rivalFrame('premium', 1, 'x', 'portrait')], ['neon-4', rivalFrame('neon', 4, 'x', 'face')], ['cartoon-1', rivalFrame('cartoon', 1, 'x', 'face')]]) {
      assert.equal(/data-person/.test(markup), drawn(key), key);
      if (drawn(key)) assert.ok(markup.includes(`data-person="${key}"`));
    }
  } finally { globalThis.document = before; }
  for (const [use, art] of [['portrait', bossPortrait], ['avatar', bossFace], ['face', bossFace]]) {
    assert.equal(rivalFrame('cartoon', 3, 'x', use), art('cartoon', 3, 'x'), 'Toon Town is drawn at once');
    const frame = rivalFrame('arena', 3, 'x', use), whole = art('arena', 3, 'x');
    assert.match(frame, / data-empty [^>]*><\/svg>$/, 'the others wait in an empty frame');
    const filled = frame.replace(/ data-[\w-]+(="[^"]*")?/g, '').replace('></svg>', '>' + rivalArt('arena-3', use, 'x') + '</svg>');
    assert.equal(filled, whole.replace(' xmlns="http://www.w3.org/2000/svg"', ''), 'and, filled, are the drawing');
  }
  assert.ok(roster.every(key => !/^cartoon/.test(key)), 'Toon Town keeps its flat people (the robot too: world-cartoon.test.mjs)');
});

test('everyone but Toon Town is in the roster, and has a wall to be waited for at', async () => {
  const everyone = [...['premium', 'arena', 'neon'].flatMap(world => [0, 1, 2, 3, 4].map(seat => rivalKey(world, seat))), ...club.map((_, member) => 'member-' + (member + 1)), robotAvatar, 'globe'];
  assert.deepEqual([...roster].sort(), [...everyone].sort());
  assert.ok(artVersion > 1);
  for (const key of everyone) for (const colour of wallOf(key)) assert.match(colour, /^#[0-9a-f]{6}$/, key);
  const own = everyone.filter(key => !key.startsWith('member-') && wallOf(key) === members[0].bg);
  assert.deepEqual(own, [], 'nobody borrows the wall of the first member');
  const skin = await read('skin.css');
  assert.match(skin, /\n\.person-wait > \* \{ display: none; \}/, 'nothing of the drawing shows');
  assert.match(skin, /\n\.person-wait \{ background: url\("\.\/art\/someone\.svg"\) [^}]*var\(--wall-lit\), var\(--wall\)/);
});

test('the roster the page reads and the cast the worker draws are the same people', async () => {
  const cast = await loadSource('people/cast');
  const keys = [robotAvatar, 'globe', ...['premium', 'arena', 'neon', 'cartoon'].flatMap(world => [0, 1, 2, 3, 4].map(seat => rivalKey(world, seat))),
    ...club.flatMap((_, member) => skinTones.map((_, tone) => `member-${member + 1}-tone-${tone + 1}`)), 'member-3-tone-2-wear-4', 'member-30-tone-1-wear-10', 'member-3-tone-2-wear-11'];
  for (const key of keys) assert.equal(drawn(key), cast.has(key), key + ': name everyone in cast.ts in the list of roster.ts too');
  for (const key of roster) assert.ok(keys.some(one => one === key || one.startsWith(key + '-tone-')), key + ' is nobody');
});

test('the art hands over what the page expects: one rival, one member and the robot, small', async () => {
  const { portrait } = await loadSource('people/cast'), member = roster.find(key => key.startsWith('member-'));
  const people = [[roster.find(key => !key.startsWith('member-')), ['portrait', 'avatar', 'face']], [member && (/-tone-/.test(member) ? member : member + '-tone-1'), ['avatar', 'face']], [robotAvatar, ['avatar', 'face']]];
  for (const [key, uses] of people) for (const use of key ? uses : []) {
    const { body, face, blink, region } = portrait(key, 60, 'quick', { use }), name = key + ' ' + use, height = use === 'portrait' ? 70 : 60;
    for (const picture of [body, face]) assert.deepEqual([picture.width, picture.height, picture.data.length], [60, height, 240 * height], name);
    assert.ok(body.data.every((value, index) => index % 4 !== 3 || value === 255), name + ': the backdrop covers every pixel of the body');
    assert.deepEqual([blink.width, blink.height], region.slice(2), name);
    assert.ok(region[0] >= 0 && region[1] >= 0 && region[0] + region[2] <= 60 && region[1] + region[3] <= height, name + ': the eyes are on the picture');
  }
});

test('the art stays off the page: only the worker reads the cast', async () => {
  for (const file of await readdir(new URL('../src', import.meta.url), { recursive: true })) {
    if (!file.endsWith('.ts') || file.endsWith('people.worker.ts')) continue;
    assert.doesNotMatch(await read(file.replaceAll('\\', '/')), /from '\.{1,2}\/(people\/)?cast'/, file);
  }
});

test('the match says when it is on, and its seats ask for the picture that fits their size', async () => {
  const main = await read('main.ts');
  assert.match(main, /runMatchLoop\(engine, \(elapsed, graphics\) => \{\n  peopleAtTable\(!finished \|\| Boolean\(shotReplay\)\);/);
  assert.equal(main.match(/peopleAtTable\(true\);/g).length, 2);
  const start = await read('bootstrap.ts');
  assert.ok(start.indexOf('await chooseGame(') < start.indexOf('peopleAtTable(true);') && start.indexOf('peopleAtTable(true);') < start.indexOf("import('./main')"), 'and nobody is begun while the table is built');
  assert.ok(main.indexOf('peopleAtTable(true);') < main.indexOf('syncModalAvatars();'), 'before the first portrait is hung');
  assert.match(main, /const use = place === 'plate' \|\| place === 'details' \? 'face' : 'avatar';/);
});

test('a champion has one face: in a duel and in the final of their city', async () => {
  const main = await read('main.ts'), { cities } = await loadSource('circuit'), { careerStage, careerStages } = await loadSource('career');
  const [source] = main.match(/\nfunction seatBoss\([\s\S]*?\n\}/), boss = new Function('mode', 'cities', 'careerStage', source + '\nreturn seatBoss();');
  const last = careerStages.length - 1, at = mode => boss(mode, cities, careerStage);
  cities.forEach((city, seat) => {
    for (const game of ['pool', 'snooker', 'nineball']) assert.equal(at({ kind: 'computer', game, city: { ...city }, stage: last }), seat, city.id);
    assert.equal(at({ kind: 'computer', game: 'pool', city, stage: last - 1 }), -1, 'before it one plays the robot');
    assert.equal(at({ kind: 'showdown', boss: seat }), seat);
  });
  assert.equal(at({ kind: 'training' }), -1);
  assert.match(main, /const boss = seat \? seatBoss\(\) : -1, key = place \+ boss;\n  if \(boss < 0\) return avatarMarkup\(seatAvatar\(seat\), use\);/);
});

/** The worker itself, with a cast of two. */
async function hireWorker(scope) {
  const cast = `export const has = key => key !== 'nobody';
    export function portrait(key, width, preset, { use }) {
      if (key === 'huge') throw new RangeError('Array buffer allocation failed');
      const picture = (width, height) => ({ width, height, data: new Uint8ClampedArray(new ArrayBuffer(width * height * 4 + 8), 8).fill(200) });
      return { body: picture(width, width), face: picture(width, width), blink: picture(4, 2), region: [1, 2, 4, 2], ms: [] };
    }`;
  const { outputFiles: [{ text }] } = await build({
    entryPoints: [new URL('../src/people/people.worker.ts', import.meta.url).pathname.replace(/^\/(?=\w:)/, '')], bundle: true, write: false, format: 'iife', target: 'es2018', logLevel: 'silent',
    plugins: [{ name: 'cast', setup(it) { it.onResolve({ filter: /\/cast$/ }, () => ({ path: 'cast', namespace: 'fake' })); it.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({ contents: cast })); } }],
  });
  const replies = [];
  scope.postMessage = (reply, transfer) => replies.push([reply, transfer]);
  new Function('self', 'OffscreenCanvas', 'console', text)(scope, scope.OffscreenCanvas, { warn() {} });
  return { replies, async ask(key) { await scope.onmessage({ data: { id: key, key, use: 'avatar', width: 8, preset: 'quick' } }); return replies.at(-1); } };
}

test('the worker draws one person, sends the pixels and keeps a small copy, or the pixels where it cannot encode', async () => {
  const plain = await hireWorker({});
  assert.deepEqual(plain.replies[0][0], { ready: true });
  const [reply, transfer] = await plain.ask('member-1-tone-1');
  assert.equal(reply.kept, undefined);
  assert.equal(reply.drawn.body.bytes.byteLength, 8 * 8 * 4, 'only the picture, not the memory around it');
  assert.equal(new Uint8Array(reply.drawn.body.bytes)[0], 200);
  assert.deepEqual(transfer, [reply.drawn.body.bytes, reply.drawn.face.bytes, reply.drawn.blink.bytes]);
  assert.deepEqual((await plain.ask('nobody'))[0], { id: 'nobody', failed: 'art' });
  assert.deepEqual((await plain.ask('huge'))[0], { id: 'huge', failed: 'memory' });
  const clever = await hireWorker({ OffscreenCanvas: class {
    getContext() { return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }; }
    async convertToBlob({ type }) { return new Blob(['tiny'], { type }); }
  } });
  const [both, moved] = await clever.ask('premium-1');
  assert.deepEqual([both.kept.body.type, both.kept.body.width, both.kept.body.bytes.byteLength], ['image/webp', 8, 4]);
  assert.equal(moved.length, 6);
});
