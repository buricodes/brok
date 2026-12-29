import { expect, test, type Page } from '@playwright/test';
import { startBrok } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9736;
let brok: Awaited<ReturnType<typeof startBrok>>;
let problems: string[];

test.beforeAll(async () => {
  brok = await startBrok(PORT);
});
test.afterAll(() => brok.stop());
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
});
test.afterEach(() => expect(problems).toEqual([]));

const chat = (page: Page) => page.locator('#chatWrap');
const menuItem = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true });

const PLACES = ['tasks', 'routines', 'inbox', 'meeting', 'pages', 'library', 'day', 'brain', 'hire', 'ready'];

test('every place opens instead of the chat, and a Bot brings the chat back', async ({ page }) => {
  for (const name of PLACES) {
    await openPlace(page, name);
    await expect(page.locator('#page')).not.toBeEmpty();
    await expect(chat(page)).toBeHidden();
    await expect(page.locator('#page').getByRole('alert')).toHaveCount(0);
  }
  await page.locator('#list [data-agent=brok]').click();
  await expect(chat(page)).toBeVisible();
  await expect(page.locator('#rows')).toContainText('Hello Sam');
  await expect(page.locator('#page')).toHaveCount(0);
});

test('words that were not sent stay with their Bot', async ({ page }) => {
  await page.locator('#list [data-agent=nova]').click();
  await page.locator('#input').fill('half a thought');
  await page.locator('#list [data-agent=brok]').click();
  await expect(page.locator('#rows')).toContainText('Hello Sam');
  await expect(page.locator('#input')).toHaveValue('');
  await openPlace(page, 'tasks');
  await page.locator('#list [data-agent=nova]').click();
  await expect(page.locator('#input')).toHaveValue('half a thought');
  expect((await page.locator('#input').boundingBox())?.height).toBeGreaterThan(24);
});

test('menus open beside their button and close with Escape or a press elsewhere', async ({ page }) => {
  const menu = page.locator('#menu');
  await page.locator('#identBtn').click();
  await expect(menu.getByRole('button')).toHaveText([
    'Open computer',
    'Tasks',
    'Routines',
    'About Brok',
    'New conversation',
  ]);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await page.locator('#attach').click();
  await expect(menu.getByText('Add files')).toBeVisible();
  await page.locator('#attach').click();
  await expect(menu).toBeHidden();
  await page.locator('#meBtn').click();
  await expect(menu.getByText('Get Brok for mobile')).toBeVisible();
  await page.locator('#rows').click();
  await expect(menu).toBeHidden();
  await page.locator('#identBtn').click();
  await menu.getByText('Tasks').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#page').getByRole('heading', { name: 'Tasks' })).toBeVisible();
});

test('right click offers what fits the thing under the pointer', async ({ page }) => {
  await page.locator('#list [data-agent=brok]').click();
  await page.locator('#rows').getByText('Hello Brok').click({ button: 'right' });
  await expect(menuItem(page, 'Edit and send again')).toBeVisible();
  await menuItem(page, 'Edit and send again').click();
  await expect(page.locator('#input')).toHaveValue('Hello Brok');
  await page.locator('#rows').getByText('Hello Sam').click({ button: 'right' });
  await expect(menuItem(page, 'Read aloud')).toBeVisible();
  await menuItem(page, 'Reply').click();
  await expect(page.locator('[data-composer]')).toContainText('Brok Hello **Sam**');
  await page.locator('#input').click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: /^Select everything/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#list [data-agent=nova]').click({ button: 'right' });
  await expect(menuItem(page, 'Share Nova')).toBeVisible();
  await expect(menuItem(page, 'Delete Bot and its chat')).toBeVisible();
});

test('a Bot in the list is paused by right click, and shows no dots', async ({ page }) => {
  await page.locator('#list [data-agent=nova]').hover();
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  await page.locator('#list [data-agent=nova]').click({ button: 'right' });
  await menuItem(page, 'Pause').click();
  await expect(page.locator('#toast')).toContainText('Nova is paused');
  await page.locator('#list [data-agent=nova]').click({ button: 'right' });
  await menuItem(page, 'Resume').click();
  await expect(page.locator('#toast')).toContainText('Nova is back on');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.locator('#list [data-agent=nova]').focus();
  await page.keyboard.press('Shift+F10');
  await expect(menuItem(page, 'Share Nova')).toBeVisible();
});

test('the side panel opens, gets wider and closes', async ({ page }) => {
  await page.locator('#list [data-agent=nova]').click();
  const side = page.locator('#side');
  const info = page.locator('#topright [data-side=info]');
  await info.click();
  await expect(side).toBeVisible();
  await expect.poll(async () => (await side.boundingBox())?.width).toBe(400);
  await side.getByTitle('Wider').click();
  await expect.poll(async () => (await side.boundingBox())?.width).toBeGreaterThan(700);
  await side.getByTitle('Close').click();
  await expect(side).toBeHidden();
  await info.click();
  await page.keyboard.press('Escape');
  await expect(side).toBeHidden();
});
