import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9290;
const PICTURES = process.env.WAITING_PICTURES;
const LATE_MS = 9000;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  if (PICTURES) mkdirSync(PICTURES, { recursive: true });
  brok = await startBrok(PORT, TEAM);
});
test.afterAll(() => brok.stop());

async function hold(page: Page, addresses: string[]) {
  let letGo: () => void = () => undefined;
  const free = new Promise<null>(resolve => (letGo = () => resolve(null)));
  for (const address of addresses)
    await page.route(`**${address}`, async route => {
      await free;
      await route.continue().catch(() => undefined);
    });
  return () => letGo();
}

async function picture(page: Page, name: string) {
  if (PICTURES) await page.screenshot({ path: `${PICTURES}/${name}.png` });
}

const PLACES = [
  { name: 'tasks', what: 'your tasks', holds: ['/brok/app/board'] },
  { name: 'routines', what: 'your routines', holds: ['/brok/app/watches', '/brok/app/overview'] },
  { name: 'inbox', what: 'your inbox', holds: ['/brok/inbox*'] },
  { name: 'library', what: 'your library', holds: ['/brok/app/library'] },
  { name: 'pages', what: 'your pages', holds: ['/brok/app/pages'] },
  { name: 'day', what: 'your day', holds: ['/brok/day'] },
];

for (const { name, what, holds } of PLACES)
  test(`${name} shows its shape while it is read, and comes back at once`, async ({ page }) => {
    await openWindow(page, brok.url);
    const letGo = await hold(page, holds);
    await openPlace(page, name);
    await expect(page.locator('[data-waiting]').first()).toBeAttached();
    await expect(page.getByText(`Getting ${what}`, { exact: true })).toBeAttached();
    await page.waitForTimeout(500);
    await picture(page, `${name}-waiting`);
    letGo();
    await expect(page.locator('[data-waiting]')).toHaveCount(0);
    await page.waitForTimeout(400);
    await picture(page, name);
    await page.locator('#list [data-agent="nova"]').click();
    await hold(page, holds);
    await openPlace(page, name);
    await page.waitForTimeout(100);
    await expect(page.locator('[data-waiting]')).toHaveCount(0);
  });

test('a page that takes long offers another try', async ({ page }) => {
  await openWindow(page, brok.url);
  let asked = 0;
  await page.route('**/brok/app/library', async route => {
    asked += 1;
    if (asked > 1) await route.continue();
  });
  await openPlace(page, 'library');
  await expect(page.getByText('Still getting your library')).toBeVisible({ timeout: LATE_MS });
  await picture(page, 'late');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('[data-waiting]')).toHaveCount(0);
  expect(asked).toBe(2);
});

const SETTINGS = [
  { page: 'Bots', holds: ['/brok/bots'] },
  { page: 'This Mac', holds: ['/brok/status', '/brok/permissions'] },
  { page: 'Accounts and keys', holds: ['/brok/app/keys', '/brok/accounts'] },
  { page: 'Usage', holds: ['/brok/app/usage-week', '/brok/app/usage-paid', '/brok/bots'] },
  { page: 'Voice', holds: ['/brok/status', '/brok/app/prefs'] },
  { page: 'Your rules', holds: ['/brok/app/rules'] },
  { page: 'Logins', holds: ['/brok/app/signins'] },
  { page: 'Google files', holds: ['/brok/app/gfiles'] },
  { page: 'Apps', holds: ['/brok/app/apps', '/brok/plugins'] },
];

for (const { page: name, holds } of SETTINGS)
  test(`Settings, ${name} shows what it already knows while the rest is read`, async ({ page }) => {
    await openWindow(page, brok.url);
    const letGo = await hold(page, holds);
    await page.keyboard.press('Meta+,');
    await page.locator('.settings-nav').getByRole('button', { name: name, exact: true }).click();
    await expect(page.locator('.settings-page [data-waiting]').first()).toBeAttached();
    await page.waitForTimeout(500);
    await picture(page, `settings ${name} waiting`);
    letGo();
    await expect(page.locator('.settings-page [data-waiting]')).toHaveCount(0);
    await page.waitForTimeout(400);
    await picture(page, `settings ${name}`);
  });

const AHEAD = ['/brok/app/models', '/brok/app/usage-week', '/brok/app/meet-home'];

