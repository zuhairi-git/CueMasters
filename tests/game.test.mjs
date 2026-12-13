import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';
const { poolTargets, resolvePoolShot, snookerRemainingPoints } = await loadSource('pool-rules');
const { cuePose, cueLength } = await loadSource('cue-geometry');
const { rack, radius, width, isMoving, shotSpeed, step, strikeBall } = await loadSource('physics');
const { validGame } = await loadSource('saved-game');
const { pocketDropDuration, pocketDropImpact, pocketDropPose, startPocketDrop } = await loadSource('pocket-drop');
const shot = overrides => resolvePoolShot({ turn: 0, groups: [null, null], targets: [1,2,3,4,5,6,7,9,10,11,12,13,14,15], firstContact: 1, potted: [], scratch: false, breaking: false, ...overrides });

test('a pocket drop starts at the lip, sinks toward the centre, and fades out', () => {
  const ball = { ...rack()[0], x: width / 2 - 0.03, z: 0, pocketed: true };
  const drop = startPocketDrop(ball, 1);
  assert.deepEqual(pocketDropPose(drop), { x: ball.x, z: 0, y: radius, scale: 1, opacity: 1 });
  drop.elapsed = pocketDropImpact;
  const impact = pocketDropPose(drop);
  assert.ok(impact.x > ball.x && impact.x < drop.pocket.x);
  assert.ok(impact.y < 0 && impact.opacity > 0);
  drop.elapsed = pocketDropDuration;
  const end = pocketDropPose(drop);
  assert.equal(end.x, drop.pocket.x);
  assert.equal(end.opacity, 0);
  assert.ok(end.y < impact.y && end.scale < impact.scale);
});

test('a legal pot assigns solids and stripes and retains the turn', () => {
  const result = shot({ potted: [1] });
  assert.deepEqual(result.groups, ['Solids', 'Stripes']);
  assert.equal(result.turn, 0);
});
test('miss and scratch switch players; scratch does not assign a group', () => {
  assert.equal(shot({}).turn, 1);
  const scratch = shot({ potted: [9], scratch: true });
  assert.equal(scratch.turn, 1);
  assert.equal(scratch.foul, true);
  assert.deepEqual(scratch.groups, [null, null]);
});
test('break leaves the table open and respots the eight', () => {
  const result = shot({ breaking: true, potted: [1,8] });
  assert.deepEqual(result.groups, [null, null]);
  assert.equal(result.respotEight, true);
  assert.equal(result.winner, undefined);
});
test('wrong group is a foul; an early eight loses; a legal eight wins', () => {
  assert.equal(shot({ groups: ['Solids','Stripes'], targets: [1], firstContact: 9 }).foul, true);
  assert.equal(shot({ potted: [8] }).winner, 1);
  assert.equal(shot({ targets: [8], firstContact: 8, potted: [8], calledPocket: 0, eightPocket: 0 }).winner, 0);
  assert.equal(shot({ targets: [8], firstContact: 8, potted: [8], scratch: true }).winner, 1);
});
test('the eight becomes eligible only after the assigned group is cleared', () => {
  const gone = Array(16).fill(false);
  assert.equal(poolTargets(gone, 'Solids').includes(8), false);
  for (let i = 1; i <= 7; i++) gone[i] = true;
  assert.deepEqual(poolTargets(gone, 'Solids'), [8]);
});
test('cue shaft stays above cloth, rail, and a ball behind the cue ball', () => {
  const balls = rack().slice(0,2);
  Object.assign(balls[0], {x: 0, z: 0});
  Object.assign(balls[1], {x: 0, z: -0.2});
  const pose = cuePose(balls, 0, 1, 0, -0.7, 0);
  assert.ok(pose.center.y > radius * 2);
  const tipZ = pose.center.z + pose.direction.z * cueLength / 2;
  const tipY = pose.center.y + pose.direction.y * cueLength / 2;
  const atBall = tipY + (tipZ + 0.2) * (-pose.direction.y / pose.direction.z);
  assert.ok(atBall >= 2 * radius + 0.01);
  Object.assign(balls[0], { x: width / 2 - radius - 0.01, z: 0.2 });
  const railPose = cuePose(balls.slice(0,1), -1, 0, 0, 0, 0);
  assert.ok(railPose.center.y > 0.08);
});
test('corrupt saves and unbounded network states are rejected', () => {
  for (const bad of [null, {}, {version: 1}, {version: 1, balls: [{x: Infinity}]}]) assert.equal(validGame(bad), false);
});

