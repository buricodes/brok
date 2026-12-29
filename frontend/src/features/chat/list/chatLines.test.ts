import { describe, expect, test } from 'vitest';
import type { ChatRow } from '@shared/chat.ts';
import { row } from '../testing.ts';
import { chatLines } from './chatLines.ts';
import { lastReplyIn } from './latest.ts';

const keysOf = (rows: ChatRow[], { isLive = false, hasMore = false } = {}) =>
  chatLines(rows, { isLive, hasMore }).map(({ key }) => key);
const step = (id: string, status = 'done') => row(id, { kind: 'tool-call', status });
const file = (id: string) => row(id, { kind: 'user-attachment' });
const approval = (id: string, status = 'pending') =>
  row(id, {
    kind: 'send-message',
    message: { type: 'auto-review-approval', approval: { requestId: id, status } },
  });

describe('the lines of a chat', () => {
  test('steps and files that follow each other share a line', () => {
    expect(keysOf([step('a'), step('b'), row('c'), file('d'), file('e'), row('f')])).toEqual([
      't:a',
      'r:c',
      'f:d',
      'r:f',
    ]);
  });

  test('a job on the Mac shows its card instead of the tool step', () => {
    const tool = (id: string, timestampMs: number, more = {}) =>
      row(id, { kind: 'tool-call', name: 'useMac', status: 'pending', timestampMs, ...more });
    const work = { status: 'working' as const, startedAt: 0, where: '', isWaiting: false, steps: [] };
    const card = row('card', {
      kind: 'send-message',
      timestampMs: 1_000_000,
      message: { type: 'mac-card', mac: work },
    });
    expect(keysOf([card, tool('now', 1_010_000)], { isLive: true })).toEqual(['r:card']);
    const before = tool('before', 1000, { status: 'completed', doneMs: 2000 });
    expect(keysOf([before, card])).toEqual(['t:before', 'r:card']);
  });

  test('a pause of more than 45 minutes gets a time', () => {
    const at = 1_700_000_000_000;
    const rows = [0, 40, 90].map((minutes, place) =>
      row(`m${place}`, { timestampMs: at + minutes * 60_000 }),
    );
    expect(keysOf(rows)).toEqual(['s:m0', 'r:m0', 'r:m1', 's:m2', 'r:m2']);
    const files = rows.map(({ id, b }) => row(id, { ...b, kind: 'user-attachment' }));
    expect(keysOf(files)).toEqual(['s:m0', 'f:m0', 's:m2', 'f:m2']);
  });

  test('links are only looked up for finished messages of a Bot', () => {
    const content = 'See https://example.com';
    expect(keysOf([row('a', { content }), row('b', { content, isStreaming: true })])).toEqual([
      'r:a',
      'l:a',
      'r:b',
    ]);
    expect(keysOf([row('c', { content, role: 'user' })])).toEqual(['r:c']);
  });

  test('allow all takes exactly the open requests, and only when there are two', () => {
    const lines = chatLines([approval('a'), approval('b', 'denied'), approval('c')], {
      isLive: false,
      hasMore: false,
    });
    expect(lines.at(-1)).toMatchObject({ kind: 'approve-all', requests: ['a', 'c'] });
    expect(keysOf([approval('a')])).toEqual(['r:a']);
  });

  test('a working Bot thinks until words or a step are in sight', () => {
    const isLive = true;
    expect(keysOf([row('a')], { isLive })).toEqual(['r:a', 'thinking']);
    expect(keysOf([row('a', { isStreaming: true })], { isLive })).toEqual(['r:a']);
    expect(keysOf([row('a'), step('b', 'pending')], { isLive })).toEqual(['r:a', 't:b']);
    const sending = row('b', { kind: 'tool-call', name: 'mcp__brok__send_file', status: 'pending' });
    expect(keysOf([row('a'), sending], { isLive })).toEqual(['r:a', 'thinking']);
  });
});

test('suggestions belong to the last reply, not to what the user said after it', () => {
  const reply = row('a', { content: 'Done' });
  expect(lastReplyIn([reply, step('b')])).toBe('a');
  expect(lastReplyIn([reply, row('c', { role: 'user', content: 'Thanks' })])).toBe('');
  expect(lastReplyIn([])).toBe('');
});
