import { createHash } from 'node:crypto';

// The house players who keep online tables busy. Every server builds the same roster from the
// same seed, so a bot keeps its name, face, personality and ID across restarts and deploys.

export const botCount = 1000;
// Mirrors src/avatar-art.ts: portraits are "member-<1..24>-tone-<1..6>". The first twenty members were there when the
// house players got their faces; every sixth player wears one of those who joined later, and nobody else changed.
const firstMembers = 20, memberCount = 24;
const toneCount = 6;

const firstNames = [
  'Mika', 'Aino', 'Lauri', 'Elina', 'Juho', 'Sanna', 'Ville', 'Noora', 'Oskar', 'Freja', 'Linnea', 'Emil', 'Astrid', 'Henrik',
  'Ingrid', 'Magnus', 'Sigrid', 'Nils', 'Karin', 'Leif', 'Maja', 'Jonas', 'Greta', 'Felix', 'Lena', 'Lukas', 'Hanna', 'Moritz',
  'Clara', 'Tobias', 'Oliver', 'Amelia', 'Harry', 'Isla', 'Jack', 'Poppy', 'George', 'Ruby', 'Callum', 'Niamh', 'Declan', 'Siobhan',
  'Marco', 'Giulia', 'Luca', 'Chiara', 'Mateo', 'Lucia', 'Diego', 'Carmen', 'Pablo', 'Ines', 'Joao', 'Beatriz', 'Tiago', 'Camille',
  'Louis', 'Chloe', 'Hugo', 'Manon', 'Piotr', 'Zofia', 'Kacper', 'Ola', 'Tomas', 'Eva', 'Andrei', 'Ioana', 'Dimitri', 'Elena',
  'Yusuf', 'Elif', 'Omar', 'Layla', 'Karim', 'Amira', 'Tariq', 'Noor', 'Ali', 'Zara', 'Arjun', 'Priya', 'Rahul', 'Ananya',
  'Vikram', 'Meera', 'Kenji', 'Yuki', 'Haruto', 'Sakura', 'Min-jun', 'Ji-woo', 'Wei', 'Mei', 'Jun', 'Lin', 'Thanh', 'Linh',
  'Kwame', 'Ama', 'Tunde', 'Ngozi', 'Sipho', 'Thandi', 'Kofi', 'Zuri', 'Malik', 'Imani', 'Andre', 'Keisha', 'Marcus', 'Jasmine',
  'Tyler', 'Madison', 'Ethan', 'Ava', 'Logan', 'Harper', 'Mason', 'Riley', 'Lucas', 'Sofia', 'Gabriel', 'Valentina', 'Rafael',
  'Isabela', 'Santiago', 'Camila', 'Nikolai', 'Anya', 'Sven', 'Tove', 'Bjorn', 'Liv', 'Aleksi', 'Venla', 'Eetu', 'Iida', 'Kai',
];
const surnames = [
  'Virtanen', 'Korhonen', 'Nieminen', 'Laine', 'Heikkinen', 'Lindqvist', 'Berg', 'Holm', 'Dahl', 'Nyberg', 'Andersson', 'Larsen',
  'Jensen', 'Nielsen', 'Hansen', 'Schmidt', 'Weber', 'Fischer', 'Becker', 'Wagner', 'Hoffmann', 'Clarke', 'Hughes', 'Walsh',
  'Murphy', 'Kelly', 'Byrne', 'Evans', 'Price', 'Morgan', 'Rossi', 'Ricci', 'Moretti', 'Romano', 'Garcia', 'Lopez', 'Moreno',
  'Navarro', 'Silva', 'Costa', 'Pereira', 'Dubois', 'Laurent', 'Moreau', 'Nowak', 'Kowalski', 'Wojcik', 'Novak', 'Horvat',
  'Popescu', 'Ionescu', 'Petrov', 'Ivanova', 'Yilmaz', 'Demir', 'Kaya', 'Haddad', 'Mansour', 'Khalil', 'Rahman', 'Hussain',
  'Khan', 'Sharma', 'Patel', 'Iyer', 'Reddy', 'Tanaka', 'Sato', 'Suzuki', 'Kim', 'Park', 'Lee', 'Chen', 'Wang', 'Liu', 'Nguyen',
  'Tran', 'Mensah', 'Owusu', 'Adeyemi', 'Okafor', 'Ndlovu', 'Dlamini', 'Johnson', 'Williams', 'Brooks', 'Carter', 'Reyes',
  'Santos', 'Oliveira', 'Fernandez', 'Volkov', 'Sorensen', 'Eriksen', 'Makela', 'Salo', 'Koskinen', 'OBrien', 'Fraser',
];
const handleWords = [
  'Cue', 'Chalk', 'Rail', 'Pocket', 'Break', 'Spin', 'Bank', 'Kiss', 'Cushion', 'Felt', 'Corner', 'Side', 'Eight', 'Nine',
  'Black', 'Stripe', 'Solid', 'Double', 'Cannon', 'Masse', 'Screw', 'Stun', 'Draw', 'Follow', 'Rack', 'Table', 'Baize', 'Clutch',
];
const handleNouns = [
  'King', 'Queen', 'Shark', 'Wizard', 'Hustler', 'Ninja', 'Boss', 'Fox', 'Wolf', 'Tiger', 'Falcon', 'Ghost', 'Legend', 'Pilot',
  'Baron', 'Duke', 'Rider', 'Smith', 'Machine', 'Monk', 'Viper', 'Rocket', 'Comet', 'Dragon', 'Bandit', 'Sniper', 'Doctor', 'Chief',
];
const nicknames = [
  'Ace', 'Slick', 'Lefty', 'Doc', 'Smokey', 'Tex', 'Red', 'Blue', 'Lucky', 'Ice', 'Flash', 'Kid', 'Sarge', 'Rook', 'Fats',
  'Ghost', 'Spider', 'Professor', 'Duchess', 'Captain', 'Maverick', 'Bones', 'Cookie', 'Pepper', 'Sunny', 'Shadow', 'Whisper',
];

