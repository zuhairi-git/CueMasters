// Neon Arcade's illustrations: each district as a quiet line drawing in dusty neon on charcoal,
// and a set of hairline emblems. Thin strokes and flat fills only: nothing glows or flashes.
// Loaded by home.ts only while Neon Arcade is the world being played.
import { emblems } from './art-emblems';

const cyan = '#7fd3e3', pink = '#e79ac6', amber = '#f2c879', green = '#9be3b4', violet = '#c3b6ff';
const night = '#0d0f1c', body = '#171b2e';
// Every postcard shares a horizon and a floor grid running to it.
const scene = (drawing: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" preserveAspectRatio="xMidYMid slice" fill="none" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
  <rect width="640" height="280" fill="${night}"/><rect y="204" width="640" height="76" fill="#12162a"/>
  <path d="M0 204h640M0 224h640M0 250h640M320 204-120 280M320 204 80 280M320 204 240 280M320 204 400 280M320 204 560 280M320 204 760 280" stroke="#2a3254" stroke-width="1.5"/>
  <g fill="#3a4470" stroke="none"><circle cx="70" cy="40" r="2"/><circle cx="190" cy="70" r="1.5"/><circle cx="560" cy="50" r="2"/><circle cx="470" cy="24" r="1.5"/><circle cx="300" cy="30" r="1.5"/></g>${drawing}</svg>`;

const pier = scene(`
  <circle cx="200" cy="116" r="78" stroke="${cyan}"/><circle cx="200" cy="116" r="10" fill="${body}" stroke="${cyan}"/>
  <path d="M200 38v156M122 116h156M145 61l110 110M255 61 145 171" stroke="${cyan}" stroke-width="2"/>
  <g fill="${body}" stroke="${pink}"><rect x="190" y="26" width="20" height="14" rx="4"/><rect x="268" y="109" width="20" height="14" rx="4"/><rect x="112" y="109" width="20" height="14" rx="4"/><rect x="245" y="50" width="20" height="14" rx="4"/><rect x="135" y="50" width="20" height="14" rx="4"/></g>
  <path d="M168 204 200 116l32 88" stroke="${cyan}"/>
  <path d="M60 204h520M100 204v40M220 204v40M340 204v40M460 204v40M560 204v40" stroke="${amber}" stroke-width="2.5"/>
  <circle cx="500" cy="70" r="26" fill="${body}" stroke="${amber}"/>
  <path d="M380 180q20-12 40 0t40 0 40 0M400 160q16-10 32 0t32 0" stroke="${pink}" stroke-width="2"/>`);

const cassette = scene(`
  <rect x="150" y="70" width="340" height="150" rx="16" fill="${body}" stroke="${pink}"/>
  <rect x="196" y="100" width="248" height="70" rx="10" stroke="${pink}" stroke-width="2"/>
  <circle cx="254" cy="135" r="22" stroke="${cyan}"/><circle cx="386" cy="135" r="22" stroke="${cyan}"/>
  <path d="M254 121v28M242 128l24 14M266 128l-24 14M386 121v28M374 128l24 14M398 128l-24 14" stroke="${cyan}" stroke-width="2"/>
  <path d="M276 135h88" stroke="${amber}" stroke-width="2"/>
  <path d="M214 220l16-30h180l16 30" stroke="${pink}" stroke-width="2"/>
  <circle cx="176" cy="92" r="4" fill="${pink}" stroke="none"/><circle cx="464" cy="92" r="4" fill="${pink}" stroke="none"/>
  <path d="M70 150v-50l30-8v50M70 150a10 8 0 1 1-20 0 10 8 0 0 1 20 0M100 142a10 8 0 1 1-20 0 10 8 0 0 1 20 0" stroke="${amber}" stroke-width="2.5"/>
  <path d="M560 120V76l26 10M560 120a10 8 0 1 1-20 0 10 8 0 0 1 20 0" stroke="${violet}" stroke-width="2.5"/>`);

const lanes = scene(`
  <path d="M320 204 150 280M320 204 490 280M320 204 250 280M320 204 390 280" stroke="${green}" stroke-width="2"/>
  <g fill="${body}" stroke="${cyan}"><path d="M292 190q-10-26 0-44-6-18 6-22 12 4 6 22 10 18 0 44z"/><path d="M336 190q-10-26 0-44-6-18 6-22 12 4 6 22 10 18 0 44z"/><path d="M314 176q-10-26 0-44-6-18 6-22 12 4 6 22 10 18 0 44z"/></g>
  <path d="M294 150h12M338 150h12M316 136h12" stroke="${pink}" stroke-width="2.5"/>
  <circle cx="130" cy="216" r="34" fill="${body}" stroke="${pink}"/><circle cx="120" cy="204" r="4" fill="${pink}" stroke="none"/><circle cx="136" cy="200" r="4" fill="${pink}" stroke="none"/><circle cx="132" cy="216" r="4" fill="${pink}" stroke="none"/>
  <path d="M40 60 600 150M600 60 40 150M320 30v70" stroke="${green}" stroke-width="1.5" stroke-opacity=".6"/>
  <rect x="470" y="170" width="110" height="34" rx="6" fill="${body}" stroke="${amber}"/><path d="M486 187h20M516 187h20M546 187h20" stroke="${amber}" stroke-width="2.5"/>`);

const heights = scene(`
  <g fill="${body}" stroke="${cyan}"><path d="M70 204V120h50v84zM130 204V86h44v118zM186 204V140h40v64zM420 204V100h52v104zM484 204V132h40v72zM536 204V112h48v92z"/></g>
  <path d="M250 204V60h140v144z" fill="${body}" stroke="${violet}"/><path d="M320 60V30M300 30h40" stroke="${violet}"/>
  <g stroke="${violet}" stroke-width="2" stroke-opacity=".7"><path d="M270 90h100M270 116h100M270 142h100M270 168h100"/></g>
  <g stroke="${cyan}" stroke-width="2" stroke-opacity=".6"><path d="M84 140h22M84 160h22M140 110h24M140 136h24M140 162h24M434 124h24M434 150h24M548 134h24M548 160h24"/></g>
  <path d="M320 4l22 18-22 18-22-18z" fill="${body}" stroke="${pink}"/><path d="M298 22h44M320 4v36" stroke="${pink}" stroke-width="1.5"/>
  <path d="M276 52q44 14 88 0" stroke="${pink}" stroke-width="1.5" stroke-opacity=".6"/>`);

const mainframe = scene(`
  <path d="M260 204V44h120v160z" fill="${body}" stroke="${amber}"/>
  <g fill="${amber}" stroke="none"><circle cx="286" cy="70" r="4"/><circle cx="306" cy="70" r="4"/><circle cx="286" cy="100" r="4"/><circle cx="326" cy="100" r="4"/><circle cx="306" cy="130" r="4"/><circle cx="346" cy="130" r="4"/><circle cx="286" cy="160" r="4"/></g>
  <g fill="${cyan}" stroke="none"><circle cx="326" cy="70" r="4"/><circle cx="346" cy="100" r="4"/><circle cx="286" cy="130" r="4"/><circle cx="326" cy="160" r="4"/></g>
  <path d="M278 85h84M278 115h84M278 145h84M278 175h84" stroke="${amber}" stroke-width="1.5" stroke-opacity=".5"/>
  <path d="M190 204a130 130 0 0 1 260 0M140 204a180 180 0 0 1 360 0" stroke="${violet}" stroke-width="2" stroke-opacity=".6"/>
  <g fill="${body}" stroke="${cyan}"><path d="M110 204v-60h56v60zM474 204v-60h56v60z"/></g>
  <path d="M122 160h32M122 176h32M486 160h32M486 176h32" stroke="${cyan}" stroke-width="2"/>
  <path d="M166 174h94M380 174h94" stroke="${pink}" stroke-width="2"/>`);

export const cityArt: Record<string, string> = { pier, cassette, lanes, heights, mainframe };

// Hairline emblems in dusty amber, pink and blue. No faces here: this world is cool, not cute.
export const sprite = emblems({
  line: '#bfeaf2', weight: .55, gold: amber, warm: '#e8955a', hot: '#e0606c', pink, cool: '#5b8fe0', paper: '#eef2f8', dark: '#141826', faces: false,
});
