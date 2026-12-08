// Toon Town's illustrations: a postcard for each town, and its own set of emblems.
// Everything is flat paint inside one fat outline, never a gradient, so nothing needs an id.
// Loaded by home.ts only while Toon Town is the world being played.
const line = '#241663';
const scene = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" preserveAspectRatio="xMidYMid slice" stroke="${line}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const cloud = (x: number, y: number, size = 1) =>
  `<path transform="translate(${x} ${y}) scale(${size})" d="M0 30a22 22 0 0 1 40-12 18 18 0 0 1 34 10 14 14 0 0 1-4 28H8a14 14 0 0 1-8-26z" fill="#fff"/>`;
const starAt = (x: number, y: number, size = 1, fill = '#ffd23f') =>
  `<path transform="translate(${x} ${y}) scale(${size})" d="m0-14 4 9 10 1-7.4 7 2 10L0 8l-8.6 5 2-10-7.4-7 10-1z" fill="${fill}"/>`;

// Sunny Bay: a boardwalk beach with a striped parasol and a beach ball.
const sunnybay = scene(`
  <rect width="640" height="280" fill="#6fd3ff" stroke="none"/>
  <g stroke="none" fill="#8fdfff"><path d="M500 70 640 0v60zM500 70 640 110v50zM500 70 420 0h70zM500 70 340 40V0zM500 70 360 150v-50z"/></g>
  <circle cx="500" cy="70" r="42" fill="#ffd23f"/>
  ${cloud(60, 34, 1.1)}${cloud(250, 60, .8)}
  <path d="M-10 160h660v130H-10z" fill="#27a9bd"/>
  <path d="M-10 176q40-18 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0" fill="none" stroke="#fff" stroke-width="6"/>
  <path d="M-10 226q120-46 330-22t330-12v100H-10z" fill="#ffe08a"/>
  <path d="M126 250q10-80-6-124" fill="none" stroke-width="14" stroke="${line}"/><path d="M126 250q10-80-6-124" fill="none" stroke="#c2763c" stroke-width="7"/>
  <g fill="#39ad50"><path d="M120 126q-56-26-82 12 46-12 82-12z"/><path d="M120 126q60-30 88 8-48-10-88-8z"/><path d="M120 126q-30-52-74-40 44 8 74 40z"/><path d="M120 126q34-50 76-34-44 6-76 34z"/></g>
  <path d="M430 244 462 150" stroke-width="6"/><path d="M380 172q82-74 166 0z" fill="#ff5a6e"/><path d="M421 172q41-60 82 0z" fill="#fff"/>
  <circle cx="300" cy="238" r="26" fill="#fff"/><path d="M300 212a26 26 0 0 1 22 40q-18-22-22-40z" fill="#ff5a6e"/><path d="M300 212a26 26 0 0 0-22 40q18-22 22-40z" fill="#3693e8"/><path d="M278 252q22 18 44 0-22-12-44 0z" fill="#ffd23f"/>
  ${starAt(556, 232, 1.1, '#ff8f6b')}`);

// Jellybean Jungle: a treehouse among giant leaves, with jellybeans for fruit.
const jungle = scene(`
  <rect width="640" height="280" fill="#b9f27c" stroke="none"/>
  <path d="M-10 150q90-70 190-20t200-30 270 20v170H-10z" fill="#6fd35a"/>
  <path d="M-10 214q120-60 260-18t400-20v114H-10z" fill="#39ad50"/>
  <path d="M320 280V120" stroke-width="34" stroke="${line}"/><path d="M320 280V120" stroke="#a0623a" stroke-width="24"/>
  <g fill="#2f9a47"><ellipse cx="250" cy="96" rx="76" ry="46"/><ellipse cx="392" cy="92" rx="80" ry="48"/><ellipse cx="320" cy="56" rx="86" ry="50"/></g>
  <path d="M262 150h116v52H262z" fill="#ffd98a"/><path d="M250 152l70-46 70 46z" fill="#ff5a6e"/><path d="M306 202v-28h28v28z" fill="#7b4a2a"/><circle cx="286" cy="176" r="9" fill="#8fdcff"/><circle cx="354" cy="176" r="9" fill="#8fdcff"/>
  <path d="M378 202q30 40 26 78" fill="none" stroke-width="5"/><path d="M382 226h20M388 250h18" stroke-width="5"/>
  <g><ellipse cx="96" cy="226" rx="26" ry="16" fill="#ff5a6e" transform="rotate(-24 96 226)"/><ellipse cx="150" cy="248" rx="24" ry="15" fill="#ffd23f" transform="rotate(18 150 248)"/><ellipse cx="520" cy="238" rx="26" ry="16" fill="#9a5cf0" transform="rotate(20 520 238)"/><ellipse cx="572" cy="214" rx="22" ry="14" fill="#3693e8" transform="rotate(-30 572 214)"/><ellipse cx="470" cy="256" rx="22" ry="14" fill="#ff9233" transform="rotate(-12 470 256)"/></g>
  <g fill="#39ad50"><path d="M30 20q70 30 60 110-64-28-60-110z"/><path d="M610 10q-80 26-74 116 70-30 74-116z"/></g>
  <path d="M46 42q26 40 40 80M596 30q-30 40-56 86" fill="none" stroke-width="4"/>`);

