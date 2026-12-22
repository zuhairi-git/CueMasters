import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/physics.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const physics = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
// `radius` is the pool ball here; tests that put snooker on the table read `physics.radius`.
const { radius, width, length, noseInset, cushions, pockets, pocketJaws, pocketTargets, pocketDropDistance, pocketMouthRadius, configureTable, tableSpecs, snookerScale, snookerMarks, poolMarks, rack, nineBallRack, step, strikeBall, isMoving, shotSpeed, strokeFor, throwAngle, sideRatio, blast, maxShotSpeed, maxBallSpeed, rollingDeceleration } = physics;
const ball = (x = 0, z = 0, vx = 0, vz = 0) => ({ x, z, vx, vz, spinX: vx, spinZ: vz, sideSpin: 0, pocketed: false });
const advance = (balls, time, dt = 1 / 300) => {
  for (let t = 0; t < time - 1e-9; t += dt) step(balls, Math.min(dt, time - t));
};
const energy = balls => balls.reduce((sum, b) => sum + b.vx ** 2 + b.vz ** 2 + 0.4 * (b.spinX ** 2 + b.spinZ ** 2 + (radius * b.sideSpin) ** 2), 0);

test('head-on collision transfers speed and reports the first object ball', () => {
  const balls = [ball(-2 * radius - 0.001, 0, 1), ball()];
  const before = energy(balls);
  assert.equal(step(balls, 1 / 300), 1);
  assert.ok(balls[0].vx < 0.03);
  assert.ok(balls[1].vx > 0.95);
  assert.ok(energy(balls) <= before);
});

test('cut collision deflects the cue and object balls to opposite sides', () => {
  const balls = [ball(-0.08, -0.025, 1), ball()];
  advance(balls, 0.035);
  assert.ok(balls[0].vz < 0);
  assert.ok(balls[1].vz > 0);
  assert.ok(balls[1].vx > 0);
});

test('sliding friction spends energy, transitions to rolling, and stops', () => {
  const b = ball();
  strikeBall(b, 0, 1, 0.7);
  const initial = energy([b]);
  advance([b], 0.15);
  assert.ok(energy([b]) < initial);
  assert.ok(Math.abs(b.vz - b.spinZ) < 1e-6);
  advance([b], 5);
  assert.equal(isMoving(b), false);
});

test('visible rotation follows spin through skid, roll, and sidespin', () => {
  const rolling = ball(0, 0, 0, 1);
  const skidding = ball();
  strikeBall(skidding, 0, 1, 1);
  advance([rolling], 0.03);
  advance([skidding], 0.03);
  const [x, y, z, w] = rolling.orientation;
  assert.ok(Math.abs(2 * Math.atan2(x, w) - rolling.z / radius) < 0.001);
  assert.equal(y, 0);
  assert.equal(z, 0);
  assert.ok(skidding.z > rolling.z * 0.95);
  assert.ok(skidding.orientation[0] < x * 0.1);

  const spinning = { ...ball(), sideSpin: 4 };
  step([spinning], 1 / 300);
  assert.ok(spinning.orientation[1] > 0);
  assert.equal(spinning.x, 0);
  assert.equal(spinning.z, 0);
  assert.ok(Math.abs(Math.hypot(...spinning.orientation) - 1) < 1e-12);
});

test('backspin draws the cue back after contact; topspin follows forward', () => {
  const shot = tip => {
    const balls = [ball(-2 * radius - 0.001), ball()];
    strikeBall(balls[0], 1, 0, 1.5, 0, tip);
    advance(balls, 0.12);
    return balls[0].vx;
  };
  assert.ok(shot(-0.78) < -0.1);
  assert.ok(shot(0.78) > 0.1);
});

test('a cushion rebounds the normal component and loses energy', () => {
  const b = ball(width / 2 - radius - 0.015, 0.3, 1, 0.2);
  const before = energy([b]);
  advance([b], 0.025);
  assert.ok(b.vx < -0.6 && b.vx > -0.85);
  assert.ok(b.x <= width / 2 - radius);
  assert.ok(energy([b]) < before);
});

test('cushion impacts emit rail sounds scaled to the incoming speed', () => {
  const events = [];
  const b = ball(width / 2 - radius - 0.015, 0.3, 2, 0);
  step([b], 1 / 30, (kind, strength) => events.push({ kind, strength }));
  const rails = events.filter(event => event.kind === 'rail');
  assert.equal(rails.length, 1);
  assert.ok(rails[0].strength > 1.5 && rails[0].strength <= 2);
});

