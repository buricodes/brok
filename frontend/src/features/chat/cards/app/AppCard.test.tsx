import { screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { button, HOSTILE, press, resetBrok, sent, settle, showCard } from '../testingAsks.tsx';

const ask = {
  status: 'ask',
  app: { id: 'notion', name: 'Notion', has: false },
  why: 'To read your notes.',
  bots: ['nova'],
  options: [],
};
const message = (more: object = {}) => ({ type: 'app-ask', ask: { ...ask, ...more } });

beforeEach(() => resetBrok());

test('an app is connected with one press and never by the end of a double press', async () => {
  const { id, update } = showCard(message({ status: 'choose', question: 'Which app?', options: [ask.app] }));
  press(/Notion/);
  await settle();
  update(message());
  press('Connect Notion', 2);
  await settle();
  expect(sent).toEqual([{ action: 'app-reply', body: { id, act: 'pick', app: 'notion' } }]);
  press('Connect Notion');
  press('Connect Notion');
  await settle();
  expect(sent.slice(1)).toEqual([{ action: 'app-reply', body: { id, act: 'connect', app: '' } }]);
});

test('the Bot that asks always stays in, others are let in by a press', async () => {
  const { id } = showCard(message());
  press('Nova may use Notion');
  press('Brok may use Notion');
  await settle();
  expect(button('Nova may use Notion').getAttribute('aria-disabled')).toBe('true');
  expect(sent).toEqual([{ action: 'app-reply', body: { id, act: 'bots', bots: ['nova', 'brok'] } }]);
});

test('once connected it says who may use it', () => {
  showCard(message({ status: 'in', bots: ['nova', 'brok'] }));
  expect(screen.getByText('Notion is connected')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});

test('a card Brok does not know the shape of is left out', () => {
  expect(showCard({ type: 'app-ask', ask: { status: 'odd' } }).container.textContent).toBe('');
});

test('words from outside never become code', () => {
  const { container } = showCard(message({ why: HOSTILE, app: { ...ask.app, name: HOSTILE } }));
  expect(container.querySelector('img:not([data-logo]), [onerror]')).toBeNull();
});

test('the whole list of apps comes only when asked for', async () => {
  resetBrok(({ action }) =>
    action === 'apps'
      ? { catalog: [{ id: 'linear', name: 'Linear', words: '' }], apps: [], main: 'brok', faults: {} }
      : { ok: true },
  );
  const { id } = showCard(message({ status: 'choose', question: 'Which app?', options: [ask.app] }));
  expect(sent).toEqual([]);
  press('Another app');
  await settle();
  expect(sent.map(({ action }) => action)).toEqual(['apps']);
  press(/Linear/);
  await settle();
  expect(sent[1]).toEqual({ action: 'app-reply', body: { id, act: 'pick', app: 'linear' } });
});
