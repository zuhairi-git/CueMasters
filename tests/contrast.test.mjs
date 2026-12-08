// Text contrast for every world's skin, checked without a browser: the club (src/skin.css),
// Toon Town (src/skin-cartoon.css) and the world gate between them (src/gate.css).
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
const toonCss = await sheet('skin-cartoon.css');
const gateCss = await sheet('gate.css');
const { cartoon } = await loadSource('world-cartoon');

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
const toonBlocks = tokenBlocks(toonCss);
const gateBlocks = tokenBlocks(gateCss);
// Midnight, ivory and the table overlays only restate what differs from the default theme.
const themes = {
  club: blocks.club,
  midnight: { ...blocks.club, ...blocks.midnight },
  ivory: { ...blocks.club, ...blocks.ivory },
  table: { ...blocks.club, ...blocks.table },
  // Toon Town states every token in each of its themes; its table overlays restate what differs from Candy Pop.
  pop: toonBlocks.pop,
  neon: toonBlocks.neon,
  toontable: { ...toonBlocks.pop, ...toonBlocks.toontable },
  gate: gateBlocks.gate,
  gatecartoon: gateBlocks.gatecartoon,
  gatepremium: gateBlocks.gatepremium,
};

// What can end up behind a surface.
const brightestPhoto = '#ffe9b8'; // lamp highlights in the lounge photographs
const felt = ['#58b4e8', '#258bd0', '#199d85', '#b44876', '#851e39', '#a86d36', '#535f80', '#0b2233', '#1a2b40', '#080f1d'];
const artwork = ['#ffffff', '#000000'];
const coloursIn = value => typeof value === 'string' ? (/^#[0-9a-f]{6}$/i.test(value) ? [value] : [])
  : value && typeof value === 'object' ? Object.values(value).flatMap(coloursIn) : [];
const toonFelt = [...new Set([...coloursIn(cartoon.finishes), ...artwork])];
const backdrops = {
  // Veiled photographs, plus the brightest point of the Emerald and Twilight glow backgrounds.
  photo: tokens => [over(tokens['--veil'], brightestPhoto), over(tokens['--veil'], '#000000'), '#2d6b54', '#46457a', '#071513', '#0e1024'],
  // The start-up screen is a lamp-lit cloth: the inline styles at the top of index.html.
  loader: () => ['#1a5a44', '#0f3d2e', '#071a14'],
  page: tokens => [tokens['--page'], tokens['--page-glow']],
  felt: () => felt,
  // Toon Town's sky: both tones of the sunburst, with and without a bubble drifting across them.
  toonpage: tokens => [tokens['--page'], tokens['--page-glow'], over(tokens['--bubble'], tokens['--page']), over(tokens['--bubble'], tokens['--page-glow'])],
  // Every cloth, rail and fitting Toon Town can put on a table, plus pure white and black for good measure.
  toonfelt: () => toonFelt,
  toonloader: () => ['#4b2ec6', '#4326b8', over('#1d0f6b99', '#4326b8')],
  gate: tokens => [tokens['--gate-toon'], tokens['--gate-club']],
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

const pageThemes = ['club', 'midnight', 'ivory'];
const everywhere = ['photo', 'page'];
const everyInk = ['--ink', '--ink-soft', '--ink-gold', '--ink-link', '--ink-good', '--ink-danger'];
const mainInks = ['--ink', '--ink-soft', '--ink-gold'];
// The washes of the match intro: the cloth-green centre, its dark edge and the gilt centre of a final.
const introWashes = ['rgba(16, 52, 40, .92)', 'rgba(4, 12, 9, .97)', 'rgba(74, 52, 12, .92)'];
// A pairing is { ink, on: [surface, ...washes painted over it], over: backdrops, finish (default wood), alpha (ink opacity) }.
const pairs = [
  // Lobby and selection screens
  ...mainInks.map(ink => ({ where: 'picture cards, wallet chips, kicker, game rail and mode plaques', themes: pageThemes, ink, on: ['--pane'], over: everywhere })),
  { where: 'hovered game in the rail', themes: pageThemes, ink: '--ink', on: ['--pane', '--pane-control'], over: everywhere },
  ...mainInks.map(ink => ({ where: 'gilt final card', themes: pageThemes, ink, on: ['--pane', '--pane-gold'], over: everywhere })),
  { where: 'card action tab', themes: pageThemes, ink: '--ink-gold', on: ['--pane', '--pane-inset'], over: everywhere },
  { where: 'card action tab on a gilt final card', themes: pageThemes, ink: '--ink-gold', on: ['--pane', '--pane-gold', '--pane-inset'], over: everywhere },
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'titles and tier headings on the cloth floor', themes: pageThemes, ink, on: [], over: ['page'], finish: 'weave' })),
  { where: 'headline and tagline on a veiled photo', themes: pageThemes, ink: '--ink-photo', on: [], over: ['photo'], finish: 'lamp' },
  ...['--ink-badge', '--ink-badge-good', '--ink-badge-gold'].map(ink => ({ where: 'status badges and stage numbers over artwork', themes: pageThemes, ink, on: ['--pane-badge'], over: ['artwork'], finish: 'flat' })),
  // Keys and brass plates, on every screen
  ...['--panel', '--control', '--hover'].flatMap(surface => mainInks.map(ink => (
    { where: 'wooden keys, selects, pause menu rows and rail keys (' + surface + ')', themes: [...pageThemes, 'table'], ink, on: [surface], over: ['none'] }))),
  { where: 'brass plates: primary and switched-on keys, the chosen game, the career Play plate and the streak callout', themes: [...pageThemes, 'table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'gold' },
  { where: 'brass tags: title ribbons, the VS medallion and the winner label', themes: [...pageThemes, 'table'], ink: '--ink-on-gold', on: ['--ink-gold'], over: ['none'], finish: 'plate' },
  // Dialogs open over the lobby and over the table.
  ...everyInk.flatMap(ink => [
    { where: 'dialogs', themes: pageThemes, ink, on: ['--pane-strong'], over: [...everywhere, 'felt'] },
    { where: 'dialog field groups, detail cards and the invite box', themes: pageThemes, ink, on: ['--pane-strong', '--pane-inset'], over: [...everywhere, 'felt'] },
  ]),
  // Match HUD and everything else drawn over the cloth
  ...everyInk.flatMap(ink => [
    { where: 'HUD rails, shot console and zoom rail', themes: ['table'], ink, on: ['--pane'], over: ['felt'] },
    { where: 'name plates, hint chips, callouts, pocket picker, toasts and result card', themes: ['table'], ink, on: ['--pane-strong'], over: ['felt'] },
  ]),
  ...mainInks.map(ink => ({ where: 'active name plate, ball on and shot clock', themes: ['table'], ink, on: ['--pane-strong', '--pane-gold'], over: ['felt'] })),
  ...['--pane', '--pane-strong'].flatMap(rail => ['--ink', '--ink-gold'].map(ink => (
    { where: 'hovered zoom keys and the switched-on pan key (' + rail + ')', themes: ['table'], ink, on: [rail, '--pane-control'], over: ['felt'] }))),
  { where: 'coins won on the result card', themes: ['table'], ink: '--ink-gold', on: ['--pane-strong', '--pane-inset'], over: ['felt'] },
  ...['--ink', '--ink-gold'].map(ink => ({ where: 'winning card while the band of light crosses it', themes: ['table'], ink, on: ['--pane-strong', 'rgba(255, 255, 255, .16)'], over: ['felt'] })),
  ...introWashes.flatMap(wash => mainInks.map(ink => (
    { where: 'match intro (' + wash + ')', themes: ['table'], ink, on: [wash], over: ['felt'], finish: 'flat' }))),
  ...introWashes.map(wash => ({ where: 'match intro hint at the dimmest point of its pulse (' + wash + ')', themes: ['table'], ink: '--ink-soft', alpha: .85, on: [wash], over: ['felt'], finish: 'flat' })),
  ...introWashes.map(wash => ({ where: 'match intro versus pill (' + wash + ')', themes: ['table'], ink: '--ink', on: [wash, '--pane-control'], over: ['felt'], finish: 'flat' })),
  { where: 'start-up screen label under the lamp', themes: ['table'], ink: '#f6ecd6', on: ['#fff3c414'], over: ['loader'], finish: 'weave' },
];

// Toon Town wears the same components, so it is held to the same pairings: its two themes for the lobby,
// its table set over the cloth. Its plates are poured from --plate-fill, and it has no textures to survive.
const toonIntroWashes = ['rgba(67, 38, 184, .95)', 'rgba(27, 15, 82, .97)', 'rgba(120, 16, 80, .96)'];
const toonBackdrop = { photo: 'toonpage', page: 'toonpage', felt: 'toonfelt' };
const toonPairs = [
  ...pairs.filter(pair => !/^(match intro|start-up)/.test(pair.where)).map(pair => ({
    ...pair,
    where: 'Toon Town: ' + pair.where,
    themes: [...(pair.themes.includes('club') ? ['pop', 'neon'] : []), ...(pair.themes.includes('table') ? ['toontable'] : [])],
    on: pair.on.map(surface => surface === '--ink-gold' && pair.ink === '--ink-on-gold' ? '--plate-fill' : surface),
    over: [...new Set(pair.over.map(name => toonBackdrop[name] ?? name))],
    finish: 'flat',
  })),
  ...toonIntroWashes.flatMap(wash => [
    ...mainInks.map(ink => ({ where: 'Toon Town: match intro (' + wash + ')', themes: ['toontable'], ink, on: [wash], over: ['toonfelt'], finish: 'flat' })),
    { where: 'Toon Town: match intro hint at the dimmest point of its pulse (' + wash + ')', themes: ['toontable'], ink: '--ink-soft', alpha: .85, on: [wash], over: ['toonfelt'], finish: 'flat' },
    { where: 'Toon Town: match intro versus pill (' + wash + ')', themes: ['toontable'], ink: '--ink', on: [wash, '--pane-control'], over: ['toonfelt'], finish: 'flat' },
  ]),
  ...['--ink', '--ink-gold'].map(ink => ({ where: 'Toon Town: sunshine wash on the prize ticket and the player at the table', themes: ['pop', 'neon', 'toontable'], ink, on: ['--pane-strong', '--pane-gold'], over: ['none'], finish: 'flat' })),
  { where: 'Toon Town: start-up screen label on the sunburst', themes: ['toontable'], ink: '#ffffff', on: [], over: ['toonloader'], finish: 'flat' },
];
// The world gate: its own lettering on both halves of the hallway, and each door in its own world's colours.
const gatePairs = [
  ...['--ink', '--ink-soft'].map(ink => ({ where: 'world gate heading and lead', themes: ['gate'], ink, on: [], over: ['gate'], finish: 'flat' })),
  ...mainInks.map(ink => ({ where: 'Toon Town door', themes: ['gatecartoon'], ink, on: ['--pane'], over: ['none'], finish: 'flat' })),
  { where: 'Toon Town door button', themes: ['gatecartoon'], ink: '--ink-on-gold', on: ['--plate'], over: ['none'], finish: 'flat' },
  ...mainInks.map(ink => ({ where: 'Grand Club door', themes: ['gatepremium'], ink, on: ['--pane'], over: ['none'], finish: 'gatewood' })),
  { where: 'Grand Club door button', themes: ['gatepremium'], ink: '--ink-on-gold', on: ['--plate'], over: ['none'], finish: 'gateplate' },
];
const allPairs = [...pairs, ...toonPairs, ...gatePairs];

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
  assert.deepEqual(Object.keys(blocks).sort(), ['club', 'ivory', 'midnight', 'table']);
  for (const [name, tokens] of Object.entries(themes)) {
    for (const [token, value] of Object.entries(tokens)) {
      assert.doesNotThrow(() => parse(value), name + ' ' + token + ' must be a hex or rgba() literal');
    }
  }
  for (const name of ['midnight', 'ivory', 'table']) {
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
    { name: 'skin-cartoon.css', source: toonCss, defined: toonBlocks, checkedBy: toonPairs },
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

test('each Toon Town theme states every token, so nothing of the club shows through', () => {
  assert.deepEqual(Object.keys(toonBlocks).sort(), ['neon', 'pop', 'toontable']);
  assert.deepEqual(Object.keys(gateBlocks).sort(), ['gate', 'gatecartoon', 'gatepremium']);
  const clubTokens = [...new Set([...Object.keys(blocks.club), ...Object.keys(blocks.ivory), ...Object.keys(blocks.midnight)])];
  for (const name of ['pop', 'neon']) {
    assert.deepEqual(clubTokens.filter(token => !toonBlocks[name][token]), [], name + ' leaves these to the club');
    assert.deepEqual(Object.keys(toonBlocks.pop).filter(token => !toonBlocks[name][token]), [], name + ' is missing tokens Candy Pop defines');
  }
  // Over the table the club pins --panel, --control and --hover per theme; Toon Town has to pin them again.
  for (const token of [...Object.keys(blocks.table), '--plate-fill', '--surface']) {
    assert.ok(toonBlocks.toontable[token], 'the Toon Town table set restates ' + token);
  }
  for (const tokens of [...Object.values(toonBlocks), ...Object.values(gateBlocks)]) {
    for (const [token, value] of Object.entries(tokens)) assert.doesNotThrow(() => parse(value), token + ' must be a hex or rgba() literal');
  }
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
