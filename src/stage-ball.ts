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
        const facing = Math.max(0, leanX * 0.38 * sx + leanY * 0.38 * sy + 0.93 * up);
        const body = 0.2 + 0.86 * facing ** 0.8;
        // Cloth light reaches the lower half; the last sliver before the edge falls into shade.
        const skirt = (1 - up) * (1 - up);
        const shade = body * (1 - 0.5 * step(0.8, 1, edge));
        red = red * shade * (0.72 + 0.28 * lamp[0] / 255) + cloth[0] * skirt * 0.3;
        green = green * shade * (0.72 + 0.28 * lamp[1] / 255) + cloth[1] * skirt * 0.3;
        blue = blue * shade * (0.72 + 0.28 * lamp[2] / 255) + cloth[2] * skirt * 0.3;
        // The polish mirrors what hangs above: three shaded lamps in a club, a light rig in an arena.
        // They hang up and to the left, clear of the number, and drift as the ball crosses the table.
        // Past 45 degrees the polish looks down at the cloth instead.
        const below = up < 0.72 ? 1 : 0;
        const mx = 2 * up * sx + 0.6 - leanX * 0.14 + below * 9, my = 2 * up * sy + 0.66 - leanY * 0.14;
        const longways = landscape ? mx : my, sideways = landscape ? my : mx;
        if (light.style === 'lamps') {
          for (let k = -1; k <= 1; k++) {
            const d = Math.sqrt(sideways * sideways * 1.15 + (longways - k * 0.24) ** 2);
            shine = Math.max(shine, (1 - step(0.05, 0.13, d)) * 0.95 + (1 - step(0.05, 0.42, d)) * 0.22);
          }
        } else {
          const frame = Math.max(Math.abs(sideways) / 0.17, Math.abs(longways) / 0.34);
          shine = (1 - step(0.9, 1.12, frame)) * 0.9 + (1 - step(0.6, 2.2, frame)) * 0.18;
          shine *= 1 - 0.75 * (1 - step(0.06, 0.12, Math.abs(longways)));
        }
        // Polish turns glancing light into a thin bright rim.
        shine = shine * (1 - print * 0.85) + step(0.86, 0.985, edge) * 0.2;
      }
      out[at] = red + (lamp[0] - red) * Math.min(1, shine);
      out[at + 1] = green + (lamp[1] - green) * Math.min(1, shine);
      out[at + 2] = blue + (lamp[2] - blue) * Math.min(1, shine);
      out[at + 3] = Math.min(1, coverage) * 255;
    }
  }
}
