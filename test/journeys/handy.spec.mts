import { expect, test } from '@playwright/test';
import { FAKE_CLAUDE, toolsOf } from '../helpers/bot-tools.mjs';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeMaps } from '../helpers/fake-maps.mjs';
import { openWindow } from './open.mts';

const [PORT, MAPS_PORT] = [9994, 9996];
let brok: Awaited<ReturnType<typeof startBrok>>;
let maps: Awaited<ReturnType<typeof startFakeMaps>>;

test.beforeAll(async () => {
  maps = await startFakeMaps(MAPS_PORT);
  brok = await startBrok(PORT, TEAM, { ...maps.settings, BROK_CLAUDE: FAKE_CLAUDE });
});
test.afterAll(async () => {
  await brok.stop();
  maps.stop();
});

test('places, the weather and a plan can be used', async ({ page }) => {
  const nova = await toolsOf(brok, 'nova');
  await openWindow(page, brok.url);
  await page.evaluate(() => window.openAgent('nova'));
  await nova.call('show_places', {
    from: 'Station, Lisbon',
    people: 2,
    places: [
      { name: 'Taverna', address: 'Rua das Flores 71, Lisbon', times: ['20:00'] },
      { name: 'Old Corner', address: 'Old Corner, Lisbon' },
    ],
  });
  await expect(page.getByRole('button', { name: 'Book 20:00 for two' })).toBeVisible();
  await expect(page.locator('.map-night img').first()).toBeVisible();
  await page.getByRole('button', { name: 'Old Corner' }).last().click();
  await expect(page.getByRole('heading', { name: 'Old Corner' })).toBeVisible();

  await nova.call('show_weather', {
    place: 'Lisbon',
    hour: 20,
    remind: { at: '2099-01-01T18:00', text: 'Jacket' },
  });
  await page.getByRole('button', { name: 'Remind me before I leave' }).click();
  await expect(page.getByRole('button', { name: /^I remind you/ })).toBeVisible();
  await page.getByRole('slider', { name: 'Hour of the day' }).press('Home');
  await expect(page.getByText(/ at 0:00$/)).toBeVisible();

  await nova.call('show_plan', {
    text: 'The hotel is at Rua das Flores 71. Lunch is at 12:30.',
    items: [
      { words: 'Rua das Flores 71', title: 'Drop the bags', address: 'Rua das Flores 71, Lisbon' },
      { words: '12:30', title: 'Lunch', start: '2099-01-02T12:30' },
    ],
  });
  const lunch = page.getByRole('button', { name: '12:30', exact: true });
  await lunch.hover();
  await expect(lunch).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Add to calendar' })).toBeVisible();
  await expect(lunch).toHaveAttribute('aria-pressed', 'true');
});

test('a page with a street map switches days and goes light', async ({ page }) => {
  const nova = await toolsOf(brok, 'nova');
  await openWindow(page, brok.url);
  await page.evaluate(() => window.openAgent('nova'));
  const stop = (name: string, address: string) => ({ name, address: `${address}, Lisbon` });
  await nova.call('make_page', {
    title: 'Two days',
    html: '<h1>Two days</h1><div data-map="trip"></div>',
    maps: {
      trip: [
        { name: 'Friday', stops: [stop('Flat', 'Rua das Flores 71'), stop('Corner', 'Old Corner')] },
        { name: 'Saturday', stops: [stop('Station', 'Station')] },
      ],
    },
  });
  await page
    .getByRole('button', { name: /^Open$|Two days/ })
    .last()
    .click();
  const inside = page.frameLocator('iframe[title="Two days"]');
  await expect(inside.locator('.bm-way')).toBeVisible();
  await expect(inside.getByText(/^On foot along the streets/)).toBeVisible();
  await inside.getByRole('button', { name: 'Saturday' }).click();
  await expect(inside.getByRole('button', { name: /Station/ }).first()).toBeVisible();
  await expect(inside.locator('.bm-way')).toHaveCount(0);
  await page.getByRole('button', { name: 'Light' }).click();
  await expect(inside.locator('html')).toHaveAttribute('data-light', '');
  await expect(page.getByRole('button', { name: 'Dark' })).toBeVisible();
});
