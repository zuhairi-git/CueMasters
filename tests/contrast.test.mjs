// Text contrast for every world's skin, checked without a browser: the club (src/skin.css), the
// worlds laid over it (src/skin-cartoon.css, skin-neon.css, skin-arena.css) and the world gate
// between them (src/gate.css).
// Each pairing below is one place text is drawn: an ink token, the surface and
// any washes under it, the lightest and darkest the surface's texture can make
// it, and the brightest and darkest things that can sit behind it.
// See .claude/skills/contrast/SKILL.md before editing.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const sheet = name => readFile(new URL('../src/' + name, import.meta.url), 'utf8');
const css = await sheet('skin.css');
const gateCss = await sheet('gate.css');
// Every world laid over the club: its stylesheet, its lobby themes (default first, then any seasons),
// the set it draws over the table, and the colours behind the label on its start-up screen (the inline
// styles at the top of index.html).
const overlays = [
  { title: 'Toon Town', file: 'skin-cartoon.css', id: 'cartoon', lobby: ['pop', 'night', 'winter', 'halloween'], table: 'toontable', loaderInk: '#ffffff', loader: ['#4b2ec6', '#4326b8', '#33197e'] },
  { title: 'Neon Arcade', file: 'skin-neon.css', id: 'neon', lobby: ['grid', 'amber'], table: 'gridtable', loaderInk: '#e6eaf4', loader: ['#1a1e3a', '#0d0f1c', '#20263f'] },
  { title: 'Pro Arena', file: 'skin-arena.css', id: 'arena', lobby: ['primetime', 'matchday'], table: 'arenatable', loaderInk: '#f2f5fa', loader: ['#16263d', '#0a0f18', '#1d2d45'] },
];
for (const overlay of overlays) {
  overlay.css = await sheet(overlay.file);
  overlay.world = (await loadSource('world-' + overlay.id))[overlay.id];
}

