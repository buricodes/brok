import { expect, test, type Page } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9973;
const at = Date.now() - 60_000;
const update = {
  at,
  botId: 'nova',
  botName: 'Nova',
  section: 'heads',
  key: null,
  level: 'attention',
  count: 1,
  read: false,
  feed: false,
};
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, {
    ...TEAM,
    memories: [{ id: 'mem_1', agentId: 'brok', text: 'Likes tea', status: 'confirmed', createdAt: at }],
    inbox: [
      { ...update, id: 'in_1', title: 'Prices went up', message: 'See **the list**' },
      { ...update, id: 'in_2', title: 'Rain tomorrow', message: '<img src=x onerror=alert(1)>' },
    ],
  } as typeof TEAM);
});
test.afterAll(() => brok.stop());

async function openWatched(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
  return problems;
}

test('Inbox opens at an item, asks twice before deleting and keeps the change', async ({ page }) => {
  const problems = await openWatched(page);
  await openPlace(page, 'inbox', { item: 'in_2' });
  const inbox = page.locator('#page');
  await expect(inbox.getByRole('heading', { name: 'Rain tomorrow' })).toBeVisible();
  await expect(inbox.locator('img, iframe')).toHaveCount(0);
  await inbox.locator('[data-inbox="in_1"]').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(inbox.locator('[data-inbox]')).toHaveCount(2);
  await page.getByRole('menuitem', { name: 'Click again to be sure' }).click();
  await expect(inbox.locator('[data-inbox]')).toHaveCount(1);
  const kept = (await (await brok.get('/brok/inbox')).json()) as { items: { id: string; read: boolean }[] };
  expect(kept.items.map(({ id, read }) => [id, read])).toEqual([['in_2', true]]);
  expect(problems).toEqual([]);
});

test('Your day opens on the week, shows the first days and keeps what is never tracked', async ({ page }) => {
  const problems = await openWatched(page);
  await openPlace(page, 'day', { view: 'week' });
  const day = page.locator('#page');
  await expect(day.getByRole('heading', { name: 'When you focus best' })).toBeVisible();
  await expect(day.locator('iframe')).toHaveCount(0);
  await day.getByRole('button', { name: 'Day', exact: true }).click();
  await expect(day.getByRole('heading', { name: 'Brok is getting to know your day' })).toBeVisible();
  await day.getByPlaceholder('Add an app or site').fill('<b>Bank</b>');
  await page.keyboard.press('Enter');
  await expect(day.getByRole('button', { name: 'Track <b>Bank</b> again' })).toBeVisible();
  await day.getByRole('switch', { name: 'Gentle nudges' }).click();
  await expect(day.getByRole('switch', { name: 'Gentle nudges' })).not.toBeChecked();
  const kept = (await (await brok.post('/brok/day', {})).json()) as {
    settings: { never: string[]; nudgesOff: boolean };
  };
  expect(kept.settings.never).toContain('<b>Bank</b>');
  expect(kept.settings.nudgesOff).toBe(true);
  expect(problems).toEqual([]);
});

test('The Brain draws the Bots and what they know', async ({ page }) => {
  const problems = await openWatched(page);
  await page.route('**/brok/brain/ask', route => route.fulfill({ json: { answer: '<i>Tea</i>', ids: [] } }));
  await openPlace(page, 'brain');
  const brain = page.locator('#page');
  await expect(brain.getByRole('heading', { name: 'Brain' })).toBeVisible();
  await expect(brain.getByText('2 Bots')).toBeVisible();
  await expect(brain.getByText('1 memories')).toBeVisible();
  await expect(brain.locator('iframe')).toHaveCount(0);
  await expect(brain.locator('canvas:not(.fb)')).toBeVisible();
  await brain.getByPlaceholder('Ask the brain anything…').fill('What do I like?');
  await page.keyboard.press('Enter');
  await expect(brain.getByText('<i>Tea</i>')).toBeVisible();
  expect(problems).toEqual([]);
});
