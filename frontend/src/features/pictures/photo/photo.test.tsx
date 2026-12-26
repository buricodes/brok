import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { showWithQueries } from '@/testing/access.tsx';
import { standInResizeObserver } from '@/testing/standInResizeObserver.ts';
import { PhotoViewer } from '../index.ts';
import { answerPlace } from './answerPlace.ts';

const COPY = 'data:image/jpeg;base64,AAAA';
vi.mock('./photoCopy.ts', () => ({ photoCopy: () => Promise.resolve(COPY) }));

const ATTACK = '"><img src=x onerror=alert(1)>';
const asked: unknown[] = [];
let answer: object;

function open(more = {}) {
  showWithQueries(
    <PhotoViewer
      src="/brok/app/file?path=/tmp/a.jpg"
      name="Lisbon"
      bot={{ id: 'nova', name: 'Nova', color: 'violet', shape: 'clover' }}
      mainBot="brok"
      onClose={vi.fn()}
      {...more}
    />,
  );
}

beforeEach(() => {
  cleanup();
  standInResizeObserver();
  asked.length = 0;
  answer = { answer: 'A yellow tram.', spot: { x: 0.2, y: 0.5, size: 0.3 }, next: ['Which line?'] };
  vi.stubGlobal('fetch', async (_: string, { body }: { body: string }) => {
    asked.push(JSON.parse(body));
    await new Promise(resolve => setTimeout(resolve, 80));
    return Response.json(answer);
  });
});

test('a question gets an answer, and the next one knows what was said', async () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: 'What is this?' }));
  expect(await screen.findByText('Nova is looking')).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Which line?' }));
  await waitFor(() =>
    expect(asked).toEqual([
      { picture: COPY, question: 'What is this?', before: [] },
      {
        picture: COPY,
        question: 'Which line?',
        before: [{ question: 'What is this?', answer: 'A yellow tram.' }],
      },
    ]),
  );
});

test('a press asks about that spot, the keyboard about the whole photo', async () => {
  open();
  const photo = screen.getByRole('button', { name: 'Ask about a spot in the photo' });
  photo.getBoundingClientRect = () => new DOMRect(100, 100, 400, 200);
  fireEvent.click(photo, { clientX: 200, clientY: 150, detail: 1 });
  await waitFor(() => expect(asked).toMatchObject([{ at: { x: 0.25, y: 0.25 } }]));
  await screen.findByRole('button', { name: 'Which line?' });
  fireEvent.click(photo, { detail: 0 });
  await waitFor(() => expect(asked).toHaveLength(2));
  expect(asked[1]).not.toHaveProperty('at');
});

test('a problem is said and the photo can be asked again', async () => {
  answer = { error: 'The photo could not be read just now. Try again.' };
  open();
  fireEvent.change(screen.getByLabelText('Ask about this photo'), { target: { value: 'who?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(await screen.findByText(/could not be read/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'What is this?' })).toBeTruthy();
});

test('words from a photo and its name stay words', async () => {
  answer = { answer: ATTACK, next: [ATTACK] };
  open({ name: ATTACK });
  fireEvent.click(screen.getByRole('button', { name: 'What is this?' }));
  await screen.findByRole('button', { name: ATTACK });
  expect(document.querySelector('[onerror]')).toBeNull();
});

test('the answer goes where there is room, else under the photo', () => {
  expect(answerPlace({ x: 0.2, y: 0.5, size: 0.2 }, 900)).toMatchObject({ width: 300 });
  expect(answerPlace({ x: 0.8, y: 0.5, size: 0.2 }, 900)).toHaveProperty('right');
  expect(answerPlace({ x: 0.5, y: 0.5, size: 0.6 }, 500)).toBeNull();
});
