import { db, save, now } from './store.mjs';
import * as Transcript from './transcript.mjs';
import * as Files from './files.mjs';
import * as Keys from './keys.mjs';
import * as Models from './models.mjs';
import { parseReset } from './usageweek.mjs';

const GRACE_MS = Number(process.env.BROK_LATER_GRACE) || 45_000;
const TICK_MS = Number(process.env.BROK_LATER_TICK) || 15_000;
let engine = null;
export const use = e => {
  engine = e;
};
const list = () => (db.later ??= {});
const body = r => r.body || r;

export function unanswered(id) {
  const asked = [];
  const files = [];
  for (const r of [...(db.transcripts[id] ?? [])].reverse()) {
    const b = body(r);
    if (b.kind === 'message' && b.role === 'user' && !b.fromAgent) asked.unshift(b.content);
    else if (b.kind === 'user-attachment') {
      if (b.file_path) files.unshift(b.file_path);
    } else if ((asked.length || files.length) && b.kind !== 'notice') break;
  }
  const said = asked.filter(Boolean).join('\n\n').slice(-8000);
  return said || files.length ? said + Files.attachedNote(files) : '';
}
export function resend(id, why) {
  const asked = unanswered(id);
  if (!asked) return { error: 'There is nothing to try again' };
  engine.sendUserMessage(
    id,
    `[Brok system] ${why} Carry on with what they asked, without repeating steps that already finished. If a later message changes an earlier one, follow the later one. What they asked:\n\n${asked}`,
  );
  return { ok: true };
}

export function about(id, message, routine) {
  const resetAt = parseReset(message);
  if (!resetAt || resetAt < now() || routine) return {};
  return { limit: { resetAt, key: !!Keys.read('anthropic'), later: !!list()[id] } };
}
export function noted(id, row) {
  const l = list()[id];
  if (l && row?.entryId) {
    l.row = row.entryId;
    l.at = body(row).limit?.resetAt || l.at;
    save();
  }
}

const mark = (id, rowId, x) => {
  const row = Transcript.find(id, rowId);
  if (row?.body.limit) Transcript.update(id, row, { limit: { ...row.body.limit, ...x } });
};
const answeredSince = (id, rowId) => {
  const all = db.transcripts[id] ?? [];
  const at = all.findIndex(r => r.entryId === rowId);
  return (
    at < 0 ||
    all.slice(at + 1).some(r => {
      const b = body(r);
      return (
        (b.kind === 'message' && b.role !== 'user') || b.kind === 'send-message' || b.kind === 'tool-call'
      );
    })
  );
};

function tick() {
  for (const [id, l] of Object.entries(list())) {
    if (!db.agents[id] || answeredSince(id, l.row)) {
      delete list()[id];
      mark(id, l.row, { later: false });
      save();
      continue;
    }
    if (now() < l.at + GRACE_MS || engine.runningIds().includes(id)) continue;
    delete list()[id];
    save();
    mark(id, l.row, { later: false, sentAt: now() });
    resend(
      id,
      'You stopped because the usage limit was reached. It is back now, and the user asked for their message to be sent again at this moment.',
    );
  }
}
setInterval(tick, TICK_MS).unref();

export const OPS = {
  'limit-send': x => {
    const id = String(x.agentId || '');
    const rowId = String(x.rowId || '');
    const row = db.agents[id] && Transcript.find(id, rowId);
    const limit = row?.body.limit;
    if (!limit) throw new Error('That message is no longer waiting');
    if (x.how === 'cancel') {
      delete list()[id];
      save();
      mark(id, rowId, { later: false });
      return { ok: true };
    }
    if (engine.runningIds().includes(id)) throw new Error('It is already working');
    if (answeredSince(id, rowId)) throw new Error('That message has been answered already');
    if (x.how === 'later') {
      list()[id] = { at: limit.resetAt, row: rowId };
      save();
      mark(id, rowId, { later: true });
      return { ok: true };
    }
    if (x.how !== 'key') throw new Error('Unknown choice');
    Models.useKeyOnce(id);
    delete list()[id];
    save();
    mark(id, rowId, { later: false, sentAt: now(), byKey: true });
    return resend(
      id,
      'You stopped because the usage limit was reached. The user chose to go on with their own key.',
    );
  },
};
