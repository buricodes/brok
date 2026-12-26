import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AccountMenu, AddMenu, BotMenu, ModelMenu } from './index.ts';

const HOSTILE = '<img src=x onerror="window.broken=1">';
const names = () => screen.getAllByRole('button').map(button => button.textContent);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

const forBot = {
  onComputer: vi.fn(),
  onTasks: vi.fn(),
  onRoutines: vi.fn(),
  onAbout: vi.fn(),

  onFresh: vi.fn(),
};
const forModel = { onChoose: vi.fn(), onMore: vi.fn() };
const forFiles = { onAddFiles: vi.fn(), onPointAt: vi.fn(), onShowArea: vi.fn() };
const forAccount = {
  onAbout: vi.fn(),
  onLook: vi.fn(),
  onFinishSetUp: vi.fn(),
  onMobile: vi.fn(),
  onSettings: vi.fn(),
  onShortcuts: vi.fn(),
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

test('a Bot has a computer and routines, a room has neither', () => {
  const { rerender, container } = render(<BotMenu name={HOSTILE} isRoom={false} {...forBot} />);
  expect(container.querySelector('img')).toBeNull();
  expect(names()).toEqual(['Open computer', 'Tasks', 'Routines', `About ${HOSTILE}`, 'New conversation']);
  for (const name of ['Open computer', 'Tasks', 'Routines', /^About/, 'New conversation']) press(name);
  for (const action of Object.values(forBot)) expect(action).toHaveBeenCalledOnce();
  rerender(<BotMenu name="Garden" isRoom {...forBot} />);
  expect(names()).toEqual(['Tasks', 'About Garden', 'New conversation']);
});

test('ticks the model in use, also when it is not one of the quick ones', () => {
  const models = { opus: 'Opus', sonnet: 'Sonnet' };
  const other = { name: 'gpt-oss', where: 'This Mac' };
  const menu = (chosen: string) => (
    <ModelMenu botName="Nova" models={models} chosen={chosen} other={other} {...forModel} />
  );
  const { rerender } = render(menu('sonnet'));
  expect(screen.getByRole('button', { current: true }).textContent).toContain('Sonnet');
  expect(screen.queryByText('gpt-oss')).toBeNull();
  press(/^Opus/);
  expect(forModel.onChoose).toHaveBeenCalledExactlyOnceWith('opus');
  rerender(menu(''));
  expect(screen.getByRole('button', { current: true }).textContent).toContain('gpt-oss');
});

test('folders are only offered inside the Brok app', () => {
  const { rerender } = render(<AddMenu {...forFiles} />);
  expect(screen.queryByText('Add a folder')).toBeNull();
  rerender(<AddMenu {...forFiles} onAddFolder={vi.fn()} />);
  expect(screen.getByText('Add a folder')).toBeTruthy();
});

test('the account menu shows the account and hides setup when nothing is left', () => {
  const show = (left: number, percent: number) =>
    render(<AccountMenu news={{ name: HOSTILE, percent, left }} {...forAccount} />).container;
  const drawn = show(2, 42);
  expect(drawn.textContent).toContain(`${HOSTILE}42% used`);
  expect(drawn.querySelector('img')).toBeNull();
  expect(screen.getByRole('button', { name: /Finish setting up/ }).textContent).toContain('2 left');
  cleanup();
  expect(show(0, 0).textContent).not.toContain('% used');
  expect(screen.queryByRole('button', { name: /Finish setting up/ })).toBeNull();
});
