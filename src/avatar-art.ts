// Player portraits: the members of the club. Each is a character (hair, dress, a signature ball
// pinned to the chest) drawn as inline SVG so it can blink, breathe and react (see the avatar
// rules in skin.css). Skin is not part of the character: any member can be worn in any tone.
// Everything sits on a 100 × 100 grid and is shaded with flat layers, never gradients, so the
// same drawing can appear many times on a page without sharing ids.

type Hair = 'crop' | 'side' | 'long' | 'bun' | 'curly' | 'bald' | 'pony' | 'spiky' | 'bob' | 'cap' | 'scarf' | 'afro' | 'braids' | 'band'
  | 'quiff' | 'fedora' | 'flatcap' | 'beanie';
type Outfit = 'tee' | 'shirt' | 'waistcoat' | 'jacket' | 'turtleneck' | 'hoodie' | 'bomber';
type Extra = 'glasses' | 'shades' | 'beard' | 'longbeard' | 'stubble' | 'goatee' | 'moustache' | 'earrings' | 'bow' | 'tie' | 'freckles' | 'cue';
type Mouth = 'smile' | 'grin' | 'smirk';

export interface SkinTone {
  skin: string;
  /** Shadow under the jaw, on the neck and the far cheek. */
  shade: string;
  /** Light on the brow. */
  light: string;
  /** Lips and smile lines. */
  line: string;
}

/** Lightest to deepest. A player's tone is saved by position, so only ever add to the end. */
export const skinTones: readonly SkinTone[] = [
  { skin: '#ffe2cf', shade: '#efbfa4', light: '#fff3e8', line: '#8f3a44' },
  { skin: '#f6cfa9', shade: '#e0aa84', light: '#ffe6cb', line: '#8a3540' },
  { skin: '#e4b184', shade: '#c88c5f', light: '#f4caa2', line: '#7a2f36' },
  { skin: '#c8915f', shade: '#a87042', light: '#dcaa7a', line: '#6a272c' },
  { skin: '#9c653d', shade: '#7d4b29', light: '#b47e53', line: '#4f1c20' },
  { skin: '#6e452b', shade: '#54321d', light: '#87593c', line: '#371216' },
];
const defaultTone = 1;

export interface Member {
  /** Shown as the portrait's label; translated. */
  name: string;
  /** The club wall behind them, and the lit medallion on it. */
  bg: [string, string];
  hair: string;
  /** Eyebrows, when they should not match the hair (silver hair, or hair under a hat). */
  brow?: string;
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
}

const brown = '#4a2f1c';
const hazel = '#6b4a22';
const green = '#2f6b4f';
const blue = '#2f5f8f';
const dark = '#241a1c';

