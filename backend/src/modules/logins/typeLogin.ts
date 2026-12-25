import { Tab } from './browserTab.ts';
import { clearPassword, describeFields, focusField, hasLength, pressButton } from './inSignInPage.ts';
import { listPages } from './signInPage.ts';
import { siteOf } from './sites.ts';
import type { Credentials, PageFields, TypingResult } from './types.ts';

type Field = 'user' | 'pass';
interface Typing {
  tab: Tab;
  site: string;
  hasTypedPassword: boolean;
}

const ENTER = 13;
const CHECK_EVERY_MS = 300;
const LOAD_MS = 15_000;
const NEXT_STEP_MS = 12_000;
const SIGNED_IN_MS = 9000;
const LAST_LOOK_MS = 4000;
const ENTER_WORKED_MS = 2500;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function waitFor<Value>(ms: number, look: () => Promise<Value | null>): Promise<Value | null> {
  const end = Date.now() + ms;
  do {
    const found = await look().catch(() => null);
    if (found) return found;
    await wait(CHECK_EVERY_MS);
  } while (Date.now() < end);
  return null;
}

const readFields = async (tab: Tab): Promise<PageFields> => (await tab.run(describeFields)).value;

async function checkSite({ tab, site }: Typing) {
  const { url } = await tab.frame();
  if (siteOf(url) === site) return;
  throw Object.assign(new Error('The page moved to another website, so Brok did not type anything there.'), {
    moved: true,
  });
}

async function fill(typing: Typing, field: Field, text: string) {
  const { tab } = typing;
  await checkSite(typing);
  const { value: isFocused } = await tab.run(focusField, field);
  if (!isFocused) throw new Error('Brok could not reach the field on that page.');
  await checkSite(typing);
  if (field === 'pass') typing.hasTypedPassword = true;
  await tab.send('Input.insertText', { text });
  const { value: isFilled } = await tab.run(hasLength, field, text.length);
  if (!isFilled) throw new Error('The page did not take what Brok typed.');
}

async function pressEnter(typing: Typing, field: Field) {
  const { tab } = typing;
  await tab.key('Enter', ENTER);
  const hasMoved = await waitFor(ENTER_WORKED_MS, async () => !(await readFields(tab))[field] || null);
  if (hasMoved) return;
  await checkSite(typing);
  await tab.run(pressButton).catch(() => {});
}

async function loadAgain(typing: Typing) {
  const { tab } = typing;
  await tab.send('Page.bringToFront');
  await checkSite(typing);
  await tab.send('Page.reload');
  await wait(400);
  const fields = await waitFor(LOAD_MS, async () => {
    const seen = await readFields(tab);
    return seen.pass || seen.user ? seen : null;
  });
  if (!fields) throw new Error('The sign in fields did not come back after loading the page again.');
  return fields;
}

async function reachPassword(typing: Typing, user: string) {
  await fill(typing, 'user', user);
  await pressEnter(typing, 'user');
  const fields = await waitFor(NEXT_STEP_MS, async () => {
    await checkSite(typing);
    const seen = await readFields(typing.tab);
    return seen.pass || seen.code ? seen : null;
  });
  if (!fields?.pass) return { state: fields?.code ? 'code' : 'stay' };
  await wait(CHECK_EVERY_MS);
  return null;
}

async function readOutcome(tab: Tab) {
  const isPasswordGone = await waitFor(SIGNED_IN_MS, async () => !(await readFields(tab)).pass || null);
  if (!isPasswordGone) return 'stay';
  await wait(900);
  const last = await waitFor(LAST_LOOK_MS, () => readFields(tab));
  if (last?.code) return 'code';
  return last?.pass ? 'stay' : 'in';
}

async function typeInto(typing: Typing, { user, pass }: Credentials): Promise<TypingResult> {
  const fields = await loadAgain(typing);
  if (!fields.pass) {
    const stopped = await reachPassword(typing, user);
    if (stopped) return stopped;
  } else if (fields.user) await fill(typing, 'user', user);
  const { many, fresh } = await readFields(typing.tab);
  if (many || fresh)
    throw new Error('That page is for making an account, so Brok did not type the password.');
  await fill(typing, 'pass', pass);
  await pressEnter(typing, 'pass');
  return { state: await readOutcome(typing.tab) };
}

export async function type(
  port: number,
  pageId: string,
  site: string,
  login: Credentials,
): Promise<TypingResult> {
  const page = (await listPages(port)).find(({ id }) => id === pageId);
  if (!page) throw new Error('The sign in page was closed.');
  const tab = await Tab.open(port, page);
  const typing: Typing = { tab, site, hasTypedPassword: false };
  try {
    return await typeInto(typing, login);
  } finally {
    if (typing.hasTypedPassword) await tab.run(clearPassword).catch(() => {});
    tab.close();
  }
}
