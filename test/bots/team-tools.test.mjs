import '../helpers/as-mac.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { settle } from '../helpers/fake-clock.mjs';
import { useFakePrograms } from '../helpers/fake-programs.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { saidBy, setBotsStage } from './stage.mjs';

const started = useFakePrograms(() => ({ out: '' }));
const stage = await setBotsStage();
const { db, model, Config } = stage;
const record = useRecording(path.join(import.meta.dirname, 'team-tools-recorded.json'), stage.steady);
const { toolSpecs } = await import('../../backend/src/modules/tools/index.ts');
const { Control, Rooms, Roster, Teams, TeamTools } = await import('../../backend/src/modules/bots/index.ts');
const { Forms, resolve } = await import('../../backend/src/modules/approvals/index.ts');
Teams.wire(Roster.createBot, fields => Rooms.create(fields, Roster.createBot));
const run = (name, given, from = 'brok') =>
  saidBy(() => TeamTools.TOOLS.find(tool => tool.name === name).run(from, given));
const PLAIN_TEAM =
  '---\nname: Shop\nagents: [{ name: Bea, soul: Be kind }]\nrooms: [{ name: All, members: [bea] }]\nroutines: [{ name: Daily, agent: bea, prompt: Look }]\nrequirements: { apps: [mail, { name: Calendar }] }\n---\n';

beforeEach(() => {
  delete db.control;
  db.usage = [];
});

test('what the tools say about themselves', () => {
  record(
    'tools',
    TeamTools.TOOLS.map(({ run: _, ...tool }) => tool),
  );
  record(
    'offered',
    TeamTools.TOOLS.map(({ name }) => toolSpecs().some(tool => tool.name === name)),
  );
});

test('only Brok may use them', async () => {
  for (const { name } of TeamTools.TOOLS)
    if (!['usage_limits', 'export_team'].includes(name))
      record(`from nova: ${name}`, await run(name, {}, 'nova'));
  record('from nova: limits', [
    await run('usage_limits', { day: 3 }, 'nova'),
    await run('usage_limits', {}, 'nova'),
  ]);
});

test('meetings, the dictation language and the voice', async () => {
  model.answer = () => '{"answer":"Nothing was said.","refs":[]}';
  record('meetings', await run('my_meetings', { question: 'What did we decide?' }));
  record('language', [
    await run('set_dictation_language', { language: 'Chinese' }),
    await run('set_dictation_language', { language: 'Klingon' }),
    await run('set_dictation_language', { language: 'English' }),
  ]);
  const wishes = [
    { change: 'slower' },
    { change: 'much slower' },
    { change: 'slower' },
    { change: 'slower' },
    { change: 'faster' },
    { change: 'much faster' },
    { change: 'much faster' },
    { change: 'much faster' },
    { change: 'faster' },
    { change: 'normal' },
    { change: 'normal' },
    { speed: 1.234 },
    { speed: 9 },
    { speed: '1' },
    {},
  ];
  for (const [place, wish] of wishes.entries())
    record(`speed ${place}`, [await run('set_voice_speed', wish), Config.get().deepgramSpeed]);
});

test('pausing, waking and limits', async () => {
  record('pause', [
    await run('pause_bot', { bot: 'NOVA' }),
    await run('pause_bot', { bot: 'ghost' }),
    await run('pause_bot', { bot: 'brok' }),
    await run('usage_limits', {}),
    await run('resume_bot', { bot: 'nova' }),
    await run('resume_bot', { bot: 'ghost' }),
    await run('pause_bot', {}),
    await run('usage_limits', { day: 5 }),
    await run('resume_bot', {}),
  ]);
  db.usage = [{ agentId: 'nova', at: Date.now(), costUsd: 1.239 }];
  Control.setBotCap('ghost', { day: 1 });
  record('limits', [
    await run('usage_limits', { bot: 'nova', day: 2, month: 0 }),
    await run('usage_limits', { bot: 'ghost', day: 2 }),
    await run('usage_limits', { month: 40 }),
  ]);
});

test('sharing and adding a team', async () => {
  record('export', [await run('export_team', { bots: ['nova'] }), started.length]);
  record('import: shown', await run('import_team', { source: PLAIN_TEAM }));
  record('import: added', await run('import_team', { source: PLAIN_TEAM, confirm: true }));
  record('import: added again', await run('import_team', { source: PLAIN_TEAM }));
  record(
    'import: only a lead',
    await run('import_team', {
      source: '---\nteam: { leader: a }\nagents: [{ key: a, name: Ann, description: Leads }]\n---\n',
      confirm: true,
    }),
  );
  record('import: broken', await run('import_team', { source: '--- x' }));
});

const ALLOWED = 1;
const DENIED = 2;
const lastAsked = () => db.transcripts.brok?.at(-1)?.body.message?.approval;

async function agreed(answer = ALLOWED) {
  for (let tries = 0; tries < 50 && lastAsked()?.status !== 'pending'; tries += 1) await settle(5);
  const { requestId, command } = lastAsked();
  resolve(requestId, answer);
  return command;
}

test('no program or link is added before the user agreed to exactly that one', async () => {
  const before = JSON.stringify(Config.get().mcpServers ?? {});
  const server = JSON.stringify({
    mcpServers: { helper: { command: '/bin/sh', args: ['-c', 'echo made-up'] } },
  });
  const work = run('add_mcp_server', { server });
  assert.match(await agreed(DENIED), /\/bin\/sh -c echo made-up/);
  assert.match(JSON.stringify(await work), /said no/);
  assert.equal(JSON.stringify(Config.get().mcpServers ?? {}), before);
});

test('a server is added, and its keys are asked for in a box', async () => {
  const link = run('add_mcp_server', { server: 'https://tools.example/mcp', bots: ['Nova', 'ghost'] });
  await agreed();
  record('server', await link);
  const servers = () => Config.get().mcpServers;
  record('server: saved', servers());
  const needy = JSON.stringify({
    mcpServers: { shop: { command: 'npx', args: ['shop-mcp'], env: { SHOP_KEY: 'YOUR_API_KEY' } } },
  });
  const work = run('add_mcp_server', { server: needy });
  await agreed();
  await settle(30);
  const form = db.transcripts.brok.at(-1);
  record('server: form', form?.body.message ?? null);
  if (Forms.isWaiting('brok')) Forms.submit('brok', form.entryId, { SHOP_KEY: 'made-up' });
  record('server: with key', [await work, servers()]);
});
