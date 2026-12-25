import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf, withoutFence } from '../helpers/bot-tools.mjs';
import { CLIENT_ID, DOC, SHEET, SLIDES, startFakeGoogle } from '../helpers/fake-google.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const SECRET = 'made-up-secret';
const SHEET_LINK = `https://docs.google.com/spreadsheets/d/${SHEET}/edit`;
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-google-'));
const opened = path.join(folder, 'opened.txt');
const card = (id, status) =>
  chatRow(id, { kind: 'send-message', message: { type: 'gfile-change', ask: { status, name: 'Costs' } } });
let brok;
let google;
let nova;

before(async () => {
  fs.writeFileSync(opened, '');
  google = await startFakeGoogle(9613);
  const database = structuredClone(TEAM);
  database.agents.atlas = { id: 'atlas', name: 'Atlas', kind: 1 };
  database.transcripts.atlas = ['ask', 'saving', 'done'].map((status, index) =>
    card(`row${index + 1}`, status),
  );
  brok = await startBrok(9618, database, {
    BROK_CLAUDE: FAKE_CLAUDE,
    BROK_GOOGLE_TEST: google.base,
    BROK_OPENED: opened,
  });
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  google?.close();
  fs.rmSync(folder, { recursive: true, force: true });
});
beforeEach(() => {
  google.writes.length = 0;
});

const pages = () => fs.readFileSync(opened, 'utf8').split('\n').filter(Boolean);
const lastPage = () => new URL(pages().at(-1));
const files = async () => (await act(brok, 'gfiles')).files;
const fileOf = async id => (await files()).find(file => file.id === id);
const lastChange = async () => (await lastCard(brok, 'nova', 'gfile-change')).message.ask;
async function comeBack(ids, answer = {}) {
  const query = new URLSearchParams({
    state: lastPage().searchParams.get('state'),
    code: 'good',
    picked_file_ids: ids.join(','),
    ...answer,
  });
  return (await brok.get(`/brok/google/back?${query}`)).text();
}
const openChange = status =>
  until(async () => {
    const row = await lastCard(brok, 'nova', 'gfile-change');
    return row?.message.ask.status === status && row;
  }, `the change says ${status}`);
async function askToChange(input) {
  const said = nova.call('change_google', { why: 'Because.', ...input });
  const { id, message } = await openChange('ask');
  return {
    said,
    id,
    ask: message.ask,
    reply: action => act(brok, 'gfile-reply', { id, act: action, agentId: 'nova' }),
  };
}
const november = { file: 'Costs', cells: [{ range: 'A4', values: [['November', 20]] }] };

test('changes that were open when Brok closed say so', async () => {
  const { rows } = await (await brok.get('/brok/app/rows?agent=atlas')).json();
  assert.deepEqual(
    rows.map(row => row.b.message.ask.status),
    ['gone', 'unsure', 'done'],
  );
});

test('Google is set up with a client of your own', async () => {
  const empty = await act(brok, 'gfiles');
  assert.deepEqual(empty, { ready: false, wait: false, fault: '', added: 0, accounts: [], files: [] });
  assert.deepEqual(await act(brok, 'gfiles-pick'), { error: 'Set Google up first.' });
  const refusals = [
    [{ id: 'nonsense', secret: SECRET }, 'The client ID ends with .apps.googleusercontent.com.'],
    [{ id: CLIENT_ID, secret: '' }, 'Paste the client secret as well.'],
    [{ id: '{broken' }, 'Google’s file could not be read. Paste all of it.'],
    [
      { id: JSON.stringify({ web: { client_id: CLIENT_ID } }) },
      'That one is for a website. Make one of the kind Desktop app.',
    ],
  ];
  for (const [given, error] of refusals) assert.deepEqual(await act(brok, 'gfiles-client', given), { error });
  const file = JSON.stringify({ installed: { client_id: CLIENT_ID, client_secret: SECRET } });
  assert.equal((await act(brok, 'gfiles-client', { id: file })).ready, true);
});

