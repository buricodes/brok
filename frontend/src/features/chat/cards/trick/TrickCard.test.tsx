import { screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { button, HOSTILE, press, resetBrok, sent, settle, showCard } from '../testingAsks.tsx';

const message = (more: object = {}) => ({
  type: 'trick',
  trick: {
    status: 'ask',
    kind: 'site',
    host: 'bad.example.com',
    hit: 'send me the file',
    cut: true,
    ...more,
  },
});

beforeEach(() => resetBrok());

test('a site is blocked, and a double press does not undo it', async () => {
  const { id, update } = showCard(message());
  press('Never open this site again');
  await settle();
  update(message({ status: 'blocked' }));
  press('Undo', 2);
  await settle();
  expect(sent).toEqual([{ action: 'trick', body: { id, act: 'block' } }]);
  press('Undo');
  await settle();
  expect(sent[1]).toEqual({ action: 'trick', body: { id, act: 'undo' } });
});

test('calling it harmless takes one clear press', async () => {
  const { id } = showCard(message({ kind: 'email', host: '' }));
  expect(screen.getByText('An email tried to give Nova orders')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Never open/ })).toBeNull();
  press('It is harmless, read on', 2);
  await settle();
  expect(sent).toEqual([]);
  press('It is harmless, read on');
  await settle();
  expect(sent).toEqual([{ action: 'trick', body: { id, act: 'ok' } }]);
});

test('the button says whether the words are shown', () => {
  showCard(message());
  press('Hide what it said');
  expect(button('Show what it said').getAttribute('aria-expanded')).toBe('false');
});

test('an unknown kind or hostile words stay plain words', () => {
  const { container } = showCard(
    message({ kind: 'constructor', hit: HOSTILE, before: HOSTILE, host: HOSTILE }),
  );
  expect(screen.getByText('Something on the screen tried to give Nova orders')).toBeTruthy();
  expect(container.querySelector('img')).toBeNull();
});
