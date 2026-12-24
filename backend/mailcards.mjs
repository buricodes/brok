import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, save, now, rid } from './store.mjs';
import * as Platform from './platform.mjs';
import * as Transcript from './transcript.mjs';
import * as Files from './files.mjs';
import * as Email from './email.mjs';

const WAIT = Number(process.env.BROK_MAIL_WAIT) || 10_000;
const MAX = 20e6;
const BOX = path.join(Files.UPLOADS, 'mail');
const timers = new Map();
const busy = new Set();
let tell = () => {};
export const setTell = fn => {
  tell = fn;
};

function need(agentId, id) {
  const row = Transcript.find(String(agentId), String(id));
  const m = row?.body.message;
  if (m?.type !== 'mail-card') throw new Error('That email is not in this chat any more.');
  return { row, mail: m.mail };
}
const put = (agentId, row, patch) =>
  Transcript.update(agentId, row, {
    message: { type: 'mail-card', mail: { ...row.body.message.mail, ...patch } },
  }).body.message.mail;
const openCard = agentId =>
  (db.transcripts[agentId] || []).findLast(
    r => r.body.message?.type === 'mail-card' && r.body.message.mail.status === 'edit',
  );

const inside = (file, dir) => file === dir || file.startsWith(dir + path.sep);
function take(id, from, name) {
  const st = fs.statSync(from, { throwIfNoEntry: false });
  if (!st?.isFile()) throw new Error(`There is no file at ${from}.`);
  const dir = path.join(BOX, id, crypto.randomBytes(4).toString('hex'));
  const file = path.join(dir, path.basename(name || from).replace(/[\0/]/g, '_'));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.copyFileSync(from, file);
  return { path: file, name: path.basename(file), size: st.size };
}
const room = files => {
  if (files.length > 20) throw new Error('That is more than 20 files.');
  if (files.reduce((n, f) => n + f.size, 0) > MAX)
    throw new Error(
      'Together the files are over 20 MB, which most mail servers refuse. Send a link instead.',
    );
  return files;
};

export async function propose(agentId, x) {
  const { touchesSecret } = await import('./approvals.mjs');
  const list = [].concat(x.files || []).map(String);
  const paths = list.map(f => {
    const abs = path.resolve(path.join(Platform.DATA, 'bots', agentId), f.replace(/^~(?=\/)/, Platform.HOME));
    if (touchesSecret(agentId, 'Read', { file_path: abs }))
      throw new Error('That file holds passwords or keys, so it cannot go into an email.');
    return abs;
  });
  const old = x.change ? openCard(agentId) : null;
  const was = old?.body.message.mail;
  if (x.change && !old)
    throw new Error('There is no open email in this chat to change. Leave change out to write a new one.');
  const base = was
    ? {
        ...was,
        ...Object.fromEntries(
          ['to', 'cc', 'subject', 'body'].filter(k => x[k] !== undefined).map(k => [k, String(x[k])]),
        ),
      }
    : await Email.prepare(x);
  const id = was?.id || rid('mail_');
  const files = paths.length || !was ? room(paths.map(p => take(id, p))) : was.files;
  const mail = {
    ...base,
    id,
    files,
    status: 'edit',
    fault: '',
    messageId: was?.messageId || `<${crypto.randomUUID()}@${base.from.split('@')[1]}>`,
    rev: (was?.rev || 0) + 1,
  };
  if (old) put(agentId, old, mail);
  else Transcript.append(agentId, { id, kind: 'send-message', message: { type: 'mail-card', mail } });
  return `The email ${was ? 'was changed' : 'is'} in this chat, from ${mail.from} to ${mail.to}. The user can edit it, send it, or keep it in their Drafts. Nothing is sent until they press Send, so do not say it was sent. Do not repeat the text in your reply. If they ask for changes, call draft_email again with change set to true.`;
}

const FIELDS = { to: 2000, cc: 2000, subject: 500, body: 200_000 };
function edit(mail, x) {
  for (const [k, n] of Object.entries(FIELDS)) if (typeof x[k] === 'string') mail[k] = x[k].slice(0, n);
}
const editable = m => {
  if (m.status !== 'edit') throw new Error('This email can no longer be changed.');
};
const spoken = m => `the email to ${m.to} (“${m.subject || 'no subject'}”)`;

