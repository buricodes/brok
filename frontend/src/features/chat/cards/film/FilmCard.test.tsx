import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { FilmInMaking, ReadyFilm } from '@shared/film.ts';
import { answerWith, cardBox, HOSTILE } from '../testing.tsx';
import { filmViewOf } from './FilmView.ts';
import { partAt, shareOfPart } from './filmTimes.ts';

vi.mock('./notePicture.ts', () => ({ pictureOfNote: async () => new Blob(['picture']) }));

const titles = ['Pick the bread', HOSTILE, 'Pay'];
const film: ReadyFilm = {
  status: 'ready',
  title: 'Order bread',
  parts: titles.map((title, place) => ({ title, from: place * 2 })),
  seconds: 6,
  width: 640,
  height: 400,
  file: '/films/bread.mp4',
  open: { url: 'http://localhost:1/' },
};
const making: FilmInMaking = {
  status: 'filming',
  title: 'Order bread',
  parts: titles.map(title => ({ title })),
  at: 1,
  turn: 2,
  why: 'It never appeared',
};
const message = (shown: ReadyFilm | FilmInMaking) => ({ type: 'film-card', film: shown });
const onNote = vi.fn();
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const video = () => document.querySelector('video') as HTMLVideoElement;

beforeEach(() => {
  vi.clearAllMocks();
  filmViewOf('row1').change({ mode: 'watch', notes: [], seconds: 0, isGone: false });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined);
});

test('a film being made shows where it is, and why it stopped', () => {
  const { container, change } = cardBox().show(message(making));
  expect(screen.getByRole('status').textContent).toBe('Nova tries it from start to finish again');
  expect(container.textContent).toContain('Filming, try 2');
  expect(container.querySelector('img')).toBeNull();
  change(message({ ...making, status: 'stopped' }));
  expect(screen.getByRole('status').textContent).toBe('There is no film this time');
  expect(container.textContent).toContain('It never appeared');
});

test('notes go to the Bot with a picture of each spot', async () => {
  const { asked, answer } = answerWith({
    'upload-begin': () => ({ url: '/upload/t1', token: 't1' }),
    'upload-done': () => ({ path: '/pictures/1.jpg' }),
  });
  vi.stubGlobal('fetch', answer);
  cardBox({ note: onNote }).show(message(film));
  press('Point at something');
  press('Send to Nova');
  expect(onNote).toHaveBeenLastCalledWith('Click a spot in the film first');
  vi.spyOn(video(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));
  for (let presses = 0; presses < 4; presses++) fireEvent.click(video(), { clientX: 100, clientY: 25 });
  expect(screen.getAllByRole('textbox')).toHaveLength(3);
  expect(document.activeElement).toBe(screen.getAllByRole('textbox')[2]);
  press('Send to Nova');
  expect(onNote).toHaveBeenLastCalledWith('Write what should change first');
  fireEvent.change(screen.getAllByRole('textbox')[0] as HTMLElement, { target: { value: 'Bigger' } });
  press('Send to Nova');
  await waitFor(() => expect(asked.at(-1)?.[0]).toBe('send'));
  const { text, attachments } = asked.at(-1)?.[1] ?? {};
  expect(attachments).toEqual([{ path: '/pictures/1.jpg', name: 'Spot 1.jpg' }]);
  expect(text).toMatch(/^1\. Pick the bread: Bigger\n\n\(Film notes: .*50% from the left and 25% from/);
});

test('notes stay while the chat is away, and Cancel drops them', () => {
  const box = cardBox();
  box.show(message(film));
  press('Point at something');
  fireEvent.click(video());
  cardBox().show(message(film));
  expect(screen.getAllByRole('textbox')).toHaveLength(1);
  press('Cancel');
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('a film that was deleted says so, one that only failed to load does not', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 206 }));
  cardBox().show(message(film));
  fireEvent.error(video());
  await Promise.resolve();
  expect(video()).toBeTruthy();
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
  fireEvent.error(video());
  await screen.findByText('The film “Order bread” was deleted from your Library.');
});

test('a page that is not running is told to the user', async () => {
  const { asked, answer } = answerWith({ 'film-open': () => ({ asleep: true }) });
  vi.stubGlobal('fetch', answer);
  cardBox({ note: onNote }).show(message(film));
  press('Open the page');
  await waitFor(() => expect(onNote).toHaveBeenCalledWith('The page is not running. Ask Nova to start it.'));
  expect(asked).toEqual([['film-open', { agentId: 'nova', id: 'row1' }]]);
});

test('knows the part of a moment and how far it is', () => {
  expect(partAt(film, 1.995)).toBe(1);
  expect(shareOfPart(film, 1, 3)).toBe(0.5);
  expect(shareOfPart(film, 2, 9)).toBe(1);
});