test('each pocket admits a straight shot without an invisible cushion', () => {
  for (const p of pockets) {
    const dx = p.x, dz = p.z;
    const distance = Math.hypot(dx, dz);
    const nx = dx / distance, nz = dz / distance;
    const b = ball(p.x - nx * 0.16, p.z - nz * 0.16, nx, nz);
    advance([b], 0.25);
    assert.equal(b.pocketed, true, JSON.stringify(p));
    assert.equal(isMoving(b), false);
  }
});

test('corner and side pockets drop a ball at half overlap, even at rest', () => {
  for (const p of pockets) {
    // These distances bracket the half-area point of the visible circular opening.
    const [inside, outside] = [pocketDropDistance(p) - 0.00005, pocketDropDistance(p) + 0.00005];
    const toward = Math.hypot(p.x, p.z);
    const atDistance = distance => ball(p.x - distance * p.x / toward, p.z - distance * p.z / toward);
    const hanging = atDistance(outside);
    step([hanging], 1 / 300);
    assert.equal(hanging.pocketed, false, JSON.stringify(p));

    const dropping = atDistance(inside);
    const sounds = [];
    step([dropping], 1 / 300, type => sounds.push(type));
    assert.equal(dropping.pocketed, true, JSON.stringify(p));
    assert.equal(isMoving(dropping), false);
    step([dropping], 1 / 300, type => sounds.push(type));
    assert.deepEqual(sounds, ['pocket']);
  }
});

test('a ball grazing a pocket jaw rebounds rather than disappearing', () => {
  const b = ball(width / 2 - 0.1, 0.09, 1);
  advance([b], 0.15);
  assert.equal(b.pocketed, false);
  assert.ok(b.vx < 0);
});

test('fast shots do not tunnel through another ball at a large timestep', () => {
  const balls = [ball(-0.25, 0, 12), ball()];
  assert.equal(step(balls, 1 / 30), 1);
  assert.ok(balls[1].vx > 6 && balls[1].vx <= maxBallSpeed);
});

test('break remains finite, separates the rack, and eventually settles', () => {
  const balls = rack();
  strikeBall(balls[0], 0, 1, maxShotSpeed);
  advance(balls, 25);
  for (const b of balls) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z));
    if (b.pocketed) continue;
    assert.ok(Math.abs(b.x) < width / 2 + 0.07 && Math.abs(b.z) < length / 2 + 0.07);
    assert.equal(isMoving(b), false);
  }
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    if (balls[i].pocketed || balls[j].pocketed) continue;
    assert.ok(Math.hypot(balls[i].x - balls[j].x, balls[i].z - balls[j].z) >= 2 * radius - 0.0001);
  }
});

