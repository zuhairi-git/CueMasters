// The world registry. One engine (physics, rules, career ladder, online play) runs every world;
// a world supplies everything the player sees and keeps: its towns and champions, its tables,
// its colour themes, its drawing style and its voice. The matching stylesheet is loaded by
// bootstrap.ts and the matching illustrations by home.ts, so a player only downloads the world
// they are in.
//
// To add a world: write a `world-<id>.ts` with this shape, add its id to `experiences` in
// experience.ts, register it below, and give it a skin (see `skins` in bootstrap.ts), artwork
// (see `worldArt` in home.ts), a towns file in server/circuit.mjs and a door in #worldGate.
// Nothing in the engine needs to change.
import { experience, worldKey, type Experience } from './experience';
import { premium } from './world-premium';
import { cartoon } from './world-cartoon';
import { neon } from './world-neon';
import { arena } from './world-arena';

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

/** Lit like a real table: gradients, lamp light and cloth fibres. */
export interface RealisticPaint {
  style: 'realistic';
  /** What lies beyond the table in the 3D and TV views. */
  stage: string;
  /** Wood grain on the rails; off for lacquered or metal tables. */
  grain: boolean;
  /** The little table drawn on selection cards, where it should not be the club's walnut one. */
  card?: { sky: string; cabinet: string; felt: string; accent: string };
  /** Colour of the light pooled on the 2D table's cloth; the club's warm lamp when unset. */
  lamp?: string;
  /** How far the 2D view darkens towards `stage` round the table (0-1); none when unset. */
  vignette?: number;
}
/** Flat fills inside one outline, with two-tone shading: no gradients, lighting or textures. */
export interface FlatPaint {
  style: 'flat';
  stage: string;
  /** The outline every part is drawn in, and how heavy it is (1 is Toon Town's fat marker). */
  line: string;
  weight: number;
  /** Ball colours: cue ball, then 1 to 8. Stripes reuse 1 to 7. */
  balls: string[];
  /** Snooker: the red, then yellow, green, brown, blue, pink, black. */
  snooker: string[];
  /** The number disc on a ball and the lettering on it. */
  disc: string;
  numeral: string;
  /** Cue paint per engine cue id: shaft, butt and bands. */
  cues: Record<string, [shaft: string, butt: string, band: string]>;
  /** How the cloth is dressed, and how strongly. */
  cloth: { pattern: 'stripes' | 'grid' | 'plain'; strength: number };
  /** The line let into the rails: a row of dots or a continuous strip. */
  inlay: 'dots' | 'strip';
  pocket: string;
  /** Aim line, and the object ball's path. */
  guides: [string, string];
  /** The cross over a ghost ball the rules do not allow to be hit first. */
  foul: string;
  /** The little table drawn on selection cards. */
  card: { sky: string; cabinet: string; felt: string; accent: string; balls: string[] };
}

/** A limited-time costume for a world: same towns and progress, a new look and a cloth to play on. */
export interface Season {
  id: string;
  name: string;
  /** First and last day, as [month, day]. A season may run across the new year. */
  from: [month: number, day: number];
  until: [month: number, day: number];
  /** `data-theme` to build on: "ivory" for a light season, "club" for a dark one. */
  base: string;
  wording: Record<string, string>;
  /** A house cloth that can only be chosen while the season runs. */
  cloth: { id: string; colors: Colors };
}

export interface World {
  id: Experience;
  /** Shown on the world gate and in settings. */
  name: string;
  tagline: string;
  /** How the table, balls and cue are drawn. */
  paint: RealisticPaint | FlatPaint;
  /** The wordmark in /public this world flies (without the extension). */
  logo: string;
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
  seasons?: Season[];
}

export const worlds: Record<Experience, World> = { premium, cartoon, neon, arena };
export const world: World = worlds[experience];

/** The season a world is celebrating on a given day, and the year it started in. */
export function seasonOn(entry: World, today: Date): { season: Season; year: number } | undefined {
  const date = (today.getMonth() + 1) * 100 + today.getDate();
  for (const season of entry.seasons ?? []) {
    const from = season.from[0] * 100 + season.from[1], until = season.until[0] * 100 + season.until[1];
    const wraps = from > until;
    if (wraps ? date >= from || date <= until : date >= from && date <= until) {
      return { season, year: today.getFullYear() - (wraps && date <= until ? 1 : 0) };
    }
  }
}

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
// `cue-master-season` previews a season out of its dates ("winter") or switches seasons off ("off").
const preview = read('cue-master-season');
const current = preview === 'off' ? undefined
  : world.seasons?.some(entry => entry.id === preview) ? { season: world.seasons.find(entry => entry.id === preview)!, year: 0 }
  : seasonOn(world, new Date());
/** The season running in this world today, whether or not the player is wearing it. */
export const season = current?.season;
/** A player who picks one of the world's own themes during a season has taken the costume off for that year. */
export const seasonKey = current ? worldKey('cue-master-season-' + current.season.id + '-' + current.year) : '';
export const seasonWorn = Boolean(season) && read(seasonKey) !== 'off';

/** The world's wording for a string (a season's first), or the string itself. */
export function worded(text: string) {
  if (seasonWorn && Object.prototype.hasOwnProperty.call(season!.wording, text)) return season!.wording[text];
  return Object.prototype.hasOwnProperty.call(world.wording, text) ? world.wording[text] : text;
}
