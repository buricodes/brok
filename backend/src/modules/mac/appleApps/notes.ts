import { askApple } from './ask.ts';
import { number, text } from '../../../lib/toolInput.ts';

interface Note {
  id: string;
  name: string;
  folder: string;
  modified: string;
  preview: string;
  text: string;
}

const USUAL_NOTES = 15;
const LONGEST_PREVIEW = 220;
const LONGEST_NOTE = 60_000;

const askNotes = <Answer>(op: string, args: object) => askApple<Answer>('notes', { op, ...args }, 'notes');

function describeNote({ name, folder, modified, id, preview }: Note) {
  const beginning = preview.replace(/\s+/g, ' ').slice(0, LONGEST_PREVIEW);
  return `- ${name} [${folder}] edited ${modified.slice(0, 10)} (id ${id})\n  ${beginning}`;
}

async function searchNotes(agentId: string, { query, limit }: { query?: string; limit?: number }) {
  const notes = await askNotes<Note[]>('search', {
    query: query || '',
    limit: Number(limit) || USUAL_NOTES,
  });
  if (notes.length) return notes.map(describeNote).join('\n');
  return query ? `No notes contain "${query}".` : 'No notes.';
}

async function readNote(agentId: string, { id }: { id: string }) {
  const { name, folder, modified, text: words } = await askNotes<Note>('read', { id: String(id) });
  const edited = modified.slice(0, 16).replace('T', ' ');
  return `# ${name}\nFolder: ${folder}, edited ${edited}\n\n${words}`.slice(0, LONGEST_NOTE);
}

async function addNote(agentId: string, given: { title: string; text: string; folder?: string }) {
  const note = await askNotes<Note>('create', {
    title: String(given.title),
    text: String(given.text),
    folder: given.folder || '',
  });
  return `Created the note "${note.name}" in ${note.folder || 'Notes'}. (id ${note.id})`;
}

async function appendToNote(agentId: string, given: { id: string; text: string }) {
  const note = await askNotes<Note>('append', { id: String(given.id), text: String(given.text) });
  return `Added to "${note.name}".`;
}

export const TOOLS = [
  {
    name: 'search_notes',
    description:
      "Search the user's Apple Notes by words in the title or text, newest first. With no query, lists the most recently edited notes. Returns an id, folder and a short preview per note.",
    inputSchema: {
      type: 'object',
      properties: {
        query: text('Optional words to look for'),
        limit: number('How many (default 15, max 40)'),
      },
    },
    run: searchNotes,
  },
  {
    name: 'read_note',
    description: 'Read one Apple Note in full by its id from search_notes.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: text('Note id') } },
    run: readNote,
  },
  {
    name: 'add_note',
    description:
      "Create a new Apple Note (synced to the user's phone). Use when the user asks you to note something down or save something to Notes.",
    inputSchema: {
      type: 'object',
      required: ['title', 'text'],
      properties: {
        title: text('Note title'),
        text: text('Plain text body; new lines are kept'),
        folder: text('Optional Notes folder name'),
      },
    },
    run: addNote,
  },
  {
    name: 'append_to_note',
    description:
      'Add text to the end of an existing Apple Note by its id. Use for running lists or logs the user keeps in Notes.',
    inputSchema: {
      type: 'object',
      required: ['id', 'text'],
      properties: { id: text('Note id'), text: text('Plain text to add') },
    },
    run: appendToNote,
  },
];
