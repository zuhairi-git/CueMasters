// The shop: what it sells, whose it is, what is worn, and what a purchase in coins or in money does.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test, { beforeEach } from 'node:test';
import { loadSource } from './load-source.mjs';

const map = new Map();
globalThis.localStorage = {
  get length() { return map.size; }, key: index => [...map.keys()][index] ?? null,
  getItem: key => map.get(key) ?? null, setItem: (key, value) => { map.set(key, String(value)); }, removeItem: key => { map.delete(key); },
};
beforeEach(() => map.clear());
const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const { avatarArt, everyone, members, avatarId, parseAvatar, unworn } = await loadSource('avatar-art');
const goods = await loadSource('shop-goods'), wardrobe = await loadSource('wardrobe'), career = await loadSource('career');
const purse = (coins, key = 'billiard-career-v1') => map.set(key, JSON.stringify({ clears: {}, bonuses: {}, coins, points: 5, owned: ['Carbon Black'], equipped: 'Carbon Black' }));

test('every figure is on one shelf and has one product, and the packs bring what they say', () => {
  assert.equal(everyone.length, 49);
  assert.deepEqual(everyone.map((_, member) => goods.shelves.filter(({ from, to }) => member >= from && member < to).length), everyone.map(() => 1));
  assert.equal(new Set(goods.products).size, 52);
  for (const product of goods.products) assert.match(product, /^[a-z0-9][a-z0-9_.]*$/, 'as Play Console takes them');
  everyone.forEach((_, member) => assert.deepEqual(goods.broughtBy(goods.figureProduct(member)), [member]));
  assert.deepEqual(goods.packs.map(pack => goods.broughtBy(goods.packProduct(pack)).length), [10, 15, 49]);
  for (const unknown of ['figure.0', 'figure.50', 'figure.99', 'pack.nobody', '']) assert.deepEqual(goods.broughtBy(unknown), []);
  for (const pack of goods.packs) assert.ok(pack.usd < goods.figurePrice.usd * (pack.to - pack.from), pack.id + ' costs less than its figures');
});

test('the page and the sculptures agree on who the newcomers are and how many outfits there are', async () => {
  const { newcomers, outfitCount } = await loadSource('people/outfits');
  assert.equal(newcomers.length, everyone.length - members.length);
  assert.equal(outfitCount, wardrobe.outfits);
  const champions = (await Promise.all(['premium', 'arena', 'neon'].map(world => loadSource('world-' + world)))).flatMap((world, i) => Object.values(world[['premium', 'arena', 'neon'][i]].finals).map(({ champion }) => champion));
  assert.deepEqual(everyone.slice(34).map(({ name }) => name), champions);
});

test('the club is free in its own clothes; everything else has to be bought', () => {
  assert.ok(wardrobe.mayWear(0) && wardrobe.mayWear(23));
  assert.ok(!wardrobe.mayWear(0, 1) && !wardrobe.mayWear(24) && !wardrobe.mayWear(49) && !wardrobe.mayWear(-1));
  assert.equal(wardrobe.putOn(3, 4), false);
  assert.equal(wardrobe.keepFigure(3), true);
  assert.equal(wardrobe.putOn(3, 4), true);
  assert.equal(wardrobe.wornBy(3), 4);
  assert.equal(wardrobe.putOn(3, 10), false);
  assert.equal(wardrobe.wornBy(4), 0, 'and nobody else changed');
});

test('damaged storage is an empty wardrobe', () => {
  for (const text of ['', '{', '[]', '7', 'null', '{"owned":5,"worn":[1]}', '{"owned":[99,"x",-1],"worn":{"3":"4","99":1,"2":77}}']) {
    map.set(wardrobe.wardrobeKey, text); map.set(wardrobe.bookKey, text);
    assert.equal(wardrobe.ownedFigures().size, 0, text);
    assert.equal(wardrobe.wornBy(3), 0, text);
  }
});

test('what Google Play says is the player\'s is theirs, thanked for once, and goes back with a refund', () => {
  const bought = { token: 'a', products: ['figure.31'], state: 'bought', acknowledged: false };
  assert.deepEqual(wardrobe.reckon([{ ...bought, state: 'pending' }]), []);
  assert.ok(!wardrobe.owns(30) && wardrobe.isPending('figure.31'), 'nothing is handed over before it is paid');
  assert.deepEqual(wardrobe.reckon([bought]), ['a']);
  assert.ok(wardrobe.owns(30) && !wardrobe.isPending('figure.31'));
  wardrobe.putOn(30, 6);
  assert.deepEqual(wardrobe.reckon([{ ...bought, acknowledged: true }]), []);
  assert.equal(wardrobe.wornBy(30), 6);
  wardrobe.keepFigure(5);
  assert.deepEqual(wardrobe.reckon([]), []);
  assert.deepEqual([...wardrobe.ownedFigures()], [5], 'coins keep what they bought');
  assert.equal(wardrobe.wornBy(30), 0);
});

