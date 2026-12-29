# Cue Master: game design brief

The research, the design principles and the feature specifications behind the "every session counts"
update. This file is the contract the implementation follows. When code and brief disagree, fix one of them.

## 1. What the best cue games teach

We studied the market leaders on mobile (8 Ball Pool, Golf Clash as the competitive-casual reference,
Pool Payday, Pooking, Billiards City, Pocket-Run Pool, Pool Blitz, Pro Pool) and the premium simulations
(Snooker 19 / WST Snooker, Pure Pool, Pool Nation, ShootersPool, Virtual Pool 4, Real Pool 3D), plus
retention and game-feel references outside the genre (Wordle/NYT Games, Duolingo, Peggle). The full source
list is at the end of this file.

### What works

| Lesson | Seen in | What Cue Master does with it |
| --- | --- | --- |
| Short sessions win. Quick matches are the most-praised quality of the market leader. | 8 Ball Pool, Golf Clash | **Quick Play**: one tap from the lobby straight to a rack against a computer pitched at your level. |
| Every session must count, losses included. Players quit games where a losing session gives nothing. | Golf Clash, Duolingo, design literature | **Cue Level**: every finished match pays XP (losses included), lifetime stats and a chance at a personal best. |
| Three stars per objective drive "star hunting" without new content. | Pure Pool, trick-shot puzzlers | Already in Challenges; extended to the **Daily Table**. |
| One shared daily puzzle builds a habit, provided it is not the only thing to do. | Wordle / NYT Games | **Daily Table**: the same date-seeded shot for every player in the world that day, a shareable result, and difficulty that climbs through the week. |
| Streaks build habit; hard resets cause anxiety. Banked forgiveness measurably helps. | Duolingo streak freeze | **Play streak with chalk**: a chalk is earned every 7 days (2 banked at most) and saves a missed day automatically. Never sold, never nagged. |
| Weekly goals give structure without daily pressure. | Seasons/missions in the genre, ethics literature | **This week**: three goals that reset on Monday. No countdown timer anywhere. |
| Tiered achievements with visible progress break long goals into steps. | Console trophies, Snooker 19 accolades | **Accolades**: bronze, silver and gold tiers with progress bars, sorted by "closest to done". |
| Snooker drama is break-building. A live break total and "snookers needed" create tension. | TV snooker, Snooker 19 | A live **break counter**, a highest-break record and 50 / 100 milestones. |
| A run counter and pitch-stepped audio make a visit feel like it is building. | Peggle, arcade scoring | A persistent **run chip**, a pot chime that climbs a semitone per pot, and **+N popups at the pocket**. |
| Spectacle should be saved for the climax. Excess on every pot reads as noise. | Peggle "Extreme Fever" | **Slow motion only on the match ball**, when it is close. Celebrations scale with the stakes. |
| Arcade scoring layers give endless solo replay. | Pocket-Run Pool, Pool Payday trick bonuses | **Pocket Rush**: a solo score-attack mode with rotating pocket multipliers and three lives. |
| Players need to see why a shot failed. A rattle in the jaws should feel different from a wild miss. | Sims, reviews | **"So close!"** feedback on jaw rattles. |
| Portrait one-handed play and landscape two-handed play are both expected. Accessibility guidelines say to allow both. | Pool Blitz, Pro Pool 2.9.9, Game Accessibility Guidelines | **Both orientations are first class** on phones, with a dedicated landscape HUD and an optional orientation lock. |

### What the genre gets wrong, which we will not copy

- Aim-guide length and cue statistics sold for money (the most-cited pay-to-win grievance). In Cue Master
  guides are a setting, and everything levels unlock is cosmetic or currency already earnable by play.
- Coin entry fees that drain on losses, timed chests, capped reward slots, energy timers, paid retries.
- Login streaks that wipe out on one missed day; countdown timers on the home screen; "last chance" rewards.
- Mid-shot pop-ups. Achievement and level-up news waits until the balls stop or the result card.
- Unskippable replays or slow motion on every pot.
- AI that pots everything on Easy, or a career that throws beginners against the best players.
- Controls under the notch or on screen edges where OS gestures steal the drag.
- A single orientation lock.

## 2. Design principles

1. **Every session counts.** A two-minute losing session still moves something forward: XP, a stat, a weekly goal,
   the streak.
2. **Respect the player.** No dark patterns, no FOMO timers, no guilt copy. Rewards appear instantly.
3. **Feedback scales with stakes.** A pot gets a chime and a popup; a run gets a building chip; a frame or match
   gets the big moment. Reduced motion turns all motion off; sound and text carry the meaning.
4. **Skill is the only lever.** Nothing earned changes physics or aim assistance.
5. **Phone first, both ways round.** Portrait for one thumb, landscape for two. Rotating never loses a shot.
6. **Offline first.** Everything in this brief works without a server and is stored per world (`worldKey`).
7. **One engine, four worlds.** New UI is built from existing tokens and surfaces so every world and theme
   wears it and the contrast test checks it.

