// Who came to the club after its 24 members, from "member-25" on: ten guests from Hollow Country, then the fifteen champions of the Grand Club,
// the Pro Arena and the Neon Arcade. They are in the shop. This is their flat drawing, for Toon Town and for devices that sculpt nobody;
// the sculptures are in people/. The order is that of `newcomers` in people/outfits.ts, and only ever grows at the end.
import type { Member } from './avatar-art';

export const newcomers: readonly Member[] = [
  { name: 'Dana Ruiz', bg: ['#5a3a24', '#b0743c'], hair: '#3a241a', style: 'long', eyes: '#5a3517', outfit: 'jacket', cloth: '#a8693c', trim: '#f1e6cc', accent: '#f0e2bf', mouth: 'smile', ball: 1, extras: ['earrings'], woman: true },
  { name: 'Marcus Bell', bg: ['#5c3c10', '#c08a2c'], hair: '#17120f', style: 'afro', eyes: '#3a2110', outfit: 'bomber', cloth: '#d3901c', trim: '#efe5cd', accent: '#6a4a72', mouth: 'grin', ball: 7 },
  { name: 'Jo Kowalski', bg: ['#3c1a48', '#8a5a9c'], hair: '#8a4a26', style: 'bob', eyes: '#3f6b4a', outfit: 'turtleneck', cloth: '#4c2058', trim: '#f1ebe4', accent: '#f0a45c', mouth: 'smile', ball: 4, extras: ['glasses', 'freckles'], woman: true, frame: '#3a2a26' },
  { name: 'Wes Tanaka', bg: ['#123f3c', '#2f8f86'], hair: '#1a1614', style: 'cap', eyes: '#2c1a10', outfit: 'jacket', cloth: '#176a63', trim: '#efe8e2', accent: '#d9a94a', hat: '#8e2f2c', mouth: 'grin', ball: 6, extras: ['stubble'] },
  { name: 'Priya Shah', bg: ['#2c3a1c', '#76904a'], hair: '#1a1214', style: 'braids', eyes: '#3a2010', outfit: 'hoodie', cloth: '#5f7430', trim: '#efe2c6', accent: '#d3901c', mouth: 'smirk', ball: 12, extras: ['earrings'], woman: true },
  { name: 'The Stranger', bg: ['#0c0f16', '#38465a'], hair: '#1c1c24', style: 'scarf', eyes: '#4a6070', outfit: 'turtleneck', cloth: '#1b1d27', trim: '#2a2e3c', accent: '#2a2e3c', hat: '#2a2e3c', mouth: 'smirk', ball: 8 },
  { name: 'The Night Manager', bg: ['#3a0f18', '#8e2c3a'], hair: '#17120f', style: 'fedora', eyes: '#6a6c4a', outfit: 'jacket', cloth: '#22222c', trim: '#f3ece2', accent: '#8e1f2e', hat: '#22222c', mouth: 'smile', ball: 13, extras: ['handlebar', 'tie'], age: 1 },
  { name: 'The Raincoat Guest', bg: ['#16303c', '#3f7a8c'], hair: '#3a2a1c', style: 'scarf', eyes: '#3a4450', outfit: 'hoodie', cloth: '#e8b21e', trim: '#b8860f', accent: '#b8860f', hat: '#e8b21e', mouth: 'smile', ball: 9 },
  { name: 'Little Otis', bg: ['#5a1420', '#b23a48'], hair: '#3a2014', style: 'side', eyes: '#2a5a8a', outfit: 'jacket', cloth: '#a02634', trim: '#f3ece2', accent: '#17151a', mouth: 'grin', ball: 3, extras: ['bow'] },
  { name: 'The Echo', bg: ['#0c2c38', '#3a92a0'], hair: '#dff2ee', style: 'long', eyes: '#2f8a98', outfit: 'shirt', cloth: '#7cc0c4', trim: '#d6f0ee', accent: '#ffffff', mouth: 'smile', ball: 0, extras: ['earrings'], woman: true, lips: '#4a98a8' },
  { name: 'Aino Virtanen', bg: ['#1f4a6c', '#4a8298'], hair: '#cfa86a', style: 'braids', eyes: '#3f6f8f', outfit: 'jacket', cloth: '#17494e', trim: '#c3d6d4', accent: '#2fa3b4', mouth: 'smile', ball: 10, woman: true },
  { name: 'Elsa Lindqvist', bg: ['#3d3a78', '#6a4f8c'], hair: '#b8401e', style: 'bob', eyes: '#3a6a5a', outfit: 'jacket', cloth: '#2b2850', trim: '#e9e0ee', accent: '#c8102e', mouth: 'smile', ball: 11, extras: ['earrings'], woman: true },
  { name: 'Magnus Holm', bg: ['#172a58', '#2c4a80'], hair: '#a8481f', style: 'swept', eyes: '#3f6f8f', outfit: 'jacket', cloth: '#3a4a68', trim: '#f3ece2', accent: '#a83040', mouth: 'smile', ball: 15, extras: ['beard', 'tie'] },
  { name: 'Lena Brandt', bg: ['#4c5a70', '#74808e'], hair: '#241d24', style: 'bun', eyes: '#4a4a5a', outfit: 'turtleneck', cloth: '#3a4d66', trim: '#24212c', accent: '#b8b4bc', mouth: 'smirk', ball: 5, extras: ['glasses'], woman: true, frame: '#5a6270' },
  { name: 'Sir Edmund Clarke', bg: ['#2a2440', '#5a4a6c'], hair: '#c9c5c2', style: 'swept', eyes: '#5b6c70', outfit: 'jacket', cloth: '#4a1838', trim: '#f3ece2', accent: '#c8963a', mouth: 'smirk', ball: 14, extras: ['handlebar', 'bow'], age: 2 },
  { name: 'Tom Hargreaves', bg: ['#224e3f', '#537c5c'], hair: '#4e3220', style: 'crop', eyes: '#4a6070', outfit: 'tee', cloth: '#1b6b48', trim: '#e9e4da', accent: '#1f7a54', mouth: 'smirk', ball: 2, extras: ['stubble'] },
  { name: 'Rico Dela Cruz', bg: ['#223048', '#4a5a72'], hair: '#17120f', style: 'quiff', eyes: '#3a2110', outfit: 'bomber', cloth: '#1d5fa8', trim: '#e0ad34', accent: '#e0ad34', mouth: 'grin', ball: 1 },
  { name: 'Khalid Al-Mansoori', bg: ['#39202c', '#6c3b48'], hair: '#1a1412', style: 'side', eyes: '#3a2110', outfit: 'bomber', cloth: '#7a2440', trim: '#cdbd98', accent: '#cdbd98', mouth: 'smile', ball: 7, extras: ['beard'] },
  { name: 'Li Wen', bg: ['#3a1c22', '#6c4043'], hair: '#17120f', style: 'pony', eyes: '#2a1a12', outfit: 'bomber', cloth: '#a82632', trim: '#1a161d', accent: '#d8b050', mouth: 'smirk', ball: 3, woman: true },
  { name: 'Jack Monroe', bg: ['#211f3d', '#4a437a'], hair: '#6a4a34', style: 'curly', eyes: '#4a3a24', outfit: 'jacket', cloth: '#4a3c90', trim: '#3a3444', accent: '#d99a34', mouth: 'smile', ball: 9, extras: ['shades', 'stubble'] },
  { name: 'Vex', bg: ['#282443', '#44546f'], hair: '#c4567a', style: 'swept', eyes: '#3a5a7a', outfit: 'turtleneck', cloth: '#2c3364', trim: '#d987b4', accent: '#6fc4d6', mouth: 'smirk', ball: 11, extras: ['earrings'], woman: true },
  { name: 'DJ Kilo', bg: ['#29223d', '#6a4768'], hair: '#1a1418', style: 'braids', eyes: '#3a2414', outfit: 'bomber', cloth: '#42357c', trim: '#292450', accent: '#e8b45c', mouth: 'grin', ball: 8, extras: ['beard'] },
  { name: 'Nova Ray', bg: ['#20263e', '#475774'], hair: '#a99ad0', style: 'bob', eyes: '#3a6a5a', outfit: 'bomber', cloth: '#242a5a', trim: '#2b6762', accent: '#86d6a6', mouth: 'smile', ball: 6, extras: ['glasses'], woman: true, frame: '#2b6762' },
  { name: 'Glitch', bg: ['#232243', '#585288'], hair: '#2c2458', style: 'scarf', eyes: '#6fc4d6', outfit: 'hoodie', cloth: '#46357f', trim: '#a596ec', accent: '#a596ec', hat: '#4b3a88', mouth: 'grin', ball: 10 },
  { name: 'The Operator', bg: ['#232242', '#5a5481'], hair: '#2a2430', style: 'bald', eyes: '#4a5a7a', outfit: 'jacket', cloth: '#2c3364', trim: '#e6dcc4', accent: '#d9a94a', mouth: 'smirk', ball: 13, extras: ['tie', 'glasses'], frame: '#8a94c0' },
];
