---
name: ball-visibility
description: Keep ball ownership and the next ball visible in every Cue Master match. Use whenever a change touches the match HUD, scoreboard, ball-on chip, player details, phone layout, orientation, a game mode or its rules, and before calling such a change done.
---

# Ball ownership and the next ball are always visible

This is a hard requirement for every game mode, world, theme and device. At any moment of a match a
player must be able to see, without opening a menu:

1. **Whose balls are whose.** Each seat shows its own balls (or, in snooker, its score and the shared
   table totals), and which of them are already pocketed and which remain.
2. **Which ball is next.** The ball (or set of balls) the player at the table must hit first is shown,
   and where the rules define it, the ball after that ("then …").

"It is in the details dialog" or "it shows on desktop" does not meet the rule.

## What each mode must show

| Mode | Ownership | Next ball |
| --- | --- | --- |
| 8-Ball, open table | Both seats marked "open table", all object balls shown as available | Any object ball except the 8 |
| 8-Ball, groups set | Each seat shows its group (solids or stripes), its balls in and remaining | Own group; the 8 once the group is cleared |
| 9-Ball | Balls potted per seat | Lowest-numbered ball on the table, then the one after it |
| Snooker | Score per seat; reds and colours are shared | Red or colour as the rules require, then what follows |
| Showdown | Every ball counts for both players, so each plate shows the health and energy the balls change, as numbers and bars | "Any ball", then the marked balls still up (gold, heart, bomb) with their icons |
| Pocket Rush and other modes | Whatever the mode counts per player | Whatever the mode requires next |

## Where it lives today

- Scoreboard: `#score` in `index.html`, filled from `src/main.ts` (player name, group or score,
  "Playing" tag, tray of pocketed balls).
- Ball-on chip: `#ballOn` inside `#tableHelp`, rendered by `showBallOn()` in `src/main.ts`; on phones
  `mobileBallOn` opens `#ballOnDialog` (`renderBallOnDialog()`) with "Ball on" and "Next" rows.
- Player details: `playerDetailsBalls` lists "Balls in" and "Remaining" per seat.
- Rules: `src/pool-rules.ts` decides groups and the legal ball; the UI must read from it, never
  re-derive the rules on its own.

## Rules when changing anything in a match

1. **Never hide it.** No layout, breakpoint, orientation, collapsed panel, overlay, setting or mode may
   leave ownership or the next ball off screen. If space is tight, shrink it to a compact chip; do not
   remove it. A setting may restyle the chip, not hide the information.
2. **Every device.** Desktop, tablet, phone portrait and landscape, TV mode and full screen. On phones
   the compact strip (not only the menu or a dialog) must carry both facts.
3. **Every mode.** A new mode or rule variant adds its row to the table above and shows both facts
   from its first shot. 8-Ball needs a next-ball indicator too, not only 9-Ball and snooker.
4. **Updates at once.** Ownership changes the moment groups are set; the next ball changes the moment
   the shot ends (fouls, re-spotted colours, ball in hand included). Online, both clients show the same.
5. **Not by colour alone.** Ball number, group name or label goes with every colour, and each indicator
   has an accessible name (`aria-label` / `role="status"`) that states the same facts.
6. **Readable.** Any text added for this follows the `contrast` skill (table palette, every cloth).
7. **Tested.** Cover new or changed indicators with a Node test (see `tests/match-a11y.test.mjs` and
   `tests/load-source.mjs`); never by starting a server or driving a browser (see the `verify` skill).

## Reporting

In the summary of a match UI change, say how ownership and the next ball appear in each mode you
touched, and list the devices and orientations the owner should check on real hardware.