function parse(color) {
  const value = color.trim();
  if (value.startsWith('#')) {
    const hex = value.slice(1);
    const full = hex.length <= 4 ? [...hex].map(digit => digit + digit).join('') : hex;
    const channel = at => parseInt(full.slice(at, at + 2), 16);
    return [channel(0), channel(2), channel(4), full.length === 8 ? channel(6) / 255 : 1];
  }
  const parts = /^rgba?\(([^)]+)\)$/.exec(value)?.[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  assert.ok(parts && parts.length >= 3 && parts.every(Number.isFinite), 'unreadable colour: ' + color);
  return [parts[0], parts[1], parts[2], parts[3] ?? 1];
}
/** Paints a possibly translucent colour over an opaque one. */
function over(top, bottom) {
  const [r, g, b, a] = parse(top);
  const under = parse(bottom);
  const mix = (front, back) => Math.round(front * a + back * (1 - a));
  return 'rgb(' + [mix(r, under[0]), mix(g, under[1]), mix(b, under[2])].join(', ') + ')';
}
function luminance(color) {
  const [r, g, b] = parse(color).map(channel => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

function tokenBlocks(source) {
  const found = {};
  for (const [, name, body] of source.matchAll(/\/\* @tokens (\w+) \*\/[^{]*\{([^}]*)\}/g)) {
    found[name] = Object.fromEntries([...body.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)]
      .map(([, token, value]) => [token, value.trim()]));
  }
  return found;
}
const blocks = tokenBlocks(css);
for (const overlay of overlays) overlay.blocks = tokenBlocks(overlay.css);
const gateBlocks = tokenBlocks(gateCss);
// Midnight, ivory and the table overlays only restate what differs from the default theme.
const themes = {
  club: blocks.club,
  midnight: { ...blocks.club, ...blocks.midnight },
  ivory: { ...blocks.club, ...blocks.ivory },
  emerald: { ...blocks.club, ...blocks.emerald },
  plum: { ...blocks.club, ...blocks.plum },
  royalred: { ...blocks.club, ...blocks.royalred },
  royalblue: { ...blocks.club, ...blocks.royalblue },
  table: { ...blocks.club, ...blocks.table },
  // Over the table the royal panel colours restate what differs from the walnut set.
  tableroyalred: { ...blocks.club, ...blocks.table, ...blocks.tableroyalred },
  tableroyalblue: { ...blocks.club, ...blocks.table, ...blocks.tableroyalblue },
  // A world laid over the club states every token in each lobby theme; its table set restates what differs from its default.
  ...Object.fromEntries(overlays.flatMap(({ blocks: own, lobby, table }) => [
    ...lobby.map(name => [name, own[name]]),
    [table, { ...own[lobby[0]], ...own[table] }],
  ])),
  ...gateBlocks,
};

// What can end up behind a surface.
const brightestPhoto = '#ffe9b8'; // lamp highlights in the lounge photographs
const felt = ['#58b4e8', '#258bd0', '#199d85', '#b44876', '#851e39', '#a86d36', '#535f80', '#0b2233', '#1a2b40', '#080f1d'];
const artwork = ['#ffffff', '#000000'];
const coloursIn = value => typeof value === 'string' ? (/^#[0-9a-f]{6}$/i.test(value) ? [value] : [])
  : value && typeof value === 'object' ? Object.values(value).flatMap(coloursIn) : [];
// Every cloth, rail and fitting a world can put on a table (its seasons' cloths included), plus pure white and black.
for (const overlay of overlays) overlay.felt = [...new Set([...coloursIn(overlay.world.finishes), ...coloursIn(overlay.world.seasons), ...artwork])];
const backdrops = {
  // Veiled lounges, plus the brightest and darkest points of the Twilight glow and the Smooth satin.
  photo: tokens => [over(tokens['--veil'], brightestPhoto), over(tokens['--veil'], '#000000'), '#46457a', '#0e1024', '#4a3b2e', '#15100d'],
  // The start-up screen is a lamp-lit cloth: the inline styles at the top of index.html.
  loader: () => ['#1a5a44', '#0f3d2e', '#071a14'],
  page: tokens => [tokens['--page'], tokens['--page-glow']],
  felt: () => felt,
  // An overlay world's lobby floor: both tones of its backdrop, with and without what it draws across them
  // (--bubble: Toon Town's bubbles and snow, Neon Arcade's grid lines, Pro Arena's floor stripes).
  floor: tokens => [tokens['--page'], tokens['--page-glow'], over(tokens['--bubble'], tokens['--page']), over(tokens['--bubble'], tokens['--page-glow'])],
  ...Object.fromEntries(overlays.flatMap(overlay => [[overlay.id + 'felt', () => overlay.felt], [overlay.id + 'loader', () => overlay.loader]])),
  gate: tokens => [tokens['--gate-floor'], tokens['--gate-glow']],
  artwork: () => artwork,
  none: () => ['#000000'],
};

const AA = 4.5;
// Finishes are the textures and highlights painted over a surface: the plain colour, its lightest
// point and its darkest. Text must survive all three.
const finishes = {
  // Walnut: the grain tile under the sheen that fades down from the top edge.
  wood: tokens => [[], [tokens['--grain-light'], tokens['--sheen-peak']], [tokens['--grain-dark']]],
  // Brass plates: brushed metal under a highlight that darkens towards the bottom edge.
  gold: tokens => [[], [tokens['--metal-light'], tokens['--sheen-button']], [tokens['--metal-dark'], 'rgba(0, 0, 0, .14)']],
  // Small brass tags carry the highlight without the brushed tile.
  plate: tokens => [[], [tokens['--sheen-button']], ['rgba(0, 0, 0, .14)']],
  // Cloth: the weave tile, on the lobby floor and behind the start-up screen.
  weave: tokens => [[], [tokens['--nap-light']], [tokens['--nap-dark']]],
  // A photo backdrop under the lamp vignette, which only ever darkens.
  lamp: () => [[], ['rgba(0, 0, 0, .55)']],
  flat: () => [[]],
  // The club's door on the world gate: the walnut tile and sheen, and the brass plate's highlight.
  gatewood: () => [[], ['rgba(255, 255, 255, .07)', 'rgba(255, 240, 210, .07)'], ['rgba(0, 0, 0, .16)']],
  gateplate: () => [[], ['rgba(255, 255, 255, .3)'], ['rgba(0, 0, 0, .14)']],
};

const pageThemes = ['club', 'midnight', 'ivory', 'emerald', 'plum', 'royalred', 'royalblue'];
const everywhere = ['photo', 'page'];
const everyInk = ['--ink', '--ink-soft', '--ink-gold', '--ink-link', '--ink-good', '--ink-danger'];
const mainInks = ['--ink', '--ink-soft', '--ink-gold'];
// The washes of the match intro: the cloth-green centre, its dark edge and the gilt centre of a final.
const introWashes = ['rgba(16, 52, 40, .92)', 'rgba(4, 12, 9, .97)', 'rgba(74, 52, 12, .92)'];
// A pairing is { ink, on: [surface, ...washes painted over it], over: backdrops, finish (default wood), alpha (ink opacity) }.
const pairs = [
  // Lobby and selection screens
  ...mainInks.map(ink => ({ where: 'picture cards, the bar at the top of the lobby, kicker, game rail and mode cards', themes: pageThemes, ink, on: ['--pane'], over: everywhere })),
  { where: 'hovered game in the rail', themes: pageThemes, ink: '--ink', on: ['--pane', '--pane-control'], over: everywhere },
  ...mainInks.map(ink => ({ where: 'gilt final card', themes: pageThemes, ink, on: ['--pane', '--pane-gold'], over: everywhere })),
  { where: 'card action tab', themes: pageThemes, ink: '--ink-gold', on: ['--pane', '--pane-inset'], over: everywhere },
  { where: 'card action tab on a gilt final card', themes: pageThemes, ink: '--ink-gold', on: ['--pane', '--pane-gold', '--pane-inset'], over: everywhere },
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'titles and tier headings on the cloth floor', themes: pageThemes, ink, on: [], over: ['page'], finish: 'weave' })),
  { where: 'headline and tagline on a veiled photo', themes: pageThemes, ink: '--ink-photo', on: [], over: ['photo'], finish: 'lamp' },
  ...['--ink-badge', '--ink-badge-good', '--ink-badge-gold'].map(ink => ({ where: 'status badges and stage numbers over artwork', themes: pageThemes, ink, on: ['--pane-badge'], over: ['artwork'], finish: 'flat' })),
  // The Showdown headline card: its words stand on the dark badge pane laid over the key art, in every theme.
  ...['--ink-badge', '--ink-badge-gold'].map(ink => ({ where: 'Showdown headline card: title, line, boss and progress over the key art', themes: pageThemes, ink, on: ['--pane-badge'], over: ['artwork'], finish: 'flat' })),
  { where: 'Showdown headline card: caption over the bare panel, where the art stops', themes: pageThemes, ink: '--ink-badge', on: ['--pane', '--pane-badge'], over: everywhere },
  // The boss ladder: picture cards, the boss to beat in the gilt frame with a brass action plate, and the rule cards.
  ...mainInks.map(ink => ({ where: 'boss card: name, city, health, power and note', themes: pageThemes, ink, on: ['--pane'], over: everywhere })),
  ...mainInks.map(ink => ({ where: 'boss to beat: name, city, health, power and note', themes: pageThemes, ink, on: ['--pane', '--pane-gold'], over: everywhere })),
  { where: 'boss to beat: health bar against its groove', themes: pageThemes, ink: '--ink-gold', on: ['--pane', '--pane-gold', '--pane-inset'], over: everywhere, min: 3 },
  { where: 'Showdown Play plate and the Fight plate of the boss to beat', themes: pageThemes, ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'gold' },
  ...mainInks.map(ink => ({ where: 'Showdown rule cards', themes: pageThemes, ink, on: ['--pane'], over: everywhere })),
  { where: 'Showdown rule numbers in their wells', themes: pageThemes, ink: '--ink-gold', on: ['--pane', '--pane-inset'], over: everywhere },
  // Cue Level chip, Today strip, This week and the Trophy Room: every card is a .lobby-panel on --pane.
  ...[...mainInks, '--ink-good'].map(ink => ({ where: 'level chip, Daily Table, streak, This week and Trophy Room cards', themes: pageThemes, ink, on: ['--pane'], over: everywhere })),
  ...mainInks.map(ink => ({ where: 'the shop key, the arrows on the mode cards, and the hovered level chip, world chip and Daily Table', themes: pageThemes, ink, on: ['--pane', '--pane-control'], over: everywhere })),
  ...mainInks.map(ink => ({ where: 'wells in the Trophy Room and on the player card (wins, titles, streak, records)', themes: pageThemes, ink, on: ['--pane', '--pane-inset'], over: everywhere })),
  // The player's card: its level ring runs in a groove round the picture. On the road and the rivals' row a gold ring marks where the player is.
  { where: 'the title of an opened city and of a cup won, on their plates over the city', themes: pageThemes, ink: '--ink', on: ['--pane-strong'], over: [...everywhere, 'felt'], finish: 'flat' },
  { where: 'player card: level ring against its groove', themes: pageThemes, ink: '--ink-gold', on: ['--pane-strong', '--pane-inset'], over: ['none'], min: 3 },
  { where: 'Trophy Room: ring round the current title and the next rival', themes: pageThemes, ink: '--ink-gold', on: ['--pane'], over: everywhere, min: 3 },
  { where: 'Quick Play plate', themes: pageThemes, ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'gold' },
  { where: 'level coin and the Daily Table "New" tag', themes: pageThemes, ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'plate' },
  // Bars are not text: the fill only has to stand 3:1 off its groove (WCAG 1.4.11). Goals turn --ink-good when done.
  ...['--ink-gold', '--ink-good'].map(ink => ({ where: 'XP, goal and accolade bar fill against its groove', themes: pageThemes, ink, on: ['--pane', '--pane-inset'], over: everywhere, min: 3 })),
  // Keys and brass plates, on every screen
  ...['--panel', '--control', '--hover'].flatMap(surface => mainInks.map(ink => (
    { where: 'wooden keys, selects, pause menu rows and rail keys (' + surface + ')', themes: [...pageThemes, 'table'], ink, on: [surface], over: ['none'] }))),
  { where: 'brass plates: primary and switched-on keys, the chosen game and the streak callout', themes: [...pageThemes, 'table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'gold' },
  { where: 'brass tags: title ribbons, the VS medallion and the winner label', themes: [...pageThemes, 'table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'plate' },
  // Dialogs open over the lobby and over the table.
  ...everyInk.flatMap(ink => [
    { where: 'dialogs', themes: pageThemes, ink, on: ['--pane-strong'], over: [...everywhere, 'felt'] },
    { where: 'dialog field groups, detail cards and the invite box', themes: pageThemes, ink, on: ['--pane-strong', '--pane-inset'], over: [...everywhere, 'felt'] },
  ]),
  // The Google account card in Settings and the profile, once the player is signed in; its ring and dot are marks.
  // The shop: its purse, tabs and pack names lie on the dialog, the figure's name, outfit, price notes and status in a well.
  ...['--ink', '--ink-soft', '--ink-gold'].flatMap(ink => [['--pane-strong'], ['--pane-strong', '--pane-inset']].map(on => ({ where: 'shop: purse, figure, outfit and pack copy', themes: pageThemes, ink, on, over: [...everywhere, 'felt'] }))),
  { where: 'shop: lock on an outfit that is not bought', themes: pageThemes, ink: '--ink-badge', on: ['--pane-strong', '--pane-inset', '--pane-badge'], over: [...everywhere, 'felt'], finish: 'flat' },
  { where: 'shop: mark on a figure that is owned', themes: pageThemes, ink: '--ink-good', on: ['--pane-strong'], over: [...everywhere, 'felt'], min: 3 },
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'signed-in account card: name and status', themes: pageThemes, ink, on: ['--pane-strong', '--pane-inset', '--pane-gold'], over: [...everywhere, 'felt'] })),
  { where: 'signed-in account card: the ring round the picture', themes: pageThemes, ink: '--ink-good', on: ['--pane-strong', '--pane-inset', '--pane-gold'], over: [...everywhere, 'felt'], min: 3 },
  // Settings sheets: a hovered tab and the "Sound, display & language" link light the rail with --pane-control.
  ...['--ink', '--ink-link'].map(ink => ({ where: 'settings tabs: hovered tab and the sound & display link', themes: pageThemes, ink, on: ['--pane-strong', '--pane-control'], over: [...everywhere, 'felt'] })),
  // Match HUD and everything else drawn over the cloth
  ...everyInk.flatMap(ink => [
    { where: 'HUD rails, shot console and zoom rail', themes: ['table'], ink, on: ['--pane'], over: ['felt'] },
    { where: 'name plates, hint chips, callouts, pocket picker, toasts and result card', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'] },
  ]),
  // The turn ring round the active portrait drains green, gold, red with the shot clock: a mark, so 3:1.
  ...['--ink-good', '--ink-gold', '--ink-danger'].map(ink => ({ where: 'turn ring round the active avatar', themes: ['table'], ink, on: ['--pane-strong', '--pane-gold'], over: ['felt'], min: 3 })),
  ...mainInks.map(ink => ({ where: 'active name plate, ball on and shot clock', themes: ['table'], ink, on: ['--pane-strong', '--pane-gold'], over: ['felt'] })),
  ...['--pane', '--pane-strong'].flatMap(rail => ['--ink', '--ink-gold'].map(ink => (
    { where: 'hovered zoom keys and the switched-on pan key (' + rail + ')', themes: ['table'], ink, on: [rail, '--pane-control'], over: ['felt'] }))),
  { where: 'coins won on the result card', themes: ['table'], ink: '--ink-gold', on: ['--pane-strong', '--pane-inset'], over: ['felt'] },
  // In-match feel: the run/break tab under the active plate (and its "Snookers needed"), the points
  // chip rising from a pocket, the near-miss callout, the loss line and the match stats row.
  ...['--ink-gold', '--ink-danger'].map(ink => ({ where: 'run and break tab under the active plate', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'], finish: 'flat' })),
  { where: 'points chip rising from a pocket', themes: ['table'], ink: '--ink', on: ['--pane-strong'], over: ['felt'], finish: 'flat' },
  // Pocket Rush: the multiplier chips on the rail by each pocket (the ×5 in gold), the life marks on its plate
  // (marks, not text: 3:1), the score in gold on the result card and the world's top five in their well.
  ...['--ink', '--ink-gold'].map(ink => ({ where: 'Pocket Rush multiplier chip by a pocket', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'], finish: 'flat' })),
  { where: 'Pocket Rush life marks on the rack plate', themes: ['table'], ink: '--ink-gold', on: ['--pane-strong'], over: ['felt'], min: 3 },
  ...['--ink', '--ink-soft', '--ink-gold'].map(ink => ({ where: 'Pocket Rush score and top five on the result card', themes: ['table'], ink, on: ['--pane-strong', '--pane-inset'], over: ['felt'] })),
  // Showdown: the numbers under the plates, the row of powers (charging, ready and armed) and its bars, which
  // are marks: 3:1 against their half-black groove.
  ...['--ink-danger', '--ink-good'].map(ink => ({ where: 'Showdown damage and healing under a plate', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'], finish: 'flat' })),
  ...['--ink-soft', '--ink-gold'].map(ink => ({ where: 'Showdown energy label', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'], finish: 'flat' })),
  { where: 'Showdown energy figure on the active plate', themes: ['table'], ink: '--ink-gold', on: ['--pane-strong', '--pane-gold'], over: ['felt'] },
  ...['--ink-soft', '--ink'].map(ink => ({ where: 'Showdown power key', themes: ['table'], ink, on: ['--control'], over: ['none'], finish: 'flat' })),
  { where: 'Showdown last-stand shield on the boss\'s portrait', themes: ['table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'flat', min: 3 },
  { where: 'Showdown power key, armed', themes: ['table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'flat' },
  ...['--ink', '--ink-good', '--ink-danger', '--ink-gold'].map(ink => ({ where: 'Showdown health and energy bars', themes: ['table'], ink, on: ['--pane-strong', '--pane-gold', 'rgba(0, 0, 0, .5)'], over: ['felt'], min: 3 })),
  { where: 'near-miss callout', themes: ['table'], ink: '--ink', on: ['--pane-strong'], over: ['felt'] },
  { where: 'encouraging line on a lost result card', themes: ['table'], ink: '--ink-gold', on: ['--pane-strong'], over: ['felt'] },
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'match stats row on the result card', themes: ['table'], ink, on: ['--pane-strong', '--pane-inset'], over: ['felt'] })),
  // Cue Level progress on the result card: level name and XP total on the card; the
  // badge chips in their recessed wells (also while the winning card's band of light crosses them); the
  // brass level-up plate (Neon Arcade outlines it instead, in --ink-gold on a well).
  ...mainInks.map(ink => ({ where: 'level name and XP total on the result card', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'] })),
  ...mainInks.map(ink => ({ where: 'badge chips on the result card', themes: ['table'], ink, on: ['--pane-strong', '--pane-inset'], over: ['felt'] })),
  ...mainInks.map(ink => ({ where: 'badge chips under the band of light', themes: ['table'], ink, on: ['--pane-strong', '--pane-inset', 'rgba(255, 255, 255, .16)'], over: ['felt'] })),
  { where: 'level-up plate on the result card', themes: ['table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'plate' },
  // Phones in both orientations: the turn-your-phone hint over the middle of the table, and the
  // "Release to cancel" chip laid over the cue tray while a pull is too short to shoot.
  ...['--ink', '--ink-gold'].map(ink => ({ where: 'turn-your-phone hint over the table', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'] })),
  { where: 'power figure and release-to-cancel chip over the shot bar', themes: ['table'], ink: '--ink', on: ['--baize-deep', '--pane-strong'], over: ['felt'] },
  // The chip also crosses the fill at its brightest, and turns gold on Magic aim's star.
  ...['--ink', '--ink-gold'].map(ink => ({ where: 'power figure over a filled shot bar', themes: ['table'], ink, on: ['#ffffff', '--pane-strong'], over: ['none'], finish: 'flat' })),
  { where: 'pull arrows in the shot bar', themes: ['table'], ink: '--ink-gold', on: ['--baize-deep'], over: ['none'], finish: 'flat', min: 3 },
  // The magic wand's sparks and its tray: spell keys, a spell already cast and the line on how sparks are earned.
  { where: 'magic sparks on the wand', themes: ['table'], ink: '--ink-gold', on: ['--control', 'rgba(0, 0, 0, .5)'], over: ['none'], finish: 'flat', min: 3 },
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'spell keys in the magic tray', themes: ['table'], ink, on: ['--control'], over: ['none'], finish: 'flat' })),
  { where: 'a spell that is cast', themes: ['table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'flat' },
  { where: 'how sparks are earned, under the spells', themes: ['table'], ink: '--ink-soft', on: ['--pane-strong'], over: ['felt'], finish: 'flat' },
  // Onboarding and fairness: the coach mark and rule card over the cloth (its tip/"Good to know" label in gold),
  // and the two-line "Ease up" key on the result card.
  ...['--ink', '--ink-gold'].map(ink => ({ where: 'coach mark and rule card over the table', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'] })),
  ...['--control', '--hover'].flatMap(surface => ['--ink', '--ink-soft'].map(ink => (
    { where: '"Ease up" key and its explanation on the result card (' + surface + ')', themes: ['table'], ink, on: [surface], over: ['none'] }))),
  ...['--ink', '--ink-gold'].map(ink => ({ where: 'winning card while the band of light crosses it', themes: ['table'], ink, on: ['--pane-strong', 'rgba(255, 255, 255, .16)'], over: ['felt'] })),
  ...introWashes.flatMap(wash => mainInks.map(ink => (
    { where: 'match intro (' + wash + ')', themes: ['table'], ink, on: [wash], over: ['felt'], finish: 'flat' }))),
  ...introWashes.map(wash => ({ where: 'match intro hint at the dimmest point of its pulse (' + wash + ')', themes: ['table'], ink: '--ink-soft', alpha: .85, on: [wash], over: ['felt'], finish: 'flat' })),
  ...introWashes.map(wash => ({ where: 'match intro versus pill (' + wash + ')', themes: ['table'], ink: '--ink', on: [wash, '--pane-control'], over: ['felt'], finish: 'flat' })),
  ...introWashes.map(wash => ({ where: 'match intro stakes pill (' + wash + ')', themes: ['table'], ink: '--ink-gold', on: [wash, '--pane-control'], over: ['felt'], finish: 'flat' })),
  { where: 'loading screen: label, match name and game under the lamp', themes: ['table'], ink: '#f6ecd6', on: ['#fff3c414'], over: ['loader'], finish: 'weave' },
];

// Every pairing over the table also holds on the two royal panel colours; the start-up screen has one look.
for (const pair of pairs) {
  if (pair.themes.includes('table') && !pair.where.startsWith('start-up')) pair.themes = [...pair.themes, 'tableroyalred', 'tableroyalblue'];
}

// A world laid over the club wears the same components, so it is held to the same pairings: its themes for the
// lobby, its table set over the cloth. Its plates are poured from --plate-fill, it has no textures to survive,
// and the washes of its match intro are tokens of its table set.
const introWashTokens = ['--intro-wash', '--intro-edge', '--intro-final'];
function overlayPairs({ title, id, lobby, table, loaderInk }) {
  const backdrop = { photo: 'floor', page: 'floor', felt: id + 'felt' };
  const named = where => title + ': ' + where;
  return [
    ...pairs.filter(pair => !/^(match intro|start-up)/.test(pair.where)).map(pair => ({
      ...pair,
      where: named(pair.where),
      themes: [...(pair.themes.includes('club') ? lobby : []), ...(pair.themes.includes('table') ? [table] : [])],
      on: pair.on.map(surface => surface === '--ink-gold' && pair.ink === '--ink-on-gold' ? '--plate-fill' : surface),
      over: [...new Set(pair.over.map(name => backdrop[name] ?? name))],
      finish: 'flat',
    })),
    ...introWashTokens.flatMap(wash => [
      ...mainInks.map(ink => ({ where: named('match intro (' + wash + ')'), themes: [table], ink, on: [wash], over: [id + 'felt'], finish: 'flat' })),
      { where: named('match intro hint at the dimmest point of its pulse (' + wash + ')'), themes: [table], ink: '--ink-soft', alpha: .85, on: [wash], over: [id + 'felt'], finish: 'flat' },
      { where: named('match intro versus pill (' + wash + ')'), themes: [table], ink: '--ink', on: [wash, '--pane-control'], over: [id + 'felt'], finish: 'flat' },
      { where: named('match intro stakes pill (' + wash + ')'), themes: [table], ink: '--ink-gold', on: [wash, '--pane-control'], over: [id + 'felt'], finish: 'flat' },
    ]),
    ...['--ink', '--ink-gold'].map(ink => ({ where: named('accent wash on the final card and the player at the table'), themes: [...lobby, table], ink, on: ['--pane-strong', '--pane-gold'], over: ['none'], finish: 'flat' })),
    { where: named('loading screen: label, match name and game'), themes: [table], ink: loaderInk, on: [], over: [id + 'loader'], finish: 'flat' },
  ];
}
for (const overlay of overlays) overlay.pairs = overlayPairs(overlay);
// The world gate: its own lettering on the hallway floor, and each door in its own world's colours.
const gatePairs = [
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'world gate heading and lead', themes: ['gate'], ink, on: [], over: ['gate'], finish: 'flat' })),
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'player key on the world gate: name and line', themes: ['gate'], ink, on: ['--gate-glow'], over: ['none'], finish: 'flat' })),
  { where: 'world gate sign-in key', themes: ['gate'], ink: '--ink-on-gold', on: ['--plate'], over: ['none'], finish: 'flat' },
  ...mainInks.map(ink => ({ where: 'Toon Town door', themes: ['gatecartoon'], ink, on: ['--pane'], over: ['none'], finish: 'flat' })),
  { where: 'Toon Town door button', themes: ['gatecartoon'], ink: '--ink-on-gold', on: ['--plate'], over: ['none'], finish: 'flat' },
  ...['gateneon', 'gatearena'].flatMap(door => [
    ...mainInks.map(ink => ({ where: door + ' door', themes: [door], ink, on: ['--pane'], over: ['none'], finish: 'flat' })),
    { where: door + ' door button', themes: [door], ink: '--ink-on-gold', on: ['--plate'], over: ['none'], finish: 'flat' },
  ]),
  ...mainInks.map(ink => ({ where: 'Grand Club door', themes: ['gatepremium'], ink, on: ['--pane'], over: ['none'], finish: 'gatewood' })),
  { where: 'Grand Club door button', themes: ['gatepremium'], ink: '--ink-on-gold', on: ['--plate'], over: ['none'], finish: 'gateplate' },
  // On every door: the standing chip, and the "you are here" tag, which is cut from the same plate as the button.
  ...['gatecartoon', 'gateneon', 'gatearena'].map(door => ({ where: door + ' standing chip', themes: [door], ink: '--ink-gold', on: ['--pane', '--chip'], over: ['none'], finish: 'flat' })),
  { where: 'Grand Club standing chip', themes: ['gatepremium'], ink: '--ink-gold', on: ['--pane', '--chip'], over: ['none'], finish: 'gatewood' },
  // Neon Arcade and Pro Arena lay a faint wash across the caption.
  ...['gateneon', 'gatearena'].flatMap(door => [
    ...mainInks.map(ink => ({ where: door + ' caption under its wash', themes: [door], ink, on: ['--pane', '--wash'], over: ['none'], finish: 'flat' })),
    { where: door + ' standing chip under the wash', themes: [door], ink: '--ink-gold', on: ['--pane', '--wash', '--chip'], over: ['none'], finish: 'flat' },
    { where: door + ' season pill under the wash', themes: [door], ink: '--ink-gold', on: ['--pane', '--wash', '--chip'], over: ['none'], finish: 'flat' },
  ]),
  // The world chip (lobby header, match HUD, town picker) and the card that asks before leaving a match:
  // each world's own flat pane, opaque, so nothing behind it shows through. The Grand Club's chip has no grain.
  ...['gatecartoon', 'gateneon', 'gatearena', 'gatepremium'].flatMap(door => [
    ...mainInks.map(ink => ({ where: door + ' world chip and confirm card', themes: [door], ink, on: ['--pane'], over: ['none'], finish: 'flat' })),
    { where: door + ' confirm button', themes: [door], ink: '--ink-on-gold', on: ['--plate'], over: ['none'], finish: 'flat' },
    { where: door + ' season pill', themes: [door], ink: '--ink-gold', on: ['--pane', '--chip'], over: ['none'], finish: door === 'gatepremium' ? 'gatewood' : 'flat' },
  ]),
];
const allPairs = [...pairs, ...overlays.flatMap(overlay => overlay.pairs), ...gatePairs];

function weakest(pair, tokens) {
  const colour = value => value.startsWith('--') ? tokens[value] : value;
  const behind = pair.over.flatMap(name => backdrops[name](tokens));
  // With nothing of its own to sit on, the text takes the backdrop as its surface.
  const [base, ...washes] = pair.on.map(colour);
  let worst = { contrast: Infinity };
  for (const backdrop of behind) {
    for (const finish of finishes[pair.finish ?? 'wood'](tokens)) {
      const surface = [...(base ? [base] : []), ...finish, ...washes].reduce((under, layer) => over(layer, under), backdrop);
      const [r, g, b] = parse(colour(pair.ink));
      const ink = pair.alpha ? over('rgba(' + [r, g, b, pair.alpha].join(', ') + ')', surface) : colour(pair.ink);
      const contrast = ratio(ink, surface);
      if (contrast < worst.contrast) worst = { contrast, backdrop, surface };
    }
  }
  return worst;
}

test('every theme defines the ink and pane tokens with literal colours', () => {
  assert.deepEqual(Object.keys(blocks).sort(), ['club', 'emerald', 'ivory', 'midnight', 'plum', 'royalblue', 'royalred', 'table', 'tableroyalblue', 'tableroyalred']);
  for (const [name, tokens] of Object.entries(themes)) {
    for (const [token, value] of Object.entries(tokens)) {
      assert.doesNotThrow(() => parse(value), name + ' ' + token + ' must be a hex or rgba() literal');
    }
  }
  for (const name of ['midnight', 'ivory', 'emerald', 'plum', 'royalred', 'royalblue', 'table', 'tableroyalred', 'tableroyalblue']) {
    for (const ink of ['--ink', '--ink-soft', '--ink-gold', '--ink-on-gold', '--ink-link', '--ink-good', '--ink-danger', '--pane', '--pane-strong']) {
      assert.ok(blocks[name][ink], name + ' restates ' + ink);
    }
  }
});

test('text meets WCAG AA on every surface, in every theme, over the brightest and darkest backdrops', () => {
  const failures = [];
  for (const pair of allPairs) {
    for (const name of pair.themes) {
      const { contrast, backdrop, surface } = weakest(pair, themes[name]);
      if (contrast < (pair.min ?? AA)) {
        failures.push(`${name}: ${pair.ink} on ${pair.on.join(' + ') || 'the backdrop'} (${pair.where}) is ${contrast.toFixed(2)}:1 over ${backdrop} -> ${surface}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('no ink token is left unchecked and no stylesheet bypasses the tokens', () => {
  const sheets = [
    { name: 'skin.css', source: css, defined: blocks, checkedBy: pairs },
    ...overlays.map(overlay => ({ name: overlay.file, source: overlay.css, defined: overlay.blocks, checkedBy: overlay.pairs })),
    { name: 'gate.css', source: gateCss, defined: gateBlocks, checkedBy: gatePairs },
  ];
  for (const { name, source, defined, checkedBy } of sheets) {
    const themed = new Set(Object.keys(defined));
    const checked = new Set(checkedBy.filter(pair => pair.themes.some(theme => themed.has(theme))).map(pair => pair.ink));
    const inks = new Set(Object.values(defined).flatMap(tokens => Object.keys(tokens)).filter(token => token.startsWith('--ink')));
    assert.deepEqual([...inks].filter(ink => !checked.has(ink)), [], 'every --ink-* token in ' + name + ' needs a pairing above');

    const rules = source.replace(/\/\*[\s\S]*?\*\//g, '');
    const literal = [...rules.matchAll(/(?:^|[;{\s])color\s*:\s*([^;}]+)/g)].map(match => match[1].trim())
      .filter(value => !/^(var\(--ink[\w-]*\)|inherit|color-mix\(in srgb, var\(--ink[\w-]*\) \d+%, transparent\))( !important)?$/.test(value));
    assert.deepEqual(literal, [], 'text colours in ' + name + ' must be --ink-* tokens');
    const usedInks = new Set([...rules.matchAll(/color\s*:[^;}]*var\((--ink[\w-]*)\)/g)].map(match => match[1]));
    assert.deepEqual([...usedInks].filter(ink => !inks.has(ink)), [], 'an undefined ink token is used in ' + name);
  }
});

test('each overlay world states every token in every theme, so nothing of the club shows through', () => {
  assert.deepEqual(Object.keys(gateBlocks).sort(), ['gate', 'gatearena', 'gatecartoon', 'gateneon', 'gatepremium']);
  const clubTokens = [...new Set([...Object.keys(blocks.club), ...Object.keys(blocks.ivory), ...Object.keys(blocks.midnight)])];
  const names = overlays.flatMap(overlay => [...overlay.lobby, overlay.table]);
  assert.equal(new Set(names).size, names.length, 'token block names are unique across worlds');
  for (const { title, blocks: own, lobby, table, world } of overlays) {
    assert.deepEqual(Object.keys(own).sort(), [...lobby, table].sort(), title + ' has a block for each theme and season, and no others');
    for (const name of lobby) {
      assert.deepEqual(clubTokens.filter(token => !own[name][token]), [], name + ' leaves these to the club');
      assert.deepEqual(Object.keys(own[lobby[0]]).filter(token => !own[name][token]), [], name + ' is missing tokens ' + lobby[0] + ' defines');
    }
    // Over the table the club pins --panel, --control and --hover per theme; an overlay has to pin them again.
    for (const token of [...Object.keys(blocks.table), '--plate-fill', '--surface', ...introWashTokens]) {
      assert.ok(own[table][token], 'the ' + title + ' table set restates ' + token);
    }
    // One block per theme the world offers and per season it celebrates.
    assert.equal(lobby.length, world.themes.length + (world.seasons?.length ?? 0), title);
    for (const season of world.seasons ?? []) assert.ok(own[season.id], title + ' has a token block for ' + season.id);
  }
  for (const tokens of [...overlays.flatMap(overlay => Object.values(overlay.blocks)), ...Object.values(gateBlocks)]) {
    for (const [token, value] of Object.entries(tokens)) assert.doesNotThrow(() => parse(value), token + ' must be a hex or rgba() literal');
  }
});

test('a rule that letters in --ink-on-gold pours its own plate from the plate paint', () => {
  // Only in the club is a plate the colour of the gold ink. Pro Arena letters its red plates in white, which is lost on its yellow ink.
  const wrong = [];
  for (const [name, source] of [['skin.css', css], ...overlays.map(overlay => [overlay.file, overlay.css]), ['gate.css', gateCss]]) {
    for (const [, selector, body] of source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/(?:^|[;\s])color\s*:\s*var\(--ink-on-gold\)/.test(body)) continue;
      const fill = /(?:^|[;\s])background(?:-color)?\s*:\s*([^;]+)/.exec(body)?.[1].trim();
      if (fill && !/^var\(--plate(?:-fill)?\)$/.test(fill)) wrong.push(name + ': ' + selector.trim() + ' is painted ' + fill);
    }
  }
  assert.deepEqual(wrong, []);
});

/** The rules of a stylesheet in order, those for a pointer included and those for other screens left out. */
function rulesOf(source) {
  const rules = [], text = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const read = (from, to) => {
    for (let at = from; at < to;) {
      const open = text.indexOf('{', at);
      if (open < 0 || open >= to) return;
      let end = open + 1;
      for (let depth = 1; depth; end++) depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
      const head = text.slice(at, open).replace(/^[^{]*;/, '').trim();
      if (/^@media \(hover: hover\)$/.test(head)) read(open + 1, end - 1);
      else if (!head.startsWith('@')) {
        const paint = split(text.slice(open + 1, end - 1), ';').map(line => /^\s*(--[\w-]+|color|background|background-color)\s*:\s*([\s\S]+?)\s*$/.exec(line)).filter(Boolean);
        if (paint.length) rules.push({ selectors: split(head, ',').map(readSelector), paint });
      }
      at = end;
    }
  };
  read(0, text.length);
  return rules;
}
/** Splits on a character that stands outside brackets and quotes. */
function split(text, mark) {
  const parts = [''];
  let depth = 0, quoted = false;
  for (const letter of text) {
    if (letter === '"') quoted = !quoted;
    if (!quoted) depth += '(['.includes(letter) ? 1 : ')]'.includes(letter) ? -1 : 0;
    if (letter === mark && !depth && !quoted) parts.push(''); else parts[parts.length - 1] += letter;
  }
  return parts;
}
/** A selector as compounds, last first: { parts, link } where link is the combinator before it. */
function readSelector(text) {
  const compounds = [];
  let link = '';
  for (const piece of split(text.trim().replace(/\s+/g, ' ').replace(/ ?([>+~]) ?(?![^[]*\])/g, ' $1 '), ' ').filter(Boolean)) {
    if (/^[>+~]$/.test(piece)) { link = piece; continue; }
    const parts = [...piece.matchAll(/::[\w-]+|:([\w-]+)(?:\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\))?|\[([\w-]+)(?:([\^~|*$]?=)"?([^"\]]*)"?)?\]|([.#]?)([\w-]+|\*)/g)].map(([whole, pseudo, inner, attribute, test, value, kind, name]) =>
      whole.startsWith('::') ? { never: true } : pseudo ? { pseudo, args: inner === undefined ? undefined : split(inner, ',').map(readSelector) }
        : attribute ? { attribute, test, value } : { kind, name });
    compounds.unshift({ parts, link: compounds.length ? link || ' ' : '' });
    link = '';
  }
  return compounds;
}
const weigh = selector => selector.flatMap(({ parts }) => parts).reduce(([a, b, c], { pseudo, args, attribute, kind, name }) => {
  if (args) { const [x, y, z] = pseudo === 'where' ? [0, 0, 0] : args.map(weigh).sort((p, q) => q[0] - p[0] || q[1] - p[1] || q[2] - p[2])[0]; return [a + x, b + y, c + z]; }
  return kind === '#' ? [a + 1, b, c] : pseudo || attribute || kind === '.' ? [a, b + 1, c] : name === '*' ? [a, b, c] : [a, b, c + 1];
}, [0, 0, 0]);
/** Whether the last element of a path, outermost first, is one the selector means. Siblings are not modelled: they never match. */
function matches(selector, path) {
  if (!path.length) return false;
  const [{ parts, link }, ...rest] = selector, element = path[path.length - 1], outside = path.slice(0, -1);
  const fits = parts.every(({ never, pseudo, args, attribute, test, value, kind, name }) => {
    if (never) return false;
    if (attribute) { const held = element.attributes[attribute]; return held !== undefined && (!test || (test === '^=' ? held.startsWith(value) : test === '=' && held === value)); }
    if (pseudo) return args ? pseudo === 'not' ? !args.some(arg => matches(arg, path)) : /^(is|where)$/.test(pseudo) && args.some(arg => matches(arg, path)) : pseudo === 'root' ? !outside.length : element.states.includes(pseudo);
    return kind === '.' ? element.classes.includes(name) : kind === '#' ? element.id === name : name === '*' || element.tag === name;
  });
  if (!fits || !rest.length) return fits;
  if (link === '>') return matches(rest, outside);
  return link === ' ' && outside.some((_, index) => matches(rest, outside.slice(0, index + 1)));
}
/** 'button#id.class[name=value]:state' as an element. */
function element(text) {
  const all = pattern => [...text.replace(/\[[^\]]*\]/g, '').matchAll(pattern)].map(match => match[1]);
  return { tag: /^\w+/.exec(text)?.[0], id: all(/#([\w-]+)/g)[0], classes: all(/\.([\w-]+)/g), states: all(/:([\w-]+)/g), attributes: Object.fromEntries([...text.matchAll(/\[([\w-]+)=?([^\]]*)\]/g)].map(([, name, value]) => [name, value])) };
}
/** The lettering and the surface an element really gets when the stylesheets are laid over each other. */
function painted(rules, path) {
  const styles = path.map((_, depth) => {
    const own = {};
    rules.forEach(({ selectors, paint }, order) => {
      const weight = selectors.filter(selector => matches(selector, path.slice(0, depth + 1))).map(weigh).sort((p, q) => q[0] - p[0] || q[1] - p[1] || q[2] - p[2])[0];
      if (!weight) return;
      for (const [, name, value] of paint) {
        const property = name === 'background' ? 'background-color' : name, rank = [value.endsWith('!important') ? 1 : 0, ...weight, order];
        const held = own[property]?.rank, by = held ? rank.map((part, at) => part - held[at]).find(Boolean) ?? 0 : 0;
        if (by >= 0) own[property] = { rank, value: value.replace(/\s*!important$/, '') };
      }
    });
    return own;
  });
  const look = (property, depth) => {
    for (let at = depth; at >= 0; at--) {
      const value = styles[at][property]?.value;
      if (value !== undefined && value !== 'inherit') return resolve(value, at);
      if (property === 'background-color') return undefined;
    }
  };
  const resolve = (value, depth) => {
    const token = /^var\((--[\w-]+)(?:,\s*([\s\S]+))?\)$/.exec(value);
    return token ? look(token[1], depth) ?? (token[2] && resolve(token[2], depth)) : value;
  };
  const last = path.length - 1;
  let surface = '#000000';
  path.forEach((_, depth) => {
    // A shorthand's colour is in its last layer; one with only an image, or 'none', lets what is behind show.
    const fill = styles[depth]['background-color'] && split(styles[depth]['background-color'].value, ',').at(-1).trim();
    const colour = fill && resolve(fill, depth);
    if (colour && /^(#|rgba?\()/.test(colour)) surface = over(colour, surface);
  });
  return { ink: look('color', last), surface };
}

test('the plates as the stylesheets really paint them: at rest, switched on, armed, cast and under the pointer', async () => {
  const base = (await Promise.all(['design-system.css', 'game.css', 'hud.css', 'city-picker.css', 'arcade.css'].map(sheet))).join('\n') + '\n' + css + '\n' + gateCss;
  const plates = [
    ['armed Showdown power', 'div.game-hud.duel-powers[data-ready] > button.ui-button.duel-power[aria-pressed=true]'],
    ['spell that is cast', 'header.game-hud > div.magic-tray > button.ui-button.magic-spell[aria-pressed=true]'],
    ['line on a spell that is cast', 'header.game-hud > div.magic-tray > button.ui-button.magic-spell[aria-pressed=true] > small'],
    ['switched-on key over the table', 'header.game-hud > button.ui-button.hud-action[aria-pressed=true]'],
    ['main key of a dialog', 'dialog.ui-dialog > button.ui-button.ui-button--primary'],
    ['main key of the result card', 'section.game-notice > button.ui-button.ui-button--primary'],
    ['switched-on key', 'dialog.ui-dialog > button.ui-button[aria-pressed=true]'],
    ['chosen lobby background', 'dialog.ui-dialog > button.ui-button.background-option[aria-pressed=true]'],
    ['name of the chosen lobby background', 'dialog.ui-dialog > button.ui-button.background-option[aria-pressed=true] > span.background-name'],
    ['line on the chosen lobby background', 'dialog.ui-dialog > button.ui-button.background-option[aria-pressed=true] > small'],
    ['switched-on row of the phone menu', 'dialog#mobileGameMenu.ui-dialog > button.ui-button.hud-action[aria-pressed=true]'],
    ['final boss action', 'section#cityPicker.city-picker > button.selection-card.boss-card[data-final] > span.selection-action'],
    ['stage number', 'section#cityPicker.city-picker > span.level-number'],
    ['New tag on the daily table', 'section#cityPicker.city-picker > span.daily-new'],
    ['Quick Play', 'section#cityPicker.city-picker > div#homeModes.screen > button#quickPlay.home-action.quick-play'],
    ['line on Quick Play', 'section#cityPicker.city-picker > div#homeModes.screen > button#quickPlay.home-action.quick-play > span.quick-copy > small'],
    ['chosen game', 'section#cityPicker.city-picker > div.home-games > button.home-back[aria-pressed=true]'],
    ['Showdown Play plate', 'section#cityPicker.city-picker > button.mode-card.showdown-card > span.mode-cta'],
    ['ribbon', 'section#cityPicker.city-picker > span.selection-ribbon'],
    ['versus medallion', 'div.match-intro > span.intro-vs'],
    ['great callout', 'div.shot-callout[data-tone=great]'],
    ['level-up plate', 'section.game-notice > p.result-level-up'],
  ];
  const worlds = [
    { rules: rulesOf(base), looks: pageThemes.map(theme => [theme, { 'data-experience': 'premium', 'data-theme': theme }]) },
    ...overlays.map(({ id, css: own, world }) => ({ rules: rulesOf(base + '\n' + own), looks: [
      ...world.themes.map(({ value }) => [id + ' ' + value, { 'data-experience': id, 'data-theme': value }]),
      ...(world.seasons ?? []).map(season => [id + ' ' + season.id, { 'data-experience': id, 'data-theme': season.base, 'data-season': season.id }]),
    ] })),
  ];
  const failures = [];
  let seen = 0;
  for (const { rules, looks } of worlds) for (const [name, attributes] of looks) for (const [where, path] of plates) for (const states of [':enabled', ':enabled:hover']) {
    const root = { ...element('html'), attributes: { ...attributes, 'data-layout': 'wide', 'data-fx': 'high' } };
    const { ink, surface } = painted(rules, [root, element('body'), ...path.split(' > ').map(part => element(part + (/button|small/.test(part) ? states : '')))]);
    const contrast = ratio(ink, surface);
    seen++;
    if (contrast < AA) failures.push(`${name}: ${where}${states.includes('hover') ? ' under the pointer' : ''} is ${ink} on ${surface}, ${contrast.toFixed(2)}:1`);
  }
  assert.ok(seen > 300);
  assert.deepEqual(failures, []);
});

test('every world mark stands 3:1 clear of what it sits on', () => {
  // A mark carries meaning (which world), so it meets the WCAG 1.4.11 non-text minimum. It is filled with --plate and
  // outlined in --mark-edge. In a chip, a badge or the confirm card it sits on its own pane, where the outline alone
  // must hold 3:1; as a dot on the gate floor, the fill or the outline must.
  const failures = [];
  const gate = gateBlocks.gate;
  for (const door of ['gatecartoon', 'gateneon', 'gatearena', 'gatepremium']) {
    const tokens = gateBlocks[door];
    assert.ok(tokens['--mark-edge'], door + ' states --mark-edge');
    const onPane = ratio(tokens['--mark-edge'], tokens['--pane']);
    if (onPane < 3) failures.push(`${door}: --mark-edge on its --pane is ${onPane.toFixed(2)}:1`);
    for (const floor of ['--gate-floor', '--gate-glow']) {
      const best = Math.max(ratio(tokens['--mark-edge'], gate[floor]), ratio(tokens['--plate'], gate[floor]));
      if (best < 3) failures.push(`${door}: its mark on ${floor} is ${best.toFixed(2)}:1`);
    }
  }
  assert.deepEqual(failures, []);
});

test('a textured surface always states its own colour', () => {
  // The pairings above assume text sits on an opaque pane. A rule that lays the wood or brass tile
  // without a colour of its own inherits whatever an older stylesheet left there, which can be
  // nothing at all: the card turns see-through and its text lands on the photo behind it.
  const colourFromElsewhere = [
    // Wooden keys keep the --control / --hover colour the design system gives every .ui-button.
    '.ui-button:where(:not(#stroke, #tip, #fineAim, #spinBall, .zoom-button, .hud-action, .ui-button--primary, [aria-pressed="true"])), .home-back',
  ];
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const bare = [...rules.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(([, selector, body]) => ({ selector: selector.trim().replace(/\s+/g, ' '), body }))
    .filter(({ body }) => /background-image\s*:[^;]*var\(--(wood|metal)\)/.test(body) && !/(^|[;\s])background-color\s*:/.test(body))
    .map(({ selector }) => selector)
    .filter(selector => !colourFromElsewhere.includes(selector));
  assert.deepEqual(bare, [], 'add background-color to these rules');
});

test('the contrast maths matches the WCAG reference values', () => {
  assert.equal(ratio('#000000', '#ffffff').toFixed(1), '21.0');
  assert.equal(ratio('#777777', '#ffffff').toFixed(2), '4.48');
  assert.equal(over('rgba(0, 0, 0, .5)', '#ffffff'), 'rgb(128, 128, 128)');
  assert.equal(over('#00000080', '#ffffff'), 'rgb(127, 127, 127)');
});
