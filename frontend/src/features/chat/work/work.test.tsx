import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { RowBody } from '@shared/chat.ts';
import { row } from '../testing.ts';
import { answerWith, asksFor, newsArrives, showChat, startChat, toldUser } from '../testingScreen.tsx';
import { factsOf, quietFor } from './readings.ts';
import { stepKindOf } from './stepKinds.ts';
import { stripOf, testCountsIn } from './testCounts.ts';

const step = (id: string, b: Partial<RowBody> = {}) =>
  row(id, { kind: 'tool-call', name: 'runCommand', status: 'done', timestampMs: 1000, ...b });
const run = (id: string, cmd: string, b: Partial<RowBody> = {}) => step(id, { detail: { cmd }, ...b });
const reading = { running: true, isResting: false, cpu: 0, netBps: 0, commands: [], lastActAt: 0 };
const liveCalls = () => asksFor('live').length;

beforeEach(startChat);
afterEach(() => void vi.useRealTimers());

test('a finished block opens, and a step shows its result as plain words', () => {
  showChat([
    run('w1', 'ls', { result: '<b onclick=x>out</b>' }),
    run('w2', 'npm run build', { status: 'failed' }),
  ]);
  fireEvent.click(screen.getByRole('button', { name: /2 steps.*1 failed/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Ran ls' }));
  expect(screen.getByText('<b onclick=x>out</b>').tagName).toBe('PRE');
  expect(document.querySelector('[onclick]')).toBeNull();
});

test('opening a block at the end of the chat keeps the end in view, further up it leaves your place', () => {
  const chat = document.createElement('div');
  chat.id = 'chat';
  document.body.append(chat);
  const heightIs = (value: number) =>
    Object.defineProperty(chat, 'scrollHeight', { configurable: true, value });
  Object.defineProperty(chat, 'clientHeight', { value: 500 });
  showChat([run('e1', 'ls')]);
  heightIs(1000);
  chat.scrollTop = 480;
  fireEvent.click(screen.getByRole('button', { name: /1 step/ }));
  expect(chat.scrollTop).toBe(1000);
  chat.scrollTop = 100;
  fireEvent.click(screen.getByRole('button', { name: /1 step/ }));
  expect(chat.scrollTop).toBe(100);
  chat.remove();
});

test('a live block shows the last three steps and opens the earlier ones', () => {
  showChat(
    ['l1', 'l2', 'l3', 'l4', 'l5'].map(id => run(id, id)),
    { isLive: true },
  );
  expect(screen.queryByRole('button', { name: 'Ran l1' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '2 earlier steps' }));
  expect(screen.getByRole('button', { name: 'Ran l1' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Hide 2 earlier steps' }));
  expect(screen.queryByRole('button', { name: 'Ran l1' })).toBeNull();
});

test('a step arrives with its animation once, not again when the next one comes', async () => {
  const first = run('once1', 'one');
  const lineOf = (name: string) => screen.getByRole('button', { name }).parentElement;
  const { unmount } = showChat([first], { isLive: true });
  const line = lineOf('Ran one');
  expect(line?.className).toContain('animate-work-step-in');
  await newsArrives([first, run('once2', 'two')], { isLive: true });
  expect(lineOf('Ran one')).toBe(line);
  unmount();
  showChat([first], { isLive: true });
  expect(lineOf('Ran one')?.className).not.toContain('animate-work-step-in');
});

test('readings are asked for every two seconds, only while the Bot works', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  answerWith({ ...reading, commands: [{ cmd: 'sleep 60', secs: 3 }] });
  const pending = run('p1', 'sleep 60', { status: 'pending' });
  showChat([pending], { isLive: true });
  await waitFor(() => expect(screen.getByText(/1 command running/)).toBeTruthy());
  const before = liveCalls();
  await act(() => vi.advanceTimersByTimeAsync(4100));
  expect(liveCalls() - before).toBe(2);
  await newsArrives([{ ...pending, b: { ...pending.b, status: 'done' } }], { isLive: false });
  const after = liveCalls();
  await act(() => vi.advanceTimersByTimeAsync(6000));
  expect(liveCalls()).toBe(after);
});

test('stopping a step is asked once and a refusal is told', async () => {
  answerWith({ error: 'Nothing is running' });
  showChat([run('s1', 'sleep 60', { status: 'pending' })], { isLive: true });
  const stop = screen.getByRole('button', { name: 'Stop step' });
  fireEvent.click(stop);
  fireEvent.click(stop);
  await waitFor(() => expect(toldUser).toHaveBeenCalledWith('Nothing is running'));
  expect(asksFor('stop-step')).toEqual([{ agentId: 'nova' }]);
});

test('kinds of steps, test results and readings are read from the words', () => {
  const kindOf = (cmd: string) => stepKindOf(run('k', cmd).b);
  expect(['npm test', 'npm install x', 'npm run build', 'ls'].map(kindOf)).toEqual([
    'test',
    'install',
    'build',
    'run',
  ]);
  expect(testCountsIn('✗ first thing\n12 passed\n3 failed')).toEqual({
    passed: 12,
    failed: 3,
    names: ['first thing'],
  });
  expect(testCountsIn('nothing here')).toBeNull();
  const strip = stripOf({ passed: 999, failed: 1, names: [] });
  expect([strip.length, strip.filter(Boolean).length]).toEqual([160, 1]);
  expect(factsOf(reading)).toEqual([{ before: 'processor idle' }]);
  expect(quietFor({ ...reading, lastActAt: 1 }, 600_001)).toBe(600_000);
  expect(quietFor({ ...reading, cpu: 90, lastActAt: 1 }, 600_001)).toBe(0);
});

test('a job that only left something running says what, and can stop it', async () => {
  answerWith({ ...reading, isResting: true, commands: [{ cmd: 'npm exec vite', secs: 125 }] });
  showChat([row('done', { content: 'The website is up' })], { isLive: true });
  await screen.findByText('npm exec vite');
  screen.getByText('2m 05s');
  expect(screen.queryByText(/Thinking/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Stop it' }));
  await waitFor(() => expect(asksFor('stop-step')).toHaveLength(1));
});