/** Saved choices point at a member by position ("member-1" is the first), so only ever add to the end. */
export const members: readonly Member[] = [
  { name: 'The Regular', bg: ['#17594f', '#2c9482'], hair: '#3b2a21', style: 'crop', eyes: brown, outfit: 'shirt', cloth: '#e7b54a', trim: '#fff6dc', accent: '#7a4b00', mouth: 'smile', ball: 1 },
  { name: 'The Champion', bg: ['#6e1f33', '#ad4159'], hair: '#1d1a23', style: 'long', eyes: hazel, outfit: 'waistcoat', cloth: '#1f2433', trim: '#f4f1ea', accent: '#d9a94a', mouth: 'grin', ball: 8, extras: ['earrings', 'bow'] },
  { name: 'The Professor', bg: ['#243c66', '#4a6fae'], hair: '#a7afb8', brow: '#7d848e', style: 'side', eyes: blue, outfit: 'jacket', cloth: '#5a4632', trim: '#e9eef6', accent: '#8a2b3a', mouth: 'smile', ball: 3, extras: ['glasses', 'moustache', 'tie'] },
  { name: 'The Rookie', bg: ['#2b6e3a', '#5cab68'], hair: '#c4552c', style: 'cap', eyes: green, outfit: 'hoodie', cloth: '#3567d6', trim: '#cfe0ff', accent: '#ffffff', hat: '#d63d3d', mouth: 'grin', ball: 9, extras: ['freckles'] },
  { name: 'The Shark', bg: ['#1b2a45', '#375688'], hair: '#15131a', style: 'fedora', eyes: dark, outfit: 'jacket', cloth: '#22262f', trim: '#f4f1ea', accent: '#c2253b', hat: '#2b303b', mouth: 'smirk', ball: 5, extras: ['shades', 'tie', 'stubble'] },
  { name: 'The Captain', bg: ['#0f4a54', '#298694'], hair: '#e3bd5c', style: 'pony', eyes: green, outfit: 'bomber', cloth: '#c2395a', trim: '#ffe1ea', accent: '#ffe1ea', mouth: 'grin', ball: 2 },
  { name: 'The Maestro', bg: ['#633810', '#b0712a'], hair: '#2a2320', style: 'side', eyes: brown, outfit: 'waistcoat', cloth: '#7a2338', trim: '#f4f1ea', accent: '#1f2433', mouth: 'smirk', ball: 7, extras: ['moustache', 'bow', 'cue'] },
  { name: 'The Ace', bg: ['#84294e', '#c95f86'], hair: '#1a1418', style: 'afro', eyes: brown, outfit: 'tee', cloth: '#f2c75c', trim: '#7a4b00', accent: '#7a4b00', mouth: 'grin', ball: 13, extras: ['earrings'] },
  { name: 'The Veteran', bg: ['#394626', '#6f8248'], hair: '#dcd5c8', brow: '#8f8a80', style: 'flatcap', eyes: blue, outfit: 'waistcoat', cloth: '#4a5a3a', trim: '#f1e6cc', accent: '#8a5f1e', hat: '#5a4632', mouth: 'smile', ball: 15, extras: ['beard', 'tie'] },
  { name: 'The Artist', bg: ['#54369e', '#8b72d8'], hair: '#2a2024', style: 'scarf', eyes: hazel, outfit: 'tee', cloth: '#f1e6cc', trim: '#8a5f1e', accent: '#8a5f1e', hat: '#2fa08d', mouth: 'smile', ball: 4 },
  { name: 'The Night Owl', bg: ['#191d2c', '#3a4672'], hair: '#15131a', style: 'beanie', eyes: dark, outfit: 'hoodie', cloth: '#161a24', trim: '#63ddf1', accent: '#63ddf1', hat: '#e0603f', mouth: 'smirk', ball: 10, extras: ['glasses', 'stubble'] },
  { name: 'The Sharpshooter', bg: ['#825410', '#cb9432'], hair: '#1b1719', style: 'braids', eyes: brown, outfit: 'bomber', cloth: '#2f6fb0', trim: '#ffd166', accent: '#ffd166', mouth: 'grin', ball: 12, extras: ['cue'] },
  { name: 'The Rebel', bg: ['#721c27', '#bc434b'], hair: '#8a4fd0', brow: '#3a2a4a', style: 'spiky', eyes: green, outfit: 'tee', cloth: '#161a24', trim: '#63ddf1', accent: '#63ddf1', mouth: 'smirk', ball: 11, extras: ['earrings'] },
  { name: 'The Duchess', bg: ['#1d5445', '#3b927a'], hair: '#b0b6bd', brow: '#7d848e', style: 'bun', eyes: blue, outfit: 'jacket', cloth: '#7a2f4a', trim: '#f6e9ee', accent: '#d9a94a', mouth: 'smile', ball: 6, extras: ['glasses', 'earrings'] },
  { name: 'The Gentleman', bg: ['#273b60', '#5477b8'], hair: '#14100f', style: 'bald', eyes: brown, outfit: 'waistcoat', cloth: '#2d6a4f', trim: '#f1e6cc', accent: '#d9a94a', mouth: 'grin', ball: 14, extras: ['beard', 'bow'] },
  { name: 'The Trickster', bg: ['#92451a', '#d47e3c'], hair: '#8a3b1f', style: 'curly', eyes: green, outfit: 'shirt', cloth: '#2d6a4f', trim: '#c7ecd8', accent: '#c7ecd8', mouth: 'smirk', ball: 5, extras: ['freckles', 'cue'] },
  { name: 'The Wizard', bg: ['#362764', '#6753b0'], hair: '#e6e0d6', brow: '#8f8a80', style: 'long', eyes: blue, outfit: 'turtleneck', cloth: '#27364f', trim: '#3d5278', accent: '#d9a94a', mouth: 'smile', ball: 9, extras: ['longbeard', 'glasses'] },
  { name: 'The Drifter', bg: ['#453b2c', '#847454'], hair: '#3d2a1e', style: 'band', eyes: hazel, outfit: 'tee', cloth: '#e9dcc0', trim: '#8a5f1e', accent: '#d63d3d', mouth: 'smile', ball: 3, extras: ['goatee', 'cue'] },
  { name: 'The Prodigy', bg: ['#0f5472', '#3698c2'], hair: '#241a28', style: 'bob', eyes: brown, outfit: 'shirt', cloth: '#f4f1ea', trim: '#dbe6fb', accent: '#e0457b', mouth: 'smile', ball: 2, extras: ['glasses', 'bow'] },
  { name: 'The Legend', bg: ['#54400f', '#a8842a'], hair: '#f0ece2', brow: '#8f8a80', style: 'quiff', eyes: blue, outfit: 'jacket', cloth: '#f4f1ea', trim: '#1f2433', accent: '#d9a94a', mouth: 'smirk', ball: 0, extras: ['tie', 'stubble'] },
];

// The 44 portraits drawn before skin tones existed each had a fixed skin. A saved "illustrated-N"
// becomes the member closest to that portrait, in the tone it was drawn with.
const legacyMembers = [0, 1, 15, 18, 14, 5, 6, 7, 3, 9, 2, 13, 4, 11, 17, 16, 0, 18, 6, 13, 15, 5, 7, 0, 3, 1, 12, 17, 13, 11, 4, 9, 18, 15, 12, 16, 8, 16, 17, 10, 14, 15, 2, 7];
const legacyTones = [1, 2, 4, 0, 5, 1, 3, 5, 2, 1, 0, 4, 3, 5, 1, 2, 4, 0, 3, 5, 1, 2, 4, 0, 3, 1, 5, 2, 0, 3, 4, 5, 1, 2, 0, 4, 1, 4, 2, 3, 5, 0, 1, 4];

/** The id of a member (0-based) worn in a tone (0-based): "member-3-tone-2". */
export const avatarId = (member: number, tone: number) => 'member-' + (member + 1) + '-tone-' + (tone + 1);

/** Reads a portrait id: "member-3-tone-2", "member-3" (default tone) or a legacy "illustrated-12". */
export function parseAvatar(id: string): { member: number; tone: number } | undefined {
  const current = /^member-(\d+)(?:-tone-(\d+))?$/.exec(id);
  if (current) {
    const member = Number(current[1]) - 1;
    const tone = current[2] ? Number(current[2]) - 1 : defaultTone;
    return members[member] && skinTones[tone] ? { member, tone } : undefined;
  }
  const legacy = Number(/^illustrated-(\d+)$/.exec(id)?.[1]) - 1;
  return legacy >= 0 && legacy < legacyMembers.length ? { member: legacyMembers[legacy], tone: legacyTones[legacy] } : undefined;
}

