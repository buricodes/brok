import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openWindow } from './open.mts';

const PORT = 9812;
const CLAUDE = fileURLToPath(new URL('../helpers/fake-claude.mjs', import.meta.url));
const ANSWER = 'Run this:\n\n```js\nconst total = 4;\n```\n\nThen look at the **total**.';
const TABLE = '| Shop | Price |\n| --- | --- |\n| Corner | 42 |\n| Market | 38 |';
const ATTACK = 'Look <img src=x onerror="window.wasHurt=1"> and [here](javascript:window.wasHurt=1)';
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  const nova = [ANSWER, ATTACK, TABLE].map((content, place) =>
    chatRow(`message${place}`, { kind: 'message', role: 'assistant', content }),
  );
  const team = { ...TEAM, transcripts: { ...TEAM.transcripts, nova } } as unknown as typeof TEAM;
  brok = await startBrok(PORT, team, { BROK_CLAUDE: CLAUDE });
});
test.afterAll(() => brok.stop());

async function openNova(page: Page) {
  await openWindow(page, brok.url);
  await page.locator('#list').getByText('Nova', { exact: true }).click();
  await expect(page.locator('#rows')).toContainText('Then look at the total.');
}

test('a talk with a Bot in the chat', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openNova(page);
  const rows = page.locator('#rows');
  await expect(rows.locator('pre')).toContainText('const total = 4;');
  expect(await page.evaluate('window.wasHurt')).toBeUndefined();
  await expect(rows.locator('a[href^="javascript" i]')).toHaveCount(0);

  await rows.getByRole('button', { name: 'Reply to this message' }).first().click();
  const box = page.locator('#input');
  const question = 'Is it ready today? scene:tools';
  await box.fill(question);
  await box.press('Enter');
  await expect(rows).toContainText(question);
  await expect(rows).toContainText('Both steps are over');
  await expect(box).toHaveValue('');

  await page.reload();
  await openNova(page);
  await expect(rows).toContainText(question);
  await expect(rows).toContainText('Both steps are over');
  expect(problems).toEqual([]);
});

test('pressing a number in a table opens nothing', async ({ page }) => {
  await openNova(page);
  await page.locator('#rows').getByRole('cell', { name: '42' }).click();
  await page.waitForTimeout(400);
  await expect(page.locator('#side')).not.toHaveClass(/open/);
});
