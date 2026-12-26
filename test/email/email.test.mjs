import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf, withoutFence } from '../helpers/bot-tools.mjs';
import { makeCertificate, startImap, startNotch, startSmtp } from '../helpers/fake-mail.mjs';
import { until } from '../helpers/talk.mjs';
import { chatRow } from '../helpers/sandbox.mjs';

const [BROK_PORT, IMAP_PORT, SMTP_PORT, NOTCH_PORT] = [9600, 9602, 9603, 9604];
const ME = 'sam@example.test';
const WORK = 'sam@work.test';
const HOUR = 3600_000;
const ago = hours => new Date(Date.now() - hours * HOUR);
const written = (id, subject, more = {}) => ({
  uid: id,
  id: `<${id}@example.test>`,
  subject,
  from: { name: 'Ada', address: 'ada@example.test' },
  to: [{ name: 'Sam', address: ME }],
  date: ago(id),
  raw: `From: Ada <ada@example.test>\r\nTo: Sam <${ME}>\r\nSubject: ${subject}\r\nMessage-ID: <${id}@example.test>\r\nDate: ${ago(id).toUTCString()}\r\n\r\nWords of   ${subject}\r\n`,
  ...more,
});
const card = (id, status) =>
  chatRow(id, {
    kind: 'send-message',
    message: {
      type: 'mail-card',
      mail: {
        id,
        status,
        from: ME,
        to: 'ada@example.test',
        cc: '',
        subject: id,
        body: 'x',
        files: [],
        rev: 1,
      },
    },
  });

let brok;
let imap;
let smtp;
let notch;
let nova;

