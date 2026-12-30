import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { nineBallOn, nineBallTargets, resolveNineBallShot } = await loadSource('pool-rules');
const { nineBallRack, radius, isMoving, shotSpeed, step, strikeBall } = await loadSource('physics');
const { validGame } = await loadSource('saved-game');
const { chooseShot } = await loadSource('opponent');
const { careerOpening, careerProgress, careerStage, finishCareerStage } = await loadSource('career');
const { cities } = await loadSource('circuit');
const { linkedPage, savedPage, savePage } = await loadSource('page-state');
const { avatarArt, avatarId, members, parseAvatar, rivalAvatar, robotAvatar, skinTones } = await loadSource('avatar-art');

const shot = overrides => resolveNineBallShot({ turn: 0, targets: [1], firstContact: 1, potted: [], scratch: false, ...overrides });

test('the nine-ball rack is a tight diamond with the one on the spot and the nine in the middle', () => {
  for (const random of [undefined, Math.random]) {
    const balls = nineBallRack(random);
    assert.equal(balls.length, 16);
    const racked = balls.slice(1, 10);
    assert.ok(racked.every(ball => !ball.pocketed));
    assert.ok(balls.slice(10).every(ball => ball.pocketed));
    assert.equal(balls[0].pocketed, false);
    // The one leads the rack and the nine sits level with the two widest balls.
    assert.ok(racked.every(ball => ball === balls[1] || ball.z > balls[1].z + radius));
    assert.ok(Math.abs(balls[1].x) < 0.001 && Math.abs(balls[9].x) < 0.002);
    const rows = [...new Set(racked.map(ball => Math.round(ball.z * 50)))].sort((a, b) => a - b);
    assert.equal(rows.length, 5);
    assert.equal(Math.round(balls[9].z * 50), rows[2]);
    for (let i = 0; i < racked.length; i++) {
      for (let j = i + 1; j < racked.length; j++) {
        assert.ok(Math.hypot(racked[i].x - racked[j].x, racked[i].z - racked[j].z) >= 2 * radius - 1e-9);
      }
    }
  }
  const shuffled = new Set(Array.from({ length: 12 }, () => nineBallRack(Math.random).slice(2, 9).map(ball => ball.x.toFixed(2) + ball.z.toFixed(2)).join()));
  assert.ok(shuffled.size > 1, 'the seven other balls change places between racks');
});

test('the lowest ball on the table is always the ball on', () => {
  const pocketed = nineBallRack().map(ball => ball.pocketed);
  assert.equal(nineBallOn(pocketed), 1);
  pocketed[1] = pocketed[2] = true;
  assert.deepEqual(nineBallTargets(pocketed), [3]);
  for (let index = 3; index <= 8; index++) pocketed[index] = true;
  assert.deepEqual(nineBallTargets(pocketed), [9]);
  pocketed[9] = true;
  assert.deepEqual(nineBallTargets(pocketed), []);
});

test('nine-ball turns, fouls and the winning nine', () => {
  assert.deepEqual(shot({}), { foul: false, winner: undefined, turn: 1, respotNine: false });
  assert.equal(shot({ potted: [4] }).turn, 0, 'any ball potted after a legal hit keeps the table');
  assert.deepEqual(shot({ firstContact: 3, potted: [3] }), { foul: true, winner: undefined, turn: 1, respotNine: false });
  assert.equal(shot({ firstContact: undefined }).foul, true);
  assert.equal(shot({ potted: [1], scratch: true }).turn, 1);
  assert.equal(shot({ potted: [9] }).winner, 0, 'a combination onto the nine wins');
  assert.equal(shot({ turn: 1, potted: [1, 9] }).winner, 1);
  assert.deepEqual(shot({ potted: [9], scratch: true }), { foul: true, winner: undefined, turn: 1, respotNine: true });
  assert.equal(shot({ firstContact: 9, potted: [9] }).respotNine, true);
  assert.equal(shot({ targets: [9], firstContact: 9, potted: [9] }).winner, 0);
});

