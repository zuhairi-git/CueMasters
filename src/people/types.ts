// The shapes that the sculptures and the engine pass to each other.
import type { Whole } from './engine/clay';

/** A place [x, y, z], a direction or a colour (linear, 0 to 1), sometimes with more behind it: a half width, a thickness. */
export type Point = number[];
/** The distance from a surface: below nought inside it. */
export interface Field {
  (...at: Point): number;
  /** No nearer than this, for a glance. */
  least?: Field;
  pressed?: { base: Field; all: Press[] };
}
export interface Press { tool: Field; wide: number; deep: number }
/** The height of a surface seen from the front; no number where there is none. */
export type Relief = (x: number, y: number) => number;

/** Comb lines drawn by the light instead of points. */
export interface Comb { deep: number; wide: Float32Array; rows: number }
export interface Mesh {
  p: Float32Array; n: Float32Array; uv: Float32Array | null; t: Uint32Array;
  ribs?: number; twist?: number; comb?: Comb;
  /** The triangles of a mesh without an edge. */
  closed?: Uint32Array;
  /** How one lock of hair differs from the next. */
  tone?: number; vary?: number;
}

/** What is known of one sample while it is painted. `paint` may change the normal and all that follows it. */
export interface Sample {
  it: Item; x: number; y: number; z: number; u: number; v: number; ao: number;
  /** The way to the camera. */
  vx: number; vy: number; vz: number;
  nx: number; ny: number; nz: number; gloss: number; power: number; glow: number; lit: number; tint: Point | null;
}
export type Paint = (s: Sample, col: Point) => void;
export type Hole = (x: number, y: number, z: number) => unknown;
export interface Material {
  c?: Point; paint?: Paint | null; hole?: Hole | null;
  gloss?: number; power?: number; deep?: number; sheen?: number; rim?: number; bare?: number; lift?: number; skin?: number;
  twoSided?: boolean; noShadow?: boolean; throat?: boolean; eye?: boolean; glass?: boolean;
  /** Left out of the small face; turns with the head all the way down. */
  prop?: boolean; hangs?: boolean;
  /** A hand that is only there to hold a cue. */
  held?: boolean;
  /** Where it changes when the eyes shut: x0, y0, x1, y1. */
  winks?: Point;
}
/** A material with a colour of its own. */
export type Dyed = Material & { c: Point };
export type Cloth = Dyed & { paint: Paint };

export interface Occluder { P: Float32Array; t: Uint32Array; closed: boolean }
/** One thing: its mesh and material, then its points once posed (P, N) and the light on them. */
export interface Item extends Mesh {
  mat: Material; head?: boolean; hangs?: boolean;
  P: Float32Array; N: Float32Array; amb: Float32Array; ao: Float32Array; lit: Uint8Array;
  /** The triangles that face the camera, and all points as it sees them. */
  front?: Uint32Array; V?: Float32Array;
  occ?: { P0: Float32Array; at: Map<number, Occluder> } | null;
}
/** Puts a thing on a person. */
export type Add = (mesh: Mesh, mat: Material) => unknown;

export interface Lamp { d: Point; c: Point }
export interface Look { key: Lamp & { size: number }; room: (d: Point) => Point; rims: Lamp[] }
export interface DepthMap {
  Z: Float32Array; size: number; ox: number; oy: number;
  X0: number; X1: number; X2: number; Y0: number; Y1: number; Y2: number; d0: number; d1: number; d2: number;
  far: Float32Array; near: Float32Array; grid: number; n: number;
}
export interface Maps { key: DepthMap[]; rims: { c: Point; d: Point; map: DepthMap }[] }

/** Everything of a person. `own`: how many, from the first, are the head itself. */
export interface Items extends Array<Item> {
  own?: number; maps?: Maps; was?: Made;
  /** The same person with the lids shut (1) or open (0). */
  lids?: (shut: number) => Lids;
}
/** The same with the eyes as they are now, which are `fresh`. */
export type Lids = Item[] & { maps?: Maps; fresh: Items };

export interface Frame { cx: number; cy: number; side: number }
/** Paints the wall behind a person into `out`; x and y run from 0 to 1. */
export type Backdrop = (x: number, y: number, out: Point) => void;

