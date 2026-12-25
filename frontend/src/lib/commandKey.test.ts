import { afterEach, expect, test, vi } from 'vitest';
import { isCommandPress, shortcutName } from './commandKey.ts';

const onComputer = (platform: string) => vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
const command = { metaKey: true, ctrlKey: false };
const control = { metaKey: false, ctrlKey: true };

afterEach(() => vi.restoreAllMocks());

test('a Mac listens to Command and leaves Control alone', () => {
  onComputer('MacIntel');
  expect([isCommandPress(command), isCommandPress(control)]).toEqual([true, false]);
  expect(shortcutName('K')).toBe('⌘K');
});

test('other computers use Control', () => {
  onComputer('Linux x86_64');
  expect(isCommandPress(control)).toBe(true);
  expect(isCommandPress({ metaKey: false, ctrlKey: false })).toBe(false);
  expect(shortcutName('K')).toBe('Ctrl K');
});
