import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { FAKE_CLAUDE } from '../helpers/bot-tools.mjs';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openWindow } from './open.mts';

const PORT = 9866;
const WORDS = 'Make a page with a big stage, add sound when you win and make it work on a phone.';
const SHOTS = process.env.BROK_SHOTS;
let brok: Awaited<ReturnType<typeof startBrok>>;
let project: string;

const wish = (words: string, state: string, saw = '') => ({ words, look: words, state, saw });
const TESTED = {
  state: 'done',
  by: { id: 'quill', name: 'Quill' },
  round: 1,
  wishes: [
    wish('a big stage', 'ok', 'The stage fills the page'),
    wish('sound when you win', 'missing', 'Quill won twice and heard nothing'),
    wish('work on a phone', 'ok', 'Every button fits'),
  ],
};
const asked = Array.from({ length: 7 }, (_, place) => `Change part ${place + 1} of the page`);
const NOW = Date.now();
const DATABASE = {
  ...TEAM,
  agents: {
    ...TEAM.agents,
    quill: { id: 'quill', name: 'Quill', kind: 1, purpose: 'Tests things' },
    patch: { id: 'patch', name: 'Patch', kind: 1, purpose: 'Builds things', access: 'full' },
  },
  transcripts: {
    ...TEAM.transcripts,
    patch: [],
    quill: [
      chatRow('row1', { kind: 'message', role: 'user', content: WORDS, timestampMs: NOW, check: TESTED }),
      chatRow('row2', {
        kind: 'send-message',
        message: { type: 'freely-card', freely: { folderId: 'fold_1', folder: 'page', asked, isOn: false } },
      }),
    ],
  },
  folders: {
    fold_1: { id: 'fold_1', path: '/nowhere/page', name: 'page', now: '', looks: [], freeFor: [] },
  },
};
const shot = (page: Page, name: string) =>
  SHOTS ? page.screenshot({ path: path.join(SHOTS, `${name}.png`) }) : null;

test.beforeAll(async () => {
  brok = await startBrok(PORT, DATABASE, { BROK_CLAUDE: FAKE_CLAUDE, SHELL: '/bin/bash' });
  project = path.join(fs.realpathSync(os.homedir()), 'code/page');
  fs.mkdirSync(project, { recursive: true });
  fs.writeFileSync(path.join(project, 'index.html'), 'first');
});
test.afterAll(() => brok.stop());

const pageNow = () => fs.readFileSync(path.join(project, 'index.html'), 'utf8');

test('a job can be undone, brought back and looked back at', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.evaluate(() => window.openAgent('patch'));
  const change = async (as: string) => {
    const box = page.getByRole('textbox', { name: /Message/ });
    await box.fill(`scene:edit file:${project}/index.html as:${as}`);
    await box.press('Enter');
  };
  await change('second');
  await page.getByRole('button', { name: 'Undo this job' }).click();
  await expect(page.getByText('Undone. page is as it was before')).toBeVisible();
  expect(pageNow()).toBe('first');
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.getByRole('button', { name: 'Undo this job' })).toBeVisible();
  expect(pageNow()).toBe('second');

  fs.writeFileSync(path.join(project, 'index.html'), 'mine');
  await page.getByRole('button', { name: 'Undo this job' }).click();
  await expect(page.getByText(/You changed something in page yourself/)).toBeVisible();
  await shot(page, 'sure');
  await page.getByRole('button', { name: 'Leave it as it is' }).click();
  expect(pageNow()).toBe('mine');

  await page.getByRole('button', { name: 'All earlier looks' }).click();
  await page.getByRole('button', { name: /^Before, / }).click();
  await shot(page, 'looks');
  await page.getByRole('button', { name: 'Go back to this' }).click();
  await page.getByRole('button', { name: 'Go back anyway' }).click();
  await expect(page.getByText(/page is back at/)).toBeVisible();
  expect(pageNow()).toBe('first');
  await page.getByRole('button', { name: 'Bring the newest back' }).click();
  await expect(page.getByText('This is how page is now.')).toBeVisible();
  expect(pageNow()).toBe('mine');
});

test('the check shows in the user’s own words, and what is missing can be left out', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.evaluate(() => window.openAgent('quill'));
  await expect(page.getByText('One thing is still missing')).toBeVisible();
  await page.getByRole('button', { name: 'sound when you win: missing' }).focus();
  await shot(page, 'check');
  await page.getByRole('button', { name: 'Leave that out' }).click();
  await expect(page.getByText('The rest is there')).toBeVisible();
});

test('the switch strikes the questions out and shows in the settings', async ({ page }) => {
  test.skip(process.platform !== 'darwin', 'Only a Mac can hold a command in one folder');
  await openWindow(page, brok.url);
  await page.evaluate(() => window.openAgent('quill'));
  const toggle = page.getByRole('switch', { name: 'Let Quill work in page without asking' });
  await expect(page.getByText('7 questions')).toBeVisible();
  await shot(page, 'questions');
  await toggle.click();
  await expect(page.getByText('No more questions')).toBeVisible();
  await page.waitForTimeout(700);
  await shot(page, 'no-questions');
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
});