const face = 'M29 43C29 27 38.5 19 50 19s21 8 21 24c0 15-9.5 25-21 25S29 58 29 43Z';
const torso = 'M11 101C11 81 29 70.5 50 70.5S89 81 89 101Z';
const cropHair = 'M28 44C26 25 37 14.5 50 14.5S74 25 72 44C71.5 38 70 34.5 67.5 32 61 28.5 39 28.5 32.5 32 30 34.5 28.5 38 28 44Z';
const partedHair = 'M50 16.5C39 17 30 25 28.5 44 33 36 41 30 50 25.5 59 30 67 36 71.5 44 70 25 61 17 50 16.5Z';
/** Hair that shows at the temples under a hat. */
const templeHair = 'M28 44C27.5 40 28 37 29 35L33 35C31 38 29.5 41 28 44ZM72 44C72.5 40 72 37 71 35L67 35C69 38 70.5 41 72 44Z';
const light = (d: string, opacity = .14) => `<path d="${d}" fill="#fff" opacity="${opacity}"/>`;
const dim = (d: string, opacity: number) => `<path d="${d}" fill="#000" opacity="${opacity}"/>`;
/** Lamp light caught on the crown of the head. */
const crownShine = light('M35 28C36.5 22 42 17.5 49 16.8 44 19.5 40.5 23 38.5 27.5Z');
const partedShine = light('M33.5 33C35 25.5 41 20 48.5 18.6 43.5 22 39.5 26.5 37 32Z');

/** Hair that falls behind the face: drawn before the neck and ears. */
function hairBehind({ style, hair, accent, hat = accent }: Member) {
  switch (style) {
    case 'long': return `<path d="M23 46C21 23 35 10.5 50 10.5S79 23 77 46L79 80C72 85 64 82 62 74L38 74C36 82 28 85 21 80Z" fill="${hair}"/>`
      + dim('M38 74C36 82 28 85 21 80L22 62C25 70 31 74 38 74ZM62 74C64 82 72 85 79 80L78 62C75 70 69 74 62 74Z', .16);
    case 'bob': return `<path d="M24.5 45C22.5 23 36 11.5 50 11.5S77.5 23 75.5 45L76.5 63C73 67.5 66.5 67 64.5 61L35.5 61C33.5 67 27 67.5 23.5 63Z" fill="${hair}"/>`;
    case 'bun': return `<circle cx="50" cy="10.5" r="8.5" fill="${hair}"/><circle cx="47" cy="8" r="3" fill="#fff" opacity=".14"/>`;
    case 'pony': return `<path d="M66 20C80 16 90 30 84 50 82 58 78 62 75 64 78 52 76 40 68 32Z" fill="${hair}"/><circle cx="70" cy="24" r="3" fill="${accent}"/>`;
    case 'afro': return `<circle cx="50" cy="31" r="28" fill="${hair}"/>` + light('M30 22C35 12 46 7 56 8 47 10.5 39 15.5 34.5 24Z', .1);
    case 'braids': return `<path d="M27.5 44C25.5 24 37 12.5 50 12.5S74.5 24 72.5 44Z" fill="${hair}"/>`
      + `<path d="M25 42C21 52 21.5 70 24.5 82 27 84.5 31 84.5 33 82 31 70 31 54 33 44ZM75 42C79 52 78.5 70 75.5 82 73 84.5 69 84.5 67 82 69 70 69 54 67 44Z" fill="${hair}"/>`
      + `<path d="M23.4 74h8.4v3.4h-8.2ZM68.2 74h8.4l-.2 3.4h-8.2Z" fill="${accent}"/>`;
    case 'scarf': return `<path d="M21.5 50C19.5 24 35 9.5 50 9.5S80.5 24 78.5 50C78.5 68 72 82 62 88L38 88C28 82 21.5 68 21.5 50Z" fill="${hat}"/>`
      + light('M27 34C29 21 38 13 49 12 40 16 33.5 24 32 35Z', .16);
    default: return '';
  }
}