test('nothing is thanked for that could not be written down', () => {
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('full'); };
  try { assert.deepEqual(wardrobe.reckon([{ token: 'a', products: ['figure.31'], state: 'bought', acknowledged: false }]), []); } finally { localStorage.setItem = setItem; }
});

test('the wardrobe goes to the cloud; Google\'s book stays on the device', async () => {
  const { isDeviceOnly, hasProgress } = await loadSource('cloud-save');
  assert.ok(!isDeviceOnly(wardrobe.wardrobeKey) && isDeviceOnly(wardrobe.bookKey));
  assert.ok(hasProgress({ [wardrobe.wardrobeKey]: '{}' }));
});

test('every cue of the equipment shop is shown as itself, with what it does', async () => {
  const { cueCard } = await loadSource('cue-card'), { cueFinishes } = await loadSource('cue-finishes');
  // Each drawing numbers its own gradients: without the numbers, two cues that look alike would be the same picture.
  const drawn = career.careerCues.map(cue => cueCard(cue).replace(/cue-card-\d+/g, 'cue-card'));
  assert.equal(new Set(drawn).size, career.careerCues.length);
  career.careerCues.forEach((cue, i) => assert.ok(cueFinishes[cue.id] && drawn[i].includes(cueFinishes[cue.id].inlay), cue.id + ' wears the colours it has on the table'));
  const plain = { id: 'Carbon Black', power: 1, spin: 1 }, marks = cue => cueCard(cue).match(/stroke-width="3"/g)?.length ?? 0;
  assert.equal(marks(plain), 0);
  assert.ok(marks({ ...plain, power: 1.12 }) && marks({ ...plain, spin: 1.12 }));
  assert.notEqual(cueCard(career.careerCues[0]).match(/id="([^"]+)"/)[1], cueCard(career.careerCues[0]).match(/id="([^"]+)"/)[1]);
});

