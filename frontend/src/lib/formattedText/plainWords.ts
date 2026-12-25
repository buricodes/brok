import type { Inline } from './types.ts';

function wordsIn(part: Inline): string {
  if (typeof part === 'string') return part;
  switch (part.kind) {
    case 'code':
      return part.text;
    case 'picture':
      return '';
    case 'box':
      return part.block.source;
    default:
      return part.content.map(wordsIn).join('');
  }
}

export const plainWords = (content: Inline[]) => content.map(wordsIn).join('').replace(/\s+/g, ' ').trim();
