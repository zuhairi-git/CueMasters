import { roomBounds } from './camera-bounds';
import { Color3, DynamicTexture, FresnelParameters, Mesh, MeshBuilder, RawTexture, Scene, StandardMaterial, Texture } from '@babylonjs/core';
import { ceilingLight, floorLight, paintPanorama, roomWindow, softenPanorama, tableLight, tintPanorama, wallLight, type Tint } from './room-light';
import { paintParquet, paintPlaster, paintWood, type Surface } from './surface-texture';
import { seeded } from './stage-canvas';
import { surfaceUVs } from './table-trim';
import { world } from './worlds';

/** What each world's room is made of. The two flat worlds keep the plain blue stone they have always had. */
interface RoomLook { floor: string; parquet: boolean; polish: number; rug: string; band: string; wall: string; oak: string; seat: string; metal: string; lamp: string; glow: number }
const stoneRoom: RoomLook = { floor: '#1b2a42', parquet: false, polish: 0.18, rug: '#1b3a56', band: '#0f2236', wall: '#938b7c', oak: '#86694c', seat: '#8f8270', metal: '#24282a', lamp: '#ffefd6', glow: 0.9 };
const looks: Record<string, RoomLook> = {
  premium: { floor: '#70492e', parquet: true, polish: 0.34, rug: '#6a2530', band: '#c79a55', wall: '#c2a67e', oak: '#9c6b45', seat: '#7a4a36', metal: '#241f1c', lamp: '#ffedd0', glow: 1 },
  arena: { floor: '#22272f', parquet: false, polish: 0.5, rug: '#161d2a', band: '#a03038', wall: '#4b5564', oak: '#2f353f', seat: '#20252e', metal: '#14171c', lamp: '#eef4ff', glow: 0.85 },
};
const look = looks[world.id] ?? stoneRoom;
const tint = (hex: string): Tint => { const { r, g, b } = Color3.FromHexString(hex); return [r, g, b]; };

