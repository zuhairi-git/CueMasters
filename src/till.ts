// Paying with money. In the Android app Google Play takes it (src-tauri/plugins/billing): it says what is for sale and at what price, shows its own
// page to pay on, and knows what was bought. Everywhere else nobody takes money, no price in money is shown, and the shop takes coins alone.
import { isNative } from './platform';
import { products } from './shop-goods';
import { reckon, type Purchase } from './wardrobe';

export type Outcome = 'bought' | 'pending' | 'cancelled' | 'owned' | 'offline' | 'failed';
export const takesMoney = () => isNative && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/** Google Play may never answer, on a phone where the Play Store is half asleep. */
const patience = 15000;
async function call<T>(command: string, args?: Record<string, unknown>, limit = patience): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core'), work = invoke<T>('plugin:billing|' + command, args);
  if (!limit) return work;
  return Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject({ code: 'offline' }), limit))]);
}

/** How Google Play answered when it was last asked for prices: 'empty' when it sells nothing here (no products switched on, or no Play Store). */
export type Till = 'closed' | 'asking' | 'open' | 'empty' | 'offline';
let state: Till = 'closed';
export const tillState = () => state;

const prices = new Map<string, string>(), listeners = new Set<() => void>();
const tell = () => { for (const listener of [...listeners]) listener(); };
export function onPrices(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
/** What it costs, as Google Play writes it for this player; undefined when it cannot be bought for money here and now. */
export const priceOf = (product: string) => prices.get(product);

/** Ask for the prices: each time the shop opens, since they change. Without an answer the shop goes on with coins alone. */
export async function askPrices() {
  if (!takesMoney()) return;
  let goods: { id: string; price: string }[] = [], reached = true;
  if (!prices.size) { state = 'asking'; tell(); }
  try { ({ goods } = await call<{ goods: typeof goods }>('goods', { ids: [...products] })); }
  catch (error) { reached = (error as { code?: unknown } | null)?.code === 'unavailable'; console.warn('CueMasters: no prices from Google Play.', error); }
  prices.clear(); for (const { id, price } of goods) prices.set(id, price);
  state = prices.size ? 'open' : reached ? 'empty' : 'offline';
  tell();
}

/** Read what was bought, write it down, and thank Google Play for it. True once that is known. */
export async function syncPurchases() {
  if (!takesMoney()) return false;
  try {
    const { purchases } = await call<{ purchases: Purchase[] }>('purchases');
    for (const token of reckon(purchases)) await call('acknowledge', { token }).catch(error => console.warn('CueMasters: Google Play did not take the thanks; it is said again next time.', error));
    return true;
  } catch (error) { console.warn('CueMasters: purchases not read.', error); return false; }
}

/** Google Play shows its own page over the game; there is no limit to how long the player looks at it. */
export async function pay(product: string): Promise<Outcome> {
  if (!takesMoney()) return 'failed';
  try {
    const { outcome } = await call<{ outcome: Outcome }>('buy', { id: product }, 0);
    if (outcome !== 'cancelled') await syncPurchases();
    return outcome;
  } catch (error) { console.warn('CueMasters: the purchase did not go through.', error); return (error as { code?: unknown } | null)?.code === 'offline' ? 'offline' : 'failed'; }
}

/** Once at launch, and whenever the player comes back: things are also bought while the game is not looking (a slow card, a code from the Play Store). */
export function startTill() {
  if (!takesMoney()) return;
  void syncPurchases();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void syncPurchases(); });
}
