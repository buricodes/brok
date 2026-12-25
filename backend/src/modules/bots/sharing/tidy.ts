import { withoutCommands } from '../../../lib/withoutCommands.ts';

const INVISIBLE = /[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;

export const clip = (text: unknown, length: number) =>
  String(text ?? '')
    .replace(INVISIBLE, '')
    .trim()
    .slice(0, length);

export const oneLine = (text: unknown, length: number) =>
  clip(text, length * 2)
    .replace(/\s+/g, ' ')
    .slice(0, length);

export const calm = (text: unknown) => withoutCommands(text).replace(/(^|[\s(])@(?=[~/.])/gm, '$1');
