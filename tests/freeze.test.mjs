// The game must never stand still: long thinking is spread over the frames, and the match loop outlives a bad frame
// and a lost graphics context.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadSource } from './load-source.mjs';

const { thinkAtOnce, thinkInSlices } = await loadSource('think');
const { runMatchLoop } = await loadSource('match-loop');
const { chooseShot, planShot } = await loadSource('opponent');
const { findPot, seekPot } = await loadSource('forecast');
const physics = await loadSource('physics');
const { configureTable, isMoving, rack, shotSpeed, step, strikeBall } = physics;
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8').then(text => text.replaceAll('\r\n', '\n'));

/** A table just after the break, with most balls still together: the slowest kind to plan on. */
function crowded(snooker) {
  configureTable(snooker ? 'snooker' : 'pool');
  let seed = 5;
  const balls = rack(snooker, () => (seed = seed * 16807 % 2147483647) / 2147483647);
  strikeBall(balls[0], .04, 1, shotSpeed(.62));
  for (let i = 0; i < 4000 && balls.some(isMoving); i++) step(balls, 1 / 300);
  balls[0].pocketed = false;
  const legal = balls.flatMap((ball, index) => index && index <= (snooker ? 15 : 7) && !ball.pocketed ? [index] : []);
  return { balls, legal };
}

test('thinking works for its share of a frame, picks up where it left off, and ends with the same answer', () => {
  let now = 0;
  const job = thinkInSlices(function* () { for (let i = 0; i < 10; i++) { now += 3; yield; } return 'found'; }, Infinity, () => now);
  assert.equal(job.answer, undefined);
  assert.equal(job.advance(8), false);
  assert.equal(now, 9, 'it stops at the first pause after its budget');
  let frames = 1;
  while (!job.advance(8)) frames++;
  assert.ok(frames >= 3);
  assert.equal(job.answer, 'found');
  assert.equal(job.advance(8), true, 'a finished job stays finished');
  assert.equal(thinkAtOnce(function* () { yield; return 7; }()), 7);
});

test('only the time spent working counts towards the limit, and then the planner is told to hurry', () => {
  let now = 0, paces = [];
  const job = thinkInSlices(function* (pace) { while (!pace.hurry) { now += 5; paces.push(now); yield; } return 'best so far'; }, 40, () => now);
  let frames = 0;
  while (!job.advance(10)) { now += 1000; frames++; }
  assert.equal(job.answer, 'best so far');
  assert.equal(paces.length, 8, 'forty milliseconds of work, however long the pauses');
  assert.ok(frames >= 3);
});

test('in slices the computer and Magic aim choose exactly what they choose in one go, and pause often', () => {
  for (const snooker of [false, true]) {
    const { balls, legal } = crowded(snooker), before = JSON.stringify(balls);
    for (const difficulty of ['Beginner', 'Easy', 'Medium', 'Hard', 'Expert']) {
      const steady = () => .5;
      let pauses = 0, turn;
      const plan = planShot(balls, legal, difficulty, steady);
      while (!(turn = plan.next()).done) pauses++;
      assert.deepEqual(turn.value, chooseShot(balls, legal, difficulty, steady), difficulty);
      if (difficulty === 'Expert') assert.ok(pauses > 100, 'the longest thinking has ' + pauses + ' places to stop');
    }
    assert.deepEqual(thinkAtOnce(seekPot(balls, legal)), findPot(balls, legal));
    assert.equal(JSON.stringify(balls), before, 'thinking leaves the table alone');
  }
  configureTable('pool');
});

test('told to hurry, the computer still has a shot to play and stops looking', () => {
  const { balls, legal } = crowded(true);
  const count = pace => { let pauses = 0, turn; const plan = planShot(balls, legal, 'Expert', () => .5, false, {}, pace); while (!(turn = plan.next()).done) pauses++; return { pauses, shot: turn.value }; };
  const whole = count({}), hurried = count({ hurry: true });
  assert.ok(Number.isFinite(hurried.shot.angle) && hurried.shot.power > 0);
  assert.ok(hurried.pauses < whole.pauses / 2, hurried.pauses + ' of ' + whole.pauses);
  configureTable('pool');
});

