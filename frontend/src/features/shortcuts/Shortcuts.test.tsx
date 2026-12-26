import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Shortcuts } from './index.ts';

const onClose = vi.fn();
const onComputer = (platform: string) => vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
const rowOf = (does: string) => {
  const row = screen.getByText(does).closest('li');
  if (!row) throw new Error(`There is no row for ${does}`);
  return row;
};
const capsOf = (does: string) => [...rowOf(does).querySelectorAll('kbd')].map(cap => cap.textContent);
const litKeys = () => [...document.querySelectorAll('[data-lit]')].map(key => key.textContent);
const find = (words: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value: words } });

beforeEach(() => {
  onComputer('MacIntel');
  localStorage.clear();
  onClose.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('lists every shortcut in three parts and is ready to search', () => {
  render(<Shortcuts onClose={onClose} />);
  expect(screen.getAllByRole('heading').map(({ textContent }) => textContent)).toEqual([
    'Anywhere on your Mac',
    'In this window',
    'While you write',
  ]);
  expect(document.activeElement).toBe(screen.getByRole('textbox'));
  expect(rowOf('Dictate').textContent).toContain('hold');
});

test('searches, and says where to look when nothing fits', () => {
  render(<Shortcuts onClose={onClose} />);
  find('new');
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  find('teleport');
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  expect(screen.getByRole('status').textContent).toContain('⌘ K');
});

test('pointing at a shortcut lights its keys', () => {
  render(<Shortcuts onClose={onClose} />);
  fireEvent.pointerEnter(rowOf('Translate the chat in front'));
  expect(litKeys()).toEqual(['T', '⌃', '⌘']);
  fireEvent.pointerLeave(rowOf('Translate the chat in front'));
  expect(litKeys()).toEqual([]);
});

test('holding a key keeps the shortcuts that use it and fades the rest', () => {
  render(<Shortcuts onClose={onClose} />);
  fireEvent.keyDown(window, { key: 'Meta', metaKey: true });
  expect(rowOf('Find anything').dataset.standing).toBe('lit');
  expect(rowOf('Dictate').dataset.standing).toBe('faded');
  fireEvent.keyUp(window, { key: 'Meta' });
  expect(rowOf('Dictate').dataset.standing).toBe('plain');
});

test('pressing a shortcut shows it for a moment instead of running it', () => {
  vi.useFakeTimers();
  const windowKeys = vi.fn();
  document.addEventListener('keydown', windowKeys);
  render(<Shortcuts onClose={onClose} />);
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'k', metaKey: true });
  fireEvent.keyUp(window, { key: 'Meta' });
  expect(rowOf('Find anything').dataset.standing).toBe('lit');
  expect(windowKeys).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1500);
  document.removeEventListener('keydown', windowKeys);
});

test('goes on to the search when no shortcut fits', () => {
  const windowKeys = vi.fn();
  document.addEventListener('keydown', windowKeys);
  render(<Shortcuts onClose={onClose} />);
  find('teleport');
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'k', metaKey: true });
  expect(windowKeys).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
  document.removeEventListener('keydown', windowKeys);
});

test.each([
  ['the shortcut itself', { key: '/', metaKey: true }],
  ['the shortcut on a Swiss keyboard', { key: '/', metaKey: true, shiftKey: true }],
  ['Escape', { key: 'Escape' }],
])('closes with %s', (_, keys) => {
  render(<Shortcuts onClose={onClose} />);
  fireEvent.keyDown(window, keys);
  expect(onClose).toHaveBeenCalledOnce();
});

test('closes when something else is pressed, and stays open inside', () => {
  render(
    <>
      <p>The chat</p>
      <Shortcuts onClose={onClose} />
    </>,
  );
  fireEvent.pointerDown(screen.getByText('Dictate'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.pointerDown(screen.getByText('The chat'));
  expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
});

test('follows the choice to send with Command and Enter', () => {
  localStorage.setItem('brok.cmdEnter', '1');
  render(<Shortcuts onClose={onClose} />);
  expect([capsOf('Send'), capsOf('New line')]).toEqual([['⌘', '↵'], ['↵']]);
});

test('other computers show their own keys', () => {
  onComputer('Linux x86_64');
  render(<Shortcuts onClose={onClose} />);
  const everywhere = screen.getByRole('region', { name: 'Anywhere on your computer' });
  expect(within(everywhere).getAllByRole('listitem')).toHaveLength(1);
  expect(capsOf('Find anything')).toEqual(['Ctrl', 'K']);
  fireEvent.pointerEnter(rowOf('Open Brok'));
  expect(litKeys()).toEqual(['B', 'Ctrl', 'Alt']);
});
