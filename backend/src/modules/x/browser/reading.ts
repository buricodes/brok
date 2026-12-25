import { Tab } from '../../logins/index.ts';
import { HOSTS, postUrl } from '../links.ts';
import * as Page from '../page.ts';
import type { Numbers } from '../types.ts';
import { inPage, look, waitUntilLoaded } from './looking.ts';
import { devtools, withNewTab, type BrowserPage } from './tabs.ts';
import { waitFor } from './waiting.ts';

export const readNumbers = (port: number, handle: string | undefined, id: string): Promise<Numbers | null> =>
  withNewTab(port, postUrl(handle, id), async tab => {
    await waitUntilLoaded(tab, view => view.gone || view.path.includes(id));
    return waitFor(async () => ((await look(tab)).gone ? { gone: true } : inPage(tab, Page.numbersOf, id)), {
      ms: 12_000,
    });
  });

const isOnX = (page: BrowserPage) => {
  try {
    return page.type === 'page' && HOSTS.includes(new URL(page.url).hostname);
  } catch {
    return false;
  }
};

export async function signedInAs(port: number) {
  const pages = (await (await devtools(port, 'list')).json()) as BrowserPage[];
  for (const page of pages.filter(isOnX).slice(0, 4)) {
    const tab = await Tab.open(port, page).catch(() => null);
    if (!tab) continue;
    const view = await inPage(tab, Page.look).catch(() => null);
    tab.close();
    if (/^\w{1,20}$/.test(view?.me || '')) return view!.me;
  }
  return '';
}
