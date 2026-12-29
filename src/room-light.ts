// The light in the 3D room, worked out once instead of traced: what a polished surface on the table mirrors, how far the
// lamp and the coves reach across floor, walls and ceiling, and how a ball shades the cloth it stands on.
import { roomBounds } from './camera-bounds';
import { length, width } from './physics';

export type Tint = [red: number, green: number, blue: number];

/** The fixture hangs along the middle of the table. */
export const tableLight = { height: 2.62, width: 0.58, length: 1.85 };
/** The evening window on each long wall. */
export const roomWindow = { middle: -0.6, width: 3.12, low: 0.06, high: 1.94 };

const clamp = (value: number) => value < 0 ? 0 : value > 1 ? 1 : value;
const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
const outside = (x: number, z: number, w: number, d: number) => Math.max(Math.abs(x) - w / 2, Math.abs(z) - d / 2);

/** How the coves wash the ceiling, by distance from the long walls, and how much of that falls on down the walls. */
const coveOnCeiling = (reach: number) => 0.62 * Math.exp(-reach / 0.42) + 0.2 * Math.exp(-reach / 1.5);
const coveOnWall = (below: number) => 0.34 * Math.exp(-below / 0.35) + 0.12 * Math.exp(-below / 1.3);

/** The sky in the window, at the top of the glass and at the skyline. */
const night: Tint = [0.1, 0.18, 0.38], afterglow: Tint = [0.4, 0.32, 0.36];

export interface Panorama {
  width: number;
  height: number;
  /** What is there whatever the table wears, and how much of the cloth's own colour comes on top. Rows from straight down to straight up. */
  room: Float32Array;
  cloth: Float32Array;
}

/** The room as seen from a ball in the middle of the table, wrapped round it: lamp, coves, windows, cushions and cloth. */
export function paintPanorama(columns: number, rows: number, lamp: Tint, wall: Tint, slats: Tint): Panorama {
  const room = new Float32Array(columns * rows * 3), cloth = new Float32Array(columns * rows);
  const eye = 0.03, { halfWidth, halfLength, ceiling } = roomBounds;
  const turns = Array.from({ length: columns }, (_, column) => ((column + 0.5) / columns * 2 - 1) * Math.PI);
  const cosines = turns.map(Math.cos), sines = turns.map(Math.sin);
  for (let row = 0; row < rows; row++) {
    const latitude = (1 - (row + 0.5) / rows) * Math.PI, dy = Math.cos(latitude), flat = Math.sin(latitude);
    // The cloth, dark where the ball stands on it and bright under the lamp.
    const far = flat / Math.max(-dy, 1e-6), bed = 0.4 * (1 - 1 / (1 + far * far) ** 1.5);
    for (let column = 0; column < columns; column++) {
      const dx = cosines[column] * flat, dz = sines[column] * flat, at = row * columns + column;
      const acrossX = 1 / Math.max(Math.abs(dx), 1e-6), acrossZ = 1 / Math.max(Math.abs(dz), 1e-6);
      const rise = eye + dy * Math.min(width / 2 * acrossX, length / 2 * acrossZ);
      if (rise < 0.03) { cloth[at] = bed; continue; }
      // The cushions, standing a little above a ball's middle.
      if (rise < 0.062) { cloth[at] = 0.2; continue; }
      const roof = (ceiling - eye) / dy, side = halfWidth * acrossX, end = halfLength * acrossZ;
      const reach = Math.min(roof, side, end), y = eye + dy * reach;
      let tone = lamp, shine = 1, dusk = -1;
      if (reach === roof) shine = 0.1 + coveOnCeiling(halfWidth - Math.abs(dx * reach));
      else {
        const pane = Math.max(Math.abs(dz * reach - roomWindow.middle) - roomWindow.width / 2, roomWindow.low - y, y - roomWindow.high);
        if (reach === side && pane < 0) dusk = clamp((y - roomWindow.low) / (roomWindow.high - roomWindow.low));
        else {
          shine = 0.55 + 1.6 * coveOnWall(ceiling - y);
          tone = reach === end && dz > 0 ? slats : wall;
        }
      }
      const hang = (tableLight.height - eye) / dy;
      const panel = 1 - ease(outside(dx * hang, dz * hang, tableLight.width, tableLight.length) / 0.07 + 0.5);
      for (let c = 0; c < 3; c++) {
        const light = dusk < 0 ? tone[c] * shine : dusk * night[c] + (1 - dusk) * afterglow[c];
        room[at * 3 + c] = light + (lamp[c] - light) * panel;
      }
    }
  }
  return { width: columns, height: rows, room, cloth };
}