export interface Face {
  w: number; neck: number; midY?: number; shape?: Point[];
  jaw: number; jawR?: number; jawY?: number; chin: number; chinH?: number; chinOut?: number; low?: number;
  cheek?: number; cheekX?: number; cheekY?: number; apple?: number; appleX?: number; appleY?: number;
  ridge?: number; socket?: number;
  noseW?: number; noseY?: number; noseOut?: number; tip?: number; bridge?: number; wing?: number; wingK?: number; wingY?: number;
  fold?: number; foldX?: number; crow?: number; pouch?: number; hood?: number; crease?: number; creaseH?: number; lines?: number;
  earX?: number; earK?: number; earTurn?: number; lobe?: number; earSize?: Point;
  /** More smoothing: of the temples, and rounds of it in general. */
  calm?: number; strokes?: number;
  /** What only this face has, made before the lids and lips, which follow it. */
  mould?(f: Field, S: Made): Field;
}
export interface Eye {
  x: number; y: number; z?: number; w: number; up: Point[]; lo: Point[]; r: number; ball?: number; drop?: number;
  iris: string; irisLow: string; ring?: string; ink?: string; tilt?: number; squintL?: number; squintR?: number;
  lash: number; lashIn?: number; wing?: number; glint?: number; look?: Point;
  /** Of the robot's lamps. */
  size?: number;
}
export interface Mouth { x?: number; y: number; w: number; up: Point[]; lo: Point[]; lipU?: number; lipL?: number; teeth?: number }
/** A brow is a list of [x, y, half width]: `p` for both sides, or `l` and `r`. */
export interface Brow { c: string; grey?: string; greyK?: number; p?: Point[]; l?: Point[]; r?: Point[]; d?: number; ribs?: number }
export interface Body { w: number; y?: number; d?: number; chest?: number; creased?: number }
export interface Pose { yaw?: number; pitch?: number; roll?: number; body?: number; tall?: number; lift?: number }

export interface Skin { skin: string; blush: string; lip: string; lidTone?: string }
/** What a head hands on: its things, how to add one, the height of its front, its field, and how to make its eyes anew. */
export interface Head { items: Items; add: Add; zf: Relief; face: Field; eyes(add: Add): void }

/** A person in numbers. The chin is at 0, the crown at 1, x runs to the viewer's right and z to the viewer. */
export interface Person extends Skin {
  face: Face; eye: Eye; mouth: Mouth; brow: Brow; body: Body; hair: { c: string };
  blushK?: number; noseK?: number; lipK?: number; lidK?: number; lipGloss?: number; teeth?: string; stubble?: number;
  back: Backdrop; look?: Look; pose?: Pose;
  view: Frame; square?: Frame; crop?: Frame; tall?: number;
  /** Where the head ends on the neck. */
  seam?: number;
  /** Made from head to foot, not to the chest. */
  whole?: Whole;
  /** The collar bones show; no ears; a mask in place of the face. */
  open?: boolean; noEars?: boolean; mask?: boolean;
  /** Takes the place of the usual head. */
  sculpt?(S: Made, H?: number): Head;
  dress?(add: Add, head: Add, S: Made): void;
  /** Has the last word, before the pose. */
  after?(this: Made, items: Item[]): void;
}
/** A person while they are made: what the head finds out for whatever is put on it. */
export interface Made extends Person {
  small?: boolean; shut?: number; through?: ((mat: Material) => Material) | null; lent?: Mesh[] | null;
  /** The height of the face from the front, its field, and that of the neck. */
  zf: Relief; faceField: Field; neckField: Field;
}

/** A roll of clay. `out` is the way its face looks at a place, `t` of the way along; `ribs` are shallow grooves. */
export interface RollShape {
  out?: (p: Point, t: number) => Point; n?: number; round?: number; ribs?: number; deep?: number;
  blunt?: number; blunt0?: number; square?: number; twist?: number; closed?: boolean;
}
/** Cloth: how dark it is at the foot of the picture, how far out the sleeve is set in, how coarse it is. */
export type ClothLook = Omit<Material, 'paint'> & { paint?: Paint; low?: number; seam?: number; grain?: number };
/** Hair: lighter or darker than its colour at the root and the tip, and the grey in it. */
export type HairLook = Omit<Material, 'paint'> & { paint?: Paint; root?: number; tip?: number; grey?: string; greyK?: number };
