// Long thinking, a little at a time. Planning a shot plays dozens of them out, and on a crowded table that takes a
// phone seconds: in one go, the whole game stands still. So the planners are generators that pause every few moments
// of play, and here they run for a few milliseconds of each frame.

/** `hurry` is set when the thinking has taken long enough: the planner then settles for the best it has found. */
export interface Pace { hurry?: boolean }

/** Work to go on with in every frame. `limit` is how many milliseconds of work, pauses left out, before it is told to hurry. */
export function thinkInSlices<T>(plan: (pace: Pace) => Generator<void, T>, limit = Infinity, clock: () => number = () => performance.now()) {
  const pace: Pace = {}, work = plan(pace);
  let spent = 0, done = false, answer: T | undefined;
  return {
    /** Works for about `budget` ms and says whether the answer is in. */
    advance(budget: number) {
      const started = clock();
      while (!done) {
        const step = work.next();
        if (step.done) { done = true; answer = step.value; break; }
        const worked = clock() - started;
        if (spent + worked >= limit) pace.hurry = true;
        if (worked >= budget) { spent += worked; break; }
      }
      return done;
    },
    get answer() { return answer; },
  };
}

/** The same work in one go, with no limit. */
export function thinkAtOnce<T>(work: Generator<void, T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