## 3. Feature specifications

### 3.1 Progression core (pure modules, no DOM)

`src/progression.ts`, `src/achievements.ts`, `src/daily.ts`, `src/weekly.ts`, each loadable by `tests/load-source.mjs`
and covered by tests. Storage goes through `worldKey()`; stores are validated on read and fall back to defaults.
Tests stub `localStorage` with `getItem`/`setItem` only, so the modules never call `removeItem`.

**Match summary.** The game reports each finished match once:

```ts
interface MatchSummary {
  matchId: string;            // idempotency key; minted per match and saved with it
  game: 'pool' | 'nineball' | 'snooker';
  mode: 'career' | 'training' | 'casual' | 'online' | 'challenge' | 'daily' | 'rush' | 'quick';
  won: boolean | null;        // null when nobody local can win (hot-seat practice)
  vsComputer: boolean;
  difficulty?: number;        // 0..4 (Beginner..Expert)
  shots: number; pots: number; fouls: number;
  longestRun: number;         // balls potted in one visit by the local player
  highestBreak: number;       // snooker points in one visit
  highlights: Partial<Record<'bank'|'kick'|'combo'|'long'|'double'|'triple'|'break', number>>;
  specials: string[];         // 'golden-break' | 'century' | 'clearance' | 'maximum' ...
  stars?: number;             // challenge or daily stars earned this attempt
  score?: number;             // Pocket Rush
}
```

**Cue Level (XP).** `xpToNext(level) = 100 + 40 × (level − 1)`; levels never go down.
Match XP lines (shown on the result card):

| Line | XP |
| --- | --- |
| Match played (any finished match) | 30 |
| Pots | 3 each, at most 45 |
| Win | 50 × (0.8 + 0.15 × difficulty) against the computer, 50 otherwise |
| Shot highlights | 10 each, at most 30 |
| New stars (challenge or daily) | 20 per star |
| Pocket Rush | score ÷ 20, at most 150 |
| First match of the day | +50% of the lines above |

Level titles (cosmetic, shown with the level): 1 Newcomer, 3 Regular, 6 Hustler, 10 Shark, 15 Ace, 20 Maestro,
30 Legend, 40 Grand Master. Each level-up also pays 100 coins into the career wallet of the game just played.

**Lifetime stats and records** per game and in total: matches, wins, losses, shots, pots, fouls, best run,
best break, highlight counts, specials, daily tables played, best Pocket Rush score.
`recordMatch(summary)` is idempotent (it remembers the last 100 match ids) and returns:
`{ duplicate, xp: { total, lines }, level: { before, after, title }, coins, newBests, unlocked, streak, weekly }`.

**Play streak with chalk.** A day counts when any match is recorded. Missing exactly the days you hold chalk
for keeps the streak (chalk is spent automatically). Every 7th streak day earns one chalk, at most 2 banked.
Longest streak is always kept. Day boundaries are local dates (`YYYY-MM-DD`).

### 3.2 Accolades (`src/achievements.ts`)

Each accolade has bronze, silver and gold targets, a metric read from the profile, and a description with
`{target}`. `accoladeProgress(profile)` returns every accolade with its value, next target, tier and fraction,
sorted closest-to-done first; `newTiers(before, after)` lists tiers just reached.

| Accolade | Metric | Bronze / Silver / Gold |
| --- | --- | --- |
| Sharpshooter | total pots | 50 / 250 / 1000 |
| Winner's Circle | total wins | 5 / 25 / 100 |
| On a Roll | best run in one visit | 3 / 5 / 8 |
| Break Builder | best snooker break | 20 / 50 / 100 |
| Bank Artist | bank pots | 1 / 10 / 40 |
| Kick Master | kick pots | 1 / 5 / 20 |
| Combo Wizard | combination pots | 1 / 5 / 20 |
| Long Range | long pots | 5 / 25 / 100 |
| Power Breaker | three or more balls off the break | 1 / 5 / 20 |
| Run-Out | racks won with a clearance | 1 / 5 / 15 |
| All-Rounder | wins in the least-won of the three games | 1 / 5 / 20 |
| Daily Regular | daily tables played | 3 / 15 / 50 |
| Devoted | longest play streak | 3 / 7 / 30 |
| Rush Hour | best Pocket Rush score | 500 / 1500 / 4000 |
| Rising Star | Cue Level | 5 / 15 / 30 |
| Golden Touch (hidden until earned: "Something lucky happens on the break") | golden breaks | 1 / 3 / 10 |

### 3.3 Daily Table (`src/daily.ts`)

