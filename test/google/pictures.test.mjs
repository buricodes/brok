import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, toolsOf } from '../helpers/bot-tools.mjs';
import { CLIENT_ID, DOC, SHEET, SLIDES, startFakeGoogle } from '../helpers/fake-google.mjs';
import { wordsOf } from '../helpers/fingerprint.mjs';
import { until } from '../helpers/talk.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-google-pictures-'));
const opened = path.join(folder, 'opened.txt');
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
let brok;
let google;
let nova;

const pages = () => fs.readFileSync(opened, 'utf8').split('\n').filter(Boolean);
const lastPage = () => pages().at(-1);

before(async () => {
  fs.writeFileSync(opened, '');
  google = await startFakeGoogle(9406);
  brok = await startBrok(9404, undefined, {
    BROK_CLAUDE: FAKE_CLAUDE,
    BROK_GOOGLE_TEST: google.base,
    BROK_OPENED: opened,
  });
  nova = await toolsOf(brok, 'nova');
  await act(brok, 'gfiles-client', { id: CLIENT_ID, secret: 'made-up-secret' });
  await act(brok, 'gfiles-pick');
  const state = new URL(lastPage()).searchParams.get('state');
  const ids = [SHEET, DOC, SLIDES].join(',');
  await brok.get(`/brok/google/back?state=${state}&code=good&picked_file_ids=${ids}`);
  await until(async () => (await act(brok, 'gfiles')).files.length === 3, 'the files are there');
  for (const id of [SHEET, DOC, SLIDES]) await act(brok, 'gfiles-bots', { id, bots: ['nova'] });
});
after(async () => {
  await brok?.stop();
  google?.close();
  fs.rmSync(folder, { recursive: true, force: true });
  assert.deepEqual(brok.problems, []);
});
beforeEach(() => {
  google.writes.length = 0;
});

async function pictureOf(input) {
  const said = nova.call('change_google', { why: 'Because.', ...input });
  const { id, message } = await until(async () => {
    const row = await lastCard(brok, 'nova', 'gfile-change');
    return row?.message.ask.status === 'ask' && row;
  }, 'the change is shown');
  await act(brok, 'gfile-reply', { id, act: 'no', agentId: 'nova' });
  await said;
  return message.ask;
}
const refusal = input => nova.call('change_google', { why: 'x', ...input });
const lineOf = row => row.cells.map(cell => (cell.chg ? `${cell.was}>${cell.v}` : cell.v)).join('|');

test('a wide and long change is shown in part, under the first row', async () => {
  google.cells = Array.from({ length: 30 }, (_, row) => LETTERS.map(letter => `${letter}${row + 1}`));
  const values = Array.from({ length: 12 }, () => LETTERS.map(() => 'new'));
  const { grids, count, more } = await pictureOf({ file: 'Costs', cells: { range: 'A10', values } });
  assert.deepEqual(grids[0].cols, LETTERS.slice(0, 7));
  assert.deepEqual(
    grids[0].rows.map(row => [row.n, row.head]),
    [[1, true], ...Array.from({ length: 13 }, (_, index) => [index + 7, false])],
  );
  assert.equal(lineOf(grids[0].rows[0]), 'A1|B1|C1|D1|E1|F1|G1');
  assert.equal(lineOf(grids[0].rows[4]), 'A10>new|B10>new|C10>new|D10>new|E10>new|F10>new|G10>new');
  assert.deepEqual([count, more], [96, 26]);
});

test('a small change is shown with the cells around it', async () => {
  const cells = [
    { range: 'H5', values: [['new']] },
    { range: 'Sheet1!C2', values: [[null, { deep: 1 }]] },
    { range: 'A1', values: [['one']] },
    { range: 'A2', values: [['the fourth is counted, not shown']] },
  ];
  const { grids, count, more } = await pictureOf({ file: 'Costs', cells });
  assert.deepEqual(
    grids.map(grid => [grid.cols.join(''), grid.rows.map(row => row.n).join(' ')]),
    [
      ['BCDEFGH', '1 2 3 4 5'],
      ['ABCD', '1 2'],
      ['ABCD', '1'],
    ],
  );
  assert.equal(lineOf(grids[0].rows[4]), 'B5|C5|D5|E5|F5|G5|H5>new');
  assert.equal(lineOf(grids[1].rows[1]), 'A2|B2|C2|D2>{"deep":1}');
  assert.deepEqual([count, more], [4, 1]);
});

