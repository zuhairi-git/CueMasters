// Player portraits: the members of the club. Each is a character (hair, dress, a signature ball
// pinned to the chest) drawn as inline SVG so it can blink, breathe and react (see the avatar
// rules in skin.css). Skin is not part of the character: any member can be worn in any tone.
// This file says who they are; avatar-portrait.ts paints them as people and avatar-toon.ts draws
// them as Toon Town's cartoons, both on a 100 × 100 grid.
import { toonMember, toonRobot } from './avatar-toon';
import { paintedMember, paintedRobot } from './avatar-portrait';
import { experience, type Experience } from './experience';
import { newcomers } from './newcomers';

type Hair = 'crop' | 'side' | 'long' | 'bun' | 'curly' | 'bald' | 'pony' | 'spiky' | 'bob' | 'cap' | 'scarf' | 'afro' | 'braids' | 'band'
  | 'quiff' | 'swept' | 'fedora' | 'flatcap' | 'beanie';
type Outfit = 'tee' | 'shirt' | 'waistcoat' | 'jacket' | 'turtleneck' | 'hoodie' | 'bomber';
export type Extra = 'glasses' | 'shades' | 'beard' | 'longbeard' | 'stubble' | 'goatee' | 'moustache' | 'handlebar' | 'earrings' | 'bow' | 'tie' | 'freckles' | 'cue';
export type Mouth = 'smile' | 'grin' | 'smirk';

export interface SkinTone {
  skin: string;
  /** Shadow under the jaw, on the neck and the far cheek. */
  shade: string;
  /** Light on the brow. */
  light: string;
  /** Smile lines, nostrils and the parting of the lips. */
  line: string;
  /** Creases and the shadow the jaw throws: warm, never grey. */
  deep: string;
  /** Where the lamp shines back: nose, brow and lower lip. */
  gleam: string;
  /** Blood near the surface: cheeks, nose and ears. */
  blush: string;
  lip: string;
}

/** Lightest to deepest. A player's tone is saved by position, so only ever add to the end. */
export const skinTones: readonly SkinTone[] = [
  { skin: '#ffe2cf', shade: '#efbfa4', light: '#fff3e8', line: '#8f3a44', deep: '#b9735c', gleam: '#fffaf4', blush: '#f08d80', lip: '#cf7a76' },
  { skin: '#f6cfa9', shade: '#e0aa84', light: '#ffe6cb', line: '#8a3540', deep: '#ad6a48', gleam: '#fff0dc', blush: '#e9846c', lip: '#c06a62' },
  { skin: '#e4b184', shade: '#c88c5f', light: '#f4caa2', line: '#7a2f36', deep: '#8f5532', gleam: '#ffdfbc', blush: '#d9765a', lip: '#ab5c54' },
  { skin: '#c8915f', shade: '#a87042', light: '#dcaa7a', line: '#6a272c', deep: '#74421f', gleam: '#f2c79c', blush: '#bd5f3e', lip: '#96504a' },
  { skin: '#9c653d', shade: '#7d4b29', light: '#b47e53', line: '#4f1c20', deep: '#4d2a15', gleam: '#d9a47c', blush: '#9c4a2c', lip: '#7e4240' },
  { skin: '#6e452b', shade: '#54321d', light: '#87593c', line: '#371216', deep: '#2f190e', gleam: '#bd8a68', blush: '#883e28', lip: '#683434' },
];
const defaultTone = 1;

/** What sets a face apart: half widths of the cheekbones, jaw, chin and nose, how far down the grid the chin
    comes, and how full the lips, how open the eyes and how heavy the brows are (1 is usual). */
export interface Face { cheek: number; jaw: number; chin: number; foot: number; nose: number; lips: number; eyes: number; brows: number }

export interface Member {
  /** Shown as the portrait's label; translated. */
  name: string;
  /** The club wall behind them, and the lit medallion on it. */
  bg: [string, string];
  hair: string;
  /** Eyebrows, when they should not match the hair (silver hair, or hair under a hat). */
  brow?: string;
  /** Grey over the ears of a head that is not. */
  temples?: string;
  style: Hair;
  eyes: string;
  outfit: Outfit;
  /** The main garment. */
  cloth: string;
  /** Shirt under a waistcoat or jacket, collars and ribbing. */
  trim: string;
  /** Ties, hat bands, hair ties, drawstrings. */
  accent: string;
  /** Hats, caps and scarves. */
  hat?: string;
  mouth: Mouth;
  /** The ball on their pin: 1 to 15, or 0 for the cue ball. */
  ball: number;
  extras?: Extra[];
  woman?: true;
  /** 1 has laughed a good deal, 2 is old. */
  age?: 1 | 2;
  /** Only what differs from the usual man's or woman's face. */
  face?: Partial<Face>;
  /** How far they lean their head, in degrees; painted portraits only. */
  tilt?: number;
  /** Lipstick, over the tone's own lips. */
  lips?: string;
  /** The rims of their glasses. */
  frame?: string;
  /** A herringbone jacket. */
  tweed?: true;
  /** What they still wear in Toon Town. */
  toon?: Partial<Member>;
}

