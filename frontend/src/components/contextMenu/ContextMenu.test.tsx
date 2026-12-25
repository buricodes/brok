import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ContextMenuLayer } from './ContextMenu.tsx';
import { contextMenus, type MenuRequest } from './ContextMenus.ts';

const settled = () => act(() => new Promise(resolve => setTimeout(resolve, 20)));
const menu = () => screen.getByRole('menu');
const press = (key: string) => fireEvent.keyDown(menu(), { key });

function open(request: Partial<MenuRequest> = {}) {
  const run = vi.fn();
  act(() =>
    contextMenus.open({
      x: 10,
      y: 10,
      title: 'Nova',
      items: [
        { label: 'Open', run },
        null,
        { label: 'Send to', sub: () => [{ label: 'Nova', run }] },
        { label: 'Delete', risky: true, run },
        { label: 'Pause', off: true, run },
      ],
      ...request,
    }),
  );
  return run;
}

beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  Element.prototype.animate = () => ({ finished: Promise.resolve() }) as unknown as Animation;
  render(<ContextMenuLayer />);
});
afterEach(async () => {
  act(() => contextMenus.close());
  await settled();
  cleanup();
});

test('a press runs the item once and closes the menu', async () => {
  const run = open();
  fireEvent.click(screen.getByText('Open'));
  fireEvent.click(screen.getByText('Open'));
  await settled();
  expect(run).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu')).toBeNull();
});

test('a risky item asks first, and pointing elsewhere takes the question back', async () => {
  const run = open();
  fireEvent.click(screen.getByText('Delete'));
  expect(screen.getByText('Click again to be sure')).toBeTruthy();
  fireEvent.pointerMove(screen.getByText('Open'));
  expect(screen.queryByText('Click again to be sure')).toBeNull();
  fireEvent.click(screen.getByText('Delete'));
  await settled();
  expect(run).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Click again to be sure'));
  await settled();
  expect(run).toHaveBeenCalledTimes(1);
});

test('an item that is off does nothing', async () => {
  const run = open();
  fireEvent.click(screen.getByText('Pause'));
  await settled();
  expect(run).not.toHaveBeenCalled();
  expect(menu()).toBeTruthy();
});

test('the keyboard moves, opens a second page, goes back and chooses', async () => {
  const run = open();
  press('ArrowUp');
  expect(menu().getAttribute('aria-activedescendant')).toMatch(/-3$/);
  press('s');
  press('ArrowRight');
  expect(screen.getByText('Nova')).toBeTruthy();
  press('Escape');
  expect(screen.getByText('Delete')).toBeTruthy();
  press('ArrowDown');
  press('Enter');
  await settled();
  expect(run).toHaveBeenCalledTimes(1);
});

test('a failure is told, and a press outside only closes', async () => {
  const onError = vi.fn();
  const problem = new Error('No');
  open({ onError, items: [{ label: 'Open', run: () => Promise.reject(problem) }] });
  fireEvent.click(screen.getByText('Open'));
  await settled();
  expect(onError).toHaveBeenCalledWith(problem);

  const onClose = vi.fn();
  open({ onClose });
  const outside = vi.fn();
  document.body.addEventListener('click', outside, { once: true });
  fireEvent.pointerDown(document.body, { button: 0 });
  fireEvent.click(document.body);
  await settled();
  expect(outside).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledWith('left');
  document.body.removeEventListener('click', outside);
});
