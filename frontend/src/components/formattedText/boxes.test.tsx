import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { Arrivals, ArrivalsContext } from './Arrivals.ts';
import { FormattedText } from './FormattedText.tsx';
import { WindowActionsProvider } from '@/lib/windowActions.ts';
import { standInActions } from '@/testing/windowActions.ts';
import { MessageId } from './MessageId.ts';
import { PostableMessage } from './PostableMessage.ts';

const copied = vi.fn(() => Promise.resolve());
const actions = standInActions();
const wrapper = ({ children }: PropsWithChildren) => (
  <WindowActionsProvider value={actions}>{children}</WindowActionsProvider>
);
const animate = vi.fn();
const width = { scroll: 100 };

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  width.scroll = 100;
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('navigator', { clipboard: { writeText: copied } });
  Object.assign(Element.prototype, { animate });
  Object.defineProperty(HTMLPreElement.prototype, 'clientWidth', { configurable: true, get: () => 200 });
  Object.defineProperty(HTMLPreElement.prototype, 'scrollWidth', {
    configurable: true,
    get: () => width.scroll,
  });
});

const box = (code: string, info = 'js') => `\`\`\`${info}\n${code}\n\`\`\``;

test('copy takes the whole code and says so', async () => {
  render(<FormattedText text={box('a\nb')} />);
  fireEvent.click(screen.getByText('Copy'));
  expect(await screen.findByText('Copied')).toBeTruthy();
  expect(copied).toHaveBeenCalledExactlyOnceWith('a\nb');
});

test('a copy that fails tells why', async () => {
  copied.mockRejectedValueOnce(new Error('Not allowed'));
  render(<FormattedText text={box('a')} />, { wrapper });
  await act(async () => fireEvent.click(screen.getByText('Copy')));
  expect(actions.note).toHaveBeenCalledWith('Not allowed');
  expect(screen.getByText('Copy')).toBeTruthy();
});

test('only code wider than its box can be wrapped, and that is remembered for the message', () => {
  const show = () =>
    render(
      <MessageId value="m1">
        <FormattedText text={box('long')} />
      </MessageId>,
    );
  const first = show();
  expect(screen.queryByText('Wrap lines')).toBeNull();
  first.unmount();
  width.scroll = 900;
  const second = show();
  fireEvent.click(screen.getByText('Wrap lines'));
  second.unmount();
  width.scroll = 200;
  show();
  expect(screen.getByText('Keep lines long').getAttribute('aria-pressed')).toBe('true');
});

test('a finished box is left alone while the rest of the message arrives', () => {
  const { container, rerender } = render(<FormattedText text={`${box('const a')}\nOne`} />);
  const watcher = vi.fn();
  const observer = new MutationObserver(watcher);
  const code = container.querySelector('[data-code]') ?? document.body;
  observer.observe(code, { childList: true, subtree: true, characterData: true, attributes: true });
  rerender(<FormattedText text={`${box('const a')}\nOne two three`} />);
  expect(observer.takeRecords()).toHaveLength(0);
  expect(container.querySelector('[data-code]')).toBe(code);
});

test('only lines that are new slide in, and none when a chat opens', () => {
  const arrivals = new Arrivals();
  const show = (code: string) => (
    <ArrivalsContext value={arrivals}>
      <FormattedText text={box(code)} />
    </ArrivalsContext>
  );
  const { rerender } = render(show('a\nb'));
  expect(animate).not.toHaveBeenCalled();
  arrivals.isQuiet = false;
  rerender(show('a\nb\nc\nd'));
  expect(animate.mock.contexts.map(line => (line as Element).textContent)).toEqual(['c', 'd']);
});

test('plain words in a message about X can be posted, other code can not', () => {
  render(
    <PostableMessage value="m7">
      <FormattedText text={`${box('my words', '')}\n${box('a', 'js')}`} />
    </PostableMessage>,
    { wrapper },
  );
  fireEvent.click(screen.getByText('Post on X'));
  expect(actions.makePost).toHaveBeenCalledExactlyOnceWith('m7', 'my words');
});

test('a table opens its menu and copies the chosen form', async () => {
  render(<FormattedText text={'| A | B |\n|---|---|\n| **x** | [y](https://a.example) |'} />, { wrapper });
  fireEvent.click(screen.getByText('Copy table'));
  const menu = render(vi.mocked(actions.toggleMenu).mock.calls[0]?.[1]);
  fireEvent.click(screen.getByText('As Markdown'));
  menu.unmount();
  expect(await screen.findByText('Copied as Markdown')).toBeTruthy();
  expect(copied).toHaveBeenCalledWith('| A | B |\n| --- | --- |\n| x | y |');
});
