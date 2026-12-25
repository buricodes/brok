import type { PostCard, PostItem, PostStatus } from '@shared/postCard.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const OLD_POST = 6 * HOUR;
const NUMBER_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

const inUnits = (number: number, unit: number, sign: string) =>
  `${(number / unit).toFixed(number < unit * 10 ? 1 : 0).replace('.0', '')}${sign}`;

export function shortNumber(number: number) {
  if (number >= 1e6) return inUnits(number, 1e6, 'M');
  return number >= 1e3 ? inUnits(number, 1e3, 'K') : String(number);
}

const counted = (number: number, unit: string) => `${number} ${number === 1 ? unit : `${unit}s`}`;

export function ageOf(at: number) {
  const minutes = Math.max(1, Math.round((Date.now() - at) / MINUTE));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return counted(Math.round(minutes / 60), 'hour');
  return counted(Math.round(minutes / 1440), 'day');
}

export const clockOf = (at: number) =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

function dayName(at: number) {
  const days = Math.round((midnight(at) - midnight(Date.now())) / DAY);
  if (days === 0) return '';
  if (days === 1) return 'tomorrow';
  return new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function timePhrase(at: number) {
  const day = dayName(at);
  return `${day && `${day} `}at ${clockOf(at)}`;
}

function plannedLabel(at: number) {
  const day = dayName(at);
  return day ? `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${clockOf(at)}` : `At ${clockOf(at)}`;
}

export const kindOf = ({ posts, to }: PostItem) => {
  if (posts.length > 1) return 'thread';
  return to ? 'reply' : 'post';
};

export const isOldPost = ({ to, anyway }: PostItem) => !!to?.at && Date.now() - to.at > OLD_POST && !anyway;

export function statusLabel(item: PostItem) {
  const { at = 0, stats, fault } = item;
  const labels: Partial<Record<PostStatus, string>> = {
    wait: 'Posting now',
    posting: 'Posting now',
    later: plannedLabel(at),
    posted: stats?.views ? `${shortNumber(stats.views)} views` : 'Posted',
    skipped: 'Skipped',
    unsure: 'Have a look',
  };
  return labels[item.status] ?? (fault ? 'Not posted' : '');
}

export const numberWord = (number: number) => NUMBER_WORDS[number] || String(number);

export function titleOf({ title, items }: PostCard) {
  const [first] = items;
  if (title || !first) return title;
  if (items.length > 1) return `${numberWord(items.length)} suggestions for X`;
  if (first.posts.length > 1)
    return `Your thread, ${numberWord(first.posts.length).toLowerCase()} posts long. Change anything you like.`;
  return `Here is a ${kindOf(first)} for X.`;
}

export function aboutSuggestion({ to, posts }: PostItem) {
  if (!to) return posts.length > 1 ? `Thread, ${posts.length} posts` : 'New post';
  const age = to.at ? ageOf(to.at) : '';
  const seen = to.views ? `${shortNumber(to.views)} views${age && ` in ${age}`}` : age;
  return [to.text.split('\n')[0] || `@${to.handle}`, seen].filter(Boolean).join(' · ');
}
