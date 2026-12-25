import test, { beforeEach } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { saidBy, setAccountsStage, useStandInServices } from './stage.mjs';

const FIRST = 'sk-ant-made-up-for-this-test-1111';
const SECOND = 'sk-ant-made-up-for-this-test-2222';
const stage = await setAccountsStage();
const record = useRecording(path.join(import.meta.dirname, 'key-accounts-recorded.json'), stage.steady);
stage.signIn('default', { loggedIn: true, email: 'sam@example.com' });
let answer = {};
const asked = useStandInServices(() => answer);
const { Accounts } = await import('../../backend/src/modules/accounts/index.ts');
const Config = await import('../../backend/src/config/config.ts');
const { db } = await import('../../backend/src/lib/store.ts');

const hide = env => ({ ...env, ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY?.slice(-4) });
const kept = () => ({ meta: db.apiKeyAccounts, labels: db.accountLabels, keys: stage.savedKeys() });

beforeEach(async () => {
  Config.set({ claudeConfigDir: '' });
  for (const { id } of [...(db.apiKeyAccounts ?? [])]) await Accounts.remove(id);
  delete db.accountLabels;
  answer = {};
  asked.length = 0;
});

test('a key is checked before it is kept', async () => {
  record('shape', [
    await saidBy(() => Accounts.addKey('hello')),
    await saidBy(() => Accounts.addKey(null)),
    await saidBy(() => Accounts.addKey('sk-ant-short')),
    asked,
  ]);
  for (const status of [401, 403, null]) {
    answer = status;
    record(`refused: ${status}`, await saidBy(() => Accounts.addKey(FIRST)));
  }
  answer = 500;
  record('kept when the check itself broke', await saidBy(() => Accounts.addKey(` ${FIRST} `, '  Work  ')));
  record('twice', await saidBy(() => Accounts.addKey(FIRST)));
  answer = {};
  record(
    'second',
    await saidBy(() => Accounts.addKey(SECOND, 'A label that is a good deal longer than forty')),
  );
  record('kept', [kept(), asked]);
});

test('a Bot that runs on a key is started with it', async () => {
  const id = await Accounts.addKey(FIRST);
  await saidBy(() => Accounts.setBot('nova', id));
  record('one Bot', [
    db.agents.nova.account,
    hide(Accounts.envFor('nova')),
    hide(Accounts.envFor('scone')),
    Accounts.usesKey('nova', FIRST),
    Accounts.usesKey('nova', SECOND),
    Accounts.usesKey('scone', FIRST),
    Accounts.usesKey('nova', ''),
    Accounts.isKey(id),
    Accounts.isKey(),
  ]);
  record('every Bot', [
    await saidBy(() => Accounts.select(id)),
    Accounts.currentId(),
    Accounts.planAccount(),
    hide(Config.agentEnv()),
    await Accounts.plan(),
    Accounts.menuStatus(),
  ]);
  Accounts.rename(id, 'Shop');
  record('named', [Accounts.menuStatus(), await Accounts.list(), await Accounts.choices()]);
  record('in use', await saidBy(() => Accounts.remove(id)));
  Config.set({ claudeConfigDir: '' });
  record('removed', [await saidBy(() => Accounts.remove(id)), kept(), 'account' in db.agents.nova]);
  record('removed: folder', fs.existsSync(stage.folderOf(id)));
});

test('a key that is gone from the store cannot be chosen', async () => {
  db.apiKeyAccounts.push({ id: 'key_lost', label: null, last4: '9999', addedAt: 1 });
  record('lost', [
    await saidBy(() => Accounts.select('key_lost')),
    await saidBy(() => Accounts.setBot('nova', 'key_lost')),
    (await Accounts.list()).accounts.at(-1),
    Accounts.envFor('nova', 'key_lost'),
  ]);
});

test('the same key is never kept twice, and follows a new one', () => {
  const id = Accounts.accountForKey(FIRST);
  record('same account', Accounts.accountForKey(FIRST) === id);
  Accounts.swapKey('', SECOND);
  Accounts.swapKey(SECOND, FIRST);
  Accounts.swapKey(FIRST, FIRST);
  record('not swapped', kept());
  Accounts.swapKey(FIRST, SECOND);
  record('swapped', [kept(), Accounts.accountForKey(SECOND) === id]);
  Config.set({ claudeConfigDir: stage.folderOf(id) });
  Accounts.dropKey(SECOND);
  record('dropped: still in use', kept());
  Config.set({ claudeConfigDir: '' });
  Accounts.dropKey('');
  Accounts.dropKey(FIRST);
  record('dropped: another one', kept());
  Accounts.dropKey(SECOND);
  record('dropped', kept());
});
