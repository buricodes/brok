import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FACE_SHAPES } from '@shared/faces/index.ts';
import { nextLine } from './lines.ts';
import { waitingScene } from './scene.ts';
import { WaitingChat, type ChatWait } from './WaitingChat.tsx';

const NOVA = { id: 'nova', name: 'Nova', shape: 'cloud', color: 'violet', isRoom: false, members: null };
const LATE = 'This is taking longer than it should.';
const onTryAgain = vi.fn();
const onGone = vi.fn();

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useFakeTimers();
  Element.prototype.animate = vi.fn();
});
afterEach(() => vi.useRealTimers());

const later = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const scene = (wait: Exclude<ChatWait, 'none'>) => (
  <WaitingChat bot={NOVA} mainBot="brok" wait={wait} onTryAgain={onTryAgain} onGone={onGone} />
);

test('the Bot thinks, says two lines, and only then says that it takes long', () => {
  render(scene('slow'));
  expect(screen.getByText('Getting your chat with Nova')).toBeTruthy();
  later(6000);
  expect(screen.queryByText(LATE)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  later(2000);
  expect(screen.getByText(LATE)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onTryAgain).toHaveBeenCalledOnce();
});

test('when the messages are there the Bot stops talking at once and is gone soon after', () => {
  const { rerender } = render(scene('slow'));
  later(700);
  rerender(scene('leaving'));
  expect(screen.queryByText('Getting your chat with Nova')).toBeNull();
  later(290);
  expect(onGone).not.toHaveBeenCalled();
  later(20);
  expect(onGone).toHaveBeenCalledOnce();
});

test('a chat that cannot be read says so', () => {
  render(scene('failed'));
  later(1200);
  expect(screen.getByText('I could not get this chat.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
});

test('every line has room to be said, and none has a dash', () => {
  for (const shape of [...FACE_SHAPES, 'unknown'])
    for (let turn = 0; turn < 3; turn++) {
      const line = nextLine({ ...NOVA, id: shape, shape }, 'brok');
      expect(line).toMatch(/^[A-Z][^–—-]+[.?!]$/);
      const times = waitingScene(line, line).map(({ at }) => at);
      expect(times).toEqual(times.toSorted((a, b) => a - b));
    }
});
