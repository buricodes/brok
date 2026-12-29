import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openWindow } from './open.mts';

const PORT = 9988;
const clip = (name: string) => ({ path: `/${name}.mp4`, name, size: 1, at: 1 });
const item = {
  id: 'one',
  status: 'edit',
  to: null,
  posts: [{ id: 'first', text: 'try it out', clip: '' }],
  clips: [clip('dark'), clip('dark again')],
};
const x = { id: 'post1', title: '', items: [item] };
const row = chatRow('post1', { kind: 'send-message', message: { type: 'x-card', x } });
const db = { ...TEAM, transcripts: { ...TEAM.transcripts, brok: [...TEAM.transcripts.brok, row] } };
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, db);
});
test.afterAll(() => brok.stop());

test('clips on offer for a post can be removed one by one', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.getByRole('button', { name: 'Add a picture or clip' }).click();
  const clips = page.getByRole('group', { name: 'Clips to choose from' });
  const remove = clips.getByRole('button', { name: 'Remove dark', exact: true });
  await clips.getByRole('button', { name: 'dark', exact: true }).hover();
  await expect(remove).toHaveCSS('opacity', '1');
  if (process.env.BROK_PICTURE) await clips.screenshot({ path: process.env.BROK_PICTURE });
  await remove.click();
  await expect(remove).toHaveCount(0);
  await clips.getByRole('button', { name: 'Remove dark again' }).click();
  await expect(clips.getByRole('button')).toHaveCount(1);
  await openWindow(page, brok.url);
  await page.getByRole('button', { name: 'Add a picture or clip' }).click();
  await expect(clips.getByRole('button')).toHaveCount(1);
});
