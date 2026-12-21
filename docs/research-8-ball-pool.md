# Research report: Miniclip "8 Ball Pool", patterns we can use in Cue Masters

## 0. How reliable this is
- Live web access was limited. The Play Store page came back truncated, the Fandom wiki returned 402, and support.miniclip.com and appgamer returned 403. These points are confirmed by search snippets from Miniclip's support centre, Pocket Gamer, iMore and App Store listings:
  - Settings lets you move the power bar left or right, make it horizontal or vertical, and change its visual type. It also has "Tap to Shoot", a guideline toggle that applies offline only, a friend-online pop-up toggle, and a sound-effects toggle that is separate from music.
  - Settings opens from the main menu through avatar, then gear. It can also be opened during a match.
  - The turn timer is a coloured border around the active player's avatar. It goes green, then yellow, then red, and it gets faster as more balls are potted.
  - Spin is set through a cue-ball icon in the top-right corner of the match screen. Tapping it opens a large ball where you drag a red dot.
  - The aim guideline shows two lines: the object ball's path and the cue ball's deflection. If you aim at an opponent's ball, a red cross appears.
  - Each table card has a blue "i" in its bottom-right corner that opens that table's rules and prizes.
  - Higher-stake tables add rules: call the pocket for the 8-ball from about 1,000 coins up, and call every pocket at the top tables.
  - Players start at the "Downtown London Pub" and move up to Sydney.
  - User reviews complain about entering an expensive table by accident. Players are asking for a confirm step.
- Everything else (exact layout, sizes, timings) comes from general knowledge of the game. Treat numbers as approximate.

## 1. Locations / cities (world switching and recognition)
**How the lobby presents them**
- Choose a mode (1-on-1, then the location list), then a horizontal, snap-scrolling carousel of large portrait cards. In landscape, about 2.5 to 3 cards are visible. The centred card is slightly bigger, about 1.05 to 1.1 times the others.
- Each card, top to bottom:
  1. City name in large caps, plus a venue sub-title ("Downtown London Pub", "Sydney Marina Bar", "Moscow Winter Club", "Tokyo Warrior Hall", "Las Vegas Golden Casino", "Jakarta Volcano", "Toronto Lumberjack Lodge", and so on).
  2. A full-bleed venue illustration in that city's own colour. London is a warm wood pub, Sydney is blue harbour water, Moscow is snowy white and blue, Tokyo is red with a dojo feel, Las Vegas is gold neon, Jakarta is orange and lava.
  3. Two pills: "ENTRY" with a coin icon and amount, and "WIN" or "PRIZE" with double the amount. The prize is visually dominant.
  4. Small rule badges, such as "Call 8-ball pocket", "Call all pockets" or "No guideline".
  5. An "i" button that opens the rules and prizes.
- Stakes double city by city. Approximate 1v1 entry fees: London 50, Sydney 100, Moscow 500, Tokyo 2.5K, Las Vegas 10K, Jakarta 50K, Toronto 100K, Cairo 250K, Dubai 500K, Shanghai 1M, Paris 2.5M, then Istanbul, Rome, Venice and others at 5M to 25M+. The prize is always 2x the entry.
- **Lock state:** the card's art is desaturated and darkened (about 50 to 60% black overlay). A padlock sits in the centre with "Reach Level N" or "Unlocks at Level N". A card can also be unaffordable, where the entry pill turns red or shows a "not enough coins" nudge into the shop. "Locked" and "can't afford" are kept visually distinct.
- **Recognition comes from three cues that stay the same:**
  - The same hue on the card, on the match-making screen background, and on the in-match table cloth and rails.
  - A landmark silhouette.
  - The venue name.
  - Players learn "blue = Sydney" and so on.
- Each city has its own table: cloth colour, rail wood or material, and a logo printed on the cloth centre. The match loads straight onto that table, so the world is recognisable mid-match without any label.
- **Switching:**
  - Swipe the carousel or use left and right arrows at the edges on desktop.
  - The lobby reopens on the last-played or highest-unlocked city, so you never scroll from London every time.
  - Tapping a card leads to the searching / match-making screen with the city's art as the backdrop.
  - Going back returns to the same carousel position.

