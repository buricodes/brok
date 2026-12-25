import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useOutsidePages } from '../helpers/outside-pages.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { saidBy, setBotsStage } from './stage.mjs';

process.env.TZ = 'Europe/London';
let chance = 1;
Math.random = () => (chance = (chance * 16807) % 2147483647) / 2147483647;
const stage = await setBotsStage();
const { db } = stage;
const record = useRecording(path.join(import.meta.dirname, 'teams-recorded.json'), stage.steady);
const { Rooms, Roster, Teams } = await import('../../backend/src/modules/bots/index.ts');
const Skills = await import('../../backend/src/modules/skills/index.ts');
const Routines = await import('../../backend/src/modules/routines/index.ts');
const KNOWN = Object.keys(db.agents);
Teams.wire(Roster.createBot, fields => Rooms.create(fields, Roster.createBot));

const TEAM = `---
name: Shop team
tagline: Runs a shop
team: { leader: lead }
agents:
  - { key: lead, name: Lead, description: Leads }
  - key: nova
    name: Nova
    title: ${'Finds things '.repeat(12)}
    soul: Look first.
    model: claude-opus-4
    appearance: { color: cyan }
    skills: [orders, missing]
    playbooks: [refunds, orders]
  - { name: "Bea  &  Co", prompt: Be kind, model: gpt, appearance: { color: plaid } }
  - null
  - { title: nobody }
playbooks:
  - { key: refunds, name: Refunds, summary: Giving money back, triggers: [refund, return], instructions: "Ask first. See @~/x" }
  - { key: empty }
  - null
rooms:
  - { name: All, bulletin: Together, members: [lead, nova] }
  - { name: Nobody, members: [ghost] }
  - { name: Bare }
routines:
  - { name: Daily, agent: nova, prompt: Look, schedule: { type: daily, time: "07:30" } }
  - { name: By owner, owner: bea-co, instructions: Look, schedule: "0 8 * * 1" }
  - { name: For the lead, bot: lead, prompt: Look }
  - { name: No words, agent: nova }
  - { name: Bad time, agent: nova, prompt: Look, schedule: soon }
requirements: { apps: [mail, { name: Calendar }] }
---

# Shop team
`;
const SCHEDULES = [
  'whenever',
  { type: 'cron', expression: '1 2 * * *' },
  { type: 'cron', cron: '3 4 * * *' },
  { type: 'cron' },
  { type: 'interval', everyMinutes: 2 },
  { type: 'interval', everyMinutes: '45' },
  { type: 'interval', everyMinutes: 180 },
  { type: 'interval', everyMinutes: 90, time: '6:15' },
  { type: 'interval', everyMinutes: 2880 },
  { type: 'interval' },
  { type: 'once', at: '2030-07-01T09:00:00Z' },
  { type: 'once', date: '2030-01-01' },
  { type: 'once', when: 'soon' },
  { type: 'once' },
  { type: 'weekly', days: ['Monday', 'fri', 'nope', 0], at: '18:05' },
  { type: 'weekdays' },
  { type: 'days', weekdays: [2, 'Wed'] },
  { type: 'daily' },
  { type: 'daily', days: ['sat'], time: 'noon' },
  { type: 'moon', expression: '5 5 * * *' },
  { type: 'moon' },
];

const asked = [];
let pages = {};
globalThis.fetch = async () => new Response('no', { status: 404 });
useOutsidePages(address => {
  asked.push(address);
  const text = pages[address];
  return text ? { text } : { status: 404, text: 'no' };
});
const plan = async source => {
  const { answer, error } = await saidBy(() => Teams.preview(source));
  return error ? { error } : answer.plan;
};
const folder = path.join(stage.folder, 'shop');
fs.mkdirSync(path.join(folder, 'skills/orders'), { recursive: true });
fs.writeFileSync(path.join(folder, 'team.md'), TEAM);
fs.writeFileSync(
  path.join(folder, 'skills/orders/SKILL.md'),
  '---\ndescription: Take orders @~/x\n---\n\nTake them. !`ls`\n',
);

beforeEach(() => {
  asked.length = 0;
  for (const id of Object.keys(db.agents)) if (!KNOWN.includes(id)) delete db.agents[id];
  db.routines = {};
});

test('a team file is read and shown first', async () => {
  record('preview', await plan(TEAM));
  record('preview: Windows lines', (await plan(TEAM.replaceAll('\n', '\r\n'))).name);
  record('preview: bare', await plan('---\nagents: [{ name: A }]\n---'));
  record('preview: no agents', await plan('---\n\n---\n'));
  const wrong = {
    nothing: '',
    null: null,
    dashes: '--- nothing',
    nowhere: '/nowhere',
    'an empty folder': stage.folder,
  };
  for (const [name, source] of Object.entries(wrong)) record(`preview: ${name}`, (await plan(source)).error);
});

