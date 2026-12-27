import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Rule } from '@shared/rules.ts';
import { RulesSettings } from './RulesSettings.tsx';
import { historyOf, listOfNames, wordsOfRule } from './ruleWords.ts';

const rule = (id: string, more: Partial<Rule> = {}): Rule => ({
  id,
  bots: ['nova'],
  every: false,
  does: 'Push code',
  level: 'free',
  from: 'request',
  words: '',
  at: Date.now(),
  uses: 0,
  lastAt: 0,
  ...more,
});
const member = (id: string, name: string, room = false) => ({
  id,
  name,
  room,
  color: 'pink',
  shape: 'pebble',
});
const TEAM = [member('brok', 'Brok'), member('nova', 'Nova'), member('launch', 'Launch', true)];

let rules: Rule[];
let folders: object[];
let refuses: (body: Record<string, unknown>) => boolean;
let sent: { address: string; body: Record<string, unknown> }[];

function answerTo(address: string, body: Record<string, unknown>) {
  if (address === '/brok/app/rules') return { rules };
  if (address === '/brok/app/folder-free') return { folders };
  sent.push({ address, body });
  if (address === '/brok/app/folder-freely') return { folders: [] };
  if (refuses(body)) return { error: 'Not allowed' };
  if (address === '/brok/app/rule-add') {
    rules = [rule('new', { does: String(body.text) }), ...rules];
    return { id: 'new', rules };
  }
  if (address === '/brok/app/rule-set')
    rules = rules.map(one => (one.id === body.id ? { ...one, level: body.level as Rule['level'] } : one));
  if (address === '/brok/app/rule-remove') rules = rules.filter(one => one.id !== body.id);
  if (address === '/brok/app/rule-back') rules = [rule(String(body.id)), ...rules];
  return { rules };
}

function show() {
  const onProblem = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RulesSettings team={TEAM} mainBot="brok" onProblem={onProblem} />
    </QueryClientProvider>,
  );
  return onProblem;
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });

beforeEach(() => {
  folders = [];
  rules = [rule('push')];
  refuses = () => false;
  sent = [];
  vi.stubGlobal('fetch', (address: string, options: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address, JSON.parse(options.body)))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a rule that was written is added and the field is empty again', async () => {
  show();
  const field = screen.getByLabelText('Write a rule');
  fireEvent.change(field, { target: { value: ' Nova may send PDFs ' } });
  fireEvent.click(await button('Add'));
  await screen.findByText('Nova may send PDFs');
  expect(field).toHaveProperty('value', '');
  expect(sent).toEqual([{ address: '/brok/app/rule-add', body: { text: 'Nova may send PDFs' } }]);
});

test('a rule Brok does not understand stays in the field with the reason', async () => {
  refuses = () => true;
  show();
  const field = screen.getByLabelText('Write a rule');
  fireEvent.change(field, { target: { value: 'Something odd' } });
  fireEvent.click(await button('Add'));
  expect((await screen.findByRole('alert')).textContent).toBe('Not allowed');
  expect(field).toHaveProperty('value', 'Something odd');
});

test('pressing the level goes to the next one', async () => {
  show();
  fireEvent.click(await button('Push code: Does not ask. Click to change'));
  fireEvent.click(await button('Push code: Asks you first. Click to change'));
  fireEvent.click(await button('Push code: Never. Click to change'));
  await button('Push code: Does not ask. Click to change');
});

test('a risky rule that may not be free goes on to asking first, and says why', async () => {
  rules = [rule('push', { level: 'never' })];
  refuses = body => body.level === 'free';
  const onProblem = show();
  fireEvent.click(await button('Push code: Never. Click to change'));
  await button('Push code: Asks you first. Click to change');
  await waitFor(() => expect(onProblem).toHaveBeenCalledWith('Not allowed'));
  expect(sent.map(({ body }) => body.level)).toEqual(['free', 'ask']);
});

test('a removed rule can be brought back', async () => {
  show();
  fireEvent.click(await button('Remove the rule: Push code'));
  await screen.findByText('Rule removed. Your Bots ask you again.');
  await screen.findByText(/^No rules yet/);
  fireEvent.click(await button('Undo'));
  await screen.findByText('Push code');
  expect(screen.queryByText(/^Rule removed/)).toBeNull();
});

test('a rule for every Bot leaves rooms out', async () => {
  rules = [rule('all', { every: true, bots: [] })];
  show();
  await screen.findByText(/^Every Bot\. Made today, from a request/);
  expect(document.querySelectorAll('.kf')).toHaveLength(2);
});

test('says how often a rule was used, and who it is for', () => {
  const now = Date.now();
  expect(historyOf(rule('a', { uses: 2, lastAt: now }))).toBe('Used twice, last today');
  expect(historyOf(rule('a', { uses: 1234, lastAt: now }))).toBe('Used 1,234 times, last today');
  expect(historyOf(rule('a', { at: 0 }))).toBe('Made from “Always allow”');
  expect(listOfNames(['A', 'B', 'C'])).toBe('A, B and C');
});

test('shows the words of the user once', () => {
  const same = rule('a', { does: 'Open pages', words: 'Ask first: Open pages at work' });
  expect(wordsOfRule(same)).toEqual({ title: 'Open pages at work', quote: '' });
  const other = rule('a', { words: 'You may ship it' });
  expect(wordsOfRule(other)).toEqual({ title: 'Push code', quote: '“You may ship it”' });
});

test('folders without questions are listed and can be switched off', async () => {
  folders = [{ folderId: 'fold', folder: 'game', place: '~/code/game', botId: 'nova' }];
  show();
  fireEvent.click(await screen.findByRole('switch', { name: 'Nova works in game without asking' }));
  await waitFor(() => expect(screen.queryByText('Folders without questions')).toBeNull());
  expect(sent[0]?.body).toEqual({ agentId: 'nova', folderId: 'fold', isOn: false });
});
