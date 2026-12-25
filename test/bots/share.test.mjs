import test, { beforeEach } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { FOUND_BY_MODEL, INSTRUCTIONS, MADE_UP_KEYS, SKILL } from './private-things.mjs';
import { saidBy, setBotsStage } from './stage.mjs';

const stage = await setBotsStage();
const { db, model } = stage;
const record = useRecording(path.join(import.meta.dirname, 'share-recorded.json'), stage.steady);
await import('../../backend/src/app/calls/index.ts');
const BotFiles = await import('../../backend/src/modules/bots/sharing/index.ts');
const Skills = await import('../../backend/src/modules/skills/index.ts');
const Routines = await import('../../backend/src/modules/routines/index.ts');
const { OPS } = BotFiles;

const answerWith = value =>
  (model.answer = () => (typeof value === 'string' ? value : JSON.stringify(value)));
const share = (given = {}) => saidBy(() => OPS['bot-share']({ id: 'nova', ...given }));
const file = async given => (await OPS['bot-file']({ id: 'nova', ...given })).file;

Skills.save('nova', { name: 'orders', description: 'For Sam Example', content: SKILL });
Skills.save('nova', { name: 'plain', description: 'Nothing private', content: 'Be kind.' });
fs.writeFileSync(path.join(path.dirname(Skills.fileOf('nova', 'plain')), 'helper.py'), 'print()');
for (const [name, schedule, more] of [
  ['Mail Sam Example', '@email sam@example.com', { when: { about: ['Hilltop Bakery'], file: true } }],
  ['Mornings', '0 9 * * 1-5', {}],
  ['Only once', '@once 2090-01-01T09:00', {}],
]) {
  const routine = Routines.create('nova', { name, schedule, prompt: `${name}: tell jo@example.com` });
  Object.assign(db.routines[routine.id], more);
}

beforeEach(() => {
  answerWith(FOUND_BY_MODEL);
  db.agents.nova.description = INSTRUCTIONS;
  db.settings.firstName = 'Samuel';
  model.asked.length = 0;
});

test('what is private is shown before anything leaves', async () => {
  record('share', await share());
  record('share: question', model.asked[0].question);
  record('share: asked once for the same text', [await share(), model.asked.length]);
  record('share: no such Bot', [
    await share({ id: 'ghost' }),
    await share({ id: 'room' }),
    await share({ id: undefined }),
  ]);
});

test('a broken check is said, and asked again next time', async () => {
  for (const broken of ['nonsense', '{"found":"x"}']) {
    db.agents.nova.description = `Broken ${broken.length}. ${INSTRUCTIONS}`;
    answerWith(broken);
    const { answer } = await share();
    record(`broken: ${broken}`, [answer.checked, answer.found.length, model.asked.length]);
  }
  db.agents.nova.description = 'long text '.repeat(14_000);
  answerWith({ found: [] });
  model.asked.length = 0;
  record('too long to check whole', [(await share()).answer.checked, model.asked.length]);
});

test('the file holds no private thing, whatever is kept', async () => {
  const { answer } = await share();
  const everything = answer.found.map(({ id }) => id);
  record('file', await file());
  record('file: everything kept, except the keys', await file({ keep: everything }));
  record('file: smaller', await file({ skills: false, routines: false, shape: 'star', color: 'red' }));
  record('file: strange wish', (await file({ keep: 'all' })).instructions);
});

test('every kind of key is left out', async () => {
  answerWith({ found: [] });
  db.settings.firstName = '';
  for (const [place, key] of MADE_UP_KEYS.entries()) {
    db.agents.nova.description = `Use ${key}, please.`;
    const { answer } = await share({ skills: false });
    record(`key ${place}`, [
      answer.found.filter(({ where }) => where === 'its instructions'),
      (await file({ skills: false, routines: false })).instructions,
    ]);
  }
});

test('saving writes a file with a free name', async () => {
  db.agents.nova.name = 'No/va: "one"';
  record('save', await saidBy(() => OPS['bot-save']({ id: 'nova', skills: false, routines: false })));
  record('save again', await saidBy(() => OPS['bot-save']({ id: 'nova', skills: false, routines: false })));
  record('saved', stage.filesIn(path.join(process.env.HOME, 'Downloads')));
  db.agents.nova.name = 'Nova';
});

test('a piece of a key is left out as well', async () => {
  answerWith({ found: [] });
  const key = `sk-${'a1b2c3d4'.repeat(5)}`;
  db.agents.nova.description = `Use ${key}. It starts with ${key.slice(0, 18)} and ends with ${key.slice(-14)}.`;
  const { instructions } = await file({ skills: false, routines: false });
  record('key pieces', instructions);
});
