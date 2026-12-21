// Pro Arena: the professional tour as it looks on television. Slate graphics panels, a red
// "live" accent, bold italic captions and tournament cloths under arena lights.
import cities from './cities-arena.json';
import type { World } from './worlds';

export const arena: World = {
  id: 'arena',
  name: 'Pro Arena',
  tagline: 'The pro tour, live under the lights. Five host cities, five titles on the line.',
  // Tournament tables are lacquered black: lit like the club's, but without wood grain.
  paint: { style: 'realistic', stage: '#06080c', grain: false, lamp: '#eef4ff', vignette: .55, card: { sky: '#0a0f18', cabinet: '#14171c', felt: '#1873be', accent: '#c9d3e0' } },
  logo: 'arena-logo',
  cities,
  finals: {
    sheffield: { title: 'Steel City Open Final', champion: 'Tom Hargreaves', racks: 2, breaks: 'you', twist: 'You break every rack.' },
    manila: { title: 'Manila Masters Final', champion: 'Rico Dela Cruz', racks: 2, breaks: 'champion', twist: 'The champion breaks every rack.' },
    doha: { title: 'Desert Classic Final', champion: 'Khalid Al-Mansoori', racks: 2, breaks: 'alternate', championOpens: true, twist: 'Breaks alternate, champion first.' },
    shanghai: { title: 'Shanghai Grand Prix Final', champion: 'Li Wen', racks: 3, breaks: 'alternate', twist: 'A long race to three. Breaks alternate.' },
    vegas: { title: 'World Championship', champion: 'Jack Monroe', racks: 3, breaks: 'alternate', fullFrames: true, twist: 'The world final, live under the lights.' },
  },
  finishes: {
    cities: {
      sheffield: { name: 'Steel City Green', colors: ['#1f8f5f', '#146343', '#14171c'] },
      manila: { name: 'Manila Blue', colors: ['#2a8ab0', '#1b6282', '#16181f'] },
      doha: { name: 'Desert Maroon', colors: ['#8a3050', '#5f2038', '#1a1418'] },
      shanghai: { name: 'Shanghai Red', colors: ['#b03040', '#7a1f2c', '#1a1214'] },
      vegas: { name: 'Vegas Violet', colors: ['#5a48b0', '#3e3180', '#0e1014'] },
    },
    standard: {
      'Club Green': ['#1f8f5f', '#146343', '#14171c'],
      'Tournament Blue': ['#1f7fd0', '#125a9a', '#14171c'],
      'Burgundy Lounge': ['#b03040', '#7a1f2c', '#14171c'],
    },
    overhead: { 'Club Green': '#1a8055', 'Tournament Blue': '#1873be', 'Burgundy Lounge': '#a02a3a' },
    // Televised snooker is played on green.
    snooker: { colors: ['#1f7a4f', '#145537', '#14171c'], overhead: '#1b7048', tint: '#1f7a4f' },
    venues: {
      sheffield: { cloths: ['#1f8f5f', '#1f7fd0', '#2a8a78'], rails: ['#14171c', '#1c2026'], accent: '#c9d3e0', motif: 'diamond', trim: '#aab4c2' },
      manila: { cloths: ['#1f7fd0', '#2a8ab0', '#1f8f5f'], rails: ['#16181f', '#1a2230'], accent: '#ffd866', motif: 'bars', trim: '#d6b85a' },
      doha: { cloths: ['#8a3050', '#1f7fd0', '#b08a4a'], rails: ['#1a1418', '#221a1e'], accent: '#e8d2a8', motif: 'bricks', trim: '#c9a878' },
      shanghai: { cloths: ['#b03040', '#1f7fd0', '#1f8f5f'], rails: ['#1a1214', '#14171c'], accent: '#ffd866', motif: 'dashes', trim: '#d6b85a' },
      vegas: { cloths: ['#1f7fd0', '#5a48b0', '#b03040'], rails: ['#0e1014', '#14171c'], accent: '#ffffff', motif: 'crown', trim: '#e0e6ee' },
    },
    finalCloths: { sheffield: '#1f7a4f', manila: '#1c7a66', doha: '#2a7a48', shanghai: '#1a6e52' },
    championship: { colors: ['#1873be', '#0f4f86', '#0a0c10'], gold: '#ffd866', cushion: '#145537', rail: '#0a0c10', grandFinal: 'vegas' },
    challenges: {
      Rookie: { cloth: '#1f8f5f', rail: '#14171c', accent: '#c9d3e0', motif: 'diamond', trim: '#aab4c2' },
      Pro: { cloth: '#1f7fd0', rail: '#14171c', accent: '#ffd866', motif: 'bars', trim: '#d6b85a' },
      Master: { cloth: '#5a48b0', rail: '#0e1014', accent: '#ffffff', motif: 'crown', trim: '#e0e6ee' },
    },
    timed: { rail: '#2a1014', accent: '#ff8a7a', trim: '#c8202f' },
  },
  themes: [
    { value: 'club', name: 'Prime Time' },
    { value: 'ivory', name: 'Matchday' },
  ],
  chrome: '#0a0f18',
  wording: {
    'Setting the table': 'Going live',
    'Choose your game': 'Choose your event',
    'Climb five cities, take each champion\'s title and master every trick shot.': 'Five host cities, five titles on the line. The cameras are rolling.',
    'Computer Career': 'Pro Tour',
    'Beat nine rivals in each city, then take the title from its champion.': 'Beat nine seeded players at each stop, then face the defending champion on the TV table.',
    'Online play': 'Live matches',
    'Training': 'Practice hall',
    '← Training': '← Practice hall',
    'Equipment shop': 'Pro shop',
    'CITY CIRCUIT': 'WORLD TOUR',
    'Club Player': 'Tour Card',
    'Contender': 'Seeded Player',
    'Professional': 'Top Sixteen',
    'Champion': 'World Number One',
    'Club Green': 'Championship Green',
    'Tournament Blue': 'Broadcast Blue',
    'Burgundy Lounge': 'Finals Red',
    'Stockholm Run': 'Total Clearance',
    'Berlin Safety': 'Tactical Escape',
    'WELCOME TO THE TABLE': 'LIVE FROM THE ARENA',
    'Tap to start': 'Tap to break off',
  },
};