// Cactus Canyon: red mesas at sunset and a cactus in a cowboy hat.
const canyon = scene(`
  <rect width="640" height="280" fill="#ffb25e" stroke="none"/>
  <g stroke="none" fill="#ffc47e"><path d="M150 96 0 30V0h60zM150 96 200 0h80zM150 96 420 0h110zM150 96 640 60v60zM150 96 0 150v-60z"/></g>
  <circle cx="150" cy="96" r="46" fill="#fff3b0"/>
  <path d="M330 220V104h60l14-22h70l12 22h50v116z" fill="#d2613f"/><path d="M330 138h196M330 172h196" fill="none" stroke-width="4" stroke="#a8553a"/>
  <path d="M10 226V150h40l10-18h50l10 18h30v76z" fill="#e07f33"/><path d="M10 180h140" fill="none" stroke-width="4" stroke="#b9621f"/>
  <path d="M-10 214q160-30 330-8t330-10v94H-10z" fill="#ffd98a"/>
  <path d="M250 280q30-40 70-58M290 280q20-30 50-46" fill="none" stroke="#e0a85a" stroke-width="6"/>
  <g fill="#39ad50"><path d="M214 250V150a22 22 0 0 1 44 0v100z"/><path d="M214 206h-22a16 16 0 0 1-16-16v-22a11 11 0 0 1 22 0v16h16z"/><path d="M258 190h20a16 16 0 0 0 16-16v-18a11 11 0 0 0-22 0v12h-14z"/></g>
  <path d="M196 134h80" stroke-width="7"/><path d="M214 134q0-34 22-34t22 34z" fill="#a0623a"/>
  <circle cx="226" cy="168" r="4" fill="${line}"/><circle cx="246" cy="168" r="4" fill="${line}"/><path d="M226 184q10 9 20 0" fill="none" stroke-width="4"/>
  <g fill="#2f9a47"><path d="M560 256v-56a14 14 0 0 1 28 0v56z"/></g>
  ${starAt(470, 250, 1.2)}${starAt(90, 252, .9, '#ff5a6e')}`);

// Snowcone Summit: mountains topped like ice-cream scoops, with a cherry on the tallest.
const summit = scene(`
  <rect width="640" height="280" fill="#bfe6ff" stroke="none"/>
  ${cloud(40, 30, 1)}${cloud(470, 44, 1.2)}
  <path d="M60 240 210 70l150 170z" fill="#737ff0"/><path d="M158 128 210 70l52 58q-18 18-34 0-18 20-36 2-16 16-34-2z" fill="#fff"/>
  <path d="M300 240 450 40l170 200z" fill="#4d9be6"/><path d="M386 126 450 40l72 86q-22 22-44 0-22 24-44 2-22 20-48-2z" fill="#ff8fc0"/>
  <circle cx="450" cy="34" r="16" fill="#ff4d5e"/><path d="M450 18q4-18 20-20" fill="none" stroke-width="4"/>
  <path d="M-10 226q150-40 330-12t330-16v92H-10z" fill="#fff"/>
  <g fill="#2f9a47"><path d="M96 250l32-74 32 74z"/><path d="M106 206l22-50 22 50z"/><path d="M530 258l28-66 28 66z"/><path d="M538 218l20-46 20 46z"/></g>
  <path d="M250 252q40-26 90-8" fill="none" stroke="#b9cdfa" stroke-width="6"/>
  <g fill="#fff" stroke-width="4"><circle cx="300" cy="236" r="20"/><circle cx="300" cy="206" r="14"/></g><circle cx="295" cy="203" r="2.5" fill="${line}"/><circle cx="305" cy="203" r="2.5" fill="${line}"/><path d="M300 208l12 4-12 3z" fill="#ff9233" stroke-width="3"/>
  <g stroke="#fff" stroke-width="4"><path d="M250 60v24M238 72h24M242 64l16 16M258 64l-16 16M590 130v20M580 140h20"/></g>`);

