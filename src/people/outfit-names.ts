// The ten outfits of everybody, by number: the shop names them, outfits.ts cuts them.
export type Season = 'club' | 'spring' | 'summer' | 'autumn' | 'winter';
/** An outfit is saved by its number, so only ever add to the end. */
export const outfitNames: readonly { name: string; season: Season }[] = [
  { name: 'Club Colours', season: 'club' }, { name: 'April Showers', season: 'spring' }, { name: 'Garden Party', season: 'spring' }, { name: 'Beach Break', season: 'summer' },
  { name: 'Summer League', season: 'summer' }, { name: 'Falling Leaves', season: 'autumn' }, { name: 'Harvest Fair', season: 'autumn' }, { name: 'First Snow', season: 'winter' },
  { name: 'Winter Walk', season: 'winter' }, { name: 'Final Night', season: 'club' },
];
