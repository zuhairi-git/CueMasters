// Guests from Hollow Country: the five friends of the road trip, and the five they met on it. Who they are is taken from the cast of that game;
// here they are made of the clay of this one. Each begins with the measures of somebody of the club and is then made themself.
import type { Person, Point } from './types';
import type { Wear, Wearer } from './kit/fabric';
import { PI, sin, cos, mix, orb, sheet, lin } from './engine/clay';
import { brass } from './engine/figure';
import { dressed, stock, stuff } from './kit/fabric';
import { wall } from './kit/finish';
import { members } from './club';

/** A round cap without a brim, as bellboys wear it, with a gold band and a strap of buttons. */
const pillbox = (F: Wearer, { c = '#a02634' }: { c?: string } = {}) => {
  const R = F.S.face.w * .93, felt = stuff(c, { gloss: .06, twoSided: true });
  F.head(sheet(48, 16, (u, v) => {
    const a = u * 2 * PI, r = v < .55 ? R : mix(R, 0, (v - .55) / .45), y = v < .55 ? mix(.87, 1.12, v / .55) : 1.12 + .012 * sin((v - .55) / .45 * PI);
    return [sin(a) * r, y - .08 * cos(a) * (v < .3 ? .4 : 0), -.06 + cos(a) * r * 1.08];
  }, true), felt);
  F.head(sheet(48, 6, (u, v) => { const a = u * 2 * PI; return [sin(a) * (R + .012), mix(.875, .925, v) - .03 * cos(a), -.06 + cos(a) * (R + .012) * 1.08]; }, true), { ...brass, twoSided: true });
};
/** Two pale lights in the dark of a hood. */
const lights = (F: Wearer, { c = '#f4e9b8' }: { c?: string } = {}) => {
  const C = lin(c); F.head(orb([0, .47, -.06], [.29, .4, .15], 28, 18), { c: [.004, .004, .006], bare: .9, noShadow: true, gloss: 0, rim: 0 }); for (const q of [-1, 1]) F.head(orb([q * .1, .47, .16], [.034, .044, .02], 18, 12), { c: C, bare: .9, noShadow: true, gloss: 0, winks: [-.2, .38, .2, .56], paint: (s, col) => { for (let j = 0; j < 3; j++) col[j] = C[j]; s.tint = C; s.glow = .6; } });
};
stock({ hat: { pillbox }, eye: { lights } });

type Deep = { [K in 'face' | 'eye' | 'mouth' | 'brow' | 'body' | 'hair' | 'pose']?: Partial<NonNullable<Person[K]>> };
/** Member `n` with other measures, and other clothes. */
const like = (n: number, own: Partial<Omit<Person, keyof Deep>> & Deep & { shaved?: number; freckled?: number }, wear: Wear): Person & { wear: Wear } => {
  const S = members['member-' + n].own as unknown as Person & { lips?: string }, { face, eye, mouth, brow, body, hair, pose, ...rest } = own;
  return dressed({
    ...S, ...rest, face: { ...S.face, ...face }, eye: { ...S.eye, ...eye }, mouth: { ...S.mouth, ...mouth }, brow: { ...S.brow, ...brow }, body: { ...S.body, ...body }, hair: { ...S.hair, ...hair },
    pose: { ...S.pose, ...pose }, open: false, dress: undefined, after: undefined, tall: undefined,
  } as Person, wear);
};
const fair = { skin: '#f3c8a6', blush: '#de6a52', lip: '#b25248', lidTone: '#bd7c60' }, tan = { skin: '#d9a27a', blush: '#c25c44', lip: '#9e463e', lidTone: '#9c6044' };
const brown = { skin: '#8a5a3c', blush: '#93432c', lip: '#74362f', lidTone: '#573222' }, olive = { skin: '#b47e56', blush: '#ab5038', lip: '#8c3c38', lidTone: '#7e4c34' };
const browOf = (y: number, w: number, arch = .012): Point[] => [[.05, y, w * .7], [.1, y + arch, w], [.16, y + arch * 1.2, w * .95], [.212, y - .004, w * .6], [.24, y - .03, w * .3]];

