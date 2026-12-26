import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { START_LOOK, type Look } from './look.ts';
import { LookPanel } from './LookPanel.tsx';

const onChange = vi.fn();
const onStartOver = vi.fn();
const show = (part: Partial<Look> = {}) =>
  render(<LookPanel look={{ ...START_LOOK, ...part }} onChange={onChange} onStartOver={onStartOver} />);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test('every choice is told at once', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Paper' }));
  fireEvent.click(screen.getByRole('button', { name: 'Accent: blue' }));
  fireEvent.click(screen.getByRole('button', { name: 'Your messages: green' }));
  fireEvent.click(screen.getByRole('button', { name: 'Book' }));
  fireEvent.change(screen.getByRole('slider', { name: 'Size of the text' }), { target: { value: '18' } });
  expect(onChange.mock.calls.slice(0, 5).map(([part]) => part)).toEqual([
    { theme: 'paper' },
    { accent: 'blue' },
    { bubble: 'green' },
    { letters: 'book' },
    { size: 18 },
  ]);
});

test('going back is only offered after a change', () => {
  show();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Back to how it was' }).disabled).toBe(true);
  cleanup();
  show({ theme: 'snow' });
  expect(screen.getByRole('button', { name: 'Snow' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Back to how it was' }));
  expect(onStartOver).toHaveBeenCalledOnce();
});
