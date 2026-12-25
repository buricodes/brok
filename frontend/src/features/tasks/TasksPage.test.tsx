import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Task } from '@shared/tasks.ts';
import { showWithQueries, standInForBrok, type Sent } from '@/testing/access.tsx';
import { TasksPage } from './TasksPage.tsx';
import { madeUpTask, TEAM } from './testing.ts';
import type { TasksControls } from './useControls.ts';
import { newTask } from './view.ts';

let tasks: Task[];
let sent: Sent[];
let failing: string | null;
let controls: TasksControls | null;
const onNotice = vi.fn();
const onOpenChat = vi.fn();

const answers: Record<string, () => unknown> = {
  board: () => ({ now: 1, tasks: structuredClone(tasks), soon: [], needs: 0 }),
  'task-hand': () => ({ id: 'new' }),
  'task-move': () => ({ text: 'Said it' }),
};

beforeEach(() => {
  HTMLElement.prototype.getAnimations = () => [];
  sent = [];
  failing = null;
  newTask.clear();
  onNotice.mockClear();
  onOpenChat.mockClear();
  standInForBrok(call => {
    if (call.action !== 'board') sent.push(call);
    if (call.action === failing) return { error: 'Brok did not answer' };
    return answers[call.action]?.() ?? {};
  });
});

afterEach(cleanup);

async function show(...shown: Task[]) {
  tasks = shown;
  showWithQueries(
    <TasksPage
      lookUpTeam={() => TEAM}
      onReady={given => (controls = given)}
      onOpenChat={onOpenChat}
      onOpenComputer={() => {}}
      onNotice={onNotice}
    />,
  );
  if (shown.length) await screen.findAllByRole('button', { name: shown[0]?.name });
  else await screen.findByText('Everyone is free');
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

test('removing asks first, and a no sends nothing', async () => {
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  await show(madeUpTask({ state: 'held' }));
  press('Water the plants');
  press('Remove');
  await waitFor(() => expect(confirm).toHaveBeenCalledWith('Remove “Water the plants” from your tasks?'));
  expect(sent).toEqual([]);
  confirm.mockReturnValue(true);
  press('Remove');
  await waitFor(() => expect(sent).toEqual([{ action: 'task-move', body: { do: 'remove', id: 't1' } }]));
});

test('an approval pressed twice is sent once, with the answer that was pressed', async () => {
  const opts: Task['opts'] = [
    { t: 'Allow', act: 'approve', v: 1, main: true },
    { t: 'Don’t allow', act: 'approve', v: 2 },
  ];
  await show(madeUpTask({ state: 'need', ask: 'May I?', askKind: 'approval', pid: 'p1', opts }));
  press('Don’t allow');
  press('Allow');
  await waitFor(() => expect(onNotice).toHaveBeenCalledWith('Nova is carrying on'));
  expect(sent).toEqual([{ action: 'approve', body: { requestId: 'p1', resolution: 2 } }]);
});

test('names, questions and results from Bots are shown as words', async () => {
  const attack = '<img src=x onerror="window.hit = 1">';
  await show(madeUpTask({ state: 'need', name: attack, ask: attack, brief: attack, askKind: 'asked' }));
  press(attack);
  expect(screen.getAllByText(attack).length).toBeGreaterThan(3);
  expect(document.querySelector('[onerror]')).toBeNull();
});

test('news changes a row without making it again', async () => {
  await show(madeUpTask({}));
  const row = document.querySelector('[data-task="t1"]');
  const face = row?.querySelector('[data-face]');
  tasks = [madeUpTask({ step: { verb: 'Writing', rest: 'the answer', kind: 'edit' } })];
  await act(async () => controls?.refresh());
  expect(screen.getByText('Writing')).toBeTruthy();
  expect(document.querySelector('[data-task="t1"]')).toBe(row);
  expect(row?.querySelector('[data-face]')).toBe(face);
});

test('a task is handed to the chosen Bot and the words are cleared', async () => {
  await show();
  const field = screen.getByLabelText('What needs doing?');
  press('Nova');
  fireEvent.change(field, { target: { value: '  Buy tea ' } });
  press('Hand over');
  await waitFor(() =>
    expect(sent).toEqual([{ action: 'task-hand', body: { agentId: 'nova', text: 'Buy tea' } }]),
  );
  await waitFor(() => expect(field).toHaveProperty('value', ''));
});

test('an empty task is not sent', async () => {
  await show();
  press('Hand over');
  expect(sent).toEqual([]);
  expect(document.activeElement).toBe(screen.getByLabelText('What needs doing?'));
});

test('words that could not be sent come back', async () => {
  await show(madeUpTask({}));
  press('Water the plants');
  const field = screen.getByLabelText('Tell Nova something');
  fireEvent.change(field, { target: { value: 'Use the blue can' } });
  failing = 'task-move';
  press('Send');
  await waitFor(() => expect(onNotice).toHaveBeenCalledWith('Brok did not answer'));
  expect(field).toHaveProperty('value', 'Use the blue can');
});

test('a question shown elsewhere opens the chat', async () => {
  await show(madeUpTask({ id: 'ask:1', state: 'need', live: true, askKind: 'form', ask: 'Fill this in' }));
  press('Open chat');
  await waitFor(() => expect(onOpenChat).toHaveBeenCalledWith('nova'));
  expect(sent).toEqual([]);
});

test('Escape closes the open task', async () => {
  await show(madeUpTask({}));
  press('Water the plants');
  fireEvent.keyDown(screen.getByRole('region', { name: 'Water the plants' }), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Water the plants' })).toBeNull());
});

test('one task with missing words does not hide the others', async () => {
  await show(madeUpTask({}), {
    ...madeUpTask({ id: 't2', state: 'need' }),
    ask: undefined,
  } as unknown as Task);
  expect(screen.getByText('Needs you')).toBeTruthy();
});
