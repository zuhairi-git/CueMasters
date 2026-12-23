---
name: contrast
description: Keep every piece of text in Cue Master readable. Use whenever a change touches colours, backgrounds, textures, panels, themes, overlays or adds/moves any text — and before calling any visual change done.
---

# Text contrast in Cue Master

Text contrast is a hard requirement for this project. Every label, number and hint must reach
**WCAG AA: 4.5:1** against the worst thing that can be behind it (3:1 only for purely decorative
marks such as unearned stars). "It looks fine on the default theme" is not a check.

## How contrast is enforced

- `src/skin.css` is loaded last and owns the colours. Text colours are **`--ink-*` tokens**, the
  surfaces they sit on are **`--pane-*` tokens** (plus the solid `--panel`, `--control`, `--hover`).
- Tokens are declared in four `/* @tokens … */` blocks: `club` (default), `midnight`, `ivory`, and
  `table` (everything drawn over the cloth, dark in every theme).
- Panels are opaque materials: a pane colour under a tiled texture from `src/art` (walnut grain,
  brushed brass, cloth weave) and a sheen. The lightest and darkest each tile can paint are the
  `--grain-*`, `--metal-*` and `--nap-*` tokens.
- `tests/contrast.test.mjs` composites each surface and the washes over it on the brightest and
  darkest backdrop it can meet (veiled photos, the cloth floor of the lobby, every table cloth,
  artwork), at the plain colour and at the lightest and darkest point of its texture and sheen, and
  fails if any pairing drops below AA. It also fails if
  - an `--ink-*` token exists that no pairing checks, or
  - `skin.css` sets a `color:` that is not an `--ink-*` token.

Run it on its own while tuning:

```
node --test tests/contrast.test.mjs
```

A failure prints the theme, the ink, the pane stack, the place, the ratio and the backdrop that
broke it. Fix the tokens (darker pane, lighter/darker ink, weaker sheen or wash); never lower
the threshold and never delete a pairing to get green.

## Worlds

The game has four worlds (see README → Worlds). The club's skin is `src/skin.css`; every other world
lays its own `src/skin-<id>.css` over it, and the world gate between them is `src/gate.css`. All of
them follow the same rules and are read by the same test.

| World | Sheet | Lobby blocks (`@tokens`) | Over the table |
| --- | --- | --- | --- |
| Toon Town | `skin-cartoon.css` | `pop`, `night`, and the seasons `winter`, `halloween` | `toontable` |
| Neon Arcade | `skin-neon.css` | `grid`, `amber` | `gridtable` |
| Pro Arena | `skin-arena.css` | `primetime`, `matchday` | `arenatable` |

- Every lobby block states **every** token, so nothing of the club shows through; the test fails if
  one is missing. A season is simply one more lobby block.
- Every club pairing is re-run for each overlay world automatically (`overlayPairs`), over its own
  backdrops: `floor` (both tones of its lobby backdrop, with and without `--bubble`, which is whatever
  the world draws across it) and `<id>felt` (every colour in that world's finishes and season cloths,
  plus white and black). Plates are poured from `--plate-fill`.
- Match intro washes are the `--intro-wash`, `--intro-edge` and `--intro-final` tokens of the table
  block, so retuning one retunes what the test checks.
- The loading screens live in the inline styles at the top of `index.html`; keep each world's `loader`
  and `loaderInk` in the `overlays` list of the test in step with them.
- A new world, theme or season is added to `overlays` in the test; a new door gets a `gate<id>` block
  and pairings in `gatePairs`.
- Neon Arcade has a second standard: `tests/world-neon.test.mjs` rejects pure black or white and
  fully saturated colours in its paint and finishes. Keep its glow to the single `--halo` token.

## Rules when changing anything visual

1. **No literal text colours.** Use an existing `--ink-*` token. Need a new one? Add it to every
   `@tokens` block that should differ and add a pairing for it in the test.
2. **New surface or new stacking = new pairing.** If text lands on a pane it did not sit on before
   (a chip on a card, a tint over a seat, a new overlay), add `{ where, themes, ink, on, over }` to
   `pairs` in the test. `on` is the surface followed by the washes painted over it; `over` names
   the backdrops; `finish` names the texture (walnut by default); `alpha` is for text that fades.
