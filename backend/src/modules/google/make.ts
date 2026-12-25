import * as Approvals from '../approvals/index.ts';
import { call } from './account/call.ts';
import { isReachable } from './access.ts';
import { HOST, KIND_NAME, linkOf } from './kinds.ts';
import { newestFirst, onlyBots, putFile, saveAndTell } from './repository.ts';
import type { MakeRequest } from './types.ts';

const LONGEST_NAME = 200;

async function makeSheet(account: string, title: string) {
  const body = { properties: { title } };
  const options = { method: 'POST', body };
  return (await call<{ spreadsheetId: string }>(account, HOST.sheet, '/v4/spreadsheets', options))
    .spreadsheetId;
}
async function makeDocument(account: string, title: string) {
  const options = { method: 'POST', body: { title } };
  return (await call<{ documentId: string }>(account, HOST.doc, '/v1/documents', options)).documentId;
}

export async function make(botId: string, asked: MakeRequest) {
  if (Approvals.readOnly()) throw new Error('Brok is in read-only mode.');
  const kind = asked.kind === 'sheet' ? 'sheet' : 'doc';
  const name = String(asked.name || '')
    .trim()
    .slice(0, LONGEST_NAME);
  const account = newestFirst().filter(isReachable)[0]?.account;
  if (!name) throw new Error('Give it a name.');
  if (!account) throw new Error('Google is not connected yet. The user can do it in Settings, Google files.');
  const id = await (kind === 'sheet' ? makeSheet(account, name) : makeDocument(account, name));
  const file = putFile(
    { id, kind, name, account, editedAt: Date.now() },
    { bots: onlyBots([botId]), mode: 'free', made: botId, at: Date.now() },
  );
  saveAndTell();
  return `Made the ${KIND_NAME[kind]} “${name}” in the user's Google Drive. It is empty: fill it with change_google. id ${file.id}, link ${linkOf(file)}`;
}