test('a nine-ball save is valid and never doubles as a snooker frame', () => {
  const state = {
    version: 1, balls: nineBallRack(), snooker: false, nineBall: true, versusComputer: true, onlineMode: false,
    turn: 0, scores: [2, 1], groups: [null, null], breaking: false, shotWasBreak: false, colourAfterRed: false,
    finished: false, shotTargets: [3], previouslyPocketed: [], rolling: false, aim: [0, 1], strike: 0, shotPower: 0,
    tip: [0, 0], aimLocked: false,
  };
  assert.equal(validGame(state), true);
  assert.equal(validGame({ ...state, nineBall: 'yes' }), false);
  assert.equal(validGame({ ...state, snooker: true }), false);
});

test('the computer plays the ball on in nine-ball and takes the nine when it is there', () => {
  for (const difficulty of ['Medium', 'Hard', 'Expert']) {
    const balls = nineBallRack();
    balls.forEach((ball, index) => { ball.pocketed = index !== 0 && index !== 3 && index !== 9; });
    Object.assign(balls[0], { x: .15, z: .02 });
    Object.assign(balls[3], { x: .43, z: 0 });
    Object.assign(balls[9], { x: -.3, z: .9 });
    const choice = chooseShot(balls, [3], difficulty, () => .5, true);
    strikeBall(balls[0], Math.sin(choice.angle), Math.cos(choice.angle), shotSpeed(choice.power));
    let contact;
    for (let tick = 0; tick < 1800 && balls.some(isMoving); tick++) {
      const hit = step(balls, 1 / 300);
      contact ??= hit;
    }
    assert.equal(contact, 3, difficulty + ' hits the ball on first');
    assert.equal(balls[3].pocketed, true, difficulty + ' pots the ball on');
    assert.equal(balls[0].pocketed, false);
  }
  const balls = nineBallRack();
  balls.forEach((ball, index) => { ball.pocketed = index !== 0 && index !== 9; });
  Object.assign(balls[0], { x: .15, z: .02 });
  Object.assign(balls[9], { x: .43, z: 0 });
  const winner = chooseShot(balls, [9], 'Hard', () => .5, true);
  strikeBall(balls[0], Math.sin(winner.angle), Math.cos(winner.angle), shotSpeed(winner.power));
  for (let tick = 0; tick < 1800 && balls.some(isMoving); tick++) step(balls, 1 / 300);
  assert.equal(balls[9].pocketed, true);
});

test('nine-ball has its own career with diamond racks', () => {
  const storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  const [helsinki] = cities;
  const opening = careerOpening(helsinki, 2, 'nineball', 0, () => .5);
  assert.equal(opening.balls.length, 16);
  assert.ok(opening.balls.slice(10).every(ball => ball.pocketed));
  assert.ok(opening.balls.slice(0, 10).every(ball => !ball.pocketed));
  assert.ok(opening.balls.slice(1, 10).every(ball => Math.hypot(ball.x - opening.balls[0].x, ball.z - opening.balls[0].z) > 2 * radius));
  assert.match(careerStage(helsinki, 0, 'nineball').objective, /nine-ball/);
  assert.match(careerStage(helsinki, 9, 'nineball').objective, /nine-ball/);
  finishCareerStage(helsinki, 0, 'nine-opening', true, false, 'nineball');
  assert.equal(careerProgress('nineball').coins, 75);
  assert.equal(careerProgress('pool').coins, 0);
  assert.equal(careerProgress('snooker').coins, 0);
});

test('nine-ball pages are remembered, without challenges or online play', () => {
  const storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  globalThis.history = { state: null, replaceState(state) { this.state = state; } };
  for (const page of [{ game: 'nineball', view: 'home' }, { game: 'nineball', view: 'stages', city: 'helsinki' }, { game: 'nineball', view: 'match' }]) {
    savePage(page);
    history.state = null;
    assert.deepEqual(savedPage(), page);
  }
  for (const view of ['challenges', 'online']) {
    localStorage.setItem('cue-master-page', JSON.stringify({ game: 'nineball', view }));
    assert.equal(savedPage(), undefined);
  }
  const link = query => linkedPage(new URL(query, 'https://example.test/'), 'pool');
  assert.deepEqual(link('?game=nineball&circuit=computer'), { game: 'nineball', view: 'computer' });
  assert.deepEqual(link('?game=nineball&circuit=challenges'), { game: 'nineball', view: 'home' });
});

