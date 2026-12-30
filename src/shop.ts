// The shop: every figure from head to foot, in any of its ten outfits, before it is bought. A figure is paid for once, with coins earned at the
// table or, in the Android app, with money (till.ts); what is the player's, and what it has on, is in wardrobe.ts.
import { navigateTvRemote } from './app-settings';
import { avatarId, everyone, members, parseAvatar } from './avatar-art';
import { spendCoins, worldCoins } from './career';
import { t } from './i18n';
import { art, icon } from './icons';
import { outfitNames, type Season } from './people/outfit-names';
import { avatarMarkup, figureMarkup, onAvatarChange, playerAvatar, playerTone, setPlayerAvatar } from './player-avatars';
import { figurePrice, figureProduct, isFree, packProduct, packs, shelfOf, shelves, type Shelf } from './shop-goods';
import { askPrices, onPrices, pay, priceOf, startTill, tillState, type Outcome } from './till';
import { isPending, keepFigure, mayWear, onWardrobeChange, ownedFigures, owns, putOn, wornBy } from './wardrobe';

const seasonName = (season: Season) => season === 'spring' ? t('Spring') : season === 'summer' ? t('Summer') : season === 'autumn' ? t('Autumn') : season === 'winter' ? t('Winter') : t('Club nights');
const count = (value: number) => value.toLocaleString(document.documentElement.lang || 'en');
/** What the shop says when Google Play's page has closed; nothing when the player thought better of it. */
export const said = (outcome: Outcome) => outcome === 'pending' ? t('Your payment is on its way. It is yours as soon as it arrives.')
  : outcome === 'offline' ? t('Google Play cannot be reached. Try again in a moment.')
  : outcome === 'failed' ? t('The payment did not go through. Nothing was charged by the game.') : '';

