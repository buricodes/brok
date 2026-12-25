import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { dropSave, saveNow, saveSoon } from './lateSaves.ts';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('words typed a moment ago are saved at once when asked, and only once', async () => {
  const save = vi.fn(async () => undefined);
  saveSoon('a', save);
  await saveNow(['a', 'nothing typed here']);
  await vi.runAllTimersAsync();
  expect(save).toHaveBeenCalledTimes(1);
});

test('a save that failed is tried again, and a second failure is told', async () => {
  const save = vi.fn(async () => {
    throw new Error('No connection');
  });
  saveSoon('b', save);
  await vi.runAllTimersAsync();
  await expect(saveNow(['b'])).rejects.toThrow('No connection');
  expect(save).toHaveBeenCalledTimes(2);
});

test('a dropped save never runs', async () => {
  const save = vi.fn(async () => undefined);
  saveSoon('c', save);
  dropSave('c');
  await saveNow(['c']);
  await vi.runAllTimersAsync();
  expect(save).not.toHaveBeenCalled();
});
