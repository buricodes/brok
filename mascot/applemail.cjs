const { DatabaseSync } = require('node:sqlite');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MAIL = path.join(os.homedir(), 'Library/Mail');
const ACCOUNTS_DB = path.join(os.homedir(), 'Library/Accounts/Accounts4.sqlite');

function root() {
  const v = fs
    .readdirSync(MAIL)
    .filter(d => /^V\d+$/.test(d))
    .sort((a, b) => b.slice(1) - a.slice(1))[0];
  return v ? path.join(MAIL, v) : null;
}

function access() {
  try {
    return root() && fs.existsSync(path.join(root(), 'MailData/Envelope Index')) ? 'ok' : 'none';
  } catch (e) {
    return e.code === 'ENOENT' ? 'none' : 'denied';
  }
}

const index = () => new DatabaseSync(path.join(root(), 'MailData/Envelope Index'), { readOnly: true });

function mailbox(url) {
  try {
    const u = new URL(url);
    return { account: u.host || u.username, path: decodeURIComponent(u.pathname.replace(/^\//, '')) };
  } catch {
    return { account: '', path: '' };
  }
}

function systemAccounts() {
  const out = new Map();
  try {
    const db = new DatabaseSync(ACCOUNTS_DB, { readOnly: true });
    try {
      for (const r of db
        .prepare(
          'SELECT a.ZIDENTIFIER AS id, a.ZUSERNAME AS user, a.ZACCOUNTDESCRIPTION AS label, p.ZUSERNAME AS puser, p.ZACCOUNTDESCRIPTION AS plabel FROM ZACCOUNT a LEFT JOIN ZACCOUNT p ON p.Z_PK = a.ZPARENTACCOUNT',
        )
        .all()) {
        const mails = [r.user, r.puser, r.label, r.plabel]
          .map(s => String(s || '').toLowerCase())
          .filter(s => s.includes('@'));
        out.set(r.id, { label: r.label || r.plabel || '', addresses: mails });
      }
    } finally {
      db.close();
    }
  } catch {}
  return out;
}

function accounts() {
  const sys = systemAccounts();
  const db = index();
  try {
    const found = new Map();
    for (const r of db
      .prepare("SELECT ROWID AS id, url FROM mailboxes WHERE url LIKE '%/INBOX' OR url LIKE '%/Inbox'")
      .all()) {
      const id = mailbox(r.url).account;
      if (!id) continue;
      if (!found.has(id))
        found.set(id, {
          id,
          label: sys.get(id)?.label || '',
          addresses: new Set(sys.get(id)?.addresses || []),
          boxes: [],
        });
      found.get(id).boxes.push(r.id);
    }
    for (const a of found.values()) {
      const rows = db
        .prepare(
          `SELECT lower(ad.address) AS address, count(*) AS n FROM recipients rc JOIN addresses ad ON ad.ROWID = rc.address
        JOIN messages m ON m.ROWID = rc.message WHERE m.mailbox IN (${a.boxes.map(() => '?').join(',')}) GROUP BY 1 ORDER BY n DESC LIMIT 3`,
        )
        .all(...a.boxes);
      for (const r of rows) if (r.address && r.n >= 3) a.addresses.add(r.address);
    }
    return [...found.values()].map(({ boxes, ...a }) => ({ ...a, addresses: [...a.addresses] }));
  } finally {
    db.close();
  }
}

function recent({ account, hours, limit }) {
  const since = Math.floor((Date.now() - hours * 3600_000) / 1000);
  const db = index();
  try {
    const rows = db
      .prepare(
        `
      SELECT m.ROWID AS id, m.date_received AS t, m.read AS read, a.address AS address, a.comment AS name, s.subject AS subject, su.summary AS summary, mb.url AS url
      FROM messages m
      JOIN mailboxes mb ON mb.ROWID = m.mailbox
      LEFT JOIN addresses a ON a.ROWID = m.sender
      LEFT JOIN subjects s ON s.ROWID = m.subject
      LEFT JOIN summaries su ON su.ROWID = m.summary
      WHERE m.date_received > ? AND m.deleted = 0 AND (mb.url LIKE '%/INBOX' OR mb.url LIKE '%/Inbox')
      ORDER BY m.date_received DESC LIMIT 600`,
      )
      .all(since);
    const files = id => {
      try {
        return !!db.prepare('SELECT 1 FROM attachments WHERE message = ? LIMIT 1').get(id);
      } catch {
        return undefined;
      }
    };
    return rows
      .filter(r => !account || mailbox(r.url).account === account)
      .slice(0, limit)
      .map(r => ({
        file: files(r.id),
        id: r.id,
        at: new Date(Number(r.t) * 1000).toISOString(),
        unread: !r.read,
        from: r.name ? `${r.name} <${r.address}>` : r.address || 'unknown',
        subject: r.subject || '(no subject)',
        snippet: String(r.summary || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 240),
      }));
  } finally {
    db.close();
  }
}

function findFile(dir, names, depth = 0) {
  if (depth > 9) return null;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const e of entries) if (e.isFile() && names.includes(e.name)) return path.join(dir, e.name);
  for (const e of entries)
    if (e.isDirectory()) {
      const hit = findFile(path.join(dir, e.name), names, depth + 1);
      if (hit) return hit;
    }
  return null;
}

function message(id) {
  const db = index();
  let url;
  try {
    url = db
      .prepare(
        'SELECT mb.url AS url FROM messages m JOIN mailboxes mb ON mb.ROWID = m.mailbox WHERE m.ROWID = ?',
      )
      .get(id)?.url;
  } finally {
    db.close();
  }
  if (!url) return null;
  const { account, path: box } = mailbox(url);
  const mbox = path.join(root(), account, ...box.split('/').map(p => p + '.mbox'));
  const names = [`${id}.emlx`, `${id}.partial.emlx`];
  const shard = String(Math.floor(id / 1000))
    .split('')
    .reverse();
  let file = null;
  try {
    for (const store of fs.readdirSync(mbox)) {
      const dir = path.join(mbox, store, 'Data', ...(Number(id) >= 1000 ? shard : []), 'Messages');
      file = names.map(n => path.join(dir, n)).find(f => fs.existsSync(f));
      if (file) break;
    }
  } catch {}
  file = file || findFile(mbox, names) || findFile(path.join(root(), account), names);
  if (!file) return null;
  const buf = fs.readFileSync(file);
  const nl = buf.indexOf(10);
  const size = Number(buf.subarray(0, nl).toString().trim());
  return buf.subarray(nl + 1, nl + 1 + (size || buf.length));
}

const DRAFT_SCRIPT = `on run argv
  set {fromAddr, toList, ccList, subj, bodyText, goes} to items 1 thru 6 of argv
  set fileList to {}
  if (count of argv) > 6 then set fileList to items 7 thru -1 of argv
  tell application "Mail"
    set m to make new outgoing message with properties {subject:subj, content:bodyText & linefeed, visible:(goes is not "send")}
    if goes is "send" then
      set known to false
      repeat with a in accounts
        if (email addresses of a) contains fromAddr then set known to true
      end repeat
      if not known then error "Mail has no account called " & fromAddr
    end if
    try
      set sender of m to fromAddr
    end try
    repeat with r in my split(toList)
      tell m to make new to recipient at end of to recipients with properties {address:r}
    end repeat
    repeat with r in my split(ccList)
      tell m to make new cc recipient at end of cc recipients with properties {address:r}
    end repeat
    repeat with f in fileList
      tell content of m to make new attachment with properties {file name:(POSIX file (contents of f))} at after the last paragraph
    end repeat
    if goes is "send" then
      if (count of fileList) > 0 then delay 2
      if not (send m) then error "Mail did not send it"
    else
      activate
    end if
  end tell
end run
on split(s)
  if s is "" then return {}
  set AppleScript's text item delimiters to ","
  set out to text items of s
  set AppleScript's text item delimiters to ""
  return out
end split`;

function draft({ from, to, cc, subject, body, files, send }) {
  const bare = s =>
    String(s || '')
      .split(',')
      .map(x => (x.match(/<([^>]+)>/)?.[1] || x).trim())
      .filter(Boolean)
      .join(',');
  return new Promise(resolve =>
    execFile(
      'osascript',
      [
        '-e',
        DRAFT_SCRIPT,
        from,
        bare(to),
        bare(cc),
        subject || '',
        body || '',
        send ? 'send' : 'keep',
        ...(Array.isArray(files) ? files.map(String) : []),
      ],
      { timeout: 50000 },
      (err, _o, stderr) => resolve(err ? (err.killed ? 'timeout' : String(stderr || err.message)) : null),
    ),
  );
}

module.exports = { access, accounts, recent, message, draft };
