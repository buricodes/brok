const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHAT_DB = path.join(os.homedir(), 'Library/Messages/chat.db');
const AB_ROOT = path.join(os.homedir(), 'Library/Application Support/AddressBook');
const APPLE_EPOCH_MS = 978307200000;

let contacts = null;
let contactsAt = 0;

const digits = s =>
  String(s || '')
    .replace(/\D/g, '')
    .slice(-10);
const key = id => (String(id).includes('@') ? String(id).toLowerCase() : digits(id));

function addressBooks() {
  const found = [];
  const main = path.join(AB_ROOT, 'AddressBook-v22.abcddb');
  if (fs.existsSync(main)) found.push(main);
  try {
    for (const d of fs.readdirSync(path.join(AB_ROOT, 'Sources'))) {
      const f = path.join(AB_ROOT, 'Sources', d, 'AddressBook-v22.abcddb');
      if (fs.existsSync(f)) found.push(f);
    }
  } catch {}
  return found;
}

function loadContacts() {
  if (contacts && Date.now() - contactsAt < 10 * 60_000) return contacts;
  const map = new Map();
  for (const file of addressBooks()) {
    let db;
    try {
      db = new DatabaseSync(file, { readOnly: true });
      const name = r => [r.ZFIRSTNAME, r.ZLASTNAME].filter(Boolean).join(' ') || r.ZORGANIZATION || '';
      for (const r of db
        .prepare(
          'SELECT r.ZFIRSTNAME, r.ZLASTNAME, r.ZORGANIZATION, p.ZFULLNUMBER AS v FROM ZABCDRECORD r JOIN ZABCDPHONENUMBER p ON p.ZOWNER = r.Z_PK',
        )
        .all())
        if (name(r)) map.set(digits(r.v), name(r));
      for (const r of db
        .prepare(
          'SELECT r.ZFIRSTNAME, r.ZLASTNAME, r.ZORGANIZATION, e.ZADDRESS AS v FROM ZABCDRECORD r JOIN ZABCDEMAILADDRESS e ON e.ZOWNER = r.Z_PK',
        )
        .all())
        if (name(r)) map.set(String(r.v).toLowerCase(), name(r));
    } catch {
    } finally {
      try {
        db && db.close();
      } catch {}
    }
  }
  contacts = map;
  contactsAt = Date.now();
  return map;
}

function bodyText(blob) {
  if (!blob) return '';
  const buf = Buffer.from(blob);
  const at = buf.indexOf('NSString');
  if (at < 0) return '';
  let i = at + 'NSString'.length + 5;
  let len = buf[i++];
  if (len === 0x81) {
    len = buf.readUInt16LE(i);
    i += 2;
  } else if (len === 0x82) {
    len = buf.readUIntLE(i, 3);
    i += 3;
  }
  return buf.subarray(i, i + len).toString('utf8');
}

function canRead() {
  try {
    new DatabaseSync(CHAT_DB, { readOnly: true }).close();
    return true;
  } catch {
    return false;
  }
}

function recent(hours) {
  const since = BigInt(Date.now() - hours * 3600_000 - APPLE_EPOCH_MS) * 1000000n;
  const db = new DatabaseSync(CHAT_DB, { readOnly: true });
  try {
    const rows = db
      .prepare(
        `
      SELECT m.text, m.attributedBody AS body, m.is_from_me AS mine, m.is_read AS read, m.date / 1000000 AS ms,
             h.id AS handle, c.ROWID AS chat, c.display_name AS title, c.chat_identifier AS ident
      FROM message m
      LEFT JOIN handle h ON h.ROWID = m.handle_id
      LEFT JOIN chat_message_join j ON j.message_id = m.ROWID
      LEFT JOIN chat c ON c.ROWID = j.chat_id
      WHERE m.date > ? AND m.associated_message_type = 0
      ORDER BY m.date ASC LIMIT 1500`,
      )
      .all(since);
    const book = loadContacts();
    const who = id => (id ? book.get(key(id)) || String(id) : 'unknown');
    const chats = new Map();
    for (const r of rows) {
      const text = (r.text || bodyText(r.body)).replace(/￼/g, '[attachment]').trim();
      if (!text) continue;
      const id = r.chat ?? r.handle;
      if (!chats.has(id))
        chats.set(id, { chat: r.title || who(r.ident || r.handle), unread: 0, messages: [] });
      const c = chats.get(id);
      if (!r.mine && !r.read) c.unread++;
      c.messages.push({
        from: r.mine ? 'me' : who(r.handle),
        text: text.slice(0, 600),
        at: new Date(Number(r.ms) + APPLE_EPOCH_MS).toISOString(),
      });
    }
    return [...chats.values()]
      .map(c => ({ ...c, messages: c.messages.slice(-15) }))
      .sort((a, b) => (a.messages.at(-1).at < b.messages.at(-1).at ? 1 : -1));
  } finally {
    db.close();
  }
}

function stats() {
  const db = new DatabaseSync(CHAT_DB, { readOnly: true });
  try {
    const r = db.prepare('SELECT count(*) AS total, max(date) / 1000000 AS ms FROM message').get();
    return {
      total: Number(r.total),
      newest: r.ms ? new Date(Number(r.ms) + APPLE_EPOCH_MS).toISOString() : null,
    };
  } finally {
    db.close();
  }
}

module.exports = { canRead, recent, stats };
