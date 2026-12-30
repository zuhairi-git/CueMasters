// What each cue is made of where it is lit like a real one: the cue on the table (stage-cue.ts) and its picture in the shop (cue-card.ts).
export type CueFinish = { shaft: [string, string, string]; butt: [string, string, string]; ring: string; inlay: string };
export const cueFinishes: Record<string, CueFinish> = {
  'Carbon Black': { shaft: ['#aab8c6', '#3a4756', '#141c27'], butt: ['#5a6a7e', '#161f2c', '#05080d'], ring: '#d9e2ec', inlay: '#4aa8c4' },
  'Classic Maple': { shaft: ['#fff3cf', '#e9c07c', '#9a6a30'], butt: ['#a8683c', '#5c3218', '#2a1409'], ring: '#e6c477', inlay: '#f4e2b8' },
  'Rosewood': { shaft: ['#ffe2bd', '#dba36c', '#84492a'], butt: ['#b0504e', '#5e1f28', '#2b0b12'], ring: '#e6c477', inlay: '#f1d9c4' },
};
