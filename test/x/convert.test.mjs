import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { useFakeQuickModel } from '../helpers/fake-quick-model.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const POST = 'https://x.com/northwind/status/1234567890';
const OTHER = 'https://x.com/kay/status/2234567890';
const sandbox = useSandbox({ BROK_CLAUDE: '/usr/bin/false' });
const model = useFakeQuickModel();
sandbox.writeConfig({ boxes: false, agentMode: 'api', ...model.settings });
const clipOf = (name, alt) => {
  const token = path
    .parse(name)
    .name.padEnd(16, '0')
    .replace(/[^0-9a-f]/g, 'a');
  const folder = path.join(sandbox.folder, 'uploads/sent', token);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, name), 'clip');
  return { type: 'attachment', url: `http://127.0.0.1:1/files/sent-${token}/${name}`, alt, name };
};
const PICTURE = { type: 'attachment', url: `data:image/png;base64,${btoa('picture')}`, alt: 'a sketch' };
const message = (id, content, more = {}) =>
  chatRow(id, { kind: 'message', role: 'assistant', content, ...more });
const attached = (id, attachment) => chatRow(id, { kind: 'send-message', message: attachment });
const ROWS = [
  message('r1', `Reply to this ${POST}\n\n\`\`\`\nlovely work\n\`\`\``),
  message('r2', `Quote this one: ${OTHER}\nso true`),
  message('r3', 'Post on its own:\njust words'),
  message('r4', 'mine', { role: 'user' }),
  message('r5', POST),
  attached('r6', clipOf('cat.mp4', 'a cat jumps')),
  attached('r7', clipOf('dog.mp4', 'dog.mp4')),
  attached('r8', PICTURE),
];
sandbox.writeDatabase({
  agents: {
    nova: { id: 'nova', name: 'Nova', kind: 1 },
    room: { id: 'room', name: 'Launch', kind: 2 },
  },
  settings: { mainAgentId: 'nova' },
  transcripts: { nova: ROWS, room: [] },
});
const { makeCard, guess } = await import('../../backend/src/modules/x/convert.ts');
const { postLinksIn } = await import('../../backend/src/modules/x/links.ts');
const { findCard, setTell } = await import('../../backend/src/modules/x/cards.ts');
const steady = text =>
  text
    .replaceAll(sandbox.folder, '/data')
    .replace(/\b(p|x|xc|c)_[a-z0-9]{8,}\b/g, '$1_id')
    .replace(/\b[12]\d{12}(\.\d+)?\b/g, '1');
const record = useRecording(path.join(import.meta.dirname, 'convert-recorded.json'), steady);
const told = [];
setTell((agentId, text) => told.push(text));

async function make(row, words, reply, agentId = 'nova') {
  model.answer = () => (reply === null ? null : JSON.stringify(reply));
  model.asked.length = 0;
  try {
    const { id } = await makeCard(agentId, { row, words });
    const { card } = findCard(agentId, id);
    return [card, told.splice(0), model.asked.map(({ question }) => question.messages.at(-1).content)];
  } catch (error) {
    return error.message;
  }
}

test('a suggestion becomes the right kind of card', async () => {
  record('reply', await make('r1', 'lovely work', { kind: 'reply', link: 1, clip: 1, text: null }));
  record('reply: again', (await make('r1', 'lovely work', null))[0].from);
  record('quote', await make('r2', 'so true', { kind: 'quote', link: 1, clip: null }));
  record('post', await make('r3', '', { kind: 'post', link: 1, clip: 9, text: 'just words' }));
  record('invented words', (await make('r3', 'just', { kind: 'post', text: 'other words' }))[0].items);
  record('no model', await make('r2', 'true', null));
  record('odd kind', (await make('r2', 'o t', { kind: 'essay' }))[0].items);
  record('words with a link', await make('r3', `reply to ${POST}\nnice`, { kind: 'reply', link: 1 }));
});

test('a clip brings its caption', async () => {
  record('clip', await make('r6', '', null));
  record('clip without a caption', await make('r7', '', null));
  record('picture', (await make('r8', '', null))[0].items);
  record('clip nearby', await make('r5', 'have a look', { kind: 'reply', link: 1, clip: 2 }));
});

test('what cannot become a card is refused', async () => {
  record('refused', [
    await make('r4', '', null),
    await make('ghost', '', null),
    await make('r5', '', { kind: 'post', text: null }),
    await make('r1', '', null, 'room'),
    await make('r1', '', null, 'ghost'),
  ]);
});

test('the kind is guessed from the words before', () => {
  const kinds = ['Quote this', 'a reply for', 'replies', 'goes under', 'see', 'quote or reply'];
  record(
    'guesses',
    kinds.map(words => guess(`${words} ${POST}\nhello`, 'hello', postLinksIn(`${words} ${POST}\nhello`))),
  );
});
