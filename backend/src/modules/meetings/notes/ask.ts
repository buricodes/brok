import { haiku } from '../../memory/index.ts';
import { linesOf } from '../lines.ts';
import { findMeeting, listMeetings, readSegments } from '../repository.ts';
import type { Line, Meeting } from '../types.ts';
import { PLAIN, QUICK, clock, fence, longWordsIn, plain, readJson, secsOf } from './words.ts';

interface Moment {
  meeting: Meeting;
  line: Line;
  score: number;
}
interface Answer {
  answer?: unknown;
  refs?: { id: string; at?: unknown }[];
}

const MOST_SEARCHED = 200;
const MOST_MOMENTS = 40;
const MOST_LISTED = 60;
const MOST_REFS = 3;
const LONGEST_NOTES = 60_000;
const LONGEST_SAID = 30_000;
const LONGEST_LINE = 400;
const LONGEST_QUESTION = 500;
const SYSTEM = `You answer the user's question from their own meeting notes and transcripts. ${PLAIN} Answer in 1 to 4 sentences. If the meetings do not say, say so. Reply with JSON only: {"answer":"...","refs":[{"id":"meeting id","at":"m:ss"}]} with at most 3 refs, the moments that support the answer.`;

const dayOf = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const withNotes = (most: number) =>
  listMeetings()
    .filter(({ notes }) => notes)
    .slice(0, most);

function momentsIn(meeting: Meeting, wanted: string[]): Moment[] {
  const { title, notes, people } = meeting;
  const about = `${title} ${notes!.line} ${Object.values(people).join(' ')}`.toLowerCase();
  const countIn = (words: string) => wanted.filter(word => words.includes(word)).length;
  return linesOf(readSegments(meeting.id), meeting)
    .map(line => ({ line, hits: countIn(line.text.toLowerCase()) }))
    .filter(({ hits }) => hits)
    .map(({ line, hits }) => ({ meeting, line, score: hits * 2 + countIn(about) }));
}

function findMoments(question: unknown) {
  const wanted = longWordsIn(question);
  return withNotes(MOST_SEARCHED)
    .flatMap(meeting => momentsIn(meeting, wanted))
    .sort((one, other) => other.score - one.score || other.meeting.at - one.meeting.at)
    .slice(0, MOST_MOMENTS);
}

function describeNotes({ id, at, title, notes }: Meeting) {
  const sections = notes!.sections.map(
    section => `${section.title}: ${section.rows.map(row => `[${clock(row.at)}] ${row.text}`).join(' ')}`,
  );
  return `${id} | ${dayOf(at)} | ${title} | ${sections.join(' ')}`;
}
const describeMoment = ({ meeting, line }: Moment) =>
  `${meeting.id} [${clock(line.at)}] ${line.who}: ${line.text.slice(0, LONGEST_LINE)}`;

const readRefs = ({ refs = [] }: Answer) =>
  refs
    .map(({ id, at }) => ({ meeting: findMeeting(id), at: secsOf(at) ?? 0 }))
    .flatMap(({ meeting, at }) => (meeting ? [{ meeting, at }] : []))
    .slice(0, MOST_REFS)
    .map(({ meeting, at }) => ({
      id: meeting.id,
      title: meeting.title,
      when: dayOf(meeting.at),
      at: Math.min(at, meeting.secs),
    }));

export async function ask(question: unknown) {
  const meetings = withNotes(MOST_LISTED);
  if (!meetings.length)
    return { answer: 'There are no meeting notes yet, so there is nothing to look through.', refs: [] };
  const notes = meetings.map(describeNotes).join('\n').slice(0, LONGEST_NOTES);
  const said = findMoments(question).map(describeMoment).join('\n').slice(0, LONGEST_SAID);
  const known = fence(`Notes:\n${notes}\n\nThings said:\n${said}`);
  const asked = `Question: ${String(question).slice(0, LONGEST_QUESTION)}\n\n${known}`;
  const answer: Answer = readJson(await haiku(SYSTEM, asked, QUICK));
  return { answer: plain(answer.answer), refs: readRefs({ refs: answer.refs || [] }) };
}
