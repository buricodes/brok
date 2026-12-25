import type { Inbox, InboxItem, Waiting } from '@shared/inbox.ts';

export interface Entry extends InboxItem {
  need?: Waiting;
}

export const TABS = [
  ['all', 'Inbox'],
  ['feed', 'Feed'],
  ['unread', 'Unread'],
  ['needs', 'Needs you'],
  ['errors', 'Errors'],
  ['done', 'Done'],
] as const;
export type Filter = (typeof TABS)[number][0];

export interface Search {
  tab: Filter;
  botId: string;
  words: string;
}

const KINDS: Record<string, string> = {
  approval: 'Approval',
  question: 'Question',
  form: 'Form',
  secret: 'Secret',
  memory: 'Remember this?',
};
const BRIEF = 'Your daily brief';
const POST_TITLE = /^(hot|launch|late climber|catch-up)\b/i;
const POST_LINK = /x\.com\/|twitter\.com\//i;

const entryOf = (need: Waiting): Entry => ({
  id: need.id,
  need,
  botId: need.botId,
  botName: need.botName,
  section: 'needs',
  title: KINDS[need.kind] ?? 'Waiting on you',
  message: need.summary,
  level: '',
  at: need.ts,
  read: false,
});

export const entriesOf = (inbox: Inbox | undefined): Entry[] =>
  inbox ? [...inbox.needs.map(entryOf), ...inbox.items] : [];

function isIn({ feed, read, section }: Entry, tab: Filter) {
  if (tab === 'feed') return !!feed;
  if (feed) return false;
  if (tab === 'all') return true;
  return tab === 'unread' ? !read : section === tab;
}

export function findEntries(entries: Entry[], { tab, botId, words }: Search) {
  const wanted = words.toLowerCase();
  return entries.filter(
    entry =>
      isIn(entry, tab) &&
      (!botId || entry.botId === botId) &&
      `${entry.botName} ${entry.title} ${entry.message}`.toLowerCase().includes(wanted),
  );
}

export function countFor(entries: Entry[], tab: Filter) {
  const inside = entries.filter(entry => isIn(entry, tab));
  return ['all', 'feed'].includes(tab) ? inside.filter(({ read }) => !read).length : inside.length;
}

export const firstLine = (words: string) => words.split('\n')[0] ?? '';
export const nameOf = ({ title, message }: Entry) => title || firstLine(message).slice(0, 80);

export function headingOf({ need, title, section }: Entry) {
  if (need || title) return title;
  return section === 'errors' ? 'Something went wrong' : 'Update';
}

export const canBeJudged = ({ title, section }: Entry) => title !== BRIEF && section !== 'errors';

export function jobFor({ title, message, section }: Entry) {
  if (title === BRIEF) return undefined;
  if (section === 'errors')
    return {
      label: 'Fix it',
      request: 'look into this error and fix it if you can, then tell me what you did.',
    };
  if (POST_TITLE.test(title) || POST_LINK.test(message))
    return {
      label: 'Draft a reply',
      request: 'draft a reply I could post. Show me the draft here first and do not post anything.',
    };
  return {
    label: 'Act on this',
    request:
      'take the obvious next step on this and tell me what you did. Ask me first before anything public or paid.',
  };
}
