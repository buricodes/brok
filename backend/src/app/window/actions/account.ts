import { db } from '../../../lib/store.ts';
import { Accounts } from '../../../modules/accounts/index.ts';

export const ACCOUNT = {
  account: async () => {
    await Accounts.list().catch(() => {});
    await Accounts.usage().catch(() => {});
    return Accounts.menuStatus();
  },
  profile: ({ firstName }: { firstName?: unknown }) => {
    if (firstName !== undefined) db.settings.firstName = String(firstName).slice(0, 40);
    return { name: db.settings.firstName || '' };
  },
};
