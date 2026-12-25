import type { Side, Sound } from './sound.ts';

const FIRST_ROW = 30;
const ROW = 54;
const LEAST_ROWS = 3;
const MIDDLE = 27;
const NARROWEST_NAME = 140;
const WIDEST_NAME = 250;
const FACE_SPACE = 148;

const rowsOf = (sound: Sound | null) =>
  Math.max(LEAST_ROWS, sound?.mic.length ?? 0, sound?.speaker.length ?? 0);

export const heightOf = (sound: Sound | null) => FIRST_ROW + rowsOf(sound) * ROW;

export const topOf = (sound: Sound, side: Side, index: number) =>
  FIRST_ROW + ((rowsOf(sound) - sound[side].length) / 2 + index) * ROW;

export function threadTopOf(sound: Sound | null, side: Side) {
  const index = sound?.[side].findIndex(device => device.isInUse) ?? -1;
  return sound && index >= 0 ? topOf(sound, side, index) + MIDDLE : null;
}

export function rowAt(sound: Sound, side: Side, y: number) {
  const row = Math.round((y - topOf(sound, side, 0) - MIDDLE) / ROW);
  return Math.max(0, Math.min(sound[side].length - 1, row));
}

export function facePlaceOf(sound: Sound | null, width: number) {
  const inset = Math.min(WIDEST_NAME, Math.max(NARROWEST_NAME, width / 2 - FACE_SPACE)) + 2;
  return {
    width,
    inset,
    x: width / 2,
    y: FIRST_ROW + (rowsOf(sound) * ROW) / 2,
    radius: Math.min(58, (width - inset * 2) * 0.2),
  };
}
export type FacePlace = ReturnType<typeof facePlaceOf>;