test('small rack variations change the spread of identical breaks', () => {
  const makeRack = seed => rack(false, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const first = makeRack(1), second = makeRack(2);
  for (const balls of [first, second]) {
    assert.deepEqual(balls[1], rack()[1]);
    assert.ok(balls[8].z > balls[1].z && Math.abs(balls[8].x) < 0.001);
    assert.ok(balls[7].x < -0.14 && balls[15].x > 0.14);
    for (let i = 1; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      assert.ok(Math.hypot(balls[i].x - balls[j].x, balls[i].z - balls[j].z) >= 2 * radius);
    }
    strikeBall(balls[0], 0, 1, maxShotSpeed);
    advance(balls, 2);
  }
  const spreadDifference = first.slice(1).reduce((total, b, i) =>
    total + Math.hypot(b.x - second[i + 1].x, b.z - second[i + 1].z), 0);
  assert.ok(spreadDifference > 0.2);
});

test('equal elapsed time gives consistent results across caller frame rates', () => {
  const a = [ball(0, 0.2, 0.8, 0.3)];
  const b = structuredClone(a);
  advance(a, 2, 1 / 30);
  advance(b, 2, 1 / 144);
  assert.ok(Math.hypot(a[0].x - b[0].x, a[0].z - b[0].z) < 0.01);
  assert.ok(Math.hypot(a[0].vx - b[0].vx, a[0].vz - b[0].vz) < 0.01);
});


test('shot strength is bounded, monotonic, and gives finer control for soft shots', () => {
  assert.equal(shotSpeed(0), 0);
  assert.equal(shotSpeed(-10), 0);
  assert.equal(shotSpeed(NaN), 0);
  assert.equal(shotSpeed(100), maxShotSpeed);
  assert.ok(shotSpeed(0.2) < shotSpeed(0.5) && shotSpeed(0.5) < shotSpeed(1));
  assert.ok(shotSpeed(0.2) < 0.2 * maxShotSpeed);
  const b = ball();
  strikeBall(b, 10, 0, 999, 999, 999);
  assert.equal(b.vx, maxShotSpeed);
  assert.ok(Number.isFinite(energy([b])));
});

test('all pocket approaches stay contained at soft, hard, and excessive speeds', () => {
  for (const pocket of pockets) for (const offset of [-0.5, -0.25, 0, 0.25, 0.5]) for (const speed of [0.3, 2, 4.3, maxShotSpeed, 9]) {
    const toward = Math.atan2(pocket.x, pocket.z);
    const startX = pocket.x - Math.sin(toward) * 0.25;
    const startZ = pocket.z - Math.cos(toward) * 0.25;
    const b = ball(startX, startZ, Math.sin(toward + offset) * speed, Math.cos(toward + offset) * speed);
    for (let frame = 0; frame < 60; frame++) {
      step([b], 1 / 30);
      assert.ok(Number.isFinite(energy([b])));
      if (b.pocketed) break;
      assert.ok(Math.abs(b.x) <= width / 2 + 0.04001 && Math.abs(b.z) <= length / 2 + 0.04001, JSON.stringify(b));
      assert.ok(Math.hypot(b.vx, b.vz) <= maxBallSpeed + 1e-8);
    }
  }
});

test('non-finite inputs and escaped positions recover to a finite contained state', () => {
  const balls = [ball(10, -10, Infinity, NaN), ball(NaN, Infinity)];
  step(balls, 1 / 30);
  for (const b of balls) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z) && Number.isFinite(energy([b])));
    assert.ok(Math.abs(b.x) <= width / 2 + 0.04 && Math.abs(b.z) <= length / 2 + 0.04);
  }
});

test('six hard breaks with varied spin never leave the frame or gain energy', () => {
  for (let shot = 0; shot < 6; shot++) {
    const balls = rack();
    const angle = (shot - 2.5) * 0.03;
    strikeBall(balls[0], Math.sin(angle), Math.cos(angle), maxShotSpeed, (shot % 3 - 1) * 0.4, shot % 2 ? 0.5 : -0.5);
    let previousEnergy = energy(balls);
    for (let frame = 0; frame < 300; frame++) {
      step(balls, 1 / 30);
      const currentEnergy = energy(balls);
      assert.ok(currentEnergy <= previousEnergy + 1e-6);
      previousEnergy = currentEnergy;
      for (const b of balls) if (!b.pocketed) assert.ok(Math.abs(b.x) <= width / 2 + 0.04001 && Math.abs(b.z) <= length / 2 + 0.04001);
    }
  }
});

const onTable = (game, run) => {
  configureTable(game);
  try { return run(); } finally { configureTable('pool'); }
};
const corner = () => pockets.findIndex(p => p.x > 0 && p.z > 0);
const middle = () => pockets.findIndex(p => p.x > 0 && p.z === 0);
const degrees = (ax, az, bx, bz) => Math.acos((ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz))) * 180 / Math.PI;
// Narrowest gap between the two jaws of a pocket, sampling along each.
function narrowest(index) {
  const sample = jaw => jaw.slice(1).flatMap(([x, z], i) =>
    Array.from({ length: 21 }, (_, step) => [jaw[i][0] + (x - jaw[i][0]) * step / 20, jaw[i][1] + (z - jaw[i][1]) * step / 20]));
  const [first, second] = pocketJaws[index].map(sample);
  return Math.min(...first.flatMap(a => second.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))));
}

