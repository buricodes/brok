import test from 'node:test';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { saidBy, setBotsStage } from './stage.mjs';

const stage = await setBotsStage();
const { db } = stage;
const record = useRecording(path.join(import.meta.dirname, 'background-recorded.json'), stage.steady);
const { Background } = await import('../../backend/src/modules/bots/index.ts');
const add = (given, id = 'nova') => saidBy(() => Background.add(id, given));
const shown = () => [Background.list('nova'), Background.promptNote(db.agents.nova)];

test('notes, links and files are kept with a title', async () => {
  record('nothing', [Background.list('nova'), Background.list('ghost'), Background.promptNote(null)]);
  const clip = stage.addClip('list.txt');
  const given = [
    {
      text: '  \n First line that is a good deal longer than seventy characters, so it has to be cut\nmore ',
    },
    { text: ' https://www.shop.example/a/b/ ' },
    { text: 'https://shop.example' },
    { text: 'https://' + '[' },
    { text: 'see https://shop.example' },
    { path: clip },
    { path: '/nowhere/plan.pdf', name: 'The plan', text: 'ignored' },
    { text: 7 },
  ];
  for (const item of given) await add(item);
  record('kept', shown());
  record('refused', [await add({}), await add({ text: ' \n ' }), await add({ text: 'x' }, 'ghost')]);
  record('removed', Background.remove('nova', db.agents.nova.background[0].id).length);
  record('removed: unknown', [Background.remove('nova', 'x').length, Background.remove('ghost', 'x')]);
  for (const { id } of [...db.agents.nova.background]) Background.remove('nova', id);
  record('removed: all', 'background' in db.agents.nova);
});

test('long notes share one budget', async () => {
  for (const letter of ['a', 'b', 'c']) await add({ text: letter.repeat(7000) });
  const note = Background.promptNote(db.agents.nova);
  record('budget', [note.length, note.slice(-120), db.agents.nova.background.map(({ text }) => text.length)]);
  for (let count = 3; count < 30; count++) await add({ text: `note ${count}` });
  record('full', await add({ text: 'one more' }));
});
