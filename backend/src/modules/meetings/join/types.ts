import type { Seat, VisitState } from '../../../../../shared/meetings.ts';

export interface SavedSeat {
  seat: Seat;
  say: string;
  at: number;
  doneFor?: number;
  sentOutAt?: number;
  why?: string;
}
export interface Call {
  key: string;
  title: string;
  link: string;
  start: number;
  end: number;
  seat: Exclude<Seat, 'me'>;
  say: string;
}
export interface Visit extends Call {
  state: VisitState;
  why: string;
  mayAnswer: boolean;
  isLeaving: boolean;
}
export interface Ears {
  onSound: (listener: (sound: Buffer<ArrayBuffer>) => void) => void;
  close: () => void;
}
export interface CallComputer {
  port: number;
  hold: () => void;
  openEars: () => Ears;
  rest: () => Promise<unknown>;
}
export interface ChatLine {
  id: string;
  from: string;
  text: string;
}
export interface Spot {
  x: number;
  y: number;
}

export class CannotJoin extends Error {}
