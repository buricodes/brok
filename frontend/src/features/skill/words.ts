const PLACES = [
  'First',
  'Second',
  'Third',
  'Fourth',
  'Fifth',
  'Sixth',
  'Seventh',
  'Eighth',
  'Ninth',
  'Tenth',
];
const DAY = 864e5;

export const versionName = (place: number) =>
  PLACES[place] ? `${PLACES[place]} version` : `Version ${place + 1}`;

export const skillTitle = (name: string) =>
  name.replace(/[-_]+/g, ' ').replace(/^\w/, letter => letter.toUpperCase());

export function versionTime(at: number) {
  if (!at) return '';
  const day = new Date(at);
  const daysAgo = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / DAY);
  const clock = day.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (daysAgo < 1) return `Today, ${clock}`;
  if (daysAgo < 2) return `Yesterday, ${clock}`;
  const isThisYear = day.getFullYear() === new Date().getFullYear();
  return day.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    ...(isThisYear ? {} : { year: 'numeric' }),
  });
}