test('every member in every skin tone is a distinct, well-formed drawing with parts to animate', () => {
  assert.equal(skinTones.length, 6);
  assert.ok(members.length >= 24, 'saved choices point at members by position, so the list only grows');
  assert.deepEqual(members.map(member => member.name.slice(4)).slice(0, 24), ['Regular', 'Champion', 'Professor', 'Rookie', 'Shark', 'Captain', 'Maestro', 'Ace', 'Veteran', 'Artist', 'Night Owl', 'Sharpshooter',
    'Rebel', 'Duchess', 'Gentleman', 'Trickster', 'Wizard', 'Drifter', 'Prodigy', 'Legend', 'Maestra', 'Virtuosa', 'Conductor', 'Impresario'], 'and nobody moves');
  assert.equal(new Set(members.map(member => member.name)).size, members.length, 'every member has a name of their own');
  const ids = [...members.flatMap((_, member) => skinTones.map((_, tone) => avatarId(member, tone))), robotAvatar];
  const drawings = ids.map(avatarArt);
  assert.equal(new Set(drawings).size, ids.length);
  for (const svg of drawings) {
    assert.match(svg, /^<svg [^>]*viewBox="0 0 100 100"[^>]*>.*<\/svg>$/s);
    assert.match(svg, /class="av-head"/);
    assert.match(svg, /class="av-(eyes|glint)"/, 'eyes blink, or sunglasses glint');
    assert.doesNotMatch(svg, /undefined|NaN/);
    const open = (svg.match(/<(g|svg)[\s>]/g) ?? []).length;
    const closed = (svg.match(/<\/(g|svg)>/g) ?? []).length;
    assert.equal(open, closed, 'groups are balanced');
    for (const [, path] of svg.matchAll(/ d="([^"]+)"/g)) assert.match(path, /^[MmLlHhVvCcSsQqAaZz0-9 .,-]+$/);
  }
  assert.equal(avatarArt('missing'), avatarArt('member-1'));
  assert.equal(avatarArt('member-999-tone-1'), avatarArt('member-1'));
  // What these names wore while the club had twenty members.
  for (const [name, face] of [['Aino Virtanen', 'member-1-tone-4'], ['Elsa Lindqvist', 'member-13-tone-1'], ['Magnus Holm', 'member-10-tone-5'], ['Lena Brandt', 'member-10-tone-2'], ['Sir Edmund Clarke', 'member-5-tone-6']]) assert.equal(rivalAvatar(name, 'none'), face, name + ' keeps a familiar face');
  for (const name of ['Aino Virtanen', 'Elsa Lindqvist', 'Magnus Holm', 'Lena Brandt', 'Sir Edmund Clarke']) {
    const usual = rivalAvatar(name, 'none');
    for (const taken of ids.slice(0, 40)) {
      const rival = rivalAvatar(name, taken);
      assert.ok(ids.includes(rival) && rival !== robotAvatar);
      assert.notEqual(parseAvatar(rival).member, parseAvatar(taken).member, 'a rival is never the member the player wears, in any tone');
      assert.equal(rival === usual || parseAvatar(usual).member === parseAvatar(taken).member, true, 'a rival keeps one face');
      assert.equal(parseAvatar(rival).tone, parseAvatar(usual).tone, 'and one skin tone');
    }
  }
});

test('every member has a name in every language', async () => {
  const { readdir, readFile } = await import('node:fs/promises'), folder = new URL('../src/locales/', import.meta.url);
  for (const file of await readdir(folder)) {
    const words = JSON.parse(await readFile(new URL(file, folder), 'utf8')), names = members.map(({ name }) => words[name]);
    assert.ok(names.every(Boolean), file);
    assert.equal(new Set(names).size, members.length, file + ' calls two of them the same');
  }
});

