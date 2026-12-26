import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeHub } from '../helpers/fake-gh.mjs';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-pulls-'));
const hub = makeHub(folder);
const LINK = 'https://github.com/northwind/shop/pull/218';
const sandbox = useSandbox({
  BROK_GH: hub.command,
  BROK_HUB: 'http://127.0.0.1:1',
  BROK_PULL_LOOK: '3600000',
});
sandbox.writeConfig({ boxes: false });
sandbox.writeDatabase({
  agents: { ledger: { id: 'ledger', name: 'Ledger', kind: 1 }, old: { id: 'old', name: 'Old', kind: 1 } },
  settings: { mainAgentId: 'ledger' },
  transcripts: {
    ledger: [],
    old: [
      chatRow('p1', {
        kind: 'send-message',
        message: { type: 'pull-watch', pull: { id: 'p1', link: LINK, stage: 'merging', remarks: [] } },
      }),
    ],
  },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { filesOf, lookAtAll, merge, setTell, TOOLS } =
  await import('../../backend/src/modules/pulls/index.ts');
const { Attention } = await import('../../backend/src/modules/approvals/index.ts');
const follow = given => TOOLS[0].run('ledger', { link: LINK, ...given });
const watch = () => db.transcripts.ledger.at(-1).body.message.pull;
const press = (head = watch().head) => merge('ledger', watch().id, head);
let told = [];
setTell((agentId, words) => told.push(words));
const notes = () => told.join('\n');
const makeReady = data => Object.assign(data.pull, { mergeable_state: 'clean', requested_reviewers: [] });

beforeEach(() => {
  hub.reset();
  db.transcripts.ledger = [];
  told = [];
});
after(() => fs.rmSync(folder, { recursive: true, force: true }));

test('a merge that was cut off by a restart is only looked at again', () => {
  assert.equal(db.transcripts.old[0].body.message.pull.stage, 'waiting');
  db.transcripts.old = [];
  assert.deepEqual(hub.read().merges, []);
});

test('the card shows the change that matters, what people say and who it waits for', async () => {
  await follow({});
  const { title, repo, number, file, lines, remarks, fileCount, stage, note } = watch();
  assert.deepEqual(
    [title, repo, number, file, fileCount, stage, note],
    ['Prices fit on small screens', 'northwind/shop', 218, 'src/price.css', 4, 'waiting', 'Waiting for mara'],
  );
  assert.deepEqual(
    lines.map(line => [line.number, line.kind, line.text]),
    [
      [41, 'same', '.price {'],
      [42, 'old', '  font-size: 32px;'],
      [42, 'new', '  font-size: clamp(20px, 6vw, 32px);'],
      [43, 'new', '  flex-wrap: wrap;'],
      [44, 'same', '}'],
    ],
  );
  assert.deepEqual(
    remarks.map(({ who, isYou, text }) => [who, isYou, text]),
    [
      ['mara', false, 'Good. Can we keep the old name of the file, though?'],
      ['sam', true, 'It has its old name again.'],
    ],
  );
});

test('asking twice keeps one card, and the Bot may choose the file', async () => {
  await follow({});
  assert.match(await follow({ file: 'src/till.js' }), /already follow/);
  assert.equal(db.transcripts.ledger.length, 1);
  assert.deepEqual([watch().file, watch().lines.length], ['src/till.js', 3]);
  await assert.rejects(follow({ link: 'https://example.com/pull/2' }), /link of a pull request/);
});

test('every file can be read, also one without lines', async () => {
  await follow({});
  const { files, left, head } = await filesOf('ledger', watch().id);
  assert.deepEqual([left, head], [0, 'abc123']);
  assert.deepEqual(
    files.map(({ path: name, lines }) => [name, lines.length]),
    [
      ['package-lock.json', 2],
      ['src/price.css', 6],
      ['photo.png', 0],
      ['src/till.js', 3],
    ],
  );
});

const STANDINGS = [
  ['a draft', data => (data.pull.draft = true), 'Still a draft'],
  [
    'somebody unhappy',
    data =>
      data.reviews.push({
        id: 9,
        user: { login: 'ben' },
        body: '',
        state: 'CHANGES_REQUESTED',
        submitted_at: '2026-01-05T12:00:00Z',
      }),
    'ben asked for changes',
  ],
  ['a clash', data => (makeReady(data).mergeable_state = 'dirty'), 'It clashes with newer changes'],
  [
    'no right to merge',
    data => (makeReady(data), (data.repository.permissions.push = false)),
    'Ready, but somebody else has to merge it',
  ],
];
for (const [what, alter, note] of STANDINGS)
  test(`it waits with ${what}`, async () => {
    hub.change(alter);
    await follow({});
    assert.deepEqual([watch().stage, watch().note], ['waiting', note]);
    await assert.rejects(press(), /not ready/);
  });

test('once only the user is left it says so once, and merges exactly what was seen', async () => {
  await follow({});
  const start = Date.now() - 1;
  hub.change(data => {
    makeReady(data);
    data.reviews.push({
      id: 7,
      user: { login: 'mara' },
      body: 'Perfect, yes from me.',
      state: 'APPROVED',
      submitted_at: '2026-01-05T11:40:00Z',
    });
  });
  await lookAtAll();
  await lookAtAll();
  assert.deepEqual([watch().stage, watch().remarks.at(-1).text], ['ready', 'Perfect, yes from me.']);
  assert.equal(Attention.recentAlerts(start).length, 1);
  assert.equal(notes().match(/new comments/g).length, 1);
  await press();
  assert.deepEqual(hub.read().merges, [['sha=abc123', 'merge_method=squash']]);
  assert.deepEqual([watch().stage, watch().endedAt], ['merged', Date.parse('2026-01-05T11:42:00Z')]);
  assert.match(notes(), /is merged/);
  await assert.rejects(press(), /not ready/);
});

test('something new since the last look is never merged unseen', async () => {
  hub.change(makeReady);
  await follow({});
  hub.change(data => (data.pull.head.sha = 'def456'));
  await assert.rejects(press(), /Something new/);
  assert.deepEqual([hub.read().merges, watch().head, watch().stage], [[], 'def456', 'ready']);
  await assert.rejects(press(), /Something new/);
  assert.deepEqual(hub.read().merges, []);
  await filesOf('ledger', watch().id);
  await press();
  assert.equal(hub.read().merges.length, 1);
});

test('the user as the last reviewer is not waited for', async () => {
  hub.change(data => {
    makeReady(data).requested_reviewers = [{ login: 'sam' }];
  });
  await follow({});
  assert.equal(watch().stage, 'ready');
});

test('GitHub thinking again changes nothing and tells nothing twice', async () => {
  const start = Date.now() - 1;
  await follow({});
  for (const state of ['clean', 'unknown', 'clean']) {
    hub.change(data => (makeReady(data).mergeable_state = state));
    await lookAtAll();
    assert.equal(watch().stage, 'ready');
  }
  hub.change(data => (data.viewer = ''));
  await lookAtAll();
  assert.deepEqual([watch().stage, watch().hasNoAccount], ['ready', false]);
  assert.equal(Attention.recentAlerts(start).filter(({ title }) => /Ready/.test(title)).length, 1);
});

test('the newest comment is found behind many, and long or odd ones are read quickly', async () => {
  const said = (id, body) => ({
    ...{ id, body, user: { login: 'mara' } },
    created_at: new Date(Date.UTC(2026, 0, 6, 0, id)).toISOString(),
  });
  hub.change(data => {
    data.comments = Array.from({ length: 248 }, (_, id) => said(id, `Note ${id}`));
    data.comments.push(said(248, '<'.repeat(65_000)), said(249, '['.repeat(65_000)));
    data.comments.push(said(250, 'mergeable_state is Map<string, number> when a < b and c > d, see #218'));
  });
  await follow({});
  assert.equal(
    watch().remarks.at(-1).text,
    'mergeable_state is Map<string, number> when a < b and c > d, see #218',
  );
  const from = performance.now();
  await lookAtAll();
  assert.ok(performance.now() - from < 3000);
});

test('a refusal is told, and a lost answer is checked, never pressed twice', async () => {
  hub.change(data => (makeReady(data), (data.refuses = true)));
  await follow({});
  await assert.rejects(press(), /did not merge it/);
  assert.equal(watch().stage, 'ready');
  hub.change(data => Object.assign(data, { refuses: false, dropsAnswer: true, merges: [] }));
  await press();
  assert.deepEqual([hub.read().merges.length, watch().stage], [1, 'merged']);
});

test('when GitHub is away the card keeps what it has and recovers', async () => {
  await follow({});
  hub.change(data => (data.isDown = true));
  await lookAtAll();
  assert.match(watch().fault, /does not answer/);
  assert.equal(watch().lines.length, 5);
  hub.change(data => {
    data.isDown = false;
    Object.assign(data.pull, { state: 'closed', closed_at: '2026-01-06T08:00:00Z' });
  });
  await lookAtAll();
  assert.deepEqual([watch().stage, watch().fault], ['closed', undefined]);
  hub.change(data => (data.pull.title = 'Changed later'));
  await lookAtAll();
  assert.equal(watch().title, 'Prices fit on small screens');
});
