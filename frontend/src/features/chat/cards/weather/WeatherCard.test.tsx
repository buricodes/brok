import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Reminder, WeatherDay } from '@shared/handyCards.ts';
import { row } from '../../testing.ts';
import { asked, showCard, startAgain } from '../testing.tsx';
import { heightsOf, hourAt, rainOf } from './curve.ts';
import { skyAt, todayIn } from './weatherWords.ts';

const dateIn = (days: number) => {
  const day = new Date(Date.now() + days * 864e5);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    .map(part => String(part).padStart(2, '0'))
    .join('-');
};
const days: WeatherDay[] = [0, 1, 2].map(day => ({
  date: dateIn(day),
  high: 20 + day,
  low: 10,
  sky: day === 1 ? 'rain' : 'sun',
  hours: Array.from({ length: 24 }, (_, hour) => ({ temperature: hour + day, rain: 0, sky: 'sun' })),
}));
const show = (reminder?: Reminder) =>
  showCard(
    row('weather', {
      kind: 'send-message',
      message: {
        type: 'weather-card',
        weather: {
          place: 'Lisbon',
          hour: 20,
          readAt: Date.now(),
          offset: -new Date().getTimezoneOffset() * 60,
          days,
          ...(reminder && { reminder }),
        },
      },
    }),
  );

beforeEach(startAgain);

test('shows the hour asked about, and follows the pointer and the keys', () => {
  show();
  expect(screen.getByText('20°', { selector: 'p' })).toBeTruthy();
  expect(screen.getByText('Today at 20:00')).toBeTruthy();
  const hour = screen.getByRole('slider', { name: 'Hour of the day' });
  fireEvent.change(hour, { target: { value: '12' } });
  expect(screen.getByText('Today at 12:00')).toBeTruthy();
  expect(hour.getAttribute('aria-valuetext')).toBe('12:00, 12 degrees, Sunny');
  fireEvent.click(screen.getByRole('button', { name: /Rain, 10 to 21 degrees/ }));
  expect(screen.getByText('13°')).toBeTruthy();
});

test('today is the day it is in that town', () => {
  const late = Date.parse('2026-12-27T01:00Z');
  const town = { place: 'a', hour: 1, readAt: 0, days: [], offset: -8 * 3600 };
  expect([todayIn(town, late), todayIn({ ...town, offset: 3600 }, late)]).toEqual([
    '2026-12-26',
    '2026-12-27',
  ]);
});

test('night is clear, not sunny', () => {
  expect([skyAt('sun', 12), skyAt('sun', 22), skyAt('rain', 22)]).toEqual(['Sunny', 'Clear', 'Rain']);
});

test('the curve holds with one temperature all day', () => {
  const flat = Array.from({ length: 24 }, () => ({ temperature: 5, rain: 0, sky: 'cloud' as const }));
  expect(new Set(heightsOf(flat)).size).toBe(1);
  expect(heightsOf(flat).every(Number.isFinite)).toBe(true);
  expect(rainOf(flat)).toEqual([]);
  expect([hourAt(-1), hourAt(0.5), hourAt(2)]).toEqual([0, 12, 23]);
});

test('switches the reminder on and off', async () => {
  const at = `${dateIn(1)}T18:00`;
  show({ at, text: 'Take a jacket' });
  fireEvent.click(screen.getByRole('button', { name: 'Remind me before I leave' }));
  await vi.waitFor(() =>
    expect(asked).toEqual([
      { action: 'weather-remind', input: { agentId: 'nova', id: 'weather', isWanted: true } },
    ]),
  );
  startAgain();
  show({ at, text: 'Take a jacket', routine: 'rt_1' });
  expect(screen.getByRole('button', { name: 'I remind you tomorrow 18:00' })).toBeTruthy();
});

test('a reminder for a time that is over is not offered', () => {
  show({ at: '2020-01-01T10:00', text: 'Late' });
  expect(screen.queryByRole('button', { name: /Remind/i })).toBeNull();
});