const brown = '#4a2f1c';
const hazel = '#6b4a22';
const green = '#2f6b4f';
const blue = '#2f5f8f';
const dark = '#241a1c';

/** Saved choices point at a member by position ("member-1" is the first), so only ever add to the end. */
export const members: readonly Member[] = [
  { name: 'The Regular', bg: ['#17594f', '#2c9482'], hair: '#3b2a21', style: 'crop', eyes: brown, outfit: 'shirt', cloth: '#e7b54a', trim: '#fff6dc', accent: '#7a4b00', mouth: 'smile', ball: 1, tilt: -1.5, face: { cheek: 19.4, jaw: 16.4, chin: 6.4, brows: 1.1 } },
  { name: 'The Champion', bg: ['#6e1f33', '#ad4159'], hair: '#1d1a23', style: 'long', eyes: hazel, outfit: 'jacket', cloth: '#1f2433', trim: '#f4f1ea', accent: '#d9a94a', mouth: 'grin', ball: 8, extras: ['earrings', 'bow'], woman: true, lips: '#b02a42', tilt: 2.5, face: { cheek: 18.8, jaw: 13.4, chin: 3.4, foot: 63.6, nose: 3.4, eyes: 1.12 }, toon: { outfit: 'waistcoat' } },
  { name: 'The Professor', bg: ['#243c66', '#4a6fae'], hair: '#a7afb8', brow: '#7d848e', style: 'side', eyes: blue, outfit: 'jacket', cloth: '#5a4632', trim: '#e9eef6', accent: '#8a2b3a', mouth: 'smile', ball: 3, extras: ['glasses', 'moustache', 'tie'], age: 2, frame: '#4a2c18', tweed: true, face: { cheek: 18.4, jaw: 14.8, chin: 5, foot: 66.5, nose: 4.6, eyes: .9 } },
  { name: 'The Rookie', bg: ['#2b6e3a', '#5cab68'], hair: '#c4552c', style: 'cap', eyes: green, outfit: 'hoodie', cloth: '#3567d6', trim: '#cfe0ff', accent: '#ffffff', hat: '#d63d3d', mouth: 'grin', ball: 9, extras: ['freckles'], tilt: -3, face: { cheek: 18.8, jaw: 14.6, chin: 4.8, foot: 64.4, nose: 3.9, eyes: 1.12, brows: .75 } },
  { name: 'The Shark', bg: ['#1b2a45', '#375688'], hair: '#15131a', style: 'fedora', eyes: dark, outfit: 'jacket', cloth: '#22262f', trim: '#f4f1ea', accent: '#c2253b', hat: '#2b303b', mouth: 'smirk', ball: 5, extras: ['shades', 'tie', 'stubble'], age: 1, tilt: 1.5, face: { cheek: 19.6, jaw: 17.4, chin: 7.6, foot: 66, brows: 1.2 } },
  { name: 'The Captain', bg: ['#0f4a54', '#298694'], hair: '#e3bd5c', style: 'pony', eyes: green, outfit: 'bomber', cloth: '#c2395a', trim: '#ffe1ea', accent: '#ffe1ea', mouth: 'grin', ball: 2, woman: true, tilt: -2.5, face: { cheek: 18.8, jaw: 14.2, chin: 4.2, eyes: 1.04, brows: .9 } },
  { name: 'The Maestro', bg: ['#633810', '#b0712a'], hair: '#96451f', brow: '#74381c', temples: '#d8d1c6', style: 'swept', eyes: hazel, outfit: 'waistcoat', cloth: '#7a2338', trim: '#f4f1ea', accent: '#1f2433', mouth: 'grin', ball: 7, extras: ['handlebar', 'bow', 'cue'], age: 1, tilt: -2, face: { cheek: 19.4, jaw: 16.2, chin: 6, foot: 66, nose: 4.6, eyes: 1.06 } },
  { name: 'The Ace', bg: ['#84294e', '#c95f86'], hair: '#1a1418', style: 'afro', eyes: brown, outfit: 'tee', cloth: '#f2c75c', trim: '#7a4b00', accent: '#7a4b00', mouth: 'grin', ball: 13, extras: ['earrings'], woman: true, lips: '#9c3040', tilt: 3, face: { jaw: 14, chin: 4, nose: 4, lips: 1.3, eyes: 1.1 } },
  { name: 'The Veteran', bg: ['#394626', '#6f8248'], hair: '#dcd5c8', brow: '#8f8a80', style: 'flatcap', eyes: blue, outfit: 'waistcoat', cloth: '#4a5a3a', trim: '#f1e6cc', accent: '#8a5f1e', hat: '#5a4632', mouth: 'smile', ball: 15, extras: ['beard', 'tie'], age: 2, face: { cheek: 19.8, jaw: 16.6, nose: 4.8, eyes: .92, brows: 1.3 } },
  { name: 'The Artist', bg: ['#54369e', '#8b72d8'], hair: '#2a2024', style: 'scarf', eyes: hazel, outfit: 'tee', cloth: '#f1e6cc', trim: '#8a5f1e', accent: '#8a5f1e', hat: '#2fa08d', mouth: 'smile', ball: 4, woman: true, tilt: -2, face: { cheek: 17.8, jaw: 13.4, chin: 3.8, eyes: 1.08, brows: 1.3 } },
  { name: 'The Night Owl', bg: ['#191d2c', '#3a4672'], hair: '#15131a', style: 'beanie', eyes: dark, outfit: 'hoodie', cloth: '#161a24', trim: '#63ddf1', accent: '#63ddf1', hat: '#e0603f', mouth: 'smirk', ball: 10, extras: ['glasses', 'stubble'], frame: '#15161c', tilt: 2.5, face: { cheek: 18.6, jaw: 15.2, chin: 5.4, eyes: 1.02, brows: 1.15 } },
  { name: 'The Sharpshooter', bg: ['#825410', '#cb9432'], hair: '#1b1719', style: 'braids', eyes: brown, outfit: 'bomber', cloth: '#2f6fb0', trim: '#ffd166', accent: '#ffd166', mouth: 'grin', ball: 12, extras: ['cue'], woman: true, tilt: -2, face: { cheek: 19, jaw: 14, nose: 4, lips: 1.34, brows: 1.1 } },
  { name: 'The Rebel', bg: ['#721c27', '#bc434b'], hair: '#8a4fd0', brow: '#3a2a4a', style: 'spiky', eyes: green, outfit: 'tee', cloth: '#161a24', trim: '#63ddf1', accent: '#63ddf1', mouth: 'smirk', ball: 11, extras: ['earrings'], woman: true, lips: '#7c2f6a', tilt: 3, face: { cheek: 18, jaw: 13, chin: 3.2, foot: 63.4, eyes: .96 } },
  { name: 'The Duchess', bg: ['#1d5445', '#3b927a'], hair: '#b0b6bd', brow: '#7d848e', style: 'bun', eyes: blue, outfit: 'jacket', cloth: '#7a2f4a', trim: '#f6e9ee', accent: '#d9a94a', mouth: 'smile', ball: 6, extras: ['glasses', 'earrings'], woman: true, age: 2, lips: '#a43c50', frame: '#8a6426', tilt: -1.5, face: { cheek: 18.2, jaw: 14, chin: 4.2, lips: .9 } },
  { name: 'The Gentleman', bg: ['#273b60', '#5477b8'], hair: '#14100f', style: 'bald', eyes: brown, outfit: 'waistcoat', cloth: '#2d6a4f', trim: '#f1e6cc', accent: '#d9a94a', mouth: 'grin', ball: 14, extras: ['beard', 'bow'], face: { cheek: 19.4, jaw: 16.8, chin: 6.8, nose: 4.7, lips: 1, brows: 1.15 } },
  { name: 'The Trickster', bg: ['#92451a', '#d47e3c'], hair: '#8a3b1f', style: 'curly', eyes: green, outfit: 'shirt', cloth: '#2d6a4f', trim: '#c7ecd8', accent: '#c7ecd8', mouth: 'smirk', ball: 5, extras: ['freckles', 'cue'], tilt: -3, face: { cheek: 18.2, jaw: 14.2, chin: 4.4, foot: 65.8, nose: 4, eyes: 1.06, brows: .8 } },
  { name: 'The Wizard', bg: ['#362764', '#6753b0'], hair: '#e6e0d6', brow: '#8f8a80', style: 'long', eyes: blue, outfit: 'turtleneck', cloth: '#27364f', trim: '#3d5278', accent: '#d9a94a', mouth: 'smile', ball: 9, extras: ['longbeard', 'glasses'], age: 2, frame: '#b08a3e', tilt: 1, face: { cheek: 18.6, jaw: 15.2, nose: 4.8, brows: 1.4 } },
  { name: 'The Drifter', bg: ['#453b2c', '#847454'], hair: '#3d2a1e', style: 'band', eyes: hazel, outfit: 'tee', cloth: '#e9dcc0', trim: '#8a5f1e', accent: '#d63d3d', mouth: 'smile', ball: 3, extras: ['goatee', 'cue'], age: 1, tilt: 2, face: { cheek: 19, jaw: 15.8, foot: 66, eyes: .86, brows: 1.05 } },
  { name: 'The Prodigy', bg: ['#0f5472', '#3698c2'], hair: '#241a28', style: 'bob', eyes: brown, outfit: 'shirt', cloth: '#f4f1ea', trim: '#dbe6fb', accent: '#e0457b', mouth: 'smile', ball: 2, extras: ['glasses', 'bow'], woman: true, frame: '#7a2338', tilt: 2.5, face: { cheek: 18.6, jaw: 14, chin: 3.8, foot: 63.2, nose: 3.3, eyes: 1.14, brows: 1.2 } },
  { name: 'The Legend', bg: ['#54400f', '#a8842a'], hair: '#f0ece2', brow: '#8f8a80', style: 'quiff', eyes: blue, outfit: 'jacket', cloth: '#f4f1ea', trim: '#1f2433', accent: '#d9a94a', mouth: 'smirk', ball: 0, extras: ['tie', 'stubble'], age: 2, tilt: -2, face: { cheek: 19, jaw: 16.6, chin: 7, foot: 66.4, nose: 4.5, eyes: .88, brows: 1.05 } },
  { name: 'The Maestra', bg: ['#0f4650', '#2b8c96'], hair: '#3a1b25', temples: '#cfc6ca', style: 'bun', eyes: brown, outfit: 'jacket', cloth: '#0f7350', trim: '#f6ead6', accent: '#d9a94a', mouth: 'grin', ball: 6, extras: ['earrings'], woman: true, age: 1, lips: '#a8243a', tilt: 3, face: { cheek: 18.8, jaw: 13.6, chin: 3.6, eyes: 1.08 } },
  { name: 'The Virtuosa', bg: ['#8a560c', '#dba238'], hair: '#c6c2cf', brow: '#8b8494', style: 'swept', eyes: '#4a4478', outfit: 'jacket', cloth: '#5b2c86', trim: '#f3e8dc', accent: '#7a45ab', mouth: 'smile', ball: 12, extras: ['earrings'], woman: true, age: 2, lips: '#a3203f', tilt: -2.5, face: { cheek: 17.8, jaw: 12.8, chin: 3.4, foot: 65.8, nose: 3.8, eyes: .96, brows: .85 } },
  { name: 'The Conductor', bg: ['#4e0f1c', '#a02c3e'], hair: '#46291b', brow: '#301c15', temples: '#c6bcb1', style: 'swept', eyes: '#3a4a30', outfit: 'jacket', cloth: '#1d1b24', trim: '#f8f3ea', accent: '#fffaf0', mouth: 'grin', ball: 8, extras: ['bow'], age: 1, tilt: -3, face: { cheek: 19.6, jaw: 16.2, chin: 6.2, foot: 65.4, nose: 4.2, eyes: 1.04, brows: 1.2 } },
  { name: 'The Impresario', bg: ['#14234f', '#3a5cae'], hair: '#40312d', brow: '#3a2c29', temples: '#b9b0a8', style: 'fedora', eyes: brown, outfit: 'jacket', cloth: '#b58a54', trim: '#f3ece2', accent: '#1d6a4c', hat: '#7a2036', mouth: 'grin', ball: 14, extras: ['beard', 'handlebar', 'tie'], age: 2, tilt: -1.5, face: { cheek: 20, jaw: 17, chin: 6.4, nose: 5, eyes: .9, brows: 1.2 } },
];

