import type { Task } from './types.ts';

const TITLE_LENGTH = 70;
const SHORTEST_CUT = 30;
const QUESTION_LENGTH = 600;
const LEADING_TAG = /^\s*\[(?:[^[\]]|\[[^\]]*\])*\]\s*/;
const MARK = /\[Task ([\w-]+) "/g;
const OFFER =
  /^(want|would you|shall i|should i|do you want|do you need|need |anything|any other|sound good|okay\?|ok\?|does that|is there|let me know|or would)/i;
const DECIDE =
  /\b(?:send|post|publish|buy|pay|book|order|delete|remove|submit|reply|go ahead|merge|deploy)\b|\w or (?!anything|something|would|should|is|are|do\b)\w/i;

function withoutTags(text: string): string {
  const tag = LEADING_TAG.exec(text)?.[0];
  return tag ? withoutTags(text.slice(tag.length)) : text;
}

export const clean = (text: unknown) =>
  withoutTags(String(text || ''))
    .replace(/^(>.*\n?)+/, '')
    .replace(/\n+(Attached (files|folders)|\(Pointing at)[\s\S]*$/, '')
    .trim();

export function titleFrom(text: unknown) {
  const line = clean(text)
    .split('\n')[0]!
    .replace(/[*_#`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (line.length <= TITLE_LENGTH) return line || 'New task';
  const space = line.slice(0, TITLE_LENGTH).lastIndexOf(' ');
  return line.slice(0, space > SHORTEST_CUT ? space : TITLE_LENGTH) + '…';
}

export function question(said?: string) {
  const paragraphs = String(said || '')
    .trim()
    .split(/\n\s*\n/);
  const last = paragraphs
    .at(-1)!
    .replace(/[*_`#]/g, '')
    .trim();
  if (!last.endsWith('?')) return '';
  const sentence = last.split(/(?<=[.!?])\s+/).at(-1)!;
  return OFFER.test(sentence) && !DECIDE.test(sentence) ? '' : last.slice(0, QUESTION_LENGTH);
}

export const marker = ({ id, name }: Task) =>
  `[Task ${id} "${name.replaceAll('"', "'")}" from the user's Tasks page. If it takes several steps, first call the task tool with this id and a short list of plain steps, then again with the number of the step you are on as you move along. Never create another task for it. If you need a decision, use ask_user with short options. When you finish, end with the result in a few plain lines; Brok then marks it done.]`;

export const markedIds = (text: string) => [...String(text).matchAll(MARK)].map(([, id]) => id!);
