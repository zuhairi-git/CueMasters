import { season, seasonWorn, world, type Colors, type Motif } from './worlds';

export type { Motif };
// Every cloth, rail and fitting comes from the world being played (see worlds.ts).
const finishes = world.finishes;

export const cityFinishes = finishes.cities;
/** A house cloth on loan while a season is being worn. */
export const seasonCloth = seasonWorn ? season!.cloth : undefined;

export function tableFinish(style: string, snooker: boolean, venue?: CareerTable): Colors {
  if (venue) return venue.colors;
  if (snooker) return finishes.snooker.colors;
  return cityFinishes[style]?.colors ?? finishes.standard[style] ?? (seasonCloth?.id === style ? seasonCloth.colors : finishes.standard['Tournament Blue']);
}

/** The cloth colour of the overhead table, which is lit differently from the 3D room. */
export function overheadFelt(style: string, snooker: boolean, venue?: CareerTable) {
  if (venue) return venue.colors[0];
  if (snooker) return finishes.snooker.overhead;
  return finishes.overhead[style] ?? tableFinish(style, false)[0];
}

// Each city is its own venue: a family of cloths, two rail colours, a rail motif and pocket metal.
const venues = finishes.venues;
const snookerTint = finishes.snooker.tint;
// The room gets brighter as a city's field narrows towards the final.
const roomLight = [.88, 1, 1.1];
const championship = finishes.championship;

const channels = (color: string) => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));
const hex = (rgb: number[]) => '#' + rgb.map(value => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0')).join('');
export const mix = (from: string, to: string, share: number) => hex(channels(from).map((value, i) => value + (channels(to)[i] - value) * share));
export const shade = (color: string, light: number) => hex(channels(color).map(value => value * light));

export interface CareerTable {
  id: string;
  colors: Colors;
  accent: string;
  championship: boolean;
  motif: Motif;
  /** Pocket rims and cabinet metalwork. */
  trim: string;
}

const finalStage = 9;

export function careerTable(city: string, stage: number, snooker: boolean): CareerTable {
  const venue = venues[city] ?? venues[championship.grandFinal];
  const { motif } = venue;
  const id = city + '-' + stage;
  // Every city final is a championship table on the city's own cloth; the grand final keeps the house colours.
  if (stage === finalStage) {
    const cityCloth = cityFinishes[city]?.colors;
    const colors: Colors = city === championship.grandFinal || !cityCloth ? championship.colors
      : snooker ? [finishes.finalCloths[city], championship.cushion, championship.rail] : [cityCloth[0], cityCloth[1], championship.rail];
    return { id, colors, accent: championship.gold, championship: true, motif, trim: championship.gold };
  }
  // Three cloths under three levels of light give every stage its own table.
  const pool = shade(venue.cloths[stage % 3], roomLight[Math.floor(stage / 3)]);
  const cloth = snooker ? mix(pool, snookerTint, .72) : pool;
  return { id, colors: [cloth, shade(cloth, .64), venue.rails[stage % 2]], accent: venue.accent, championship: false, motif, trim: venue.trim };
}

// Challenge tables step up with the tier; timed challenges swap in a speed table.
const challengeTables = finishes.challenges;

export function challengeTable(tier: string, timed: boolean, snooker: boolean): CareerTable {
  const table = challengeTables[tier] ?? challengeTables.Rookie;
  const base = timed ? shade(table.cloth, .82) : table.cloth;
  const cloth = snooker ? mix(base, snookerTint, .72) : base;
  return {
    id: 'challenge-' + tier + (timed ? '-timed' : ''),
    colors: [cloth, shade(cloth, .64), timed ? finishes.timed.rail : table.rail],
    accent: timed ? finishes.timed.accent : table.accent,
    championship: false,
    motif: timed ? 'dashes' : table.motif,
    trim: timed ? finishes.timed.trim : table.trim,
  };
}

// Physical coordinates shared by the overhead, TV and 3D tables. The inlay stays clear of the bed and pocket mouths.
export interface RailInlay {
  x: number;
  z: number;
  width: number;
  depth: number;
  diamond?: boolean;
  round?: boolean;
}

export const championshipInlays: RailInlay[] = [-1, 1].flatMap(side => [
  ...[-1, 1].flatMap(end => [
    { x: side * .73, z: end * .62, width: .007, depth: .86 },
    { x: side * .747, z: end * .62, width: .003, depth: .83 },
    { x: side * .709, z: end * .60, width: .016, depth: .016, diamond: true },
  ]),
  { x: 0, z: side * 1.37, width: .88, depth: .006 },
  { x: 0, z: side * 1.355, width: .67, depth: .003 },
  ...[-.053, 0, .053].map(x => ({
    x, z: side * 1.335, width: x ? .016 : .027, depth: x ? .016 : .027, diamond: true,
  })),
]);

// One sight's marks, measured along and across its rail.
type Mark = { along?: number; across?: number; size: [along: number, across: number]; diamond?: boolean; round?: boolean };
const flank = (size: number, gap: number, shape: Partial<Mark>): Mark[] =>
  [-gap, gap].map(along => ({ along, size: [size, size], ...shape }));
const motifs: Record<Motif, Mark[]> = {
  diamond: [{ size: [.012, .012], diamond: true }],
  portholes: [{ size: [.014, .014], round: true }, ...flank(.006, .026, { round: true })],
  bars: [{ size: [.005, .036] }],
  bricks: [{ size: [.022, .011] }, ...flank(.011, .027, {})],
  dashes: [-.007, .007].map(across => ({ across, size: [.05, .004] })),
  crown: [{ size: [.013, .013], diamond: true }, ...flank(.007, .024, { diamond: true })],
};

/** Rail sights for a motif. Each renderer passes the line its own rails carry their sights on. */
export function railSights(motif: Motif | undefined, sideX: number, endZ: number): RailInlay[] {
  const pieces: RailInlay[] = [];
  for (const side of [-1, 1]) for (const { along = 0, across = 0, size, diamond, round } of motifs[motif ?? 'diamond']) {
    for (const z of [-.92, -.63, -.34, .34, .63, .92]) pieces.push({ x: side * (sideX + across), z: z + along, width: size[1], depth: size[0], diamond, round });
    for (const x of [-.31, 0, .31]) pieces.push({ x: x + along, z: side * (endZ + across), width: size[0], depth: size[1], diamond, round });
  }
  return pieces;
}