const { directionToBall, traceShot } = await loadSource('aim-guide');
test('aim direction points from the cue ball to the selected object ball', () => {
  assert.deepEqual(directionToBall({ x: 1, z: 2 }, { x: 4, z: 6 }), { x: 0.6, z: 0.8 });
  assert.equal(directionToBall({ x: 1, z: 2 }, { x: 1, z: 2 }), undefined);
});
test('object-ball guide reaches an aligned pocket and stops at an intervening ball', () => {
  const make = (x,z) => ({x,z,vx:0,vz:0,spinX:0,spinZ:0,sideSpin:0,pocketed:false});
  const balls = [make(0,0), make(0.25,0)];
  const guide = traceShot(balls, 1, 0);
  assert.equal(guide.target, 1);
  assert.ok(guide.pocket && guide.pocket.x > 0 && guide.pocket.z === 0);
  assert.ok(guide.impact.x < balls[1].x - radius);
  balls.push(make(0.4, 0));
  const blocked = traceShot(balls, 1, 0);
  assert.equal(blocked.pocket, undefined);
  assert.ok(blocked.objectEnd.x < 0.4);
});

test('saved games round-trip with a moving shot, groups, turn and aim lock', () => {
  const saved = {
    version:1, balls:rack(), snooker:false, versusComputer:true, onlineMode:false,
    turn:1, scores:[0,0], groups:['Solids','Stripes'], breaking:false, shotWasBreak:false,
    colourAfterRed:false, finished:false, firstContact:9, shotTargets:[9,10,11,12,13,14,15],
    previouslyPocketed:Array(16).fill(false), rolling:true, placement:undefined,
    aim:[0,1], strike:0, shotPower:0.6, tip:[0.1,-0.2], aimLocked:false,
  };
  saved.balls[0].vz = 1.5;
  assert.equal(validGame(saved), true);
  saved.balls[0].orientation = [0.6, 0, 0, 0.8];
  const restored = JSON.parse(JSON.stringify(saved));
  assert.equal(validGame(restored), true);
  assert.equal(restored.balls[0].vz, 1.5);
  assert.deepEqual(restored.balls[0].orientation, saved.balls[0].orientation);
  assert.deepEqual(restored.groups, ['Solids','Stripes']);
  assert.equal(restored.turn, 1);
  const finished = { ...restored, onlineMode: true, finished: true, winner: 1, rolling: false,
    forfeit: { peerName: 'Opponent', result: 'City completed' } };
  assert.equal(validGame(JSON.parse(JSON.stringify(finished))), true);
  assert.equal(validGame({ ...finished, finished: false }), false);
  assert.equal(validGame({ ...finished, forfeit: null }), false);
  // An online save keeps the seat this device plays; only an online save can, and only seat 0 or 1.
  assert.equal(validGame({ ...finished, forfeit: undefined, seat: 1 }), true);
  assert.equal(validGame({ ...finished, forfeit: undefined, seat: 0 }), true);
  assert.equal(validGame({ ...finished, forfeit: undefined, seat: 2 }), false);
  assert.equal(validGame({ ...finished, forfeit: undefined, onlineMode: false, seat: 1 }), false);
  restored.balls[0].orientation = [0, 0, 0, 0];
  assert.equal(validGame(restored), false);
  delete restored.balls[0].orientation;
  restored.balls[0].x = 99;
  assert.equal(validGame(restored), false);
});



test('the black eight must enter the called pocket', () => {
  const base = { targets: [8], firstContact: 8, potted: [8] };
  assert.equal(shot({...base, calledPocket: 2, eightPocket: 2}).winner, 0);
  assert.equal(shot({...base, calledPocket: 2, eightPocket: 3}).winner, 1);
  assert.equal(shot({...base, eightPocket: 2}).winner, 1);
});

test('the beginner computer can win by calling and potting a makeable eight', async () => {
  const { chooseShot } = await loadSource('opponent');
  const balls = rack();
  balls.forEach((ball, index) => { ball.pocketed = index !== 0 && index !== 8; });
  Object.assign(balls[0], { x: .15, z: .02 });
  Object.assign(balls[8], { x: .43, z: 0 });
  const shot = chooseShot(balls, [8], 'Beginner', () => .8);
  assert.equal(shot.pocket, 4);
  strikeBall(balls[0], Math.sin(shot.angle), Math.cos(shot.angle), shotSpeed(shot.power));
  for (let tick = 0; tick < 1800 && balls.some(isMoving); tick++) step(balls, 1 / 300);
  assert.equal(balls[8].pocketed, true);
  assert.equal(balls[0].pocketed, false);
});

