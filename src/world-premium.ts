// The Grand Club: a members' billiard club at night. Walnut, brass, baize and ivory,
// five northern capitals and their defending champions.
import cities from './cities.json';
import type { World } from './worlds';

export const premium: World = {
  id: 'premium',
  name: 'The Grand Club',
  tagline: 'Walnut, brass and baize. A members’ club for serious cue sport.',
  paint: { style: 'realistic', stage: '#080f20', grain: true, vignette: .5 },
  logo: 'billiard-logo',
  cities,
  finals: {
    helsinki: { title: 'Harbor Cup Final', champion: 'Aino Virtanen', racks: 2, breaks: 'you', twist: 'You break every rack.' },
    stockholm: { title: 'Amber Crown Final', champion: 'Elsa Lindqvist', racks: 2, breaks: 'champion', twist: 'The champion breaks every rack.' },
    copenhagen: { title: 'Canal Masters Final', champion: 'Magnus Holm', racks: 2, breaks: 'alternate', championOpens: true, twist: 'Breaks alternate, champion first.' },
    berlin: { title: 'Iron Gate Final', champion: 'Lena Brandt', racks: 3, breaks: 'alternate', twist: 'A long race to three. Breaks alternate.' },
    london: { title: 'London Championship', champion: 'Sir Edmund Clarke', racks: 3, breaks: 'alternate', fullFrames: true, twist: 'The grand final on the gold table.' },
  },
  finishes: {
    cities: {
      helsinki: { name: 'Helsinki Harbor', colors: ['#327d89', '#1b555d', '#1d293a'] },
      stockholm: { name: 'Stockholm Amber', colors: ['#a86d36', '#704421', '#30272b'] },
      copenhagen: { name: 'Copenhagen Brick', colors: ['#a84e47', '#73322f', '#362229'] },
      berlin: { name: 'Berlin Slate', colors: ['#535f80', '#343f5e', '#202532'] },
      london: { name: 'London Emerald', colors: ['#248451', '#165437', '#23352d'] },
    },
    standard: {
      'Club Green': ['#199d85', '#116858', '#182e35'],
      'Tournament Blue': ['#258bd0', '#125283', '#182b43'],
      'Burgundy Lounge': ['#b44876', '#742c54', '#30233c'],
    },
    overhead: { 'Club Green': '#138875', 'Tournament Blue': '#197eb4', 'Burgundy Lounge': '#922e59' },
    snooker: { colors: ['#851e39', '#4d142c', '#211a29'], overhead: '#90213e', tint: '#8a2a42' },
    venues: {
      // Harbor hall: sea cloths, weathered navy rails, steel portholes.
      helsinki: { cloths: ['#327d89', '#3f6f9c', '#4f8f86'], rails: ['#1d2f42', '#2a4450'], accent: '#9edfe1', motif: 'portholes', trim: '#a9c3cc' },
      // Amber room: warm cloths on honey oak with slim brass bars.
      stockholm: { cloths: ['#a86d36', '#2f6f8f', '#a8872e'], rails: ['#4a3220', '#30272b'], accent: '#efc896', motif: 'bars', trim: '#d9a95c' },
      // Canal house: brick and verdigris cloths, copper fittings, brick-course sights.
      copenhagen: { cloths: ['#a84e47', '#3d7a6a', '#b0683c'], rails: ['#40262a', '#2c3a36'], accent: '#eab1a3', motif: 'bricks', trim: '#c98562' },
      // Industrial loft: slate and concrete cloths, gunmetal rails, twin steel dashes.
      berlin: { cloths: ['#535f80', '#55606b', '#6b4f7a'], rails: ['#202532', '#2b2b31'], accent: '#bbc9f3', motif: 'dashes', trim: '#8f99ad' },
      // Members' club: greens and burgundy on mahogany, triple diamonds in old gold.
      london: { cloths: ['#248451', '#1f6b5c', '#7a2e3e'], rails: ['#3a211c', '#23352d'], accent: '#c4e5be', motif: 'crown', trim: '#d8b46a' },
    },
    finalCloths: { helsinki: '#7a2f4b', stockholm: '#8c3a2e', copenhagen: '#7d2233', berlin: '#5e2440' },
    championship: { colors: ['#124b48', '#103331', '#10151f'], gold: '#f3ca75', cushion: '#4b2438', rail: '#15131c', grandFinal: 'london' },
    // Challenge tables step up with the tier; timed challenges swap in an ember-lit speed table.
    challenges: {
      Rookie: { cloth: '#2f8f5b', rail: '#3d2c20', accent: '#e9e4d2', motif: 'diamond', trim: '#c9c2ad' },
      Pro: { cloth: '#1f6fb3', rail: '#1b2230', accent: '#8fd3ff', motif: 'bars', trim: '#b9c6d6' },
      Master: { cloth: '#4a2f6e', rail: '#16121f', accent: '#e7bf68', motif: 'crown', trim: '#e7bf68' },
    },
    timed: { rail: '#221a1c', accent: '#ff9d5c', trim: '#d98a5a' },
  },
  themes: [
    { value: 'club', name: 'Clubhouse' },
    { value: 'midnight', name: 'Midnight' },
    { value: 'ivory', name: 'Ivory' },
    { value: 'emerald', name: 'Emerald' },
    { value: 'plum', name: 'Twilight' },
    { value: 'royalred', name: 'Royal Red' },
    { value: 'royalblue', name: 'Royal Blue' },
  ],
  chrome: '#0b1410',
  wording: {},
};
