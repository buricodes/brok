import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';

let brok;
let writer;
const post = async (address, body) => (await brok.post(`/brok/${address}`, body)).json();
const polish = body => post('polish', body);
const inTag = name => new RegExp(`<${name}>\\n([\\s\\S]*?)\\n</${name}>`).exec(writer.asked.at(-1).user)?.[1];
const dictionary = () => path.join(process.env.BROK_DATA, 'dictation.json');

before(async () => {
  writer = await startFakeWriter();
  brok = await startBrok(9646, TEAM, {}, writer.settings);
  const words = { words: ['Kubernetes'], snippets: { 'my address': '1 Tea Street' }, mine: 'kept' };
  fs.writeFileSync(dictionary(), JSON.stringify(words));
});
after(async () => {
  await brok.stop();
  writer.stop();
});

test('chat messages are written the way the user texts', async () => {
  writer.answer = () =>
    'Thinking <text>First</text> no <text>Are you free, GitHub is down. See Plan.md.</text>';
  const { text } = await polish({ text: 'um are you free github is down', app: 'Slack', title: 'Ana' });
  assert.equal(text, 'are you free, GitHub is down. see Plan.md');
  assert.match(inTag('style'), /texts a friend/);
  assert.deepEqual([inTag('app'), inTag('window')], ['Slack', 'Ana']);
  assert.equal(inTag('words'), 'Kubernetes, Brok, Nova, Launch');
  assert.equal(inTag('dictation'), 'um are you free github is down');
});

test('emails stay formal, and a sentence that goes on starts small', async () => {
  writer.answer = () => '<text>However it works for Nova.</text>';
  const formal = { text: 'however it works for nova', app: 'Mail' };
  assert.equal((await polish(formal)).text, 'However it works for Nova.');
  assert.match(inTag('style'), /polished and professional/);
  assert.equal((await polish({ ...formal, before: 'I think,' })).text, 'however it works for Nova.');
});

test('short words need no model, saved text is put in, silence stays silence', async () => {
  const before = writer.asked.length;
  assert.deepEqual(await polish({ text: 'Sounds Good.' }), { text: 'sounds good' });
  assert.deepEqual(await polish({ text: 'fine' }), { text: null });
  assert.deepEqual(await polish({ text: 'insert my address' }), { text: '1 Tea Street' });
  assert.deepEqual(await polish({ text: '  ' }), { text: null });
  assert.deepEqual(await polish({ text: 'this one is long enough to ask', ai: false }), { text: null });
  assert.equal(writer.asked.length, before);
});

test('an answer that runs away or fails is not used', async () => {
  writer.answer = () => `<text>${'too much '.repeat(40)}</text>`;
  assert.deepEqual(await polish({ text: 'tell me about the weather' }), { text: null });
  writer.answer = () => null;
  assert.deepEqual(await polish({ text: 'tell me about the weather' }), { text: null });
});

test('likely mishearings and the chat go along', async () => {
  writer.answer = () => '<text>ok</text>';
  await polish({ text: 'we moved it to cuber netties last week', agentId: 'brok' });
  assert.equal(inTag('sounds_like'), 'cuber netties = Kubernetes');
  assert.equal(inTag('conversation'), 'Speaker: Hello Brok\nBot: Hello **Sam**');
});

test('a command rewrites the selected text', async () => {
  writer.answer = () => '<text>Short.</text>';
  const body = { instruction: 'make it short', selected: 'A long text', before: 'not sent' };
  assert.deepEqual(await post('command', body), { text: 'Short.' });
  assert.deepEqual([inTag('selected'), inTag('context')], ['A long text', undefined]);
  await post('command', { instruction: 'write a line', before: 'the start' });
  assert.equal(inTag('context'), 'the start');
  assert.deepEqual(await post('command', {}), { text: null });
});

test('messages of others are translated', async () => {
  const items = [{ id: 'a', en: 'Hi' }];
  writer.answer = () => `Sure: ${JSON.stringify({ language: 'Chinese', items })}`;
  assert.deepEqual(await post('translate', { items: [{ id: 'a', text: '你好' }] }), {
    language: 'Chinese',
    items,
  });
  writer.answer = () => 'no';
  assert.deepEqual(await post('translate', { items: [{ id: 'a', text: '你好' }] }), { items: [] });
  assert.deepEqual(await post('translate', { items: 'nonsense' }), { items: [] });
});

test('a corrected word is learned once, and own entries stay', async () => {
  const heard = 'send it to cooper nettys and anna today';
  const learn = async sent => (await post('app/dictate-learn', { heard, sent })).learned;
  assert.deepEqual(await learn('send it to cooper Nettix and anna today'), ['Nettix']);
  assert.deepEqual(await learn('send it to cooper Nettix and anna today'), []);
  assert.deepEqual(await learn('a completely different and much longer text than the one before it'), []);
  const saved = JSON.parse(fs.readFileSync(dictionary(), 'utf8'));
  assert.deepEqual(saved, {
    words: ['Kubernetes'],
    snippets: { 'my address': '1 Tea Street' },
    mine: 'kept',
    learned: ['Nettix'],
  });
  fs.writeFileSync(dictionary(), 'broken');
  assert.deepEqual(await learn('send it to cooper Nettox and anna today'), []);
  assert.equal(fs.readFileSync(dictionary(), 'utf8'), 'broken');
});

test('dictation switches to another language and back', async () => {
  const say = said => post('dictation-language', { said });
  assert.deepEqual(await say('I like Chinese food'), { switched: false, language: '' });
  assert.deepEqual(await say('back to English'), { switched: false, language: '' });
  assert.deepEqual(await say('Okay, from now on we will talk in Mandarin please.'), {
    switched: true,
    done: true,
    language: 'Chinese',
    message: 'Dictating in Chinese. Say “back to English” to stop',
  });
  writer.answer = () => '<text>你好</text>';
  assert.deepEqual(await polish({ text: 'hello', app: 'Slack' }), { text: '你好' });
  assert.match(writer.asked.at(-1).system, /typed for them in Chinese/);
  assert.equal(inTag('tone'), 'like a quick text to a friend');
  assert.equal(
    (await say('from now on we will talk in this language')).message.slice(0, 17),
    'Name the language',
  );
  assert.equal((await say('back to English')).language, '');
  assert.deepEqual(await post('dictation-language', { pick: 'klingon' }), { switched: false, language: '' });
  assert.equal((await post('dictation-language', { pick: 'Welsh' })).language, 'Welsh');
  assert.equal((await post('dictation-language', { pick: '' })).message, 'Dictating in English');
});

test('without Deepgram, speaking and listening say what is missing', async () => {
  const speak = await brok.post('/brok/speak', { text: 'Hi' });
  assert.deepEqual(
    [speak.status, await speak.json()],
    [403, { error: 'Voice is off: add a Deepgram API key in Brok setup.' }],
  );
  assert.deepEqual(await post('app/audio-service', {}), { service: 'none' });
  assert.deepEqual(brok.problems, []);
});
