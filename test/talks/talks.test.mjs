import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf, withoutFence } from '../helpers/bot-tools.mjs';
import { startFakeDeepgram } from '../helpers/fake-deepgram.mjs';
import { until } from '../helpers/talk.mjs';

const [BROK_PORT, SITE_PORT] = [9540, 9543];
const SITE = `http://127.0.0.1:${SITE_PORT}`;
const MINUTE = 60_000;
const tone = tag => ({ tags: ['calm', tag] });
const VOICES = [
  { canonical_name: 'aura-2-luna-en', name: 'luna', languages: ['en'], metadata: tone('feminine') },
  { canonical_name: 'aura-2-elara-de', name: 'elara', languages: ['de'], metadata: tone('feminine') },
  { canonical_name: 'aura-2-julius-de', name: 'julius', languages: ['de'], metadata: tone('masculine') },
];
let brok;
let deepgram;
let site;
let tools;
let thinks = () => '{}';
const questions = [];

const news = async () => (await (await brok.get('/brok/notch')).json()).talk;
const rows = async () => (await (await brok.get('/brok/app/rows?agent=brok')).json()).rows.map(({ b }) => b);
const heard = () =>
  fs
    .readFileSync(process.env.FAKE_CLAUDE_LOG, 'utf8')
    .split('\n')
    .filter(line => line.includes('"heard"'))
    .map(line => JSON.parse(line).heard);
const promptNow = () => {
  const starts = fs.readFileSync(process.env.FAKE_CLAUDE_LOG, 'utf8').split('\n').filter(Boolean);
  const { given } = starts
    .map(line => JSON.parse(line))
    .findLast(({ given }) => given?.includes('--mcp-config'));
  return given[given.indexOf('--append-system-prompt') + 1];
};
const spoken = async (body = {}) => {
  await (await brok.post('/brok/speak', { text: 'Hello', ...body })).arrayBuffer();
  return deepgram.asked.findLast(({ path }) => path.includes('/speak')).query.get('model');
};

before(async () => {
  deepgram = await startFakeDeepgram();
  deepgram.answers['/v1/models'] = () => ({ tts: VOICES });
  for (const version of ['v1', 'v2']) deepgram.answers[`/${version}/speak`] = () => Buffer.alloc(4800);
  const picture = Buffer.concat([Buffer.from('\x89PNG\r\n', 'latin1'), Buffer.alloc(40)]);
  site = http.createServer(async (request, response) => {
    if (request.url === '/linde.png') return response.setHeader('content-type', 'image/png').end(picture);
    if (request.method === 'GET')
      return response
        .setHeader('content-type', 'text/html')
        .end('<html><head><title>Linde</title><meta property="og:image" content="/linde.png"></head></html>');
    let body = '';
    for await (const part of request) body += part;
    questions.push(JSON.parse(body));
    return response.end(JSON.stringify({ choices: [{ message: { content: thinks() } }] }));
  });
  await new Promise(resolve => site.listen(SITE_PORT, '127.0.0.1', resolve));
  const database = structuredClone(TEAM);
  database.lookups = [{ agentId: 'brok', title: 'Old hotels' }];
  database.agents.brok.brain = { via: 'plan', model: 'sonnet' };
  brok = await startBrok(
    BROK_PORT,
    database,
    { ...deepgram.settings, BROK_CLAUDE: FAKE_CLAUDE, BROK_WATCH_LOCAL: '1' },
    {
      deepgramKey: 'made-up',
      apiProvider: 'custom',
      apiModel: 'small',
      apiKey: 'x',
      apiBaseUrl: `${SITE}/v1`,
    },
  );
  tools = await toolsOf(brok, 'brok');
});
after(async () => {
  await brok.stop();
  deepgram.stop();
  site.closeAllConnections();
  site.close();
});

test('a search cut off by a restart is said in the chat', async () => {
  const notice = (await rows()).find(({ kind }) => kind === 'notice');
  assert.match(notice.text, /Looking up “Old hotels” was cut off when Brok restarted/);
  assert.deepEqual(saved().lookups, []);
});