before(async () => {
  const certificate = makeCertificate();
  [imap, smtp] = await Promise.all([startImap(IMAP_PORT, certificate), startSmtp(SMTP_PORT)]);
  notch = await startNotch(NOTCH_PORT, () => process.env.BROK_DATA);
  imap.boxes.INBOX = [
    written(5, 'Old and read', { seen: true }),
    written(2, 'The plan', { file: true }),
    written(1, 'Lunch?'),
  ];
  imap.boxes.Sent = [written(9, 'Sent before', { to: [{ name: 'Bo', address: 'Bo@Example.test' }] })];
  const database = structuredClone(TEAM);
  database.agents.atlas = { id: 'atlas', name: 'Atlas', kind: 1 };
  database.transcripts.atlas = [card('row1', 'wait'), card('row2', 'keeping'), card('row3', 'sending')];
  brok = await startBrok(BROK_PORT, database, {
    BROK_CLAUDE: FAKE_CLAUDE,
    BROK_MAIL_WAIT: '400',
    BROK_SMTP: `127.0.0.1:${SMTP_PORT}`,
    BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}`,
    BROK_OPENED: '/dev/null',
    NODE_EXTRA_CA_CERTS: certificate.file,
  });
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  imap?.close();
  smtp?.close();
  notch?.close();
});
beforeEach(() => {
  smtp.mode = 'takes';
  smtp.sent.length = 0;
  imap.added.length = 0;
  notch.asked.length = 0;
});

const mailCard = async () => (await lastCard(brok, 'nova', 'mail-card')).message.mail;
const statusOf = wanted =>
  until(async () => {
    const mail = await mailCard();
    return mail.status === wanted && mail;
  }, `the card says ${wanted}`);
const write = (more = {}) =>
  nova.call('draft_email', {
    account: ME,
    to: 'ada@example.test',
    subject: 'Hello',
    body: 'Hi Ada',
    ...more,
  });
const press = (name, more = {}) =>
  mailCard().then(({ id }) => act(brok, name, { agentId: 'nova', id, ...more }));

async function connectWith(password) {
  const answer = nova.call('connect_email', { address: ' Sam@Example.test ' });
  const form = await until(async () => {
    const row = await lastCard(brok, 'nova', 'user-form');
    return row && !row.formResolution && row;
  }, 'the secure box is shown');
  const values = { password, server: `127.0.0.1:${IMAP_PORT}` };
  await act(brok, 'form', { agentId: 'nova', entryId: form.id, values });
  return { form, said: await answer };
}

test('cards that were open when Brok closed say what happened to them', async () => {
  const { rows } = await (await brok.get('/brok/app/rows?agent=atlas')).json();
  assert.deepEqual(
    rows.map(row => [row.b.message.mail.status, row.b.message.mail.fault]),
    [
      ['edit', 'Brok was closed before it went out, so it was not sent.'],
      ['edit', 'Brok was closed while it was being saved. Look in your Drafts before you save it again.'],
      [
        'unsure',
        'Brok was closed while it was going out. Look in your Sent folder before you send it again.',
      ],
    ],
  );
});

test('without an account there is nothing to read', async () => {
  assert.equal(
    await nova.call('email_accounts'),
    'No email accounts are connected. Offer to connect one with connect_email.',
  );
  assert.equal(
    withoutFence(await nova.call('read_email')),
    'Error: No email accounts are connected. Offer to connect one with connect_email.',
  );
  assert.equal(
    await nova.call('connect_email', { address: 'nobody' }),
    'Error: That does not look like an email address.',
  );
});

test('getting started explains what it cannot connect', async () => {
  const save = address => act(brok, 'welcome-save', { item: 'email', address, value: 'made-up' });
  assert.deepEqual(await save('sam@outlook.com'), {
    error: 'Outlook connects through the Mail app. Choose “Let Brok do it”.',
  });
  assert.deepEqual(await save('sam@example.test'), {
    error:
      'Brok could not reach the mail server for that address. Ask Brok in the chat to connect it, and it will help you find the right one.',
  });
  assert.deepEqual(await save('sam'), { error: 'That does not look like an email address.' });
});

test('a refused password connects nothing', async () => {
  const { form, said } = await connectWith('wrong');
  assert.match(said, /^Not connected\. The mail server refused the password\./);
  assert.equal(form.message.formRequest.title, `Connect ${ME}`);
  assert.deepEqual(
    form.message.formRequest.fields.map(field => [field.id, field.label, field.type]),
    [
      ['password', 'Password', 'password'],
      ['server', 'Incoming mail server (optional)', 'text'],
    ],
  );
  assert.deepEqual(saved().emailAccounts ?? [], []);
});

test('the right password connects the account and never reaches the chat or the database', async () => {
  const { said } = await connectWith('made-up-app-password');
  assert.equal(
    said,
    `Connected ${ME} (email). The password is in the macOS Keychain, never shown to any bot. Inbox: 3 emails, 2 unread.`,
  );
  await until(() => saved().emailAccounts?.length, 'the account is saved');
  const [{ connectedAt, ...account }] = saved().emailAccounts;
  assert.ok(connectedAt > Date.now() - 60_000);
  assert.deepEqual(account, {
    address: ME,
    provider: 'email',
    route: 'imap',
    host: '127.0.0.1',
    port: IMAP_PORT,
  });
  assert.ok(!JSON.stringify(saved()).includes('made-up-app-password'));
  assert.equal(await nova.call('email_accounts'), `- ${ME} (email, direct)`);
});

test('reading shows the newest first, unread marks and a short piece', async () => {
  const said = withoutFence(await nova.call('read_email', { hours: 24 }));
  const lines = said.split('\n');
  assert.equal(lines[0], `## ${ME} (3 in the last 24h, 2 unread)`);
  assert.match(lines[1], /^- \[sam@example\.test:1\] .+ \(unread\) from Ada <ada@example\.test>: Lunch\?$/);
  assert.equal(lines[2], '  Words of Lunch?');
  assert.match(lines[5], /^- \[sam@example\.test:5\] .+\d from Ada/);
  const unread = withoutFence(await nova.call('read_email', { hours: 24, unread_only: true, limit: 1 }));
  assert.match(unread, /1 in the last 24h, 1 unread/);
  assert.equal(
    await nova.call('read_email', { account: 'x@y.test' }),
    `Error: x@y.test is not connected. Connected: ${ME}`,
  );
});

test('trying a condition shows recent emails and knows who was written to', async () => {
  const { accounts, knows, list } = await act(brok, 'routine-try', { when: { about: ['plan'] } });
  assert.deepEqual(accounts, [ME]);
  assert.equal(knows, true);
  assert.deepEqual(
    list.map(mail => [mail.id, mail.from, mail.subject, mail.file, mail.hit]),
    [
      [`${ME}:1`, 'Ada <ada@example.test>', 'Lunch?', false, false],
      [`${ME}:2`, 'Ada <ada@example.test>', 'The plan', true, true],
      [`${ME}:5`, 'Ada <ada@example.test>', 'Old and read', false, false],
    ],
  );
  const known = await act(brok, 'routine-try', { when: { known: true } });
  assert.ok(known.list.every(mail => mail.hit === false));
});

test('one email opens in full', async () => {
  const said = withoutFence(await nova.call('open_email', { id: `${ME}:2` }));
  assert.match(
    said,
    /^From: "?Ada"? <ada@example\.test>\nTo: "?Sam"? <sam@example\.test>\nDate: .+\nSubject: The plan\n\nWords of {3}The plan$/,
  );
  assert.equal(
    await nova.call('open_email', { id: 'other:1' }),
    'Error: Unknown email id. Use an id from read_email.',
  );
  assert.equal(
    await nova.call('open_email', { id: `${ME}:77` }),
    'Error: That email is no longer in the inbox.',
  );
});

test('a draft becomes a card and a change keeps its id', async () => {
  const said = await write();
  assert.match(said, /^The email is in this chat, from sam@example\.test to ada@example\.test\./);
  const first = await mailCard();
  assert.deepEqual(Object.keys(first).sort(), [
    ...['bcc', 'body', 'cc', 'fault', 'files', 'from', 'id', 'messageId'],
    ...['ref', 'rev', 'signature', 'status', 'subject', 'to'],
  ]);
  assert.match(first.messageId, /^<[\w-]{36}@example\.test>$/);
  assert.match(await nova.call('draft_email', { change: true, body: 'Hi again' }), /^The email was changed/);
  const second = await mailCard();
  assert.deepEqual(second, { ...first, body: 'Hi again', rev: 2 });
});

test('an answer threads with the email it answers', async () => {
  await nova.call('draft_email', { reply_to: `${ME}:1`, body: 'Yes' });
  const mail = await mailCard();
  assert.equal(mail.subject, 'Re: Lunch?');
  assert.match(mail.to, /ada@example\.test/);
  assert.deepEqual(mail.ref, { inReplyTo: '<1@example.test>', references: ['<1@example.test>'] });
});

test('files with secrets never go into an email', async () => {
  assert.equal(
    await write({ files: [path.join(process.env.BROK_DATA, 'config.json')] }),
    'Error: That file holds passwords or keys, so it cannot go into an email.',
  );
  assert.match(await write({ files: ['missing.txt'] }), /^Error: There is no file at .*missing\.txt\.$/);
});

test('sending waits, can be taken back, and then really goes out', async () => {
  await write();
  await press('mail-send', { body: 'Hi Ada, changed' });
  const waiting = await mailCard();
  assert.equal(waiting.status, 'wait');
  assert.equal(waiting.waitMs, 400);
  await press('mail-undo');
  assert.equal((await mailCard()).status, 'edit');
  await new Promise(resolve => setTimeout(resolve, 600));
  assert.equal(smtp.sent.length, 0);
  await press('mail-send', { cc: 'bo@example.test' });
  const sent = await statusOf('sent');
  assert.deepEqual(sent.refused, []);
  assert.equal(smtp.sent.length, 1);
  assert.equal(smtp.sent[0].from, ME);
  assert.deepEqual(smtp.sent[0].to, ['ada@example.test', 'bo@example.test']);
  assert.match(smtp.sent[0].raw, /Hi Ada, changed/);
  assert.deepEqual(await press('mail-undo'), { error: 'Too late, it is already on its way.' });
  assert.deepEqual(await press('mail-edit', { body: 'x' }), {
    error: 'This email can no longer be changed.',
  });
  await until(() => imap.added.length, 'a copy is kept in Sent');
  assert.equal(imap.added[0].box, 'Sent');
  assert.equal(imap.added[0].flags, '\\Seen');
  assert.ok(imap.added[0].raw.includes(sent.messageId));
});

test('an address that is not whole is refused before anything is sent', async () => {
  await write();
  assert.deepEqual(await press('mail-send', { to: 'ada' }), {
    error: '“ada” is not a full email address.',
  });
  assert.deepEqual(await press('mail-send', { to: '' }), { error: 'Add who it goes to first.' });
  assert.equal((await mailCard()).status, 'edit');
});

const TROUBLE = [
  ['refuses the password', 'edit', /^It was not sent\. The mail server for .* refused the password\./],
  ['refuses everybody', 'edit', /^It was not sent\. The mail server did not take it: 550 no such person/],
  ['drops at the door', 'edit', /^It was not sent\. Brok could not reach the mail server\./],
  ['drops after the letter', 'unsure', /^The connection dropped while it was going out/],
];
for (const [mode, status, fault] of TROUBLE)
  test(`a mail server that ${mode} leaves the card on ${status}, after one try`, async () => {
    await write();
    smtp.mode = mode;
    smtp.tries = 0;
    await press('mail-send');
    const mail = await until(async () => {
      const now = await mailCard();
      return now.fault && now;
    }, 'the card says what went wrong');
    assert.equal(mail.status, status);
    assert.match(mail.fault, fault);
    assert.equal(smtp.sent.length, 0);
    assert.equal(smtp.tries, 1);
    assert.ok(!mail.fault.includes('made-up-app-password'));
  });

test('an unsure email can be opened again for editing', async () => {
  await write();
  smtp.mode = 'drops after the letter';
  await press('mail-send');
  await statusOf('unsure');
  await press('mail-undo');
  assert.equal((await mailCard()).status, 'edit');
});

test('keeping puts it in Drafts and sends nothing', async () => {
  await write();
  await press('mail-keep');
  assert.equal((await mailCard()).where, 'Drafts');
  assert.equal((await mailCard()).status, 'kept');
  assert.equal(imap.added[0].box, 'Drafts');
  assert.equal(imap.added[0].flags, '\\Draft \\Seen');
  assert.equal(smtp.sent.length, 0);
});

test('files are copied from the uploads folder only', async () => {
  await write();
  const folder = path.join(process.env.BROK_DATA, 'uploads', 'nova');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'plan.txt'), 'the plan');
  await press('mail-file', { path: path.join(folder, 'plan.txt'), name: 'our/plan.txt' });
  const [file] = (await mailCard()).files;
  assert.equal(file.name, 'plan.txt');
  assert.equal(file.size, 8);
  assert.notEqual(file.path, path.join(folder, 'plan.txt'));
  assert.deepEqual(await press('mail-file', { path: '/etc/hosts' }), { error: 'Could not find that file.' });
  await press('mail-unfile', { path: file.path });
  assert.deepEqual((await mailCard()).files, []);
});

