import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';
const physics = await loadSource('physics');
const { cushionOutline, outlineDistance, pocketOutline } = await loadSource('pocket-outline');
const { configureTable, cushions, pocketJaws, pocketMouthRadius, pockets } = physics;

const railDepth = 0.122, lipWidth = 0.006;
const eachGame = run => {
  for (const game of ['pool', 'snooker']) {
    configureTable(game);
    try { run(game); } finally { configureTable('pool'); }
  }
};

test('pocket surrounds leave the mouth open and close behind the drop', () => eachGame(game => {
  pockets.forEach((pocket, index) => {
    const lip = pocketMouthRadius(pocket) + lipWidth;
    const outline = pocketOutline(index, railDepth, lip);
    const side = Math.sign(pocket.x), end = Math.sign(pocket.z) || 1;
    // Towards the middle of the table nothing is built; away from it the wood runs to the rail's edge.
    const toTable = [-pocket.x * side, -pocket.z * end];
    const size = Math.hypot(...toTable);
    const inward = [toTable[0] / size, toTable[1] / size];
    assert.ok(outlineDistance(outline, inward) < lip, game + ' mouth ' + index);
    assert.ok(outlineDistance(outline, [-inward[0], -inward[1]]) > lip + 0.01, game + ' back ' + index);
    // Every direction meets the outline, and no direction along a jaw is walled off in front of it.
    for (let step = 0; step < 360; step++) {
      const direction = [Math.cos(step * Math.PI / 180), Math.sin(step * Math.PI / 180)];
      const distance = outlineDistance(outline, direction);
      assert.ok(distance > 0 && distance < 0.4);
      for (const jaw of pocketJaws[index]) for (const [x, z] of jaw) {
        const local = [(x - pocket.x) * side, (z - pocket.z) * end];
        const reach = Math.hypot(...local);
        const along = (local[0] * direction[0] + local[1] * direction[1]) / reach;
        // Looking straight at a point on a jaw, any wood starts at that point or beyond it.
        if (along > 0.9999 && distance >= lip) assert.ok(distance >= reach - 1e-6, game + ' jaw ' + index);
      }
    }
  });
}));

test('cushion facings follow the jaws and stop short of the drop', () => eachGame(game => {
  const depth = 0.055, clearance = 0.008;
  const noses = cushions.filter(cushion => !cushion.jaw);
  assert.equal(noses.length, 6);
  for (const cushion of noses) {
    const outline = cushionOutline(cushion, depth, clearance);
    assert.deepEqual([outline[0].x, outline[0].z, outline[1].x, outline[1].z], [cushion.ax, cushion.az, cushion.bx, cushion.bz]);
    // One convex footprint: every corner turns the same way.
    const turns = outline.map((a, i) => {
      const b = outline[(i + 1) % outline.length], c = outline[(i + 2) % outline.length];
      return Math.sign(Math.round(((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) * 1e9));
    }).filter(Boolean);
    assert.ok(turns.every(turn => turn === turns[0]), game);
    for (const point of outline) {
      assert.ok(point.behind >= 0 && point.behind <= depth + 1e-9);
      for (const pocket of pockets) {
        assert.ok(Math.hypot(point.x - pocket.x, point.z - pocket.z) >= pocketMouthRadius(pocket) + clearance - 1e-6, game);
      }
    }
    // Between the nose and the back edge, each facing point lies on one of the collision jaws.
    const onJaw = point => pocketJaws.flat().some(jaw => jaw.slice(1).some(([bx, bz], i) => {
      const [ax, az] = jaw[i];
      const t = Math.max(0, Math.min(1, ((point.x - ax) * (bx - ax) + (point.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      return Math.hypot(point.x - ax - t * (bx - ax), point.z - az - t * (bz - az)) < 1e-6;
    }));
    const facing = outline.filter(point => point.behind > 1e-6 && point.behind < depth - 1e-6);
    assert.ok(facing.length >= 2 && facing.every(onJaw), game);
    assert.equal(outline.filter(point => point.behind >= depth - 1e-9).length, 2);
  }
}));
