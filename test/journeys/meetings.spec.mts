import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openPlace, openWindow } from './open.mts';

const PORT = 9976;
const PAST = {
  id: 'meet_tea',
  title: 'Tea',
  kind: 'meeting',
  app: '',
  host: 'window',
  at: Date.now() - 864e5,
  secs: 60,
  state: 'done',
  pad: 'buy cake',
  marks: [],
  people: {},
  notes: {
    line: 'Cake was agreed',
    next: '',
    todo: [],
    sections: [{ key: 'main', title: 'Main points', rows: [{ mine: 0, text: 'buy cake', at: 2 }] }],
  },
};
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  const database = { ...TEAM, meetings: { [PAST.id]: PAST } };
  const nowhere = { BROK_DEEPGRAM_LIVE: 'ws://127.0.0.1:1', BROK_DEEPGRAM_API: 'http://127.0.0.1:1' };
  brok = await startBrok(PORT, database, nowhere, { deepgramKey: 'made-up' });
  const folder = path.join(process.env.BROK_DATA ?? '', 'meetings');
  fs.mkdirSync(folder, { recursive: true });
  const said = [{ ch: 0, sp: 0, at: 2, end: 4, text: 'Let us buy cake' }];
  fs.writeFileSync(path.join(folder, `${PAST.id}.json`), JSON.stringify(said));
});
test.afterAll(() => brok.stop());

test('Meeting notes are kept, renamed, started, stopped and deleted', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openWindow(page, brok.url);
  await openPlace(page, 'meeting');
  const meetings = page.locator('#page');
  const sidebarClock = page.locator('[data-page=meeting]').getByText(/^\d+:\d\d$/);
  await meetings.getByRole('button', { name: /^Tea/ }).click();
  await meetings.getByRole('button', { name: 'Speaker 1' }).click();
  await meetings.getByLabel('Who is this?').fill('Ana');
  await page.keyboard.press('Enter');
  await expect(meetings.getByRole('button', { name: 'Ana' })).toBeVisible();
  await meetings.getByLabel('Name of this meeting').fill('Tea and cake');
  await page.keyboard.press('Enter');
  await meetings.getByRole('button', { name: 'All meetings' }).click();
  await expect(meetings.getByRole('button', { name: /^Tea and cake/ })).toBeVisible();

  await meetings.getByRole('button', { name: 'Start notes' }).click();
  await meetings.getByRole('textbox', { name: 'Your notes' }).fill('my own words');
  await meetings.getByRole('button', { name: 'Pause' }).click();
  await expect(meetings.getByRole('button', { name: 'Carry on' })).toBeVisible();
  await expect(sidebarClock).toBeVisible();
  await meetings.getByRole('button', { name: 'Stop and write notes' }).click();
  await expect(meetings.getByText('my own words')).toBeVisible();
  await expect(sidebarClock).toHaveCount(0);
  await expect(async () => {
    await meetings.getByRole('button', { name: 'All meetings' }).click();
    await meetings.getByRole('button', { name: /^Meeting/ }).click();
    await expect(meetings.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 8000 });

  await meetings.getByRole('button', { name: 'All meetings' }).click();
  const tea = meetings.getByRole('button', { name: /^Tea and cake/ });
  await tea.click({ button: 'right' });
  await page.getByText('Delete meeting').click();
  await page.getByText('Click again to be sure').click();
  await expect(tea).toHaveCount(0);
  expect(problems).toEqual([]);
});
