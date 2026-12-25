export const isDateOnly = (given: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(given || '').trim());

export function readDate(given: unknown): number | undefined;
export function readDate(given: unknown, fallback: number): number;
export function readDate(given: unknown, fallback?: number) {
  if (given === undefined || given === null || given === '') return fallback;
  const words = String(given).trim();
  const time = new Date(isDateOnly(words) ? `${words}T00:00` : words).getTime();
  if (Number.isNaN(time))
    throw new Error(
      `Could not read the date "${words}". Use YYYY-MM-DD or YYYY-MM-DDTHH:MM in the user's local time.`,
    );
  return time;
}

export const startOfToday = () => new Date().setHours(0, 0, 0, 0);

export const dayOf = (time: number) =>
  new Date(time).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
export const clockOf = (time: number) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