/** Hair, hats and scarves that sit over the forehead. */
function hairInFront({ style, hair, accent, hat = accent }: Member) {
  switch (style) {
    case 'crop': case 'bun': case 'pony': return `<path d="${cropHair}" fill="${hair}"/>` + crownShine;
    case 'side': return `<path d="M28 45C25 25 37 13.5 51 13.5S75 25 72 45C71.5 39 70 35 67.5 32 58 26.5 44 28 34 35 31 37.5 29 41 28 45Z" fill="${hair}"/>` + crownShine;
    case 'long': case 'braids': return `<path d="${partedHair}" fill="${hair}"/>` + partedShine;
    case 'curly': return `<path d="${cropHair}" fill="${hair}"/><g fill="${hair}"><circle cx="31" cy="31" r="7"/><circle cx="36" cy="22" r="8"/><circle cx="45" cy="16.5" r="8.5"/><circle cx="55" cy="16.5" r="8.5"/><circle cx="64" cy="22" r="8"/><circle cx="69" cy="31" r="7"/></g>`
      + '<g fill="#fff" opacity=".12"><circle cx="34.5" cy="20" r="3"/><circle cx="43.5" cy="14" r="3.2"/><circle cx="54" cy="13.6" r="3"/></g>';
    case 'bald': return '';
    case 'spiky': return `<path d="M28 44L26.5 27 33.5 31 35.5 16.5 43 25.5 48 11.5 54 24.5 61.5 14.5 63.5 27.5 72 22.5 72 44C71 37 69 33.5 66.5 31.5 60 28 40 28 33.5 31.5 31 33.5 29 37 28 44Z" fill="${hair}"/>`
      + light('M36.2 19.5 41.6 26 37.4 28.4ZM48 14.6 51.6 24.4 46.2 26Z', .2);
    case 'bob': return `<path d="M30 41C30 26 39 17 50 17S70 26 70 41C63 33.5 37 33.5 30 41Z" fill="${hair}"/>` + crownShine;
    case 'afro': return `<path d="M30.5 40C31 28 39 20.5 50 20.5S69 28 69.5 40C64 32 57 29 50 29S36 32 30.5 40Z" fill="${hair}"/>`;
    case 'band': return `<path d="${cropHair}" fill="${hair}"/>` + crownShine + `<path d="M28.5 36C36 30.5 64 30.5 71.5 36L71.8 41C64 35.5 36 35.5 28.2 41Z" fill="${accent}"/>`;
    case 'quiff': return `<path d="M28 44C26 27 33 13 48 11 60 9.5 72 16 73 30 73.5 36 73 40 72 44 71.5 38 70 34.5 67.5 32 61 28.5 40 28 33.5 32 31 34 29 38 28 44Z" fill="${hair}"/>`
      + light('M33.5 30.5C35 19.5 45 12 57.5 12.8 63 14.5 67 19 68 24 63 19.5 55.5 18.5 48.5 21.5 42.5 24 37.5 27.5 33.5 30.5Z', .2);
    case 'cap': {
      const brim = 'M25 36.5C40 31.5 60 31.5 75 36.5 82 39 80 43.5 74 42 60 37.5 40 37.5 26 42 20 43.5 18 39 25 36.5Z';
      return `<path d="${templeHair}" fill="${hair}"/>`
        + `<path d="M27.5 37C26.5 22 38 12.5 50 12.5S73.5 22 72.5 37Z" fill="${hat}"/><path d="M50 12.5V34" stroke="#000" stroke-opacity=".16" stroke-width="1.2"/>`
        + light('M31 31C31 22 37 16 45 14.2 39.5 18.5 36 24 35.5 31Z')
        + `<path d="${brim}" fill="${hat}"/>` + dim(brim, .22) + '<circle cx="50" cy="12.5" r="2" fill="#fff" opacity=".7"/>';
    }
    case 'fedora': {
      const brim = 'M16.5 32C30 26.5 70 26.5 83.5 32 87 34 85 37.5 80 36.2 62 31.5 38 31.5 20 36.2 15 37.5 13 34 16.5 32Z';
      return `<path d="${templeHair}" fill="${hair}"/>`
        + `<path d="M30.5 31C29.5 17 38 9 46 9.5 48 9.6 49 11 50 11S52 9.6 54 9.5C62 9 70.5 17 69.5 31Z" fill="${hat}"/>`
        + light('M34 26C33.5 19 38.5 13 45 11.8 40 15.5 37.5 20 37.5 26Z')
        + `<path d="M30.6 25.5C40 22 60 22 69.4 25.5L69.6 31.5C60 28 40 28 30.4 31.5Z" fill="${accent}"/>`
        + `<path d="${brim}" fill="${hat}"/>` + dim(brim, .2)
        + dim('M29.6 37.2C36 33 64 33 70.4 37.2 64 35.6 36 35.6 29.6 37.2Z', .2);
    }
    case 'flatcap': {
      const visor = 'M26.5 34C40 29.5 60 29.5 73.5 33 80 35 79.5 39.5 74 38.6 60 34.8 40 34.8 27 38.4 22.5 39 22 35.4 26.5 34Z';
      return `<path d="${templeHair}" fill="${hair}"/>`
        + `<path d="M27 35C24.5 21 36 11.5 50.5 11.5S77 19 74.5 32C74 34 72.5 35 70.5 35Z" fill="${hat}"/>`
        + '<path d="M50 11.8C47 19 46 26 46.5 33M50.5 11.8C58 17 63 24 65 33.5" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="1"/>'
        + light('M31 29C31 21 37 15.5 45 13.6 39.5 17.5 36 22.5 35 29Z', .12)
        + `<path d="${visor}" fill="${hat}"/>` + dim(visor, .26)
        + `<circle cx="50.3" cy="11.8" r="1.8" fill="${hat}"/><circle cx="50.3" cy="11.8" r="1.8" fill="#fff" opacity=".18"/>`;
    }
    case 'beanie': {
      const cuff = 'M26.5 39.5C35 33 65 33 73.5 39.5L73.5 32.5C65 26.5 35 26.5 26.5 32.5Z';
      return `<path d="${templeHair}" fill="${hair}"/>`
        + `<path d="M27.5 36C25.5 21 37 11.5 50 11.5S74.5 21 72.5 36C65 30 35 30 27.5 36Z" fill="${hat}"/>`
        + '<path d="M38 14.5C35.5 20 34.5 26 34.5 31M50 11.8V30M62 14.5C64.5 20 65.5 26 65.5 31" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="1.2"/>'
        + light('M31 27C31.5 21 36.5 15.5 43.5 13.5 38.5 17.5 35.5 22 35 27.5Z', .12)
        + `<path d="${cuff}" fill="${hat}"/>` + light(cuff, .16)
        + `<circle cx="50" cy="9.5" r="5" fill="${accent}"/><circle cx="48.4" cy="8" r="1.8" fill="#fff" opacity=".25"/>`;
    }
    case 'scarf': return `<path d="M30 41C30 26.5 39 18.5 50 18.5S70 26.5 70 41C65 31 57.5 26.5 50 26.5S35 31 30 41Z" fill="${hair}"/>`
      + `<path d="M30.5 50C33 64 41 72 50 72S67 64 69.5 50C70.5 60 70 74 62 84L38 84C30 74 29.5 60 30.5 50Z" fill="${hat}"/>`
      + dim('M30.5 50C33 64 41 72 50 72S67 64 69.5 50C69.8 53 69.8 56 69.4 59 66 69 58.5 75.5 50 75.5S34 69 30.6 59C30.2 56 30.2 53 30.5 50Z', .14);
  }
}

