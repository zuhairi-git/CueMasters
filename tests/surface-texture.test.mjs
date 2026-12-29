import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './load-source.mjs';

const { paintBrushed, paintLeather, paintParquet, paintPlaster, paintWeave, paintWood, reliefNormals } = await loadSource('surface-texture');

const wood = paintWood(256, 64);
const surfaces = { wood, parquet: paintParquet(wood, 128), leather: paintLeather(64, 10), plaster: paintPlaster(64), brushed: paintBrushed(64), weave: paintWeave(64, 12) };

test('every painted surface fills its pixels and stays in range', () => {
  for (const [name, { width, height, color, normal }] of Object.entries(surfaces)) {
    assert.ok(color || normal, name);
    for (const pixels of [color, normal]) if (pixels) assert.equal(pixels.length, width * height * 4, name);
    if (!normal) continue;
    // Normals are unit length and lean out of the surface.
    for (let i = 0; i < normal.length; i += 4) {
      const [x, y, z] = [0, 1, 2].map(axis => normal[i + axis] / 127.5 - 1);
      assert.ok(z > 0.2 && Math.abs(Math.hypot(x, y, z) - 1) < 0.03, name);
    }
  }
});

test('relief is stored the way Babylon reads it, flipped in both directions', () => {
  // The shader's tangents point against u and v, so a surface that rises along one of them stores a positive lean.
  const along = reliefNormals(Float32Array.from({ length: 64 }, (_, i) => i % 8), 8, 8, 1), up = reliefNormals(Float32Array.from({ length: 64 }, (_, i) => i >> 3), 8, 8, 1);
  const at = (3 * 8 + 3) * 4;
  assert.ok(along[at] > 200 && along[at + 1] === 127);
  assert.ok(up[at + 1] > 200 && up[at] === 127);
});

test('surfaces repeat without a seam', () => {
  // Across the join two neighbours differ no more than neighbours elsewhere do.
  for (const name of ['wood', 'plaster']) {
    const { width, height, color } = surfaces[name];
    const step = (x, next) => Array.from({ length: height }, (_, y) => Math.abs(color[(y * width + x) * 4] - color[(y * width + next) * 4])).reduce((a, b) => a + b) / height;
    const inside = Array.from({ length: width - 1 }, (_, x) => step(x, x + 1));
    assert.ok(step(width - 1, 0) <= Math.max(...inside) * 1.1, name);
  }
});

test('wood runs along its grain, and the threads leave the cloth its own colour', () => {
  const { width, height, color } = wood;
  let along = 0, across = 0;
  for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) {
    const at = (y * width + x) * 4;
    along += Math.abs(color[at] - color[at + 4]);
    across += Math.abs(color[at] - color[at + width * 4]);
  }
  assert.ok(across > along * 1.5);
  const weave = surfaces.weave.color;
  let light = 0;
  for (let i = 0; i < weave.length; i += 4) light += weave[i] / 255;
  assert.ok(Math.abs(light / (weave.length / 4) - 0.5) < 0.01);
});