**What we can do (not copied literally):**
- Use a snap carousel of portrait world cards with:
  - Our own world name and tagline.
  - Signature colour as a gradient: top hue lighter by about 15%, bottom darker by about 25%.
  - One landmark or motif illustration (SVG or vector is fine).
  - Entry and reward pills.
  - Rule chips.
  - An info button.
- Also add page dots or a mini-map strip of coloured dots under the carousel, one per world, filled when unlocked. On desktop, add arrow keys, chevron buttons and mouse-wheel scroll.
- Use the world's accent colour in three places: the card, the loading/VS backdrop, and the table cloth and rail tint. Also show a small world badge in the match HUD, such as a coloured chip with the world name next to the pot.
- When you reopen the lobby, show the last-played world centred.
- Add a confirm sheet before entering high-stake worlds. Users explicitly ask for this. Example: "Enter Tokyo – 2,500 coins? [Play] [Cancel]".
- Show locked worlds and worlds you cannot afford differently: a padlock with "Reach level X", versus a dimmed entry pill with a "Get coins" link.

## 2. Settings
**Their structure**
- Settings opens from the gear in the top bar, also reachable through avatar, then gear.
- It is a single modal panel. Each row is a label on the left and a control on the right, either a toggle or a segmented choice. Rows are grouped roughly into Gameplay, then Audio, then Notifications, then Account/Other.
- **Gameplay:**
  - Power bar location: Left / Right. This is in effect the left-handed mode.
  - Power bar orientation: Vertical / Horizontal. Horizontal moves the bar to the bottom corner on the chosen side.
  - Power bar type: visual style.
  - Tap to Shoot: start power from anywhere on the bar rather than from the top.
  - Guideline on/off: offline only.
  - Aiming wheel / fine-aim on/off.
- **Audio:** sound effects toggle, music toggle and voice/chat sounds, each as a separate toggle.
- **Notifications:** friend comes online pop-up, push notifications.
- **Account:** linked account (Facebook, Google, Miniclip ID), language, help/support, privacy, version number.
- **The same panel works during a match.** The pause or gear opens a reduced set covering power bar side, sound and guideline, so players can fix handedness mid-game without leaving.

**What makes it clear, to replicate:**
- Use segmented controls with icons for anything that is not on/off. For power bar side, show a tiny table drawing with the bar highlighted on the left or right, rather than the words "Left/Right" alone.
- Put a live preview next to the gameplay settings, showing a miniature of the HUD with the bar moving as you toggle.
- On phone, use a full-screen sheet with a sticky header and a large × close button. Section headers sit inside one scroll, rows are at least 48 to 56 dp tall, and the control is at the right edge for one-thumb use.
- On tablet or desktop, use a centred modal about 640 to 720 px wide. Put a left-side tab list (Gameplay / Audio / Controls / Account / About) with content on the right, so the categories are always visible. Support Esc to close, keyboard focus rings, and hover states.
- Use sliders for volume (Music / Effects, 0 to 100) rather than a single on/off. 8BP has only toggles, so sliders are a place to beat it.
- Add a "Reset to defaults" link at the bottom and a version string, in small muted text.

## 3. Match presentation
**VS / match-found screen** (about 2 to 3 seconds)
- **Layout:** the screen splits diagonally or vertically into a left player half (our blue side) and a right opponent half (red or orange). Each half shows:
  - Avatar, larger than in the HUD.
  - Name.
  - Level badge.
  - Country flag.
  - The cue they have equipped.
- A large "VS" in the centre.
- The city's art and colour form the backdrop.
- **Stakes:** each player's entry coins animate from under their plate into a central pot that shows the total prize (2x). The pot counter rolls up over about 0.8 to 1 s, with a coin-clink sound.
- **Timing:**
  1. "Searching for opponent…" with a spinning or shuffling avatar slot.
  2. Opponent found: the plates slide in from their sides over about 300 ms with an ease-out overshoot.
  3. VS punches in at about 1.2 to 1.4x, then settles to 1.0.
  4. Coins fly to the pot.
  5. A short hold, then a fade or zoom into the table, about 400 ms.

