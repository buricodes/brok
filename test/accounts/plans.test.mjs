import test, { beforeEach } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { saidBy, setAccountsStage } from './stage.mjs';

const stage = await setAccountsStage();
const record = useRecording(path.join(import.meta.dirname, 'plans-recorded.json'), stage.steady);
const USAGE = [
  'Current session: 14% used · 9m of 5h · resets 9pm (Europe/London)',
  'Current week (all models): 83% used · resets Dec 30 at 9am (Europe/London)',
  'Extra: 7% used',
  'nothing here',
].join('\n');
const SAM = { loggedIn: true, email: 'sam@example.com', orgName: 'Shop', subscriptionType: 'max' };
const KIM = { loggedIn: true, email: 'kim@example.com', authMethod: 'claudeai' };

stage.signIn('default', SAM, USAGE);
stage.signIn('acct_one', KIM, 'Current session: 3% used');
stage.signIn('acct_out', { loggedIn: false });
stage.signIn('legacy', { loggedIn: true });

const { Accounts } = await import('../../backend/src/modules/accounts/index.ts');
const Config = await import('../../backend/src/config/config.ts');
const { db } = await import('../../backend/src/lib/store.ts');
const { settle, until } = await import('../helpers/fake-clock.mjs');

const useAccount = id => Config.set({ claudeConfigDir: id === 'default' ? '' : stage.folderOf(id) });
const session = (id, bot, name, text = name) => {
  const folder = path.join(stage.folderOf(id), 'projects', `-data-Brok-bots-${bot}`);
  fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
  fs.writeFileSync(path.join(folder, name), text);
};
const saved = () => ({
  accounts: Object.values(db.agents).map(({ id, account }) => [id, account]),
  labels: db.accountLabels,
  limits: db.accountLimits,
  settings: [Config.get().claudeConfigDir, Config.get().agentMode, Config.get().subscriptionKind],
});

beforeEach(() => {
  useAccount('default');
  for (const bot of Object.values(db.agents)) delete bot.account;
  delete db.accountLimits;
  delete db.accountLabels;
  delete db.usage;
  Accounts.recheck();
  stage.claudeCalls();
});

test('which account is in use, and what a Bot is started with', () => {
  for (const id of ['default', 'acct_one', 'legacy']) {
    useAccount(id);
    db.agents.nova.account = 'acct_out';
    db.agents.scone.account = 'acct_gone';
    record(`in use: ${id}`, {
      current: Accounts.currentId(),
      plan: Accounts.planAccount(),
      nova: [Accounts.accountFor('nova'), Accounts.envFor('nova')],
      scone: [Accounts.accountFor('scone'), Accounts.envFor('scone')],
      ghost: [Accounts.accountFor('ghost'), Accounts.envFor('ghost')],
      asked: Accounts.envFor('nova', 'acct_one'),
      everyBot: Config.agentEnv(),
    });
  }
});

test('the list shows every account, who it is and what was spent today', async () => {
  const today = Date.now();
  db.usage = [
    { at: today, costUsd: 1.234 },
    { at: today, costUsd: 2, account: 'acct_one' },
    { at: today - 3 * 86_400_000, costUsd: 9 },
  ];
  db.accountLabels = { acct_one: 'Work' };
  db.accountLimits = { acct_one: { message: 'limit reached', at: 5 } };
  record('list', await Accounts.list());
  record('list: programs', stage.claudeCalls());
  record('list again', [await Accounts.list(), stage.claudeCalls()]);
  useAccount('legacy');
  Config.set({ subscriptionKind: 'paid', agentMode: 'api' });
  record('list: older folder', await Accounts.list());
  Config.set({ subscriptionKind: '', agentMode: '' });
  record('choices', await Accounts.choices());
});

test('a status that is asked twice at once starts one program', async () => {
  await Promise.all([Accounts.list(), Accounts.list(), Accounts.planOf('default')]);
  record('asked at once', stage.claudeCalls());
});

test('the plan: how full it is and when it starts again', async () => {
  record('usage', await Accounts.usage());
  record('usage: programs', stage.claudeCalls().length);
  record('plan', await Accounts.plan());
  record('plan of another', await Accounts.planOf('acct_one'));
  record('plan of a signed out one', await Accounts.planOf('acct_out'));
  db.accountLimits = { default: { message: 'x', at: Date.now() } };
  record('plan: out', await Accounts.plan());
  db.accountLimits.default.at -= 3_600_001;
  record('plan: back', [await Accounts.plan(), Accounts.isOut('default'), Accounts.isOut('ghost')]);
});

test('the account menu fills itself in the background', async () => {
  useAccount('acct_out');
  record('menu: nothing known', Accounts.menuStatus());
  await until(() => stage.claudeCalls().length, 'the status was asked');
  await settle(60);
  record('menu: signed out', Accounts.menuStatus());
  useAccount('default');
  record('menu: first look', Accounts.menuStatus());
  await settle(600);
  record('menu: known', Accounts.menuStatus());
  db.accountLabels = { default: 'Home' };
  db.accountLimits = { default: { message: 'x', at: Date.now() } };
  record('menu: named and out', Accounts.menuStatus());
});

test('an answer that is no answer counts as signed out', async () => {
  fs.writeFileSync(path.join(stage.folderOf('acct_out'), 'person.json'), '{"broken":true}');
  record('broken answer', await Accounts.planOf('acct_out'));
  stage.signIn('acct_out', { loggedIn: false });
});