test('pool pockets are cut to WPA proportions', () => {
  const ballWidth = 2 * radius;
  for (const [index, mouth, facing] of [[corner(), [2, 2.06], 142], [middle(), [2.22, 2.28], 104]]) {
    const [first, second] = pocketJaws[index];
    const gap = Math.hypot(first[0][0] - second[0][0], first[0][1] - second[0][1]) / ballWidth;
    assert.ok(gap >= mouth[0] && gap <= mouth[1], 'mouth ' + gap);
    // Pool cushions end in a point: the mouth is the narrowest the pocket's entry gets.
    assert.ok(narrowest(index) / ballWidth < gap);
    for (const jaw of pocketJaws[index]) {
      assert.equal(jaw.length, 2);
      // The entrance angle is measured between the cushion nose and the facing.
      const nose = cushions.find(c => !c.jaw && [[c.ax, c.az, c.bx, c.bz], [c.bx, c.bz, c.ax, c.az]].some(([x, z]) => x === jaw[0][0] && z === jaw[0][1]));
      const [farX, farZ] = nose.ax === jaw[0][0] && nose.az === jaw[0][1] ? [nose.bx, nose.bz] : [nose.ax, nose.az];
      const angle = degrees(farX - jaw[0][0], farZ - jaw[0][1], jaw[1][0] - jaw[0][0], jaw[1][1] - jaw[0][1]);
      assert.ok(Math.abs(angle - facing) <= 1, 'facing ' + angle);
    }
  }
  // Cloth between the line across the cushion ends and the lip of the drop.
  const [a, b] = pocketJaws[corner()].map(jaw => jaw[0]);
  const p = pockets[corner()];
  const shelf = (Math.hypot(p.x - (a[0] + b[0]) / 2, p.z - (a[1] + b[1]) / 2) - pocketMouthRadius(p)) / ballWidth;
  assert.ok(shelf > 0.3 && shelf < 1, 'shelf ' + shelf);
  assert.ok(Math.abs(rack()[1].z - poolMarks.footSpot) < 1e-9 && Math.abs(rack()[1].x) < 1e-9);
  assert.ok(Math.abs(nineBallRack()[1].z - poolMarks.footSpot) < 1e-9);
  assert.ok(Math.abs(poolMarks.footSpot - (length / 2 - noseInset) / 2) < 1e-9 && poolMarks.headString === -poolMarks.footSpot);
});

test('the snooker table keeps the proportions of a real one', () => onTable('snooker', () => {
  const playingWidth = width - 2 * noseInset, playingLength = length - 2 * noseInset;
  assert.ok(Math.abs(playingLength / playingWidth / (3569 / 1778) - 1) < 0.001);
  const millimetres = metres => metres / snookerScale * 1000;
  // A 52.5 mm ball, enlarged 1.4 times for play: smaller than a pool ball, as it is in life.
  assert.ok(Math.abs(millimetres(2 * physics.radius) / 52.5 - 1.4) < 0.001);
  assert.ok(physics.radius / tableSpecs.pool.ball > 0.7 && physics.radius / tableSpecs.pool.ball < 0.8);
  assert.ok(Math.abs(millimetres(snookerMarks.baulk + playingLength / 2) - 737) < 0.5);
  assert.ok(Math.abs(millimetres(snookerMarks.d) - 292) < 0.5);
  const [yellow, green, brown, blue, pink, black] = snookerMarks.spots;
  assert.ok(Math.abs(millimetres(playingLength / 2 - black[1]) - 324) < 0.5);
  assert.deepEqual(blue, [0, 0]);
  assert.ok(Math.abs(pink[1] - playingLength / 4) < 1e-9 && pink[0] === 0);
  assert.deepEqual([yellow[0], green[0], brown[0]], [snookerMarks.d, -snookerMarks.d, 0]);
  assert.ok([yellow, green, brown].every(spot => spot[1] === snookerMarks.baulk));
  // Jaws curve into the pocket: about 3.5 in across the fall of a corner and 4.1 in across a
  // middle pocket, measured where the curve of each cushion ends.
  const ballWidth = 2 * physics.radius;
  const fall = index => { const [a, b] = pocketJaws[index].map(jaw => jaw.at(-2)); return Math.hypot(a[0] - b[0], a[1] - b[1]) / ballWidth; };
  assert.ok(Math.abs(fall(corner()) - 1.69) < 0.02, 'corner fall ' + fall(corner()));
  assert.ok(Math.abs(narrowest(corner()) / ballWidth - 1.69) < 0.02);
  assert.ok(Math.abs(fall(middle()) - 1.98) < 0.02, 'middle fall ' + fall(middle()));
  assert.ok(pocketJaws.every(jaws => jaws.length === 2 && jaws.every(jaw => jaw.length > 3)));
  // Both are tighter against the ball than a pool pocket's mouth.
  assert.ok(fall(corner()) < tableSpecs.pool.corner.opening && fall(middle()) < tableSpecs.pool.side.opening);
}));