- The table for a local date comes from a seeded generator (a string hash of `YYYY-MM-DD` into mulberry32):
  it picks one of the existing challenges and one of four symmetry transforms (mirror across the long axis,
  the short axis, both, or none). Both table types are symmetric, so every variant plays like the designed shot.
- Difficulty climbs through the week: Monday–Wednesday Rookie, Thursday–Friday Pro, Saturday–Sunday Master.
  The game alternates pool and snooker by day.
- The first attempt of the day is the **official** result; replays are allowed but only improve a separate
  practice best. Stars use the existing challenge rating (attempts, or clock left for timed ones).
- `dailyNumber(date)` counts days since 1 January 2026 (Daily #1). `shareText()` makes a spoiler-free line,
  e.g. `Cue Master Daily #347 · ★★☆ · The Grand Club`.
- State keeps the last 60 days under `worldKey('cue-master-daily-v1')`.

### 3.4 This week (`src/weekly.ts`)

Three goals per ISO week, picked by a seed from the week key, from a pool such as: win 3 matches, pot 40 balls,
pot 3 bank shots, play 3 daily tables, earn 3 stars, make a snooker break of 20, pot 4 in one visit, win against
Medium or harder, play all three games, score 800 in Pocket Rush, make 5 long pots, finish 5 matches. Progress
comes from match summaries. Each goal pays 100 XP; all three pay a 150 XP bonus and one chalk. The card says
"Resets Monday", never a countdown.

### 3.5 In-match feel

- **Run chip**: a persistent chip in the scoreboard for the shooting player's current visit ("Run 3"), and in snooker
  the live **break** ("Break 34") plus "Snookers needed" when the deficit exceeds the points left on the table.
- **Pocket popups**: "+1" (pool) or the ball's value in its colour (snooker) rising from the pocket at the drop.
- **Pot chime** that rises a semitone per pot in a visit (five steps, then holds). Callouts get sound:
  confirm for good, a brighter sting for great, a soft low knock for fouls.
- **Haptics**: no pot buzz for the cue ball or for the computer's pots.
- **"So close!"**: when a target ball rattles in the jaws and stays out.
- **Match ball slow motion**: time slows to 0.35× for the last moments when the deciding ball is about to drop
  (8-ball's eight, 9-ball's nine, snooker's final black), capped at 2.5 s, offline only, off under reduced motion.
- **Loss moment**: a gentle sting and an encouraging line built from the match stats ("Two balls from the win").
- **Computer lines up**: the computer sweeps its aim towards the shot for 0.5–1.1 s before it strikes.
- **Match stats** (shots, pots, pot %, fouls, longest run, highest break) on the result card, saved with the match.

### 3.6 Lobby and result card

- The header shows the player's **Cue Level** with an XP bar; it opens the **Trophy Room**.
- A **"Today"** strip at the top of the main screen: Quick Play (primary), the Daily Table card (stars or "New"),
  and the streak with its chalk.
- A **This week** card with three goal bars.
- **Trophy Room** (`profile` view): level and title, streak, records, lifetime stats per game, accolade grid.
- **Result card**: XP lines counting up into a filling level bar, a level-up flourish, new personal-best badges,
  accolade tiers reached and weekly goals completed, all after the match, never mid-shot.

### 3.7 Pocket Rush (new mode)

A solo score attack on the pool table. Fifteen balls, the cue ball in hand behind the head string.

- Each pocket shows a multiplier from ×1, ×1, ×2, ×2, ×3, ×5 (shuffled per rack). After every pot the
  multipliers rotate one pocket clockwise.
- A pot scores 10 × the pocket multiplier × the current run (pots in a row, without a miss).
- Three lives. A shot that pots nothing, or a scratch, costs a life (a scratch also gives ball in hand behind the head string).
- Clearing the table pays 250 × lives left and re-racks with fresh multipliers; the run carries on.
- The game ends when the last life goes. The best five scores per world are kept.

### 3.7b Showdown (headline mode)

Why: a rack against the computer has no stakes until the last ball. A duel gives every pot a visible result,
every visit a rising curve and every game an opponent with a face.

- Balls 1 to 9, any ball in any order. Health instead of racks: damage per pot, times the heat of the visit.
- Marked balls make the choice of shot matter; powers give a comeback and one big moment every few visits.
- Losing is quick and cheap (no coins at stake), winning opens the next boss. No timers and nothing to buy.
- The bosses get harder by playing better, never by bending the rules: they pick pots with room for error, look for
  the finishing blow, play safe from the third boss up, and dig in for a last stand at a third of their health.
- Balance is measured by playing whole duels on the real physics. A stand-in for an average player should win about
  62, 47, 34, 24 and 16 of a hundred against the five bosses; the numbers behind it are in `src/showdown.ts`.

### 3.8 Phones in both orientations

- One layout source of truth (`src/layout.ts`): `phone-portrait` (width ≤ 600 px), `phone-landscape`
  (landscape, height ≤ 520 px), or `wide`. It sets `html[data-layout]` and drives the scoreboard markup, the
  game menu, the zoom placement and the drag axes.
- Landscape phones get their own HUD: a slim header, the shot console as a rail on the dominant-hand side, and
  zoom and fine aim on the other side. The table is framed between the rails and inside the safe areas.
- Rotating cancels any drag in progress, resets panning and keeps the match and the aim.
- Pinch to zoom on the table.
- **Settings → Screen: Auto / Portrait / Landscape.** Auto follows the device. A fixed choice asks the browser to
  lock (Android, installed apps); where it cannot, a dismissable "Turn your phone" hint appears.
- The manifest and the native configs allow every orientation.

### 3.9 Onboarding and fairness

- **First-run coach** (`src/coach.ts`, shown by `src/coach-mark.ts`): three coach marks, one at a time, each completed
  by doing the gesture: "Drag on the table to aim" (first aim change), the pull-back tip worded for the control in use
  (the shot bar, the shot rail, or Space once the player presses it; first shot), then "Tap the cue ball icon to add
  spin" (opening the spin dialog, or two more shots). "Got it" skips a tip. Never on the opponent's turn, during a
  replay, a dialog or the match intro, never online and never in TV mode. Stored once per device (`cue-master-coach-v1`).
- **One-time rule cards**: the first ball in hand, the first foul (with the reason the game detected), the 8-ball group
  assignment, calling the eight's pocket, the nine-ball lowest-ball rule and snooker's red-then-colour rule. One card at
  a time, queued until the balls stop, put away by "Got it" or the player's next shot. Stored per device
  (`cue-master-rules-v1`). Not in challenges, the Daily Table or Pocket Rush.
- **Ease up** (`src/ease-up.ts`): losing the same Computer Career game twice in a row (counted per world, game, city
  and stage; a win resets it) adds "Ease up" to the result card: the same game against a computer one step weaker
  (never below Beginner). A relaxed win clears the stage and pays as usual; the intro, the objective line and the
  result card say "Relaxed", a resumed match stays relaxed, and the next game is normal again.

### 3.10 The people

Why: a duel or a ladder is only as good as the faces in it, and a player keeps a portrait they are fond of.

- **One family.** Rivals, members and the computer's robot are clay sculptures of adults, lit like small studio
  portraits. Each is known by outline alone: hair, hat or beard, dress, and for members a ball on the chest. Every world
  has its own room behind its rivals; every member has a wall in one colour. Toon Town stays a flat cartoon.
- **Fifteen rivals, twenty-four members, one robot.** Members come in six skin tones, chosen apart from the person.
  The latest to join are The Maestra, The Virtuosa, The Conductor and The Impresario.
- **Alive, quietly.** Members and the robot blink; the large portraits breathe and sway. All of it stops with reduced motion.
- **The same people on the poster.** Two rivals of the world lean in over the table, eye to eye, cues crossed, the clash on
  their faces. The left third stays dark for the words.
- **Never two faces for one person.** Until someone is ready there is a silhouette, not another drawing of them, and
  nobody changes during a match.
- **Nothing to download.** The device draws the people itself, once, starting with the player and the next rival.

## 4. Sources

Mobile pool and competitive casual: Miniclip support centre (basic controls, spin, Pool Pass, leagues, XP, minigames,
victory boxes, flashback seasons), PocketGamer guides, Trustpilot and TapTap reviews of 8 Ball Pool, Game Developer
"Golf Clash's swing to success", Naavik "The turf war between Golf Clash and Golf Rival", Mobile Dev Memo Golf Clash
case study, Playdemic matchmaking FAQ, TouchArcade and PocketGamer reviews of Pocket-Run Pool, App Store listings for
Pool Blitz, Pooking, Billiards City, 8 Ball Strike and Pro Pool, The Penny Hoarder review of Pool Payday.

Simulations: reviews of Snooker 19 (Nintendo Life, PSU, Gamereactor, GameGrin, God is a Geek, Prima, PlayStation
Country) and its Steam discussions, Pure Pool and Pure Pool Pro reviews (Push Square, God is a Geek, Use a Potion),
Pool Nation / Pool Nation FX reviews (TrueAchievements, Gamereactor, Gaming Nexus, Pure Xbox), Celeris Virtual Pool 4,
ShootersPool, FargoRate rating method.

Retention, feel and orientation: Game Accessibility Guidelines ("Allow play in both landscape and portrait"), MDN
manifest `orientation`, Android "Develop for all screens", "Daily quests or daily pests" (Utrecht University), arXiv
2412.05039 on dark patterns in daily quests, UCL on FOMO stress, Duolingo streak-freeze reports, NYT Games on
"time well spent", Peggle's design retrospectives.