export function installShop() {
  const dialog = document.querySelector<HTMLDialogElement>('#shop')!, find = (id: string) => dialog.querySelector<HTMLElement>('#' + id)!;
  const tabs = find('shopTabs'), faces = find('shopFigures'), figure = find('shopFigure'), keys = find('shopKeys'), rail = find('shopOutfits'), bundle = find('shopPacks');
  const status = find('shopStatus'), purse = find('shopPurse'), till = find('shopTill');
  let shelf: Shelf = 'club', member = 0, outfit = 0, busy = false, sure = false;

  const button = (name: string, act: () => void, primary = false) => {
    const key = document.createElement('button');
    key.type = 'button'; key.className = 'ui-button' + (primary ? ' ui-button--primary' : ''); key.innerHTML = name; key.disabled = busy; key.onclick = act;
    return key;
  };
  const wearing = () => { const mine = parseAvatar(playerAvatar(0))!; return mine.member === member && (mine.wear ?? 0) === outfit; };
  function wear() {
    if (!putOn(member, outfit)) { status.textContent = t('This device could not save it.'); return false; }
    setPlayerAvatar(0, avatarId(member, playerTone(0)));
    return true;
  }
  /** Something has just become the player's: they have it on at once. */
  function welcome() { if (wear()) status.textContent = t('{name} is yours, with all 10 outfits.', { name: t(everyone[member].name) }); }

  async function buy(product: string, done: () => boolean) {
    busy = true; status.textContent = ''; drawKeys(); drawPacks();
    const outcome = await pay(product);
    busy = false;
    if (done()) { if (product === figureProduct(member)) welcome(); else status.textContent = t('The whole pack is yours.'); } else status.textContent = said(outcome === 'bought' || outcome === 'owned' ? 'pending' : outcome);
    draw();
  }
  function payCoins() {
    // A key that does nothing looks broken: with too few coins it says so, and the line under it says how many are missing.
    if (worldCoins() < figurePrice.coins) { sure = false; status.textContent = t('More coins needed'); status.scrollIntoView({ block: 'nearest' }); return; }
    if (!sure) { sure = true; drawKeys(); keys.querySelector('button:last-of-type')?.scrollIntoView({ block: 'nearest' }); return; }
    sure = false;
    if (!spendCoins(figurePrice.coins)) status.textContent = t('More coins needed');
    else if (keepFigure(member)) welcome();
    else status.textContent = t('This device could not save it.');
    draw();
  }

  function drawKeys() {
    const had = keys.contains(document.activeElement), list: HTMLElement[] = [], product = figureProduct(member), price = priceOf(product), coins = worldCoins();
    if (wearing()) { const key = button(icon('check') + `<span>${t('Wearing')}</span>`, () => {}); key.disabled = true; list.push(key); }
    else if (mayWear(member, outfit)) list.push(button(`<span>${t('Wear this')}</span>`, () => { if (wear()) status.textContent = ''; draw(); }, true));
    if (!owns(member)) {
      if (isPending(product)) { const key = button(`<span>${t('Waiting for your payment')}</span>`, () => {}); key.disabled = true; list.push(key); }
      else if (price) list.push(button(`<span>${t('Buy for {price}', { price })}</span>`, () => { void buy(product, () => owns(member)); }, !mayWear(member, outfit)));
      // Nobody pays twice: while a payment is on its way, coins are not asked for.
      if (!isPending(product)) {
        const key = button(`${art('coin')}<span>${sure ? t('Yes, pay {coins} coins', { coins: count(figurePrice.coins) }) : t('{coins} coins', { coins: count(figurePrice.coins) })}</span>`, payCoins, sure || coins >= figurePrice.coins && !price && !mayWear(member, outfit));
        list.push(key);
      }
    }
    keys.replaceChildren(...list);
    // A key that was pressed is made anew: the remote and the keyboard go on from where they were.
    if (had) (list.find(key => !(key as HTMLButtonElement).disabled) ?? dialog.querySelector<HTMLElement>('.modal-close'))?.focus();
  }
  function drawStage() {
    const { name, season } = outfitNames[outfit], mine = owns(member), worn = avatarId(member, playerTone(0), outfit);
    if (figure.dataset.shows !== worn) { figure.dataset.shows = worn; figure.innerHTML = figureMarkup(worn); }
    find('shopName').textContent = t(everyone[member].name);
    find('shopOutfit').textContent = t(name) + ' · ' + seasonName(season);
    find('shopNote').textContent = mine ? t('Yours, with all 10 outfits.')
      : member < members.length ? t('Their own clothes are free. One price opens the other 9 outfits.') : t('One price for the figure and all 10 outfits.');
    const short = isPending(figureProduct(member)) ? 0 : figurePrice.coins - worldCoins();
    find('shopShort').textContent = !mine && short > 0 ? t('{coins} more coins to go. Win matches to earn them.', { coins: count(short) }) : '';
    drawKeys();
  }
  function drawRail() {
    const made = [...rail.children] as HTMLButtonElement[], buttons = made.length ? made : outfitNames.map((_, index) => {
      const key = document.createElement('button');
      key.type = 'button'; key.className = 'shop-outfit'; key.onclick = () => { outfit = index; sure = false; status.textContent = ''; drawStage(); drawRail(); };
      return key;
    });
    buttons.forEach((key, index) => {
      const shows = avatarId(member, playerTone(0), index), open = isFree(member, index) || owns(member);
      if (key.dataset.shows !== shows) { key.dataset.shows = shows; key.innerHTML = `<span class="shop-outfit__figure" aria-hidden="true">${figureMarkup(shows)}</span><span class="shop-outfit__lock" aria-hidden="true">${icon('lock')}</span>`; }
      key.dataset.open = String(open);
      key.setAttribute('aria-pressed', String(index === outfit));
      const label = t(outfitNames[index].name) + ', ' + seasonName(outfitNames[index].season);
      key.title = label; key.setAttribute('aria-label', open ? label : label + ', ' + t('Locked'));
    });
    if (!made.length) rail.replaceChildren(...buttons);
  }
  function drawFaces() {
    const { from, to } = shelves.find(({ id }) => id === shelf)!, own = ownedFigures(), again = faces.dataset.shelf === shelf;
    const buttons = again ? [...faces.children] as HTMLButtonElement[] : Array.from({ length: to - from }, (_, i) => {
      const key = document.createElement('button');
      key.type = 'button'; key.className = 'avatar-choice'; key.onclick = () => { choose(from + i); };
      return key;
    });
    buttons.forEach((key, i) => {
      const place = from + i, shows = avatarId(place, playerTone(0));
      if (key.dataset.shows !== shows) { key.dataset.shows = shows; key.innerHTML = avatarMarkup(shows); }
      key.dataset.owned = String(own.has(place));
      key.setAttribute('aria-pressed', String(place === member));
      const name = t(everyone[place].name); key.title = name; key.setAttribute('aria-label', own.has(place) ? name + ', ' + t('Owned') : name);
    });
    if (!again) { faces.dataset.shelf = shelf; faces.replaceChildren(...buttons); faces.scrollLeft = 0; }
  }
  function drawTabs() {
    tabs.replaceChildren(...shelves.map(({ id, name }) => {
      const tab = button(`<span>${t(name)}</span>`, () => { shelf = id; choose(shelves.find(entry => entry.id === id)!.from); drawTabs(); tabs.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus(); });
      tab.disabled = false; tab.setAttribute('aria-pressed', String(id === shelf));
      return tab;
    }));
  }
  /** Packs are only for money, so there are none where nobody takes it. */
  function drawPacks() {
    const own = ownedFigures(), left = packs.filter(pack => priceOf(packProduct(pack)) && Array.from({ length: pack.to - pack.from }, (_, i) => pack.from + i).some(place => !own.has(place)));
    bundle.hidden = !left.length;
    find('shopPackList').replaceChildren(...left.map(pack => {
      const row = document.createElement('div'), copy = document.createElement('span'), product = packProduct(pack), has = () => ownedFigures().has(pack.from) && ownedFigures().has(pack.to - 1);
      row.className = 'shop-pack'; copy.className = 'shop-pack__copy';
      copy.innerHTML = `<strong>${t(pack.name)}</strong><small>${t('{figures} figures, {outfits} outfits', { figures: pack.to - pack.from, outfits: (pack.to - pack.from) * outfitNames.length })}</small>`;
      const key = isPending(product) ? button(`<span>${t('Waiting for your payment')}</span>`, () => {}) : button(`<span>${t('Buy for {price}', { price: priceOf(product)! })}</span>`, () => { void buy(product, has); });
      if (isPending(product)) key.disabled = true;
      row.append(copy, key);
      return row;
    }));
  }
  /** Why there is no price in money, where there should be one: otherwise the shop only looks broken. */
  function drawTill() {
    const answer = tillState();
    till.hidden = answer !== 'empty' && answer !== 'offline';
    find('shopTillNote').textContent = answer === 'offline' ? t('Google Play cannot be reached. Try again in a moment.')
      : answer === 'empty' ? t('Google Play sells nothing here yet. You can still pay with coins.') : '';
  }
  function choose(place: number) { member = place; outfit = wornBy(place); sure = false; status.textContent = ''; draw(); }
  function draw() {
    purse.innerHTML = `${art('coin')}<strong>${count(worldCoins())}</strong> <span>${t('Coins')}</span>`;
    drawFaces(); drawStage(); drawRail(); drawTill(); drawPacks();
  }

  function open() {
    if (dialog.open) return;
    const mine = parseAvatar(playerAvatar(0))!;
    member = mine.member; outfit = mine.wear ?? 0; shelf = shelfOf(member).id; sure = false; status.textContent = '';
    drawTabs(); draw();
    void askPrices();
    dialog.showModal();
    faces.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  find('shopTillAgain').onclick = () => { void askPrices(); };
  document.addEventListener('click', event => { if ((event.target as Element | null)?.closest?.('[data-open-shop]')) open(); });
  const refresh = () => { if (dialog.open && !busy) draw(); };
  onPrices(refresh); onWardrobeChange(refresh); onAvatarChange(refresh);
  navigateTvRemote(dialog);
  startTill();
}