test('a snooker frame is set on its spots', () => {
  const balls = rack(true);
  const ballWidth = 2 * tableSpecs.snooker.ball;
  assert.equal(balls.length, 22);
  snookerMarks.spots.forEach(([x, z], i) => assert.deepEqual([balls[16 + i].x, balls[16 + i].z], [x, z]));
  const [, , , , pink, black] = snookerMarks.spots;
  // The apex red sits just behind the pink, and the pack ends short of the black.
  assert.ok(balls[1].x === 0 && balls[1].z - pink[1] > ballWidth && balls[1].z - pink[1] < ballWidth + 0.004);
  assert.ok(balls.slice(1, 16).every(red => red.z > pink[1] && red.z < black[1] - ballWidth));
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    assert.ok(Math.hypot(balls[i].x - balls[j].x, balls[i].z - balls[j].z) >= ballWidth);
  }
  // The cue ball starts in the D.
  assert.ok(balls[0].z < snookerMarks.baulk && Math.hypot(balls[0].x, balls[0].z - snookerMarks.baulk) < snookerMarks.d - tableSpecs.snooker.ball);
});

// Widest unbroken lane of straight paths that drops, in balls, for a ball arriving at `speed`.
function acceptance(index, turn, speed) {
  const p = pockets[index], r = physics.radius;
  const axis = p.z === 0 ? [Math.sign(p.x), 0] : [Math.sign(p.x) * Math.SQRT1_2, Math.sign(p.z) * Math.SQRT1_2];
  const angle = turn * Math.PI / 180;
  const dx = axis[0] * Math.cos(angle) - axis[1] * Math.sin(angle), dz = axis[0] * Math.sin(angle) + axis[1] * Math.cos(angle);
  const column = 0.05, from = 0.3;
  let run = 0, best = 0;
  for (let i = -40; i <= 40; i++) {
    const offset = i * column * 2 * r;
    const x = p.x - dx * from - dz * offset, z = p.z - dz * from + dx * offset;
    if (Math.abs(x) > width / 2 - noseInset - r || Math.abs(z) > length / 2 - noseInset - r) { run = 0; continue; }
    const pace = Math.sqrt(speed * speed + 2 * rollingDeceleration * from);
    const b = ball(x, z, dx * pace, dz * pace);
    for (let t = 0; t < 3 && isMoving(b); t += 0.01) step([b], 0.01);
    run = b.pocketed && Math.hypot(b.x - p.x, b.z - p.z) < 0.12 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best * column;
}

test('pockets play to their size: generous at pocket speed, tighter in snooker', () => {
  const pool = onTable('pool', () => ({
    corner: acceptance(corner(), 0, 0.8), hard: acceptance(corner(), 0, 4), rail: acceptance(corner(), 44, 0.8),
    middle: acceptance(middle(), 0, 0.8), angled: acceptance(middle(), 50, 0.8),
  }));
  const snooker = onTable('snooker', () => ({
    corner: acceptance(corner(), 0, 0.8), hard: acceptance(corner(), 0, 4), rail: acceptance(corner(), 44, 0.8),
    middle: acceptance(middle(), 0, 0.8), angled: acceptance(middle(), 50, 0.8),
  }));
  // A pool corner mouth leaves about a ball of room; its facings help a soft ball and reject a hard one.
  assert.ok(pool.corner >= 1.15 && pool.corner <= 1.5, 'pool corner ' + pool.corner);
  assert.ok(pool.hard >= 0.8 && pool.hard <= pool.corner, 'pool corner at pace ' + pool.hard);
  assert.ok(pool.rail >= 0.5, 'pool along the rail ' + pool.rail);
  assert.ok(pool.middle >= 1.4 && pool.middle <= 1.85 && pool.angled >= 0.7, 'pool side ' + pool.middle + ' ' + pool.angled);
  // A snooker corner leaves about 0.7 of a ball between the jaws, and they curve a soft ball in.
  assert.ok(snooker.corner >= 0.7 && snooker.corner <= 1.1, 'snooker corner ' + snooker.corner);
  assert.ok(snooker.hard >= 0.65, 'snooker corner at pace ' + snooker.hard);
  assert.ok(snooker.rail >= 0.4, 'snooker along the cushion ' + snooker.rail);
  assert.ok(snooker.middle >= 1.3 && snooker.middle <= 1.8 && snooker.angled >= 0.45, 'snooker middle ' + snooker.middle + ' ' + snooker.angled);
  for (const shot of ['corner', 'rail', 'angled']) assert.ok(snooker[shot] < pool[shot], shot);
});

test('a ball sent at the way into any pocket drops at every pace, in both games', () => {
  for (const game of ['pool', 'snooker']) onTable(game, () => {
    pockets.forEach((p, index) => {
      // Straight down the pocket at any pace, and from the middle of the table at the pocket's
      // target. A pool corner taken at an angle and at pace rattles off the near facing unless
      // it favours the far side, as on a real table, so that shot is only asked of up to 1.5 m/s.
      const straight = p.z === 0 ? [Math.sign(p.x), 0] : [Math.sign(p.x) * Math.SQRT1_2, Math.sign(p.z) * Math.SQRT1_2];
      const target = pocketTargets[index];
      const reach = Math.hypot(target.x, target.z);
      const paces = [0.25, 0.6, 1.5, 3, 4.3];
      const angled = game === 'pool' && p.z !== 0 ? paces.slice(0, 3) : paces;
      for (const [dx, dz, aim, speeds] of [[...straight, p, paces], [target.x / reach, target.z / reach, target, angled]]) for (const speed of speeds) {
        const pace = Math.sqrt(speed * speed + 2 * rollingDeceleration * 0.3);
        const b = ball(aim.x - dx * 0.3, aim.z - dz * 0.3, dx * pace, dz * pace);
        advance([b], 3);
        assert.equal(b.pocketed, true, game + ' ' + speed + ' ' + JSON.stringify(p));
      }
    });
    // A ball running along the cushion finds the corner pocket.
    for (const speed of [1, 2.5]) {
      const b = ball(width / 2 - noseInset - physics.radius, 0.5, 0, speed);
      advance([b], 3);
      assert.equal(b.pocketed, true, game + ' along the cushion at ' + speed);
    }
  });
});

test('snooker pockets still accept straight and rail-hugging pots', () => {
  configureTable('snooker');
  try {
    for (const p of pockets) {
      const distance = Math.hypot(p.x, p.z);
      const b = ball(p.x - p.x / distance * 0.16, p.z - p.z / distance * 0.16, p.x / distance, p.z / distance);
      advance([b], 0.6);
      assert.equal(b.pocketed, true, JSON.stringify(p));
    }
    const hugging = ball(width / 2 - 0.04, 0.5, 0, 2);
    advance([hugging], 1.5);
    assert.equal(hugging.pocketed, true);
    assert.equal(pockets.length, 6);
  } finally {
    configureTable('pool');
  }
});

test('draw comes back a believable distance, not the length of the table', () => {
  const P = physics;
  const ball = z => ({ x: 0, z, vx: 0, vz: 0, pocketed: false, spinX: 0, spinZ: 0, sideSpin: 0 });
  // Straight-in draw shot; the object ball leaves the table at contact so it can't kiss back.
  const drawBack = (gap, power, tip) => {
    const object = ball(1.1), cue = ball(1.1 - gap), balls = [cue, object];
    P.strikeBall(cue, 0, 1, P.shotSpeed(power), 0, tip);
    let contact, furthest = Infinity;
    for (let i = 0; i < 4000 && balls.some(P.isMoving); i++) {
      P.step(balls, 1 / 200);
      if (contact === undefined && object.vz > 0) { contact = cue.z; object.pocketed = true; }
      if (contact !== undefined) furthest = Math.min(furthest, cue.z);
    }
    return contact === undefined ? 0 : contact - furthest;
  };
  const medium = drawBack(0.3, 0.75, -0.78);
  assert.ok(medium > 0.6 && medium < 1.6, `medium stroke, full draw, close: ${medium.toFixed(2)} m`);
  const long = drawBack(1.5, 1, -0.78);
  assert.ok(long > 0.4 && long < 1.9, `full power, full draw, 1.5 m away: ${long.toFixed(2)} m`);
  assert.ok(drawBack(0.3, 0.55, -0.78) < 0.5, 'a soft stroke only draws a little');
  assert.ok(drawBack(0.3, 0.75, -0.3) < 0.2, 'a touch of draw is a touch of draw');
});

test('a stroke and its speed convert back and forth', () => {
  for (const power of [0, .1, .5, .9, 1]) assert.ok(Math.abs(strokeFor(shotSpeed(power)) - power) < 1e-9);
  assert.equal(strokeFor(99), 1);
});

test('a full break opens every ball in the rack', () => {
  for (const make of [() => rack(), () => nineBallRack()]) {
    const balls = make(), start = structuredClone(balls);
    strikeBall(balls[0], .003, 1, maxShotSpeed);
    advance(balls, 3);
    const moved = balls.slice(1).filter((b, i) => !start[i + 1].pocketed && (b.pocketed || Math.hypot(b.x - start[i + 1].x, b.z - start[i + 1].z) > .1));
    assert.ok(moved.length >= start.filter(b => !b.pocketed).length - 2, 'moved ' + moved.length);
  }
});

test('a bank runs on off the cushion instead of dying', () => {
  const b = ball(.2, .3, 2, 0);
  advance([b], .8);
  assert.ok(b.vx < -1 && b.vx > -1.6, 'leaves at ' + b.vx);
});

test('side spin bends the cue ball only, and gains nothing', () => {
  const cue = ball(0, -1), object = ball(.3, -1);
  for (const b of [cue, object]) strikeBall(b, 0, 1, 2, .78);
  const balls = [cue, object];
  let before = energy(balls);
  for (let i = 0; i < 90; i++) { step(balls, 1 / 300); const now = energy(balls); assert.ok(now <= before + 1e-9); before = now; }
  assert.ok(cue.x > .005);
  assert.equal(object.x, .3);
});

test('side spin turns the object ball a little and passes some spin on', () => {
  const thrown = tip => {
    const balls = [ball(0, -.3), ball()];
    strikeBall(balls[0], 0, 1, 1.5, tip);
    // Straighten the swerve so only the contact is measured.
    balls[1].x = traceless(balls[0], tip);
    while (!balls[1].vz) step(balls, 1 / 300);
    return balls[1];
  };
  const traceless = (cue, tip) => { const free = { ...cue }; while (free.z < -2 * radius) step([free], 1 / 300); return free.x; };
  const right = thrown(.78), left = thrown(-.78);
  assert.ok(right.vx < 0 && left.vx > 0, 'right-hand side throws it left');
  assert.ok(Math.abs(right.vx / right.vz) < .06);
  assert.ok(Math.sign(right.sideSpin) !== Math.sign(left.sideSpin) && right.sideSpin !== 0);
  assert.equal(throwAngle(1, 0, 0), 0);
  assert.ok(sideRatio(.78) > 0);
});

test('powers: a heavy cue ball ploughs on, magnets gather, a blast scatters', () => {
  const after = power => { const balls = [ball(0, -.2), ball()]; strikeBall(balls[0], 0, 1, 2); for (let i = 0; i < 60; i++) step(balls, 1 / 300, undefined, undefined, undefined, undefined, power); return balls; };
  assert.ok(after({ heavy: 3 })[0].vz > after()[0].vz + .4);
  assert.ok(after({ heavy: 3 })[1].vz > after()[1].vz);

  const pocket = pockets[0];
  const reach = 1 - .2 / Math.hypot(pocket.x, pocket.z);
  const nearby = () => [ball(0, 0), ball(pocket.x * reach, pocket.z * reach)];
  const pulled = nearby(), left = nearby();
  for (let i = 0; i < 600; i++) { step(pulled, 1 / 300, undefined, undefined, undefined, undefined, { magnet: 1.2 }); step(left, 1 / 300); }
  assert.equal(pulled[1].pocketed, true);
  assert.equal(pulled[0].x, 0);
  assert.equal(left[1].pocketed, false);

  const scattered = [ball(), ball(.1, 0), ball(0, -.2), ball(.6, 1), { ...ball(.05, .05), pocketed: true }];
  assert.deepEqual(blast(scattered, 0, 0, 2.5), [1, 2]);
  assert.ok(scattered[1].vx > 1 && scattered[2].vz < 0);
  assert.equal(scattered[0].vx, 0);
  assert.equal(scattered[3].vx, 0);
});
