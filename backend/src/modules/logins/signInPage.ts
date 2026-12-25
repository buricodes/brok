import { headersFor, SharedLogins, type BrowserPage } from '../computers/index.ts';
import { Tab } from './browserTab.ts';
import { describeFields } from './inSignInPage.ts';
import { siteOf } from './sites.ts';
import type { SignInPage } from './types.ts';

const REACH_MS = 5000;
const MOST_PAGES = 8;

export async function listPages(port: number): Promise<BrowserPage[]> {
  const url = `http://127.0.0.1:${port}/json/list`;
  const response = await fetch(url, { headers: headersFor(port), signal: AbortSignal.timeout(REACH_MS) });
  const pages: BrowserPage[] = await response.json();
  return pages.filter(({ type, url: address }) => type === 'page' && /^https?:/.test(address!));
}

async function readPage(port: number, page: BrowserPage, site: string): Promise<SignInPage | null> {
  const tab = await Tab.open(port, page).catch(() => null);
  if (!tab) return null;
  try {
    const { url, value } = await tab.run(describeFields);
    if ((!value.pass && !value.user) || siteOf(url) !== site) return null;
    return { id: page.id!, site, host: new URL(url).hostname, ...value };
  } catch {
    return null;
  } finally {
    tab.close();
  }
}

async function findSignInPage(port: number, wantedSite: string) {
  let withUserOnly: SignInPage | null = null;
  for (const page of (await listPages(port)).slice(0, MOST_PAGES)) {
    const site = siteOf(page.url!);
    if (!site || (wantedSite && site !== wantedSite)) continue;
    const found = await readPage(port, page, site);
    if (found?.pass) return found;
    withUserOnly ??= found;
  }
  return withUserOnly;
}

export async function look(port: number, site = '') {
  const found = await findSignInPage(port, site);
  if (!found)
    throw new Error(
      `There is no sign in page open in your browser${site ? ` for ${site}` : ''}. Open the website's own sign in page (it must start with https), then call sign_in again.`,
    );
  if (found.many || found.fresh)
    throw new Error(
      'That page is for making an account or changing a password, not for signing in. Open the sign in page, or use request_takeover.',
    );
  return found;
}

export const picture = (port: number) => SharedLogins.shot(port).catch(() => null);
