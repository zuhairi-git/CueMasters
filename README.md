# 3D Billiard

Run `npm install` and `npm run dev` for development. For a production server, run
`npm run build` followed by `npm start` (port 3000, or the `PORT` environment variable).
The Node server serves the built game and its WebSocket multiplayer endpoint.
A static file host alone does not support online games.

See the [hybrid app plan](HYBRID-APP-PLAN.md) for native builds, offline support,
and release configuration.

## Worlds

Cue Master is one engine wearing four complete games. The first launch opens the **world gate**.
After that the world chip in the home header (the main route) and the world strip at the top of Settings
return to it.

| World | Id | Look | Towns | Themes |
| --- | --- | --- | --- | --- |
| **The Grand Club** | `premium` | A members' club: walnut, brass and baize, lit realistically | Helsinki → London | Clubhouse, Midnight, Ivory |
| **Toon Town** | `cartoon` | A cartoon: flat candy colours, fat outlines, rubbery motion | Sunny Bay → Rocket City | Candy Pop, Starry Night |
| **Neon Arcade** | `neon` | A late-night arcade in hairlines of dusty neon on charcoal | Pixel Pier → The Mainframe | Soft Glow, Amber Dusk |
| **Pro Arena** | `arena` | The pro tour as televised: slate graphics, a red live edge, lacquered tables | Sheffield → Las Vegas | Prime Time, Matchday |

Neon Arcade is built to be easy on the eyes, and `tests/world-neon.test.mjs` holds it to that: no pure
black or white, no fully saturated colour, dark cloths, hairline outlines. Its skin adds no animation,
drops the lobby's drifting particles and the victory flash, and uses one faint halo where other worlds
use shadow stacks. **Amber Dusk** is the same world with the blue taken out.

Each world keeps its own career, coins, equipment, challenge stars, saved matches, lobby page,
theme and table finish. The club uses the storage names the game always had, so progress from
before the worlds existed is untouched; every other world stores the same names under its own
prefix (`worldKey` in `src/experience.ts`). Player identity, portrait, language, sound and control
settings are shared. Town ids differ between worlds, so the online circuit gives each world its own
matchmaking queues and medals; invite games work across worlds because the rules and physics are
the same.

Switching reloads the page into the other world, exactly as leaving a match does, behind the
destination's own loading screen.

**World marks.** Every world has a mark, a shape plus its colour, so it can be told apart without colour
too: the Grand Club a gold rail diamond, Toon Town a yellow shiny ball, Neon Arcade a cyan lit ring and
Pro Arena a red rack triangle. The shapes are in `src/world-mark.ts`; the colours are the world's own door
tokens in `src/gate.css` (`--plate`, outlined in `--mark-edge`), reached through `[data-world-mark]`.
`dressWorldChips` (run by `src/theme.ts`) puts the mark and the world's name on every `[data-world-chip]`:
the home header, the match HUD (wide screens and TV), the town picker and the Settings strip. On phones the
match names its world in the game menu's heading ("Toon Town · Sunny Bay") instead, so the compact strip
keeps its room for the scoreboard and the next ball.

