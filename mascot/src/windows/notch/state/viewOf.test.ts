import { expect, test } from 'vitest';
import type { PendingItem } from '@shared/notch.ts';
import { NotchStore } from './NotchStore.ts';
import type { NotchState } from './types.ts';

const ASK: PendingItem = { id: 'p', kind: 'approval' };
const JOB = { id: 1, goal: '', doing: '', steps: [], said: [], stopped: '', startedAt: 0 };

function viewWith(change: Partial<NotchState>) {
  const store = new NotchStore();
  store.change(change);
  return store.state.view;
}
const soon = () => Date.now() + 1000;

test('nothing going on is closed, and open under the mouse', () => {
  expect(viewWith({})).toBe('closed');
  expect(viewWith({ isHovering: true })).toBe('open');
});

test('something that needs you comes before everything you could look at', () => {
  const { news } = new NotchStore().state;
  const day = { ...news, day: { summaryReady: true, date: 'today' } } as NotchState['news'];
  const looking = { isHovering: true, news: day, daySummary: { date: 'today' } };
  expect(viewWith(looking)).toBe('dayEnd');
  expect(viewWith({ ...looking, pending: [ASK] })).toBe('open');
  expect(viewWith({ pending: [ASK], attentionUntil: soon() })).toBe('ask');
});

test('a job on the Mac asks at once, and stays small otherwise', () => {
  const { news } = new NotchStore().state;
  expect(viewWith({ news: { ...news, mac: JOB } })).toBe('closed');
  expect(viewWith({ news: { ...news, mac: { ...JOB, waiting: true } }, pending: [ASK] })).toBe('ask');
  expect(viewWith({ news: { ...news, mac: JOB }, phase: 'listening' })).toBe('talk');
  const talking = { news: { ...news, mac: JOB }, phase: 'listening' as const, isConversation: true };
  expect(viewWith(talking)).toBe('closed');
  const heard = { words: ['Make', 'it', 'Friday'], softFrom: 3, kept: null };
  expect(viewWith({ ...talking, heard })).toBe('talk');
});

test('a drag, picking something and a notice win over talking', () => {
  expect(viewWith({ phase: 'speaking', send: { mode: 'drop' } })).toBe('send');
  expect(viewWith({ phase: 'speaking', isPicking: true })).toBe('closed');
  expect(viewWith({ phase: 'speaking', notice: { kind: 'answer' } })).toBe('answer');
});
