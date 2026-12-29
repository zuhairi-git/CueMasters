import type { BallOrientation } from './physics';

export type Rgb = [number, number, number];
export const rgb = (color: string): Rgb => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)) as Rgb;

/** What is printed on a ball: its colours, and the number stamped on both of its faces. */
export type BallLook = {
  base: Rgb;
  /** Colour of the band round a striped ball, whose caps are then `base`. */
  band?: Rgb;
  disc?: Rgb;
  /** Coverage of the number, 0-255, on a square of `glyphSize` that spans the disc. */
  glyph?: ArrayLike<number>;
  numeral?: Rgb;
  /** Six small dots, so that the spin of the cue ball can be read. */
  dots?: Rgb;
};
export const glyphSize = 64;

export type BallLight = {
  style: 'lamps' | 'panel' | 'toon' | 'neon';
  /** Colour of the light over the table. */
  lamp: Rgb;
  /** The cloth throws its colour back up at the underside of the ball. */
  cloth: Rgb;
  /** Outline of a flat ball. */
  line: Rgb;
  /** Width of that outline as a share of the radius. */
  outline: number;
};

const stripeEdge = 0.5;
const discRadius = 0.47;
const dotCosine = 0.985;
const step = (low: number, high: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

/**
 * Paints one ball as a lit sphere, pixel by pixel, into a `size` x `size` RGBA buffer. Every pixel
 * is traced back to the point of the ball it shows, so numbers and stripes wrap round the ball and
 * roll with it. `leanX` and `leanY` say where the lamp hangs from this ball on screen, from -1 to 1.
 */
export function shadeBall(out: Uint8ClampedArray, size: number, look: BallLook, light: BallLight, orientation: BallOrientation | undefined, landscape: boolean, leanX = 0, leanY = 0) {
  const [qx, qy, qz, qw] = orientation ?? [0, 0, 0, 1];
  // Where the ball's own axes point: a number faces up its Y axis and a stripe runs round its Z axis.
  const r00 = 1 - 2 * (qy * qy + qz * qz), r01 = 2 * (qx * qy - qz * qw), r02 = 2 * (qx * qz + qy * qw);
  const r10 = 2 * (qx * qy + qz * qw), r11 = 1 - 2 * (qx * qx + qz * qz), r12 = 2 * (qy * qz - qx * qw);
  const r20 = 2 * (qx * qz - qy * qw), r21 = 2 * (qy * qz + qx * qw), r22 = 1 - 2 * (qx * qx + qy * qy);
  const radius = size / 2;
  const pixel = 1 / radius;
  const flat = light.style === 'toon' || light.style === 'neon';
  const neon = light.style === 'neon';
  const { base, band, disc, glyph, numeral, dots } = look;
  const { lamp, cloth, line } = light;
  const lamps = light.style === 'lamps';
  const lampRed = 0.8 + 0.2 * lamp[0] / 255, lampGreen = 0.8 + 0.2 * lamp[1] / 255, lampBlue = 0.8 + 0.2 * lamp[2] / 255;
  // How far out the lamps hang in the polish. A panel is broader than a shade, so it hangs further from the number.
  const hang = lamps ? 0.52 : 0.58;
  // Edge of a mirrored lamp: as sharp as the pixels allow.
  const crisp = Math.min(0.008, 0.0015 + pixel * 0.1);
  for (let row = 0, at = 0; row < size; row++) {
    const sy = (row + 0.5) * pixel - 1;
    for (let column = 0; column < size; column++, at += 4) {
      const sx = (column + 0.5) * pixel - 1;
      const squared = sx * sx + sy * sy;
      const edge = Math.sqrt(squared);
      const coverage = (1 - edge) * radius + 0.5;
      if (coverage <= 0) { out[at + 3] = 0; continue; }
      const up = squared < 1 ? Math.sqrt(1 - squared) : 0;
      // The point of the ball under this pixel, in the table's axes and then in the ball's own.
      const wx = landscape ? sy : sx, wz = landscape ? sx : -sy;
      let lx = r00 * wx + r10 * up + r20 * wz;
      const ly = r01 * wx + r11 * up + r21 * wz;
      let lz = r02 * wx + r12 * up + r22 * wz;
      // A sideways table turns every ball a quarter, so a fresh rack still reads upright.
      if (landscape) { const turned = lx; lx = lz; lz = -turned; }

      let red = base[0], green = base[1], blue = base[2], print = 0;
      const blur = pixel * 1.3 / Math.max(0.35, up);
      if (band) {
        const share = 1 - step(stripeEdge - blur, stripeEdge + blur, Math.abs(lz));
        red += (band[0] - red) * share; green += (band[1] - green) * share; blue += (band[2] - blue) * share;
      }
      if (disc) {
        const away = Math.sqrt(lx * lx + lz * lz);
        const share = 1 - step(discRadius - blur, discRadius + blur, away);
        if (share > 0) {
          red += (disc[0] - red) * share; green += (disc[1] - green) * share; blue += (disc[2] - blue) * share;
          if (glyph && numeral && away < discRadius) {
            const u = (ly >= 0 ? lx : -lx) / discRadius, v = -lz / discRadius;
            const gx = (u + 1) / 2 * glyphSize - 0.5, gy = (v + 1) / 2 * glyphSize - 0.5;
            const x0 = Math.max(0, Math.min(glyphSize - 2, Math.floor(gx))), y0 = Math.max(0, Math.min(glyphSize - 2, Math.floor(gy)));
            const fx = gx - x0, fy = gy - y0, i = y0 * glyphSize + x0;
            const ink = ((glyph[i] * (1 - fx) + glyph[i + 1] * fx) * (1 - fy) + (glyph[i + glyphSize] * (1 - fx) + glyph[i + glyphSize + 1] * fx) * fy) / 255;
            print = ink * share;
            red += (numeral[0] - red) * ink; green += (numeral[1] - green) * ink; blue += (numeral[2] - blue) * ink;
          }
        }
      }
      if (dots) {
        const nearest = Math.max(Math.abs(lx), Math.abs(ly), Math.abs(lz));
        const share = step(dotCosine - blur * 0.17, dotCosine + blur * 0.17, nearest);
        red += (dots[0] - red) * share; green += (dots[1] - green) * share; blue += (dots[2] - blue) * share;
      }

      let shine = 0;
      if (flat) {
        // Two flat tones with a crisp edge, and one hard highlight.
        const facing = -0.42 * sx - 0.52 * sy + 0.74 * up;
        const lit = step(0.2 - pixel * 1.5, 0.2 + pixel * 1.5, facing);
        const tone = neon ? 0.6 + 0.4 * lit : 0.72 + 0.28 * lit;
        red *= tone; green *= tone; blue *= tone;
        const hx = sx + 0.36 - leanX * 0.06, hy = sy + 0.42 - leanY * 0.06;
        const highlight = Math.sqrt((hx * 0.8 + hy * 0.6) ** 2 * 2.6 + (hy * 0.8 - hx * 0.6) ** 2 * 1.05);
        shine = (1 - step(0.2 - pixel * 1.5, 0.2 + pixel * 1.5, highlight)) * (neon ? 0.55 : 0.92);
        if (neon) {
          // A dark ball in a dark room is drawn by the light it carries round its edge.
          const glow = step(0.7, 0.98, edge) * 0.55;
          red += (Math.min(235, base[0] * 0.5 + 120) - red) * glow; green += (Math.min(235, base[1] * 0.5 + 120) - green) * glow; blue += (Math.min(240, base[2] * 0.5 + 130) - blue) * glow;
        }
        if (light.outline > 0) {
          const ink = step(1 - light.outline - pixel, 1 - light.outline + pixel, edge);
          red += (line[0] - red) * ink; green += (line[1] - green) * ink; blue += (line[2] - blue) * ink;
          shine *= 1 - ink;
        }
      } else {
        // A broad light softens the terminator, and phenolic resin lets some of it through: colours
        // deepen where the light thins out instead of turning grey.
        const wrapped = Math.max(0, (leanX * 0.38 * sx + leanY * 0.38 * sy + 0.93 * up + 0.3) / 1.3);
        const body = 0.1 + 1.05 * wrapped, deep = Math.max(0, 1 - body) * 0.6 / 255;
        // Lit cloth shines back up at the lower half, and more of it on the side of the lamps.
        const low = 1 - up, side = 0.72 + 0.4 * (leanX * sx + leanY * sy), bounce = low * low * side * 0.42 / 255;
        // The lacquer over it mirrors the dark room, then the lit cloth round the ball, which takes over at the rim.
        const steep = low * low, fresnel = 0.05 + 0.85 * steep * low;
        const inside = 1 - fresnel, mirrored = fresnel * side * 1.6 * step(0.2, 0.55, low) * (1 - 0.5 * steep);
        red = red * (body * lampRed * (1 - (255 - red) * deep) + cloth[0] * bounce) * inside + cloth[0] * mirrored;
        green = green * (body * lampGreen * (1 - (255 - green) * deep) + cloth[1] * bounce) * inside + cloth[1] * mirrored;
        blue = blue * (body * lampBlue * (1 - (255 - blue) * deep) + cloth[2] * bounce) * inside + cloth[2] * mirrored;
        // Overhead the polish finds the lamps themselves: three shades in a club, a rig of panels in an
        // arena. They hang up and to the left, clear of the number, and drift as the ball crosses the table.
        if (up > 0.3) {
          const mx = sx / up + hang - leanX * 0.1, my = sy / up + hang + 0.05 - leanY * 0.1;
          const longways = landscape ? mx : my, sideways = landscape ? my : mx, across = sideways * sideways;
          if (lamps) {
            for (let k = -1; k <= 1; k++) {
              const along = longways - k * 0.25, away = across * 1.3 + along * along;
              if (away < 0.05) shine = Math.max(shine, 0.97 * (1 - step(0.0125 - crisp, 0.0125 + crisp, away)) + 0.3 * (1 - away / 0.05) ** 2);
            }
          } else {
            const pane = Math.max(Math.abs(sideways) / 0.145, Math.abs(Math.abs(longways) - 0.165) / 0.13);
            shine = 0.94 * (1 - step(1 - crisp * 26, 1 + crisp * 26, pane));
          }
          // The lacquer is not perfectly smooth: a faint bloom lies round the reflection.
          const bloom = 1 / (1 + 2.2 * across + 1.3 * longways * longways);
          shine = (shine + (1 - shine) * 0.26 * bloom * bloom * bloom) * (1 - print * 0.85);
        }
      }
      out[at] = red + (lamp[0] - red) * Math.min(1, shine);
      out[at + 1] = green + (lamp[1] - green) * Math.min(1, shine);
      out[at + 2] = blue + (lamp[2] - blue) * Math.min(1, shine);
      out[at + 3] = Math.min(1, coverage) * 255;
    }
  }
}
