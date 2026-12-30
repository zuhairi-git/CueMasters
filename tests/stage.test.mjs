import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSource } from './load-source.mjs';
import { fakeCanvas } from './fake-canvas.mjs';
const { careerTable, challengeTable, championshipInlays, railSights } = await loadSource('table-finishes');
const { StageTable } = await loadSource('stage');
const { useSurfaces } = await loadSource('stage-canvas');
const { lampRow, paintTable } = await loadSource('stage-table');
const { guidePlan } = await loadSource('stage-guides');
const { StageEffects, readImpacts } = await loadSource('stage-fx');
const { glyphSize, rgb, shadeBall } = await loadSource('stage-ball');
const { blast, configureTable, cushions, pockets, rack, radius, step, strikeBall, width, length } = await loadSource('physics');
useSurfaces((w, h) => fakeCanvas(w, h));

const state = (extra = {}) => ({ balls: rack(), aim: { x: 0, z: 1 }, rolling: false, finished: false, placement: false, guides: true,
  callEligible: false, snooker: false, tableStyle: 'Club Green', cueStyle: 'Classic Maple', pull: 0, ...extra });
const countOf = (log, name) => log.filter(entry => entry[0] === name).length;

test('every city and challenge tier has its own table design', () => {
  const cities = ['helsinki', 'stockholm', 'copenhagen', 'berlin', 'london'];
  assert.equal(new Set(cities.map(city => careerTable(city, 0, false).motif)).size, cities.length);
  assert.equal(new Set(cities.map(city => careerTable(city, 0, false).trim)).size, cities.length);
  for (const city of cities) {
    const { motif } = careerTable(city, 0, false);
    for (let stage = 1; stage < 10; stage++) assert.equal(careerTable(city, stage, false).motif, motif);
  }
  for (const snooker of [false, true]) {
    const tables = ['Rookie', 'Pro', 'Master'].flatMap(tier => [false, true].map(timed => challengeTable(tier, timed, snooker)));
    assert.equal(new Set(tables.map(table => table.id)).size, tables.length);
    assert.equal(new Set(tables.map(table => table.colors[0])).size, tables.length);
    assert.ok(tables.every(table => /^#[0-9a-f]{6}$/.test(table.colors.join('').slice(0, 7)) && !table.championship));
  }
});

test('rail sights stay on the rails for every motif', () => {
  for (const city of ['helsinki', 'stockholm', 'copenhagen', 'berlin', 'london']) {
    for (const piece of railSights(careerTable(city, 0, false).motif, width / 2 + .078, length / 2 + .078)) {
      const onSide = Math.abs(piece.x) - piece.width > width / 2 + .03 && Math.abs(piece.x) + piece.width < width / 2 + .122;
      const onEnd = Math.abs(piece.z) - piece.depth > length / 2 + .03 && Math.abs(piece.z) + piece.depth < length / 2 + .122;
      assert.ok(onSide || onEnd, city);
    }
  }
});

test('the painted table has a cushion for every real one and leaves the mouths open', () => {
  for (const game of ['snooker', 'pool']) {
    configureTable(game);
    const canvas = fakeCanvas();
    paintTable(canvas.context, { snooker: game === 'snooker', tableStyle: 'Club Green' });
    const at = canvas.log.filter(([name]) => name === 'moveTo' || name === 'lineTo');
    for (const c of cushions.filter(cushion => !cushion.jaw)) for (const [x, z] of [[c.ax, c.az], [c.bx, c.bz]]) {
      assert.ok(at.some(([, px, py]) => Math.hypot(px - x * 1000, py + z * 1000) < .1), game + ': a drawn nose ends where the real cushion does');
    }
    for (const p of pockets) assert.ok(canvas.log.some(([name, x, y]) => name === 'arc' && Math.hypot(x - p.x * 1000, y + p.z * 1000) < 1e-6));
  }
});

test('a championship table carries the gold inlay in both games', () => {
  for (const snooker of [false, true]) {
    const inlays = stage => {
      const canvas = fakeCanvas();
      paintTable(canvas.context, { snooker, tableStyle: 'Club Green', venue: careerTable('london', stage, snooker) });
      return canvas.log.filter(entry => entry[0] === 'fillRect' && entry.at(-2) === '#f3ca75').length;
    };
    assert.equal(inlays(9), championshipInlays.length);
    assert.equal(inlays(8), 0);
  }
});

test('a frame is drawn at every size and in every state without touching the game', () => {
  for (const snooker of [false, true]) {
    configureTable(snooker ? 'snooker' : 'pool');
    const canvas = fakeCanvas();
    const table = new StageTable(canvas);
    let now = 0;
    table.clock = () => now;
    for (const [quality, w, h, zoom] of [['Low', 390, 844, 1], ['High', 844, 390, 2.5], ['High', 1440, 900, .65], ['TV', 1920, 1080, 1], ['TV', 3840, 2160, 1]]) {
      table.setQuality(quality);
      table.resize(w, h, 60, h - 60, zoom);
      const balls = rack(snooker), before = structuredClone(balls);
      for (const extra of [{}, { pull: .9, side: .6 }, { callEligible: true, calledPocket: 2, pocketNumbers: true }, { rolling: true },
        { venue: careerTable('london', 9, snooker) }, { venue: challengeTable('Master', true, snooker), legal: [2] },
        { specials: [{ ball: 1, kind: 'gold' }, { ball: 2, kind: 'heart' }, { ball: 3, kind: 'bomb' }], armed: 'magnet' }]) {
        now += 1 / 60;
        table.draw(state({ balls, snooker, ...extra }));
      }
      assert.deepEqual(balls, before);
      assert.ok(canvas.width * canvas.height <= 10e6);
      if (quality === 'TV') assert.ok(canvas.width <= 1920 && canvas.height <= 1080);
    }
  }
  configureTable('pool');
});

test('a table nobody touches is not painted again', () => {
  const canvas = fakeCanvas();
  const table = new StageTable(canvas);
  let now = 0;
  table.clock = () => now += 1 / 60;
  const picture = state();
  table.draw(picture);
  const drawn = canvas.log.length;
  table.draw({ ...picture });
  assert.equal(canvas.log.length, drawn);
  table.draw({ ...picture, aim: { x: .1, z: .995 } });
  assert.ok(canvas.log.length > drawn);
  // The crystal ball sees something a moment after the aim comes to rest: that is a new picture too.
  const before = canvas.log.length, way = { ball: 0, points: [{ x: 0, z: 0 }, { x: .2, z: .3 }], potted: false };
  table.draw({ ...picture, forecast: [way] });
  const seen = canvas.log.length;
  assert.ok(seen > before);
  table.draw({ ...picture, forecast: [{ ...way }] });
  assert.equal(canvas.log.length, seen);
});

test('room and table become one picture once they lie still, and are laid anew when they move', () => {
  const laid = (quality, act = () => {}) => {
    const canvas = fakeCanvas(), table = new StageTable(canvas);
    let now = 0;
    table.clock = () => now += 1 / 60;
    table.setQuality(quality);
    table.resize(412, 915, 90, 760);
    const frame = () => { canvas.log.length = 0; table.draw(state({ balls: rack().map(ball => ({ ...ball, pocketed: true })), rolling: true })); return countOf(canvas.log, 'drawImage'); };
    const first = [frame(), frame(), frame()];
    act(table);
    return [...first, frame(), frame(), frame()];
  };
  assert.deepEqual(laid('High'), [2, 1, 1, 1, 1, 1]);
  assert.deepEqual(laid('High', table => { table.resize(412, 915, 90, 760, 1.01); }), [2, 1, 1, 2, 1, 1], 'zoomed');
  assert.deepEqual(laid('High', table => { table.fx.shake = 1; Object.defineProperty(table.fx, 'offset', { value: { x: .5, y: .5 } }); }), [2, 1, 1, 2, 2, 2], 'shaken');
  assert.deepEqual(laid('TV'), [2, 2, 2, 2, 2, 2], 'a television keeps its memory');
});

test('a phone is not asked for more sharpness than can be seen, unless the player wants it', () => {
  globalThis.devicePixelRatio = 3;
  try {
    const wide = (quality, w, h) => { const canvas = fakeCanvas(), table = new StageTable(canvas); table.setQuality(quality); table.resize(w, h, 60, h - 60); return canvas.width / w; };
    assert.equal(wide('High', 400, 800), 2);
    assert.equal(wide('High', 800, 400), 2);
    assert.equal(wide('High', 800, 1200), 2.5);
    assert.equal(wide('Ultra', 400, 800), 3);
  } finally { delete globalThis.devicePixelRatio; }
});

test('the crystal ball draws every way and takes the place of the short guides', () => {
  const lined = extra => state({ balls: [{ x: -.2, z: 0, pocketed: false }, { x: .3, z: .02, pocketed: false }], aim: { x: 1, z: 0 }, ...extra });
  const forecast = [{ ball: 1, points: [{ x: 0, z: 0 }, { x: .5, z: 0 }], potted: true }];
  assert.ok(guidePlan(lined()).object && guidePlan(lined()).after);
  const plan = guidePlan(lined({ forecast }));
  assert.ok(plan.ghost && !plan.object && !plan.after);
});

test('the aim guide crosses out a wrong first ball and rings the pocket of a legal pot', () => {
  const lined = extra => state({ balls: [{ x: -.2, z: 0, pocketed: false }, { x: width / 2 - .25, z: 0, pocketed: false }], aim: { x: 1, z: 0 }, ...extra });
  const wrong = guidePlan(lined({ legal: [2, 3] }));
  assert.ok(wrong.foul && !wrong.pot && wrong.ghost);
  const legal = guidePlan(lined({ legal: [1] }));
  assert.ok(!legal.foul && legal.pot);
  assert.equal(guidePlan(lined({ legal: [1], callEligible: true })).pot, undefined);
  assert.equal(guidePlan(lined({ legal: [1], callEligible: true, calledPocket: 3 })).calls.filter(call => call.called).length, 1);
  assert.equal(guidePlan(lined({ guides: false })).cue.length, 0);
  assert.equal(guidePlan(lined({ rolling: true })).cue.length, 0);
  const cut = guidePlan(state({ balls: [{ x: -.4, z: 0, pocketed: false }, { x: .2, z: radius, pocketed: false }], aim: { x: 1, z: 0 } }));
  assert.ok(cut.after);
  // Side spin bends the line the cue ball is shown to take.
  assert.equal(guidePlan(state({ balls: [{ x: 0, z: -.9, pocketed: false }, { x: 0, z: .9, pocketed: false }] })).cue.length, 2);
  assert.ok(guidePlan(state({ balls: [{ x: 0, z: -.9, pocketed: false }, { x: 0, z: .9, pocketed: false }], side: .8, pull: .3 })).cue.length > 2);
});

const ballPixels = (look, light, orientation, size = 64) => {
  const out = new Uint8ClampedArray(size * size * 4);
  shadeBall(out, size, look, light, orientation, false, 0, 0);
  return (x, y) => [...out.slice((Math.round((y + 1) / 2 * (size - 1)) * size + Math.round((x + 1) / 2 * (size - 1))) * 4).slice(0, 4)];
};
test('a ball is shaded with its colours where its rotation puts them', () => {
  const glyph = new Uint8Array(glyphSize * glyphSize);
  const cream = rgb('#fff6e2'), blue = rgb('#2468df');
  for (const style of ['lamps', 'panel', 'toon', 'neon']) {
    const light = { style, lamp: [255, 255, 255], cloth: [30, 110, 80], line: [27, 15, 82], outline: 0 };
    const stripe = { base: cream, band: blue, disc: cream, glyph, numeral: [0, 0, 0] };
    const upright = ballPixels(stripe, light, [0, 0, 0, 1]);
    assert.equal(upright(-1, -1)[3], 0, 'corners are clear');
    const isBlue = ([r, , b]) => b > r + 40;
    assert.ok(!isBlue(upright(0, 0)), 'the number faces up');
    assert.ok(isBlue(upright(.68, 0)) && isBlue(upright(-.68, .1)), 'the band runs across');
    assert.ok(!isBlue(upright(0, .8)), 'the caps are cream');
    // Rolled a quarter turn along the table, the number has gone over the side and the cap is on top.
    const rolled = ballPixels(stripe, light, [Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
    assert.ok(!isBlue(rolled(0, 0)));
    // An eighth of a turn shows the band between them, beside the number.
    const half = ballPixels(stripe, light, [Math.sin(Math.PI / 8), 0, 0, Math.cos(Math.PI / 8)]);
    assert.ok([-.6, -.4, -.2, .2, .4, .6].some(y => isBlue(half(.55, y))));
  }
});
test('a polished ball is lit like resin: ivory stays white, the number stays clear and the rim mirrors the cloth', () => {
  const cream = rgb('#fff6e2'), glyph = new Uint8Array(glyphSize * glyphSize), light = ([r, g, b]) => (r + g + b) / 3;
  for (const style of ['lamps', 'panel']) for (const size of [30, 64, 144]) {
    const lit = { style, lamp: [255, 241, 207], cloth: [30, 140, 110], line: [0, 0, 0], outline: 0 };
    const cue = ballPixels({ base: rgb('#fbf4e4') }, lit, undefined, size);
    assert.ok(light(cue(0, 0)) > 235 && light(cue(.45, .45)) > 190, 'the cue ball is white, not grey');
    const black = ballPixels({ base: rgb('#11151c'), disc: cream, glyph, numeral: [0, 0, 0] }, lit, undefined, size);
    let brightest = 0;
    for (let x = -.9; x < 0; x += .02) for (let y = -.9; y < 0; y += .02) if (Math.hypot(x, y) > .52) brightest = Math.max(brightest, light(black(x, y)));
    assert.ok(brightest > 150, 'the lamps show in the polish');
    // The face the number is printed on keeps one even tone: no reflection crosses it.
    const face = [];
    for (let x = -.3; x <= .3; x += .05) for (let y = -.3; y <= .3; y += .05) if (Math.hypot(x, y) < .34) face.push(light(black(x, y)));
    assert.ok(Math.max(...face) - Math.min(...face) < 40);
    // Nor does one touch the disc round it, whichever way the table lies.
    for (const landscape of [true, false]) {
      const out = new Uint8ClampedArray(size * size * 4), dark = [];
      shadeBall(out, size, { base: rgb('#11151c') }, lit, undefined, landscape);
      for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
        const at = (row * size + column) * 4;
        if (Math.hypot((column + .5) * 2 / size - 1, (row + .5) * 2 / size - 1) < .45) dark.push(light(out.slice(at, at + 3)));
      }
      assert.ok(Math.max(...dark) < 110, 'the reflection keeps off the number disc');
    }
    // Glancing light finds the green cloth beside the ball.
    const [r, g] = black(.62, .62), [, middle] = black(.42, .42);
    assert.ok(g > r + 8 && g > middle);
  }
});

test('every lamp throws a shadow, and a slow device is spared the extra ones', () => {
  const fills = (quality, balls) => {
    const canvas = fakeCanvas(), table = new StageTable(canvas);
    table.clock = () => 1;
    table.setQuality(quality);
    table.resize(1280, 720, 60, 660);
    table.draw(state({ balls: rack().map(ball => ({ ...ball, pocketed: true })), rolling: true }));
    canvas.log.length = 0;
    table.draw(state({ balls, rolling: true }));
    // Each soft shade is a small picture that is painted once: no frame makes gradients for its balls.
    assert.equal(countOf(canvas.log, 'createRadialGradient'), 0, quality);
    return canvas.log.filter(([name, image]) => name === 'drawImage' && image.width === 128 && image.height === 128).length;
  };
  const lone = [{ x: .2, z: .4, pocketed: false }], close = [...lone, { x: .2 + 2 * radius, z: .4, pocketed: false }], apart = [...lone, { x: -.3, z: .4, pocketed: false }];
  // A television has a slow chip as well, and its level never steps down.
  for (const quality of ['Low', 'TV']) {
    assert.equal(fills(quality, lone), 2, quality);
    assert.equal(fills(quality, close), fills(quality, apart), quality);
    assert.equal(fills(quality, rack()), 2 * rack().length, quality);
  }
  assert.equal(fills('High', lone), lampRow.length + 1);
  // Two that touch darken the gap between them; two that do not, do not.
  assert.equal(fills('High', close), fills('High', apart) + 1);
  assert.ok(fills('High', rack()) / rack().length < 7);
});

const snapshot = balls => balls.map(({ x, z, vx, vz, pocketed }) => ({ x, z, vx, vz, pocketed }));
test('impacts are read from the motion alone: the stroke, the first ball and the cushion', () => {
  const balls = rack();
  balls.forEach((ball, i) => { ball.pocketed = i > 1; });
  Object.assign(balls[0], { x: 0, z: -.6 });
  Object.assign(balls[1], { x: 0, z: 0 });
  const seen = [];
  let before = snapshot(balls);
  strikeBall(balls[0], 0, 1, 4);
  for (let frame = 0; frame < 60; frame++) {
    for (let k = 0; k < 4; k++) step(balls, 1 / 240);
    const after = snapshot(balls);
    seen.push(...readImpacts(before, after, 1 / 60));
    before = after;
  }
  assert.equal(seen[0].kind, 'cue');
  assert.equal(seen[1].kind, 'ball');
  assert.deepEqual([seen[1].a, seen[1].b], [0, 1]);
  assert.ok(Math.abs(seen[1].x) < .02 && Math.abs(seen[1].z) < .1);
  assert.ok(seen.some(impact => impact.kind === 'rail' && Math.abs(impact.z) > length / 2 - .1));
  assert.ok(seen.length < 9, 'rolling on cloth is not an impact');
});
test('a ball that is set down elsewhere, a new rack or a pause makes no sparks', () => {
  const balls = rack();
  const before = snapshot(balls);
  const moved = before.map((ball, i) => i ? ball : { ...ball, x: .4, z: .2, vx: 1 });
  assert.deepEqual(readImpacts(before, moved, 1 / 60), []);
  assert.deepEqual(readImpacts(before, before.slice(1), 1 / 60), []);
  assert.deepEqual(readImpacts(before, before.map(ball => ({ ...ball, vx: 3 })), 2), []);
});
test('reduced motion has no particles, trails or shake, and a break has all three', () => {
  for (const calm of [false, true]) {
    const fx = new StageEffects({ look: 'lit', line: '#000000', accent: '#ffd98a', cloth: '#1f6a50' }, () => .5);
    fx.calm = calm;
    const balls = rack();
    fx.observe(balls, 0, () => '#ffffff');
    strikeBall(balls[0], 0, 1, 6.6);
    let shook = 0, busy = false;
    for (let frame = 1; frame < 60; frame++) {
      for (let k = 0; k < 4; k++) step(balls, 1 / 240);
      fx.observe(balls, frame / 60, () => '#ffffff');
      shook = Math.max(shook, Math.hypot(fx.offset.x, fx.offset.y));
      busy ||= fx.active;
      const canvas = fakeCanvas();
      fx.drawTrails(canvas.context, frame / 60, () => '#ffffff');
      fx.draw(canvas.context);
      if (calm) assert.equal(countOf(canvas.log, 'fill') + countOf(canvas.log, 'stroke'), 0);
    }
    fx.burst('bomb', 0, 0);
    assert.equal(fx.active, !calm);
    assert.equal(busy, !calm);
    assert.equal(shook > .2, !calm);
    assert.ok(shook <= Math.SQRT2);
  }
});
test('the calm of a neon table is kept: rings only, and no shake', () => {
  const fx = new StageEffects({ look: 'neon', line: '#bfeaf2', accent: '#e79ac6', cloth: '#24386e' }, () => .5);
  const balls = rack();
  fx.observe(balls, 0, () => '#ffffff');
  blast(balls, 0, length / 4, 3);
  fx.observe(balls, 1 / 60, () => '#ffffff');
  fx.burst('shockwave', 0, 0);
  assert.deepEqual(fx.offset, { x: 0, y: 0 });
  const canvas = fakeCanvas();
  fx.draw(canvas.context);
  assert.equal(countOf(canvas.log, 'fill'), 0);
});
