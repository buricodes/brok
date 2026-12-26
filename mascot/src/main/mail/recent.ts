import type { DatabaseSync } from 'node:sqlite';
import { mailboxIn, readIndex } from './files.ts';

const HOUR_MS = 3600_000;
const LONGEST_SNIPPET = 240;
const RECENT = `
      SELECT m.ROWID AS id, m.date_received AS t, m.read AS read, a.address AS address, a.comment AS name, s.subject AS subject, su.summary AS summary, mb.url AS url
      FROM messages m
      JOIN mailboxes mb ON mb.ROWID = m.mailbox
      LEFT JOIN addresses a ON a.ROWID = m.sender
      LEFT JOIN subjects s ON s.ROWID = m.subject
      LEFT JOIN summaries su ON su.ROWID = m.summary
      WHERE m.date_received > ? AND m.deleted = 0 AND (mb.url LIKE '%/INBOX' OR mb.url LIKE '%/Inbox')
      ORDER BY m.date_received DESC LIMIT 10000`;

interface Wanted {
  account: string;
  hours: number;
  limit: number;
}

function hasFiles(index: DatabaseSync, id: number) {
  try {
    return !!index.prepare('SELECT 1 FROM attachments WHERE message = ? LIMIT 1').get(id);
  } catch {
    return undefined;
  }
}

function asEmail(index: DatabaseSync, row: Record<string, unknown>) {
  const { id, t, read, name, address, subject, summary } = row;
  return {
    file: hasFiles(index, Number(id)),
    id,
    at: new Date(Number(t) * 1000).toISOString(),
    unread: !read,
    from: name ? `${name} <${address}>` : address || 'unknown',
    subject: subject || '(no subject)',
    snippet: String(summary || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, LONGEST_SNIPPET),
  };
}

export function recentMail({ account, hours, limit }: Wanted) {
  const since = Math.floor((Date.now() - hours * HOUR_MS) / 1000);
  return readIndex(index =>
    index
      .prepare(RECENT)
      .all(since)
      .filter(row => !account || mailboxIn(row.url).account === account)
      .slice(0, limit)
      .map(row => asEmail(index, row)),
  );
}
