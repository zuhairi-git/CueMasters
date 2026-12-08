// The Grand Club's illustrations: an evening skyline for each of its five capitals.
// Loaded by home.ts only while the club is the world being played.
import helsinki from './helsinki-harbor.svg?raw';
import stockholm from './stockholm-skyline.svg?raw';
import copenhagen from './copenhagen-skyline.svg?raw';
import berlin from './berlin-skyline.svg?raw';
import london from './london-skyline.svg?raw';

export const cityArt: Record<string, string> = { helsinki, stockholm, copenhagen, berlin, london };
/** The club's emblems are the ones already in the page's sprite. */
export const sprite = '';
