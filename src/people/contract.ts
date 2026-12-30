// What the art of a sculpted person and the game that shows it agree on. Nothing here touches the page.
//
// A key names a person: a rival by world and seat, the first of the ladder being 0 ("premium-0" to "premium-4", see
// rivalKey), a club member by position and tone, both from 1 ("member-7-tone-2", see avatarId), the computer, "robot", or everyone who plays online, "globe".

/** 'portrait' is a rival's card, 240 by 280. 'avatar' is square. 'face' is square and cropped to the head, for small circles.
    'poster' is a rival of the Showdown poster (poster.ts), a cue in the hand, 6 by 5 and without a backdrop. 'figure' is a person of the shop from
    head to foot in an outfit (figures.ts), 1 by 2, without a backdrop either. 'card' is who meets whom on a mode card of the lobby: a member, the
    robot or the globe (duel.ts), 6 by 5 and without a backdrop. */
export type Use = 'portrait' | 'avatar' | 'face' | 'poster' | 'figure' | 'card';
/** They hang in a drawing of the lobby, and stay in it. */
export const hangs = (use: Use) => use === 'poster' || use === 'card';
export type Preset = 'fine' | 'quick';

/** RGBA, four bytes a pixel, the alpha not multiplied in. */
export interface Picture { width: number; height: number; data: Uint8ClampedArray }

export interface Sculpture {
  /** The whole picture except the head. The backdrop is in it, so it covers every pixel. On the poster nobody moves: there
      all of the person is here, and `face` and `blink` are one clear pixel. */
  body: Picture;
  /** The head and all that moves with it, as large as `body`. It turns about a point low on the neck. */
  face: Picture;
  /** The eyes shut, as large as `region` says. It lies over `face` for as long as a blink takes. */
  blink: Picture;
  /** Where `blink` belongs on `face`, in its pixels: x, y, width, height. */
  region: readonly number[];
  /** How long each step took. */
  ms?: readonly number[];
}

/**
 * Draws one person, `width` pixels wide. Pure, and free of the page: it runs in a worker. A rival is asked for in
 * every use but the poster, which knows only its own, and the card; a member and the robot as an avatar, as a face and on a
 * card; the globe only there.
 */
export type DrawPerson = (key: string, width: number, preset: Preset, options: { use: Use }) => Sculpture;

/** One picture on its way from the worker or on the shelf: encoded, or plain RGBA when it has no type. */
export interface Packed { width: number; height: number; type?: string; bytes: ArrayBuffer }
export interface PackedPerson { body: Packed; face: Packed; blink: Packed; region: readonly number[] }

/** What the client asks of the worker, one at a time, and what it hears back. */
export interface Errand { id: string; key: string; use: Use; width: number; preset: Preset }
export type Reply =
  | { ready: true }
  /** `drawn` is to be shown now; `kept` is the same made small, where the device can. */
  | { id: string; drawn: PackedPerson; kept?: PackedPerson }
  | { id: string; failed: 'art' | 'memory' };
