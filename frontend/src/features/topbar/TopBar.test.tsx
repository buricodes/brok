import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import { TopBar, type TopBarNews } from './TopBar.tsx';

const { Follow, put } = standInNews<TopBarNews>();

const news: TopBarNews = {
  bot: { id: 'brok', name: 'Brok', color: '', shape: '', isRoom: false },
  mainBot: 'brok',
  isLive: false,
  place: 'chat',
  side: '',
  arrival: 0,
};
const animate = vi.fn(() => ({ cancel: vi.fn() }));

beforeEach(() => {
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element['animate'];
});
afterEach(cleanup);

const actions = { onName: vi.fn(), onBrain: vi.fn(), onSide: vi.fn() };

function open(change: Partial<TopBarNews> = {}) {
  put({ ...news, ...change });
  render(
    <Providers>
      <Follow>{news => <TopBar news={news} {...actions} />}</Follow>
    </Providers>,
  );
}

test('the main Bot has the Brain, a room has no computer', async () => {
  open();
  fireEvent.click(screen.getByText('Brain'));
  expect(actions.onBrain).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByTitle("Brok's computer"));
  expect(actions.onSide).toHaveBeenCalledWith('computer');
  put({ ...news, bot: { id: 'room', name: 'Team', color: '', shape: '', isRoom: true } });
  await screen.findByText('Team');
  expect(screen.queryByText('Brain')).toBeNull();
  expect(screen.queryByTitle("Team's computer")).toBeNull();
});

test('the name fades in only when another chat opens', async () => {
  open({ arrival: 1 });
  expect(animate).toHaveBeenCalledTimes(1);
  put({ ...news, arrival: 1, isLive: true });
  await screen.findByText('Working');
  expect(animate).toHaveBeenCalledTimes(1);
});