/** The same view through a satin finish: a quarter of the size, and smeared by `spread` pixels each way. */
export function softenPanorama({ width: columns, height: rows, room, cloth }: Panorama, spread: number): Panorama {
  const w = columns / 4, h = rows / 4, small = new Float32Array(w * h * 4);
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    const from = y * columns + x, to = ((y >> 2) * w + (x >> 2)) * 4;
    for (let c = 0; c < 3; c++) small[to + c] += room[from * 3 + c] / 16;
    small[to + 3] += cloth[from] / 16;
  }
  let source = small;
  // Two passes of a box in each direction come close to a round blur.
  for (let pass = 0; pass < 4; pass++) {
    const target = new Float32Array(small.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let step = -spread; step <= spread; step++) {
      const from = pass % 2 ? (Math.max(0, Math.min(h - 1, y + step)) * w + x) * 4 : (y * w + (x + step + w) % w) * 4;
      for (let c = 0; c < 4; c++) target[(y * w + x) * 4 + c] += source[from + c] / (2 * spread + 1);
    }
    source = target;
  }
  const soft = { width: w, height: h, room: new Float32Array(w * h * 3), cloth: new Float32Array(w * h) };
  for (let i = 0; i < w * h; i++) {
    soft.room.set(source.subarray(i * 4, i * 4 + 3), i * 3);
    soft.cloth[i] = source[i * 4 + 3];
  }
  return soft;
}

/** Fills in the cloth being played on. */
export function tintPanorama({ room, cloth }: Panorama, felt: Tint, pixels = new Uint8Array(cloth.length * 4)) {
  for (let i = 0; i < cloth.length; i++) {
    for (let c = 0; c < 3; c++) pixels[i * 4 + c] = clamp(room[i * 3 + c] + cloth[i] * (0.04 + felt[c])) * 255;
    pixels[i * 4 + 3] = 255;
  }
  return pixels;
}

/** Fills a light map from a function of its middle-out coordinates (-1 to 1). WebGL 1 needs its sides to be powers of two. */
function lightMap(columns: number, rows: number, light: (u: number, v: number) => Tint) {
  const pixels = new Uint8Array(columns * rows * 4);
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    const tint = light((x + 0.5) / columns * 2 - 1, (y + 0.5) / rows * 2 - 1);
    for (let c = 0; c < 3; c++) pixels[(y * columns + x) * 4 + c] = clamp(tint[c]) * 255;
    pixels[(y * columns + x) * 4 + 3] = 255;
  }
  return { width: columns, height: rows, pixels };
}

/** Lamp light on the floor (u across the room, v along it) with the wide, soft shadow of the table in the middle. */
export function floorLight(lamp: Tint, halfX: number, halfZ: number) {
  const drop = tableLight.height - roomBounds.floor;
  // Where a ray from the floor to the lamp passes the height of the rails.
  const passing = (0.02 - roomBounds.floor) / drop;
  return lightMap(64, 64, (u, v) => {
    const x = u * halfX, z = v * halfZ;
    let light = 0;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) {
      const lx = ((i + 0.5) / 4 - 0.5) * tableLight.width, lz = ((j + 0.5) / 10 - 0.5) * tableLight.length;
      if (outside(x + (lx - x) * passing, z + (lz - z) * passing, width + 0.244, length + 0.244) < 0) continue;
      light += (drop * drop / (drop * drop + (lx - x) ** 2 + (lz - z) ** 2)) ** 2;
    }
    light = 0.95 * light / 40;
    return [light * lamp[0], light * lamp[1], light * lamp[2]];
  });
}

/** The coves' wash over the ceiling (v across the room). */
export const ceilingLight = (lamp: Tint, halfX: number) => lightMap(4, 64, (_, v) => {
  const light = coveOnCeiling(Math.max(0, roomBounds.halfWidth - Math.abs(v) * halfX));
  return [light * lamp[0], light * lamp[1], light * lamp[2]];
});

/** Light down a wall (v up): the coves at the top, and what the table sends back at eye level. */
export const wallLight = (lamp: Tint, strength: number) => lightMap(32, 64, (u, v) => {
  const height = (1 - v) / 2 * (roomBounds.ceiling - roomBounds.floor);
  const light = strength * coveOnWall(height) + 0.1 * Math.exp(-((v + 0.25) ** 2) / 0.22 - u * u / 0.5);
  return [light * lamp[0], light * lamp[1], light * lamp[2]];
});

/**
 * How dark the cloth lies round a ball, by position in ball radii: the share of the lamp the ball hides from each spot,
 * and the share of the room. Both run out softly, the lamp's further along the table because the lamp is long.
 */
export function paintContact(size: number, reach: number) {
  const pixels = new Uint8Array(size * size * 4), ball = 0.028;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = ((x + 0.5) / size * 2 - 1) * reach, pz = ((y + 0.5) / size * 2 - 1) * reach, far = Math.hypot(px, pz);
    const room = 1 / (1 + far * far) ** 1.5;
    let hidden = 0;
    if (far < 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) {
      // A ray to this part of the lamp, against a ball of radius 1 standing on the origin.
      const lx = ((i + 0.5) / 4 - 0.5) * tableLight.width / ball - px, ly = tableLight.height / ball, lz = ((j + 0.5) / 12 - 0.5) * tableLight.length / ball - pz;
      const along = (ly - px * lx - pz * lz) / (lx * lx + ly * ly + lz * lz);
      const miss = (px + lx * along) ** 2 + (ly * along - 1) ** 2 + (pz + lz * along) ** 2;
      hidden += ease((1.12 - miss) / 0.24) / 48;
    }
    const at = (y * size + x) * 4, shade = (0.36 * room + 0.4 * hidden) * ease((reach - far) / (reach * 0.4));
    pixels[at] = 2;
    pixels[at + 1] = 6;
    pixels[at + 2] = 12;
    pixels[at + 3] = clamp(shade) * 255;
  }
  return pixels;
}
