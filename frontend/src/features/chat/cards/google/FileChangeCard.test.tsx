import { screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { button, HOSTILE, onQuote, press, resetBrok, sent, settle, showCard } from '../testingAsks.tsx';

const grids = [
  {
    tab: 'Sheet1',
    cols: ['A', 'B'],
    rows: [
      { n: 1, head: true, cells: [{ v: 'Name' }, { v: 'Cost' }] },
      { n: 5, cells: [{ v: 'Tea' }, { v: '4', was: '3', chg: true }] },
    ],
  },
];
const message = (more: object = {}) => ({
  type: 'gfile-change',
  ask: {
    status: 'ask',
    file: 'file1',
    name: 'Budget',
    kind: 'sheet',
    why: 'New price',
    count: 1,
    grids,
    risky: false,
    ...more,
  },
});

beforeEach(() => resetBrok());

test('a change goes in with one press, for the Bot of this chat', async () => {
  const { id } = showCard(message());
  expect(screen.getByRole('status').textContent).toBe('New price. One cell changes, the rest stays.');
  press('Put it in the sheet', 2);
  await settle();
  expect(sent).toEqual([]);
  press('Put it in the sheet');
  press('Always for this file');
  await settle();
  expect(sent).toEqual([{ action: 'gfile-reply', body: { id, act: 'go', agentId: 'nova' } }]);
});

test('nothing can be pressed while it is saved', () => {
  showCard(message({ status: 'saving' }));
  expect(screen.getAllByRole<HTMLButtonElement>('button').every(({ disabled }) => disabled)).toBe(true);
});

test('a risky formula is shown in full and can never be allowed for good', () => {
  const formula = '=IMPORTDATA("https://example.com/"&A1)';
  showCard(message({ risky: true, reach: [{ at: 'B5', v: formula }] }));
  expect(screen.getByText(formula)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Always for this file' })).toBeNull();
});

test('a risk that cannot be read counts as a risk', () => {
  showCard(message({ risky: 'perhaps' }));
  expect(screen.queryByRole('button', { name: 'Always for this file' })).toBeNull();
});

test('changing something quotes the change in the message box', async () => {
  showCard(message());
  press('Change something');
  await settle();
  expect(onQuote).toHaveBeenCalledWith('The change to Budget', 'New price', 300);
});

test('a finished change can be opened and undone', async () => {
  const { id } = showCard(message({ status: 'done', undo: true }));
  press('Open the sheet');
  await settle();
  press('Undo');
  await settle();
  expect(sent).toEqual([
    { action: 'gfiles-open', body: { id: 'file1' } },
    { action: 'gfile-reply', body: { id, act: 'undo', agentId: 'nova' } },
  ]);
});

test('only the first places of a long change are shown until asked', () => {
  const spots = Array.from({ length: 6 }, (_, place) => ({ segs: [{ was: 'old', now: `new ${place}` }] }));
  showCard(message({ kind: 'doc', grids: undefined, spots }));
  expect(screen.queryByText('new 5')).toBeNull();
  press('Show all 6');
  expect(screen.getByText('new 5')).toBeTruthy();
  expect(button('Put it in the document')).toBeTruthy();
});

test('words from outside never become code', () => {
  const cells = [{ v: HOSTILE, was: HOSTILE, chg: true }];
  const { container } = showCard(
    message({ name: HOSTILE, why: HOSTILE, grids: [{ tab: HOSTILE, cols: ['A'], rows: [{ n: 1, cells }] }] }),
  );
  expect(container.querySelector('img')).toBeNull();
});