function mouth(kind: Mouth, small: boolean, tone: SkinTone) {
  if (kind === 'grin' && !small) {
    return '<g class="av-mouth"><path d="M43 56.5Q50 66 57 56.5Z" fill="#5c1a26"/><path d="M46.8 59.6Q50 58.4 53.2 59.6 50 61.6 46.8 59.6Z" fill="#d9606c"/>'
      + '<path d="M44.4 57.3Q50 60 55.6 57.3L55.2 56.6H44.8Z" fill="#fff"/></g>';
  }
  const curve = small ? 'M45 59.6Q50 63 55 59.6' : kind === 'smirk' ? 'M44.5 58.6Q51 61.6 56.5 56.4' : 'M43.5 57.5Q50 63 56.5 57.5';
  return `<path class="av-mouth" d="${curve}" fill="none" stroke="${tone.line}" stroke-width="2.1" stroke-linecap="round"/>`
    + (small ? '' : `<path d="M47.2 63Q50 64 52.8 63" fill="none" stroke="${tone.shade}" stroke-width="1.2" stroke-linecap="round"/>`);
}

const ballColours = ['#f6f1e4', '#f5c400', '#2456c4', '#d62828', '#6a2fa0', '#f07a1a', '#1f8a4a', '#8a1c2c', '#15161b'];
/** Every member wears their ball as a pin: solids are a coloured disc, stripes a banded one. */
function pin(ball: number) {
  const striped = ball > 8;
  const colour = ballColours[striped ? ball - 8 : ball];
  return '<circle cx="63.5" cy="89.1" r="3.9" fill="#000" opacity=".24"/>'
    + `<circle cx="63.5" cy="88.5" r="3.8" fill="${striped ? ballColours[0] : colour}"/>`
    + (striped ? `<path d="M60.2 88.5h6.6" stroke="${colour}" stroke-width="3.4"/>` : '')
    + (ball ? `<circle cx="63.5" cy="88.5" r="1.5" fill="${ballColours[0]}"/>` : '')
    + '<circle cx="62.2" cy="87.1" r=".9" fill="#fff" opacity=".7"/>'
    + '<circle cx="63.5" cy="88.5" r="3.8" fill="none" stroke="#d9a94a" stroke-width=".7"/>';
}

const collarWings = 'M41.5 70 50 81.5 44.2 84.5 36.5 74ZM58.5 70 50 81.5 55.8 84.5 63.5 74Z';