**In-match HUD** (landscape, top strip, about 12 to 15% of screen height)
- **Plates:** a player plate on the left (avatar square or rounded square, name, level in a small badge, flag) and an opponent plate on the right, mirrored.
- **Ball rows:** under each plate is a row of 7 small ball icons for that player's group (solids or stripes). A ball greys out or disappears when it is pocketed. Before groups are assigned, the slots are empty or neutral. After that, the 8-ball appears as that player's last target. This is the core "who owes what" readout.
- **Turn timer:** a ring or border that drains around the active player's avatar, green, then yellow (about 50%), then red (about 20%). The inactive avatar is dimmed. It speeds up as more balls are potted. A tick sound plays in the last 3 to 5 s.
- **Centre:** a pot showing the coin prize, and the city or table name or icon.
- **Power bar:** vertical, on the left edge by default, about 8 to 10% of screen width. It is a cue-stick graphic inside a track that you drag down, and the fill gradient runs from green to red. It can be swapped to the right or made horizontal.
- **Spin control:** a white cue-ball icon (about 48 to 56 dp) in the top-right with a red dot marking the current spin. Tapping it opens a large overlay ball where you drag the dot. A reset is available.
- **Guideline:**
  - A thin white line from the cue to a ghost-ball circle at the contact point.
  - A short line for the object ball's direction.
  - A short line for the cue ball's deflection.
  - Guideline length is shortened at higher stakes.
  - A red ✕ on the ghost ball means it is an illegal target.
- **Pocket calling:** at call-pocket tables, tap a pocket. A hand or arrow marker appears on the chosen pocket, and the other pockets show subtle highlight rings.
- **Foul / ball in hand:** a banner ("Foul – ball in hand") slides from the top, then auto-hides after about 1.5 s. The cue ball shows a hand cursor with a valid-placement area.
- **Pocketing feedback:** the ball shrinks and fades into the pocket. The potted ball rolls into a return rail or tube shown along one side of the screen, a visible queue of potted balls. The HUD ball icon pops (scale 1.2, then 1.0) before it greys. There is a soft pocket thud. Quick consecutive pots trigger "Nice shot" / combo text.

