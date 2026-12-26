import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInBrok } from '@/testing/brok.ts';
import { SkillPage } from './index.ts';

const HOSTILE = '<img src=x onerror="window.broken=1">';
const story = {
  id: 's1',
  name: 'x-growth',
  versions: [
    { key: 1, at: 1, body: 'Post once a day' },
    { key: 2, at: 2, body: `Post twice a day ${HOSTILE}` },
  ],
};
const onBack = vi.fn();
const onProblem = vi.fn();
const answers: Record<string, unknown> = {};
let asked: ReturnType<typeof standInBrok>;

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(answers, { 'skill-story': story, 'skill-use': { undo: 7 } });
  asked = standInBrok(answers);
});
afterEach(async () => {
  cleanup();
  await settle();
  vi.unstubAllGlobals();
});

const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 20)));
async function open() {
  const drawn = render(
    <Providers>
      <SkillPage
        agentId="nova"
        skillId="s1"
        bot={{ id: 'nova', name: 'Nova', shape: '', color: '' }}
        mainBot="brok"
        onShown={vi.fn()}
        onTop={vi.fn()}
        onBack={onBack}
        onProblem={onProblem}
      />
    </Providers>,
  );
  await waitFor(() => expect(drawn.container.textContent || onBack.mock.calls.length).toBeTruthy());
  await settle();
  return drawn.container;
}
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole('button', { name })));
const used = () => asked.mock.calls.filter(([action]) => action === 'skill-use').map(call => call[1]);

test('the text of a skill never becomes code', async () => {
  const page = await open();
  expect(page.textContent).toContain(HOSTILE.slice(0, 8));
  expect(page.querySelector('img')).toBeNull();
});

test('going back to a version can be undone', async () => {
  await open();
  expect(screen.queryByRole('button', { name: 'Go back to this one' })).toBeNull();
  await press(/First version/);
  await press('Go back to this one');
  expect(used()).toEqual([{ agentId: 'nova', id: 's1', key: 1 }]);
  expect(screen.getByRole('status').textContent).toBe('Nova uses this version from now on.');
  await press('Undo');
  expect(used().at(-1)).toEqual({ agentId: 'nova', id: 's1', key: 7, undo: true });
  expect(screen.getByRole('button', { name: 'Go back to this one' })).toBeTruthy();
});

test('a refused change says why', async () => {
  answers['skill-use'] = new Error('Not today');
  await open();
  await press(/First version/);
  await press('Go back to this one');
  expect(onProblem).toHaveBeenCalledWith('Not today');
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

test('a skill that cannot be read goes back', async () => {
  answers['skill-story'] = new Error('Gone');
  await open();
  expect(onProblem).toHaveBeenCalledWith('Gone');
  expect(onBack).toHaveBeenCalledOnce();
});
