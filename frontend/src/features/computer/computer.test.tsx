import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import { standInBrok } from '@/testing/brok.ts';
import type { ComputerNews } from './fresh/useFreshStart.ts';
import { FreshComputer, TakeOver } from './index.ts';
import type { TakeOverNews } from './TakeOver.tsx';

const { Follow, put } = standInNews<TakeOverNews>();

const bot = { id: 'nova', name: 'Nova', shape: '', color: '' };
const onProblem = vi.fn();
let answers: Record<string, unknown> = {};
let asked: ReturnType<typeof standInBrok>;
let tell: (news: ComputerNews) => void;

beforeEach(() => {
  vi.clearAllMocks();
  answers = { 'box-plan': { can: true, shared: true } };
  asked = standInBrok(answers);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const listen = (hear: typeof tell) => {
  tell = hear;
  return () => undefined;
};
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 20)));
const press = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })));
const sent = (action: string) => asked.mock.calls.filter(([name]) => name === action).map(call => call[1]);

async function openFresh() {
  render(
    <Providers>
      <FreshComputer
        bot={bot}
        mainBot="brok"
        isWorking={false}
        listen={listen}
        onShown={vi.fn()}
        onBack={vi.fn()}
        onProblem={onProblem}
      />
    </Providers>,
  );
  await settle();
}
async function openTakeOver(news: Partial<TakeOverNews> = {}) {
  const onEnd = vi.fn(async () => undefined);
  const drawn = render(
    <Providers>
      <Follow>{news => <TakeOver news={news} onEnd={onEnd} onProblem={onProblem} />}</Follow>
    </Providers>,
  );
  put({ isOpen: true, bot, mainBot: 'brok', isWorking: false, handOff: null, ...news });
  await settle();
  return { onEnd, frame: () => drawn.container.querySelector('iframe') };
}

test('nothing is cleared until Start fresh is pressed on the page that explains it', async () => {
  await openFresh();
  expect(screen.getByText(/This cannot be undone/)).toBeTruthy();
  expect(sent('box-renew')).toEqual([]);
  await press('Leave shared logins out too');
  await press('Start fresh');
  expect(sent('box-renew')).toEqual([{ agentId: 'nova', alone: true }]);
  expect(screen.getByRole('status').textContent).toBe('Nova has a clean computer');
});

test('a computer that cannot start fresh says why and offers nothing to press', async () => {
  answers['box-plan'] = { can: false, why: 'Docker is closed' };
  await openFresh();
  expect(screen.getByRole('alert').textContent).toBe('Docker is closed');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Start fresh' }).disabled).toBe(true);
});

test('a working Bot has to stop first', async () => {
  await openFresh();
  act(() => tell({ isWorking: true }));
  expect(screen.queryByRole('button', { name: 'Start fresh' })).toBeNull();
  await press('Stop Nova');
  expect(sent('interrupt')).toEqual([{ agentId: 'nova' }]);
});

test('a failed fresh start goes back to the question', async () => {
  answers['box-renew'] = new Error('Docker stopped');
  await openFresh();
  await press('Start fresh');
  expect(screen.getByRole('alert').textContent).toBe('Docker stopped');
  expect(screen.getByRole('button', { name: 'Start fresh' })).toBeTruthy();
});

test('taking over shows only an own address and keeps the computer awake', async () => {
  answers.box = { vncUrl: 'http://localhost:6080/vnc.html' };
  const { onEnd, frame } = await openTakeOver();
  expect(frame()?.getAttribute('src')).toBe('http://localhost:6080/vnc.html');
  expect(sent('box-hold')).toEqual([{ agentId: 'nova' }]);
  await press('Hand back');
  expect(onEnd).toHaveBeenCalledOnce();
});

test.each(['https://evil.example/vnc.html', 'javascript:alert(1)'])('%s is not opened', async vncUrl => {
  answers.box = { vncUrl };
  const { frame } = await openTakeOver();
  expect(frame()).toBeNull();
});

test('a hand off shows what the Bot asked for', async () => {
  await openTakeOver({ handOff: '<b>Sign in</b>', isWorking: true });
  expect(screen.getByText('<b>Sign in</b>')).toBeTruthy();
  expect(screen.getByRole('button', { name: "I'm done" })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Stop Nova' })).toBeNull();
});
