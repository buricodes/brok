import { expect, test, type Page } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openWindow } from './open.mts';

const PORT = 9988;
const PUSH_RULE = {
  id: 'push',
  bots: ['nova'],
  does: 'push code',
  level: 'free',
  from: 'request',
  words: '',
  at: 1,
  m: { words: true, groups: ['commands'], reads: false },
};
const WITH_RULE = { ...TEAM.settings, botRules: [PUSH_RULE] };
let brok: Awaited<ReturnType<typeof startBrok>>;

test.beforeAll(async () => {
  brok = await startBrok(PORT, { ...TEAM, settings: WITH_RULE });
});
test.afterAll(() => brok.stop());

const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const place = (page: Page, name: string) =>
  settings(page).getByRole('navigation').getByRole('button', { name, exact: true });
const firstName = async () => (await (await brok.get('/brok/app/state')).json()).name;

async function openGeneral(page: Page) {
  await openWindow(page, brok.url);
  await page.keyboard.press('Meta+,');
  await expect(settings(page).getByRole('heading', { name: 'General' })).toBeVisible();
}

test('General saves the name and the switches, also when going to another place', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await expect(settings(page).locator('section')).toHaveCount(4);
  await page.getByLabel('Your name').fill('Alex');
  await page.getByRole('switch', { name: 'Check spelling while typing' }).click();
  await place(page, 'Backup').click();
  await expect(settings(page).getByRole('heading', { name: 'Backup', exact: true })).toBeVisible();
  await expect(settings(page).getByRole('heading', { name: 'General' })).toHaveCount(0);
  await expect.poll(firstName).toBe('Alex');
  await place(page, 'General').click();
  await expect(page.getByLabel('Your name')).toHaveValue('Alex');
  await expect(page.locator('#input')).toHaveJSProperty('spellcheck', false);
  await page.keyboard.press('Escape');
  await expect(settings(page)).toBeHidden();
  await page.keyboard.press('Meta+,');
  await expect(settings(page).locator('section')).toHaveCount(4);
  await expect(page.getByRole('switch', { name: 'Check spelling while typing' })).not.toBeChecked();
  expect(problems).toEqual([]);
});

test('the keyboard stays inside Settings', async ({ page }) => {
  await openGeneral(page);
  await page.getByRole('button', { name: 'Close settings' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Find a setting')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Close settings' })).toBeFocused();
});

test('finding a setting opens its place, and Escape empties the field before it closes Settings', async ({
  page,
}) => {
  await openGeneral(page);
  const field = settings(page).getByLabel('Find a setting');
  await field.fill('spending');
  await field.press('Escape');
  await expect(field).toHaveValue('');
  await expect(settings(page)).toBeVisible();
  await field.fill('spending');
  await field.press('Enter');
  await expect(place(page, 'Usage')).toHaveAttribute('aria-current', 'page');
  await expect(field).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(settings(page)).toBeHidden();
});

test('a crashed General says so and can be opened again', async ({ page }) => {
  await page.addInitScript(() => {
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      const isBroken = !document.documentElement.dataset.repaired;
      if (isBroken && key === 'brok.links' && new Error().stack?.includes('brok/web'))
        throw new Error('on purpose');
      return read.call(this, key);
    };
  });
  await openWindow(page, brok.url);
  await page.keyboard.press('Meta+,');
  await expect(settings(page).getByRole('alert')).toContainText('This part of Brok stopped working');
  await expect(place(page, 'Backup')).toBeVisible();
  await page.evaluate(() => (document.documentElement.dataset.repaired = 'yes'));
  await settings(page).getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByLabel('Your name')).toBeVisible();
  await expect(settings(page).getByText('You have the latest version')).toBeVisible();
});

test('Usage reads what Brok really answers, and a limit is kept', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Usage').click();
  await expect(settings(page).locator('header')).toHaveText('Usage');
  await expect(settings(page).getByText('No work in this time.')).toBeVisible();
  const day = settings(page).getByPlaceholder('No limit').first();
  await day.fill('7');
  await day.press('Enter');
  await expect(page.getByText('Limits saved')).toBeVisible();
  await place(page, 'General').click();
  await place(page, 'Usage').click();
  await expect(settings(page).getByPlaceholder('No limit').first()).toHaveValue('7');
  expect(problems).toEqual([]);
});

