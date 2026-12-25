import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9978;
let brok: Awaited<ReturnType<typeof startBrok>>;

const task = (id: string, name: string, more: object) => ({
  id,
  agentId: 'nova',
  title: name,
  name,
  brief: '',
  trail: [],
  log: [],
  files: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
  ...more,
});

test.beforeAll(async () => {
  const tasks = {
    nova: [
      task('tsk_water', 'Water the plants', { state: 'open' }),
      task('tsk_pots', 'Count the pots', { state: 'done', doneAt: Date.now(), result: '**Nine** pots' }),
    ],
  };
  brok = await startBrok(PORT, Object.assign(structuredClone(TEAM), { tasks }));
});
test.afterAll(() => brok.stop());

test('Tasks opens, finishes, undoes and removes a task', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
  await openPlace(page, 'tasks');
  const tasks = page.locator('#page');
  await tasks.getByRole('button', { name: 'Water the plants', exact: true }).click();
  await tasks.getByRole('button', { name: 'Mark as done' }).click();
  await tasks.getByRole('button', { name: 'Undo' }).click();
  await expect(tasks.getByRole('button', { name: 'Water the plants', exact: true })).toBeVisible();

  await tasks.getByRole('button', { name: 'Water the plants', exact: true }).click({ button: 'right' });
  await expect(page.getByRole('menuitem').first()).toBeVisible();
  await page.keyboard.press('Escape');

  await tasks.getByRole('button', { name: /^Done/ }).click();
  await tasks.getByRole('button', { name: 'Count the pots', exact: true }).click();
  await expect(tasks.locator('b', { hasText: 'Nine' })).toBeVisible();
  await tasks.getByRole('button', { name: 'Remove' }).click();
  await expect(tasks.getByText('Nothing finished yet.')).toBeVisible();

  await openPlace(page, 'routines');
  await expect(tasks.getByRole('heading', { name: 'Tasks', exact: true })).toHaveCount(0);
  await openPlace(page, 'tasks');
  await expect(tasks.getByRole('button', { name: 'Water the plants', exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});
