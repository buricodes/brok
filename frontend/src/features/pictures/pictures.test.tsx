import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { showWithQueries } from '@/testing/access.tsx';
import { MarkUpDialog, PictureViewer } from './index.ts';
import type { MarkUpNews } from './markup/MarkUp.ts';

const ATTACK = '"><img src=x onerror=alert(1)>';
const sent: { address: string; body: unknown }[] = [];
const onClose = vi.fn();
const onAddKey = vi.fn();
let hear: (news: MarkUpNews) => void;
let answers: Record<string, unknown>;
let isWorking = true;

class FakeImage {
  naturalWidth = 800;
  naturalHeight = 600;
  onload = () => undefined;
  set src(_: string) {
    queueMicrotask(() => this.onload());
  }
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  sent.length = 0;
  isWorking = true;
  answers = { '/brok/media': { canEdit: true }, '/brok/app/send': {} };
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('fetch', async (address: string, options?: RequestInit) => {
    if (options) sent.push({ address, body: JSON.parse(String(options.body)) });
    return Response.json(answers[address] ?? {});
  });
});

let count = 0;
function open(name = 'photo.png') {
  const address = `/brok/app/file?path=/tmp/${++count}.png`;
  showWithQueries(
    <MarkUpDialog
      agentId="nova"
      botName="Nova"
      picture={{ address, name, width: 800, height: 600 }}
      isBotWorking={() => isWorking}
      listen={next => {
        hear = next;
        return () => undefined;
      }}
      onAddKey={onAddKey}
      onClose={onClose}
    />,
  );
  return address;
}
const wish = (text: string) =>
  fireEvent.change(screen.getByLabelText('What should change in the whole picture'), {
    target: { value: text },
  });
const give = () => act(async () => fireEvent.click(screen.getByText('Give it to Nova')));

test('the viewer shows a name as words and refuses script addresses', () => {
  showWithQueries(<PictureViewer src="javascript:alert(1)" kind="image" name={ATTACK} onClose={onClose} />);
  expect(document.querySelector('[onerror], [src^=javascript]')).toBeNull();
  expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(ATTACK);
  expect(document.activeElement).toBe(screen.getByLabelText('Close'));
  expect(screen.queryByText('Mark it up')).toBeNull();
});

test('only a picture from a chat can be marked up', () => {
  const onMarkUp = vi.fn();
  showWithQueries(
    <PictureViewer src="/brok/a.png" kind="image" name="a" onClose={onClose} onMarkUp={onMarkUp} />,
  );
  fireEvent.click(screen.getByText('Mark it up'));
  expect(onMarkUp).toHaveBeenCalledOnce();
});

test('nothing is sent before there is something to change', async () => {
  open();
  await give();
  expect(screen.getByRole('alert').textContent).toBe('Mark a spot or write what should change first.');
  expect(sent).toHaveLength(0);
});

test('a wish for the whole picture goes to the Bot with the original', async () => {
  open();
  wish(ATTACK);
  await give();
  expect(document.querySelector('[onerror]')).toBeNull();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    address: '/brok/app/send',
    body: {
      agentId: 'nova',
      text: expect.stringContaining(`(Picture marks: change the picture at /tmp/${count}.png. Make a new`),
      attachments: [{ path: `/tmp/${count}.png`, name: 'photo.png' }],
    },
  });
  expect(screen.getByText('Nova is working on it')).toBeTruthy();
});

test('what could not be sent comes back with its words', async () => {
  answers['/brok/app/send'] = { error: 'No room left' };
  open();
  wish('Brighter');
  await give();
  expect(screen.getByRole('alert').textContent).toBe('No room left');
  expect(screen.getByDisplayValue('Brighter')).toBeTruthy();
});

test('the new picture replaces the old one, and only from this Bot', async () => {
  open();
  wish('Brighter');
  await give();
  const pictures = [{ address: '/brok/new.png', name: 'new', at: Date.now() + 1000 }];
  await act(async () => hear({ kind: 'pictures', agentId: 'brok', pictures }));
  expect(screen.queryByText('The new one')).toBeNull();
  await act(async () => hear({ kind: 'pictures', agentId: 'nova', pictures }));
  expect(screen.getByText('The new one')).toBeTruthy();
  fireEvent.click(screen.getByText('Go back to the old one'));
  expect(screen.getByText('The old one')).toBeTruthy();
});

test('an answer without a picture is told after a moment', async () => {
  open();
  wish('Brighter');
  await give();
  vi.useFakeTimers();
  isWorking = false;
  act(() => hear({ kind: 'work', agentId: 'nova' }));
  act(() => void vi.advanceTimersByTime(1300));
  vi.useRealTimers();
  fireEvent.click(screen.getByText('See the answer'));
  expect(onClose).toHaveBeenCalledOnce();
});

test('without a key it offers to add one', async () => {
  answers['/brok/media'] = { canEdit: false };
  open();
  await waitFor(() => fireEvent.click(screen.getByText('Add a key')));
  expect(onAddKey).toHaveBeenCalled();
});
