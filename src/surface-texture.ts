// The 3D view's materials, worked out pixel by pixel instead of loaded: wood with pores, parquet, leather, plaster,
// brushed metal and woven cloth. Every surface tiles in both directions, and is lit by its own normals where it has relief.
// Colours are close to neutral, because each material multiplies in its own.

export interface Surface {
  width: number;
  height: number;
  /** RGBA rows, from v = 0 upwards. */
  color?: Uint8Array;
  /** Tangent-space normals in the same order. */
  normal?: Uint8Array;
}

const clamp = (value: number, low = 0, high = 1) => value < low ? low : value > high ? high : value;
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const wrap = (value: number, size: number) => value - Math.floor(value / size) * size;

/** Repeatable randomness for a grid cell, 0 to 1. */
export function cellNoise(x: number, y: number, seed = 0) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Soft noise over the unit square that repeats at its edges, with `cols` by `rows` bumps in it. */
function tileable(cols: number, rows: number, seed: number) {
  const values = new Float32Array(cols * rows).map((_, i) => cellNoise(i % cols, Math.floor(i / cols), seed));
  return (u: number, v: number) => {
    const x = wrap(u, 1) * cols, y = wrap(v, 1) * rows;
    const left = Math.floor(x) % cols, top = Math.floor(y) % rows;
    const right = (left + 1) % cols, bottom = (top + 1) % rows;
    let fx = x - Math.floor(x), fy = y - Math.floor(y);
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const above = values[top * cols + left] * (1 - fx) + values[top * cols + right] * fx;
    const below = values[bottom * cols + left] * (1 - fx) + values[bottom * cols + right] * fx;
    return above + (below - above) * fy;
  };
}

/**
 * Turns a height map into normals. `strength` is how many pixels tall a full step of height stands. In Babylon's
 * left-handed world a material's tangents point against u and v, so x and y are flipped: without that, pores stand proud.
 */
export function reliefNormals(relief: Float32Array, width: number, height: number, strength: number) {
  const normal = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const up = (y + 1) % height * width, down = (y + height - 1) % height * width;
    for (let x = 0; x < width; x++) {
      const dx = (relief[y * width + (x + 1) % width] - relief[y * width + (x + width - 1) % width]) * strength / 2;
      const dy = (relief[up + x] - relief[down + x]) * strength / 2;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1), at = (y * width + x) * 4;
      normal[at] = 127.5 + dx * scale;
      normal[at + 1] = 127.5 + dy * scale;
      normal[at + 2] = 127.5 + scale;
      normal[at + 3] = 255;
    }
  }
  return normal;
}

/**
 * A board of open-grained hardwood under a satin lacquer. The growth rings run along u, wander a little and end in a
 * dark line of late wood, with fibres and short open pores on top.
 */
export function paintWood(width = 1024, height = 256): Required<Surface> {
  const color = new Uint8Array(width * height * 4), relief = new Float32Array(width * height);
  const bow = tileable(3, 3, 31), sway = tileable(7, 9, 32), fibre = tileable(24, height / 2, 33), streak = tileable(5, 26, 34);
  const rings = 9, poreCols = 48, rows = height / 2;
  for (let y = 0; y < height; y++) {
    const v = y / height, row = y >> 1, shift = cellNoise(row, 7, 31) * poreCols, edge = y & 1 ? 0.55 : 1;
    for (let x = 0; x < width; x++) {
      const u = x / width, i = y * width + x;
      const ring = v * rings + 3.4 * bow(u, v) + 0.7 * sway(u, v), age = ring - Math.floor(ring);
      // Early wood is pale and porous; the ring darkens slowly and stops at once.
      const late = age * age * age * (age > 0.94 ? (1 - age) / 0.06 : 1);
      const along = u * poreCols + shift, cell = Math.floor(along) % poreCols;
      const open = cellNoise(cell, row, 35) > 0.62 + 0.3 * age && along - Math.floor(along) < 0.25 + 0.7 * cellNoise(cell, row % rows, 36);
      const pore = open ? edge : 0;
      const light = 0.93 - 0.3 * late - 0.13 * (1 - fibre(u, v)) - 0.12 * (1 - streak(u, v)) - 0.2 * pore;
      // Shade goes to brown, not to grey.
      color[i * 4] = clamp(light + 0.05) * 255;
      color[i * 4 + 1] = clamp(light) * 255;
      color[i * 4 + 2] = clamp(light - 0.05 - (0.9 - light) * 0.22) * 255;
      color[i * 4 + 3] = 255;
      relief[i] = light * 0.5 - pore * 0.45;
    }
  }
  return { width, height, color, normal: reliefNormals(relief, width, height, 0.4) };
}

