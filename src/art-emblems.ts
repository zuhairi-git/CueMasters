// Flat emblems for a world's sprite: stars, coins, trophies and the four mode badges, drawn in the
// world's own colours and line weight. Each symbol replaces the club's symbol of the same id, so every
// screen that draws a star or a trophy draws this world's without knowing which world it is in.
export interface EmblemPalette {
  line: string;
  /** 1 is Toon Town's fat marker; a hairline world uses about half. */
  weight: number;
  gold: string; warm: string; hot: string; pink: string; cool: string; paper: string; dark: string;
  /** Toon Town's emblems have faces. */
  faces: boolean;
}

export function emblems(p: EmblemPalette) {
  const w = (width: number) => +(width * p.weight).toFixed(2);
  const o = (width: number) => `stroke="${p.line}" stroke-width="${w(width)}" stroke-linejoin="round" stroke-linecap="round"`;
  const face = (markup: string) => p.faces ? markup : '';
  const trophy = `<path d="M26 22H12v8a16 16 0 0 0 16 16M70 22h14v8a16 16 0 0 1-16 16" fill="none" ${o(7)}/>
  <path d="M42 56h12v14l8 8H34l8-8z" fill="${p.warm}" ${o(5)}/>
  <path d="M24 10h48v24a24 24 0 0 1-48 0z" fill="${p.gold}" ${o(5)}/>
  <path d="M33 18v14a15 15 0 0 0 5 11" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="${w(5)}" stroke-linecap="round"/>
  <use href="#p-star" fill="${p.paper}" ${o(2)} transform="translate(50 32) scale(.9) translate(-12 -12.3)"/>
  <rect x="24" y="78" width="48" height="12" rx="5" fill="${p.pink}" ${o(5)}/>`;
  return `
  <symbol id="a-star" viewBox="0 0 24 24"><use href="#p-star" fill="${p.gold}" ${o(1.9)}/><path d="M8.2 10.6l1.6-3.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></symbol>
  <symbol id="a-star-off" viewBox="0 0 24 24"><use href="#p-star" fill="${p.line}" fill-opacity=".14" stroke="${p.line}" stroke-opacity=".5" stroke-width="${w(1.9)}" stroke-linejoin="round" stroke-dasharray="2.4 2.2"/></symbol>
  <symbol id="a-coin" viewBox="0 0 24 24"><circle cx="12" cy="13.2" r="9.4" fill="${p.dark}"/><circle cx="12" cy="11.4" r="9.4" fill="${p.gold}" ${o(1.9)}/><use href="#p-star" fill="${p.warm}" ${o(1.6)} transform="translate(12 11.6) scale(.42) translate(-12 -12.3)"/><path d="M6.2 8.2a7 7 0 0 1 4-3.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></symbol>
  <symbol id="a-crown" viewBox="0 0 48 34"><path d="M6 29 3 9l12 9L24 3l9 15 12-9-3 20z" fill="${p.gold}" ${o(3)}/><circle cx="24" cy="23" r="3" fill="${p.hot}" ${o(2)}/><circle cx="13.5" cy="24" r="2.2" fill="${p.cool}" ${o(1.8)}/><circle cx="34.5" cy="24" r="2.2" fill="${p.cool}" ${o(1.8)}/></symbol>
  <symbol id="a-trophy" viewBox="0 0 96 96">${trophy}</symbol>
  <symbol id="a-medal" viewBox="0 0 48 64"><path d="M10 3h12l6 22H16z" fill="${p.hot}" ${o(3)}/><path d="M38 3H26l-6 22h12z" fill="${p.cool}" ${o(3)}/><circle cx="24" cy="42" r="17" fill="${p.gold}" ${o(3.5)}/><use href="#p-star" fill="${p.paper}" ${o(1.8)} transform="translate(24 42.2) scale(.8) translate(-12 -12.3)"/></symbol>
  <symbol id="a-lock" viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="${p.line}" stroke-width="${w(4.4)}" stroke-linecap="round"/><rect x="4.5" y="10.5" width="15" height="11" rx="3.4" fill="${p.gold}" ${o(1.9)}/><circle cx="12" cy="15.4" r="1.7" fill="${p.dark}"/><path d="M12 15.6v3" stroke="${p.dark}" stroke-width="1.6" stroke-linecap="round"/></symbol>
  <symbol id="a-mode-career" viewBox="0 0 120 120"><g transform="translate(12 14)">${trophy}</g><use href="#a-star" x="4" y="10" width="26" height="26"/><use href="#a-star" x="92" y="14" width="22" height="22"/>${face(`<circle cx="50" cy="52" r="2.6" fill="${p.line}"/><circle cx="70" cy="52" r="2.6" fill="${p.line}"/><path d="M52 60q8 7 16 0" fill="none" ${o(3)}/>`)}</symbol>
  <symbol id="a-mode-online" viewBox="0 0 120 120"><circle cx="38" cy="70" r="28" fill="${p.hot}" ${o(5)}/><circle cx="84" cy="70" r="28" fill="${p.cool}" ${o(5)}/>${p.faces
    ? `<g fill="#fff"><ellipse cx="32" cy="66" rx="4.4" ry="6"/><ellipse cx="46" cy="66" rx="4.4" ry="6"/><ellipse cx="76" cy="66" rx="4.4" ry="6"/><ellipse cx="90" cy="66" rx="4.4" ry="6"/></g><g fill="${p.line}"><circle cx="34" cy="67" r="2.3"/><circle cx="48" cy="67" r="2.3"/><circle cx="74" cy="67" r="2.3"/><circle cx="88" cy="67" r="2.3"/></g><path d="M32 80q7 6 14 0M76 80q7 6 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
    : `<circle cx="38" cy="70" r="11" fill="${p.paper}" ${o(3)}/><circle cx="84" cy="70" r="11" fill="${p.paper}" ${o(3)}/><path d="M24 54a20 20 0 0 1 12-10M70 54a20 20 0 0 1 12-10" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>`}<path d="M66 8 50 36h12l-6 22 20-30H63z" fill="${p.gold}" ${o(4)}/></symbol>
  <symbol id="a-mode-training" viewBox="0 0 120 120"><path d="M10 112 50 72" fill="none" ${o(13)}/><path d="M10 112 44 78" fill="none" stroke="${p.warm}" stroke-width="6" stroke-linecap="round"/><path d="M74 48 100 22" fill="none" stroke="${p.line}" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/><circle cx="60" cy="62" r="24" fill="${p.paper}" ${o(5)}/>${p.faces
    ? `<ellipse cx="53" cy="58" rx="3.6" ry="5" fill="${p.line}"/><ellipse cx="67" cy="58" rx="3.6" ry="5" fill="${p.line}"/><path d="M53 70q7 6 14 0" fill="none" ${o(3.5)}/>`
    : `<path d="M46 52a18 18 0 0 1 11-9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="64" cy="66" r="3" fill="${p.hot}"/>`}<circle cx="102" cy="18" r="11" fill="${p.dark}" ${o(4)}/><use href="#a-star" x="82" y="82" width="30" height="30"/></symbol>
  <symbol id="a-mode-challenges" viewBox="0 0 120 120"><circle cx="60" cy="66" r="46" fill="${p.paper}" ${o(5)}/><circle cx="60" cy="66" r="32" fill="${p.hot}" ${o(4)}/><circle cx="60" cy="66" r="18" fill="${p.paper}" ${o(4)}/><circle cx="60" cy="66" r="7" fill="${p.gold}" ${o(3)}/><path d="M60 66 104 22" fill="none" ${o(8)}/><path d="M60 66 100 26" fill="none" stroke="${p.cool}" stroke-width="3.5" stroke-linecap="round"/><path d="M96 14l12 2-2 12z" fill="${p.gold}" ${o(3)}/><use href="#a-star" x="4" y="6" width="28" height="28"/></symbol>`;
}
