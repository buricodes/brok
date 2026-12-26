import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Plan } from '@shared/handyCards.ts';
import { row } from '../../testing.ts';
import { aroundWith, asked, showCard, startAgain, tools } from '../testing.tsx';
import { partsOf } from './planText.ts';

const plan: Plan = {
  text: 'You fly TP 941 at 07:25. Call +351 21 000. Lunch is at 12:30.',
  list: [
    { words: 'TP 941', title: 'To Lisbon', follow: 'the flight TP 941' },
    { words: '+351 21 000', title: 'If you are late', phone: '+351 21 000' },
    { words: '12:30', title: 'Lunch', start: '2099-01-01T12:30' },
  ],
};
const ask = vi.fn();
const show = (shown = plan) =>
  showCard(row('plan', { kind: 'send-message', message: { type: 'plan-card', plan: shown } }), {
    ...aroundWith(),
    tools: { ...tools, ask },
  });
const word = (name: string) => screen.getByRole('button', { name, pressed: false });

beforeEach(startAgain);

test('finds the words in the text, in order', () => {
  expect(partsOf(plan)).toEqual([
    'You fly ',
    { words: 'TP 941', place: 0 },
    ' at 07:25. Call ',
    { words: '+351 21 000', place: 1 },
    '. Lunch is at ',
    { words: '12:30', place: 2 },
    '.',
  ]);
  const twice = { text: 'Friday and Friday', list: [1, 2].map(n => ({ words: 'Friday', title: `${n}` })) };
  expect(partsOf(twice)).toHaveLength(3);
});

test('a word opens its own part of the day', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Tell me if it changes' }));
  expect(ask).toHaveBeenCalledWith('Tell me if this changes: the flight TP 941');
  fireEvent.click(word('+351 21 000'));
  fireEvent.click(await screen.findByRole('button', { name: 'Send a message' }));
  await vi.waitFor(() =>
    expect(asked).toEqual([{ action: 'call-number', input: { phone: '+351 21 000', isMessage: true } }]),
  );
});

test('a page that moves under a still pointer changes nothing', () => {
  show();
  fireEvent.pointerMove(word('12:30'), { movementX: 0, movementY: 0 });
  expect(screen.getByRole('button', { name: 'TP 941' }).getAttribute('aria-pressed')).toBe('true');
});

test('adds to the calendar once', async () => {
  const { show: change } = show();
  fireEvent.click(word('12:30'));
  fireEvent.click(await screen.findByRole('button', { name: 'Add to calendar' }));
  await vi.waitFor(() =>
    expect(asked).toEqual([{ action: 'plan-calendar', input: { agentId: 'nova', id: 'plan', place: 2 } }]),
  );
  const list = plan.list.map(item => (item.start ? { ...item, isInCalendar: true } : item));
  change(row('plan', { kind: 'send-message', message: { type: 'plan-card', plan: { ...plan, list } } }));
  const steps = within(screen.getByRole('list'));
  expect(steps.getByRole<HTMLButtonElement>('button', { name: 'In your calendar' }).disabled).toBe(true);
});
