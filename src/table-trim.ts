import { Mesh, MeshBuilder, Scene, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { cornerOpening, length, pocketMouthRadius, pockets, sideOpening, width } from './physics';
import { outlineDistance, pocketOutline, type Point } from './pocket-outline';

type Pocket = { x: number; z: number };

export const railDepth = 0.122;
export const railTop = 0.063;
export const railBase = -0.143;
export const railBevel = 0.006;

/** The rail's wood starts here, behind the cloth of the cushion. */
export const cushionBack = 0.049;
/** Metres of board in one repeat of the wood texture, along and across the grain. */
export const boardScale: [number, number] = [1.2, 0.3];

/**
 * Lays a texture over a mesh of flat faces at its real size, as if cut from one block: `scale` is the metres one repeat
 * covers, first along the grain and then across it. `slide` moves the cut, so that pieces side by side differ.
 */
export function surfaceUVs(mesh: Mesh, [along, across]: [number, number], grain: 'x' | 'y' | 'z', slide = 0) {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!, normals = mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const uvs: number[] = [], run = 'xyz'.indexOf(grain);
  for (let i = 0; i < positions.length; i += 3) {
    const facing = [0, 1, 2].reduce((most, axis) => Math.abs(normals[i + axis]) > Math.abs(normals[i + most]) ? axis : most, 0);
    // On a sawn end the grain has nowhere to run: take the level direction instead.
    const u = facing !== run ? run : facing === 0 ? 2 : 0, v = 3 - facing - u;
    uvs.push(positions[i + u] / along + slide, positions[i + v] / across + slide);
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uvs);
}

function finish(mesh: Mesh, material: StandardMaterial) {
  mesh.material = material;
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  return mesh;
}

export function buildStraightRail(scene: Scene, material: StandardMaterial, side: number, end: number, alongSide: boolean) {
  const edge = alongSide ? width / 2 : length / 2;
  const start = alongSide ? sideOpening : -width / 2 + cornerOpening;
  const stop = alongSide ? length / 2 - cornerOpening : width / 2 - cornerOpening;
  const facing = alongSide ? side : end;
  const profile = (position: number) => {
    const along = alongSide ? end * position : position;
    const at = (out: number, y: number) => alongSide
      ? new Vector3(facing * (edge + out), y, along)
      : new Vector3(along, y, facing * (edge + out));
    return [
      at(cushionBack, railBase), at(cushionBack, railTop), at(railDepth - railBevel, railTop),
      at(railDepth - railBevel * 0.3, railTop - railBevel * 0.3), at(railDepth, railTop - railBevel), at(railDepth, railBase + railBevel),
      at(railDepth - railBevel, railBase),
    ];
  };
  const mesh = MeshBuilder.CreateRibbon(alongSide ? 'side rail' : 'end rail', {
    pathArray: [profile(start), profile(stop)], closePath: true, sideOrientation: Mesh.DOUBLESIDE,
  }, scene);
  mesh.convertToFlatShadedMesh();
  surfaceUVs(mesh, boardScale, alongSide ? 'z' : 'x', side * 0.31 + end * 0.17);
  return finish(mesh, material);
}

export function buildPocket(scene: Scene, pocket: Pocket, wood: StandardMaterial, plate: StandardMaterial, leather: StandardMaterial, liner: StandardMaterial) {
  const side = Math.sign(pocket.x);
  const end = Math.sign(pocket.z) || 1;
  const middle = pocket.z === 0;
  const radius = pocketMouthRadius(pocket);
  const innerX = width / 2 - Math.abs(pocket.x);
  const innerZ = length / 2 - Math.abs(pocket.z);
  const outerX = innerX + railDepth, outerZ = innerZ + railDepth;
  // The surround's inner edge follows the jaws, leaving the approach from the bed open.
  const hull = pocketOutline(pockets.indexOf(pocket as typeof pockets[number]), railDepth, radius + 0.006);
  const angles = [
    ...Array.from({ length: 128 }, (_, i) => i * Math.PI / 64),
    ...hull.map(([x, z]) => (Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI)),
  ].sort((a, b) => a - b);
  const rays = angles.map(angle => {
    const direction: Point = [Math.cos(angle), Math.sin(angle)];
    return { direction, distance: outlineDistance(hull, direction) };
  });
  const at = (x: number, y: number, z: number) => new Vector3(pocket.x + side * x, y, pocket.z + end * z);
  function ring(y: number, inset: number, inside = false) {
    return rays.map(({ direction: [dx, dz], distance }) => {
      const reach = inside ? Math.min(distance, radius + 0.006) : distance;
      const x = Math.min(dx * reach, outerX - inset);
      const z = middle ? dz * reach : Math.min(dz * reach, outerZ - inset);
      return at(x, y, z);
    });
  }
  const outerPaths = [
    ring(railTop, 0, true), ring(railTop, railBevel), ring(railTop - railBevel, 0),
    ring(railBase + railBevel, 0), ring(railBase, railBevel), ring(railBase, 0, true),
  ];
  // The outer wall stops where the mouth cuts through the inner edge of the surround.
  for (let i = 0; i < rays.length; i++) {
    if (rays[i].distance >= radius + 0.006) continue;
    for (const path of outerPaths) path[i].copyFrom(outerPaths[0][i]);
  }
  function wrap(name: string, paths: Vector3[][], material: StandardMaterial) {
    return finish(MeshBuilder.CreateRibbon(name, {
      pathArray: paths, closePath: true, sideOrientation: Mesh.DOUBLESIDE,
    }, scene), material);
  }
  const surround = wrap('solid pocket surround', outerPaths, wood).convertToFlatShadedMesh();
  surfaceUVs(surround, boardScale, middle ? 'z' : 'x', pockets.indexOf(pocket as typeof pockets[number]) * 0.23);
  // A cast metal plate caps the surround, its edges rounded over so that they catch the lamp.
  const inner = ring(railTop, 0, true), outer = ring(railTop, railBevel * 0.4);
  const cap = [[0, 0.0002], [0.03, 0.0016], [0.1, 0.0024], [0.88, 0.0024], [0.96, 0.0016], [1, 0.0002]].map(([share, lift]) =>
    inner.map((point, i) => {
      // Nothing is built where the mouth cuts through the inner edge of the surround.
      if (rays[i].distance < radius + 0.006) return point;
      const at = Vector3.Lerp(point, outer[i], share);
      at.y += lift;
      return at;
    }));
  wrap('pocket plate', cap, plate);
  const lip = (r: number, offset: number) => rays.map(({ direction: [dx, dz], distance }) => {
    const support = Math.max(0, Math.min(1, (distance - radius + 0.004) / 0.016));
    return at(dx * r, 0.001 + (railTop - 0.001) * support + offset, dz * r);
  });
  const level = (r: number, y: number) => rays.map(({ direction: [dx, dz] }) => at(dx * r, y, dz * r));
  const throat = level(radius - 0.003, -0.024);
  wrap('rolled leather pocket lip', [lip(radius + 0.006, -0.003), lip(radius + 0.002, 0.001),
    lip(radius - 0.003, -0.004), throat], leather);
  const baseRadius = radius * 0.58;
  const base = -0.141;
  wrap('tapered pocket liner', [throat, level(radius * 0.87, -0.07), level(baseRadius, base)], liner);
  const bottom = MeshBuilder.CreateDisc('fitted pocket bottom', { radius: baseRadius, tessellation: 128, sideOrientation: Mesh.DOUBLESIDE }, scene);
  bottom.rotation.x = Math.PI / 2;
  bottom.position.set(pocket.x, base, pocket.z);
  finish(bottom, liner);
  return surround;
}