test('Voice opens, stops when it is left, and keeps its switches', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Voice').click();
  await expect(settings(page).locator('header')).toContainText('Voice');
  await expect(settings(page).getByRole('group', { name: 'Microphone and speaker' })).toBeVisible();
  await expect(settings(page).getByText('Brok has no voice yet')).toBeVisible();
  await page.getByRole('switch', { name: 'Sounds' }).click();
  await place(page, 'General').click();
  await expect(settings(page).getByRole('group', { name: 'Microphone and speaker' })).toHaveCount(0);
  await place(page, 'Voice').click();
  await expect(page.getByRole('switch', { name: 'Sounds' })).not.toBeChecked();
  expect(problems).toEqual([]);
});

test('Bots keeps what was changed, for that Bot only', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Bots').click();
  await expect(settings(page).locator('header')).toContainText('Bots');
  const nova = settings(page).getByRole('button', { name: /^Nova/ });
  await nova.click();
  await settings(page).getByRole('button', { name: 'Ask first' }).click();
  await settings(page).getByLabel('When Nova messages you first').fill('Only good news');
  await settings(page).getByLabel('Limit a day').fill('4');
  await settings(page).getByLabel('Limit a day').press('Enter');
  await expect(page.getByText('Limit saved')).toBeVisible();
  await settings(page).getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(nova).toContainText('Paused. Ask first.');
  await openGeneral(page);
  await place(page, 'Bots').click();
  await expect(nova).toContainText('Paused. Ask first.');
  await expect(settings(page).getByRole('button', { name: /^Brok/ })).toContainText('Ask if risky.');
  await nova.click();
  await expect(settings(page).getByLabel('When Nova messages you first')).toHaveValue('Only good news');
  await expect(settings(page).getByLabel('Limit a day')).toHaveValue('4');
  await settings(page).getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(nova).not.toContainText('Paused');
  expect(problems).toEqual([]);
});

test('Models keeps what a Bot thinks with, and Escape closes only the list', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Models').click();
  await expect(settings(page).locator('header')).toContainText('Models');
  const pill = settings(page)
    .getByRole('group', { name: 'Model for new Bots' })
    .getByRole('button', { name: 'Sonnet 5.6' });
  await pill.click();
  await settings(page)
    .getByRole('group', { name: 'When the plan runs out' })
    .getByRole('button', { name: 'Use a key' })
    .click();
  await expect(page.getByText(/Anthropic key/).last()).toBeVisible();
  await expect(settings(page).getByText('Bots wait until it is back')).toBeVisible();
  const list = settings(page).getByRole('dialog', { name: 'Choose a model' });
  const routines = settings(page).getByRole('button', { name: 'Same as the Bot' });
  await routines.click();
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(routines).toBeFocused();
  await openGeneral(page);
  await place(page, 'Models').click();
  await expect(pill).toHaveAttribute('aria-pressed', 'true');
  expect(problems).toEqual([]);
});

test('Accounts and keys names an account, and forgets a key that was not saved', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Accounts and keys').click();
  await expect(settings(page).locator('header')).toContainText('Accounts and keys');
  await expect(settings(page).getByRole('row', { name: /^Deepgram Not added/ })).toBeVisible();
  const key = settings(page).getByLabel('Paste any key');
  await key.fill('gsk_made-up');
  await expect(settings(page).getByText('This is a Groq key')).toBeVisible();
  await settings(page).getByRole('button', { name: 'Rename' }).first().click();
  await settings(page).getByLabel('Name for this account').fill('My account');
  await settings(page).getByLabel('Name for this account').press('Enter');
  await expect(settings(page).getByText('My account')).toBeVisible();
  await place(page, 'General').click();
  await place(page, 'Accounts and keys').click();
  await expect(settings(page).getByText('My account')).toBeVisible();
  await expect(key).toHaveValue('');
  expect(problems).toEqual([]);
});

