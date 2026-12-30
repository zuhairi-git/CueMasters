// What the shop sells. A figure is bought once and comes with all ten of its outfits. The 24 members of the club are everybody's, in their own
// clothes: buying one of them opens the other nine. Google Play charges what is set in Play Console; the dollars here are the list those
// products are made from (scripts/shop-products.mjs). A product id can never be changed, nor used again.
import { everyone, members } from './avatar-art';

export type Shelf = 'club' | 'hollow' | 'champions';
export const shelves: readonly { id: Shelf; name: string; from: number; to: number }[] = [
  { id: 'club', name: 'The Club', from: 0, to: members.length },
  { id: 'hollow', name: 'Hollow Country', from: members.length, to: members.length + 10 },
  { id: 'champions', name: 'Champions', from: members.length + 10, to: everyone.length },
];
export const shelfOf = (member: number) => shelves.find(({ from, to }) => member >= from && member < to)!;
export const isFree = (member: number, outfit: number) => outfit === 0 && member < members.length;

/** One figure: in dollars, and in coins earned at the table. */
export const figurePrice = { usd: .99, coins: 1500 };
export interface Pack { id: string; name: string; from: number; to: number; usd: number }
/** Several at once, for less. In money only. */
export const packs: readonly Pack[] = [
  { id: 'hollow', name: 'Hollow Country pack', from: shelves[1].from, to: shelves[1].to, usd: 4.99 },
  { id: 'champions', name: 'Champions pack', from: shelves[2].from, to: shelves[2].to, usd: 6.99 },
  { id: 'everyone', name: 'Everyone pack', from: 0, to: everyone.length, usd: 14.99 },
];
export const figureProduct = (member: number) => 'figure.' + (member + 1);
export const packProduct = (pack: Pack) => 'pack.' + pack.id;
export const products: readonly string[] = [...everyone.map((_, member) => figureProduct(member)), ...packs.map(packProduct)];
/** The figures, by place, that a product brings; none for one this version does not know. */
export function broughtBy(product: string): number[] {
  const figure = /^figure\.([1-9]\d?)$/.exec(product), pack = packs.find(pack => packProduct(pack) === product);
  if (figure) return everyone[+figure[1] - 1] ? [+figure[1] - 1] : [];
  return pack ? Array.from({ length: pack.to - pack.from }, (_, i) => pack.from + i) : [];
}