/** What they wear below the neck. `neckwear` is drawn with the head, over the neck and under the chin. */
function dress(look: Member, tone: SkinTone) {
  const has = (extra: Extra) => look.extras?.includes(extra) ?? false;
  const { cloth, trim, accent } = look;
  const closed = has('bow') || has('tie');
  const collar = `<path d="${collarWings}" fill="${trim}" stroke="#000" stroke-opacity=".16" stroke-width=".7" stroke-linejoin="round"/>`;
  const bow = has('bow')
    ? `<path d="M50 78.5 41 74V83ZM50 78.5 59 74V83Z" fill="${accent}"/>` + dim('M50 78.5 41 83V79.6ZM50 78.5 59 83V79.6Z', .2) + `<rect x="48.1" y="76.3" width="3.8" height="4.4" rx="1.3" fill="${accent}"/><rect x="48.1" y="76.3" width="3.8" height="4.4" rx="1.3" fill="#000" opacity=".28"/>`
    : '';
  const knot = has('tie') ? `<path d="M47.2 77.6h5.6l-1.2 4.6h-3.2Z" fill="${accent}"/>` + dim('M47.2 77.6h5.6l-1.2 4.6h-3.2Z', .22) : '';
  const openNeck = `<path d="M42 70.5 50 82 58 70.5C55 73.2 45 73.2 42 70.5Z" fill="${tone.shade}"/>`;
  let body = '';
  let neckwear = '';
  switch (look.outfit) {
    case 'tee':
      body = `<path d="${torso}" fill="${cloth}"/><path d="M41 70.4C43.5 79 56.5 79 59 70.4Z" fill="${tone.shade}"/>`
        + `<path d="M41 70.4C43.5 79 56.5 79 59 70.4" fill="none" stroke="${trim}" stroke-width="2.4" stroke-linecap="round"/>`;
      break;
    case 'shirt':
      body = `<path d="${torso}" fill="${cloth}"/>` + (closed ? '' : openNeck)
        + '<path d="M50 82V101" stroke="#000" stroke-opacity=".18" stroke-width="1.1"/>'
        + `<circle cx="50" cy="88.5" r="1.1" fill="${trim}"/><circle cx="50" cy="95.5" r="1.1" fill="${trim}"/>`
        + (has('tie') ? `<path d="M47.6 80h4.8l2 21h-8.8Z" fill="${accent}"/>` : '') + collar + bow + knot;
      break;
    case 'waistcoat':
      body = `<path d="${torso}" fill="${trim}"/>`
        + (closed ? '' : openNeck) + (has('tie') ? `<path d="M47.6 80h4.8l2 21h-8.8Z" fill="${accent}"/>` : '')
        + `<path d="M21 101C21 87 29 77.5 40 71.8L50 92 60 71.8C71 77.5 79 87 79 101Z" fill="${cloth}"/>`
        + '<path d="M40 71.8 50 92 60 71.8" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1" stroke-linejoin="round"/>'
        + '<circle cx="50" cy="96.6" r="1.4" fill="#d9a94a"/>' + collar + bow + knot;
      break;
    case 'jacket': {
      const lapels = 'M40.5 71 50 90 45.5 93.5 34 76.5 37 72.2ZM59.5 71 50 90 54.5 93.5 66 76.5 63 72.2Z';
      body = `<path d="${torso}" fill="${cloth}"/><path d="M40.5 71.2 50 90 59.5 71.2C56 70.4 44 70.4 40.5 71.2Z" fill="${trim}"/>`
        + (closed ? '' : `<path d="M43 70.6 50 80 57 70.6C55 73 45 73 43 70.6Z" fill="${tone.shade}"/>`)
        + (has('tie') ? `<path d="M47.6 80h4.8l1.2 6.5-3.6 3.5-3.6-3.5Z" fill="${accent}"/>` : '')
        + `<path d="${lapels}" fill="${cloth}"/>` + dim(lapels, .18)
        + '<path d="M34 76.5 45.5 93.5M66 76.5 54.5 93.5" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".9" stroke-linecap="round"/>'
        + collar + bow + knot;
      break;
    }
    case 'turtleneck': {
      const roll = 'M41 61.5C44 64.5 56 64.5 59 61.5L60.5 72.5C56 76.5 44 76.5 39.5 72.5Z';
      body = `<path d="${torso}" fill="${cloth}"/>`;
      neckwear = `<path d="${roll}" fill="${cloth}"/>` + light(roll, .1)
        + '<path d="M40.4 67C45 70 55 70 59.6 67" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="1" stroke-linecap="round"/>';
      break;
    }
    case 'hoodie': {
      const hood = 'M27 80C25 64 35 55 50 55S75 64 73 80C66 73 34 73 27 80Z';
      body = `<path d="${hood}" fill="${cloth}"/>` + dim(hood, .24)
        + `<path d="${torso}" fill="${cloth}"/><path d="M41 70.6C44 79 56 79 59 70.6Z" fill="${tone.shade}"/>`
        + '<path d="M41 70.6C44 79 56 79 59 70.6" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2.2" stroke-linecap="round"/>'
        + `<path d="M45.5 78V88.5M54.5 78V88.5" fill="none" stroke="${accent}" stroke-width="1.5" stroke-linecap="round"/><circle cx="45.5" cy="89.6" r="1.3" fill="${accent}"/><circle cx="54.5" cy="89.6" r="1.3" fill="${accent}"/>`;
      break;
    }
    case 'bomber':
      body = `<path d="${torso}" fill="${cloth}"/><path d="M38.5 71.3C42 79.5 58 79.5 61.5 71.3Z" fill="${tone.shade}"/>`
        + `<path d="M38.5 71.3C42 79.5 58 79.5 61.5 71.3L64.5 73.6C59 84.5 41 84.5 35.5 73.6Z" fill="${trim}"/>`
        + dim('M36.6 74.6C42 83.6 58 83.6 63.4 74.6L64.5 73.6C59 84.5 41 84.5 35.5 73.6Z', .16)
        + '<path d="M50 82.4V101" stroke="#000" stroke-opacity=".26" stroke-width="1.2"/><rect x="49" y="82.8" width="2" height="3.6" rx=".8" fill="#d9a94a"/>';
      break;
  }
  // Lamp light along the near shoulder, and their ball on the chest.
  body += '<path d="M13 95C15 82.5 30 72.6 48 71.4" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.3" stroke-linecap="round"/>' + pin(look.ball);
  // A cue rests on the far shoulder, chalked and ready.
  const cue = has('cue')
    ? '<path d="M73 104 86 26" stroke="#d8b377" stroke-width="3.2" stroke-linecap="round"/><path d="M84.7 34 85.7 28" stroke="#f6efe0" stroke-width="3.2"/><path d="M85.7 28 86 26" stroke="#3f86d8" stroke-width="3.2" stroke-linecap="round"/>'
    : '';
  return { body: cue + body, neckwear };
}

