import { length, width } from './physics';

/** Wood round the bed that has to stay on screen, both sides together, in metres. */
const surround = 0.30;

/**
 * Frames the table in the rectangle the HUD leaves free: between `top` and `bottom`, and between the
 * side rails at `left` and `right` (a phone held sideways docks its controls there). On a landscape screen
 * the table lies whichever way round it comes out larger in that rectangle; an upright screen keeps it upright.
 */
export function stageViewport(w: number, h: number, top: number, bottom: number, zoom = 1, left = 0, right = w) {
  const availableWidth = Math.max(1, right - left - 20);
  const availableHeight = Math.max(1, bottom - top);
  const fit = (landscape: boolean) => Math.min(availableWidth / ((landscape ? length : width) + surround), availableHeight / ((landscape ? width : length) + surround));
  // An upright screen keeps the table upright, as it always has: otherwise opening the phone console's details,
  // or the address bar sliding in, would spin the table mid-aim and part from the 3D view's framing.
  const landscape = w > h && fit(true) >= fit(false);
  const tableWidth = (landscape ? length : width) + surround;
  const tableHeight = (landscape ? width : length) + surround;
  const scale = fit(landscape) * zoom;
  const maxPanX = Math.max(0, (tableWidth * scale - availableWidth) / 2);
  const maxPanY = Math.max(0, (tableHeight * scale - availableHeight) / 2);
  return { landscape, scale, cx: (left + right) / 2, cy: (top + bottom) / 2, maxPanX, maxPanY };
}

/**
 * Halfway down the lower side rail of an upright table shown whole: between the side pocket and the corner pocket,
 * where a key at the screen's edge covers neither the cloth nor a pocket.
 */
export function sideRailMiddle(w: number, h: number, top: number, bottom: number) {
  const { cy, scale } = stageViewport(w, h, top, bottom);
  return cy + length / 4 * scale;
}

/** Where the table sits on screen: table metres to screen pixels and back, with zoom and pan. */
export class StageView {
  private view = stageViewport(1280, 720, 100, 620);
  private panX = 0;
  private panY = 0;
  /** How far the player has zoomed in or out; 1 shows the whole table. */
  zoom = 1;
  resize(w: number, h: number, top: number, bottom: number, zoom = 1, left = 0, right = w) {
    this.view = stageViewport(w, h, top, bottom, zoom, left, right);
    this.zoom = zoom;
    this.panBy(0, 0);
  }
  get landscape() { return this.view.landscape; }
  /** Screen pixels to a metre of table. */
  get scale() { return this.view.scale; }
  /** The middle of the free rectangle, where an undragged table lies. */
  get rest() { return { x: this.view.cx, y: this.view.cy }; }
  get centre() { return { x: this.view.cx + this.panX, y: this.view.cy + this.panY }; }
  panBy(dx: number, dy: number) {
    const v = this.view;
    this.panX = Math.max(-v.maxPanX, Math.min(v.maxPanX, this.panX + dx));
    this.panY = Math.max(-v.maxPanY, Math.min(v.maxPanY, this.panY + dy));
  }
  resetPan() { this.panX = this.panY = 0; }
  project(x: number, z: number) {
    const v = this.view;
    return { x: v.cx + this.panX + (v.landscape ? z : x) * v.scale, y: v.cy + this.panY + (v.landscape ? x : -z) * v.scale };
  }
  /** The table point under a screen point, on or off the table: the exact inverse of project(). */
  locate(sx: number, sy: number) {
    const v = this.view;
    const dx = sx - v.cx - this.panX, dy = sy - v.cy - this.panY;
    return { x: (v.landscape ? dy : dx) / v.scale, z: (v.landscape ? dx : -dy) / v.scale };
  }
  pick(sx: number, sy: number, rails = false) {
    const { x, z } = this.locate(sx, sy);
    const margin = rails ? 0.16 : 0;
    if (Math.abs(x) > width / 2 + margin || Math.abs(z) > length / 2 + margin) return;
    return { x, z };
  }
}