test('snooker remaining points computes max available break across frame states', () => {
  const pocketed = Array(22).fill(false);
  // Initial frame: 15 reds + colours = 15*8 + 27 = 147
  assert.equal(snookerRemainingPoints(pocketed, false), 147);
  // One red potted, colour after red: 14 reds left, plus colour now (7) = 7 + 14*8 + 27 = 146
  pocketed[1] = true;
  assert.equal(snookerRemainingPoints(pocketed, true), 146);
  // All 15 reds potted, colour after red: 7 + 27 = 34
  for (let i = 1; i <= 15; i++) pocketed[i] = true;
  assert.equal(snookerRemainingPoints(pocketed, true), 34);
  // All 15 reds potted, colours in sequence: 27
  assert.equal(snookerRemainingPoints(pocketed, false), 27);
  // Yellow potted: 25
  pocketed[16] = true;
  assert.equal(snookerRemainingPoints(pocketed, false), 25);
  // Only pink and black left: 6 + 7 = 13
  pocketed[17] = pocketed[18] = pocketed[19] = true;
  assert.equal(snookerRemainingPoints(pocketed, false), 13);
  // Only black left: 7
  pocketed[20] = true;
  assert.equal(snookerRemainingPoints(pocketed, false), 7);
  // All colours potted: 0
  pocketed[21] = true;
  assert.equal(snookerRemainingPoints(pocketed, false), 0);
});

test('medium, hard, and expert computers successfully pot makeable shots', async () => {
  const { chooseShot } = await loadSource('opponent');
  for (const diff of ['Medium', 'Hard', 'Expert']) {
    const balls = rack();
    balls.forEach((ball, index) => { ball.pocketed = index !== 0 && index !== 1; });
    Object.assign(balls[0], { x: 0.15, z: 0.02 });
    Object.assign(balls[1], { x: 0.43, z: 0 });
    const shot = chooseShot(balls, [1], diff, () => 0.5);
    assert.ok(shot);
    assert.equal(shot.pocket, 4);
    strikeBall(balls[0], Math.sin(shot.angle), Math.cos(shot.angle), shotSpeed(shot.power));
    for (let tick = 0; tick < 1800 && balls.some(isMoving); tick++) step(balls, 1 / 300);
    assert.equal(balls[1].pocketed, true, diff + ' should pot object ball');
    assert.equal(balls[0].pocketed, false, diff + ' should not scratch');
  }
});

test('expert computer selects high value colour when colour after red is active in snooker', async () => {
  const { chooseShot } = await loadSource('opponent');
  const balls = rack(true);
  for (let i = 1; i <= 15; i++) balls[i].pocketed = true;
  Object.assign(balls[0], { x: -0.15, z: 0.95 });
  Object.assign(balls[21], { x: 0.15, z: 1.05 });
  const legal = [16, 17, 18, 19, 20, 21];
  const shot = chooseShot(balls, legal, 'Expert', () => 0.5);
  assert.ok(shot);
  strikeBall(balls[0], Math.sin(shot.angle), Math.cos(shot.angle), shotSpeed(shot.power));
  for (let tick = 0; tick < 1800 && balls.some(isMoving); tick++) step(balls, 1 / 300);
  assert.equal(balls[21].pocketed, true, 'Expert should pot the black ball');
  assert.equal(balls[0].pocketed, false, 'Expert should not scratch');
});

test('saved games carry the match id and stats, and saves from before them still load', async () => {
  const { createMatchStats, recordShot } = await loadSource('match-stats');
  const saved = {
    version:1, balls:rack(), snooker:false, versusComputer:true, onlineMode:false,
    turn:0, scores:[0,0], groups:[null,null], breaking:false, shotWasBreak:false,
    colourAfterRed:false, finished:false, shotTargets:[1,2,3], previouslyPocketed:[], rolling:false,
    aim:[0,1], strike:0, shotPower:0, tip:[0,0], aimLocked:false,
  };
  assert.equal(validGame(saved), true, 'an old save without match stats');
  const stats = createMatchStats('pool');
  recordShot(stats, 0, { potted: [1], foul: false, visitContinues: true, needed: 8 });
  const current = JSON.parse(JSON.stringify({ ...saved, matchId: 'match-1', stats }));
  assert.equal(validGame(current), true);
  assert.equal(validGame({ ...current, matchId: '' }), false);
  assert.equal(validGame({ ...current, matchId: 7 }), false);
  assert.equal(validGame({ ...current, stats: { ...stats, seats: [] } }), false);
  assert.equal(validGame({ ...current, stats: createMatchStats('snooker') }), false, 'stats belong to the game on the table');
  assert.equal(validGame({ ...current, nineBall: true, stats: createMatchStats('nineball') }), true);
});