3. **Translucent means "judge it over the worst backdrop".** A wash over a photo or the cloth
   (the match intro, a veil) is only as dark as what shows through. If a new background, cloth colour or venue is added, add its
   brightest and darkest colour to `felt`/`brightestPhoto` in the test.
4. **Textures and highlights count.** Grain, brushed metal, weave, a sheen, a gradient top or a
   hover lightening all change the surface under the text. Mirror them in `finishes` in the test,
   and if a tile in `src/art` is redrawn stronger, raise its `--grain-*`/`--metal-*`/`--nap-*`
   tokens to match. The loader's colours live in the inline styles at the top of `index.html`;
   keep the `loader` backdrop and pairing in step with them.
5. **Text straight on a picture needs a veil or a chip.** Photos get `--veil`; badges over artwork
   carry `--pane-badge`. Do not rely on text-shadow for contrast.
6. **Older stylesheets** (`arcade.css`, `hud.css`, `city-picker.css`, `game.css`) still contain
   literal colours. When you touch such a rule, or change the surface under it, move its colour to
   an ink token in `skin.css` and add the pairing.
7. **Check all three themes plus the table palette.** Ivory is the light theme: its panes are
   light and its inks dark, so a fix for the dark themes can break it.

## Sweep: every place text appears

Walk this list for any visual change and make sure each spot you affected has a pairing.
Each item applies in **Clubhouse, Midnight and Ivory** unless marked *(table palette)*.

**Loader** — "Setting the table" label on the lamp-lit cloth.

**Home** (photo backgrounds Sapphire/Golden/Emerald, Smooth satin, Twilight glow, Classic plain page)
- kicker plate, headline, tagline
- wallet chips: value, label, gold coin/star values
- game rail: 8-Ball / 9-Ball / Snooker, chosen (brass plate), not chosen and hovered
- mode plaques: title, description, progress line, and the career plaque's gold title and Play plate
- Resume / Play with an invite / Install buttons, install help panel

**Selection screens** (career cities, stages, shop, training, difficulty, challenges, online cities)
- back/shop buttons, screen title, status chip
- tier headings and their star counts (on the plain page and over photos)
- cards: subtitle, title, detail, recessed action tab, star row
- over artwork: status badge (unlocked/locked/completed), stage number, brass title ribbon
- gilt final card: gold title, detail and action tab on the gold-washed pane

**Dialogs** (app settings, background picker, game settings, game menu, player details, spin,
online/profile, re-rack, end game, snooker concession, TV detection)
- title, eyebrow, legends, field labels, helper text and notes
- buttons: normal, hover, primary, switched on (`aria-pressed`), disabled
- selects and their option lists, language buttons, background options
- portrait pickers (settings, player details, online profile): the "Skin tone" label above the swatches
- Touch & feel: vibration, pull-back and menu-sound rows with their switches
- game menu rows: label, description, icon, pressed row
- links and status lines (invite link, online status, spin read-out, medals)

**Match HUD** *(table palette; over every cloth: green, blue, burgundy, snooker red, city and
championship cloths)*
- heading strip: match name, status hint, career objective, shot clock (normal and urgent)
- scoreboard: player name, group/score text, "Playing" tag, empty tray text — active and inactive seat
- ball-on chip: label, ball name, "then …"
- icon buttons (normal, hover, pressed, disabled) and their labels in the phone menu
- shot controls: labels, power read-out, aim lock, zoom rail, fine-aim hint
- phones: the floating hint chip and objective chip, the menu button, the Details toggle
- TV mode: step, help and power text

**Over the table** *(table palette)*
- pocket picker, full-screen notice
- shot callouts: normal, streak ("great") and foul ("warn")
- incredible-shot banner and Skip replay
- match intro: eyebrow, title, VS medallion, versus pill, detail, pulsing hint — normal and final
- result card: label, title, detail, coins won, player names, Winner tag, every button state, and
  the band of light that crosses a winning card

## Reporting

Contrast is verified by the test, not in a browser (see the `verify` skill). In the summary of a
visual change say which pairings were added or retuned, and list the screens and themes the owner
should eyeball.