async function go(agentId, id) {
  timers.delete(id);
  const { row, mail } = need(agentId, id);
  if (mail.status !== 'wait') return;
  busy.add(id);
  put(agentId, row, { status: 'sending' });
  try {
    const r = await Email.sendNow(mail);
    put(agentId, row, { status: 'sent', sentAt: now(), refused: r.refused });
    tell(agentId, `the user sent ${spoken(mail)}. What went out:\n${mail.body.slice(0, 4000)}`);
  } catch (e) {
    if (e instanceof Email.Unsure) put(agentId, row, { status: 'unsure', fault: e.message });
    else put(agentId, row, { status: 'edit', fault: `It was not sent. ${e.message}` });
  } finally {
    busy.delete(id);
  }
}

export const OPS = {
  'mail-edit': x => {
    const { mail } = need(x.agentId, x.id);
    editable(mail);
    edit(mail, x);
    save();
    return { ok: true };
  },
  'mail-ask': x => {
    const { mail } = need(x.agentId, x.id);
    editable(mail);
    edit(mail, x);
    save();
    tell(
      String(x.agentId),
      `the user wants the open email changed (draft_email with change set to true). It now reads:\nTo: ${mail.to}\n${mail.cc ? `Cc: ${mail.cc}\n` : ''}Subject: ${mail.subject}\n\n${mail.body.slice(0, 4000)}`,
    );
    return { ok: true };
  },
  'mail-send': x => {
    const { row, mail } = need(x.agentId, x.id);
    editable(mail);
    edit(mail, x);
    Email.people(mail.to, true);
    Email.people(mail.cc);
    room(mail.files);
    put(x.agentId, row, { status: 'wait', fault: '', sendAt: now() + WAIT, waitMs: WAIT });
    timers.set(
      mail.id,
      setTimeout(() => go(String(x.agentId), mail.id), WAIT),
    );
  },
  'mail-undo': x => {
    const { row, mail } = need(x.agentId, x.id);
    if (mail.status === 'unsure') return void put(x.agentId, row, { status: 'edit', fault: '' });
    if (mail.status !== 'wait') throw new Error('Too late, it is already on its way.');
    clearTimeout(timers.get(mail.id));
    timers.delete(mail.id);
    put(x.agentId, row, { status: 'edit', fault: '' });
  },
  'mail-keep': async x => {
    const { row, mail } = need(x.agentId, x.id);
    editable(mail);
    edit(mail, x);
    if (busy.has(mail.id)) return;
    busy.add(mail.id);
    put(x.agentId, row, { status: 'keeping', fault: '' });
    try {
      const r = await Email.keep(mail);
      put(x.agentId, row, { status: 'kept', where: r.where });
      tell(String(x.agentId), `the user kept ${spoken(mail)} in their Drafts. It was not sent.`);
    } catch (e) {
      put(x.agentId, row, { status: 'edit', fault: `It could not be kept in Drafts. ${e.message}` });
    } finally {
      busy.delete(mail.id);
    }
  },
  'mail-file': x => {
    const { row, mail } = need(x.agentId, x.id);
    editable(mail);
    edit(mail, x);
    const from = path.resolve(String(x.path || ''));
    if (!inside(from, Files.UPLOADS)) throw new Error('Could not find that file.');
    put(x.agentId, row, { files: room([...mail.files, take(mail.id, from, x.name)]) });
  },
  'mail-unfile': x => {
    const { row, mail } = need(x.agentId, x.id);
    editable(mail);
    edit(mail, x);
    put(x.agentId, row, { files: mail.files.filter(f => f.path !== x.path) });
  },
};

for (const [agentId, rows] of Object.entries(db.transcripts || {}))
  for (const row of rows) {
    const m = row.body.message;
    if (m?.type !== 'mail-card') continue;
    if (m.mail.status === 'wait')
      put(agentId, row, { status: 'edit', fault: 'Brok was closed before it went out, so it was not sent.' });
    else if (m.mail.status === 'keeping')
      put(agentId, row, {
        status: 'edit',
        fault: 'Brok was closed while it was being saved. Look in your Drafts before you save it again.',
      });
    else if (m.mail.status === 'sending')
      put(agentId, row, {
        status: 'unsure',
        fault: 'Brok was closed while it was going out. Look in your Sent folder before you send it again.',
      });
  }
