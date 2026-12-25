import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import type { ChatNews } from './chat.ts';
import { Chat } from './Chat.tsx';
import { NO_TOOLS } from './chatTools.ts';
import { chatNews, row } from './testing.ts';

const { Follow, put } = standInNews<ChatNews>();

const onOpened = vi.fn();
const onDrawn = vi.fn();
const asked = vi.fn();
let chat: HTMLElement;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', async (address: string, { body }: RequestInit) => {
    asked(address, JSON.parse(String(body)));
    return Response.json({ replies: ['Tell me more'] });
  });
  cleanup();
  document.getElementById('chat')?.remove();
  chat = document.createElement('div');
  chat.id = 'chat';
  document.body.append(chat);
});

async function show(news: ChatNews) {
  put(news);
  render(
    <Providers>
      <Follow>{news => <Chat news={news} onOpened={onOpened} onDrawn={onDrawn} />}</Follow>
    </Providers>,
    { container: chat },
  );
}
const setHeight = (scrollHeight: number, clientHeight = 500) =>
  Object.defineProperties(chat, {
    scrollHeight: { configurable: true, value: scrollHeight },
    clientHeight: { configurable: true, value: clientHeight },
  });

test('words from outside never become code', async () => {
  const attack = '<img src=x onerror=alert(1)> [go](javascript:alert(1)) **<b onclick=x>**';
  await show(
    chatNews([
      row('a', { content: attack }),
      row('b', { role: 'user', content: attack }),
      row('c', {
        role: 'user',
        sent: { kind: 'link', link: 'javascript:alert(1)', name: attack, from: { url: 'javascript:x' } },
      }),
      row('d', { kind: 'notice', text: attack }),
    ]),
  );
  expect(chat.querySelector('img[src=x], [onclick], [href^=javascript]')).toBeNull();
  expect(screen.getAllByText(/onerror=alert/).length).toBeGreaterThan(2);
});

test('the last reply gets suggestions, asked for once', async () => {
  const ask = vi.fn();
  const tools = { ...NO_TOOLS, ask };
  const news = chatNews([row('last1', { content: 'Done' })], {
    tools,
    bot: { ...chatNews([]).bot, id: 'nova' },
  });
  await show(news);
  const idea = await screen.findByText('Tell me more');
  fireEvent.click(idea);
  expect(ask).toHaveBeenCalledExactlyOnceWith('Tell me more');
  put({ ...news });
  await waitFor(() => expect(onDrawn).toHaveBeenCalledTimes(2));
  expect(asked).toHaveBeenCalledExactlyOnceWith('/brok/app/followups', { agentId: 'nova', rowId: 'last1' });
});

test('a finished message keeps its element while another one streams', async () => {
  const first = row('a', { content: 'First' });
  const say = (content: string) => row('b', { content, isStreaming: true });
  await show(chatNews([first, say('On')], { isLive: true }));
  const element = screen.getByText('First');
  put(chatNews([first, say('One two')], { isLive: true }));
  await screen.findByText('One two');
  expect(screen.getByText('First')).toBe(element);
});

test('a card this version does not know draws nothing', async () => {
  await show(chatNews([row('c', { kind: 'send-message', message: { type: 'card-from-later' } })]));
  expect(chat.querySelector('[data-line="r:c"]')?.childElementCount).toBe(0);
});

test('the chat follows new messages only when the end is in sight', async () => {
  setHeight(1000);
  await show(chatNews([row('a')]));
  expect(onOpened).toHaveBeenCalledOnce();
  chat.scrollTop = 100;
  put(chatNews([row('a'), row('b')]));
  await waitFor(() => expect(onDrawn).toHaveBeenCalledTimes(2));
  expect(chat.scrollTop).toBe(100);
  chat.scrollTop = 400;
  put(chatNews([row('a'), row('b'), row('c')]));
  await waitFor(() => expect(onDrawn).toHaveBeenCalledTimes(3));
  expect(chat.scrollTop).toBe(1000);
});

test('an empty chat offers first things to say', async () => {
  await show(chatNews([], { mainBot: 'nova' }));
  fireEvent.click(screen.getByText('Get to know me'));
  expect(screen.getByRole('heading').textContent).toBe('Nova');
});
