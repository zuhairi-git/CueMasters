import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const src = new URL('../src/', import.meta.url);
const source = await readFile(new URL('babylon.ts', src), 'utf8');
const library = file => new URL(import.meta.resolve('@babylonjs/core/' + file));

/** src/babylon.ts itself, with the installed library behind it. */
async function load() {
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
    .replace(/(['"])(@babylonjs\/core\/[^'"]+)\1/g, (_, quote, name) => JSON.stringify(import.meta.resolve(name)));
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
}

test('the game takes 3D from src/babylon.ts only, and that file never takes the whole library', async () => {
  const files = (await readdir(src, { recursive: true })).filter(file => file.endsWith('.ts') && file !== 'babylon.ts');
  assert.ok(files.length > 50);
  for (const file of files) assert.doesNotMatch(await readFile(new URL(file.replaceAll('\\', '/'), src), 'utf8'), /['"]@babylonjs\//, file);
  const names = [...source.matchAll(/(?:from|import) '([^']+)'/g)].map(match => match[1]);
  assert.ok(names.length > 20);
  for (const name of names) assert.match(name, /^@babylonjs\/core\/.+\/?[\w.]+\.js$/, name);
  for (const name of names) assert.doesNotMatch(name, /\/(index|meshBuilder|pure)\.js$/, name);
});

test('the shaders the table is drawn with come with the game instead of being fetched in a match', async () => {
  for (const file of ['Materials/standardMaterial.js', 'Lights/Shadows/shadowGenerator.js', 'Meshes/linesMesh.js']) {
    const text = await readFile(library(file), 'utf8');
    const fetched = [...text.matchAll(/import\("(?:\.\.\/)+(Shaders\/[^"]+)"\)/g)].map(match => match[1]);
    assert.ok(fetched.length, `${file} no longer fetches shaders this way: check what it does now`);
    for (const shader of fetched) assert.ok(source.includes(`import '@babylonjs/core/${shader}';`), `${file} would fetch ${shader}`);
  }
});

test('the parts that only work once their file is loaded are there: picking, shadows and every shape', async () => {
  const { ArcRotateCamera, DirectionalLight, MeshBuilder, NullEngine, Scene, ShadowGenerator, StandardMaterial, Vector3 } = await load();
  const engine = new NullEngine({ renderWidth: 200, renderHeight: 100, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 4 });
  const scene = new Scene(engine);
  const camera = new ArcRotateCamera('camera', 0, 0.6, 5, Vector3.Zero(), scene);
  const ball = MeshBuilder.CreateSphere('ball', { diameter: 1 }, scene);
  ball.material = new StandardMaterial('ivory', scene);
  const shadows = new ShadowGenerator(64, new DirectionalLight('lamp', new Vector3(0, -1, 0), scene));
  shadows.getShadowMap().renderList.push(ball);
  assert.ok(scene._components.some(component => component.name === 'ShadowGenerator'), 'shadows would never be drawn');
  camera.getViewMatrix(true);
  scene.updateTransformMatrix(true);
  assert.equal(scene.pick(100, 50).pickedMesh, ball);
  assert.equal(scene.pick(2, 2).hit, false);
  const points = [Vector3.Zero(), Vector3.Right(), Vector3.Up()];
  const shapes = {
    CreateBox: {}, CreateCylinder: {}, CreateDisc: {}, CreateGround: {}, CreateSphere: {}, CreateTorus: {},
    CreateLines: { points }, CreateDashedLines: { points }, CreateLineSystem: { lines: [points] },
    CreateRibbon: { pathArray: [points, points.map(point => point.add(Vector3.Forward()))] },
  };
  assert.deepEqual(Object.keys(shapes).sort(), Object.keys(MeshBuilder).sort());
  for (const [name, options] of Object.entries(shapes)) assert.ok(MeshBuilder[name](name, options, scene).getTotalVertices() > 0, name);
  scene.dispose();
  engine.dispose();
});
