import type { ChatRow } from '@shared/chat.ts';
import { beforeEach, expect, test } from 'vitest';
import { chatStore } from './chatStore.ts';
import { joinRows } from './joinRows.ts';

const rowsOf = (...ids: string[]) =>
  ids.map((id, place): ChatRow => ({ id, seq: place + 1, b: { kind: 'message', role: 'user' } }));
const loaded = (...ids: string[]) => ({ rows: rowsOf(...ids), more: false });
const shownIds = () => chatStore.state.rows.map(({ id }) => id);

beforeEach(() => ['nova', 'sage'].forEach(id => chatStore.forget(id)));

function open(botId: string, ...ids: string[]) {
  chatStore.start(botId, true, false);
  chatStore.finish(loaded(...ids), false);
}

test('a chat opened before comes back at once, then takes what is new', () => {
  open('nova', 'a', 'b');
  open('sage', 'c');
  chatStore.start('nova', true, false);
  expect(chatStore.isShown('nova')).toBe(true);
  expect(shownIds()).toEqual(['a', 'b']);
  chatStore.finish(loaded('a', 'b', 'd'), true);
  expect(shownIds()).toEqual(['a', 'b', 'd']);
});

test('a forgotten chat never comes back, and another chat is never shown under its name', () => {
  open('nova', 'a');
  open('sage', 'c');
  chatStore.forget('nova');
  chatStore.start('nova', true, false);
  expect(chatStore.isShown('nova')).toBe(false);
});

test('the Bot that was waiting leaves only when it had come', () => {
  chatStore.start('nova', true, true);
  chatStore.finish(loaded('a'), false);
  expect(chatStore.state.wait).toBe('none');
  chatStore.start('sage', true, true);
  chatStore.change({ wait: 'slow' });
  chatStore.finish(loaded('c'), false);
  expect(chatStore.state.wait).toBe('leaving');
});

test('earlier messages stay when the newest ones are read again', () => {
  const shown = { rows: rowsOf('a', 'b', 'c'), more: true };
  expect(joinRows(shown, loaded('b', 'c', 'd'))).toEqual({
    rows: [...rowsOf('a'), ...loaded('b', 'c', 'd').rows],
    more: true,
  });
  expect(joinRows(shown, loaded('x'))).toEqual(loaded('x'));
  expect(joinRows(shown, loaded())).toEqual(loaded());
});