**Table and ball art**
- **Cloth:** the cloth is city-specific. The default is a classic green with a subtle felt noise texture. There is a radial lighting gradient, brightest at the centre (as if a lamp hangs overhead) and about 20 to 30% darker at the cushions. A vignette darkens the area outside the table.
- **Rails:** thick polished wood (or the city's material) with a specular highlight stripe along the top edge. Small mother-of-pearl diamonds sit on the rails, 3 per long half and 3 per short side. Cushions are a slightly darker strip of cloth.
- **Pockets:** black holes with a leather or metal pocket liner rim. Corner pockets are angled, side pockets are semicircular.
- **Balls:**
  - Glossy look from a radial gradient base: highlight offset to the top-left, darker terminator bottom-right.
  - A small sharp white specular dot.
  - A soft contact shadow under each ball, offset away from the light.
  - Stripes show a white band and number circle.
  - Balls visibly rotate, because the number and stripe move as they roll.
- **Cue:** a detailed tapered cue with butt art. It pulls back visibly in sync with the power drag, then strikes forward in about 80 to 120 ms.

**End-of-match**
- **Win:**
  - A "YOU WIN" banner drops in.
  - Your avatar is enlarged with a gold or laurel frame.
  - The pot coins fly from the centre in an arc to the coin counter in the top bar, as 10 to 20 coin sprites staggered about 40 ms apart, while the counter ticks up.
  - The XP bar fills, followed by a level-up burst if it applies.
  - Buttons: [Rematch] (opponent must accept) and [Back to Lobby] / [Play Again] in the same city.
- **Lose:** a muted "YOU LOSE" with no coin flight. Show XP gained and a "Play again" button.

**What we can do:**
- Add a short VS screen in the world's colour, with name/level plates and an animated pot.
- Add a top HUD with two mirrored plates, each with the owed-ball row beneath it. This supports our ball-visibility skill.
- Show the drain ring around the active avatar.
- Show a centre stake/world chip.
- Add a potted-ball tray.
- Give the table a radial light, vignette, rail highlight, diamonds and ball contact shadows.
- Fly coins to the counter on a win.
- Offer one-tap "Play again" in the same world.

## 4. Retention / flow UX
- **Home hierarchy:**
  - Top bar (left to right): avatar and level/XP ring, coins (+), cash (+), settings gear.
  - Centre: big mode tiles ("Play 1 on 1" is the largest, about 2x the others), Tournaments, Play with Friends, Practice Offline / 9-ball and so on.
  - Bottom row: Shop, Cues, Pool Pass, Clubs, Free coins / daily spin.
  - The primary play action is the largest, highest-contrast element and sits at the visual centre.
- **Navigation:**
  - Every sub-screen has a top-left back chevron in the same place.
  - Android back and Esc mirror it.
  - The lobby → city → match → result → (play again | lobby) loop never strands the player.
  - Result screens default the focus to "Play Again", which keeps the same city.
- **Daily hooks:** a free daily spin or reward and a timed free-coin box, each with a red notification badge or countdown on the tile. Unlock progression is shown on locked cities ("Reach level 8").
- **Feedback everywhere:**
  - Counters animate on any change.
  - Buttons depress with a scale of about 0.95 on press.
  - Panels open with a scale from 0.9 to 1.0 plus a fade, over about 200 to 250 ms.

## 5. Trade dress we must NOT copy literally
- The names "8 Ball Pool" and "Miniclip", the 8-ball logo, and their coin and cash icon art.
- Their venue names and art: "Downtown London Pub", "Sydney Marina Bar", "Moscow Winter Club", "Tokyo Warrior Hall", "Las Vegas Golden Casino", "Jakarta Volcano" and so on. Use our own worlds, names, palettes and illustrations. The general idea of themed locations with rising stakes is fine.
- Their exact city sequence and stake ladder (50 / 100 / 500 / 2.5K…). Pick our own numbers.
- Their exact VS screen composition: the blue-vs-red split with a central coin pot and their typography.
- Their specific power-bar cue-in-track graphic, their spin-ball icon art, their cue designs and named cues, and "Pool Pass" / "Golden Shot" / "Spin & Win" branding.
- Their exact table cloth logos and colours per city.
- Generic mechanics and conventions are fair to adopt and should be done in our own visual language:
  - Avatar timer rings.
  - Ball-owed rows.
  - Left/right power bar.
  - Spin dot.
  - Ghost-ball guideline.
  - Carousel of worlds.
  - Lock overlays.
  - Coin fly-up.

## 6. Priority checklist for Cue Masters
1. **World switcher:**
   - Snap carousel of world cards (name, motif, signature colour, entry/reward, rule chips, info).
   - Dot strip below the carousel.
   - Desktop arrows and keys.
   - Reopens on the last world.
   - Distinct overlays for "locked" and "can't afford".
   - Confirm before high stakes.
2. **World identity carried into the match:** card colour, then VS backdrop, then table cloth and rails, then the HUD world chip.
3. **Settings:**
   - Tabs on desktop and tablet; a full-screen sectioned sheet on phone.
   - Groups: Gameplay (power bar side and orientation with a visual picker, guideline, fine-aim, tap-to-shoot), Audio (music and effects sliders), Notifications, Account/About.
   - Reachable in-match.
   - Reset to defaults.
4. **Match polish:**
   - VS intro.
   - Mirrored player plates with owed-ball rows.
   - Turn-timer ring going green, then yellow, then red.
   - Pocketed-ball tray and a pop on the HUD icon.
   - Radial table lighting and vignette, rail diamonds and highlight, ball specular and contact shadow.
   - Coin fly-up win screen with "Play again" in the same world.

## Sources
- [Miniclip support: Settings](https://support.miniclip.com/hc/en-us/articles/6630561650833) (snippet only, page returned 403)
- [Miniclip support: Welcome to 8 Ball Pool](https://support.miniclip.com/hc/en-us/articles/360020665798)
- [Miniclip support: Basic controls / aiming](https://support.miniclip.com/hc/en-us/articles/35451942766865-Basic-Controls-Improving-your-skills-8-Ball-Pool)
- [Pocket Gamer quick-start guide](https://www.pocketgamer.com/8-ball-pool/8-ball-pool-your-quick-start-guide-to-potting-like-a-pro)
- [iMore beginner tips](https://www.imore.com/8-ball-pool-6-tips-and-hints-beginners)
- [AppGamer: All the pool tables](https://www.appgamer.com/8ballpool/strategy-guide/all-the-pools-tables) (snippet only)
- [App Store listing](https://apps.apple.com/us/app/8-ball-pool/id543186831)
- [Play Store listing](https://play.google.com/store/apps/details?id=com.miniclip.eightballpool&hl=en) (content was truncated)