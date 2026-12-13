import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSource } from './load-source.mjs';
const { careerTable, challengeTable, championshipInlays, railSights } = await loadSource('table-finishes');
const { SvgTable, svgViewport } = await loadSource('svg-table');
const { width, length, pockets, cushions, pocketJaws, snookerMarks, poolMarks, configureTable } = await loadSource('physics');

test('all six pocket rims and openings render above the overhead table materials', () => {
  const table = { innerHTML: '' };
  const renderer = Object.assign(Object.create(SvgTable.prototype), { table });
  renderer.artwork({ snooker: false, tableStyle: 'Club Green', balls: [] });
  const layer = table.innerHTML.match(/<g class="sv-pockets">(.*)<\/g>$/)?.[1];
  assert.ok(layer);
  assert.equal([...layer.matchAll(/stroke="#b7a27e"/g)].length, pockets.length);
  assert.equal([...layer.matchAll(/fill="url\(#sv-pocket\)"/g)].length, pockets.length);
  assert.ok(table.innerHTML.lastIndexOf('<path') < table.innerHTML.indexOf('<g class="sv-pockets">'));
});

test('the London championship renders the gold inlay in both games', () => {
  const table = { innerHTML: '' };
  const renderer = Object.assign(Object.create(SvgTable.prototype), { table });
  for (const snooker of [false, true]) {
    const state = { snooker, tableStyle: 'Club Green', balls: [] };
    renderer.artwork({ ...state, venue: careerTable('london', 9, snooker) });
    assert.equal([...table.innerHTML.matchAll(/transform="rotate\(45 /g)].length,
      championshipInlays.filter(piece => piece.diamond).length);
    assert.equal([...table.innerHTML.matchAll(/stroke="#f3ca75" stroke-width="5"/g)].length, pockets.length);
    renderer.artwork({ ...state, venue: careerTable('london', 8, snooker) });
    assert.doesNotMatch(table.innerHTML, /#f3ca75/);
  }
});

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

test('rail sights stay on the rails and render for every motif', () => {
  const table = { innerHTML: '' };
  const renderer = Object.assign(Object.create(SvgTable.prototype), { table });
  const state = { snooker: false, tableStyle: 'Club Green', balls: [] };
  renderer.artwork(state);
  const plain = table.innerHTML;
  for (const city of ['helsinki', 'stockholm', 'copenhagen', 'berlin', 'london']) {
    const venue = careerTable(city, 0, false);
    for (const piece of railSights(venue.motif, width / 2 + .078, length / 2 + .078)) {
      const onSide = Math.abs(piece.x) - piece.width > width / 2 + .03 && Math.abs(piece.x) + piece.width < width / 2 + .122;
      const onEnd = Math.abs(piece.z) - piece.depth > length / 2 + .03 && Math.abs(piece.z) + piece.depth < length / 2 + .122;
      assert.ok(onSide || onEnd, city);
    }
    renderer.artwork({ ...state, venue });
    assert.notEqual(table.innerHTML, plain);
    assert.equal([...table.innerHTML.matchAll(new RegExp('stroke="' + venue.trim + '" stroke-width="2"', 'g'))].length, pockets.length);
    assert.doesNotMatch(table.innerHTML, /NaN|undefined/);
  }
});

test('rails, cushions and their shadows are shaded square to each rail, without filters', () => {
  const table = { innerHTML: '' };
  const renderer = Object.assign(Object.create(SvgTable.prototype), { table });
  for (const game of ['snooker', 'pool']) {
    configureTable(game);
    renderer.artwork({ snooker: game === 'snooker', tableStyle: 'Club Green', balls: [] });
    const art = table.innerHTML;
    // Gradients and patterns only: the table stays cheap to repaint under moving balls.
    assert.doesNotMatch(art, /filter|NaN|undefined/);
    for (const kind of ['rail', 'cushion', 'shade']) for (const side of 'lrtb') {
      const gradient = art.match(new RegExp('<linearGradient id="sv-' + kind + '-' + side
        + '" gradientUnits="userSpaceOnUse" x1="(-?[0-9.]+)" y1="(-?[0-9.]+)" x2="(-?[0-9.]+)" y2="(-?[0-9.]+)"'));
      assert.ok(gradient, kind + ' ' + side);
      const [x1, y1, x2, y2] = gradient.slice(1).map(Number);
      // A gradient that runs along a rail, or diagonally, streaks over its length.
      assert.equal('lr'.includes(side) ? y1 : x1, 0);
      assert.equal('lr'.includes(side) ? y2 : x2, 0);
      assert.ok(Math.abs(x2 - x1 + y2 - y1) > 30 && Math.abs(x2 - x1 + y2 - y1) < 90);
    }
    assert.equal([...art.matchAll(/fill="url\(#sv-cushion-[lrtb]\)"/g)].length, 6);
    assert.equal([...art.matchAll(/fill="url\(#sv-cap\)"/g)].length, pockets.length);
  }
});

test('drawn cushions end where the collision jaws begin, with cloth through every mouth', () => {
  const table = { innerHTML: '' };
  const renderer = Object.assign(Object.create(SvgTable.prototype), { table });
  for (const game of ['snooker', 'pool']) {
    configureTable(game);
    renderer.artwork({ snooker: game === 'snooker', tableStyle: 'Club Green', balls: [] });
    const art = table.innerHTML;
    const points = d => d.slice(1, -1).split('L').map(pair => pair.split(' ').map(Number));
    const drawn = [...art.matchAll(/<path d="(M[^"]*Z)" fill="url\(#sv-cushion-/g)].map(match => points(match[1]));
    const noses = cushions.filter(cushion => !cushion.jaw);
    assert.equal(drawn.length, noses.length);
    drawn.forEach((outline, i) => {
      // The nose stops at the cushion's real end rather than running on to the pocket.
      const c = noses[i];
      assert.ok(Math.hypot(outline[0][0] - c.ax * 1000, outline[0][1] + c.az * 1000) < 0.1);
      assert.ok(Math.hypot(outline[1][0] - c.bx * 1000, outline[1][1] + c.bz * 1000) < 0.1);
      assert.ok(outline.length >= 6);
    });
    // One patch of cloth per pocket, from one cushion end to the other by way of the jaws.
    const mouths = [...art.matchAll(/<path d="(M[^"]*Z)" fill="#[0-9a-f]{6}"\/>/g)].map(match => points(match[1]));
    assert.equal(mouths.length, pockets.length);
    mouths.forEach((mouth, i) => {
      const ends = pocketJaws[i].map(jaw => [Math.round(jaw[0][0] * 1000), Math.round(-jaw[0][1] * 1000)]);
      assert.deepEqual([mouth[0], mouth.at(-1)], ends);
    });
    // Each game is marked out where its rules measure from.
    if (game === 'snooker') {
      const baulk = Math.round(-snookerMarks.baulk * 1000), d = Math.round(snookerMarks.d * 1000);
      assert.ok(art.includes(' M' + -d + ' ' + baulk + ' A' + d + ' ' + d + ' '));
      for (const [x, z] of snookerMarks.spots) assert.ok(art.includes('<circle cx="' + Math.round(x * 1000) + '" cy="' + Math.round(-z * 1000) + '" r="4"'));
    } else assert.ok(art.includes('<circle cy="' + Math.round(-poolMarks.footSpot * 1000) + '" r="7"'));
  }
});

test('SVG table framing fits the complete rails between the controls', () => {
  for (const [w,h,top,bottom] of [[390,844,80,760],[1440,900,100,810],[844,390,70,310]]) {
    const v = svgViewport(w,h,top,bottom);
    const wide = (v.landscape ? length : width) + .30;
    const tall = (v.landscape ? width : length) + .30;
    assert.ok(wide * v.scale <= w - 20 + 1e-8);
    assert.ok(tall * v.scale <= bottom - top + 1e-8);
  }
});
test('SVG picking matches projected ball and pocket positions after zooming and panning', () => {
  const element = { setAttribute() {} };
  const renderer = Object.assign(Object.create(SvgTable.prototype), {
    svg: element, root: element, panX: 0, panY: 0,
  });
  for (const [w,h] of [[390,844],[1440,900]]) for (const zoom of [.65,1,2.5]) {
    renderer.resize(w,h,90,h-90,zoom);
    const view = svgViewport(w,h,90,h-90,zoom);
    renderer.panBy(10000,-10000);
    const center = renderer.project(0,0);
    assert.equal(center.x, view.cx + view.maxPanX);
    assert.equal(center.y, view.cy - view.maxPanY);
    if (zoom <= 1) assert.deepEqual(center, { x: view.cx, y: view.cy });
    for (const p of [{x:0,z:0},{x:.22,z:-.74},...pockets]) {
      const screen = renderer.project(p.x,p.z);
      const hit = renderer.pick(screen.x,screen.y,true);
      assert.ok(hit);
      assert.ok(Math.abs(hit.x-p.x)<1e-10 && Math.abs(hit.z-p.z)<1e-10);
    }
    assert.equal(renderer.pick(-10000,-10000,true),undefined);
  }
  renderer.resize(1440,900,90,810);
  assert.deepEqual(renderer.project(0,0), { x: 720, y: 450 });
});
// Phones held sideways: the shot rail docks on one side, zoom and fine aim on the other, and the notch takes a
// strip off both ends. [w, h, top, bottom, left, right] as fitOverheadCamera measures them.
const sidewaysPhones = [
  [844, 390, 56, 382, 47 + 76 + 4, 844 - 47 - 76 - 4],
  [667, 375, 52, 367, 16 + 60 + 4, 667 - 16 - 76 - 4],
  [932, 430, 58, 409, 59 + 76 + 4, 932 - 59 - 60 - 4],
  [640, 360, 52, 352, 16 + 76 + 4, 640 - 16 - 60 - 4],
];
test('a phone held sideways frames the whole table between its side rails', () => {
  for (const [w,h,top,bottom,left,right] of sidewaysPhones) {
    const v = svgViewport(w,h,top,bottom,1,left,right);
    assert.equal(v.landscape, true, w + 'x' + h);
    assert.equal(v.cx, (left + right) / 2);
    assert.equal(v.cy, (top + bottom) / 2);
    const wide = length + .30, tall = width + .30;
    // The rails and pockets stay clear of both docks and the notch, with the usual 10px breathing room.
    assert.ok(v.cx - wide * v.scale / 2 >= left + 10 - 1e-8, 'clear of the left rail at ' + w + 'x' + h);
    assert.ok(v.cx + wide * v.scale / 2 <= right - 10 + 1e-8, 'clear of the right rail at ' + w + 'x' + h);
    assert.ok(v.cy - tall * v.scale / 2 >= top - 1e-8 && v.cy + tall * v.scale / 2 <= bottom + 1e-8);
    // Lying the long way is the larger table here; standing it up would waste most of the screen.
    const upright = Math.min((right - left - 20) / (width + .30), (bottom - top) / (length + .30));
    assert.ok(v.scale > upright * 1.3);
    assert.deepEqual(v, svgViewport(w,h,top,bottom,1,left,right));
  }
  // Without side insets the old framing is unchanged.
  assert.deepEqual(svgViewport(844,390,70,310), svgViewport(844,390,70,310,1,0,844));
});
test('orientation follows the room the HUD leaves on a landscape screen, and never spins an upright one', () => {
  // An upright screen keeps the table upright even when the HUD eats its height, so expanding the phone
  // console's details or the address bar sliding in cannot spin the table mid-aim.
  assert.equal(svgViewport(800,900,200,860).landscape, false);
  assert.equal(svgViewport(800,900,40,880).landscape, false);
  assert.equal(svgViewport(360,560,90,330).landscape, false);
  assert.equal(svgViewport(390,844,100,380).landscape, false);
  // Docks on both sides of a narrow-ish landscape window stand it up.
  assert.equal(svgViewport(700,620,40,600,1,250,450).landscape, false);
  assert.equal(svgViewport(700,620,40,600).landscape, true);
  // A tie keeps the screen's own orientation.
  assert.equal(svgViewport(390,844,80,760).landscape, false);
  assert.equal(svgViewport(1440,900,100,810).landscape, true);
});
test('sideways phones pick exactly what they project, zoomed and panned, between the rails', () => {
  const element = { setAttribute() {} };
  const renderer = Object.assign(Object.create(SvgTable.prototype), { svg: element, root: element, panX: 0, panY: 0 });
  for (const [w,h,top,bottom,left,right] of sidewaysPhones) for (const zoom of [.65,1,1.6,2.5]) {
    renderer.resize(w,h,top,bottom,zoom,left,right);
    const view = svgViewport(w,h,top,bottom,zoom,left,right);
    assert.equal(renderer.landscape, true);
    renderer.resetPan();
    if (zoom <= 1) assert.deepEqual(renderer.project(0,0), { x: view.cx, y: view.cy });
    renderer.panBy(-10000,10000);
    const center = renderer.project(0,0);
    assert.equal(center.x, view.cx - view.maxPanX);
    assert.equal(center.y, view.cy + view.maxPanY);
    for (const p of [{x:0,z:0},{x:.22,z:-.74},{x:-.5,z:1.1},...pockets]) {
      const screen = renderer.project(p.x,p.z);
      const hit = renderer.pick(screen.x,screen.y,true);
      assert.ok(hit, 'pick ' + p.x + ',' + p.z + ' at ' + w + 'x' + h + ' x' + zoom);
      assert.ok(Math.abs(hit.x-p.x)<1e-10 && Math.abs(hit.z-p.z)<1e-10);
      const located = renderer.locate(screen.x,screen.y);
      assert.ok(Math.abs(located.x-p.x)<1e-10 && Math.abs(located.z-p.z)<1e-10);
    }
    // Off the table, locate still inverts project (pinch zoom anchors on it) while pick declines.
    const outside = renderer.project(2, -3);
    assert.equal(renderer.pick(outside.x, outside.y, true), undefined);
    const back = renderer.locate(outside.x, outside.y);
    assert.ok(Math.abs(back.x-2)<1e-10 && Math.abs(back.z+3)<1e-10);
    renderer.resetPan();
  }
});
