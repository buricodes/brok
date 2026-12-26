import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startSmtp } from '../helpers/fake-mail.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openWindow } from './open.mts';

const [PORT, SMTP_PORT] = [9984, 9986];
const ME = 'sam@example.test';
const files = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-bills-'));
let brok: Awaited<ReturnType<typeof startBrok>>;
let smtp: Awaited<ReturnType<typeof startSmtp>>;

function bill(sender: string, amount: number) {
  const file = path.join(files, `${sender}.txt`);
  fs.writeFileSync(file, `${sender} ${amount}`);
  return { sender, address: 'a@b.test', what: 'Invoice', amount, currency: 'CHF', file };
}
const bills = { title: 'Two bills in December', list: [bill('Hug', 412), bill('Alpenet', 88)] };
const row = chatRow('row3', { kind: 'send-message', message: { type: 'bills-card', bills } });
const chats = { ...TEAM.transcripts, brok: [...TEAM.transcripts.brok, row] };
const account = { address: ME, provider: 'email', route: 'imap', host: '127.0.0.1', port: 1, connectedAt: 1 };
const db = { ...TEAM, transcripts: chats, emailAccounts: [{ ...account, signature: 'Sam' }] };

test.beforeAll(async () => {
  smtp = await startSmtp(SMTP_PORT);
  brok = await startBrok(PORT, db, {
    BROK_UPLOADS: files,
    BROK_SMTP: `127.0.0.1:${SMTP_PORT}`,
    BROK_MAIL_WAIT: '2500',
  });
  fs.writeFileSync(process.env.BROK_KEYS_FILE ?? '', JSON.stringify({ [`Brok Mail/${ME}`]: 'made-up' }));
});
test.afterAll(async () => {
  await brok.stop();
  smtp.close();
  fs.rmSync(files, { recursive: true, force: true });
});

test('bills are saved, forwarded, taken back and sent', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.getByRole('button', { name: 'Save both' }).click();
  await expect(page.getByText('Both are in Downloads')).toBeVisible();

  await page.getByRole('button', { name: 'Forward them to my accountant' }).click();
  await expect(page.getByLabel('Subject')).toHaveValue('Two bills in December');
  await page.getByLabel('To', { exact: true }).fill('Books <books@accountant.test>');
  await page.getByLabel('Message', { exact: true }).fill('Hello,\n\nplease pay these.');
  await expect(page.getByRole('button', { name: 'To Books, change' })).toBeVisible();

  await page.locator('#rows').getByRole('button', { name: 'Send', exact: true }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('Hello,\n\nplease pay these.');
  expect(smtp.sent).toHaveLength(0);

  await page.locator('#rows').getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('Sent to Books')).toBeVisible({ timeout: 10_000 });
  expect(smtp.sent).toMatchObject([{ to: ['books@accountant.test'] }]);
});
