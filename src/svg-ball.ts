import { world, type FlatPaint } from './worlds';

let sequence = 0;
/** The flat drawing style of the world being played, or undefined where the table is lit realistically. */
export const flat: FlatPaint | undefined = world.paint.style === 'flat' ? world.paint : undefined;
/** Stroke width in table millimetres for a flat drawing, at the world's own line weight. */
export const stroke = (width: number) => +(width * (flat?.weight ?? 1)).toFixed(2);
// A flat ball: one colour inside one outline, a lick of light for the shine and a crescent of shade.
// The shadow (.sv-ball-shadow) and the shine (.sv-ball-gloss) are moved by the table to lean away from the lamp.
// No gradients, so a full rack costs a fraction of a realistic one to paint.
function flatBall(paint: FlatPaint, i: number, snooker: boolean, onTable: boolean) {
  const id = 'ball-art-' + sequence++;
  const color = ballColor(i, snooker);
  const caps = !snooker && i > 8 ? '<path class="sv-ball-caps" d="M-36 -17H36V-36H-36Z M-36 17H36V36H-36Z" fill="' + paint.disc + '"/>' : '';
  const mark = !snooker && i
    ? '<circle r="15.5" fill="' + paint.disc + '" stroke="' + paint.numeral + '" stroke-width="' + stroke(2.5) + '"/><text text-anchor="middle" dominant-baseline="central" fill="' + paint.numeral + '" font-family="system-ui,sans-serif" font-size="20" font-weight="900">' + i + '</text>'
    : onTable && i === 0 ? '<circle r="3.2" fill="' + paint.guides[1] + '"/>' : '';
  const edge = stroke(5);
  return `<defs><clipPath id="${id}-clip"><circle r="35"/></clipPath></defs><ellipse class="sv-ball-shadow" cx="5" cy="11" rx="37" ry="33" fill="#000" opacity=".26"/><circle r="35" fill="${color}"/><g clip-path="url(#${id}-clip)">${caps}<g class="sv-ball-mark">${mark}</g><path d="M36 6A36 36 0 0 1 -8 35A44 44 0 0 0 36 6Z" fill="#000" opacity=".16"/></g><g class="sv-ball-gloss"><path d="M-25 -9A27 27 0 0 1 -9 -25" fill="none" stroke="#fff" stroke-width="${stroke(6.5)}" stroke-linecap="round" opacity=".8"/></g><circle r="${36.5 - edge / 2}" fill="none" stroke="${paint.line}" stroke-width="${edge}"/>`;
}
const colors = ['#fff9e9', '#ffc526', '#2468df', '#eb3045', '#8645ce', '#ff8b25', '#159c64', '#8c2941', '#111724'];
const snookerColors = ['#df253d', '#f5ca25', '#148650', '#8a4e29', '#246cce', '#ed83b0', '#111724'];
/** The colour a ball is known by; a stripe's is the colour of its band. */
export function ballColor(i: number, snooker = false) {
  if (snooker && i > 0) return (flat ? flat.snooker : snookerColors)[i <= 15 ? 0 : i - 15];
  return (flat ? flat.balls : colors)[i > 8 ? i - 8 : i];
}
export function ballArtwork(i: number, snooker = false, onTable = false) {
  if (flat) return flatBall(flat, i, snooker, onTable);
  const id = 'ball-art-' + sequence++;
  const color = ballColor(i, snooker);
  const defs = '<defs><radialGradient id="'+id+'-resin" cx=".3" cy=".23" r=".85"><stop stop-color="#fff" stop-opacity=".54"/><stop offset=".38" stop-color="#fff" stop-opacity=".03"/><stop offset=".7" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></radialGradient><radialGradient id="'+id+'-contact"><stop stop-color="#000" stop-opacity=".65"/><stop offset=".65" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><clipPath id="'+id+'-clip"><circle r="35"/></clipPath></defs>';
  const caps = !snooker && i > 8 ? '<path class="sv-ball-caps" d="M-36 -17H36V-36H-36Z M-36 17H36V36H-36Z" fill="#fff8e9"/>' : '';
  const mark = !snooker && i
    ? '<circle r="15" fill="#fff9ea"/><text text-anchor="middle" dominant-baseline="central" fill="#141a22" font-family="Arial,sans-serif" font-size="19" font-weight="700">'+i+'</text>'
    : onTable && i === 0 ? '<circle r="2.6" fill="#a6342c"/>' : '';
  return defs + `<ellipse class="sv-ball-shadow" cx="3" cy="5" rx="46" ry="43" fill="url(#${id}-contact)"/><circle r="35" fill="${color}"/><g clip-path="url(#${id}-clip)">${caps}<g class="sv-ball-mark">${mark}</g></g><circle r="35" fill="url(#${id}-resin)"/><g class="sv-ball-gloss"><ellipse cx="-11" cy="-16" rx="9" ry="5" transform="rotate(-35 -11 -16)" fill="#fff" opacity=".55"/><circle cx="-14" cy="-19" r="2.6" fill="#fff" opacity=".9"/></g><circle r="34.5" fill="none" stroke="#000" stroke-opacity=".25"/>`;
}
export function ballBadge(i: number, snooker = false) {
  const badge = document.createElement('span');
  badge.className = 'score-ball svg-ball-badge';
  badge.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-38 -38 76 82" aria-hidden="true">' + ballArtwork(i, snooker) + '</svg>';
  return badge;
}
