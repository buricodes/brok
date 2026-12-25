import type { Tab } from '../../logins/index.ts';
import { HOSTS } from '../links.ts';
import * as Page from '../page.ts';
import { PostStopped } from './stops.ts';
import { waitFor } from './waiting.ts';

export type View = ReturnType<typeof Page.look>;

export const inPage = async <Given extends unknown[], Answer>(
  tab: Tab,
  fn: (...given: Given) => Answer,
  ...args: Given
) => (await tab.run(fn, ...args)).value as Answer;

export async function look(tab: Tab) {
  const view = await inPage(tab, Page.look);
  if (!HOSTS.includes(view.host))
    throw new PostStopped('fail', 'The page moved to another website, so Brok stopped.');
  return view;
}

export async function lookSafely(tab: Tab) {
  const view = await look(tab);
  if (view.checkpoint) throw new PostStopped('check', 'X wants to know it is you.');
  if (view.signedOut) throw new PostStopped('out', 'You are signed out of X.');
  return view;
}

export async function waitUntilLoaded(tab: Tab, isReady: (view: View) => unknown) {
  let latest: View | null = null;
  const view = await waitFor(
    async () => {
      const next = await lookSafely(tab).catch(error => {
        if (error instanceof PostStopped) throw error;
        return null;
      });
      latest = next || latest;
      return next && isReady(next) ? next : null;
    },
    { ms: 25_000 },
  );
  if (!view) throw new PostStopped('fail', (latest as View | null)?.notice || 'X did not finish loading.');
  return view;
}