function person(look: Member, tone: SkinTone) {
  const { skin, shade } = tone;
  const has = (extra: Extra) => look.extras?.includes(extra) ?? false;
  const covered = look.style === 'scarf';
  const hatted = ['bald', 'scarf', 'cap', 'fedora', 'flatcap', 'beanie'].includes(look.style);
  const brow = look.brow ?? (hatted ? '#2a2024' : look.hair);
  const shadesOn = has('shades');
  const { body, neckwear } = dress(look, tone);

  let head = hairBehind(look);
  if (!covered) {
    head += `<path d="M43 56h14v14.5c0 5-14 5-14 0Z" fill="${shade}"/>` + dim('M43 62.5C46 67.5 54 67.5 57 62.5V66C54 70 46 70 43 66Z', .14) + neckwear
      + `<ellipse cx="29" cy="46" rx="3.6" ry="5" fill="${skin}"/><ellipse cx="71" cy="46" rx="3.6" ry="5" fill="${skin}"/>`
      + `<path d="M28.6 43.6q-1.6 2.5 0 5M71.4 43.6q1.6 2.5 0 5" fill="none" stroke="${shade}" stroke-width="1.2" stroke-linecap="round"/>`;
  }
  head += `<path d="${face}" fill="${skin}"/>`
    // The lamp is up and to the left: the far cheek and the jaw fall into shadow, the brow catches the light.
    + `<path d="M50 19C61.5 19 71 27 71 43 71 58 61.5 68 50 68 60 64 66 54 66 43S60 22 50 19Z" fill="${shade}" opacity=".38"/>`
    + `<path d="M29 45C30 58.5 39.5 68 50 68S70 58.5 71 45C69 56 60.5 63.5 50 63.5S31 56 29 45Z" fill="${shade}" opacity=".45"/>`
    + `<ellipse cx="41" cy="30" rx="6.5" ry="3.6" transform="rotate(-22 41 30)" fill="${tone.light}" opacity=".55"/>`;
  if (has('beard')) {
    head += `<path d="M30.5 47C30 62 39.5 71.5 50 71.5S70 62 69.5 47C67.5 55 62 58.5 57 57.5 53 56 47 56 43 57.5 38 58.5 32.5 55 30.5 47Z" fill="${look.hair}"/>`
      + `<ellipse cx="50" cy="59.8" rx="6.6" ry="3.8" fill="${skin}"/>`;
  }
  if (has('longbeard')) {
    head += `<path d="M29.5 46C28 64 36 80 50 84S72 64 70.5 46C68.5 56 62 59 57 58 53 56.5 47 56.5 43 58 38 59 31.5 56 29.5 46Z" fill="${look.hair}"/>`
      + `<ellipse cx="50" cy="60" rx="6.6" ry="3.8" fill="${skin}"/>`
      + '<path d="M40 70C44 76 56 76 60 70M45 78C48 80.5 52 80.5 55 78" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="1.6" stroke-linecap="round"/>';
  }
  if (has('stubble')) {
    head += `<path d="M30.5 48C30.5 62 39.5 69.5 50 69.5S69.5 62 69.5 48C67.5 56 61 60 50 60S32.5 56 30.5 48Z" fill="${look.hair}" opacity=".3"/>`;
  }
  if (has('goatee')) {
    head += `<path d="M44 62.5C45 60.5 55 60.5 56 62.5 56.5 68 53.5 71.5 50 71.5S43.5 68 44 62.5Z" fill="${look.hair}"/>`;
  }
  head += hairInFront(look);
  head += '<circle cx="36" cy="53" r="3.8" fill="#ff6b6b" opacity=".2"/><circle cx="64" cy="53" r="3.8" fill="#ff6b6b" opacity=".2"/>';
  if (has('freckles')) {
    head += `<g fill="${tone.line}" opacity=".45"><circle cx="36" cy="50" r=".8"/><circle cx="38.5" cy="52" r=".8"/><circle cx="34.5" cy="52.5" r=".8"/><circle cx="64" cy="50" r=".8"/><circle cx="61.5" cy="52" r=".8"/><circle cx="65.5" cy="52.5" r=".8"/></g>`;
  }
  if (!shadesOn) {
    // A smirk lifts one eyebrow.
    const brows = look.mouth === 'smirk' ? 'M35.8 38.8q5-3 10.2-.4M54 37q5.2-3.2 10.2 0' : 'M35.8 38.8q5-3.4 10.2-.8M54 38q5.2-2.6 10.2.8';
    head += `<path d="${brows}" fill="none" stroke="${brow}" stroke-width="2.1" stroke-linecap="round"/>`
      + '<g class="av-eyes"><ellipse cx="41" cy="45.2" rx="3.9" ry="3.3" fill="#fffaf3"/><ellipse cx="59" cy="45.2" rx="3.9" ry="3.3" fill="#fffaf3"/>'
      + `<circle cx="41.4" cy="45.4" r="2.5" fill="${look.eyes}"/><circle cx="59.4" cy="45.4" r="2.5" fill="${look.eyes}"/>`
      + '<circle cx="41.4" cy="45.4" r="1.15" fill="#120e16"/><circle cx="59.4" cy="45.4" r="1.15" fill="#120e16"/>'
      + '<circle cx="42.3" cy="44.3" r=".85" fill="#fff"/><circle cx="60.3" cy="44.3" r=".85" fill="#fff"/>'
      + '<path d="M36.7 44.6Q41 40.6 45.3 44.6M54.7 44.6Q59 40.6 63.3 44.6" fill="none" stroke="#1c1620" stroke-width="1.5" stroke-linecap="round"/></g>';
  }
  head += `<path d="M50 47.5q-2.6 4.8.2 6.2" fill="none" stroke="${shade}" stroke-width="1.5" stroke-linecap="round"/>`;
  if (has('moustache')) head += `<path d="M40.5 56.5C43.5 52 48 52.6 50 54.6 52 52.6 56.5 52 59.5 56.5 56 57.4 52.5 57 50 56.2 47.5 57 44 57.4 40.5 56.5Z" fill="${look.hair}"/>`;
  head += mouth(look.mouth, has('moustache') || has('beard') || has('longbeard') || has('goatee'), tone);
  if (has('glasses')) {
    head += '<g fill="#fff" fill-opacity=".16" stroke="#1d2433" stroke-width="1.8"><circle cx="41" cy="45" r="6.2"/><circle cx="59" cy="45" r="6.2"/></g>'
      + '<path d="M47.2 45h5.6M34.8 44l-5-2M65.2 44l5-2" fill="none" stroke="#1d2433" stroke-width="1.8" stroke-linecap="round"/>'
      + '<path d="M37 42.2l2.4-.6-2.6 5.2-1.2-1ZM55 42.2l2.4-.6-2.6 5.2-1.2-1Z" fill="#fff" opacity=".4"/>';
  }
  if (shadesOn) {
    head += '<path d="M33 41.5h14.5a1.5 1.5 0 0 1 1.5 1.5v3a6 6 0 0 1-6 6h-5.5a6 6 0 0 1-6-6v-3a1.5 1.5 0 0 1 1.5-1.5ZM52.5 41.5h14.5a1.5 1.5 0 0 1 1.5 1.5v3a6 6 0 0 1-6 6h-5.5a6 6 0 0 1-6-6v-3a1.5 1.5 0 0 1 1.5-1.5Z" fill="#14161d"/>'
      + '<path d="M49 43.6h3M31.5 43l-3-1M68.5 43l3-1" fill="none" stroke="#14161d" stroke-width="1.8" stroke-linecap="round"/>'
      + '<g class="av-glint" fill="#fff" opacity=".55"><path d="M36.5 43.2h3.6l-3 6.6h-3.6ZM56 43.2h3.6l-3 6.6h-3.6Z"/></g>';
  }
  if (has('earrings') && !covered) head += '<circle cx="27.6" cy="53.4" r="1.9" fill="#f5c451"/><circle cx="72.4" cy="53.4" r="1.9" fill="#f5c451"/>';

  return wall(look.bg) + `<g class="av-body">${body}</g><g class="av-head">${head}</g>`;
}

