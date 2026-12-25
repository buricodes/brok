const DAY = 864e5;
const COUNTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

export const countInWords = (count: number) => COUNTS[count] ?? String(count);

const twoDigits = (value: number) => String(value).padStart(2, '0');

export function timeSince(start: number) {
  const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}:${twoDigits(seconds % 60)}`;
  return `${Math.floor(minutes / 60)} h ${twoDigits(minutes % 60)} min`;
}

export const hourOf = (time: number) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const startOfDay = (date: Date) => new Date(date).setHours(0, 0, 0, 0);

export function dayOf(time: number) {
  const date = new Date(time);
  const daysAhead = Math.round((startOfDay(date) - startOfDay(new Date())) / DAY);
  if (daysAhead === 0) return 'Today';
  if (daysAhead === -1) return 'Yesterday';
  if (daysAhead === 1) return 'Tomorrow';
  if (daysAhead > 1 && daysAhead < 7) return date.toLocaleDateString('en-GB', { weekday: 'long' });
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' });
}

const withoutFormatting = (line: string) =>
  line
    .replace(/^[#>\-*\s\d.]+/, '')
    .replace(/[*_`]|\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim();

export const firstLineOf = (text: string) => text.split('\n').map(withoutFormatting).find(Boolean) ?? '';

export const startsWithCapital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
