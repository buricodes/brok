import { expect, test } from '@playwright/test';
import { startBrok } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9982;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT);
});
test.afterAll(() => brok.stop());

test('Routines pauses by click and by right click, and keeps its place', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
  const made = await page.evaluate(async () => {
    const wanted = { agentId: 'nova', when: { file: true }, does: 'tells me what it says in one line' };
    const headers = { 'content-type': 'application/json' };
    const body = JSON.stringify({ ...wanted, account: '' });
    return (await fetch('/brok/app/routine-make', { method: 'POST', headers, body })).json();
  });
  expect(made).toHaveProperty('id');
  await openPlace(page, 'routines');
  const routines = page.locator('#page');
  const row = routines.locator('[data-routine-row]');
  await expect(row).toHaveCount(1);
  await row.getByRole('button').first().click();
  await row.getByRole('button', { name: 'Pause' }).click();
  await expect(row.getByRole('button', { name: 'Start it' })).toBeVisible();
  await openPlace(page, 'routines');
  await expect(row.getByRole('button', { name: 'Start it' })).toBeVisible();
  await row.click({ button: 'right', position: { x: 80, y: 20 } });
  await page.getByRole('menuitem', { name: 'Start it' }).click();
  await expect(row.getByRole('button', { name: 'Pause' })).toBeVisible();
  await openPlace(page, 'library');
  await expect(row).toHaveCount(0);
  await openPlace(page, 'routines');
  await expect(row).toHaveCount(1);
  expect(problems).toEqual([]);
});
