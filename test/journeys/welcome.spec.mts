import { expect, test, type Page } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';

const PORT = 9970;
const SECRET = 'made-up-key-for-a-test';
const NEVER_RUN = /\/brok\/app\/(welcome-(run|save|answer|check|notch)|helpers-(suggest|start)|send)$/;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeEach(async () => {
  const database = structuredClone(TEAM);
  const { agents, transcripts } = database as unknown as Record<string, Record<string, unknown>>;
  for (const id of ['nova', 'room']) {
    delete agents?.[id];
    delete transcripts?.[id];
  }
  Object.assign(transcripts ?? {}, { brok: [] });
  brok = await startBrok(PORT, database, {}, { setupDone: false });
});
test.afterEach(() => brok.stop());

async function begin(page: Page, prepare = () => Promise.resolve<unknown>(undefined)) {
  const problems: string[] = [];
  const asked: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await page.route(NEVER_RUN, route => {
    asked.push(route.request().url().split('/').at(-1) ?? '');
    return route.fulfill({ json: { ok: true, shown: false } });
  });
  await prepare();
  await page.goto(`${brok.url}/brok/app`);
  return { problems, asked, screen: page.getByRole('dialog', { name: 'Getting started with Brok' }) };
}

test('a new person says what fills the week, looks round and comes back to the same place', async ({
  page,
}) => {
  const { problems, asked, screen } = await begin(page);
  await screen.getByLabel('What fills your week').fill('Too many meetings');
  await expect(screen.getByRole('button', { name: 'Meetings' })).toHaveAttribute('aria-pressed', 'true');
  await screen.getByRole('button', { name: 'Meetings' }).click();
  await screen.getByRole('button', { name: 'Start with Brok' }).click();
  await expect(screen.getByRole('heading', { name: 'What your team needs' })).toBeVisible();
  await screen.getByRole('button', { name: /^Ears and a voice/ }).click();
  await screen.getByRole('button', { name: 'I will do it' }).click();
  await screen.getByLabel('Deepgram key').fill(SECRET);
  await screen.getByRole('button', { name: /I will do this later|Carry on/ }).click();
  await expect(screen.getByText('1 of')).toBeVisible();
  const stops = Number((await screen.getByText('1 of').innerText()).split(' ').at(-1));
  for (let stop = 2; stop <= stops; stop++) {
    await screen.getByRole('button', { name: 'Next' }).click();
    await expect(screen.getByText(`${stop} of ${stops}`)).toBeVisible();
  }
  const kept = await page.evaluate(() => JSON.stringify(localStorage));
  expect(kept).toContain('Too many meetings');
  expect(kept).not.toContain(SECRET);
  await page.reload();
  await expect(screen.getByText(`${stops} of ${stops}`)).toBeVisible();
  await page.keyboard.press('Escape');
  await screen.getByRole('button', { name: /^(Just open Brok|Open Brok anyway)$/ }).click();
  await expect(screen).toHaveCount(0);
  await expect(page.locator('#app')).not.toHaveAttribute('inert');
  expect(asked.filter(action => action !== 'welcome-notch')).toEqual([]);
  expect(problems).toEqual([]);
});

test('getting started leaves the window free when it cannot be drawn', async ({ page }) => {
  const { screen } = await begin(page, () =>
    page.route(/\/brok\/app\/welcome$/, async route => {
      const answer = await (await route.fetch()).json();
      await route.fulfill({ json: { ...answer, mem: 'not a number' } });
    }),
  );
  await expect(page.locator('#toast')).toContainText('This part of Brok stopped working');
  await expect(screen).toHaveCount(0);
  await expect(page.locator('#app')).not.toHaveAttribute('inert');
});
