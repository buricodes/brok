import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openWindow } from './open.mts';

const PORT = 9559;
const START = Date.now() - 60_000;
const steps = [
  { words: 'Opening Linear', kind: 'open', at: START, ms: 900, isEarly: true },
  { words: 'Finding the login bug', kind: 'find', at: START + 1000, ms: 2100 },
  { words: 'Writing a comment to Nova', kind: 'type', at: START + 3100, ms: 1800 },
];
const work = { startedAt: START, endedAt: START + 9000, where: 'Brave, left screen', isWaiting: false };
const card = (id: string, mac: object) =>
  chatRow(id, { kind: 'send-message', message: { type: 'mac-card', mac: { ...work, steps, ...mac } } });
const cards = [card('mac1', { status: 'done' }), card('mac2', { status: 'working', endedAt: undefined })];
const db = {
  ...TEAM,
  transcripts: { ...TEAM.transcripts, brok: [...TEAM.transcripts.brok, ...cards] },
};
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, db);
});
test.afterAll(() => brok.stop());

test('a job on the Mac is one line that opens, and one that was cut off says so', async ({ page }) => {
  await openWindow(page, brok.url);
  const done = page.getByRole('button', { name: /On your Mac/ });
  await done.click();
  await expect(page.getByText('Finding the login bug')).toBeVisible();
  await expect(page.getByText('while you were still speaking')).toBeVisible();
  await expect(page.getByRole('button', { name: /Not finished/ })).toBeVisible();
});