test('the equipment shop counts the coins of the top bar and says how many are missing', async () => {
  const home = (await read('src/home.ts')).replaceAll('\r\n', '\n'), screen = home.slice(home.indexOf('function showShop('), home.indexOf('shop.onclick = () => showShop()'));
  assert.match(screen, /title\.textContent = t\('Equipment shop'\) \+ ' · ' \+ gameName\(\)/);
  assert.match(screen, /coins = worldCoins\(\);\n      status\.textContent = t\('\{coins\} coins', \{ coins: formatNumber\(coins\) \}\);\n      drawWallet\(\);/, 'a purchase is seen in the top bar at once');
  assert.match(home, /'#homeWallet'\)!\.innerHTML = stat\(art\('coin'\), worldCoins\(\)/);
  assert.match(home, /onWardrobeChange\(\(\) => \{ drawWallet\(\); if \(view === 'shop'\) showShop\(-1, false\); \}\)/, 'and so is a figure');
  assert.match(await read('src/main.ts'), /#noticeShop'\)!\.hidden = !progress \|\|\s+!careerCues\.some\(cue => !progress\.owned\.includes\(cue\.id\) && cue\.price <= worldCoins\(\)\)/);
  assert.match(screen, /artwork: cueCard\(cue\)/);
  assert.match(screen, /t\('\{coins\} more coins to go\. Win matches to earn them\.', \{ coins: short \}\)/);
  assert.doesNotMatch(screen, /More coins needed|tableArt/);
});

test('coins are taken from the three games of a world together, all of them or none', () => {
  purse(900); purse(500, 'nineball-career-v1'); purse(300, 'snooker-career-v1');
  assert.equal(career.worldCoins(), 1700);
  assert.equal(career.spendCoins(1701), false);
  assert.equal(career.worldCoins(), 1700);
  assert.equal(career.spendCoins(1500), true);
  assert.equal(career.worldCoins(), 200);
  for (const wrong of [-5, NaN]) assert.equal(career.spendCoins(wrong), false);
  assert.equal(career.careerProgress('pool').points, 5, 'and nothing else of the career changed');
});

test('a cue is bought for one game with the coins of all three', () => {
  purse(70); purse(200, 'nineball-career-v1'); purse(100, 'snooker-career-v1');
  assert.equal(career.equipCareerCue('Rosewood'), false, '370 coins are not 600');
  assert.equal(career.worldCoins(), 370);
  assert.equal(career.equipCareerCue('Classic Maple'), true);
  assert.equal(career.worldCoins(), 70);
  assert.deepEqual(career.careerProgress('pool').owned, ['Carbon Black', 'Classic Maple']);
  assert.equal(career.careerProgress('pool').equipped, 'Classic Maple');
  assert.deepEqual(career.careerProgress('snooker').owned, ['Carbon Black'], 'the other games keep their own cues');
  assert.equal(career.equipCareerCue('Carbon Black') && career.equipCareerCue('Classic Maple'), true);
  assert.equal(career.worldCoins(), 70, 'and it is paid for once');
});

test('a cue that cannot be paid for or written down changes nothing', () => {
  const { setItem } = localStorage, careers = () => ['pool', 'nineball', 'snooker'].map(game => career.careerProgress(game));
  for (const broken of ['billiard-career-v1', 'nineball-career-v1']) {
    map.clear(); purse(70); purse(500, 'nineball-career-v1');
    const before = careers();
    localStorage.setItem = (key, value) => { if (key === broken) throw new Error('full'); setItem(key, value); };
    try { assert.equal(career.equipCareerCue('Classic Maple'), false, broken); } finally { localStorage.setItem = setItem; }
    assert.deepEqual(careers(), before, broken);
  }
});

test('coins that cannot be saved are not spent', () => {
  purse(900); purse(800, 'nineball-career-v1');
  const { setItem } = localStorage;
  localStorage.setItem = (key, value) => { if (key === 'nineball-career-v1') throw new Error('full'); setItem(key, value); };
  try { assert.equal(career.spendCoins(1500), false); } finally { localStorage.setItem = setItem; }
  assert.equal(career.worldCoins(), 1700);
});

test('an outfit is part of a portrait here, and the online service is told of the person alone', async () => {
  assert.equal(avatarId(2, 1, 3), 'member-3-tone-2-wear-4');
  assert.deepEqual(parseAvatar('member-3-tone-2-wear-4'), { member: 2, tone: 1, wear: 3 });
  assert.equal(unworn('member-3-tone-2-wear-10'), 'member-3-tone-2');
  for (const wrong of ['member-3-tone-2-wear-1', 'member-3-tone-2-wear-11', 'member-3-wear-2', 'member-50-tone-1']) assert.equal(parseAvatar(wrong), undefined, wrong);
  const online = await read('src/online.ts');
  assert.equal(online.match(/avatar: unworn\(playerAvatar\(0\)\)/g).length, 3);
  assert.doesNotMatch(online, /avatar: playerAvatar/);
});

test('every name in the shop is translated', async () => {
  const { outfitNames } = await loadSource('people/outfit-names');
  const words = [...goods.shelves, ...goods.packs, ...outfitNames].map(({ name }) => name), titles = everyone.map(({ name }) => name).filter(name => /^(The|Little) /.test(name));
  for (const file of await readdir(new URL('../src/locales/', import.meta.url))) {
    const catalog = JSON.parse(await read('src/locales/' + file));
    for (const word of [...words, ...titles]) assert.ok(catalog[word], file + ': ' + word);
  }
});

test('the shop opens from the lobby and the profile, and shows no price in money by itself', async () => {
  const html = await read('index.html'), shop = html.slice(html.indexOf('id="shop"'), html.indexOf('</dialog>', html.indexOf('id="shop"')));
  assert.equal(html.match(/data-open-shop/g).length, 2);
  for (const id of ['shopPurse', 'shopTabs', 'shopFigures', 'shopFigure', 'shopKeys', 'shopOutfits', 'shopPacks', 'shopStatus']) assert.ok(shop.includes(`id="${id}"`), id);
  assert.match(shop, /id="shopPacks" hidden/);
  assert.doesNotMatch(html + await read('src/shop.ts'), /\$\d/);
});

test('the shop, the profile and every other window can be seen while the lobby is up', async () => {
  const html = await read('index.html'), lobby = html.indexOf('id="cityPicker"');
  for (const id of ['shop', 'playerProfile', 'online', 'cloudRestore']) assert.ok(html.indexOf(`id="${id}"`) > lobby, id + ' comes after the lobby, among what the lobby hides');
  // Hidden by the lobby, a window still opened: nobody saw it, and it took every press on the lobby.
  let rules = 0;
  for (const file of (await readdir(new URL('../src/', import.meta.url))).filter(name => name.endsWith('.css'))) {
    const css = (await read('src/' + file)).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selector] of css.matchAll(/([^{}]+)\{[^{}]*display:\s*none/g)) {
      if (!/\.city-picker[^\s,]*\s*~/.test(selector)) continue;
      rules++;
      assert.match(selector, /~ :not\(script\):not\(dialog\)\s*$/, file + ' hides windows: ' + selector.trim());
    }
  }
  assert.equal(rules, 1);
  // The colours of the painted faces are kept on the page as well, and are lost where they are hidden.
  assert.match(await read('src/player-avatars.ts'), /querySelector\('body'\)!\.prepend\(paints\)/);
});

