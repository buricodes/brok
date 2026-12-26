import type { ChatRow } from '@shared/chat.ts';
import type { ShownFile } from '@/lib/files.ts';

export interface ChatFile extends ShownFile {
  id: string;
  name: string;
  place: string;
}

const PICTURE = /\.(png|jpe?g|gif|webp|svg)$/i;
const FILM = /\.(mp4|webm|mov)$/i;
const PICTURE_DATA = /^data:image\//;
const FROM_OUTSIDE = /^(?!https?:\/\/127\.0\.0\.1:\d+\/files\/)(https?|data):/i;

const isShownInFull = (place: string, name: string) =>
  PICTURE.test(place) ||
  PICTURE.test(name) ||
  PICTURE_DATA.test(place) ||
  (FILM.test(name || place) && !FROM_OUTSIDE.test(place));

export function isBotDocument({ b: { kind, message } }: ChatRow) {
  if (kind !== 'send-message' || message?.type !== 'attachment') return false;
  return !isShownInFull(message.url ?? '', message.name ?? '');
}

export const botFileOf = ({ id, b: { message } }: ChatRow): ChatFile => ({
  id,
  name: message?.name || 'File',
  place: message?.url ?? '',
});
