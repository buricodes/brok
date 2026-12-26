import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf, withoutFence } from '../helpers/bot-tools.mjs';
import { makeCertificate, startImap, startSmtp } from '../helpers/fake-mail.mjs';
import { until } from '../helpers/talk.mjs';

const [BROK_PORT, IMAP_PORT, SMTP_PORT] = [9870, 9872, 9873];
const ME = 'sam@example.test';
const WORK = 'sam@work.test';
const HOUR = 3600_000;
const onMac = { skip: process.platform === 'darwin' ? false : 'Reads the PDF with macOS' };

function pdfSaying(words) {
  const text = `BT /F1 18 Tf 40 100 Td (${words}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let file = '%PDF-1.4\n';
  const places = objects.map((object, index) => {
    const place = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(place).padStart(10, '0')} 00000 n \n`;
  });
  return `${file}xref\n0 6\n0000000000 65535 f \n${places.join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${file.length}\n%%EOF`;
}

function letter(uid, subject, { text = '', files = [], from = 'Bakery Hug <hug@bakery.test>' } = {}) {
  const parts = files.map(
    ([name, content]) =>
      `--cut\r\nContent-Type: application/octet-stream; name="${name}"\r\nContent-Disposition: attachment; filename="${name}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(content).toString('base64')}\r\n`,
  );
  const date = new Date(Date.now() - uid * HOUR);
  const [, name, address] = /^(.*) <(.*)>$/.exec(from);
  return {
    uid,
    id: `<${uid}@bakery.test>`,
    subject,
    from: { name, address },
    to: [{ name: 'Sam', address: ME }],
    date,
    file: files.length > 0,
    raw: `From: ${from}\r\nTo: ${ME}\r\nSubject: ${subject}\r\nMessage-ID: <${uid}@bakery.test>\r\nDate: ${date.toUTCString()}\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="cut"\r\n\r\n--cut\r\nContent-Type: text/plain\r\n\r\n${text}\r\n${parts.join('')}--cut--\r\n`,
  };
}

let brok;
let imap;
let smtp;
let nova;

before(async () => {
  const certificate = makeCertificate();
  [imap, smtp] = await Promise.all([startImap(IMAP_PORT, certificate), startSmtp(SMTP_PORT)]);
  const account = { provider: 'email', route: 'imap', host: '127.0.0.1', port: IMAP_PORT, connectedAt: 1 };
  brok = await startBrok(
    BROK_PORT,
    {
      ...structuredClone(TEAM),
      emailAccounts: [
        { ...account, address: ME, signature: 'Sam Keller\nCafé Linde' },
        { ...account, address: WORK },
      ],
    },
    {
      BROK_CLAUDE: FAKE_CLAUDE,
      BROK_MAIL_WAIT: '200',
      BROK_SMTP: `127.0.0.1:${SMTP_PORT}`,
      BROK_NOTCH_URL: 'http://127.0.0.1:1',
      NODE_EXTRA_CA_CERTS: certificate.file,
    },
  );
  const keys = Object.fromEntries(
    [ME, WORK].map(address => [`Brok Mail/${address}`, 'made-up-app-password']),
  );
  fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify(keys));
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  imap?.close();
  smtp?.close();
});
beforeEach(() => {
  smtp.sent.length = 0;
  imap.added.length = 0;
  imap.searches.length = 0;
  imap.boxes.INBOX = [
    letter(30, 'Invoice 2291', {
      text: 'Your invoice is attached.',
      files: [['../../bill 2291.pdf', pdfSaying("Total CHF 1'412.50 by 30 December")]],
    }),
    letter(20, 'Lunch', { text: 'See you at noon' }),
    letter(10, 'Internet, December', { text: 'invoice: EUR 88 for December' }),
  ];
  imap.boxes.Junk = [
    letter(40, 'You have won', { from: 'Prize <win@prize.test>' }),
    letter(12, 'Your table request', { from: 'Lena Brandt <lena@friends.test>', text: 'Can we come?' }),
    letter(11, 'Free phone', { from: 'Prize <win@prize.test>' }),
  ];
});