test('Your rules shows what Brok kept, and a removed rule comes back', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Your rules').click();
  await expect(settings(page).locator('header')).toContainText('Your rules');
  await settings(page).getByRole('button', { name: 'Push code: Does not ask. Click to change' }).click();
  await expect(settings(page).getByRole('button', { name: /^Push code: Asks you first/ })).toBeVisible();
  await settings(page).getByRole('button', { name: 'Remove the rule: Push code' }).click();
  await expect(settings(page).getByText('No rules yet.')).toBeVisible();
  await settings(page).getByRole('button', { name: 'Undo' }).click();
  await settings(page).getByText('Push code').click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Delete rule' })).toBeVisible();
  await page.keyboard.press('Escape');
  await openGeneral(page);
  await place(page, 'Your rules').click();
  await expect(settings(page).getByRole('button', { name: /^Push code: Asks you first/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('Backup lists nothing on a new Brok, and keeps pasted memories', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  const asked: string[] = [];
  await page.route('**/brok/backup/*', route => {
    asked.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: { added: 2, skipped: 0 } });
  });
  await openGeneral(page);
  await place(page, 'Backup').click();
  await expect(settings(page).locator('header')).toContainText('Backup');
  await expect(settings(page).getByRole('button', { name: 'Choose a backup' })).toBeDisabled();
  const answer = settings(page).getByLabel('The answer');
  await answer.fill('- I like green tea\n- I work in the mornings');
  await place(page, 'General').click();
  await place(page, 'Backup').click();
  await expect(answer).toHaveValue(/green tea/);
  await settings(page).getByRole('button', { name: 'Add to memories' }).click();
  await expect(page.getByText('Added 2 memories')).toBeVisible();
  await expect(answer).toHaveValue('');
  expect(asked).toEqual(['/brok/backup/import-memories']);
  expect(problems).toEqual([]);
});

test('Logins saves a login that is still there later, and right click deletes it', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Logins').click();
  await expect(settings(page).locator('header')).toContainText('Logins');
  await settings(page).getByRole('button', { name: 'Add a login' }).click();
  await expect(page.getByLabel('Website')).toBeFocused();
  await page.getByLabel('Website').fill('example.com');
  await page.getByLabel('Name or email').fill('sam@example.com');
  await page.getByLabel('Password', { exact: true }).fill('made up password');
  await settings(page).getByRole('button', { name: 'Save', exact: true }).click();
  const nova = settings(page).getByRole('button', { name: /^Nova may use the .+ login$/ });
  await nova.click();
  await expect(nova).toHaveAttribute('aria-pressed', 'true');
  await openGeneral(page);
  await place(page, 'Logins').click();
  await expect(nova).toHaveAttribute('aria-pressed', 'true');
  await settings(page).getByText('sam@example.com').click({ button: 'right' });
  await page.getByText('Delete login').click();
  await expect(nova).toBeVisible();
  await page.getByText('Click again to be sure').click();
  await expect(settings(page).getByText(/^Nothing here yet/)).toBeVisible();
  expect(problems).toEqual([]);
});

