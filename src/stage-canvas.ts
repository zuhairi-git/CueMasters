/** The part of a canvas the table is painted with. A test or a Node script can bring its own. */
export type Surface = { width: number; height: number; getContext(kind: '2d', options?: object): CanvasRenderingContext2D | null };

let make = (width: number, height: number): Surface => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};
export const useSurfaces = (maker: typeof make) => { make = maker; };
export const createSurface = (width: number, height: number) => make(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
export const asImage = (surface: Surface) => surface as unknown as CanvasImageSource;

/** Repeatable noise: art that is the same on every device and every visit. */
export const seeded = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

/** Smooth noise from 0 to 1 that repeats every `cells` cells, so its tile has no seam. */
export function tileNoise(cellsX: number, cellsY: number, seed: number) {
  const next = seeded(seed);
  const grid = Array.from({ length: cellsX * cellsY }, () => next());
  const ease = (t: number) => t * t * (3 - 2 * t);
  const wrap = (value: number, size: number) => ((value % size) + size) % size;
  return (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = ease(x - x0), fy = ease(y - y0);
    const at = (cx: number, cy: number) => grid[wrap(cy, cellsY) * cellsX + wrap(cx, cellsX)];
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    return top * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
}

/** A tile whose pixels come from `paint`, as [r, g, b, a]. Undefined where pixels cannot be written. */
export function pixelTile(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const surface = createSurface(width, height);
  const context = surface.getContext('2d');
  const image = context?.createImageData?.(width, height);
  if (!context || !image?.data) return undefined;
  for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
    const [r, g, b, a] = paint(x, y);
    image.data[at] = r; image.data[at + 1] = g; image.data[at + 2] = b; image.data[at + 3] = a;
  }
  context.putImageData(image, 0, 0);
  return surface;
}

type Stop = [offset: number, color: string];
/** `color` as #rrggbb with an opacity. */
export const alpha = (color: string, opacity: number) =>
  color.slice(0, 7) + Math.round(Math.max(0, Math.min(1, opacity)) * 255).toString(16).padStart(2, '0');
export function linear(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, stops: Stop[]) {
  const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}
export function radial(ctx: CanvasRenderingContext2D, x: number, y: number, from: number, to: number, stops: Stop[]) {
  const gradient = ctx.createRadialGradient(x, y, from, x, y, to);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}
/** Fills the current path, or the whole canvas under `box`, with a repeating tile. */
export function fillTile(ctx: CanvasRenderingContext2D, tile: Surface | undefined, scale: number, box: [number, number, number, number] | undefined, turn = 0) {
  if (!tile) return;
  const pattern = ctx.createPattern(asImage(tile), 'repeat');
  if (!pattern) return;
  ctx.save();
  if (box) { ctx.beginPath(); ctx.rect(...box); }
  ctx.clip();
  ctx.rotate(turn);
  ctx.scale(scale, scale);
  ctx.fillStyle = pattern;
  const reach = 6000 / scale;
  ctx.fillRect(-reach, -reach, 2 * reach, 2 * reach);
  ctx.restore();
}
/** A rounded box round the origin, `halfX` by `halfY` to its edges. */
export function roundedBox(ctx: CanvasRenderingContext2D, halfX: number, halfY: number, corner: number) {
  ctx.beginPath();
  ctx.moveTo(0, -halfY);
  ctx.arcTo(halfX, -halfY, halfX, halfY, corner);
  ctx.arcTo(halfX, halfY, -halfX, halfY, corner);
  ctx.arcTo(-halfX, halfY, -halfX, -halfY, corner);
  ctx.arcTo(-halfX, -halfY, halfX, -halfY, corner);
  ctx.closePath();
}