/**
 * Personalities. They change how a bot plays a shot (online, its opponent's device plays it for it)
 * and how swingy its results are when bots play each other.
 * - power: multiplies shot power; aim: multiplies the aim error of its skill level;
 * - tempo: seconds it studies the table before a shot; volatility: spread of its league form.
 */
export const styles = {
  sharpshooter: { label: 'Sharpshooter', bio: 'Goes for every pot and rarely misses a straight one.', power: 1, aim: 0.7, tempo: 1.1, volatility: 0.8 },
  tactician: { label: 'Tactician', bio: 'Patient. Plays the safe shot and waits for your mistake.', power: 0.9, aim: 0.9, tempo: 2.4, volatility: 0.6 },
  powerhouse: { label: 'Powerhouse', bio: 'Hits every ball as hard as the table allows.', power: 1.18, aim: 1.15, tempo: 0.7, volatility: 1.3 },
  steady: { label: 'Steady Eddie', bio: 'Never flashy, never rattled. Same rhythm every shot.', power: 1, aim: 1, tempo: 1.5, volatility: 0.5 },
  gambler: { label: 'Gambler', bio: 'Loves the long pot and the risky double.', power: 1.08, aim: 1.25, tempo: 0.9, volatility: 1.6 },
  showman: { label: 'Showman', bio: 'Plays to the crowd. Fast, loud and fun to watch.', power: 1.1, aim: 1.05, tempo: 0.6, volatility: 1.2 },
  rookie: { label: 'Rookie', bio: 'New to the club and still learning the angles.', power: 0.95, aim: 1.35, tempo: 1.8, volatility: 1.1 },
  veteran: { label: 'Veteran', bio: 'Has seen every rack twice. Reads the table like a book.', power: 0.97, aim: 0.85, tempo: 2, volatility: 0.55 },
};
export const styleIds = Object.keys(styles);
export const difficultyNames = ['Beginner', 'Easy', 'Medium', 'Hard', 'Expert'];

// A small seeded generator, so the roster never changes between runs.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6d2b79f5 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const pick = (random, list) => list[Math.floor(random() * list.length)];

function nameFor(random) {
  const first = pick(random, firstNames), last = pick(random, surnames);
  const number = String(Math.floor(random() * 99) + 1);
  switch (Math.floor(random() * 9)) {
    case 0: case 1: case 2: return first + ' ' + last;
    case 3: return first + ' ' + last[0] + '.';
    case 4: return pick(random, handleWords) + pick(random, handleNouns) + (random() < 0.5 ? number : '');
    case 5: return first.toLowerCase().replace(/[^a-z]/g, '') + '_' + pick(random, handleWords).toLowerCase() + (random() < 0.4 ? number : '');
    case 6: return '"' + pick(random, nicknames) + '" ' + last;
    case 7: return first + pick(random, ['8', '9', '147', 'Cue', 'Pool', '_8ball', 'Shot']);
    default: return pick(random, nicknames) + ' ' + first;
  }
}

// Skill is a bell curve: most bots are club players, few are beginners or experts.
function skillFor(random) {
  const bell = (random() + random() + random()) / 3;
  return Math.min(0.99, Math.max(0.02, bell * 1.1 - 0.05));
}

/** The level the computer opponent plays at for this skill (0 Beginner … 4 Expert). */
export const difficultyFor = skill => Math.min(4, Math.max(0, Math.floor(skill * 5)));

export function createRoster(count = botCount, seed = 0xC0E8) {
  const random = seededRandom(seed);
  const used = new Set();
  const bots = [];
  for (let index = 0; bots.length < count; index++) {
    let name = nameFor(random).slice(0, 24);
    if (used.has(name.toLowerCase())) name = (name.slice(0, 21) + ' ' + (index % 97 + 2)).slice(0, 24);
    if (used.has(name.toLowerCase())) continue;
    used.add(name.toLowerCase());
    const skill = skillFor(random);
    const style = pick(random, styleIds);
    const place = bots.length, usual = Math.floor(random() * firstMembers) + 1;
    const member = place % 6 === 5 ? firstMembers + 1 + Math.floor(place / 6) % (memberCount - firstMembers) : usual;
    const tone = Math.floor(random() * toneCount) + 1;
    const id = createHash('sha256').update('cue-master-house-player-' + seed + '-' + index).digest('hex').slice(0, 12).toUpperCase();
    bots.push({
      id, name, skill, style,
      avatar: 'member-' + member + '-tone-' + tone,
      difficulty: difficultyFor(skill),
      // Activity: how often a bot sits down at a table when the league runs a round.
      activity: 0.3 + random() * 0.7,
    });
  }
  return bots;
}

/** What the opponent's device needs to play a bot's shots for it. */
export function autopilotFor(bot) {
  const style = styles[bot.style];
  return { difficulty: difficultyNames[bot.difficulty], style: bot.style, power: style.power, aim: style.aim, tempo: style.tempo };
}
