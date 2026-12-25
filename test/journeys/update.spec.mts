import { expect, test } from '@playwright/test';
import { startBrok } from '../helpers/brok.mjs';
import { openWindow } from './open.mts';

const PORT = 9957;
const QUIET = { percent: null, secondsLeft: null, isOffline: false, waitingFor: [], trouble: null };
const news = {
  current: '0.4.0',
  latest: '0.4.1',
  available: true,
  notes: 'Faster **mornings**',
  canInstall: true,
};
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT);
});
test.afterAll(() => brok.stop());

test('an update shows its progress, asks before a busy restart and tells what is new', async ({ page }) => {
  let state: object = news;
  const asked: string[] = [];
  const enter = (phase: string, more = {}) => {
    state = { ...news, progress: { ...QUIET, phase, ...more } };
  };
  await page.route('**/brok/update', route => route.fulfill({ json: state }));
  await page.route('**/brok/update/*', route => {
    const action = route.request().url().split('/').pop() ?? '';
    asked.push(action);
    if (action === 'install') enter('download', { percent: 45, secondsLeft: 130 });
    if (action === 'restart') enter('restart');
    if (action === 'seen') state = { ...news, available: false };
    return route.fulfill({ json: state });
  });
  const look = async (name: string) => {
    if (process.env.BROK_PICTURES)
      await page.screenshot({
        path: `${process.env.BROK_PICTURES}/${name}.png`,
        clip: { x: 0, y: 640, width: 420, height: 200 },
      });
  };
  await openWindow(page, brok.url);
  const side = page.locator('aside').first();
  await look('ready');
  await side.getByRole('button', { name: 'Update' }).click();
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(side.getByText('45%')).toBeVisible();
  await expect(side.getByText('About 2 min left')).toBeVisible();
  await page.waitForTimeout(1200);
  await look('download');
  enter('download', { percent: 45, isOffline: true });
  await expect(side.getByText('No internet')).toBeVisible();
  await look('offline');
  enter('wait', { waitingFor: ['Aleksandra’s research Bot'] });
  await expect(side.getByText('Restarts when Aleksandra’s research Bot is done')).toBeVisible();
  await look('wait');
  await side.getByRole('button', { name: 'Restart now' }).click();
  await expect(side.getByText('Restarting')).toBeVisible();
  await page.waitForTimeout(400);
  await look('restart');
  await expect(side.locator('i.animate-updating')).toHaveCSS('border-top-style', 'solid');
  enter('failed', { trouble: 'space' });
  await expect(side.getByText('Not enough space')).toBeVisible();
  await look('failed');
  state = { ...news, current: '0.4.1', available: false, updatedAt: Date.now() };
  await openWindow(page, brok.url);
  await side.getByRole('button', { name: 'What is new' }).click();
  await expect(page.getByRole('heading', { name: 'What is new in Brok 0.4.1' })).toBeVisible();
  await expect(side.getByText('Brok is up to date')).toHaveCount(0);
  if (process.env.BROK_PICTURES) await page.screenshot({ path: `${process.env.BROK_PICTURES}/news.png` });
  expect(asked).toEqual(['install', 'restart', 'seen']);
});