const mailCard = async () => (await lastCard(brok, 'nova', 'mail-card')).message.mail;
const write = more =>
  nova.call('draft_email', {
    account: ME,
    to: 'ada@example.test',
    subject: 'Hello',
    body: 'Hi Ada',
    ...more,
  });
const press = async (name, more = {}) =>
  act(brok, name, { agentId: 'nova', id: (await mailCard()).id, ...more });
const sent = () => until(() => smtp.sent.length, 'it went out');

test('people in Bcc get the email and nobody can read who they are', async () => {
  await write({ bcc: 'secret@example.test' });
  await press('mail-send');
  await sent();
  assert.deepEqual(smtp.sent[0].to, ['ada@example.test', 'secret@example.test']);
  assert.ok(!smtp.sent[0].raw.includes('secret@example.test'));
});

test('a draft keeps its Bcc, and a wrong one is refused before sending', async () => {
  await write({ bcc: 'secret@example.test' });
  await press('mail-keep');
  assert.match(imap.added[0].raw, /^Bcc: secret@example\.test/m);
  await write();
  assert.deepEqual(await press('mail-send', { bcc: 'nobody' }), {
    error: '“nobody” is not a full email address.',
  });
});

test('the signature goes under the text once, even when the Bot signed already', async () => {
  await write({ body: 'Hi Ada\n\nBest,\nSam Keller' });
  assert.equal((await mailCard()).body, 'Hi Ada\n\nBest,');
  await press('mail-send');
  await sent();
  const raw = smtp.sent[0].raw.replace(/=C3=A9/g, 'é');
  assert.equal(raw.match(/Sam Keller/g).length, 1);
  assert.match(raw, /Best,\n\nSam Keller\nCafé Linde/);
});

test('another address brings its own signature, and a new one is remembered', async () => {
  await write();
  await press('mail-from', { from: WORK, body: 'Typed' });
  const moved = await mailCard();
  assert.deepEqual([moved.from, moved.signature, moved.body, moved.rev], [WORK, '', 'Typed', 2]);
  await press('mail-edit', { signature: 'S. K.' });
  await until(() => saved().emailAccounts[1].signature === 'S. K.', 'the signature is saved');
  assert.match((await press('mail-from', { from: 'x@y.test' })).error, /is not connected any more/);
  assert.deepEqual(await act(brok, 'mail-accounts'), { addresses: [ME, WORK] });
});

test('an old or second card never wipes the remembered signature', async () => {
  const signature = () => saved().emailAccounts[0].signature;
  const before = signature();
  await write({ body: 'One' });
  const { id } = await mailCard();
  await act(brok, 'mail-edit', { agentId: 'nova', id, signature: before, body: 'Two' });
  await act(brok, 'mail-edit', { agentId: 'nova', id, signature: 'Sam K.' });
  await write({ body: 'Three' });
  await until(() => signature() === 'Sam K.', 'the new one is kept');
  await act(brok, 'mail-edit', { agentId: 'nova', id, signature: 'Sam K.', body: 'Four' });
  assert.equal(signature(), 'Sam K.');
  await act(brok, 'mail-edit', { agentId: 'nova', id, signature: before });
});

test('words written before the email changed never go over the new ones', async () => {
  await write();
  const old = { rev: 1, body: 'Old words', signature: 'Old' };
  await press('mail-from', { rev: 1, from: WORK });
  const { body, messageId } = await mailCard();
  assert.match(messageId, /@work\.test>$/);
  await press('mail-edit', old);
  assert.deepEqual([(await mailCard()).body, saved().emailAccounts[1].signature !== 'Old'], [body, true]);
  assert.match((await press('mail-send', old)).error, /changed in the meantime/);
  assert.equal((await mailCard()).status, 'edit');
});

test('a change by the Bot is not signed twice', async () => {
  await write();
  await nova.call('draft_email', { change: true, body: 'Shorter\n\nSam Keller' });
  assert.equal((await mailCard()).body, 'Shorter');
});

