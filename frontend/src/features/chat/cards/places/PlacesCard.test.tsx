import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Place, PlacesFound } from '@shared/handyCards.ts';
import { row } from '../../testing.ts';
import { aroundWith, asked, HOSTILE, showCard, startAgain, tools } from '../testing.tsx';
import { factsOf } from './placeWords.ts';

const spot = { lat: 38.71, lng: -9.143 };
const place = (name: string, more: Partial<Place> = {}): Place => ({
  name,
  address: `${name} street 1, Lisbon`,
  times: [],
  spot,
  ...more,
});
const ask = vi.fn();
const show = (places: PlacesFound) =>
  showCard(row('places', { kind: 'send-message', message: { type: 'places-card', places } }), {
    ...aroundWith(),
    tools: { ...tools, ask },
  });

beforeEach(startAgain);

test('says what helps to choose', () => {
  const walk = { minutes: 1, metres: 1250, path: [] };
  expect(factsOf(place('a', { rating: 4.5, kind: 'grill', walk }))).toBe(
    '4.5 stars, grill, 1 minute on foot (1.3 km)',
  );
  expect(factsOf(place('a', { kind: 'grill' }))).toBe('Grill');
  expect(factsOf(place('a'))).toBe('');
});

test('books the chosen time at the chosen place', () => {
  show({ people: 4, list: [place('Alta', { times: ['20:00', '21:30'] }), place('Lume')] });
  fireEvent.click(screen.getByRole('button', { name: '21:30' }));
  fireEvent.click(screen.getByRole('button', { name: 'Book 21:30 for four' }));
  expect(ask).toHaveBeenCalledWith('Book a table at Alta, Alta street 1, Lisbon, at 21:30 for four.');
  fireEvent.click(screen.getByTitle('Lume'));
  expect(screen.getByRole('heading', { name: 'Lume' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Book/ })).toBeNull();
});

test('calls through Brok, with nothing offered that is not there', async () => {
  show({ list: [place('Alta', { phone: '+351 21 000' })] });
  expect(screen.queryByRole('button', { name: 'Website' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Call +351 21 000' }));
  await vi.waitFor(() =>
    expect(asked).toEqual([{ action: 'call-number', input: { phone: '+351 21 000', isMessage: false } }]),
  );
});

test('works without a map, and shows words as words', () => {
  const lost: Place = { name: HOSTILE, address: 'Nowhere 1', times: [] };
  const { container } = show({ list: [lost] });
  expect(screen.queryByText('© OpenStreetMap')).toBeNull();
  expect(screen.getByRole('heading').textContent).toBe(HOSTILE);
  expect(container.querySelector('img')).toBeNull();
});

test('a photo that cannot be loaded leaves no empty box', () => {
  const { container } = show({ list: [place('Alta', { picture: 'https://a.test/a.jpg' })] });
  const photo = screen.getByRole('img', { name: 'Alta' });
  expect(photo.getAttribute('src')).toMatch(/^\/brok\/app\/outside-picture/);
  fireEvent.error(photo);
  expect(container.querySelector('img[alt="Alta"]')).toBeNull();
});
