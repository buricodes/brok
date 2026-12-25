import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PickedWords } from './PickedWords.tsx';
import type { PickedTools } from './selection.ts';

const box = { left: 50, top: 200, bottom: 220, width: 100, height: 20 } as DOMRect;
let tools: PickedTools;

beforeEach(() => {
  document.body.innerHTML = '';
  const chat = document.createElement('div');
  chat.id = 'chat';
  const rows = chat.appendChild(document.createElement('div'));
  rows.id = 'rows';
  const message = rows.appendChild(document.createElement('div'));
  message.dataset.message = 'theirs';
  const words = message.appendChild(document.createElement('p'));
  words.dataset.words = '';
  words.textContent = 'some words to pick';
  message.appendChild(document.createElement('button')).dataset.quote = 'm1';
  document.body.append(chat);
  chat.getBoundingClientRect = () => ({ top: 0, bottom: 800 }) as DOMRect;
  Range.prototype.getClientRects = () => [box] as unknown as DOMRectList;
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => (run(), 1));
  tools = {
    isChatOpen: () => true,
    ownName: () => 'Me',
    botName: () => 'Brok',
    writerOf: () => 'Nova',
    canPost: () => true,
    onPost: vi.fn(),
    onQuote: vi.fn(() => true),
    onExplain: vi.fn(),
    onNote: vi.fn(),
  };
  render(<PickedWords {...tools} />);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function pick() {
  const text = document.querySelector('[data-words]')?.firstChild;
  if (!text) throw new Error('There is no message');
  act(() => {
    getSelection()?.setBaseAndExtent(text, 5, text, 10);
    document.dispatchEvent(new Event('selectionchange'));
  });
}

test('chosen words are quoted with the name of who wrote them', async () => {
  pick();
  await act(async () => fireEvent.click(screen.getByText('Quote')));
  expect(tools.onQuote).toHaveBeenCalledWith('Nova', 'words');
});

test('explaining asks the Bot only when the quote was taken', async () => {
  pick();
  await act(async () => fireEvent.click(screen.getByText('Explain this')));
  expect(tools.onExplain).toHaveBeenCalledOnce();
});

test('a post gets exactly the chosen words', async () => {
  pick();
  await act(async () => fireEvent.click(screen.getByText('Post on X')));
  expect(tools.onPost).toHaveBeenCalledWith('m1', 'words');
});

test('Escape lets go of the words and does nothing else', async () => {
  pick();
  act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }));
  expect(getSelection()?.isCollapsed ?? true).toBe(true);
  await act(async () => fireEvent.click(screen.getByText('Quote')));
  expect(tools.onQuote).not.toHaveBeenCalled();
});