test('an account in Apple Mail goes through the notch app', async () => {
  assert.match(
    await nova.call('connect_email', { address: WORK, via: 'apple_mail' }),
    /^Error: The Brok notch app is not running/,
  );
  notch.allow();
  notch.answers['/mail'] = { body: { accounts: [] } };
  const steps = await nova.call('connect_email', { address: WORK, via: 'apple_mail' });
  assert.match(steps, /^sam@work\.test is not in Apple Mail yet\.\nTell the user these steps/);
  notch.answers['/mail'] = { body: { accounts: [{ id: 'mail-account', addresses: [WORK] }] } };
  assert.equal(
    await nova.call('connect_email', { address: WORK, via: 'apple_mail' }),
    `Connected ${WORK} through Apple Mail. Brok reads it from Mail on this Mac; nothing is stored by Brok.`,
  );
  await until(() => saved().emailAccounts?.length === 2, 'both accounts are saved');
  const { connectedAt, ...account } = saved().emailAccounts[1];
  assert.deepEqual(account, { address: WORK, provider: 'email', route: 'mail', mailId: 'mail-account' });
  const email = {
    id: 12,
    at: ago(3).toISOString(),
    unread: true,
    from: 'Bo',
    subject: 'Hi',
    snippet: 'short',
    file: false,
  };
  notch.answers['/mail'] = { body: [email, { ...email, id: 13, unread: false }] };
  const said = withoutFence(await nova.call('read_email', { account: WORK, unread_only: true }));
  assert.match(said, /^## sam@work\.test \(1 in the last 24h, 1 unread\)\n- \[sam@work\.test:m12\]/);
  assert.equal(notch.asked.at(-1).address, '/mail?account=mail-account&hours=24&limit=1000');
  assert.equal(
    await nova.call('draft_email', { to: 'ada@example.test' }),
    `Error: Say which account to draft from: ${ME}, ${WORK}`,
  );
});

test('Apple Mail that answers too late leaves the card on unsure', async () => {
  notch.answers['/mail/draft'] = { status: 500, body: { error: 'timeout' } };
  await write({ account: WORK });
  await press('mail-send');
  const unsure = await statusOf('unsure');
  assert.match(unsure.fault, /^Mail took too long to answer/);
  assert.equal(notch.asked.filter(({ address }) => address === '/mail/draft').length, 1);
  notch.answers['/mail/draft'] = { body: {} };
  await press('mail-undo');
  await press('mail-send');
  assert.deepEqual((await statusOf('sent')).refused, []);
  const { body } = notch.asked.at(-1);
  assert.deepEqual(body, {
    from: WORK,
    to: 'ada@example.test',
    cc: '',
    bcc: '',
    subject: 'Hello',
    body: 'Hi Ada',
    files: [],
    send: true,
  });
});

test('an account that is taken away is forgotten with its password', async () => {
  const keys = () => fs.readFileSync(process.env.BROK_KEYS_FILE, 'utf8');
  assert.ok(keys().includes(`Brok Mail/${ME}`));
  assert.equal(
    await nova.call('disconnect_email', { address: ME }),
    `Disconnected ${ME} and removed its password from the Keychain.`,
  );
  assert.ok(!keys().includes(`Brok Mail/${ME}`));
  assert.equal(await nova.call('disconnect_email', { address: ME }), `${ME} was not connected.`);
});

test('no password was written to the log', () => {
  assert.ok(!brok.problems.join('').includes('made-up-app-password'));
});
