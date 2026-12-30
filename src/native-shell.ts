// What the Android app does for the page that a page inside an app cannot do itself (src-tauri/android/CueShell.kt). The app's window
// refuses the browser's own full screen, and the browser only locks the screen in full screen: both go through here instead.
export interface AndroidShell {
  isFullscreen(): boolean;
  setFullscreen(on: boolean): void;
  /** False where Android turns the screen as it likes: tablets and unfolded phones. */
  lockOrientation(choice: string): boolean;
}
/** Undefined everywhere but in the Android app. */
export const androidShell = () => (globalThis as { CueShell?: AndroidShell }).CueShell;

/** The part of `screen.orientation` that orientation.ts uses. */
export function shellOrientation(shell = androidShell()) {
  return shell && {
    async lock(choice: string) { if (!shell.lockOrientation(choice)) throw new Error('This screen cannot be locked'); },
    unlock() { shell.lockOrientation('auto'); },
  };
}