/** The club wall: a lit medallion in a brass ring, with the room falling into shadow below. */
function wall([deep, lit]: [string, string]) {
  return `<rect width="100" height="100" fill="${deep}"/><circle cx="50" cy="42" r="39" fill="${lit}"/>`
    + '<path d="M-10 34 64 -10 84 -10 -10 58Z" fill="#fff" opacity=".07"/>'
    + '<circle cx="50" cy="42" r="39" fill="none" stroke="#f2c75c" stroke-opacity=".55" stroke-width="1.2"/>'
    + '<circle cx="50" cy="42" r="35" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width=".8"/>'
    + '<path d="M0 100V70C22 84 78 84 100 70V100Z" fill="#000" opacity=".16"/>';
}

/** The computer opponent: the club's brass automaton, with a lamp for an antenna. */
function robot() {
  return wall(['#14332a', '#24594a'])
    + '<g class="av-body"><path d="M17 101C17 83 31 73 50 73S83 83 83 101Z" fill="#b98a3a"/><path d="M30 101C30 90 38 84 50 84S70 90 70 101Z" fill="#8a6426"/>'
    + '<path d="M19 95C21 84 33 75.4 48 74" fill="none" stroke="#fff" stroke-opacity=".24" stroke-width="1.3" stroke-linecap="round"/>'
    + '<circle class="av-glow" cx="50" cy="91.5" r="3.6" fill="#8ff0c0"/></g>'
    + '<g class="av-head"><rect x="44" y="60" width="12" height="14" fill="#8a6426"/>'
    + '<path d="M50 77 42.5 73V81ZM50 77 57.5 73V81Z" fill="#7a2338"/><rect x="48.3" y="75" width="3.4" height="4" rx="1.2" fill="#4f1523"/>'
    + '<path d="M50 22V12" stroke="#d9b25e" stroke-width="2.6" stroke-linecap="round"/><circle class="av-glow" cx="50" cy="10" r="3.8" fill="#f2c75c"/>'
    + '<rect x="24" y="37" width="6" height="13" rx="2.5" fill="#b98a3a"/><rect x="70" y="37" width="6" height="13" rx="2.5" fill="#b98a3a"/>'
    + '<rect x="29" y="21" width="42" height="43" rx="12" fill="#f1e6cc"/><path d="M29 44v8c0 7 5 12 12 12h18c7 0 12-5 12-12v-8c0 7-5 12-12 12H41c-7 0-12-5-12-12Z" fill="#000" opacity=".12"/>'
    + '<path d="M34 30C34.5 26.5 37 24.5 41 24.2H49C44 25.5 39 27 34 30Z" fill="#fff" opacity=".5"/>'
    + '<rect x="33.5" y="29.5" width="33" height="22" rx="9" fill="#1a1410"/>'
    + '<g class="av-eyes"><circle cx="42" cy="40.5" r="4.2" fill="#8ff0c0"/><circle cx="58" cy="40.5" r="4.2" fill="#8ff0c0"/>'
    + '<circle cx="43.3" cy="39.2" r="1.2" fill="#fff"/><circle cx="59.3" cy="39.2" r="1.2" fill="#fff"/></g>'
    + '<path class="av-mouth" d="M43.5 57.2Q50 60.4 56.5 57.2" fill="none" stroke="#8a6426" stroke-width="2.3" stroke-linecap="round"/></g>';
}

export const robotAvatar = 'robot';

/** Inline SVG for a portrait id (see parseAvatar), or the robot. Anything unreadable draws the first member. */
export function avatarArt(id: string) {
  const { member, tone } = parseAvatar(id) ?? { member: 0, tone: defaultTone };
  const art = id === robotAvatar ? robot() : person(members[member], skinTones[tone]);
  // Offset each portrait's idle loop so a row of them never blinks in unison.
  const delay = id === robotAvatar ? 1.3 : (member * 1.37 + tone * .61) % 5;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" focusable="false" style="--av-delay:-${delay.toFixed(2)}s">${art}</svg>`;
}

/** A stable portrait for a named rival or online opponent: never the member the player wears. */
export function rivalAvatar(name: string, taken: string) {
  let hash = 0;
  for (const letter of name) hash = (hash * 31 + letter.codePointAt(0)!) % 9973;
  const mine = parseAvatar(taken)?.member;
  const member = hash % members.length;
  return avatarId(member === mine ? (member + 1) % members.length : member, Math.floor(hash / members.length) % skinTones.length);
}
