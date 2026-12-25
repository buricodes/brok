import type { LibraryItem } from '@shared/library.ts';
import { callBrok } from '@/lib/api.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import { doneSchema } from '@/lib/saving.ts';
import { attempt } from '../state/note.ts';
import { lookCloser } from './pictures.tsx';
import { openPageLarge } from './places.ts';

const PLAYS = /\.(mp4|webm|mov|m4v)$/i;
const CANNOT_BE_SHOWN = /\.heic$/i;

function show(item: LibraryItem) {
  if (item.page) return openPageLarge(item.page);
  const address = fileAddress(item.file);
  if (item.kind === 'video' && PLAYS.test(item.name)) return lookCloser(address, 'video', item.title);
  if (item.kind === 'picture' && !CANNOT_BE_SHOWN.test(item.name))
    return lookCloser(address, 'image', item.title);
  return callBrok('reveal', { path: item.file, open: true }, doneSchema);
}

export const openLibraryItem = (item: LibraryItem) => void attempt(() => show(item));
