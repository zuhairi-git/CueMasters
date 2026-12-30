// Whose figures are the player's, and what each of them has on. What was got with coins is the game's own to remember, and travels with the cloud
// save. What was paid for in money stays in Google's book: it is the player's for as long as Google says so, so a refund takes it back and a new
// phone has it again. The copy of that book stays on the device, because somebody else's account may say something else.
import { everyone } from './avatar-art';
import { broughtBy, isFree } from './shop-goods';

export const wardrobeKey = 'cue-master-wardrobe-v1', bookKey = 'cue-master-till';
/** Outfits of every figure, their own clothes included; the names are in people/outfits.ts. */
export const outfits = 10;
interface Wardrobe { owned: number[]; worn: Record<string, number> }
interface Book { products: string[]; pending: string[] }

function read<T extends object>(key: string): Partial<T> {
  try { const value = JSON.parse(localStorage.getItem(key) ?? 'null'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; }
}
const known = (value: unknown): value is number => Number.isInteger(value) && !!everyone[value as number];
const texts = (value: unknown) => Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
function wardrobe(): Wardrobe {
  const saved = read<Wardrobe>(wardrobeKey), worn: Wardrobe['worn'] = {};
  for (const [member, outfit] of Object.entries(saved.worn ?? {})) if (known(+member) && Number.isInteger(outfit) && outfit > 0 && outfit < outfits) worn[member] = outfit;
  return { owned: Array.isArray(saved.owned) ? saved.owned.filter(known) : [], worn };
}
const book = (): Book => { const { products, pending } = read<Book>(bookKey); return { products: texts(products), pending: texts(pending) }; };

const listeners = new Set<() => void>();
export function onWardrobeChange(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
const tell = () => { for (const listener of [...listeners]) listener(); };
function save(key: string, value: object) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { return false; }
  tell(); return true;
}

/** Every figure that was bought, by place, with coins or with money. */
export const ownedFigures = () => new Set([...wardrobe().owned, ...book().products.flatMap(broughtBy)]);
export const owns = (member: number) => ownedFigures().has(member);
/** Whether the player may wear this now. */
export const mayWear = (member: number, outfit = 0) => known(member) && outfit >= 0 && outfit < outfits && (isFree(member, outfit) || owns(member));
/** What a figure has on: 0 is their own clothes, and also what is left when something is no longer the player's. */
export function wornBy(member: number) { const outfit = wardrobe().worn[member] ?? 0; return outfit && mayWear(member, outfit) ? outfit : 0; }
export function putOn(member: number, outfit: number) {
  if (!mayWear(member, outfit)) return false;
  const all = wardrobe(); if (outfit) all.worn[member] = outfit; else delete all.worn[member];
  return save(wardrobeKey, all);
}
/** Hands over a figure that was paid for in coins. */
export function keepFigure(member: number) {
  if (!known(member)) return false;
  const all = wardrobe(); if (!all.owned.includes(member)) all.owned.push(member);
  return save(wardrobeKey, all);
}
export const isPending = (product: string) => book().pending.includes(product);

/** A purchase as Google Play tells it. */
export interface Purchase { token: string; products: string[]; state: 'bought' | 'pending'; acknowledged: boolean }
/** Google Play has said all that is the player's: write it down. Returns the purchases to say thank you for, or Google gives the money back after three days. */
export function reckon(all: readonly Purchase[]) {
  const next: Book = { products: all.filter(({ state }) => state === 'bought').flatMap(({ products }) => products), pending: all.filter(({ state }) => state === 'pending').flatMap(({ products }) => products) };
  if (JSON.stringify(next) !== JSON.stringify(book()) && !save(bookKey, next)) return []; // nothing is thanked for that could not be handed over
  return all.filter(({ state, acknowledged }) => state === 'bought' && !acknowledged).map(({ token }) => token);
}
