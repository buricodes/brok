import { act, cleanup, render } from '@testing-library/react';
import { vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import type { ChatRow } from '@shared/chat.ts';
import type { ChatNews } from './chat.ts';
import { Chat } from './Chat.tsx';
import { chatNews } from './testing.ts';

const { Follow, put } = standInNews<ChatNews>();

export const asked = vi.fn<(action: string, input: unknown) => void>();
export const toldUser = vi.fn<(words: string) => void>();
let answer: object = {};
const newsWith = (rows: ChatRow[], more: Partial<ChatNews>) => {
  const news = chatNews(rows, more);
  return { ...news, tools: { ...news.tools, note: toldUser } };
};

export const answerWith = (next: object) => (answer = next);

export function startChat() {
  cleanup();
  vi.clearAllMocks();
  answerWith({ ok: true });
  vi.stubGlobal('fetch', async (address: string, { body }: RequestInit) => {
    asked(address.split('/').at(-1) ?? '', JSON.parse(String(body)));
    return Response.json(answer);
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      tell: (seen: object[]) => void;
      constructor(tell: (seen: object[]) => void) {
        this.tell = tell;
      }
      observe = () => this.tell([{ isIntersecting: true }]);
      disconnect = () => {};
    },
  );
}

export function showChat(rows: ChatRow[], more: Partial<ChatNews> = {}) {
  put(newsWith(rows, more));
  return render(
    <Providers>
      <Follow>{news => <Chat news={news} onOpened={() => {}} onDrawn={() => {}} />}</Follow>
    </Providers>,
  );
}
export const newsArrives = (rows: ChatRow[], more: Partial<ChatNews> = {}) =>
  act(async () => {
    put(newsWith(rows, more));
    await new Promise(resolve => setTimeout(resolve, 5));
  });
export const asksFor = (action: string) =>
  asked.mock.calls.filter(([name]) => name === action).map(([, input]) => input);