/** The members, and after them those who can be got in the shop (newcomers.ts). */
export const everyone: readonly Member[] = [...members, ...newcomers];

// The 44 portraits drawn before skin tones existed each had a fixed skin. A saved "illustrated-N"
// becomes the member closest to that portrait, in the tone it was drawn with.
const legacyMembers = [0, 1, 15, 18, 14, 5, 6, 7, 3, 9, 2, 13, 4, 11, 17, 16, 0, 18, 6, 13, 15, 5, 7, 0, 3, 1, 12, 17, 13, 11, 4, 9, 18, 15, 12, 16, 8, 16, 17, 10, 14, 15, 2, 7];
const legacyTones = [1, 2, 4, 0, 5, 1, 3, 5, 2, 1, 0, 4, 3, 5, 1, 2, 4, 0, 3, 5, 1, 2, 4, 0, 3, 1, 5, 2, 0, 3, 4, 5, 1, 2, 0, 4, 1, 4, 2, 3, 5, 0, 1, 4];

/** The id of a member (0-based) worn in a tone (0-based): "member-3-tone-2"; in another outfit than their own (0): "member-3-tone-2-wear-4". */
export const avatarId = (member: number, tone: number, wear = 0) => 'member-' + (member + 1) + '-tone-' + (tone + 1) + (wear ? '-wear-' + (wear + 1) : '');
/** The same portrait in their own clothes: all that the online service knows of. */
export const unworn = (id: string) => id.replace(/-wear-\d+$/, '');

