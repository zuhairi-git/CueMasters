// The match lives in one function called for every frame. Two things used to stop those calls for good, and with them
// the whole game: an error in a single frame, and the phone taking the graphics context away (after a while in the
// background, or when memory runs short), although the flat table a phone plays on never needed that context.

interface Signal { add(listener: () => void): unknown }
interface FrameSource {
  runRenderLoop(frame: () => void): void;
  getDeltaTime(): number;
  onContextLostObservable: Signal;
  onContextRestoredObservable: Signal;
}

/** Calls `play` for every frame with the milliseconds since the last one, and whether 3D can be drawn. */
export function runMatchLoop(engine: FrameSource, play: (milliseconds: number, graphics: boolean) => void,
  nextFrame: (frame: () => void) => void = frame => { requestAnimationFrame(frame); }, clock: () => number = () => performance.now()) {
  let lost = false, reported = '';
  const frame = (milliseconds: number) => {
    try { play(milliseconds, !lost); }
    catch (error) {
      // The next frame starts from a clean slate. The same error frame after frame is worth saying once.
      const message = String(error);
      if (message !== reported) console.error('CueMasters skipped a frame.', error);
      reported = message;
    }
  };
  engine.runRenderLoop(() => frame(engine.getDeltaTime()));
  // The engine holds its frames back until the context returns, so the match counts its own meanwhile.
  engine.onContextLostObservable.add(() => {
    if (lost) return;
    lost = true;
    let last = clock();
    const next = () => {
      if (!lost) return;
      nextFrame(next);
      const now = clock(), passed = now - last;
      last = now;
      frame(passed);
    };
    nextFrame(next);
  });
  engine.onContextRestoredObservable.add(() => { lost = false; });
}
