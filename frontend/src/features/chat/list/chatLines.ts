import type { ChatRow } from '@shared/chat.ts';
import { isWritten, wordsOf } from '../chat.ts';
import { isFailureRow, standingOf, type Standing } from '../failures/standing.ts';

export type ChatLine =
  | { kind: 'earlier'; key: string }
  | { kind: 'time'; key: string; at: number }
  | { kind: 'files'; key: string; files: ChatRow[] }
  | { kind: 'steps'; key: string; steps: ChatRow[]; isLive: boolean }
  | { kind: 'row'; key: string; row: ChatRow }
  | { kind: 'failure'; key: string; row: ChatRow; standing: Standing }
  | { kind: 'links'; key: string; rowId: string; text: string }
  | { kind: 'approve-all'; key: string; requests: string[] }
  | { kind: 'thinking'; key: string };

const PAUSE_MS = 45 * 60_000;

const saidByBot = (row: ChatRow) =>
  !row.b.isStreaming && row.b.role !== 'user' && isWritten(row) ? wordsOf(row) : '';

export const waitingApprovals = (rows: ChatRow[]) =>
  rows.flatMap(({ b: { message } }) =>
    message?.type === 'auto-review-approval' && message.approval?.status === 'pending'
      ? [message.approval.requestId]
      : [],
  );

const isWorkingInSight = (rows: ChatRow[]) =>
  rows.at(-1)?.b.isStreaming || rows.some(({ b }) => b.kind === 'tool-call' && b.status === 'pending');

class LineList {
  lines: ChatLine[] = [];
  #steps: ChatRow[] = [];
  #files: ChatRow[] = [];
  #latest = 0;

  endSteps(isLive = false) {
    const [first] = this.#steps;
    if (!first) return;
    this.lines.push({ kind: 'steps', key: `t:${first.id}`, steps: this.#steps, isLive });
    this.#steps = [];
  }

  endFiles() {
    const [first] = this.#files;
    if (!first) return;
    this.lines.push({ kind: 'files', key: `f:${first.id}`, files: this.#files });
    this.#files = [];
  }

  #addTime({ id, b }: ChatRow) {
    const at = b.timestampMs ?? 0;
    if (!at) return;
    if (at - this.#latest > PAUSE_MS && b.kind !== 'tool-call') {
      this.endSteps();
      this.lines.push({ kind: 'time', key: `s:${id}`, at });
    }
    this.#latest = at;
  }

  add(row: ChatRow) {
    this.#addTime(row);
    if (row.b.kind === 'user-attachment') {
      this.endSteps();
      this.#files.push(row);
      return;
    }
    this.endFiles();
    if (row.b.kind === 'tool-call') {
      this.#steps.push(row);
      return;
    }
    this.endSteps();
    this.lines.push({ kind: 'row', key: `r:${row.id}`, row });
    const text = saidByBot(row);
    if (/https?:\/\//.test(text)) this.lines.push({ kind: 'links', key: `l:${row.id}`, rowId: row.id, text });
  }
}

const withFailure = (line: ChatLine, rows: ChatRow[], isLive: boolean): ChatLine =>
  line.kind === 'row' && isFailureRow(line.row)
    ? { ...line, kind: 'failure', standing: standingOf(rows, line.row, isLive) }
    : line;

export function chatLines(rows: ChatRow[], { isLive, hasMore }: { isLive: boolean; hasMore: boolean }) {
  const list = new LineList();
  if (hasMore) list.lines.push({ kind: 'earlier', key: 'older' });
  for (const row of rows) list.add(row);
  list.endFiles();
  const requests = waitingApprovals(rows);
  if (requests.length > 1) {
    list.endSteps();
    list.lines.push({ kind: 'approve-all', key: 'allowall', requests });
  }
  list.endSteps(isLive);
  if (isLive && !isWorkingInSight(rows)) list.lines.push({ kind: 'thinking', key: 'thinking' });
  return list.lines.map(line => withFailure(line, rows, isLive));
}
