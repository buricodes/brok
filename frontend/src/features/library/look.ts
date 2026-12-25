import type { LibraryItem } from '@shared/library.ts';

const DAY = 864e5;
const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

export const endingOf = (item: LibraryItem) =>
  /\.([a-z0-9]{1,5})$/i.exec(item.name)?.[1]?.toLowerCase() ?? '';

export const fileAddress = (item: LibraryItem) =>
  `/brok/app/file?path=${encodeURIComponent(item.file ?? '')}`;

export function pictureOf(item: LibraryItem) {
  if (item.page) return item.v ? `/brok/app/page-look?id=${encodeURIComponent(item.page)}&v=${item.v}` : '';
  return `/brok/app/look?path=${encodeURIComponent(item.file ?? '')}&v=${item.v}`;
}

export const lengthInWords = (seconds: number) =>
  seconds ? `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}` : 'Video';

export function dayInWords(time: number, now = Date.now()) {
  const days = Math.round((midnight(now) - midnight(time)) / DAY);
  if (days < 1) return 'Today';
  if (days < 2) return 'Yesterday';
  const isThisYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return new Date(time).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(!isThisYear && { year: 'numeric' }),
  });
}

export const countOf = (amount: number) =>
  `${amount.toLocaleString('en-GB')} ${amount === 1 ? 'item' : 'items'}`;
