import { postToBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { refresh } from '../queries.ts';
import { note } from '../state/note.ts';
import { deletes, send, type Menu } from './entries.tsx';

const deleteMenu = (title: string, label: string, run: () => unknown): Menu => ({
  title,
  items: [deletes(label, run)],
});

const removeAndRefresh =
  (action: string, id: string | undefined, said: string, ...lists: string[]) =>
  async () => {
    await send(action, { id });
    note(said);
    for (const list of lists) void refresh(list);
  };

const nameIn = (row: HTMLElement, selector = 'b') => row.querySelector(selector)?.textContent ?? '';

const MENUS: Record<string, (row: HTMLElement) => Menu> = {
  '[data-delete]': row =>
    deleteMenu(row.dataset.name ?? '', row.dataset.delete ?? '', () =>
      row.querySelector<HTMLElement>('[data-delete-button]')?.click(),
    ),
  '[data-login]': row => {
    const remove = removeAndRefresh('signin-remove', row.dataset.login, 'Login deleted', 'signins');
    return deleteMenu(nameIn(row), 'Delete login', remove);
  },
  '[data-app-name]': ({ dataset: { app, appName = '' } }) => {
    const remove = removeAndRefresh('app-remove', app, `${appName} is disconnected`, 'apps');
    return deleteMenu(appName, `Disconnect ${appName}`, remove);
  },
  '[data-key-row]': row => {
    const name = nameIn(row, 'th b');
    const remove = removeAndRefresh('key-remove', row.dataset.keyRow, 'Key removed', 'media', 'keys');
    return deleteMenu(name, `Remove the ${name} key`, remove);
  },
  '[data-account-row]': row =>
    deleteMenu(nameIn(row), 'Sign out and remove', async () => {
      await postToBrok('/brok/accounts/remove', { id: row.dataset.accountRow }, doneSchema);
      note('Account removed');
      void refresh('accounts');
    }),
  '[data-google-file]': row => {
    const said = 'Your Bots can no longer use it';
    const remove = removeAndRefresh('gfiles-remove', row.dataset.googleFile, said, 'gfiles');
    return deleteMenu('Google file', 'Take it away from your Bots', remove);
  },
};

export function settingsMenu(target: Element) {
  for (const [selector, menuOf] of Object.entries(MENUS)) {
    const row = target.closest<HTMLElement>(selector);
    if (row) return menuOf(row);
  }
  return null;
}
