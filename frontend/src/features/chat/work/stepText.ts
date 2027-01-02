import { startOfSentence } from '@/lib/fewInWords.ts';

export const firstLine = (text = '') => text.split('\n')[0] ?? '';
export const fileNameOf = (path = '') => path.split('/').filter(Boolean).at(-1) ?? '';

export function siteOf(address = '') {
  try {
    return new URL(address).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export const toolWords = (name = '') =>
  startOfSentence(name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase());
