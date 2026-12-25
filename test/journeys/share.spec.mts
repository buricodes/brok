import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9968;
const FRIEND = {
  brokbot: 1,
  name: 'Pal',
  purpose: 'Helps',
  instructions: 'Be kind.',
  skills: [],
  routines: [],
};
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, structuredClone(TEAM));
});
test.afterAll(() => brok.stop());

test('a ready made Bot joins and leaves, and a friend’s Bot can be looked at and refused', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
  const place = page.locator('#page');
  const team = () => page.locator('#list [data-agent]').count();
  const before = await team();
  await openPlace(page, 'ready');
  await place.getByRole('button', { name: /^Ledger/ }).click();
  await place.getByRole('button', { name: 'Add Ledger' }).click();
  await expect(place.getByRole('button', { name: 'Say hello to Ledger' })).toBeVisible();
  expect(await team()).toBe(Number(before) + 1);
  await place.getByRole('button', { name: 'Undo' }).click();
  await expect(place.getByRole('button', { name: 'Add Ledger' })).toBeVisible();
  expect(await team()).toBe(before);
  await page.evaluate(`BrokShare.openText(${JSON.stringify(JSON.stringify(FRIEND))})`);
  await expect(place.getByRole('heading', { name: 'Pal' })).toBeVisible();
  await place.getByRole('button', { name: 'Not now' }).click();
  await expect(place.getByRole('heading', { name: 'Pal' })).toHaveCount(0);
  expect(await team()).toBe(before);
  expect(problems).toEqual([]);
});
