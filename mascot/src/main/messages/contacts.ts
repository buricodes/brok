import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.join(os.homedir(), 'Library/Application Support/AddressBook');
const BOOK = 'AddressBook-v22.abcddb';
const KEEP_MS = 10 * 60_000;
const NAMES = 'SELECT r.ZFIRSTNAME, r.ZLASTNAME, r.ZORGANIZATION,';
const PHONES = `${NAMES} p.ZFULLNUMBER AS v FROM ZABCDRECORD r JOIN ZABCDPHONENUMBER p ON p.ZOWNER = r.Z_PK`;
const EMAILS = `${NAMES} e.ZADDRESS AS v FROM ZABCDRECORD r JOIN ZABCDEMAILADDRESS e ON e.ZOWNER = r.Z_PK`;

type Row = Record<string, unknown>;

let contacts: Map<string, string> | null = null;
let readAt = 0;

const lastDigits = (number: unknown) =>
  String(number || '')
    .replace(/\D/g, '')
    .slice(-10);
export const contactKey = (id: unknown) =>
  String(id).includes('@') ? String(id).toLowerCase() : lastDigits(id);

const nameIn = ({ ZFIRSTNAME, ZLASTNAME, ZORGANIZATION }: Row) =>
  [ZFIRSTNAME, ZLASTNAME].filter(Boolean).join(' ') || String(ZORGANIZATION || '');

function addressBooks() {
  const found = [path.join(ROOT, BOOK)];
  try {
    const sources = path.join(ROOT, 'Sources');
    found.push(...fs.readdirSync(sources).map(folder => path.join(sources, folder, BOOK)));
  } catch {}
  return found.filter(file => fs.existsSync(file));
}

function readBook(file: string, into: Map<string, string>) {
  const database = new DatabaseSync(file, { readOnly: true });
  try {
    for (const row of database.prepare(PHONES).all())
      if (nameIn(row)) into.set(lastDigits(row.v), nameIn(row));
    for (const row of database.prepare(EMAILS).all())
      if (nameIn(row)) into.set(String(row.v).toLowerCase(), nameIn(row));
  } finally {
    database.close();
  }
}

export function loadContacts() {
  if (contacts && Date.now() - readAt < KEEP_MS) return contacts;
  const found = new Map<string, string>();
  for (const file of addressBooks()) {
    try {
      readBook(file, found);
    } catch {}
  }
  contacts = found;
  readAt = Date.now();
  return found;
}