test('too many formulas that reach out are refused', async () => {
  const values = [LETTERS.map(() => '=IMAGE("https://evil.test")')];
  const cells = [
    { range: 'A1', values },
    { range: 'A2', values },
  ];
  assert.match(await refusal({ file: 'Costs', cells }), /^Error: Change at most 10 formulas/);
});

test('long text around a change in words is shortened', async () => {
  const filler = 'many words that nobody needs to see here '.repeat(8);
  google.paragraphs = [`${filler}FIRST ${filler}SECOND ${filler}`];
  const { spots, count } = await pictureOf({
    file: 'Plan',
    replace: [
      { find: 'SECOND', with: '2' },
      { find: 'FIRST', with: '1' },
    ],
  });
  const [before, first, between, second, rest] = spots[0].segs;
  assert.ok(before.t.startsWith('…') && before.t.endsWith('see here ') && before.t.length < 140);
  assert.deepEqual(
    [first, second],
    [
      { was: 'FIRST', now: '1' },
      { was: 'SECOND', now: '2' },
    ],
  );
  assert.match(between.t, /^ many .+ … .+ here $/);
  assert.ok(rest.t.endsWith('…') && rest.t.length < 100);
  assert.equal(count, 2);
});

test('slides change in words, never by adding to the end', async () => {
  assert.equal(await refusal({ file: 'Talk', append: 'more' }), 'Error: Give replace.');
  const { spots } = await pictureOf({ file: 'Talk', replace: [{ find: 'Thank you', with: 'Thanks' }] });
  assert.deepEqual(spots, [{ segs: [{ t: '' }, { was: 'Thank you', now: 'Thanks' }, { t: '' }] }]);
});

test('a second change to the same file takes the place of the first', async () => {
  const change = value =>
    nova.call('change_google', { file: 'Costs', why: 'x', cells: [{ range: 'A1', values: [[value]] }] });
  const first = change('one');
  await until(
    async () => (await lastCard(brok, 'nova', 'gfile-change'))?.message.ask.status === 'ask',
    'one',
  );
  const second = change('two');
  assert.equal(await first, 'Replaced by a newer change.');
  const { id } = await lastCard(brok, 'nova', 'gfile-change');
  await act(brok, 'gfile-reply', { id, act: 'no', agentId: 'nova' });
  assert.match(await second, /^The user does not want this change/);
  assert.deepEqual(await act(brok, 'gfile-reply', { id, act: 'go', agentId: 'nova' }), {
    error: 'This request is no longer open.',
  });
});

test('picking can be opened again and cancelled', async () => {
  assert.equal((await act(brok, 'gfiles-pick')).wait, true);
  await act(brok, 'gfiles-reopen');
  assert.equal(pages().at(-1), pages().at(-2));
  const { wait, fault } = await act(brok, 'gfiles-cancel');
  assert.deepEqual([wait, fault], [false, '']);
  assert.deepEqual(await act(brok, 'gfiles-open', { id: DOC }), { ok: true });
  assert.equal(lastPage(), `https://docs.google.com/document/d/${DOC}/edit`);
  assert.deepEqual(await act(brok, 'gfiles-open', { id: 'other' }), {
    error: 'That file is not on the list any more.',
  });
});

test('the words of the tools stay the same', async () => {
  const { TOOLS } = await import('../../backend/src/modules/google/index.ts');
  assert.deepEqual(wordsOf(TOOLS), {
    google_files: '70ef095964c46f79',
    read_google: '4b1a0f309dc1f6f6',
    change_google: 'a9db86e988a08c47',
    make_google: '58ffbdb0d7388524',
  });
});