test('switching every Bot to another account takes their chats along', async () => {
  session('default', 'nova', 'one.jsonl', 'new');
  session('default', 'nova', 'two.jsonl');
  session('acct_one', 'nova', 'one.jsonl', 'kept');
  const other = path.join(stage.folderOf('default'), 'projects/-data-shop');
  fs.mkdirSync(other, { recursive: true });
  fs.writeFileSync(path.join(other, 'private.jsonl'), 'x');
  for (const id of ['acct_nobody', 'acct_out', 'legacy'])
    record(`select: ${id}`, await saidBy(() => Accounts.select(id)));
  record('select', [await saidBy(() => Accounts.select('acct_one')), saved(), stage.filesOf('acct_one')]);
  const kept = path.join(stage.folderOf('acct_one'), 'projects/-data-Brok-bots-nova/one.jsonl');
  record('select: nothing overwritten', fs.readFileSync(kept, 'utf8'));
  record('select: back', [await saidBy(() => Accounts.select('default')), saved()]);
});

test('one Bot on its own account', async () => {
  session('default', 'scone', 'three.jsonl');
  record('bot: refused', [
    await saidBy(() => Accounts.setBot('ghost', 'acct_one')),
    await saidBy(() => Accounts.setBot('scone', 'acct_nobody')),
    await saidBy(() => Accounts.setBot('scone', 'acct_out')),
  ]);
  record('bot: moved', [await saidBy(() => Accounts.setBot('scone', 'acct_one')), saved()]);
  record('bot: files', stage.filesOf('acct_one'));
  record('bot: same as everyone', [await saidBy(() => Accounts.setBot('scone', 'default')), saved()]);
  record('bot: no wish', [await saidBy(() => Accounts.setBot('scone')), 'account' in db.agents.scone]);
});

test('one session moves with its folder', () => {
  session('default', 'nova', 'chat-9.jsonl', 'newer');
  session('default', 'nova', 'chat-9/part.txt');
  Accounts.carrySession('nova', 'chat-9', 'default', 'acct_out');
  record('carry', stage.filesOf('acct_out'));
  const quiet = [
    ['nova', null, 'default', 'acct_one'],
    ['nova', 'chat-9', 'default', 'default'],
    ['nova', 'chat-9', 'acct_nobody', 'acct_one'],
    ['ghost', 'chat-9', 'default', 'acct_one'],
    ['nova', 'chat-404', 'default', 'acct_one'],
  ];
  for (const given of quiet) Accounts.carrySession(...given);
  record('carry: nothing to do', stage.filesOf('acct_one'));
});

test('signing in with another account', async () => {
  const login = path.join(stage.folder, 'next-login.json');
  const signInAs = async next => {
    if (next) fs.writeFileSync(login, JSON.stringify(next));
    else fs.rmSync(login, { force: true });
    const id = Accounts.add();
    const during = next?.waits ? (await Accounts.list()).signingIn.length : null;
    if (next?.waits) Accounts.cancelSignIn(id);
    await until(() => stage.claudeCalls().some(line => line.includes('auth login')), 'the sign in started');
    await settle(900);
    return { id, during, kept: fs.existsSync(stage.folderOf(id)) };
  };
  record('sign in: given up', await signInAs(null));
  record('sign in: the same person again', await signInAs({ status: KIM }));
  const lee = await signInAs({ status: { loggedIn: true, email: 'lee@example.com' } });
  record('sign in: somebody new', lee);
  record('sign in: stopped', await signInAs({ waits: true }));
  Accounts.cancelSignIn('acct_nobody');

  db.agents.nova.account = lee.id;
  Accounts.rename(lee.id, 'A name that is much longer than the forty characters it may have');
  Accounts.rename('default', null);
  record('rename', saved());
  useAccount(lee.id);
  record('remove: in use', await saidBy(() => Accounts.remove(lee.id)));
  useAccount('default');
  stage.claudeCalls();
  record('remove', [await saidBy(() => Accounts.remove(lee.id)), saved(), stage.claudeCalls()]);
  record('remove: folder', fs.existsSync(stage.folderOf(lee.id)));
  record('remove: not ours', await saidBy(() => Accounts.remove('legacy')));
});

test('a plan that has run out is spotted in what comes back', () => {
  const said = [
    ["You've hit your weekly limit · resets 9pm", true],
    ['You’ve reached your usage limit.', true],
    ['Claude AI usage limit reached|1734000000', true],
    ['5-hour limit reached ∙ resets 3pm', true],
    ['Credit balance is too low', true],
    ['I read that people hit the limit of the shop.', true],
    ['The job failed: you have hit the limit for today\nmore', false],
    ['The job failed: weekly limit reached and so on', false],
    ['API Error: credit balance is too low to go on', false],
    ['Something else broke', false],
    [null, false],
  ];
  for (const [text, ok] of said) {
    db.accountLimits = {};
    const answer = Accounts.noteResult(text, ok);
    record(`limit: ${text} ${ok}`, [answer, db.accountLimits]);
  }
  db.accountLimits = { acct_one: { message: 'x', at: 1 }, default: { message: 'y', at: 2 } };
  record('limit: over again', [Accounts.noteResult('Done.', true, 'acct_one'), db.accountLimits]);
});

test('without Claude Code there is nothing to sign in to', async () => {
  process.env.BROK_CLAUDE = '/nowhere/claude';
  record('no program', [(await Accounts.list()).accounts, await Accounts.usage()]);
});
