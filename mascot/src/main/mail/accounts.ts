import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { mailboxIn, readIndex } from './files.ts';

const ACCOUNTS = path.join(os.homedir(), 'Library/Accounts/Accounts4.sqlite');
const SYSTEM_ACCOUNTS =
  'SELECT a.ZIDENTIFIER AS id, a.ZUSERNAME AS user, a.ZACCOUNTDESCRIPTION AS label, p.ZUSERNAME AS puser, p.ZACCOUNTDESCRIPTION AS plabel FROM ZACCOUNT a LEFT JOIN ZACCOUNT p ON p.Z_PK = a.ZPARENTACCOUNT';
const INBOXES = "SELECT ROWID AS id, url FROM mailboxes WHERE url LIKE '%/INBOX' OR url LIKE '%/Inbox'";
const OFTEN = 3;

interface Known {
  label: string;
  addresses: string[];
}
interface Found {
  id: string;
  label: string;
  addresses: Set<string>;
  boxes: number[];
}

function readSystemAccounts(into: Map<unknown, Known>) {
  const database = new DatabaseSync(ACCOUNTS, { readOnly: true });
  try {
    for (const { id, user, label, puser, plabel } of database.prepare(SYSTEM_ACCOUNTS).all()) {
      const addresses = [user, puser, label, plabel]
        .map(each => String(each || '').toLowerCase())
        .filter(each => each.includes('@'));
      into.set(id, { label: String(label || plabel || ''), addresses });
    }
  } finally {
    database.close();
  }
}

function systemAccounts() {
  const found = new Map<unknown, Known>();
  try {
    readSystemAccounts(found);
  } catch {}
  return found;
}

function findInboxes(index: DatabaseSync) {
  const known = systemAccounts();
  const found = new Map<string, Found>();
  for (const { id: box, url } of index.prepare(INBOXES).all()) {
    const id = mailboxIn(url).account;
    if (!id) continue;
    const { label = '', addresses = [] } = known.get(id) ?? {};
    const account = found.get(id) ?? { id, label, addresses: new Set(addresses), boxes: [] };
    account.boxes.push(Number(box));
    found.set(id, account);
  }
  return [...found.values()];
}

function addressesUsed(index: DatabaseSync, boxes: number[]) {
  const rows = index
    .prepare(
      `SELECT lower(ad.address) AS address, count(*) AS n FROM recipients rc JOIN addresses ad ON ad.ROWID = rc.address
        JOIN messages m ON m.ROWID = rc.message WHERE m.mailbox IN (${boxes.map(() => '?').join(',')}) GROUP BY 1 ORDER BY n DESC LIMIT 3`,
    )
    .all(...boxes);
  return rows.filter(row => row.address && Number(row.n) >= OFTEN).map(row => String(row.address));
}

export const mailAccounts = () =>
  readIndex(index =>
    findInboxes(index).map(({ boxes, addresses, ...account }) => ({
      ...account,
      addresses: [...new Set([...addresses, ...addressesUsed(index, boxes)])],
    })),
  );
