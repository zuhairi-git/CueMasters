// Magic for a player's own shots: three spells, each paid for with a spark. A pot made without magic earns a
// spark back, so at most every other pot can be a magic one. This file holds the rules, forecast.ts looks into
// the future, magic-hud.ts shows the wand and its tray, and main.ts casts the spells.

export type Spell = 'aim' | 'crystal' | 'magnet';
export const spells: readonly Spell[] = ['aim', 'crystal', 'magnet'];
export const fullSparks = 3;

export interface MagicState {
  /** Sparks left for each seat: two people can share one table. */
  sparks: [number, number];
  /** The spells on the shot being played. */
  cast: Spell[];
  /** What Magic aim lined up: which way, and how hard. */
  shot?: { x: number; z: number; power: number };
}
export const createMagic = (): MagicState => ({ sparks: [fullSparks, fullSparks], cast: [] });
export const cloneMagic = (state: MagicState): MagicState => ({ sparks: [...state.sparks], cast: [...state.cast], ...(state.shot ? { shot: { ...state.shot } } : {}) });

export const canCast = (state: MagicState, seat: 0 | 1, spell: Spell) => state.sparks[seat] > 0 && !state.cast.includes(spell);
/** Pays a spark for a spell on this shot. False when it cannot be cast. */
export function castSpell(state: MagicState, seat: 0 | 1, spell: Spell) {
  if (!canCast(state, seat, spell)) return false;
  state.sparks[seat]--;
  state.cast.push(spell);
  return true;
}
/** The shot is over: its spells are spent, and a pot made without any earns a spark. True when one was earned. */
export function settleMagic(state: MagicState, seat: 0 | 1, potted: boolean) {
  const earned = potted && !state.cast.length && state.sparks[seat] < fullSparks;
  if (earned) state.sparks[seat]++;
  state.cast = [];
  delete state.shot;
  return earned;
}
export function validMagic(value: unknown): value is MagicState {
  if (!value || typeof value !== 'object') return false;
  const state = value as MagicState;
  const unit = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1;
  return Array.isArray(state.sparks) && state.sparks.length === 2 && state.sparks.every(count => Number.isInteger(count) && count >= 0 && count <= fullSparks)
    && Array.isArray(state.cast) && state.cast.every((spell, index) => spells.includes(spell) && state.cast.indexOf(spell) === index)
    && (state.shot === undefined || state.shot !== null && typeof state.shot === 'object' && unit(state.shot.x) && unit(state.shot.z)
      && Math.hypot(state.shot.x, state.shot.z) > 0.9 && unit(state.shot.power) && state.shot.power > 0);
}

/** How close, on the shot bar, the pull has to be to the star Magic aim put there. */
export const sweetSpot = 0.05;
export const inSweetSpot = (pull: number, star: number) => Math.abs(pull - star) <= sweetSpot;