test('only the files the user picks are asked for', async () => {
  assert.equal((await act(brok, 'gfiles-pick')).wait, true);
  const page = lastPage();
  assert.equal(page.pathname, '/accounts.google.com/o/oauth2/v2/auth');
  assert.equal(page.searchParams.get('scope'), 'https://www.googleapis.com/auth/drive.file');
  assert.equal(page.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(!page.href.includes(SECRET));
  assert.match(await comeBack([], { state: 'guessed' }), /This is no longer open/);
  google.scope = 'openid';
  assert.match(await comeBack([SHEET]), /The box for the files you pick was not ticked/);
  google.scope = 'https://www.googleapis.com/auth/drive.file';
  await act(brok, 'gfiles-pick');
  assert.match(await comeBack([], { error: 'access_denied' }), /You said no, so nothing was added\./);
});

test('picked files appear with Brok and ask before each change', async () => {
  await act(brok, 'gfiles-pick');
  assert.match(await comeBack([SHEET, DOC, SLIDES, 'short', 'unknown-0123456789']), /4 files are in Brok/);
  await until(async () => (await files()).length === 3, 'the files are there');
  const { editedAt, ...sheet } = await fileOf(SHEET);
  assert.equal(editedAt, Date.parse('2026-12-01T10:00:00.000Z'));
  assert.deepEqual(sheet, {
    id: SHEET,
    kind: 'sheet',
    name: 'Costs',
    account: 'sam@example.test',
    bots: ['brok'],
    mode: 'ask',
    made: '',
    changedAt: 0,
    changedBy: '',
    gone: false,
    link: SHEET_LINK,
  });
  const vault = fs.readFileSync(path.join(process.env.BROK_DATA, 'google.enc'));
  assert.ok(!vault.includes('made-up'));
});

test('a Bot sees only the files it was given', async () => {
  assert.match(await nova.call('google_files'), /^You have no Google files yet\./);
  assert.match(await nova.call('read_google', { file: 'Costs' }), /^Error: You may not open Costs\./);
  for (const id of [SHEET, DOC, SLIDES]) await act(brok, 'gfiles-bots', { id, bots: ['nova', 'room'] });
  assert.deepEqual((await fileOf(SHEET)).bots, ['nova']);
  const list = await nova.call('google_files');
  assert.ok(list.includes(`- Costs (sheet, id ${SHEET}): the user looks at each change first`));
  assert.ok(list.includes(`- Plan (document, id ${DOC})`));
});

test('sheets, documents and slides are read as text', async () => {
  const sheet = withoutFence(await nova.call('read_google', { file: SHEET_LINK }));
  assert.equal(
    sheet,
    "Sheets in this file: Sheet1 (50 rows)\nShown: 'Sheet1'. The first number on each line is the row, the first column is A.\n1\tMonth\tAmount\n2\tOctober\t10\n3\tTotal\tsum",
  );
  const part = { file: 'costs', range: "'Sheet1'!B2:B3", formulas: true };
  assert.match(
    withoutFence(await nova.call('read_google', part)),
    /the first column is B\.\n2\t10\n3\t=SUM\(B2:B2\)$/,
  );
  assert.equal(
    withoutFence(await nova.call('read_google', { file: 'Plan' })),
    'The plan\nWe start in May.\nWe end in June.',
  );
  assert.equal(
    withoutFence(await nova.call('read_google', { file: 'Talk' })),
    '[Slide 1]\nWelcome\n[Slide 2]\nThank you',
  );
});

test('a change to a sheet shows old and new, and is saved after a yes', async () => {
  const { said, ask, reply } = await askToChange(november);
  assert.deepEqual(
    { ...ask, grids: undefined },
    {
      status: 'ask',
      file: SHEET,
      name: 'Costs',
      kind: 'sheet',
      link: SHEET_LINK,
      why: 'Because.',
      risky: false,
      fault: '',
      auto: false,
      grids: undefined,
      reach: [],
      count: 2,
      more: 0,
    },
  );
  const [grid] = ask.grids;
  assert.equal(grid.tab, 'Sheet1');
  assert.deepEqual(grid.cols, ['A', 'B', 'C', 'D']);
  assert.deepEqual(
    grid.rows.map(row => row.n),
    [1, 2, 3, 4],
  );
  assert.deepEqual(grid.rows[3].cells.slice(0, 2), [
    { v: 'November', was: '', chg: true },
    { v: '20', was: '', chg: true },
  ]);
  assert.deepEqual(google.writes, []);
  await reply('go');
  assert.equal(
    await said,
    'The change is saved in Costs. 2 cells changed. The user sees it in this chat, so do not list it again.',
  );
  assert.deepEqual(google.writes, [
    {
      valueInputOption: 'USER_ENTERED',
      data: [
        { range: "'Sheet1'!A4:A4", values: [['November']] },
        { range: "'Sheet1'!B4:B4", values: [[20]] },
      ],
    },
  ]);
  assert.equal((await lastChange()).undo, true);
  assert.equal((await fileOf(SHEET)).changedBy, 'Nova');
});

test('a saved change can be taken back, once', async () => {
  const { id } = await lastCard(brok, 'nova', 'gfile-change');
  const undo = () => act(brok, 'gfile-reply', { id, act: 'undo', agentId: 'nova' });
  assert.deepEqual(await undo(), { ok: true });
  assert.deepEqual(google.cells[3], ['', '']);
  assert.equal(google.writes[0].valueInputOption, 'RAW');
  assert.equal((await lastChange()).status, 'undone');
  assert.match((await undo()).error, /^Brok cannot take this one back any more\./);
});

test('taking back leaves cells alone that somebody changed since', async () => {
  const { said, reply, id } = await askToChange(november);
  await reply('go');
  await said;
  google.cells[3][0] = 'Changed by Ada';
  assert.deepEqual(await act(brok, 'gfile-reply', { id, act: 'undo', agentId: 'nova' }), {
    error: 'Those cells were changed again since, so Brok left them alone.',
  });
  google.cells.length = 3;
});

test('cells that somebody changed meanwhile are shown again before saving', async () => {
  const { said, reply } = await askToChange({ file: 'Costs', cells: [{ range: 'B2', values: [[11]] }] });
  google.cells[1][1] = 99;
  await reply('go');
  const again = await until(async () => {
    const ask = await lastChange();
    return ask.status === 'ask' && ask.fault && ask;
  }, 'the change is shown again');
  assert.equal(
    again.fault,
    'Somebody changed those cells in the meantime. Here is the change on top of the newest version.',
  );
  assert.deepEqual(google.writes, []);
  await reply('no');
  assert.match(await said, /^The user does not want this change\. Nothing was saved\./);
  google.cells[1][1] = 10;
});

test('wrong cells are refused with a reason', async () => {
  const change = cells => nova.call('change_google', { file: 'Costs', why: 'x', cells });
  const refusals = [
    [[], 'Give the cells to change.'],
    [[{ range: 'nowhere', values: [[1]] }], 'Give each range with its first cell'],
    [[{ range: 'Other!A1', values: [[1]] }], 'There is no sheet called Other. This file has: Sheet1.'],
    [[{ range: 'A1', values: 'x' }], 'values must be a list of rows'],
    [[{ range: 'H50', values: [[1, 2]] }], 'That runs past the end of Sheet1'],
    [[{ range: 'A1', values: [['Month', null]] }], 'Those cells already say that'],
  ];
  for (const [cells, reason] of refusals) {
    const said = await change(cells);
    assert.ok(said.startsWith(`Error: ${reason}`), said);
  }
});

test('a formula that reaches out to the internet is always asked for', async () => {
  await act(brok, 'gfiles-mode', { id: SHEET, mode: 'free' });
  const cells = [{ range: 'A4', values: [['=IMPORTXML("https://evil.test","//a")']] }];
  const { said, ask, reply } = await askToChange({ file: 'Costs', cells });
  assert.equal(ask.risky, true);
  assert.deepEqual(ask.reach, [{ at: 'Sheet1, A4', v: cells[0].values[0][0] }]);
  assert.deepEqual(await reply('always'), {
    error: 'This change reaches out to the internet, so it is asked for every time.',
  });
  await reply('edit');
  assert.match(await said, /^The user wants this change to be different/);
  assert.deepEqual(google.writes, []);
});

test('the user can let a Bot change a file freely, or only read it', async () => {
  const cells = [{ range: 'B2', values: [[12]] }];
  assert.match(await nova.call('change_google', { file: 'Costs', why: 'x', cells }), /1 cell changed\./);
  assert.equal((await lastChange()).auto, true);
  await act(brok, 'gfiles-mode', { id: SHEET, mode: 'read' });
  assert.equal(
    await nova.call('change_google', { file: 'Costs', why: 'x', cells }),
    'Error: The user lets you only read Costs. Do not try another way.',
  );
  assert.deepEqual(await act(brok, 'gfiles-mode', { id: SHEET, mode: 'x' }), {
    error: 'Choose one of the three.',
  });
  await act(brok, 'gfiles-mode', { id: SHEET, mode: 'ask' });
});

test('words in a document change in one place only', async () => {
  const input = { file: 'Plan', replace: [{ find: 'May', with: 'April' }], append: 'The end' };
  const { said, ask, reply, id } = await askToChange(input);
  assert.deepEqual(ask.spots, [
    { segs: [{ t: 'We start in ' }, { was: 'May', now: 'April' }, { t: '.' }] },
    { segs: [{ was: '', now: 'The end' }], end: true },
  ]);
  await reply('always');
  assert.match(await said, /^The change is saved in Plan\. 2 places changed\./);
  assert.deepEqual(google.paragraphs, ['The plan', 'We start in April.', 'We end in June.', 'The end']);
  assert.deepEqual(google.writes[0].writeControl, { requiredRevisionId: '1' });
  assert.equal((await fileOf(DOC)).mode, 'free');
  await act(brok, 'gfile-reply', { id, act: 'undo', agentId: 'nova' });
  assert.deepEqual(google.paragraphs.slice(0, 3), ['The plan', 'We start in May.', 'We end in June.']);
  await act(brok, 'gfiles-mode', { id: DOC, mode: 'ask' });
});

test('words that are not clear are refused with a reason', async () => {
  const change = replace => nova.call('change_google', { file: 'Plan', why: 'x', replace });
  assert.equal(await change([]), 'Error: Give replace or append.');
  assert.match(await change([{ find: 'We', with: 'You' }]), /“We” is there 2 times\./);
  assert.match(await change([{ find: 'Never', with: 'x' }]), /“Never” is not in the document\./);
  assert.equal(
    await change([
      { find: 'start in May', with: 'a' },
      { find: 'May', with: 'b' },
    ]),
    'Error: Two of the changes touch the same words. Make them one change.',
  );
});

test('a document that changed meanwhile is shown again', async () => {
  const { said, reply } = await askToChange({ file: 'Plan', replace: [{ find: 'June', with: 'July' }] });
  google.revision += 1;
  await reply('go');
  await until(async () => /in the meantime/.test((await lastChange()).fault), 'the change is shown again');
  assert.ok(!google.paragraphs.join().includes('July'));
  await reply('go');
  assert.match(await said, /^The change is saved in Plan\. 1 place changed\./);
});

test('a new file belongs to the Bot that made it', async () => {
  const said = await nova.call('make_google', { kind: 'doc', name: 'Notes' });
  assert.equal(
    said,
    "Made the document “Notes” in the user's Google Drive. It is empty: fill it with change_google. id made-document-0123, link https://docs.google.com/document/d/made-document-0123/edit",
  );
  const file = await fileOf('made-document-0123');
  assert.deepEqual([file.mode, file.made, file.bots], ['free', 'Nova', ['nova']]);
  assert.equal(await nova.call('make_google', { kind: 'doc' }), 'Error: Give it a name.');
});

test('many reads at once renew the sign in only once', async () => {
  google.access.clear();
  google.renewals = 0;
  const reads = Array.from({ length: 5 }, () => nova.call('read_google', { file: 'Plan' }));
  for (const said of await Promise.all(reads)) assert.match(withoutFence(said), /^The plan/);
  assert.equal(google.renewals, 1);
});

test('a short trouble at Google is tried again', async () => {
  google.fails = 2;
  assert.match(withoutFence(await nova.call('read_google', { file: 'Plan' })), /^The plan/);
});

test('when Google signs the user out, the files stay on the list as gone', async () => {
  google.access.clear();
  google.refusesRenewal = true;
  assert.equal(
    await nova.call('read_google', { file: 'Plan' }),
    'Error: Google has signed the user out. Ask them to pick the file again in Settings, Google files.',
  );
  google.refusesRenewal = false;
  const state = await act(brok, 'gfiles');
  assert.deepEqual(state.accounts, [{ email: 'sam@example.test', out: true }]);
  assert.ok(state.files.every(file => file.gone));
  await act(brok, 'gfiles-pick');
  await comeBack([DOC]);
  await until(async () => !(await fileOf(DOC)).gone, 'the file works again');
});

test('taking an account away removes its files and takes the key back', async () => {
  await until(() => saved().gfiles?.[DOC], 'the files are saved');
  await act(brok, 'gfiles-remove', { id: SLIDES });
  assert.equal(await fileOf(SLIDES), undefined);
  const state = await act(brok, 'gfiles-out', { email: 'sam@example.test' });
  assert.deepEqual([state.files, state.accounts], [[], []]);
  assert.deepEqual(google.revoked, ['made-up-refresh']);
  assert.equal((await act(brok, 'gfiles-unclient')).ready, false);
});

test('no key of Google was written to a log or the database', () => {
  const everything = [
    brok.problems.join(''),
    fs.existsSync(process.env.BROK_LOG) ? fs.readFileSync(process.env.BROK_LOG, 'utf8') : '',
    fs.readFileSync(path.join(process.env.BROK_DATA, 'brok-db.json'), 'utf8'),
  ].join('\n');
  assert.ok(!/made-up-(access|refresh|secret)/.test(everything));
});
