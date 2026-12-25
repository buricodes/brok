import test, { after, before } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { until } from '../helpers/talk.mjs';

const steady = words => words.replace(/transcript_[0-9a-f]{8}/g, 'transcript_tag');
const recorded = fileURLToPath(new URL('./prompts-recorded.json', import.meta.url));
const compare = useRecording(recorded, steady);
const row = (text, at, mine = null) => ({ mine, text, at });
const MEETING = {
  id: 'meet_tea',
  title: 'Weekly tea',
  kind: 'one',
  app: '',
  host: 'window',
  at: new Date(2026, 9, 5, 10).getTime(),
  secs: 125,
  state: 'done',
  pad: 'green tea\n\n  cups ',
  marks: [7, 65],
  people: { c0: 'Ana' },
  notes: {
    line: 'Tea was agreed',
    next: 'Bring cups.',
    todo: [],
    sections: [
      { key: 'summary', title: 'Summary', rows: [row('Tea it is', 5), row('cups', 70, 1)] },
      { key: 'open', title: 'Left open', rows: [row('Which tea', 9)] },
    ],
  },
};
const SAID = [
  { ch: 1, sp: 0, at: 5, end: 8, text: 'We should buy green tea now' },
  { ch: 0, sp: 0, at: 12, end: 14, text: 'I will do it' },
];
const NOTES = {
  title: 'New — name',
  line: 'Tea',
  summary: [{ note: 1, at: '0:09' }, { note: 1, text: 'Twice', at: '1:02:03' }, { text: ' ' }],
  decisions: 'none',
  todo: [
    { task: 'Buy tea', who: 'Me', bot: 'NOVA', at: 'soon' },
    { note: 2, who: 'Ana', when: 'on — Friday' },
  ],
  people: { c0: 'Other', m0: 'Sam', c1: ' ' },
};
let brok;
let writer;
const act = async (name, body = {}) => (await brok.post(`/brok/app/${name}`, body)).json();
const lastAsked = () => writer.asked.at(-1);

before(async () => {
  writer = await startFakeWriter();
  const database = {
    ...structuredClone(TEAM),
    meetings: {
      meet_tea: MEETING,
      meet_plain: { ...MEETING, id: 'meet_plain', people: {}, at: MEETING.at - 1 },
    },
  };
  brok = await startBrok(9530, database, {}, writer.settings);
  const folder = path.join(process.env.BROK_DATA, 'meetings');
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'meet_tea.json'), JSON.stringify(SAID));
});
after(async () => {
  await brok.stop();
  writer.stop();
});

test('a question, a follow up and the notes ask the model in the same words', async () => {
  writer.answer = () => JSON.stringify({ answer: 'Tea', subject: 'Tea', body: 'Hi' });
  await act('meet-ask', { q: 'Which green tea?' });
  compare('question', lastAsked());
  for (const id of ['meet_tea', 'meet_plain']) {
    await act('meet-draft', { id });
    compare(`follow up ${id}`, lastAsked());
  }
  writer.answer = () => JSON.stringify(NOTES);
  await act('meet-write', { id: 'meet_tea' });
  await until(async () => (await act('meet-get', { id: 'meet_tea' })).state === 'done', 'the notes');
  compare('notes', lastAsked());
});

test('what the model wrote becomes the same notes', async () => {
  const { notes, title, people } = await act('meet-get', { id: 'meet_tea' });
  compare('written', { notes, title, people });
});
