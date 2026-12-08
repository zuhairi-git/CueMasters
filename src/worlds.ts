// The world registry. One engine (physics, rules, career ladder, online play) runs every world;
// a world supplies everything the player sees and keeps: its towns and champions, its tables,
// its colour themes and its voice. The matching stylesheet is loaded by bootstrap.ts and the
// matching illustrations by home.ts, so a player only downloads the world they are in.
//
// To add a world: write a `world-<id>.ts` with this shape, add its id to `experiences` in
// experience.ts, register it below, and give it a skin (see `skins` in bootstrap.ts) and
// artwork (see `worldArt` in home.ts). Nothing in the engine needs to change.
import { experience, type Experience } from './experience';
import { premium } from './world-premium';
import { cartoon } from './world-cartoon';

export type Colors = [felt: string, cushion: string, rail: string];
export type Motif = 'diamond' | 'portholes' | 'bars' | 'bricks' | 'dashes' | 'crown';

export interface City { id: string; name: string; country: string; level: number; requires?: string }

/** The last game in a city: a named champion, a series format and a house rule. */
export interface Final {
  title: string;
  champion: string;
  racks: number;
  breaks: 'you' | 'champion' | 'alternate';
  twist: string;
  /** When breaks alternate, the champion takes the first one. */
  championOpens?: boolean;
  /** Snooker finals are quick six-red frames, except where the title is decided over full frames. */
  fullFrames?: boolean;
}

/** A city's hall: a family of cloths, two rail colours, a rail motif and pocket metal. */
export interface Venue { cloths: Colors; rails: [string, string]; accent: string; motif: Motif; trim: string }
export interface ChallengeTable { cloth: string; rail: string; accent: string; motif: Motif; trim: string }

export interface Finishes {
  /** The table finish a completed city unlocks. */
  cities: Record<string, { name: string; colors: Colors }>;
  /** The three house cloths every player owns, by the id saved in settings. */
  standard: Record<string, Colors>;
  /** The overhead table lights its cloth differently from the 3D room. */
  overhead: Record<string, string>;
  snooker: { colors: Colors; overhead: string; tint: string };
  venues: Record<string, Venue>;
  /** Snooker finals keep the snooker cloth, tinted for the host city. */
  finalCloths: Record<string, string>;
  championship: { colors: Colors; gold: string; cushion: string; rail: string; grandFinal: string };
  challenges: Record<string, ChallengeTable>;
  timed: { rail: string; accent: string; trim: string };
}

export interface World {
  id: Experience;
  /** Shown on the world gate and in settings. */
  name: string;
  tagline: string;
  /** Which renderer family draws the table, balls and cue. */
  art: 'realistic' | 'toon';
  cities: City[];
  finals: Record<string, Final>;
  finishes: Finishes;
  /**
   * Colour themes, default first. `value` is the `data-theme` attribute: "ivory" marks a light
   * scheme and "club"/"midnight" dark ones, which is what the shared layout rules key on.
   */
  themes: { value: string; name: string }[];
  /** Browser and status bar colour. */
  chrome: string;
  /** This world's own words for the engine's English strings. Looked up by i18n before translation. */
  wording: Record<string, string>;
}

export const worlds: Record<Experience, World> = { premium, cartoon };
export const world: World = worlds[experience];
/** The world's wording for a string, or the string itself. */
export const worded = (text: string) => Object.prototype.hasOwnProperty.call(world.wording, text) ? world.wording[text] : text;