test('every line of every figure is drawn to its end', () => {
  const needs = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  let lines = 0;
  for (const world of ['premium', 'cartoon']) everyone.forEach((_, member) => {
    for (const [, line] of avatarArt(avatarId(member, 0), world).matchAll(/\sd="([^"]*)"/g)) {
      lines++;
      for (const [part, letter, numbers] of line.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
        const need = needs[letter.toLowerCase()], count = numbers.match(/[-+]?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/gi)?.length ?? 0;
        assert.ok(need ? count && count % need === 0 : need === 0 && !count, `${everyone[member].name}, ${world}: ${part.slice(0, 80)}`);
      }
    }
  });
  assert.ok(lines > 1000);
});

test('a finished figure keeps its room, and the words beside it keep theirs on a phone', async () => {
  const css = await read('src/skin.css'), rule = name => new RegExp('^\\.' + name + ' \\{([^}]*)\\}', 'm').exec(css.replaceAll('\r\n', '\n'))[1];
  // Its layers lie over each other and give the box no width: without one of its own it shrank to nothing as soon as the figure was drawn.
  assert.match(rule('shop-figure'), /[; ]width: min\(100%, /);
  assert.match(rule('shop-stage'), /grid-template-columns: min\(210px, \d+%\) minmax\(0, 1fr\)/);
  assert.match(await read('index.html'), /id="shopFigure" data-people-first/);
});

test('the pictures of the shop are never pressed flat, and no figure stands in an oval', async () => {
  const css = (await read('src/skin.css')).replaceAll('\r\n', '\n'), html = await read('index.html');
  // A row that scrolls sideways has no least height of its own: in a low window the sheet took it all from the faces and the outfits.
  assert.match(css, /\.shop-dialog \.dialog-body \{ grid-auto-rows: max-content;/);
  assert.match(css, /\.shop-figures \.avatar-choice \{[^}]*flex: 0 0 62px; height: 62px; \}/, 'a face is as high as it is wide');
  // The round frame is for faces. Every world gives it a disc of its own, so this rule has to weigh more than theirs.
  assert.match(css, /\.shop-dialog :is\(\.shop-figure, \.shop-outfit__figure\) > \.avatar-illustration \{ border-radius: 0; background: none; \}/);
  // All ten outfits are on show, five to a row, inside the well with the figure that wears them.
  assert.match(css, /\.shop-outfits \{[^}]*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/);
  assert.doesNotMatch(css.match(/\.shop-outfits \{[^}]*\}/)[0], /overflow/);
  const stage = html.slice(html.indexOf('class="shop-stage"'), html.indexOf('id="shopTill"'));
  for (const id of ['shopFigure', 'shopKeys', 'shopOutfits']) assert.ok(stage.includes(`id="${id}"`), id);
});

test('no key of the shop is dead without a word: too few coins are said, and so is a till that does not answer', async () => {
  const shop = await read('src/shop.ts');
  assert.match(shop, /if \(worldCoins\(\) < figurePrice\.coins\) \{[^}]*t\('More coins needed'\)/);
  assert.doesNotMatch(shop, /coins < figurePrice\.coins\) key\.disabled/);
  assert.match(shop, /find\('shopTillAgain'\)\.onclick = \(\) => \{ void askPrices\(\); \}/);
  const till = await loadSource('till');
  assert.equal(till.tillState(), 'closed', 'where nobody takes money, nothing is said about it');
  await till.askPrices();
  assert.equal(till.tillState(), 'closed');
});

test('the list for Play Console is the one in the code', async () => {
  const list = await read('play-store/products.md'), rows = [...list.matchAll(/^\| `([^`]+)` \| (.+?) \| (.+?) \| \$([\d.]+) \|/gm)];
  assert.deepEqual(rows.map(row => row[1]), [...goods.products]);
  for (const [, id, name, description, price] of rows) {
    assert.ok(name.length <= 55 && description.length <= 200, id);
    assert.equal(+price, goods.packs.find(pack => goods.packProduct(pack) === id)?.usd ?? goods.figurePrice.usd, id);
  }
});
