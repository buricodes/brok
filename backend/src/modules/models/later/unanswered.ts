import * as Files from '../../../lib/files.ts';
import type { Row } from '../../../types/data.ts';
import { rowsOf } from '../repository.ts';

const ASKED_MAX = 8000;

export const bodyOf = (row: Row) => row.body || row;

export function unanswered(agentId: string) {
  const messages: (string | undefined)[] = [];
  const files: string[] = [];
  for (const row of [...rowsOf(agentId)].reverse()) {
    const body = bodyOf(row);
    if (body.kind === 'message' && body.role === 'user' && !body.fromAgent) messages.unshift(body.content);
    else if (body.kind === 'user-attachment') {
      if (body.file_path) files.unshift(body.file_path as string);
    } else if ((messages.length || files.length) && body.kind !== 'notice') break;
  }
  const said = messages.filter(Boolean).join('\n\n').slice(-ASKED_MAX);
  return said || files.length ? said + Files.attachedNote(files) : '';
}

function isAnswer(row: Row) {
  const body = bodyOf(row);
  if (body.kind === 'message') return body.role !== 'user';
  return body.kind === 'send-message' || body.kind === 'tool-call';
}

export function answeredSince(agentId: string, rowId: string) {
  const rows = rowsOf(agentId);
  const index = rows.findIndex(row => row.entryId === rowId);
  return index < 0 || rows.slice(index + 1).some(isAnswer);
}
