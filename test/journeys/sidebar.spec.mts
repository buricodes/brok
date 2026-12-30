import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9975;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, TEAM);
});
test.afterAll(() => brok.stop());

test('a Bot and a room are made, a look is changed, and a Bot is hidden and shown', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
  const list = page.locator('#list');
  const dialog = page.locator('#modal');

  await openPlace(page, 'hire');
  await page.getByRole('button', { name: 'Make one yourself' }).click();
  await dialog.getByLabel('Name').fill('Moss');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(list.getByText('Moss')).toBeVisible();
  await expect(page.locator('#identBtn')).toContainText('Moss');

  await openPlace(page, 'hire');
  await page.locator('#page').getByRole('button', { name: 'New group room' }).click();
  await dialog.getByLabel('Name').fill('Garden');
  await dialog.getByRole('checkbox', { name: 'Moss' }).check();
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(list.getByText('Garden')).toBeVisible();

  await list.getByText('Moss').click({ button: 'right' });
  await page.getByText('Change its look').click();
  await dialog.getByLabel('Name').fill('Fern');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(list.getByText('Fern')).toBeVisible();

  await list.getByText('Fern').click({ button: 'right' });
  await page.getByRole('menu', { name: 'Fern' }).getByText(/^Hide/).click();
  await list.getByText('1 hidden').click();
  await list.getByRole('button', { name: 'Show Fern again' }).click();
  await expect(list.getByText('1 hidden')).toHaveCount(0);
  await expect(list.getByText('Fern')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a pressed row shrinks a little and never grows', async ({ page }) => {
  await openWindow(page, brok.url);
  for (const row of [page.locator('#list [data-page=routines]'), page.locator('#list [data-agent=nova]')]) {
    const before = await row.boundingBox();
    await row.hover();
    await page.mouse.down();
    await page.waitForTimeout(400);
    const pressed = await row.boundingBox();
    await page.mouse.up();
    if (!before || !pressed) throw new Error('The row is not on the screen');
    expect(pressed.width / before.width).toBeCloseTo(0.985, 2);
  }
});
