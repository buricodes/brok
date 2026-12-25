import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { startBrok } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9984;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT);
  const shelf = process.env.BROK_LIBRARY ?? '';
  fs.writeFileSync(path.join(shelf, 'weekly-plan.md'), 'Water the plants');
  fs.writeFileSync(path.join(shelf, 'prices.csv'), 'tea,3');
});
test.afterAll(() => brok.stop());

test('Library finds, pins and remembers files, and leaves nothing behind', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
  await openPlace(page, 'library');
  const library = page.locator('#page');
  await expect(library.getByRole('button', { name: 'Open Weekly plan' })).toBeVisible();
  await library.getByRole('searchbox').fill('plants');
  await expect(library.getByRole('article')).toHaveCount(1);
  await library.getByRole('searchbox').fill('');
  await library.getByRole('button', { name: 'Pin Prices' }).click();
  await library.getByText('Prices', { exact: true }).click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Unpin' })).toBeVisible();
  await page.keyboard.press('Escape');
  await openPlace(page, 'routines');
  await expect(library.getByRole('heading', { name: 'Library' })).toHaveCount(0);
  await openPlace(page, 'library');
  await expect(library.getByRole('button', { name: 'Pin Prices' })).toHaveAttribute('aria-pressed', 'true');
  await expect(library.getByRole('article').first()).toContainText('Prices');
  expect(problems).toEqual([]);
});
