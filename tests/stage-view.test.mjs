import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSource } from './load-source.mjs';
const { StageView, stageViewport } = await loadSource('stage-view');
const { width, length, pockets } = await loadSource('physics');

test('table framing fits the complete rails between the controls', () => {
  for (const [w,h,top,bottom] of [[390,844,80,760],[1440,900,100,810],[844,390,70,310]]) {
    const v = stageViewport(w,h,top,bottom);
    const wide = (v.landscape ? length : width) + .30;
    const tall = (v.landscape ? width : length) + .30;
    assert.ok(wide * v.scale <= w - 20 + 1e-8);
    assert.ok(tall * v.scale <= bottom - top + 1e-8);
  }
});
test('picking matches projected ball and pocket positions after zooming and panning', () => {
  const renderer = new StageView();
  for (const [w,h] of [[390,844],[1440,900]]) for (const zoom of [.65,1,2.5]) {
    renderer.resize(w,h,90,h-90,zoom);
    const view = stageViewport(w,h,90,h-90,zoom);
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
    const v = stageViewport(w,h,top,bottom,1,left,right);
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
    assert.deepEqual(v, stageViewport(w,h,top,bottom,1,left,right));
  }
  // Without side insets the old framing is unchanged.
  assert.deepEqual(stageViewport(844,390,70,310), stageViewport(844,390,70,310,1,0,844));
});
test('orientation follows the room the HUD leaves on a landscape screen, and never spins an upright one', () => {
  // An upright screen keeps the table upright even when the HUD eats its height, so expanding the phone
  // console's details or the address bar sliding in cannot spin the table mid-aim.
  assert.equal(stageViewport(800,900,200,860).landscape, false);
  assert.equal(stageViewport(800,900,40,880).landscape, false);
  assert.equal(stageViewport(360,560,90,330).landscape, false);
  assert.equal(stageViewport(390,844,100,380).landscape, false);
  // Docks on both sides of a narrow-ish landscape window stand it up.
  assert.equal(stageViewport(700,620,40,600,1,250,450).landscape, false);
  assert.equal(stageViewport(700,620,40,600).landscape, true);
  // A tie keeps the screen's own orientation.
  assert.equal(stageViewport(390,844,80,760).landscape, false);
  assert.equal(stageViewport(1440,900,100,810).landscape, true);
});
test('sideways phones pick exactly what they project, zoomed and panned, between the rails', () => {
  const renderer = new StageView();
  for (const [w,h,top,bottom,left,right] of sidewaysPhones) for (const zoom of [.65,1,1.6,2.5]) {
    renderer.resize(w,h,top,bottom,zoom,left,right);
    const view = stageViewport(w,h,top,bottom,zoom,left,right);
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
