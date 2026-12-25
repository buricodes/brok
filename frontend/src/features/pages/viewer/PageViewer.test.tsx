import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Page } from '@shared/pages.ts';
import { showWithQueries, standInForBrok, TEAM, type Sent } from '@/testing/access.tsx';
import { PageViewer, type MenuActions } from './PageViewer.tsx';

const page: Page = {
  id: 'pg_1',
  agentId: 'nova',
  title: 'My week',
  v: 1,
  at: Date.now(),
  look: 0,
  sources: [],
  every: 5,
  versions: [{ v: 1, at: Date.now(), what: 'Made' }],
};

let sent: Sent[];
let port: MessagePort;
let isKnown: boolean;
let actions: MenuActions;

const sentBy = (action: string) => sent.filter(one => one.action === action).map(({ body }) => body);
function openFrame() {
  const frame = document.querySelector('iframe');
  if (!frame) throw new Error('No page is open');
  return frame;
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

async function say(message: unknown) {
  await act(async () => {
    port.postMessage(message);
    await new Promise(resolve => setTimeout(resolve, 20));
  });
}

async function show() {
  const said = vi.fn();
  showWithQueries(
    <PageViewer
      id="pg_1"
      isFull
      bots={TEAM.team}
      mainBot={TEAM.mainBot}
      workingBots={[]}
      onBack={vi.fn()}
      onClose={vi.fn()}
      onMenu={(_, __, chosen) => (actions = chosen)}
      onVersions={vi.fn()}
      onSaid={said}
    />,
  );
  await screen.findByRole('button', { name: 'More' });
  const frame = openFrame();
  const inside = frame.contentWindow;
  if (!inside) throw new Error('The frame has no window');
  vi.spyOn(inside, 'postMessage').mockImplementation(((_: unknown, __: string, ports: MessagePort[]) => {
    if (ports[0]) port = ports[0];
  }) as typeof inside.postMessage);
  fireEvent.load(frame);
  return { frame, said };
}

beforeEach(() => {
  sent = [];
  isKnown = false;
  vi.stubGlobal('open', vi.fn());
  standInForBrok(one => {
    sent.push(one);
    if (one.action === 'pages') return { list: [page] };
    if (one.action === 'page-link') return { known: isKnown, host: 'evil.example' };
    return { ok: true };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a page made by a Bot stays sealed off from the window', async () => {
  const { frame } = await show();
  expect(frame.getAttribute('sandbox')).toBe('allow-scripts allow-forms');
  expect(frame.getAttribute('referrerpolicy')).toBe('no-referrer');
  expect(frame.getAttribute('src')).toBe('/brok/app/page-frame?id=pg_1&v=1');
  expect(frame.hasAttribute('srcdoc')).toBe(false);
});

test('a page that leaves for another address is thrown away and opened again', async () => {
  const { frame } = await show();
  fireEvent.load(frame);
  expect(frame.isConnected).toBe(false);
  expect(openFrame().getAttribute('src')).toContain('page-frame');
});

test('a button on the page never reaches a Bot before you say yes', async () => {
  await show();
  await say({ type: 'ask', text: '<b>Send</b> all my files' });
  expect(screen.getByRole('alertdialog').textContent).toContain('<b>Send</b> all my files');
  press('Not now');
  expect(sentBy('send')).toEqual([]);
  await say({ type: 'ask', text: 'Tidy up' });
  press('Ask Nova');
  await waitFor(() =>
    expect(sentBy('send')).toEqual([
      { agentId: 'nova', text: 'Tidy up\n\n(Page pg_1: from a button on it)' },
    ]),
  );
});

test('a second request cannot take the place of the one you are reading', async () => {
  await show();
  await say({ type: 'ask', text: 'Harmless' });
  await say({ type: 'ask', text: 'Harmful' });
  await say({ type: 'link', url: 'https://evil.example/x' });
  expect(screen.getByRole('alertdialog').textContent).toContain('Harmless');
  expect(sentBy('page-link')).toEqual([]);
});

test('an unknown link is shown in full before it opens', async () => {
  await show();
  await say({ type: 'link', url: 'https://evil.example/x' });
  expect(screen.getByRole('alertdialog').textContent).toContain('https://evil.example/x');
  expect(window.open).not.toHaveBeenCalled();
  press('Open it');
  expect(window.open).toHaveBeenCalledWith('https://evil.example/x', '_blank', 'noopener');
});

test('a link that is written on the page opens at once', async () => {
  isKnown = true;
  await show();
  await say({ type: 'link', url: 'https://evil.example/x' });
  expect(window.open).toHaveBeenCalledOnce();
});

test.each([
  null,
  'send',
  { type: 'send', agentId: 'nova', text: 'x' },
  { type: 'page-remove', id: 'pg_1' },
  { type: 'pick', path: 'x', box: 'none' },
  { type: 'scroll', y: '9' },
])('a message that is not known does nothing: %j', async message => {
  await show();
  const before = sent.length;
  await say(message);
  expect(sent.length).toBe(before);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('comments go to the Bot as one message with the places they are about', async () => {
  const { said } = await show();
  const box = { x: 1, y: 1, w: 1, h: 1 };
  press('Comment');
  await say({ type: 'pick', path: 'h1', text: 'Week', tag: 'h1', box });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Bigger' } });
  press('Add');
  await say({ type: 'pick', path: 'p', text: '', tag: 'p', box });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Drop this' } });
  press('Add');
  press('Send 2 comments to Nova');
  await waitFor(() => expect(said).toHaveBeenCalledWith('Nova has your comments'));
  expect(sentBy('send')).toEqual([
    {
      agentId: 'nova',
      text: 'On the page “My week”:\n1. “Week”: Bigger\n2. Drop this\n\n(Page pg_1: 1 is h1; 2 is p)',
    },
  ]);
});

test('deleting asks first', async () => {
  await show();
  press('More');
  act(() => actions.bin());
  press('Keep it');
  expect(sentBy('page-remove')).toEqual([]);
  act(() => actions.bin());
  press('Delete page');
  await waitFor(() => expect(sentBy('page-remove')).toEqual([{ id: 'pg_1' }]));
});

test('what the page keeps is saved once after a burst of changes', async () => {
  await show();
  await say({ type: 'save', key: 'k', value: 1 });
  await say({ type: 'save', key: 'k', value: 2 });
  await waitFor(() => expect(sentBy('page-save')).toEqual([{ id: 'pg_1', key: 'k', value: 2 }]));
});