// Rocket City: a launch pad on the moon, a ringed planet and a rocket with a grin.
const rocket = scene(`
  <rect width="640" height="280" fill="#2b2560" stroke="none"/>
  <g stroke="none" fill="#fff"><circle cx="60" cy="40" r="3"/><circle cx="200" cy="24" r="2.5"/><circle cx="300" cy="84" r="3"/><circle cx="560" cy="34" r="3"/><circle cx="610" cy="150" r="2.5"/><circle cx="30" cy="150" r="2.5"/><circle cx="430" cy="20" r="2"/><circle cx="150" cy="110" r="2"/></g>
  ${starAt(110, 70, 1.1)}${starAt(520, 120, .8, '#9df3ff')}
  <circle cx="500" cy="80" r="44" fill="#ff8fc0"/><path d="M462 66q38 20 76-6M466 98q34 12 66-4" fill="none" stroke="#e85f9e" stroke-width="6"/><ellipse cx="500" cy="82" rx="76" ry="16" fill="none" stroke="#ffd23f" stroke-width="8" transform="rotate(-16 500 82)"/>
  <path d="M-10 230q160-50 330-18t330-22v100H-10z" fill="#7453e6"/>
  <g fill="#5539c2"><ellipse cx="110" cy="250" rx="34" ry="10"/><ellipse cx="540" cy="244" rx="28" ry="9"/><ellipse cx="400" cy="262" rx="20" ry="7"/></g>
  <g transform="rotate(-14 280 150)">
    <path d="M250 218l-34 34 44-10zM310 218l34 34-44-10z" fill="#ff4d5e"/>
    <path d="M280 40q44 50 34 180h-68q-10-130 34-180z" fill="#fff"/><path d="M280 40q22 24 30 62h-60q8-38 30-62z" fill="#ff4d5e"/>
    <circle cx="280" cy="140" r="22" fill="#8fdcff"/><circle cx="273" cy="137" r="3" fill="${line}"/><circle cx="287" cy="137" r="3" fill="${line}"/><path d="M272 148q8 7 16 0" fill="none" stroke-width="3.5"/>
    <path d="M262 222q18 50 18 50t18-50z" fill="#ffd23f"/><path d="M272 222q8 26 8 26t8-26z" fill="#ff9233" stroke-width="3"/>
  </g>`);

export const cityArt: Record<string, string> = { sunnybay, jungle, canyon, summit, rocket };

// Emblems. Each replaces the club's symbol of the same id, so every screen that draws a star,
// a coin or a trophy draws Toon Town's without knowing which world it is in.
const o = `stroke="${line}" stroke-linejoin="round" stroke-linecap="round"`;
const gold = '#ffd23f';
const trophy = `<path d="M26 22H12v8a16 16 0 0 0 16 16M70 22h14v8a16 16 0 0 1-16 16" fill="none" ${o} stroke-width="7"/>
  <path d="M42 56h12v14l8 8H34l8-8z" fill="#ff9233" ${o} stroke-width="5"/>
  <path d="M24 10h48v24a24 24 0 0 1-48 0z" fill="${gold}" ${o} stroke-width="5"/>
  <path d="M33 18v14a15 15 0 0 0 5 11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
  <use href="#p-star" fill="#fff" ${o} stroke-width="2" transform="translate(50 32) scale(.9) translate(-12 -12.3)"/>
  <rect x="24" y="78" width="48" height="12" rx="5" fill="#ff5a8a" ${o} stroke-width="5"/>`;