export const hollow: readonly Person[] = [
  // Dana Ruiz, the driver: it is her mother's wagon
  like(2, { ...tan, back: wall('#5a3a24', '#b0743c'), lipK: .55, lipGloss: .12, lidK: .3, hair: { c: '#3a241a' }, face: { w: .274, jaw: .124, chin: .062, cheek: 1.15 }, eye: { iris: '#5a3517', irisLow: '#b57a3c', wing: .004, r: .046 },
    mouth: { w: .1, teeth: 1.4 }, brow: { c: '#2c1a12', l: browOf(.602, .017), r: browOf(.608, .017) }, body: { w: .54 } }, { coat: ['sheepskin', { c: '#a8693c', under: '#f1e6cc' }], hair: ['mane', { part: 14, end: -.06 }], ear: ['hoops', { r: .034 }] }),
  // Marcus "Tapes" Bell: talks to the radio
  like(15, { ...brown, back: wall('#5c3c10', '#c08a2c'), hair: { c: '#17120f' }, face: { w: .27, jaw: .162, chin: .082, noseW: .054, wing: 1.25, neck: .15 }, eye: { iris: '#3a2110', irisLow: '#83562c' }, body: { w: .62 }, brow: { c: '#140f0d', l: browOf(.6, .017), r: browOf(.612, .017) } },
    { coat: ['varsity', { c: '#d3901c', sleeves: '#efe5cd', rib: '#efe5cd', stripe: '#6a4a72', under: '#ece7e4' }], hair: ['curls', { size: .09, n: 74 }], with: ['cans', { high: .02, r: .15, out: .05 }] }),
  // Jo Kowalski: believes what she can photograph
  like(19, { ...fair, back: wall('#3c1a48', '#8a5a9c'), freckled: .6, hair: { c: '#8a4a26' }, face: { w: .29, jaw: .142, chin: .07 }, eye: { iris: '#3f6b4a', irisLow: '#9cc48a', r: .05 }, brow: { c: '#6a3a20', l: browOf(.596, .013), r: browOf(.61, .013) }, body: { w: .5 } },
    { top: ['striped', { c: '#4c2058' }], hair: ['bob', { end: .12 }], glasses: ['round', { c: '#3a2a26', w: .008 }] }),
  // Wes Tanaka: if it is broken he can fix it
  like(4, { ...tan, back: wall('#123f3c', '#2f8f86'), hair: { c: '#1a1614' }, face: { w: .304, jaw: .198, chin: .112, neck: .18, noseW: .046, bridge: .018, fold: .6 }, eye: { iris: '#2c1a10', irisLow: '#6d4526', r: .038, w: .072 }, brow: { c: '#17110f', l: browOf(.584, .02, .006), r: browOf(.59, .02, .006) }, body: { w: .7, d: .18 } },
    { coat: ['shop', { c: '#176a63' }], hat: ['cap', { c: '#8e2f2c', front: '#efe2c6', peak: '#8e2f2c' }], hair: 'crop' }),
  // Priya "Static" Shah: hears the seams before anyone sees them
  like(12, { ...olive, back: wall('#2c3a1c', '#76904a'), hair: { c: '#1a1214' }, face: { w: .264, jaw: .114, chin: .054, noseW: .026, bridge: .022 }, eye: { iris: '#3a2010', irisLow: '#9a6430', r: .051, wing: .012 }, brow: { c: '#170f0e', l: browOf(.618, .0145), r: browOf(.624, .0145) }, body: { w: .5 } },
    { coat: ['parka', { c: '#5f7430', fur: '#efe2c6', under: '#efe6cf' }], hair: ['garland', { tied: '#d3901c' }], ear: ['studs'] }),
  // The figure on the road, perfectly still: a hood, and nobody to be seen in it but two pale lights
  like(15, { ...fair, skin: '#5a6274', blush: '#4a5264', mask: true, noEars: true, back: wall('#0c0f16', '#38465a'), hair: { c: '#1c1c24' }, body: { w: .5, d: .12 } },
    { coat: ['overdue', { c: '#2a2e3c', under: { roll: '#1b1d27' }, button: '#0c0d12' }], hat: ['hood', { c: '#2a2e3c', lining: '#08090c', cords: '#1b1d27', tips: '#1b1d27' }], eye: ['lights', { c: '#cfe6f0' }] }),
  // The Night Manager: courteous, smiling, a key to every room
  like(24, { skin: '#eadcc4', blush: '#c89a80', lip: '#9a5a50', lidTone: '#9c8468', blushK: .25, noseK: .6, back: wall('#3a0f18', '#8e2c3a'), hair: { c: '#17120f' }, face: { w: .266, jaw: .14, chin: .08, cheek: 1.3, apple: .7, neck: .126, noseW: .038, wing: .9, fold: 1.2 }, eye: { iris: '#8a8c6a', irisLow: '#d2d4a8', r: .034 },
    mouth: { w: .14 }, brow: { c: '#17120f', grey: undefined, l: browOf(.6, .011), r: browOf(.612, .011) }, body: { w: .58, d: .14 } }, { coat: ['greatcoat', { c: '#22222c', lapel: '#7a1c2a' }], hat: ['fedora', { c: '#22222c', band: '#8e1f2e' }], hair: 'crop', beard: ['waxed', { c: '#17120f' }] }),
  // The guest in the raincoat, always looking at a window
  like(4, { ...fair, mask: true, noEars: true, back: wall('#16303c', '#3f7a8c'), body: { w: .52 } }, { coat: ['raincoat', { c: '#e8b21e', under: '#3a4450' }], hat: ['hood', { c: '#e8b21e', lining: '#08080a', cords: '#b8860f', tips: '#b8860f' }], eye: 'lights' }),
  // Little Otis, the wooden bellboy of the lobby. Nobody has ever seen him move
  like(16, { skin: '#dca066', blush: '#d0503a', lip: '#a83428', lidTone: '#a8683c', blushK: .95, noseK: .9, lipK: .9, freckled: 0, back: wall('#5a1420', '#b23a48'), hair: { c: '#3a2014' }, face: { w: .3, jaw: .19, chin: .1, fold: .1, crow: 0, apple: 1.3 }, eye: { iris: '#2a5a8a', irisLow: '#7ab0d8', r: .054 }, brow: { c: '#3a2014', l: browOf(.62, .014, .02), r: browOf(.62, .014, .02) }, body: { w: .5 } },
    { coat: ['lounge', { c: '#a02634', lapel: '#b83a44', under: { shirt: '#f3ece2', bow: { c: '#17151a' } } }], hair: 'side', hat: 'pillbox' }),
  // The Echo, the lounge singer of 1958, left behind in the signal
  like(21, { skin: '#b4dcdc', blush: '#8ec4cc', lip: '#4a98a8', lidTone: '#6fb0ba', blushK: .5, lipK: .9, back: wall('#0c2c38', '#3a92a0'), hair: { c: '#dff2ee' }, face: { w: .268, jaw: .12, chin: .056, crow: 0, pouch: 0, fold: .2, neck: .108 }, eye: { iris: '#2f8a98', irisLow: '#a8f0ee', r: .048, wing: .018 }, brow: { c: '#8fc4c8', l: browOf(.618, .01, .016), r: browOf(.622, .01, .016) }, body: { w: .5 } },
    { tucked: true, top: ['blouse', { c: '#7cc0c4', trim: '#d6f0ee', button: '#ffffff' }], hair: ['mane', { part: -16, end: -.02 }], ear: ['studs', { c: '#e8ffff', r: .02 }], with: ['necklace', { kind: 'pearls' }] } as Wear),
];
