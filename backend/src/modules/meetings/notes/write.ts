import { haiku } from '../../memory/index.ts';
import { changed } from '../changes.ts';
import { linesOf } from '../lines.ts';
import { getMeeting, listHelpers, readSegments, saveMeetings } from '../repository.ts';
import type { Meeting, NoteRow, Todo, WrittenNotes, WrittenRow } from '../types.ts';
import { PLAIN, clock, fence, plain, readJson, scriptOf, secsOf } from './words.ts';

type SectionKey = 'summary' | 'decisions' | 'todo' | 'open';
interface PlacedRow {
  row: NoteRow;
  source: WrittenRow;
}
interface PlacedSection {
  key: SectionKey;
  title: string;
  placed: PlacedRow[];
}

const NOTES_ROOM = { max: 6000, ms: 120_000 };
const LONGEST_TITLE = 80;
const LONGEST_NAME = 40;
const KINDS: Record<string, string> = {
  meeting: 'a meeting',
  one: 'a one to one',
  interview: 'an interview',
};
const SECTIONS: [key: SectionKey, title: string][] = [
  ['summary', 'Summary'],
  ['decisions', 'Decisions'],
  ['todo', 'To do'],
  ['open', 'Left open'],
];
const SYSTEM = `You turn a transcript and the user's own rough notes into clear notes. ${PLAIN}
The user's rough notes are numbered. They stay in the user's own words, so refer to them by number and never rewrite them. Every number must appear exactly once, in the section where it fits best. Add your own rows for what matters and is missing. Keep each row to one or two sentences, and at most 6 of your own rows a section.
Every row has "at": the [m:ss] time from the transcript where it was said.
Reply with JSON only:
{"title":"3 to 6 words, what it was about","line":"one sentence with the outcome, at most 14 words",
"summary":[{"note":1,"at":"m:ss"},{"text":"...","at":"m:ss"}],"decisions":[...same row shapes...],"open":[...questions left open...],
"todo":[{"note":2,"at":"m:ss","task":"the full task in plain words","who":"you or a name","when":"by when, or empty","bot":"name of the helper that could do it, or empty"},{"text":"You: ...","at":"m:ss","task":"...","who":"...","when":"...","bot":"..."}],
"next":"one sentence on what to be ready for next time, or empty","people":{"c0":"name"}}
"people" maps speaker ids to names only when the transcript makes the name certain. Suggest a helper only for tasks that are the user's and that a computer helper could really do.`;

export const padLines = ({ pad }: Meeting) =>
  pad
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);

function describeMeeting({ kind, title, secs, at, marks }: Meeting) {
  const date = new Date(at).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const important = marks.length
    ? `\nThe user marked these moments as important: ${marks.map(clock).join(', ')}. Make sure they are covered.`
    : '';
  return `This was ${KINDS[kind] || KINDS.meeting}${title ? ` called "${title}"` : ''}, ${clock(secs)} long, on ${date}.${important}`;
}

function buildQuestion(meeting: Meeting, ownNotes: string[], script: string) {
  const helpers = listHelpers().map(({ name, purpose }) => `${name}: ${purpose || 'general helper'}`);
  const numbered = ownNotes.map((note, index) => `${index + 1}. ${note}`);
  return [
    describeMeeting(meeting),
    `Helpers:\n${helpers.join('\n')}`,
    `The user's rough notes:\n${numbered.join('\n') || '(none)'}`,
    fence(script),
  ].join('\n\n');
}

function placeRows(written: unknown, ownNotes: string[], used: Set<number>, secs: number) {
  const placed: PlacedRow[] = [];
  for (const source of (Array.isArray(written) ? written : []) as WrittenRow[]) {
    const at = Math.min(secs, Math.max(0, secsOf(source.at) ?? 0));
    const index = Number(source.note) - 1;
    const ownNote = source.note && !used.has(index) ? ownNotes[index] : undefined;
    const text = plain(source.text) || plain(source.task);
    if (ownNote) {
      used.add(index);
      placed.push({ row: { mine: index, text: ownNote, at }, source });
    } else if (text) placed.push({ row: { mine: null, text, at }, source });
  }
  return placed;
}

function buildSections(written: WrittenNotes, ownNotes: string[], secs: number) {
  const used = new Set<number>();
  const sections: PlacedSection[] = SECTIONS.map(([key, title]) => ({
    key,
    title,
    placed: placeRows(written[key], ownNotes, used, secs),
  }));
  ownNotes.forEach((text, index) => {
    if (!used.has(index)) sections[0]!.placed.push({ row: { mine: index, text, at: 0 }, source: {} });
  });
  return sections;
}

const whoIsMeant = (name: unknown) => (/^(you|me|the user|user)?$/i.test(plain(name)) ? 'you' : plain(name));
const findHelper = (name: unknown) =>
  listHelpers().find(helper => helper.name.toLowerCase() === String(name || '').toLowerCase())?.id || '';

function buildTodo(placed: PlacedRow[], before: Todo[]) {
  const known = new Map(before.map(todo => [todo.task, todo]));
  return placed.map(({ row, source }, index): Todo => {
    const task = plain(source.task) || row.text;
    row.todo = `t${index}`;
    return {
      id: row.todo,
      task,
      who: whoIsMeant(source.who),
      when: plain(source.when),
      at: row.at,
      bot: findHelper(source.bot),
      given: known.get(task)?.given || '',
      done: !!known.get(task)?.done,
    };
  });
}

function takeNames(meeting: Meeting, { title, people }: WrittenNotes) {
  if (!meeting.title) meeting.title = plain(title).slice(0, LONGEST_TITLE) || 'Meeting';
  for (const [key, name] of Object.entries(people || {}))
    if (/^[cm]\d+$/.test(key) && plain(name) && !meeting.people[key])
      meeting.people[key] = plain(name).slice(0, LONGEST_NAME);
}

export async function writeNotes(id: string) {
  const meeting = getMeeting(id);
  const lines = linesOf(readSegments(id), meeting);
  const ownNotes = padLines(meeting);
  if (!lines.length && !ownNotes.length)
    throw new Error('Nothing was heard, so there is nothing to write up');
  const question = buildQuestion(meeting, ownNotes, scriptOf(lines));
  const written: WrittenNotes = readJson(await haiku(SYSTEM, question, NOTES_ROOM));
  const sections = buildSections(written, ownNotes, meeting.secs);
  const todo = buildTodo(sections.find(({ key }) => key === 'todo')!.placed, meeting.notes?.todo ?? []);
  takeNames(meeting, written);
  meeting.notes = {
    line: plain(written.line),
    next: plain(written.next),
    sections: sections
      .filter(({ placed }) => placed.length)
      .map(({ key, title, placed }) => ({ key, title, rows: placed.map(({ row }) => row) })),
    todo,
  };
  meeting.state = 'done';
  delete meeting.error;
  saveMeetings();
  changed();
}
