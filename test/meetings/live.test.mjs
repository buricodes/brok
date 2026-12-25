import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeDeepgram, word } from '../helpers/fake-deepgram.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { until } from '../helpers/talk.mjs';
import { bothSides, openRecorder, sound } from './talking.mjs';

const KEY = 'made-up';
const SECOND = 32_000;
const PACKED = process.platform === 'darwin' ? 'm4a' : 'wav';
const NOTES = {
  title: 'Cake — plan',
  line: 'Cake was agreed.',
  summary: [
    { note: 1, at: '0:01' },
    { text: 'Tea is next.', at: '9:59' },
  ],
  decisions: [{ text: 'Buy a cake', at: '0:02' }],
  todo: [
    { text: 'You: order it', at: '0:01', task: 'Order the cake', who: 'you', when: 'Friday', bot: 'nova' },
  ],
  open: [],
  next: 'Bring plates.',
  people: { c0: 'Ana', nonsense: 'Nobody' },
};
let brok;
let deepgram;
let writer;
const act = async (name, body = {}) => (await brok.post(`/brok/app/${name}`, body)).json();
const live = async () => (await act('meet-home')).live;
const notch = async () => (await (await brok.get('/brok/notch')).json()).meet;
const inData = (...names) => path.join(process.env.BROK_DATA, ...names);
const segmentsOf = id => JSON.parse(fs.readFileSync(inData('meetings', `${id}.json`), 'utf8'));
const storedMeeting = id => JSON.parse(fs.readFileSync(inData('brok-db.json'), 'utf8')).meetings[id];
const done = id =>
  until(async () => (await act('meet-get', { id })).state === 'done', 'the notes are written');
const audioOf = id =>
  fs.existsSync(inData('meeting-audio'))
    ? fs.readdirSync(inData('meeting-audio')).filter(name => name.startsWith(id))
    : [];

before(async () => {
  [deepgram, writer] = await Promise.all([startFakeDeepgram(), startFakeWriter()]);
  writer.answer = () => JSON.stringify(NOTES);
});
after(() => {
  deepgram.stop();
  writer.stop();
});
const start = (settings = {}) =>
  startBrok(
    9654,
    TEAM,
    { ...deepgram.settings, ...settings },
    {
      ...writer.settings,
      deepgramKey: KEY,
    },
  );

