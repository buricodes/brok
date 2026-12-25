import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LookDialog, NewBotDialog, NewRoomDialog, UpdateDialog } from './index.ts';
import { surprisingLook, whoSharesLook } from './looks.ts';

const HOSTILE = '<img src=x onerror="window.broken=1">';
const asked = vi.fn();
let answer: () => Response;

beforeEach(() => {
  asked.mockReset();
  answer = () => Response.json({ ok: true, agent: { id: 'moss' } });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', async (address: string, { body }: { body: string }) => {
    asked(address, JSON.parse(body));
    return answer();
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const refuse = () => {
  answer = () => Response.json({ error: 'Not today' }, { status: 400 });
};
const click = (part: HTMLElement) => act(async () => void fireEvent.click(part));
const press = (name: string) => click(screen.getByRole('button', { name }));
const fill = (value: string) => fireEvent.change(screen.getByLabelText('Name'), { target: { value } });
const isOff = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name }).disabled;

test('a new Bot needs a name and is made once', async () => {
  const onMade = vi.fn();
  render(
    <NewBotDialog
      onMade={onMade}
      onProblem={vi.fn()}
      onReadyBots={vi.fn()}
      onNewRoom={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  expect(isOff('Create')).toBe(true);
  fill('  Moss ');
  await press('star');
  await click(screen.getByTitle('green'));
  await press('Create');
  expect(asked.mock.calls).toEqual([
    ['/brok/app/bot-create', { name: 'Moss', shape: 'star', color: 'green' }],
  ]);
  expect(onMade).toHaveBeenCalledWith('moss');
  expect(isOff('Create')).toBe(true);
});

test('a refused look says why and can be tried again', async () => {
  refuse();
  const onProblem = vi.fn();
  const bot = { id: 'nova', name: HOSTILE, shape: 'star', color: 'green' };
  const drawn = render(
    <LookDialog bot={bot} others={[]} onSaved={vi.fn()} onProblem={onProblem} onClose={vi.fn()} />,
  );
  expect(screen.getByText(`Change how ${HOSTILE} looks`)).toBeTruthy();
  expect(drawn.container.querySelector('img')).toBeNull();
  await press('Save');
  expect(onProblem).toHaveBeenCalledWith('Not today');
  expect(isOff('Save')).toBe(false);
});

test('says who already looks like this', () => {
  const green = { shape: 'star', color: 'green' };
  const named = (name: string, shape = 'star') => ({ name, shape, color: 'green' });
  expect(whoSharesLook(green, [])).toBe('Nobody else has this colour');
  expect(whoSharesLook(green, [named('Fern', 'pebble')])).toBe('Fern has this colour too');
  expect(whoSharesLook(green, [named('Fern'), named('Oak')])).toBe('Fern and Oak look exactly like this');
  expect(
    whoSharesLook(
      green,
      ['Fern', 'Oak', 'Elm'].map(name => named(name)),
    ),
  ).toBe('Fern, Oak and 1 more look exactly like this');
});

test('a surprise always changes the shape and the colour', () => {
  for (let turn = 0; turn < 60; turn++) {
    const look = surprisingLook({ shape: 'star', color: 'green' }, []);
    expect(look.shape).not.toBe('star');
    expect(look.color).not.toBe('green');
  }
});

test('a room is made with the ticked Bots', async () => {
  const onMade = vi.fn();
  const bots = [
    { id: 'nova', name: 'Nova', shape: '', color: '' },
    { id: 'oak', name: HOSTILE, shape: '', color: '' },
  ];
  render(<NewRoomDialog bots={bots} mainBot="Brok" onMade={onMade} onProblem={vi.fn()} onClose={vi.fn()} />);
  fill('Garden');
  await click(screen.getByRole('checkbox', { name: HOSTILE }));
  await press('Create');
  expect(asked).toHaveBeenCalledWith('/brok/app/room-create', { name: 'Garden', members: ['oak'] });
  expect(onMade).toHaveBeenCalledWith('moss');
});

const update = {
  latest: '9.9.9',
  current: '0.3.2',
  notes: `**New in Brok 9.9.9**\n\n${HOSTILE} [read](javascript:alert(1))`,
  address: 'javascript:alert(1)',
  canInstall: true,
  onStarted: vi.fn(),
  onProblem: vi.fn(),
  onClose: vi.fn(),
};

test('release notes are plain words with safe links only', () => {
  const { container } = render(<UpdateDialog {...update} canInstall={false} />);
  expect(container.textContent).toContain(HOSTILE);
  expect(container.textContent).not.toContain('New in Brok');
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('[href^="javascript"]')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Update now' })).toBeNull();
});

test('a refused update says why and can be tried again', async () => {
  refuse();
  render(<UpdateDialog {...update} />);
  await press('Update now');
  expect(asked).toHaveBeenCalledWith('/brok/update/install', {});
  expect(update.onProblem).toHaveBeenCalledWith('Not today');
  expect(update.onStarted).not.toHaveBeenCalled();
  expect(isOff('Update now')).toBe(false);
});

test('after an update the news has nothing left to install', () => {
  render(<UpdateDialog {...update} isInstalled />);
  expect(screen.getByText('What is new in Brok 0.3.2')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Update now' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
});