test('looking for bills searches words, days and files, and reads the PDF', onMac, async () => {
  const said = withoutFence(
    await nova.call('read_email', {
      account: ME,
      since: '2026-01-01',
      find: ['invoice', 'bill'],
      with_files: true,
    }),
  );
  assert.match(said, /\[sam@example\.test:30\] .*\(has files\) from Bakery Hug/);
  assert.ok(!said.includes('Lunch') && !said.includes('Internet'));
  assert.match(imap.searches[0], /OR TEXT invoice TEXT bill/i);
  const opened = withoutFence(await nova.call('open_email', { id: `${ME}:30` }));
  assert.match(opened, /Attachments: bill 2291\.pdf/);
  assert.match(opened, /Text of bill 2291\.pdf:\nTotal CHF 1.412\.50/);
  assert.match(await nova.call('read_email', { since: 'soon' }), /since must be a date/);
});

test('files of an email land in the folder of the Bot, whatever they are called', async () => {
  const said = await nova.call('save_email_files', { id: `${ME}:30` });
  const file = path.join(process.env.BROK_DATA, 'bots', 'nova', 'email-files', 'bill 2291.pdf');
  assert.ok(said.includes(file));
  assert.ok(fs.readFileSync(file, 'latin1').startsWith('%PDF'));
  assert.match(await nova.call('save_email_files', { id: `${ME}:20` }), /holds no files/);
});

const BILLS = [
  { id: `${ME}:10`, sender: 'Alpenet', what: 'Internet', amount: 88, currency: 'eur', due: '2027-01-02' },
  {
    id: `${ME}:30`,
    sender: 'Bakery Hug',
    what: 'Invoice 2291',
    amount: 1412.5,
    currency: 'CHF',
    due: '2026-12-30',
  },
];

test('bills come in the order they are due, with their files', onMac, async () => {
  const said = await nova.call('show_bills', { title: 'Two bills', bills: BILLS });
  assert.ok(!said.includes('not found'));
  const { bills } = (await lastCard(brok, 'nova', 'bills-card')).message;
  assert.deepEqual(
    bills.list.map(({ sender, amount, currency, file, isUnproven }) => [
      sender,
      amount,
      currency,
      !!file,
      isUnproven,
    ]),
    [
      ['Bakery Hug', 1412.5, 'CHF', true, undefined],
      ['Alpenet', 88, 'EUR', false, undefined],
    ],
  );
  assert.equal(bills.list[0].address, 'hug@bakery.test');
});

test('an amount that is not in the email is marked', async () => {
  const said = await nova.call('show_bills', { title: 'One', bills: [{ ...BILLS[0], amount: 99 }] });
  assert.match(said, /not found in the email.*Internet \(99\)/);
  assert.equal((await lastCard(brok, 'nova', 'bills-card')).message.bills.list[0].isUnproven, true);
  assert.match(
    await nova.call('show_bills', { title: 'One', bills: [{ ...BILLS[0], amount: 'lots' }] }),
    /needs an amount as a plain number/,
  );
});

test('forwarding writes the email, and the next time it knows who gets it', async () => {
  await nova.call('show_bills', { title: 'Two bills', bills: BILLS });
  const { id } = await lastCard(brok, 'nova', 'bills-card');
  const forward = () => act(brok, 'bills-forward', { agentId: 'nova', id });
  await forward();
  const mail = await mailCard();
  assert.deepEqual(
    [mail.to, mail.subject, mail.files.map(file => file.name)],
    ['', 'Two bills', ['bill 2291.pdf']],
  );
  assert.match(mail.body, /Bakery Hug, Invoice 2291: CHF 1,412\.50, pay by 30 December/);
  assert.deepEqual(await press('mail-send'), { error: 'Add who it goes to first.' });
  await press('mail-send', { to: 'books@accountant.test' });
  await sent();
  await until(async () => (await mailCard()).status === 'sent', 'the card says sent');
  await forward();
  assert.equal((await mailCard()).to, 'books@accountant.test');
});

test('a decimal point is never overlooked when an amount is checked', async () => {
  const proven = async (text, amount) => {
    imap.boxes.INBOX = [letter(10, 'Bill', { text })];
    await nova.call('show_bills', { title: 'One', bills: [{ ...BILLS[0], amount, due: '2026-02-30' }] });
    const [bill] = (await lastCard(brok, 'nova', 'bills-card')).message.bills.list;
    assert.equal(bill.due, undefined);
    return !bill.isUnproven;
  };
  assert.equal(await proven('Total CHF 412.50', 41250), false);
  assert.equal(await proven('Total CHF 412.50', 412.5), true);
  assert.equal(await proven('Total 1.412,50 EUR', 1412.5), true);
  assert.equal(await proven('Total CHF 1,284.-', 1284), true);
  assert.equal(await proven('Total CHF 1 284.5', 1284.5), true);
});

