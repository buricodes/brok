import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9992;
const HTML = `<h1>Tea</h1><button onclick="brok.ask('Buy tea')">Order</button><input type="checkbox" onchange="brok.save('t', this.checked)">
<script>
  document.querySelector('input').checked = brok.load('t', false);
  try { parent.document.title = 'taken over'; } catch {}
  fetch('/brok/app/state').then(() => { document.body.append('READ THE WINDOW'); }, () => { document.body.append('sealed'); });
</script>`;
const made = {
  agentId: 'nova',
  v: 1,
  at: Date.now(),
  createdAt: Date.now(),
  sources: [],
  every: 5,
  versions: [{ v: 1, at: Date.now(), what: 'Made' }],
};
const SLIDES = [{ title: 'Tea plan' }, { title: 'What to buy', points: ['Leaves', 'Milk'] }];
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, {
    ...TEAM,
    pages: {
      pg_1: { ...made, id: 'pg_1', title: 'Tea page' },
      pg_2: { ...made, id: 'pg_2', title: 'Tea slides', deck: 'calm', slides: 2 },
    },
  } as typeof TEAM);
  const folder = path.join(process.env.BROK_DATA ?? '', 'pages');
  for (const id of ['pg_1', 'pg_2']) fs.mkdirSync(path.join(folder, id), { recursive: true });
  fs.writeFileSync(path.join(folder, 'pg_1', 'v1.html'), HTML);
  for (const type of ['html', 'json'])
    fs.writeFileSync(path.join(folder, 'pg_2', `v1.${type}`), JSON.stringify(SLIDES));
});
test.afterAll(() => brok.stop());

test('a page opens sealed, asks before it acts and keeps what you tick', async ({ page }) => {
  await openWindow(page, brok.url);
  await openPlace(page, 'pages');
  const pages = page.locator('#page');
  await pages.getByRole('button', { name: /^Tea page/ }).click();
  const inside = page.frameLocator('#page iframe');
  await expect(inside.getByText('sealed')).toBeVisible();
  await expect(page).not.toHaveTitle('taken over');
  await inside.getByRole('checkbox').check();
  await inside.getByRole('button', { name: 'Order' }).click();
  await expect(pages.getByRole('alertdialog')).toContainText('Buy tea');
  await pages.getByRole('button', { name: 'Not now' }).click();
  await pages.getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: 'Rename' }).click();
  await page.keyboard.type('Tea for two');
  await page.keyboard.press('Enter');
  await pages.getByRole('button', { name: 'Back to Pages' }).click();
  await pages.getByRole('button', { name: /^Tea for two/ }).click();
  await expect(inside.getByRole('checkbox')).toBeChecked();
});

test('slides turn with the keyboard and change their look', async ({ page }) => {
  await openWindow(page, brok.url);
  await openPlace(page, 'pages', { item: 'pg_2' });
  const deck = page.locator('#page');
  await expect(deck.getByLabel('Slide 1 of 2')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(deck.getByLabel('Slide 2 of 2')).toContainText('Milk');
  await deck.getByRole('button', { name: 'Night' }).click();
  await expect(deck.getByText('Look: Night')).toBeVisible();
});
