import { cleanup, render } from '@testing-library/react';
import { vi } from 'vitest';
import type { CardMessage, ChatRow } from '@shared/chat.ts';
import type { ChatAround, ChatBot, ChatTools } from '../chat.ts';
import { ChatToolsProvider, NO_TOOLS } from '../chatTools.ts';
import { chatNews, row } from '../testing.ts';
import { Card } from './Card.tsx';

export const HOSTILE = '<img src=x onerror=alert(1)>';

export function cardBox(more: Partial<ChatTools> = {}) {
  cleanup();
  const news = chatNews([]);
  const around: ChatAround = { ...news, tools: { ...news.tools, ...more } };
  const cardOf = (message: CardMessage) => (
    <ChatToolsProvider value={around.tools}>
      <Card row={row('row1', { kind: 'send-message', timestampMs: 1000, message })} around={around} />
    </ChatToolsProvider>
  );
  return {
    show(message: CardMessage) {
      const { rerender, container } = render(cardOf(message));
      return { container, change: (next: CardMessage) => rerender(cardOf(next)) };
    },
  };
}

type Answer = (input: Record<string, unknown>) => unknown;

export function answerWith(answers: Record<string, Answer | string>) {
  const asked: [string, Record<string, unknown>][] = [];
  async function answer(address: string, { body, method }: RequestInit = {}) {
    if (method !== 'POST') return new Response('', { status: 200 });
    const action = address.split('/').at(-1) ?? '';
    const input = JSON.parse(String(body)) as Record<string, unknown>;
    asked.push([action, input]);
    const found = answers[action];
    if (typeof found === 'string') return Response.json({ error: found }, { status: 400 });
    return Response.json(found?.(input) ?? {});
  }
  return { asked, answer };
}

export interface Asked {
  action: string;
  input: Record<string, unknown>;
}

export const asked: Asked[] = [];
export const refusals = new Map<string, string>();
export const answers = new Map<string, object>();
export const tools = {
  ...NO_TOOLS,
  note: vi.fn(),
  quote: vi.fn(),
  showLarge: vi.fn(),
  changePosting: vi.fn(),
  openComputer: vi.fn(),
};

export const actionsAsked = () => asked.map(({ action }) => action);

function answerTo(address: string, { method, body }: RequestInit) {
  const action = address.split('/').at(-1) ?? '';
  if (method === 'PUT') return Response.json({});
  asked.push({ action, input: JSON.parse(String(body)) });
  const error = refusals.get(action);
  if (error) return Response.json({ error }, { status: 400 });
  const answer = answers.get(action);
  if (answer) return Response.json(answer);
  return Response.json({ token: 'token', url: '/brok/app/upload/token', path: '/up/file.png' });
}

export function startAgain() {
  cleanup();
  vi.clearAllMocks();
  asked.length = 0;
  refusals.clear();
  answers.clear();
  vi.stubGlobal('fetch', async (address: string, request: RequestInit) => answerTo(address, request));
}

export function aroundWith(bot: Partial<ChatBot> = {}): ChatAround {
  const news = chatNews([]);
  return { ...news, bot: { ...news.bot, ...bot }, tools };
}

export function showCard(row: ChatRow, around = aroundWith()) {
  const cardOf = (next: ChatRow, nextAround: ChatAround) => (
    <ChatToolsProvider value={nextAround.tools}>
      <Card row={next} around={nextAround} />
    </ChatToolsProvider>
  );
  const shown = render(cardOf(row, around));
  return {
    ...shown,
    show: (next: ChatRow, nextAround = around) => shown.rerender(cardOf(next, nextAround)),
  };
}
