import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { WindowActionsProvider } from '@/lib/windowActions.ts';
import { standInActions } from '@/testing/windowActions.ts';
import { FormattedText } from '../FormattedText.tsx';

const draw = vi.fn<(id: string, text: string) => Promise<{ svg: string }>>();
const actions = standInActions();
const copied = vi.fn(() => Promise.resolve());

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  draw.mockResolvedValue({
    svg: '<svg viewBox="0 0 10 10"><script>window.hit = 1</script><rect onclick="x"/></svg>',
  });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('navigator', { clipboard: { writeText: copied } });
  window.mermaid = { initialize: vi.fn(), render: draw };
  URL.createObjectURL = () => 'blob:drawing';
  URL.revokeObjectURL = () => undefined;
});

const drawing = (text: string, end = '\n```') => `\`\`\`mermaid\n${text}${end}`;

test('a drawing waits for its last line and is then drawn once', async () => {
  const { rerender } = render(<FormattedText text={drawing('flowchart TD\nA', '')} />);
  expect(screen.getByText('Drawing…')).toBeTruthy();
  expect(draw).not.toHaveBeenCalled();
  rerender(<FormattedText text={drawing('flowchart TD\nA')} />);
  const shown = await screen.findByRole('img');
  expect(shown.querySelector('rect')).not.toBeNull();
  expect(shown.querySelector('script, [onclick]')).toBeNull();
  rerender(<FormattedText text={`${drawing('flowchart TD\nA')}\nmore words`} />);
  expect(screen.getByRole('img')).toBe(shown);
  expect(draw).toHaveBeenCalledOnce();
});

test('settings inside the drawing are left out', async () => {
  render(<FormattedText text={drawing('%%{init: {"securityLevel": "loose"}}%%\nflowchart TD\nB')} />);
  await screen.findByRole('img');
  expect(draw.mock.calls[0]?.[1]).toBe('flowchart TD\nB');
});

test('a drawing with a mistake shows its text', async () => {
  draw.mockRejectedValue(new Error('Parse error'));
  render(<FormattedText text={drawing('nonsense')} />);
  expect(await screen.findByText(/has a mistake in it/)).toBeTruthy();
  expect(screen.getByText('nonsense')).toBeTruthy();
});

test('a drawing can be looked at closer and its text copied', async () => {
  render(
    <WindowActionsProvider value={actions}>
      <FormattedText text={drawing('flowchart TD\nC')} />
    </WindowActionsProvider>,
  );
  fireEvent.click(await screen.findByText('Look closer'));
  expect(actions.lookCloser).toHaveBeenCalledWith('blob:drawing', 'drawing', 'Drawing');
  await act(async () => fireEvent.click(screen.getByText('Copy its text')));
  expect(copied).toHaveBeenCalledWith('flowchart TD\nC');
});