**The gate.** Below 1180px wide the doors are a carousel: the current world opens centred, the next card
peeks in, and swipes, the arrows, the dots, a mouse wheel, arrow keys or a TV remote (left, right, down,
Home and End) move between them. Above them sits the player: picture and name, which open the profile
(`src/player-profile.ts`: the player's card in each world, name and picture under its Edit key, and the Google account), and, in the Android app
while signed out, **Sign in with Google**. Up reaches these keys and down goes back to the doors. The lobby and
the Trophy Room open the same profile. Backgrounds, panels and their colour are chosen in Settings → Display
only; the club starts in the Emerald Lounge with smooth emerald panels. A wide desktop shows all four in one row. Returning players get a ×
close. A season that is running shows a "Season live" pill on its world's door.

**From a match.** The HUD chip (wide screens and TV) and **Switch world** in the game menu open the gate
over the match, which pauses its computer opponent, challenge clock and shot input while the gate is up.
Choosing another world asks first, in the destination's colours: **Save and switch** keeps the match in
this world's save, exactly as **Save and exit** does, and it is waiting on the next visit. A finished
match just goes. A live online or invite match cannot wait in a save, so the chip says "Finish the online
match to switch worlds." until it is over.

A world is:

| Piece | Where |
| --- | --- |
| Towns, finals, halls, table finishes, themes, wording, wordmark | `src/world-<id>.ts`, registered in `src/worlds.ts` |
| Drawing style of the table, balls and cue | `paint` in the world: `realistic` (lit, optionally grained) or `flat` (one outline, its weight and palette), read by the table painter (`stage-table.ts`, `stage-ball.ts`, `stage-cue.ts`) and by the ball badges (`svg-ball.ts`) |
| Skin, laid over the club's base skin and downloaded on entry | `src/skin-<id>.css`, see `skins` in `src/bootstrap.ts` |
| Town postcards and emblems, downloaded on entry | `src/art-<id>.ts`, see `worldArt` in `src/home.ts`; flat emblems come from `src/art-emblems.ts` |
| Loading screen and door | the inline styles and `#worldGate` in `index.html`, `src/loading-screen.ts`, `src/gate.css` |
| Mark | a glyph in `src/world-mark.ts` and `--mark-edge` in its `gate<id>` block in `src/gate.css` |

To add a world, add its id to `experiences`, write its `world-<id>.ts`, give it a skin, artwork, a
wordmark in `public/`, a loading screen and a door, and add its towns file to `server/circuit.mjs`.
`tests/worlds.test.mjs` and `tests/contrast.test.mjs` fail until the world is complete, every string it
says has a translation and every theme passes contrast; `tests/world-suite.mjs` runs the engine inside it.

### Seasons

A season is a limited-time costume for a world: the same towns and the same progress, with a new
look, a new greeting and a cloth on loan (`seasons` in the world file). Toon Town keeps two:
**Spooky Season** (10 October to 2 November) and **Winter Festival** (1 December to 6 January).

While a season runs it is offered first in Settings → Theme and worn by default. Picking one of the
world's own themes takes it off for that year; picking it again puts it back. Its cloth appears in
Settings → Table only while it is worn, and a table left on that cloth falls back to the default when
the season ends. A season is one more complete `@tokens` block in the world's skin, so it is
contrast-checked like any theme.

To see a season out of its dates, set `localStorage['cue-master-season']` to its id (`winter`,
`halloween`) and reload; `off` switches seasons off. Remove the key to return to the calendar.

## Play

- Choose **8-Ball**, **9-Ball** or **Snooker** on the homepage. Each game
  has its own career progress, equipment, challenge completions, and saved match.
- **9-Ball** is played with balls one to nine in a diamond rack: hit the lowest ball
  on the table first, any ball that drops after a legal hit keeps your turn, and the
  nine wins the rack whenever it falls legally. It has Training and a Computer Career;
  online play and Challenges are eight-ball and snooker only.
  Win ten full games in each city in **Computer Career** to open the next city.
  Open **Challenges** for preset shots and **Training** for practice.
  First clears earn career points and coins. Optional skill goals pay a one-time
  bonus and can be earned on replays. Points determine your career rank, and
  finishing a city unlocks a themed table finish in **Settings → Table**.
  Game ten in every city is its final against a named champion on a championship table,
  each with its own format: Helsinki (you break every rack), Stockholm (the champion breaks),
  Copenhagen (alternating breaks) are first to two racks; Berlin and the London Championship
  are first to three. Snooker finals are first to two six-red frames, and London is two full frames.
- **Challenges** are grouped into Rookie, Pro and Master tiers. Clearing a skill shot on the
  first attempt earns three stars, the second two, later attempts one; bank and kick shots allow
  five attempts. **Beat the Clock** and **Lightning Round** are timed clearances where misses only
  cost time and a scratch costs five seconds. Stars unlock the next tier and each new star pays coins.
- Tables follow the official proportions of each game. Pool pockets are cut to the WPA ratios: corner
  mouths 2.04 balls wide with 142° facings, side mouths 2.25 balls with 104° facings, and the rack on
  the foot spot. Snooker uses the WPBSA table: a 3569 × 1778 mm playing area scaled onto the bed, the
  baulk line, D and six spots in their measured places, smaller balls (three quarters of a pool ball)
  and rounded jaws 1.69 balls across the fall of a corner and 1.98 across a middle pocket. Balls are
  drawn larger than table scale (pool 1.22×, snooker 1.4×) so they stay readable on a phone; pocket
  sizes are set in balls, so their ratio to the ball is the real one. Geometry lives in `tableSpecs`
  in `src/physics.ts`, and `tests/physics.test.mjs` holds both the ratios and how the pockets play.
- Snooker needs about twice the aiming precision of pool, so its fine-aim steps are finer.
- In snooker and nine-ball the **Ball on** chip shows the next ball (red, any colour, or the
  specific colour in the closing sequence) and what follows it. The chip appears between the player
  cards on desktop.
  Spend coins on cue upgrades in
  the **Equipment shop** on the career screen: a cue is bought for one game, with the coins of all three. Career progress and equipment
  live in your browser, and cities unlocked before the update remain accessible.
  In the Billiard online circuit, your first win in each city completes the city and adds
  its cosmetic medal to your player profile. Matchmaking pairs players in the
  same city. Online progress and medals follow your player ID
  on the same server and is saved to `.billiard-circuit.json` by default. Set
  `CIRCUIT_DATA_FILE` to a persistent writable path when hosting the game.
- Training lets you control both seats or practice against the computer at any
  difficulty. Try any cue's power and spin characteristics under **Settings → Cue**.
  You can re-rack freely and change the ruleset in Settings.

The default overhead table is painted on a Canvas 2D stage (`src/stage.ts`): the room
around the table, cloth and rails lit by a lamp, balls whose numbers roll with them, the
cue, the aiming line, and impact effects (sparks, rings, trails, flashes and a small camera
shake). It draws at the size of the screen; lower graphics settings, reduced motion and
Neon Arcade calm the effects. TV mode and devices without WebGL use the same stage.
The scoreboard and player details share the SVG ball badges. Choose **3D view** or
**Orbit** to use the Babylon scene. All views use the same physics and match state.

- On a keyboard, **Left/Right** rotate aim by one degree. Hold **Shift** or use
  **Up/Down** for one-tenth-degree adjustments. Unlock aim before adjusting;
  shortcuts pause while a dialog is open, a shot is moving, or you are typing.
- Click the **Spin** ball to open the contact-point popup. Drag the marker or use
  arrow keys, choose **Reset spin** to center it, then **Done** to return to play.
- Choose **Full screen** in the table controls (or the game menu on TV/mobile)
  to hide browser navigation. Choose **Exit full screen** to bring it back.
  Escape or the browser's own exit control also works. Fullscreen availability
  depends on the browser; older WebKit TV fullscreen controls are supported.
- Turn on **Settings → Play on TV** for a remote-friendly, fitted overhead view.
  Recognized TV browsers ask whether to enable it on their first visit and remember
  the answer. TV mode draws the Canvas 2D table without WebGL, with larger marks and fewer effects;
  the regular 3D table and room keep their existing design. If WebGL cannot start,
  the game uses the compatibility table while respecting your TV controls setting.
  With TV controls off, the compatibility table supports pointer aiming, cue-ball
  placement, pocket selection and pull-back shooting. Switching from a TV-only startup
  back to 3D reloads the game and restores the saved match when browser storage is available.
  Arrows place the cue ball; OK keeps its position. Left/right aim, up/down fine-tune;
  OK moves to power. Up/down changes power, then OK shoots. When playing the eight,
  choose its pocket with arrows and OK first. Back returns to aiming or opens the menu.
  In menus, up/down moves focus, left/right changes a setting, and OK selects.
  The TV setting is remembered on this device. Use a remote that sends directional,
  OK and Back keys to the browser (a keyboard works too).
- Practice controls both sides of a two-player game. Settings also offers a computer opponent.
- **Start new game** in Settings asks before discarding a game already in progress.
- Click outside a dialog to dismiss it. Confirmation dialogs treat this as cancellation.
- Eight-ball displays each player's solids/stripes assignment and remaining balls.
  The break leaves the table open. A legal pot after the break assigns groups.
  Pot your group before the eight, then call its pocket by tapping a pocket or using
  the control selector. Potting the eight early, into another pocket, or scratching on it loses.
  This is a friendly ruleset without called pockets or formal tournament break requirements.
- Aim by tapping or dragging on the felt. Double-tap/click the cue ball, or use **Lock aim**,
  then drag opposite the cue direction on the table and release to shoot. Power is shared
  with the bottom cue control. Every shot unlocks aim automatically.
- On a keyboard, hold **Space** to build shot power, release to lock it, then press **Space**
  again to shoot.
- The dashed guide predicts the object ball's initial path and highlights an aligned pocket.
  It stops at another ball or a cushion; it does not predict subsequent banks or full-shot outcomes.
  **Shot guides** in Settings turns all guides on/off, defaults to on, and remembers the choice.
- The game saves locally every half second and when the page hides. Refresh restores an
  unfinished shot as well as the ball positions, players, turn, groups and scores.
- The camera ruler on the right zooms from 0.65× to 2.5×. Drag its marker, use +/−,
  or tap the magnification to return to the fitted table view. When zoomed in, tap
  the hand and drag the table, or hold **Shift + Space** and drag with the mouse.
- The centred player panels show the assigned groups and a stack of numbered balls.
  Pocketed balls are bright; balls still on the table appear faint. Ball in hand and
  the winning player also have explicit banners.

## Shot bar and magic

The shot bar fills with colour the way the cue is pulled, from the tip towards the hand, and shows the power in the gap the cue leaves. The quarter marks can be felt as a tick on phones that vibrate. Letting go under 8% cancels the shot.

The wand beside it opens three spells for the player's own shot. Each costs one spark. A match starts with three, and a pot made without magic earns one back.

- **Magic aim** lines up the best pot and marks its power on the bar with a star. With no clear pot it costs nothing.
- **Crystal ball** shows where every ball will roll, live while aiming and pulling. A red cross marks a pot to avoid.
- **Magnet** makes every pocket pull the balls near it.

Magic is there in Training, Quick Play and Computer Career. Online games, challenges, the Daily Table, Pocket Rush, Showdown and TV mode play without it. The rules are in `src/magic.ts`, the look ahead in `src/forecast.ts` and the wand in `src/magic-hud.ts`.

## Showdown

A ladder of five boss duels in every world, on the pool table (`src/showdown.ts`). The bosses are the
champions of the five cities, each with a face of their own (see [The people](#the-people)), a favourite power and a temper.

- Both sides have health. Pot any of the nine balls, in any order, to hurt the other player; each pot in the
  same visit hits harder, trick shots add extra, and clearing the rack pays a bonus and racks again.
- Three balls in every rack are marked: **gold** hits twice as hard, **heart** gives health back, and the
  **bomb** goes off when the cue ball touches it.
- Good shots fill the energy bar. When it is full, arm one power for the next shot: **Thunder** (a heavy,
  very fast cue ball), **Magnet** (the pockets pull) or **Shockwave** (the first ball hit scatters the rest).
  Tap a key, press 1, 2 or 3, or use left and right on a TV remote while setting the power.
  On a phone held upright the keys appear on the table's side rail only while a power can be picked, so the table
  keeps the whole screen between the scoreboard and the shot controls.
- The bosses play to win (`src/opponent.ts`): from the third up they allow for their own unsteady hand, look for the ball
  that would end the duel, and leave you a hard table when no good pot is on.
- At a third of its health a boss makes a **last stand**: a steadier hand and faster energy, mild for the first boss
  and stronger up the ladder. A shield on its portrait shows it, and healing above the line ends it.
- Played out on the real physics, a stand-in for an average player wins about 62, 47, 34, 24 and 16 of a hundred
  duels, from the first boss to the last.
- A scratch or hitting no ball costs health. One star for a win, more for health left and a long visit.
  The first win over a boss pays the most coins and opens the next one.
- `src/showdown-hud.ts` draws the bars, the power row and the marks. A duel is saved with the match.

## The people

Everyone the player meets is a grown-up with a face of their own: the fifteen rivals of the club, the arena and the
arcade, the club's twenty-four members, each in six skin tones, and the computer's robot. They are clay sculptures under
warm lamps. There are no picture files: the game models, lights and draws them itself on the player's device. Toon Town
keeps its flat cartoons, robot and members included.

`src/people/contract.ts` says what the art hands over, `cast.ts` finds everyone in the art (one file a theme, on top of
`engine/` and `kit/`), `roster.ts` names everyone in it (the page reads only that list) and carries `artVersion`: **raise
it whenever a picture changes**. Who the members are, for the picker, the languages and the drawings, is in
`src/avatar-art.ts`. Saved choices are positions, so a new member only ever goes to the end, and into `roster.ts`,
`server/bots.mjs` and all nine locales.

- The first time, a calm silhouette before the person's own wall (`walls.ts`) holds the place until the sculpture fades in.
  The SVG portraits are for Toon Town and for devices that cannot draw sculptures, so nobody turns into somebody else.
  A rival's is not even made until it is needed (`rivalFrame`, `rivalArt`).
- A champion has one face, in a Showdown duel and in the career final of their city.
- On the Showdown poster of the lobby two rivals stand in the SVG between the hall and the table (`poster.ts` says who and
  where, `duel.ts` how they pose). They are pictures of their own, without a wall and with a cue in the hand.
- On the two wide mode cards the player, in the outfit they wear, meets the robot (Computer Career) or a globe of clay
  (Online Play, `globe.ts`). They hang in the scene like the rivals of the poster (`mode-art.ts` keeps their places, `carded`
  in `duel.ts` says how they stand). Toon Town, and a device that cannot sculpt, shows their SVG portraits there instead.
- Nobody changes during a match: a seat keeps the art it sat down in, an SVG portrait if the sculpture was not ready.
- `client.ts` decides who is drawn next, one person at a time in a worker (`people.worker.ts`): whoever is in sight, the
  player and the next rival before the others; then the computer; the rest in spare time, members only in the tone they
  are shown in. Nobody is drawn during a match or behind a hidden page. TV mode and Low graphics draw only the people in
  sight, small.
- Finished people are kept in IndexedDB (`shelf.ts`). A device that needs more than 20 seconds for its first person,
  or cannot do it at all, shows the SVG portraits until the next `artVersion`. That finding stays on the device.

## Progress, daily play and Pocket Rush

The design and the research behind these features are in the [game design brief](docs/game-design-brief.md).
Everything is offline and stored per world (`worldKey`).

- **Cue Level.** Every finished match pays XP, losses included (`src/progression.ts`): a base for playing,
  pots, the win, shot highlights, new stars and a first-match-of-the-day bonus. Levels carry titles and pay
  100 coins into the career wallet of the game just played. The card with your face in the lobby opens your profile, and its key opens the **Trophy Room**:
  the player's card (`src/player-card.ts`: the world's own scene, picture and name, a ring that fills towards the
  next level), the road through the eight titles (a ball for each), records with their next goal, a card per game
  with Quick Play or Resume, the city cups on their postcards, the Showdown rivals, and **accolades**
  (`src/achievements.ts`), each a ball in a ring with bronze, silver and gold tiers.
- **Today.** The top of the main screen holds **Quick Play** (one tap to a rack against the computer, pitched
  by level and win rate, `src/today.ts`), the **Daily Table** and the **play streak**.
- **Daily Table** (`src/daily.ts`). One challenge per local date, picked by a seed and mirrored, the same for
  every player in a world that day. Rookie Monday to Wednesday, Pro Thursday and Friday, Master at the weekend;
  pool and snooker alternate. The first attempt is the official result, replays only improve a practice best,
  and the result can be shared as a spoiler-free line.
- **Play streak.** Any finished match counts for the day. Every seventh streak day earns a chalk (two at most),
  which saves a missed day automatically. Nothing is sold and nothing nags.
- **This week** (`src/weekly.ts`). Three goals per ISO week, 100 XP each and a bonus with a chalk for all three.
  The card says "Resets Monday"; there are no countdowns.
- **Pocket Rush** (`src/pocket-rush.ts`). A solo score attack on the pool table: each pocket carries a
  multiplier (×1 to ×5) that rotates clockwise after every pot, points are 10 × multiplier × run, three lives,
  and a cleared rack pays a bonus and re-racks. The best five scores per world are kept.
- **In the match.** A run chip (pool) or live break with "snookers needed" (snooker), score popups at the
  pocket, a pot chime that climbs with the run, "So close!" on a jaw rattle, slow motion on a close match ball
  (offline), the computer visibly lining up its shot, and a stats row on the result card (`src/match-stats.ts`).
  The result card counts up the XP, fills the level bar and lists new bests, accolades and weekly goals.
- **First-run coach and rule cards** (`src/coach.ts`) teach the controls by doing them and explain each rule the
  first time it matters. After two straight losses on a career stage, **Ease up** offers the same game against a
  computer one step weaker (`src/ease-up.ts`).

## Phones in both orientations

`src/layout.ts` is the one source of truth for the HUD: `phone-portrait` (600 px wide or less),
`phone-landscape` (landscape and 520 px high or less) or `wide`, written to `html[data-layout]` for the
stylesheets. Held sideways, a phone gets a slim header, the shot console as a rail on the side chosen in
Settings → Controls and zoom with fine aim on the other side; the table is framed between the rails and inside
the safe areas. Turning the phone cancels any drag in progress and keeps the match and the aim. Pinch zooms the
table. **Settings → Screen** chooses Auto, Portrait or Landscape (`src/orientation.ts`); a fixed choice asks the
browser to lock, and where it cannot, a dismissable hint asks the player to turn the phone. The manifest and the
iOS configuration allow every orientation.

## Languages

The game speaks English, Arabic, Danish, Finnish, German, Norwegian, Persian, Spanish, Swedish and Turkish.
Choose yours in **Settings**; the browser remembers it. English is the source language. A new string goes into all
nine catalogs in `src/locales`: the tests compare each of them with `fi.json`. To add another language, add a JSON
catalog there and register it in `src/i18n.ts` with the language's own name.
The catalog uses the English text in `index.html` and in calls to `t()` as its keys.
Keep placeholders such as `{city}` in the translated sentence and use explicit option
values for settings. Missing translations fall back to English.

## Profiles and online play

Open **Profile** to set your name, see your player ID and QR code, and accept invites.
The opponent opens the same game server and scans the QR, reads a QR photo, or enters
the ID. A phone's normal camera can also open the invite link. Both players must use
the same reachable server; use a network hostname/address rather than `localhost`
for another device. Camera scanning requires HTTPS or localhost; photo/ID entry works
when camera access is unavailable.

Player identities are stored in this browser. A private random token establishes the
public player ID; the invite exposes only the public ID. Clearing browser storage changes
the identity. The host runs the match simulation and the guest submits validated inputs.
Disconnects pause play. Reconnecting restores the last server snapshot for up to ten
minutes while the same server process stays running. A server restart clears online
rooms; local game snapshots remain in the browser. This is casual multiplayer, not an
anti-cheat or account system.

On Android, signing in to Google Play Games from Settings opens online play; from the profile the player
stays where they are. Once signed in, the card shows their Play Games name and picture and a **Sign out** key.
Play Games has no sign-out for one game, so the game lets go of the account on that device instead: progress
stays, and nothing is read from or saved to the account until the player signs in again.

A free host may take a minute to wake, so the game keeps trying for 90 seconds (`src/online-service.ts`), says what it is
waiting for, and offers **Try again** when the server stays away. A player who connects again
takes over their old connection.

Online turns have a server-managed 30-second shot clock. Time pauses during the stroke,
ball motion and disconnects, and starts again when the table is ready. Timing out passes
the turn and gives the opponent ball in hand. Practice and computer games have no clock.

## Checks

`npm test` covers collisions, friction/spin, shot power, pocket approaches, containment,
rules, saved-state validation, cue clearance, aiming guides, QR decoding and two-client
online reconnection. `tests/contrast.test.mjs` checks every text/surface pairing of the club
skin (`src/skin.css`), every world laid over it (`src/skin-<id>.css`, seasons included) and the world gate
(`src/gate.css`) against WCAG AA in all themes. `tests/worlds.test.mjs` and the `tests/world-*.test.mjs` files
check that each world is complete, draws well-formed artwork and never shares progress with another.
`tests/translations.test.mjs` fails when a string passed to `t()` has no Finnish entry, another language lacks a Finnish key, or a translation drops a placeholder.
The progression, daily, weekly, match-stats, Pocket Rush, coach, layout and orientation modules each have their own tests. `npm run build` includes TypeScript
checking. Visual and touch/camera review is manual.

## Audio

Ball-to-ball impacts in both styles use clips from SoundBible's public-domain
[Playing Pool recording](https://soundbible.com/2035-Playing-Pool.html). **Classic** also
uses the recorded cue strike, and **Studio** models the cue strike with room reverb. Both
styles model the rail and pocket sounds and fall back to synthesis if the recording is
unavailable. Switch styles under Settings → Sound on the home screen or in Game settings
at the table.
