import test, { beforeEach } from 'node:test';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { saidBy, setAccountsStage, useStandInServices } from './stage.mjs';

const stage = await setAccountsStage();
const record = useRecording(path.join(import.meta.dirname, 'keys-recorded.json'), stage.steady);
const MADE_UP = {
  anthropic: 'sk-ant-made-up-for-this-test-1111',
  openrouter: 'sk-or-made-up-2222',
  google: 'AIza-made-up-3333',
  groq: 'gsk_made_up_4444',
  xai: 'xai-made-up-5555',
  replicate: 'r8_made_up_6666',
  deepgram: '0123456789abcdef'.repeat(2),
  fal: '01234567-89ab-cdef-0123:made-up-7777',
  openai: 'sk-made-up-8888',
};
const MODELS = [
  'claude-haiku-5-5',
  'gpt-5',
  'text-embedding-3',
  'whisper-1',
  'tts-1',
  'gpt-image-1',
  'sora-2',
  'veo-3',
  'llama-guard',
];
let refuses = null;
const asked = useStandInServices(host => {
  if (refuses !== null) return refuses;
  return host === 'api.deepgram.com' ? { tts: [] } : { data: MODELS.map(id => ({ id })) };
});
const { Accounts, Keys } = await import('../../backend/src/modules/accounts/index.ts');
const Config = await import('../../backend/src/config/config.ts');
const { db } = await import('../../backend/src/lib/store.ts');

const settings = () => {
  const { apiKey, apiProvider, apiModel, deepgramKey, planOut } = Config.get();
  return { apiKey: apiKey?.slice(-4), apiProvider, apiModel, deepgramKey: deepgramKey?.slice(-4), planOut };
};
const all = () => ({ settings: settings(), keys: stage.savedKeys(), asked: asked.splice(0) });

beforeEach(() => {
  refuses = null;
  for (const bot of Object.values(db.agents)) {
    delete bot.brain;
    delete bot.account;
  }
  Config.set({ apiProvider: '', apiModel: '', apiKey: '', planOut: '', routineBrain: null, media: {} });
  for (const { id } of Keys.SERVICES) Keys.remove(id);
  asked.length = 0;
});

test('a key says itself which service it is for', () => {
  const whose = [...Object.values(MADE_UP), 'nobody', '', 'SK-ANT-x'].map(key => [key, Keys.whose(key)]);
  record('whose', whose);
  record('services', Keys.SERVICES);
});

test('every service: added, listed, taken away', async () => {
  for (const [id, key] of Object.entries(MADE_UP)) {
    record(`add ${id}`, [await saidBy(() => Keys.add(` ${key} `)), all(), Keys.read(id).slice(-4)]);
    record(
      `state with ${id}`,
      Keys.state().filter(service => service.last4),
    );
  }
  for (const id of Object.keys(MADE_UP))
    record(`remove ${id}`, [await saidBy(() => Keys.remove(id)), all(), Keys.read(id)]);
});

test('a key that no service wants is not kept', async () => {
  record('unknown', await saidBy(() => Keys.add('who-am-i')));
  record('empty', await saidBy(() => Keys.add(null)));
  record('wanted', [await saidBy(() => Keys.add('who-am-i', 'groq')), all()]);
  record('no such service', [
    await saidBy(() => Keys.remove('nobody')),
    await saidBy(() => Keys.models('nobody')),
  ]);
  for (const status of [400, 401, 403, 500, 0]) {
    refuses = status;
    const answers = [];
    for (const key of Object.values(MADE_UP)) answers.push(await saidBy(() => Keys.add(key)));
    record(`refused ${status}`, answers);
    record(`refused ${status}: kept`, all().keys);
    refuses = null;
    for (const { id } of Keys.SERVICES) Keys.remove(id);
  }
});

test('a new key for the service in use is used at once', async () => {
  Config.set({ apiProvider: 'openai', apiModel: 'gpt-5', apiKey: 'sk-made-up-old-0000' });
  await Keys.add(MADE_UP.openai);
  record('in use', all());
  await Keys.add(MADE_UP.anthropic);
  record('another one stays aside', all());
  Keys.remove('openai');
  record('in use: removed', all());
});

test('replacing the Anthropic key also changes its account', async () => {
  await Keys.add(MADE_UP.anthropic);
  const id = Accounts.accountForKey(MADE_UP.anthropic);
  db.agents.nova.account = id;
  record('used by a Bot', Keys.state()[0]);
  await Keys.add('sk-ant-made-up-for-this-test-9999');
  record('replaced', [db.apiKeyAccounts, all()]);
  record('held', await saidBy(() => Keys.remove('anthropic')));
  Config.set({ planOut: 'key' });
  delete db.agents.nova.account;
  record('removed', [await saidBy(() => Keys.remove('anthropic')), db.apiKeyAccounts, all()]);
});

test('a key somebody thinks with cannot be taken away', async () => {
  await Keys.add(MADE_UP.openai);
  db.agents.nova.brain = { provider: 'openai', model: 'gpt-5' };
  db.agents.room.brain = { provider: 'openai', model: 'gpt-5' };
  record('one Bot', [
    await saidBy(() => Keys.remove('openai')),
    Keys.state().find(({ id }) => id === 'openai'),
  ]);
  db.agents.scone.brain = { provider: 'openai', model: 'gpt-5' };
  Config.set({ routineBrain: { provider: 'openai' } });
  record('two Bots and the routines', await saidBy(() => Keys.remove('openai')));
  delete db.agents.nova.brain;
  delete db.agents.scone.brain;
  record('the routines', await saidBy(() => Keys.remove('openai')));
  Config.set({ routineBrain: null });
});

test('which models a key can talk to', async () => {
  record('models: no key', await saidBy(() => Keys.models('groq')));
  await Keys.add(MADE_UP.groq);
  asked.length = 0;
  record('models', [await Keys.models('groq'), await Keys.models('groq'), asked]);
});

test('pictures and video show what they are used for', async () => {
  await Keys.add(MADE_UP.fal);
  Config.set({ media: { image: 'free', video: 'fal', models: { 'fal.video': 'fal-ai/other' } } });
  record(
    'media',
    Keys.state().filter(({ last4 }) => last4),
  );
  Config.set({ media: {} });
});
