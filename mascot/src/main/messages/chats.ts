import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { contactKey, loadContacts } from './contacts.ts';

const FILE = path.join(os.homedir(), 'Library/Messages/chat.db');
const APPLE_EPOCH_MS = 978307200000;
const HOUR_MS = 3600_000;
const LONGEST_TEXT = 600;
const MESSAGES_KEPT = 15;
const TEXT_MARK = 'NSString';
const RECENT = `
      SELECT m.text, m.attributedBody AS body, m.is_from_me AS mine, m.is_read AS read, m.date / 1000000 AS ms,
             h.id AS handle, c.ROWID AS chat, c.display_name AS title, c.chat_identifier AS ident
      FROM message m
      LEFT JOIN handle h ON h.ROWID = m.handle_id
      LEFT JOIN chat_message_join j ON j.message_id = m.ROWID
      LEFT JOIN chat c ON c.ROWID = j.chat_id
      WHERE m.date > ? AND m.associated_message_type = 0
      ORDER BY m.date ASC LIMIT 1500`;

type Row = Record<string, unknown>;
interface Chat {
  chat: string;
  unread: number;
  messages: { from: string; text: string; at: string }[];
}

const asTime = (ms: unknown) => new Date(Number(ms) + APPLE_EPOCH_MS).toISOString();

function readDatabase<Result>(read: (database: DatabaseSync) => Result) {
  const database = new DatabaseSync(FILE, { readOnly: true });
  try {
    return read(database);
  } finally {
    database.close();
  }
}

export function bodyText(body: unknown) {
  if (!(body instanceof Uint8Array)) return '';
  const bytes = Buffer.from(body);
  const mark = bytes.indexOf(TEXT_MARK);
  if (mark < 0) return '';
  const start = mark + TEXT_MARK.length + 5;
  const size = bytes[start];
  if (size === 0x81) return bytes.toString('utf8', start + 3, start + 3 + bytes.readUInt16LE(start + 1));
  if (size === 0x82) return bytes.toString('utf8', start + 4, start + 4 + bytes.readUIntLE(start + 1, 3));
  return bytes.toString('utf8', start + 1, start + 1 + (size ?? 0));
}

export function groupChats(rows: Row[], names: Map<string, string>) {
  const nameOf = (id: unknown) => (id ? names.get(contactKey(id)) || String(id) : 'unknown');
  const chats = new Map<unknown, Chat>();
  for (const row of rows) {
    const text = String(row.text || bodyText(row.body))
      .replace(/\ufffc/g, '[attachment]')
      .trim();
    if (!text) continue;
    const id = row.chat ?? row.handle;
    const chat = chats.get(id) ?? {
      chat: String(row.title || nameOf(row.ident || row.handle)),
      unread: 0,
      messages: [],
    };
    chats.set(id, chat);
    if (!row.mine && !row.read) chat.unread++;
    const from = row.mine ? 'me' : nameOf(row.handle);
    chat.messages.push({ from, text: text.slice(0, LONGEST_TEXT), at: asTime(row.ms) });
  }
  const newest = ({ messages }: Chat) => messages.at(-1)?.at ?? '';
  return [...chats.values()]
    .map(chat => ({ ...chat, messages: chat.messages.slice(-MESSAGES_KEPT) }))
    .sort((a, b) => (newest(a) < newest(b) ? 1 : -1));
}

export function canReadMessages() {
  try {
    return readDatabase(() => true);
  } catch {
    return false;
  }
}

export function recentChats(hours: number) {
  const since = BigInt(Date.now() - hours * HOUR_MS - APPLE_EPOCH_MS) * 1000000n;
  return readDatabase(database => groupChats(database.prepare(RECENT).all(since), loadContacts()));
}

export const messageStats = () =>
  readDatabase(database => {
    const row = database.prepare('SELECT count(*) AS total, max(date) / 1000000 AS ms FROM message').get();
    return { total: Number(row?.total), newest: row?.ms ? asTime(row.ms) : null };
  });
