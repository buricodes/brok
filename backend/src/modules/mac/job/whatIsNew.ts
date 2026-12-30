import type { Screen, ScreenItem } from '../types.ts';

const MOST_LINES = 12;
const LONGEST_LINE = 160;
const MOST_SHARE = 0.5;

const wordsOf = ({ label, value }: ScreenItem) => (value && value !== label ? `${label} = ${value}` : label);

const isWorthTelling = ({ place, label }: ScreenItem) => !place && /[\p{L}\p{N}]/u.test(label);

export function whatIsNew(before: Screen | null, screen: Screen) {
  if (!before?.items?.length || before.pid !== screen.pid) return '';
  const known = new Set(before.items.map(wordsOf));
  const shown = (screen.items || []).filter(isWorthTelling);
  const fresh = [...new Set(shown.map(wordsOf))].filter(words => !known.has(words));
  if (!fresh.length || fresh.length > MOST_LINES || fresh.length > shown.length * MOST_SHARE) return '';
  return `New since your last list: ${fresh.map(words => `“${words.slice(0, LONGEST_LINE)}”`).join(', ')}`;
}
