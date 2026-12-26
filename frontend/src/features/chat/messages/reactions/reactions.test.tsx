import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { MessageReaction } from '@shared/reactions.ts';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import type { ChatNews } from '../../chat.ts';
import { Chat } from '../../Chat.tsx';
import { NO_TOOLS } from '../../chatTools.ts';
import { chatNews, row } from '../../testing.ts';

const { Follow, put } = standInNews<ChatNews>();
const react = vi.fn();
let reaction: MessageReaction | undefined;

const WORDS = 'Found three quiet cafés';
const news = () =>
  chatNews([row('q', { role: 'user', content: 'Thanks' }), row('a', { content: WORDS, reaction })], {
    tools: { ...NO_TOOLS, react },
  });
const pressKey = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  cleanup();
  reaction = undefined;
  vi.stubGlobal('fetch', async () => Response.json({ replies: [] }));
  react.mockReset().mockImplementation((_id: string, chosen: MessageReaction | null) => {
    reaction = chosen ?? undefined;
    act(() => put(news()));
  });
  put(news());
  render(
    <Providers>
      <Follow>{news => <Chat news={news} onOpened={vi.fn()} onDrawn={vi.fn()} />}</Follow>
    </Providers>,
  );
});

test('the tray takes the place of the buttons and gives them back', () => {
  press('React');
  expect(screen.getByRole('group', { name: 'React' }).querySelectorAll('button')).toHaveLength(6);
  expect(screen.queryByRole('button', { name: 'Read aloud' })).toBeNull();
  pressKey('Escape');
  expect(screen.getByRole('button', { name: 'Read aloud' })).toBeTruthy();
  expect(react).not.toHaveBeenCalled();
});

test('arrows move along the tray', () => {
  press('React');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Good');
  pressKey('ArrowLeft');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Not good');
  pressKey('ArrowRight');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Good');
});

test('a liked message says what comes of it and can be let go again', () => {
  press('React');
  press('Love it');
  expect(react).toHaveBeenLastCalledWith('a', { emoji: '❤️' });
  expect(screen.getByText('Nova will look for more like this.')).toBeTruthy();
  press('You reacted: Love it. Take it away');
  expect(react).toHaveBeenLastCalledWith('a', null);
  expect(screen.queryByText('Nova will look for more like this.')).toBeNull();
});

test('a message that was not good asks why, once', () => {
  press('React');
  press('Not good');
  expect(screen.getByText('What was wrong?')).toBeTruthy();
  press('Too long');
  expect(react).toHaveBeenLastCalledWith('a', { emoji: '👎', reason: 'Too long' });
  expect(screen.getByText('Thanks. Nova keeps that in mind.')).toBeTruthy();
});

test('a chat that moves on leaves the tray where it was', () => {
  press('React');
  pressKey('ArrowRight');
  act(() => put(news()));
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Love it');
});

test('an older reaction shows its emoji without the line underneath', () => {
  reaction = { emoji: '👎' };
  act(() => put(news()));
  expect(screen.getByRole('button', { name: /You reacted: Not good/ })).toBeTruthy();
  expect(screen.queryByText('What was wrong?')).toBeNull();
});

test('a Bot reaction sits on the message of the user and its step stays out of the work', () => {
  const rows = [
    row('q', { role: 'user', content: 'Thanks', reaction: { emoji: '❤️' } }),
    row('t', { kind: 'tool-call', name: 'mcp__brok__react_to_message', status: 'completed' }),
  ];
  act(() => put(chatNews(rows)));
  expect(screen.getByRole('img', { name: 'Nova reacted: Love it' })).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/step/i);
});
