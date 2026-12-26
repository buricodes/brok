export interface ShownFile {
  name?: string;
  path?: string;
  size?: number;
  folder?: boolean;
  items?: number;
  broken?: boolean;
}
export type MediaKind = 'image' | 'video' | '';

const IMAGE = /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i;
const VIDEO = /\.(mp4|webm|mov)$/i;
const PASTED = /^Pasted text( \d+)?\.txt$/;
const KILOBYTE = 1024;
const MEGABYTE = 1_048_576;

export function mediaKindOf({ name = '', path = '', folder, broken }: ShownFile): MediaKind {
  if (folder || broken) return '';
  if (IMAGE.test(name) || IMAGE.test(path)) return 'image';
  return VIDEO.test(name) || VIDEO.test(path) ? 'video' : '';
}

export const isPlayable = ({ name, path = '' }: ShownFile) => VIDEO.test(name || path);
export const isPastedText = (name = '') => PASTED.test(name);
export const nameOfPaste = (name = '') => name.replace(/\.txt$/, '');
export const endingOf = (name = '') => /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toLowerCase() ?? '';

export function sizeInWords(bytes: number) {
  if (bytes < KILOBYTE) return `${bytes} B`;
  return bytes < MEGABYTE ? `${Math.round(bytes / KILOBYTE)} KB` : `${(bytes / MEGABYTE).toFixed(1)} MB`;
}
function itemsInWords(items?: number) {
  if (items === undefined) return 'Folder';
  if (items === 0) return 'Empty folder';
  return items === 1 ? '1 item' : `${items.toLocaleString('en-GB')} items`;
}

export function aboutFile({ folder, size, items, path = '' }: ShownFile) {
  if (!folder) return size == null ? '' : sizeInWords(size);
  const parent = path.split('/').at(-2);
  return parent ? `${itemsInWords(items)} · in ${parent}` : itemsInWords(items);
}

export const countWords = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu)?.length ?? 0;
export const wordCountInWords = (count: number) =>
  `${count.toLocaleString('en-GB')} ${count === 1 ? 'word' : 'words'}`;