/** Reads a portrait id: "member-3-tone-2", "member-3" (default tone) or a legacy "illustrated-12". */
export function parseAvatar(id: string): { member: number; tone: number; wear?: number } | undefined {
  const current = /^member-(\d+)(?:-tone-(\d+)(?:-wear-([2-9]|10))?)?$/.exec(id);
  if (current) {
    const member = Number(current[1]) - 1;
    const tone = current[2] ? Number(current[2]) - 1 : defaultTone;
    return everyone[member] && skinTones[tone] ? { member, tone, ...(current[3] ? { wear: Number(current[3]) - 1 } : {}) } : undefined;
  }
  const legacy = Number(/^illustrated-(\d+)$/.exec(id)?.[1]) - 1;
  return legacy >= 0 && legacy < legacyMembers.length ? { member: legacyMembers[legacy], tone: legacyTones[legacy] } : undefined;
}

export const robotAvatar = 'robot';

function portrait(id: string, world: Experience, key: string, bare?: boolean) {
  const { member, tone } = parseAvatar(id) ?? { member: 0, tone: defaultTone }, whole = world === 'cartoon' ? { ...everyone[member], ...everyone[member].toon } : everyone[member];
  const look = bare ? { ...whole, extras: whole.extras?.filter(extra => extra !== 'cue') } : whole;
  return world === 'cartoon'
    ? id === robotAvatar ? toonRobot(bare) : toonMember(look, skinTones[tone], bare)
    : id === robotAvatar ? paintedRobot(key, bare) : paintedMember(look, skinTones[tone], key, bare);
}
/** The same without the wall behind them and a cue in the hand, for a drawing that has a place of its own (mode-art.ts): 100 by 100, ids beginning with `key`. */
export const avatarCutout = (id: string, world: Experience, key: string) => portrait(id, world, key, true);

/**
 * Inline SVG for a portrait id (see parseAvatar), or the robot. Anything unreadable draws the first member.
 * The painted ones carry gradients, whose ids are the same for the same portrait.
 */
export function avatarArt(id: string, world: Experience = experience) {
  const { member, tone } = parseAvatar(id) ?? { member: 0, tone: defaultTone };
  const isRobot = id === robotAvatar, art = portrait(id, world, isRobot ? 'avr' : 'av' + member + 'abcdef'[tone]);
  // Offset each portrait's idle loop so a row of them never blinks in unison.
  const delay = isRobot ? 1.3 : (member * 1.37 + tone * .61) % 5;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" focusable="false" style="--av-delay:-${delay.toFixed(2)}s">${art}</svg>`;
}

/** A name keeps the face it was given when the club had twenty members. */
const named = 20;

/** A stable portrait for a named rival or online opponent: never the member the player wears. */
export function rivalAvatar(name: string, taken: string) {
  let hash = 0;
  for (const letter of name) hash = (hash * 31 + letter.codePointAt(0)!) % 9973;
  const mine = parseAvatar(taken)?.member;
  const member = hash % named;
  return avatarId(member === mine ? (member + 1) % named : member, Math.floor(hash / named) % skinTones.length);
}