/** An engine like Babylon's: it calls the match every frame, except while the graphics context is lost. */
function fakeEngine() {
  const signal = () => { const listeners = []; return { add: listener => listeners.push(listener), fire: () => listeners.forEach(listener => listener()) }; };
  const engine = { onContextLostObservable: signal(), onContextRestoredObservable: signal(), getDeltaTime: () => 16, runRenderLoop(frame) { this.frame = frame; } };
  const own = [];
  let now = 0;
  return { engine, nextFrame: frame => { own.push(frame); }, clock: () => now,
    tick(lost) { now += 20; const due = own.splice(0); if (!lost) engine.frame(); due.forEach(frame => frame()); } };
}

test('an error in one frame is reported once and the match goes on', () => {
  const { engine, nextFrame, clock, tick } = fakeEngine(), said = [], old = console.error;
  console.error = (...words) => said.push(words);
  try {
    let frames = 0;
    runMatchLoop(engine, () => { frames++; if (frames > 2 && frames < 6) throw new Error('bad frame'); }, nextFrame, clock);
    for (let i = 0; i < 10; i++) tick();
    assert.equal(frames, 10);
    assert.equal(said.length, 1);
  } finally { console.error = old; }
});

test('the match keeps running, without 3D, while the graphics context is lost', () => {
  const { engine, nextFrame, clock, tick } = fakeEngine(), frames = [];
  runMatchLoop(engine, (milliseconds, graphics) => frames.push([milliseconds, graphics]), nextFrame, clock);
  tick(); tick();
  engine.onContextLostObservable.fire();
  engine.onContextLostObservable.fire();
  for (let i = 0; i < 3; i++) tick(true);
  assert.deepEqual(frames, [[16, true], [16, true], [20, false], [20, false], [20, false]], 'one frame each time, with the time that really passed');
  engine.onContextRestoredObservable.fire();
  for (let i = 0; i < 3; i++) tick();
  assert.deepEqual(frames.slice(5), [[16, true], [16, true], [16, true]], 'the engine takes over again, alone');
});

test('the match itself thinks in slices and runs on the sturdy loop', async () => {
  const main = await read('src/main.ts');
  assert.doesNotMatch(main, /\b(?:chooseShot|findPot)\(/, 'nothing plans a shot in one go during a match');
  assert.doesNotMatch(main, /engine\.runRenderLoop\(/);
  assert.match(main, /runMatchLoop\(engine, \(elapsed, graphics\) => \{/);
  assert.match(main, /else if \(graphics && !cupShow\.covers\) scene\.render\(\);/);
  // A new game, a restored one or a break in the computer's turn throws its plan away.
  assert.equal(main.match(/cpuSweep = cpuPlan = undefined;/g).length, 3);
  assert.match(main, /if \(!cpuTurn\) cpuPlan = undefined;/);
  assert.match(main, /potSearch\.table !== tableNow\(\)\) \{ potSearch = undefined; return; \}/);
});

test('a picker full of portraits is still, and passes a drag on to the dialog around it', async () => {
  const skin = await read('src/skin.css');
  for (const rule of skin.match(/^.*\{ animation: av-(?:sway|breathe|nod)\b.*$/gm)) {
    assert.doesNotMatch(rule, /\.avatar-choice(?!:is\(:hover, :focus-visible, \[aria-pressed="true"\]\))/, rule);
  }
  assert.match(skin, /\.avatar-choice:not\(:hover, :focus-visible, \[aria-pressed="true"\]\) :is\(\.av-eyes, \.av-glow, \.av-glint\) \{ animation: none; \}/);
  for (const [rule] of skin.matchAll(/\.avatar-choice-buttons[^{]*\{[^}]*\}/g)) assert.doesNotMatch(rule, /overscroll-behavior/);
});
