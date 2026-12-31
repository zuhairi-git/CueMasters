/** A city ready to be drawn: its shapes, light, camera and everything in it that moves. Only the engine looks inside. */
export interface City {
  /** Seconds the camera takes to fly in. */
  arrive: number;
  mesh: { n: number; data(): Float32Array };
}
export interface Stage {
  /** Drawing resolution against the size on the page (which counts a dense screen as at most 2 pixels to 1). */
  scale: number;
  /** Samples that smooth an edge: 4, or 2 for a light device. */
  msaa: number;
  /** Samples of the lens blur. */
  taps?: number;
  /** How far the picture is lifted (0 to 1 of half its height) and how much more of the city it takes in. */
  frame?: { lift?: number; zoom?: number };
  /** Where the viewer leans, -1 to 1 across and down. */
  pointer: [number, number] | number[];
  ready(): Promise<Stage>;
  load(city: City): void;
  /** `burst` is the seconds since the fireworks began, or below zero for none. */
  /** `calm` is for a camera at rest, which can do with fewer refreshed clouds and reflections. */
  render(seconds: number, options?: { burst?: number; calm?: boolean }): void;
  /** Draws one frame to the end and returns the milliseconds it took. */
  time(seconds: number): number;
  dispose(): void;
}
export const cityModels: Record<string, () => Promise<City>>;
export const loadEngine: () => Promise<{ Stage: new (canvas: HTMLCanvasElement, options?: { scale?: number; msaa?: number; strict?: boolean; keep?: boolean }) => Stage }>;
