import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { standInNews } from '@/testing/news.tsx';
import { SettingsNav } from './SettingsNav.tsx';
import type { SettingsFrame } from './frame.ts';

const { Follow, put } = standInNews<SettingsFrame>();

const place = (id: string, name: string, group = '') => ({ id, name, group, drawing: 'M0 0' });
const frame: SettingsFrame = {
  visit: 1,
  page: 'general',
  places: [place('general', 'General'), place('models', 'Models', 'Thinking'), place('usage', 'Usage')],
  settings: [
    { words: 'Weekly limit', place: 'usage' },
    { words: 'Spending limits', place: 'usage' },
    { words: 'Ollama', place: 'models' },
  ],
  weekUsed: 0,
};
const field = () => screen.getByLabelText<HTMLInputElement>('Find a setting');
const type = (value: string) => fireEvent.change(field(), { target: { value } });

function show(change: Partial<SettingsFrame> = {}) {
  put({ ...frame, ...change });
  const onGo = vi.fn();
  const onFocusLost = vi.fn();
  render(<Follow>{news => <SettingsNav frame={news} onGo={onGo} onFocusLost={onFocusLost} />}</Follow>);
  return { onGo, onFocusLost };
}
afterEach(cleanup);

test('the open place is marked and a press goes to another', () => {
  const { onGo } = show();
  expect(screen.getByRole('button', { current: 'page' }).textContent).toBe('General');
  fireEvent.click(screen.getByRole('button', { name: 'Models' }));
  expect(onGo).toHaveBeenCalledWith('models');
});

test.each([
  [79, 'Usage'],
  [80, 'Usage80%'],
])('with %i%% of the week used the row reads %s', (weekUsed, words) => {
  show({ weekUsed });
  expect(screen.getByRole('button', { name: /Usage/ }).textContent).toBe(words);
});

test('finding goes to the first match on Enter, and Escape only empties the field', () => {
  const { onGo } = show();
  const closed = vi.fn();
  window.addEventListener('keydown', closed);
  type(' LIMIT');
  expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual([
    'Weekly limitUsage',
    'Spending limitsUsage',
  ]);
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(onGo).toHaveBeenCalledWith('usage');
  closed.mockClear();
  fireEvent.keyDown(field(), { key: 'Escape' });
  expect(field().value).toBe('');
  expect(closed).not.toHaveBeenCalled();
  fireEvent.keyDown(field(), { key: 'Escape' });
  expect(closed).toHaveBeenCalledOnce();
  window.removeEventListener('keydown', closed);
});

test('unknown words say so, and going somewhere empties the field and keeps the focus', async () => {
  const { onFocusLost } = show();
  type('<b>zzz</b>');
  expect(screen.getByText(/No setting has that name/)).toBeTruthy();
  await act(async () => {
    put({ ...frame, visit: 2, page: 'usage' });
    await new Promise(resolve => setTimeout(resolve, 10));
  });
  expect(field().value).toBe('');
  expect(onFocusLost).toHaveBeenCalledOnce();
});
