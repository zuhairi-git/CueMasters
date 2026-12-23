import type { ForecastPath } from './forecast';
import type { Ball } from './physics';
import type { PocketDropPose } from './pocket-drop';
import type { CareerTable } from './table-finishes';

export const calledPocketColor = '#ffdc38';
export const calledPocketBorderWidth = 0.018;

/** Everything a table renderer needs to draw one frame. */
export interface TableState {
  balls: Ball[];
  pocketDrops?: ReadonlyMap<number, PocketDropPose>;
  aim: { x: number; z: number };
  rolling: boolean;
  finished: boolean;
  placement: boolean;
  guides: boolean;
  callEligible: boolean;
  calledPocket?: number;
  /** Number the pockets while a call is due, for a TV remote's keys. */
  pocketNumbers?: boolean;
  /** Balls this shot may hit first; the table seen from above crosses out a ghost ball on any other. */
  legal?: readonly number[];
  snooker: boolean;
  tableStyle: string;
  venue?: CareerTable;
  cueStyle: string;
  pull: number;
  /** Side spin set on the cue ball, from -1 to 1: it bends the way to the first contact. */
  side?: number;
  /** Balls that do something of their own when they are hit or potted. */
  specials?: readonly { ball: number; kind: 'gold' | 'heart' | 'bomb' }[];
  /** The power waiting on the cue ball for this shot. */
  armed?: 'thunder' | 'magnet' | 'shockwave';
  /** What the crystal ball sees: where this shot would send every ball. */
  forecast?: readonly ForecastPath[];
}
