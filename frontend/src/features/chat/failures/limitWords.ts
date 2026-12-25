import type { UsageLimit } from '@shared/simpleCards.ts';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

const count = (amount: number, one: string) => `${amount} ${one}${amount === 1 ? '' : 's'}`;
const both = (first: string, amount: number, one: string) =>
  amount ? `${first} and ${count(amount, one)}` : first;

export function spanWords(ms: number) {
  const minutes = Math.max(1, Math.round(ms / MINUTE_MS));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return both(count(days, 'day'), hours % 24, 'hour');
  return hours ? both(count(hours, 'hour'), minutes % 60, 'minute') : count(minutes, 'minute');
}

export function clockWords(at: number, now: number) {
  const date = new Date(at);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const today = new Date(now);
  if (date.toDateString() === today.toDateString()) return time;
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (date.toDateString() === tomorrow.toDateString()) return `${time} tomorrow`;
  const day = date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${time} on ${day}`;
}

export function shareLeft({ resetAt, sentAt }: UsageLimit, failedAt: number, now: number) {
  if (sentAt) return 0;
  const whole = Math.max(HOUR_MS, Math.min(5 * HOUR_MS, resetAt - failedAt));
  return Math.max(0, Math.min(100, Math.round(((resetAt - now) / whole) * 100)));
}

export function limitWords({ resetAt, sentAt, byKey, later }: UsageLimit, name: string, now: number) {
  const back = clockWords(resetAt, now);
  if (sentAt && byKey)
    return {
      title: 'Sent with your key',
      body: `This one is billed to your key. Your plan is back at ${back}.`,
    };
  if (sentAt)
    return {
      title: `Sent again at ${clockWords(sentAt, now)}`,
      body: 'Your plan was back, so the message went out by itself.',
    };
  if (later)
    return {
      title: `Goes out by itself at ${back}`,
      body: 'You can close the window. This computer has to be awake, otherwise it goes out when it wakes.',
    };
  return {
    title: `Your plan is used up until ${back}`,
    body: `${name} could not finish your last message. The plan is back in ${spanWords(resetAt - now)}.`,
  };
}
