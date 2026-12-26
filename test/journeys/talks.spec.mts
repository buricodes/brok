import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openWindow } from './open.mts';

const PORT = 9553;
const START = Date.now() - 86_400_000;
const line = (who: string, text: string, at: number) => ({ who, text, at });
const talk = {
  id: 'talk_one',
  startedAt: START,
  endedAt: START + 240_000,
  lines: [
    line('you', 'Where can fourteen of us eat on Friday?', 0),
    line('brok', 'Three places have room. I like Linde best, with one long table for sixteen.', 4000),
    line('you', 'What does it cost?', 9000),
    line('brok', 'About 58 a person with wine.', 12_000),
    line('you', 'Take Linde then, Friday at seven, and Lena cannot have nuts.', 20_000),
    line('brok', 'Linde on Friday at seven. I will ask the kitchen about the nuts.', 26_000),
    line('you', 'And tell Tom and Mira, they are the last two.', 40_000),
  ],
  moments: [
    {
      line: 4,
      picture: 'abc.png',
      text: 'Linde, Friday at 19:00',
      more: 'Fourteen people at one long table.',
    },
    { line: 6, text: 'A message to Tom and Mira', more: 'They are the last two who have to answer.' },
  ],
  jobs: [{ id: 'look1', title: 'Tables for fourteen', state: 'done', row: 'row2' }],
};
const card = chatRow('row9', { kind: 'send-message', message: { type: 'talk-card', talk } });
const db = {
  ...TEAM,
  talks: [talk],
  transcripts: { ...TEAM.transcripts, brok: [...TEAM.transcripts.brok, card] },
};
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, db);
});
test.afterAll(() => brok.stop());

test('a talk can be looked through, played and forgotten', async ({ page }) => {
  const body =
    '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"><rect width="60" height="40" fill="#a63"/></svg>';
  await page.route('**/link-picture*', route => route.fulfill({ contentType: 'image/svg+xml', body }));
  await openWindow(page, brok.url);
  const wave = page.getByRole('slider', { name: 'What was said' });
  await expect(wave).toHaveAttribute('aria-valuetext', /Take Linde then/);
  await expect(page.getByRole('button', { name: 'Play Linde, Friday at 19:00' })).toBeVisible();
  await page.getByRole('button', { name: /A message to Tom and Mira/ }).click();
  await expect(wave).toHaveAttribute('aria-valuetext', /And tell Tom/);
  await wave.hover({ position: { x: 2, y: 60 } });
  await expect(wave).toHaveAttribute('aria-valuetext', /Where can fourteen/);
  await page.getByRole('button', { name: 'Read it' }).click();
  await page.getByRole('button', { name: 'Remove this talk' }).click();
  await page.getByRole('button', { name: 'Click again to remove it. Your messages stay' }).click();
  await expect(wave).toBeHidden();
});