test('nobody at the club wears dark parted hair with a moustache, in either drawing', () => {
  const bright = colour => [1, 3, 5].reduce((sum, start, index) => sum + parseInt(colour.slice(start, start + 2), 16) * [.3, .59, .11][index], 0) / 255;
  for (const { name, hair, style, extras = [], mouth } of members) {
    if (style === 'side') assert.ok(bright(hair) > .5, name + ' has a side parting, so it is silver');
    // Bare-chinned moustaches belong to silver or warm hair, and to people who smile.
    if (extras.includes('moustache') || extras.includes('handlebar')) {
      const [red, , blue] = [1, 3, 5].map(start => parseInt(hair.slice(start, start + 2), 16));
      assert.ok(bright(hair) > .5 || red - blue > 80 || extras.includes('beard'), name + ' has dark hair and a bare chin');
      assert.notEqual(mouth, 'smirk', name);
    }
  }
  const maestro = members[6];
  assert.deepEqual([maestro.name, maestro.style, maestro.mouth], ['The Maestro', 'swept', 'grin']);
  assert.ok(maestro.extras.includes('handlebar'));
  for (const world of ['premium', 'cartoon']) assert.ok(avatarArt(avatarId(6, 0), world).includes(maestro.temples), 'grey at the temples in ' + world);
});