test('a PDF shown inside the email counts as a file, a logo does not', async () => {
  const inline = letter(30, 'Inline', { files: [['bill.pdf', 'x']] });
  inline.raw = inline.raw.replace('attachment;', 'inline;');
  imap.boxes.INBOX = [inline];
  assert.match(withoutFence(await nova.call('open_email', { id: `${ME}:30` })), /Attachments: bill\.pdf/);
  inline.raw = inline.raw
    .replace('application/octet-stream', 'image/png')
    .replace('Content-Disposition: inline', 'Content-ID: <logo>\r\nContent-Disposition: inline');
  assert.ok(!withoutFence(await nova.call('open_email', { id: `${ME}:30` })).includes('bill.pdf'));
});

const spamCard = () => lastCard(brok, 'nova', 'spam-card');
const showLena = () =>
  nova.call('show_real_spam', { real: [{ id: `${ME}:spam-12`, why: 'You wrote to Lena in October.' }] });

test('real emails in spam are shown, moved and put back', async () => {
  const spam = withoutFence(await nova.call('read_email', { account: ME, folder: 'spam', hours: 720 }));
  assert.match(spam, /^## spam of sam@example\.test \(3 in/);
  assert.match(withoutFence(await nova.call('open_email', { id: `${ME}:spam-12` })), /Can we come\?/);
  await showLena();
  const { id, message } = await spamCard();
  const own = message.spam.lines.filter(({ email }) => !email?.startsWith(WORK));
  assert.deepEqual(
    own.filter(({ email }) => email),
    [{ subject: 'Your table request', email: `${ME}:spam-12` }],
  );
  assert.deepEqual([message.spam.real[0].sender, message.spam.real[0].place], ['Lena Brandt', 'spam']);
  const move = place => act(brok, 'spam-move', { agentId: 'nova', id, emails: [`${ME}:spam-12`], place });
  await move('inbox');
  assert.equal((await spamCard()).message.spam.real[0].place, 'inbox');
  assert.ok(imap.boxes.INBOX.some(mail => mail.subject === 'Your table request'));
  assert.equal(imap.boxes.Junk.length, 2);
  await move('inbox');
  await move('spam');
  assert.equal(imap.boxes.Junk.length, 3);
  imap.boxes.Junk = [];
  assert.match((await move('inbox')).error, /is not there any more/);
  assert.equal((await spamCard()).message.spam.real[0].place, 'spam');
});

test('only the very same email is moved, never one that looks alike', async () => {
  imap.boxes.Junk[1].id = '<b@x>';
  imap.boxes.Junk[2].id = '<bb@x>';
  imap.loose = true;
  await showLena();
  const { id } = await spamCard();
  await act(brok, 'spam-move', { agentId: 'nova', id, emails: [`${ME}:spam-12`], place: 'inbox' });
  imap.loose = false;
  assert.deepEqual(
    imap.boxes.Junk.map(({ subject }) => subject),
    ['You have won', 'Free phone'],
  );
});

test('looking every Monday is made once, and a no is remembered', async () => {
  await showLena();
  const answer = async isWanted =>
    act(brok, 'spam-weekly', { agentId: 'nova', id: (await spamCard()).id, isWanted });
  await answer(false);
  assert.equal((await spamCard()).message.spam.weekly, 'no');
  await showLena();
  assert.equal((await spamCard()).message.spam.weekly, 'already');
  await answer(true);
  assert.deepEqual(
    Object.values(saved().routines ?? {}).filter(({ name }) => /spam/.test(name)),
    [],
  );
});

test('an email that is not in spam cannot be shown as found there', async () => {
  assert.match(
    await nova.call('show_real_spam', { real: [{ id: `${ME}:30`, why: 'x' }] }),
    /is not in the spam folder/,
  );
  assert.match(await nova.call('show_real_spam', { real: [] }), /Nothing to show/);
});
