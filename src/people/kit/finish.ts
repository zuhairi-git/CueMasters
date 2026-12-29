// The last touches that several themes share: colours laid over finished clay, and marks of one's own pressed into a face.
import type { Backdrop, Field, Item, Made, Material, Paint, Person, Point } from '../types';
import { hypot, mix, step, limb, su, sym, press, lin } from '../engine/clay';

type Mould = (f: Field) => Field;

/** S, with `fn(items)` done to all of it after whatever was to be done already; `this` is the person. */
export const also = <P extends Pick<Person, 'after'>>(S: P, fn: (this: Made, items: Item[]) => void): P => {
  const { after } = S;
  return { ...S, after(items) { after?.call(this, items); fn.call(this, items); } };
};
/** The material m with `dot(s, col)` painted over its own colour. */
export const over = (m: Material, dot: Paint): Material => {
  const { paint, c } = m;
  return { ...m, paint: (s, col) => { if (paint) paint(s, col); else for (let j = 0; j < 3; j++) col[j] = c![j]; dot(s, col); } };
};
/** Things in the skin of the head itself. */
export const inSkin = (items: Item[], dot: Paint) => { for (const i of items) if (i.mat.throat && i.mat.skin) i.mat = over(i.mat, dot); };
/** Cloth that shone, made matt: a wide pale sheen on the chest would fight with words laid over it. */
export const matt = (S: Person): Person => also(S, items => {
  for (const i of items) if (i.mat.power === 16 && i.mat.gloss === .2 && !i.head) i.mat = { ...i.mat, gloss: .045 };
});

/** A wall lit behind the head, deeper to the edge. */
export const wall = (deep: string, lit: string): Backdrop => {
  const a = lin(deep), b = lin(lit);
  return (x, y, o) => {
    const r = hypot((x - .5) * 1.08, (y - .42) * .98), k = step(.66, .07, r);
    for (let j = 0; j < 3; j++) o[j] = mix(a[j] * .84, b[j], k);
  };
};

/** For `face.mould`: a furrow along points [x, y, z, radius]; the same on both sides; clay put on in a shape g; several of them. */
export const dent = (pts: Point[], wide: number, deep: number): Mould => f => press(f, limb(pts), wide, deep);
export const dents = (pts: Point[], wide: number, deep: number): Mould => f => press(f, sym(limb(pts)), wide, deep);
export const lump = (k: number, g: Field): Mould => f => su(k, f, g);
export const all = (...L: Mould[]): Mould => f => L.reduce((g, h) => h(g), f);