test('portraits are painted people with paint of their own, and stay flat cartoons in Toon Town', () => {
  const owners = new Map();
  const ids = [...members.flatMap((_, member) => skinTones.map((_, tone) => avatarId(member, tone))), robotAvatar];
  for (const id of ids) {
    const svg = avatarArt(id, 'premium');
    assert.equal(avatarArt(id, 'premium'), svg, 'the same portrait is drawn the same way twice');
    assert.doesNotMatch(svg, /<filter|filter=|<image|<text/, 'softness comes from gradients: two dozen of these share a picker');
    assert.ok(svg.length < 32000, id + ' is ' + svg.length + ' characters');
    const made = [...svg.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    const used = new Set([...svg.matchAll(/url\(#([^)]+)\)/g)].map(match => match[1]));
    assert.deepEqual([...used].sort(), [...new Set(made)].sort(), 'all paint is used, and all used paint exists');
    for (const name of made) {
      assert.ok(!owners.has(name), name + ' belongs to ' + owners.get(name) + ' and ' + id);
      owners.set(name, id);
    }
    // The whole defs block is lifted out as one piece (player-avatars.ts).
    assert.equal(svg.match(/<defs>/g).length, 1);
    assert.doesNotMatch(svg.replace(/<defs>.*?<\/defs>/s, ''), /<(linearGradient|radialGradient|clipPath|pattern)/);
    const toon = avatarArt(id, 'cartoon');
    assert.doesNotMatch(toon, /url\(|<defs|Gradient/, 'a cartoon is flat layers');
    assert.notEqual(toon, svg);
  }
});

test('the paint of a portrait is kept once for the page, outside the portraits that use it', async () => {
  let added = '';
  const element = () => ({ style: {}, setAttribute() {}, prepend() {}, append(child) { added += child.innerHTML ?? ''; } });
  const before = globalThis.document;
  globalThis.document = { createElement: element, querySelector: element };
  try {
    const { avatarMarkup } = await loadSource('player-avatars');
    const first = avatarMarkup('member-3-tone-2');
    assert.doesNotMatch(first, /<defs|Gradient|<clipPath/);
    for (const [, name] of first.matchAll(/url\(#([^)]+)\)/g)) assert.ok(added.includes(` id="${name}"`), name);
    // Paint in a hidden svg would be no paint at all.
    assert.match(added, /^<svg width="0" height="0"/);
    assert.doesNotMatch(added, /display:|hidden/);
    const once = added.length;
    // Callers hang one string in two places, so the same face must keep giving the same markup.
    assert.equal(avatarMarkup('member-3-tone-2'), first);
    assert.equal(added.length, once, 'and pours no second coat');
    avatarMarkup('member-3-tone-3');
    assert.ok(added.length > once);
  } finally { globalThis.document = before; }
});

test('a picker draws its faces when it shows, not while its dialog is shut', async () => {
  const element = () => ({ style: { setProperty() {} }, children: [], innerHTML: '', setAttribute(name, value) { this[name] = value; }, append(...children) { this.children.push(...children); }, replaceChildren(...children) { this.children = children; }, before() {} });
  const before = globalThis.document;
  let show;
  globalThis.document = { createElement: element, querySelector: element };
  globalThis.IntersectionObserver = class { constructor(seen) { show = isIntersecting => seen([{ isIntersecting }]); } observe() {} };
  try {
    const { renderAvatarChoices, setPlayerTone, playerTone } = await loadSource('player-avatars');
    const container = element(), drawn = () => container.children.filter(button => button.innerHTML).length;
    renderAvatarChoices(container, () => 0);
    assert.equal(container.children.length, members.length, 'the buttons are there from the start');
    assert.ok(container.children.every(button => button['aria-label']), 'and say who they are');
    show(false);
    assert.equal(drawn(), 0);
    show(true);
    assert.equal(drawn(), members.length);
    const [first] = container.children, face = first.innerHTML, tone = (playerTone(0) + 1) % skinTones.length;
    show(false);
    setPlayerTone(0, tone);
    assert.equal(first.innerHTML, face, 'a tone picked elsewhere waits as well');
    show(true);
    assert.notEqual(first.innerHTML, face);
  } finally { globalThis.document = before; delete globalThis.IntersectionObserver; }
});

test('skin tone is chosen apart from the member, and recolours only the skin', () => {
  assert.deepEqual(parseAvatar('member-3-tone-5'), { member: 2, tone: 4 });
  assert.deepEqual(parseAvatar(avatarId(19, 5)), { member: 19, tone: 5 });
  assert.equal(parseAvatar('member-3').member, 2, 'a member saved without a tone still reads');
  for (const bad of ['', 'robot', 'member-0', 'member-1-tone-0', 'member-1-tone-7', 'member-x', 'illustrated-0', 'illustrated-45']) {
    assert.equal(parseAvatar(bad), undefined, bad);
  }
  for (const [index, tone] of skinTones.entries()) {
    for (const colour of Object.values(tone)) assert.match(colour, /^#[0-9a-f]{6}$/);
    if (index) assert.ok(parseInt(tone.skin.slice(1, 3), 16) < parseInt(skinTones[index - 1].skin.slice(1, 3), 16), 'tones run from lightest to deepest');
  }
  // Whatever the tone, the same member keeps their hair, clothes, wall and pin: only the tone's own colours change.
  const strip = (svg, tone) => Object.values(tone).reduce((text, colour) => text.replaceAll(colour, 'TONE'), svg).replace(/--av-delay:[^"]+/, '');
  for (const member of members.keys()) {
    const [first, ...rest] = skinTones.map((tone, index) => strip(avatarArt(avatarId(member, index)), tone));
    for (const other of rest) assert.equal(other.replace(/TONE/g, '').length, first.replace(/TONE/g, '').length);
    assert.ok(first.includes('TONE'), 'every member shows skin');
  }
});

test('portraits saved before skin tones existed keep a face and the tone they were drawn with', () => {
  const tonesSeen = new Set();
  for (let old = 1; old <= 44; old++) {
    const migrated = parseAvatar('illustrated-' + old);
    assert.ok(migrated && members[migrated.member] && skinTones[migrated.tone], 'illustrated-' + old);
    assert.equal(avatarArt('illustrated-' + old), avatarArt(avatarId(migrated.member, migrated.tone)));
    tonesSeen.add(migrated.tone);
  }
  assert.equal(tonesSeen.size, skinTones.length);
  assert.deepEqual(parseAvatar('illustrated-1'), { member: 0, tone: 1 }, 'the old default face becomes the first member');
});