test('Google files explains a wrong key and moves on with a right one', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await openGeneral(page);
  await place(page, 'Google files').click();
  await expect(settings(page).locator('header')).toContainText('Google files');
  await page.getByLabel('Client ID').fill('wrong');
  await page.getByLabel('Client secret').fill('made-up-secret');
  await settings(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(settings(page).getByRole('alert')).toContainText('.apps.googleusercontent.com');
  await page.getByLabel('Client ID').fill('1234-abc.apps.googleusercontent.com');
  await settings(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(settings(page).getByRole('button', { name: 'Pick files in Google' })).toBeVisible();
  await settings(page).getByRole('button', { name: 'Use another key' }).click();
  await expect(page.getByLabel('Client ID')).toHaveValue('');
  expect(problems).toEqual([]);
});

test('Apps lets Bots in, asks before disconnecting, and the right click menu works', async ({ page }) => {
  const problems: string[] = [];
  const sent: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await page.route(/\/brok\/app\/app-/, async route => {
    const action = new URL(route.request().url()).pathname.split('/').pop();
    const input = route.request().postDataJSON();
    sent.push(`${action} ${JSON.stringify(input)}`);
    if (action === 'app-connect') apps.unshift(connected(input.id, 'Todoist'));
    if (action === 'app-remove')
      apps.splice(
        apps.findIndex(app => app.id === input.id),
        1,
      );
    await route.fulfill({ json: action === 'app-bots' ? { ok: true } : await list() });
  });
  const connected = (id: string, name: string) => ({
    id,
    kind: id,
    name,
    label: '',
    full: name,
    at: 1,
    bots: [] as string[],
    state: 'in',
    wait: false,
    fault: '',
  });
  const apps = [connected('notion', 'Notion'), connected('linear', 'Linear')];
  const list = async () => ({ ...(await (await brok.post('/brok/app/apps')).json()), apps });
  await page.route('**/brok/app/apps', async route => route.fulfill({ json: await list() }));

  await openGeneral(page);
  await place(page, 'Apps').click();
  await expect(settings(page).locator('header')).toContainText('Apps');
  const nova = settings(page).getByRole('button', { name: 'Nova may use Notion' });
  await nova.click();
  await expect(nova).toHaveAttribute('aria-pressed', 'true');
  await settings(page).getByRole('button', { name: 'Connect Todoist' }).click();
  await expect(settings(page).getByRole('button', { name: 'More for Todoist' })).toBeVisible();
  await settings(page).getByRole('button', { name: 'More for Notion' }).click();
  await settings(page).getByRole('button', { name: 'Keep it' }).click();
  expect(sent.filter(request => request.startsWith('app-remove'))).toEqual([]);
  await settings(page).getByRole('button', { name: 'More for Notion' }).click();
  await settings(page).getByRole('button', { name: 'Disconnect Notion' }).click();
  await expect(nova).toHaveCount(0);
  await settings(page).getByText('Linear', { exact: true }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Disconnect Linear' }).click();
  expect(sent.filter(request => request.startsWith('app-remove'))).toHaveLength(1);
  await page.getByRole('menuitem', { name: /sure/ }).click();
  await expect(settings(page).getByRole('button', { name: 'More for Linear' })).toHaveCount(0);
  expect(sent.filter(request => request.startsWith('app-remove'))).toEqual([
    'app-remove {"id":"notion"}',
    'app-remove {"id":"linear"}',
  ]);
  expect(problems).toEqual([]);
});

test('This Mac asks for one permission and keeps the rules for using it', async ({ page }) => {
  const problems: string[] = [];
  const opened: unknown[] = [];
  page.on('pageerror', error => problems.push(error.message));
  await page.route('**/brok/permissions', route =>
    route.fulfill({ json: { accessibility: 'granted', microphone: 'not-determined' } }),
  );
  await page.route('**/brok/permissions/open', route => {
    opened.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  await openGeneral(page);
  await page.route('**/brok/status', async route => {
    const box = {
      enabled: false,
      dockerRunning: false,
      imageReady: false,
      build: 'idle',
      budget: { freeDisk: 100, auto: 2, picked: false, max: 2 },
    };
    const { mac } = await (await brok.post('/brok/config', {})).json();
    const machine = { chip: 'Apple M9', cores: 10, memGB: 24, suggestedParallel: 5 };
    return route.fulfill({ json: { machine, maxParallel: 4, useChrome: false, mac, box } });
  });
  await place(page, 'This Mac').click();
  await expect(settings(page).locator('header')).toContainText('This Mac');
  await settings(page).getByRole('button', { name: 'Allow Microphone' }).click();
  await expect.poll(() => opened).toEqual([{ kind: 'microphone' }]);
  await settings(page).getByRole('textbox', { name: 'Your rules' }).fill('Never open Mail');
  await place(page, 'General').click();
  await expect(page.getByText('Rules saved')).toBeVisible();
  await place(page, 'This Mac').click();
  await expect(settings(page).getByRole('textbox', { name: 'Your rules' })).toHaveValue('Never open Mail');
  expect(problems).toEqual([]);
});
