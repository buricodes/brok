import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { showWithQueries } from '@/testing/access.tsx';
import type { ChatLine } from '../list/chatLines.ts';
import { LinkPreviews } from './LinkPreviews.tsx';
import { LinkedPages } from './LinkedPages.ts';
import { linksIn } from './linksIn.ts';
import { useLinkNews, useLinkedPages } from './useLinkedPages.ts';

const ATTACK = '<img src=x onerror=alert(1)>';
const asked: string[][] = [];
let seen: Record<string, unknown>;

beforeEach(() => {
  cleanup();
  localStorage.clear();
  asked.length = 0;
  seen = {};
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', async (_: string, { body }: { body: string }) => {
    const { links } = JSON.parse(body) as { links: string[] };
    asked.push(links);
    return Response.json({ seen: Object.fromEntries(links.map(link => [link, seen[link] ?? null])) });
  });
});

function Previews({ texts }: { texts: string[] }) {
  useLinkNews();
  useLinkedPages(
    texts.map((text, place): ChatLine => ({ kind: 'links', key: `l:${place}`, rowId: `${place}`, text })),
  );
  return texts.map((text, place) => <LinkPreviews key={place} rowId={`${place}`} text={text} />);
}

test('links are found in words, not in code or tables', () => {
  expect(
    linksIn(
      'a https://a.example/x#part and [b](https://b.example)\n\n`https://c.example/x`\n\n| a |\n|---|\n| https://d.example/x |',
    ),
  ).toEqual(['https://a.example/x', 'https://b.example/']);
  expect(linksIn([1, 2, 3, 4].map(page => `https://a.example/${page}`).join(' '))).toEqual([]);
  expect(linksIn('https://github.com/a/b/pull/7/files#x')).toEqual(['https://github.com/a/b/pull/7']);
  expect(linksIn('[a](javascript:alert(1))')).toEqual([]);
});

test('pages are asked for at most six at a time and only once', async () => {
  const pages = new LinkedPages();
  const links = Array.from({ length: 8 }, (_, place) => `https://many.example/${place}`);
  pages.ask(links);
  pages.ask(links);
  await waitFor(() => expect(links.every(pages.isKnown)).toBe(true));
  expect(asked.map(list => list.length)).toEqual([6, 2]);
});

test('a preview shows words only, can be hidden and comes back', async () => {
  const link = 'https://one.example/a';
  seen[link] = { title: ATTACK, text: ATTACK, host: ATTACK, pic: 'p', icon: 'i' };
  showWithQueries(<Previews texts={[`See ${link}`]} />);
  const page = await screen.findByRole('link');
  expect(page.getAttribute('href')).toBe(link);
  expect(page.getAttribute('rel')).toBe('noreferrer');
  expect(document.querySelector('[onerror]')).toBeNull();
  fireEvent.click(screen.getByLabelText(`Hide the preview of ${ATTACK}`));
  expect(screen.queryByRole('link')).toBeNull();
  expect(localStorage.getItem('brokNoPreview')).toBe(JSON.stringify([`0 ${link}`]));
  fireEvent.click(screen.getByText('Show the preview again'));
  expect(screen.getByRole('link')).toBeTruthy();
});

test('a pull request says how it stands and opens its files', async () => {
  const link = 'https://github.com/a/b/pull/9';
  const checks = { ok: 1, bad: 2, busy: 0, failed: 'lint' };
  const files = [{ path: 'a.ts', add: 3, del: 1 }];
  seen[link] = {
    pr: true,
    repo: 'a/b',
    number: 9,
    title: 'Fix',
    state: 'open',
    add: 3,
    del: 1,
    count: 2,
    files,
    checks,
  };
  showWithQueries(<Previews texts={[link]} />);
  expect((await screen.findByRole('status')).textContent).toBe('2 checks failed. lint');
  expect(screen.getByText('and 1 more file on GitHub')).toBeTruthy();
  fireEvent.click(screen.getByText('Show the files'));
  expect(screen.getByText('Hide the files').getAttribute('aria-expanded')).toBe('true');
});

test('nothing is asked when previews are switched off', async () => {
  localStorage.setItem('brok.links', '0');
  await act(async () => void showWithQueries(<Previews texts={['https://off.example/a']} />));
  expect(asked).toHaveLength(0);
});
