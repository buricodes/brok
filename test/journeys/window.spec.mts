import { expect, test, type Page } from '@playwright/test';
import { startBrok } from '../helpers/brok.mjs';
import { openWindow } from './open.mts';

const PORT = 9986;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT);
});
test.afterAll(() => brok.stop());

async function openChat(page: Page) {
  await openWindow(page, brok.url);
  await page.locator('#list').getByText('Brok').click();
  await expect(page.locator('#rows')).toContainText('Hello Sam');
}

test('the window opens and the search button finds things', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openChat(page);
  const search = page.getByRole('button', { name: 'Find anything' });
  const icon = search.locator('svg');
  await expect(icon).toBeVisible();
  expect(await icon.boundingBox()).toMatchObject({ width: 18, height: 18 });
  await search.click();
  await expect(page.getByPlaceholder('Find a Bot, a setting or something said')).toBeFocused();
  expect(problems).toEqual([]);
});

test('a window that misses a part says so instead of staying empty', async ({ page }) => {
  await page.route('**/brok/web/**', route => route.fulfill({ status: 404 }));
  await page.goto(`${brok.url}/brok/app`);
  await expect(page.getByRole('alert')).toContainText('Your Bots are safe');
});
