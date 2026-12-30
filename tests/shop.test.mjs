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
const { everyone, members, avatarId, parseAvatar, unworn } = await loadSource('avatar-art');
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

test('the list for Play Console is the one in the code', async () => {
  const list = await read('play-store/products.md'), rows = [...list.matchAll(/^\| `([^`]+)` \| (.+?) \| (.+?) \| \$([\d.]+) \|/gm)];
  assert.deepEqual(rows.map(row => row[1]), [...goods.products]);
  for (const [, id, name, description, price] of rows) {
    assert.ok(name.length <= 55 && description.length <= 200, id);
    assert.equal(+price, goods.packs.find(pack => goods.packProduct(pack) === id)?.usd ?? goods.figurePrice.usd, id);
  }
});
