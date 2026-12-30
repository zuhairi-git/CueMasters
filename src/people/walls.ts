// The wall behind each person, its dark edge and its lit middle: what is seen while they are still being sculpted.
import { everyone, parseAvatar } from '../avatar-art';

type Wall = readonly [edge: string, lit: string];
const club: Wall = ['#362c38', '#6b5852'];
const walls: Record<string, Wall> = {
  'premium-0': club, 'premium-1': club, 'premium-2': club, 'premium-3': club, 'premium-4': club,
  'arena-0': ['#224e3f', '#537c5c'], 'arena-1': ['#223048', '#4a5a72'], 'arena-2': ['#39202c', '#6c3b48'], 'arena-3': ['#3a1c22', '#6c4043'], 'arena-4': ['#211f3d', '#4a437a'],
  'neon-0': ['#282443', '#44546f'], 'neon-1': ['#29223d', '#6a4768'], 'neon-2': ['#20263e', '#475774'], 'neon-3': ['#232243', '#585288'], 'neon-4': ['#232242', '#5a5481'],
  robot: ['#153c30', '#2a6e58'], globe: ['#12314a', '#2f6f96'],
};

export const wallOf = (key: string): Wall => walls[key] ?? everyone[parseAvatar(key)?.member ?? 0].bg;