test('what the window reads ahead has a shape too', async ({ page }) => {
  const letGo = await hold(page, AHEAD);
  await page.goto(`${brok.url}/brok/app`);
  const close = page.getByRole('button', { name: 'Close settings' });
  if (await close.isVisible().catch(() => false)) await close.click();
  await page.keyboard.press('Meta+,');
  for (const name of ['Models', 'Usage']) {
    await page.locator('.settings-nav').getByRole('button', { name, exact: true }).click();
    await expect(page.locator('.settings-page [data-waiting]').first()).toBeAttached();
    await page.waitForTimeout(500);
    await picture(page, `ahead ${name}`);
  }
  await page.keyboard.press('Escape');
  await openPlace(page, 'meeting');
  await expect(page.getByText('Getting your meetings', { exact: true })).toBeAttached();
  await page.waitForTimeout(500);
  await picture(page, 'ahead meeting');
  letGo();
  await expect(page.locator('[data-waiting]')).toHaveCount(0);
});

const waitingBot = (page: Page) => page.locator('[data-waiting-bot]');
const nova = (page: Page) => page.locator('#list [data-agent="nova"]');

test('a chat that takes a moment has its Bot think and speak, then the Bot goes into its name', async ({
  page,
}) => {
  await openWindow(page, brok.url);
  const letGo = await hold(page, ['/brok/app/rows*']);
  await nova(page).click();
  await expect(waitingBot(page)).toHaveAttribute('data-waiting-bot', 'slow');
  await expect(page.locator('#identBtn')).toContainText('Nova');
  for (const at of [400, 700, 1500]) {
    await page.waitForTimeout(at === 400 ? 400 : 700);
    await picture(page, `chat ${at}`);
  }
  await expect(page.getByText('This is taking longer than it should.').first()).toBeVisible({
    timeout: LATE_MS,
  });
  await page.waitForTimeout(1200);
  await picture(page, 'chat late');
  letGo();
  await page.waitForTimeout(120);
  await picture(page, 'chat leaving');
  await expect(waitingBot(page)).toHaveCount(0);
  await hold(page, ['/brok/app/rows*']);
  await page.locator('#list [data-agent="brok"]').click();
  await nova(page).click();
  await page.waitForTimeout(600);
  await expect(waitingBot(page)).toHaveCount(0);
  await picture(page, 'chat back');
});

test('a quick chat shows no Bot at all, and a chat that cannot be read says so', async ({ page }) => {
  await openWindow(page, brok.url);
  let seen = false;
  const look = setInterval(
    () =>
      void waitingBot(page)
        .count()
        .then(count => (seen ||= !!count))
        .catch(() => undefined),
    40,
  );
  await nova(page).click();
  await page.waitForTimeout(600);
  clearInterval(look);
  expect(seen).toBe(false);
  let isBroken = true;
  await page.route('**/brok/app/rows*', async route => {
    if (isBroken) await route.abort();
    else await route.continue();
  });
  await openWindow(page, brok.url);
  await expect(page.getByText('I could not get this chat.').first()).toBeAttached();
  isBroken = false;
  await page.getByRole('button', { name: 'Try again' }).first().click();
  await expect(waitingBot(page)).toHaveCount(0);
});

test('shapes fit a narrow window and hold still for people who want less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 820, height: 560 });
  await openWindow(page, brok.url);
  await hold(page, [...PLACES.flatMap(({ holds }) => holds), '/brok/app/rows*']);
  for (const { name, what } of PLACES) {
    await openPlace(page, name);
    await expect(page.getByText(`Getting ${what}`, { exact: true })).toBeAttached();
    await page.waitForTimeout(300);
    await picture(page, `narrow ${name}`);
    const tooWide = await page.evaluate(
      () =>
        [...document.querySelectorAll('[data-waiting] *')].filter(
          shape => shape.getBoundingClientRect().right > innerWidth + 1,
        ).length,
    );
    expect(tooWide, name).toBe(0);
    expect(await movingShapes(page), name).toBe(0);
  }
  await nova(page).click();
  await expect(waitingBot(page)).toHaveAttribute('data-waiting-bot', 'slow');
  await expect(page.getByText('This is taking longer than it should.').first()).toBeVisible({
    timeout: LATE_MS,
  });
  await picture(page, 'narrow chat');
  expect(await movingShapes(page)).toBe(0);
});

const movingShapes = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(({ effect }) => effect?.getTiming().iterations === Infinity)
        .filter(({ effect }) =>
          (effect as KeyframeEffect).target?.closest('[data-waiting], [data-waiting-bot]'),
        ).length,
  );
