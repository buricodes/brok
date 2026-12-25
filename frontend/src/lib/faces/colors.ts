import { colorNameOf, FACE_COLORS, lookOf, type FaceOwner } from '@shared/faces/index.ts';

const NO_COLOR = '#f2f2f2';

const named = (name: string) => (Object.hasOwn(FACE_COLORS, name) ? FACE_COLORS[name] : undefined);

export const faceColorOf = (color?: string) => named(colorNameOf(color) ?? '');
export const colorOfBot = (name: string) => named(name) ?? NO_COLOR;
export const faceFillOf = (bot: FaceOwner, mainBot: string) => colorOfBot(lookOf(bot, mainBot).color);