export const sprite = `
  <symbol id="a-star" viewBox="0 0 24 24"><use href="#p-star" fill="${gold}" ${o} stroke-width="1.9"/><path d="M8.2 10.6l1.6-3.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></symbol>
  <symbol id="a-star-off" viewBox="0 0 24 24"><use href="#p-star" fill="${line}" fill-opacity=".14" stroke="${line}" stroke-opacity=".5" stroke-width="1.9" stroke-linejoin="round" stroke-dasharray="2.4 2.2"/></symbol>
  <symbol id="a-coin" viewBox="0 0 24 24"><circle cx="12" cy="13.2" r="9.4" fill="${line}"/><circle cx="12" cy="11.4" r="9.4" fill="${gold}" ${o} stroke-width="1.9"/><use href="#p-star" fill="#ff9233" ${o} stroke-width="1.6" transform="translate(12 11.6) scale(.42) translate(-12 -12.3)"/><path d="M6.2 8.2a7 7 0 0 1 4-3.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></symbol>
  <symbol id="a-crown" viewBox="0 0 48 34"><path d="M6 29 3 9l12 9L24 3l9 15 12-9-3 20z" fill="${gold}" ${o} stroke-width="3"/><circle cx="24" cy="23" r="3" fill="#ff4d5e" ${o} stroke-width="2"/><circle cx="13.5" cy="24" r="2.2" fill="#3693e8" ${o} stroke-width="1.8"/><circle cx="34.5" cy="24" r="2.2" fill="#3693e8" ${o} stroke-width="1.8"/></symbol>
  <symbol id="a-trophy" viewBox="0 0 96 96">${trophy}</symbol>
  <symbol id="a-medal" viewBox="0 0 48 64"><path d="M10 3h12l6 22H16z" fill="#ff4d5e" ${o} stroke-width="3"/><path d="M38 3H26l-6 22h12z" fill="#3693e8" ${o} stroke-width="3"/><circle cx="24" cy="42" r="17" fill="${gold}" ${o} stroke-width="3.5"/><use href="#p-star" fill="#fff" ${o} stroke-width="1.8" transform="translate(24 42.2) scale(.8) translate(-12 -12.3)"/></symbol>
  <symbol id="a-lock" viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="${line}" stroke-width="4.4" stroke-linecap="round"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="#d9d2ff" stroke-width="1.8" stroke-linecap="round"/><rect x="4.5" y="10.5" width="15" height="11" rx="3.4" fill="${gold}" ${o} stroke-width="1.9"/><circle cx="12" cy="15.4" r="1.7" fill="${line}"/><path d="M12 15.6v3" stroke="${line}" stroke-width="1.6" stroke-linecap="round"/></symbol>
  <symbol id="a-mode-career" viewBox="0 0 120 120"><g transform="translate(12 14)">${trophy}</g><use href="#a-star" x="4" y="10" width="26" height="26"/><use href="#a-star" x="92" y="14" width="22" height="22"/><circle cx="50" cy="52" r="2.6" fill="${line}"/><circle cx="70" cy="52" r="2.6" fill="${line}"/><path d="M52 60q8 7 16 0" fill="none" ${o} stroke-width="3"/></symbol>
  <symbol id="a-mode-online" viewBox="0 0 120 120"><circle cx="38" cy="70" r="28" fill="#ff4d5e" ${o} stroke-width="5"/><circle cx="84" cy="70" r="28" fill="#3693e8" ${o} stroke-width="5"/><g fill="#fff"><ellipse cx="32" cy="66" rx="4.4" ry="6"/><ellipse cx="46" cy="66" rx="4.4" ry="6"/><ellipse cx="76" cy="66" rx="4.4" ry="6"/><ellipse cx="90" cy="66" rx="4.4" ry="6"/></g><g fill="${line}"><circle cx="34" cy="67" r="2.3"/><circle cx="48" cy="67" r="2.3"/><circle cx="74" cy="67" r="2.3"/><circle cx="88" cy="67" r="2.3"/></g><path d="M32 80q7 6 14 0M76 80q7 6 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M66 8 50 36h12l-6 22 20-30H63z" fill="${gold}" ${o} stroke-width="4"/></symbol>
  <symbol id="a-mode-training" viewBox="0 0 120 120"><path d="M10 112 50 72" fill="none" ${o} stroke-width="13"/><path d="M10 112 44 78" fill="none" stroke="#ff9233" stroke-width="6" stroke-linecap="round"/><path d="M74 48 100 22" fill="none" stroke="${line}" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/><circle cx="60" cy="62" r="24" fill="#fffdf5" ${o} stroke-width="5"/><ellipse cx="53" cy="58" rx="3.6" ry="5" fill="${line}"/><ellipse cx="67" cy="58" rx="3.6" ry="5" fill="${line}"/><path d="M53 70q7 6 14 0" fill="none" ${o} stroke-width="3.5"/><circle cx="102" cy="18" r="11" fill="#33255c" ${o} stroke-width="4"/><use href="#a-star" x="82" y="82" width="30" height="30"/></symbol>
  <symbol id="a-mode-challenges" viewBox="0 0 120 120"><circle cx="60" cy="66" r="46" fill="#fff" ${o} stroke-width="5"/><circle cx="60" cy="66" r="32" fill="#ff4d5e" ${o} stroke-width="4"/><circle cx="60" cy="66" r="18" fill="#fff" ${o} stroke-width="4"/><circle cx="60" cy="66" r="7" fill="${gold}" ${o} stroke-width="3"/><path d="M60 66 104 22" fill="none" ${o} stroke-width="8"/><path d="M60 66 100 26" fill="none" stroke="#3693e8" stroke-width="3.5" stroke-linecap="round"/><path d="M96 14l12 2-2 12z" fill="${gold}" ${o} stroke-width="3"/><use href="#a-star" x="4" y="6" width="28" height="28"/></symbol>`;
