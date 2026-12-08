// Pro Arena's illustrations: a broadcast title card for each stop on the tour. A skyline in slate,
// two spotlights, and the table waiting under them in the host city's colour.
// Loaded by home.ts only while Pro Arena is the world being played.
const card = (accent: string, cloth: string, skyline: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" preserveAspectRatio="xMidYMid slice">
  <rect width="640" height="280" fill="#0f1a2b"/>
  <path d="M0 0h250L130 280H0z" fill="#132238"/><path d="M400 0h36L316 280h-36z" fill="${accent}" opacity=".9"/><path d="M448 0h14L342 280h-14z" fill="${accent}" opacity=".45"/>
  <g fill="#263b59">${skyline}</g>
  <rect y="196" width="640" height="84" fill="#0a111c"/>
  <path d="M150 0 60 196h200zM490 0 380 196h200z" fill="#fff" opacity=".05"/>
  <path d="M176 236h288l34 44H142z" fill="#0b0d10"/><path d="M190 240h260l26 34H164z" fill="${cloth}"/>
  <circle cx="300" cy="256" r="7" fill="#f6f2e6"/><circle cx="350" cy="250" r="6" fill="${accent}"/><circle cx="366" cy="262" r="6" fill="#c8202f"/>
  <rect y="190" width="640" height="6" fill="${accent}"/>
</svg>`;

// Sheffield: steelworks chimneys and a theatre front.
const sheffield = card('#c9d3e0', '#1a8055',
  '<path d="M20 196v-70h26v70zM56 196V96h14v100zM80 196V70h12v126zM104 196v-56h60v56zM176 196v-90l40-26 40 26v90zM268 196v-44h70v44zM350 196V84h14v112zM376 196v-64h52v64zM440 196v-100h30v100zM482 196v-50h80v50zM574 196V110h40v86z"/><path d="M186 120h60v8h-60z" fill="#3a5478"/>');
// Manila: palms in front of the bay skyline and a setting sun.
const manila = card('#ffd866', '#1873be',
  '<circle cx="470" cy="140" r="50" fill="#3a5478"/><path d="M30 196v-60h40v60zM80 196V90h34v106zM124 196v-80h44v80zM180 196V60h30v136zM220 196v-96h50v96zM282 196v-50h60v50zM520 196v-70h36v70zM566 196V96h44v100z"/><path d="M380 196v-90M380 106q-40-20-60 6 34-10 60-6zM380 106q40-22 62 4-36-8-62-4zM380 106q-22-40-56-30 34 6 56 30zM380 106q24-40 58-28-34 4-58 28z" stroke="#263b59" stroke-width="6" fill="#263b59"/>');
// Doha: a dhow under sail before the curved towers of the bay.
const doha = card('#e8d2a8', '#8a3050',
  '<path d="M40 196v-50h50v50zM100 196q-6-90 20-130 26 40 20 130zM150 196v-70h40v70zM200 196q0-110 26-150 26 40 26 150zM262 196v-60h56v60zM330 196q-4-80 18-112 22 32 18 112zM560 196v-84h50v84z"/><path d="M430 190h120l-16 6H446zM490 190V80q50 40 56 96zM486 190v-96q-40 36-44 86z"/>');
// Shanghai: the tower of spheres and the bund behind it.
const shanghai = card('#ff8a7a', '#a02a3a',
  '<path d="M30 196v-80h36v80zM76 196V70h30v126zM116 196v-100h44v100zM172 196v-60h50v60zM450 196V50l20-20 20 20v146zM500 196v-110h36v110zM546 196V76h30v120zM586 196v-70h40v70z"/><path d="M300 196V40h8v156zM280 196l20-60h8l20 60z"/><circle cx="304" cy="132" r="22"/><circle cx="304" cy="76" r="14"/><circle cx="304" cy="40" r="6"/>');
// Las Vegas: a marquee star over the strip.
const vegas = card('#ffffff', '#1873be',
  '<path d="M20 196v-90h40v90zM70 196V66h36v130zM116 196v-70h50v70zM176 196V96l30-30 30 30v100zM246 196v-60h44v60zM440 196V56h30v140zM480 196v-100h44v100zM534 196V76h36v120zM580 196v-80h40v80z"/><path d="M340 196V96h8v100z"/><path d="m344 40 9 20 22 3-16 15 4 22-19-11-19 11 4-22-16-15 22-3z" fill="#3a5478"/><rect x="308" y="96" width="72" height="26" rx="4" fill="#3a5478"/>');

export const cityArt: Record<string, string> = { sheffield, manila, doha, shanghai, vegas };
/** The tour presents the club's gold trophies and medals: they are the ones already in the page's sprite. */
export const sprite = '';