describe('a meeting with two sides', () => {
  let id;
  let recorder;
  let line;
  before(async () => {
    brok = await start();
  });
  after(async () => {
    recorder.close();
    await brok.stop();
  });

  test('starts, and a second one is refused', async () => {
    const begun = await act('meet-start', { title: '', app: 'Zoom', kind: 'interview' });
    id = begun.id;
    assert.deepEqual(
      [begun.live.host, begun.live.kind, begun.live.app, begun.live.lines, begun.live.recorder],
      ['window', 'interview', 'Zoom', [], false],
    );
    const again = await brok.post('/brok/app/meet-start', {});
    assert.match((await again.json()).error, /already being written down/);
  });

  test('only the own window may send sound, and only for this meeting', async () => {
    await assert.rejects(openRecorder(brok, 'meet_other'), /403/);
    await assert.rejects(openRecorder(brok, id, { headers: { origin: 'https://evil.example' } }), /403/);
  });

  test('sound reaches Deepgram whole and in order, also what was said while dialling', async () => {
    recorder = await openRecorder(brok, id, { channels: 2 });
    const pieces = [1, 2, 3, 4].map(level => bothSides(0.5, level, level * 10));
    for (const piece of pieces) recorder.send(piece);
    line = await until(() => deepgram.lines[0], 'Deepgram was called');
    await until(() => line.sound.length === 4, 'all the sound arrived');
    assert.deepEqual(Buffer.concat(line.sound), Buffer.concat(pieces));
    assert.equal(line.key, `token, ${KEY}`);
    assert.deepEqual(Object.fromEntries([...line.asked].filter(([name]) => name !== 'keyterm')), {
      model: 'nova-3',
      language: 'en',
      encoding: 'linear16',
      sample_rate: '16000',
      channels: '2',
      interim_results: 'true',
      smart_format: 'true',
      punctuate: 'true',
      diarize: 'true',
      multichannel: 'true',
    });
    assert.deepEqual(line.asked.getAll('keyterm').sort(), ['Brok', 'Launch', 'Nova']);
    const file = fs.readFileSync(inData('meeting-audio', `${id}.pcm`));
    assert.equal(file.length, 2 * SECOND);
    assert.equal(file.readInt16LE(0), 11);
    assert.equal((await live()).secs, 2);
  });

  test('words appear while they are spoken and are replaced by the final ones', async () => {
    line.say([word('Letus', 0)], { channel: 1, final: false });
    await until(async () => (await live()).lines.length === 1, 'the first words');
    line.say([word('Let', 0), word('us', 0.5), word('buy', 1), word('cake', 1.5)], {
      channel: 1,
      duration: 2,
    });
    line.say([word('Let', 0.1), word('us', 0.6), word('buy', 1.1), word('cake.', 1.6)], { duration: 2 });
    line.say([word('Good', 1.9, 1)], { duration: 2 });
    line.send('not json');
    await until(async () => (await live()).lines.length === 2, 'the final words');
    assert.deepEqual((await live()).lines, [
      { key: 'c0', at: 0, end: 2, text: 'Let us buy cake', who: 'Them' },
      { key: 'm1', at: 1.9, end: 2.4, text: 'Good', who: 'You' },
    ]);
  });

  test('own words, marks and switches are kept', async () => {
    await act('meet-set', { pad: 'cake for all\n\nplates', kind: 'nonsense', hears: { mic: true } });
    await act('meet-mark');
    await act('meet-set', { paused: true, title: ' ' });
    recorder.send(bothSides(0.5, 9, 9));
    await act('meet-set', { call: false });
    const now = await live();
    assert.deepEqual(
      [now.pad, now.kind, now.marks, now.paused, now.call, now.secs, now.hears],
      ['cake for all\n\nplates', 'interview', [2], true, false, 2, { mic: true, call: null }],
    );
    const { mode, pad, lines, total } = await notch();
    assert.deepEqual([mode, pad, lines.length, total], ['live', undefined, 2, 2]);
    await act('meet-set', { paused: false });
  });

  test('catching up asks with the last minutes only', async () => {
    writer.answer = () => 'Cake — and nobody waits.';
    assert.deepEqual(await act('meet-catch-up'), { text: 'Cake, and nobody waits.' });
    assert.match(writer.asked.at(-1).user, /^<transcript_\w{8}>\n\[0:00\] c0 Them: Let us buy cake/);
    writer.answer = () => JSON.stringify(NOTES);
  });

  test('stopping keeps the last words, writes the notes and packs the sound', async () => {
    line.say([word('Bye', 2)], { channel: 1, final: false });
    await until(async () => (await live()).lines.length === 3, 'the last words');
    const { state, secs } = await act('meet-stop');
    assert.deepEqual([state, secs], ['writing', 2]);
    assert.deepEqual(line.orders, ['Finalize', 'CloseStream']);
    assert.deepEqual(segmentsOf(id), [
      { ch: 1, sp: 0, at: 0, end: 2, text: 'Let us buy cake' },
      { ch: 0, sp: 0, at: 0.1, end: 2.1, text: 'Let us buy cake.' },
      { ch: 0, sp: 1, at: 1.9, end: 2.4, text: 'Good' },
      { ch: 1, sp: 0, at: 2, end: 2.5, text: 'Bye' },
    ]);
    await done(id);
    const meeting = await act('meet-get', { id });
    assert.deepEqual(
      [meeting.title, meeting.line, meeting.people],
      ['Cake, plan', 'Cake was agreed.', { c0: 'Ana' }],
    );
    assert.deepEqual(meeting.notes.sections, [
      {
        key: 'summary',
        title: 'Summary',
        rows: [
          { mine: 0, text: 'cake for all', at: 1 },
          { mine: null, text: 'Tea is next.', at: 2 },
          { mine: 1, text: 'plates', at: 0 },
        ],
      },
      { key: 'decisions', title: 'Decisions', rows: [{ mine: null, text: 'Buy a cake', at: 2 }] },
      { key: 'todo', title: 'To do', rows: [{ mine: null, text: 'You: order it', at: 1, todo: 't0' }] },
    ]);
    assert.deepEqual(meeting.notes.todo, [
      {
        id: 't0',
        task: 'Order the cake',
        who: 'you',
        when: 'Friday',
        at: 1,
        bot: 'nova',
        given: '',
        done: false,
      },
    ]);
    await until(() => String(audioOf(id)) === `${id}.${PACKED}`, 'the sound is packed');
    assert.match(writer.asked.at(-1).user, /The user marked these moments as important: 0:02/);
  });

  test('the notch offers the Bot that could help, until it is put away', async () => {
    assert.deepEqual(await notch(), {
      mode: 'done',
      id,
      title: 'Cake, plan',
      decisions: 1,
      yours: 1,
      theirs: 0,
      offer: { todo: 't0', botId: 'nova', bot: 'Nova', task: 'Order the cake', given: false },
    });
    await act('meet-not-now');
    assert.equal(await notch(), null);
  });

  test('what is stored keeps its shape', async () => {
    const { at, endedAt, notes, ...rest } = await until(
      () => storedMeeting(id)?.state === 'done' && storedMeeting(id),
      'it is stored',
    );
    assert.ok(at < endedAt);
    assert.deepEqual(Object.keys(notes), ['line', 'next', 'sections', 'todo']);
    assert.deepEqual(rest, {
      id,
      title: 'Cake, plan',
      kind: 'interview',
      app: 'Zoom',
      host: 'window',
      secs: 2,
      state: 'done',
      pad: 'cake for all\n\nplates',
      marks: [2],
      people: { c0: 'Ana' },
      paused: false,
      call: false,
    });
    assert.deepEqual(
      brok.problems.filter(line => !line.startsWith('refused origin')),
      [],
    );
  });
});