/** Blocks cut from `wood` and laid in a herringbone, each `span` widths long. A tile is `2 * span` widths across. */
export function paintParquet(wood: Required<Surface>, size = 512, span = 5): Required<Surface> {
  const cells = span * 2, color = new Uint8Array(size * size * 4), relief = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x / size * cells, py = y / size * cells, i = Math.floor(px), j = Math.floor(py);
    const step = wrap(i - j, cells), lying = step < span;
    const along = lying ? step + px - i : cells - 1 - step + py - j, across = lying ? py - j : px - i;
    const row = lying ? wrap(i - step, cells) : i, column = lying ? j : wrap(j - (cells - 1 - step), cells) + cells;
    const tone = cellNoise(row, column, 5), offset = cellNoise(row, column, 6);
    // Each block is its own cut of the board.
    const from = (Math.floor((across * 0.24 + tone * 7) % 1 * wood.height) * wood.width + Math.floor((along / span * 0.3 + offset) % 1 * wood.width)) * 4;
    const edge = Math.min(across, 1 - across, along, span - along), joint = smooth(0, 0.05, edge);
    const shade = (0.66 + 0.34 * tone) * (0.4 + 0.6 * joint), at = (y * size + x) * 4;
    for (let channel = 0; channel < 3; channel++) color[at + channel] = wood.color[from + channel] * shade;
    color[at + 3] = 255;
    // Blocks never lie perfectly level, which is what makes a waxed floor glint in patches.
    relief[y * size + x] = joint * 1.6 + across * (tone - 0.5) * 2.4 + along / span * (offset - 0.5) * 4;
  }
  return { width: size, height: size, color, normal: reliefNormals(relief, size, size, 0.7) };
}

/** Full-grain leather: rounded pebbles parted by fine creases. Only relief: the hide is dyed all through. */
export function paintLeather(size = 256, pebbles = 40): Surface {
  const relief = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x / size * pebbles, py = y / size * pebbles, i = Math.floor(px), j = Math.floor(py);
    let nearest = 9, second = 9;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = wrap(i + dx, pebbles), cy = wrap(j + dy, pebbles);
      const ox = i + dx + cellNoise(cx, cy, 21) - px, oy = j + dy + cellNoise(cx, cy, 22) - py, far = ox * ox + oy * oy;
      if (far < nearest) { second = nearest; nearest = far; } else if (far < second) second = far;
    }
    relief[y * size + x] = smooth(-0.1, 0.55, Math.sqrt(second) - Math.sqrt(nearest));
  }
  return { width: size, height: size, normal: reliefNormals(relief, size, size, 1.5) };
}

/** Hand-trowelled plaster: broad, soft patches with a fine tooth. */
export function paintPlaster(size = 256): Required<Surface> {
  const color = new Uint8Array(size * size * 4), relief = new Float32Array(size * size);
  const patch = tileable(4, 4, 41), sweep = tileable(9, 5, 42), blot = tileable(22, 18, 43), tooth = tileable(96, 96, 44);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, at = (y * size + x) * 4;
    const value = 0.46 * patch(u, v) + 0.3 * sweep(u, v) + 0.24 * blot(u, v), light = 0.8 + 0.2 * value;
    color[at] = light * 255;
    color[at + 1] = (light - 0.004) * 255;
    color[at + 2] = (light - 0.012) * 255;
    color[at + 3] = 255;
    relief[y * size + x] = value * 5 + tooth(u, v) * 0.5;
  }
  return { width: size, height: size, color, normal: reliefNormals(relief, size, size, 0.5) };
}

/** Fine scratches along u, as a satin finish leaves them on brass. Only relief: the metal keeps its own colour. */
export function paintBrushed(size = 128): Surface {
  const relief = new Float32Array(size * size), hair = tileable(5, size, 51), band = tileable(2, 24, 52);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) relief[y * size + x] = hair(x / size, y / size) + 0.8 * band(x / size, y / size);
  return { width: size, height: size, normal: reliefNormals(relief, size, size, 0.22) };
}

/**
 * Worsted cloth close up, packed the way Babylon reads a detail map: lightness in red, the normal's y in green and x in
 * alpha. The mean lightness is a half, which leaves the cloth's own colour alone.
 */
export function paintWeave(size = 256, yarns = 48): Surface {
  const relief = new Float32Array(size * size), fuzz = tileable(size / 2, size / 2, 61), slub = tileable(yarns, 16, 62);
  let mean = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x / size * yarns, py = y / size * yarns, over = (Math.floor(px) + Math.floor(py)) % 2;
    // Warp and weft take turns on top; each is a rounded thread.
    const warp = Math.sin((px - Math.floor(px)) * Math.PI), weft = Math.sin((py - Math.floor(py)) * Math.PI);
    const thread = over ? warp * (0.6 + 0.4 * weft) : weft * (0.6 + 0.4 * warp);
    relief[y * size + x] = 0.55 * thread + 0.6 * fuzz(x / size, y / size) + 0.25 * slub(x / size, y / size);
    mean += relief[y * size + x];
  }
  mean /= size * size;
  const normal = reliefNormals(relief, size, size, 1.6), color = new Uint8Array(size * size * 4);
  for (let i = 0; i < relief.length; i++) {
    color[i * 4] = clamp(0.5 + (relief[i] - mean) * 0.75) * 255;
    color[i * 4 + 1] = normal[i * 4 + 1];
    color[i * 4 + 2] = 255;
    color[i * 4 + 3] = normal[i * 4];
  }
  return { width: size, height: size, color };
}
