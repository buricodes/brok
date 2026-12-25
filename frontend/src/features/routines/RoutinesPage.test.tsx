import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Routine, TriedEmail } from '@shared/routines.ts';
import type { Watch } from '@shared/watches.ts';
import { standInForBrok, type Sent } from '@/testing/access.tsx';
import { desk } from './Desk.ts';
import { draft, routine, showRoutines, watch } from './testing.tsx';

const HOSTILE = '<img src=x onerror=alert(1)>';
const KEY = 'made-up-link-key';
const email = (id: string, from: string): TriedEmail => ({
  id,
  from,
  subject: 'Rent',
  at: Date.now(),
  file: false,
  hit: true,
});

let watches: Watch[];
let routines: Routine[];
let refusal: string;
let sent: Sent[];

const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const actions = () => sent.map(({ action }) => action);

beforeEach(() => {
  desk.clear();
  watches = [];
  routines = [];
  refusal = '';
  sent = [];
  standInForBrok(({ action, body }) => {
    if (action === 'watches') return { list: watches };
    if (action === 'overview')
      return { routines: routines.map(one => ({ ...one, recordJson: `{"url":"${KEY}"}` })) };
    sent.push({ action, body });
    if (refusal) return { error: refusal };
    if (action === 'watch-remove') watches = watches.filter(({ id }) => id !== body.id);
    if (action === 'watch-draft') return draft;
    if (action === 'watch-start') return { ...draft, watchId: 'new' };
    if (action === 'routine-try')
      return { accounts: ['sam@example.com'], knows: true, list: [email('1', 'Lee <lee@example.com>')] };
    if (action === 'routine-make') return { id: 'made' };
    return { ok: true };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('one press on Stop watching sends nothing, the second one stops it', async () => {
  watches = [watch('w', 'Chair')];
  showRoutines();
  await press(/^Chair/);
  await press('Stop watching');
  expect(screen.getByText('Stop watching this for good?')).toBeTruthy();
  expect(document.activeElement?.textContent).toBe('Keep it');
  expect(sent).toEqual([]);
  await press('Keep it');
  expect(sent).toEqual([]);
  await press('Stop watching');
  await press('Stop watching');
  await waitFor(() => expect(screen.queryByText('Chair')).toBeNull());
  expect(sent).toEqual([{ action: 'watch-remove', body: { id: 'w' } }]);
});

test('text from pages, emails and Bots is drawn as text only', async () => {
  watches = [watch('w', HOSTILE, { sees: HOSTILE, where: HOSTILE, then: HOSTILE })];
  routines = [routine('r', HOSTILE)];
  showRoutines();
  expect((await screen.findAllByText(HOSTILE)).length).toBeGreaterThan(1);
  expect(document.querySelector('img')).toBeNull();
});

test.each([
  ['javascript:alert(1)', 0],
  ['file:///etc/passwd', 0],
  ['https://shop.example/a', 1],
])('Open the page with %s opens %i windows', async (url, times) => {
  const open = vi.fn();
  vi.stubGlobal('open', open);
  watches = [watch('w', 'Chair', { url })];
  showRoutines();
  await press(/^Chair/);
  await press('Open the page');
  expect(open).toHaveBeenCalledTimes(times);
  if (times) expect(open).toHaveBeenCalledWith(url, '_blank', 'noopener,noreferrer');
});

test('the address of a web link never reaches the page or what it remembers', async () => {
  routines = [routine('r', 'Link', { on: 'link' })];
  const { queries } = showRoutines();
  await screen.findByText('Link');
  const kept = JSON.stringify(
    queries
      .getQueryCache()
      .getAll()
      .map(query => query.state.data),
  );
  expect(kept).toContain('Link');
  expect(kept).not.toContain(KEY);
  expect(document.body.innerHTML).not.toContain(KEY);
});

test('looking at a link starts nothing until Start watching is pressed', async () => {
  const { onNote } = showRoutines();
  fireEvent.change(await screen.findByLabelText('What should a Bot watch?'), {
    target: { value: 'lamp.example' },
  });
  await press('Watch it');
  await screen.findByRole('region', { name: 'Start watching' });
  expect(actions()).toEqual(['watch-draft']);
  await press('Start watching');
  await waitFor(() => expect(onNote).toHaveBeenCalledWith('Brok is watching it now'));
  expect(sent[1]).toEqual({ action: 'watch-start', body: { id: 'draft' } });
});

test('words that are no link go to the Bot', async () => {
  const { onSay } = showRoutines();
  fireEvent.change(await screen.findByLabelText('What should a Bot watch?'), {
    target: { value: 'my rent' },
  });
  await press('Watch it');
  expect(onSay).toHaveBeenCalledWith('Keep an eye on this for me: my rent', 'brok');
  expect(sent).toEqual([]);
});

test('a refusal is said and changes nothing', async () => {
  routines = [routine('r', 'Brief')];
  refusal = 'Brok refused that';
  const { onNote } = showRoutines();
  await press(/^Brief/);
  await press('Pause');
  await waitFor(() => expect(onNote).toHaveBeenCalledWith(refusal));
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
});

test('changing words only tries them out, a routine is made by its own button', async () => {
  showRoutines();
  await press('Start one when an email arrives');
  await press(/^Sender/);
  fireEvent.click(await screen.findByRole('menuitem', { name: /from Lee/ }));
  await waitFor(() => expect(actions()).toEqual(['routine-try', 'routine-try']));
  await press('Start this routine');
  await screen.findByText(/^Started/);
  expect(sent[2]).toEqual({
    action: 'routine-make',
    body: {
      agentId: 'brok',
      when: { from: ['lee@example.com'] },
      does: 'tells me what it says in one line',
      account: '',
    },
  });
});
