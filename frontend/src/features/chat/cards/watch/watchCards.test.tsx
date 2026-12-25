import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { WatchDraft, WatchNews } from '@shared/watches.ts';
import { answerWith, cardBox, HOSTILE } from '../testing.tsx';

const onNote = vi.fn();
const conds = [
  { is: 'any', say: 'Anything changes' },
  { is: 'below', say: 'It drops below', value: '20' },
];
const draft: WatchDraft = {
  id: 'd1',
  status: 'ask',
  kind: 'page',
  agentId: 'nova',
  name: HOSTILE,
  url: 'https://example.com/',
  part: 'main > p',
  text: '£24',
  then: '',
  fault: '',
  parts: [{ path: 'main > p', text: '£24' }],
  cond: { is: 'any', say: 'Anything changes' },
  conds,
  every: 30,
  often: [{ m: 30, say: 'Every 30 minutes' }],
  watchId: '',
  count: null,
};
const news: WatchNews = {
  id: 'w1',
  name: 'Bread',
  where: 'example.com',
  url: 'https://example.com/a',
  from: '£24',
  to: HOSTILE,
  gone: [],
  added: ['£19'],
  at: 1000,
  idle: '',
};
const ask = (change: Partial<WatchDraft> = {}) => ({ type: 'watch-ask', draft: { ...draft, ...change } });
const changed = (change: Partial<WatchNews> = {}) => ({
  type: 'watch-change',
  card: { ...news, ...change },
});
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

beforeEach(() => vi.clearAllMocks());

test('the choices of a watch go to Brok, and it starts once', async () => {
  const { asked, answer } = answerWith({ 'watch-draft-set': () => draft });
  vi.stubGlobal('fetch', answer);
  const { container, change } = cardBox({ note: onNote }).show(ask());
  fireEvent.click(button('It drops below'));
  await waitFor(() => expect(asked).toEqual([['watch-draft-set', { id: 'd1', is: 'below', value: '20' }]]));
  fireEvent.click(button('Start watching'));
  fireEvent.click(button('Taking a first look'));
  await waitFor(() => expect(asked).toHaveLength(2));
  expect(asked[1]).toEqual(['watch-start', { id: 'd1' }]);
  change(ask({ status: 'on' }));
  expect(screen.getByRole('status').textContent).toContain(
    `Nova is watching ${HOSTILE}It says “£24” now. Nova looks every 30 minutes and tells you when: anything changes.`,
  );
  expect(container.querySelector('img')).toBeNull();
});

test('a start that fails can be tried again, and Not now says no', async () => {
  const { asked, answer } = answerWith({ 'watch-start': 'No luck', 'watch-no': 'Try later' });
  vi.stubGlobal('fetch', answer);
  cardBox({ note: onNote }).show(ask());
  fireEvent.click(button('Start watching'));
  await waitFor(() => expect(button('Start watching').disabled).toBe(false));
  expect(onNote).not.toHaveBeenCalled();
  fireEvent.click(button('Not now'));
  await waitFor(() => expect(onNote).toHaveBeenCalledWith('Try later'));
  expect(asked.at(-1)).toEqual(['watch-no', { id: 'd1' }]);
});

test('a change opens only safe pages and can be stopped', async () => {
  const { asked, answer } = answerWith({});
  vi.stubGlobal('fetch', answer);
  const open = vi.fn();
  vi.stubGlobal('open', open);
  const { container, change } = cardBox({ note: onNote }).show(changed({ url: 'javascript:alert(1)' }));
  expect(container.querySelector('img')).toBeNull();
  fireEvent.click(button('Open the page'));
  expect(open).not.toHaveBeenCalled();
  change(changed());
  fireEvent.click(button('Open the page'));
  expect(open.mock.calls[0]?.[0]).toBe('https://example.com/a');
  fireEvent.click(button('Stop watching'));
  expect(asked).toEqual([]);
  fireEvent.click(button('Click again to be sure'));
  await waitFor(() => expect(onNote).toHaveBeenCalledWith('Stopped watching'));
  expect(asked).toEqual([['watch-remove', { id: 'w1' }]]);
});

test('several changes are a list', () => {
  cardBox().show(changed({ gone: ['Old'], added: ['a', 'b'] }));
  expect(screen.getAllByRole('listitem').map(line => line.textContent)).toEqual([
    'Gone: Old',
    'New: a',
    'New: b',
  ]);
});
