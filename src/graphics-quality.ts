// Graphics quality: a starting level picked from what the browser reveals about the device,
// and a governor that steps the level down when the game cannot hold its frame rate.
// The player can always override both by choosing a level in Settings.

export type GraphicsLevel = 'Low' | 'Medium' | 'High' | 'Ultra';
export const graphicsLevels: readonly GraphicsLevel[] = ['Low', 'Medium', 'High', 'Ultra'];
export const isGraphicsLevel = (value: unknown): value is GraphicsLevel => graphicsLevels.includes(value as GraphicsLevel);

export interface DeviceProfile {
  /** Gigabytes, as reported by navigator.deviceMemory (missing in Safari and Firefox). */
  memory?: number;
  cores?: number;
  dpr: number;
  /** CSS pixels of the screen. */
  pixels: number;
  mobile: boolean;
  saveData?: boolean;
}

export function detectGraphics(device: DeviceProfile): GraphicsLevel {
  if (device.saveData) return 'Low';
  // Browsers that hide these numbers get a cautious middle estimate.
  const memory = device.memory ?? (device.mobile ? 4 : 8);
  const cores = device.cores ?? (device.mobile ? 4 : 8);
  if (memory <= 2 || cores <= 2) return 'Low';
  if (device.mobile) return memory >= 6 && cores >= 8 ? 'High' : 'Medium';
  if (memory <= 4 || cores <= 4) return 'Medium';
  // A 4K panel is four times the work of 1080p: only clearly strong machines start on Ultra.
  const physicalPixels = device.pixels * device.dpr * device.dpr;
  return memory >= 8 && cores >= 12 && physicalPixels <= 2560 * 1440 * 1.1 ? 'Ultra' : 'High';
}

export function deviceProfile(): DeviceProfile {
  const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return {
    memory: device.deviceMemory,
    cores: device.hardwareConcurrency,
    dpr: window.devicePixelRatio || 1,
    pixels: screen.width * screen.height,
    mobile: matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900,
    saveData: device.connection?.saveData,
  };
}

/** The level to draw at: the player's own choice, or one detected for this device when on Auto. */
export function resolveGraphics(choice: string, device: () => DeviceProfile = deviceProfile): GraphicsLevel {
  return isGraphicsLevel(choice) ? choice : detectGraphics(device());
}

/**
 * Feed it every frame time while graphics are on Auto. It returns a new level when the last few
 * seconds were too slow, and gives one step back after a long smooth spell. A step down that leaves
 * the rate where it was shows a capped display (battery saver, a 30 Hz screen), not a slow game: the
 * level is given back, and only a rate clearly under that cap counts as slow from then on.
 */
export function createFrameGovernor(start: GraphicsLevel) {
  let level = start;
  let frames = 0;
  let elapsed = 0;
  let slowSpells = 0;
  let smoothSpells = 0;
  let climbed = false;
  let slow = 45;
  let steppedAt: number | undefined;
  return {
    get level() { return level; },
    sample(milliseconds: number): GraphicsLevel | undefined {
      // A long gap is a hidden tab or a stalled device, not a measure of rendering.
      if (!(milliseconds > 0) || milliseconds > 250) { frames = elapsed = 0; return; }
      frames++;
      elapsed += milliseconds;
      if (elapsed < 3000) return;
      const fps = frames * 1000 / elapsed;
      frames = elapsed = 0;
      slowSpells = fps < slow ? slowSpells + 1 : 0;
      smoothSpells = fps >= 57 ? smoothSpells + 1 : 0;
      const index = graphicsLevels.indexOf(level);
      if (slowSpells >= 2 && steppedAt !== undefined && fps >= 28 && Math.abs(fps - steppedAt) < 1) {
        slow = fps - 4;
        slowSpells = smoothSpells = 0;
        steppedAt = undefined;
        return level = graphicsLevels[index + 1];
      }
      if (slowSpells >= 2 && index > 0) {
        slowSpells = smoothSpells = 0;
        steppedAt = fps;
        return level = graphicsLevels[index - 1];
      }
      if (smoothSpells >= 10 && !climbed && index < graphicsLevels.indexOf(start)) {
        climbed = true;
        smoothSpells = 0;
        steppedAt = undefined;
        return level = graphicsLevels[index + 1];
      }
    },
  };
}
