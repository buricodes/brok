import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openWindow } from './open.mts';

const PORT = 9979;
const TABLE = 'Company,Amount\nHug,1284.50\nJo,45.00\nPost,-219.00\n';
const files = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-files-'));
let brok: Awaited<ReturnType<typeof startBrok>>;

function sentFile(id: string, name: string, content: string) {
  const file = path.join(files, name);
  fs.writeFileSync(file, content);
  return chatRow(id, { kind: 'send-message', message: { type: 'attachment', name, alt: name, url: file } });
}

const sent = [sentFile('row3', 'bills.csv', TABLE), sentFile('row4', 'notes.txt', 'Hello')];
const chats = { ...TEAM.transcripts, brok: [...TEAM.transcripts.brok, ...sent] };

test.beforeAll(async () => {
  brok = await startBrok(PORT, { ...TEAM, transcripts: chats }, { BROK_UPLOADS: files });
});
test.afterAll(async () => {
  await brok.stop();
  fs.rmSync(files, { recursive: true, force: true });
});

async function dragOnto(page: Page, from: string, to: string) {
  const start = await page.locator(from).boundingBox();
  if (!start) throw new Error('The Bot is not on the screen');
  await page.mouse.move(start.x + 60, start.y + 20);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + 40, { steps: 4 });
  const end = await page.locator(to).boundingBox();
  if (!end) throw new Error('The place to drop is not on the screen');
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 8 });
  await page.mouse.up();
}

test('a reaction stays on the message after opening the window again', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.locator('#rows').getByText('Hello Sam').hover();
  await page.getByRole('button', { name: 'React', exact: true }).click();
  await page.getByRole('button', { name: 'Not good' }).click();
  await page.getByRole('button', { name: 'Too long' }).click();
  await openWindow(page, brok.url);
  await expect(page.locator('#rows').getByText('👎')).toBeVisible();
});

test('typing a colon finds an emoji', async ({ page }) => {
  await openWindow(page, brok.url);
  const box = page.locator('#input');
  await box.fill('Fancy a ');
  await box.pressSequentially(':coffee');
  await box.press('Enter');
  await expect(box).toHaveValue(/^Fancy a ☕/);
});

test('a Bot dragged to the top stays there', async ({ page }) => {
  await openWindow(page, brok.url);
  await dragOnto(page, '#list [data-agent=nova]', '#list [data-zone=top]');
  await expect(page.locator('#list [data-zone=top] [data-agent=nova]')).toBeVisible();
  await openWindow(page, brok.url);
  await expect(page.locator('#list [data-zone=top] [data-agent=nova]')).toBeVisible();
});

test('a table opens beside the chat, sorts, and is saved', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.getByRole('button', { name: /^bills\.csv/ }).click();
  const side = page.locator('#side');
  await expect(side.getByText('3 rows, 2 columns')).toBeVisible();
  await side.getByRole('button', { name: 'Amount' }).click();
  await expect(side.getByRole('row').nth(1)).toContainText('Post');
  await side.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('main').getByRole('button', { name: /bills\.csv/ })).toHaveCount(3);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Save all 2' }).click();
  await expect(page.getByText('Saved in Downloads')).toBeVisible();
  const saved = path.join(process.env.HOME ?? '', 'Downloads', 'bills.csv');
  expect(fs.readFileSync(saved, 'utf8')).toBe(TABLE);
});

test('Command and slash show every shortcut, and again hides them', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.keyboard.press('ControlOrMeta+/');
  await expect(page.getByRole('dialog', { name: /shortcuts/i })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+/');
  await expect(page.getByRole('dialog', { name: /shortcuts/i })).toHaveCount(0);
});
