import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import type { CardMessage } from '@shared/chat.ts';
import { Providers } from '@/app/Providers.tsx';
import { standInForBrok, TEAM, type Sent } from '@/testing/access.tsx';
import type { ChatAround } from '../chat.ts';
import { ChatToolsProvider } from '../chatTools.ts';
import { chatNews } from '../testing.ts';
import { Card } from './Card.tsx';

const [brok, nova] = TEAM.team.map(bot => ({ ...bot, isRoom: false, members: null }));
if (!brok || !nova) throw new Error('The team for tests needs two Bots');
const around: ChatAround = { ...chatNews([]), bot: nova, mainBot: 'brok', team: [nova, brok], isLive: false };

export const HOSTILE = '<img src=x onerror=alert(1)>';
export const sent: Sent[] = [];
export const onProblem = vi.fn();
export const onQuote = vi.fn();
const tools = { ...chatNews([]).tools, note: onProblem, quote: onQuote };
let lastRow = 0;

export function resetBrok(answer: (sent: Sent) => unknown = () => ({ ok: true })) {
  cleanup();
  sent.length = 0;
  vi.clearAllMocks();
  standInForBrok(request => {
    sent.push(request);
    return answer(request);
  });
}

export function showCard(message: CardMessage) {
  const id = `row${++lastRow}`;
  const cardWith = (next: CardMessage) => (
    <Providers>
      <ChatToolsProvider value={tools}>
        <Card row={{ id, b: { kind: 'send-message', message: next } }} around={around} />
      </ChatToolsProvider>
    </Providers>
  );
  const { rerender, container } = render(cardWith(message));
  return { id, container, update: (next: CardMessage) => rerender(cardWith(next)) };
}

export const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
export const press = (name: string | RegExp, detail = 1) => fireEvent.click(button(name), { detail });
export const settle = () => new Promise(resolve => setTimeout(resolve, 20));