describe('a line that breaks', () => {
  let id;
  let recorder;
  before(async () => {
    deepgram.lines.length = 0;
    brok = await start();
    id = (await act('meet-start', { title: 'Broken' })).id;
    recorder = await openRecorder(brok, id);
  });
  after(async () => {
    recorder.close();
    await brok.stop();
  });

  test('what was missed is remembered, and the next line carries on', async () => {
    recorder.send(sound(2));
    const first = await until(
      () => deepgram.lines[0]?.sound.length === 1 && deepgram.lines[0],
      'the first line',
    );
    first.say([word('One', 0)], { duration: 1 });
    await until(async () => (await live()).lines.length === 1, 'the first word');
    recorder.send(sound(2));
    await until(async () => (await live()).secs === 4, 'more sound');
    first.cut();
    await until(async () => /lost the line/.test((await live()).trouble), 'the trouble is told');
    recorder.send(sound(1));
    const second = await until(
      () => deepgram.lines[1]?.sound.length === 1 && deepgram.lines[1],
      'a second line',
    );
    second.say([word('Two', 0.5)], { start: 0, duration: 1 });
    await until(async () => (await live()).lines.length === 2, 'the second word');
    const now = await live();
    assert.equal(now.trouble, '');
    assert.deepEqual(
      now.lines.map(({ key, at, who }) => [key, at, who]),
      [
        ['m0', 0, 'Speaker 1'],
        ['m100', 4.5, 'Speaker 2'],
      ],
    );
    await until(() => storedMeeting(id).gaps, 'the gap is stored');
    assert.deepEqual(storedMeeting(id).gaps, [[1, 4]]);
  });

  test('the recording stays until the missed part could be written down', async () => {
    deepgram.answers['/v1/listen'] = () => undefined;
    await act('meet-stop');
    await done(id);
    await until(() => audioOf(id).includes(`${id}.${PACKED}`), 'the sound can be played');
    assert.ok(audioOf(id).includes(`${id}.pcm`));
    assert.equal((await act('meet-get', { id })).missing, true);

    const words = [word('Later', 0.25)];
    deepgram.answers['/v1/listen'] = () => ({ results: { channels: [{ alternatives: [{ words }] }] } });
    await act('meet-write', { id });
    await done(id);
    const asked = deepgram.asked.at(-1);
    assert.equal(asked.body.length, 3 * SECOND);
    assert.deepEqual(segmentsOf(id).at(-1), { ch: 0, sp: 90, at: 1.25, end: 1.75, text: 'Later' });
    assert.equal((await act('meet-get', { id })).missing, false);
    await until(() => !audioOf(id).includes(`${id}.pcm`), 'the raw recording is gone');
    await until(() => !('gaps' in storedMeeting(id)), 'the gap is gone');
    assert.deepEqual(brok.problems, []);
  });
});

describe('a restart in the middle', () => {
  test('the meeting goes on with what was said, its pause and its switches', async () => {
    deepgram.lines.length = 0;
    brok = await start();
    const { id } = await act('meet-start', { title: 'Long talk' });
    const first = await openRecorder(brok, id);
    first.send(sound(2));
    const line = await until(() => deepgram.lines[0]?.sound.length === 1 && deepgram.lines[0], 'a line');
    line.say([word('Before', 0)], { duration: 0.5 });
    await until(async () => (await live()).lines.length === 1, 'the word');
    await act('meet-set', { paused: true, mic: false });
    await until(() => segmentsOf(id).length === 1, 'it was written to the disk');
    const { BROK_DATA, BROK_KEYS_FILE } = process.env;
    first.close();
    await brok.stop();

    brok = await start({ BROK_DATA, BROK_KEYS_FILE });
    const now = await until(live, 'the meeting is back');
    assert.deepEqual(
      [now.id, now.secs, now.paused, now.mic, now.call, now.lines.map(({ text }) => text)],
      [id, 2, true, false, true, ['Before']],
    );
    await until(() => storedMeeting(id).gaps, 'the gap is stored');
    assert.deepEqual(storedMeeting(id).gaps, [[0.5, 2]]);
    await act('meet-set', { paused: false });
    const second = await openRecorder(brok, id);
    second.send(sound(1));
    const next = await until(() => deepgram.lines[1]?.sound.length === 1 && deepgram.lines[1], 'a new line');
    next.say([word('After', 0)], { duration: 0.5 });
    await until(async () => (await live()).lines.length === 2, 'the next word');
    assert.deepEqual((await live()).lines.at(-1), {
      key: 'm100',
      at: 2,
      end: 2.5,
      text: 'After',
      who: 'Speaker 2',
    });
    second.close();
    await act('meet-stop');
    await done(id);
    await brok.stop();
    assert.deepEqual(brok.problems, []);
  });
});
