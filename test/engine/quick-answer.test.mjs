import '../helpers/as-mac.mjs';
import test, { after, before } from 'node:test';
import path from 'node:path';
import { startFakeClock, pass, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useFakePrograms } from '../helpers/fake-programs.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { setEngineStage } from './stage.mjs';

const LIST = [
  '  10     1       05:00   0.5 claude -p',
  '  11    10       04:00   0.0 /bin/zsh -c source /x/shell-snapshots/a.sh && npm test',
  '  12    11    01:03:04  85.4 npm test',
  '  13    12  2-03:04:05  12.2 node a-very-long-name.js ' + 'x'.repeat(240),
  '  14    10       00:09   3.0 npx @playwright/mcp --cdp',
  '  15    14       00:09   3.0 node child-of-mcp.js',
  '  16     1       00:09  50.0 someone else',
  ' broken line',
].join('\n');
const NETWORK = bytes =>
  [
    'Name  Mtu Network Address Ipkts Ierrs Ibytes Opkts',
    `lo0 16384 <Link#1> 5 0 999 5 0`,
    `en0 1500 <Link#4> aa:bb:cc:dd:ee:ff 10 0 ${bytes} 4 0`,
    `en1 1500 <Link#5> 10 0 500 4 0`,
    `en0 1500 192.168.1 192.168.1.2 10 0 77 4 0`,
  ].join('\n');
let list = LIST;
let bytes = 1000;
useFakePrograms(({ program }) => {
  if (program.endsWith('netstat')) return { out: NETWORK(bytes) };
  return list === null ? { error: new Error('no ps') } : { out: list };
});
const stage = await setEngineStage();
const { db, model } = stage;
const record = useRecording(path.join(import.meta.dirname, 'quick-answer-recorded.json'), stage.steady);
const Quick = await import('../../backend/src/modules/engine/quickAnswer/index.ts');
const START = Date.UTC(2031, 5, 3, 9);
const body = (more, seq) => ({ seq, updatedSeq: seq, entryId: `e${seq}`, kind: more.kind, body: more });
const job = (more = {}) => ({
  pid: 10,
  startedAt: START - 3 * 3600_000,
  lastActAt: START - 20_000,
  task: 'Test the shop',
  pending: [{ name: 'Bash', summary: 'npm test', since: START - 65_000 }],
  ...more,
});

before(() => startFakeClock(START));
after(stopFakeClock);

test('the programs of a job are its own children only', async () => {
  record('tree', await Quick.tree(10));
  record('tree: nothing', [await Quick.tree(), await Quick.tree(99)]);
  const commands = await Quick.commands(10);
  record('commands', commands);
  record('commands in words', Quick.describe(commands));
  record(
    'times in words',
    [0, 0.4, 29, 30, 60, 89, 90, 3000, 5399, 5400, 90_000].map(secs =>
      Quick.describe([{ cmd: 'a', secs, cpu: 0.9 }]),
    ),
  );
  list = null;
  record('tree: ps fails', await Quick.tree(10));
  list = LIST;
});

test('the download rate comes from two looks', async () => {
  const looks = [await Quick.reading(10)];
  pass(2000);
  bytes = 9000;
  looks.push(await Quick.reading(10));
  pass(300);
  looks.push(await Quick.reading(10));
  pass(1000);
  bytes = 10;
  looks.push(await Quick.reading());
  pass(30_000);
  bytes = 1_000_000;
  looks.push(await Quick.reading());
  record('readings', looks);
});

test('a step is long after fifteen seconds', () => {
  const at = Date.now();
  record('long step', [
    Quick.inLongStep(undefined),
    Quick.inLongStep(job({ lastActAt: at, pending: [] })),
    Quick.inLongStep(job({ lastActAt: at - 14_999, pending: [] })),
    Quick.inLongStep(job({ lastActAt: at - 15_000, pending: [] })),
    Quick.inLongStep(job({ lastActAt: at, pending: [{ since: at - 15_000 }, { since: at }] })),
  ]);
});

test('the quick answer is written from the facts', async () => {
  db.transcripts.nova = [
    body({ kind: 'message', role: 'user', content: 'Test the shop ' + 'y'.repeat(400) }, 1),
    body({ kind: 'user-attachment', file_path: '/x' }, 2),
    body({ kind: 'tool-call', name: 'Bash', summary: 'z'.repeat(200), status: 'pending' }, 3),
    body({ kind: 'tool-call', name: 'Read', status: 'completed' }, 4),
    body({ kind: 'notice', text: 'n'.repeat(300) }, 5),
    body({ kind: 'message', role: 'assistant' }, 6),
  ];
  const answers = [];
  const ask = async (reply, info, id = 'nova') => {
    model.answer = () => reply;
    answers.push(await Quick.answer(id, 'How is it going?', info));
  };
  await ask('Sure {"reply": "  Still testing.  "} ok', job());
  await ask('{"reply": "' + 'a'.repeat(900) + '"}', job({ pending: [], pid: 99 }));
  await ask('{"reply": 7}', undefined);
  await ask('{}', undefined, 'kim');
  await ask('not json', job());
  await ask(null, job());
  await ask('{"reply":"x"}', job(), 'ghost');
  record('answers', answers);
  record(
    'questions',
    model.asked.map(({ question }) => question.messages.map(({ content }) => content)),
  );
});
