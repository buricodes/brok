import { expect, test, type Page } from '@playwright/test';
import { startBrok } from '../helpers/brok.mjs';
import { openWindow } from './open.mts';

const PORT = 9818;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT);
});
test.afterAll(() => brok.stop());

async function openChat(page: Page, name: string) {
  await openWindow(page, brok.url);
  await page.locator('#list').getByText(name, { exact: true }).click();
}
const openDetails = (page: Page) => page.locator('#topright [data-side=info]').click();

test('the side panel keeps a Bot when the question is answered with no', async ({ page }) => {
  const questions: string[] = [];
  page.on('dialog', question => {
    questions.push(question.message());
    void question.dismiss();
  });
  await openChat(page, 'Nova');
  await openDetails(page);
  const side = page.locator('#side');
  await expect(side.locator('input').nth(1)).toHaveValue('Finds the news');
  await side.getByRole('button', { name: 'Delete' }).click();
  expect(questions).toEqual(['Delete Nova? Its chat and settings go too.']);
  await expect(page.locator('#list')).toContainText('Nova');
});

test('the find bar and search window find words', async ({ page }) => {
  await openChat(page, 'Brok');
  await expect(page.locator('#rows')).toContainText('Hello Sam');
  await page.keyboard.press('ControlOrMeta+f');
  await page.getByPlaceholder('Find in chat').locator('visible=true').fill('hello');
  await expect(page.getByText('2 of 2')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByPlaceholder('Find in chat').locator('visible=true')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('nov');
  await expect(page.getByRole('option').first()).toContainText('Nova');
  await page.keyboard.press('Enter');
  await expect(page.locator('#input')).toHaveAttribute('placeholder', /Nova/);
});