/** Uploads a painted surface as a repeating texture. Row 0 is v = 0. */
export function tile(scene: Scene, name: string, pixels: Uint8Array, width: number, height: number) {
  const texture = RawTexture.CreateRGBATexture(pixels, width, height, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  texture.name = name;
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

/** Reflections that strengthen towards the edge of a surface, as they do on lacquer, resin and metal. */
export function mirror(material: StandardMaterial, texture: Texture, facing: Color3, edge: Color3, power = 1.6) {
  material.reflectionTexture = texture;
  material.reflectionFresnelParameters = new FresnelParameters({ leftColor: edge, rightColor: facing, bias: 0.12, power });
}

/** What the table's polished parts mirror: sharp for the balls, blurred for lacquer and brushed metal. */
export function tableReflections(scene: Scene, columns: number) {
  const sharp = paintPanorama(columns, columns / 2, tint(look.lamp), tint(look.wall).map(c => c * 0.3) as Tint, tint(look.oak).map(c => c * 0.3) as Tint);
  // The lacquer and metal that mirror anything below them face the floor, not the cloth.
  const views = [sharp, softenPanorama(sharp, columns > 256 ? 3 : 1)].map((view, index) => {
    const pixels = tintPanorama(view, tint(look.floor));
    // No mipmaps: the picture meets itself behind the table, and a blurred copy would show there as a line.
    const texture = RawTexture.CreateRGBATexture(pixels, view.width, view.height, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
    texture.name = index ? 'satin room reflections' : 'room reflections';
    texture.coordinatesMode = Texture.EQUIRECTANGULAR_MODE;
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    return { pixels, texture };
  });
  const [{ pixels, texture: gloss }, { texture: satin }] = views;
  return {
    gloss, satin,
    /** The cloth fills the lower half of every ball's reflection, so it follows the cloth being played on. */
    wear(felt: Color3) { gloss.update(tintPanorama(sharp, [felt.r, felt.g, felt.b], pixels)); },
  };
}
export type TableReflections = ReturnType<typeof tableReflections>;

/** The city at dusk, a long way down: a band of afterglow, two rows of towers and their lit windows. */
function paintCity(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0d1730');
  sky.addColorStop(0.42, '#233457');
  sky.addColorStop(0.66, '#5b4a63');
  sky.addColorStop(0.8, '#a5694f');
  sky.addColorStop(1, '#d09458');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const next = seeded(1907);
  for (const [base, tall, wall, lit, chance] of [[0.72, 0.3, '#2b3049', '#e0a968', 0.3], [0.86, 0.44, '#111626', '#ffd79a', 0.42]] as const) {
    for (let x = -10; x < w;) {
      const across = 14 + next() * 34, top = h * (base - tall * next() ** 1.6);
      ctx.fillStyle = wall;
      ctx.fillRect(x, top, across, h - top);
      if (next() > 0.8) ctx.fillRect(x + across / 2 - 1, top - 10, 2, 10);
      for (let y = top + 5; y < h - 4; y += 6) for (let window = x + 3; window < x + across - 4; window += 5) {
        if (next() > chance) continue;
        ctx.fillStyle = lit + (next() > 0.6 ? 'd0' : '70');
        ctx.fillRect(window, y, 2.4, 3);
      }
      x += across + next() * 5;
    }
  }
  // Streets and traffic, out of focus at the foot of the glass.
  for (let i = 0; i < 46; i++) {
    const r = 2 + next() * 6;
    ctx.fillStyle = (i % 4 ? '#ffc06a' : '#d8e6ff') + (r > 5 ? '30' : '58');
    ctx.beginPath();
    ctx.arc(next() * w, h * (0.9 + next() * 0.1), r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** What the room shares with the table: wood (as painted and as uploaded), metalwork and mirrors. */
export interface RoomStock { board: Required<Surface>; grain: Texture; brass: StandardMaterial; reflections: TableReflections }

/** Builds the room round a table that already stands; `size` scales the textures painted here. */
export function furnishRoom(scene: Scene, { board, grain, brass, reflections }: RoomStock, size: number) {
  const table = new Set(scene.meshes);
  function finish(name: string, color: string, shine = 0.05) {
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = new Color3(shine, shine, shine);
    return material;
  }
  const grey = (value: number) => new Color3(value, value, value);
  /** Light that was worked out beforehand, on top of the room's fill. */
  function lit(material: StandardMaterial, light: { width: number; height: number; pixels: Uint8Array }) {
    const texture = tile(scene, material.name + ' light', light.pixels, light.width, light.height);
    texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    material.emissiveTexture = texture;
    material.linkEmissiveWithDiffuse = true;
    return material;
  }
  /** `scale` is how many metres one repeat of the material's texture covers; without it the texture fits each face once. */
  function block(name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial, scale?: [along: number, across: number], slide = 0) {
    const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    if (scale) surfaceUVs(mesh, scale, w > h && w > d ? 'x' : h > d ? 'y' : 'z', slide);
    mesh.position.set(x, y, z);
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }
  const oakScale: [number, number] = [1.2, 0.3];

  const plaster = finish('sand limewash', look.wall);
  lit(plaster, wallLight(tint(look.lamp), look.glow));
  const charcoal = finish('charcoal architectural metal', look.metal);
  const ceiling = lit(finish('soft ivory ceiling', '#c4bbac'), ceilingLight(tint(look.lamp), 3.66));
  const roomWalnut = finish('smoked oak joinery', look.oak, 0.08);
  roomWalnut.diffuseTexture = grain;
  const glow = finish('warm concealed lighting', '#000000');
  glow.disableLighting = true;
  glow.emissiveColor = Color3.FromHexString(look.lamp);
  const stone = finish('console stone', '#2a2c33', 0.1);
  mirror(stone, reflections.satin, grey(0.12), grey(0.5));

  const diffuser = finish('table light diffuser', '#000000');
  diffuser.disableLighting = true;
  diffuser.emissiveColor = Color3.FromHexString(look.lamp);
  block('table light housing', 0, tableLight.height + 0.04, 0, tableLight.width + 0.045, 0.075, tableLight.length + 0.045, charcoal);
  block('table light panel', 0, tableLight.height, 0, tableLight.width, 0.01, tableLight.length, diffuser);

  // One floor under everything. Its light, with the shadow of the table in it, is worked out once.
  const halfX = 3.6, halfZ = 3.9;
  const floor = lit(finish('polished floor', look.floor, 0.04), floorLight(tint(look.lamp), halfX, halfZ));
  const slab = MeshBuilder.CreateGround('polished floor', { width: halfX * 2, height: halfZ * 2 }, scene);
  slab.position.y = -0.765;
  slab.isPickable = false;
  slab.material = floor;
  // Blocks of 7 by 35 cm: a tile of the pattern is 70 cm across.
  const blocks = look.parquet ? paintParquet(board, 512 * size) : undefined;
  if (blocks) {
    const laid = tile(scene, 'oak parquet', blocks.color, blocks.width, blocks.height);
    laid.uScale = halfX * 2 / 0.7;
    laid.vScale = halfZ * 2 / 0.7;
    floor.diffuseTexture = laid;
  } else {
    const slabs = new DynamicTexture('floor slabs', 256, scene, true);
    const joints = slabs.getContext();
    joints.fillStyle = '#f4f4f4';
    joints.fillRect(0, 0, 256, 256);
    joints.fillStyle = '#4c4c4c';
    joints.fillRect(0, 0, 256, 1);
    joints.fillRect(0, 0, 1, 256);
    slabs.update();
    slabs.wrapU = slabs.wrapV = Texture.WRAP_ADDRESSMODE;
    slabs.anisotropicFilteringLevel = 8;
    slabs.uScale = slabs.vScale = 6;
    floor.diffuseTexture = slabs;
  }
  const rugX = 1.4, rugZ = 2.05;
  const rug = lit(finish('woven rug', '#ffffff', 0), floorLight(tint(look.lamp), rugX, rugZ));
  const pattern = new DynamicTexture('rug weave', { width: 256, height: 512 }, scene, true);
  const weave = pattern.getContext() as CanvasRenderingContext2D;
  weave.scale(1, 512 / 384);
  weave.fillStyle = look.rug;
  weave.fillRect(0, 0, 256, 384);
  for (const [inset, line, color] of [[9, 3, look.band], [19, 9, look.metal], [19, 1.5, look.band], [29, 2, look.band]] as const) {
    weave.strokeStyle = color;
    weave.lineWidth = line;
    weave.strokeRect(inset, inset, 256 - inset * 2, 384 - inset * 2);
  }
  weave.fillStyle = '#00000024';
  for (let y = 0; y < 384; y += 2) weave.fillRect(0, y, 256, 1);
  pattern.update();
  pattern.anisotropicFilteringLevel = 8;
  rug.diffuseTexture = pattern;
  const carpet = MeshBuilder.CreateGround('woven rug', { width: rugX * 2, height: rugZ * 2 }, scene);
  carpet.position.y = -0.758;
  carpet.isPickable = false;
  carpet.material = rug;

  const height = roomBounds.ceiling - roomBounds.floor;
  const center = (roomBounds.ceiling + roomBounds.floor) / 2;
  block('ceiling', 0, roomBounds.ceiling + 0.06, 0, 7.32, 0.12, 7.92, ceiling, [7.92, 7.32], 0.5);
  for (const at of [-1, 1]) {
    if (at < 0) block('end wall', 0, center, at * 3.96, 7.32, height, 0.12, plaster, [7.32, height], 0.5);
    block('side wall', at * 3.66, center, 0, 0.12, height, 7.92, plaster, [7.92, height], 0.5);
    block('side shadow gap', at * 3.56, -0.7, 0, 0.04, 0.09, 7.8, charcoal);
    block('ceiling cove', at * 3.5, 2.69, 0, 0.15, 0.08, 7.8, ceiling);
    block('cove light', at * 3.48, 2.74, 0, 0.018, 0.02, 7.7, glow);
  }
  block('end shadow gap', 0, -0.7, -3.86, 7.2, 0.09, 0.04, charcoal);
  // A slatted oak feature wall, lit down its back from a slot in the ceiling, and a built-in banquette.
  const backlight = lit(finish('feature wall backing', look.wall), wallLight(tint(look.lamp), look.glow * 2.2));
  block('feature wall backing', 0, center, 3.82, 7.3, height, 0.04, backlight, [7.3, height], 0.5);
  const slats = Array.from({ length: 60 }, (_, i) => block('oak wall slat', -3.48 + i * 0.118, center, 3.77, 0.065, height - 0.05, 0.07, roomWalnut, oakScale, i * 0.37));
  Mesh.MergeMeshes(slats, true)!.isPickable = false;
  const leather = finish('banquette leather', look.seat, 0.12);
  leather.specularPower = 24;
  mirror(leather, reflections.satin, grey(0.05), grey(0.35));
  // The pores repeat six times round a pocket lip and stand three times as large on the seats.
  const hideScale: [number, number] = [0.9, 0.22];
  block('banquette plinth', 0, -0.55, 3.29, 5.7, 0.35, 0.66, roomWalnut, oakScale);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.13;
    block('banquette cushion', x, -0.31, 3.25, 1.124, 0.15, 0.62, leather, hideScale, i * 0.3);
    block('banquette back', x, 0.02, 3.53, 1.124, 0.6, 0.13, leather, hideScale, i * 0.7);
  }
  // The city through the glass adds cool evening contrast to the warm joinery.
  const glass = finish('evening window', '#000000', 0);
  glass.disableLighting = true;
  const city = new DynamicTexture('city at dusk', { width: 512, height: 256 }, scene, true);
  const view = city.getContext() as CanvasRenderingContext2D;
  view.scale(1, 256 / 320);
  paintCity(view, 512, 320);
  city.update();
  city.anisotropicFilteringLevel = 4;
  glass.emissiveTexture = city;
  const pane = roomWindow.high - roomWindow.low, paneY = (roomWindow.high + roomWindow.low) / 2;
  for (const at of [-1, 1]) {
    block('window frame', at * 3.55, paneY, roomWindow.middle, 0.09, pane + 0.12, roomWindow.width + 0.13, charcoal);
    block('evening glazing', at * 3.49, paneY, roomWindow.middle, 0.015, pane, roomWindow.width, glass, [roomWindow.width, pane], 0.5);
    for (const z of [-1.15, -0.05]) block('window mullion', at * 3.47, paneY, z, 0.035, pane, 0.035, charcoal);
    block('window sill', at * 3.46, -0.03, roomWindow.middle, 0.2, 0.06, 3.3, roomWalnut, oakScale, at);
  }
  for (const x of [-2.5, 2.5]) {
    block('front wall light', x, 1.0, -3.82, 0.045, 1.45, 0.04, glow);
    block('light housing', x + 0.04, 1.0, -3.80, 0.035, 1.5, 0.07, charcoal);
  }
  block('equipment console', 0, -0.34, -3.65, 2.2, 0.65, 0.40, roomWalnut, oakScale, 0.2);
  block('console stone top', 0, 0.005, -3.64, 2.25, 0.04, 0.44, stone);
  for (const x of [-0.55, 0.55]) block('cabinet pull', x, -0.12, -3.43, 0.22, 0.012, 0.018, brass);
  block('cue display backing', 0, 1.05, -3.84, 1.25, 1.65, 0.03, charcoal);
  const maple = finish('display cue maple', '#c49a64', 0.2);
  for (let i = 0; i < 5; i++) {
    const cue = MeshBuilder.CreateCylinder('display cue', { height: 1.48, diameterTop: 0.012, diameterBottom: 0.025, tessellation: 12 }, scene);
    cue.position.set(-0.4 + i * 0.2, 1.05, -3.78);
    cue.material = maple;
    cue.isPickable = false;
  }
  block('chalk', 0.73, 0.074, -0.5, 0.022, 0.022, 0.022, finish('blue cue chalk', '#5f8ba3'));
  const meshes = scene.meshes.filter(mesh => !table.has(mesh));
  for (const mesh of meshes) mesh.freezeWorldMatrix();
  return {
    meshes,
    /** Adds the relief of plaster, parquet and leather and the floor's polish, which the lowest graphics level goes without. */
    refine(hide: Texture) {
      const plain = paintPlaster(256 * size), repeat = { uScale: 3, vScale: 1.5 };
      plaster.diffuseTexture = Object.assign(tile(scene, 'plaster', plain.color, plain.width, plain.height), repeat);
      plaster.bumpTexture = Object.assign(tile(scene, 'plaster relief', plain.normal, plain.width, plain.height), repeat);
      if (blocks) floor.bumpTexture = Object.assign(tile(scene, 'oak parquet relief', blocks.normal, blocks.width, blocks.height), { uScale: halfX * 2 / 0.7, vScale: halfZ * 2 / 0.7 });
      mirror(floor, reflections.satin, grey(look.polish * 0.18), grey(look.polish), 1);
      leather.bumpTexture = hide;
    },
  };
}
