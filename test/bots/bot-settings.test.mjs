import test, { beforeEach } from 'node:test';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { setBotsStage } from './stage.mjs';

const stage = await setBotsStage();
const { db, Config } = stage;
const record = useRecording(path.join(import.meta.dirname, 'bot-settings-recorded.json'), stage.steady);
const routes = await import('../../backend/src/modules/bots/routes.ts');
const { Control, everyBot } = await import('../../backend/src/modules/bots/index.ts');
const BEFORE = structuredClone(db.agents.nova);
const post = async (address, input) => {
  try {
    return { answer: await routes.posts[address]({ input }) };
  } catch (error) {
    return { error: error.message, status: error.status };
  }
};
const set = given => post('/brok/bots/set', { id: 'nova', ...given });
const changed = () => ({ ...db.agents.nova, updatedAtMs: db.agents.nova.updatedAtMs === 1 ? 'same' : 'now' });

beforeEach(() => {
  db.agents.nova = structuredClone(BEFORE);
  delete db.control;
});

test('the list of Bots with everything that can be set', async () => {
  const { box: _, ...rest } = await routes.open['/brok/bots']();
  record('open', rest);
  Object.assign(db.agents.nova, {
    faceColor: 'red',
    model: 'opus',
    access: 'full',
    notify: 'mute',
    blockedTools: ['Bash'],
    privateLogins: true,
    xPosting: false,
    reachRules: 'Only Mondays',
    askAgain: 'never',
    films: 'ask',
  });
  db.agents.scone.xPosting = true;
  Control.setBotCap('nova', { day: 2 });
  Control.pause('nova');
  record('open: changed', (await routes.open['/brok/bots']()).bots);
});

test('one change at a time', async () => {
  const changes = [
    { model: 'opus' },
    { model: '' },
    { model: 'gpt' },
    { account: '' },
    { account: 'acct_gone' },
    { notify: 'important' },
    { notify: 'all' },
    { notify: 'loud' },
    { access: 'ask' },
    { access: '' },
    { access: 'root' },
    { again: 'daily' },
    { again: 'once' },
    { again: 'hourly' },
    { films: 'never' },
    { films: 'auto' },
    { films: '' },
    { reach: ` ${'x'.repeat(1300)}` },
    { reach: '  ' },
    { reach: 7 },
    { logins: 'private' },
    { logins: 'shared' },
    { logins: '' },
    { blockedTools: ['Bash', 'Bash', 7] },
    { paused: true },
    { capDay: 3 },
    { capMonth: '4', notify: 'mute' },
    { model: 'gpt', notify: 'mute' },
    { notify: 'mute', access: 'root' },
  ];
  for (const change of changes) {
    db.agents.nova = structuredClone(BEFORE);
    delete db.control;
    const name = JSON.stringify(change).slice(0, 60);
    record(`set: ${name}`, [await set(change), changed(), db.control]);
  }
  record('set: nobody', await set({ id: 'ghost', model: 'opus' }));
  record('set: Brok stays on', await set({ id: 'brok', paused: true }));
});

test('what counts for every Bot', async () => {
  for (const given of [{ boxMax: 4 }, { boxMax: 0 }, { boxMax: 7 }, { boxMax: -1 }, { boxMax: 'x' }])
    record(`computers: ${JSON.stringify(given)}`, [await set(given), Config.get().boxMax]);
  for (const defaultModel of ['haiku', '', 'gpt'])
    record(`default model: ${defaultModel}`, [await set({ defaultModel }), Config.get().botModel]);
  record('pause all', [
    await post('/brok/bots/pause-all', { paused: true }),
    await post('/brok/bots/pause-all', {}),
    await post('/brok/bots/caps', { day: 4 }),
    Control.caps(),
  ]);
  record('fresh', [
    await post('/brok/fresh', { id: 'nova' }),
    await post('/brok/fresh/undo', { id: 'ghost' }),
  ]);
  record(
    'every Bot',
    everyBot().map(({ id }) => id),
  );
});