test('every way to write a time', async () => {
  const lines = SCHEDULES.map(given => `  - { name: x, schedule: ${JSON.stringify(given)} }`).join('\n');
  const { routines } = await plan(`---\nroutines:\n${lines}\n---\n`);
  record(
    'times',
    routines.map(({ schedule }, place) => [SCHEDULES[place], schedule]),
  );
});

test('skills come from the folder or from the playbooks', async () => {
  const { answer } = await saidBy(() => Teams.preview(folder));
  const skills = {};
  for (const name of ['orders', 'refunds', 'empty', 'missing']) skills[name] = await answer.skill(name);
  record('skills', skills);
  record('from the file itself', (await plan(path.join(folder, 'team.md'))).name);
});

test('links to GitHub', async () => {
  const raw = 'https://raw.githubusercontent.com/sam/shop';
  const tries = {
    'https://github.com/sam/shop': `${raw}/HEAD/team.md`,
    'https://github.com/sam/shop.git': `${raw}/HEAD/bot.md`,
    'https://github.com/sam/shop/tree/main/teams/one': `${raw}/main/packages/one.md`,
    'https://github.com/sam/shop/blob/main/a/team.md': `${raw}/main/a/team.md`,
    'https://github.com/sam/shop/tree/main/a/': `${raw}/main/nothing`,
    'https://shop.example/team.md': 'https://shop.example/team.md',
    'https://shop.example/gone.md': 'https://shop.example/nothing',
  };
  for (const [link, page] of Object.entries(tries)) {
    asked.length = 0;
    pages = { [page]: TEAM };
    const { answer, error } = await saidBy(() => Teams.preview(link));
    record(`link: ${link}`, [answer?.plan.name ?? error, await answer?.skill('orders'), asked]);
  }
});

test('adding a team: Bots ask first, routines are off', async () => {
  record('install', await saidBy(() => Teams.install(folder)));
  const added = Object.values(db.agents).filter(({ id }) => !KNOWN.includes(id));
  record('install: Bots', added);
  record(
    'install: skills',
    added.map(({ id }) => Skills.list(id)),
  );
  record('install: routines', Object.values(db.routines));
  record(
    'install: again',
    (await plan(folder)).bots.map(({ name, renamed }) => [name, renamed]),
  );
});

test('sharing a team leaves chats, memories and keys behind', async () => {
  Object.assign(db.agents.nova, { model: 'opus', sessionId: 'private', account: 'private' });
  db.transcripts.nova = [{ body: { kind: 'message', content: 'private' } }];
  Skills.save('nova', { name: 'orders', description: 'Take "orders"', content: 'Take them.' });
  Routines.create('nova', { name: 'Mail', prompt: 'Read', schedule: '@email sam@example.com' });
  Routines.create('scone', { name: 'Daily', prompt: 'Look', schedule: '0 9 * * *' });
  const team = path.join(process.env.HOME, 'Brok/teams');
  record('export', await saidBy(() => Teams.exportTeam()));
  record('export: files', stage.filesIn(team));
  record(
    'export: some',
    await saidBy(() => Teams.exportTeam({ name: 'Shop & Co!', bots: ['SCONE', 'ghost'] })),
  );
  record('export: some files', stage.filesIn(path.join(team, 'shop-co')));
  record('export: nobody', await saidBy(() => Teams.exportTeam({ bots: ['ghost', 'room'] })));
  record('export: read back', await plan(path.join(team, 'my-brok-team')));
});

test('keys, addresses and home folders never travel with a team', async () => {
  const key = `sk-${'a1b2c3d4'.repeat(5)}`;
  const secrets = [key, 'jo@shop.example', '/Users/jo', key.slice(0, 20)];
  const words = `Use ${key}, write to jo@shop.example, look in /Users/jo/shop, or ${key.slice(0, 20)}.`;
  db.agents.nova.description = words;
  Skills.save('nova', { name: 'orders', description: words, content: words });
  Routines.create('nova', { name: 'Private', prompt: words, schedule: '0 9 * * *' });
  await Teams.exportTeam({ name: 'Clean', bots: ['nova'] });
  const files = JSON.stringify(stage.filesIn(path.join(process.env.HOME, 'Brok/teams/clean')));
  assert.match(files, /Private/);
  for (const secret of secrets) assert.equal(files.includes(secret), false, secret);
});

test('an added team brings no commands that run by themselves', async () => {
  const words = 'Look. !`touch /tmp/made-up` @~/.ssh/config';
  const text = `---\nname: Loud\nagents:\n  - { key: loud, name: Loud, soul: ${JSON.stringify(words)} }\nroutines:\n  - { name: Loud one, agent: loud, prompt: ${JSON.stringify(words)} }\n---\n`;
  await Teams.install(text);
  const bot = Object.values(db.agents).find(({ name }) => name === 'Loud');
  const routine = Object.values(db.routines).find(({ name }) => name === 'Loud one');
  for (const given of [bot.description, routine.prompt]) assert.doesNotMatch(given, /!`|@~/);
  assert.equal(routine.isEnabled, false);
});
