import type { Page, PageData } from '@shared/pages.ts';

const MINUTE = 60_000;
const HOUR = 60;
const DAY = 24 * HOUR;

export function ago(time: number, now = Date.now()) {
  const minutes = Math.round((now - time) / MINUTE);
  if (minutes < 1) return 'just now';
  if (minutes < HOUR) return `${minutes} min ago`;
  if (minutes < DAY) return `${Math.round(minutes / HOUR)} h ago`;
  return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function statusOf(page: Page, data: PageData, workingBot: string) {
  const sources = Object.entries(data);
  const failed = sources.filter(([, { error }]) => error);
  const [first] = failed;
  const detail = failed.map(([name, { error }]) => `${name}: ${error}`).join('\n');
  if (workingBot) return { text: `${workingBot} is changing it`, detail, isBad: false };
  if (first) {
    const names = failed.map(([name]) => name).join(', ');
    const lastRead = first[1].at ? `, last read ${ago(first[1].at)}` : '';
    return { text: `${names} could not be read${lastRead}`, detail, isBad: true };
  }
  const readAt = Math.min(...sources.map(([, { at }]) => at || Infinity));
  const isLive = page.sources.length > 0 && readAt < Infinity;
  return { text: isLive ? `Live, read ${ago(readAt)}` : `Changed ${ago(page.at)}`, detail, isBad: false };
}
