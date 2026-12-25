import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import { Footer, type FooterNews } from './Footer.tsx';

const { Follow, put } = standInNews<FooterNews>();

afterEach(cleanup);

function show(update: FooterNews['update']) {
  put({ initial: 'S', update });
  render(
    <Providers>
      <Follow>
        {news => <Footer news={news} onAccount={vi.fn()} onConnectApps={vi.fn()} onUpdate={vi.fn()} />}
      </Follow>
    </Providers>,
  );
  return screen.getAllByRole('button').map(button => button.textContent);
}

test('shows the update only when there is one', () => {
  expect(show(null)).toEqual(['S', 'Connect apps']);
  cleanup();
  expect(show({ version: '9.9.9', isInstalling: false })[0]).toBe('Brok 9.9.9Update');
  cleanup();
  expect(show({ version: '9.9.9', isInstalling: true })[0]).toBe('Updating Brok…');
});
