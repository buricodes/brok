import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import { standInBrok } from '@/testing/brok.ts';
import { SidePanel } from './index.ts';
import type { SideBot, SideNews, SideTab } from './sidePanel.ts';

const { Follow, put } = standInNews<SideNews>();

const HOSTILE = '<img src=x onerror="window.broken=1">';
const nova: SideBot = {
  id: 'nova',
  name: 'Nova',
  shape: 'star',
  color: 'green',
  purpose: 'News',
  description: 'Be kind',
  isRoom: false,
  look: { shape: 'star', color: 'green' },
};
const actions = {
  onTab: vi.fn(),
  onSaved: vi.fn(),
  onShare: vi.fn(),
  onDeleted: vi.fn(),
  onReadSkill: vi.fn(),
  onTakeOver: vi.fn(),
  onStartFresh: vi.fn(),
  onProblem: vi.fn(),
};
let answers: Record<string, unknown> = {};
let asked: ReturnType<typeof standInBrok>;
let opening = 0;

beforeEach(() => {
  vi.clearAllMocks();
  answers = { 'skill-files': { skills: [] }, background: { items: [] } };
  asked = standInBrok(answers);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 20)));
function tell(tab: SideTab, bot: Partial<SideBot> = {}) {
  const news: SideNews = { opening: ++opening, tab, bot: { ...nova, ...bot }, mainBot: 'brok' };
  put(news);
  return settle();
}
async function open(tab: SideTab, bot?: Partial<SideBot>) {
  await tell(tab, bot);
  const drawn = render(
    <Providers>
      <Follow>{news => <SidePanel news={news} {...actions} />}</Follow>
    </Providers>,
  );
  await settle();
  return drawn.container;
}
const press = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })));
const sent = (action: string) => asked.mock.calls.filter(([name]) => name === action).map(call => call[1]);

test('saving sends the trimmed name and the whole look', async () => {
  await open('info');
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: '  Moss ' } });
  await press('Save');
  const look = { color: 'green', shape: 'star' };
  expect(sent('bot-update')).toEqual([
    { id: 'nova', name: 'Moss', purpose: 'News', description: 'Be kind', ...look },
  ]);
  expect(actions.onSaved).toHaveBeenCalledOnce();
});

test('deleting a Bot asks first and does nothing after a no', async () => {
  const question = vi.fn(() => false);
  vi.stubGlobal('confirm', question);
  await open('info');
  await screen.findByRole('button', { name: 'Delete' });
  await press('Delete');
  expect(question).toHaveBeenCalledWith('Delete Nova? Its chat and settings go too.');
  expect(sent('bot-delete')).toEqual([]);
  question.mockReturnValue(true);
  await press('Delete');
  expect(sent('bot-delete')).toEqual([{ id: 'nova' }]);
  expect(actions.onDeleted).toHaveBeenCalledOnce();
});

test('a refused delete says why and keeps the panel', async () => {
  vi.stubGlobal('confirm', () => true);
  answers['bot-delete'] = new Error('Not today');
  await open('info');
  await press('Delete');
  expect(actions.onProblem).toHaveBeenCalledWith('Not today');
  expect(actions.onDeleted).not.toHaveBeenCalled();
});

test('the main Bot cannot be deleted or shared, and a room has no tabs', async () => {
  await open('info', { id: 'brok' });
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  cleanup();
  await open('info', { id: 'room', isRoom: true });
  expect(screen.queryByRole('tab')).toBeNull();
  expect(screen.queryByLabelText('Instructions')).toBeNull();
  expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy();
});

test('kept words and links never become code', async () => {
  const kept = { at: 1, missing: false };
  answers.background = {
    items: [
      { ...kept, id: 'a', kind: 'text', title: HOSTILE, text: HOSTILE },
      { ...kept, id: 'b', kind: 'link', title: 'Bad', url: 'javascript:alert(1)' },
      { ...kept, id: 'c', kind: 'link', title: 'Good', url: 'https://example.com/' },
    ],
  };
  const panel = await open('background', { name: HOSTILE });
  expect(panel.querySelector('img')).toBeNull();
  expect(screen.getByText('Bad').getAttribute('href')).toBeNull();
  const good = screen.getByRole('link', { name: 'Good' });
  expect([good.getAttribute('href'), good.getAttribute('rel')]).toEqual([
    'https://example.com/',
    'noreferrer',
  ]);
});

test('a note is added once, and stays in the box when Brok refuses it', async () => {
  await open('background');
  const box = screen.getByLabelText<HTMLTextAreaElement>('Note or link for Nova');
  fireEvent.change(box, { target: { value: 'Tea, not coffee' } });
  answers['background-add'] = new Error('Too long');
  await press('Add');
  expect(actions.onProblem).toHaveBeenCalledWith('Too long');
  expect(box.value).toBe('Tea, not coffee');
  delete answers['background-add'];
  await press('Add');
  expect(sent('background-add').at(-1)).toEqual({ agentId: 'nova', text: 'Tea, not coffee' });
  expect(box.value).toBe('');
  expect(sent('background')).toHaveLength(2);
});

test('a file is uploaded and then kept', async () => {
  answers['upload-begin'] = { token: 't1', url: '/upload/t1' };
  answers['upload-done'] = { path: '/kept/plan.md' };
  await open('background');
  const file = new File(['hello'], 'plan.md');
  await act(async () => {
    fireEvent.change(screen.getByLabelText('Files to add'), { target: { files: [file] } });
    await new Promise(resolve => setTimeout(resolve, 20));
  });
  expect(sent('upload-begin')).toEqual([{ agentId: 'nova', name: 'plan.md', size: 5 }]);
  expect(sent('/upload/t1')).toEqual(['PUT']);
  expect(sent('background-add')).toEqual([{ agentId: 'nova', path: '/kept/plan.md', name: 'plan.md' }]);
});

test('only an own address is shown as the computer', async () => {
  answers.box = { vncUrl: 'https://evil.example/vnc.html?a=1' };
  const panel = await open('computer');
  expect(panel.querySelector('iframe')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Start fresh' })).toBeNull();
  answers.box = { vncUrl: 'http://127.0.0.1:6080/vnc.html?a=1' };
  await tell('computer');
  expect(panel.querySelector('iframe')?.getAttribute('src')).toBe(
    'http://127.0.0.1:6080/vnc.html?a=1&view_only=1',
  );
  await press('Start fresh');
  expect(actions.onStartFresh).toHaveBeenCalledOnce();
  expect(sent('box-renew')).toEqual([]);
});

test('a late answer for another tab is not shown', async () => {
  answers['bot-files'] = { files: [{ path: '/a', name: 'a.txt', size: 2048, at: 1, image: false }] };
  await open('library');
  expect(screen.getByText('a.txt')).toBeTruthy();
  expect(screen.getByText(/2 KB/)).toBeTruthy();
  await tell('info');
  expect(screen.queryByText('a.txt')).toBeNull();
  expect(await screen.findByLabelText('Name')).toBeTruthy();
});
