// Toon Town: the same game as a Saturday-morning cartoon. Five silly towns, candy-coloured
// tables with chunky outlines, and a voice that never takes itself seriously.
import cities from './cities-cartoon.json';
import type { World } from './worlds';

export const cartoon: World = {
  id: 'cartoon',
  name: 'Toon Town',
  tagline: 'Bouncy, bright and a little bit silly. Pool for everyone!',
  paint: {
    style: 'flat',
    stage: '#4326b8',
    line: '#1b0f52',
    weight: 1,
    balls: ['#fffdf5', '#ffd23f', '#3b8cf0', '#ff4d5e', '#9a5cf0', '#ff9233', '#2fbf71', '#c2456b', '#33255c'],
    snooker: ['#ff4d5e', '#ffd23f', '#2fbf71', '#b5733c', '#3b8cf0', '#ff8fc0', '#33255c'],
    disc: '#fffdf5',
    numeral: '#1b0f52',
    // Sticks of candy.
    cues: {
      'Carbon Black': ['#6a5aa8', '#33255c', '#ff5a8a'],
      'Classic Maple': ['#ffe08a', '#ff9233', '#fffdf5'],
      'Rosewood': ['#ffb3c0', '#e0314b', '#fffdf5'],
    },
    cloth: { pattern: 'stripes', strength: .09 },
    inlay: 'dots',
    pocket: '#120a3a',
    guides: ['#ffffff', '#ffd23f'],
    foul: '#e8384a',
    card: { sky: '#bfe9ff', cabinet: '#f59e2e', felt: '#37b264', accent: '#fff3b0', balls: ['#ffd23f', '#3b8cf0', '#ff4d5e', '#9a5cf0', '#ff9233'] },
  },
  logo: 'toon-logo',
  cities,
  finals: {
    sunnybay: { title: 'Beach Ball Bash Final', champion: 'Sandy Shores', racks: 2, breaks: 'you', twist: 'You break every rack.' },
    jungle: { title: 'Banana Cup Final', champion: 'Coco Bongo', racks: 2, breaks: 'champion', twist: 'The champion breaks every rack.' },
    canyon: { title: 'Golden Horseshoe Final', champion: 'Dusty Dan', racks: 2, breaks: 'alternate', championOpens: true, twist: 'Breaks alternate, champion first.' },
    summit: { title: 'Snowball Showdown Final', champion: 'Frosty Fran', racks: 3, breaks: 'alternate', twist: 'A long race to three. Breaks alternate.' },
    rocket: { title: 'Galaxy Championship', champion: 'Commander Zoom', racks: 3, breaks: 'alternate', fullFrames: true, twist: 'The grand final among the stars.' },
  },
  finishes: {
    cities: {
      sunnybay: { name: 'Sunny Bay Splash', colors: ['#27a9bd', '#1c8798', '#f5a23a'] },
      jungle: { name: 'Jungle Jelly', colors: ['#39ad50', '#29873c', '#a0623a'] },
      canyon: { name: 'Canyon Sunset', colors: ['#e07f33', '#b9621f', '#8c4a2f'] },
      summit: { name: 'Snowcone Swirl', colors: ['#4d9be6', '#3579c0', '#c9dcff'] },
      rocket: { name: 'Rocket Fuel', colors: ['#7453e6', '#5539c2', '#2b2560'] },
    },
    // The ids are the engine's three house cloths; Toon Town pours its own flavours into them.
    standard: {
      'Club Green': ['#37b264', '#27904d', '#f59e2e'],
      'Tournament Blue': ['#3693e8', '#2273c4', '#ff6b8b'],
      'Burgundy Lounge': ['#e85f9e', '#c44482', '#7b5cf0'],
    },
    overhead: { 'Club Green': '#37b264', 'Tournament Blue': '#3693e8', 'Burgundy Lounge': '#e85f9e' },
    // Snooker's reds need a cloth they stand out on: grape, not tomato.
    snooker: { colors: ['#7448c9', '#5a34a6', '#ffb52e'], overhead: '#7448c9', tint: '#7448c9' },
    venues: {
      // Boardwalk: sea-water cloths, sandy rails, bubbles for sights.
      sunnybay: { cloths: ['#27a9bd', '#3693e8', '#2fb586'], rails: ['#f5a23a', '#ff8f6b'], accent: '#fff3b0', motif: 'portholes', trim: '#ffffff' },
      // Treehouse: leafy cloths on chunky logs, banana-yellow gems.
      jungle: { cloths: ['#39ad50', '#6fb23c', '#289c82'], rails: ['#a0623a', '#c2763c'], accent: '#ffe066', motif: 'diamond', trim: '#ffd23f' },
      // Saloon: sunset cloths, red-rock rails, adobe bricks.
      canyon: { cloths: ['#e07f33', '#d2613f', '#cf9730'], rails: ['#8c4a2f', '#a8553a'], accent: '#ffe9b8', motif: 'bricks', trim: '#ffd9a0' },
      // Ski lodge: icy cloths, snowy rails, ski-track dashes.
      summit: { cloths: ['#4d9be6', '#737ff0', '#3fb4cc'], rails: ['#c9dcff', '#a9c1f7'], accent: '#3b5bdb', motif: 'dashes', trim: '#ffffff' },
      // Space station: cosmic cloths, midnight rails, star crowns.
      rocket: { cloths: ['#7453e6', '#4a66ee', '#b548cf'], rails: ['#2b2560', '#3a2f7d'], accent: '#ffd23f', motif: 'crown', trim: '#9df3ff' },
    },
    finalCloths: { sunnybay: '#8250d0', jungle: '#6947be', canyon: '#934bb9', summit: '#6356da' },
    championship: { colors: ['#5b3fd6', '#4329ad', '#241663'], gold: '#ffd23f', cushion: '#5a34a6', rail: '#241663', grandFinal: 'rocket' },
    challenges: {
      Rookie: { cloth: '#37b264', rail: '#f59e2e', accent: '#fff3b0', motif: 'diamond', trim: '#ffffff' },
      Pro: { cloth: '#3693e8', rail: '#ff6b8b', accent: '#ffffff', motif: 'bars', trim: '#ffe066' },
      Master: { cloth: '#8250d0', rail: '#2b2560', accent: '#ffd23f', motif: 'crown', trim: '#ffd23f' },
    },
    timed: { rail: '#d6336c', accent: '#ffe066', trim: '#ffffff' },
  },
  themes: [
    { value: 'ivory', name: 'Candy Pop' },
    { value: 'club', name: 'Starry Night' },
  ],
  chrome: '#4326b8',
  wording: {
    // Lobby
    'Setting the table': 'Shaking up the balls',
    'Choose your game': 'Pick your game!',
    'Climb five cities, take each champion\'s title and master every trick shot.': 'Bounce through five wacky towns, topple every champ and nail every trick shot!',
    'Computer Career': 'World Tour',
    'Beat nine rivals in each city, then take the title from its champion.': 'Beat nine rivals in every town, then knock its champ off the top spot!',
    'Online play': 'Online showdown',
    'Face real players in eight-ball and win a medal in every city.': 'Take on real players at eight-ball and grab a medal in every town!',
    'Earn up to three stars on skill shots and race the clock.': 'Grab up to three stars on trick shots and beat the buzzer!',
    'Training': 'Playground',
    'Practice shots or play the computer at any difficulty.': 'Mess about with shots or take on the computer, easy to fiendish.',
    '← Training': '← Playground',
    'Equipment shop': 'Cue shop',
    // Towns instead of cities
    '← Cities': '← Towns',
    'Return to cities': 'Return to towns',
    'Online city circuit': 'Online town tour',
    'Online city medals': 'Online town medals',
    'City title match': 'Town title match',
    'First win earns a city medal': 'First win earns a town medal',
    'CITY CIRCUIT': 'TOON TOUR',
    '{completed} of {total} cities completed. Win a match to complete a city.': '{completed} of {total} towns completed. Win a match to complete a town.',
    'City Final': 'Town Final',
    'City selection': 'Town selection',
    // Ranks
    'Club Player': 'Hotshot',
    'Contender': 'Trickster',
    'Professional': 'Superstar',
    'Champion': 'Legend',
    // Equipment and cloths
    'Carbon Black': 'Liquorice Stick',
    'Classic Maple': 'Honey Dipper',
    'Rosewood': 'Cherry Twist',
    'Club Green': 'Lime Soda',
    'Tournament Blue': 'Blue Raspberry',
    'Burgundy Lounge': 'Bubblegum',
    // Challenges named after club cities
    'Stockholm Run': 'Jungle Run',
    'Berlin Safety': 'Canyon Escape',
    // Table talk
    'WELCOME TO THE TABLE': 'HOWDY, PARTNER!',
    'Tap to start': 'Tap to play!',
    'Play again': 'Again! Again!',
  },
  // The town dresses up twice a year. Same towns, same progress; a costume, a greeting and a cloth.
  seasons: [
    {
      id: 'halloween', name: 'Spooky Season', from: [10, 10], until: [11, 2], base: 'club',
      wording: {
        'Choose your game': 'Pick your game... if you dare!',
        'Climb five cities, take each champion\'s title and master every trick shot.': 'Toon Town has gone spooky! Creep through five haunted towns and spook every champ.',
      },
      cloth: { id: 'Pumpkin Patch', colors: ['#d9701f', '#b05612', '#3a1d5c'] },
    },
    {
      id: 'winter', name: 'Winter Festival', from: [12, 1], until: [1, 6], base: 'ivory',
      wording: {
        'Choose your game': 'Pick your game! Brrr!',
        'Climb five cities, take each champion\'s title and master every trick shot.': 'Snow is falling on Toon Town! Slide through five frosty towns and topple every champ.',
      },
      cloth: { id: 'Frosted Mint', colors: ['#3fb59c', '#2b9078', '#cfe6ff'] },
    },
  ],
};