test('something is looked up while Brok stays free to talk', async () => {
  const said = await tools.call('look_into', { title: 'A table for fourteen', task: `slowly ${SITE}/linde` });
  assert.match(said, /^Started/);
  const { lookups } = await until(async () => {
    const talk = await news();
    return talk.lookups[0]?.step.startsWith('Searching') && talk;
  }, 'the search shows');
  assert.deepEqual(
    lookups.map(({ title, step }) => [title, step]),
    [['A table for fourteen', 'Searching “long tables near me”']],
  );
  const { working } = await (await brok.get('/brok/notch')).json();
  assert.deepEqual(working, []);
  const row = await until(
    async () => (await rows()).find(({ lookup }) => lookup),
    'the answer is in the chat',
  );
  assert.equal(row.content, '**A table for fourteen**\n\nLinde has **one long table**.');
  const talk = await news();
  assert.deepEqual([talk.lookups, talk.found.map(({ name }) => name)], [[], ['Linde']]);
  const picture = await brok.get(`/brok/app/link-picture?k=${talk.found[0].picture}`);
  assert.equal(picture.status, 200);
  const told = await until(() => heard().find(words => /Looking up/.test(words)), 'Brok hears about it');
  assert.match(told, /<(outside_content_\w+)>\nLinde has \*\*one long table\*\*\.\n<\/\1>/);
});

test('a search that fails is said, not hidden', async () => {
  await tools.call('look_into', { title: 'Tulips', task: 'broken' });
  const told = await until(
    () => heard().find(words => /“Tulips” is over/.test(words)),
    'Brok hears about it',
  );
  assert.match(told, /It did not work[\s\S]*The web is closed\./);
  assert.equal((await rows()).filter(({ lookup }) => lookup).length, 1);
});

test('only Brok looks things up, and it needs a question', async () => {
  const nova = await toolsOf(brok, 'nova');
  assert.match(await nova.call('look_into', { title: 'a', task: 'b' }), /^Only Brok/);
  assert.equal(await tools.call('look_into', { title: 'a', task: ' ' }), 'Give a title and a task.');
});

test('the language and the voice change when asked, and back again', async () => {
  assert.match(await tools.call('change_voice', { language: 'German' }), /From now on you speak German/);
  let talk = await news();
  assert.deepEqual([talk.language, talk.changed.text], ['de', 'German is on now']);
  assert.equal(await spoken({ isTalk: true }), 'aura-2-julius-de');
  assert.equal(await spoken(), 'flux-cole-en');
  await brok.post('/rpc/BotService/SendUserMessage', {
    agentId: 'brok',
    text: '[voice] scene:hello',
    messageId: 'spoken1',
  });
  await until(() => /answer \[voice\] messages in German/.test(promptNow()), 'Brok is told to speak German');
  assert.match(await tools.call('change_voice', { name: 'cole' }), /voice Cole, in English/);
  talk = await news();
  assert.deepEqual([talk.language, talk.changed.text], ['', 'Cole is on now, in English']);
  assert.equal(await spoken({ isTalk: true }), 'flux-cole-en');
  await tools.call('change_voice', { name: 'Luna' });
  assert.equal((await news()).changed.text, 'Luna is on now');
  await tools.call('change_voice', { language: 'de' });
  assert.equal(await spoken({ isTalk: true }), 'aura-2-elara-de');
  await tools.call('change_voice', { language: 'english' });
  assert.equal(await spoken({ isTalk: true }), 'aura-2-luna-en');
  await tools.call('change_voice', { name: 'Cole' });
});

test('a language or voice nobody has changes nothing', async () => {
  assert.match(await tools.call('change_voice', { language: 'Klingon' }), /Nothing was changed/);
  assert.match(await tools.call('change_voice', { name: 'Zorro' }), /no voice called Zorro.*Cole, Luna\./);
  assert.match(await tools.call('change_voice', { language: 'English' }), /already speak English/);
  assert.equal((await news()).language, '');
});

