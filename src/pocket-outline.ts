import { length, pocketJaws, pocketMouthRadius, pockets, width } from './physics';

export type Point = [number, number];

/** A jaw from the end of its cushion to where it passes under the lip of the pocket. */
function untilLip(jaw: Point[], lip: number) {
  const points = [jaw[0]];
  for (let i = 1; i < jaw.length; i++) {
    const [ax, az] = jaw[i - 1], [bx, bz] = jaw[i];
    if (Math.hypot(bx, bz) >= lip) { points.push(jaw[i]); continue; }
    // Where this stretch crosses the lip, by bisection.
    let low = 0, high = 1;
    for (let step = 0; step < 30; step++) {
      const middle = (low + high) / 2;
      if (Math.hypot(ax + (bx - ax) * middle, az + (bz - az) * middle) >= lip) low = middle;
      else high = middle;
    }
    points.push([ax + (bx - ax) * high, az + (bz - az) * high]);
    break;
  }
  return points;
}

/**
 * The footprint of the wood around a pocket, as seen from the middle of its drop: `x` runs out
 * through the long rail and `z` out through the end rail (or along the rail for a middle pocket).
 * The inner edge follows the two jaws balls collide with as far as the lip, `lip` from the
 * middle of the drop, then closes across the mouth inside the lip where nothing is built.
 * The cushions' own facings cover the jaws, so the outline is read with `outlineDistance`,
 * which takes the nearest edge: the closing edges hide the jaws and leave them to the cloth.
 */
export function pocketOutline(index: number, railDepth: number, lip: number): Point[] {
  const pocket = pockets[index];
  const side = Math.sign(pocket.x), end = Math.sign(pocket.z) || 1;
  const local = ([x, z]: Point): Point => [(x - pocket.x) * side, (z - pocket.z) * end];
  const outerX = width / 2 - Math.abs(pocket.x) + railDepth;
  const outerZ = length / 2 - Math.abs(pocket.z) + railDepth;
  const jaws = pocketJaws[index].map(jaw => untilLip(jaw.map(local), lip));
  if (pocket.z === 0) {
    const [low, high] = jaws[0][0][1] < jaws[1][0][1] ? jaws : [jaws[1], jaws[0]];
    return [low[0], [outerX, low[0][1]], [outerX, high[0][1]], ...high, [-lip / 2, 0], ...[...low].reverse().slice(0, -1)];
  }
  // The end rail's jaw starts furthest along that rail from the pocket.
  const [alongEnd, alongSide] = jaws[0][0][0] < jaws[1][0][0] ? jaws : [jaws[1], jaws[0]];
  const mouth = -lip / 2 * Math.SQRT1_2;
  return [...alongEnd, [mouth, mouth], ...[...alongSide].reverse(), [outerX, alongSide[0][1]], [outerX, outerZ], [alongEnd[0][0], outerZ]];
}

/** Distance from the middle of the drop to the outline along a direction. */
export function outlineDistance(outline: Point[], [dx, dz]: Point) {
  let nearest = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i];
    const [nextX, nextZ] = outline[(i + 1) % outline.length];
    const ex = nextX - x, ez = nextZ - z;
    const cross = dx * ez - dz * ex;
    if (Math.abs(cross) < 1e-9) continue;
    const fraction = (x * dz - z * dx) / cross;
    const distance = (x * ez - z * ex) / cross;
    if (fraction >= -1e-9 && fraction <= 1 + 1e-9 && distance > 0) nearest = Math.min(nearest, distance);
  }
  if (!Number.isFinite(nearest)) throw new Error('Pocket surround must enclose the pocket centre');
  return nearest;
}

/**
 * The cloth that runs on through a pocket's mouth: from the end of one cushion nose, down its
 * jaw to the lip of the drop (`lipClearance` outside the drop itself), across, and back up the other jaw.
 */
export function pocketMouth(index: number, lipClearance = 0): Point[] {
  const pocket = pockets[index];
  const lip = pocketMouthRadius(pocket) + lipClearance;
  const [first, second] = pocketJaws[index].map(jaw =>
    untilLip(jaw.map(([x, z]): Point => [x - pocket.x, z - pocket.z]), lip).map(([x, z]): Point => [x + pocket.x, z + pocket.z]));
  return [...first, ...second.reverse()];
}

type Cushion = { ax: number; az: number; bx: number; bz: number };

/**
 * The footprint of a cushion from above: its straight nose from a to b, the facing at each end
 * following the jaw as far as the pocket lip, and the back edge `depth` behind the nose.
 * Each point carries how far behind the nose it sits, for the slope of the cloth.
 */
export function cushionOutline(cushion: Cushion, depth: number, lipClearance: number) {
  const length = Math.hypot(cushion.bx - cushion.ax, cushion.bz - cushion.az);
  const tx = (cushion.bx - cushion.ax) / length, tz = (cushion.bz - cushion.az) / length;
  // Out of the table: the nose runs along one side of the bed.
  const nx = cushion.ax === cushion.bx ? Math.sign(cushion.ax) : 0;
  const nz = cushion.az === cushion.bz ? Math.sign(cushion.az) : 0;
  const behind = (x: number, z: number) => (x - cushion.ax) * nx + (z - cushion.az) * nz;
  const facing = (ex: number, ez: number, awayX: number, awayZ: number) => {
    const index = pocketJaws.findIndex(jaws => jaws.some(jaw => Math.abs(jaw[0][0] - ex) < 1e-9 && Math.abs(jaw[0][1] - ez) < 1e-9));
    const jaw = pocketJaws[index].find(jaw => Math.abs(jaw[0][0] - ex) < 1e-9 && Math.abs(jaw[0][1] - ez) < 1e-9)!;
    const pocket = pockets[index];
    const lip = pocketMouthRadius(pocket) + lipClearance;
    const clear = (x: number, z: number) => behind(x, z) <= depth && Math.hypot(x - pocket.x, z - pocket.z) >= lip;
    const points: Point[] = [];
    let last: Point = [ex, ez];
    for (let i = 1; i < jaw.length; i++) {
      const [bx, bz] = jaw[i];
      if (clear(bx, bz)) { points.push(last = [bx, bz]); continue; }
      // The cloth stops where this stretch reaches the lip or the back of the cushion.
      let low = 0, high = 1;
      for (let step = 0; step < 30; step++) {
        const middle = (low + high) / 2;
        if (clear(last[0] + (bx - last[0]) * middle, last[1] + (bz - last[1]) * middle)) low = middle;
        else high = middle;
      }
      if (low > 1e-6) points.push(last = [last[0] + (bx - last[0]) * low, last[1] + (bz - last[1]) * low]);
      break;
    }
    const short = depth - behind(...last);
    if (short > 1e-6) {
      // Square off to the back of the cushion, stepping away from the pocket to clear its lip.
      let x = last[0] + nx * short, z = last[1] + nz * short;
      for (let step = 0; step < 400 && Math.hypot(x - pocket.x, z - pocket.z) < lip; step++) { x += awayX * 0.0005; z += awayZ * 0.0005; }
      points.push([x, z]);
    }
    return points;
  };
  const start = facing(cushion.ax, cushion.az, tx, tz), finish = facing(cushion.bx, cushion.bz, -tx, -tz);
  const outline: Point[] = [[cushion.ax, cushion.az], [cushion.bx, cushion.bz], ...finish, ...start.reverse()];
  return outline.map(([x, z]) => ({ x, z, behind: Math.max(0, Math.min(depth, behind(x, z))) }));
}