const line = (who, text, at) => ({ who, text, at });
const now = Date.now();
const LINES = [
  line('you', 'I want white tulips for Friday.', 0),
  line('brok', 'White tulips it is, from the market.', 4000),
  line('you', 'And a table at Linde.', 60_000),
  line('brok', 'Linde is booked for fourteen.', 64_000),
];
const talkOf = (id, more = {}) => ({ id, startedAt: now - 3 * MINUTE, endedAt: now, lines: LINES, ...more });

test('a longer talk leaves a note with what was decided', async () => {
  const startedAt = Date.now();
  thinks = () =>
    JSON.stringify({
      moments: [
        { line: 3, text: 'Linde, fourteen people', more: '' },
        { line: 1, text: 'White tulips', more: 'From the market.' },
        { line: 99, text: 'made up' },
        null,
        { line: 'x' },
      ],
    });
  await tools.call('look_into', { title: 'Parking', task: 'slowly' });
  await brok.post('/brok/talk/ended', talkOf('talk_one', { startedAt, endedAt: startedAt + MINUTE }));
  const { message } = await until(() => lastCard(brok, 'brok', 'talk-card'), 'the note is there');
  assert.deepEqual(
    message.talk.moments.map(({ line, text, picture }) => [line, text, !!picture]),
    [
      [1, 'White tulips', false],
      [3, 'Linde, fourteen people', true],
    ],
  );
  assert.deepEqual(
    message.talk.jobs.map(({ title, state }) => [title, state]),
    [['Parking', 'working']],
  );
  const [job] = await until(async () => {
    const { jobs } = (await lastCard(brok, 'brok', 'talk-card')).message.talk;
    return jobs[0].state === 'done' && jobs;
  }, 'the note follows the search');
  assert.ok((await rows()).some(({ id }) => id === job.row));
});

test('a short talk is remembered without a note, and never twice', async () => {
  const cards = async () => (await rows()).filter(({ message }) => message?.type === 'talk-card').length;
  const before = await cards();
  const short = talkOf('talk_two', { startedAt: now - 5000, endedAt: now, lines: LINES.slice(0, 2) });
  await brok.post('/brok/talk/ended', short);
  await brok.post('/brok/talk/ended', short);
  assert.equal(await cards(), before);
  await until(() => saved().talks?.length === 2, 'both talks are kept');
  assert.equal((await brok.post('/brok/talk/ended', { id: '../x', lines: [] })).status, 400);
});

test('an earlier talk is found and opened at the right sentence', async () => {
  thinks = () =>
    JSON.stringify({
      id: 'talk_one',
      line: 1,
      answer: 'White tulips from the market.',
      moments: [{ line: 1, text: 'White tulips' }],
    });
  const said = withoutFence(await tools.call('earlier_talks', { question: 'What about the tulips?' }));
  assert.match(said, /White tulips from the market\.\nWhat was said there:\nyou: I want white tulips/);
  assert.match(questions.at(-1).messages[1].content, /Question: What about the tulips\?/);
  const { talk } = (await lastCard(brok, 'brok', 'talk-card')).message;
  assert.deepEqual([talk.answer, talk.opensAt, talk.moments.length], ['White tulips from the market.', 1, 1]);
  thinks = () => '{"id":""}';
  assert.match(
    await tools.call('earlier_talks', { question: 'What about the boat?' }),
    /None of the earlier/,
  );
  thinks = () => 'broken';
  assert.match(await tools.call('earlier_talks', { question: 'tulips' }), /Could not search properly/);
});

test('a talk can be forgotten for good', async () => {
  const { id } = await lastCard(brok, 'brok', 'talk-card');
  await act(brok, 'talk-forget', { agentId: 'brok', id });
  const left = (await rows()).filter(({ message }) => message?.type === 'talk-card');
  assert.deepEqual([...new Set(left.map(({ message }) => message.talk))], [undefined]);
  await until(() => saved().talks.every(talk => talk.id !== 'talk_one'), 'it is gone');
});
